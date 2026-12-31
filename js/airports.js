// What stands at the seven airports: terminal, tower, hangars and the things on the apron, all modelled in Blender (tools/town/airport.py) and
// drawn by js/town.js. Every airport follows its city: Capital Intl New York, Brackhollow London, Zahrium Dubai, Qasmira Cairo, Rashadun Amman,
// Dunmarrow an air base in Massachusetts, Northpoint a lodge of timber and stone in the hills. Runway, taxiways and aprons are in World._airport.
// Places are metres east (x) and south (z) of the middle of the runway. Terminals look west, over the apron, which ends at FACE.
(function () {
  'use strict';
  const T = THREE, C = (h) => new T.Color(h), W = Math.PI / 2, FACE = G.APRON_END = 585, WHITE = 0xffffff;
  // bay: 36 m of terminal, d deep between its walls; n of them on each side of the hall (or n in all without one); mid: the hall in the middle, w wide
  const PLAN = [
    { bay: 'nyc_bay', d: 38, n: 4, mid: 'nyc_hall', w: 72, md: 38, tower: 'nyc_tower', stands: [-160, -80, 0, 80, 160], planes: { '-160': 'a320', 0: 'a320', 160: 'a320' }, hangars: 3, wall: 0xf2f1ec, acc: 0x2f5f9a, cars: 11, tree: 'oak' },
    { base: true, tower: 'bar_tower', stands: [], planes: {}, wall: WHITE, acc: 0xb03a2c, cars: 4, tree: 'oak' },
    { mid: 'npt_term', w: 84, md: 24, n: 0, tower: 'npt_tower', stands: [0, 80], planes: { 0: 'a320' }, far: true, hangars: 1, wall: 0xd9cfb8, acc: 0x4d6b45, cars: 5, tree: 'oak' },
    { bay: 'lon_bay', d: 48, n: 8, tower: 'lon_tower', old: 'lon_old', stands: [-80, 0, 80], planes: { 80: 'a320' }, hangars: 2, wall: 0xe4e6e2, acc: 0x23406e, cars: 10, tree: 'oak' },
    { bay: 'dxb_bay', d: 42, n: 3, mid: 'dxb_hall', w: 60, md: 46, tower: 'dxb_tower', stands: [-80, 0, 80], planes: { 80: 'a320' }, hangars: 2, wall: 0xf4f0e6, acc: 0x1f7f86, cars: 9, tree: 'palm' },
    { bay: 'cai_bay', d: 40, n: 3, mid: 'cai_hall', w: 54, md: 46, tower: 'cai_tower', stands: [-80, 0, 80], planes: { 80: 'a320' }, hangars: 2, wall: 0xe8d6b0, acc: 0x2f6f80, cars: 8, tree: 'palm' },
    { bay: 'amm_bay', d: 54, n: 6, tower: 'amm_tower', sign: 'amm_sign', stands: [-80, 0, 80], planes: { 80: 'a320' }, hangars: 2, wall: 0xf1e8d4, acc: 0x8a2f2a, cars: 8, tree: 'palm' }
  ];
  const FINE = { terminal: 6000, hangar: 15000, tower: 20000, small: 2000 }; // what it costs to blow one's own airport up, a piece at a time

  G.buildAirport = function (w, ap, idx) {
    const town = w.airports || (w.airports = new G.Town(w, w.scene, 'airport')), P = PLAN[idx], ox = ap.x, oz = ap.z, wall = C(P.wall), acc = C(P.acc), half = P.base ? 22 : P.mid ? P.w / 2 + 36 * P.n : 18 * P.n, r = G.rng(400 + idx);
    const put = (name, x, z, rot, label, kind, o) => town.add(name, x + ox, z + oz, rot, 1, (o && o.wall) || wall, (o && o.acc) || acc, 0, Object.assign({ airport: true, name: label || null, fine: FINE[kind || 'small'], hp: kind === 'tower' ? 3 : undefined }, o && o.b));
    const lamp = (x, y, z, s) => w.lamps.push([x + ox, y, z + oz, 1, 0.93, 0.8, s, 0]), park = (id, x, z, yaw, k) => G.parkAircraft(w, id, ox + x, 0, oz + z, yaw, k), mast = (x, z) => { put('mast', x, z, W); lamp(x - 1, 24.6, z, 3); };
    const out = { half, masts: [] };

    // ---- the terminal
    if (P.mid) put(P.mid, FACE + P.md / 2, 0, W, 'Terminal', 'terminal');
    if (P.bay) for (let i = 0; i < P.n * (P.mid ? 2 : 1); i++) { const s = i % 2 ? 1 : -1, z = P.mid ? s * (P.w / 2 + 18 + 36 * (i >> 1)) : (i - (P.n - 1) / 2) * 36; put(P.bay, FACE + P.d / 2, z, W, 'Terminal', 'terminal'); }
    if (P.old) put(P.old, FACE + 9, -215, W, 'Old terminal', 'terminal');
    // ---- the stands: a bridge at every one, an aircraft at some, and the vehicles that serve it
    P.stands.forEach((z, i) => {
      const id = P.planes[z], full = !!id; if (!P.far || !z) put('bridge', FACE, z - 5.1, W); else { put('stairs', 566, z - 14, r.range(-0.2, 0.2)); put('bus', 572, z + 12, W); }
      if (full) { park(id, 547, z, -W, (i + idx * 2 + 1) % 5); put('fuel', 524, z + 12, W + 0.12); put('tugs', 561, z + 8.5, 0.05); }
      else if (i % 2) { put('tugs', 572, z + 9, W); put('stairs', 575, z + 18, W); } else put('bus', 576, z + 14, W);
    });
    for (let z = -200; z <= 200; z += 80) mast(P.base ? 470 : 579, z);
    // ---- hangars, cargo, fire station, tower, radar, fuel
    if (P.base) {
      put('bar_ops', FACE + 14, 0, W, 'Base operations', 'terminal');
      [245, 330].forEach((z) => put('bar_hangar', FACE + 26, z, W, 'Hangar', 'hangar'));
      for (let i = 0; i < 6; i++) put('bar_shelter', 440, 60 + i * 58, W, 'Aircraft shelter', 'hangar');
      put('bar_water', 700, -120, 0, 'Water tower', 'small'); for (let i = 0; i < 3; i++) put('bar_block', 700, -20 + i * 62, W, 'Barracks', 'small');
      ['f16', 'typhoon', 'su27', 'mig29', 'a10', 'rafale'].forEach((id, i) => park(id, 330, 60 + i * 58, -W, (i + 3) % 5)); park('b1', 345, 440, -W, 4); park('b52', 400, -60, -W, 0); park('tu160', 250, -360, -W, 1);
      put('fuel', 372, 88, 0.1); put('fuel', 366, -24, W); put('tugs', 362, 146, 0.1);
    } else {
      for (let i = 0; i < P.hangars; i++) put('hangar', FACE + 30, 245 + i * 85, W, 'Hangar', 'hangar', { wall: C([0xd5dade, 0xe2e0d6, 0xc3ccd2][(i + idx) % 3]) });
      if (P.far) park('a320', 430, 200, -W, 3); if (idx === 0) park('a320', 430, 330, -W, 2);
    }
    if (P.n || idx === 1) put('cargo', FACE + 18, -285, W, 'Cargo terminal', 'terminal', { wall: C(0xdadcda) });
    put('fire', FACE + 9, -350, W, 'Fire station', 'small', { wall: P.tree === 'palm' ? wall : C(0x9a4a3a), acc: C(0xa8231c) });
    put(P.tower, FACE + 20, -445, W, 'Control tower', 'tower');
    put('radar', 712, 452, 0, 'Radar', 'small'); (w.apRadars || (w.apRadars = [])).push([712 + ox, 17.3, 452 + oz]);
    put('tanks', 706, 345, W, 'Fuel farm', 'hangar');
    // ---- the land side: car park, trees, the name of the airport on a wall
    const n = P.cars, z0 = -n * 21 / 2 + 10.5;
    for (let i = 0; i < n; i++) { [676, 693, 698.4, 715.4, 720.8].forEach((x, k) => { if (r() < (P.base && k < 5 && x > 680 ? 0 : 0.86)) put(['cars', 'cars2', 'cars3'][(i * 2 + k) % 3], x, z0 + i * 21, k % 2 ? W : -W, null, 'small', { b: { value: 0 } }); }); if (i % 3 === 1 && !P.base) mast(704, z0 + i * 21 + 10.5); }
    if (P.sign) put(P.sign, 667, -half - 40, W, null, 'small');
    out.lot = P.base ? [668, 684, z0 - 14, z0 + (n - 1) * 21 + 14] : [668, 730, z0 - 14, z0 + (n - 1) * 21 + 14];
    if (P.tree === 'palm') for (let z = out.lot[2] - 40; z < out.lot[3] + 40; z += 13) put('palm', 664, z, r() * 6.28, null, 'small');
    else { const L = w.apTrees || (w.apTrees = []); for (let z = -360; z < 330; z += 17) { L.push([740 + r.range(-3, 3) + ox, z + r.range(-4, 4) + oz, r.range(0.55, 0.85)]); if (z < out.lot[2] - 6 || z > out.lot[3] + 6) L.push([672 + r.range(-2, 2) + ox, z + oz, r.range(0.4, 0.6)]); } }
    return out;
  };
  // once all of them stand
  G.airportsReady = function (w) { w.airports.ready(); (w.towns || (w.towns = [])).push(w.airports); };
})();
