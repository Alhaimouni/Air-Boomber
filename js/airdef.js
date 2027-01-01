// Air defence batteries, laid out like a real S-300 position: an engagement radar on an earth mound in the middle, four
// revetted pads round it with two launchers each, a search radar, a mast radar, a command post with its generators, and
// two pits of anti-aircraft guns, joined by dirt tracks inside a fence.
// Every vehicle of a kind in the whole world is one instanced draw; only batteries near the camera are in the lists.
(function () {
  'use strict';
  const T = THREE, PI = Math.PI, clamp = G.clamp, smooth = G.smoothstep, V3 = T.Vector3;
  G.LANTERN_RING = [[-0.55, 1900], [1.55, 1900], [3.6, 1900]];
  const SPAN = 256, R0 = 122, MOUND = 3.6, BERM = 3.5; // metres: side of the painted ground, radius of a site, height of the earthworks

  // ---------- models: boxes, tubes and side profiles merged into one geometry. cam = 1: camouflage paint, 0: the colour as given
  const bx = new T.BoxGeometry(1, 1, 1).toNonIndexed(), cy = {};
  const cyl = (n, open) => cy[n + (open ? 'o' : '')] || (cy[n + (open ? 'o' : '')] = new T.CylinderGeometry(1, 1, 1, n, 1, !!open).toNonIndexed());
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new V3(), _s = new V3(), _n = new T.Matrix3(), _u = new V3(0, 1, 0), _v = new V3();
  const hex = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
  const RUB = hex(0x17171a), STEEL = hex(0x3a3d3c), DARK = hex(0x202321), GLASS = hex(0x1c2a30), OLIVE = hex(0x59623f), PALE = hex(0xa6a08a), LAMP = hex(0xd8d4c0), WHITE = [1, 1, 1], DIM = [0.62, 0.62, 0.62], TANCAP = hex(0xa8935a);
  class Kit {
    constructor() { this.p = []; this.n = []; this.c = []; }
    put(g, m, col, cam) {
      const a = g.attributes.position, b = g.attributes.normal; _n.getNormalMatrix(m);
      for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z); _v.fromBufferAttribute(b, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z); this.c.push(col[0], col[1], col[2], cam ? 1 : 0); }
      return this;
    }
    // middle, size, turn about x, y, z
    box(x, y, z, w, h, d, col, cam, rx, ry, rz) { return this.put(bx, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), _s.set(w, h, d)), col || WHITE, cam); }
    // a round bar from a to b
    rod(a, b, r, col, cam, n, r2) {
      const d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); _q.setFromUnitVectors(_u, d.divideScalar(l));
      return this.put(r2 ? new T.CylinderGeometry(r2 / r, 1, 1, n || 6).toNonIndexed() : cyl(n || 6), _m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(r, l, r)), col || WHITE, cam);
    }
    // side outline [[z, y], ...] drawn out from x0 to x1
    side(o, x0, x1, col, cam) {
      const sh = new T.Shape(o.map((q) => new T.Vector2(q[0], q[1]))), g = new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); // its x is our z, its depth is our x
      const k = g.index ? g.toNonIndexed() : g; _m.set(0, 0, x1 - x0, x0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
      return this.put(k, _m, col || WHITE, cam); // (z, y, x) keeps right-handed turns: x cross y = z becomes z cross y = -x, mended in build()
    }
    build() {
      const g = new T.BufferGeometry(), p = this.p, n = this.n; // every triangle faces the way its normals point
      for (let i = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
        if ((uy * vz - uz * vy) * n[i] + (uz * vx - ux * vz) * n[i + 1] + (ux * vy - uy * vx) * n[i + 2] < 0) for (let k = 0; k < 3; k++) { let t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; t = n[i + 3 + k]; n[i + 3 + k] = n[i + 6 + k]; n[i + 6 + k] = t; } }
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('paint', new T.Float32BufferAttribute(this.c, 4)); return g;
    }
  }

  // The MAZ-543 eight-wheeler under the launcher, the radar and the command post: 11.7 m long, 3.05 m wide, a cab each side of the engine
  function maz(k, hi) {
    const n = hi ? 18 : 8;
    [-4.15, -1.95, 1.35, 3.55].forEach((z) => [-1, 1].forEach((s) => {
      k.rod([s * 1.02, 0.76, z], [s * 1.52, 0.76, z], 0.76, RUB, 0, n);
      if (hi) { k.rod([s * 1.5, 0.76, z], [s * 1.55, 0.76, z], 0.42, WHITE, 1, 12); k.rod([s * 1.54, 0.76, z], [s * 1.62, 0.76, z], 0.17, STEEL, 0, 8); k.rod([0, 0.8, z], [s * 1.05, 0.76, z], 0.13, STEEL, 0, 6); }
    }));
    k.box(0, 1.12, 0.2, 1.1, 0.5, 11, DARK); k.box(0, 1.72, 1.1, 3.02, 0.16, 8.6, DIM, 1);
    const cab = [[-5.85, 1.0], [-5.95, 1.55], [-5.72, 1.98], [-5.3, 2.78], [-3.35, 2.82], [-3.3, 1.72], [-3.5, 1.55], [-4.75, 1.55], [-5.0, 1.0]];
    [-1, 1].forEach((s) => {
      k.side(cab, s > 0 ? 0.52 : -1.52, s > 0 ? 1.52 : -0.52, WHITE, 1);
      const a = -0.485; k.box(s * 1.02, 2.39, -5.555, 0.84, 0.64, 0.03, GLASS, 0, a); // windscreen
      k.box(s * 1.525, 2.32, -4.78, 0.02, 0.56, 0.72, GLASS); k.box(s * 1.525, 2.32, -3.85, 0.02, 0.5, 0.55, GLASS);
      if (hi) {
        k.rod([s * 1.12, 1.42, -5.98], [s * 1.12, 1.42, -5.86], 0.14, LAMP, 0, 10); k.box(s * 1.02, 1.12, -5.98, 1.0, 0.24, 0.12, DARK);
        k.rod([s * 1.52, 2.0, -5.45], [s * 1.86, 2.35, -5.6], 0.02, DARK); k.box(s * 1.86, 2.4, -5.6, 0.2, 0.36, 0.05, DARK); // mirrors
        k.box(s * 1.53, 2.0, -4.32, 0.02, 0.04, 0.9, DARK); k.box(s * 1.02, 2.72, -5.42, 0.9, 0.05, 0.06, DIM, 1, a);
      }
      // lockers and tanks between the wheels, mudguards over them
      k.box(s * 1.26, 1.22, -0.3, 0.52, 0.78, 1.45, WHITE, 1); k.box(s * 1.28, 1.6, -1.95, 0.5, 0.06, 1.7, DIM, 1); k.box(s * 1.28, 1.6, 2.45, 0.5, 0.06, 4.1, DIM, 1);
      if (hi) { k.box(s * 1.525, 1.22, -0.3, 0.02, 0.66, 0.05, DARK); k.box(s * 1.525, 1.22, 0.1, 0.03, 0.05, 0.16, STEEL); }
    });
    k.box(0, 1.72, -4.6, 1.02, 0.86, 2.4, DIM, 1); k.box(0, 1.55, -5.86, 0.98, 0.72, 0.06, DARK); // engine cover and radiator
    if (hi) { for (let i = 0; i < 7; i++) k.box(0, 1.26 + i * 0.1, -5.9, 0.94, 0.03, 0.04, STEEL); k.box(0, 2.18, -4.3, 0.7, 0.06, 1.3, DARK); k.rod([0.3, 1.0, -6.05], [-0.3, 1.0, -6.05], 0.06, STEEL); k.box(0, 0.95, -5.92, 3.05, 0.2, 0.16, DARK); }
  }
  const jacks = (k, hi, zs) => zs.forEach((z) => [-1, 1].forEach((s) => { k.rod([s * 1.42, 0.12, z], [s * 1.42, 1.55, z], 0.09, STEEL, 0, hi ? 8 : 5); k.rod([s * 1.42, 0, z], [s * 1.42, 0.12, z], 0.32, DARK, 0, hi ? 10 : 5); }));
  const ladder = (k, x, y0, y1, z, w) => { for (const s of [-1, 1]) k.rod([x, y0, z + s * w / 2], [x, y1, z + s * w / 2], 0.025, STEEL, 0, 4); for (let y = y0 + 0.25; y < y1; y += 0.3) k.rod([x, y, z - w / 2], [x, y, z + w / 2], 0.018, STEEL, 0, 4); };

  const MODELS = {
    // 5P85 launcher vehicle, without its tubes
    tel(k, hi) {
      maz(k, hi); jacks(k, hi, [-0.95, 4.75]);
      k.side([[-3.1, 1.8], [-3.1, 3.3], [-2.85, 3.55], [-1.05, 3.55], [-0.85, 3.3], [-0.85, 1.8]], -1.45, 1.45, WHITE, 1); // control cabin behind the cabs
      k.box(0, 2.0, 2.0, 1.2, 0.42, 4.6, DIM, 1); k.box(-0.95, 2.05, 1.2, 0.6, 0.5, 2.2, WHITE, 1); k.box(0.95, 2.05, 0.5, 0.6, 0.5, 1.4, WHITE, 1);
      if (hi) {
        [-1, 1].forEach((s) => { k.box(s * 1.46, 2.7, -1.5, 0.02, 1.3, 0.7, DIM, 1); k.box(s * 1.47, 2.95, -2.5, 0.02, 0.36, 0.6, DARK); for (let i = 0; i < 4; i++) k.box(s * 1.48, 2.83 + i * 0.08, -2.5, 0.02, 0.02, 0.58, STEEL); });
        k.rod([1.2, 3.5, -1.2], [1.2, 6.6, -1.2], 0.045, STEEL, 0, 6); k.box(1.2, 6.7, -1.2, 0.5, 0.12, 0.5, OLIVE); // data link mast
        k.rod([-0.95, 2.5, 2.9], [-0.95, 2.5, 4.2], 0.18, STEEL, 0, 8); k.box(0, 1.35, 5.62, 2.5, 0.35, 0.2, DARK);
      }
    },
    // its four launch tubes, standing up. Origin on the ground under the vehicle; they hinge at the tail
    tubes(k, hi) {
      const n = hi ? 20 : 8;
      TUBE.forEach((q) => { const x = q[0], z = q[1]; k.rod([x, 0.55, z], [x, 8.25, z], 0.5, WHITE, 1, n); k.rod([x, 8.25, z], [x, 8.42, z], 0.5, TANCAP, 0, n, 0.4);
        (hi ? [0.7, 1.9, 3.3, 4.7, 6.1, 7.4, 8.15] : [0.7, 4.7, 8.1]).forEach((y) => k.rod([x, y - 0.07, z], [x, y + 0.07, z], 0.565, DIM, 1, n));
        if (hi) k.box(x + Math.sign(x) * 0.5, 4.4, z, 0.12, 6.6, 0.16, DIM, 1); });
      k.box(-0.24, 3.5, 5.05, 0.14, 5.6, 0.4, WHITE, 1); k.box(0.24, 3.5, 5.05, 0.14, 5.6, 0.4, WHITE, 1); k.box(0, 0.62, 5.45, 3.1, 0.22, 1.9, DARK);
      if (hi) for (let y = 1.1; y < 6.2; y += 0.85) { k.rod([-0.24, y, 5.05], [0.24, y + 0.8, 5.05], 0.04, STEEL, 0, 5); k.box(0, y, 5.05, 0.5, 0.08, 0.3, STEEL); [-1, 1].forEach((s) => k.rod([s * 0.3, y, 5.1], [s * 0.8, y, 5.1], 0.045, STEEL, 0, 5)); }
      k.rod([0, 2.0, 2.6], [0, 3.4, 3.9], 0.17, WHITE, 1, hi ? 10 : 5); k.rod([0, 3.4, 3.9], [0, 4.5, 4.92], 0.1, PALE, 0, hi ? 10 : 5); // the ram that raised them
    },
    // 30N6 engagement radar: vehicle, then the cabin with the flat antenna, which turns
    rad(k, hi) { maz(k, hi); jacks(k, hi, [-0.95, 4.9]); k.box(0, 1.95, 1.6, 2.7, 0.3, 6.4, DIM, 1); k.rod([0, 2.05, 2.6], [0, 2.4, 2.6], 1.3, DARK, 0, hi ? 24 : 10); k.box(0, 2.6, -1.9, 2.8, 1.4, 1.6, WHITE, 1);
      if (hi) { k.box(1.42, 2.7, -1.9, 0.03, 0.8, 1.1, DARK); for (let i = 0; i < 6; i++) k.box(1.44, 2.38 + i * 0.13, -1.9, 0.03, 0.04, 1.06, STEEL); k.rod([-1.2, 3.3, -1.4], [-1.2, 8.4, -1.4], 0.045, STEEL, 0, 6); for (let i = 0; i < 3; i++) k.rod([-1.9 + i * 0.2, 7.2 + i * 0.5, -1.4], [-0.5 - i * 0.2, 7.2 + i * 0.5, -1.4], 0.02, STEEL, 0, 4); } },
    head(k, hi) { // origin on its turntable, looking along -z
      k.side([[-1.5, 0], [-1.5, 1.3], [-0.6, 2.35], [2.2, 2.35], [2.2, 0]], -1.5, 1.5, WHITE, 1);
      const t = 0.56, c = Math.cos(t), s = Math.sin(t), at = (x, u, w) => [x, 1.25 + u * c + w * s, -1.75 + u * s - w * c]; // u up the panel, w out of its face
      const plate = (w0, h0, h1, u0, d, col, cam) => { const q = at(0, u0 + (h0 + h1) / 2, d); k.box(q[0], q[1], q[2], w0, h1 - h0, 0.3, col, cam, t); };
      plate(3.3, 0.35, 4.15, 0, 0, WHITE, 1); plate(2.7, 0, 4.5, 0, 0, WHITE, 1); plate(3.0, 0.17, 4.33, 0, 0, WHITE, 1); // cut corners, in three steps
      plate(2.85, 0.45, 4.05, 0, 0.05, DIM, 1);
      if (hi) { [-1, 1].forEach((q) => { k.rod(at(q * 1.1, 3.6, -0.15), [q * 1.1, 2.3, 1.7], 0.07, STEEL, 0, 6); k.rod(at(q * 1.1, 1.9, -0.15), [q * 1.1, 2.3, 0.7], 0.06, STEEL, 0, 6); k.box(q * 1.51, 1.2, 1.0, 0.02, 1.7, 0.8, DIM, 1); });
        for (let i = 0; i < 5; i++) { const q = at(0, 0.7 + i * 0.75, -0.2); k.box(q[0], q[1], q[2], 2.9, 0.1, 0.16, DIM, 1, t); } k.box(0, 2.45, 1.6, 1.4, 0.2, 0.9, DARK); }
    },
    // 64N6-class search radar: trailer, then the big antenna, back to back, that goes round
    srch(k, hi) {
      k.box(0, 1.25, 0, 2.7, 0.4, 12.5, DIM, 1); [2.2, 3.6, 5.0].forEach((z) => [-1, 1].forEach((s) => { k.rod([s * 0.9, 0.55, z], [s * 1.35, 0.55, z], 0.55, RUB, 0, hi ? 16 : 7); })); k.box(0, 2.45, 3.9, 2.7, 2.0, 4.2, WHITE, 1); jacks(k, hi, [-5.6, 0.6, 5.9]);
      k.rod([0, 1.4, -2.2], [0, 2.7, -2.2], 0.85, WHITE, 1, hi ? 18 : 8); if (hi) { ladder(k, 1.42, 0.4, 3.4, 2.4, 0.45); k.box(0, 3.5, 3.4, 1.6, 0.18, 1.8, DARK); k.box(1.37, 2.4, 4.6, 0.02, 1.6, 0.75, DIM, 1); k.rod([-0.45, 1.0, -6.2], [0.45, 1.0, -6.2], 0.3, STEEL, 0, 8); }
    },
    ant(k, hi) {
      k.box(0, 0.3, 0, 1.7, 0.6, 1.7, WHITE, 1);
      [-1, 1].forEach((f) => { const t = 0.24 * f; k.box(0, 3.3, 0.62 * f, 7.6, 4.6, 0.16, DIM, 1, -t); k.box(0, 3.3, 0.7 * f, 6.6, 5.2, 0.12, DIM, 1, -t);
        if (hi) { for (let i = -5; i <= 5; i++) k.box(i * 0.68, 3.3, 0.8 * f, 0.07, 4.9, 0.1, WHITE, 1, -t); for (let j = -3; j <= 3; j++) k.box(0, 3.3 + j * 0.72, (0.82 - j * 0.17) * f, 7.4, 0.06, 0.1, WHITE, 1, -t); } });
      k.rod([0, 0.7, 0], [0, 1.1, 4.3], 0.12, WHITE, 1, 6); k.rod([0, 1.1, 4.3], [0, 2.3, 4.5], 0.1, WHITE, 1, 6); k.box(0, 2.6, 4.5, 1.3, 0.6, 0.5, OLIVE); // the feed horn on its arm
      if (hi) [-1, 1].forEach((s) => { k.rod([s * 2.4, 1.2, 0.9], [0, 1.1, 4.3], 0.05, STEEL, 0, 5); k.rod([s * 2.6, 5.4, 0], [s * 0.6, 0.5, 0], 0.09, STEEL, 0, 5); });
    },
    // low-level radar on a 24 m lattice mast (40V6M)
    mast(k, hi) {
      const H = 23, w = (y) => 1.15 - 0.45 * y / H, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      k.box(0, 0.7, 0, 3, 0.5, 9.5, WHITE, 1); [-3.4, -2.2, 3.0, 4.2].forEach((z) => [-1, 1].forEach((s) => k.rod([s * 1.0, 0.52, z], [s * 1.45, 0.52, z], 0.52, RUB, 0, hi ? 14 : 6)));
      C.forEach((c) => { k.rod([c[0] * w(0), 0.8, c[1] * w(0)], [c[0] * w(H), H, c[1] * w(H)], 0.09, OLIVE, 0, 4); k.rod([c[0] * 1.2, 0.9, c[1] * 1.2], [c[0] * 5.2, 0.1, c[1] * 5.2], 0.14, OLIVE, 0, 5); k.box(c[0] * 5.2, 0.08, c[1] * 5.2, 1.1, 0.16, 1.1, DARK); if (hi) k.rod([c[0] * 5.0, 0.2, c[1] * 5.0], [c[0] * w(9), 9, c[1] * w(9)], 0.035, STEEL, 0, 4); });
      const st = hi ? 1.55 : 3.7; for (let y = 1, i = 0; y < H - 0.5; y += st, i++) { const a = w(y), b = w(y + st), y1 = Math.min(y + st, H); for (let j = 0; j < 4; j++) { const p = C[j], q = C[(j + 1) % 4], f = i % 2 ? p : q, t = i % 2 ? q : p; k.rod([f[0] * a, y, f[1] * a], [t[0] * b, y1, t[1] * b], 0.045, OLIVE, 0, 4); if (hi) k.rod([p[0] * a, y, p[1] * a], [q[0] * a, y, q[1] * a], 0.04, OLIVE, 0, 4); } }
      k.box(0, H + 0.15, 0, 2.4, 0.3, 2.4, DARK); if (hi) { ladder(k, 0.95, 1, H, 0, 0.4); C.forEach((c, j) => { const q = C[(j + 1) % 4]; k.rod([c[0] * 1.2, H + 1.3, c[1] * 1.2], [q[0] * 1.2, H + 1.3, q[1] * 1.2], 0.03, STEEL, 0, 4); }); }
    },
    dish(k, hi) { k.box(0, 0.6, 0.3, 1.7, 1.2, 1.5, WHITE, 1); k.box(0, 2.3, -0.55, 2.0, 2.5, 0.2, WHITE, 1, 0.12); k.box(0, 2.3, -0.62, 1.6, 2.9, 0.16, DIM, 1, 0.12); k.rod([0, 0.9, -0.6], [0, 1.2, -2.0], 0.07, STEEL, 0, 5); k.box(0, 1.35, -2.0, 0.5, 0.35, 0.3, OLIVE); if (hi) for (let i = -3; i <= 3; i++) k.box(0, 2.3 + i * 0.36, -0.72 + i * 0.04, 1.9, 0.05, 0.05, DIM, 1, 0.12); },
    // 54K6 command post: the same eight-wheeler with one long cabin
    post(k, hi) {
      maz(k, hi); jacks(k, hi, [-0.95, 4.9]); k.side([[-3.0, 1.8], [-3.0, 3.75], [-2.7, 4.0], [5.5, 4.0], [5.8, 3.75], [5.8, 1.8]], -1.55, 1.55, WHITE, 1);
      if (hi) { [-1, 1].forEach((s) => { k.box(s * 1.56, 2.8, -1.6, 0.03, 1.7, 0.8, DIM, 1); [0.6, 2.1, 3.6].forEach((z) => { k.box(s * 1.57, 3.2, z, 0.03, 0.5, 0.8, DARK); }); }); ladder(k, 1.75, 0.2, 2.0, -1.6, 0.6); k.box(0, 4.12, 0.6, 1.5, 0.25, 1.2, DIM, 1); k.box(0, 4.12, 3.6, 1.2, 0.25, 1.2, DARK); k.rod([1.2, 4, 5.4], [1.2, 9.5, 5.4], 0.05, STEEL, 0, 6); k.rod([0.5, 9, 5.4], [1.9, 9, 5.4], 0.025, STEEL, 0, 4); k.rod([-1.3, 3.9, -2.6], [-1.3, 7.2, -2.6], 0.025, STEEL, 0, 4); }
    },
    // six-wheeled lorry with a box body: generators, workshop, stores
    truck(k, hi) {
      [-2.75, 1.3, 2.65].forEach((z) => [-1, 1].forEach((s) => { k.rod([s * 0.85, 0.58, z], [s * 1.25, 0.58, z], 0.58, RUB, 0, hi ? 16 : 7); if (hi) k.rod([s * 1.22, 0.58, z], [s * 1.28, 0.58, z], 0.3, WHITE, 1, 10); }));
      k.box(0, 0.95, 0.1, 0.9, 0.3, 7.2, DARK); k.side([[-3.75, 0.85], [-3.8, 1.6], [-3.62, 2.65], [-2.0, 2.7], [-2.0, 0.95], [-2.2, 1.25], [-3.3, 1.25], [-3.4, 0.85]], -1.2, 1.2, WHITE, 1); k.box(0, 2.15, -3.73, 2.1, 0.66, 0.03, GLASS, 0, -0.17); [-1, 1].forEach((s) => k.box(s * 1.205, 2.1, -2.8, 0.02, 0.55, 0.9, GLASS));
      k.side([[-1.75, 1.2], [-1.75, 2.95], [-1.5, 3.2], [3.65, 3.2], [3.9, 2.95], [3.9, 1.2]], -1.24, 1.24, WHITE, 1);
      if (hi) { k.box(0, 0.75, -3.85, 2.4, 0.26, 0.14, DARK); [-1, 1].forEach((s) => { k.rod([s * 0.85, 1.25, -3.88], [s * 0.85, 1.25, -3.76], 0.12, LAMP, 0, 10); [-0.4, 1.0, 2.4].forEach((z) => k.box(s * 1.25, 2.4, z, 0.02, 0.4, 0.6, DARK)); k.box(s * 1.1, 0.95, -0.7, 0.4, 0.5, 1.2, DIM, 1); }); k.box(0, 2.1, 3.92, 0.9, 1.6, 0.03, DIM, 1); k.box(0, 3.3, 0.4, 0.8, 0.2, 0.8, DARK); }
    },
    // 57 mm S-60 gun: carriage and shield, then the barrel, which is raised about its trunnions
    gun(k, hi) {
      k.rod([0, 0.12, 0], [0, 0.55, 0], 0.6, WHITE, 1, hi ? 16 : 8); [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach((d) => { k.rod([0, 0.35, 0], [d[0] * 2.4, 0.18, d[1] * 2.4], 0.12, WHITE, 1, 6); k.box(d[0] * 2.4, 0.08, d[1] * 2.4, 0.5, 0.12, 0.5, DARK); });
      [-1, 1].forEach((s) => { k.box(s * 0.36, 0.95, 0.1, 0.1, 0.9, 1.0, WHITE, 1); k.box(s * 0.82, 1.35, -0.75, 1.0, 1.3, 0.04, WHITE, 1, -0.3); if (hi) { k.box(s * 0.75, 0.72, 0.7, 0.4, 0.06, 0.4, DARK); k.rod([s * 0.75, 0.3, 0.7], [s * 0.75, 0.7, 0.7], 0.04, STEEL, 0, 5); k.rod([s * 0.5, 1.05, 0.2], [s * 0.7, 1.05, 0.2], 0.16, STEEL, 0, 10); } });
    },
    barrel(k, hi) { k.box(0, 0, 0.25, 0.34, 0.4, 1.5, WHITE, 1); k.rod([0, 0, -0.3], [0, 0, -4.1], 0.085, WHITE, 1, hi ? 10 : 6, 0.06); k.rod([0, 0, -4.05], [0, 0, -4.45], 0.12, DARK, 0, hi ? 10 : 6); k.rod([0, 0, -0.4], [0, 0, -1.5], 0.15, DIM, 1, hi ? 10 : 6); if (hi) k.box(0.1, 0.42, 0.2, 0.2, 0.5, 0.34, DARK); },
    // small things that only show up close
    net(k) { // camouflage net on poles, sagging between them
      const W = 6, D = 5.4, N = 6, f = (i, j) => { const u = i / N * 2 - 1, v = j / N * 2 - 1, e = Math.max(Math.abs(u), Math.abs(v)); return [u * W, e > 0.99 ? 0.5 + 0.35 * Math.sin(i * 2.1 + j * 1.7) : 4.7 - 0.5 * Math.abs(Math.sin(u * 4.7)) - 0.5 * Math.abs(Math.sin(v * 4.7)) - (e > 0.6 ? 0.6 : 0), v * D]; }, a = new V3(), b = new V3(), c = new V3();
      const tri = (p, q, r) => { a.fromArray(p); b.fromArray(q).sub(a); c.fromArray(r).sub(a); b.cross(c).normalize(); const s = b.y < 0 ? -1 : 1; [p, q, r].forEach((t) => { k.p.push(t[0], t[1], t[2]); k.n.push(b.x * s, b.y * s, b.z * s); k.c.push(0.8, 0.8, 0.8, 0.5); }); };
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (j === 0 && i > 0 && i < N - 1) continue; tri(f(i, j), f(i + 1, j), f(i + 1, j + 1)); tri(f(i, j), f(i + 1, j + 1), f(i, j + 1)); }
      [-1, 1].forEach((s) => [-1, 0, 1].forEach((t) => k.rod([s * W * 0.66, 0, t * D * 0.66], [s * W * 0.66, 4.3, t * D * 0.66], 0.05, STEEL, 0, 5)));
    },
    hut(k) { // guard hut, barrier and concrete blocks at the gate
      k.box(0, 1.3, 0, 2.6, 2.6, 2.6, PALE); k.box(0, 2.7, 0, 3.2, 0.18, 3.2, STEEL); k.box(-1.31, 1.6, 0, 0.03, 0.8, 1.5, GLASS); k.box(0, 1.6, 1.31, 1.5, 0.8, 0.03, GLASS); k.box(0, 1.1, -1.31, 0.9, 2.0, 0.03, DARK);
      for (let i = 0; i < 6; i++) k.rod([-2.2 - i, 1.1, 0], [-3.2 - i, 1.1, 0], 0.06, i % 2 ? hex(0xb8b4ac) : hex(0xa02c20), 0, 6); k.box(-2.1, 0.55, 0, 0.3, 1.1, 0.3, STEEL);
      [[-10, 4], [-3.4, 7], [-10, 10]].forEach((q) => k.side([[-0.3, 0], [-0.12, 0.35], [-0.09, 0.85], [0.09, 0.85], [0.12, 0.35], [0.3, 0]].map((p) => [p[0] + q[1], p[1]]), q[0], q[0] + 3, PALE));
    },
    tent(k) { k.side([[-2.6, 0], [-2.6, 1.7], [0, 3.0], [2.6, 1.7], [2.6, 0]], -4.2, 4.2, OLIVE); k.box(4.21, 1.0, 0, 0.02, 1.9, 1.1, DARK); [-1, 1].forEach((s) => [-2.4, 0, 2.4].forEach((x) => k.box(x, 1.05, s * 2.61, 0.7, 0.5, 0.02, DARK))); for (let i = -2; i <= 2; i++) [-1, 1].forEach((s) => k.rod([i * 2, 1.7, s * 2.6], [i * 2, 0, s * 4], 0.02, PALE, 0, 4)); },
    // spare missiles in their tubes, on a rack
    stack(k) { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = (i - 1) * 1.25, y = 0.85 + j * 1.2; k.rod([x, y, -3.9], [x, y, 3.9], 0.5, WHITE, 1, 14); [-3.6, -1.2, 1.2, 3.6].forEach((z) => k.rod([x, y, z - 0.06], [x, y, z + 0.06], 0.56, DIM, 1, 14)); } [-2.4, 2.4].forEach((z) => { [0.2, 1.42].forEach((y) => k.box(0, y, z, 4, 0.14, 0.25, STEEL)); [-1.95, 1.95].forEach((x) => k.box(x, 1.3, z, 0.12, 2.5, 0.2, STEEL)); }); },
    pole(k) { k.rod([0, 0, 0], [0, 9, 0], 0.09, STEEL, 0, 6); k.box(0, 9, 0, 1.6, 0.12, 0.12, STEEL); [-1, 1].forEach((s) => k.box(s * 0.6, 8.8, -0.12, 0.5, 0.34, 0.2, LAMP, 0, 0.6)); }
  };
  const TUBE = [[-1.13, 5.05], [1.13, 5.05], [-0.6, 6.1], [0.6, 6.1]], HINGE = [0.9, 4.6]; // tube middles (x, z); hinge (y, z)
  const FINE = { net: 1, hut: 1, tent: 1, stack: 1, pole: 1, truck: 0 }; // drawn only up close

  // ---------- layout, in metres from the middle; the gate is on the +z side
  const PADS = [0, 1, 2, 3].map((i) => { const a = PI / 4 + i * PI / 2; return { x: Math.cos(a) * 67, z: Math.sin(a) * 67, a, c: Math.cos(a), s: Math.sin(a) }; });
  const PITS = [[91, -9], [91, 9], [-91, -9], [-91, 9]];
  // u along the pad, v outwards
  const inPad = (p, x, z) => { const dx = x - p.x, dz = z - p.z; return [-dx * p.s + dz * p.c, dx * p.c + dz * p.s]; };
  const outPad = (p, u, v) => [p.x - u * p.s + v * p.c, p.z + u * p.c + v * p.s];
  const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const WALL = [[-18, -10, -18, 14], [-18, 14, 18, 14], [18, 14, 18, -10], [0, 14, 0, -3]];
  // how high the earthworks stand above the natural ground
  function rise(x, z) {
    const d = Math.hypot(x, z); if (d > R0) return 0; let h = 0;
    if (d < 21) h = MOUND * (1 - smooth(11, 20, d));
    if (z > 0 && z < 44 && Math.abs(x) < 7) h = Math.max(h, MOUND * (1 - clamp((z - 9) / 34, 0, 1)) * (1 - smooth(3.4, 7, Math.abs(x)))); // the ramp up
    if (d > 38 && d < 98) for (let i = 0; i < 4; i++) { const q = inPad(PADS[i], x, z); if (Math.abs(q[0]) > 25 || Math.abs(q[1]) > 21) continue; let m = 99; for (let j = 0; j < 4; j++) { const w = WALL[j]; m = Math.min(m, seg(q[0], q[1], w[0], w[1], w[2], w[3])); } if (m < 5.6) h = Math.max(h, (BERM + 0.35 * Math.sin(x * 0.31) * Math.sin(z * 0.27)) * (1 - smooth(0.7, 5.6, m))); }
    if (d > 80 && d < 105) for (let i = 0; i < 4; i++) { const dx = x - PITS[i][0], dz = z - PITS[i][1], r = Math.hypot(dx, dz); if (r < 9 && !(dx * PITS[i][0] < 0 && Math.abs(dz) < 1.8)) h = Math.max(h, 1.35 * (1 - smooth(0.5, 2.4, Math.abs(r - 5.8)))); }
    return h;
  }

  // the painted ground, one picture for green country and one for desert: tracks, slabs, oil, scorched concrete, turned earth
  const grounds = {}; let grain = null; // the slow part of the picture, the same for both
  function groundMat(dry) {
    const key = dry ? 'dry' : 'green'; if (grounds[key]) return grounds[key];
    const N = 1024, K = N / SPAN, r = G.rng(dry ? 61 : 47), mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.setTransform(K, 0, 0, K, N / 2, N / 2); x.lineCap = x.lineJoin = 'round'; return [c, x]; };
    const [, m] = mk(), [c, x] = mk(); // m: red = bare earth, green = driven earth, blue = concrete
    m.fillStyle = '#000'; m.fillRect(-SPAN / 2, -SPAN / 2, SPAN, SPAN); m.globalCompositeOperation = 'lighter';
    const line = (col, w, pts, blur) => { m.filter = blur ? `blur(${blur * K}px)` : 'none'; m.strokeStyle = col; m.lineWidth = w; m.beginPath(); pts.forEach((p, i) => (i ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1]))); m.stroke(); };
    const ring = Array.from({ length: 49 }, (q, i) => [Math.cos(i / 48 * 2 * PI) * 44, Math.sin(i / 48 * 2 * PI) * 44]), roads = [ring, [[0, 0], [0, 130]], [[44, 0], [84, -7]], [[44, 0], [84, 7]], [[-44, 0], [-84, -7]], [[-44, 0], [-84, 7]], [[0, -44], [-14, -60]], [[0, -44], [16, -64]], [[0, 62], [-26, 62]], [[0, 62], [26, 62]], [[0, 84], [-24, 86]]].concat(PADS.map((p) => [[p.c * 44, p.s * 44], [p.x, p.z]]));
    roads.forEach((p) => { line('#900000', 15, p, 3); line('#007000', 6.4, p, 0.7); });
    m.filter = `blur(${2.5 * K}px)`; m.fillStyle = '#b00000'; [[0, 0, 22], [-14, -60, 13], [16, -64, 11], [-24, 62, 15], [24, 62, 15], [-24, 88, 9], [91, 0, 20], [-91, 0, 20]].forEach((q) => { m.beginPath(); m.arc(q[0], q[1], q[2], 0, 7); m.fill(); });
    PADS.forEach((p) => { m.save(); m.translate(p.x, p.z); m.rotate(p.a); m.fillRect(-14, -24, 36, 48); m.restore(); });
    m.filter = 'none'; m.fillStyle = '#0000ff'; PADS.forEach((p) => { m.save(); m.translate(p.x, p.z); m.rotate(p.a); m.fillRect(-13, -12.1, 21.2, 7.2); m.fillRect(-13, 4.9, 21.2, 7.2); m.restore(); });
    m.fillRect(-4.5, -8, 9, 17); m.fillRect(-18.5, -68, 9, 16); m.fillRect(9, -71, 14, 14);
    const M = m.getImageData(0, 0, N, N).data, im = x.createImageData(N, N), D = im.data, fbm = G.fbm;
    const EARTH = dry ? [176, 146, 104] : [116, 97, 70], TRACK = dry ? [196, 170, 128] : [142, 124, 94], CONC = [118, 113, 101], GRASS = dry ? [150, 128, 88] : [78, 88, 48], HEAP = dry ? [168, 138, 96] : [98, 92, 56];
    if (!grain) { grain = [0, 1, 2].map(() => new Float32Array(N * N)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const px = (i + 0.5) / K - SPAN / 2, pz = (j + 0.5) / K - SPAN / 2, o = j * N + i; if (px * px + pz * pz > 17424) continue; grain[0][o] = fbm(px / 9 + 40, pz / 9 + 40, 3); grain[1][o] = fbm(px / 1.7 + 90, pz / 1.7 + 11, 2); grain[2][o] = rise(px, pz); } }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 4, px = (i + 0.5) / K - SPAN / 2, pz = (j + 0.5) / K - SPAN / 2, d = Math.hypot(px, pz), n1 = grain[0][j * N + i], n2 = grain[1][j * N + i], e = M[o] / 255, t = M[o + 1] / 255, k = M[o + 2] / 255, h = grain[2][j * N + i]; if (d > 132) continue;
      const bare = Math.max(smooth(0.25, 0.75, e + (n1 - 0.5) * 1.1), 0), wear = smooth(0.2, 0.7, t + (n2 - 0.5) * 0.35), up = smooth(0.15, 0.9, h);
      const mown = smooth(R0 + 3, R0 - 10, d + (n1 - 0.5) * 16) * 0.72, a = Math.max(mown, bare * smooth(127, 112, d), wear * smooth(128, 116, d), k, up); // the edge melts into the field
      for (let q = 0; q < 3; q++) { let v = GRASS[q] + (EARTH[q] - GRASS[q]) * bare; v += (HEAP[q] + (EARTH[q] - HEAP[q]) * smooth(0.46, 0.62, n1) - v) * up; v += (TRACK[q] - v) * wear * (1 - up * 0.4); v += (CONC[q] - v) * k; D[o + q] = v * (0.74 + 0.36 * n1 + 0.3 * (n2 - 0.35) * (1 - k * 0.6)); }
      D[o + 3] = a * 255;
    }
    x.putImageData(im, 0, 0);
    x.globalCompositeOperation = 'source-atop'; const ln = (col, w, p) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); };
    roads.forEach((p) => { [-1.15, 1.15].forEach((s) => { const q = p.map((a, i) => { const b = p[Math.min(i + 1, p.length - 1)], c0 = p[Math.max(i - 1, 0)], l = Math.hypot(b[0] - c0[0], b[1] - c0[1]) || 1; return [a[0] - (b[1] - c0[1]) / l * s, a[1] + (b[0] - c0[0]) / l * s]; }); ln('rgba(48,38,26,0.28)', 0.75, q); }); }); // wheel ruts
    PADS.forEach((p) => { x.save(); x.translate(p.x, p.z); x.rotate(p.a); [-12.1, 4.9].forEach((y) => { for (let i = 0; i <= 5; i++) ln('rgba(30,28,24,0.5)', 0.12, [[-13 + i * 4.24, y], [-13 + i * 4.24, y + 7.2]]); ln('rgba(30,28,24,0.5)', 0.12, [[-13, y + 3.6], [8.2, y + 3.6]]); x.strokeStyle = 'rgba(30,28,24,0.4)'; x.lineWidth = 0.25; x.strokeRect(-13, y, 21.2, 7.2);
      for (let i = 0; i < 7; i++) { const cx = -11 + r() * 16, cz = y + 1.5 + r() * 4, R = 0.5 + r() * 1.6, g = x.createRadialGradient(cx, cz, 0, cx, cz, R); g.addColorStop(0, 'rgba(18,16,14,0.5)'); g.addColorStop(1, 'rgba(18,16,14,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cz, R, 0, 7); x.fill(); }
      const g = x.createRadialGradient(4.2, y + 3.6, 0.5, 4.2, y + 3.6, 6); g.addColorStop(0, 'rgba(12,10,9,0.75)'); g.addColorStop(0.5, 'rgba(24,20,17,0.35)'); g.addColorStop(1, 'rgba(24,20,17,0)'); x.fillStyle = g; x.beginPath(); x.arc(4.2, y + 3.6, 6, 0, 7); x.fill(); }); x.restore(); }); // soot under the tubes
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; tex.flipY = false;
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: 1, transparent: true });
    mat.onBeforeCompile = (sh) => { // fine grain, because the picture has four dots to the metre
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGr = uv * ' + SPAN + '.0;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr;\n' + NOISE).replace('#include <map_fragment>', '#include <map_fragment>\n{ float w = max(fwidth(vGr.x), fwidth(vGr.y)), k = clamp(1.2 - w * 5.0, 0.0, 1.0); if (k > 0.0) diffuseColor.rgb *= 1.0 + k * (0.34 * (adN(vGr * 5.3) - 0.5) + 0.3 * (adN(vGr * 17.0) - 0.5)); }'); };
    G.sunShadow(mat); mat.customProgramCacheKey = () => 'airdef-ground'; return (grounds[key] = G.holed(mat));
  }
  const NOISE = `float adH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float adN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(adH(i), adH(i + vec2(1.0, 0.0)), f.x), mix(adH(i + vec2(0.0, 1.0)), adH(i + vec2(1.0, 1.0)), f.x), f.y); }`;

  // the ground as a grid: fine where earth is heaped up, wide squares where it is flat
  let tmpl = null;
  function template() {
    if (tmpl) return tmpl; const n = 104, st = SPAN / n, B = 4, id = new Map(), P = [], I = [], at = (i, j) => { const k = j * (n + 1) + i; let v = id.get(k); if (v === undefined) { v = P.length / 2; id.set(k, v); P.push(i * st - SPAN / 2, j * st - SPAN / 2); } return v; };
    const quad = (i, j, s) => { const a = at(i, j), b = at(i + s, j), c = at(i + s, j + s), d = at(i, j + s); I.push(a, d, b, b, d, c); };
    for (let j = 0; j < n; j += B) for (let i = 0; i < n; i += B) { let hi = false; if (Math.hypot((i + 2) * st - SPAN / 2, (j + 2) * st - SPAN / 2) > SPAN / 2 + 8) continue; for (let b = 0; b <= B && !hi; b++) for (let a = 0; a <= B; a++) if (rise((i + a) * st - SPAN / 2, (j + b) * st - SPAN / 2) > 0.01) { hi = true; break; }
      if (!hi) quad(i, j, B); else for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) quad(i + a, j + b, 1); }
    const m = P.length / 2, H = new Float32Array(m), S = new Float32Array(m * 2), U = new Float32Array(m * 2); for (let i = 0; i < m; i++) { const x = P[i * 2], z = P[i * 2 + 1]; H[i] = rise(x, z); S[i * 2] = (rise(x + 0.8, z) - rise(x - 0.8, z)) / 1.6; S[i * 2 + 1] = (rise(x, z + 0.8) - rise(x, z - 0.8)) / 1.6; U[i * 2] = x / SPAN + 0.5; U[i * 2 + 1] = z / SPAN + 0.5; }
    return (tmpl = { P, H, S, n: m, index: new T.BufferAttribute(new Uint16Array(I), 1), uv: new T.BufferAttribute(U, 2) });
  }
  // chain-link fence with its posts and wire, repeated every 3 m
  let fenceM = null;
  function fenceMat() {
    if (fenceM) return fenceM; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#8b8f8a'; x.lineWidth = 1.6; for (let i = -128; i < 256; i += 10.67) { x.beginPath(); x.moveTo(i, 24); x.lineTo(i + 104, 128); x.moveTo(i, 128); x.lineTo(i + 104, 24); x.stroke(); }
    x.lineWidth = 2; [6, 14, 24].forEach((y) => { x.beginPath(); x.moveTo(0, y); x.lineTo(128, y); x.stroke(); }); x.fillStyle = '#5c605c'; x.fillRect(0, 0, 6, 128);
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return (fenceM = new T.MeshLambertMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false }));
  }

  // paint for the vehicles: three-colour camouflage, dust on the lower parts, and black and rust once burnt out
  function paint() {
    const m = new T.MeshStandardMaterial({ roughness: 0.78, metalness: 0.08 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 paint; attribute vec3 state; varying vec4 vPa; varying vec3 vSt; varying vec3 vLo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPa = paint; vSt = state; vLo = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPa; varying vec3 vSt; varying vec3 vLo;\n' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q = vLo + vSt.z * vec3(3.1, 1.7, 5.3); vec2 a = vec2(q.z + q.x * 0.6, q.y * 1.15 - q.x * 0.5); float n = adN(a * 0.95) * 0.72 + adN(a * 2.3 + 7.0) * 0.28, w = fwidth(n) + 0.012, dry = vSt.x;
          vec3 c1 = mix(vec3(0.085, 0.112, 0.043), vec3(0.5, 0.35, 0.16), dry), c2 = mix(vec3(0.33, 0.265, 0.095), vec3(0.25, 0.15, 0.065), dry), c3 = mix(vec3(0.03, 0.043, 0.022), vec3(0.58, 0.44, 0.24), dry);
          vec3 c = mix(c1, c2, smoothstep(0.51 - w, 0.51 + w, n)); c = mix(c, c3, 1.0 - smoothstep(0.33 - w, 0.33 + w, n));
          if (vPa.a > 0.4 && vPa.a < 0.6) { float t = adN(vLo.xz * 4.3 + vLo.y * 3.7) * 0.6 + adN(vLo.xz * 9.1 - vLo.y * 8.3) * 0.4; if (t < 0.36 * clamp(1.6 - fwidth(vLo.x + vLo.z) * 9.0, 0.0, 1.0)) discard; c *= 0.55 + 1.1 * t; } // garnish of a net, with holes
          c = mix(vPa.rgb, c * vPa.rgb, step(0.4, vPa.a)); float g = adN(a * 9.0 + q.x * 5.0); c *= 0.86 + 0.24 * g;
          vec3 dust = mix(vec3(0.19, 0.145, 0.09), vec3(0.44, 0.33, 0.2), dry); c = mix(c, dust, 0.55 * smoothstep(1.9, 0.1, vLo.y) * (0.45 + 0.75 * adN(a * 3.1 + 3.0)));
          vec3 burnt = mix(vec3(0.012, 0.011, 0.01), vec3(0.11, 0.045, 0.02), smoothstep(0.5, 0.8, adN(a * 1.9 + 11.0))) * (0.7 + 0.6 * g); diffuseColor.rgb = mix(c, burnt, vSt.y); }`);
    };
    G.sunShadow(m); const base = m.onBeforeCompile;
    m.onBeforeCompile = function (sh, r) { base.call(this, sh, r); sh.vertexShader = sh.vertexShader.replace('vFsw = (modelMatrix * vec4(transformed, 1.0)).xyz', 'vFsw = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz'); };
    m.customProgramCacheKey = () => 'airdef-paint'; return m;
  }

  // ---------- all the batteries of the world
  const NEAR = 650, FAR = 11000, STEP = 240;
  class AirDef {
    constructor(world) { this.w = world; this.sites = []; this.spots = new Map(); this.sets = {}; this.mat = null; this.t = 0; this.live = []; this.key = ''; }
    // Good ground near a city: level, dry, clear of streets, highways, runways and other batteries. Found once, so that nothing else is built there
    find(city, n, a0) {
      const w = this.w, out = [], free = (x, z, lim) => {
        const r = R0 + 8; let lo = 1e9, hi = -1e9; for (let i = 0; i < 17; i++) { const a = i * PI / 4, q = i < 16 ? (i < 8 ? r : r * 0.5) : 0, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, h = w.rawHeight(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); if (h < -0.3 || hi - lo > lim || G.cityPaved(city, px, pz) || w._keepOff(px, pz) || w.surfaceAt(px, pz) !== 'grass') return false; }
        if (Math.hypot(x - G.DEVHOUSE.x, z - G.DEVHOUSE.z) < 1500 || w.roadDist[Math.round((z + 96000) / 125) * 1537 + Math.round((x + 96000) / 125)] < r + 70) return false;
        for (const l of this.spots.values()) for (const s of l) if (Math.hypot(s[0] - x, s[1] - z) < 430) return false; if (out.some((s) => Math.hypot(s[0] - x, s[1] - z) < 430)) return false;
        let hit = false; w.forNear(x, z, r + 60, (b) => { if (Math.abs(b.x - x) < (b.ex || b.hw) + r && Math.abs(b.z - z) < (b.ez || b.hd) + r) hit = true; }); return !hit; };
      for (const lim of [3, 12, 30]) for (let k = 0; k < 4 && out.length < n; k++) for (let i = 0; i < n && out.length < n; i++) { const a = a0 + (i + k * 0.27) * 2 * PI / n; for (let o = 260; o < 1300; o += 90) { const p = G.cityEdge(city, a, o); if (free(p[0], p[1], lim)) { out.push(p); break; } } }
      this.spots.set(city.name, out); return out;
    }
    // everything slow is done while the game loads, not when the first battery comes into view
    ready() { const k = G.STORY.core; this.spots.set('LANTERN', G.LANTERN_RING.map((q) => [k.x + Math.sin(q[0]) * q[1], k.z + Math.cos(q[0]) * q[1]])); // where the story puts three more
      groundMat(0); groundMat(1); grain = null; for (const k in MODELS) { this._set(k, true); if (!FINE[k]) this._set(k, false); } this._ground(this.sites[0]); this.sites[0].fence.visible = this.sites[0].ground.visible = false; for (const k in this.sets) this.sets[k].m.visible = false; }
    // is this point on, or kept for, a battery?
    holds(x, z, pad) { const r = R0 + (pad || 0); for (const l of this.spots.values()) for (let i = 0; i < l.length; i++) if (Math.abs(x - l[i][0]) < r && Math.abs(z - l[i][1]) < r) return true; return false; }
    rise(x, z) { const L = this.sites; for (let i = 0; i < L.length; i++) { const s = L[i], dx = x - s.x, dz = z - s.z; if (dx < R0 && dx > -R0 && dz < R0 && dz > -R0) { const h = rise(dx * s.ca - dz * s.sa, dx * s.sa + dz * s.ca); if (h > 0) return h; } } return 0; }
    // the next free place kept for this city
    spot(city) { const l = this.spots.get(city.name) || this.find(city, 10, city.seed || 0); return l.find((p) => !this.sites.some((s) => Math.hypot(s.x - p[0], s.z - p[1]) < 200)); }

    add(x, z, city) {
      const w = this.w, r = G.rng((Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(z), 19349663)) >>> 0), yaw = r() * 2 * PI, ca = Math.cos(yaw), sa = Math.sin(yaw), dry = G.desertF(x, z) > 0.45 ? 1 : 0;
      this.sites = this.sites.filter((q) => { if (q.alive || Math.hypot(q.x - x, q.z - z) > 200) return true; w.buildings.forEach((b) => { if (b.own && b.own.site === q) b.alive = false; }); if (q.ground) { w.scene.remove(q.ground, q.fence); q.ground.geometry.dispose(); q.fence.geometry.dispose(); } return false; }); // a new battery takes the place of a wrecked one
      const S = { x, z, yaw, ca, sa, city, alive: true, cool: 6 + Math.random() * 6, dry, items: [], tels: [], guns: [], head: r() * 6.28, spin: r() * 6.28, seed: r() * 40, ground: null, fence: null };
      const at = (lx, lz) => [x + lx * ca + lz * sa, z - lx * sa + lz * ca], top = (lx, lz) => { const p = at(lx, lz); return [p[0], Math.max(w.rawHeight(p[0], p[1]), G.SEA) + rise(lx, lz) + 0.2, p[1]]; }; S.at = at;
      // things stand level with the ground under them
      const put = (kind, lx, lz, a, more) => { const p = top(lx, lz), it = Object.assign({ kind, x: p[0], y: p[1], z: p[2], a: yaw + a, seed: r() * 40, burn: 0, tip: 0, lean: 0 }, more); S.items.push(it); return it; };
      const solid = (its, hw, h, o) => { const f = its[0], b = Object.assign({ mesh: null, bm: null, rg: null, bx: 0, bz: 0, ox0: f.x, oy0: f.y, oz0: f.z, x: 0, z: 0, hw, hd: hw, h: f.y + h, top: h, vol: 500, alive: true, scorched: false, airport: false, landmark: false, kind: 'def', value: 4000, hp: 0.4 }, o); if (!o.x) { b.x = its.reduce((t, q) => t + q.x, 0) / its.length; b.z = its.reduce((t, q) => t + q.z, 0) / its.length; } b.maxHp = b.hp; b.own = { site: S, its, hit: (d, from) => this.kill(S, b, d, from) }; w.enlist(b); return b; };
      const rad = put('rad', 0, 1.5, 0), hd = put('head', 0, 4.1, 0, { up: 2.4, turn: 'head' });
      const core = S.b = solid([rad, hd], 13, 8, { x, z, kind: 'sam', name: 'SAM site', hp: 0.45, value: 60000 }); core.sam = S; S.y = core.h - 2;
      PADS.forEach((p) => [-1, 1].forEach((s) => { const q = outPad(p, s * 8.5, -1.9), a = PI / 2 - p.a, t = put('tel', q[0], q[1], a), u = put('tubes', q[0], q[1], a, { hinge: true }); t.b = solid([t, u], 5.5, 8.4, { name: 'Missile launcher', hp: 0.5, value: 6000 }); t.tube = Math.floor(r() * 4); S.tels.push(t); }));
      const se = put('srch', -14, -60, 0.1), an = put('ant', -14 - 2.2 * Math.sin(0.1), -60 - 2.2 * Math.cos(0.1), 0, { up: 2.7, turn: 'spin' }); solid([se, an], 5, 8, { name: 'Search radar' });
      const ma = put('mast', 16, -64, 0.6), di = put('dish', 16, -64, 0, { up: 23.3, turn: 'spin2' }); solid([ma, di], 2.4, 26, { name: 'Radar mast' });
      const po = put('post', -22, 62, PI / 2); solid([po], 6, 4, { name: 'Command post' });
      const t1 = put('truck', 20, 56, -PI / 2), t2 = put('truck', 22, 68, -PI / 2 + 0.05), n1 = put('net', 20, 56, -PI / 2), t3 = put('truck', -20, 72, PI / 2 + 0.07); solid([t1, t2, n1], 8, 4, { name: 'Generators' }); solid([t3], 5, 4, { value: 2000 });
      const te = put('tent', -26, 88, 0.1), st = put('stack', 30, 84, 0.3), st2 = put('stack', 35, 82, 0.3); solid([te], 5, 3, { value: 1000 }); solid([st, st2], 6, 3, { name: 'Missile store', value: 4000 });
      put('hut', 7.5, 114, 0); [[38, 88, 0.6], [-38, 88, -0.6], [40, -84, 2.6], [-40, -84, -2.6]].forEach((q) => { const p = put('pole', q[0], q[1], q[2]); if (w.lamps) w.lamps.push([p.x, p.y + 8.8, p.z, 1, 0.9, 0.7, 0.9, 0]); });
      [0, 2].forEach((i) => { const its = []; [i, i + 1].forEach((j) => { const g = put('gun', PITS[j][0], PITS[j][1], 0, { turn: 'gun' }), l = put('barrel', PITS[j][0], PITS[j][1], 0, { up: 1.35, turn: 'gun', aim: true }); its.push(g, l); S.guns.push(l); }); const b = solid(its, 9, 2.4, { name: 'Anti-aircraft guns' }); its.forEach((q) => { q.b = b; }); });
      this.sites.push(S); w.sams.push(S); this.key = '';
      if (!this.holds(x, z)) { const l = this.spots.get(city) || []; l.push([x, z]); this.spots.set(city, l); } if (w.trees) w.trees.replant(x, z, R0);
      return S;
    }
    // something in a battery is destroyed: it burns where it stands. A battery without its radar, or without launchers, is out of action
    kill(S, b, delay) {
      b.alive = false; S.late = S.late || []; S.late.push({ t: Math.max(0, delay || 0), b }); this.key = '';
      if (b === S.b || !S.tels.some((t) => t.b.alive)) S.alive = false;
    }
    _wreck(S, b) {
      const fx = G.fx, its = b.own.its, r = Math.random; let big = b.name === 'Missile launcher' || b.name === 'Missile store';
      its.forEach((q) => { q.burn = 1; q.tip = (r() - 0.5) * 0.24; q.lean = (r() - 0.5) * 0.12; q.y -= q.kind === 'gun' || q.kind === 'barrel' ? 0.1 : 0.32;
        if (q.kind === 'tubes') q.fall = (r() < 0.5 ? -1 : 1) * (1.0 + r() * 0.35); else if (q.kind === 'head' || q.kind === 'ant') { q.up *= 0.72; q.tip = (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.3); q.lean = 0.25; } else if (q.kind === 'mast') { q.tip = (r() < 0.5 ? -1 : 1) * 1.5; q.y += 1; } else if (q.kind === 'dish' || q.kind === 'net' || q.kind === 'tent') q.gone = true; });
      const f = its[0]; if (fx) { const p = new V3(f.x, f.y + 2, f.z); if (big) { fx.explosion(p, 26, G.game.camera.position, { hull: true }); if (G.audio) G.audio.explosion(G.game.camera.position.distanceTo(p), 0.7, p); } fx.debris(f.x, f.y + 2, f.z, 5, 12, 1); fx.addEmitter({ x: f.x, y: f.y + 1.5, z: f.z, size: big ? 6 : 5, life: 80 + r() * 60, fire: 45 }); }
      this.key = ''; this.w.farDirty = true;
    }
    // where the next missile leaves from: a standing launcher, one tube after the other
    muzzle(S) {
      const L = S.tels && S.tels.filter((t) => t.b.alive); if (!L || !L.length) return { x: S.x, y: S.y, z: S.z, gy: S.y - 6 };
      const t = L[Math.floor(Math.random() * L.length)], q = TUBE[t.tube = (t.tube + 1) % 4], c = Math.cos(t.a), s = Math.sin(t.a); return { x: t.x + q[0] * c + q[1] * s, y: t.y + 8.4, z: t.z - q[0] * s + q[1] * c, gy: t.y };
    }
    hasGuns(S) { return S.guns.some((q) => q.b.alive); }
    // a shot from one of the guns, with its flash
    shoot(S) { const L = S.guns.filter((q) => q.b.alive), q = L[Math.floor(Math.random() * L.length)], fx = G.fx; if (!q || !fx) return; const cp = Math.cos(S.gunP || 0), y = S.gunY || 0, x = q.x - Math.sin(y) * cp * 4.6, z = q.z - Math.cos(y) * cp * 4.6, h = q.y + 1.35 + Math.sin(S.gunP || 0) * 4.6;
      fx.fire.spawn(x, h, z, 0, 0, 0, 0.09, 3, 5, 1, 0.8, 0.45, 1, 0, 0); fx.boil(x, h, z, -Math.sin(y) * 14, 6, -Math.cos(y) * 14, 1.6, 1, 6, 0.8, 2, 0.5, 0.7, 1.5, 0); fx.boil(q.x, q.y + 0.4, q.z, 0, 1, 0, 2.5, 2, 9, 0.75, 1.5, 0.4, 0.7, 1, 0); S.kick = 1; G.audio.gun({ x, y: h, z }, 1); }

    _ground(S) {
      const w = this.w, t = template(), P = new Float32Array(t.n * 3), N = new Float32Array(t.n * 3);
      for (let i = 0; i < t.n; i++) { const lx = t.P[i * 2], lz = t.P[i * 2 + 1], dx = lx * S.ca + lz * S.sa, dz = -lx * S.sa + lz * S.ca, wx = S.x + dx, wz = S.z + dz, sx = t.S[i * 2], sz = t.S[i * 2 + 1], h = w.rawHeight(wx, wz);
        const gx = (w.rawHeight(wx + 12, wz) - w.rawHeight(wx - 12, wz)) / 24 + sx * S.ca + sz * S.sa, gz = (w.rawHeight(wx, wz + 12) - w.rawHeight(wx, wz - 12)) / 24 - sx * S.sa + sz * S.ca, l = Math.hypot(gx, 1, gz);
        P[i * 3] = dx; P[i * 3 + 1] = Math.max(h, G.SEA) + t.H[i] + 0.2; P[i * 3 + 2] = dz; N[i * 3] = -gx / l; N[i * 3 + 1] = 1 / l; N[i * 3 + 2] = -gz / l; }
      const g = new T.BufferGeometry(); g.setIndex(t.index); g.setAttribute('uv', t.uv); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.computeBoundingSphere();
      const m = S.ground = new T.Mesh(g, groundMat(S.dry)); m.position.set(S.x, 0, S.z); m.receiveShadow = true; m.renderOrder = -2; m.layers.enable(2); m.matrixAutoUpdate = false; m.updateMatrix(); w.scene.add(m);
      const fp = [], fu = [], fi = [], n = 96, R = 117; // a rounded square, open at the gate
      let run = 0, px = 0, pz = 0; for (let i = 0; i <= n; i++) { const a = PI / 2 + 0.062 + i / n * (2 * PI - 0.124), c = Math.cos(a), s = Math.sin(a), k = R / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), 0.2) * 0.98, lx = c * k, lz = s * k, x = lx * S.ca + lz * S.sa, z = -lx * S.sa + lz * S.ca, y = Math.max(w.rawHeight(S.x + x, S.z + z), G.SEA); if (i) run += Math.hypot(x - px, z - pz); px = x; pz = z; fp.push(x, y, z, x, y + 2.7, z); fu.push(run / 3, 0, run / 3, 1); if (i) { const v = i * 2; fi.push(v - 2, v, v - 1, v - 1, v, v + 1); } }
      const fg = new T.BufferGeometry(); fg.setIndex(fi); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(fu, 2)); fg.computeVertexNormals(); const f = S.fence = new T.Mesh(fg, fenceMat()); f.position.copy(m.position); f.matrixAutoUpdate = false; f.updateMatrix(); w.scene.add(f);
    }
    _set(kind, hi) {
      const id = kind + (hi ? '1' : '0'); let s = this.sets[id]; if (s) return s; if (!this.mat) this.mat = paint();
      const k = new Kit(); MODELS[kind](k, hi); const g = k.build(), cap = 16; s = this.sets[id] = { g, m: null, cap: 0, n: 0 }; this._grow(s, cap); return s;
    }
    _grow(s, cap) {
      const old = s.m, m = new T.InstancedMesh(s.g.clone(), this.mat, cap), st = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3); st.setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.geometry.setAttribute('state', st); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.layers.enable(2);
      if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); st.array.set(old.geometry.attributes.state.array); this.w.scene.remove(old); old.geometry.dispose(); old.dispose(); } s.m = m; s.cap = cap; this.w.scene.add(m);
    }
    _pose(S, q, M) {
      let a = q.a; const live = !q.burn; if (q.turn === 'head') a = S.head; else if (q.turn === 'spin') a = S.spin; else if (q.turn === 'spin2') a = S.spin * -1.7; else if (q.turn === 'gun') a = S.gunY || q.a; if (!live) a = q.a + (q.turn ? q.seed : 0);
      _q.setFromEuler(_e.set(q.lean + (q.aim ? (live ? S.gunP || 0.5 : -0.12) : 0), a, q.tip, 'YXZ')); M.compose(_p.set(q.x, q.y + (q.up || 0), q.z), _q, _s.set(1, 1, 1));
      if (q.fall) { // the tubes have come down sideways over their hinge
        _m.makeTranslation(0, HINGE[0], HINGE[1]); M.multiply(_m); _m.makeRotationZ(q.fall); M.multiply(_m); _m.makeTranslation(0, -HINGE[0], -HINGE[1]); M.multiply(_m); }
      return M;
    }
    update(dt, cam, lod) {
      this.t += dt; const L = this.sites, g = G.game, f = g.flight, hot = g.mission ? g.mission.city.name : g.hotCity; let any = false, key = '', built = false;
      for (let i = 0; i < L.length; i++) {
        const S = L[i]; if (S.late) { for (let j = S.late.length - 1; j >= 0; j--) if ((S.late[j].t -= dt) <= 0) this._wreck(S, S.late.splice(j, 1)[0].b); if (!S.late.length) S.late = null; }
        const dx = cam.x - S.x, dz = cam.z - S.z, d = Math.hypot(dx, dz, cam.y); S.d = d; const on = d < FAR * lod, near = d < NEAR * lod + R0; if (on) { any = true; key += i + (near ? 'n' : 'f'); }
        if (on && !S.ground && !built) { this._ground(S); built = true; } if (S.ground) { S.ground.visible = on; S.fence.visible = d < 1100 * lod; }
        if (!on || !S.alive) continue;
        S.spin = (S.spin + dt * 0.62) % (20 * PI); // about six turns a minute
        const hostile = f && g.state === 'fly' && !g.spec.civil && (g.defence || S.city === hot), tx = f ? f.pos.x - S.x : 0, tz = f ? f.pos.z - S.z : 0, td = Math.hypot(tx, tz), turn = (from, to, max) => { let e = (to - from) % (2 * PI); if (e > PI) e -= 2 * PI; if (e < -PI) e += 2 * PI; return from + clamp(e, -max, max); };
        if (hostile && td < 16000) { S.head = turn(S.head, Math.atan2(-tx, -tz), dt * 0.7); if (td < 6500) { S.gunY = turn(S.gunY || 0, Math.atan2(-tx, -tz), dt * 0.9); const p = clamp(Math.atan2(f.pos.y, td), 0.05, 1.45); S.gunP = (S.gunP || 0.5) + clamp(p - (S.gunP || 0.5), -dt * 0.6, dt * 0.6); } }
      }
      if (key !== this.key || any) this._fill(key !== this.key, lod); if (key !== this.key) { this.key = key; this.w.farDirty = true; }
    }
    // rebuild the draw lists when batteries come or go; otherwise only the parts that turn
    _fill(all, lod) {
      const sets = this.sets; if (all) for (const k in sets) sets[k].n = 0;
      if (all) this.live.length = 0;
      if (all) this.sites.forEach((S) => { if (S.d >= FAR * lod) return; const hi = S.d < NEAR * lod + R0; S.items.forEach((q) => { if (q.gone || (!hi && FINE[q.kind])) return; const s = this._set(q.kind, hi || !!FINE[q.kind]); if (s.n >= s.cap) this._grow(s, s.cap * 2); const i = s.n++; this._pose(S, q, _M).toArray(s.m.instanceMatrix.array, i * 16); s.m.geometry.attributes.state.array.set([S.dry, q.burn, q.seed], i * 3); if (q.turn && !q.burn && S.alive) this.live.push([S, q, s, i]); }); });
      else for (let j = 0; j < this.live.length; j++) { const e = this.live[j]; this._pose(e[0], e[1], _M).toArray(e[2].m.instanceMatrix.array, e[3] * 16); e[2].dirty = true; }
      for (const k in sets) { const s = sets[k]; if (all) { s.m.count = s.n; s.m.visible = s.n > 0; s.m.geometry.attributes.state.needsUpdate = true; } if (all || s.dirty) { s.m.instanceMatrix.needsUpdate = true; s.dirty = false; } }
    }
  }
  const _M = new T.Matrix4();
  G.AirDef = AirDef; G.AirDefModels = { MODELS, Kit, rise };
})();
