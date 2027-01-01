// What stands and moves in the streets near the camera: parked cars, traffic, lamp posts and signals, in three dimensions.
// Further off the street shader (G.streetMaterial in world.js) paints the same cars at the same places from the same numbers: G.STREET
// holds those rules once for both. Traffic runs in waves timed so that the two directions never meet at a crossing, and the signals follow it.
(function () {
  'use strict';
  const T = THREE, BS = 170, V = 12, SPOT = 6.4, HWV = 25, HWC = 90, NEAR = 250, POSTS = 340, FINE = 70, clamp = G.clamp;
  // the same whole-number hash in the shader and here; anything with fractions would round differently on the two
  const ih = (a, b, c) => { let n = Math.imul(a, 1597334677) ^ Math.imul(b, 3812015801 | 0) ^ Math.imul(c, 2798796415 | 0); n = Math.imul(n ^ (n >>> 15), 2246822519 | 0); n ^= n >>> 13; return (n & 0xffffff) / 16777216; };
  G.STREET = {
    HASH: `float ihash(int a, int b, int c){ uint n = uint(a) * 1597334677u ^ uint(b) * 3812015801u ^ uint(c) * 2798796415u; n = (n ^ (n >> 15u)) * 2246822519u; n ^= n >> 13u; return float(n & 0xffffffu) / 16777216.0; }
      bool minor(int k){ return ((k % 3) + 3) % 3 != 0; }`, // every third street is an avenue with four lanes; the others have two and a planted verge
    // p: place in the city; ns: the street runs along z; a: metres from its middle; l: metres along it. Leaves the car's own coordinates in q and its number in h
    PARKED: `float pi = floor(l / ${SPOT.toFixed(1)}), lc = (pi + 0.5) * ${SPOT.toFixed(1)}, sd = a > 0.0 ? 1.0 : -1.0, dir = ns ? -sd : sd, h = ihash(int(pi), int(ns ? id.x : id.y) * 4 + (ns ? 0 : 2) + (sd > 0.0 ? 1 : 0), 7);
          bool there = abs(mod(lc, 170.0) - 85.0) > 32.0 && h > 0.42; vec2 q = vec2(aa - po, (l - lc + (h - 0.7) * 1.2) * dir);`,
    MOVING: `float ln = step(6.6, aa), L = l * dir - ${V.toFixed(1)} * uNow - (ns ? 0.0 : 85.0), cl = floor(L / 170.0), u = L - cl * 170.0, sl = clamp(floor((u - 12.5) / 15.0), 0.0, 2.0), hm = ihash(int(cl) * 3 + int(sl), int(ns ? id.x : id.y) * 8 + (ns ? 0 : 4) + (ln > 0.5 ? 2 : 0) + (dir > 0.0 ? 1 : 0), 11);
          vec2 qm = vec2(aa - 3.3 - ln * 6.6, u - 20.0 - sl * 15.0 - (hm - 0.75) * 9.0); bool runs = hm > 0.45;`,
    // on a highway: r = metres along it
    HIGHWAY: `float ln = step(5.7, aa), dir = a > 0.0 ? 1.0 : -1.0, L = r * dir - (${HWV.toFixed(1)} + ln * -4.0) * uNow, cl = floor(L / ${HWC.toFixed(1)}), hm = ihash(int(cl), (ln > 0.5 ? 2 : 0) + (dir > 0.0 ? 1 : 0), 23);
          vec2 qm = vec2(aa - 2.9 - ln * 5.4, L - (cl + 0.5) * ${HWC.toFixed(1)} - (hm - 0.7) * 120.0); bool runs = hm > 0.4;`,
    NEAR
  };
  const minor = (k) => ((k % 3) + 3) % 3 !== 0;
  const PAINT = [[0.34, 0.62, 0.63, 0.63], [0.52, 0.27, 0.28, 0.3], [0.72, 0.025, 0.027, 0.03], [0.8, 0.32, 0.03, 0.025], [0.9, 0.03, 0.08, 0.2], [2, 0.34, 0.27, 0.17]]; // as in carTop
  const colour = (h, out, i) => { const k = (h * 7.31) % 1; for (let n = 0; n < 6; n++) if (k < PAINT[n][0]) { out[i] = PAINT[n][1]; out[i + 1] = PAINT[n][2]; out[i + 2] = PAINT[n][3]; return; } };

  // ---------- shapes: triangles with a colour, how much of the car's paint they take, and what they shine at night
  class Shape {
    constructor() { this.p = []; this.n = []; this.c = []; this.g = []; }
    quad(a, b, c, d, col, glow) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; [a, b, c, a, c, d].forEach((q) => { this.p.push(q[0], q[1], q[2]); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(col[0], col[1], col[2], col[3] || 0); this.g.push(...(glow || [0, 0, 0, 0])); }); }
    // a block between two rectangles: [half width, back, front, height] below and above
    block(lo, hi, cols, glow) { const f = (r) => [[-r[0], r[3], r[1]], [r[0], r[3], r[1]], [r[0], r[3], r[2]], [-r[0], r[3], r[2]]], A = f(lo), B = f(hi), c = Array.isArray(cols[0]) ? cols : [cols, cols, cols, cols, cols]; // back, right, front, left, top
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[j], A[i], B[i], B[j], c[i], glow); } this.quad(B[3], B[2], B[1], B[0], c[4], glow); }
    box(x, y, z, w, h, d, col, glow) { const s = new Shape(); s.block([w / 2, -d / 2, d / 2, 0], [w / 2, -d / 2, d / 2, h], col, glow); for (let i = 0; i < s.p.length; i += 3) this.p.push(s.p[i] + x, s.p[i + 1] + y, s.p[i + 2] + z); this.n.push(...s.n); this.c.push(...s.c); this.g.push(...s.g); }
    wheel(x, y, z, r, w) { const N = 10, s = x < 0 ? -1 : 1, tyre = [0.012, 0.012, 0.013], rim = [0.15, 0.155, 0.16]; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, P = (q, k, e) => [x + e, y + Math.sin(q) * r * k, z + Math.cos(q) * r * k], o = s * w / 2; this.quad(P(a, 1, w / 2), P(b, 1, w / 2), P(b, 1, -w / 2), P(a, 1, -w / 2), tyre); const f = s < 0 ? [P(a, 1, o), P(b, 1, o), P(b, 0.62, o), P(a, 0.62, o)] : [P(b, 1, o), P(a, 1, o), P(a, 0.62, o), P(b, 0.62, o)]; this.quad(f[0], f[1], f[2], f[3], tyre); if (s < 0) this.quad(P(a, 0.62, o), P(b, 0.62, o), P(b, 0, o), P(a, 0, o), rim); else this.quad(P(b, 0.62, o), P(a, 0.62, o), P(a, 0, o), P(b, 0, o), rim); } }
    // a rounded skin over a row of cross-sections, each a list of points from one side to the other; col(i, k): colour of the piece after section i and point k
    skin(rows, col) {
      const N = rows.map((R, i) => R.map((q, k) => { const a = rows[Math.min(i + 1, rows.length - 1)][k], b = rows[Math.max(i - 1, 0)][k], c = R[Math.min(k + 1, R.length - 1)], d = R[Math.max(k - 1, 0)], u = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], v = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; return [-n[0] / l, -n[1] / l, -n[2] / l]; }));
      for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < rows[0].length - 1; k++) { const c = col(i, k); [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]].forEach((e) => { this.p.push(...rows[e[0]][e[1]]); this.n.push(...N[e[0]][e[1]]); this.c.push(c[0], c[1], c[2], c[3] || 0); this.g.push(0, 0, 0, 0); }); }
    }
    build() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('tone', new T.Float32BufferAttribute(this.c, 4)); g.setAttribute('glow', new T.Float32BufferAttribute(this.g, 4)); return g; }
  }
  // z ahead. tall: an off-roader or van in place of a saloon
  function carShape(tall, far, under) {
    const s = new Shape(), P = [1, 1, 1, 1], D = [0.92, 0.92, 0.92, 1], GL = [0.018, 0.022, 0.026], K = [0.02, 0.02, 0.022], y1 = tall ? 0.95 : 0.8, y2 = tall ? 1.78 : 1.42, W = 0.9;
    if (far) {
    s.block([W * 0.97, -2.18, 2.18, 0.24], [W, -2.24, 2.24, 0.52], K.length ? [P, P, P, P, P] : P); s.block([W, -2.24, 2.24, 0.52], [W * 0.95, -2.16, tall ? 2.12 : 2.08, y1], [P, D, P, D, P]);
    const cb = tall ? [-2.05, 1.05] : [-1.62, 0.92], ct = tall ? [-1.85, 0.35] : [-1.0, 0.18]; s.block([W * 0.93, cb[0], cb[1], y1], [W * 0.74, ct[0], ct[1], y2], [GL, GL, GL, GL, P]);
    s.block([W * 0.76, ct[0] - 0.05, ct[1] + 0.05, y2 - 0.03], [W * 0.70, ct[0] + 0.08, ct[1] - 0.06, y2 + 0.04], P); [-1, 1].forEach((e) => { [ct[1] - (tall ? 1.0 : 0.62)].forEach((z) => s.quad(...((q) => (e > 0 ? q : [q[1], q[0], q[3], q[2]]))([[e * W * 0.945, y1, z + 0.08], [e * W * 0.945, y1, z - 0.08], [e * W * 0.755, y2, z - 0.08], [e * W * 0.755, y2, z + 0.08]]), P)); // door pillars
      s.box(e * 0.66, 0.6, 2.2, 0.36, 0.15, 0.1, [0.75, 0.76, 0.78], [2.6, 2.4, 1.9, 0]); s.box(e * 0.66, 0.62, -2.2, 0.36, 0.14, 0.1, [0.3, 0.02, 0.015], [1.5, 0.04, 0.02, 0]); if (!far) s.box(e * (W + 0.07), y1 + 0.02, 0.72, 0.16, 0.12, 0.1, K); });
    } else {
      // body: [z, half width, bonnet or boot height, sill height]; then the cabin: [z, height], with a painted strip wherever two sections stand close
      const up = tall ? 0.13 : 0, body = [[-2.27, 0.60, 0.60, 0.42], [-2.24, 0.78, 0.76 + up, 0.30], [-2.08, 0.87, 0.87 + up, 0.25], [-1.5, 0.90, 0.90 + up, 0.22], [0, 0.90, 0.88 + up, 0.22], [0.95, 0.90, 0.85 + up, 0.22], [1.6, 0.88, 0.79 + up, 0.23], [2.05, 0.83, 0.71 + up, 0.26], [2.22, 0.74, 0.62 + up, 0.32], [2.26, 0.58, 0.52 + up, 0.42]];
      s.skin(body.map((q) => { const y = q[2], b = q[3], w = q[1]; return [[-w * 0.93, b], [-w * 0.99, b + (y - b) * 0.3], [-w, b + (y - b) * 0.62], [-w * 0.95, y - 0.06], [-w * 0.84, y - 0.005], [0, y + 0.02], [w * 0.84, y - 0.005], [w * 0.95, y - 0.06], [w, b + (y - b) * 0.62], [w * 0.99, b + (y - b) * 0.3], [w * 0.93, b]].map((e) => [e[0], e[1], q[0]]); }), (i, k) => (k === 0 || k === 9 ? [0.12, 0.12, 0.12, 0.35] : P));
      [body[0], body[9]].forEach((q, m) => { const y = q[2], b = q[3], w = q[1] * 0.96, z = q[0]; const v = [[-w, b, z], [w, b, z], [w, y, z], [-w, y, z]]; if (m) s.quad(v[0], v[1], v[2], v[3], P); else s.quad(v[1], v[0], v[3], v[2], P); });
      const y0 = y1 + 0.03, cab = tall ? [[-2.12, y0], [-1.98, y2 - 0.05], [-1.9, y2], [-1.0, y2 + 0.02], [-0.9, y2 + 0.02], [0.1, y2], [0.2, y2 - 0.02], [1.02, y0]] : [[-1.72, y0], [-1.02, y2 - 0.04], [-0.92, y2 - 0.01], [-0.42, y2 + 0.01], [-0.32, y2 + 0.01], [0.12, y2 - 0.01], [0.22, y2 - 0.04], [1.0, y0]];
      s.skin(cab.map((q) => { const h = q[1] - y1 + 0.02, f = h / (y2 - y1), w = W * 0.90, t = W * (0.90 - 0.19 * f); return [[-w, y1 - 0.02], [-w + (w - t) * 0.5, y1 - 0.02 + h * 0.5], [-t, y1 - 0.02 + h * 0.9], [-t * 0.86, y1 - 0.02 + h], [0, y1 + h], [t * 0.86, y1 - 0.02 + h], [t, y1 - 0.02 + h * 0.9], [w - (w - t) * 0.5, y1 - 0.02 + h * 0.5], [w, y1 - 0.02]].map((e) => [e[0], e[1], q[0]]); }), (i, k) => { const end = i === 0 || i === 6, post = i === 1 || i === 3 || i === 5, side = k < 2 || k > 5; return end ? (k > 2 && k < 5 ? GL : k === 2 || k === 5 ? P : GL) : side && !post ? GL : P; });
      [-1, 1].forEach((e) => { s.box(e * 0.58, 0.51 + up * 0.8, 2.2, 0.30, 0.13, 0.08, [0.75, 0.76, 0.78], [2.6, 2.4, 1.9, 0]); s.box(e * 0.62, 0.62 + up, -2.23, 0.32, 0.14, 0.06, [0.3, 0.02, 0.015], [1.5, 0.04, 0.02, 0]); s.box(e * (W + 0.07), y1 + 0.04, 0.70, 0.16, 0.12, 0.1, K);
        [-1.34, 1.36].forEach((z) => { const N = 10, R = 0.43, X = e * 0.908, C = [0.010, 0.010, 0.010]; for (let i = 0; i < N; i++) { const a = -0.25 + i / N * 3.64, b = -0.25 + (i + 1) / N * 3.64, A = [X, 0.33 + Math.sin(a) * R, z + Math.cos(a) * R], B = [X, 0.33 + Math.sin(b) * R, z + Math.cos(b) * R], O = [X, 0.26, z]; if (e > 0) s.quad(O, B, A, O, C); else s.quad(O, A, B, O, C); } }); // the dark of the wheel arch
        [0.62, -0.36].forEach((z) => s.quad(...((q) => (e > 0 ? q : [q[1], q[0], q[3], q[2]]))([[e * 0.905, 0.34, z + 0.012], [e * 0.905, 0.34, z - 0.012], [e * 0.905, y1 - 0.03, z - 0.012], [e * 0.905, y1 - 0.03, z + 0.012]]), K)); }); // door gaps
    }
    if (!far) { s.box(0, tall ? 0.48 : 0.43, 2.22, 0.78, 0.13, 0.11, K); s.box(0, 0.5, -2.215, 0.5, 0.11, 0.05, [0.6, 0.6, 0.56]); }
    [-1, 1].forEach((x) => [-1.34, 1.36].forEach((z) => far ? s.quad(...[[-0.3, 0], [0.3, 0], [0.3, 0.62], [-0.3, 0.62]].map((q) => [x * 0.92, q[1], z - q[0] * x]), K) : s.wheel(x * 0.835, 0.33, z, 0.34, 0.21)));
    if (under) { const B = [0.035, 0.033, 0.031], E = [0.075, 0.07, 0.065]; s.quad([-W * 0.96, 0.25, -2.17], [W * 0.96, 0.25, -2.17], [W * 0.96, 0.25, 2.17], [-W * 0.96, 0.25, 2.17], B); s.box(0.15, 0.17, -0.3, 0.12, 0.09, 3.2, E); s.box(0, 0.15, 1.35, 0.7, 0.12, 0.7, E); s.box(0, 0.22, -1.34, 1.3, 0.1, 0.12, E); return s.build(); } // its underside, for one lying on its roof
    s.quad([-1.0, 0.03, 2.4], [1.0, 0.03, 2.4], [1.0, 0.03, -2.4], [-1.0, 0.03, -2.4], [0, 0, 0, -1]); return s.build(); // the dark under the car
  }
  function postShape() { const s = new Shape(), M = [0.16, 0.17, 0.18]; s.block([0.11, -0.11, 0.11, 0], [0.06, -0.06, 0.06, 8.3], M); s.box(0, 0, 0, 0.42, 0.7, 0.42, M); s.box(0, 8.2, 1.15, 0.09, 0.09, 2.4, M); s.box(0, 8.12, 2.35, 0.32, 0.13, 0.75, [0.3, 0.31, 0.32], [2.6, 1.75, 0.95, 0]); return s.build(); }
  // the arm reaches over the lanes; the lamps face the traffic that comes from +z. glow.w: which lamp, 1 red 2 amber 3 green
  function signalShape() {
    const s = new Shape(), M = [0.11, 0.12, 0.12], B = [0.015, 0.016, 0.016]; s.block([0.12, -0.12, 0.12, 0], [0.09, -0.09, 0.09, 6.2], M); s.box(-4.3, 5.95, 0, 8.8, 0.13, 0.13, M);
    [[0, 3.1], [-4.6, 5.35], [-8.4, 5.35]].forEach((h) => { s.box(h[0], h[1], 0.2, 0.36, 1.05, 0.26, B); [[0.76, [0.10, 0.01, 0.01], [3.2, 0.12, 0.06, 1]], [0.44, [0.09, 0.06, 0.01], [3.0, 1.5, 0.08, 2]], [0.12, [0.01, 0.07, 0.03], [0.15, 2.6, 1.0, 3]]].forEach((l) => s.box(h[0], h[1] + l[0], 0.35, 0.21, 0.21, 0.05, l[1], l[2])); }); return s.build();
  }
  const mats = {};
  function material(kind, reach) { // kind: car (moving, lit), parked, post, signal
    if (mats[kind]) return mats[kind]; const m = mats[kind] = new T.MeshStandardMaterial({ roughness: kind === 'post' || kind === 'signal' ? 0.7 : 0.38, metalness: 0.0 }), S0 = G.WX.S0;
    const pole = kind === 'post' || kind === 'signal', wreck = kind === 'wreck'; if (wreck) m.roughness = 0.85;
    m.onBeforeCompile = (sh) => { sh.uniforms.uPhase = Street.phase;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tone; attribute vec4 glow; attribute vec4 paint; varying vec3 vTone; varying vec3 vGl; varying float vDk; uniform float uPhase;' + (wreck ? ' varying vec3 vLoc; varying float vHurt;' : ''))
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTone = mix(tone.rgb, tone.rgb * paint.rgb, max(tone.a, 0.0)); vDk = tone.a < -0.5 ? 0.12 : 1.0; vGl = glow.rgb; float away = distance(cameraPosition, instanceMatrix[3].xyz); transformed *= smoothstep(${reach.toFixed(1)}, ${(reach * 0.88).toFixed(1)}, away);
          ${pole ? `{ vec2 bd = paint.gb; float A = length(bd); if (A > 0.01) { bd /= A; float h0 = A > 1.0 ? 0.9 : 7.0, y = max(transformed.y, 0.0), t = min(y, h0), k = A / h0, over = max(y - h0, 0.0), ox = (1.0 - cos(k * t)) / k + over * sin(A), oy = sin(k * t) / k + over * cos(A); /* bent along its length, or snapped over near the foot */
            float al = dot(transformed.xz, bd), th = k * t; vec2 side = transformed.xz - bd * al; transformed = vec3(side.x + bd.x * (ox + al * cos(th)), oy - al * sin(th), side.y + bd.y * (ox + al * cos(th))); vec3 nn = normal; float nl2 = dot(nn.xz, bd); vec2 ns2 = nn.xz - bd * nl2; vNormal = normalize(normalMatrix * mat3(instanceMatrix) * vec3(ns2 + bd * (nl2 * cos(th) + nn.y * sin(th)), nn.y * cos(th) - nl2 * sin(th)).xzy); } vGl *= 1.0 - paint.a; vTone *= 1.0 - 0.45 * paint.a; }` : ''}
          ${wreck ? `vLoc = transformed; vHurt = paint.a; { float hu = paint.a, up = smoothstep(0.55, 1.35, transformed.y), sd = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.61) * 6.28; /* the roof caved in, the sides pushed in */
            vec3 w = vec3(sin(transformed.z * 2.3 + sd) + 0.6 * sin(transformed.x * 4.1 + sd * 2.0), sin(transformed.z * 1.7 + transformed.x * 2.2 + sd * 3.0), sin(transformed.x * 2.9 + sd)); transformed.y -= up * hu * (0.34 + 0.20 * w.y) ; transformed += w * vec3(0.10, 0.05, 0.10) * hu * smoothstep(0.2, 0.7, transformed.y); transformed.z *= 1.0 - 0.07 * hu; }` : ''}
          ${kind === 'signal' ? 'float ph = mod(uPhase + paint.r * 85.0, 170.0), on = ph > 38.0 && ph < 84.0 ? 3.0 : ph >= 26.0 && ph <= 38.0 ? 2.0 : 1.0; vGl *= step(abs(glow.w - on), 0.1);' : ''}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone; varying vec3 vGl; varying float vDk;' + (wreck ? ` varying vec3 vLoc; varying float vHurt; float wh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float wn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(wh(i), wh(i + vec3(1, 0, 0)), f.x), mix(wh(i + vec3(0, 1, 0)), wh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wh(i + vec3(0, 0, 1)), wh(i + vec3(1, 0, 1)), f.x), mix(wh(i + vec3(0, 1, 1)), wh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }` : '')).replace('#include <opaque_fragment>', 'outgoingLight *= vDk;\n#include <opaque_fragment>').replace('#include <color_fragment>', wreck ? `{ float n = wn(vLoc * 2.3) * 0.6 + wn(vLoc * 7.0) * 0.4, n2 = wn(vLoc * 1.3 + 9.0), fire = smoothstep(0.45, 0.62, vHurt + (n - 0.5) * 0.5); vec3 dust = mix(vTone, vec3(0.21, 0.19, 0.165), smoothstep(0.25, 0.8, n * 0.6 + 0.35 * smoothstep(0.5, 1.4, vLoc.y)) * min(1.0, 0.45 + vHurt));
 vec3 burnt = mix(vec3(0.020, 0.018, 0.017), mix(vec3(0.070, 0.036, 0.022), vec3(0.13, 0.118, 0.108), smoothstep(0.50, 0.85, n2)), smoothstep(0.30, 0.80, n) * 0.85); diffuseColor.rgb = mix(dust, burnt, fire); }` /* dusty and dented, or burnt: soot, rust and white ash */ : 'diffuseColor.rgb = vTone;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGl * ' + (kind === 'signal' ? '1.0' : kind === 'parked' || wreck ? '0.0' : 'uWx[' + S0 + '].y') + ';'); };
    G.sunShadow(m); m.customProgramCacheKey = () => 'street|' + kind; return m;
  }

  class Street {
    // the cars parked along one side of the street next to block i, j
    _row(i, j, ns, sd, fn) {
      const mid = (ns ? i : j) * BS + 85, l0 = (ns ? j : i) * BS;
      for (let p = Math.floor((l0 - 53) / SPOT); (p + 0.5) * SPOT <= l0 + 53; p++) { const lc = (p + 0.5) * SPOT; if (Math.abs(lc - l0) >= 53) continue; const h = ih(p, (ns ? i : j) * 4 + (ns ? 0 : 2) + (sd > 0 ? 1 : 0), 7); if (h <= 0.42) continue;
        const l = lc - (h - 0.7) * 1.2, a = mid + sd * (minor(ns ? i : j) ? 9.1 : 14.95), dir = ns ? -sd : sd; fn(ns ? a : l, ns ? l : a, ns ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2, h); }
    }
    // every car parked within r of a place in the world
    parked(x, z, r, fn) {
      const c = (this.w.streetPlans || []).find((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + 300); if (!c) return; const o = c.plan.back(x - c.x, z - c.z), cx = o[0], cz = o[1], R = r * 1.2 + 90, has = c.has;
      for (let i = Math.floor((cx - R) / BS); i <= Math.ceil((cx + R) / BS); i++) for (let j = Math.floor((cz - R) / BS); j <= Math.ceil((cz + R) / BS); j++) for (let ns = 0; ns < 2; ns++) {
        if (!(ns ? (has(i, j) || has(i + 1, j)) && !c.one(i, j, i + 1, j) : (has(i, j) || has(i, j + 1)) && !c.one(i, j, i, j + 1))) continue;
        for (let sd = -1; sd <= 1; sd += 2) this._row(i, j, ns, sd, (u, v) => { const a = c.plan.at(u, v); if (Math.hypot(a[0] - x, a[1] - z) < r) fn(a[0], 0, a[1]); }); }
    }
    constructor(world) {
      this.w = world; this.at = new T.Vector3(1e9, 0, 0); this.eye = new T.Vector3(); this.dir = new T.Vector3(); this.segs = []; const mk = (geo, kind, reach, max) => { const g = geo.clone(), pa = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); pa.setUsage(T.DynamicDrawUsage); g.setAttribute('paint', pa); const m = new T.InstancedMesh(g, material(kind, reach), max); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.receiveShadow = true; m.matrixAutoUpdate = false; world.scene.add(m); m.max = max; m.pa = pa; return m; };
      const S = [carShape(false), carShape(true), carShape(false, true), carShape(true, true)], N = [90, 60, 500, 300]; this.park = S.map((g, i) => mk(g, 'parked', NEAR, N[i])); this.move = S.map((g, i) => mk(g, 'car', NEAR + 20, N[i])); // saloon and tall, then both again simpler for further off
      this.post = mk(postShape(), 'post', POSTS, 900); this.sig = mk(signalShape(), 'signal', POSTS, 300); this.L = { park: [], post: [], sig: [], wreck: [] }; this.burnt = [mk(carShape(false, false, true), 'wreck', NEAR, 200), mk(carShape(true, false, true), 'wreck', NEAR, 110)]; this.all = [...this.park, ...this.move, ...this.burnt, this.post, this.sig];
      this.hw = []; (world.roadRuns || []).forEach((R) => { for (let i = 1; i < R.length; i++) if (R[i].on) this.hw.push([R[i - 1], R[i]]); });
      (world.roadLinks || []).forEach((L) => this.hw.push(L));
    }
    _put(m, x, y, z, yaw, c) { const i = m.count; if (i >= m.max) return -1; const e = m.instanceMatrix.array, k = i * 16, s = Math.sin(yaw), o = Math.cos(yaw); e[k] = o; e[k + 1] = 0; e[k + 2] = -s; e[k + 3] = 0; e[k + 4] = 0; e[k + 5] = 1; e[k + 6] = 0; e[k + 7] = 0; e[k + 8] = s; e[k + 9] = 0; e[k + 10] = o; e[k + 11] = 0; e[k + 12] = x; e[k + 13] = y; e[k + 14] = z; e[k + 15] = 1; m.count = i + 1; if (c >= 0) colour(c, m.pa.array, i * 4); return i; }
    _done(m) { m.visible = m.count > 0; if (!m.count) return; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; m.pa.clearUpdateRanges(); m.pa.addUpdateRange(0, m.count * 4); m.pa.needsUpdate = true; }
    // everything that stands still, laid out again whenever the camera has moved a little
    _still(cam) {
      const c = this.city, put = (L, u, v, y, yaw, h) => { const e = c.plan.lie(u, v), a = c.plan.at(u, v); if (L === this.L.park) { L.push(a[0], y, a[1], yaw - e.rot, h); return; } const q = this._felled(a[0], a[1], yaw - e.rot); if (q !== null) L.push(a[0], y, a[1], yaw - e.rot, h, q ? q[0] : 0, q ? q[1] : 0, q ? q[2] : 0); }; /* posts and signals: also how they are bent */ this.segs.length = 0; const L = this.L, w = this.w; L.park.length = L.post.length = L.sig.length = L.wreck.length = 0; const scars = this.scars = w.scars ? w.scars.near(cam.x, cam.z, NEAR + 300) : [];
      if (c) {
        const o = c.plan.back(cam.x - c.x, cam.z - c.z), cx = o[0], cz = o[1], R = POSTS * 1.15, i0 = Math.floor((cx - R) / BS), i1 = Math.ceil((cx + R) / BS), j0 = Math.floor((cz - R) / BS), j1 = Math.ceil((cz + R) / BS), has = c.has;
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          // the street along z on the +x side of block i, the one along x on the +z side of block j, and the crossing at their corner
          for (let ns = 1; ns >= 0; ns--) {
            const there = ns ? (has(i, j) || has(i + 1, j)) && !c.one(i, j, i + 1, j) : (has(i, j) || has(i, j + 1)) && !c.one(i, j, i, j + 1); if (!there) continue;
            const mid = (ns ? i : j) * BS + 85, l0 = (ns ? j : i) * BS, sx = ns ? mid : l0, sz = ns ? l0 : mid; if (Math.abs(sx - cx) > R + 85 || Math.abs(sz - cz) > R + 85) continue;
            if (Math.abs(sx - cx) < NEAR + 90 && Math.abs(sz - cz) < NEAR + 90) this.segs.push([ns, mid, l0, ns ? i : j]);
            for (let sd = -1; sd <= 1; sd += 2) {
              if (ns ? has(sd < 0 ? i : i + 1, j) : has(i, sd < 0 ? j : j + 1)) for (let q = 0; q < 4; q++) { const l = l0 - 63.75 + q * 42.5, a = mid + sd * 17.9; put(L.post, ns ? a : l, ns ? l : a, 0.3, ns ? (sd < 0 ? Math.PI / 2 : -Math.PI / 2) : (sd < 0 ? 0 : Math.PI), -1); }
              if (Math.abs(sx - cx) > NEAR + 70 || Math.abs(sz - cz) > NEAR + 70) continue;
              this._row(i, j, ns, sd, (u, v, yaw, h) => {
                const a = c.plan.at(u, v), hit = scars.length ? w.scars.at(a[0], a[1], scars) : null; if (!hit) { put(L.park, u, v, 0.06, yaw, h); return; }
                // how a car looks after a blast: none left at the hole, crushed and burnt near it, burnt out further off, then dented and dusty with its glass gone. Few end up on their side or roof
                const k = w.scars.k, r1 = h * 53 % 1, r2 = h * 97 % 1, r3 = h * 211 % 1, o = Math.max(k * hit.R, 1); if (o < hit.rc * 1.45 || k < 0.05) return; const n = 1 - k, heavy = hit.nuke ? 1.15 : 1, hurt = clamp(n * 1.25 * heavy + (r1 - 0.5) * 0.35, 0.12, 1), far = Math.pow(n, 2.2) * (hit.nuke ? 26 : 11) * (0.4 + r1), over = hurt > 0.6 && r2 < 0.22 ? (r2 < 0.07 ? Math.PI : Math.PI / 2) * (r3 < 0.5 ? 1 : -1) : 0;
                L.wreck.push(a[0], 0.06, a[1], yaw - c.plan.lie(u, v).rot, h, (a[0] - hit.x) / o * far, (a[1] - hit.z) / o * far, over, over ? 1.5 + n * 5 : n * n * 2.2, hit.t + o / 450, (r3 - 0.5) * (0.15 + far * 0.16), hurt); });
            }
          }
          const n4 = has(i, j) + has(i + 1, j) + has(i, j + 1) + has(i + 1, j + 1), X = i * BS + 85, Z = j * BS + 85; if (n4 < 3 || (minor(i) && minor(j)) || c.one(i, j, i + 1, j) || c.one(i, j, i, j + 1) || c.one(i + 1, j, i + 1, j + 1) || c.one(i, j + 1, i + 1, j + 1) || Math.abs(X - cx) > R || Math.abs(Z - cz) > R) continue;
          [[1, 1, 0, 0], [-1, -1, Math.PI, 0], [-1, 1, -Math.PI / 2, 1], [1, -1, Math.PI / 2, 1]].forEach((s) => put(L.sig, X + s[0] * 18.2, Z + s[1] * 18.2, 0.3, s[2], s[3])); // at the near right corner of each approach
        }
      }
      this.near = this.hw.filter((s) => Math.min(Math.hypot(s[0].x - cam.x, s[0].z - cam.z), Math.hypot(s[1].x - cam.x, s[1].z - cam.z)) < NEAR + 120);
    }
    // what a blast made of a post: nothing left of it (null), untouched (0), or [bend to its side, bend ahead, when]. The bend is an angle; over 1 it has snapped and lies on the ground
    _felled(x, z, yaw) {
      const S = this.w.scars, H = this.scars; if (!H || !H.length) return 0; const h = S.at(x, z, H); if (!h) return 0; const k = S.k, d = k * h.R; if (d < h.rc * 1.3) return null;
      const r = Math.abs(Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1, a = h.nuke ? (k < 0.55 + 0.25 * r ? 1.38 + 0.14 * r : k < 0.92 ? 0.25 + 0.7 * (1 - k) * (1 + r) : r < 0.3 ? 0.12 : 0) : k < 0.30 + 0.25 * r ? 1.36 + 0.16 * r : k < 0.65 && r < 0.6 ? 0.18 + 0.7 * (0.65 - k) : 0; if (!a) return 0;
      const t = Math.atan2(x - h.x, z - h.z) + (r - 0.5) * 0.7 - yaw; return [Math.sin(t) * a, Math.cos(t) * a, h.t + d / 450]; // in the post's own axes
    }
    _bent(m, k, Q, i, now) { const e = m.pa.array, t = clamp((now - Q[i + 7]) / 1.1, 0, 1), f = t * t; e[k * 4 + 1] = Q[i + 5] * f; e[k * 4 + 2] = Q[i + 6] * f; e[k * 4 + 3] = (Q[i + 5] || Q[i + 6]) && t > 0 ? 1 : 0; }
    _traffic(now) {
      const c = this.city;
      if (c) for (let n = 0; n < this.segs.length; n++) {
        const [ns, mid, l0, id] = this.segs[n];
        for (let sd = -1; sd <= 1; sd += 2) for (let ln = 0; ln < (minor(id) ? 1 : 2); ln++) {
          const dir = ns ? -sd : sd, off = V * now + (ns ? 0 : 85), La = Math.min((l0 - 85) * dir, (l0 + 85) * dir) - off;
          for (let cl = Math.floor(La / BS); cl * BS < La + BS; cl++) for (let sl = 0; sl < 3; sl++) { const h = ih(cl * 3 + sl, id * 8 + (ns ? 0 : 4) + ln * 2 + (dir > 0 ? 1 : 0), 11); if (h <= 0.45) continue; const Lp = cl * BS + 20 + sl * 15 + (h - 0.75) * 9; if (Lp < La || Lp >= La + BS) continue;
            const l = (Lp + off) * dir, a = mid + sd * (3.3 + ln * 6.6); const P = c.plan, O = G.CityPlan.OUT; P.bend(ns ? a : l, ns ? l : a); const x = c.x + O[0], z = c.z + O[1]; if (!this._seen(x, 0, z, 6, NEAR + 20) || this._shut(x, z)) continue; P.bend(ns ? a : l + dir, ns ? l + dir : a); this._car(this.move, x, 0.06, z, Math.atan2(c.x + O[0] - x, c.z + O[1] - z), h); }
        }
      }
      for (let n = 0; n < this.near.length; n++) {
        const A = this.near[n][0], B = this.near[n][1], len = B.run - A.run, dx = (B.x - A.x) / len, dz = (B.z - A.z) / len;
        for (let sd = -1; sd <= 1; sd += 2) for (let ln = 0; ln < 2; ln++) { const off = (HWV - 4 * ln) * now, La = Math.min(A.run * sd, B.run * sd) - off;
          for (let cl = Math.floor(La / HWC) - 1; cl * HWC < La + len + HWC; cl++) { const h = ih(cl, ln * 2 + (sd > 0 ? 1 : 0), 23); if (h <= 0.4) continue; const L = (cl + 0.5) * HWC + (h - 0.7) * 120; if (L < La || L >= La + len) continue; const t = (L + off) * sd - A.run, a = sd * (2.9 + ln * 5.4); if (this._shut(A.x + dx * t, A.z + dz * t)) continue;
            this._car(this.move, A.x + dx * t - dz * a, A.y + (B.y - A.y) * t / len + 0.02, A.z + dz * t + dx * a, Math.atan2(dx * sd, dz * sd), h); } }
      }
    }
    // nobody drives where a bomb has fallen
    _shut(x, z) { const H = this.scars; for (let i = 0; i < H.length; i++) if (Math.hypot(H[i].x - x, H[i].z - z) < H[i].R) return true; return false; }
    // a car caught by a blast: pushed along or thrown, then standing or lying where it came to rest, on the ground as it is there now
    _wreck(Q, i, now) {
      const t = now - Q[i + 9], over = Q[i + 7], hurt = Q[i + 11], T0 = over ? 1.5 : 0.5 + Q[i + 8] * 0.3; if (t < 0) { this._car(this.park, Q[i], Q[i + 1], Q[i + 2], Q[i + 3], Q[i + 4]); return; } const q = Math.min(1, t / T0), k = over ? q : 1 - (1 - q) * (1 - q), x = Q[i] + Q[i + 5] * k, z = Q[i + 2] + Q[i + 6] * k, w = this.w; if (!this._seen(x, 2, z, 8, NEAR)) return;
      const h = Q[i + 4], tall = h * 37 % 1 > 0.68, m = this.burnt[tall ? 1 : 0], roll = over * k + (over ? 0 : Math.sin(q * Math.PI) * 0.12), side = Math.abs(Math.sin(over)) > 0.5, up = side ? 0.9 : over ? (tall ? 1.72 : 1.36) - 0.4 * hurt : hurt > 0.5 ? -0.20 : hurt > 0.3 ? -0.08 : 0; // burnt tyres let it down on its rims
      const yaw = Q[i + 3] + Q[i + 10] * k, n = this._put(m, x, w.groundHeight(x, z) + Q[i + 1] + up * (over ? k : Math.min(1, t)) + Q[i + 8] * 4 * q * (1 - q), z, yaw, -1); if (n < 0) return;
      const e = m.instanceMatrix.array, o = n * 16, c = Math.cos(roll), s = Math.sin(roll); for (let j = 0; j < 3; j++) { const a = e[o + j], b = e[o + 4 + j]; e[o + j] = a * c + b * s; e[o + 4 + j] = b * c - a * s; }
      const lean = (h * 131 % 1 - 0.5) * 0.10 * hurt * k; for (let j = 0; j < 3; j++) { const a = e[o + 4 + j], b = e[o + 8 + j]; e[o + 4 + j] = a - b * lean; e[o + 8 + j] = b + a * lean; }
      colour(h, m.pa.array, n * 4); m.pa.array[n * 4 + 3] = hurt * Math.min(1, t * 2.5);
    }
    // is a thing of this size in the picture? Leaves its squared distance in d2
    _seen(x, y, z, r, far) { const e = this.eye, f = this.dir, dx = x - e.x, dy = y - e.y, dz = z - e.z; this.d2 = dx * dx + dy * dy + dz * dz; if (this.d2 > far * far) return false; const a = dx * f.x + dy * f.y + dz * f.z + r; return a > 0 && (this.d2 < r * r || this.d2 * this.cone < a * a); }
    _car(set, x, y, z, yaw, h) { if (this._seen(x, y, z, 6, NEAR + 20)) this._put(set[(h * 37 % 1 > 0.68 ? 1 : 0) + (this.d2 > this.fine ? 2 : 0)], x, y, z, yaw, h); }
    // keep someone of radius r on foot out of the parked cars and the posts
    push(p, r, y) {
      if (!this.on || y - this.w.groundHeight(p.x, p.z) > 1.3) return;
      const out = (q, hx, hz) => { const dx = q.x, dz = q.z, cx = clamp(dx, -hx, hx), cz = clamp(dz, -hz, hz), ex = dx - cx, ez = dz - cz, d = Math.hypot(ex, ez); if (d >= r) return; if (d > 1e-4) { q.x += ex / d * (r - d); q.z += ez / d * (r - d); } else if (hx - Math.abs(dx) < hz - Math.abs(dz)) q.x += (dx < 0 ? -1 : 1) * (hx - Math.abs(dx) + r); else q.z += (dz < 0 ? -1 : 1) * (hz - Math.abs(dz) + r); };
      const P = this.L.park; for (let i = 0; i < P.length; i += 5) { const dx = p.x - P[i], dz = p.z - P[i + 2]; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue; const c = Math.cos(P[i + 3]), n = Math.sin(P[i + 3]), q = { x: dx * c - dz * n, z: dx * n + dz * c }, x0 = q.x, z0 = q.z; out(q, 0.92, 2.25); if (q.x !== x0 || q.z !== z0) { p.x = P[i] + q.x * c + q.z * n; p.z = P[i + 2] - q.x * n + q.z * c; } }
      [this.L.post, this.L.sig].forEach((Q) => { for (let i = 0; i < Q.length; i += 8) { if (Math.hypot(Q[i + 5], Q[i + 6]) > 1) continue; const dx = p.x - Q[i], dz = p.z - Q[i + 2]; if (Math.abs(dx) < 2 && Math.abs(dz) < 2) { const q = { x: dx, z: dz }; out(q, 0.2, 0.2); p.x = Q[i] + q.x; p.z = Q[i + 2] + q.z; } } });
    }
    // called with the camera as it will be drawn: only what is in the picture is sent to the graphics card
    view(camera) {
      const w = this.w, cam = this.eye.setFromMatrixPosition(camera.matrixWorld); Street.phase.value = (((85 - V * w.now) % 170) + 170) % 170;
      if (cam.y - Math.max(0, w.groundHeight(cam.x, cam.z)) > POSTS) { if (this.on) { this.on = false; this.all.forEach((m) => { m.visible = false; }); } return; }
      this.on = true; if (Math.hypot(cam.x - this.at.x, cam.z - this.at.z) > 20) { this.at.copy(cam); let best = null; (w.streetPlans || []).forEach((c) => { if (Math.hypot(c.x - cam.x, c.z - cam.z) < c.r + POSTS + 300) best = c; }); this.city = best; this._still(cam); }
      const p = camera.projectionMatrix.elements, tx = 1 / p[0], ty = 1 / p[5], wide = 1 / Math.sqrt(1 + tx * tx + ty * ty); camera.getWorldDirection(this.dir); this.cone = wide * wide * 0.97; this.fine = Math.pow(FINE * clamp(p[5] / 1.5, 1, 6), 2);
      this.all.forEach((m) => { m.count = 0; }); const L = this.L, P = L.park, Q = L.post, S = L.sig;
      for (let i = 0; i < P.length; i += 5) this._car(this.park, P[i], P[i + 1], P[i + 2], P[i + 3], P[i + 4]);
      for (let i = 0; i < Q.length; i += 8) if (this._seen(Q[i], 4, Q[i + 2], 9, POSTS)) { const k = this._put(this.post, Q[i], Q[i + 1], Q[i + 2], Q[i + 3], -1); if (k >= 0) this._bent(this.post, k, Q, i, w.now); }
      for (let i = 0; i < S.length; i += 8) if (this._seen(S[i], 4, S[i + 2], 12, POSTS)) { const k = this._put(this.sig, S[i], S[i + 1], S[i + 2], S[i + 3], -1); if (k >= 0) { this.sig.pa.array[k * 4] = S[i + 4]; this._bent(this.sig, k, S, i, w.now); } }
      for (let i = 0; i < L.wreck.length; i += 12) this._wreck(L.wreck, i, w.now);
      this._traffic(w.now); this.all.forEach((m) => this._done(m));
    }
  }
  Street.phase = { value: 0 }; G.Street = Street;
})();
