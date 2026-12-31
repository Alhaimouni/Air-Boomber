// Nuclear blasts: the fireball that rolls up into a mushroom cloud, the shock front racing over the land, and the cloud of vapour behind it.
//  - the cloud is a real volume: for every pixel the line of sight is followed through it, in a small picture of its own (half the size of the
//    screen or less), which is then laid into the scene at the right distance, so hills and towers in front of it hide it
//  - the shock front itself is clear air. What shows is the bending of light at its rim (js/render.js), the dust it tears off the
//    ground, and in damp air a white dome that condenses behind it and evaporates again within seconds, as at Bikini in 1946
//  - everything runs on one clock: the front moves at SPEED, the same speed at which js/world.js brings the buildings down
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smooth = G.smoothstep, SPEED = 450, MAXN = 4, S0 = G.WX.S0;

  // ---------- billows: a block of 64^3 cells that repeats, heaped like cauliflower. Worked out a few slices at a time after the start
  const NS = 64; let noise = null, slice = 0, pts = null;
  function noiseStep(k) {
    if (!noise) {
      noise = new T.Data3DTexture(new Uint8Array(NS * NS * NS), NS, NS, NS); noise.format = T.RedFormat; noise.type = T.UnsignedByteType; noise.minFilter = noise.magFilter = T.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping; noise.unpackAlignment = 1;
      const r = G.rng(4051); pts = [4, 8, 16].map((n) => { const a = new Float32Array(n * n * n * 3); for (let i = 0; i < a.length; i++) a[i] = r(); return { n, a }; });
    }
    const d = noise.image.data, W = [0.6, 0.27, 0.13];
    for (let q = 0; q < k && slice < NS; q++, slice++) for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) {
      let s = 0;
      for (let o = 0; o < 3; o++) {
        const n = pts[o].n, A = pts[o].a, f = n / NS, X = x * f, Y = y * f, Z = slice * f, ix = X | 0, iy = Y | 0, iz = Z | 0; let m = 9;
        for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const i = (((iz + c + n) % n * n + (iy + b + n) % n) * n + (ix + a + n) % n) * 3, dx = ix + a + A[i] - X, dy = iy + b + A[i + 1] - Y, dz = iz + c + A[i + 2] - Z, l = dx * dx + dy * dy + dz * dz; if (l < m) m = l; }
        s += W[o] * (1 - Math.min(1, Math.sqrt(m) * 1.05));
      }
      d[(slice * NS + y) * NS + x] = clamp(s * 1.45, 0, 1) * 255;
    }
    if (slice >= NS) { noise.needsUpdate = true; pts = null; return true; } return false;
  }

  // ---------- the cloud
  // All lengths in blast radii, the origin on the ground below the burst. C1: height of the cap, radius of its ring, thickness of the ring, how far it has rolled
  // C2: stem radius, top of the stem, radius and height of the dust at its foot. C3: heat, how far it has thinned out, how high the stem has flowed, seed
  const QVS = 'uniform vec4 rect; out vec2 vN; void main(){ vN = mix(rect.xy, rect.zw, position.xy); gl_Position = vec4(vN, 0.0, 1.0); }';
  const RAMP = 'vec3 ramp(float t){ return vec3(3.6, 0.42, 0.04) * smoothstep(0.08, 0.55, t) + vec3(4.0, 1.9, 0.26) * smoothstep(0.45, 1.0, t) + vec3(6.0, 5.4, 4.2) * smoothstep(1.0, 2.0, t); }';
  const FS = `precision highp sampler3D; uniform sampler3D tN; uniform vec3 eye, vx, vy, vz, sunW, soil, lean; uniform vec4 C1, C2, C3; uniform float R; uniform float steps; in vec2 vN;
    layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oDist;
    float N(vec3 p){ return textureLod(tN, p, 0.0).r; }
    ${RAMP}
    float gCap;
    // how deep inside the cloud a place is, before the billows are added. Negative outside
    float hull(vec3 p){
      float r = length(p.xz), H = C1.x, a = C1.y, b = C1.z, y = p.y - H;
      float ring = b - length(vec2(r - a, y * (y < 0.0 ? 1.18 : 1.0))), dome = (1.0 - length(vec2(r / (a + b * 0.55), (y - b * 0.12) / (b * 1.12)))) * b, cap = max(ring, dome);
      float rs = C2.x * (0.8 + 0.9 * exp(-max(p.y, 0.0) / (C2.x * 1.6)) + 0.55 * smoothstep(H - b * 2.4, H - b * 0.6, p.y)), stem = min(rs - r, C2.y - p.y);
      float u = N(vec3(p.x * 0.9, C3.w, p.z * 0.9)) - 0.4, k = r / C2.z * (1.0 - u * 0.9), foot = C2.w * (0.75 + 2.2 * u) * (1.0 - k * k * 0.8) * smoothstep(1.0, 0.35, k) - max(p.y, 0.0); foot = min(foot, (1.0 - k) * C2.z);
      float low = max(stem, foot); gCap = smoothstep(-0.05, 0.05, cap - low); return max(cap, low); }
    // the billows turn with the ring, outwards over the top and in again underneath, and stream up the stem
    vec3 place(vec3 p){
      float r = max(length(p.xz), 1e-4); vec2 e = p.xz / r, q = vec2(r - C1.y, p.y - C1.x); float c = cos(C1.w), s = sin(C1.w); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
      float in0 = smoothstep(C1.y * 0.9, C1.y * 0.2, r); float far = C1.y + C1.z * 1.7 + q.x; /* a wider ring than the real one, or billows that were once on the inside would be drawn out into stripes */ vec3 roll = mix(vec3(e.x * far, q.y, e.y * far), p - vec3(0.0, C1.x, 0.0), in0);
      return mix(p - vec3(0.0, C3.z, 0.0), roll, gCap) + C3.w; }
    float dens(vec3 p, out float h, out float n){ h = hull(p); vec3 q = place(p); float A = mix(0.5 * C2.x + 0.03, 0.24, gCap), F = mix(2.3, 1.05, gCap); n = N(q * F); float m = N(q * F * 2.9 + 0.37), k = N(q * F * 7.7 + 0.11); n = n * 0.72 + m * 0.28; return h + (n - 0.43) * A * 1.25 + (m - 0.45) * A * 0.2 + (k - 0.45) * A * 0.13 - C3.y * mix(0.13, 0.22, gCap); }
    void main(){
      vec3 d = vz + vN.x * vx + vN.y * vy; d = normalize(d); vec3 o = eye;
      float hr = max(C1.y + C1.z + 0.14, C2.z * 1.3) + length(lean.xz) * 2.0, top = C1.x + C1.z * 1.15 + 0.16; vec3 iv = 1.0 / (d + vec3(1e-6)), a0 = (vec3(-hr, -0.12, -hr) - o) * iv, a1 = (vec3(hr, top, hr) - o) * iv, mn = min(a0, a1), mx = max(a0, a1);
      float t = max(max(mn.x, max(mn.y, mn.z)), 0.0), t1 = min(mx.x, min(mx.y, mx.z)); if (t1 <= t) discard;
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T0 = 1.0, dist = 0.0, fine = 0.011; vec3 col = vec3(0.0); t += jit * fine; bool was = false;
      vec3 sun = uWx[${S0 + 4}].rgb * vec3(1.25, 1.14, 0.98), amb = uWx[${S0 + 3}].rgb; int n = int(steps);
      for (int i = 0; i < 110; i++) {
        if (i >= n || t > t1 || T0 < 0.02) break;
        vec3 p = o + d * t; p.xz -= lean.xz * p.y; float h, nn, D = dens(p, h, nn);
        if (D <= 0.0) { was = false; t += max(fine, min(-h * 0.75 - 0.04, 0.6)); continue; }
        if (!was) { was = true; t -= fine * 0.5; p -= d * fine * 0.5; D = max(dens(p, h, nn), 0.004); }
        float soft = 0.02 + C3.y * 0.2 + (1.0 - gCap) * 0.09 * smoothstep(max(C2.w, 0.03) * 2.2, 0.0, p.y), /* dust near the ground is looser */ a = 1.0 - exp(-clamp(D / soft, 0.0, 1.0) * fine * mix(150.0, 12.0, C3.y) * mix(1.0, lean.y, (1.0 - gCap) * smoothstep(0.16, 0.05, p.y) * smoothstep(C2.x * 1.2, C2.x * 2.4, length(p.xz)))); // the dust round the foot settles
        // sunlight: how much of the cloud lies on the way to the sun
        float sh = 0.0, cap = gCap, s = 0.018, h2, n2; for (int j = 0; j < 5; j++) { float g = dens(p + sunW * s, h2, n2); sh += clamp(g / 0.05, 0.0, 1.0) * s; s *= 2.0; }
        float beer = exp(-sh * 9.0) * 0.8 + exp(-sh * 2.2) * 0.2, deep = clamp(h / 0.16, 0.0, 1.0), sky = mix(0.35, 1.0, clamp((p.y - C1.x) / max(C1.z, 0.05) * 0.5 + 0.6, 0.0, 1.0)); if (cap < 0.5) sky = mix(0.5, sky, cap);
        float gap = 1.0 - smoothstep(0.25, 0.75, nn);
        vec3 alb = mix(soil * 0.42, mix(vec3(0.25, 0.155, 0.10), vec3(0.46, 0.445, 0.43), smoothstep(0.7, 0.04, C3.x)), cap); // brown at first (nitrous gases), then water condenses in it
        vec3 c = alb * (sun * beer * 1.25 + amb * mix(vec3(0.20, 0.19, 0.19), vec3(0.36, 0.42, 0.52), sky) * (1.0 - 0.45 * gap) * (0.75 + 0.25 * exp(-sh * 3.0)));
        // fire: hottest inside, seen through the gaps between billows; the crust cools and darkens first
        float heat = C3.x * (0.25 + 0.95 * gap + 0.5 * deep) * mix(smoothstep(C1.x - C1.z * 5.0, C1.x - C1.z * 0.5, p.y) * 0.85, 1.0, cap); if (C3.x > 1.6) heat = max(heat, C3.x * 0.75);
        c = c * (1.0 - 0.75 * smoothstep(0.15, 0.7, heat)) + ramp(heat);
        c += soil * vec3(1.6, 0.62, 0.2) * C3.x * (1.0 - cap) * exp(-max(length(p - vec3(0.0, C1.x, 0.0)) - C1.z, 0.0) * 5.0); // light of the fireball on the dust beneath
        col += T0 * a * c; dist += T0 * a * t; T0 *= 1.0 - a; t += fine * (1.0 + 1.5 * float(i) / steps);
      }
      float A = 1.0 - T0; if (A < 0.004) discard; A = T0 < 0.03 ? 1.0 : A; oCol = vec4(col, A); oDist = vec4(dist * R * 0.001, 0.0, 0.0, 1.0 - T0);
    }`;
  // the share of the haze at sea level that lies on the way to a point: the same sum as airK in js/weather.js
  const THIN = G.thinHaze = 'float thin(vec3 d, float f){ float y0 = max(cameraPosition.y, 0.0), y1 = max(cameraPosition.y + d.y, 0.0), H = mix(7000.0, 3000.0, smoothstep(4000.0, 14000.0, y0)), dy = y0 - y1, k = abs(dy) < 60.0 ? exp(-min(y0, y1) / H) : H * (exp(-y1 / H) - exp(-y0 / H)) / dy; return max(k, smoothstep(0.0003, 0.0015, f)); }\n';
  // laid over the scene: haze and weather in between, and the depth of what is seen
  const CVS = 'out vec2 vU; out vec3 vR; uniform vec3 vx, vy, vz; void main(){ vU = position.xy; vec2 n = position.xy * 2.0 - 1.0; vR = vz + n.x * vx + n.y * vy; gl_Position = vec4(n, 0.0, 1.0); }';
  const CFS = THIN + `uniform sampler2D tC, tD; uniform vec3 fogC; uniform float fogD; uniform float zk, lk; in vec2 vU; in vec3 vR;
    void main(){ vec4 c = texture(tC, vU); if (c.a < 0.006) discard; vec4 q = texture(tD, vU); float z = q.x / max(q.a, 1e-3) * 1000.0 / length(vR); vec3 d = vR * z; z = max(z, 1.0);
      #ifdef REV_DEPTH
        gl_FragDepth = zk / z;
      #else
        gl_FragDepth = clamp(log2(1.0 + z) * lk, 0.0, 1.0);
      #endif
      float D = length(d) * thin(d, fogD), ff = 1.0 - exp(-D * D * fogD * fogD); vec3 hz = hazeAt(fogC, d), o = mix(c.rgb, hz * c.a, ff);
      if (uWx[0].x > 0.5) { vec3 w = wxSee(wxGet(d)); if (w.y > 0.0) o = wxMix(o / c.a, hz, w, 1.0) * c.a; }
      gl_FragColor = vec4(o / c.a, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * c.a, c.a);
    }`;
  // ---------- the dome of vapour. Seen edge-on the line of sight runs a long way through the shell, so the rim is thick and the middle thin
  const DVS = `#include <common>
    #include <logdepthbuf_pars_vertex>
    precision highp sampler3D; uniform sampler3D tN; uniform float seed; out vec3 vN; out vec3 vE; out float vY; void main(){ vN = position; vec3 q = position * 0.5 + seed; vec4 w = modelMatrix * vec4(position * (1.0 + 0.05 * (textureLod(tN, q, 0.0).r - 0.4)), 1.0); vE = w.xyz - cameraPosition; vY = position.y; gl_Position = projectionMatrix * viewMatrix * w;
      #include <logdepthbuf_vertex>
    }`;
  const DFS = `#include <common>
    ${THIN}
    #include <logdepthbuf_pars_fragment>
    precision highp sampler3D; uniform sampler3D tN; uniform vec3 sunW, fogC; uniform float fogD; uniform vec4 V; /* strength, evaporation, radius, heat */ uniform float seed; in vec3 vN; in vec3 vE; in float vY;
    void main(){
      #include <logdepthbuf_fragment>
      vec3 n = normalize(vN), e = normalize(vE); float D = length(vE), c = abs(dot(n, e)), th = 0.085, chord = c + sqrt(c * c + 2.0 * th) ; chord = 2.0 * th / chord; // way through a shell of this thickness
      vec3 q = vec3(n.x, n.y * 1.6, n.z) * 0.42 + seed; float a = textureLod(tN, q, 0.0).r, b = textureLod(tN, q * 3.7, 0.0).r, f = textureLod(tN, q * 11.0, 0.0).r;
      float band = textureLod(tN, vec3(seed, vY * 0.55 + a * 0.05, 0.3), 0.0).r; // damp and dry layers of air
      float lump = a * 0.5 + b * 0.32 + f * 0.18, m = smoothstep(V.y, V.y + 0.42, lump * 0.7 + (band - 0.4) * 0.75 + 0.2 + 0.10 * vY);
      float tau = V.x * m * chord * 7.0, /* and it thins out towards its outer skin */ al = (1.0 - exp(-tau)) * smoothstep(0.05, 0.55, c + (b - 0.45) * 0.45) * smoothstep(0.02, 0.15, vY + (b - 0.4) * 0.08) * smoothstep(60.0, 700.0, D); if (al < 0.004) discard;
      vec3 N = normalize(n + (vec3(b, f, a) - 0.4) * 0.7); float l = dot(N, sunW) * 0.5 + 0.5, back = pow(max(dot(e, sunW), 0.0), 4.0);
      vec3 col = uWx[${S0 + 4}].rgb * vec3(1.2, 1.12, 1.0) * (l * l * 0.36 + back * 0.3) * (0.6 + 0.7 * lump) + uWx[${S0 + 3}].rgb * vec3(0.22, 0.25, 0.30) + vec3(1.6, 0.75, 0.3) * V.w * 0.10;
      vec3 hz = hazeAt(fogC, vE); D *= thin(vE, fogD); col = mix(col, hz, 1.0 - exp(-D * D * fogD * fogD)); if (uWx[0].x > 0.5) { vec3 w = wxSee(wxGet(vE)); if (w.y > 0.0) col = wxMix(col, hz, w, 1.0); }
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * al, al);
    }`;

  const NA = 96, NR = 48, FAR = 2.6; // the lie of the land round a blast: directions, distances, how far out in blast radii
  const _v = new T.Vector3(), _q = new T.Vector3();
  class Nukes {
    constructor(scene, fx, U) {
      this.fx = fx; this.list = []; noiseStep(1); const run = () => { if (slice < NS && !noiseStep(3)) setTimeout(run, 0); }; setTimeout(run, 0);
      const pre = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }, v3 = () => ({ value: new T.Vector3() }), v4 = () => ({ value: new T.Vector4() });
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
      this.rays = { vx: v3(), vy: v3(), vz: v3() };
      this.mat = new T.ShaderMaterial(Object.assign({}, pre, { glslVersion: T.GLSL3, depthTest: false, toneMapped: false, vertexShader: QVS, fragmentShader: '#include <common>\n' + FS, uniforms: Object.assign({ tN: { value: noise }, rect: v4(), eye: v3(), soil: v3(), lean: v3(), C1: v4(), C2: v4(), C3: v4(), R: { value: 1 }, steps: { value: 90 }, sunW: U.sunW, uWx: U.uWx }, this.rays) }));
      this.qs = new T.Scene(); this.qc = new T.Camera(); const q = new T.Mesh(geo, this.mat); q.frustumCulled = false; this.qs.add(q);
      const hf = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false }; this.rt = new T.WebGLMultipleRenderTargets(4, 4, 2, hf); this.rt.texture.forEach((t) => { t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; });
      this.over = new T.Mesh(geo, new T.ShaderMaterial(Object.assign({}, pre, { vertexShader: CVS, fragmentShader: '#include <common>\n' + CFS, uniforms: Object.assign({ tC: { value: this.rt.texture[0] }, tD: { value: this.rt.texture[1] }, zk: { value: 1 }, lk: { value: 1 }, fogC: U.fogC, fogD: U.fogD, uWx: U.uWx, uWxT: G.WX.t }, this.rays) })));
      this.over.frustumCulled = false; this.over.visible = false; this.over.renderOrder = 4.5; scene.add(this.over);
      // one pair of half shells for each blast: the far side is drawn before the cloud, the near side after it
      const sph = new T.SphereGeometry(1, 128, 48, 0, Math.PI * 2, 0, Math.PI * 0.56); this.domes = [];
      for (let i = 0; i < MAXN; i++) { const u = { tN: { value: noise }, V: v4(), seed: { value: i * 0.37 }, sunW: U.sunW, fogC: U.fogC, fogD: U.fogD, uWx: U.uWx, uWxT: G.WX.t };
        this.domes.push([T.BackSide, T.FrontSide].map((side, k) => { const m = new T.Mesh(sph, new T.ShaderMaterial(Object.assign({}, pre, { side, vertexShader: DVS, fragmentShader: DFS, uniforms: u }))); m.visible = false; m.renderOrder = k ? 4.6 : 4.1; scene.add(m); return m; })); }
      this.w0 = new T.Vector4();
    }
    // p: where it goes off; R: how far it destroys
    add(p, R) {
      while (slice < NS) noiseStep(NS); const w = G.game.world, gy = w ? w.groundHeight(p.x, p.z) : 0, s = R / 1500; if (this.list.length >= MAXN) this.list.shift();
      const des = w ? clamp(w.desertAt(p.x, p.z), 0, 1) : 0, wet = w ? w.rawHeight(p.x, p.z) < G.SEA + 0.4 : false, used = this.list.map((n) => n.dome), n = { x: p.x, z: p.z, gy, y0: Math.max(0, (p.y - gy) / R), R, s, k: Math.sqrt(s), t: 0, life: 300, seed: Math.random(), tab: [], acc: 0, dome: [0, 1, 2, 3].find((i) => used.indexOf(i) < 0),
        soil: wet ? [0.8, 0.83, 0.86] : [0.50 + des * 0.14, 0.44 + des * 0.05, 0.37 - des * 0.05], damp: 1 - 0.75 * des, lean: new T.Vector3(), P: [] };
      const m = Math.round(900 * clamp(this.fx.quality || 1, 0.5, 1)); for (let i = 0; i < m; i++) n.P.push({ a: (i + Math.random()) / m * 6.2832, lag: Math.pow(Math.random(), 1.6), h: Math.random(), s: 0.65 + Math.random() * 0.7, id: -1, sp: (Math.random() - 0.5) * 0.8 });
      this.list.push(n); return n;
    }
    // height and soil at direction a (0 to 2 pi) and distance r, from a table that is filled in ring by ring as the front advances
    land(n, a, r, out) {
      const u = a / 6.2832 * NA, v = clamp(r / (n.R * FAR) * NR, 0, NR - 1.001), i = Math.floor(v), W = G.game.world;
      while (n.tab.length < i + 2) { const j = n.tab.length, q = j / NR * FAR * n.R, row = new Float32Array(NA * 2); for (let k = 0; k < NA; k++) { const x = n.x + Math.cos(k / NA * 6.2832) * q, z = n.z + Math.sin(k / NA * 6.2832) * q, h = W ? W.rawHeight(x, z) : 0; row[k * 2] = Math.max(h, G.SEA); row[k * 2 + 1] = W ? h < G.SEA + 0.4 ? -1 : clamp(W.desertAt(x, z), 0, 1) : 0; } n.tab.push(row); }
      const k0 = Math.floor(u) % NA, k1 = (k0 + 1) % NA, f = u - Math.floor(u), g = v - i, A = n.tab[i], B = n.tab[i + 1]; out.h = (A[k0 * 2] * (1 - f) + A[k1 * 2] * f) * (1 - g) + (B[k0 * 2] * (1 - f) + B[k1 * 2] * f) * g; out.des = A[k0 * 2 + 1]; return out;
    }
    update(dt) {
      const W = this.fx.wave, wind = this.fx.wind; W.alive = 0;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const n = this.list[i]; n.t += dt; if (n.t > n.life) { this.list.splice(i, 1); continue; }
        const d = clamp(n.t * 0.00005, 0, 0.02) / n.s; n.lean.set(wind.x * d, 0, wind.z * d); this._dust(n, dt, W);
      }
      W.live = W.alive > 0;
      this.domes.forEach((d) => { d[0].visible = d[1].visible = false; }); this.list.forEach((n) => this._dome(n));
    }
    // dust torn up by the front: a rolling wall that follows the land, runs out of force and is left hanging
    _dust(n, dt, W) {
      const x = n.t * SPEED / n.R, y0 = n.y0, out = Nukes.o || (Nukes.o = {}), start = Math.max(0, x * x - y0 * y0), g = Math.sqrt(start), rd = g < 1 ? g : 1 + 0.75 * (1 - Math.exp(-(g - 1) / 0.75)), force = smooth(0.04, 0.3, g) * (1 - smooth(1.25, 5.2, g)); // an air burst reaches the ground straight below first
      if (force <= 0.003 || !start) return; const R = n.R, S = Math.pow(n.s, 0.8), size = (55 + 120 * Math.min(rd, 1.6)) * S, wide = 0.05 + 0.10 * smooth(0.5, 3, g), wall = (30 + 170 * smooth(0.1, 2.2, g)) * S;
      let k = W.cur || 0; if (!W.alive) k = 0;
      n.P.forEach((q) => {
        if (k >= W.n) return; const r = Math.max(rd - q.lag * wide * Math.min(1, rd * 3), 0.01) * R * (1 + 0.035 * Math.sin(q.a * 5 + n.seed * 9) + 0.025 * Math.sin(q.a * 11 + n.seed * 31) * Math.min(1, g)); this.land(n, q.a, r, out);
        const j = k * 3, c = k * 4, wet = out.des < 0, patch = 0.5 + 0.5 * Math.sin(q.a * 7 + n.seed * 50 + Math.sin(q.a * 17 + n.seed * 7) * 1.4), al = force * (wet ? 0.5 : 1) * clamp(0.35 + patch * 0.8 - 0.55 * smooth(1.2, 4, g), 0, 1), sz = size * q.s * (0.75 + 0.6 * q.lag), sh = 0.85 + 0.3 * q.h;
        W.life[k] = al > 0.01 ? 1 : 0; W.pos[j] = n.x + Math.cos(q.a) * r; W.pos[j + 1] = out.h + sz * 0.22 + q.h * q.h * wall * (0.3 + q.lag); W.pos[j + 2] = n.z + Math.sin(q.a) * r; W.size[k] = sz; W.al[k] = al * 0.85; W.ht[k] = 0; W.wr[k] = clamp(0.1 + 0.75 * smooth(0.8, 5, g) + q.lag * 0.15, 0, 0.95); W.sd[k] = q.s * 7.31 % 1; W.rot[k] = q.s * 40 + q.sp * n.t; W.up[j] = W.up[j + 2] = 0; W.up[j + 1] = 1;
        const D = Math.max(out.des, 0); W.base[c] = (wet ? 0.62 : 0.235 + 0.13 * D) * sh; W.base[c + 1] = (wet ? 0.68 : 0.19 + 0.06 * D) * sh; W.base[c + 2] = (wet ? 0.74 : 0.14 + 0.01 * D) * sh; k++;
      });
      for (let i = k; i < W.n; i++) W.life[i] = 0; W.alive = k; W.cur = k;
      // some of it stays behind the front and drifts
      if (g < 1.7) { n.acc += dt * 75 * clamp(this.fx.quality || 1, 0.4, 1.2); while (n.acc > 1) { n.acc--; const a = Math.random() * 6.2832, r = rd * R * (0.9 + Math.random() * 0.08); this.land(n, a, r, out); if (out.des < 0) continue; const v = 120 * S * Math.min(1, 1.6 - g * 0.8), t = 0.9 + Math.random() * 0.2; this.fx.mush.spawn(n.x + Math.cos(a) * r, out.h + size * 0.25, n.z + Math.sin(a) * r, Math.cos(a) * v, 2 + Math.random() * 5, Math.sin(a) * v, 35 + Math.random() * 60, size * 0.9, size * 3, 0.54 * t, 0.49 * t, 0.43 * t, 0.42, 0.9, 0); } }
    }
    _dome(n) {
      const g = n.t * SPEED / n.R, D = this.domes[n.dome], V = D[0].material.uniforms.V.value, r = g < 1.2 ? g * 0.94 : 1.128 + 0.62 * (1 - Math.exp(-(g - 1.2) * 0.94 / 0.62)), k = smooth(0.4, 0.95, g) * (1 - smooth(1.9, 3.5, g)) * n.damp; if (k < 0.01) return;
      V.set(k, 0.20 + 0.66 * smooth(1.0, 3.1, g), r * n.R, this.heat(n)); D[0].material.uniforms.seed.value = n.seed; D.forEach((m) => { m.visible = true; m.position.set(n.x, n.gy + n.y0 * n.R * 0.6, n.z); m.scale.setScalar(r * n.R); m.updateMatrixWorld(); });
    }
    heat(n) { const q = n.t / n.k; return 3.2 * Math.exp(-q / 3.2) + 0.95 * Math.exp(-q / 11); }
    // the shape of the cloud at this moment
    shape(n) {
      const q = n.t / n.k, big = n.s > 1.2, wide = big ? 1.4 : 1, U = this.mat.uniforms, g = 1 - Math.exp(-q / 24), late = clamp((n.t - n.life + 90) / 90, 0, 1);
      const b = (0.225 * Math.min(1, 0.3 + 0.7 * Math.sqrt(q / 1.4)) + 0.10 * g + 0.03 * n.t / n.life) * (big ? 1.12 : 1), a = (0.40 * (1 - Math.exp(-q / 26)) + 0.10 * n.t / n.life) * wide, H = Math.max(n.y0, b * 0.35) + (big ? 1.55 : 1.8) * (1 - Math.exp(-q / 26)) * smooth(0, 3, q);
      U.C1.value.set(H, a, b, 0.55 * q / (1 + q / 45));
      const dry = n.y0 > 0.12; U.C2.value.set(dry ? 0.07 + 0.05 * g : 0.085 + 0.055 * g, dry ? Math.min(H, Math.max(0, q - 3) * 0.055) : H, 0.18 + 0.62 * (1 - Math.exp(-q / 9)), (0.05 + 0.07 * g) * smooth(0, 2, q) - 0.14 * smooth(45, 170, n.t));
      U.C3.value.set(this.heat(n), late, 0.07 * q / (1 + q / 60), n.seed); U.lean.value.copy(n.lean); U.lean.value.y = 1 - 0.985 * smooth(25, 110, n.t); U.soil.value.fromArray(n.soil); U.R.value = n.R; return { H, w: Math.max(a + b + 0.16, U.C2.value.z * 1.3) + n.lean.length() * 2, top: H + b * 1.15 + 0.16 };
    }
    // once a frame, when the camera stands: draw the clouds into their small picture. Gives the distance at which other smoke is drawn behind or before them
    draw(cam) {
      this.over.visible = false; const L = this.list; if (!L.length) return 0; const R = G.game.renderer, m = this.rays, e = cam.matrixWorld.elements, ty = Math.tan(cam.fov * 0.0087266) / (cam.zoom || 1), tx = ty * cam.aspect;
      m.vx.value.set(e[0], e[1], e[2]).multiplyScalar(tx); m.vy.value.set(e[4], e[5], e[6]).multiplyScalar(ty); m.vz.value.set(-e[8], -e[9], -e[10]); L.forEach((n) => { n.d = Math.hypot(n.x - cam.position.x, n.z - cam.position.z); });
      const S = R.getDrawingBufferSize(Nukes.sz || (Nukes.sz = new T.Vector2())), low = this.light || (this.fx.quality || 1) < 0.7, h = Math.round(low ? clamp(S.y / 3, 260, 330) : clamp(S.y / 2, 300, 540)) /* light: graphics built into the processor */, w = Math.round(h * S.x / S.y); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
      const rt = R.getRenderTarget(), ac = R.autoClear, au = R.shadowMap.autoUpdate, ca = R.getClearAlpha(), U = this.mat.uniforms; R.getClearColor(this.cc || (this.cc = new T.Color())); let any = false;
      L.slice().sort((a, b) => b.d - a.d).forEach((n) => {
        const s = this.shape(n), r = U.rect.value.set(1, 1, -1, -1); let behind = 0; // the part of the picture it can be in
        for (let i = 0; i < 8; i++) { _v.set(n.x + (i & 1 ? 1 : -1) * s.w * n.R, n.gy + (i & 2 ? s.top : -0.12) * n.R, n.z + (i & 4 ? 1 : -1) * s.w * n.R); _q.copy(_v).applyMatrix4(cam.matrixWorldInverse); if (_q.z > -1) { behind++; continue; } const x = _q.x / -_q.z / tx, y = _q.y / -_q.z / ty; r.x = Math.min(r.x, x); r.y = Math.min(r.y, y); r.z = Math.max(r.z, x); r.w = Math.max(r.w, y); }
        if (behind === 8) return; if (behind) r.set(-1, -1, 1, 1); r.set(clamp(r.x, -1, 1), clamp(r.y, -1, 1), clamp(r.z, -1, 1), clamp(r.w, -1, 1)); if (r.z <= r.x || r.w <= r.y) return;
        U.eye.value.set((cam.position.x - n.x) / n.R, (cam.position.y - n.gy) / n.R, (cam.position.z - n.z) / n.R); U.steps.value = low ? 64 : 96;
        if (!any) { any = true; R.setRenderTarget(this.rt); R.setClearColor(0, 0); R.autoClear = false; R.shadowMap.autoUpdate = false; R.clear(); } R.render(this.qs, this.qc);
      });
      if (any) { R.setRenderTarget(rt); R.setClearColor(this.cc, ca); R.autoClear = ac; R.shadowMap.autoUpdate = au; const O = this.over.material.uniforms; O.zk.value = -0.5 * cam.projectionMatrix.elements[14]; O.lk.value = 1 / Math.log2(cam.far + 1); this.over.visible = true; }
      const f = L.reduce((a, b) => (b.d < a.d ? b : a)); this.reach = f.R * 2; return Math.max(f.d, 1);
    }
    // builds the shader of the cloud before the first bomb falls
    warm(R) { const rt = R.getRenderTarget(), ac = R.autoClear; R.setRenderTarget(this.rt); this.mat.uniforms.C2.value.set(0.1, 1, 0.5, 0.1); R.render(this.qs, this.qc); R.setRenderTarget(rt); R.autoClear = ac; }
  }
  Nukes.SPEED = SPEED; G.Nukes = Nukes;
})();
