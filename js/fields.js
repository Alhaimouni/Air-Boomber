// Farmland: how the country is cut up into fields, once for the ground shader (js/world.js) and once here, so that the trees stand in the hedges
// the shader draws. Big holdings between lanes are split again and again at uneven places, as real ones were by sale and inheritance.
(function () {
  'use strict';
  const BX = 1180, BZ = 940, N = 5, HV = [0.00021, 0.00017, 620, 0.00135, 1.3, 70, 0.0031, 0.0037, 26];
  const mix = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); return (n ^ (n >>> 16)) >>> 0; }, f8 = (n, s) => ((n >>> s) & 255) / 256;
  const F = G.Fields = {};
  // q: warped place, so that lanes bend with the land; e: metres to the nearest edge (s: with its side); ax: which way that edge runs; k: the edge's own number, below 0.16 a lane; id: the field's number; r: metres from the field's corner; sz: its size
  F.GLSL = `uint fmix(uint n){ n = (n ^ (n >> 15u)) * 2246822519u; n ^= n >> 13u; n *= 3266489917u; return n ^ (n >> 16u); } float f8(uint n, uint s){ return float((n >> s) & 255u) / 256.0; }
    struct Field { vec2 q; float s; float ax; float k; uint id; vec2 r; vec2 sz; };
    vec2 fieldWarp(vec2 p){ return p + ${HV[2].toFixed(1)} * sin(p.yx * vec2(${HV[0]}, ${HV[1]})) + ${HV[5].toFixed(1)} * sin(p.yx * ${HV[3]} + ${HV[4]}) + ${HV[8].toFixed(1)} * sin(p.yx * vec2(${HV[6]}, ${HV[7]})); }
    Field fieldAt(vec2 p){ Field f; f.q = fieldWarp(p); vec2 B = vec2(${BX.toFixed(1)}, ${BZ.toFixed(1)}), c = floor(f.q / B), lo = c * B, hi = lo + B, a = f.q - lo, b = hi - f.q; ivec2 ci = ivec2(c);
      uint n = fmix(uint(ci.x) * 1597334677u ^ uint(ci.y) * 3812015801u); f.k = 0.05; float mx = min(a.x, b.x), mz = min(a.y, b.y); if (mx < mz) { f.s = a.x < b.x ? a.x : -b.x; f.ax = 0.0; } else { f.s = a.y < b.y ? a.y : -b.y; f.ax = 1.0; }
      for (int i = 0; i < ${N}; i++) { vec2 s = hi - lo; uint h = fmix(n); if (i > 1 && f8(h, 0u) < 0.22) break; bool v = s.x * (0.75 + 0.5 * f8(h, 8u)) > s.y; float t = 0.34 + 0.32 * f8(h, 16u), k = f8(h, 24u); /* one number gives all four choices */ if (i > 0) k = max(k, 0.17);
        float line = v ? lo.x + s.x * t : lo.y + s.y * t, d = (v ? f.q.x : f.q.y) - line; if (abs(d) < abs(f.s)) { f.s = d; f.ax = v ? 0.0 : 1.0; f.k = k; } bool up = d > 0.0; if (v) { if (up) lo.x = line; else hi.x = line; } else { if (up) lo.y = line; else hi.y = line; } n = h + (up ? 11u : 5u); }
      f.id = fmix(n + 3u); f.r = f.q - lo; f.sz = hi - lo; return f; }\n`;
  const O = { s: 0, ax: 0, k: 0, along: 0, id: 0 };
  // the same for one place: the nearest edge and the field's number
  F.at = function (x, z) {
    const qx = x + HV[2] * Math.sin(z * HV[0]) + HV[5] * Math.sin(z * HV[3] + HV[4]) + HV[8] * Math.sin(z * HV[6]), qz = z + HV[2] * Math.sin(x * HV[1]) + HV[5] * Math.sin(x * HV[3] + HV[4]) + HV[8] * Math.sin(x * HV[7]);
    const cx = Math.floor(qx / BX), cz = Math.floor(qz / BZ); let x0 = cx * BX, z0 = cz * BZ, x1 = x0 + BX, z1 = z0 + BZ, n = mix(Math.imul(cx, 1597334677) ^ Math.imul(cz, 3812015801 | 0)), s, ax, k = 0.05; const ax0 = qx - x0, bx = x1 - qx, az = qz - z0, bz = z1 - qz;
    if (Math.min(ax0, bx) < Math.min(az, bz)) { s = ax0 < bx ? ax0 : -bx; ax = 0; } else { s = az < bz ? az : -bz; ax = 1; }
    for (let i = 0; i < N; i++) { const w = x1 - x0, d0 = z1 - z0, h = mix(n); if (i > 1 && f8(h, 0) < 0.22) break; const v = w * (0.75 + 0.5 * f8(h, 8)) > d0, t = 0.34 + 0.32 * f8(h, 16); let kk = f8(h, 24); if (i > 0) kk = Math.max(kk, 0.17);
      const line = v ? x0 + w * t : z0 + d0 * t, d = (v ? qx : qz) - line; if (Math.abs(d) < Math.abs(s)) { s = d; ax = v ? 0 : 1; k = kk; } const up = d > 0; if (v) { if (up) x0 = line; else x1 = line; } else if (up) z0 = line; else z1 = line; n = (h + (up ? 11 : 5)) >>> 0; }
    O.s = s; O.ax = ax; O.k = k; O.along = ax ? qx : qz; O.id = mix(n + 3); return O;
  };
  // how thickly an edge is grown: 0 a bare line between two crops, 1 a row of trees
  F.grown = (k) => (k < 0.16 ? 0.75 : k < 0.45 ? 0 : (k - 0.45) / 0.55);
})();
