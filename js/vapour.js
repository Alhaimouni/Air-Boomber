// Two things the air does round a jet: the white cloud that stands on the wings in a hard turn, and the hot air behind the engines that bends the picture.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, smooth = G.smoothstep;

  // ---------- the cloud over the wings. Hard-working wings thin the air above them so much that its moisture turns to mist for as long as it takes to cross
  // the wing. The mist is added up along the line of sight through a box over the aircraft. A small map of the aircraft seen from above tells
  // the shader where the skin is (r: everything solid, g: the wing), where mist forms (b) and how deep it stands (a)
  const NX = 64, NZ = 128;
  function chart(m, spec) {
    const ud = m.userData, half = spec.span / 2 * 1.04, z0 = -spec.length * 0.5, z1 = spec.length * 0.62, H = new Float32Array(NX * NZ).fill(-99), W = new Float32Array(NX * NZ).fill(-99), off = new Set([ud.cockpit, ud.fp, ud.gear].concat(ud.flames || [], ud.stores || []).filter(Boolean)), v = new V3(), sx = NX / half, sz = NZ / (z1 - z0);
    m.updateMatrixWorld(true); const inv = new T.Matrix4().copy(m.matrixWorld).invert(), mm = new T.Matrix4();
    (function walk(o) {
      if (off.has(o) || !o.visible) return; o.children.forEach(walk); if (!o.isMesh || o.material.transparent || o.material.isShaderMaterial || o.material.visible === false) return;
      const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, Q = new Float32Array(P.count * 3); mm.multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mm); Q[i * 3] = v.x * sx - 0.5; Q[i * 3 + 1] = v.y; Q[i * 3 + 2] = (v.z - z0) * sz - 0.5; }
      for (let i = 0; i < n; i += 3) {
        const a = (I ? I.getX(i) : i) * 3, b = (I ? I.getX(i + 1) : i + 1) * 3, c = (I ? I.getX(i + 2) : i + 2) * 3, ax = Q[a], az = Q[a + 2], bx = Q[b] - ax, bz = Q[b + 2] - az, cx = Q[c] - ax, cz = Q[c + 2] - az, x0 = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx))), x1 = Math.min(NX - 1, Math.floor(ax + Math.max(0, bx, cx))), y0 = Math.max(0, Math.ceil(az + Math.min(0, bz, cz))), y1 = Math.min(NZ - 1, Math.floor(az + Math.max(0, bz, cz))), det = bx * cz - cx * bz;
        // steep little faces (fins) fall between the points of the map: mark the nearest one
        if (x1 < x0 || y1 < y0 || Math.abs(det) < 1e-5) { const i0 = Math.round(ax), j0 = Math.round(az); if (i0 >= 0 && i0 < NX && j0 >= 0 && j0 < NZ) { const k = j0 * NX + i0; if (Q[a + 1] > H[k]) H[k] = Q[a + 1]; } continue; }
        const flat = Math.abs(Q[b + 1] - Q[a + 1]) + Math.abs(Q[c + 1] - Q[a + 1]) < 1.2 * Math.max((x1 - x0 + 2) / sx, (y1 - y0 + 2) / sz);
        for (let z = y0; z <= y1; z++) for (let x = x0; x <= x1; x++) { const px = x - ax, pz = z - az, s = (px * cz - cx * pz) / det, t = (bx * pz - px * bz) / det; if (s < -1e-4 || t < -1e-4 || s + t > 1.0002) continue; const y = Q[a + 1] + s * (Q[b + 1] - Q[a + 1]) + t * (Q[c + 1] - Q[a + 1]), k = z * NX + x; if (y > H[k]) H[k] = y; if (flat && y > W[k]) W[k] = y; }
      }
    })(m);
    // front and back edge of the wing at every distance from the middle: the longest solid stretch, ended by the line of the flaps
    const tp = ud.tipAft || new V3(half * 0.95, 0, spec.length * 0.15), fl = (ud.flapTips || []).find((q) => q[0] > 0), wy = ud.tipAt ? ud.tipAt.y : tp.y, mean = spec.S / spec.span * 0.75 /* a wing is never narrower than this, whichever way it is swept */, LE = [], TE = [];
    for (let i = 0; i < NX; i++) {
      let a = 0, b = 0, s = -1; for (let j = 0; j <= NZ; j++) { const on = j < NZ && H[j * NX + i] > -90; if (on && s < 0) s = j; if (!on && s >= 0) { if (j - s > b - a) { a = s; b = j; } s = -1; } }
      const x = (i + 0.5) / sx, line = fl && Math.abs(tp.x - fl[0]) > 0.2 ? tp.z + (fl[2] - tp.z) * clamp((tp.x - x) / (tp.x - fl[0]), 0, 1.6) : tp.z; LE.push(b > a ? z0 + a / sz : null); TE.push(b > a ? Math.max(Math.min(z0 + b / sz, line + 0.15), z0 + a / sz + Math.min((b - a) / sz * 0.9, mean)) : null);
    }
    const root = Math.min(NX - 1, Math.max(2, Math.round(0.3 * half * sx))), wide = Math.min(NX - 1, Math.round(0.42 * half * sx)), dz = LE[root] != null && LE[wide] != null ? (LE[wide] - LE[root]) / (wide - root) : 0;
    for (let i = 0; i < root; i++) { LE[i] = Math.max(LE[i] == null ? -1e3 : LE[i], LE[root] - Math.max(0, dz) * (root - i) * 0.8); if (TE[i] == null || TE[i] < TE[root]) TE[i] = TE[root]; }
    const D = new Uint16Array(NX * NZ * 4), hf = T.DataUtils.toHalfFloat, sc = spec.span / 11, up = Math.pow(sc, 0.6); let hi = -9, lo = 9, zA = 1e3, zB = -1e3;
    for (let i = 0; i < NX; i++) { let last = wy; const x = (i + 0.5) / sx, r = x / (spec.span / 2);
      for (let j = 0; j < NZ; j++) {
        const k = j * NX + i, z = z0 + (j + 0.5) / sz, le = LE[i], te = TE[i]; let b = 0, d = 0.2; const c = le == null ? 9 : (z - le) / Math.max(0.3, te - le);
        if (c > -0.2 && c < 1 && W[k] > -90 && Math.abs(W[k] - wy) < 1.6 * sc) last = W[k];
        if (c > -0.05 && c < 1.9) { // thin at the front edge, deepest over the middle, torn off behind. The roots, where the vortices of the strakes run, carry the most
          const st = Math.exp(-Math.pow((r - 0.27) / 0.13, 2)); b = smooth(0.0, 0.22, c) * (1 - smooth(0.62, 1.55, c)) * (1 - smooth(0.72, 0.99, r)) * (0.42 + 0.35 * (1 - r) + 0.55 * st) * (r < 0.1 ? 0.55 + 4.5 * r : 1);
          d = up * (0.2 + 0.28 * smooth(0, 1, c) + 0.42 * st * smooth(0, 0.9, c)) * (1.15 - 0.6 * r); if (b > 0.01) { hi = Math.max(hi, last + d * 1.9); lo = Math.min(lo, last - 0.15); zA = Math.min(zA, z); zB = Math.max(zB, z); }
        }
        D[k * 4] = hf(Math.max(H[k], -6)); D[k * 4 + 1] = hf(last); D[k * 4 + 2] = hf(b); D[k * 4 + 3] = hf(d);
      } }
    const t = new T.DataTexture(D, NX, NZ, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
    return { t, half, z0, z1, lo, hi, zA, zB };
  }

  const VS = `#include <common>
    #include <logdepthbuf_pars_vertex>
    uniform float uD; varying vec3 vP;
    void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
      // the whole cloud stands at the distance of its nearest corner: fins and tail in front of it hide it, the wing under it does not
      #ifdef REV_DEPTH
        gl_Position.z = -0.5 * projectionMatrix[3][2] * gl_Position.w / uD;
      #else
        #ifdef USE_LOGDEPTHBUF_EXT
          vFragDepth = 1.0 + uD;
        #endif
      #endif
    }`;
  const FS = `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D tMap; uniform sampler2D tNz; uniform vec3 uE; uniform vec3 uLo; uniform vec3 uHi; uniform vec3 uM; uniform vec4 uK; uniform vec4 uFl; uniform vec3 cSun; uniform vec3 cSky; uniform float uN; varying vec3 vP;
    float rise(float x){ float t = clamp((abs(x) - uFl.x) * uFl.y, 0.0, 1.1); return (x > 0.0 ? uFl.z : uFl.w) * t * t * (1.4 - 0.4 * t); }
    void main(){
      #include <logdepthbuf_fragment>
      vec3 d = normalize(vP - uE), iv = 1.0 / (d + vec3(1e-6)), a = (uLo - uE) * iv, b = (uHi - uE) * iv, mn = min(a, b), mx = max(a, b); float t0 = max(max(mn.x, mn.y), max(mn.z, 0.0)), t1 = min(mx.x, min(mx.y, mx.z)); if (t1 <= t0) discard;
      float dt = (t1 - t0) / uN, T = 1.0, j = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5453); vec3 sum = vec3(0.0);
      for (float i = 0.0; i < 28.0; i++) {
        if (i >= uN) break; vec3 p = uE + d * (t0 + dt * (i + j)); float y = p.y - rise(p.x); vec4 q = texture2D(tMap, vec2(abs(p.x) * uM.x, (p.z - uM.y) * uM.z));
        if (y < q.r - 0.12) { if (y > q.r - 6.0) break; continue; } // the skin: nothing behind it is seen
        float h = (y - q.g) / q.a; if (q.b < 0.004 || h > 2.2) continue; float body = q.b * exp(-h * h * 1.1) * smoothstep(-0.7, 0.05, h) * (1.0 - smoothstep(uFl.x * 1.0, uFl.x * 1.6 + 0.4, abs(p.x)) * uK.w);
        // wisps drawn out along the flow and carried aft with it
        float n = texture2D(tNz, vec2(p.x * 0.16 + y * 0.11, p.z * 0.045 - uK.y) * uK.z).r * 0.62 + texture2D(tNz, vec2(p.x * 0.43 - y * 0.3, p.z * 0.12 - uK.y * 2.0) * uK.z + 0.31).g * 0.38;
        float den = clamp(body * uK.x * 2.0 - (n - 0.22) * 1.55, 0.0, 1.0); if (den <= 0.0) continue;
        float al = 1.0 - exp(-den * dt * 2.6 * uK.z), up = clamp(0.25 + 0.55 * h + 1.1 * (0.55 - n), 0.0, 1.0); sum += T * al * (cSun * (0.3 + 0.7 * up) + cSky); T *= 1.0 - al; if (T < 0.03) break; }
      float A = 1.0 - T; if (A < 0.004) discard; gl_FragColor = vec4(sum, A);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const box = new T.BoxGeometry(1, 1, 1), _v = new V3(), _i = new T.Matrix4();
  // hangs the cloud on the player's aircraft; called while the flight is set up
  function mount(m, spec) {
    if (spec.rocket || spec.space) return; const C = chart(m, spec); if (!(C.zB > C.zA)) return; const U = { tMap: { value: C.t }, tNz: { value: G.AF.noise() }, uE: { value: new V3() }, uLo: { value: new V3(-C.half, C.lo, C.zA) }, uHi: { value: new V3(C.half, C.hi, C.zB) }, uM: { value: new V3(1 / C.half, C.z0, 1 / (C.z1 - C.z0)) }, uK: { value: new T.Vector4(0, 0, clamp(11 / spec.span, 0.2, 1.3), 0) }, uFl: { value: new T.Vector4(1, 0, 0, 0) }, cSun: { value: new V3() }, cSky: { value: new V3() }, uN: { value: 20 }, uD: { value: 10 } };
    const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: T.BackSide, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const lo = U.uLo.value, hi = U.uHi.value, top = hi.y, y = G.Flex.TYPES[spec.id], room = 0.5 + (y ? y[1] * 4.5 : 0), g = box.clone(); g.scale(hi.x - lo.x, hi.y - lo.y + room, hi.z - lo.z); g.translate(0, (hi.y + room + lo.y) / 2, (hi.z + lo.z) / 2); // room for wings that bend up
    const o = new T.Mesh(g, mat); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; o.matrixAutoUpdate = false; m.add(o); m.userData.wingCloud = { o, U, top, k: 0, warm: true };
  }
  // how much mist the wings make now, 0 to 1. The pull of the wing on the air (pascals) against how damp the air is
  function want(f, spec, wx) {
    if (f.onGround || f.crashed) return 0; const y = f.pos.y, wet = wx && wx.active ? clamp(wx.air.rain / 5 + wx.air.cloud * 0.6, 0, 1) : 0, load = Math.max(0, f.nz) * spec.mass * 9.81 / spec.S * Math.min(2, 1.225 / G.atmosphere(y).rho), near = smooth(0.72, 0.95, f.mach) * (1 - smooth(1.05, 1.3, f.mach)), lo = 13000 - 4500 * wet - 1500 * near;
    return smooth(lo, lo + 12000, load) * (1 - smooth(3000, 8500, y) * (1 - 0.6 * wet)) * (1 - 0.5 * smooth(1.1, 1.5, f.mach));
  }
  function frame(m, f, spec, dt, sweep, wx) {
    const C = m.userData.wingCloud; if (!C) return; const w = want(f, spec, wx), u = C.U; C.k += (w - C.k) * (1 - Math.exp(-dt * (w > C.k ? 7 : 4.5))); C.o.visible = C.k > 0.02 || C.warm; if (!C.o.visible) return; C.warm = false;
    const K = G.Sky, l = K.light, a = K.amb, F = G.Flex.U.uFx.value; u.uK.value.x = C.k; u.uK.value.y = (u.uK.value.y + dt * 1.5) % 100; u.uK.value.w = m.userData.swing ? smooth(0.12, 0.45, Math.abs(sweep || 0)) : 0; u.uFl.value.copy(F);
    u.cSun.value.set(1.15 * l[0], 1.08 * l[1], 0.98 * l[2]); u.cSky.value.set(0.24 * a[0], 0.28 * a[1], 0.34 * a[2]); u.uN.value = G.fx.quality >= 1 ? 26 : G.fx.quality > 0.5 ? 18 : 12;
  }
  // the eye, worked out here because the numbers of the world are too large for the graphics chip to turn round exactly
  function view(m, cam) {
    const C = m.userData.wingCloud; if (!C || !C.o.visible) return; const u = C.U, lo = u.uLo.value, hi = u.uHi.value; _i.copy(m.matrixWorld).invert(); u.uE.value.copy(cam.position).applyMatrix4(_i); const F = G.Flex.U.uFx.value; hi.y = C.top + Math.max(0, F.z, F.w) * 1.1; let D = 1e9;
    for (let i = 0; i < 8; i++) { _v.set(i & 1 ? hi.x : lo.x, i & 2 ? C.top : lo.y, i & 4 ? hi.z : lo.z).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse); D = Math.min(D, -_v.z); } u.uD.value = Math.max(D, cam.near * 1.5);
  }
  G.Vapour = { mount, frame, view, want };

  // ---------- hot air behind the engines. A chain of soft discs along every jet, in screen terms, for the last pass in render.js, which shifts the picture inside
  // them: [x, y, 1 / radius, strength], heights of the picture as unit. Nothing hides them, so they fade out when seen from ahead, where the aircraft would
  const MAX = 24, H = { n: 0, d: Array.from({ length: MAX }, () => new T.Vector4()), box: new T.Vector4(), o: new T.Vector4(), f: new T.Vector2() }, _a = new V3(), _b = new V3(), _z = new V3(); let sx = 0, sy = 0;
  function jets(m, spec) {
    if (m.userData.jets) return m.userData.jets; const fan = !(m.userData.nozzles || []).length && spec.thrustAB <= 0, r = m.userData.soot || clamp(spec.span * 0.02, 0.5, 1.3), L = [];
    (m.userData.engines || []).forEach((e) => { const q = L.find((p) => Math.hypot(p.x - e[0], p.y - e[1]) < r * 4.2 && p.n < 2 && p.x * e[0] > 0); if (q) { q.x = (q.x + e[0]) / 2; q.y = (q.y + e[1]) / 2; q.r = r * 1.5; q.n++; } else L.push({ x: e[0], y: e[1], z: e[2], r, n: 1 }); });
    return (m.userData.jets = { L: L.slice(0, 6), fan });
  }
  G.haze = function (m, f, spec, cam, dt, h) {
    if (spec.rocket || spec.space || !m.visible) return null; const J = jets(m, spec), n = J.L.length, rho = Math.min(1, G.atmosphere(f.pos.y).rho / 1.225), k = clamp((Math.min(0.12, f.rpm) + 0.75 * f.rpm + 0.35 * f.ab) * (J.fan ? 0.6 : 1) * Math.pow(rho, 0.5), 0, 1.1); if (!n) return null;
    _z.set(0, 0, 1).applyQuaternion(m.quaternion); _a.copy(m.position).sub(cam.position).normalize(); const tail = -_a.dot(_z), face = smooth(-0.35, 0.05, tail); // 1 from behind and the side, 0 from ahead; straight from behind the wobble is weaker, or it would bend the nozzle
    if (face * k < 0.02) return null; const tan = Math.tan(cam.fov * 0.008727), N = Math.min(6, Math.floor(MAX / n)), B = H.box.set(9, 9, -9, -9), as = cam.aspect; let c = 0, big = 0, ax = 0, ay = 0, ox = 0, oy = 0;
    J.L.forEach((e) => { const len = e.r * (13 + 12 * f.ab); let px = 0, py = 0, d0 = 0;
      for (let i = 0; i < N; i++) { const s = (i + 0.6) / N; _b.set(e.x, e.y + G.Flex.at(e.x, e.z), e.z + len * s).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse); const D = -_b.z; if (i === 0) d0 = D; if (D < 2 || D < d0 * 0.45) break;
        const x = _b.x / (2 * tan * D) , y = _b.y / (2 * tan * D), r = e.r * (1.25 + 2.3 * s) / (2 * tan * D); H.d[c].set(x, y, 1 / r, k * face * smooth(0, 0.3, s) * (1 - 0.75 * s) * 0.8); c++; if (i) { ax += x - px; ay += y - py; } else { big = Math.max(big, e.r / (2 * tan * D)); ox = x; oy = y; } px = x; py = y; B.x = Math.min(B.x, x - r * 1.7); B.y = Math.min(B.y, y - r * 1.7); B.z = Math.max(B.z, x + r * 1.7); B.w = Math.max(B.w, y + r * 1.7); } });
    if (!c || big * h < 1.2) return null; H.n = c; const al = Math.hypot(ax, ay) || 1, g = Math.min(1, al / (big * 4)); sx = (sx + dt * 1.3 * g * ax / al) % 10; sy = (sy + dt * (1.3 * g * ay / al + 0.35)) % 10; H.o.set(ox, oy, sx, sy); H.f.set(1 / (big * 5), Math.min(big * 0.85, 0.021) * (0.4 + 0.6 * g) * (2.2 - 1.5 * smooth(0.72, 0.97, tail)) * (J.fan ? 0.4 : 1)); return H;
  };
})();
