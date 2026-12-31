// What hangs on buildings and stands on their roofs, drawn as copies of a few small shapes near the camera: parapets, stair rooms, air conditioning, ducts and
// tanks within ROOF metres, balconies and wall units within WALL. Further off the facade shader (cityPatch in world.js) paints the same balconies and units on
// the same windows, from the same numbers: G.FIT.RULES holds them for both.
(function () {
  'use strict';
  const T = THREE, ROOF = 1100, WALL = 230, clamp = G.clamp;
  const ih = (a, b, c) => { let n = Math.imul(a, 1597334677) ^ Math.imul(b, 3812015801 | 0) ^ Math.imul(c, 2798796415 | 0); n = Math.imul(n ^ (n >>> 15), 2246822519 | 0); n ^= n >>> 13; return (n & 0xffffff) / 16777216; };
  G.FIT = {
    WALL,
    // i: number of the window along the wall and up, s: the building's number
    RULES: `bool hasBalcony(ivec2 i, int s){ return i.y > 0 && ihash(s, 0, 32) > 0.42 && ihash(i.x, s, 31) > 0.52; }
        bool hasUnit(ivec2 i, int s){ return i.y > 0 && ihash(i.x * 64 + i.y, s, 33) > 0.84 && !hasBalcony(i, s); }`
  };
  const balcony = (i, j, s) => j > 0 && ih(s, 0, 32) > 0.42 && ih(i, s, 31) > 0.52, unit = (i, j, s) => j > 0 && ih(i * 64 + j, s, 33) > 0.84 && !balcony(i, j, s);

  // from what the builder noted down (GB.note in world.js) to a list of copies: x, y, z, turn, three sizes, colour, all in the building's own frame
  const KIT = { box: 0, drum: 1 }, GREY = [0x9a9c9c, 0x84878a, 0xb2b2ac, 0x6f7376], TANK = [0xe8e8e2, 0x3a3a3a, 0x8a9aa8, 0x8a5a3a];
  G.FIT.roofs = function (gb, seed) {
    const L = [[], []], N = gb.N; if (!N) return null; const r = G.rng(seed >>> 0 || 1);
    N.forEach((q, n) => {
      if (!q.flat || q.w < 7 || q.d < 7 || q.y1 - q.y0 < 5) return; const y = q.y1, c = Math.cos(q.r), s = Math.sin(q.r), round = q.round, hw = q.w / 2 * (round ? 0.68 : 1), hd = q.d / 2 * (round ? 0.68 : 1), over = [];
      N.forEach((o, m) => { if (m === n || o.y0 > y + 1.2 || o.y1 < y + 0.8) return; const dx = o.x - q.x, dz = o.z - q.z, a = dx * c + dz * s, b = dz * c - dx * s; if (Math.abs(a) < hw + o.w / 2 && Math.abs(b) < hd + o.d / 2) over.push([a, b, o.w / 2, o.d / 2]); });
      const put = (k, a, b, w, h, d, col, up, turn) => { L[k].push(q.x + a * c - b * s, y + (up || 0), q.z + a * s + b * c, q.r + (turn || 0), w, h, d, col); };
      const free = (a, b, e, f) => { if (Math.abs(a) + e > hw - 1 || Math.abs(b) + f > hd - 1) return false; for (const o of over) if (Math.abs(a - o[0]) < e + o[2] + 0.3 && Math.abs(b - o[1]) < f + o[3] + 0.3) return false; over.push([a, b, e, f]); return true; };
      if (over.some((o) => o[2] > hw * 0.85 && o[3] > hd * 0.85)) return; // another storey or a pitched roof covers it
      if (!round && q.box) { const pc = q.wall, h = 0.7 + r() * 0.6; put(0, 0, -hd + 0.18, hw * 2, h, 0.36, pc); put(0, 0, hd - 0.18, hw * 2, h, 0.36, pc); put(0, -hw + 0.18, 0, 0.36, h, hd * 2 - 0.7, pc); put(0, hw - 0.18, 0, 0.36, h, hd * 2 - 0.7, pc); }
      const area = hw * hd * 4, big = area > 500, any = (w, d, f) => { for (let t = 0; t < 5; t++) { const a = (r() * 2 - 1) * (hw - 1.5 - w / 2), b = (r() * 2 - 1) * (hd - 1.5 - d / 2); if (free(a, b, w / 2, d / 2)) return f(a, b); } };
      any(big ? 5.5 : 3, big ? 7 : 3.6, (a, b) => { put(0, a, b, big ? 5.5 : 3, big ? 3.4 : 2.6, big ? 7 : 3.6, r() < 0.5 ? q.wall : r.pick(GREY)); if (big) put(0, a, b, 6, 0.25, 7.5, 0x77797b, 3.4); }); // the way up, or the lift gear
      if (big) for (let i = 0, m = Math.min(3, 1 + area / 900 | 0); i < m; i++) any(9, 3.6, (a, b) => { const t = r() < 0.5 ? 1.5 : 2.2, col = r.pick(GREY); for (let k = -1; k <= 1; k++) { put(0, a + k * 3, b, 2.5, t, 2.7, col, 0.3); put(1, a + k * 3, b, 1.9, 0.22, 1.9, 0x2c2e30, 0.3 + t); } }); // cooling plant with its fans
      if (big && r() < 0.6) { const l = Math.min(hw, 14) * (0.8 + r() * 0.6); any(l, 0.9, (a, b) => { put(0, a, b, l, 0.8, 0.8, 0xa9adae, 0.35); }); } // a duct
      const n2 = big ? r.int(1, 3) : r.int(1, 4); for (let i = 0; i < n2; i++) any(1.9, 1.9, (a, b) => { if (r() < 0.5) put(0, a, b, 1.3, 1.1, 1.0, r.pick(GREY)); else { const w = big ? 2.4 : 1.6; put(1, a, b, w, w * 1.05, w, r.pick(TANK), 0.5); put(0, a, b, w * 0.7, 0.5, w * 0.7, 0x5a5c5e); } });
    });
    return L[0].length ? L.map((l) => new Float32Array(l)) : null;
  };
  // balconies and wall units of one building, made the first time someone comes near
  function walls(b) {
    const L = [[], [], []]; b.walls.forEach((q) => {
      const cw = q.f[0], ch = q.f[1], s = Math.floor(q.f[3] + 0.5), P = q.P, y0 = q.y0, shop = q.f[2] > 1.1; let per = 0; if (L[0].length > 8 * 420) return;
      for (let e = 0; e < P.length; e++) { const A = P[e], B = P[(e + 1) % P.length], len = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / len, uz = (B[1] - A[1]) / len, yaw = Math.atan2(uz, ux);
        for (let i = Math.ceil(per / cw - 0.001); (i + 1) * cw <= per + len + 0.01; i++) for (let j = Math.max(1, Math.ceil(y0 / ch - 0.001)); (j + 1) * ch <= q.y1 + 0.05; j++) { if (shop && j * ch < 4.4) continue; const m = (i + 0.5) * cw - per, x = A[0] + ux * m, z = A[1] + uz * m;
          if (balcony(i, j, s)) L[0].push(x - uz * 0.02, j * ch, z + ux * 0.02, yaw, cw * 0.94, 1, 1, q.c); else if (unit(i, j, s)) L[1].push(x + ux * cw * 0.16 - uz * 0.2, j * ch + ch * 0.05, z + uz * cw * 0.16 + ux * 0.2, yaw, 0.85, 0.5, 0.4, 0xc9cac6); }
        if (shop && y0 < 1) for (let i = Math.ceil(per / 8.5 - 0.001); (i + 1) * 8.5 <= per + len + 0.01; i++) if (ih(i, s, 41) > 0.52) { const m = (i + 0.5) * 8.5 - per; L[2].push(A[0] + ux * m, 3.24, A[1] + uz * m, yaw, 7.9, 1, 1, AWN[(ih(i, s, 42) * 6) | 0]); }
        per += len; } });
    return L.map((l) => new Float32Array(l));
  }

  function balconyShape() { // out along z, one metre wide; made of boxes [x0, x1, y0, y1, z0, z1, brightness]
    const p = [], n = [], c = [], B = [[-0.5, 0.5, -0.09, 0.07, 0, 1.15, 0.9], [-0.5, 0.5, 0.07, 0.98, 1.08, 1.15, 1], [-0.5, -0.47, 0.07, 0.98, 0, 1.08, 0.95], [0.47, 0.5, 0.07, 0.98, 0, 1.08, 0.95]];
    B.forEach((q) => { const g = new T.BoxGeometry(q[1] - q[0], q[3] - q[2], q[5] - q[4]).toNonIndexed(); g.translate((q[0] + q[1]) / 2, (q[2] + q[3]) / 2, (q[4] + q[5]) / 2); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < 36; i++) c.push(q[6], q[6], q[6]); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  }
  // a sloping awning, one metre wide, a metre and a half out from the wall, with its loose front edge and open ends
  function awningShape() {
    const p = [], n = [], c = [], q = (a, b, d, e, k) => { const u = new T.Vector3().subVectors(new T.Vector3(...b), new T.Vector3(...a)), v = new T.Vector3().subVectors(new T.Vector3(...e), new T.Vector3(...a)), m = u.cross(v).normalize(); [a, b, d, a, d, e].forEach((w) => { p.push(...w); n.push(m.x, m.y, m.z); c.push(k, k, k); }); };
    for (let i = 0; i < 10; i++) { const x0 = -0.5 + i / 10, x1 = x0 + 0.1, k = i % 2 ? 2.2 : 1; q([x0, -0.62, 1.45], [x1, -0.62, 1.45], [x1, 0, 0], [x0, 0, 0], k); q([x0, 0, 0], [x1, 0, 0], [x1, -0.62, 1.45], [x0, -0.62, 1.45], k * 0.45); q([x0, -0.84, 1.45], [x1, -0.84, 1.45], [x1, -0.62, 1.45], [x0, -0.62, 1.45], k * 0.9); q([x1, -0.84, 1.445], [x0, -0.84, 1.445], [x0, -0.62, 1.445], [x1, -0.62, 1.445], k * 0.4); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  }
  const AWN = [0x6a1f1c, 0x1f3a2a, 0x22304e, 0x6b5a34, 0x3a3a3a, 0x7a3b1e];
  const _c = new T.Color();
  class Fittings {
    constructor(world) {
      this.w = world; this.fr = new T.Frustum(); this.pm = new T.Matrix4(); this.at = new T.Vector3(1e9, 0, 0); this.near = new T.Vector3(1e9, 0, 0); const box = new T.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); const drum = new T.CylinderGeometry(0.5, 0.5, 1, 10, 1); drum.translate(0, 0.5, 0);
      const mk = (g, max, fade, col, rail) => { const mat = new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0, vertexColors: !!col });
        mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat away = distance(cameraPosition, instanceMatrix[3].xyz); transformed *= smoothstep(${fade.toFixed(1)}, ${(fade * 0.9).toFixed(1)}, away);`);
          // on two houses in three the balcony has iron railings: the plain sides are cut into bars; where those get thinner than a pixel, every third pixel stands for them
          if (rail) { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRl; varying float vRk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRl = vec3(position.x * length(instanceMatrix[0].xyz), position.yz); vRk = step(0.36, fract(dot(instanceColor, vec3(13.7, 31.1, 57.3))));');
            sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRl; varying float vRk;').replace('#include <color_fragment>', `#include <color_fragment>
              if (vRk > 0.5 && vRl.y > 0.075) { float u = vRl.z > 1.07 ? vRl.x : vRl.z, w = max(fwidth(u), 1e-4), bars = mod(floor(gl_FragCoord.x), 3.0); if (vRl.y < 0.92 && vRl.y > 0.12 && (w < 0.03 ? fract(u / 0.12) > 0.24 : bars > 0.5)) discard; diffuseColor.rgb = vec3(0.035, 0.037, 0.04); }`); } };
        G.sunShadow(mat); mat.customProgramCacheKey = () => 'fit|' + fade + !!col + !!rail;
        const m = new T.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.count = 0; m.visible = false; m.max = max; m.M = new Float32Array(max * 16); m.K = new Float32Array(max * 3); m.n = 0; m.of = []; world.scene.add(m); return m; };
      this.box = mk(box, 16000, ROOF); this.drum = mk(drum, 6000, ROOF); this.bal = mk(balconyShape(), 5000, WALL, true, true); this.unit = mk(box, 1500, WALL); this.awn = mk(awningShape(), 1500, WALL, true); this.all = [this.box, this.drum, this.bal, this.unit, this.awn];
    }
    add(m, L, b) {
      const M = m.M, K = m.K, bc = b.rc, bs = b.rs, from = m.n; let n = from; for (let i = 0; i < L.length && n < m.max; i += 8, n++) {
        const k = n * 16, a = L[i + 3] + b.rot, c = Math.cos(a), s = Math.sin(a), X = L[i], Z = L[i + 2], sx = L[i + 4], sy = L[i + 5], sz = L[i + 6];
        M[k] = c * sx; M[k + 1] = 0; M[k + 2] = s * sx; M[k + 3] = 0; M[k + 4] = 0; M[k + 5] = sy; M[k + 6] = 0; M[k + 7] = 0; M[k + 8] = -s * sz; M[k + 9] = 0; M[k + 10] = c * sz; M[k + 11] = 0; M[k + 12] = b.ox0 + X * bc - Z * bs; M[k + 13] = b.oy0 + L[i + 1]; M[k + 14] = b.oz0 + X * bs + Z * bc; M[k + 15] = 1;
        _c.setHex(L[i + 7]); K[n * 3] = _c.r; K[n * 3 + 1] = _c.g; K[n * 3 + 2] = _c.b; } m.n = n; if (n > from) m.of.push({ from, n: n - from, x: b.x, y: b.h / 2, z: b.z, r: Math.hypot(b.hw, b.hd, b.h / 2) + 4, on: false });
    }
    // Everything round the camera is laid out in m.M and m.K, house by house; only the houses in view, and those a little beside it, are sent on. That is
    // done again when one comes into view that was left out
    send(m, cam, force) {
      const P = this.fr.planes, L = m.of; let need = force; for (let i = 0; i < L.length && !need; i++) { const h = L[i]; if (!h.on && this.sees(P, h, 0)) need = true; } if (!need) return;
      const A = m.instanceMatrix.array, C = m.instanceColor.array; let n = 0; for (let i = 0; i < L.length; i++) { const h = L[i]; h.on = this.sees(P, h, 5 + 0.3 * Math.hypot(h.x - cam.x, h.z - cam.z)); if (!h.on) continue; A.set(m.M.subarray(h.from * 16, (h.from + h.n) * 16), n * 16); C.set(m.K.subarray(h.from * 3, (h.from + h.n) * 3), n * 3); n += h.n; }
      m.count = n; m.visible = n > 0; if (!n) return; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true;
    }
    sees(P, h, more) { for (let k = 0; k < 4; k++) { const q = P[k]; if (q.normal.x * h.x + q.normal.y * h.y + q.normal.z * h.z + q.constant < -h.r - more) return false; } return true; }
    view(camera) {
      const cam = camera.position, was = this.on; this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const made = this.lay(cam); if (this.on) this.all.forEach((m, i) => this.send(m, cam, !was || (made & (i < 2 ? 1 : 2)) > 0));
    }
    // returns 1 when the roofs were laid out again, 2 for the walls
    lay(cam) {
      const w = this.w, up = cam.y - Math.max(0, w.rawHeight(cam.x, cam.z)); if (up > ROOF + 250) { if (this.on) { this.on = false; this.all.forEach((m) => { m.visible = false; }); this.at.x = this.near.x = 1e9; } return 0; } this.on = true;
      const far = this.at.distanceToSquared(cam) > 3600 || w.fitDirty, close = this.near.distanceToSquared(cam) > 400 || w.fitDirty; if (!far && !close) return 0; w.fitDirty = false;
      if (far) { this.at.copy(cam); const L = []; w.forNear(cam.x, cam.z, ROOF, (b) => { if (!b.fit || b.mesh || !b.alive) return; const d = Math.hypot(b.x - cam.x, b.z - cam.z, b.h - cam.y); if (d < ROOF + 80) L.push([d, b]); }); L.sort((a, b) => a[0] - b[0]); [this.box, this.drum].forEach((m) => { m.n = 0; m.of = []; }); L.forEach((e) => { this.add(this.box, e[1].fit[0], e[1]); this.add(this.drum, e[1].fit[1], e[1]); }); }
      if (close) { this.near.copy(cam); const L = []; if (up < 600) w.forNear(cam.x, cam.z, WALL, (b) => { if (!b.walls || b.mesh || !b.alive) return; const d = Math.hypot(b.x - cam.x, b.z - cam.z, Math.max(0, cam.y - b.h)) - Math.max(b.hw, b.hd); if (d < WALL + 20) L.push([d, b]); }); L.sort((a, b) => a[0] - b[0]); [this.bal, this.unit, this.awn].forEach((m) => { m.n = 0; m.of = []; }); L.forEach((e) => { const b = e[1], q = b.hang || (b.hang = walls(b)); this.add(this.bal, q[0], b); this.add(this.unit, q[1], b); this.add(this.awn, q[2], b); }); }
      return (far ? 1 : 0) + (close ? 2 : 0);
    }
  }
  G.Fittings = Fittings;
})();
