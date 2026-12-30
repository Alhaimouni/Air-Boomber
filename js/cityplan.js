// How the streets of a city run. Every city is laid out on a plan of 170 m blocks, and the plan is then bent on to the land: streets
// curve, districts lie at different angles, and the old quarter is turned and drawn tighter. Everything that has to know where a street,
// a block or a pavement is (roads, cars, walkers, lamps, the ground shader) works on the plan and goes through at / back.
(function () {
  'use strict';
  const BS = 170, clamp = G.clamp, smooth = G.smoothstep, OUT = [0, 0], J = [1, 0, 0, 1];
  // old quarters: place on the plan in metres from the middle, reach, turn (radians), how much tighter
  const OLD = {
    Corvessa: [{ u: 1700, v: 2300, R: 900, a: 0.42, s: 0.16, old: 700 }, { u: -2900, v: 1500, R: 1300, a: -0.4, s: 0 }, { u: 3300, v: -1500, R: 1200, a: 0.36, s: 0 }, { u: -900, v: -3300, R: 1000, a: 0.34, s: 0 }],
    Dunmarrow: [{ u: 500, v: -350, R: 620, a: 0.38, s: 0.14, old: 420 }], Northpoint: [{ u: -500, v: 450, R: 640, a: -0.38, s: 0.14, old: 420 }],
    Brackhollow: [{ u: 1000, v: 900, R: 900, a: -0.42, s: 0.18, old: 800 }, { u: -1700, v: -800, R: 900, a: 0.36, s: 0 }],
    Velmaris: [{ u: 350, v: 900, R: 1000, a: 0.44, s: 0.18, old: 800 }, { u: -1500, v: -1200, R: 900, a: -0.38, s: 0 }],
    Zahrium: [{ u: -1900, v: 1500, R: 900, a: 0.36, s: 0.1, old: 420 }, { u: 1700, v: -1300, R: 1000, a: -0.36, s: 0 }],
    Qasmira: [{ u: 900, v: -700, R: 950, a: -0.44, s: 0.2, old: 900 }, { u: -1500, v: 1300, R: 900, a: 0.34, s: 0 }],
    Rashadun: [{ u: 250, v: 250, R: 1050, a: 0.44, s: 0.18, old: 800 }, { u: -1700, v: -1000, R: 900, a: -0.38, s: 0 }],
    Zerindal: [{ u: 0, v: 0, R: 700, a: 0.38, s: 0.14, old: 420 }], Orbesh: [{ u: 0, v: 0, R: 800, a: -0.4, s: 0.16, old: 520 }],
    Taromere: [{ u: 0, v: 0, R: 420, a: 0.3, s: 0.08, old: 200 }], Halvane: [{ u: 0, v: 0, R: 420, a: -0.3, s: 0.08, old: 200 }], Sandrith: [{ u: 0, v: 0, R: 450, a: 0.3, s: 0.08, old: 200 }]
  };
  class Plan {
    constructor(c) {
      this.c = c; const r = G.rng((c.seed || 5) * 131 + 7), L = Math.min(760, 330 + c.r * 0.09); this.turns = OLD[c.name] || [];
      this.w = [0, 1].map(() => [[L * r.range(0.9, 1.15), r() * 6.283, 0.13], [L * 0.41, r() * 6.283, 0.05]]).map((q) => q.map((e) => [1 / e[0], e[1], e[0] * e[2]]));
      const R = this.R = Math.max(c.r, c.rz || 0) * 1.15 + 900, S = this.S = 85, n = this.n = Math.ceil(2 * R / S) + 1, t = this.t = new Float32Array(n * n * 2); // the way back, looked up and then made exact
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * S - R, z = j * S - R; let u = i ? t[(j * n + i - 1) * 2] + S : x, v = i ? t[(j * n + i - 1) * 2 + 1] : z; for (let k = 0; k < 9; k++) { this.bend(u, v); u += (x - OUT[0]) * 0.9; v += (z - OUT[1]) * 0.9; } t[(j * n + i) * 2] = u; t[(j * n + i) * 2 + 1] = v; }
    }
    // plan to land, both in metres from the middle of the city; the answer is in G.CityPlan.OUT
    bend(u, v) {
      const A = this.w[0], B = this.w[1], T = this.turns; let x = u, z = v;
      for (let i = 0; i < T.length; i++) { const t = T[i], du = u - t.u, dv = v - t.v, q = (du * du + dv * dv) / (t.R * t.R); if (q > 7) continue; const e = Math.exp(-q), a = t.a * e, k = 1 - t.s * e, c = Math.cos(a) * k, s = Math.sin(a) * k; x += du * c - dv * s - du; z += du * s + dv * c - dv; }
      OUT[0] = x + Math.sin(v * A[0][0] + A[0][1]) * A[0][2] + Math.sin(v * A[1][0] + A[1][1]) * A[1][2]; OUT[1] = z + Math.sin(u * B[0][0] + B[0][1]) * B[0][2] + Math.sin(u * B[1][0] + B[1][1]) * B[1][2]; return OUT;
    }
    // land to plan. rough: good to about a metre
    back(x, z, rough) {
      const S = this.S, n = this.n, t = this.t, fx = clamp((x + this.R) / S, 0, n - 1.001), fz = clamp((z + this.R) / S, 0, n - 1.001), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, k = (j * n + i) * 2, m = k + n * 2;
      let u = (t[k] * (1 - a) + t[k + 2] * a) * (1 - b) + (t[m] * (1 - a) + t[m + 2] * a) * b, v = (t[k + 1] * (1 - a) + t[k + 3] * a) * (1 - b) + (t[m + 1] * (1 - a) + t[m + 3] * a) * b;
      if (!rough) for (let q = 0; q < 3; q++) { this.bend(u, v); u += x - OUT[0]; v += z - OUT[1]; }
      OUT[0] = u; OUT[1] = v; return OUT;
    }
    // how the plan lies at a place: turn (radians), size, and by how much it is out of square
    lie(u, v) {
      this.bend(u + 4, v); const a = OUT[0], b = OUT[1]; this.bend(u - 4, v); const c = OUT[0], d = OUT[1]; this.bend(u, v + 4); const e = OUT[0], f = OUT[1]; this.bend(u, v - 4); const g = OUT[0], h = OUT[1];
      J[0] = (a - c) / 8; J[1] = (b - d) / 8; J[2] = (e - g) / 8; J[3] = (f - h) / 8; const p = (J[0] + J[3]) / 2, q = (J[1] - J[2]) / 2;
      return { rot: Math.atan2(q, p), size: Math.hypot(p, q), skew: Math.hypot(J[0] - J[3], J[1] + J[2]) / 2 };
    }
    // in the land's own coordinates
    at(u, v) { this.bend(u, v); return [this.c.x + OUT[0], this.c.z + OUT[1]]; }
    // 0 to 1: how far inside an old quarter
    old(u, v) { let k = 0; this.turns.forEach((t) => { if (t.old) k = Math.max(k, 1 - Math.hypot(u - t.u, v - t.v) / t.old); }); return k; }
    // which blocks are built on. Towards the edge fields and scrub come in between them; nothing stands cut off from the rest
    get blocks() {
      if (this._b) return this._b; const c = this.c, n = Math.ceil(this.R / BS), all = new Set(), keep = c.keep || new Set(), sd = c.seed || 5;
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const k = i + ',' + j; if (keep.has(k)) { all.add(k); continue; } this.bend(i * BS, j * BS); const x = c.x + OUT[0], z = c.z + OUT[1], dn = G.cityDn(c, x, z); if (dn > 0.98) continue;
        const thin = smooth(0.6, 1.0, dn); if (thin > 0 && G.fbm(i * 0.31 + sd * 3.1, j * 0.31 + sd * 1.7, 2) * 0.75 + G.fbm(i * 1.7 + sd, j * 1.7 + 9, 1) * 0.25 < 0.14 + thin * 0.46) continue; all.add(k);
      }
      const b = this._b = new Set(), go = ['0,0']; while (go.length) { const k = go.pop(); if (b.has(k) || !all.has(k)) continue; b.add(k); const q = k.split(','), i = +q[0], j = +q[1]; go.push((i + 1) + ',' + j, (i - 1) + ',' + j, i + ',' + (j + 1), i + ',' + (j - 1)); }
      keep.forEach((k) => b.add(k)); return b;
    }
  }
  G.CityPlan = { OUT, of: (c) => c.plan || (c.plan = new Plan(c)) };
  // where a city's streets reach: beside any of its blocks. Highways stop here
  G.cityPaved = function (c, x, z) {
    const R = Math.max(c.r, c.rz || 0) * 1.12 + 700; if (Math.abs(x - c.x) > R || Math.abs(z - c.z) > R) return false; const P = G.CityPlan.of(c); P.back(x - c.x, z - c.z);
    const u = OUT[0] / BS, v = OUT[1] / BS, i = Math.floor(u), j = Math.floor(v), B = P.blocks;
    for (let a = i; a < i + 2; a++) for (let b = j; b < j + 2; b++) if (Math.abs(u - a) < 0.59 && Math.abs(v - b) < 0.59 && B.has(a + ',' + b)) return true;
    return false;
  };
})();
