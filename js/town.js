// Oravento, the town whose buildings are models made in Blender (tools/town). Within NEAR metres a house is drawn with every window,
// shutter and railing as geometry; further off as a few dozen triangles with a picture of it, baked in Blender. All copies of a model
// are drawn in one go. A house that is hit is lifted out into a mesh of its own, like the other buildings (World._detach).
(function () {
  'use strict';
  const T = THREE, NEAR = 210, S0 = G.WX.S0, V3 = T.Vector3;
  const D = G.TOWNDATA, KIT = {}; let buf = null;
  const arr = (r, C) => { if (!buf) { const s = atob(D.bin), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); buf = u.buffer; D.bin = null; } return new C(buf, r[0], r[1]); };
  const metres = (a) => { const n = a.length / 4, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a[i * 4 + k] / D.pos; return o; };
  function kit(name) {
    if (KIT[name]) return KIT[name]; const m = D.models.find((q) => q.name === name), hp = arr(m.hi[0], Int16Array), hn = arr(m.hi[1], Int8Array), hc = arr(m.hi[2], Uint8Array).slice();
    for (let i = 0; i < hc.length; i += 4) hc[i + 3] += hp[i + 3] * 4 + hn[i + 3] * 16; // paint, corner of the pane, surface
    const near = new T.BufferGeometry(), far = new T.BufferGeometry();
    near.setAttribute('position', new T.BufferAttribute(metres(hp), 3)); near.setAttribute('normal', new T.BufferAttribute(hn, 4, true)); near.setAttribute('kCol', new T.BufferAttribute(hc, 4)); near.setIndex(new T.BufferAttribute(arr(m.hi[3], m.big ? Uint32Array : Uint16Array), 1));
    far.setAttribute('position', new T.BufferAttribute(metres(arr(m.lo[0], Int16Array)), 3)); far.setAttribute('normal', new T.BufferAttribute(arr(m.lo[1], Int8Array), 4, true)); far.setAttribute('kUv', new T.BufferAttribute(arr(m.lo[2], Uint16Array), 2, true)); far.setIndex(new T.BufferAttribute(arr(m.lo[3], Uint16Array), 1));
    const b = m.box; return (KIT[name] = { name, near, far, x0: b[0], x1: b[1], z0: b[2], z1: b[3], h: b[4] });
  }

  // ---------- the pictures for far off
  const blank = (r, g, b) => { const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; }, U = { tTown: { value: blank(150, 140, 125) }, tTownM: { value: blank(0, 0, 0) } };
  const pic = (f, key, srgb) => new T.TextureLoader().load('img/town/' + f + '.webp?v=1', (t) => { t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; U[key].value = t; });
  pic('far', 'tTown', true); pic('mask', 'tTownM', false);

  function material(env, near, own) {
    const m = new T.MeshStandardMaterial({ roughness: 0.88, metalness: 0, side: own ? T.DoubleSide : T.FrontSide }), H = G.HU.uHit.value.length;
    const mine = m.userData.own = { uOrg: { value: new V3() }, uMv: { value: own ? 1 : 0 }, uLv: { value: 0 }, uCr: { value: 0 }, uWall: { value: new T.Vector4(1, 1, 1, 0) }, uAcc: { value: new V3(1, 1, 1) } };
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, G.HU, G.Photo.U, U, mine);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
          #ifdef USE_INSTANCING
          attribute vec4 iWall; attribute vec3 iAcc;
          #else
          uniform vec4 uWall; uniform vec3 uAcc;
          #endif
          uniform vec3 uOrg; uniform float uMv; varying vec3 vWp, vWo, vLc, vAcc; varying vec4 vWall; flat varying vec3 vNl;
          ${near ? 'attribute vec4 kCol; varying vec3 vCol; varying vec2 vPane; flat varying float vSurf, vPaint;' : 'attribute vec2 kUv; varying vec2 vKuv;'}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vLc = position; vNl = normal; vec4 kp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          kp = instanceMatrix * kp; vWall = iWall; vAcc = iAcc;
          #else
          vWall = uWall; vAcc = uAcc;
          #endif
          vWp = (modelMatrix * kp).xyz; vWo = uMv > 0.5 ? position + uOrg : vWp;
          ${near ? 'float kc = kCol.a + 0.5; vSurf = floor(kc / 16.0); kc = mod(kc, 16.0); vPane = vec2(mod(floor(kc / 4.0), 2.0), floor(kc / 8.0)); vPaint = floor(mod(kc, 4.0)); vCol = kCol.rgb / 255.0;' : 'vKuv = kUv;'}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vWp, vWo, vLc, vAcc; varying vec4 vWall; flat varying vec3 vNl; ${near ? 'varying vec3 vCol; varying vec2 vPane; flat varying float vSurf, vPaint;' : 'varying vec2 vKuv; uniform sampler2D tTown, tTownM;'}
          uniform vec4 uHit[${H}]; uniform vec4 uHitT[${H}]; uniform int uHitN; uniform float uNow, uLv, uCr; ${G.Photo.PARS}
          vec2 gWb = vec2(0.0); vec3 gWt = vec3(1.0, 0.0, 0.0), gWu = vec3(0.0, 1.0, 0.0), gGlow = vec3(0.0); float gGlass = 0.0, gHot = 0.0, gMetal = 0.0;
          float fhash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
          ${G.ROOM}`)
        .replace('#include <color_fragment>', `
          { float dist = length(vWp - cameraPosition), id = 0.0, glass = 0.0, dmg = 0.0, hole = 0.0, soot = 0.0, hot = 0.0; vec3 c; vec4 sk = uWx[${S0}];
          vec2 tp = vec2(vLc.x + vLc.z, vLc.y); float tex = fnoise(tp * 0.4);
          for (int i = 0; i < ${H}; i++) { if (i >= uHitN) break; vec3 dv = vWo - uHit[i].xyz; float d = length(dv), R = uHit[i].w, age = uNow - uHitT[i].x, hr = uHitT[i].z; if (d > R * 1.25 || d > age * 340.0) continue;
            dmg = max(dmg, 1.0 - d / R * 0.9); hole = max(hole, 1.0 - d / (hr * (0.7 + 0.55 * tex + 0.25 * fnoise(tp * 1.5)))); vec3 sd = dv; sd.y *= sd.y > 0.0 ? 0.38 : 1.5; soot = max(soot, 1.0 - length(sd) / (hr * 2.7 + 1.0)); hot = max(hot, uHitT[i].y * exp(-age * 0.025) * (1.35 - d / (hr * 1.25))); }
          ${own ? 'if (uCr > 0.0 && fnoise(floor(tp / vec2(5.0, 3.7)) * 0.63 + 3.0) * 0.7 + 0.3 * tex < uCr) discard;' : ''}
          ${near ? `
          c = vCol * vCol * (0.8 * vCol + 0.2); if (vPaint > 1.5) c *= vAcc; else if (vPaint > 0.5) c *= vWall.rgb;
          if (vSurf > 6.5 && vSurf < 7.5) { glass = 1.0; id = fract(vCol.r + vWall.a); }
          else if (uPh > 0.0 && vSurf < 6.5) { // the photographs the rest of the game is made of
            float k = uPh * smoothstep(420.0, 200.0, dist); vec3 n = vNl; bool roof = n.y > 0.2; vec3 t = abs(n.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)); vec2 q = abs(n.y) > 0.96 ? vLc.xz : vec2(dot(vLc, t), vLc.y / sqrt(1.0 - n.y * n.y)); q += vWall.a * 7.0;
            float s = vSurf; if (s < 5.5) { vec4 a = phW(s, q / (s < 0.5 ? 3.1 : s < 1.5 ? 1.7 : s < 2.5 ? 4.6 : s < 3.5 ? 3.4 : 4.5)); float w = s < 0.5 ? 0.35 : 1.0; a.w *= w; c = phTint(c, a, k * w); 
              #ifndef USE_INSTANCING
              t = normalize(t);
              #else
              t = normalize(vec3(t.x, t.y, t.z));
              #endif
              gWb = a.xy * (s > 3.5 ? 0.8 : 0.6) * k * w; gWt = t; gWu = cross(n, t); if (gWu.y < 0.0) gWu = -gWu; }
            vec4 b = phW(2.0, q / vec2(17.0, 23.0) + vWall.a); b.w *= 0.4; c = phTint(c, b, (s > 3.5 ? 0.7 : 0.42) * uPh); } // rain streaks and stains
          if (vSurf > 7.5) gMetal = 1.0;` : `
          vec4 k = texture2D(tTown, vKuv), mk = texture2D(tTownM, vKuv); c = k.rgb * mix(vec3(1.0), vWall.rgb, mk.g) * mix(vec3(1.0), vAcc, mk.b * (1.0 - mk.r)); glass = mk.r; id = fract(mk.b / max(mk.r, 0.2) + vWall.a);
          if (uPh > 0.0) { vec3 n = vNl; vec3 t = abs(n.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)); vec2 q = abs(n.y) > 0.96 ? vLc.xz : vec2(dot(vLc, t), vLc.y); vec4 b = phW(2.0, q / vec2(17.0, 23.0) + vWall.a); b.w *= 0.4; c = phTint(c, b, (n.y > 0.2 ? 0.7 : 0.42) * uPh * (1.0 - glass) * smoothstep(6000.0, 2500.0, dist)); }`}
          float gone = step(0.22, max(dmg * 1.5 - id * 0.75 - 0.12, uLv > id * 0.98 ? 1.0 : 0.0));
          if (glass > 0.02) { float h2 = fract(id * 17.3), h3 = fract(id * 61.7), lit = step(id, sk.z) * step(0.001, sk.z); vec3 lamp = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.82, 0.58), h2), g = vec3(0.035, 0.036, 0.036) * (0.6 + h2), glow = lamp * lit * 0.55;
            ${near ? `vec3 V = (vWp - cameraPosition) / max(dist, 0.01), N = normalize(cross(dFdx(vWp), dFdy(vWp))); if (dot(N, V) > 0.0) N = -N; vec3 Tn = normalize(cross(vec3(0.0, 1.0, 0.0), N));
            g = room(vPane, vec3(dot(V, Tn) / 1.6 * 5.0, V.y / 2.0 * 5.0, max(-dot(V, N), 0.02)), h3, clamp(dist / 200.0 - 0.3, 0.0, 1.0)) * 0.75;
            float drape = h2 < 0.62 ? smoothstep(0.0, 0.02, abs(vPane.x - 0.5) - (0.18 + 0.24 * h3)) : 0.0, fold = 0.75 + 0.25 * sin(vPane.x * 75.0 + 2.0 * sin(vPane.y * 3.0)); if (h2 > 0.8) { drape = smoothstep(0.0, 0.02, vPane.y - (0.25 + 0.6 * h3)); fold = 0.8 + 0.2 * step(0.3, fract(vPane.y * 22.0)); }
            vec3 cloth = (h3 < 0.5 ? vec3(0.62, 0.6, 0.55) : vec3(0.5, 0.42, 0.32)) * fold; g = mix(g, cloth * 0.42 * (0.35 + 0.65 * vCol.g), drape * (1.0 - gone)); glow = lamp * lit * mix(0.18 + g * 2.2, cloth * 0.8, drape);` : ''}
            g *= 1.0 - 0.6 * gone; c = mix(c, g, glass); gGlass = glass * (1.0 - gone); gGlow = glow * glass * (1.0 - min(1.0, dmg * 1.6)) * step(uLv, 0.01); }
          soot = clamp(soot, 0.0, 1.0); float sm = smoothstep(0.0, 0.75, soot * (0.75 + 0.6 * tex)); c *= mix(1.0, 0.13, sm); gGlass *= 1.0 - sm * 0.7;
          if (hole > 0.0) { float edge = smoothstep(0.0, 0.16, hole), slab = 1.0 - smoothstep(0.1, 0.16, abs(fract(vWo.y / 3.2 + (tex - 0.5) * 0.3 * hole) - 0.5) * (1.0 + hole)); c = mix(vec3(0.2, 0.19, 0.175) * (0.3 + 1.1 * tex), mix(vec3(0.012, 0.011, 0.01), vec3(0.11, 0.1, 0.09) * (0.5 + tex), slab * 0.8), edge); gGlass = 0.0; }
          float em = fnoise(tp * vec2(0.55, 1.1) + 3.0) * 0.6 + fnoise(tp * 2.6 + vec2(0.0, -uNow * 0.35)) * 0.4; gHot = clamp(hot, 0.0, 1.2) * smoothstep(0.0, 0.35, hole) * smoothstep(0.52, 0.8, em) * (0.75 + 0.25 * sin(uNow * 7.0 + em * 30.0));
          diffuseColor.rgb = c; }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor - gMetal * 0.4, 0.09, gGlass);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (gWb.x != 0.0 || gWb.y != 0.0) normal = normalize(normal - (gWt.x * normalize(vKx) + gWt.y * normalize(vKy) + gWt.z * normalize(vKz)) * gWb.x - (gWu.x * normalize(vKx) + gWu.y * normalize(vKy) + gWu.z * normalize(vKz)) * gWb.y);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.6, 0.75, 0.1) * gHot + gGlow; if (uWx[${S0}].y > 0.0) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.30) * 0.16 * uWx[${S0}].y * exp(-max(vWo.y - 2.0, 0.0) / 9.0);`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, vec3(0.16, 0.18, 0.2), gGlass);');
      // the house's own axes as the eye sees them, for the grain of tiles and bricks
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nflat varying vec3 vKx, vKy, vKz;').replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          mat3 kA = mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix);
          #else
          mat3 kA = mat3(modelViewMatrix);
          #endif
          vKx = kA[0]; vKy = kA[1]; vKz = kA[2];`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec3 vKx, vKy, vKz;');
    };
    G.sunShadow(m); const key = 'town|' + near + '|' + own; m.customProgramCacheKey = () => key; if (env) { m.envMap = env; m.envMapIntensity = 1; } return m;
  }

  class Town {
    constructor(world, group) { this.w = world; this.group = group; this.sets = new Map(); this.at = new V3(1e9, 0, 0); this.lod = 0; this.dirty = true; }
    size(name) { return kit(name); }
    // put up one copy: rot as in b.rot, sx stretches it along its front; wall and accent are colours
    add(name, x, z, rot, sx, wall, accent, seed, o) {
      const K = kit(name), w = this.w, rc = Math.cos(rot), rs = Math.sin(rot), hw = (K.x1 - K.x0) / 2 * sx, hd = (K.z1 - K.z0) / 2, mx = (K.x1 + K.x0) / 2 * sx, mz = (K.z1 + K.z0) / 2, cx = x + mx * rc - mz * rs, cz = z + mx * rs + mz * rc, ex = hw * Math.abs(rc) + hd * Math.abs(rs), ez = hw * Math.abs(rs) + hd * Math.abs(rc), h = (o && o.ch) || K.h * 0.88, vol = hw * hd * 4 * h * 0.6;
      let s = this.sets.get(name); if (!s) this.sets.set(name, s = { K, L: [] }); const e = { x, z, r: Math.hypot(hw, hd), b: null, wall, accent, seed, sx, M: new T.Matrix4().set(rc * sx, 0, -rs, x, 0, 1, 0, 0, rs * sx, 0, rc, z, 0, 0, 0, 1) }; s.L.push(e);
      const b = e.b = Object.assign({ mesh: null, x: cx, z: cz, hw, hd, rot, rc, rs, ex, ez, h, top: K.h, vol, hp: 1 + vol / 50000, alive: true, scorched: false, ox0: x, oy0: 0, oz0: z, par: this.group, bm: null, rg: null, value: Math.max(1500, Math.round(vol * 0.5 * ((o && o.mult) || 1) / 100) * 100), name: null, airport: false, kind: 'bld', landmark: false, kit: this, copy: e, K }, o);
      b.maxHp = b.hp; w.buildings.push(b); w.targetCount++;
      for (let ix = Math.floor((cx - ex) / 250); ix <= Math.floor((cx + ex) / 250); ix++) for (let iz = Math.floor((cz - ez) / 250); iz <= Math.floor((cz + ez) / 250); iz++) { const k = ix + ',' + iz; let a = w.grid.get(k); if (!a) w.grid.set(k, a = []); a.push(b); }
      return b;
    }
    // once every house stands: the meshes
    ready() {
      const env = this.w.cityMat.envMap, near = material(env, true, false), far = material(env, false, false), hide = new T.MeshBasicMaterial(), all = []; this.sets.forEach((s) => s.L.forEach((e) => all.push(e)));
      const mid = all.reduce((v, e) => v.add(new V3(e.x, 0, e.z)), new V3()).multiplyScalar(1 / all.length), R = Math.max(...all.map((e) => Math.hypot(e.x - mid.x, e.z - mid.z) + 60)); this.mid = mid; this.R = R;
      this.sets.forEach((s) => {
        const mk = (geo, mat) => { const g = new T.BufferGeometry(), n = s.L.length; g.setIndex(geo.index); Object.keys(geo.attributes).forEach((k) => g.setAttribute(k, geo.attributes[k])); if (mat !== hide) { g.setAttribute('iWall', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iAcc', new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)); }
          const m = new T.InstancedMesh(g, mat, n); m.boundingSphere = new T.Sphere(mid.clone(), R); m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); return m; };
        s.near = mk(s.K.near, near); s.far = mk(s.K.far, far); s.cast = mk(s.K.far, hide); s.cast.layers.set(2); // only the sun sees this one: the plain shapes cast the shadows of the detailed ones too
        s.L.forEach((e, i) => { e.i = i; s.cast.setMatrixAt(i, e.M); }); this.fill(s.far, s.L); s.near.count = 1; s.near.setMatrixAt(0, s.L[0].M);
      });
      { const own = new T.Mesh(new T.BufferGeometry(), material(env, true, true)); own.visible = false; this.group.add(own); } // gets the shader of a house that is hit built while loading
    }
    fill(m, L) {
      const A = m.geometry.attributes, M = m.instanceMatrix.array, W = A.iWall.array, C = A.iAcc.array; L.forEach((e, i) => { e.M.toArray(M, i * 16); W[i * 4] = e.wall.r; W[i * 4 + 1] = e.wall.g; W[i * 4 + 2] = e.wall.b; W[i * 4 + 3] = e.seed; C[i * 3] = e.accent.r; C[i * 3 + 1] = e.accent.g; C[i * 3 + 2] = e.accent.b; });
      m.count = L.length; m.visible = L.length > 0; m.instanceMatrix.needsUpdate = A.iWall.needsUpdate = A.iAcc.needsUpdate = true;
    }
    // who is drawn how, worked out again when the eye has moved on a little
    view(cam, lod) {
      if (!this.dirty && this.at.distanceToSquared(cam) < 225 && Math.abs(lod / this.lod - 1) < 0.08) return; const lim = NEAR * lod, away = Math.hypot(cam.x - this.mid.x, cam.y, cam.z - this.mid.z) - this.R > lim + 20; if (away && this.away && !this.dirty) return; // nothing near by, before and now
      this.away = away; this.at.copy(cam); this.lod = lod; this.dirty = false;
      this.sets.forEach((s) => { const N = [], F = []; s.L.forEach((e) => { if (e.b.mesh || !e.b.alive) return; (Math.hypot(e.x - cam.x, Math.max(0, cam.y - s.K.h), e.z - cam.z) - e.r < lim ? N : F).push(e); }); this.fill(s.near, N); this.fill(s.far, F); });
    }
    // World._detach: the house as a mesh of its own, so that it can fall. Turned already, as the others are
    lift(b) {
      const e = b.copy, s = this.sets.get(b.K.name), src = b.K.near, g = new T.BufferGeometry(), p = src.attributes.position.array.slice(), n0 = src.attributes.normal.array, n = new Float32Array(p.length);
      for (let i = 0, k = 0; i < p.length; i += 3, k += 4) { const x = p[i] * e.sx, z = p[i + 2], u = n0[k] / 127, v = n0[k + 2] / 127; p[i] = x * b.rc - z * b.rs; p[i + 2] = x * b.rs + z * b.rc; n[i] = u * b.rc - v * b.rs; n[i + 1] = n0[k + 1] / 127; n[i + 2] = u * b.rs + v * b.rc; }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('kCol', new T.BufferAttribute(src.attributes.kCol.array.slice(), 4)); g.setIndex(new T.BufferAttribute(src.index.array.slice(), 1)); g.computeBoundingSphere();
      const mat = material(this.w.cityMat.envMap, true, true), U2 = mat.userData.own; U2.uOrg.value.set(b.ox0, 0, b.oz0); U2.uWall.value.set(e.wall.r, e.wall.g, e.wall.b, e.seed); U2.uAcc.value.set(e.accent.r, e.accent.g, e.accent.b);
      const m = new T.Mesh(g, mat); m.layers.enable(2); m.position.set(b.ox0, 0, b.oz0); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.group.add(m); b.mesh = m;
      s.cast.setMatrixAt(e.i, new T.Matrix4().makeScale(0, 0, 0)); s.cast.instanceMatrix.needsUpdate = true; this.dirty = true; this.w.farDirty = true; return m;
    }
    // World._panes: its windows in world coordinates
    panes(b) {
      const g = b.K.near, P = g.attributes.position.array, C = g.attributes.kCol.array, X = g.index.array, tri = [], col = [], area = []; let sum = 0;
      for (let i = 0; i < X.length; i += 3) { if (C[X[i] * 4 + 3] >> 4 !== 7) continue; const q = []; for (let k = 0; k < 3; k++) { const j = X[i + k] * 3, x = P[j] * b.copy.sx, z = P[j + 2]; q.push(b.ox0 + x * b.rc - z * b.rs, P[j + 1], b.oz0 + x * b.rs + z * b.rc); }
        const ux = q[3] - q[0], uy = q[4] - q[1], uz = q[5] - q[2], vx = q[6] - q[0], vy = q[7] - q[1], vz = q[8] - q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 0.05) continue; sum += l / 2; area.push(sum); tri.push(q.concat([nx / l, ny / l, nz / l])); col.push([0.3, 0.36, 0.4]); }
      return { tri, col, area, sum };
    }
  }
  G.Town = Town;
})();
