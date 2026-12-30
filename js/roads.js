// The highways between the cities. They are planned while the game loads: every road looks for the gentlest way over the land, follows a road
// that is already there where that is no great detour, and so the roads join up into one network with junctions. Then each stretch gets a
// profile that no lorry would mind, and World._heights cuts and fills the land to meet it.
(function () {
  'use strict';
  const S = 300, X0 = -69000, Z0 = -46500, NX = 262, NZ = 352, GRADE = 0.065, STEP = 30, clamp = G.clamp;
  const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  // where a road can leave a city: the outer ends of a few avenues on each side, so that it runs on straight from the street
  function gates(c, raw) {
    const L = [], R = Math.max(c.r, c.rz || 0) + 400, far = 3 * Math.max(1, Math.round(c.r * 0.3 / 510)), paved = (x, z) => G.cityPaved(c, x, z);
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((u) => [0, far, -far].forEach((k) => {
      const m = 85 + k * 170, P = G.CityPlan.of(c), at = (d, s) => P.at(u[0] ? u[0] * d : m + s, u[0] ? m + s : u[1] * d); // along the avenue, which need not run straight
      for (let d = R; d > 200; d -= 5) { if (!paved(...at(d, 14)) || !paved(...at(d, -14))) continue; const p = at(d - 4, 0), o = at(d - 24, 0), l = Math.hypot(p[0] - o[0], p[1] - o[1]), e = [(p[0] - o[0]) / l, (p[1] - o[1]) / l], q = [p[0] + e[0] * 424, p[1] + e[1] * 424]; if (raw(q[0], q[1]) < 0 || raw((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < 0) return; L.push({ x: p[0], z: p[1], u: e }); return; }
    }));
    return L;
  }

  G.Roads = {
    // pairs: [from, to], names of cities or { x, z, u, w } for a gate somewhere else. raw(x, z): the land before any road. wet(x, z): metres to the nearest river
    plan(pairs, raw, wet, SEA, keep) {
      const n = NX * NZ, H = new Float32Array(n), C = new Float32Array(n).fill(1), px = (k) => X0 + (k % NX) * S, pz = (k) => Z0 + ((k / NX) | 0) * S;
      for (let k = 0; k < n; k++) H[k] = raw(px(k), pz(k));
      for (let k = 0; k < n; k++) {
        const x = px(k), z = pz(k); if (H[k] < SEA + 1) C[k] = 14; else if (H[k] < 0 && wet(x, z) > 330) C[k] = 4; else if (wet(x, z) < 230) C[k] = 2.6;
        C[k] *= 0.8 + 0.8 * G.fbm(x / 3100 + 40, z / 3100 + 11, 2); // a road is never quite straight
        keep.forEach((r) => { if (x > r[0] && x < r[1] && z > r[2] && z < r[3]) C[k] = 0; });
        G.CITIES.forEach((c) => { const R = Math.max(c.r, c.rz || 0) + 500; if (Math.abs(x - c.x) > R || Math.abs(z - c.z) > R) return; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (G.cityPaved(c, x + a * 210, z + b * 210)) C[k] = 0; });
      }
      const B = H.slice(); for (let t = 0; t < 2; t++) { const q = B.slice(); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; B[k] = (q[k] * 2 + q[k - 1] + q[k + 1] + q[k - NX] + q[k + NX]) / 6; } } // small humps are cut through
      const adj = new Map(), gate = new Map(), used = new Uint8Array(n), near = new Uint8Array(n), nodeAt = (x, z) => Math.round((z - Z0) / S) * NX + Math.round((x - X0) / S);
      const doors = {}, doorsOf = (q) => { const key = typeof q === 'string' ? q : 'at' + q.x; if (!doors[key]) doors[key] = (typeof q === 'string' ? gates(G.CITIES.find((c) => c.name === q), raw) : [q]).map((g) => { let k = nodeAt(g.x + g.u[0] * 430, g.z + g.u[1] * 430), best = -1, bd = 1e9; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const m = k + b * NX + a, dx = px(m) - g.x, dz = pz(m) - g.z, along = dx * g.u[0] + dz * g.u[1], off = Math.abs(dx * g.u[1] - dz * g.u[0]); if (!C[m] || along < 240 || off > along * 0.8) continue; const e = Math.abs(along - 430) + off * 2; if (e < bd) { bd = e; best = m; } } return { g, k: best }; }).filter((d) => d.k >= 0); return doors[key]; };
      const link = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set()); adj.get(a).add(b); adj.get(b).add(a); };
      const cost = new Float32Array(n), from = new Int32Array(n);
      pairs.forEach((pr) => {
        const A = doorsOf(pr[0]), Z = doorsOf(pr[1]); if (!A.length || !Z.length) return; const goal = new Map(Z.map((d) => [d.k, d])), src = new Map(A.map((d) => [d.k, d]));
        const zx = Z.reduce((s, d) => s + px(d.k), 0) / Z.length, zz = Z.reduce((s, d) => s + pz(d.k), 0) / Z.length, zr = Math.max(...Z.map((d) => Math.hypot(px(d.k) - zx, pz(d.k) - zz))), est = (k) => 0.62 * Math.max(0, Math.hypot(px(k) - zx, pz(k) - zz) - zr);
        cost.fill(1e9); from.fill(-1); const hk = [], hv = []; // a heap
        const push = (v, k) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hv[p] <= v) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
        const pop = () => { const r = hk[0], k = hk.pop(), v = hv.pop(), m = hk.length; if (m) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= m) break; if (c + 1 < m && hv[c + 1] < hv[c]) c++; if (hv[c] >= v) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; } return r; };
        A.forEach((d) => { cost[d.k] = gate.has(d.k) ? 0 : 900; push(cost[d.k] + est(d.k), d.k); }); const done = new Uint8Array(n); let end = -1; // a gate already in use is the better one
        while (hk.length) {
          const k = pop(); if (done[k]) continue; done[k] = 1; if (goal.has(k)) { end = k; break; } const i = k % NX, j = (k / NX) | 0, road = adj.get(k);
          for (let q = 0; q < 8; q++) {
            const a = i + D8[q][0], b = j + D8[q][1]; if (a < 1 || b < 1 || a >= NX - 1 || b >= NZ - 1) continue; const m = b * NX + a; if (!C[m] || done[m]) continue; const on = road && road.has(m);
            if (q > 3 && !on) { const x = adj.get(j * NX + a); if (x && x.has(b * NX + i)) continue; } // would cross another road without a junction
            const d = q > 3 ? S * 1.4142 : S, g = Math.abs(B[m] - B[k]) / d / 0.05; let e = d * (C[k] + C[m]) * 0.5 * (1 + Math.min(g * g * 1.6, 60)) * (1 + Math.max(0, B[m] - 250) / 900); if (on) e = d * 0.62; else if (near[m] && !used[m]) e *= 1.9; else if (near[m] && used[k]) e *= 1.9;
            const v = cost[k] + e + (goal.has(m) && !gate.has(m) ? 900 : 0); if (v < cost[m]) { cost[m] = v; from[m] = k; push(v + est(m), m); }
          }
        }
        if (end < 0) return; gate.set(end, goal.get(end).g); let k = end; const way = [k]; while (from[k] >= 0) { link(k, from[k]); k = from[k]; way.push(k); } gate.set(k, src.get(k).g);
        way.forEach((k) => { used[k] = 1; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) near[k + b * NX + a] = 1; });
      });
      // stretches between junctions
      const node = (k) => gate.has(k) || adj.get(k).size !== 2, seen = new Set(), edges = [];
      adj.forEach((s, k) => { if (!node(k)) return; s.forEach((m) => { if (seen.has(k + ',' + m)) return; const L = [k]; let p = k, q = m; for (;;) { L.push(q); if (node(q)) break; const r = [...adj.get(q)].find((v) => v !== p); p = q; q = r; } seen.add(k + ',' + m); seen.add(L[L.length - 1] + ',' + L[L.length - 2]); edges.push(L); }); });
      const Y = new Map(), hub = new Map(); // height and place of each junction
      adj.forEach((s, k) => { if (!node(k)) return; const g = gate.get(k); if (g && s.size === 1) Y.set(k, 0); else { let v = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) v += Math.max(0, raw(px(k) + a * 120, pz(k) + b * 120)); Y.set(k, v / 9 < 0.5 ? 0 : v / 9); hub.set(k, { x: px(k), z: pz(k) }); } });
      const plans = edges.map((L) => {
        let P = L.map((k) => [px(k), pz(k)]); const a = L[0], b = L[L.length - 1], lead = (g) => [[g.x, g.z], [g.x + g.u[0] * 110, g.z + g.u[1] * 110], [g.x + g.u[0] * 220, g.z + g.u[1] * 220]];
        const ga = !hub.has(a), gb = !hub.has(b); if (ga) P = lead(gate.get(a)).concat(P.length > 2 ? P.slice(1) : P); if (gb) P = P.slice(0, P.length > 3 ? -1 : undefined).concat(lead(gate.get(b)).reverse());
        const i0 = ga ? 3 : 1, i1 = P.length - (gb ? 3 : 1); for (let t = 0; t < 14; t++) { const q = P.map((p) => p.slice()); for (let i = i0; i < i1; i++) for (let c = 0; c < 2; c++) P[i][c] = (q[i - 1][c] + 2 * q[i][c] + q[i + 1][c]) / 4; }
        const cv = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'); return { a, b, ga, gb, P: cv.getSpacedPoints(Math.max(2, Math.round(cv.getLength() / STEP))) };
      });
      // a junction with a street of its own at a gate that several roads share
      hub.forEach((h, k) => { if (!gate.has(k)) return; const g = gate.get(k), l = Math.hypot(h.x - g.x, h.z - g.z), cv = new THREE.CatmullRomCurve3([[g.x, g.z], [g.x + g.u[0] * l * 0.4, g.z + g.u[1] * l * 0.4], [h.x, h.z]].map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal'); gate.set(-k - 1, g); Y.set(-k - 1, 0); plans.push({ a: -k - 1, b: k, ga: true, gb: false, P: cv.getSpacedPoints(Math.max(3, Math.round(l / STEP))) }); });
      plans.forEach((e) => { for (let t = 0; t < 48; t++) { const q = e.P.map((p) => [p.x, p.z]); for (let i = 2; i < e.P.length - 2; i++) { e.P[i].x = (q[i - 1][0] + 2 * q[i][0] + q[i + 1][0]) / 4; e.P[i].z = (q[i - 1][1] + 2 * q[i][1] + q[i + 1][1]) / 4; } } }); // no sharp bends
      plans.forEach((e) => { e.s = [0]; for (let i = 1; i < e.P.length; i++) e.s.push(e.s[i - 1] + Math.hypot(e.P[i].x - e.P[i - 1].x, e.P[i].z - e.P[i - 1].z)); e.len = e.s[e.s.length - 1]; e.g = e.P.map((p) => { const v = raw(p.x, p.z); return v < 0.5 ? 0 : v; }); });
      const PAD = 150; for (let t = 0; t < 60; t++) plans.forEach((e) => { const d = Y.get(e.b) - Y.get(e.a), lim = GRADE * 0.9 * Math.max(1, e.len - 2 * PAD); if (Math.abs(d) <= lim) return; const x = (Math.abs(d) - lim) * Math.sign(d); if (hub.has(e.a)) Y.set(e.a, Y.get(e.a) + x * (hub.has(e.b) ? 0.5 : 1)); if (hub.has(e.b)) Y.set(e.b, Y.get(e.b) - x * (hub.has(e.a) ? 0.5 : 1)); });
      plans.forEach((e) => {
        const n = e.P.length, lo = e.g.slice(), hi = e.g.slice(), step = (i) => GRADE * (e.s[i] - e.s[i - 1]);
        for (let i = 1; i < n; i++) { lo[i] = Math.min(lo[i], lo[i - 1] + step(i)); hi[i] = Math.max(hi[i], hi[i - 1] - step(i)); } for (let i = n - 2; i >= 0; i--) { lo[i] = Math.min(lo[i], lo[i + 1] + step(i + 1)); hi[i] = Math.max(hi[i], hi[i + 1] - step(i + 1)); }
        const ya = Y.get(e.a), yb = Y.get(e.b), cone = (v, i) => { const da = GRADE * Math.max(0, e.s[i] - PAD), db = GRADE * Math.max(0, e.len - e.s[i] - PAD); return clamp(clamp(v, ya - da, ya + da), yb - db, yb + db); };
        let y = lo.map((v, i) => cone(v * 0.6 + hi[i] * 0.4, i)); for (let t = 0; t < 24; t++) { const q = y.slice(); for (let i = 1; i < n - 1; i++) y[i] = cone((q[i - 1] + 2 * q[i] + q[i + 1]) / 4, i); }
        e.P.forEach((p, i) => { p.y = Math.max(0, y[i]); p.w = 13; }); if (e.ga) e.P[0].gate = true; if (e.gb) e.P[n - 1].gate = true;
      });
      // within how many metres of a road is this? For keeping houses and rocks off it
      const cell = new Map(); plans.forEach((e) => e.P.forEach((p, i) => { if (!i) return; const o = e.P[i - 1]; for (let t = 0; t < 1; t += 0.34) { const x = o.x + (p.x - o.x) * t, z = o.z + (p.z - o.z) * t, k = Math.floor(x / 100) + ',' + Math.floor(z / 100); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(x, z); } }));
      const close = (x, z, r) => { const i = Math.floor(x / 100), j = Math.floor(z / 100); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = cell.get((i + a) + ',' + (j + b)); if (L) for (let k = 0; k < L.length; k += 2) if (Math.hypot(L[k] - x, L[k + 1] - z) < r) return true; } return false; };
      return { close, paths: plans.map((e) => e.P), plans, hubs: [...hub].map(([k, h]) => ({ x: h.x, z: h.z, y: Y.get(k), n: adj.get(k).size + (gate.has(k) ? 1 : 0) })) };
    },
    // how high the road surface lies on a point of its course
    deck(p) { return p.gate ? 0.1 : p.y + 0.45 + 1.15 * G.smoothstep(0, 8, p.y); }
  };
})();
