// Farms, village houses and desert stone: the shapes, and one material that gives each part its own surface
// (boards, plaster, roof tiles, sheet metal, stone...) from the photographs in js/photo.js.
// Far off only the plain shapes are drawn. Close to the camera K.Near adds what you would see from the yard:
// window bars, gutters, porches, fences, bales, and finer copies of the desert rocks.
(function () {
  'use strict';
  const T = THREE, K = G.Country = {}, NEAR = 380, STONE = 300, W = 0xffffff; // a white wall takes the colour of its own house
  // what a part is made of; the number travels with every corner as `kd`
  const PLAIN = 0, PLASTER = 1, PLANK = 2, TILE = 3, SHEET = 4, GLASS = 5, ROCK = 6, DOOR = 7, SILO = 8, BLOCK = 10, BRICK = 11, STRATA = 12, STRAW = 13, CONCRETE = 14, WOOD = 15;

  // parts: [geometry, x, y, z, sx, sy, sz, colour, turn, made of]
  // Corners that are alike are stored once; a stone's corners also share one normal, its flat sides are found in the shader.
  K.merge = (parts, stone) => {
    const pos = [], nor = [], cl = [], kd = [], e = new T.Euler(), q = new T.Quaternion(), m = new T.Matrix4(), nm = new T.Matrix3(), c = new T.Color(), v = new T.Vector3();
    parts.forEach((p) => {
      const g = p[0].index ? p[0].toNonIndexed() : p[0], a = g.attributes.position, n = g.attributes.normal;
      m.compose(new T.Vector3(p[1], p[2], p[3]), q.setFromEuler(e.set(0, p[8] || 0, 0)), new T.Vector3(p[4], p[5], p[6])); nm.getNormalMatrix(m); c.set(p[7] === undefined ? W : p[7]);
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); cl.push(c.r, c.g, c.b); kd.push(p[9] || PLAIN); }
    });
    const seen = new Map(), idx = [], P = [], N = [], C = [], D = [], f = (x) => Math.round(x * 2000);
    for (let i = 0; i < kd.length; i++) { const k = i * 3, key = f(pos[k]) + ',' + f(pos[k + 1]) + ',' + f(pos[k + 2]) + (stone ? '' : ',' + f(nor[k] / 9) + ',' + f(nor[k + 1] / 9) + ',' + f(nor[k + 2] / 9) + ',' + f(cl[k]) + ',' + f(cl[k + 1]) + ',' + f(cl[k + 2])) + ',' + kd[i]; let n = seen.get(key);
      if (n === undefined) { seen.set(key, n = D.length); D.push(kd[i]); for (let a = 0; a < 3; a++) { P.push(pos[k + a]); N.push(0); C.push(cl[k + a]); } } idx.push(n); for (let a = 0; a < 3; a++) N[n * 3 + a] += nor[k + a]; }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('kd', new T.Float32BufferAttribute(D, 1)); g.setIndex(idx); return g;
  };

  // ---------- shapes
  const B = new T.BoxGeometry(1, 1, 1), CYL = new T.CylinderGeometry(1, 1, 1, 18), DRUM = new T.CylinderGeometry(1, 1, 1, 12), LIE = new T.CylinderGeometry(1, 1, 1, 14), PANE = new T.PlaneGeometry(1, 1); LIE.rotateZ(Math.PI / 2);
  // flat faces from lists of corners; `out` says which way each one looks
  function faces(list) {
    const pos = [], a = new T.Vector3(), b = new T.Vector3(), o = new T.Vector3();
    list.forEach((f) => { const c = f[0], out = f[1]; for (let i = 1; i < c.length - 1; i++) { a.fromArray(c[i]).sub(o.fromArray(c[0])); b.fromArray(c[i + 1]).sub(o); const s = a.cross(b).dot(o.fromArray(out)) >= 0; pos.push(...c[0], ...(s ? c[i] : c[i + 1]), ...(s ? c[i + 1] : c[i])); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  }
  // a pitched roof of two slabs that stand out over the walls: width, height, length, eaves, gable ends
  function roof(w, h, l, eave, end) {
    const s = h / (w / 2), x = w / 2 + eave, y = -eave * s, z = l / 2 + end, t = 0.22, L = [];
    [-1, 1].forEach((k) => { L.push([[[0, h + t, z], [0, h + t, -z], [k * x, y + t, -z], [k * x, y + t, z]], [k * s, 1, 0]], [[[0, h, z], [0, h, -z], [k * x, y, -z], [k * x, y, z]], [-k * s, -1, 0]], [[[k * x, y, -z], [k * x, y, z], [k * x, y + t, z], [k * x, y + t, -z]], [k, 0, 0]]);
      [-1, 1].forEach((e) => L.push([[[0, h, e * z], [k * x, y, e * z], [k * x, y + t, e * z], [0, h + t, e * z]], [0, 0, e]])); });
    return faces(L);
  }
  const gable = (w, h, l) => faces([-1, 1].map((e) => [[[-w / 2, 0, e * l / 2], [w / 2, 0, e * l / 2], [0, h, e * l / 2]], [0, 0, e]]));
  // a board from one point to another in the plane of a wall
  function board(x0, y0, x1, y1, w, th) { const g = new T.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), w, th); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); return g; }
  const at = (g, x, y, z, hex, kind, ry) => [g, x, y, z, 1, 1, 1, hex, ry || 0, kind], box = (x, y, z, sx, sy, sz, hex, kind, ry) => [B, x, y, z, sx, sy, sz, hex, ry || 0, kind], pane = (x, y, z, w, h, ry, hex, kind) => [PANE, x + Math.sin(ry) * 0.06, y, z + Math.cos(ry) * 0.06, w, h, 1, hex, ry, kind];
  const S = Math.PI / 2;
  // the bars, frame and sill of a window (or, with `shut`, its shutters)
  function dress(L, w, hex, shut, iron) {
    const [x, y, z, sw, sh, ry] = w, nx = Math.sin(ry), nz = Math.cos(ry), tx = nz, tz = -nx, put = (u, v, d, su, sv, sd, c, k) => L.push(box(x + tx * u + nx * d, y + v, z + tz * u + nz * d, su, sv, sd, c, k, ry));
    put(0, sh / 2 + 0.06, 0.07, sw + 0.26, 0.13, 0.14, hex); put(0, -sh / 2 - 0.06, 0.13, sw + 0.4, 0.1, 0.28, hex); [-1, 1].forEach((k) => put(k * (sw / 2 + 0.06), 0, 0.07, 0.13, sh + 0.1, 0.14, hex));
    if (iron) { for (let i = 0; i < 6; i++) put((i - 2.5) * sw / 6, 0, 0.16, 0.03, sh, 0.03, 0x2a2a2a); [-0.3, 0.3].forEach((v) => put(0, v * sh, 0.16, sw, 0.03, 0.03, 0x2a2a2a)); } else { put(0, 0, 0.08, 0.06, sh, 0.05, hex); put(0, sh * 0.12, 0.08, sw, 0.06, 0.05, hex); }
    if (shut) [-1, 1].forEach((k) => put(k * (sw * 0.78 + 0.1), 0, 0.09, sw * 0.5, sh + 0.12, 0.06, shut, DOOR));
  }
  // posts and rails along a line of points
  function fence(L, pts, h, rails, hex, gap) { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / gap), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (let k = 0; k <= n; k++) L.push(box(a[0] + (b[0] - a[0]) * k / n, h / 2, a[1] + (b[1] - a[1]) * k / n, 0.14, h + 0.1 * ((k * 7) % 3 - 1), 0.14, hex, WOOD, ry)); for (let r = 0; r < rails; r++) L.push(box((a[0] + b[0]) / 2, h * (0.35 + 0.58 * r / Math.max(1, rails - 1)), (a[1] + b[1]) / 2, l, 0.13, 0.06, hex, WOOD, ry)); } }

  // the same thing from kilometres away: only what still shows as a shape
  const plain = (L) => K.merge(L.filter((p) => [TILE, SHEET, PLANK, SILO].includes(p[9]) || (p[9] === PLASTER && (p[0] !== B || (p[5] > 0.5 && p[4] * p[5] * p[6] > 15)))));
  // ---------- a farm: barn, cart shed, silo
  const BARN_W = []; [-4.6, 0, 4.6].forEach((z) => BARN_W.push([-4.5, 2.9, z, 1.1, 1.1, -S], [4.5, 2.9, z - 1.2, 1.1, 1.1, S])); const SHED_W = [[12, 2.1, 1, 1.2, 1.1, S], [12, 2.1, 5, 1.2, 1.1, S]];
  K.barn = () => { const L = [box(0, 2.5, 0, 9, 5, 15, W, PLANK), at(gable(9, 3.5, 15), 0, 5, 0, W, PLANK), box(9, 2, 3, 6, 4, 9, 0xd8d4cc, PLASTER), at(gable(6, 1.8, 9), 9, 4, 3, 0xd8d4cc, PLASTER)]; return K.merge(L); };
  K.barnRest = (low) => { const L = [at(roof(9, 3.5, 15, 0.55, 0.6), 0, 5, 0, 0x8b8a86, SHEET), at(roof(6, 1.8, 9, 0.45, 0.4), 9, 4, 3, 0x7e5c4e, TILE), box(0, 0.2, 0, 9.2, 0.7, 15.2, 0x9a9488, BLOCK), box(9, 0.15, 3, 6.2, 0.5, 9.2, 0x9a9488, BLOCK),
      [CYL, -8, 5, -4, 2.2, 10, 2.2, 0xc4c8c8, 0, SILO], [new T.SphereGeometry(1, 18, 5, 0, 6.2832, 0, S), -8, 10, -4, 2.26, 1.5, 2.26, 0xaeb4b6, 0, SILO], [CYL, -8, 0.25, -4, 2.6, 0.7, 2.6, 0xa09c94, 0, CONCRETE]];
    [1, -1].forEach((k) => L.push(pane(0, 1.95, 7.5 * k, 4, 3.7, k > 0 ? 0 : Math.PI, 0x7a5a42, DOOR))); L.push(pane(9, 1.55, 7.5, 3, 2.9, 0, 0x6a5a48, DOOR)); BARN_W.concat(SHED_W).forEach((w) => L.push(pane(w[0], w[1], w[2], w[3], w[4], w[5], 0x2c363c, GLASS))); return low ? plain(L) : K.merge(L); };
  const yardG = new T.CircleGeometry(1.12, 28); yardG.rotateX(-S);
  K.yard = () => K.merge([[yardG, 1, 0.22, 2, 22, 1, 19, 0x9a8a6c, 0, PLAIN]]);
  function tractor(L, X, Z, a) {
    const c = Math.cos(a), s = Math.sin(a), P = (g, x, y, z, sx, sy, sz, hex, kind) => L.push([g, X + x * c + z * s, y, Z - x * s + z * c, sx, sy, sz, hex, a, kind || PLAIN]), RED = 0x9a2a1c, BLK = 0x1c1c1c;
    P(B, 0, 1.15, 0.9, 0.75, 0.75, 1.9, RED); P(B, 0, 1.05, 1.87, 0.62, 0.6, 0.06, BLK); P(B, 0, 0.75, 0.2, 0.55, 0.5, 2.9, 0x2c2c2c); P(B, 0, 0.95, -0.75, 1.1, 0.5, 1.2, RED); P(B, 0, 1.45, -0.95, 0.6, 0.12, 0.55, BLK); P(B, 0, 1.75, -1.2, 0.6, 0.55, 0.1, BLK);
    [-1, 1].forEach((k) => { P(LIE, k * 0.95, 0.82, -0.9, 0.42, 0.82, 0.82, BLK); P(LIE, k * 1.02, 0.82, -0.9, 0.36, 0.42, 0.42, 0xc8a434); P(LIE, k * 0.7, 0.45, 1.45, 0.28, 0.45, 0.45, BLK); P(LIE, k * 0.75, 0.45, 1.45, 0.24, 0.22, 0.22, 0xc8a434); P(B, k * 0.95, 1.7, -0.9, 0.5, 0.07, 1.3, RED); [-1.45, 0.0].forEach((z) => P(B, k * 0.62, 2.0, z, 0.07, 1.4, 0.07, BLK)); });
    P(B, 0, 2.72, -0.72, 1.5, 0.08, 1.8, RED); P(DRUM, 0.25, 1.95, 1.2, 0.05, 1.0, 0.05, 0x3a3a3a); P(LIE, 0, 1.75, -0.2, 0.05, 0.22, 0.22, BLK);
  }
  K.barnNear = () => {
    const L = [], TR = 0xe8e2d4, DK = 0x5c5a56;
    [1, -1].forEach((k) => { const z = 7.6 * k; [[-2.1, 0, -2.1, 3.9], [2.1, 0, 2.1, 3.9], [-2.2, 3.9, 2.2, 3.9], [0, 0.1, 0, 3.8]].concat([-1, 1].flatMap((s) => [[s * 0.15, 0.2, s * 1.95, 2.0], [s * 1.95, 0.2, s * 0.15, 2.0], [s * 0.1, 2.05, s * 2.0, 2.05], [s * 0.15, 2.15, s * 1.95, 3.75]])).forEach((b) => L.push(at(board(b[0], b[1], b[2], b[3], 0.2, 0.1), 0, 0, z, TR, WOOD)));
      L.push(pane(0, 6.0, 7.5 * k, 1.5, 1.6, k > 0 ? 0 : Math.PI, 0x6a4c38, DOOR)); [[-0.8, 5.2, -0.8, 6.8], [0.8, 5.2, 0.8, 6.8], [-0.9, 6.85, 0.9, 6.85], [-0.75, 5.25, 0.75, 6.75], [-0.75, 6.75, 0.75, 5.25]].forEach((b) => L.push(at(board(b[0], b[1], b[2], b[3], 0.15, 0.08), 0, 0, z, TR, WOOD)));
      [-4.5, 4.5].forEach((x) => L.push(box(x, 2.6, 7.5 * k, 0.28, 4.9, 0.28, TR, WOOD))); [-1, 1].forEach((s) => L.push(at(board(s * 5.05, 4.62, 0, 8.55, 0.26, 0.1), 0, 0, 8.14 * k, TR, WOOD))); });
    L.push(box(0, 7.6, 8.4, 0.2, 0.22, 2.2, 0x4a3a2c, WOOD), box(0, 6.9, 9.2, 0.03, 1.3, 0.03, DK)); BARN_W.forEach((w) => dress(L, w, TR)); SHED_W.forEach((w) => dress(L, w, 0xf0ece2, 0x4c6a5a));
    [-1, 1].forEach((k) => { L.push(box(k * 5.1, 4.62, 0, 0.16, 0.14, 16.2, DK), box(k * 4.66, 2.3, 7.1, 0.1, 4.6, 0.1, DK)); }); L.push(box(12.5, 3.72, 3, 0.14, 0.12, 9.8, DK), box(12.1, 1.9, 7.2, 0.09, 3.6, 0.09, DK));
    [-4, 1.5].forEach((z) => L.push([DRUM, 0, 8.9, z, 0.42, 0.7, 0.42, 0xa8acac, 0, SILO], [new T.ConeGeometry(1, 1, 12), 0, 9.45, z, 0.62, 0.4, 0.62, 0x8c9090, 0, PLAIN])); [[7.6, 7.6, 2], [10.4, 7.6, 2]].forEach((p) => L.push(box(p[0], 1.55, 7.58, 0.14, 3, 0.1, 0xf0ece2)));
    const ring = new T.CylinderGeometry(1, 1, 1, 18, 1, true); for (let i = 0; i < 7; i++) L.push([ring, -8, 1.2 + i * 1.35, -4, 2.24, 0.09, 2.24, 0x8a8e90, 0, PLAIN]); [-0.24, 0.24].forEach((x) => L.push(box(-8 + x, 5.4, -1.66, 0.05, 10.4, 0.05, DK))); for (let i = 0; i < 26; i++) L.push(box(-8, 0.6 + i * 0.38, -1.66, 0.48, 0.035, 0.035, DK)); L.push([DRUM, -5.55, 5.5, -4.6, 0.13, 11, 0.13, 0x9ea2a2, 0, PLAIN], box(-6.7, 11, -4.4, 2.4, 0.22, 0.22, 0x9ea2a2));
    const bale = (x, y, z, a) => L.push([LIE, x, y, z, 1.25, 0.75, 0.75, 0xb8a070, a, STRAW]); for (let i = 0; i < 4; i++) bale(-7, 0.72, 3 + i * 1.52, 0.02 * i); for (let i = 0; i < 3; i++) bale(-7, 2.02, 3.76 + i * 1.52, -0.02); bale(-7.05, 3.3, 4.5, 0.03); bale(-4.9, 0.72, 12.5, 0.8); bale(13.8, 0.72, 11.6, 2.1);
    fence(L, [[-11, 1], [-20, 1], [-20, 15], [-11, 15], [-11, 4.5]], 1.25, 3, 0xa09484, 2.4); L.push(box(-15, 0.4, 2, 2.6, 0.6, 0.8, 0x8c9294, SILO), box(-15, 0.62, 2, 2.4, 0.18, 0.6, 0x3c5458));
    tractor(L, 4.6, 12.4, 0.5); L.push([DRUM, 6.6, 0.9, -8.6, 0.85, 1.6, 0.85, 0xb4b0a4, 0, CONCRETE]); for (let i = 0; i < 5; i++) L.push(box(13.1, 0.09 + i * 0.16, 9.4, 1.2, 0.05, 1, 0x9a805c, WOOD), box(13.1, 0.03 + i * 0.16, 9.4, 1.2, 0.08, 0.1, 0x7a6448, WOOD));
    for (let i = 0; i < 24; i++) L.push([DRUM_L, 6.5 + 0.0, 0.16 + Math.floor(i / 6) * 0.23, -2.6 - (i % 6) * 0.25 - (Math.floor(i / 6) % 2) * 0.12, 0.9, 0.12, 0.12, i % 3 ? 0x7c6448 : 0x927a5a, 0, WOOD]); return K.merge(L);
  };
  const DRUM_L = new T.CylinderGeometry(1, 1, 1, 6); DRUM_L.rotateZ(S);

  // ---------- a farmhouse of the green country
  const HOUSE_W = []; [-4, 0, 4].forEach((z) => { HOUSE_W.push([-4.2, 3.9, z, 1.1, 1.3, -S], [4.2, 3.9, z, 1.1, 1.3, S]); if (z) HOUSE_W.push([-4.2, 1.6, z, 1.1, 1.4, -S]); if (z > 0) HOUSE_W.push([4.2, 1.6, z, 1.1, 1.4, S]); }); [-2, 2].forEach((x) => HOUSE_W.push([x, 3.8, 6, 1.1, 1.3, 0], [x, 1.6, 6, 1.1, 1.4, 0], [x, 3.8, -6, 1.1, 1.3, Math.PI])); HOUSE_W.push([0, 6.1, 6, 0.8, 0.9, 0]);
  K.house = (low) => { const L = [box(0, 2.5, 0, 8.4, 5, 12, W, PLASTER), at(gable(8.4, 3.3, 12), 0, 5, 0, W, PLASTER), at(roof(8.4, 3.3, 12, 0.6, 0.45), 0, 5, 0, 0x8c6454, TILE), box(1.6, 7.7, 3.4, 0.9, 2.6, 0.9, 0x9a5a48, BRICK), box(6.1, 1.4, -2, 4, 2.8, 6, 0xd8d2c4, PLASTER), at(gable(4, 1.3, 6), 6.1, 2.8, -2, 0xd8d2c4, PLASTER), at(roof(4, 1.3, 6, 0.35, 0.3), 6.1, 2.8, -2, 0x7c5a4c, TILE), box(0, 0.2, 0, 8.6, 0.8, 12.2, 0x9c968a, BLOCK)];
    HOUSE_W.forEach((w) => L.push(pane(w[0], w[1], w[2], w[3], w[4], w[5], 0x28323a, GLASS))); L.push(pane(-4.2, 1.3, 0, 1.15, 2.2, -S, 0x4c6250, DOOR), pane(6.1, 1.3, 1, 2.8, 2.2, 0, 0x6a5a4a, DOOR)); return low ? plain(L) : K.merge(L); };
  K.houseNear = () => {
    const L = [], WH = 0xf0ece2, DK = 0x55524c, SH = 0x4c6250; HOUSE_W.forEach((w, i) => dress(L, w, WH, w[2] === 6 || w[2] === -6 ? 0 : SH)); [-1, 1].forEach((k) => L.push(box(k * 4.84, 4.62, 0, 0.15, 0.14, 12.9, DK), box(k * 4.27, 2.4, 5.7, 0.09, 4.5, 0.09, DK)));
    [1, -1].forEach((k) => [-1, 1].forEach((s) => L.push(at(board(s * 4.8, 4.62, 0, 8.4, 0.24, 0.08), 0, 0, 6.48 * k, WH)))); L.push(box(1.6, 9.05, 3.4, 1.1, 0.16, 1.1, 0x8a847a, CONCRETE)); [-0.2, 0.2].forEach((x) => L.push([DRUM, 1.6 + x, 9.35, 3.4, 0.13, 0.5, 0.13, 0xa06048, 0, PLAIN]));
    { const g = roof(2.0, 0.7, 1.8, 0.2, 0.1); L.push(at(g, -5.0, 2.75, 0, 0x7e5c4e, TILE, S)); [-0.95, 0.95].forEach((z) => L.push(box(-5.85, 1.5, z, 0.13, 2.6, 0.13, WH))); L.push(box(-5.1, 0.12, 0, 1.9, 0.5, 2.3, 0xa09a8c, BLOCK), box(-6.25, 0.05, 0, 0.5, 0.25, 1.6, 0xa09a8c, BLOCK), box(-4.29, 2.48, 0, 0.12, 0.14, 1.5, WH), box(-4.29, 1.3, -0.66, 0.12, 2.35, 0.12, WH), box(-4.29, 1.3, 0.66, 0.12, 2.35, 0.12, WH), box(-4.31, 1.25, 0.42, 0.06, 0.05, 0.14, 0xc8b070)); }
    for (let i = 0; i < 6; i++) L.push(box(-7.2 - i * 0.95, 0.06, 0.12 * ((i * 5) % 3 - 1), 0.75, 0.1, 1.0, 0xa8a294, BLOCK, 0.1 * ((i * 3) % 4 - 1.5))); fence(L, [[-13, -1], [-13, -9], [-4.4, -9]], 0.95, 2, 0xe8e4da, 1.6); fence(L, [[-13, 1.2], [-13, 9], [4.2, 9]], 0.95, 2, 0xe8e4da, 1.6);
    for (let i = 0; i < 28; i++) L.push([DRUM_L, -2.2 + 0.0, 0.16 + Math.floor(i / 7) * 0.23, -6.4 - 0.0 - 0.02 * i, 0.9, 0.12, 0.12, 0x7c6448, 0, WOOD]); L.push(box(2.3, 0.45, -6.75, 1.7, 0.07, 0.45, 0x8a6a48, WOOD), box(2.3, 0.8, -6.5, 1.7, 0.4, 0.06, 0x8a6a48, WOOD), box(1.6, 0.22, -6.75, 0.08, 0.45, 0.4, DK), box(3, 0.22, -6.75, 0.08, 0.45, 0.4, DK), [DRUM, 4.75, 0.55, 5.6, 0.36, 1.0, 0.36, 0x5a6a5c, 0, PLAIN]);
    L.push(box(-1.2, 9.6, 0, 0.05, 2.4, 0.05, DK)); for (let i = 0; i < 5; i++) L.push(box(-1.2, 10.4, -0.5 + i * 0.25, 0.9 - i * 0.1, 0.025, 0.025, DK)); L.push(box(-1.2, 10.4, 0, 0.03, 0.03, 1.3, DK)); return K.merge(L);
  };

  // ---------- flat-roofed houses of the dry country
  const TIN = 0xb4b6b4, F1_W = [[-3.4, 3.4, 4.5, 1.1, 1.3, 0], [3.4, 3.4, 4.5, 1.1, 1.3, 0], [-3, 3.4, -4.5, 1.0, 1.1, Math.PI], [2.4, 3.4, -4.5, 1.0, 1.1, Math.PI], [-5.5, 3.4, 1.4, 1.0, 1.2, -S], [-5.5, 3.4, -2, 1.0, 1.2, -S], [5.5, 4.3, -2.6, 1.0, 1.1, S]], F2_W = [];
  [2.4, 7.2].forEach((y) => { [-4, 0, 4].forEach((q) => { if (y > 3 || q) F2_W.push([q, y, 6, 1.2, 1.5, 0]); F2_W.push([q, y, -6, 1.2, 1.5, Math.PI]); if (q) F2_W.push([6, y, q, 1.2, 1.5, S], [-6, y, q, 1.2, 1.5, -S]); }); });
  K.flat = (low) => { const L = [box(0, 3, 0, 11, 6, 9, W, PLASTER), box(0, 6.4, -4.3, 11, 0.8, 0.4, W, PLASTER), box(0, 6.4, 4.3, 11, 0.8, 0.4, W, PLASTER), box(-5.3, 6.4, 0, 0.4, 0.8, 8.2, W, PLASTER), box(5.3, 6.4, 0, 0.4, 0.8, 8.2, W, PLASTER), box(2.5, 7.2, -1, 3, 2.4, 3.4, 0xf2ecdc, PLASTER), [DRUM, -3, 7.5, 2, 0.8, 1.6, 0.8, 0xe8e8e4, 0, PLAIN], box(7.5, 1.5, 1, 4, 3, 5, 0xeee6d2, PLASTER), box(0, 0.15, 0, 11.1, 0.5, 9.1, 0xb8a888, BLOCK)];
    L.push(pane(0, 1.5, 4.5, 1.7, 2.8, 0, 0x5a7480, DOOR), pane(7.5, 1.3, 3.5, 1.6, 2.4, 0, 0x7a6248, DOOR)); F1_W.forEach((w) => L.push(pane(w[0], w[1], w[2], w[3], w[4], w[5], 0x28323a, GLASS))); return low ? plain(L) : K.merge(L); };
  K.flat2 = (low) => { const L = [box(0, 4.8, 0, 12, 9.6, 12, W, PLASTER), box(0, 10, 5.95, 12.3, 0.9, 0.3, 0xe2d8c2, PLASTER), box(0, 10, -5.95, 12.3, 0.9, 0.3, 0xe2d8c2, PLASTER), box(5.95, 10, 0, 0.3, 0.9, 11.7, 0xe2d8c2, PLASTER), box(-5.95, 10, 0, 0.3, 0.9, 11.7, 0xe2d8c2, PLASTER), box(0, 4.85, 0, 12.2, 0.3, 12.2, 0xe2d8c2, PLASTER), box(-3, 10.9, -3, 3.2, 2.5, 3.6, 0xf2ecdc, PLASTER), [DRUM, 3, 11.0, 3, 0.85, 1.6, 0.85, 0xe8e8e4, 0, PLAIN], [DRUM, 1, 11.0, 3, 0.85, 1.6, 0.85, 0x3a3a3a, 0, PLAIN], box(0, 4.9, 6.7, 7.6, 0.22, 1.5, 0xd8ceb8, CONCRETE), box(0, 0.15, 0, 12.1, 0.5, 12.1, 0xb8a888, BLOCK)];
    L.push(pane(0, 1.5, 6, 1.6, 2.8, 0, 0x6a4a34, DOOR)); F2_W.forEach((w) => L.push(pane(w[0], w[1], w[2], w[3], w[4], w[5], 0x28323a, GLASS))); return low ? plain(L) : K.merge(L); };
  function roofKit(L, y, x, z) { // dish, water pipe, washing line, the ends of the reinforcing bars left for another floor
    L.push([DRUM, x, y + 0.5, z, 0.04, 1, 0.04, 0x707070, 0, PLAIN]); const d = new T.SphereGeometry(0.5, 12, 4, 0, 6.2832, 0, 0.9); d.rotateX(1.0); d.translate(0, -0.1, -0.2); L.push([d, x, y + 0.9, z, 1, 1, 1, 0xd8d8d4, 0, PLAIN]);
    [-1.6, 1.6].forEach((k) => L.push(box(x - 3, y + 0.8, z + k, 0.06, 1.7, 0.06, 0x6a6a6a))); L.push(box(x - 3, y + 1.6, z, 0.015, 0.015, 3.2, 0x404040)); [[-1.1, 0xc8c4b8], [-0.3, 0x7a3a34], [0.5, 0x3c5a7a], [1.2, 0xe4e0d4]].forEach((q) => L.push(box(x - 3, y + 1.22, z + q[0], 0.03, 0.72, 0.55, q[1])));
  }
  K.flatNear = () => {
    const L = [], IV = 0xe8e0cc; F1_W.forEach((w) => dress(L, w, IV, 0, 1)); [-0.92, 0.92].forEach((x) => L.push(box(x, 1.55, 4.56, 0.14, 3, 0.16, IV, BLOCK))); L.push(box(0, 3.05, 4.56, 2.1, 0.2, 0.2, IV, BLOCK), box(0, 0.12, 5.2, 2.6, 0.3, 1.3, 0xb8a888, BLOCK), box(0, 1.5, 4.6, 0.04, 2.7, 0.04, 0x2c3a40));
    L.push(box(0, 3.5, 5.3, 3.4, 0.06, 1.7, TIN, SHEET)); [-1.6, 1.6].forEach((x) => L.push(box(x, 1.75, 6.1, 0.08, 3.5, 0.08, 0x5a5a56))); for (let i = 0; i < 12; i++) L.push(box(-6.2, (i + 1) * 0.25 - 0.02, 4.2 - i * 0.6, 1.3, (i + 1) * 0.5, 0.62, 0xd8ccb0, CONCRETE)); // steps up to the roof
    roofKit(L, 6.05, 0.6, 2.4); L.push([DRUM, -3, 6.3, 2, 0.9, 0.5, 0.9, 0x9a9a94, 0, CONCRETE], box(-3.9, 4, 4.58, 0.05, 5, 0.05, 0x8a8a86), box(4.6, 5.1, 4.75, 0.9, 0.6, 0.45, 0xe4e4de), box(-1.9, 0.35, 5.1, 1.5, 0.08, 0.5, 0x8a6a48, WOOD), box(-2.5, 0.17, 5.1, 0.08, 0.35, 0.4, 0x6a5238, WOOD), box(-1.3, 0.17, 5.1, 0.08, 0.35, 0.4, 0x6a5238, WOOD));
    const pot = new T.CylinderGeometry(0.34, 0.2, 0.6, 10); [[1.7, 5.2], [2.4, 5.0], [9.9, 3.9]].forEach((p) => L.push([pot, p[0], 0.3, p[1], 1, 1, 1, 0xa86444, 0, PLAIN])); for (let i = 0; i < 9; i++) L.push(box(10.4 + (i % 3) * 0.42, 0.1 + Math.floor(i / 3) * 0.2, -0.6, 0.4, 0.19, 0.9, 0xb4aa98, CONCRETE)); return K.merge(L);
  };
  K.flat2Near = () => {
    const L = [], IV = 0xe8e0cc; F2_W.forEach((w, i) => dress(L, w, IV, w[1] > 3 && i % 3 === 1 ? 0x5c6e74 : 0, w[1] < 3)); for (let i = 0; i <= 38; i++) L.push(box(-3.7 + i * 0.195, 5.5, 7.4, 0.03, 1, 0.03, 0x3a3a3a)); [-3.72, 3.72].forEach((x) => { for (let i = 0; i < 7; i++) L.push(box(x, 5.5, 6.2 + i * 0.2, 0.03, 1, 0.03, 0x3a3a3a)); L.push(box(x, 6.02, 6.7, 0.06, 0.06, 1.45, 0x3a3a3a)); }); L.push(box(0, 6.02, 7.4, 7.5, 0.06, 0.06, 0x3a3a3a));
    [-0.88, 0.88].forEach((x) => L.push(box(x, 1.55, 6.06, 0.16, 3.1, 0.2, IV, BLOCK))); L.push(box(0, 3.1, 6.08, 2.1, 0.24, 0.26, IV, BLOCK), box(0, 0.12, 6.7, 2.6, 0.3, 1.2, 0xb8a888, BLOCK)); [[4.9, 5.7, 6.2, 0], [-6.2, 8.8, 2, S], [6.2, 5.9, 0, S]].forEach((a) => L.push(box(a[0], a[1], a[2], 0.9, 0.6, 0.42, 0xe4e4de, PLAIN, a[3]), box(a[0], a[1] - 0.36, a[2], 0.9, 0.05, 0.5, 0x5a5a5a, PLAIN, a[3])));
    roofKit(L, 9.65, 4.2, -1.5); L.push([DRUM, 2, 9.9, 3, 2.1, 0.5, 1.0, 0x9a9a94, 0, CONCRETE], box(5.5, 5, 6.06, 0.06, 9.6, 0.06, 0x8a8a86), box(-5.4, 5, 6.06, 0.08, 9.6, 0.08, 0xc8c4b8)); return K.merge(L);
  };

  // ---------- a Bedouin tent: long, low, open to the front, black goat hair on two rows of poles
  const CLOTH = 18, FILM = 19;
  const TZ = [[-3.4, 0], [-3.1, 1.25], [-0.2, 2.5], [2.6, 1.95], [3.3, 1.75]]; // from the back wall over the ridge to the front edge: depth, height
  const tentY = (x, y, j) => y - (j === 0 ? 0 : 0.16) * (1 - Math.pow(Math.cos(x * Math.PI / 3), 2)) - (Math.abs(x) > 5 ? 0.35 * (j ? 1 : 0) : 0); // sags between the poles at -3, 0 and 3
  K.tent = (low) => {
    const n = low ? 3 : 12, X = Array.from({ length: n + 1 }, (_, i) => -5.6 + 11.2 * i / n), F = [], p = (x, j) => [x, tentY(x, TZ[j][1], j), TZ[j][0]];
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const c = [p(X[i], j), p(X[i + 1], j), p(X[i + 1], j + 1), p(X[i], j + 1)], o = [0, j ? 1 : 0.2, j < 2 ? -1 : 0.3]; F.push([c, o]); if (!low) F.push([c.map((q) => [q[0], q[1] - 0.03, q[2]]), o.map((q) => -q)]); }
    [-1, 1].forEach((k) => { for (let j = 1; j < 3; j++) { const x = k * 5.6, a = p(x, j), b = p(x, j + 1), c = [[x + k * 0.35, 0, a[2]], [x + k * 0.35, 0, b[2]], b, a]; F.push([c, [k, 0.1, 0]]); if (!low) F.push([c.map((q) => [q[0] - k * 0.03, q[1], q[2]]), [-k, -0.1, 0]]); } });
    return K.merge([at(faces(F), 0, 0, 0, W, CLOTH)]);
  };
  K.tentNear = () => {
    const L = [], WD = 0x8a7252, r = G.rng(3); [-5.4, -3, 0, 3, 5.4].forEach((x) => { [[2, 0], [3, 0], [1, 0]].forEach((q) => { const j = q[0], z = TZ[j][0] + (j === 3 ? 0.3 : j === 1 ? 0.1 : 0), h = tentY(x, TZ[j][1], j) + (j === 2 ? 0.18 : 0); L.push(box(x, h / 2, z, 0.09, h, 0.09, WD, WOOD)); });
      [[TZ[4][0], 1.75, 6.4], [TZ[1][0], 1.25, -6.2]].forEach((q) => { const a = [x, tentY(x, q[1], 1), q[0]], d = [x * 1.12 - a[0], 0.05 - a[1], q[2] - a[2]], l = Math.hypot(...d), g = new T.BoxGeometry(0.025, 0.025, l); g.lookAt(new T.Vector3(...d)); g.translate(a[0] + d[0] / 2, a[1] + d[1] / 2, a[2] + d[2] / 2); L.push(at(g, 0, 0, 0, 0xb0a488, PLAIN), box(x * 1.12, 0.12, q[2], 0.05, 0.35, 0.05, WD, WOOD)); }); });
    [[-3.4, 0.4, 0x8a2f26], [0.2, 0.6, 0x2f3d5a], [3.5, 0.3, 0x7a3a22]].forEach((q) => { L.push(box(q[0], 0.08, q[1], 3.2, 0.06, 4.0, q[2], CLOTH), box(q[0], 0.085, q[1], 2.5, 0.06, 3.3, 0xc8ac78, CLOTH), box(q[0], 0.09, q[1], 2.2, 0.06, 3.0, q[2], CLOTH)); }); for (let i = 0; i < 8; i++) L.push(box(-4.7 + i * 1.32, 0.3, -2.6, 1.1, 0.42, 0.5, [0x9a3a2a, 0xc0903a, 0x3a4c6a][i % 3], CLOTH));
    for (let i = 0; i < 9; i++) { const a = i * 0.698; L.push([G.rockShape(3 + i, 0), 1.2 + Math.cos(a) * 0.62, 0.1, 7.6 + Math.sin(a) * 0.62, 0.19, 0.15, 0.17, 0x8c7c6a, a, PLAIN]); } L.push([DRUM, 1.2, 0.03, 7.6, 0.5, 0.08, 0.5, 0x1c1916, 0, PLAIN], [DRUM, 1.2, 0.38, 7.6, 0.17, 0.26, 0.17, 0x3a3836, 0, PLAIN]); for (let i = 0; i < 4; i++) L.push([DRUM_L, 1.2, 0.13, 7.6, 0.45, 0.05, 0.05, 0x3a2a1c, i * 0.8, WOOD]);
    [[-7.4, 2.2, 0x3c5a7a], [-7.5, 3.0, 0x4a6a4c], [-7.3, 3.8, 0x3c5a7a]].forEach((q) => L.push([DRUM, q[0], 0.45, q[1], 0.3, 0.9, 0.3, q[2], 0, PLAIN])); for (let i = 0; i < 5; i++) L.push(box(7.2 + (i % 2) * 0.62, 0.22 + (i >> 1) * 0.42, -1 + (i % 3) * 0.3, 0.55, 0.4, 0.9, 0xb8a070, STRAW)); return K.merge(L);
  };

  // ---------- a plastic greenhouse, 44 m long
  const HOOP = Array.from({ length: 11 }, (_, i) => { const a = Math.PI * i / 10; return [4 * Math.cos(a), 3 * Math.sin(a)]; });
  K.green = (low) => {
    const F = [], n = HOOP.length - 1, st = low ? 2 : 1, g = []; for (let i = 0; i < n; i += st) { const a = HOOP[i], b = HOOP[Math.min(n, i + st)]; F.push([[[a[0], a[1], 22], [b[0], b[1], 22], [b[0], b[1], -22], [a[0], a[1], -22]], [a[0] + b[0], a[1] + b[1], 0]]); }
    [-1, 1].forEach((k) => F.push([HOOP.map((q) => [q[0], q[1], 22 * k]), [0, 0, k]])); return K.merge([at(faces(F), 0, 0, 0, W, FILM)]);
  };
  K.greenNear = () => {
    const L = [], ST = 0x8c9494; { const F = []; for (let z = -22; z <= 22; z += 4) for (let i = 0; i < 10; i++) { const a = HOOP[i], b = HOOP[i + 1], p = (h, d) => [h[0] * 1.012, h[1] * 1.016, z + d]; F.push([[p(a, 0.035), p(b, 0.035), p(b, -0.035), p(a, -0.035)], [a[0] + b[0], a[1] + b[1], 0]]); } L.push(at(faces(F), 0, 0, 0, ST, PLAIN)); }
    [-1, 1].forEach((k) => { L.push(box(k * 4.03, 0.16, 0, 0.08, 0.34, 44.2, 0x8a7a62, WOOD), [new T.CylinderGeometry(0.09, 0.09, 43.6, 6).rotateX(S), k * 3.86, 0.95, 0, 1, 1, 1, 0xdfe4de, 0, PLAIN]); const z = 22.05 * k; [-0.95, 0.95].forEach((x) => L.push(box(x, 1.1, z, 0.08, 2.2, 0.08, ST))); L.push(box(0, 2.2, z, 2, 0.08, 0.08, ST), box(0, 1.1, z, 0.05, 2.2, 0.06, ST), box(0, 1.1, z, 1.9, 0.05, 0.06, ST), box(-2.3, 0.9, z, 0.05, 1.7, 0.05, ST), box(2.3, 0.9, z, 0.05, 1.7, 0.05, ST)); });
    for (let i = 0; i < 7; i++) L.push(box(2.6 + (i % 2) * 0.62, 0.17 + (i >> 1) * 0.31, 23.4, 0.56, 0.28, 0.4, [0x3a5c8c, 0x8c3a2e, 0x4a7a4a][i % 3], PLAIN)); L.push([DRUM, -2.9, 0.75, 23.6, 0.65, 1.5, 0.65, 0x2c2e30, 0, PLAIN], box(-1.3, 0.06, 23.3, 3.2, 0.06, 0.06, 0x202224)); return K.merge(L);
  };

  // ---------- desert stone
  // a lump, wider than high; `n` the fineness. Stones lie round the foot of the fine one.
  function lumps(list, n, grit) { const L = list.map((q, i) => [G.rockShape(q[0], n > 1 || !i ? n : 0), q[1], q[2], q[3], q[4], q[5], q[6], W, q[7] || 0, ROCK]); if (grit) { const r = G.rng(grit), s = [5, 11].map((k) => G.rockShape(k, 0)); for (let i = 0; i < 13; i++) { const a = r() * 6.283, d = 0.95 + r() * 0.75, z = 0.05 + 0.11 * r() * r(); L.push([s[i & 1], Math.cos(a) * d, 0.17, Math.sin(a) * d * 0.95, z, z * 0.8, z * 1.2, 0xe8e0d8, r() * 6, ROCK]); } } return K.merge(L, true); }
  const STONES = { rock: [[4, 0, 0.32, 0, 1.12, 0.78, 1.0]], rock2: [[13, -0.12, 0.3, 0, 1.05, 0.74, 0.86], [27, 0.62, 0.16, 0.42, 0.52, 0.42, 0.5, 1]], boulder: [[31, 0, 0.32, 0, 1.0, 0.62, 0.9], [8, -0.2, 0.7, 0.1, 0.62, 0.42, 0.6, 0.8], [17, 0.78, 0.16, 0.4, 0.5, 0.34, 0.46, 2], [22, -0.75, 0.14, -0.5, 0.46, 0.3, 0.5, 3], [40, 0.5, 0.14, -0.66, 0.36, 0.28, 0.36, 4]] };
  K.stone = (key, fine) => lumps(STONES[key], fine ? (key === 'boulder' ? 5 : 4) : 1, fine ? 7 : 0);
  // a table mountain: scree, a cliff cut by gullies, a ledge, a second cliff, a flat top
  K.mesa = (seed, low) => {
    const P = [[-0.12, 1.56, 0], [0.0, 1.44, 0.2], [0.10, 1.27, 0.3], [0.20, 1.12, 0.4], [0.29, 1.0, 0.7], [0.33, 0.93, 1], [0.46, 0.90, 1], [0.60, 0.87, 1], [0.63, 0.82, 0.8], [0.67, 0.72, 0.6], [0.70, 0.66, 1], [0.84, 0.63, 1], [0.96, 0.60, 1], [1.0, 0.55, 0.6], [1.02, 0.3, 0.3]], N = low ? 26 : 56, r = G.rng(seed), f = Array.from({ length: 8 }, () => r() * 6.283), pos = [], pt = [];
    if (low) [13, 11, 6, 3, 2].forEach((i) => P.splice(i, 1));
    const TOP = low ? 5 : 8, gully = (a, j) => { let g = 0; [[7, 0.055], [13, 0.045], [23, 0.03]].forEach((q, i) => { g -= q[1] * Math.pow(1 - Math.abs(Math.sin(a * q[0] / 2 + f[i] + 0.5 * Math.sin(a * 3 + f[i + 3]))), 3); }); return g; };
    P.forEach((p, j) => { const row = []; for (let i = 0; i < N; i++) { const a = i / N * 6.28319, big = 1 + 0.15 * Math.sin(a * 2 + f[6]) + 0.09 * Math.sin(a * 3 + f[7]) + 0.05 * Math.sin(a * 5 + f[5]), up = j > TOP ? 0.93 + 0.13 * Math.sin(a + f[3]) + 0.06 * Math.sin(a * 4 + f[4]) : 1, R = p[1] * big * up * (1 + gully(a, j) * p[2] * 2.6 + (r() - 0.5) * 0.03), y = p[0] + (j > 1 && p[0] < 1.01 ? (r() - 0.5) * 0.018 + (0.045 * Math.sin(a * 2 + f[2]) + 0.03 * Math.sin(a * 5 + f[1])) * (p[0] < 0.8 ? 1 : 0.4) : 0); row.push([Math.cos(a) * R, y, Math.sin(a) * R]); } pt.push(row); });
    for (let j = 0; j < pt.length - 1; j++) for (let i = 0; i < N; i++) { const k = (i + 1) % N, a = pt[j][i], b = pt[j][k], c = pt[j + 1][k], d = pt[j + 1][i]; if ((i + j) & 1) pos.push(...a, ...c, ...b, ...a, ...d, ...c); else pos.push(...a, ...d, ...b, ...b, ...d, ...c); } const top = pt[pt.length - 1]; for (let i = 0; i < N; i++) pos.push(0, 1.03, 0, ...top[(i + 1) % N], ...top[i]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const L = [[g, 0, 0, 0, 1, 1, 1, W, 0, STRATA]]; for (let i = 0; i < 12; i++) { const a = r() * 6.283, d = 1.2 + r() * 0.4, s = 0.03 + 0.06 * r() * r(); if (!low) L.push([G.rockShape(3 + i, 1), Math.cos(a) * d, 0.05, Math.sin(a) * d, s, s * 1.1, s, 0xe4d8cc, a, STRATA]); } return K.merge(L, true);
  };

  // ---------- the surface
  // which: 'far' (whole shapes; the coarse rocks give way close by), 'near' (parts shown close by only), 'yard' (trodden earth with a ragged edge)
  K.material = (which) => {
    const m = new T.MeshLambertMaterial({ vertexColors: true }), S0 = G.WX.S0;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, G.Terrain.U, G.Photo.U);
      const V = 'varying vec3 vCw; varying vec3 vCo; varying vec3 vCn; varying vec2 vCu; varying vec3 vCt; varying vec3 vCq; flat varying vec2 vCr; flat varying float vCk; flat varying float vCh; varying float vCy;';
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float kd; ' + V)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vCk = kd; { vec3 o = instanceMatrix[3].xyz, s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); float away = distance(cameraPosition, o);
          ${which === 'near' ? `transformed *= kd > 5.5 && kd < 6.5 ? 1.0 - step(${STONE.toFixed(1)}, away) : smoothstep(${NEAR.toFixed(1)}, ${(NEAR - 50).toFixed(1)}, away);` : which === 'far' ? `if (kd > 5.5 && kd < 6.5) transformed *= step(${STONE.toFixed(1)}, away);` : ''}
          vCo = position * s; vCn = normal; vCq = mat3(instanceMatrix) * (normal / (s * s)); vCr = instanceMatrix[0].xz / s.x; vec3 t = abs(normal.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(normal.z, 0.0, -normal.x)), b = cross(normal, t); vCu = vec2(dot(vCo, t), dot(vCo, b)); vCt = normalMatrix * (mat3(instanceMatrix) * t);
          vCw = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vCy = vCw.y - o.y; vCh = fract(sin(dot(floor(o.xz), vec2(12.9898, 78.233))) * 43758.5453); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${V} vec3 cGlow = vec3(0.0), cWn; uniform sampler2D tDet; uniform float uCloudT;\n${G.Photo.PARS}\n${G.Terrain.CLOUDS}
          float cH(float n){ return fract(sin(n * 91.345) * 47453.5453); }
          /* a groove at every whole number of x, faded once it is finer than a dot; y: how far across the board */
          vec2 cGap(float x, float w){ float f = fract(x), a = fwidth(x); return vec2((1.0 - smoothstep(w, w + a + 0.02, min(f, 1.0 - f))) * (1.0 - smoothstep(0.25, 0.7, a)), f); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 c = diffuseColor.rgb, geoN = normalize(vCn); float dst = distance(vCw, cameraPosition), k = uPh * smoothstep(2600.0, 500.0, dst), fine = smoothstep(420.0, 90.0, dst); vec2 q = vCu, bmp = vec2(0.0); int kd = int(vCk + 0.5); bool turned = false;
          float n1 = texture2D(tDet, vCw.xz * 0.013 + vCw.y * 0.021).r, n2 = texture2D(tDet, vec2(q.x * 0.31, q.y * 0.027) + vCh).r;
          ${which === 'yard' ? `{ float e = length((vCo.xz - vec2(1.0, 2.0)) / vec2(24.0, 21.0)); vec4 s = phG(3.0, vCw.xz / 7.0), s2 = phG(4.0, vCw.zx / 19.0); float ed = e + 0.75 * (n1 - 0.5) + 0.07 * s.z + 0.16 * s2.z; if (ed > 0.90 - 0.55 * smoothstep(2500.0, 6500.0, dst)) discard; c = phTint(c, s, k); c = phTint(c, s2, k * 0.6); float tr = abs(abs(vCo.x + 1.5 * sin(vCo.z * 0.12)) - 1.0); c *= 1.0 - 0.22 * smoothstep(0.45, 0.1, tr) * fine; c *= 0.82 + 0.3 * n1; }` : `
          if (kd == 1) { vec4 s = phW(0.0, q / 3.4); c = phTint(c, s, k * 0.6); bmp = s.xy * 0.5; float wet = smoothstep(1.5, 0.1, vCo.y + n1 * 0.8 - 0.4), run = smoothstep(0.45, 0.75, n2); c *= 1.0 - 0.24 * wet - 0.10 * run; c = mix(c, c * vec3(0.92, 0.84, 0.70), 0.4 * smoothstep(0.4, 0.7, n1)); }
          else if (kd == 2 || kd == 7) { float w = kd == 2 ? 0.26 : 0.17, x = q.x / w, id = floor(x) + floor(vCh * 50.0); vec2 g = cGap(x, 0.022); float grain = texture2D(tDet, vec2(q.x * 1.7 + cH(id), q.y * 0.045 + cH(id + 7.0))).r - 0.5, worn = texture2D(tDet, vec2(id * 0.137, q.y * 0.02)).r;
            c *= mix(1.0, 0.80 + 0.40 * cH(id), fine * 0.8 + 0.2) * (1.0 + 0.7 * grain * fine); c = mix(c, vec3(0.20, 0.185, 0.165), (kd == 2 ? 0.55 : 0.25) * smoothstep(0.42, 0.72, worn + 0.10 * grain)); c *= 1.0 - 0.30 * smoothstep(1.3, 0.1, vCo.y) * float(kd == 2); c *= 1.0 - 0.62 * g.x; bmp.x = g.x * (g.y < 0.5 ? 0.6 : -0.6); }
          else if (kd == 3) { vec4 s = phW(4.0, q / 3.0); c = phTint(c, s, k); bmp = s.xy * 0.7; c *= 0.80 + 0.45 * n1; c = mix(c, vec3(0.115, 0.125, 0.07), 0.45 * smoothstep(0.52, 0.78, n1 + 0.1 * s.z)); }
          else if (kd == 4) { float x = q.x / 0.32; float f = 1.0 - smoothstep(0.2, 0.6, fwidth(x)); bmp.x = 0.55 * sin(x * 6.2832) * f; c *= 1.0 - 0.10 * f * cos(x * 6.2832); vec2 g = cGap(q.x / 1.28, 0.012), h = cGap(q.y / 2.3, 0.008); c *= (1.0 - 0.4 * max(g.x, h.x)) * (0.86 + 0.24 * cH(floor(q.x / 1.28) + 13.0 * floor(q.y / 2.3))); float ru = smoothstep(0.50, 0.70, n2 * 0.6 + n1 * 0.45 + 0.12 * vCh); c = mix(c, vec3(0.21, 0.085, 0.035) * (0.6 + 0.8 * n2), 0.75 * ru); }
          else if (kd == 5) { vec3 wn = normalize(vCq), rd = reflect(normalize(vCw - cameraPosition), wn); float fr = 0.06 + 0.7 * pow(1.0 - abs(dot(normalize(vCw - cameraPosition), wn)), 3.0); c = c * 0.45 + vec3(0.05, 0.045, 0.04) * smoothstep(0.35, 0.6, fract(q.x * 0.31 + vCh * 3.0)); cGlow = uWx[${S0 + 3}].rgb * mix(vec3(0.05, 0.05, 0.04), vec3(0.30, 0.42, 0.62), smoothstep(-0.1, 0.35, rd.y)) * fr * 1.6;
            float id = cH(floor(vCo.y / 3.6) + 5.0 * floor(vCo.x / 3.0) + 17.0 * floor(vCo.z / 3.0) + vCh * 61.0); cGlow += uWx[${S0}].y * step(0.5, id) * vec3(1.0, 0.62, 0.28) * (0.35 + 0.6 * id); }
          else if (kd == 8) { vec2 u = abs(vCn.y) > 0.9 ? q : vec2(atan(vCn.z, vCn.x) * 2.6, vCo.y); float y = u.y / 0.30, f = 1.0 - smoothstep(0.2, 0.6, fwidth(y)); bmp.y = 0.30 * sin(y * 6.2832) * f; vec2 g = cGap(u.y / 1.8, 0.012), h = cGap(u.x / 2.04 + 0.5 * mod(floor(u.y / 1.8), 2.0), 0.010); if (fwidth(u.x) > 1.0) h.x = 0.0; float st = texture2D(tDet, vec2(u.x * 0.23, u.y * 0.012) + vCh).r; c *= (1.0 - 0.22 * max(g.x, h.x)) * (0.90 + 0.18 * n1) * (0.92 + 0.14 * cH(floor(u.y / 1.8) + 7.0 * floor(u.x / 2.04 + 0.5 * mod(floor(u.y / 1.8), 2.0)))); c = mix(c, vec3(0.20, 0.12, 0.07), 0.30 * smoothstep(0.56, 0.80, st)); c *= 1.0 - 0.3 * smoothstep(2.0, 0.2, vCo.y); }
          else if (kd == 10) { vec4 s = phW(3.0, q / 2.6); c = phTint(c, s, k); bmp = s.xy * 0.8; c *= 0.85 + 0.3 * n1; }
          else if (kd == 11) { vec4 s = phW(1.0, q / 1.7); c = phTint(c, s, k); bmp = s.xy * 0.6; }
          else if (kd == 13) { float a = texture2D(tDet, abs(vCn.x) > 0.8 ? vec2(length(vCo.yz) * 0.9, atan(vCo.z, vCo.y) * 0.1) : vec2(q.y * 0.9, q.x * 0.05)).r; c *= 0.55 + 0.9 * a; bmp.y = (a - 0.5) * 1.2 * fine; }
          else if (kd == 15) { float a = texture2D(tDet, vec2(q.x * 0.21, q.y * 1.9)).r * 0.5 + texture2D(tDet, vec2(q.x * 1.9, q.y * 0.21)).r * 0.5; c *= 1.0 + 0.9 * (a - 0.45) * fine; c *= 0.86 + 0.28 * n1; }
          else if (kd == 18) { float a = texture2D(tDet, vec2(q.x * 0.17, q.y * 2.1)).r, b = texture2D(tDet, vec2(q.x * 2.3, q.y * 0.23)).r; float w = q.y / 0.62, st = step(0.86, fract(w)) * step(0.4, cH(floor(w) + 3.0)); c *= 0.62 + 0.42 * a + 0.36 * b; c = mix(c, c * 2.6 + vec3(0.02, 0.016, 0.012), st * 0.55 * fine); c *= 0.80 + 0.35 * n1; }
          else if (kd == 19) { /* milky film: hoops show through, dust below, leaves behind it */ float y = vCo.y, h = 0.5 - abs(fract(vCo.z / 2.0) - 0.5); float hp = (1.0 - smoothstep(0.015, 0.06 + fwidth(vCo.z) * 0.5, h)) * (1.0 - smoothstep(0.4, 1.5, fwidth(vCo.z))); float a = texture2D(tDet, vec2(vCo.z * 0.085, y * 0.31) + vCh).r, lf = texture2D(tDet, vec2(vCo.z * 0.6, y * 0.8 + vCh)).r;
            c *= 0.80 + 0.22 * a; c = mix(c, vec3(0.16, 0.22, 0.09) * (0.5 + lf), 0.42 * smoothstep(1.9, 0.5, y + 0.8 * lf - 0.4)); c = mix(c, c * vec3(0.80, 0.70, 0.55), 0.7 * smoothstep(0.9, 0.0, y + 0.5 * a)); c *= 1.0 - 0.22 * hp; bmp.x = 0.22 * (a - 0.5) + 0.10 * sin(vCo.z * 3.1416); vec3 rd = reflect(normalize(vCw - cameraPosition), normalize(vCq)); cGlow = uWx[${S0 + 3}].rgb * vec3(0.10, 0.12, 0.15) * smoothstep(0.1, 0.7, rd.y) + diffuseColor.rgb * uWx[${S0 + 3}].rgb * 0.05; }
          else if (kd == 14) { vec4 s = phW(2.0, q / 3.0); c = phTint(c, s, k); bmp = s.xy * 0.4; c *= 0.85 + 0.3 * n1; }
          else if (kd == 6 || kd == 12) { turned = true; vec3 wn = normalize(cross(dFdx(vCo), dFdy(vCo))); /* from the stone's own measure: far from the middle of the map places in the world come in steps, which shows as threads */ wn = vec3(vCr.x * wn.x - vCr.y * wn.z, wn.y, vCr.y * wn.x + vCr.x * wn.z); if (dot(wn, cameraPosition - vCw) < 0.0) wn = -wn; vec3 an = abs(wn); bool up = an.y > max(an.x, an.z); vec2 u = up ? vCw.xz : an.x > an.z ? vCw.zy : vCw.xy;
            float z = kd == 6 ? 1.0 : 3.6, kk = uPh * smoothstep(kd == 6 ? 2200.0 : 14000.0, kd == 6 ? 500.0 : 3000.0, dst); vec4 s1 = phG(0.0, u / (9.0 * z)), s2 = phG(1.0, u.yx / (3.1 * z)); 
            float lay = vCw.y * (kd == 6 ? 1.3 : 0.16) + 1.6 * n1 + 0.5 * s1.z; float bed = texture2D(tDet, vec2(lay * 0.09, 0.37 + vCh * 0.2)).r; c *= 0.74 + 0.52 * bed; if (kd == 12) c = mix(c, c * vec3(1.02, 0.72, 0.55), 0.8 * smoothstep(0.35, 0.65, texture2D(tDet, vec2(lay * 0.031, 0.81)).r)); else c = mix(c, c * vec3(0.96, 0.84, 0.73), smoothstep(0.35, 0.7, n1));
            c *= kd == 6 ? 1.30 : 1.18; c = phTint(c, s1, kk * 0.72); c = phTint(c, s2, kk * 0.42); vec2 d = (s1.xy + s2.xy * 0.8) * 0.42 * kk; wn = normalize(wn + (up ? vec3(d.x, 0.0, d.y) : an.x > an.z ? vec3(0.0, d.y, d.x) : vec3(d.x, d.y, 0.0)));
            float sand = kd == 6 ? smoothstep(1.0, 0.15, vCy + 0.9 * (n1 - 0.5) + 0.5 * s1.z) * 0.85 + 0.55 * smoothstep(0.80, 0.97, wn.y) * smoothstep(0.42, 0.62, n1) : smoothstep(0.42, 0.66, wn.y) * 0.85; vec4 s3 = kd == 6 ? phG(4.0, vCw.xz / 6.0) : phG(3.0, vCw.xz / 15.0); c = mix(c, phTint(kd == 6 ? vec3(0.46, 0.345, 0.225) : vec3(0.42, 0.265, 0.155), s3, kk), min(sand, 0.95)); c *= 0.80 + 0.20 * smoothstep(-0.4, 0.4, wn.y); cWn = wn; }`}
          diffuseColor.rgb = c;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n if (turned) normal = normalize((viewMatrix * vec4(cWn, 0.0)).xyz); else { vec3 t = normalize(vCt), b = cross(normal, t); normal = normalize(normal + (t * bmp.x + b * bmp.y) * fine); cWn = inverseTransformDirection(normal, viewMatrix); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cGlow;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= cloudShade(vCw.xz); reflectedLight.indirectDiffuse += diffuseColor.rgb * uWx[${S0 + 3}].rgb * (0.38 + 0.62 * gWx) * mix(vec3(0.13, 0.125, 0.10), vec3(0.17, 0.25, 0.38), cWn.y * 0.5 + 0.5);`);
    };
    G.sunShadow(m); const base = m.onBeforeCompile; m.onBeforeCompile = function (sh, R) { base.call(this, sh, R); sh.fragmentShader = sh.fragmentShader.replace('fsh = sunFar()', 'fsh = vCk > 5.5 && vCk < 6.5 ? 1.0 : sunFar()'); }; // the coarse and the fine copy of a rock would shade each other in patches
    m.customProgramCacheKey = () => 'country|' + which; if (which === 'yard') { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; G.holed(m); } return m;
  };

  // ---------- the same colours without any detail: whole squares of country far away, pylons, masts, and the groves
  K.cheap = (leaf) => {
    const m = new T.MeshLambertMaterial({ vertexColors: true, side: leaf ? T.DoubleSide : T.FrontSide }), S0 = G.WX.S0, Q = G.Grove;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, G.Terrain.U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float kd; varying vec3 vCw; varying float vCk; varying float vUp;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vCk = kd; ${leaf ? `transformed *= step(kd < 16.5 ? ${Q.R.olive.toFixed(1)} : ${Q.R.palm.toFixed(1)}, distance(cameraPosition, instanceMatrix[3].xyz));` : ''} vCw = (instanceMatrix * vec4(transformed, 1.0)).xyz; vUp = normal.y;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCw; varying float vCk; varying float vUp; uniform sampler2D tDet; uniform float uCloudT;\n${G.Terrain.CLOUDS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${leaf ? 'float sp = texture2D(tDet, vCw.xz * 0.19 + vCw.y * 0.23).r; if (vCk < 16.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.225, 0.15), 0.6) * 1.25; diffuseColor.rgb *= (0.45 + 0.9 * sp) * (0.72 + 0.28 * vUp);'
    : `if (vCk > 11.5 && vCk < 12.5) { float bed = texture2D(tDet, vec2(vCw.y * 0.0144, 0.47)).r, red = smoothstep(0.35, 0.65, texture2D(tDet, vec2(vCw.y * 0.005, 0.81)).r); diffuseColor.rgb *= (0.87 + 0.61 * bed) * mix(vec3(1.0), vec3(1.02, 0.72, 0.55), 0.8 * red) * (0.8 + 0.2 * smoothstep(-0.4, 0.4, vUp)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.265, 0.155), 0.85 * smoothstep(0.42, 0.66, vUp)); } else if (vCk > 0.5) diffuseColor.rgb *= 0.90;`}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= cloudShade(vCw.xz); reflectedLight.indirectDiffuse += diffuseColor.rgb * uWx[${S0 + 3}].rgb * (0.38 + 0.62 * gWx) * mix(vec3(0.13, 0.125, 0.10), vec3(0.17, 0.25, 0.38), vUp * 0.5 + 0.5);`);
    };
    m.customProgramCacheKey = () => 'cheap|' + !!leaf; return m;
  };

  // ---------- watered fields of the desert: flat strips in rows, and circles drawn round by the arm that waters them
  K.crop = (ring) => {
    const m = new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), S0 = G.WX.S0;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, G.Terrain.U, G.Photo.U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCw; varying vec2 vCo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCo = position.xz * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)); vCw = (instanceMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCw; varying vec2 vCo; uniform sampler2D tDet; uniform float uCloudT;\n${G.Photo.PARS}\n${G.Terrain.CLOUDS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float x = ${ring ? 'length(vCo)' : 'vCo.x'}, a = fwidth(x), dst = distance(vCw, cameraPosition), n = texture2D(tDet, vCw.xz * 0.0045).r, n2 = texture2D(tDet, vCw.zx * 0.031).r, green = smoothstep(0.0, 0.05, diffuseColor.g - diffuseColor.r); float ly = mix(3.0, 2.0, step(0.5, green)); vec4 s = phG(ly, vCw.xz / 7.0), s2 = phG(ly, vec2(vCw.x * 0.8 - vCw.z * 0.6, vCw.x * 0.6 + vCw.z * 0.8) / 61.0); vec3 c = diffuseColor.rgb * (0.66 + 0.45 * n + 0.32 * n2);
          c = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 0.82) * 0.90; c = phTint(c, s, uPh * 0.8 * smoothstep(260.0, 60.0, dst)); c = phTint(c, s2, uPh * 0.55); float f = 1.0 - smoothstep(0.25, 0.8, a), row = 0.5 + 0.5 * sin(x * 6.2832 / 0.9); c *= mix(1.0, 0.72 + 0.42 * row, f * 0.8); float t = abs(fract(x / 24.0) - 0.5) * 24.0, w = max(a, 0.35); c = mix(c, vec3(0.235, 0.165, 0.105) * (0.7 + 0.6 * n2), 0.55 * smoothstep(w, 0.0, abs(t - 0.9)) * smoothstep(3.0, 0.8, a)); diffuseColor.rgb = c; }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= cloudShade(vCw.xz); reflectedLight.indirectDiffuse += diffuseColor.rgb * uWx[${S0 + 3}].rgb * (0.38 + 0.62 * gWx) * vec3(0.12, 0.16, 0.22);`);
    };
    G.sunShadow(m); m.customProgramCacheKey = () => 'crop|' + !!ring; return m;
  };

  // ---------- what is only drawn close by
  // sets: {geo, list: [[x, y, z, sx, sy, sz, turn, colour]], far}
  K.Near = class {
    constructor(scene) { this.scene = scene; this.mat = K.material('near'); this.sets = []; this.at = new T.Vector3(1e9, 0, 0); }
    add(make, list, far, max, stone) { if (!list || !list.length) return; const g = new Map(); list.forEach((q) => { const k = Math.floor(q[0] / 500) + ',' + Math.floor(q[2] / 500); let a = g.get(k); if (!a) g.set(k, a = []); a.push(q); }); this.sets.push({ make, g, far, max, stone, im: null }); }
    view(cam) {
      if (this.at.distanceToSquared(cam) < 625) return; this.at.copy(cam); const d = K.o || (K.o = new T.Object3D()), c = K.c || (K.c = new T.Color());
      this.sets.forEach((s) => {
        const L = [], R = s.far + 30; for (let i = Math.floor((cam.x - R) / 500); i <= Math.floor((cam.x + R) / 500); i++) for (let j = Math.floor((cam.z - R) / 500); j <= Math.floor((cam.z + R) / 500); j++) { const a = s.g.get(i + ',' + j); if (a) for (let n = 0; n < a.length; n++) { const q = a[n], e = Math.hypot(q[0] - cam.x, q[1] - cam.y, q[2] - cam.z); if (e < R) L.push([e, q]); } }
        if (!L.length) { if (s.im) s.im.visible = false; return; }
        if (!s.im) { const m = s.im = new T.InstancedMesh(s.make(), this.mat, s.max); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, c.set(W)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = !s.stone; m.castShadow = true; this.scene.add(m); }
        L.sort((a, b) => a[0] - b[0]); const m = s.im, n = Math.min(L.length, s.max); for (let i = 0; i < n; i++) { const q = L[i][1]; d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], q[4], q[5]); d.rotation.set(0, q[6], 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(q[7])); }
        m.count = n; m.visible = true; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      });
    }
  };
  K.NEAR = NEAR; K.STONE = STONE;
})();
