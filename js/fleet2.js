// Six famous shapes: F-117, F-14 and XB-70, Concorde, Airbus A380 and Boeing 747. Built with the kit in airframe.js, like the types in fleet.js.
// Three of them change shape in flight: the F-14 sweeps its wings, the XB-70 folds its wing tips down and Concorde lowers its nose (see `auto` and 'nose' in models.js).
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, K = G.AF, M = K.M, B = K.builders, { at, box, cyl, both, PL, skin, patch, duct, ctl, allMove, nozzle, canopy, mark, markBody, decal, paint, std } = K, { begin, insignia, TE, LE } = K.kit;
  const own = (c, r) => { const q = paint(c, r || 0.36); q.userData.noPaint = true; return q; };

  // ---------- flat facets. faces: polygons of points on the right-hand side; the left side is their mirror image
  function facets(faces, mat, lift) {
    const pos = [], uv = [], nor = [], n = new V3(), a = new V3(), b = new V3(), c = new V3(), mid = new V3();
    faces.forEach((f) => { mid.set(0, 0, 0); f.forEach((p) => mid.add(a.fromArray(p))); mid.multiplyScalar(1 / f.length);
      for (let i = 1; i < f.length - 1; i++) { a.fromArray(f[0]); b.fromArray(f[i]); c.fromArray(f[i + 1]); n.subVectors(b, a).cross(new V3().subVectors(c, a)).normalize(); let t = [a, b, c]; if (n.x * mid.x + n.y * (mid.y - 0.05) < 0) { n.negate(); t = [a, c, b]; }
        [1, -1].forEach((s) => (s > 0 ? t : [t[0], t[2], t[1]]).forEach((p) => { pos.push(s * (p.x + n.x * (lift || 0)), p.y + n.y * (lift || 0), p.z + n.z * (lift || 0)); nor.push(s * n.x, n.y, n.z); uv.push(s * p.x, p.z); })); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(pos.filter((q, i) => i % 3 === 0).map((q, i) => i)); g.userData.k = 'm'; return new T.Mesh(g, mat);
  }
  const inset = (f, k) => { const m = f.reduce((s, p) => s.map((v, i) => v + p[i] / f.length), [0, 0, 0]); return f.map((p) => p.map((v, i) => m[i] + (v - m[i]) * k)); };

  // ---------- pictures laid on the skin
  const pics = {};
  function pic(key, w, h, draw) {
    if (pics[key]) return pics[key]; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const q = new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.4, metalness: 0.05, side: T.DoubleSide }); q.userData.noPaint = q.userData.decal = true; return (pics[key] = q);
  }
  // on both sides of a body between the heights y0 and y1; also on the plain models that stand far away
  function onBody(m, body, z, y0, y1, len, mat) {
    const q = K.loft.sec(body.userData.loft.rows, z), A = (y) => { const up = y >= q[4], h = up ? q[2] - q[4] : q[4] - q[3]; return (up ? 1 : -1) * Math.asin(Math.pow(Math.min(1, Math.abs(y - q[4]) / h), (up ? q[5] : q[6]) / 2)) * 57.2958; }, a0 = A(y0), a1 = A(y1);
    [[a0, a1, true], [180 - a1, 180 - a0, false]].forEach((e) => { const p = patch(body, z - len / 2, z + len / 2, e[0], e[1], mat, { unit: true, fu: e[2], fv: !e[2], lift: 0.012, nz: K.full ? 24 : 6 }); p.renderOrder = 1; p.userData.noCast = p.userData.fpHide = true; m.add(p); });
  }
  // a row of cabin windows, len metres long, with gaps [from, to] (0..1) where doors and walls are
  const windows = (len, pitch, w, h, gaps) => pic('win' + [len, pitch, w, h, gaps], 4096, 64, (x, W, H) => { const k = W / len; for (let z = pitch; z < len - pitch / 2; z += pitch) { if (gaps.some((g) => z / len > g[0] && z / len < g[1])) continue; const p = z * k; x.fillStyle = 'rgba(120,128,136,0.75)'; x.beginPath(); x.roundRect(p - w * k * 0.72, H * 0.06, w * k * 1.44, H * 0.88, w * k * 0.6); x.fill(); x.fillStyle = '#141b22'; x.beginPath(); x.roundRect(p - w * k / 2, H * 0.18, w * k, H * 0.64, w * k * 0.45); x.fill(); } });
  const door = () => pic('door', 128, 256, (x, W, H) => { x.strokeStyle = 'rgba(56,64,72,0.85)'; x.lineWidth = 6; x.beginPath(); x.roundRect(8, 8, W - 16, H - 16, 20); x.stroke(); x.fillStyle = '#141b22'; x.beginPath(); x.roundRect(48, 62, 32, 46, 12); x.fill(); x.fillStyle = 'rgba(56,64,72,0.7)'; x.fillRect(20, 140, 34, 9); });
  const title = (txt, col, font) => pic('t' + txt + col, 2048, 256, (x, W, H) => { x.font = (font || 'bold') + ' 220px Arial, "Liberation Sans", sans-serif'; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, W / 2, H / 2 + 8, W - 20); });
  const skull = () => pic('skull', 256, 256, (x) => { // skull and crossed bones on the black fins
    x.fillStyle = '#f1f0ea'; x.strokeStyle = '#f1f0ea'; x.lineWidth = 17; x.lineCap = 'round'; [[30, 150, 226, 240], [226, 150, 30, 240]].forEach((l) => { x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); [[l[0], l[1]], [l[2], l[3]]].forEach((p) => [-9, 9].forEach((d) => { x.beginPath(); x.arc(p[0], p[1] + d, 13, 0, 7); x.fill(); })); });
    x.beginPath(); x.ellipse(128, 88, 66, 64, 0, 0, 7); x.fill(); x.beginPath(); x.roundRect(92, 122, 72, 54, 14); x.fill(); x.fillStyle = '#101113'; [100, 156].forEach((c) => { x.beginPath(); x.ellipse(c, 96, 19, 21, 0, 0, 7); x.fill(); }); x.beginPath(); x.moveTo(128, 112); x.lineTo(117, 134); x.lineTo(139, 134); x.fill(); for (let i = 0; i < 4; i++) x.fillRect(102 + i * 16, 150, 4, 24); });

  // ---------- F-117A: nothing but flat plates
  B.f117 = function (s) {
    const { m, core } = begin(), b = paint(0x34383d, 0.55), b2 = paint(0x2b2f34, 0.58), dk = own(0x0b0c0e, 0.8);
    const N = [0, -0.34, -10.05], C1 = [1.25, -0.24, -7.03], C2 = [2.6, -0.14, -3.77], W0 = [0, 0.4, -7.35], W1 = [0.66, 0.44, -6.35], A = [0, 1.5, -5.05], W2 = [1.0, 0.66, -4.25], R1 = [0, 1.42, -3.4], R2 = [0, 0.82, 3.0], R3 = [0, 0.32, 6.7], T1 = [1.35, 0.98, -2.5], T2 = [1.75, 0.68, 2.6], T3 = [1.95, 0.24, 6.1], E1 = [2.75, 0.14, -2.35], E2 = [3.0, 0.06, 3.3], E3 = [2.35, 0.0, 5.6];
    const G1 = [0, -0.78, -6.4], G2 = [1.25, -0.78, -4.0], G3 = [1.7, -0.74, 2.6], G4 = [0, -0.76, 2.9], L0 = [0, 0.02, 7.0], L1 = [2.0, -0.02, 6.35], low = (p) => [p[0], -0.24, p[2]];
    const win = [[W0, A, W1], [W1, A, W2]], intake = [W2, C2, E1, T1];
    core.add(facets([[N, W0, W1], [N, W1, C1], [C1, W1, W2], [C1, W2, C2], [W0, A, W1], [W1, A, W2], [A, R1, T1, W2], [R1, R2, T2, T1], [R2, R3, T3, T2], intake, [T1, E1, E2, T2], [T2, E2, E3, T3], [N, G1, C1], [C1, G1, G2], [C1, G2, C2], [C2, G2, G3, low(E2)], [C2, low(E2), E2, E1], [G1, G4, G3, G2], [G4, L0, L1, G3], [low(E2), G3, L1, E3], [E2, low(E2), E3]], b));
    const gl = new T.MeshPhysicalMaterial({ color: 0x4a3a1c, metalness: 0.75, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3, side: T.DoubleSide }); gl.userData.noPaint = true;
    core.add(facets([[[0.05, 0.52, -7.17], [0.05, 1.33, -5.42], [0.5, 0.53, -6.36]], inset(win[1], 0.76)], gl, 0.014)); core.add(facets([inset(win[1], 0.84)], dk, 0.007), facets([[[0.02, 0.47, -7.26], [0.02, 1.41, -5.26], [0.58, 0.49, -6.36]]], dk, 0.007));
    // the intakes are covered with grids, the exhausts are wide slots that look upwards
    m.add(facets([inset(intake, 0.72)], dk, 0.01)); if (K.full) { const q = inset(intake, 0.72), L = (a, c, t) => a.map((v, i) => v + (c[i] - v) * t), bar = (a, c) => both(m, K.limb(new V3(...a), new V3(...c), 0.011, b)); for (let i = 0; i <= 12; i++) bar(L(q[0], q[1], i / 12), L(q[3], q[2], i / 12)); for (let i = 0; i <= 7; i++) bar(L(q[0], q[3], i / 7), L(q[1], q[2], i / 7)); }
    m.add(facets([[[0.32, 0.3, 6.62], [1.9, 0.23, 6.1], [1.95, 0.0, 6.36], [0.32, 0.03, 6.94]]], dk, 0.004)); if (K.full) for (let i = 0; i <= 11; i++) { const x = 0.34 + i * 0.142; both(m, at(box(0.018, 0.26, 0.3, b2), x, 0.14, 6.84 - x * 0.3)); }
    const W = [[2.1, -4.98], [6.5, 5.64], [6.6, 6.0], [6.12, 7.6], [2.3, 4.1]], pl = PL(0, -0.1, 0); ctl(m, 1, W, 0.52, b, [{ e: 3, c: 0.95, taper: 0.25, segs: [[0.1, 0.5, 'elevon', 0.4], [0.53, 0.93, 'elevon', 0.4]] }], pl, true);
    m.add(facets([[[0, 0.62, 5.0], [0.34, 0.36, 6.0], [0.3, 0.2, 8.0], [0, 0.34, 8.7]], [[0.34, 0.36, 6.0], [0.3, 0.2, 8.0], [0, 0.0, 8.5], [0.2, 0.0, 6.4]]], b));                                                       // the ridge that carries the tail
    const Fp = [[5.7, 0.0], [8.5, 2.5], [10.0, 2.5], [9.0, 1.0], [7.9, 0.0]], fl = PL(0.16, 0.34, 0, -0.76); allMove(m, 0, Fp, 0.2, b2, 7.3, fl, true, 'rud', 0.4);
    [[-0.09, 0], [0.09, 0.05], [0.24, -0.04], [-0.24, -0.04]].forEach((q) => m.add(at(cyl(0.008, 0.018, 0.9, M.strut), q[0], -0.33 + q[1], -10.2 + Math.abs(q[0]) * 2.2)));                                          // four faceted air data probes
    if (K.full) { mark(m, 1, W, 0.52, pl, 4.2, 3.2, 0.8, 0.8, decal('usaf', null, '#4b5057'), 1, { left: true }); mark(m, 0, Fp, 0.2, fl, 1.5, 8.3, 0.36, 1.2, decal('text', 'HO', '#8a9097'), 1); mark(m, 0, Fp, 0.2, fl, 1.5, 8.3, 0.36, 1.2, decal('text', 'HO', '#8a9097'), 1, { left: true, flip: true }); }
    m.userData.engines = [[1.1, 0.12, 6.7], [-1.1, 0.12, 6.7]]; m.userData.flames = [];
    return { m, gear: { nz: -5.0, mz: 1.5, tr: 1.5, r: 0.4, main: 'fwd', nose: 'fwd' } };
  };

  // ---------- F-14D: two engines far apart under a flat back, and wings that sweep by themselves
  B.f14 = function (s) {
    const { m, core } = begin(), b = paint(0x9aa1a6, 0.46), b2 = paint(0x8b9298, 0.48), blk = K.radome(0x17181b, 0.42), rad = K.radome(0x2a2c2f, 0.45);
    const hull = skin([[-9.5, 0.02, -0.3, -0.35], [-9.1, 0.19, -0.1, -0.55], [-8.3, 0.4, 0.14, -0.74], [-7.2, 0.56, 0.34, -0.87], [-6.0, 0.64, 0.48, -0.94], [-4.6, 0.68, 0.62, -0.94], [-3.2, 0.7, 0.98, -0.88], [-1.5, 0.72, 1.06, -0.7], [1.0, 0.74, 0.92, -0.42], [4, 0.74, 0.62, -0.26], [7, 0.7, 0.36, -0.14], [8.7, 0.62, 0.2, -0.04], [9.2, 0.5, 0.13, 0.03]], b, { n: 2.3, seg: 44 }); core.add(hull); core.add(patch(hull, -9.48, -7.85, 0, 360, rad, { lift: 0.004, na: 36, nz: 14 })); m.add(at(cyl(0.01, 0.024, 0.7, M.strut), 0, -0.33, -9.8));
    core.add(skin([[-7.7, 0.03, -0.92, -1.0], [-7.4, 0.13, -0.84, -1.14], [-6.8, 0.15, -0.82, -1.16], [-6.4, 0.05, -0.9, -1.02]], b2, { x: 0, seg: 18 }));                                                          // the camera pod under the chin
    m.add(skin([[-3.6, 0.7, 0.5, 0.05, 0.25], [-1.5, 1.3, 0.56, -0.1, 0.22], [1.5, 1.5, 0.52, -0.16, 0.18], [5, 1.4, 0.38, -0.14, 0.1], [7.6, 1.0, 0.22, -0.08, 0.06], [9.0, 0.72, 0.12, -0.0, 0.05]], b, { n: 4, seg: 36 }));
    const nac = duct([[-3.9, 0.42, 0.38, -0.92, -0.27, 9, 8, 1.6], [-2.6, 0.5, 0.44, -1.04, -0.29, 8, 7, 1.58], [-0.5, 0.6, 0.44, -1.1, -0.31, 5, 5, 1.52], [2.5, 0.68, 0.42, -1.06, -0.32, 3.2, 3.2, 1.46], [5.2, 0.68, 0.38, -1.0, -0.31, 2.3, 2.3, 1.42], [7.35, 0.58, 0.28, -0.88, -0.3, 2, 2, 1.4]], b, { rake: [-0.5, 0.1, 1.2], depth: 2.4, open: 'a' }); both(m, nac); nozzle(m, 0.56, 0.45, 1.15, 1.4, -0.3, 7.9, true, 'f14');
    both(m, at(K.wing([[0.6, -5.0], [2.75, -1.35], [3.25, -0.2], [3.25, 3.1], [0.6, 3.4]], 0.62, b), 0, 0.27, 0));                                                                                                       // the fixed gloves
    const W = [[2.35, -0.98], [9.45, 1.62], [9.77, 1.95], [9.77, 2.8], [2.35, 2.78]], pl = PL(0, 0.27, 0);
    ctl(m, 1, W, 0.36, b, [{ e: 3, c: 0.72, taper: 0.35, segs: [[0.05, 0.5, 'flap', 0.55], [0.52, 0.93, 'flap', 0.55]] }, LE(0.34, [[0.14, 0.97, 'slat', 0.3]], 0.3)], pl, true, { plates: [[5.4, 1.35, 2.3, 0.5, 0.06, 0, 'spoilr'], [7.9, 1.65, 2.1, 0.42, 0.06, 0, 'spoilr']] });
    allMove(m, 1, [[1.98, 5.7], [4.95, 8.15], [4.95, 9.1], [4.3, 9.5], [1.98, 8.55]], 0.2, b, 7.5, PL(0, -0.12, 0), true, 'elev', 0.36);
    const Fp = [[4.4, 0], [6.95, 2.2], [8.4, 2.2], [8.05, 0]], fl = PL(1.44, 0.34, 0, -0.09); ctl(m, 0, Fp, 0.2, blk, [{ e: 2, c: 0.55, segs: [[0.12, 0.9, 'rud', 0.45]] }], fl, true); both(m, at(K.fin([[5.3, 0.1], [5.8, -0.42], [6.9, -0.42], [7.0, 0.1]], 0.09, b2), 1.72, -0.92, 0));
    canopy(core, hull, [[-7.45, 0.05, 0.38, 0.28], [-6.95, 0.3, 0.7, 0.32], [-6.2, 0.44, 1.12, 0.4], [-5.2, 0.48, 1.3, 0.48], [-4.2, 0.45, 1.27, 0.56], [-3.3, 0.3, 1.18, 0.72], [-2.6, 0.05, 1.06, 0.9]], [-6.5, -4.85]);
    if (K.full) { const h = at(K.blob(0.13, 0.145, 0.155, std(0xd8d9d6, 0.05, 0.35)), 0, 0.96, -4.15), t = at(K.blob(0.23, 0.26, 0.14, std(0x4c553d, 0, 0.95)), 0, 0.58, -4.1), q = at(box(0.42, 0.75, 0.1, M.seal), 0, 0.72, -3.88); [h, t, q].forEach((o) => { o.userData.fpHide = true; core.add(o); }); // the radar officer in the back seat
      insignia(m, 'usaf', { p: W, t: 0.36, pl, s: 6.6, z: 1.3, d: 1.1 }, null, '#555c63'); [1, -1].forEach((f) => { mark(m, 0, Fp, 0.2, fl, 1.2, 6.95, 1.2, 1.2, skull(), f); mark(m, 0, Fp, 0.2, fl, 1.2, 6.95, 1.2, 1.2, skull(), f, { left: true, flip: true }); });
      markBody(m, hull, -7.6, -8, 0.8, 34, decal('text', '200', '#2b3036')); markBody(m, nac.userData.out, 3.0, 8, 1.7, 26, decal('text', 'NAVY', '#2b3036')); }
    m.userData.engines = [[1.4, -0.3, 8.4], [-1.4, -0.3, 8.4]]; K.flames(m, m.userData.engines, 0.45, 6.4);
    return { m, swing: { x: 2.72, z: 0.85, out: 5.6, min: 20, max: 68, zero: 20, auto: [[0.55, 20], [0.75, 25], [0.9, 52], [1.05, 68]] }, gear: { nz: -5.3, mz: 1.6, tr: 2.45, rx: 1.75, r: 0.46, nr: 0.28, ntwin: true, main: 'fwd', nose: 'fwd' }, pylons: [[1.5, 1], [0.45, 0]] };
  };

  // ---------- XB-70A: a long neck over a huge delta, six engines side by side, wing tips that fold down for Mach 3
  B.xb70 = function (s) {
    const { m, core } = begin(), b = paint(0xf0f1f1, 0.36), b2 = paint(0xe2e4e5, 0.4), wy = -0.1;
    const hull = skin([[-28.3, 0.03, 0.28, 0.2], [-27.2, 0.32, 0.55, -0.1], [-25.4, 0.7, 0.95, -0.5], [-23.8, 0.95, 1.42, -0.75], [-22.2, 1.12, 1.95, -0.92], [-20.5, 1.22, 2.2, -1.0], [-16, 1.3, 2.22, -1.05], [-8, 1.36, 2.05, -1.05], [0, 1.42, 1.75, -0.95], [10, 1.5, 1.35, -0.75], [18, 1.3, 1.0, -0.4], [25, 0.7, 0.66, 0.0], [27.4, 0.2, 0.42, 0.15]], b, { n: 2.15, seg: 44 }); core.add(hull); m.add(at(cyl(0.02, 0.05, 1.6, M.strut), 0, 0.23, -28.9));
    m.userData.tipAt = new V3(16, wy, 26.4); m.userData.tipAft = new V3(16, wy, 27.0);
    const W = [[0.9, -7.0], [9.8, 12.56], [9.8, 27.0], [0.9, 27.0]], pl = PL(0, wy, 0), tip = K.wing([[9.8, 12.56], [16.0, 26.2], [16.0, 26.95], [9.8, 27.0]], 0.4, b);
    ctl(m, 1, W, 0.82, b, [{ e: 2, c: 2.2, segs: [[0.02, 0.26, 'elevon', 0.35], [0.28, 0.5, 'elevon', 0.35]] }], pl, true);
    [1, -1].forEach((side) => { const f = new T.Group(), pv = new T.Group(), w = tip.clone(); f.scale.x = side; pv.position.set(9.8, wy, 0); w.position.x = -9.8; pv.add(w); f.add(pv); m.add(f); if (K.full) K.regSurf(m, { kind: 'sweep', max: 1, pivot: pv, axis: new V3(0, 0, 1), sgn: -1, side }); });
    m.userData.swing = { min: 0, max: 65, zero: 0, fold: true, auto: [[0.95, 0], [1.05, 25], [1.35, 25], [1.5, 65]] };
    // the intake: a sharp splitter in front, then two square mouths that widen into the box with the engines
    m.add(skin([[-13.5, 0.03, -0.55, -0.7], [-10, 0.28, -0.5, -1.6], [-6.3, 0.42, -0.42, -2.36], [-3, 0.42, -0.4, -2.4]], b2, { n: 9, seg: 24 }));
    const nac = duct([[-6.6, 1.05, -0.42, -2.36, -1.4, 12, 12, 1.42], [-2, 1.42, -0.32, -2.5, -1.4, 12, 12, 1.66], [6, 1.95, -0.2, -2.55, -1.35, 10, 10, 2.05], [16, 2.35, -0.05, -2.25, -1.15, 9, 9, 2.36], [26.4, 2.4, 0.12, -1.72, -0.8, 9, 9, 2.4]], b2, { rake: [-0.5, 0, 2.4], depth: 4.5, wall: 0.07 }); both(m, nac);
    const eng = []; [0.86, 2.42, 3.98].forEach((x) => { nozzle(m, 0.72, 0.6, 1.4, x, -0.8, 27.05, true, 'xb70'); eng.push([x, -0.8, 27.8], [-x, -0.8, 27.8]); });
    allMove(m, 1, [[0.7, -20.4], [4.4, -17.4], [4.4, -15.8], [0.7, -14.2]], 0.34, b, -16.8, PL(0, 1.62, 0), true, 'canard', 0.22);
    const Fp = [[17.2, 0], [23.4, 4.7], [25.7, 4.7], [26.7, 0]], fl = PL(4.3, 0.1, 0); ctl(m, 0, Fp, 0.42, b, [{ e: 2, c: 1.8, segs: [[0.16, 0.96, 'rud', 0.35]] }], fl, true);
    K.panes(core, hull, [-26.5, -20.5], [{ f: [[0.05, 1.08], [0.52, 1.02], [0.44, 1.62], [0.05, 1.68]], r: 0.14 }, { f: [[0.6, 1.0], [0.88, 0.92], [0.76, 1.48], [0.52, 1.58]], r: 0.16 }, { s: [[-22.6, 1.0], [-21.75, 1.04], [-21.7, 1.5], [-22.1, 1.56]], r: 0.2 }], { seal: 0.035 });
    if (K.full) { insignia(m, 'usaf', { p: W, t: 0.82, pl, s: 7.4, z: 18, d: 2.6 }, null, '#26427e'); onBody(m, hull, -10.4, 0.75, 1.5, 6.4, title('U.S. AIR FORCE', '#24282d')); [1, -1].forEach((f) => { mark(m, 0, Fp, 0.42, fl, 2.5, 23.2, 0.7, 2.6, decal('text', '20001', '#24282d'), f); mark(m, 0, Fp, 0.42, fl, 2.5, 23.2, 0.7, 2.6, decal('text', '20001', '#24282d'), f, { left: true, flip: true }); }); }
    m.userData.engines = eng; K.flames(m, eng, 0.6, 11);
    return { m, gear: { nz: -10.5, mz: 4.6, tr: 3.3, r: 0.55, twin: true, main: 'aft', nose: 'aft', bogie: true } };
  };

  // ---------- parts that the airliners share
  function engine(m, x, y, z, r, mat, pyl) { // r: radius of the nacelle; pyl: [height, length] of the pylon, in the engine's own scale
    const g = at(new T.Group(), x, y, z), k = r / 1.2, nac = duct([[-2.3, 0.96, 0.96, -0.96, 0], [-2.0, 1.1, 1.1, -1.12, 0], [-0.8, 1.2, 1.2, -1.22, 0], [0.7, 1.1, 1.1, -1.1, 0], [1.4, 0.94, 0.94, -0.94, 0]], mat, { n: 2, depth: 0.8, fan: true, wall: 0.08, open: 'a' }); g.add(nac); g.scale.setScalar(k);
    g.add(patch(nac.userData.out, -2.29, -2.08, 0, 360, M.lip, { lift: 0.01, na: 40, nz: 3 })); K.hotEnd(g, 0, 0, 0, [0.35, 1.06, 1.39, 0.925], [[0.3, 0.74], [1.3, 0.64], [2.1, 0.47]], [[1.7, 0.27], [2.1, 0.23], [2.75, 0.02]]); g.add(K.fin([[-1.2, 1.05], [0.9, 1.1 + pyl[0]], [pyl[1], 1.0 + pyl[0]], [1.7, 0.6]], 0.34, mat)); both(m, g); return [[x, y, z + 2.2 * k], [-x, y, z + 2.2 * k]];
  }
  const fairings = (m, list, mat, k) => list.forEach((q) => both(m, at(skin([[-2.6, 0.04, 0.25, 0.08], [-1.0, 0.28, 0.32, -0.42], [1.4, 0.27, 0.26, -0.46], [3.0, 0.04, -0.04, -0.14]].map((r) => r.map((v) => v * k)), mat, { seg: 12 }), q[0], q[1], q[2])));

  // ---------- Concorde
  B.concorde = function (s) {
    const { m, core } = begin(), wh = paint(0xf3f4f5, 0.3), gr = paint(0xd5d9dc, 0.36), blue = own(0x14306e), Z = -25.3;
    const body = skin([[-30.8, 0.02, -0.62, -0.67], [-29.6, 0.26, -0.3, -0.95], [-27.8, 0.58, 0.1, -1.22], [-26.2, 0.86, 0.5, -1.4], [-24.8, 1.1, 0.98, -1.52], [-23.4, 1.28, 1.42, -1.6], [-21.8, 1.38, 1.6, -1.64], [-19, 1.44, 1.65, -1.65], [12, 1.44, 1.65, -1.62], [17, 1.36, 1.65, -1.36], [22, 1.05, 1.62, -0.7], [27, 0.55, 1.42, 0.2], [30.2, 0.14, 1.12, 0.78]], wh, { n: 2.05, seg: 44 });
    const main = K.clip(body, Z, 1), nose = K.clip(body, Z, -1), pv = at(new T.Group(), 0, -1.1, Z); main.userData.loft = body.userData.loft; core.add(main, pv); nose.position.set(0, 1.1, -Z); pv.add(nose); const pt = at(cyl(0.012, 0.03, 1.3, M.strut), 0, 0.455, -31.3 - Z); pv.add(pt);
    if (K.full) { K.regSurf(m, { kind: 'nose', max: 0.218, pivot: pv, axis: new V3(1, 0, 0), sgn: -1, side: 1 }); core.add(patch(body, Z - 0.02, Z + 0.03, 0, 360, M.seal, { lift: 0.004, na: 40, nz: 1 })); }
    const W = [[1.1, -14.2], [1.7, -10.6], [2.6, -6.4], [3.8, -2.4], [5.2, 0.9], [6.8, 3.9], [8.8, 7.6], [10.8, 11.8], [12.0, 14.8], [12.7, 17.4], [12.8, 18.4], [1.1, 18.8]], pl = PL(0, -0.95, 0);
    ctl(m, 1, W, 0.98, wh, [{ e: 10, c: 1.9, taper: 0.1, segs: [[0.09, 0.24, 'elevon', 0.35], [0.5, 0.71, 'elevon', 0.35], [0.73, 0.95, 'elevon', 0.35]] }], pl, true);
    const nac = duct([[5.2, 1.34, -1.12, -2.78, -1.95, 10, 10, 5.2], [8, 1.36, -1.02, -2.82, -1.95, 10, 10, 5.2], [14, 1.32, -0.96, -2.7, -1.9, 7, 7, 5.2], [18.3, 1.26, -1.05, -2.5, -1.8, 5, 5, 5.2]], gr, { rake: [-0.55, 0, 1.8], depth: 3, wall: 0.05 }); both(m, nac); both(m, at(box(0.12, 1.6, 3.2, gr), 5.2, -1.95, 7.3));
    const eng = []; [4.57, 5.83].forEach((x) => { nozzle(m, 0.6, 0.53, 1.2, x, -1.78, 18.8, true, 'concorde'); eng.push([x, -1.78, 19.4], [-x, -1.78, 19.4]); });
    const Fp = [[13.8, 1.45], [17.6, 2.4], [24.2, 7.2], [26.6, 7.2], [28.0, 1.35]], fl = PL(0, 0, 0); ctl(m, 0, Fp, 0.48, wh, [{ e: 3, c: 1.3, taper: 0.1, segs: [[0.1, 0.5, 'rud', 0.4], [0.52, 0.94, 'rud', 0.4]] }], fl, false);
    K.panes(core, body, [-25.2, -21.5], [{ f: [[0.05, 0.98], [0.5, 0.92], [0.42, 1.3], [0.05, 1.36]], r: 0.14 }, { f: [[0.58, 0.9], [0.86, 0.8], [0.74, 1.16], [0.5, 1.28]], r: 0.16 }, { s: [[-23.75, 0.72], [-23.1, 0.74], [-23.05, 1.06], [-23.55, 1.08]], r: 0.22 }, { s: [[-22.95, 0.74], [-22.4, 0.76], [-22.45, 1.02], [-22.9, 1.05]], r: 0.25 }], { seal: 0.028 });
    core.add(K.band(body, -21, 27.5, (z) => { const t = Math.max(0, (z - 12) / 15.5); return [-0.62 + t * 1.2, -0.5 + t * 1.26]; }, blue, { lift: 0.012, na: 3 }));
    onBody(m, body, -4.6, 0.18, 0.5, 32, windows(32, 0.5, 0.17, 0.26, [[0.27, 0.32], [0.62, 0.66]])); [-20.7, -3.0, 13.2].forEach((z) => onBody(m, body, z - (z < -20 ? 0.6 : 0), -0.55, 0.95, 0.8, door()));
    onBody(m, body, -14.5, 0.72, 1.3, 7.4, title('CONCORDE', '#14306e', 'italic bold'));
    if (K.full) [1, -1].forEach((q) => mark(m, 0, Fp, 0.48, fl, 4.35, 22.6, 5.7, 11.2, pic('concfin' + q, 1024, 512, (x, w, h) => { // three swept bands, cut to the outline of the fin
      const P = (z, y) => [q > 0 ? w * (1 - (z - 17) / 11.2) : w * (z - 17) / 11.2, h * (1 - (y - 1.5) / 5.7)], path = (l) => { x.beginPath(); l.forEach((p) => x.lineTo(...P(p[0], p[1]))); x.closePath(); }; path([[17.2, 2.3], [24.14, 7.14], [26.56, 7.14], [27.9, 1.5], [17, 1.5]]); x.clip();
      [['#14306e', 20.8, 24.0], ['#c22a30', 24.5, 25.6]].forEach((e) => { x.fillStyle = e[0]; path([[e[1] - 1.9, 1.5], [e[2] - 1.9, 1.5], [e[2] + 1.4, 7.2], [e[1] + 1.4, 7.2]]); x.fill(); }); }), q, { n: 32, lift: 0.02 }));
    m.userData.engines = eng; K.flames(m, eng, 0.5, 8);
    return { m, gear: { nz: -13.0, mz: 4.0, tr: 3.86, r: 0.56, twin: true, main: 'in', nose: 'fwd', bogie: true, door: wh } };
  };

  // ---------- Airbus A380: two full decks one above the other
  B.a380 = function (s) {
    const { m, core } = begin(), wh = paint(0xf2f3f4, 0.32), wm = paint(0xc8cdd2, 0.4), col = own(0x0f6f78), gold = own(0xc79a3c), wy = -2.55, dh = 0.1, wAt = (x) => wy + x * dh;
    const hull = skin([[-36.35, 0.06, -1.45, -1.62, -1.5], [-36.0, 0.72, -0.75, -2.25, -1.4], [-35.1, 1.5, 0.2, -2.95, -1.2], [-33.8, 2.25, 1.5, -3.5, -0.9], [-32.2, 2.85, 2.85, -3.85, -0.6], [-30.2, 3.28, 3.72, -4.05, -0.3], [-27, 3.52, 4.15, -4.18, 0], [-23, 3.57, 4.2, -4.2, 0], [13, 3.57, 4.2, -4.2, 0], [19, 3.42, 4.18, -3.6, 0.2], [25, 2.8, 4.05, -1.95, 0.9], [30.5, 1.8, 3.7, 0.1, 1.8], [34.6, 0.85, 3.2, 1.45, 2.3], [36.3, 0.28, 2.75, 2.1, 2.42]], wh, { n: 2.1, seg: 60 }); core.add(hull);
    const W = [[2.6, -14.6], [38.6, 10.8], [39.9, 12.8], [39.9, 14.2], [14.6, 6.4], [2.6, 6.6]], pl = PL(0, wy, 0, dh);
    ctl(m, 1, W, 2.5, wm, [{ e: 3, c: 2.0, taper: 0.5, segs: [[0.03, 0.42, 'flap', 0.55], [0.5, 0.96, 'ail', 0.35]] }, { e: 4, c: 3.2, segs: [[0.1, 0.96, 'flap', 0.55]] }, LE(1.0, [[0.05, 0.3, 'slat', 0.3], [0.33, 0.6, 'slat', 0.3], [0.63, 0.97, 'slat', 0.3]], 0.45)], pl, true, { plates: [[21, 5.4, 9, 1.5, 0.3, 0, 'spoilr'], [10, 2.0, 6, 1.6, 0, 0, 'spoilr']] });
    m.add(skin([[-19, 1.0, -2.6, -4.0, -3.2], [-15, 3.6, -1.7, -4.75, -3.0], [-6, 4.35, -1.35, -5.0, -3.0], [6, 4.35, -1.4, -5.0, -3.0], [12, 3.4, -1.9, -4.7, -3.1], [17, 0.9, -2.8, -3.95, -3.3]], wh, { n: 2.7, seg: 44 }));
    both(m, at(K.fin([[11.4, -1.1], [13.9, 1.25], [14.5, 1.25], [14.0, 0], [14.5, -1.1]], 0.12, col), 39.9, wAt(39.9), 0)); fairings(m, [[8, wAt(8) - 0.75, 5.4], [14.2, wAt(14.2) - 0.6, 5.0], [21, wAt(21) - 0.5, 7.0], [28, wAt(28) - 0.42, 9.2], [33.5, wAt(33.5) - 0.34, 11]], wm, 1.25);
    const eng = engine(m, 14.9, wAt(14.9) - 2.6, -9.4, 1.85, wh, [0.75, 4.4]).concat(engine(m, 25.7, wAt(25.7) - 2.45, -1.8, 1.85, wh, [0.75, 4.0]));
    ctl(m, 1, [[0.8, 23.0], [15.2, 32.4], [15.2, 35.0], [0.8, 33.2]], 1.2, wm, [TE(1.7, [[0.12, 0.52, 'elevTE', 0.35], [0.54, 0.95, 'elevTE', 0.35]], 0.35)], PL(0, 2.2, 0, 0.1), true);
    const Fp = [[17.6, 3.9], [20.6, 5.2], [29.6, 17.7], [33.8, 17.7], [35.0, 3.3]], fl = PL(0, 0, 0); ctl(m, 0, Fp, 1.25, col, [{ e: 3, c: 2.5, taper: 0.2, segs: [[0.08, 0.5, 'rud', 0.35], [0.52, 0.96, 'rud', 0.35]] }], fl, false);
    core.add(K.band(hull, 18, 36.2, (z) => [-4.4 + Math.max(0, 27 - z) * 1.0, 4.5], col, { lift: 0.014, na: 24 }), K.band(hull, 16.6, 36.2, (z) => [-5.0 + Math.max(0, 27 - z) * 1.0 + 0.9, -4.4 + Math.max(0, 27 - z) * 1.0], gold, { lift: 0.016, na: 4 }));
    K.panes(core, hull, [-36.2, -30], [{ f: [[0.05, 0.42], [0.98, 0.34], [0.84, 1.12], [0.05, 1.2]], r: 0.14 }, { f: [[1.08, 0.33], [1.72, 0.24], [1.5, 0.98], [0.94, 1.1]], r: 0.16 }, { f: [[1.8, 0.22], [2.12, 0.18], [1.9, 0.8], [1.6, 0.95]], r: 0.2 }], { seal: 0.045, wipers: [[0.9, 0.24, 0.35, 0.72]] });
    onBody(m, hull, -7.5, 0.02, 0.5, 47, windows(47, 0.55, 0.26, 0.38, [[0.0, 0.03], [0.245, 0.275], [0.52, 0.55], [0.77, 0.8]])); onBody(m, hull, -6.8, 2.38, 2.8, 42, windows(42, 0.55, 0.25, 0.36, [[0.0, 0.03], [0.36, 0.4], [0.7, 0.74]]));
    [-30.6, -18.8, -6.4, 5.6, 17].forEach((z) => onBody(m, hull, z, -1.0, 1.0, 1.1, door())); [-26.6, -11, 3.6].forEach((z) => onBody(m, hull, z, 1.72, 3.3, 1.05, door()));
    onBody(m, hull, -19.6, 1.0, 2.05, 13.0, title('AIR BOOMBER', '#0f6f78')); onBody(m, hull, 12.4, 1.05, 1.9, 4.2, title('A380', '#c79a3c', 'italic bold'));
    if (K.full) [1, -1].forEach((f) => mark(m, 0, Fp, 1.25, fl, 10.6, 28.6, 2.0, 7.0, decal('text', 'AB', '#ffffff'), f));
    m.userData.engines = eng; m.userData.flames = [];
    return { m, gear: { nz: -29.4, mz: -0.4, tr: 4.0, rx: 3.6, r: 0.7, twin: true, main: 'in', nose: 'fwd', bogie: true, mainZs: [0, 4.0], door: wh } };
  };

  // ---------- Boeing 747-400: the hump, four engines, tall winglets
  B.b747 = function (s) {
    const { m, core } = begin(), wh = paint(0xf2f3f4, 0.32), wm = paint(0xc8cdd2, 0.4), col = own(0x1b3f8f), red = own(0xc0262c), wy = -1.95, dh = 0.12, wAt = (x) => wy + x * dh;
    const hull = skin([[-35.3, 0.06, -0.85, -1.05, -0.95, 2, 2], [-34.9, 0.7, -0.15, -1.75, -0.9, 2, 2], [-34.0, 1.4, 0.8, -2.35, -0.7, 2, 2], [-32.8, 2.05, 2.05, -2.8, -0.45, 1.95, 2], [-31.4, 2.6, 3.5, -3.05, -0.2, 1.8, 2], [-30.0, 2.92, 4.3, -3.17, -0.1, 1.72, 2], [-27.5, 3.17, 4.7, -3.24, 0, 1.68, 2], [-23, 3.25, 4.78, -3.25, 0, 1.66, 2], [-15, 3.25, 4.76, -3.25, 0, 1.66, 2], [-10, 3.25, 4.35, -3.25, 0, 1.74, 2], [-5.5, 3.25, 3.6, -3.25, 0, 1.9, 2], [-2, 3.25, 3.27, -3.25, 0, 2, 2], [13, 3.25, 3.25, -3.25, 0, 2, 2], [19, 3.1, 3.25, -2.75, 0.15, 2, 2], [25, 2.5, 3.18, -1.35, 0.8, 2, 2], [30.5, 1.5, 2.95, 0.25, 1.55, 2, 2], [34.2, 0.7, 2.6, 1.2, 1.9, 2, 2], [35.2, 0.3, 2.35, 1.55, 1.95, 2, 2]], wh, { seg: 60 }); core.add(hull);
    const W = [[2.4, -14.2], [31.0, 8.6], [32.0, 10.6], [32.0, 12.4], [11.8, 5.0], [2.4, 4.8]], pl = PL(0, wy, 0, dh);
    ctl(m, 1, W, 1.95, wm, [{ e: 3, c: 1.7, taper: 0.45, segs: [[0.05, 0.5, 'flap', 0.6], [0.62, 0.96, 'ail', 0.35]] }, { e: 4, c: 2.8, segs: [[0.1, 0.94, 'flap', 0.6]] }, LE(0.9, [[0.05, 0.32, 'slat', 0.35], [0.35, 0.62, 'slat', 0.35], [0.65, 0.97, 'slat', 0.35]], 0.45)], pl, true, { plates: [[17.4, 4.3, 8, 1.35, 0.35, 0, 'spoilr'], [8, 1.0, 4.6, 1.4, 0, 0, 'spoilr']] });
    m.add(skin([[-17.5, 0.9, -2.0, -3.1, -2.5], [-14, 3.0, -1.3, -3.65, -2.3], [-6, 3.75, -1.05, -3.85, -2.3], [4, 3.75, -1.1, -3.85, -2.3], [9, 2.9, -1.5, -3.6, -2.4], [13, 0.8, -2.2, -3.05, -2.6]], wh, { n: 2.7, seg: 40 }));
    both(m, at(K.fin([[9.4, -0.05], [12.2, 1.85], [13.1, 1.85], [12.5, -0.05]], 0.14, col), 31.95, wAt(32), 0)); fairings(m, [[6.6, wAt(6.6) - 0.6, 3.9], [13.4, wAt(13.4) - 0.42, 4.3], [18.4, wAt(18.4) - 0.38, 6.2], [23.4, wAt(23.4) - 0.34, 8.0]], wm, 1.1);
    const eng = engine(m, 11.7, wAt(11.7) - 2.15, -9.6, 1.38, wh, [0.85, 5.2]).concat(engine(m, 20.8, wAt(20.8) - 2.0, -2.3, 1.38, wh, [0.85, 4.8]));
    ctl(m, 1, [[0.8, 22.6], [11.1, 30.6], [11.1, 33.0], [0.8, 31.6]], 0.95, wm, [TE(1.4, [[0.12, 0.52, 'elevTE', 0.35], [0.54, 0.95, 'elevTE', 0.35]], 0.35)], PL(0, 1.75, 0, 0.12), true);
    const Fp = [[17.0, 3.0], [19.4, 4.0], [28.8, 14.0], [32.8, 14.0], [33.8, 2.5]], fl = PL(0, 0, 0); ctl(m, 0, Fp, 1.0, col, [{ e: 3, c: 2.1, taper: 0.2, segs: [[0.08, 0.5, 'rud', 0.35], [0.52, 0.96, 'rud', 0.35]] }], fl, false);
    core.add(K.band(hull, -34.2, 33, (z) => { const t = Math.max(0, z - 15) / 18, n = Math.max(0, -29 - z) / 5; return [-0.42 + t * t * 2.0 - n * 0.35, 0.62 + t * t * 1.6 - n * 0.75]; }, col, { lift: 0.01, na: 6 }), K.band(hull, -34.2, 33, (z) => { const t = Math.max(0, z - 15) / 18, n = Math.max(0, -29 - z) / 5; return [-0.7 + t * t * 2.0 - n * 0.3, -0.52 + t * t * 2.0 - n * 0.33]; }, red, { lift: 0.01, na: 3 }));
    K.panes(core, hull, [-33.6, -28.5], [{ f: [[0.05, 2.62], [0.86, 2.56], [0.7, 3.2], [0.05, 3.28]], r: 0.14 }, { f: [[0.96, 2.54], [1.42, 2.46], [1.16, 3.04], [0.8, 3.17]], r: 0.16 }, { f: [[1.5, 2.44], [1.76, 2.38], [1.46, 2.84], [1.25, 3.0]], r: 0.2 }], { seal: 0.04, wipers: [[0.78, 2.46, 0.3, 2.86]] });
    onBody(m, hull, -4.5, -0.05, 0.42, 50, windows(50, 0.51, 0.25, 0.37, [[0.0, 0.03], [0.2, 0.23], [0.43, 0.46], [0.7, 0.73]])); onBody(m, hull, -20.4, 2.62, 3.0, 15, windows(15, 0.51, 0.24, 0.34, [[0.62, 0.7]]));
    [-29.2, -18.9, -7.3, 6.2, 18.6].forEach((z) => onBody(m, hull, z, -1.05, 0.95, 1.1, door())); onBody(m, hull, -18.1, 1.9, 3.35, 0.95, door());
    onBody(m, hull, -16.4, 1.12, 2.1, 12.4, title('AIR BOOMBER', '#1b3f8f')); onBody(m, hull, 13.6, 1.0, 1.7, 5.2, title('747-400', '#c0262c', 'italic bold'));
    if (K.full) [1, -1].forEach((f) => mark(m, 0, Fp, 1.0, fl, 8.6, 27.3, 1.7, 5.8, decal('text', 'AB', '#ffffff'), f));
    m.userData.engines = eng; m.userData.flames = [];
    return { m, gear: { nz: -26.2, mz: -1.6, tr: 3.6, rx: 3.0, r: 0.62, twin: true, main: 'in', nose: 'fwd', bogie: true, mainZs: [0, 3.4], door: wh } };
  };

  // ---------- North American X-15: a black pipe full of fuel with tunnels along its sides, wedges for fins and skids for a landing gear.
  // Measured on NASA's three-view drawing. It has no wheels at the back: the skids unfold by themselves (kind 'skid' in models.js), and the lower
  // half of the bottom fin (ud.ventral) has to go before the landing
  B.x15 = function (s) {
    const { m, core } = begin(), ud = m.userData, b = paint(0x2a2829, 0.44), steel = std(0xa9a7a2, 0.75, 0.36), pale = std(0xb9b4a8, 0.35, 0.55), dk = own(0x0a0a0b, 0.8), ink = std(0x2a2828, 0.5, 0.5); steel.userData.noPaint = pale.userData.noPaint = ink.userData.noPaint = true;
    const hull = skin([[-7.46, 0.07, 0.07, -0.07], [-7.35, 0.09, 0.1, -0.1], [-7.1, 0.155, 0.17, -0.16], [-6.9, 0.21, 0.21, -0.21], [-6.45, 0.33, 0.31, -0.29], [-6.0, 0.43, 0.42, -0.38], [-5.4, 0.52, 0.52, -0.49], [-4.7, 0.6, 0.59, -0.57], [-4.0, 0.66, 0.63, -0.64], [-3.4, 0.7, 0.68, -0.68], [-2.8, 0.71, 0.71, -0.71], [6.3, 0.71, 0.71, -0.71], [6.9, 0.69, 0.69, -0.69], [7.36, 0.645, 0.645, -0.645]].map((r) => r.concat([0])), b, { n: 2, seg: 52, open: 'fa' }); core.add(hull);
    core.add(at(K.blob(0.083, 0.083, 0.083, steel), 0, 0, -7.5)); // the ball that feels the direction of the airflow
    // the hood over the pilot is part of the metal skin, with one pane on each side that meet in a narrow post
    const hood = skin([[-5.42, 0.03, 0.53, 0.2], [-5.2, 0.17, 0.66, 0.2], [-4.94, 0.27, 0.79, 0.2], [-4.7, 0.33, 0.86, 0.2], [-4.3, 0.37, 0.9, 0.2], [-3.85, 0.38, 0.9, 0.2], [-3.4, 0.36, 0.86, 0.2], [-2.95, 0.27, 0.79, 0.2], [-2.3, 0.05, 0.71, 0.2]].map((r) => r.concat([0.42, 2, 2])), b, { seg: 40 }); hood.userData.fpHide = true; core.add(hood);
    const amber = Object.assign(new T.MeshPhysicalMaterial({ color: 0x3b2a12, metalness: 0.7, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.7, side: T.DoubleSide }), { userData: { noPaint: true } });
    K.panes(core, hood, [-5.4, -4.2], [{ s: [[-5.12, 0.565], [-4.46, 0.57], [-4.52, 0.77], [-4.9, 0.725]], r: 0.16 }], { seal: 0.022, lift: 0.006, glass: amber }); if (K.full) K.pit = true; // nobody sees a seat in there
    if (K.full) [-3.95, -3.3].forEach((z) => { const p = patch(hood, z, z + 0.018, 12, 168, dk, { lift: 0.004, nz: 1, na: 30 }); p.userData.fpHide = true; core.add(p); });
    // side tunnels for the pipes and cables that cannot go through the tanks; cut off square at the back
    const tun = [[-3.45, 0.7, 0.05], [-3.0, 0.79, 0.2], [-2.4, 0.9, 0.31], [-1.6, 1.0, 0.39], [-0.5, 1.07, 0.42], [1, 1.09, 0.42], [6.54, 1.09, 0.42]]; both(m, skin(tun.map((q) => [q[0], q[1] - 0.5, q[2], -q[2], 0, 1.55, 1.55]), b, { x: 0.5, seg: 30, open: 'a' }));
    { const sh = new T.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, c = Math.cos(a), t = Math.sin(a), px = 0.5 + Math.sign(c) * Math.pow(Math.abs(c), 1.29) * 0.59, py = Math.sign(t) * Math.pow(Math.abs(t), 1.29) * 0.42; if (i) sh.lineTo(px, py); else sh.moveTo(px, py); } both(m, at(new T.Mesh(new T.ShapeGeometry(sh), dk), 0, 0, 6.535)); if (K.full) for (let i = 0; i < 7; i++) { const x = 0.74 + i * 0.05, h = 0.42 * Math.pow(1 - Math.pow((x - 0.5) / 0.59, 1.55), 0.645); both(m, at(box(0.012, h * 1.9, 0.02, ink), x, 0, 6.545)); } }
    both(m, at(cyl(0.05, 0.05, 1.5, ink), 0.93, 0.03, 7.15)); both(m, at(cyl(0.034, 0.034, 0.02, M.hole), 0.93, 0.03, 7.9));
    // wings and the all-moving tail, which rolls it as well
    const W = [[0.8, 0.12], [3.41, 2.14], [3.41, 3.01], [0.8, 3.86]], pl = PL(0, 0, 0); ctl(m, 1, W, 0.17, b, [{ e: 2, c: 1.06, taper: 0.81, segs: [[0.125, 0.65, 'flap', 0.65]] }], pl, true);
    allMove(m, 1, [[1.06, 4.42], [2.8, 6.4], [2.8, 6.86], [1.06, 6.4]], 0.12, b, 5.75, PL(0, 0.26, 0, -0.262), true, 'elev', 0.45);
    // the fins: wedges of ten degrees, half a metre thick at the back
    const TN = Math.tan(5 * Math.PI / 180), LEz = (y) => (y > 0 ? 3.54 + y * 0.675 : 3.62 - y * 0.633), TEz = 6.85, X = (y, z) => 0.014 + Math.max(0, z - LEz(y)) * TN;
    const wedge = (y0, y1, zc) => { const p = [[LEz(y0), y0], [LEz(y1), y1], [TEz, y1], [TEz, y0]], o = K.fin(p, 0.1, b), P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, (P.getX(i) < 0 ? -1 : 1) * X(P.getY(i), P.getZ(i))); o.geometry.computeVertexNormals(); if (zc) o.geometry.translate(0, 0, -zc); return o; };
    // artwork on such a fin: from station z0 to z1 between the heights y0 and y1; lean: its front follows the front of the fin
    const onFin = (par, zc, y0, y1, z0, z1, mat) => { if (!K.full) return; [1, -1].forEach((q) => { const g = new T.BufferGeometry(), c = [[y0, 0], [y0, 1], [y1, 1], [y1, 0]].map((e) => { const z = e[1] ? z1 : z0 == null ? LEz(e[0]) + 0.02 : z0; return [q * (X(e[0], z) + 0.006), e[0], z - zc]; }), l = z0 == null ? (z1 - LEz(y1)) / (z1 - LEz(y0)) : 1; g.setAttribute('position', new T.Float32BufferAttribute(c.flat(), 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 0, 0].flatMap(() => [q * 0.996, 0, -0.087]), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q > 0 ? [1, 0, 0, 0, 0, 1, l, 1] : [0, 0, 1, 0, 1, 1, 1 - l, 1], 2)); g.setIndex(q > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); const o = new T.Mesh(g, mat); o.renderOrder = 1; o.userData.noCast = true; par.add(o); }); };
    const ribs = (par, y0, y1, zc) => { if (K.full) for (let y = y0 + 0.07; y < y1 - 0.03; y += 0.1) par.add(at(box(X(y, TEz) * 1.86, 0.018, 0.02, dk), 0, y, TEz - zc + 0.002)); };
    const up = new T.Group(), zp = 6.0; up.position.z = zp; up.add(wedge(1.15, 2.03, zp)); ribs(up, 1.15, 2.03, zp); m.add(up); K.regSurf(m, { kind: 'rud', max: 0.13, pivot: up, axis: new V3(0, 1, 0), sgn: 1, side: 1 });
    m.add(wedge(0.45, 1.14), wedge(-1.14, -0.45)); ribs(m, 0.72, 1.14, 0); ribs(m, -1.14, -0.72, 0);
    const vent = ud.ventral = new T.Group(); vent.add(wedge(-1.77, -1.155)); ribs(vent, -1.77, -1.155, 0); m.add(vent); (ud.keep = ud.keep || []).push(vent);
    // speed brakes: the rear half of the fixed parts opens to both sides
    if (K.full) [[0.78, 1.12], [-1.12, -0.78]].forEach((e) => { const ym = (e[0] + e[1]) / 2, z0 = 5.45, len = 1.38; [1, -1].forEach((q) => { const pv = new T.Group(), sk = at(new T.Group(), q * (X(ym, z0) + 0.004), ym, z0), g = new T.BoxGeometry(0.022, e[1] - e[0], len); g.translate(0, 0, len / 2); g.userData.k = 'm'; pv.add(new T.Mesh(g, b)); sk.rotation.y = q * Math.atan(TN); sk.add(pv); m.add(sk); K.regSurf(m, { kind: 'brake', max: 0.6, pivot: pv, axis: new V3(0, 1, 0), sgn: q, side: 1 }); }); });
    // the XLR99: a bell of fine tubes in a bright ring
    { const ring = new T.Mesh(new T.RingGeometry(0.3, 0.645, 48), dk); core.add(at(ring, 0, 0, 7.355)); core.add(at(new T.Mesh(new T.TorusGeometry(0.565, 0.035, 10, 48), steel), 0, 0, 7.37));
      const tubes = pic('xlr99', 1024, 64, (x, w, h) => { for (let i = 0; i < 128; i++) { const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0); g.addColorStop(0, '#5c564c'); g.addColorStop(0.5, '#d6cfbf'); g.addColorStop(1, '#5c564c'); x.fillStyle = g; x.fillRect(i * 8, 0, 8, h); } }), lm = std(0xffffff, 0.35, 0.5, { map: tubes.map, side: T.DoubleSide }); lm.userData.noPaint = true;
      const bell = (p, mat) => { const g = new T.LatheGeometry(p.map((q) => new T.Vector2(q[1], q[0])), K.full ? 56 : 20); g.rotateX(Math.PI / 2); return new T.Mesh(g, mat); };
      core.add(bell([[7.1, 0.3], [7.3, 0.4], [7.5, 0.47], [7.66, 0.505]], steel), bell([[7.66, 0.505], [7.5, 0.455], [7.3, 0.385], [7.05, 0.28], [6.8, 0.14]], lm)); core.add(at(new T.Mesh(new T.CircleGeometry(0.145, 28), M.hole), 0, 0, 6.82)); const lip = new T.Mesh(new T.TorusGeometry(0.503, 0.014, 8, 48), steel); core.add(at(lip, 0, 0, 7.66)); }
    // skids: a leg down and back, a drag link and a steel runner, which turns so that it lies flat on the ground
    { const A = new V3(0.62, -0.36, 4.73), F = new V3(1.32, -1.265, 5.73), d = F.clone().sub(A), rest = new V3(0.93, -0.5, 6.05).sub(A), ax = new V3().crossVectors(d, rest).normalize(), an = d.angleTo(rest);
      [1, -1].forEach((q) => { const side = new T.Group(); side.scale.x = q; const pv = at(new T.Group(), A.x, A.y, A.z), ft = at(new T.Group(), d.x, d.y, d.z); pv.add(K.limb(new V3(0, 0, 0), d, 0.052, M.strut, 0.04, 12), K.limb(new V3(-0.06, 0.02, 0.95), d.clone().multiplyScalar(0.9), 0.026, M.strut)); pv.add(at(K.blob(0.062, 0.062, 0.062, M.strut), d.x, d.y, d.z));
        ft.add(at(box(0.13, 0.03, 0.62, steel), 0, -0.05, 0)); const toe = box(0.13, 0.028, 0.16, steel); toe.rotation.x = 0.5; ft.add(at(toe, 0, -0.015, -0.37)); ft.add(at(box(0.04, 0.07, 0.3, M.strut), 0, -0.015, 0)); pv.add(ft); side.add(pv); m.add(side); if (!K.full) return;
        K.regSurf(m, { kind: 'skid', max: an, pivot: pv, axis: ax, sgn: 1, side: q }); K.regSurf(m, { kind: 'skid', max: an * 0.9, pivot: ft, axis: ax, sgn: -1, side: q }); }); }
    if (K.full) { // small jets that turn it where there is no air, a pair of aerials, the openings on the nose
      [[80, 100], [260, 280], [-6, 6], [174, 186]].forEach((q) => q.forEach((a) => { const o = K.onBody(hull, -6.62, a), h = new T.Mesh(new T.CircleGeometry(0.034, 14), M.hole); h.position.copy(o.p).addScaledVector(o.n, 0.004); h.lookAt(o.p.clone().add(o.n)); core.add(h); }));
      [1, -1].forEach((q) => [1, -1].forEach((v) => { const h = new T.Mesh(new T.CircleGeometry(0.026, 12), M.hole); h.rotation.x = -v * Math.PI / 2; m.add(at(h, q * 3.24, v * 0.052, 2.5)); }));
      const star = pic('starbar', 512, 256, (x) => { x.fillStyle = '#eef0f0'; x.fillRect(12, 92, 488, 72); x.fillStyle = '#18305f'; x.fillRect(12, 92, 488, 10); x.fillRect(12, 154, 488, 10); x.fillRect(12, 92, 10, 72); x.fillRect(490, 92, 10, 72); x.beginPath(); x.arc(256, 128, 118, 0, 7); x.fill(); x.fillStyle = '#eef0f0'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 41 : 108; x.lineTo(256 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.closePath(); x.fill(); });
      const tail = pic('nasaband', 1024, 192, (x, w, h) => { x.fillStyle = '#e9b81f'; x.fillRect(0, 0, w, h); x.fillStyle = '#17150f'; x.fillRect(0, 12, w, 7); x.fillRect(0, h - 19, w, 7); x.font = 'italic bold 138px Arial, "Liberation Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('NASA', w * 0.47, h / 2 + 7); });
      const arrow = pic('nasaarrow', 1024, 160, (x) => { x.fillStyle = '#e9b81f'; x.beginPath(); x.moveTo(1016, 96); x.lineTo(300, 46); x.lineTo(150, 80); x.lineTo(300, 114); x.closePath(); x.fill(); x.beginPath(); x.arc(150, 80, 72, 0, 7); x.fill(); x.fillStyle = '#1d3f86'; x.beginPath(); x.arc(150, 80, 62, 0, 7); x.fill(); x.fillStyle = '#f2f2ee'; x.font = 'bold 40px Arial, "Liberation Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('NASA', 150, 83, 112); });
      onFin(up, zp, 1.52, 1.86, null, TEz - 0.02, tail); onFin(up, zp, 1.2, 1.46, 5.1, 6.45, title('66670', '#eef0ee'));
      markBody(m, hull, -0.35, 50, 4.4, 24, title('U.S. AIR FORCE', '#eef0ee')); markBody(m, hull, 4.55, 47, 1.05, 42, star); markBody(m, hull, -5.75, 12, 1.5, 28, arrow); markBody(m, hull, -4.1, -14, 0.7, 14, title('X-15', '#eef0ee'));
      mark(m, 1, W, 0.17, pl, 2.35, 2.35, 1.5, 0.75, star, 1, { left: true }); mark(m, 1, W, 0.17, pl, 2.3, 2.3, 1.55, 0.42, title('USAF', '#eef0ee'), 1); mark(m, 1, W, 0.17, pl, 2.35, 2.35, 1.5, 0.75, star, -1); }
    ud.engines = [[0, 0, 7.7]]; K.flames(m, ud.engines, 0.47, 15, 1, 1, true);
    return { m, gear: { nz: -6.0, mz: 5.73, tr: 1.32, r: 0.1, nr: 0.17, ntwin: true, nose: 'aft', mainZs: [], door: b } };
  };
})();
