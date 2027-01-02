// Terrain engine: everything that makes the ground look like ground while costing the GPU as little as possible.
//  - heights: a 125 m grid with eroded valleys, river gorges and road cuttings, worked out once while the game loads
//  - mesh: a quadtree of patches (CDLOD). One draw call; triangles are spent near the camera and thinned out smoothly with distance
//  - surface: colours and bumps come from small repeating textures, which are cheaper than computing noise for every pixel
//  - trees: a fixed pool of flat tree pictures that follows the camera, in one draw call
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smoothstep = G.smoothstep;
  const TR = G.Terrain = {};
  TR.N = 1536; // cells along one side of the grid the land is worked out on
  const NF = TR.NF = TR.N * 2, W = NF + 1; // and of the finer one it is drawn and walked on

  // ---------- repeating noise
  // value noise that repeats every `per` cells, sampled over an n x n image
  function tileNoise(n, per, seed, out, amp) {
    const r = G.rng(seed), g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r();
    const xi = new Int32Array(n), xj = new Int32Array(n), xf = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * per / n, k = Math.floor(x), f = x - k; xi[i] = k % per; xj[i] = (k + 1) % per; xf[i] = f * f * f * (f * (f * 6 - 15) + 10); }
    for (let j = 0; j < n; j++) { const a = xi[j] * per, b = xj[j] * per, v = xf[j];
      for (let i = 0; i < n; i++) { const p = xi[i], q = xj[i], u = xf[i], s = g[a + p] + (g[a + q] - g[a + p]) * u, t = g[b + p] + (g[b + q] - g[b + p]) * u; out[j * n + i] += (s + (t - s) * v) * amp; } }
  }
  TR.tileNoise = tileNoise;
  const stretch = (a) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; } const k = 1 / (hi - lo); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; return a; };
  const tiled = (data, n, aniso) => { const t = new T.DataTexture(data, n, n, T.RGBAFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  // slope of a repeating height image, packed into two bytes
  const slopes = (h, n, k, d, c) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; d[o + c] = clamp(127.5 - (h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n]) * k, 0, 255); d[o + c + 1] = clamp(127.5 - (h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]) * k, 0, 255); } };

  // R: soft clouds of noise, G: fine grain, BA: bumps
  TR.detailTexture = function () {
    const n = 512, a = new Float32Array(n * n), b = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
    [4, 8, 16, 32, 64, 128].forEach((p, i) => tileNoise(n, p, 11 + i, a, Math.pow(0.56, i))); [64, 128, 256].forEach((p, i) => tileNoise(n, p, 31 + i, b, Math.pow(0.8, i)));
    stretch(a); stretch(b); slopes(a, n, 900, d, 2);
    for (let i = 0; i < a.length; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; }
    return tiled(d, n, 1);
  };
  // the roof of a wood seen from above. RG: bumps, B: height within the crown, A: a tint for each tree
  TR.crownTexture = function () {
    const n = 512, r = G.rng(77), h = new Float32Array(n * n), id = new Float32Array(n * n), d = new Uint8Array(n * n * 4), nz = new Float32Array(n * n);
    tileNoise(n, 64, 5, nz, 0.6); tileNoise(n, 128, 6, nz, 0.4);
    for (let k = 0; k < 620; k++) { const cx = r() * n, cy = r() * n, R = 11 + r() * 13, top = 0.6 + r() * 0.4, t = r();
      for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { const dx = x - cx, dy = y - cy, q = (dx * dx + dy * dy) / (R * R); if (q > 1) continue; const o = ((y + n) % n) * n + (x + n) % n, v = top * Math.sqrt(1 - q) * (0.72 + 0.5 * nz[o]); if (v > h[o]) { h[o] = v; id[o] = t; } } }
    slopes(h, n, 420, d, 0); for (let i = 0; i < h.length; i++) { d[i * 4 + 2] = clamp(h[i], 0, 1) * 255; d[i * 4 + 3] = id[i] * 255; }
    return tiled(d, n, 1);
  };

  // ---------- heights
  // twice as fine in both directions with a cubic B-spline, which never overshoots: flat ground stays exactly flat
  TR.refine = function (h, n) {
    const m = n * 2, a = n + 1, b = m + 1, t = new Float32Array(b * a), o = new Float32Array(b * b);
    for (let j = 0; j < a; j++) for (let i = 0; i < b; i++) { const k = i >> 1, r = j * a, p = h[r + k], q = h[r + Math.min(k + 1, n)]; t[j * b + i] = i & 1 ? (h[r + Math.max(k - 1, 0)] + h[r + Math.min(k + 2, n)] + 23 * (p + q)) / 48 : (h[r + Math.max(k - 1, 0)] + 4 * p + q) / 6; }
    for (let j = 0; j < b; j++) { const k = j >> 1, r0 = Math.max(k - 1, 0) * b, r1 = k * b, r2 = Math.min(k + 1, n) * b, r3 = Math.min(k + 2, n) * b; for (let i = 0; i < b; i++) o[j * b + i] = j & 1 ? (t[r0 + i] + t[r3 + i] + 23 * (t[r1 + i] + t[r2 + i])) / 48 : (t[r0 + i] + 4 * t[r1 + i] + t[r2 + i]) / 6; }
    return o;
  };
  // Water running downhill cuts valleys: each round finds where every point drains to, adds up the rain that passes
  // through it and wears it down towards its outlet. Leaves branching valleys with sharp ridges between them.
  TR.erode = function (h, n, rounds, K) {
    const a = n + 1, N2 = a * a, h0 = h.slice(), rec = new Int32Array(N2), len = new Float32Array(N2), area = new Float32Array(N2), ord = new Int32Array(N2), bins = new Int32Array(4098);
    const D = [-1, 1, -a, a, -a - 1, -a + 1, a - 1, a + 1];
    for (let it = 0; it < rounds; it++) {
      bins.fill(0); let cnt = 0;
      for (let i = 0; i < N2; i++) if (h[i] > 0.5) { bins[Math.min(4096, h[i] | 0) + 1]++; cnt++; }
      for (let i = 1; i < bins.length; i++) bins[i] += bins[i - 1];
      for (let i = 0; i < N2; i++) if (h[i] > 0.5) ord[bins[Math.min(4096, h[i] | 0)]++] = i; // lowest first
      area.fill(1);
      for (let q = 0; q < cnt; q++) { const i = ord[q], x = i % a; rec[i] = i; if (x === 0 || x === n || i < a || i >= N2 - a) continue; let best = 0; for (let k = 0; k < 8; k++) { const s = (h[i] - h[i + D[k]]) * (k < 4 ? 1 : 0.7071); if (s > best) { best = s; rec[i] = i + D[k]; len[i] = k < 4 ? 1 : 1.4142; } } }
      for (let q = cnt - 1; q >= 0; q--) { const i = ord[q]; if (rec[i] !== i) area[rec[i]] += area[i]; }
      for (let q = 0; q < cnt; q++) { const i = ord[q], o = rec[i]; if (o === i) continue; const f = K * Math.sqrt(Math.min(area[i], 900)) / len[i]; h[i] = (h[i] + f * Math.max(h[o], 0)) / (1 + f); h[i] += (h0[i] - h[i]) * 0.07; }
    }
    return area;
  };
  // distance (m) from every grid point to the nearest of some polylines, out to `reach`; val carries a value along the line
  TR.lineField = function (lines, n, size, reach) {
    const a = n + 1, c = size / n, half = size / 2, dist = new Float32Array(a * a).fill(1e9), val = new Float32Array(a * a);
    lines.forEach((P) => { for (let s = 0; s < P.length - 1; s++) { const p = P[s], q = P[s + 1], dx = q.x - p.x, dz = q.z - p.z, L2 = dx * dx + dz * dz || 1;
      const x0 = Math.max(0, Math.ceil((Math.min(p.x, q.x) - reach + half) / c)), x1 = Math.min(n, Math.floor((Math.max(p.x, q.x) + reach + half) / c)), z0 = Math.max(0, Math.ceil((Math.min(p.z, q.z) - reach + half) / c)), z1 = Math.min(n, Math.floor((Math.max(p.z, q.z) + reach + half) / c));
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = i * c - half - p.x, z = j * c - half - p.z, t = clamp((x * dx + z * dz) / L2, 0, 1), d = Math.hypot(x - dx * t, z - dz * t), o = j * a + i; if (d < dist[o]) { dist[o] = d; val[o] = (p.y || 0) + ((q.y || 0) - (p.y || 0)) * t; } } } });
    return { dist, val };
  };
  // The mountains as running water left them: worked out beforehand by tools/land/erode.py and kept as a change of height for every
  // point of the finer grid. It loads before the world is built; without it the mountains are smooth, and everything still works.
  TR.loadRelief = async function () {
    try {
      const r = await fetch('img/land/relief.gz?v=1'); if (!r.ok) return; const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const a = TR.N + 1; if (b.byteLength !== W * W + a * a) return;
      TR.relief = new Int8Array(b, 0, W * W); TR.flow = new Uint8Array(b, W * W, a * a);
    } catch (e) { /* smooth mountains */ }
  };
  // twice as fine on the same triangles, so flat ground and road cuttings stay as they are, plus the relief
  TR.sharpen = function (h) {
    const n = TR.N, a = n + 1, o = new Float32Array(W * W), e = TR.relief; let up = new Int32Array(W), row = new Int32Array(W);
    for (let j = 0; j < W; j++) { const r = (j >> 1) * a, s = j & 1 ? r + a : r;
      for (let i = 0; i < W; i++) { const k = i >> 1, q = i & 1, v = j & 1 ? (h[r + k + q] + h[s + k]) / 2 : (h[r + k] + h[r + k + q]) / 2, p = j * W + i; if (e) row[i] = e[p] + (i ? row[i - 1] - up[i - 1] : 0) + up[i]; o[p] = v + row[i]; }
      const t = up; up = row; row = t; }
    TR.relief = null; return o;
  };
  // RG: slope of the ground, B: how sheltered a point is (hollows are dark), A: height around the waterline
  TR.geoTexture = function (h, cell, sea) {
    const d = new Uint8Array(W * W * 4), half = NF / 8, lowW = half + 1, low = new Float32Array(lowW * lowW), t = new Float32Array(lowW * lowW);
    for (let j = 0; j <= half; j++) for (let i = 0; i <= half; i++) low[j * lowW + i] = h[j * 8 * W + i * 8];
    for (let p = 0; p < 2; p++) { const s = p ? t : low, o = p ? low : t, st = p ? lowW : 1; for (let j = 0; j <= half; j++) for (let i = 0; i <= half; i++) { const e = p ? j : i, k = j * lowW + i, m = e > 0 ? st : 0, q = e < half ? st : 0; o[k] = (s[k - m] + 2 * s[k] + s[k + q]) / 4; } }
    for (let j = 0; j < W; j++) { const fz = j / 8, jz = Math.min(half - 1, fz | 0), v = fz - jz;
      for (let i = 0; i < W; i++) { const k = j * W + i, o = k * 4, e = h[k], sx = (h[k + (i < NF ? 1 : 0)] - h[k - (i ? 1 : 0)]) / (2 * cell), sz = (h[k + (j < NF ? W : 0)] - h[k - (j ? W : 0)]) / (2 * cell), l = 1 / Math.sqrt(sx * sx + sz * sz + 1);
        const fx = i / 8, ix = Math.min(half - 1, fx | 0), u = fx - ix, q = jz * lowW + ix, av = (low[q] * (1 - u) + low[q + 1] * u) * (1 - v) + (low[q + lowW] * (1 - u) + low[q + lowW + 1] * u) * v;
        d[o] = 127.5 - sx * l * 127 + 0.5; d[o + 1] = 127.5 - sz * l * 127 + 0.5; d[o + 2] = clamp(150 + (e - av) * 1.1, 40, 255); d[o + 3] = clamp((e - sea) / 24 + 0.5, 0, 1) * 255; } }
    const x = new T.DataTexture(d, W, W, T.RGBAFormat, T.UnsignedByteType); x.magFilter = T.LinearFilter; x.minFilter = T.LinearMipmapLinearFilter; x.generateMipmaps = true; x.needsUpdate = true; return x;
  };

  // ---------- shared shader pieces
  TR.U = { tDet: { value: null }, tGeo: { value: null }, uCloudT: { value: 0 }, tPaved: { value: new T.DataTexture(new Uint8Array(1), 1, 1, T.RedFormat, T.UnsignedByteType) } }; // tPaved: ground wholly under streets and blocks, see World._paved
  // cloud shade drifting over land, sea and trees
  TR.CLOUDS = 'float cloudShade(vec2 p){ vec2 q = p * 0.000052 + uCloudT * vec2(0.00042, 0.00017); float c = texture2D(tDet, q).r; if (cameraPosition.y > 25000.0) c = mix(c, textureLod(tDet, q * 0.071, 0.0).r, smoothstep(25000.0, 120000.0, cameraPosition.y)); return 1.0 - 0.55 * smoothstep(0.55, 0.66, c); }';

  // ---------- mesh
  const Q = 16; // quads along one side of a patch
  class Land {
    // far: { n, lo, hi } for ground whose heights are worked out in the shader (the other countries) instead of read from `heights`
    constructor(scene, heights, size, mat, far) {
      this.size = size; this.cell = far ? size / (far.n * Q) : size / NF; this.reach = 1e9; this.leaf = this.cell * Q; this.range = 8000; this.cap = 1024;
      const pos = [], idx = []; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) pos.push(i, 0, j);
      for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + Q + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
      this.nodes = new T.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); this.nodes.setUsage(T.DynamicDrawUsage); g.setAttribute('iNode', this.nodes); g.instanceCount = 0; this.geo = g;
      if (!far) { const tex = this.tex = new T.DataTexture(heights, W, W, T.RedFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true; }
      const m = this.mesh = new T.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = far ? 81 : 80; scene.add(m); // after buildings, trees and aircraft: the ground is dear, and they hide much of it
      // lowest and highest ground in every patch, level by level
      this.lv = []; let n = far ? far.n : NF / Q, lo = far ? far.lo : new Float32Array(n * n).fill(1e9), hi = far ? far.hi : new Float32Array(n * n).fill(-1e9);
      if (!far) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let y = 0; y <= Q; y++) for (let x = 0; x <= Q; x++) { const v = heights[(j * Q + y) * W + i * Q + x], k = j * n + i; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      this.lv.push({ n, lo, hi });
      while (n > 3) { const s = n / 2, a = new Float32Array(s * s), b = new Float32Array(s * s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const k = j * 2 * n + i * 2; a[j * s + i] = Math.min(lo[k], lo[k + 1], lo[k + n], lo[k + n + 1]); b[j * s + i] = Math.max(hi[k], hi[k + 1], hi[k + n], hi[k + n + 1]); } n = s; lo = a; hi = b; this.lv.push({ n, lo, hi }); }
      this.fr = new T.Frustum(); this.box = new T.Box3(); this.m4 = new T.Matrix4(); this.p = new T.Vector3();
    }
    _add(L, i, j) { if (this.cnt >= this.cap) return; const s = this.leaf * (1 << L), a = this.nodes.array, o = this.cnt++ * 4; a[o] = i * s - this.size / 2; a[o + 1] = j * s - this.size / 2; a[o + 2] = this.cell * (1 << L); a[o + 3] = L === this.lv.length - 1 ? 1e9 : this.range * (1 << L); }
    _pick(L, i, j) {
      const l = this.lv[L], k = j * l.n + i, s = this.leaf * (1 << L), b = this.box, h = this.size / 2;
      if (l.hi[k] < -30) return; // sea bed too deep to be seen
      b.min.set(i * s - h, l.lo[k], j * s - h); b.max.set((i + 1) * s - h, l.hi[k], (j + 1) * s - h);
      const away = b.distanceToPoint(this.p); if (away > this.reach) return; // lost in the haze
      const y0 = b.min.y; if (away > 30000 || s > 30000) { const X = Math.max(Math.abs(b.min.x - this.p.x), Math.abs(b.max.x - this.p.x)), Z = Math.max(Math.abs(b.min.z - this.p.z), Math.abs(b.max.z - this.p.z)), d = Math.hypot(X, Z) + 2000; b.min.y -= d * d / 1.27e7; } // sunk below the horizon
      if (!this.fr.intersectsBox(b)) return; b.min.y = y0;
      if (L === 0 || away > this.range * (1 << (L - 1))) { this._add(L, i, j); return; } // far enough for the coarser patch
      const qx = this.p.x > (i + 0.5) * s - h ? 1 : 0, qz = this.p.z > (j + 0.5) * s - h ? 1 : 0; // nearest quarter first, so that hills hide what is behind them before it is worked out
      this._pick(L - 1, i * 2 + qx, j * 2 + qz); this._pick(L - 1, i * 2 + 1 - qx, j * 2 + qz); this._pick(L - 1, i * 2 + qx, j * 2 + 1 - qz); this._pick(L - 1, i * 2 + 1 - qx, j * 2 + 1 - qz);
    }
    // flat water: a tile wherever a patch, or one beside it, dips below `level`. Beyond the home map the ocean sheet takes over
    seaGeometry(level) {
      const { n, lo } = this.lv[1], pos = [], idx = [], s = this.leaf * 2, h = this.size / 2, wet = (i, j) => i >= 0 && j >= 0 && i < n && j < n && lo[j * n + i] < level;
      const quad = (x0, z0, x1, z1) => { const k = pos.length / 3; pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let w = false; for (let y = -1; y <= 1 && !w; y++) for (let x = -1; x <= 1; x++) if (wet(i + x, j + y)) { w = true; break; } if (w) quad(i * s - h, j * s - h, (i + 1) * s - h, (j + 1) * s - h); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); return g;
    }
    // choose the patches for this view; call once the camera has its final place for the frame
    // reach: how far away ground can still be made out through the haze
    update(cam, reach) {
      this.reach = reach || 1e9; this.p.copy(cam.position); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.cnt = 0;
      const t = this.lv.length - 1, n = this.lv[t].n, S = this.leaf * (1 << t), h = this.size / 2, T0 = this.tops || (this.tops = Array.from({ length: n * n }, (_, k) => ({ i: k % n, j: Math.floor(k / n), d: 0 })));
      T0.forEach((q) => { q.d = Math.hypot((q.i + 0.5) * S - h - this.p.x, (q.j + 0.5) * S - h - this.p.z); }); T0.sort((a, b) => a.d - b.d); for (let k = 0; k < T0.length; k++) this._pick(t, T0[k].i, T0[k].j);
      this.geo.instanceCount = this.cnt; this.mesh.visible = this.cnt > 0; this.nodes.clearUpdateRanges(); this.nodes.addUpdateRange(0, this.cnt * 4); this.nodes.needsUpdate = true;
    }
  }
  TR.Land = Land;
  TR.LAND_PARS = `attribute vec4 iNode; uniform highp sampler2D tH; varying vec3 vTp;
    /* the finest patches have cells of half the size */ float landH(vec2 w){ return texelFetch(tH, clamp(ivec2(floor(w / ${(192000 / NF).toFixed(4)} + ${(NF / 2 + 0.5).toFixed(1)})), ivec2(0), ivec2(${NF})), 0).r; }`;
  // odd vertices slide onto their even neighbours as a patch nears the end of its range, so detail never pops or cracks
  TR.LAND_VERT = `vec2 lw = iNode.xy + position.xz * iNode.z; float lh = landH(lw);
    float lk = clamp((distance(vec3(lw.x, lh, lw.y), cameraPosition) / iNode.w - 0.86) / 0.12, 0.0, 1.0);
    vec2 le = lw - mod(position.xz, 2.0) * iNode.z; lh = mix(lh, landH(le), lk); lw = mix(lw, le, lk);
    vec3 transformed = vec3(lw.x, lh, lw.y); vTp = transformed; transformed = bend(transformed);`;

  // ---------- trees
  // pictures: four clumps and four single trees from the side (top half), the same from above (bottom half)
  function treeAtlas() {
    const S = 256, W = S * 8, H = S * 2, o = new Uint8Array(W * H * 4), r = G.rng(2024); let X0 = 0, Y0 = 0;
    // the empty pixels are black: the shader divides by how much of a pixel is leaf, so no dark rim is left round a tree far off
    const px = (x, y, c, l) => { x = Math.round(x); y = Math.round(y); if (x < 2 || y < 2 || x > S - 3 || y > S - 2) return; const k = ((Y0 + y) * W + X0 + x) * 4; o[k] = clamp(c[0] * l, 0, 255); o[k + 1] = clamp(c[1] * l, 0, 255); o[k + 2] = clamp(c[2] * l, 0, 255); o[k + 3] = 255; };
    const leaf = (x, y, c, l, n) => { const a = r() * 6.283, dx = Math.cos(a), dy = Math.sin(a) * 0.7; for (let i = 0; i < n; i++) { px(x + dx * i * 0.8, y + dy * i * 0.8, c, l); px(x + dx * i * 0.8 + 1, y + dy * i * 0.8, c, l * 0.94); } };
    const limb = (x0, y0, x1, y1, w0, w1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const t = i / n, w = w0 + (w1 - w0) * t; for (let q = -w; q <= w; q++) px(x0 + (x1 - x0) * t + q, y0 + (y1 - y0) * t, [92, 78, 60], 0.55 + 0.35 * (0.5 - q / (2 * w + 0.1)) + r() * 0.15); } };
    // a crown is a heap of leafy boughs, drawn from the back to the front, each lit from above and dark underneath
    const boughs = (list, col, flat) => { list.sort((p, q) => p.z - q.z).forEach((b) => { const n = b.r * b.r * 0.95 | 0; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.pow(r(), 0.6), ux = Math.cos(a) * d, uy = Math.sin(a) * d, up = flat ? 0.5 + (1 - d) * 0.6 : 0.62 - uy * 0.62, l = (0.42 + 0.62 * up) * (0.72 + 0.28 * b.z) * b.l * (0.82 + r() * 0.36); if (d > 0.86 && r() < 0.45) continue; leaf(b.x + ux * b.r, b.y + uy * b.r * (flat ? 1 : 0.82), col, l, 2 + r() * 2 | 0); } }); };
    const broad = (cx, base, w, h, col) => { limb(cx, base, cx + (r() - 0.5) * 5, base - h * 0.5, w * 0.03 + 1, w * 0.018 + 0.6); for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.9; limb(cx, base - h * (0.26 + r() * 0.14), cx + Math.sin(a) * w * 0.34, base - h * (0.5 + r() * 0.2), 1.6, 0.7); }
      const L = []; for (let i = 0; i < 34; i++) { const a = r() * 6.283, d = Math.sqrt(r()), y = Math.sin(a) * d, wide = 1 - 0.35 * Math.max(0, -y); L.push({ x: cx + Math.cos(a) * d * w * 0.37 * wide, y: base - h * 0.61 + y * h * 0.29, z: r(), r: w * (0.075 + r() * 0.06), l: 0.9 + r() * 0.25 }); } boughs(L, col); };
    const fir = (cx, base, w, h, col) => { limb(cx, base, cx, base - h * 0.9, w * 0.025 + 1, 0.6); const n = 26; for (let k = 0; k < n; k++) { const t = k / (n - 1), y = base - h * (0.09 + 0.9 * t), ww = w * 0.5 * Math.pow(1 - t, 0.85) * (0.78 + r() * 0.36) + 1.2;
      for (let q = 0; q < 9; q++) { const u = r() * 2 - 1, len = ww * (0.55 + 0.45 * r()), side = u < 0 ? -1 : 1, m = Math.ceil(len * 1.5); for (let i = 0; i < m; i++) { const e = i / m, x = cx + side * e * len, yy = y + e * e * h * 0.05 + (1 - Math.abs(u)) * 3 - 2; leaf(x, yy + r() * h * 0.018, col, (0.5 + 0.5 * e) * (0.75 + r() * 0.4) * (0.8 + 0.3 * t) * (side < 0 ? 1.08 : 0.9), 2); } } } };
    const topB = (cx, cy, R, col) => { const L = []; for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.74; L.push({ x: cx + Math.cos(a) * d * R, y: cy + Math.sin(a) * d * R, z: 1 - d * d + r() * 0.3, r: R * (0.24 + r() * 0.1), l: 0.85 + 0.35 * (1 - d) + r() * 0.12 }); } boughs(L, col, true); };
    const topF = (cx, cy, R, col) => { for (let t = 0; t < 5; t++) for (let k = 0; k < 15; k++) { const a = k / 15 * 6.283 + t * 0.7 + r() * 0.2, len = R * (1 - t * 0.19) * (0.8 + r() * 0.25); for (let i = 0; i < len; i++) for (let q = 0; q < 2; q++) { const w = (r() - 0.5) * (2.5 + len * 0.16 * (1 - i / len)); leaf(cx + Math.cos(a) * i - Math.sin(a) * w, cy + Math.sin(a) * i + Math.cos(a) * w, col, (0.42 + 0.13 * t) * (0.8 + r() * 0.4), 2); } } };
    const OAK = [[86, 104, 52], [76, 98, 50], [94, 104, 56], [82, 100, 48]], FIR = [[52, 70, 44], [58, 74, 46], [48, 66, 46], [60, 74, 42]];
    for (let k = 0; k < 8; k++) { const con = k % 2 === 0, clump = k < 4, C = con ? FIR : OAK; X0 = k * S; Y0 = 0;
      const n = clump ? 7 : 1; for (let i = 0; i < n; i++) { const u = clump ? 0.14 + 0.72 * ((i * 3 + 1) % n) / (n - 1) + (r() - 0.5) * 0.08 : 0.5, hh = clump ? 130 + r() * 78 : 232, ww = con ? hh * 0.40 : hh * 0.80; (con ? fir : broad)(clamp(u * S, ww * 0.46, S - ww * 0.46), S - 2, ww, hh, C[(r() * 4) | 0]); }
      Y0 = S; if (clump) for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 26 + i * 7.6 : 0; (con ? topF : topB)(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, con ? 22 + r() * 9 : 30 + r() * 10, C[(r() * 4) | 0]); } else (con ? topF : topB)(S / 2, S / 2, con ? 56 : 96, C[0]); }
    const t = new T.DataTexture(o, W, H, T.RGBAFormat, T.UnsignedByteType); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  // Every tree stands still: two upright pictures crossed at right angles and one lying flat at the height of the crown, all fixed to
  // the ground. Whichever of them is seen edge-on fades away, so nothing ever turns to follow the camera.
  const VS = `attribute float iRow; uniform highp sampler2D tPos; uniform float uFar; uniform float uNear; varying float vDist; varying vec2 vT; varying vec2 vQ; varying float vSeen; varying float vShade; varying vec3 vN; varying vec3 vW;
    #include <common>
    #include <fog_pars_vertex>
    #include <logdepthbuf_pars_vertex>
    void main(){
      ivec2 at = ivec2(gl_VertexID / 12, int(iRow + 0.5)); vec4 iPos = texelFetch(tPos, at, 0); vec2 iVar = vec2(floor(iPos.w / 100.0), fract(dot(floor(iPos.xz * 2.0), vec2(0.6180339, 0.7548777)))); iPos.w = mod(iPos.w, 100.0);
      vec3 c = iPos.xyz, e = cameraPosition - c; float d = length(e), s = iPos.w * smoothstep(uFar, uFar * 0.82, d); e /= max(d, 0.01);
      float yaw = iVar.y * 6.2832, cy = cos(yaw), sy = sin(yaw), flatP = step(1.5, position.z); vec3 rt = position.z < 0.5 ? vec3(cy, 0.0, sy) : vec3(-sy, 0.0, cy), p; vQ = position.xy;
      float face = abs(dot(normalize(e.xz + vec2(1e-4)), vec2(-rt.z, rt.x)));
      if (flatP > 0.5) { p = c + vec3(cy * position.x - sy * position.y * 0.5, 0.56 - 0.18 * dot(position.xy, position.xy), sy * position.x + cy * position.y * 0.5) * s; vSeen = smoothstep(0.36, 0.56, e.y); } // seen from above: the crowns
      else { p = c + rt * position.x * s; p.y += (position.y + 0.985) * s * 0.5; vSeen = smoothstep(0.16, 0.46, face) * smoothstep(0.84, 0.64, e.y); }
      vT = vec2((iVar.x + vQ.x * 0.98 + 0.5) / 8.0, (flatP > 0.5 ? 0.75 : 0.25) - position.y * 0.245); vShade = 0.78 + 0.44 * fract(iVar.y * 7.3); vW = p;
      vN = normalize(vec3(p.x - c.x, (p.y - c.y - s * 0.42) * 0.9, p.z - c.z) / max(s, 0.01) * 2.0 + e * 0.35 + vec3(0.0, 0.55, 0.0)); vDist = d; if (vSeen < 0.3 || d < uNear - 46.0) s = 0.0;
      vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition; if (s <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      #include <logdepthbuf_vertex>
      #include <fog_vertex>
    }`;
  // near and far trees are lit alike
  TR.LIT = `vec3 treeLit(vec3 vN, vec3 vW, vec3 d){ vec3 n = normalize(vN); float l = max(dot(n, uSun) * 0.66 + 0.34, 0.06) * cloudShade(vW.xz), ws = 1.0, ls = landSun(vW); l *= ls; if (uWx[0].x > 0.5) ws = wxGet(d).w; l *= ws; ws *= 0.45 + 0.55 * ls;
      return vec3(0.85, 0.83, 0.92) * 1.75 * (uWx[${G.WX.S0 + 4}].rgb * vec3(1.02, 0.94, 0.82) * l * 1.25 + uWx[${G.WX.S0 + 3}].rgb * mix(vec3(0.27, 0.28, 0.22), vec3(0.42, 0.52, 0.66), n.y * 0.5 + 0.5) * (0.38 + 0.62 * ws)); }`;
  TR.treeLight = (pars, look, lit) => `uniform sampler2D tDet; uniform float uCloudT; uniform vec3 uSun; ${pars} varying float vSeen; varying float vShade; varying vec3 vN; varying vec3 vW;
    #include <common>
    #include <fog_pars_fragment>
    #include <logdepthbuf_pars_fragment>
    ${TR.CLOUDS} ${TR.LIT}
    void main(){
      ${look}
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4(t.rgb * ${lit || 'treeLit(vN, vW, vFogW) * vShade'}, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  const FS = TR.treeLight('uniform sampler2D tTree; uniform vec2 uAtlas; uniform float uNear; varying vec2 vT; varying float vDist;', `vec4 t = texture2D(tTree, vT); vec2 px = fwidth(vT * uAtlas); float a = t.a * (1.0 + 0.3 * max(0.0, log2(max(px.x, px.y)))); if (a * vSeen < 0.42) discard; t.rgb /= max(t.a, 0.05); t.rgb = mix(t.rgb, dot(t.rgb, vec3(0.3, 0.6, 0.1)) * vec3(0.92, 1.0, 0.56), 0.45) * 0.97; t.rgb *= 1.0 - 0.30 * smoothstep(0.08, 0.30, t.g); /* leaves are duller from the air than in the hand */
      if (vDist < uNear && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) <= smoothstep(uNear, uNear - 45.0, vDist)) discard; /* js/flora.js draws it there */`);
  const CELL = 500, GRID = 20, SIDE = 14, PER = SIDE * SIDE; // 20 x 20 squares of 500 m, each with room for 196 trees
  // Each square is a row of a small picture that holds its trees (x, y, z, size + 100 * picture). One vertex buffer holds the shape of
  // a whole square and is drawn once for every square the camera can see, nearest first, so trees behind it cost nothing.
  class Trees {
    // plant(x, z, rnd) returns null or [size in metres, picture 0-7]
    constructor(scene, heightAt, plant, fixed) {
      this.heightAt = heightAt; this.plant = plant; this.scene = scene; this.far = { value: 4600 }; this.near = { value: 0 }; this.per = PER; // near: within this many metres js/flora.js draws the trees
      this.fr = new T.Frustum(); this.pm = new T.Matrix4(); this.ball = new T.Sphere(); this.has = new Float64Array(GRID * GRID).fill(NaN); this.hasZ = new Float64Array(GRID * GRID).fill(NaN); this.live = 0; this.vis = [];
      this.mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: VS, fragmentShader: FS, fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { tTree: { value: treeAtlas() }, tDet: TR.U.tDet, uCloudT: TR.U.uCloudT, uSun: { value: G.SUN }, uFar: this.far, uNear: this.near, uAtlas: { value: new T.Vector2(2048, 512) } }) });
      // the shadow each tree throws: its own outline laid on the ground, away from the sun
      this.shMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, uniforms: { tTree: this.mat.uniforms.tTree, uSun: { value: G.SUN } },
        vertexShader: `attribute float iRow; uniform highp sampler2D tPos; uniform vec3 uSun; varying vec2 vT; varying float vK;
          #include <common>
          #include <logdepthbuf_pars_vertex>
          void main(){ ivec2 at = ivec2(gl_VertexID / 4, int(iRow + 0.5)); vec4 iPos = texelFetch(tPos, at, 0); vec2 iVar = vec2(floor(iPos.w / 100.0), fract(dot(floor(iPos.xz * 2.0), vec2(0.6180339, 0.7548777)))); iPos.w = mod(iPos.w, 100.0); vec3 c = iPos.xyz; float d = distance(cameraPosition, c), s = iPos.w, k = smoothstep(2600.0, 1700.0, d) * smoothstep(0.08, 0.2, uSun.y); vec2 l = normalize(uSun.xz + vec2(1e-4)); float len = min(length(uSun.xz) / max(uSun.y, 0.05), 3.5);
            vec3 p = c + vec3(-l.y, 0.0, l.x) * position.x * s; p.xz -= l * position.y * s * max(len, 0.55); p.y += 0.6 + 0.004 * d + position.y * 0.3; vK = k; vT = vec2((iVar.x + position.x * 0.98 + 0.5) / 8.0, 0.5 - 0.004 - position.y * 0.49);
            p += normalize(cameraPosition - p) * min(1.2, d * 0.01); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = k <= 0.0 || s <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
            #include <logdepthbuf_vertex>
          }`,
        fragmentShader: `uniform sampler2D tTree; varying vec2 vT; varying float vK;
          #include <common>
          #include <logdepthbuf_pars_fragment>
          void main(){ float a = smoothstep(0.15, 0.6, texture2D(tTree, vT, 1.0).a) * vK * 0.55; if (a < 0.02) discard;
            #include <logdepthbuf_fragment>
            gl_FragColor = vec4(vec3(1.0 - a) + vec3(0.0, 0.01, 0.03) * a, 1.0); }` });
      // park trees never move: they fill the rows after the roaming squares, each row a cluster of neighbours
      const cell = new Map(), rows = []; fixed.forEach((p) => { const k = Math.floor(p[0] / 600) + ',' + Math.floor(p[1] / 600) + (p[3] ? 's' : ''); let a = cell.get(k); if (!a) cell.set(k, a = []); a.push(p); });
      cell.forEach((a) => { for (let i = 0; i < a.length; i += PER) rows.push(a.slice(i, i + PER)); });
      const R0 = GRID * GRID, R = this.rows = R0 + rows.length, A = this.data = new Float32Array(R * PER * 4); this.count = new Uint16Array(R); this.at = new Float32Array(R * 4); // at: the ball round each row
      this.lim = new Float32Array(R).fill(1e9); rows.forEach((list, j) => { if (list[0][3]) this.lim[R0 + j] = 1800; // small street trees need not be seen from afar
        list.forEach((p, i) => A.set([p[0], heightAt(p[0], p[1]) - 0.3, p[1], p[2] * 13 + 100 * (5 + (i % 2) * 2)], ((R0 + j) * PER + i) * 4)); this.count[R0 + j] = list.length; this._ball(R0 + j); });
      this.tex = new T.DataTexture(A, PER, R, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; this.mat.uniforms.tPos = this.shMat.uniforms.tPos = { value: this.tex };
      this.m = this._mesh(this.mat, [0, 1, 2].flatMap((k) => [-0.5, -1, k, 0.5, -1, k, 0.5, 1, k, -0.5, 1, k]), R); this.sh = this._mesh(this.shMat, [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], R); this.sh.renderOrder = 1;
    }
    _mesh(mat, one, rows) {
      const g = new T.InstancedBufferGeometry(), nv = one.length / 3, P = new Float32Array(one.length * PER), I = []; for (let i = 0; i < PER; i++) { P.set(one, i * one.length); for (let k = 0; k < nv; k += 4) { const v = i * nv + k; I.push(v, v + 1, v + 2, v, v + 2, v + 3); } }
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(I); const row = new T.InstancedBufferAttribute(new Float32Array(rows), 1); row.setUsage(T.DynamicDrawUsage); g.setAttribute('iRow', row); g.instanceCount = 0;
      const m = new T.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; this.scene.add(m); return m;
    }
    _ball(s) {
      const A = this.data, n = this.count[s], o = s * PER * 4; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; if (!n) return;
      for (let i = o; i < o + n * 4; i += 4) { x0 = Math.min(x0, A[i]); x1 = Math.max(x1, A[i]); y0 = Math.min(y0, A[i + 1]); y1 = Math.max(y1, A[i + 1]); z0 = Math.min(z0, A[i + 2]); z1 = Math.max(z1, A[i + 2]); }
      this.at.set([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 60], s * 4); // 60 m more, for the trees themselves and their shadows
    }
    // just before a frame is drawn: which squares does this camera see?
    view(cam) {
      const V = this.vis, at = this.at, far = this.far.value, p = cam.position; V.length = 0;
      if (this.on) {
        cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        for (let s = 0; s < this.rows; s++) { if (!this.count[s]) continue; const o = s * 4, d = Math.hypot(at[o] - p.x, at[o + 1] - p.y, at[o + 2] - p.z) - at[o + 3]; if (d > far || d > this.lim[s]) continue; this.ball.center.set(at[o], at[o + 1], at[o + 2]); this.ball.radius = at[o + 3]; if (this.fr.intersectsSphere(this.ball)) V.push([d, s]); }
        V.sort((a, b) => a[0] - b[0]);
      }
      const put = (m, lim) => { const g = m.geometry, a = g.attributes.iRow; let n = 0; for (; n < V.length && V[n][0] < lim; n++) a.array[n] = V[n][1]; g.instanceCount = n; m.visible = n > 0; if (n) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; } };
      put(this.m, 1e9); put(this.sh, G.SUN.y > 0.08 ? 2600 : -1e9);
    }
    // pictures of the trees of js/flora.js instead of the simple ones
    useAtlas(tex, S) { const u = this.mat.uniforms; u.tTree.value.dispose(); u.tTree.value = tex; u.uAtlas.value.set(S * 8, S * 2); }
    // squares that come into reach replace the ones left behind; a few a frame, or all at once after a jump
    update(cam) {
      this.on = cam.y - Math.max(0, this.heightAt(cam.x, cam.z)) < this.far.value; if (!this.on) return;
      const cx = Math.floor(cam.x / CELL - GRID / 2 + 0.5), cz = Math.floor(cam.z / CELL - GRID / 2 + 0.5); if (cx === this.cx && cz === this.cz && !this.todo) return;
      let left = this.cx === undefined || Math.abs(cx - this.cx) > 3 || Math.abs(cz - this.cz) > 3 ? 1e9 : 4, n = 0; this.cx = cx; this.cz = cz; this.todo = false;
      for (let j = cz; j < cz + GRID; j++) for (let i = cx; i < cx + GRID; i++) {
        const s = ((j % GRID) + GRID) % GRID * GRID + ((i % GRID) + GRID) % GRID; if (this.has[s] === i && this.hasZ[s] === j) continue;
        if (left-- <= 0) { this.todo = true; j = 1e9; break; }
        this.has[s] = i; this.hasZ[s] = j; this._fill(s, i, j); n++;
      }
      if (n) this.fresh = true; if (this.fresh && !this.todo) { this.fresh = false; this.tex.needsUpdate = true; } // sent once, when the last of them is planted
    }
    // the ground there has changed: plant those squares again
    replant(x, z, r) { for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) this.has[((j % GRID) + GRID) % GRID * GRID + ((i % GRID) + GRID) % GRID] = NaN; this.todo = true; }
    _fill(s, ci, cj) {
      const rnd = G.rng((Math.imul(ci, 73856093) ^ Math.imul(cj, 19349663)) >>> 0 || 1), A = this.data, st = CELL / SIDE, o = s * PER; let k = o;
      for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const x = ci * CELL + (i + rnd()) * st, z = cj * CELL + (j + rnd()) * st, q = this.plant(x, z, rnd); if (!q) continue; const X = q[2] === undefined ? x : q[2], Z = q[3] === undefined ? z : q[3]; A[k * 4] = X; A[k * 4 + 1] = this.heightAt(X, Z) - (q[0] < 14 ? 0.3 : 0.6); A[k * 4 + 2] = Z; A[k * 4 + 3] = q[0] + 100 * q[1]; rnd(); k++; }
      this.live += k - o - this.count[s]; this.count[s] = k - o; for (; k < o + PER; k++) A[k * 4 + 3] = 0; this._ball(s);
    }
  }
  TR.Trees = Trees;
})();
