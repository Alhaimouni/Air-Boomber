// What there is to see on a trip to the Moon: the ground round the landing site with its craters, boulders, pad and base, the Earth as it
// shrinks to a ball in the black sky, and sunlight without air.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, smooth = G.smoothstep, mix = G.lerp, M = G.MOON, S = M.site, R = M.r, RE = 6371000;
  const N = 256, A = S.half, W0 = 0.035, PAD = S.pad;
  const warp = (t) => Math.sign(t) * A * (W0 * Math.abs(t) + (1 - W0) * Math.abs(t * t * t)); // grid lines: 3 m apart at the pad, 280 m at the edge
  const unwarp = (x) => { const a = Math.min(1, Math.abs(x) / A); let t = Math.cbrt(a); for (let i = 0; i < 7; i++) t -= (W0 * t + (1 - W0) * t * t * t - a) / (W0 + 3 * (1 - W0) * t * t); return Math.sign(x) * clamp(t, 0, 1); };
  // [x, z, radius, height] of everything at the base that a lander could hit
  const BLOCKS = [[-52, -78, 11, 9], [-28, -96, 11, 9], [2, -104, 11, 9], [52, -86, 7, 24], [70, -62, 9, 7], [92, -72, 9, 7], [-84, -52, 6, 10], [-92, -66, 6, 10], [34, -58, 4, 4]];
  let H = null, group = null, ground = null, globe = null, halo = null, blink = [], hidden = null, scene = null, moon = null;
  const G2 = (i, j) => H[j * (N + 1) + i];

  // ---------- the ground
  function relief() {
    H = new Float32Array((N + 1) * (N + 1)); const r = G.rng(1969), xs = Array.from({ length: N + 1 }, (_, i) => warp(i / N * 2 - 1)), cell = (d) => { const t = Math.abs(unwarp(d)); return A * (W0 + 3 * (1 - W0) * t * t) * 2 / N; };
    const pit = (cx, cz, q, k) => { // a bowl with a raised rim
      const a = clamp(Math.floor((unwarp(cx - q * 2.6) + 1) / 2 * N), 0, N), b = clamp(Math.ceil((unwarp(cx + q * 2.6) + 1) / 2 * N), 0, N), c = clamp(Math.floor((unwarp(cz - q * 2.6) + 1) / 2 * N), 0, N), d = clamp(Math.ceil((unwarp(cz + q * 2.6) + 1) / 2 * N), 0, N), dep = q * 0.30 * k, rim = q * 0.075 * k;
      for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const x = Math.hypot(xs[i] - cx, xs[j] - cz) / q; if (x < 2.6) H[j * (N + 1) + i] += x < 1 ? -dep + (dep + rim) * Math.pow(x, 2.3) : rim * Math.exp(-(x - 1) * 3.2) * (1 - (x - 1) / 1.6); }
    };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = xs[i], z = xs[j], d = Math.hypot(x, z), a = 1 - Math.abs(G.fbm(x / 5200 + 9, z / 5200 + 4, 5) * 2 - 1);
      H[j * (N + 1) + i] = (G.fbm(x / 2600 + 3, z / 2600 + 8, 5) - 0.5) * 230 + (G.fbm(x / 420, z / 420 + 20, 4) - 0.5) * 34 + a * a * a * 620 * smooth(2300, 6200, d); // plains, with highlands all round
    }
    for (let n = 0; n < 900; n++) { const d = Math.sqrt(r()) * 10500, a = r() * 6.283, q = Math.min(1100, 26 * Math.pow(r() + 0.0008, -0.62)), x = Math.cos(a) * d, z = Math.sin(a) * d; if (d < q * 1.5 + 330 || q < cell(d) * 2.1) continue; pit(x, z, q, q > 300 ? 0.62 : 0.9); }
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const d = Math.hypot(xs[i], xs[j]), e = Math.max(Math.abs(xs[i]), Math.abs(xs[j])), k = j * (N + 1) + i; H[k] = H[k] * smooth(130, 900, d) * (1 - smooth(8600, 11300, e)); }
    for (let n = 0; n < 150; n++) { const d = 46 + Math.pow(r(), 0.8) * 620, a = r() * 6.283, q = 5 + 22 * Math.pow(r(), 3) * Math.min(1, d / 200), x = Math.cos(a) * d, z = Math.sin(a) * d; if (d < PAD + q * 2.7 || BLOCKS.some((b) => Math.hypot(b[0] - x, b[1] - z) < b[2] + q * 2.7) || q < cell(d) * 1.8) continue; pit(x, z, q, 0.75); }
    for (let i = 0; i <= N; i++) [i, N * (N + 1) + i, i * (N + 1), i * (N + 1) + N].forEach((k) => { H[k] = -70; }); // tucked under the round Moon at the edge
    M.height = (x, z) => { if (x * x + z * z < PAD * PAD) return 0.35; const u = clamp((unwarp(x) + 1) / 2 * N, 0, N - 1e-3), v = clamp((unwarp(z) + 1) / 2 * N, 0, N - 1e-3), i = u | 0, j = v | 0, a = (x - xs[i]) / (xs[i + 1] - xs[i]), b = (z - xs[j]) / (xs[j + 1] - xs[j]); return (G2(i, j) * (1 - a) + G2(i + 1, j) * a) * (1 - b) + (G2(i, j + 1) * (1 - a) + G2(i + 1, j + 1) * a) * b; };
    const pos = new Float32Array((N + 1) * (N + 1) * 3), idx = new Uint32Array(N * N * 6); let q = 0;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const k = j * (N + 1) + i, x = xs[i], z = xs[j], l = Math.hypot(R, x, z), s = (R + H[k]) / l; pos[k * 3] = x * s; pos[k * 3 + 1] = H[k] * R / l - R * (x * x + z * z) / (l * (l + R)); pos[k * 3 + 2] = z * s; if (i < N && j < N) { idx[q++] = k; idx[q++] = k + N + 1; idx[q++] = k + 1; idx[q++] = k + 1; idx[q++] = k + N + 1; idx[q++] = k + N + 2; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g;
  }

  // a square of small craters that repeats without a seam: height, and the slopes of the ground
  let tile = null;
  function makeTile() {
    if (tile) return tile; const n = 512, h = new Float32Array(n * n), r = G.rng(77), d = new Uint8Array(n * n * 4), w = n - 1;
    for (let k = 0; k < 520; k++) { const q = 3.2 * Math.pow(r() + 0.003, -0.55), cx = r() * n, cz = r() * n, L = Math.ceil(q * 1.8), soft = 0.35 + 0.65 * r(); for (let j = -L; j <= L; j++) for (let i = -L; i <= L; i++) { const x = Math.hypot(i, j) / q; if (x < 1.8) h[((Math.floor(cz) + j) & w) * n + ((Math.floor(cx) + i) & w)] += q * soft * (x < 1 ? -0.3 + 0.38 * x * x : 0.08 * Math.pow((1.8 - x) / 0.8, 2)); } }
    const lat = (s, m) => { const g = Array.from({ length: m * m }, () => r()); return (i, j) => { const x = i / n * m, y = j / n * m, a = x | 0, b = y | 0; let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, o) => g[((b + o) % m) * m + ((a + p) % m)]; return s * ((q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v - 0.5); }; }, L = [lat(5, 16), lat(2.6, 40), lat(1.3, 96), lat(0.8, 200)];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] += L.reduce((s, f) => s + f(i, j), 0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, a = (p, q) => h[((j + q) & w) * n + ((i + p) & w)]; d[k] = clamp(128 + h[j * n + i] * 14, 0, 255); d[k + 1] = clamp(127.5 + (a(1, 0) - a(-1, 0)) / 2 * 100, 0, 255); d[k + 2] = clamp(127.5 + (a(0, 1) - a(0, -1)) / 2 * 100, 0, 255); d[k + 3] = 255; }
    tile = new T.DataTexture(d, n, n, T.RGBAFormat); tile.wrapS = tile.wrapT = T.RepeatWrapping; tile.magFilter = T.LinearFilter; tile.minFilter = T.LinearMipmapLinearFilter; tile.generateMipmaps = true; tile.anisotropy = 8; tile.needsUpdate = true; return tile;
  }
  // P: metres from the middle of the Moon, n: which way the ground faces. The same marks for the whole Moon and for the landing site, so no
  // seam shows between them. Gives the ground's tilt (xyz) and how light it is (w)
  const RELIEF = `uniform sampler2D tTile;
    vec4 mTri(vec3 q, vec3 w){ vec3 a = texture2D(tTile, q.zy).rgb - 0.5, b = texture2D(tTile, q.xz).rgb - 0.5, c = texture2D(tTile, q.xy).rgb - 0.5; return vec4(vec3(0.0, a.b, a.g) * w.x + vec3(b.g, 0.0, b.b) * w.y + vec3(c.g, c.b, 0.0) * w.z, a.r * w.x + b.r * w.y + c.r * w.z); }
    // five sizes of the same picture, each turned another way and fading out before its repeats could be seen
    vec4 relief(vec3 P, vec3 n, float dist){ vec3 w = n * n; w *= w; w /= w.x + w.y + w.z; const mat3 A = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6); vec3 wa = abs(A * n); wa *= wa; wa *= wa; wa /= wa.x + wa.y + wa.z;
      vec4 s = mTri(P / 6100.0, w) * vec4(vec3(1.1), 0.5), t = mTri(A * P / 1370.0, wa); s += vec4(t.xyz * A, t.w * 0.25) * vec4(vec3(1.0 - 0.5 * smoothstep(9000.0, 40000.0, dist)), 1.0);
      if (dist < 7000.0) { float patchy = 0.45 + 1.1 * clamp(t.w * 2.5 + 0.5, 0.0, 1.0); s += mTri(P / 310.0 + 0.21, w) * vec4(vec3(0.9), 0.22) * patchy * (1.0 - smoothstep(1500.0, 7000.0, dist)); }
      if (dist < 900.0) { t = mTri(A * P / 71.0, wa); s += vec4(t.xyz * A, t.w * 0.16) * vec4(vec3(0.7), 1.0) * (1.0 - smoothstep(150.0, 900.0, dist)); }
      if (dist < 130.0) s += mTri(P / 9.0 + 0.37, w) * vec4(vec3(0.6), 0.3) * (1.0 - smoothstep(20.0, 130.0, dist)); return s; }`;

  function makeGround() {
    const u = moon.material.uniforms, geo = relief(), uni = T.UniformsUtils.merge([T.UniformsLib.lights, { L: { value: null }, toMoon: { value: new T.Matrix3() }, upM: { value: new V3() }, glow: { value: new T.Vector4() } }]);
    uni.map = u.map; uni.tint = u.tint; uni.tTile = { value: makeTile() }; uni.L = u.L;
    const mat = new T.ShaderMaterial({ uniforms: uni, lights: true, fog: false,
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        #include <shadowmap_pars_vertex>
        uniform mat3 toMoon; varying vec3 vL; varying vec3 vN; varying vec3 vE;
        void main(){ vL = position; vN = toMoon * normal; vec4 worldPosition = modelMatrix * vec4(position, 1.0); vec3 transformedNormal = normalize((viewMatrix * vec4(mat3(modelMatrix) * normal, 0.0)).xyz);
          vec4 mv = modelViewMatrix * vec4(position, 1.0); vE = toMoon * (vec4(-mv.xyz, 0.0) * modelViewMatrix).xyz; gl_Position = projectionMatrix * mv;
          #include <shadowmap_vertex>
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <packing>
        #include <logdepthbuf_pars_fragment>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        uniform sampler2D map; uniform vec3 L; uniform vec3 tint; uniform mat3 toMoon; uniform vec3 upM; uniform vec4 glow; varying vec3 vL; varying vec3 vN; varying vec3 vE; ${RELIEF}
        void main(){
          #include <logdepthbuf_fragment>
          vec3 P = upM * ${R.toFixed(1)} + toMoon * vL, p = normalize(P); vec4 t = texture2D(map, vec2(atan(p.x, p.z) * 0.15915494 + 0.5, asin(clamp(p.y, -1.0, 1.0)) * 0.31830989 + 0.5));
          vec3 E = normalize(cross(vec3(0.0, 1.0, 0.0), p) + vec3(1e-5, 0.0, 0.0)), Nn = cross(p, E), n0 = normalize(vN); vec2 g = (t.gb - 0.5) * 1.8; float dist = length(vE); vec4 q = relief(P, n0, dist);
          vec3 k = q.xyz - (E * g.x + Nn * g.y); vec3 n = normalize(n0 - (k - n0 * dot(k, n0))); float al = t.r * (1.0 + q.w);
          float m0 = max(dot(n, L), 0.0), mu = max(dot(n0, vE / dist), 0.03), s = m0 / (m0 + mu) * 1.75 * smoothstep(-0.03, 0.10, dot(n0, L)) * getShadowMask();
          vec3 c = pow(al, 1.35) * mix(vec3(0.90, 0.95, 1.04), vec3(1.03, 0.99, 0.92), smoothstep(0.35, 0.75, al)) * (s + 0.012) * tint;
          if (glow.w > 0.0) { vec3 d = glow.xyz - vL; float r2 = dot(d, d); c += al * vec3(1.0, 0.72, 0.42) * glow.w * max(dot(normalize(d), normalize(vec3(0.0, 1.0, 0.0) + 0.0001)), 0.0) / (1.0 + r2 / 60.0); }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const m = new T.Mesh(geo, mat); m.receiveShadow = true; m.frustumCulled = false; return m;
  }

  // ---------- the base
  const paint = (c, metal, rough, o) => new T.MeshStandardMaterial(Object.assign({ color: c, metalness: metal || 0, roughness: rough == null ? 0.7 : rough, envMapIntensity: 0.15 }, o)), glowM = (r, g, b) => { const m = new T.MeshBasicMaterial({ fog: false }); m.color.setRGB(r, g, b); return m; };
  const put = (p, geo, mat, x, y, z, rx, ry, rz) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = m.receiveShadow = mat.isMeshStandardMaterial === true; p.add(m); return m; };
  // rings to steer for, a cross in the middle and a mark towards the Earth
  function padTexture(dark) {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), r = G.rng(5); x.fillStyle = dark; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 2600; i++) { x.fillStyle = 'rgba(' + (r() < 0.5 ? '0,0,0,' : '255,255,255,') + (r() * 0.05).toFixed(3) + ')'; x.beginPath(); x.arc(r() * 1024, r() * 1024, 2 + r() * 26, 0, 6.283); x.fill(); }
    x.strokeStyle = 'rgba(20,22,25,0.6)'; x.lineWidth = 3; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(512, 512); x.lineTo(512 + Math.cos(i * 0.785 + 0.39) * 520, 512 + Math.sin(i * 0.785 + 0.39) * 520); x.stroke(); }
    const ring = (q, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(512, 512, q, 0, 6.283); x.stroke(); }; ring(480, 30, '#f2b21c'); ring(320, 14, '#f4f4f0'); ring(150, 18, '#f4f4f0');
    x.strokeStyle = '#f4f4f0'; x.lineWidth = 18; x.lineCap = 'butt'; x.beginPath(); [[-60, 0, 60, 0], [0, -60, 0, 60]].forEach((l) => { x.moveTo(512 + l[0], 512 + l[1]); x.lineTo(512 + l[2], 512 + l[3]); }); x.stroke();
    x.fillStyle = '#f2b21c'; [0, 1, 2, 3].forEach((i) => { x.save(); x.translate(512, 512); x.rotate(i * Math.PI / 2); x.beginPath(); x.moveTo(0, -300); x.lineTo(-34, -236); x.lineTo(34, -236); x.closePath(); x.fill(); x.restore(); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  function padMesh(p, dark, y) {
    const disc = new T.Mesh(new T.CircleGeometry(PAD, 72), paint(0xffffff, 0, 0.85, { map: padTexture(dark) })); disc.rotation.x = -Math.PI / 2; disc.position.y = y; disc.receiveShadow = true; p.add(disc);
    const rim = put(p, new T.CylinderGeometry(PAD, PAD + 1.4, 1.2, 72, 1, true), paint(0x55585c, 0.2, 0.7), 0, y - 0.6, 0); rim.castShadow = false;
    const on = glowM(3.2, 2.2, 0.7), post = paint(0x3a3d42, 0.4, 0.5); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; put(p, new T.CylinderGeometry(0.12, 0.16, 0.5, 8), post, Math.cos(a) * (PAD - 0.6), y + 0.25, Math.sin(a) * (PAD - 0.6)); put(p, new T.SphereGeometry(0.2, 10, 8), on, Math.cos(a) * (PAD - 0.6), y + 0.58, Math.sin(a) * (PAD - 0.6)); }
  }
  function makeBase() {
    const g = new T.Group(), fixed = new T.Group(), white = paint(0xe6e7e4, 0.05, 0.55), grey = paint(0x8d9196, 0.35, 0.5), dark = paint(0x2a2d32, 0.4, 0.5), gold = paint(0xc9973a, 0.75, 0.35), blue = paint(0x16264e, 0.5, 0.25), dust = paint(0x8f8d88, 0, 1), warm = glowM(2.6, 1.7, 0.75); g.add(fixed);
    padMesh(fixed, '#4b4f54', 0.35); const B = fixed, gy = (x, z) => M.height(x, z);
    // living quarters: three long shells banked with moon dust, joined by a tunnel
    [[-52, -78, 0.5], [-28, -96, 0.25], [2, -104, 0]].forEach((h) => { const q = new T.Group(); q.position.set(h[0], gy(h[0], h[1]) - 0.4, h[1]); q.rotation.y = h[2]; B.add(q);
      put(q, new T.CylinderGeometry(4.6, 4.6, 17, 36, 1, false, 0, Math.PI), white, 0, 0.6, 0, Math.PI / 2, 0, Math.PI / 2); [-6, -2, 2, 6].forEach((z) => put(q, new T.TorusGeometry(4.68, 0.13, 8, 32, Math.PI), grey, 0, 0.6, z)); put(q, new T.CylinderGeometry(2.6, 6.4, 15, 28), dust, -4.6, -1.2, 0, Math.PI / 2).scale.x = 0.6;
      put(q, new T.CircleGeometry(4.6, 36, 0, Math.PI), white, 0, 0.6, 8.5); put(q, new T.BoxGeometry(2, 2.6, 1.2), grey, 0, 1.7, 8.9); put(q, new T.PlaneGeometry(1.1, 1.7), dark, 0, 1.6, 9.52); [-2.7, 2.7].forEach((x) => put(q, new T.CircleGeometry(0.55, 20), warm, x, 2.5, 8.53)); [-5, 0, 5].forEach((z) => put(q, new T.CircleGeometry(0.5, 18), warm, 4.43, 2.4, z, 0, Math.PI / 2)); });
    [[-41, -86, 0.93], [-13, -101, 1.3]].forEach((q) => put(B, new T.CylinderGeometry(1.5, 1.5, 17, 20), white, q[0], 1.3, q[1], Math.PI / 2, 0, q[2]));
    // the mast that talks to the Earth
    { const y = gy(52, -86); [[2.4, 0], [-1.2, 2.1], [-1.2, -2.1]].forEach((o) => { const l = G.AF.limb(new V3(52 + o[0], y - 0.5, -86 + o[1]), new V3(52, y + 17, -86), 0.16, grey); l.castShadow = true; B.add(l); }); put(B, new T.CylinderGeometry(0.2, 0.2, 7, 8), grey, 52, y + 20, -86);
      const d = new T.Group(); d.position.set(52, y + 18, -86); d.rotation.x = -(Math.PI / 2 - Math.asin(S.up.dot(M.Z))); B.add(d); put(d, new T.SphereGeometry(6.5, 36, 12, 0, 6.2832, 0, 0.62), paint(0xdfe1e0, 0.1, 0.5, { side: T.DoubleSide }), 0, 7.4, 0, Math.PI); put(d, new T.CylinderGeometry(0.1, 0.1, 5, 8), dark, 0, 3.6, 0); put(d, new T.SphereGeometry(0.4, 12, 8), dark, 0, 6, 0); }
    // solar wings, fuel tanks, rover
    [[70, -62], [92, -72]].forEach((q) => { const y = gy(q[0], q[1]); put(B, new T.CylinderGeometry(0.22, 0.3, 4.4, 10), grey, q[0], y + 1.8, q[1]); const w = new T.Group(); w.position.set(q[0], y + 4.2, q[1]); w.rotation.set(0.75, 0.9, 0, 'YXZ'); B.add(w); put(w, new T.BoxGeometry(15, 0.12, 5), blue, 0, 0, 0); put(w, new T.BoxGeometry(15.2, 0.08, 0.14), grey, 0, 0.08, 0); for (let i = -3; i <= 3; i++) put(w, new T.BoxGeometry(0.1, 0.08, 5.1), grey, i * 2.45, 0.08, 0); });
    [[-84, -52], [-92, -66]].forEach((q) => { const y = gy(q[0], q[1]); put(B, new T.SphereGeometry(3.6, 32, 20), gold, q[0], y + 5, q[1]); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.7; const l = G.AF.limb(new V3(q[0] + Math.cos(a) * 3.8, y - 0.4, q[1] + Math.sin(a) * 3.8), new V3(q[0] + Math.cos(a) * 2.6, y + 3.4, q[1] + Math.sin(a) * 2.6), 0.14, grey); l.castShadow = true; B.add(l); } });
    { const q = new T.Group(), y = gy(34, -58); q.position.set(34, y, -58); q.rotation.y = 0.8; B.add(q); put(q, new T.BoxGeometry(2, 0.3, 3.8), grey, 0, 1, 0); put(q, new T.BoxGeometry(1.8, 0.9, 0.5), dark, 0, 1.5, 0.3); put(q, new T.BoxGeometry(1.7, 0.6, 1.1), gold, 0, 1.4, 1.3); put(q, new T.SphereGeometry(0.8, 20, 6, 0, 6.2832, 0, 0.7), white, 0.6, 2.2, -1.6, 2.6); [-1.25, 1.25].forEach((x) => [-1.4, 0, 1.4].forEach((z) => put(q, new T.CylinderGeometry(0.55, 0.55, 0.36, 22), dark, x, 0.5, z, 0, 0, Math.PI / 2))); }
    // boulders
    { const r = G.rng(12), geo = new T.IcosahedronGeometry(1, 1), p = geo.attributes.position, v = new V3(), seen = new Map(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map((q) => q.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, 0.72 + r() * 0.5); v.multiplyScalar(seen.get(k)); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals();
      const n = 520, im = new T.InstancedMesh(geo, paint(0x96938c, 0, 1, { flatShading: true }), n), o = new T.Object3D(); for (let i = 0; i < n; i++) { let x, z, d; do { const a = r() * 6.283; d = 34 + Math.pow(r(), 1.7) * 900; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (BLOCKS.some((b) => Math.hypot(b[0] - x, b[1] - z) < b[2] + 4)); const s = 0.18 + Math.pow(r(), 5) * (d > 90 ? 4.5 : 1.1); o.position.set(x, M.height(x, z) - (x * x + z * z) / (2 * R) + s * 0.25, z); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(s, s * (0.6 + r() * 0.4), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); }
    G.flattenModel(fixed); fixed.traverse((m) => { m.frustumCulled = false; });
    // beacons that lead to the pad
    const red = glowM(5, 0.25, 0.12); [[-40, 0], [40, 0], [0, 40], [52, -86]].forEach((q, i) => { const mast = i === 3, y = gy(q[0], q[1]), top = y + (mast ? 24 : 7); if (!mast) put(g, new T.CylinderGeometry(0.09, 0.14, 7, 8), grey, q[0], y + 3.5, q[1]); const b = put(g, new T.SphereGeometry(mast ? 0.5 : 0.4, 12, 8), red, q[0], top, q[1]); blink.push(b); });
    return g;
  }

  // ---------- the Earth from far away. Its true size would fill half the sky even at the Moon, so on the way it shrinks to a ball
  function makeGlobe() {
    const tex = G.Lands.U.tGlobe.value, geo = new T.SphereGeometry(1, 160, 100), u = { tGlobe: { value: tex }, L: { value: M.sun }, k: { value: 1 } }, vs = `#include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vN; varying vec3 vE; void main(){ vN = position; vec4 w = modelMatrix * vec4(position, 1.0); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
      }`, fs = (body) => `#include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D tGlobe; uniform vec3 L; uniform float k; varying vec3 vN; varying vec3 vE;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 n = normalize(vN), e = normalize(vE); ${body}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
    globe = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, vertexShader: vs, fragmentShader: fs(`vec3 g = n.xzy; float lon = atan(g.x, g.z) / 6.2831853 + 0.5; vec2 uv = vec2(lon, asin(clamp(g.y, -1.0, 1.0)) / 3.14159265 + 0.5); vec2 q = vec2(fract(lon + 0.5), uv.y); vec4 t = fwidth(uv.x) < fwidth(q.x) + 1e-4 ? texture2D(tGlobe, uv) : texture2D(tGlobe, vec2(q.x - 0.5, q.y));
        float sun = dot(n, L), day = smoothstep(-0.08, 0.35, sun), mu = max(dot(n, e), 0.0); vec3 c = mix(vec3(0.012, 0.045, 0.13), t.rgb * 1.05, t.a) * day; c += vec3(1.0, 0.9, 0.7) * pow(max(dot(reflect(-L, n), e), 0.0), 60.0) * 0.5 * (1.0 - t.a) * day;
        c = mix(c, vec3(0.30, 0.55, 1.0) * day, pow(1.0 - mu, 3.0) * 0.85); gl_FragColor = vec4(c * 1.25, k);`) })); globe.renderOrder = -1;
    halo = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, vertexShader: vs, fragmentShader: fs('float mu = -dot(n, e), a = pow(clamp(mu * 3.2, 0.0, 1.0), 3.0); gl_FragColor = vec4(vec3(0.22, 0.48, 1.0) * a * smoothstep(-0.25, 0.35, dot(n, L)) * 0.9 * k, 1.0);') })); halo.renderOrder = -2;
    [globe, halo].forEach((m) => { m.frustumCulled = false; m.visible = false; scene.add(m); });
  }

  const _a = new V3(), _b = new V3(), _m = new T.Matrix4();
  const Mo = G.Moon = {
    tile: makeTile, RELIEF, ready: false, keep: [], far: 0, blocks: BLOCKS, padMesh,
    // built the first time a rocket is chosen, so that nobody else waits for it
    init(sc, moonMesh, world) {
      if (Mo.ready) return; Mo.ready = true; scene = sc; moon = moonMesh; Mo.world = world; moon.geometry.dispose(); moon.geometry = new T.SphereGeometry(R, 256, 160); moon.material.uniforms.tTile.value = makeTile(); ground = makeGround(); group = makeBase(); [ground, group].forEach((m) => { m.position.copy(S.pos); m.quaternion.setFromRotationMatrix(_m.makeBasis(S.ex, S.up, S.ez)); m.visible = false; scene.add(m); }); makeGlobe();
      // the pad to come home to, clear of the launch tower
      const lz = Mo.lz = new V3(G.PAD.x + 420, 0, G.PAD.z + 260); lz.y = world.groundHeight(lz.x, lz.z) + 0.3; const p = new T.Group(); padMesh(p, '#5a5e62', 0); p.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) m.material.envMapIntensity = 0.8; }); G.flattenModel(p); p.position.copy(lz); scene.add(p); Mo.lzMesh = p;
    },
    hitsBase(p) { const l = M.local(p, {}); return l.on && BLOCKS.some((b) => Math.hypot(l.x - b[0], l.z - b[1]) < b[2] + 2 && l.y < b[3] + 3); },
    off() { if (!Mo.ready) return; Mo.show(true); [ground, group, globe, halo].forEach((m) => { m.visible = false; }); moon.material.uniforms.hole.value = 2; },
    // the home world is not drawn while the ball stands for it
    show(on) {
      Mo.away = !on;
      if (on) { if (hidden) hidden.forEach((o) => { o.visible = true; }); hidden = null; return; }
      const fx = G.fx, keep = [ground, group, globe, halo, moon, G.game.model, fx.sprites.mesh].concat(Mo.keep);
      scene.children.forEach((o) => { if (!o.visible || o.isLight || o.renderOrder <= -8 || keep.indexOf(o) >= 0) return; o.visible = false; (hidden = hidden || new Set()).add(o); });
    },
    // once a frame, before the light is set. y: how high the camera is over the Earth
    frame(cam, f, t) {
      const y = cam.y, dm = cam.distanceTo(M.pos) - R, near = dm < 260000; ground.visible = group.visible = near; const mu = moon.material.uniforms; mu.hole.value = near ? Math.cos(Math.atan(11700 / R)) : 2;
      if (near) { // the site in the Moon's own directions
        const e = moon.matrix.elements, X = _a.set(e[0], e[1], e[2]).normalize().clone(), Y = _a.set(e[4], e[5], e[6]).normalize().clone(), Z = _a.set(e[8], e[9], e[10]).normalize().clone(), q = (v) => [v.dot(X), v.dot(Y), v.dot(Z)], a = q(S.ex), b = q(S.up), c = q(S.ez), u = ground.material.uniforms; u.toMoon.value.set(a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]); u.upM.value.set(b[0], b[1], b[2]); mu.site.value.set(b[0], b[1], b[2]);
        const l = M.local(f.pos, {}), k = f.lander && l.on ? f.ab * smooth(70, 8, l.y - M.height(l.x, l.z)) : 0; u.glow.value.set(l.x, l.y - 4, l.z, k * 1.6); blink.forEach((q2, i) => { q2.visible = (t * 0.8 + i * 0.25) % 1 < 0.35; });
      }
      const real = Math.asin(RE / (RE + Math.max(y, 1))), k = smooth(340000, 490000, y), a = Math.exp(mix(Math.log(real), Math.log(7 * Math.PI / 180), k)), fade = smooth(255000, 330000, y); Mo.far = k; Mo.ang = a; globe.visible = halo.visible = fade > 0.004; Mo.show(y < 330000);
      if (globe.visible) { _b.set(0, -RE, 0).sub(cam).normalize(); _a.copy(cam).negate().normalize(); _b.lerp(_a, k).normalize(); Mo.dir = _b.clone(); const D = Math.min((RE + y), 1.4e7), q = D * Math.sin(a) + 2500 * (1 - k); globe.position.copy(cam).addScaledVector(_b, D); globe.scale.setScalar(q); halo.position.copy(globe.position); halo.scale.setScalar(q * 1.045); globe.material.uniforms.k.value = fade; }
      return near;
    },
    // above the air the sun is always up, white and hard, and hardly anything fills the shadows
    light(K, y) {
      const k = smooth(35000, 130000, y); if (k <= 0) return; const U = K.U, s = G.WX.sky, l = K.light, a = K.amb; for (let n = 0; n < 3; n++) { l[n] = mix(l[n], 1, k); a[n] = mix(a[n], [0.1, 0.11, 0.13][n], k); }
      G.SUN.lerp(M.sun, k).normalize(); U.uSunD.value.lerp(M.sun, k).normalize(); U.uSunC.value.lerp(ONE, k); U.uSee.value = mix(U.uSee.value, 1, k); s[0].x = mix(s[0].x, 0.14, k); s[3].x = a[0]; s[3].y = a[1]; s[3].z = a[2]; s[4].set(l[0], l[1], l[2], mix(s[4].w, 1, k));
    },
    // light thrown back by the ground of the Moon, and a little blue from the Earth
    fill(hemi, f) { const k = f && f.isRocket && f.body === 'moon' ? smooth(9000, 300, f.agl) : 0; if (k > 0) { hemi.position.copy(f.up); hemi.color.setRGB(0.13, 0.17, 0.26); hemi.groundColor.setRGB(0.62 * k, 0.6 * k, 0.57 * k); } else hemi.position.set(0, 1, 0); }
  };
  const ONE = new V3(1, 1, 1);
})();
