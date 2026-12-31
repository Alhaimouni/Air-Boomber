// What you find on an aircraft when you walk up to it: the open cockpit with its seat and pilot, probes, blades and scoops, the gun, and the
// servicing notes stencilled on the skin. Small parts are gathered into one mesh with colours of its own, so they cost a draw call or two in all.
(function () {
  'use strict';
  const T = THREE, K = G.AF, PI2 = Math.PI * 2, V3 = T.Vector3, clamp = G.clamp, loft = K.skin, _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new V3(1, 1, 1), _v = new V3();
  const lin = (h) => { _c.setHex(h); return [_c.r, _c.g, _c.b]; };

  // ---------- a bag of small coloured parts
  let mat = null, metal = null;
  K.bagMat = () => { if (mat) return mat; mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.04, side: T.DoubleSide }); mat.userData.noPaint = true; K.coat(mat, { kind: 'trim' }); return mat; };
  K.bagMetal = () => { if (metal) return metal; metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.78, side: T.DoubleSide }); metal.userData.noPaint = true; K.coat(metal, { kind: 'trim' }); return metal; };
  class Bag {
    constructor() { this.p = []; this.n = []; this.c = []; }
    get empty() { return !this.p.length; }
    tri(a, b, c, col, n) { if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; } [a, b, c].forEach((q) => { this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); }); }
    quad(a, b, c, d, col) { if (typeof col === 'number') col = lin(col); this.tri(a, b, c, col); this.tri(a, c, d, col); return this; }
    // any three.js shape, set down at x, y, z, turned by rx, ry, rz
    add(g, col, x, y, z, rx, ry, rz) {
      if (typeof col === 'number') col = lin(col); const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal; _m.compose(_v.set(x || 0, y || 0, z || 0), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YXZ')), _s);
      const v = new V3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).transformDirection(_m); this.n.push(v.x, v.y, v.z); this.c.push(col[0], col[1], col[2]); } return this;
    }
    // a box with its edges taken off
    box(w, h, d, col, x, y, z, rx, ry, rz, k) {
      k = Math.min(k == null ? 0.12 * Math.min(w, h, d) : k, 0.45 * Math.min(w, h, d)); const g = new T.BufferGeometry(), P = [], N = [], H = [w / 2, h / 2, d / 2], put = (L) => { const a = L[0], b = L[1], c = L[2]; let n = new V3().subVectors(new V3(...b), new V3(...a)).cross(new V3().subVectors(new V3(...c), new V3(...a))).normalize(); if (n.x * a[0] + n.y * a[1] + n.z * a[2] < 0) { L = L.slice().reverse(); n = n.negate(); } for (let i = 1; i < L.length - 1; i++) [L[0], L[i], L[i + 1]].forEach((q) => { P.push(...q); N.push(n.x, n.y, n.z); }); };
      const pt = (s, ax) => s.map((v, i) => v * (H[i] - (i === ax ? 0 : k)));
      for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; [-1, 1].forEach((o) => { const f = (a, b) => { const s = [0, 0, 0]; s[ax] = o; s[u] = a; s[v] = b; return pt(s, ax); }; put([f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)]); }); }
      for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach((o) => { const f = (e, face) => { const s = [0, 0, 0]; s[ax] = e; s[u] = o[0]; s[v] = o[1]; return pt(s, face); }; put([f(-1, u), f(1, u), f(1, v), f(-1, v)]); }); }
      for (let q = 0; q < 8; q++) { const s = [q & 1 ? 1 : -1, q & 2 ? 1 : -1, q & 4 ? 1 : -1]; put([pt(s, 0), pt(s, 1), pt(s, 2)]); }
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return this.add(g, col, x, y, z, rx, ry, rz);
    }
    cyl(r1, r2, h, col, x, y, z, rx, ry, rz, seg) { return this.add(new T.CylinderGeometry(r2, r1, h, seg || 12), col, x, y, z, rx, ry, rz); }
    // a hose, pipe or cable through the given points
    tube(pts, r, col, seg) { const L = pts.map((q) => new V3(q[0], q[1], q[2])); return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(L), Math.max(4, (seg || 5) * (L.length - 1)), r, 7), col); }
    mesh(m) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(this.p.length / 3 * 2), 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); return new T.Mesh(g, m || K.bagMat()); }
  }
  K.Bag = Bag;

  // ---------- the pilot, worked out as one smooth body round simple bones (js/pilot.js), relative to the eyes: nose at -z
  let pilot = null;
  K.pilotGeo = function () {
    if (pilot) return pilot; const { SM, cone, ell } = K.sdf, C = {}; Object.entries({ helm: 0xb4b8bb, rim: 0x24272a, mask: 0x23251f, suit: 0x465038, vest: 0x333a2a, glove: 0x5a5f45, strap: 0x7a7a63, boot: 0x17181a }).forEach((e) => { C[e[0]] = lin(e[1]); });
    const hose = [[0, -0.125, -0.08], [0.035, -0.2, -0.095], [0.09, -0.3, -0.05], [0.14, -0.38, 0.03], [0.17, -0.46, 0.12]], parts = {
      helm: (x, y, z) => { let d = ell(x, y, z, [0, 0.005, 0.105], [0.138, 0.15, 0.163]); d = SM(d, ell(x, y, z, [0, -0.065, 0.13], [0.128, 0.095, 0.115]), 0.03); return Math.max(d, -(y + 0.115), Math.min(1, -(z + 0.028) + Math.max(0, (y + 0.02) * 0.4))); },
      mask: (x, y, z) => { let d = SM(ell(x, y, z, [0, -0.075, 0.02], [0.075, 0.07, 0.075]), cone(x, y, z, [0, -0.08, -0.01], [0, -0.108, -0.062], 0.05, 0.036), 0.03); for (let i = 0; i < 4; i++) d = SM(d, cone(x, y, z, hose[i], hose[i + 1], 0.0165, 0.0165) - 0.0018 * Math.sin((y - z) * 420), 0.006); return d; },
      suit: (x, y, z) => { const X = Math.abs(x); let d = SM(ell(x, y, z, [0, -0.45, 0.18], [0.17, 0.28, 0.12]), cone(X, y, z, [0, -0.225, 0.165], [0.165, -0.255, 0.165], 0.066, 0.07), 0.05); d = SM(d, cone(x, y, z, [0, -0.1, 0.125], [0, -0.22, 0.155], 0.058, 0.064), 0.03);
        d = SM(d, cone(X, y, z, [0.2, -0.265, 0.16], [0.262, -0.5, 0.03], 0.062, 0.05), 0.03); d = SM(d, cone(X, y, z, [0.262, -0.5, 0.03], [0.215, -0.53, -0.22], 0.05, 0.036), 0.02); d = SM(d, cone(X, y, z, [0.085, -0.7, 0.14], [0.13, -0.66, -0.36], 0.088, 0.068), 0.04); d = SM(d, cone(X, y, z, [0.13, -0.66, -0.36], [0.13, -1.0, -0.52], 0.066, 0.05), 0.02);
        return d - 0.0022 * Math.sin(y * 95 + x * 40) * Math.sin(z * 80 + x * 60); },
      vest: (x, y, z) => { const X = Math.abs(x); let d = ell(x, y, z, [0, -0.42, 0.135], [0.168, 0.2, 0.12]); d = SM(d, ell(X, y, z, [0.085, -0.45, 0.03], [0.05, 0.07, 0.035]), 0.012); d = Math.min(d, SM(cone(X, y, z, [0.062, -0.205, 0.1], [0.075, -0.36, 0.02], 0.024, 0.024), cone(X, y, z, [0.062, -0.205, 0.1], [0.08, -0.2, 0.24], 0.024, 0.024), 0.01)); return d; },
      glove: (x, y, z) => { const X = Math.abs(x); return SM(cone(X, y, z, [0.215, -0.53, -0.2], [0.21, -0.525, -0.27], 0.042, 0.04), ell(X, y, z, [0.2, -0.515, -0.3], [0.036, 0.045, 0.045]), 0.02); }
    }, F = Object.values(parts), names = Object.keys(parts), f = (x, y, z) => { let d = 1; for (let i = 0; i < F.length; i++) d = Math.min(d, F[i](x, y, z)); return d; };
    pilot = K.skin(f, [-0.34, -1.06, -0.6], [0.34, 0.17, 0.33], 0.018, (x, y, z) => { let b = 0, bd = 9; for (let i = 0; i < F.length; i++) { const d = F[i](x, y, z); if (d < bd) { bd = d; b = i; } } const X = Math.abs(x); let c = C[names[b]]; if (names[b] === 'vest' && Math.abs(X - 0.07) < 0.021 && y > -0.42) c = C.strap; if (names[b] === 'helm' && (y < -0.084 || z < -0.018 && y < 0.03)) c = C.rim; if (names[b] === 'suit' && y < -0.92) c = C.boot; const s = names[b] === 'helm' ? 1 : 0.9 + 0.1 * Math.sin(x * 90 + y * 60) * Math.sin(z * 70 - y * 50); return [c[0] * s, c[1] * s, c[2] * s]; });
    pilot.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pilot.attributes.position.count * 2), 2)); return pilot;
  };

  // an ejection seat, the eyes of its pilot at x, y, z
  K.seat = function (B, x, y, z, red) {
    const dk = 0x1b1d1f, gr = 0x3a3e41, cush = red ? 0x3b3a30 : 0x3f4431, b = (w, h, d, c, dx, dy, dz, rx, k) => B.box(w, h, d, c, x + dx, y + dy, z + dz, rx || 0, 0, 0, k), T0 = 0.13;
    b(0.44, 0.86, 0.09, gr, 0, -0.42, 0.375, T0); b(0.36, 0.6, 0.06, cush, 0, -0.44, 0.31, T0, 0.02); b(0.42, 0.15, 0.42, dk, 0, -0.86, 0.12); b(0.38, 0.07, 0.4, cush, 0, -0.78, 0.1, 0, 0.025); // back, cushions, pan
    b(0.3, 0.27, 0.16, dk, 0, 0.055, 0.4, 0.08, 0.035); b(0.24, 0.16, 0.05, 0x2e2f29, 0, 0.02, 0.3, 0.08, 0.018); b(0.36, 0.09, 0.13, gr, 0, 0.21, 0.42, 0.08, 0.02); // headrest and the parachute box
    [-1, 1].forEach((s) => { b(0.035, 1.12, 0.05, 0x8a8f93, s * 0.19, -0.33, 0.47, T0); b(0.03, 0.3, 0.4, gr, s * 0.225, -0.74, 0.1, 0, 0.01); b(0.05, 0.12, 0.09, 0x6b7074, s * 0.2, 0.1, 0.38, 0, 0.01); B.cyl(0.018, 0.018, 0.5, 0x9a9ea1, x + s * 0.12, y - 0.28, z + 0.47, T0, 0, 0, 8); });
    for (let i = 0; i < 6; i++) B.cyl(0.011, 0.011, 0.024, i % 2 ? 0x16171a : 0xd6a516, x - 0.055 + i * 0.022, y - 0.7, z - 0.1, 0, 0, Math.PI / 2, 8); // the firing handle
    B.box(0.05, 0.03, 0.012, 0xa3261f, x + 0.1, y + 0.17, z + 0.34); return B;
  };

  // ---------- landing gear: a cast rim, the ribbed inside of a bay door, and the plumbing on a leg
  const RIM = new Map(), east = () => TEAL.concat(['tu160', 'an225']).indexOf(K.id) >= 0;
  K.rim = function (r, nose) {
    const green = east(), key = r + '|' + nose + green; let q = RIM.get(key); if (!q) { const B = new Bag(), c = green ? 0x4d7f5c : 0xb9bdbf, n = nose ? 6 : 9;
      const g = new T.LatheGeometry([[0.665, 0.2], [0.63, 0.215], [0.6, 0.205], [0.575, 0.15], [0.545, 0.085], [0.47, 0.07], [0.3, 0.1], [0.25, 0.115], [0.235, 0.2], [0.2, 0.235], [0.1, 0.245], [0, 0.245]].map((p) => new T.Vector2(p[0] * r, p[1] * r)), 22), f = new T.CircleGeometry(r * 0.075, 8), b = new T.CylinderGeometry(r * 0.022, r * 0.022, r * 0.03, 6);
      [1, -1].forEach((s) => { B.add(g, c, 0, 0, 0, 0, 0, -s * Math.PI / 2); for (let i = 0; i < n; i++) { const a = i / n * PI2, e = a + PI2 / n / 2; B.add(f, 0x0b0c0d, s * r * 0.087, Math.sin(a) * r * 0.41, Math.cos(a) * r * 0.41, 0, s * Math.PI / 2, 0); B.add(b, 0x5c6064, s * r * 0.105, Math.sin(e) * r * 0.32, Math.cos(e) * r * 0.32, 0, 0, Math.PI / 2); B.add(b, 0x5c6064, s * r * 0.21, Math.sin(a) * r * 0.625, Math.cos(a) * r * 0.625, 0, 0, Math.PI / 2); } });
      q = B.mesh().geometry; RIM.set(key, q); } const o = new T.Mesh(q, K.bagMat()); o.userData.noCast = true; return o;
  };
  const inside = () => (east() ? 0x9db0a4 : 0xc6c9c6);
  // the inside of a door: a white pan, a lip all round, ribs, and the arms that carry it. It runs from the hinge (x = 0) towards s
  K.doorFrame = function (w, l, s) {
    const B = new Bag(), c = inside(), t = Math.min(0.05, w * 0.12), n = Math.max(2, Math.min(7, Math.round(l / 0.32))); B.box(w * 0.92, 0.008, l * 0.94, c, s * w * 0.48, 0.014, 0, 0, 0, 0, 0); [0.05, 0.93].forEach((f) => B.box(t * 0.4, t, l * 0.9, c, s * w * f, 0.012 + t / 2, 0));
    for (let i = 0; i <= n; i++) B.box(w * 0.86, t * 0.9, t * 0.35, c, s * w * 0.49, 0.012 + t * 0.45, (i / n - 0.5) * l * 0.88); [-0.3, 0.3].forEach((f) => { B.box(w * 0.5, t * 0.7, t * 0.7, 0x6d7276, s * w * 0.22, 0.02 + t, f * l); B.cyl(t * 0.35, t * 0.35, t * 1.6, 0x4a4e52, s * w * 0.02, 0.012, f * l, Math.PI / 2, 0, 0, 8); }); return B.mesh();
  };
  K.legDoor = function (to, x, y, h, d, s) { const B = new Bag(), c = inside(); B.box(0.006, h * 0.94, d * 0.94, c, x, y, 0, 0, 0, 0, 0); for (let i = 0; i < 5; i++) B.box(0.03, 0.02, d * 0.9, c, x + s * 0.015, y + (i / 4 - 0.5) * h * 0.88, 0); [-1, 1].forEach((e) => B.box(0.03, h * 0.9, 0.02, c, x + s * 0.015, y, e * d * 0.45)); to.add(B.mesh()); };
  // brake pipes and wiring down the leg, clamps, the data plate, a towing ring, and the bright piston that slides in the leg
  K.legFit = function (steer, low, q, off) {
    const r = q.r, L = q.L, B = new Bag(), C = new Bag(), S = new Bag(), at = (f) => off * Math.min(1, f / 0.55), k = r * 0.2;
    [[0.55, 0x151617, 0.024], [-0.4, 0x151617, 0.018], [0.05, 0x8d9296, 0.012]].forEach((e) => { const y1 = 0.58; B.tube([0.04, 0.2, 0.38, y1].map((f, i) => [at(f) + Math.sin(e[0]) * k * 1.05 + (i % 2) * 0.01, -L * f, Math.cos(e[0]) * k * 1.05]), r * e[2], e[1], 4); });
    [0.14, 0.3, 0.47].forEach((f) => B.cyl(r * 0.212, r * 0.212, r * 0.05, 0x6f7478, at(f), -L * f, 0, 0, 0, off ? Math.atan2(off, L * 0.55) : 0, 16)); B.box(r * 0.2, r * 0.26, r * 0.02, 0x23262a, at(0.25), -L * 0.25, -k * 0.99); B.box(r * 0.16, r * 0.2, r * 0.03, 0xb4a35c, at(0.25), -L * 0.25, -k * 0.995); B.box(r * 0.3, r * 0.3, r * 0.22, 0x9a9ea1, at(0.08), -L * 0.08, 0);
    C.cyl(r * 0.125, r * 0.125, L * 0.3, 0xd8dcdf, off, -L * 0.75, 0, 0, 0, 0, 18); const wy = -L * 0.93; if (!q.nose) S.tube([[off, -L * 0.62, r * 0.15], [off + r * 0.05, -L * 0.72, r * 0.36], [off + r * 0.03, -L * 0.84, r * 0.27], [off, wy, r * 0.12]], r * 0.026, 0x121314, 6); S.add(new T.TorusGeometry(r * 0.075, r * 0.018, 6, 14), 0xb03a2c, off, wy, -r * 0.17); S.cyl(r * 0.16, r * 0.16, r * 0.1, 0x9da1a4, off, -L * 0.9, 0, 0, 0, 0, 14);
    [[steer, B.mesh()], [low, C.mesh(K.bagMetal())], [low, S.mesh()]].forEach((e) => { e[1].userData.noCast = true; e[0].add(e[1]); });
  };

  // ---------- the cockpit under the glass. RD: the glass as cross-sections [z, half width, top, sill - 0.1, sill]; lid(a, b): cover the hull up to a and from b on
  const TEAL = ['su27', 'mig29', 'su47', 'su57'];
  K.interior = function (core, hull, RD, sec, eye, spec, lid) {
    const z0 = RD[0][0], z1 = RD[RD.length - 1][0], ez = eye[2], ey = eye[1], two = spec.id === 'f14', L = hull.userData.loft.rows, W = (z) => sec(RD, z)[1], S = (z) => sec(RD, z)[4]; let a = Math.max(z0 + 0.3, ez - 1.02), b = Math.min(z1 - 0.22, ez + (two ? 2.05 : 0.6)); if (W(ez) < 0.28 || b - a < 0.9) return false;
    // half width of the hull at height y
    const HW = (z, y) => { const q = sec(L, z), up = y >= q[4], h = up ? q[2] - q[4] : q[4] - q[3], n = up ? q[5] : q[6], u = Math.min(1, Math.abs(y - q[4]) / Math.max(0.01, h)); return q[1] * Math.pow(Math.max(0, 1 - Math.pow(u, n)), 1 / n); };
    // take the lid off the hull
    const g = hull.geometry, I = g.index.array, out = [], names = Object.keys(g.attributes), A = names.map((k) => [Array.from(g.attributes[k].array), g.attributes[k].itemSize]), P = A[names.indexOf('position')][0], mids = new Map(), A0 = Math.min(a, z0 + (z1 - z0) * 0.07), B0 = b;
    const inn = (i) => { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2], w = W(z), s = S(z); return y > sec(L, z)[4] && z > A0 && z < B0 && (y > s + 0.004 && x < w + 0.004 || z > a && z < b && x < w - 0.035 && y > s - (x < w * 0.62 || HW(z, s) > w - 0.01 ? 0.45 : 0.02 + 0.4 * (1 - x / w))); };
    const mid = (i, j) => { const k = i < j ? i + '_' + j : j + '_' + i; let m = mids.get(k); if (m == null) { m = P.length / 3; A.forEach((q) => { for (let c = 0; c < q[1]; c++) q[0].push((q[0][i * q[1] + c] + q[0][j * q[1] + c]) / 2); }); mids.set(k, m); } return m; };
    const cut = (i, j, k, d) => { const n = inn(i) + inn(j) + inn(k); if (n === 3) return; const z = [P[i * 3 + 2], P[j * 3 + 2], P[k * 3 + 2]]; if (!d || Math.max(...z) < A0 || Math.min(...z) > B0 || Math.max(P[i * 3 + 1], P[j * 3 + 1], P[k * 3 + 1]) < S(z[0]) - 0.6) { out.push(i, j, k); return; } // the edge of the hole is worked out in ever smaller pieces
      const p = mid(i, j), q = mid(j, k), r = mid(k, i); if (!n && !inn(p) && !inn(q) && !inn(r)) { out.push(i, j, k); return; } cut(i, p, r, d - 1); cut(p, j, q, d - 1); cut(r, q, k, d - 1); cut(p, q, r, d - 1); };
    for (let i = 0; i < I.length; i += 3) cut(I[i], I[i + 1], I[i + 2], 4);
    names.forEach((k, q) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(A[q][0]), A[q][1]))); g.setIndex(out);
    const teal = TEAL.indexOf(spec.id) >= 0, wall = lin(teal ? 0x2f6f70 : 0x4a4f53), deck = lin(teal ? 0x275c5e : 0x1a1c1e), rail = lin(0x2a2d30), foot = lin(0x17191b), B = new Bag(), r = G.rng(spec.id.length * 77 + spec.id.charCodeAt(1)), N = 12, rows = [];
    for (let i = 0; i <= N; i++) { const z = a + (b - a) * i / N, w = W(z) - 0.012, s = S(z), fl = Math.max(sec(L, z)[3] + 0.08, ey - 1.12), top = Math.max(fl + 0.1, Math.min(s - 0.1, ey - 0.58)), x1 = Math.min(w - 0.05, Math.max(0.12, HW(z, top) - 0.04)), x2 = Math.max(0.1, Math.min(x1 - 0.03, 0.25)); rows.push({ z, s, top, x1, x2, fl, P: [[w, s + 0.012], [w - 0.055, s + 0.016], [w - 0.06, s - 0.02], [x1, (s + top) / 2], [x1, top], [x2, top], [x2, fl], [0, fl]] }); }
    const cols = [rail, rail, wall, wall, deck, deck, foot];
    for (let i = 0; i < N; i++) for (let j = 0; j < 7; j++) [1, -1].forEach((sd) => { const A = rows[i], C = rows[i + 1], q = (R, k) => [R.P[k][0] * sd, R.P[k][1], R.z]; if (sd > 0) B.quad(q(A, j), q(A, j + 1), q(C, j + 1), q(C, j), cols[j]); else B.quad(q(A, j), q(C, j), q(C, j + 1), q(A, j + 1), cols[j]); });
    [rows[0], rows[N]].forEach((R, k) => { for (let j = 1; j < 7; j++) B.quad([R.P[j][0], R.P[j][1], R.z], [-R.P[j][0], R.P[j][1], R.z], [-R.P[j + 1][0], R.P[j + 1][1], R.z], [R.P[j + 1][0], R.P[j + 1][1], R.z], k ? wall : foot); });
    { // where the glass overhangs the body, a skirt closes the slot below the sill
      const M = 40, e0 = z0 + 0.12, e1 = z1 - 0.12, V = [], U = [], J = [], R = []; for (let i = 0; i <= M; i++) { const z = e0 + (e1 - e0) * i / M, w = W(z), s = S(z); if (HW(z, s) > w + 0.01 || w < 0.05) { R.push(null); continue; } let d = 0.03, m = 0; for (let y = 0; y < 0.5; y += 0.02) m = Math.max(m, HW(z, s - y)); while (d < 0.5 && HW(z, s - d) < Math.min(w - 0.03, m - 0.01)) d += 0.004; R.push([z, w, s, d, HW(z, s - d) + 0.003]); }
      const smooth = R.map((q, i) => { if (!q) return null; let t = 0, n = 0; for (let k = -2; k <= 2; k++) if (R[i + k]) { t += R[i + k][3]; n++; } const d = Math.max(q[3], t / n) + 0.012; return [q[0], q[1], q[2], d, HW(q[0], q[2] - d) + 0.003]; });
      [1, -1].forEach((sd) => { let last = -1; smooth.forEach((q) => { if (!q) { last = -1; return; } const [z, w, s, d, x] = q, o = V.length / 3; [[w + 0.004, s + 0.004], [w * 0.55 + x * 0.45 + 0.006, s - d * 0.4], [x, s - d]].forEach((c) => { V.push(c[0] * sd, c[1], z); U.push(z, c[1]); }); if (last >= 0) for (let j = 0; j < 2; j++) { const A = last + j, B2 = o + j; if (sd > 0) J.push(A, B2, B2 + 1, A, B2 + 1, A + 1); else J.push(A, B2 + 1, B2, A, A + 1, B2 + 1); } last = o; }); });
      if (J.length) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(V, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(new T.BufferAttribute(new Uint32Array(J), 1)); q.computeVertexNormals(); q.userData.k = 'm'; const o = new T.Mesh(q, hull.material); o.userData.fpHide = true; core.add(o); } }
    const at = (z) => rows[clamp(Math.round((z - a) / (b - a) * N), 0, N)], KN = [0x2a2d30, 0x2a2d30, 0x8c9094, 0xb8b4a4, 0x9c2a22, 0xc79a25];
    const crew = [0].concat(two ? [1.45] : []);
    crew.forEach((dz) => { const cz = ez + dz, R = at(cz - 0.2);
      // consoles: panels of switches and knobs, throttle and stick
      [1, -1].forEach((sd) => { for (let q = 0; q < 5; q++) { const z = cz - 0.52 + q * 0.17, H = at(z), w = H.x1 - H.x2; if (w < 0.05) continue; const cx = sd * (H.x1 + H.x2) / 2; B.box(w * 0.86, 0.014, 0.155, 0x202326, cx, H.top + 0.007, z); for (let k = 0; k < 9; k++) { const x = cx + ((k % 3) - 1) * w * 0.25, zz = z + ((k / 3 | 0) - 1) * 0.045; if (r() < 0.25) continue; if (r() < 0.4) B.cyl(0.009, 0.008, 0.018, r.pick(KN), x, H.top + 0.022, zz, 0, 0, 0, 8); else B.box(0.009, 0.018, 0.009, r.pick(KN), x, H.top + 0.022, zz, 0, 0, 0, 0); } }
        for (let q = 0; q < 3; q++) { const z = cz - 0.45 + q * 0.32, H = at(z); B.box(0.02, 0.09, 0.2, 0x33373a, sd * (H.x1 - 0.004), H.top + 0.09, z); } B.tube([[sd * (R.x1 - 0.02), R.top + 0.05, cz + 0.3], [sd * (R.x1 - 0.03), R.top + 0.15, cz], [sd * (R.x1 - 0.02), R.top + 0.08, cz - 0.35]], 0.008, 0x151617); });
      const thr = at(cz - 0.3); B.box(0.06, 0.09, 0.1, 0x111315, -Math.min(0.215, thr.x1 - 0.03), Math.max(thr.top + 0.05, ey - 0.56), cz - 0.3, 0.2); B.cyl(0.02, 0.016, 0.2, 0x111315, spec.id === 'f16' || spec.id === 'f35' || spec.id === 'f22' ? 0.21 : 0.02, ey - 0.6, cz - 0.3, -0.1); K.seat(B, 0, ey, cz, teal);
      // instrument panel with its screens, seen from behind over the pilot's shoulder
      const pz = cz - 0.66, H = at(pz), pw = Math.min(W(pz) - 0.07, 0.34), pt = Math.max(S(pz) + 0.02, ey - 0.235), ph = pt - (ey - 0.75), my = pt - ph / 2; B.box(pw * 2, ph, 0.05, 0x15171a, 0, my, pz - 0.03, -0.1); B.box(0.17, 0.3, 0.16, 0x15171a, 0, my - ph * 0.55, pz + 0.02);
      const scr = teal ? 0x1c3d2c : 0x16382f, S3 = [[-0.62, 0.02], [0.62, 0.02], [0, -0.05]]; S3.forEach((q) => { B.box(0.17, 0.17, 0.02, 0x2b2f33, q[0] * pw, my + 0.02 + q[1], pz + 0.0, -0.1); B.box(0.13, 0.13, 0.012, scr, q[0] * pw, my + 0.02 + q[1], pz + 0.008, -0.1); });
      for (let k = 0; k < 12; k++) B.cyl(0.008, 0.008, 0.02, r.pick(KN), (k % 6 - 2.5) * pw * 0.3, my - 0.11 - (k / 6 | 0) * 0.03, pz + 0.004, Math.PI / 2 - 0.1, 0, 0, 7);
      if (!dz) { // the hood over the instruments, and the glass plate the pilot aims through
        const h0 = pz + 0.05, h1 = Math.max(a - 0.12, z0 + 0.12), hood = loft([[h1, Math.max(0.05, W(h1) * 0.75), S(h1) + 0.045, S(h1) - 0.05, S(h1)], [(h0 + h1) / 2, Math.min(W((h0 + h1) / 2) - 0.03, 0.4), Math.max(S((h0 + h1) / 2) + 0.05, pt + 0.0), S(pz) - 0.1, S(pz) - 0.02], [h0 - 0.1, pw + 0.035, pt + 0.055, pt - 0.1, pt - 0.05], [h0, pw + 0.03, pt + 0.045, pt - 0.1, pt - 0.06]], K.M.cabin, { half: true, n: 3.2, seg: 30 }); hood.userData.fpHide = true; core.add(hood);
        if (spec.id !== 'f35' && spec.id !== 'x29') { B.box(0.15, 0.085, 0.17, 0x101214, 0, pt + 0.075, pz - 0.08, 0, 0, 0, 0.02); [-1, 1].forEach((s) => B.box(0.008, 0.17, 0.014, 0x1b1d1f, s * 0.083, pt + 0.17, pz - 0.06, -0.32)); B.box(0.17, 0.008, 0.012, 0x1b1d1f, 0, pt + 0.25, pz - 0.034, -0.32); const cg = new T.Mesh(new T.PlaneGeometry(0.16, 0.16), K.glass); cg.position.set(0, pt + 0.175, pz - 0.06); cg.rotation.x = -0.32; cg.userData.fpHide = true; core.add(cg); }
        // a mirror or two on the bow, and the hinge gear behind the seat
        const dz2 = ez + 0.5; if (!two && b > dz2) { B.box(0.3, 0.12, 0.12, 0x34383b, 0, at(dz2).s - 0.08, b - 0.08); B.cyl(0.03, 0.03, 0.34, 0x8a8f93, 0, at(dz2).s + 0.0, b - 0.02, 0, 0, Math.PI / 2, 10); } }
    });
    const ms = B.mesh(); ms.userData.fpHide = true; core.add(ms); if (two) { const p2 = new T.Mesh(K.pilotGeo(), K.bagMat()); p2.position.set(0, ey, ez + 1.45); p2.userData.fpHide = true; core.add(p2); }
    lid(a, b); K.pit = true; return true;
  };

  // ---------- stencils: one picture holds them all
  const ST = {}; let atlas = null;
  function stencils() {
    if (atlas) return atlas; const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); let px = 4, py = 4, rh = 0;
    const cell = (name, w, h, f) => { if (px + w > 1020) { px = 4; py += rh + 6; rh = 0; } x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.translate(px, py); f(w, h); x.restore(); ST[name] = [px / 1024, 1 - (py + h) / 1024, w / 1024, h / 1024, w / h]; px += w + 6; rh = Math.max(rh, h); };
    const words = (name, L, col, size, w) => cell(name, w || 250, L.length * size * 1.18 + 6, (W) => { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `bold ${size}px "Arial Narrow", Arial, sans-serif`; L.forEach((t, i) => x.fillText(t, W / 2, (i + 0.55) * size * 1.18 + 2, W - 6)); });
    [['d', 'rgba(28,31,35,0.86)'], ['w', 'rgba(226,229,231,0.9)'], ['r', 'rgba(150,34,28,0.92)']].forEach((k) => {
      words(k[0] + 'step', ['NO STEP'], k[1], 40, 200); words(k[0] + 'push', ['NO PUSH'], k[1], 40, 200); words(k[0] + 'hoist', ['HOIST', 'POINT'], k[1], 30, 110); words(k[0] + 'jack', ['▲', 'JACK HERE'], k[1], 26, 130);
      words(k[0] + 'note', ['GROUND SERVICE CONNECTION', 'CHECK CAP IS LOCKED', 'BEFORE FLIGHT  28 V DC'], k[1], 17, 240); words(k[0] + 'fuel', ['FUEL  JP-8', 'NATO F-34', 'PRESSURE 50 PSI MAX'], k[1], 22, 200); words(k[0] + 'oxy', ['LIQUID OXYGEN', 'NO SMOKING', 'KEEP FREE OF OIL'], k[1], 20, 190); words(k[0] + 'ctl', ['CONTROL SURFACE', 'KEEP HANDS CLEAR'], k[1], 20, 200);
      cell(k[0] + 'earth', 60, 60, () => { x.strokeStyle = k[1]; x.lineWidth = 4; x.beginPath(); x.arc(30, 30, 25, 0, 7); x.moveTo(30, 12); x.lineTo(30, 30); x.moveTo(14, 30); x.lineTo(46, 30); x.moveTo(20, 38); x.lineTo(40, 38); x.moveTo(26, 46); x.lineTo(34, 46); x.stroke(); });
      cell(k[0] + 'dash', 240, 16, () => { x.fillStyle = k[1]; for (let i = 0; i < 6; i++) x.fillRect(4 + i * 40, 4, 26, 8); });
    });
    cell('intake', 210, 150, (w, h) => { x.fillStyle = 'rgba(160,30,26,0.95)'; x.beginPath(); x.moveTo(4, 4); x.lineTo(w - 4, h / 2); x.lineTo(4, h - 4); x.closePath(); x.fill(); x.fillStyle = '#efece4'; x.font = 'bold 27px Arial, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('DANGER', 14, h / 2 - 14, 118); x.fillText('INTAKE', 14, h / 2 + 16, 110); });
    cell('gun', 260, 90, (w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(24,22,20,0)'); g.addColorStop(0.25, 'rgba(24,22,20,0.55)'); g.addColorStop(1, 'rgba(24,22,20,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(w / 2, h / 2, w / 2, h * 0.4, 0, 0, 7); x.fill(); x.fillStyle = '#0a0a0b'; x.beginPath(); x.ellipse(74, h / 2, 62, 16, 0, 0, 7); x.fill(); x.fillStyle = '#4a4d50'; x.beginPath(); x.arc(122, h / 2, 8, 0, 7); x.fill(); });
    cell('grille', 150, 90, (w, h) => { x.fillStyle = '#101214'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 10); x.fill(); x.strokeStyle = '#5a5f64'; x.lineWidth = 5; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(8, i * h / 9); x.lineTo(w - 8, i * h / 9); x.stroke(); } });
    cell('cap', 80, 80, () => { x.strokeStyle = 'rgba(20,22,25,0.8)'; x.lineWidth = 3; x.beginPath(); x.arc(40, 40, 34, 0, 7); x.stroke(); x.fillStyle = 'rgba(20,22,25,0.75)'; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(40 + Math.cos(i * 0.785) * 27, 40 + Math.sin(i * 0.785) * 27, 2.6, 0, 7); x.fill(); } x.fillRect(22, 37, 36, 6); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; atlas = new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.02, side: T.DoubleSide }); atlas.userData.noPaint = atlas.userData.decal = true; return atlas;
  }
  // a stencil on the body, h metres high, at station z and a degrees above the waterline, on the right (side 1) or the left (-1); it reads the right way on both
  function onHull(m, core, hull, name, z, a, h, side) {
    const M = stencils(), s = ST[name], w = h * s[4], D = hull.userData.loft.rows, q = K.loft.sec(D, z), R = Math.max(0.2, (q[1] + (q[2] - q[3]) / 2) / 2), dg = h / R * 57.3; if (z - w / 2 < D[0][0] || z + w / 2 > D[D.length - 1][0]) return;
    const p = side > 0 ? K.patch(hull, z - w / 2, z + w / 2, a - dg / 2, a + dg / 2, M, { unit: true, fu: true, nz: 3, na: 3, lift: 0.006 }) : K.patch(hull, z - w / 2, z + w / 2, 180 - a - dg / 2, 180 - a + dg / 2, M, { unit: true, fv: true, nz: 3, na: 3, lift: 0.006 });
    fit(p, s); p.userData.fpHide = true; core.add(p);
  }
  const fit = (p, s) => { const u = p.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, s[0] + u.getX(i) * s[2], s[1] + u.getY(i) * s[3]); p.renderOrder = 1; p.userData.noCast = true; };
  // on the wing: f0 = share of the span, c = share of the chord, turned to read from behind or along the wing
  function onWing(m, W, name, f, c, h, face) {
    const M = stencils(), s = ST[name], w = h * s[4], P = W.pts, xs = P.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), x = x0 + (x1 - x0) * f; let lo = 1e9, hi = -1e9; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length]; if ((A[0] - x) * (B[0] - x) > 0 || A[0] === B[0]) continue; const z = A[1] + (B[1] - A[1]) * (x - A[0]) / (B[0] - A[0]); lo = Math.min(lo, z); hi = Math.max(hi, z); } if (hi - lo < h * 2) return;
    [false, true].forEach((left) => { if (left && !W.mirror) return; const n = m.children.length; K.mark(m, 1, P, W.t, W.place, x, lo + (hi - lo) * c, w, h, M, face || 1, { left, flip: left, n: 2, lift: 0.006 }); const o = m.children[n]; if (o) o.userData.onWing = true; if (o) o.traverse((q) => { if (q.isMesh) fit(q, s); }); });
  }

  // what each type has: gun [z, angle, side]; probes: stations of the air data probes behind the nose; cut: "bird slicer" aerials in front of the glass
  const HAS = {
    f16: { gun: [-3.75, 24, -1], cut: [-6.12, 90], scoops: [[2.4, 62], [3.6, 118]] }, f22: { gun: [-1.2, 62, 1], clean: true }, f35: { clean: true }, su27: { gun: [-5.2, 26, 1], scoops: [[-1.4, 70], [-1.4, 110]] }, su57: { gun: [-6.2, 14, 1], clean: true }, mig29: { gun: [-4.8, 24, -1], scoops: [[0.2, 70]] }, su47: { scoops: [[0.6, 64], [0.6, 116]] },
    f14: { gun: [-6.35, -8, -1], scoops: [[-1.0, 75]] }, typhoon: { scoops: [[0.4, 70], [0.4, 110], [2.2, 60]] }, rafale: { scoops: [[0.2, 66], [0.2, 114]] }, x29: { scoops: [[0.8, 60]] }, a10: { scoops: [[2.2, 55], [2.2, 125]] }, j20: { clean: true }, f117: { bare: true }, b2: { bare: true }, sr71: { clean: true }, x15: { bare: true }
  };
  K.fitout = function (m, spec) {
    const ud = m.userData, H = HAS[spec.id] || {}, core = ud.core || m, hull = core.children.find((o) => o.userData.loft), big = spec.span > 22, L = hull && hull.userData.loft.rows; if (H.bare || !hull || spec.rocket) return;
    const lum = 0.3 * ud.baseColor.r + 0.59 * ud.baseColor.g + 0.11 * ud.baseColor.b, k = lum < 0.05 ? 'w' : 'd', B = new Bag(), S = new Bag(), z0 = L[0][0], len = L[L.length - 1][0] - z0, r = G.rng(spec.id.charCodeAt(0) * 31 + spec.id.charCodeAt(1)), skinC = [ud.baseColor.r * 0.8, ud.baseColor.g * 0.8, ud.baseColor.b * 0.8], u = big ? 1.7 : 1;
    const put = (z, a, f) => { const o = K.onBody(hull, z, a); f(o.p, o.n); };
    // probes on the cheeks: a bent tube that points into the airflow, and vanes that feel its angle
    const pz = z0 + (big ? Math.min(3.4, len * 0.055) : Math.min(2.1, len * 0.15)); [4, 176].concat(big ? [-9, 189] : []).forEach((a) => put(pz, a, (p, n) => { const q = p.clone().addScaledVector(n, 0.085 * u), e = q.clone().add(_v.set(0, 0, -0.17 * u)); S.tube([p.clone().addScaledVector(n, -0.02).toArray(), p.clone().addScaledVector(n, 0.05 * u).toArray(), q.toArray(), q.clone().add(new V3(0, 0, -0.05 * u)).toArray(), e.toArray()], 0.009 * u, 0xb9bdc1); }));
    [-14, 194].forEach((a) => put(pz + 0.35 * u, a, (p, n) => { S.cyl(0.026 * u, 0.026 * u, 0.012, 0x9a9fa3, p.x, p.y, p.z, 0, 0, Math.atan2(-n.x, n.y)); const q = p.clone().addScaledVector(n, 0.05 * u); S.box(0.012 * u, 0.09 * u, 0.045 * u, 0x3a3d40, q.x, q.y, q.z + 0.02, 0, 0, Math.atan2(-n.x, n.y), 0.003); }));
    if (H.cut) [-0.13, -0.05, 0.05, 0.13].forEach((x) => { const p = K.onBody(hull, H.cut[0], 90 - x * 190).p; B.box(0.006, 0.075, 0.05, skinC, p.x, p.y + 0.03, p.z, -0.35, 0, -x * 1.2, 0.002); });
    (H.scoops || []).forEach((q) => put(q[0], q[1], (p, n) => { const a = Math.atan2(-n.x, n.y), s = loft([[-0.16, 0.055, 0.052, -0.03, -0.02], [-0.05, 0.062, 0.055, -0.03, -0.02], [0.12, 0.05, 0.035, -0.03, -0.02], [0.3, 0.012, 0.0, -0.03, -0.02]], m.userData.scoopMat || hull.material, { half: true, n: 3, open: 'fa', seg: 14, sub: 2 }); s.position.copy(p); s.rotation.z = a; s.userData.fpHide = true; core.add(s); B.box(0.09, 0.045, 0.01, 0x060708, p.x + n.x * 0.018, p.y + n.y * 0.018, p.z - 0.1, 0, 0, a, 0); }));
    // drains and small lids under the belly
    if (!H.clean) for (let i = 0; i < (big ? 6 : 3); i++) put(z0 + len * (0.25 + 0.1 * i), 262 + r() * 16, (p, n) => { const a = Math.atan2(-n.x, n.y); if (big) B.box(0.02, 0.24, 0.12, skinC, p.x + n.x * 0.1, p.y + n.y * 0.1, p.z, 0.35, 0, a, 0.006); else B.cyl(0.012, 0.012, 0.07, 0x55595d, p.x + n.x * 0.025, p.y + n.y * 0.025, p.z, 0.5, 0, a, 8); });
    if (!B.empty) { const o = B.mesh(); o.userData.fpHide = true; core.add(o); } if (!S.empty) { const o = S.mesh(K.bagMetal()); o.userData.fpHide = true; core.add(o); }
    // servicing notes
    if (H.gun) onHull(m, core, hull, 'gun', H.gun[0], H.gun[1], 0.24, H.gun[2]);
    const NM = big ? ['note', 'earth', 'fuel', 'oxy', 'hoist', 'jack', 'note'] : ['note', 'earth', 'oxy', 'fuel', 'hoist', 'jack', 'note', 'push', 'earth'], n = big ? 14 : 13;
    [1, -1].forEach((sd) => { for (let i = 0; i < n; i++) { const z = z0 + len * (0.16 + 0.62 * (i + r() * 0.8) / n), nm = NM[(i + (sd > 0 ? 0 : 3)) % NM.length], red = r() < 0.12; onHull(m, core, hull, (red ? 'r' : k) + nm, z, -34 + r() * 62, (nm === 'earth' ? 0.07 : nm === 'note' ? 0.085 : 0.1) * (big ? 1.35 : 1), sd); if (r() < 0.35 && !H.clean) onHull(m, core, hull, 'cap', z + 0.22 * u, -20 + r() * 40, 0.13, sd); } });
    if (ud.intakeAt) [1, -1].forEach((sd) => onHull(m, core, hull, 'intake', ud.intakeAt[0], ud.intakeAt[1], 0.26, sd));
    const WG = (ud.wings || []).slice().sort((a, b) => Math.max(...b.pts.map((p) => p[0])) - Math.max(...a.pts.map((p) => p[0])))[0];
    if (WG) { const h = big ? 0.15 : 0.075; [0.2, 0.38, 0.56, 0.74, 0.9].forEach((f, i) => { onWing(m, WG, (i % 2 ? k : 'r') + 'step', f, 0.7, h, 1); onWing(m, WG, k + 'step', f + 0.05, 0.17, h, 1); onWing(m, WG, k + (i % 2 ? 'note' : 'ctl'), f, 0.66, h * 1.2, -1); }); for (let i = 0; i < (big ? 7 : 5); i++) onWing(m, WG, k + 'dash', 0.1 + i * 0.075, 0.52, h * 0.42, 1); }
  };
})();
