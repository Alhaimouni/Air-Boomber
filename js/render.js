// Rendering layers on top of three.js: an HDR frame with bloom and film tone mapping, and one large sun-shadow map that
// covers the whole neighbourhood (the regular shadow map only covers the aircraft itself).
(function () {
  'use strict';
  const T = THREE;

  // ---------- depth
  // The world runs from 4 cm to beyond the Moon, and three.js covers that by letting every pixel write its own logarithmic depth. A pixel
  // that does so cannot be skipped before it is shaded, so everything hidden behind a building or a wing was worked out in full. Depth
  // counted backwards (1 at the eye, 0 at infinity) in floating point is just as fine at every distance and needs nothing from the pixel, so the
  // graphics chip drops hidden pixels unseen. It needs EXT_clip_control and a depth buffer in floating point, which the canvas does not
  // have: without them, or when drawing straight to the canvas, the logarithm stays. Shaders tell the two apart by REV_DEPTH.
  const SC = T.ShaderChunk;
  SC.logdepthbuf_pars_vertex = '#ifndef REV_DEPTH\n' + SC.logdepthbuf_pars_vertex + '\n#endif';
  SC.logdepthbuf_vertex = '#ifdef REV_DEPTH\n if (isPerspectiveMatrix(projectionMatrix)) gl_Position.z = -0.5 * projectionMatrix[3][2];\n#else\n' + SC.logdepthbuf_vertex + '\n#endif'; // over w, which is the distance: near / distance
  SC.logdepthbuf_pars_fragment = '#ifndef REV_DEPTH\n' + SC.logdepthbuf_pars_fragment + '\n#endif';
  SC.logdepthbuf_fragment = '#ifndef REV_DEPTH\n' + SC.logdepthbuf_fragment + '\n#endif';
  // for things as far away as can be: seen only where nothing else was drawn. Goes after the code that sets gl_Position
  G.farDepth = '#ifdef REV_DEPTH\n gl_Position.z = 0.0;\n#else\n gl_Position.z = gl_Position.w;\n#endif';
  const D = G.depth = { rev: false, plain: false, keep: false }; // rev: in use; plain: ordinary depth for the next pass; keep: leave the samples of the frame where they are
  D.init = function (R) {
    const gl = R.getContext(), clip = gl.getExtension('EXT_clip_control'), P = Object.getPrototypeOf(gl), own = (n) => P[n].bind(gl); if (!R.capabilities.isWebGL2) return;
    // smoothed frames are copied out at the end of every pass; the next pass over the same picture carries on with the samples instead
    const blit = own('blitFramebuffer'), inv = own('invalidateFramebuffer'); gl.blitFramebuffer = function () { if (!D.keep) blit.apply(null, arguments); }; gl.invalidateFramebuffer = function (t, l) { if (!D.keep) inv(t, l); };
    if (!clip) return; D.rev = true;
    const src = own('shaderSource'), store = own('renderbufferStorage'), storeMs = own('renderbufferStorageMultisample'), clear = own('clear'), clearD = own('clearDepth'), func = own('depthFunc'), off = own('polygonOffset');
    const flip = { [gl.LESS]: gl.GREATER, [gl.LEQUAL]: gl.GEQUAL, [gl.GREATER]: gl.LESS, [gl.GEQUAL]: gl.LEQUAL }, fine = (f) => (f === gl.DEPTH_COMPONENT24 || f === gl.DEPTH_COMPONENT16 ? gl.DEPTH_COMPONENT32F : f);
    let on = false, fn = gl.LEQUAL, pf = 0, pu = 0;
    gl.shaderSource = (s, t) => src(s, R.getRenderTarget() ? t.replace(/^(#version [^\n]*\n)?/, '$1#define REV_DEPTH\n') : t); // three.js already builds separate programs for the canvas and for frames kept in memory
    gl.renderbufferStorage = (t, f, w, h) => store(t, fine(f), w, h); gl.renderbufferStorageMultisample = (t, n, f, w, h) => storeMs(t, n, fine(f), w, h);
    gl.depthFunc = (f) => { fn = f; func(on ? flip[f] || f : f); };
    gl.polygonOffset = (f, u) => { pf = f; pu = u; if (on) off(0, 0); else off(f, u); }; // never had any effect on logarithmic depth
    const set = (v) => { if (v === on) return; on = v; clip.clipControlEXT(clip.LOWER_LEFT_EXT, v ? clip.ZERO_TO_ONE_EXT : clip.NEGATIVE_ONE_TO_ONE_EXT); func(v ? flip[fn] || fn : fn); if (v) off(0, 0); else off(pf, pu); };
    const during = (v, f, self, a) => { const o = on; set(v); try { f.apply(self, a); } finally { set(o); } };
    // frames whose depth was last wiped to 0, infinity counted backwards. A new buffer, or one wiped the ordinary way, holds 1 and is wiped again before use: reflections are drawn without clearing first
    const ready = new WeakSet(), cut = gl.SCISSOR_TEST, wipe = (m) => { clearD(0); clear(m); clearD(1); };
    gl.clear = (m) => { if (!(m & gl.DEPTH_BUFFER_BIT)) { clear(m); return; } const rt = R.getRenderTarget(); if (on) { wipe(m); ready.add(rt); } else { clear(m); if (rt) ready.delete(rt); } };
    const start = (rt) => { if (ready.has(rt)) return; ready.add(rt); const c = gl.isEnabled(cut); R.state.buffers.depth.setMask(true); if (c) gl.disable(cut); wipe(gl.DEPTH_BUFFER_BIT); if (c) gl.enable(cut); };
    const render = R.render, sh = R.shadowMap, shadows = sh.render;
    R.render = function (s, c) { const rt = R.getRenderTarget(), v = !!rt && !!c.isPerspectiveCamera && !D.plain; if (v && !R.autoClear) start(rt); during(v, render, R, arguments); };
    sh.render = function () { during(false, shadows, sh, arguments); };
  };

  // ---------- city-wide sun shadow
  // Two squares round the view share one picture, side by side: a fine one for what is near, and a wide one that reaches to the far side of a city
  const FAR = G.farU = { tFar: { value: null }, mFar: { value: new T.Matrix4() }, mFarW: { value: new T.Matrix4() }, uFarOn: { value: 0 }, uFarPx: { value: 1 / 2048 }, uFarB: { value: new T.Vector2() } };
  const FAR_PARS = `varying vec3 vFsw; uniform highp sampler2D tFar; uniform mat4 mFar; uniform mat4 mFarW; uniform float uFarOn; uniform float uFarPx; uniform vec2 uFarB;
    float farAt(vec2 i, float z){ return step(z, textureLod(tFar, (i + 0.5) * vec2(uFarPx * 0.5, uFarPx), 0.0).r); }
    float sunFar(){
      if (uFarOn < 0.5) return 1.0;
      vec3 q = (mFar * vec4(vFsw, 1.0)).xyz; vec2 e = abs(q.xy - 0.5) * 2.0; float k = 1.0 - smoothstep(0.88, 0.98, max(e.x, e.y)), a = 1.0, b = 1.0;
      if (k < 1.0) { vec3 w = (mFarW * vec4(vFsw, 1.0)).xyz; vec2 g = abs(w.xy - 0.5) * 2.0; float o = 1.0 - smoothstep(0.90, 0.99, max(g.x, g.y));
        if (o > 0.0 && w.z < 1.0) { vec2 p = w.xy / uFarPx - 0.5, i = floor(p), f = p - i; i.x += 1.0 / uFarPx; float z = w.z - uFarB.y; // four looks, blended by where the point lies between them
          b = mix(1.0, mix(mix(farAt(i, z), farAt(i + vec2(1.0, 0.0), z), f.x), mix(farAt(i + vec2(0.0, 1.0), z), farAt(i + vec2(1.0), z), f.x), f.y), o); } }
      if (k > 0.0 && q.z < 1.0) { vec2 p = q.xy / uFarPx, i = floor(p), f = p - i; float z = q.z - uFarB.x; vec3 c; // nine looks: a soft edge two steps wide
        for (int y = 0; y < 3; y++) { float j = float(y) - 1.0; c[y] = farAt(i + vec2(-1.0, j), z) * (1.0 - f.x) + farAt(i + vec2(0.0, j), z) + farAt(i + vec2(1.0, j), z) * f.x; }
        a = (c.x * (1.0 - f.y) + c.y + c.z * f.y) * 0.25; }
      return mix(b, a, k);
    }`;
  // make a standard material receive that shadow; wraps whatever shader patch the material already has
  G.sunShadow = function (mat) {
    const prev = mat.onBeforeCompile, key = prev ? prev.toString() : '';
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, FAR);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFsw;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 fswP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nfswP = instanceMatrix * fswP;\n#endif\nvFsw = (modelMatrix * fswP).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FAR_PARS)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float fsh = sunFar(); reflectedLight.directDiffuse *= fsh; reflectedLight.directSpecular *= fsh; }');
    };
    mat.customProgramCacheKey = () => 'far|' + key;
    return mat;
  };

  class FarShadow {
    constructor(renderer, scene, small) {
      this.r = renderer; this.scene = scene; const n = this.size = Math.min(small ? 2048 : 2560, renderer.capabilities.maxTextureSize >> 1);
      const dt = new T.DepthTexture(n * 2, n, T.UnsignedIntType); dt.format = T.DepthFormat; dt.minFilter = dt.magFilter = T.NearestFilter;
      this.rt = new T.WebGLRenderTarget(n * 2, n, { depthTexture: dt, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.rt.scissorTest = true;
      this.mat = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false });
      FAR.tFar.value = dt; FAR.uFarPx.value = 1 / n; this.v = new T.Vector3(); this.bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      // half: metres from the middle to the edge; ahead: how far the middle lies before the camera; step: how far that may move before it is drawn again; wait: seconds between two drawings when something has changed
      const mk = (half, ahead, step, back, wait, sun, m) => { const cam = new T.OrthographicCamera(-half, half, half, -half, 100, back * 2); cam.layers.set(2); return { half, ahead, step, back, wait, sun, m, cam, c: new T.Vector3(1e9, 0, 0), l: new T.Vector3(), t: 0, dirty: true }; };
      this.parts = [mk(900, 480, 240, 3000, 0.12, 0.99996, FAR.mFar.value), mk(5200, 2600, 1100, 7000, 1.5, 0.9998, FAR.mFarW.value)];
    }
    // re-drawn only when the view has moved on, the sun has turned, or something in the city has changed; never both squares in one frame, but for the first time
    update(dt, cam, fwd, on, dirty) {
      const P = this.parts, was = FAR.uFarOn.value; FAR.uFarOn.value = on && cam.y < 9000 ? 1 : 0; if (!FAR.uFarOn.value) return false; if (!was) P.forEach((p) => { p.c.x = 1e9; });
      if (dirty) P.forEach((p) => { p.dirty = true; }); let drawn = false;
      const el = Math.max(G.SUN.y, 0.07), cot = Math.min(Math.sqrt(1 - el * el) / el, 4.5);
      for (let i = 0; i < 2; i++) {
        const p = P[i], px = 2 * p.half / this.size; p.t -= dt; const x = cam.x + fwd.x * p.ahead, z = cam.z + fwd.z * p.ahead, far = Math.hypot(x - p.c.x, z - p.c.z);
        if (!(far > p.step || p.l.dot(G.SUN) < p.sun || (p.dirty && p.t <= 0))) continue; if (drawn && far < p.half * 0.6) continue;
        p.t = p.wait; p.dirty = false; if (far > p.half) { p.dirty = true; p.t = 0.05; } /* after a jump the blocks that were out of reach a moment ago are not shown yet: once more in a moment */ p.l.copy(G.SUN); p.c.set(x, 0, z); this._draw(p, i, px); FAR.uFarB.value.setComponent(i, (px * (i ? 1.1 : 1.5) * Math.max(cot, 1) + 0.25) / (p.cam.far - p.cam.near)); drawn = true;
      }
      return drawn;
    }
    _draw(p, i, px) {
      const c = p.cam, R = this.r, S = this.scene, n = this.size, v = this.v; c.position.copy(p.c).addScaledVector(G.SUN, p.back); c.up.set(0, 1, 0); c.lookAt(p.c); c.updateMatrixWorld();
      // moved only in whole steps of the picture, so that the edges do not crawl from one drawing to the next
      const e = c.matrixWorld.elements, sx = e[0] * c.position.x + e[1] * c.position.y + e[2] * c.position.z, sy = e[4] * c.position.x + e[5] * c.position.y + e[6] * c.position.z;
      c.position.add(v.set(e[0], e[1], e[2]).multiplyScalar(Math.round(sx / px) * px - sx)).add(v.set(e[4], e[5], e[6]).multiplyScalar(Math.round(sy / px) * px - sy)); c.updateMatrixWorld(); c.updateProjectionMatrix();
      p.m.multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse.copy(c.matrixWorld).invert());
      const o = S.overrideMaterial, env = S.environment, rt = R.getRenderTarget(), au = R.shadowMap.autoUpdate, on0 = FAR.uFarOn.value, ac = R.autoClear;
      S.overrideMaterial = this.mat; R.shadowMap.autoUpdate = false; R.autoClear = false; FAR.tFar.value = null; FAR.uFarOn.value = 0;
      this.rt.viewport.set(i * n, 0, n, n); this.rt.scissor.set(i * n, 0, n, n); R.setRenderTarget(this.rt); R.clear(); R.render(S, c); R.setRenderTarget(rt);
      S.overrideMaterial = o; S.environment = env; R.shadowMap.autoUpdate = au; R.autoClear = ac; FAR.tFar.value = this.rt.depthTexture; FAR.uFarOn.value = on0;
    }
  }
  G.FarShadow = FarShadow;

  // ---------- light inside the cockpit: the sun comes in past the frames, the coaming and the pilot, and the open sky only reaches what
  // it can see. Two small depth maps of the interior, one from the sun and one from the glass, worked out relative to the eye.
  const CK = G.cabinU = { uCk: { value: 0 }, tCkS: { value: null }, tCkA: { value: null }, mCkS: { value: new T.Matrix4() }, mCkA: { value: new T.Matrix4() }, uCkD: { value: new T.Vector3(0, 1, 0) }, uCkP: { value: new T.Vector4(1 / 1024, 1 / 512, 0.3, 0.05) } };
  const CK_PARS = `varying vec3 vCkP; uniform float uCk; uniform highp sampler2DShadow tCkS; uniform highp sampler2DShadow tCkA; uniform mat4 mCkS; uniform mat4 mCkA; uniform vec3 uCkD; uniform vec4 uCkP;
    float ckH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float ckN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(ckH(i), ckH(i + vec3(1, 0, 0)), f.x), mix(ckH(i + vec3(0, 1, 0)), ckH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(ckH(i + vec3(0, 0, 1)), ckH(i + vec3(1, 0, 1)), f.x), mix(ckH(i + vec3(0, 1, 1)), ckH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    vec3 ckBump(vec3 N, float h){ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, N), b = cross(N, sx); float d = dot(sx, a); vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b); return normalize(abs(d) * N - g); }
    float ckS(vec2 q, float z){ return texture(tCkS, vec3(q, z)); }
    float ckA(vec2 q, float z){ return texture(tCkA, vec3(q, z)); }`;
  const FAB = { cloth: 'ckN(vCkP * 330.0) * 0.00035 + ckN(vCkP * vec3(1100.0, 900.0, 1000.0)) * 0.00018', leather: 'ckN(vCkP * 520.0) * 0.00032 + ckN(vCkP * 1300.0) * 0.00012', skin: 'ckN(vCkP * vec3(420.0, 700.0, 420.0)) * 0.00016 + ckN(vCkP * 1500.0) * 0.00009' };
  // The cockpit has a depth buffer to itself and is two metres deep, so it needs none of the logarithmic depth the outside world uses. Plain
  // depth lets the graphics chip skip surfaces that are hidden behind nearer ones instead of shading them all.
  const flat = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', ''); sh.fragmentShader = sh.fragmentShader.replace('#include <logdepthbuf_fragment>', ''); };
  G.nearDepth = function (mat) { if (mat.userData.ck) return; mat.userData.ck = true; mat.onBeforeCompile = flat; mat.customProgramCacheKey = () => 'neardepth'; mat.needsUpdate = true; };
  G.cabinLight = function (mat) {
    if (mat.userData.ck) return; mat.userData.ck = true; const fab = mat.userData.fab;
    mat.onBeforeCompile = (sh) => {
      flat(sh); Object.assign(sh.uniforms, CK); if (mat.userData.cabin) mat.userData.cabin(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCkP;').replace('#include <project_vertex>', '#include <project_vertex>\nvCkP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CK_PARS)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (fab ? '\nnormal = ckBump(normal, ' + FAB[fab] + ');' : ''))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (uCk > 0.5) {
          vec3 cp = -vViewPosition + nonPerturbedNormal * 0.005; vec3 q = (mCkS * vec4(cp, 1.0)).xyz; vec2 o = uCkP.xx * 1.5; q.z -= 0.0004;
          float s = (ckS(q.xy + o * vec2(-0.4, -1.0), q.z) + ckS(q.xy + o * vec2(1.0, -0.4), q.z) + ckS(q.xy + o * vec2(0.4, 1.0), q.z) + ckS(q.xy + o * vec2(-1.0, 0.4), q.z) + ckS(q.xy, q.z)) * 0.2;
          vec3 a = (mCkA * vec4(cp, 1.0)).xyz; float r = uCkP.w, k = 0.0; a.z -= 0.002;
          k += ckA(a.xy + r * vec2(0.9, 0.25), a.z) + ckA(a.xy + r * vec2(-0.75, 0.6), a.z) + ckA(a.xy + r * vec2(0.1, -0.95), a.z);
          k += ckA(a.xy + r * vec2(0.2, 0.45), a.z) + ckA(a.xy + r * vec2(-0.4, -0.25), a.z);
          vec3 am = mix(vec3(1.14, 0.97, 0.7) * uCkP.z, vec3(2.6, 2.3, 1.78), k * 0.2) * (0.7 + 0.3 * dot(nonPerturbedNormal, uCkD)); // shade is filled by light off the walls, which is warmer than the sky
          reflectedLight.directDiffuse *= s; reflectedLight.directSpecular *= s; reflectedLight.indirectDiffuse *= am; reflectedLight.indirectSpecular *= am;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.16, 0.22, 0.20) * uWx[${G.WX.S0}].w * (0.55 + 0.45 * k * 0.2); // floodlights, for flying at night
        }`);
    };
    mat.customProgramCacheKey = () => 'cabin|' + (fab || mat.userData.cabinKey || ''); mat.needsUpdate = true;
  };
  class CabinLight {
    constructor(renderer) {
      const mk = (n) => { const dt = new T.DepthTexture(n, n, T.UnsignedIntType); dt.format = T.DepthFormat; dt.minFilter = dt.magFilter = T.LinearFilter; dt.compareFunction = T.LessEqualCompare; return new T.WebGLRenderTarget(n, n, { depthTexture: dt, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); };
      this.r = renderer; this.a = mk(1024); this.b = mk(512); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.5, 6); this.cam.layers.set(3); this.s = new T.Scene(); this.s.matrixWorldAutoUpdate = false;
      this.s.overrideMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false }); G.nearDepth(this.s.overrideMaterial); this.bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); this.m = new T.Matrix4(); this.c = new T.Vector3(); this.f = new T.Vector3(); this.d = new T.Vector3(); this.e = new T.Vector3(); this.l = new T.Vector3(); CK.tCkS.value = this.a.depthTexture; CK.tCkA.value = this.b.depthTexture;
      [this.a, this.b].forEach((t) => { renderer.setRenderTarget(t); renderer.clear(); }); renderer.setRenderTarget(null); // with shadows off they are never drawn, and a shader refuses to run on a depth map that does not exist yet: the cockpit went missing
    }
    draw(rt, dir, out, view, keep) {
      const c = this.cam; c.position.copy(this.c).addScaledVector(dir, 3); c.up.copy(this.f); if (Math.abs(this.f.dot(dir)) > 0.95) c.up.set(0, 1, 0); c.lookAt(this.c); c.updateMatrixWorld(); c.updateProjectionMatrix();
      if (!keep) { this.r.setRenderTarget(rt); this.r.clear(); this.r.render(this.s, c); } out.multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(view.matrixWorld);
    }
    // P: the cockpit's own numbers { half, mid, sky, dim }; view: the pilot's camera
    update(cockpit, P, view, on) {
      CK.uCk.value = on ? 1 : 0; if (!on) return; const R = this.r, rt = R.getRenderTarget(), au = R.shadowMap.autoUpdate, h = P.half, c = this.cam;
      cockpit.updateWorldMatrix(true, true); this.s.children = [cockpit]; c.left = c.bottom = -h; c.right = c.top = h; R.shadowMap.autoUpdate = false;
      this.c.copy(P.mid).applyMatrix4(cockpit.matrixWorld); this.f.set(0, 0, -1).transformDirection(cockpit.matrixWorld);
      // the sun map is redrawn when the aircraft has turned by a quarter of a degree against the sun, or ten times a second for the moving hands
      const now = performance.now(), same = this.who === cockpit, l = this.e.copy(G.SUN).transformDirection(this.m.copy(cockpit.matrixWorld).invert()), hold = same && now - this.ts < 100 && l.distanceToSquared(this.l) < 2e-5 && Math.abs(P.move - this.mv) < 0.004; // or at once when the hands move, so their shadows go with them
      if (!hold) { this.ts = now; this.mv = P.move; this.l.copy(l); } this.draw(this.a, this.d.copy(this.l).transformDirection(cockpit.matrixWorld), CK.mCkS.value, view, hold); this.d.copy(P.sky).transformDirection(cockpit.matrixWorld); // the sky map is fixed to the cockpit, so it is only redrawn now and then for the moving arms
      const keep = same && now - this.t < 150; if (!keep) { this.t = now; this.who = cockpit; } this.draw(this.b, this.d, CK.mCkA.value, view, keep); CK.uCkD.value.copy(this.d).transformDirection(view.matrixWorldInverse);
      CK.uCkP.value.set(1 / 1024, 1 / 512, P.dim, 0.075 / (2 * h)); this.s.children = []; R.setRenderTarget(rt); R.shadowMap.autoUpdate = au;
    }
  }
  G.CabinLight = CabinLight;

  // ---------- HDR frame, bloom, tone mapping, shock-wave refraction
  const QVS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  // an invalid pixel (not a number) fails every comparison: it becomes black instead of growing into a glowing dot
  const VALID = 'vec3 valid(vec3 c){ return vec3(c.r > 0.0 ? c.r : 0.0, c.g > 0.0 ? c.g : 0.0, c.b > 0.0 ? c.b : 0.0); }';
  const qmat = (fs, u, add) => new T.ShaderMaterial({ uniforms: u, vertexShader: QVS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, blending: add ? T.AdditiveBlending : T.NoBlending, transparent: !!add });
  const LV = 5, NK = G.NEAR.toFixed(1);
  class Post {
    constructor(renderer, scene, samples) {
      this.air = true; this.shade = 0.8; this.key = -1.85; this.r = renderer; this.scene = scene; this.samples = samples; this.dt = 1 / 60; this.ok = !!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
      if (!this.ok) return;
      const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false };
      // nobody reads the depth of the frame, so it is not copied out with the colours
      this.rt = new T.WebGLRenderTarget(4, 4, Object.assign({}, o, { depthBuffer: true, samples })); renderer.properties.get(this.rt).__ignoreDepthValues = true; this.mips = []; for (let i = 0; i < LV; i++) this.mips.push(new T.WebGLRenderTarget(4, 4, o));
      this.quad = new T.Mesh(tri, null); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.Camera();
      this.first = qmat(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        ${VALID} vec3 g(vec2 o){ vec3 c = min(valid(texture2D(t, vUv + o * px).rgb), vec3(40.0)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.9, 2.6, l); return c / (1.0 + l * 0.25); }
        void main(){ vec3 c = (g(vec2(-1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0))) * 0.25; if (!(c.r + c.g + c.b < 1e4)) c = vec3(0.0); gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } });
      this.down = qmat(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 0.2; for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0); c += texture2D(t, vUv + d * px * 1.5).rgb * 0.2; } gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } });
      this.up = qmat(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0; c += (texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb) * 2.0;
          c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 16.0, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } }, true);
      this.fin = qmat(`uniform sampler2D t; uniform sampler2D b; uniform vec4 shock[2]; uniform vec4 shockK[2]; uniform vec3 upV; uniform vec2 tanF; uniform float seed; varying vec2 vUv;
        uniform int hzN; uniform vec4 hz[24]; uniform vec4 hzB; uniform vec4 hzO; uniform vec2 hzF; uniform sampler2D tNz; uniform sampler2D ry; uniform vec4 sunV; uniform vec3 sunC; uniform vec4 mv; uniform sampler2D tAo; uniform vec4 aoK; uniform sampler2D tEv; uniform vec3 uEv;
        ${VALID}
        void main(){ vec2 uv = vUv;
          // a shock front is a shell of dense air. It bends light only where the line of sight grazes it, so each pixel looks for the place where its ray passes the centre most closely; below the ground there is no such place
          vec3 ray = normalize(vec3((vUv * 2.0 - 1.0) * tanF, -1.0)); float lens = 0.0;
          for (int i = 0; i < 2; i++) if (shockK[i].x > 0.0) { vec3 C = shock[i].xyz; float r = shock[i].w, b = dot(C, ray); if (b <= 0.0 || dot(C, C) < r * r) continue; vec3 n = ray * b - C; float l = length(n), w = shockK[i].y, k = (l - r) / w; if (abs(k) > 1.0) continue;
            float g = 1.0 - abs(k), f = g * g * shockK[i].x * smoothstep(0.0, r * 0.05, dot(upV, ray * b) - shockK[i].z); vec2 o = n.xy / max(l, 1e-3); uv -= o * sin(k * 3.1416) * f * 0.0085 / vec2(tanF.x / tanF.y, 1.0); lens += (k < 0.0 ? 1.0 : -0.6) * f * shockK[i].w; }
          if (hzN > 0) { vec2 p = (vUv - 0.5) * vec2(tanF.x / tanF.y, 1.0); if (p.x > hzB.x && p.y > hzB.y && p.x < hzB.z && p.y < hzB.w) { // hot air behind the engines (js/vapour.js)
            float s = 0.0; for (int i = 0; i < 24; i++) { if (i >= hzN) break; vec2 d = (p - hz[i].xy) * hz[i].z; s += hz[i].w * exp(-dot(d, d) * 1.7); }
            if (s > 0.01) { vec2 q = (p - hzO.xy) * hzF.x, n = textureLod(tNz, q - hzO.zw, 3.0).rg + textureLod(tNz, q * 2.0 + vec2(hzO.w, -hzO.z) + 0.37, 3.0).ba * 0.5 - 0.75; vec3 g = valid(texture2D(t, vUv).rgb);
              uv += n * min(s, 1.0) * hzF.y * (1.0 - 0.85 * smoothstep(1.2, 3.0, max(g.r, max(g.g, g.b)))) / vec2(tanF.x / tanF.y, 1.0); } } } // the flame itself keeps its shape
          vec4 tx = texture2D(t, uv); vec3 c = valid(tx.rgb);
          // ground that rushes past close by smears while the shutter is open. How near it is stands in alpha (js/landlight.js); the aircraft travels with the camera and stays sharp
          if (mv.w > 0.0 && tx.a > 1.0) { float far = ${NK} / (tx.a - 1.0); if (far > mv.w) { vec3 P = ray * far, Q = P - mv.xyz; Q.z = min(Q.z, -1.0); vec2 d = (Q.xy / -Q.z - P.xy / -P.z) / tanF * 0.5; d *= smoothstep(mv.w, mv.w * 1.5, far) * min(1.0, 0.028 / max(length(d * vec2(tanF.x / tanF.y, 1.0)), 1e-5));
            if (dot(d, d) > 1.5e-6) { float n = 1.0, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5, lim = 1.0 + ${NK} / mv.w; for (int i = 0; i < 5; i++) { vec4 s = textureLod(t, uv + d * ((float(i) + 0.5 + j) / 5.0 - 0.5), 0.0); if (s.a < lim) { c += valid(s.rgb); n += 1.0; } } c /= n; } } }
          // corners and creases that see little of the sky are darker; full sunshine hides it, and so does the haze in between
          if (aoK.x > 0.0 && tx.a > 1.0) { float w0 = tx.a - 1.0, s = 0.0, n = 1e-4; for (int i = 0; i < 4; i++) { vec2 v = textureLod(tAo, uv + vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0) * aoK.zw, 0.0).rg; float k = exp(-abs(v.y - w0) / w0 * 24.0) + 1e-3; s += v.x * k; n += k; }
            float hz = aoK.y * ${NK} / w0, l = dot(c, vec3(0.3, 0.55, 0.15)); c *= 1.0 - (1.0 - s / n) * aoK.x * exp(-hz * hz) * (1.0 - 0.45 * smoothstep(0.25, 1.1, l)); }
          c += texture2D(b, uv).rgb * 0.3; c *= 1.0 + lens;
          // the sun in one's eyes: light scattered in the air and the lens, with the shadows of whatever stands before the sun drawn through it
          if (sunV.w > 0.0) { float s = max(dot(ray, sunV.xyz), 0.0), s2 = s * s, s8 = s2 * s2; s8 *= s8; float r = texture2D(ry, vUv).r; c += sunC * sunV.w * r * (s2 * s2 * 0.05 + s8 * s8 * 0.11 + pow(s, 90.0) * 0.16); }
          vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.34;
          if (uEv.z > 0.0) c *= exp2(clamp((uEv.x - texture2D(tEv, vec2(0.5)).r) * 0.5, uEv.y, uEv.z)); // the eye gets used to the light
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 o = gl_FragColor.rgb; o = mix(o, o * o * (3.0 - 2.0 * o), 0.22);
          { float l = dot(o, vec3(0.2126, 0.7152, 0.0722)), sh = (1.0 - l) * (1.0 - l); o = max(mix(vec3(l), o, 1.17), 0.0); o *= mix(vec3(1.018, 1.0, 0.972), vec3(0.975, 0.995, 1.03), sh * sh); } // as on film: cool shade, warm light
         
          o += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012; gl_FragColor = vec4(o, 1.0); }`, { tAo: { value: null }, aoK: { value: new T.Vector4() }, tEv: { value: null }, uEv: { value: new T.Vector3() }, t: { value: this.rt.texture }, b: { value: this.mips[0].texture }, shock: { value: [new T.Vector4(), new T.Vector4()] }, shockK: { value: [new T.Vector4(), new T.Vector4()] }, upV: { value: new T.Vector3() }, tanF: { value: new T.Vector2() }, seed: { value: 0 }, hzN: { value: 0 }, hz: { value: Array.from({ length: 24 }, () => new T.Vector4()) }, hzB: { value: new T.Vector4() }, hzO: { value: new T.Vector4() }, hzF: { value: new T.Vector2() }, tNz: { value: G.AF.noise() }, ry: { value: null }, sunV: { value: new T.Vector4() }, sunC: { value: new T.Vector3() }, mv: { value: new T.Vector4() } });
      // How shut in each point is, from the nearness that stands in alpha. Nearness runs evenly across any flat surface, however it is tilted, so two points on either side of a
      // third tell at once whether that one lies in a hollow: no normals are needed. The reach grows with distance: a hand's breadth on a wing, twenty metres between houses
      this.ao = new T.WebGLRenderTarget(4, 4, o); this.fin.uniforms.tAo.value = this.ao.texture;
      this.aoM = qmat(`uniform sampler2D t; uniform vec2 tanF; varying vec2 vUv;
        void main(){ float w0 = textureLod(t, vUv, 0.0).a - 1.0; if (w0 < ${NK} / 9000.0) { gl_FragColor = vec4(1.0, max(w0, 0.0), 0.0, 1.0); return; }
          float d = ${NK} / w0, R = clamp(d * 0.042, 0.1, 15.0), m = d / w0, lo = R * 0.05 + d * 0.0012, s = 0.0, j = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); vec2 r = R / d * 0.5 / tanF;
          for (int i = 0; i < 6; i++) { float a = (float(i) + j) * 2.61799, l = sqrt((float(i) + 0.35 + 0.6 * fract(j * 7.0)) / 6.0); vec2 o = vec2(cos(a), sin(a)) * r * l; float p = textureLod(t, vUv + o, 0.0).a - 1.0 - w0, q = textureLod(t, vUv - o, 0.0).a - 1.0 - w0, h = (p + q) * 0.5 * m;
            s += smoothstep(lo, lo + R * 0.45 * l, h) * (1.0 - smoothstep(0.6, 1.7, h / R)) * (1.0 - smoothstep(3.0, 8.0, max(abs(p), abs(q)) * m / R)); } /* a roof far in front of the street behind it does not shade that street */
          gl_FragColor = vec4(1.0 - s / 6.0 * (1.0 - smoothstep(5000.0, 9000.0, d)), w0, 0.0, 1.0); }`, { t: { value: null }, tanF: { value: new T.Vector2() } });
      // how bright the picture is on the whole, kept in a single point that follows slowly
      this.ev = new T.WebGLRenderTarget(1, 1, o); this.fin.uniforms.tEv.value = this.ev.texture; this.evNew = true;
      this.evM = qmat(`uniform sampler2D t; uniform float rate; uniform vec2 j; varying vec2 vUv;
        void main(){ float s = 0.0, n = 0.0; for (int y = 0; y < 8; y++) for (int x = 0; x < 12; x++) { vec4 c = textureLod(t, (vec2(float(x), float(y)) + j) / vec2(12.0, 8.0), 0.0); float l = dot(c.rgb, vec3(0.3, 0.55, 0.15)); if (!(l >= 0.0)) continue; float w = c.a < 1.01 ? 0.35 : c.a > ${NK} / 3.0 ? 0.1 : 1.0; s += log2(clamp(l, 0.002, 4.0)) * w; n += w; }
          gl_FragColor = vec4(s / max(n, 0.01), 0.0, 0.0, rate); }`, { t: { value: null }, rate: { value: 1 }, j: { value: new T.Vector2(0.5, 0.5) } });
      this.evM.blending = T.NormalBlending; this.evM.transparent = true;
      // from each point towards the sun: how much of the way is open sky
      this.ray = new T.WebGLRenderTarget(4, 4, o); this.fin.uniforms.ry.value = this.ray.texture;
      this.rays = qmat(`uniform sampler2D t; uniform vec2 sun; varying vec2 vUv;
        void main(){ vec2 d = sun - vUv; float l = length(d); d *= min(1.0, 0.75 / max(l, 1e-4)); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), s = 0.0, n = 0.0;
          for (int i = 0; i < 28; i++) { float k = (float(i) + j) / 28.0, w = 0.35 + k; vec2 q = clamp(vUv + d * k, 0.002, 0.998); s += w * (1.0 - min(textureLod(t, q, 0.0).a, 1.0)); n += w; }
          s /= n; gl_FragColor = vec4(s * s * (3.0 - 2.0 * s), 0.0, 0.0, 1.0); }`, { t: { value: null }, sun: { value: new T.Vector2() } });

      this.fin.toneMapped = true;
      // what the outside view leaves out: the places the cockpit will cover, drawn first as nothing but depth
      this.mask = new T.Scene(); this.mask.matrixWorldAutoUpdate = false; this.mask.overrideMaterial = new T.MeshBasicMaterial({ colorWrite: false }); this.clr = new T.Color();
      this.sz = new T.Vector2(); this.v = new T.Vector3();
    }
    size() {
      const s = this.r.getDrawingBufferSize(this.sz); if (this.rt.width === s.x && this.rt.height === s.y) return;
      this.rt.setSize(s.x, s.y); this.ray.setSize(Math.max(2, s.x >> 2), Math.max(2, s.y >> 2)); this.ao.setSize(Math.max(2, s.x >> 1), Math.max(2, s.y >> 1)); let w = s.x, h = s.y; this.mips.forEach((m) => { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); m.setSize(w, h); });
    }
    pass(mat, src, dst) { const R = this.r; mat.uniforms.t.value = src.texture; if (mat.uniforms.px) mat.uniforms.px.value.set(1 / src.width, 1 / src.height); this.quad.material = mat; R.setRenderTarget(dst); R.render(this.qs, this.qc); }
    render(camera, cockpit, shocks, haze, move) { // haze: from G.haze, or nothing; move: how far the camera travels while the shutter is open (metres in the world, w: what is nearer than this travels along), or nothing
      const R = this.r, M = this.mips, S = this.scene; this.size();
      const au = R.shadowMap.autoUpdate, ac = R.autoClear, D = G.depth; R.setRenderTarget(this.rt);
      if (cockpit) { // laid down first as bare depth, so that nothing outside is worked out behind it; then the world; then the cockpit itself, with the depth started afresh
        // (only plain solid parts, by the side that shows: anything else keeps the outside drawn behind it)
        if (!cockpit.userData.mask) { cockpit.userData.mask = true; cockpit.traverse((o) => { const m = o.material; if (o.isMesh && !o.isSkinnedMesh && !Array.isArray(m) && !m.transparent && !m.alphaTest && m.side !== T.BackSide && m.depthWrite) o.layers.enable(4); }); }
        const l = camera.layers.mask, fog = S.fog; R.getClearColor(this.clr); if (fog) R.setClearColor(fog.color, 1); // should a sample on the very edge be missed by the cockpit, it has the colour of haze
        cockpit.updateWorldMatrix(true, true); D.keep = true; R.shadowMap.autoUpdate = false; camera.layers.set(4); this.mask.children = [cockpit]; R.render(this.mask, camera); this.mask.children = []; camera.layers.mask = l; R.shadowMap.autoUpdate = au; R.autoClear = false; R.setClearColor(this.clr, 1);
        R.render(S, camera); D.keep = false; R.shadowMap.autoUpdate = false; R.clearDepth(); D.plain = true; camera.layers.set(1); const mu = S.matrixWorldAutoUpdate; S.matrixWorldAutoUpdate = false; R.render(S, camera); S.matrixWorldAutoUpdate = mu; camera.layers.mask = l; D.plain = false; // everything already stands where the pass before put it
      } else R.render(S, camera);
      R.shadowMap.autoUpdate = false;
      R.autoClear = false;
      this.pass(this.first, this.rt, M[0]); for (let i = 1; i < LV; i++) this.pass(this.down, M[i - 1], M[i]);
      for (let i = LV - 1; i > 0; i--) this.pass(this.up, M[i], M[i - 1]);
      const U = this.fin.uniforms; { const e = camera.matrixWorld.elements, y = Math.tan(camera.fov * 0.008727) / (camera.zoom || 1); U.upV.value.set(e[1], e[5], e[9]); U.tanF.value.set(y * camera.aspect, y); } U.seed.value = (U.seed.value + 7.3) % 97;
      // shock: centre as the camera sees it, radius. shockK: strength, thickness, ground level against the eye, how much the front shows as a pale line (weaker from the cockpit: this pass cannot tell the instrument panel from the view)
      for (let i = 0; i < 2; i++) { const s = shocks && shocks[i], u = U.shock.value[i], k = U.shockK.value[i]; k.x = 0; if (!s) continue; const v = this.v.copy(s.p).applyMatrix4(camera.matrixWorldInverse), d = v.length(); u.set(v.x, v.y, v.z, s.r); k.set(s.k * (cockpit ? 0.4 : 1), s.r * (s.gy === undefined ? 0.16 : 0.05) + d * 0.012, (s.gy === undefined ? -1e6 : s.gy) - camera.position.y, s.gy === undefined || cockpit ? 0 : 0.02); }
      U.hzN.value = haze ? haze.n : 0; if (haze) { U.hz.value = haze.d; U.hzB.value = haze.box; U.hzO.value = haze.o; U.hzF.value = haze.f; }
      { const K = G.Sky, v = this.v.copy(K.sun).transformDirection(camera.matrixWorldInverse), l = K.light, k = cockpit || !this.air || K.el < -1.2 ? 0 : K.seeSun * G.smoothstep(0.02, 0.25, -v.z); U.sunV.value.set(v.x, v.y, v.z, k); U.sunC.value.set(l[0], l[1] * 0.93, l[2] * 0.8);
        if (k > 0.01) { this.rays.uniforms.sun.value.set(v.x / -v.z / U.tanF.value.x * 0.5 + 0.5, v.y / -v.z / U.tanF.value.y * 0.5 + 0.5); this.pass(this.rays, this.rt, this.ray); } else U.sunV.value.w = 0; }
      // U.aoK: strength, thickness of the haze, half a step of the small picture. U.uEv: the brightness aimed at, and how far the picture may be darkened or lifted
      if (this.shade > 0) { this.aoM.uniforms.tanF.value.copy(U.tanF.value); this.pass(this.aoM, this.rt, this.ao); U.aoK.value.set(this.shade, S.fog ? S.fog.density : 0, 1 / this.ao.width, 1 / this.ao.height); } else U.aoK.value.x = 0;
      if (this.air) { const e = this.evM.uniforms, n = Math.max(G.Sky.night, G.smoothstep(14000, 75000, camera.position.y)); e.rate.value = this.evNew ? 1 : 1 - Math.exp(-this.dt * 1.6); this.evNew = false; e.j.value.set((U.seed.value * 0.618) % 1, (U.seed.value * 0.382) % 1); this.pass(this.evM, this.rt, this.ev); U.uEv.value.set(this.key, -0.35 + 0.25 * n, 0.75 - 0.55 * n); } else U.uEv.value.z = 0;
      U.mv.value.w = 0; if (move) { const v = this.v.set(move.x, move.y, move.z), m = v.length(); if (m > 1e-4) { v.transformDirection(camera.matrixWorldInverse).multiplyScalar(m); U.mv.value.set(v.x, v.y, v.z, move.w); } }
      this.pass(this.fin, this.rt, null); R.autoClear = ac; R.shadowMap.autoUpdate = au;
    }
  }
  G.Post = Post;
})();
