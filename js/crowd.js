// People on the pavements of the cities near the camera: walking round their block, some standing and talking, all of them running when a bomb falls.
// Simple figures of a few hundred triangles, drawn as copies of one shape; the legs and arms swing in the shader.
(function () {
  'use strict';
  const T = THREE, BS = 170, FAR = 170, HIGH = 160, H = 64.1, MAX = 220, clamp = G.clamp;
  const TOPS = [0x3b4a63, 0x8f3b35, 0xd8d3c4, 0x567d66, 0x2c2e34, 0x9aa6b5, 0xb8945f, 0x5a6d94, 0xe6e2da, 0x7a4d69, 0xaeb2a7, 0xc4643f], LEGS = [0x2c3650, 0x3a3e46, 0x6e6552, 0x465a80, 0x8f846c, 0x26262a, 0x54698c], SKIN = [0xc58f6c, 0xa8714c, 0x8a5a3a, 0xd9a582, 0x5f3d28], C = new T.Color();
  // parts: a ring of points for each height, joined; what: 0 top, 1 trousers, 2 skin, 3 hair, 4 shoes; limb: 0 body, 1 and 2 legs, 3 and 4 arms
  function figure() {
    const P = [], K = [], L = [], I = [], tube = (rows, what, limb, n) => { const o = P.length / 3; rows.forEach((r) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.2832; P.push(r[0] + Math.cos(a) * r[3], r[1], r[2] + Math.sin(a) * r[4]); K.push(r[5] === undefined ? what : r[5]); L.push(limb); } });
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = o + j * n + i, b = o + j * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); } const t = o + (rows.length - 1) * n; for (let i = 1; i < n - 1; i++) { I.push(t, t + i, t + i + 1); I.push(o, o + i + 1, o + i); } };
    tube([[0, 0.86, 0, 0.155, 0.105, 1], [0, 0.96, 0, 0.160, 0.115], [0, 1.10, 0, 0.145, 0.105], [0, 1.30, 0.01, 0.180, 0.120], [0, 1.42, 0, 0.175, 0.095], [0, 1.48, -0.01, 0.075, 0.065]], 0, 0, 8);
    tube([[0, 1.46, 0, 0.05, 0.05], [0, 1.55, 0.01, 0.052, 0.055], [0, 1.60, 0.02, 0.070, 0.085], [0, 1.68, 0.015, 0.078, 0.095]], 2, 0, 8); tube([[0, 1.62, -0.03, 0.078, 0.078], [0, 1.70, 0.0, 0.086, 0.102], [0, 1.76, 0.0, 0.066, 0.08], [0, 1.785, 0, 0.03, 0.04]], 3, 0, 8);
    [-1, 1].forEach((s) => { const x = s * 0.085, l = s < 0 ? 1 : 2, m = s < 0 ? 4 : 3; // an arm swings with the other leg
      tube([[x, 0.07, -0.01, 0.045, 0.05], [x, 0.30, -0.015, 0.058, 0.062], [x, 0.48, 0, 0.060, 0.065], [x, 0.70, 0, 0.075, 0.082], [x, 0.90, 0, 0.080, 0.095]], 1, l, 6); tube([[x, 0.0, 0.05, 0.047, 0.135], [x, 0.05, 0.045, 0.046, 0.125], [x, 0.09, 0.0, 0.040, 0.055]], 4, l, 6);
      const a = s * 0.215; tube([[a * 1.13, 0.80, 0.02, 0.03, 0.042, 2], [a * 1.12, 0.88, 0.015, 0.03, 0.035, 2], [a * 1.11, 0.90, 0.01, 0.040, 0.044], [a * 1.08, 1.13, 0, 0.045, 0.05], [a * 0.98, 1.36, 0, 0.055, 0.06], [a * 0.8, 1.43, 0, 0.04, 0.05]], 0, m, 6); });
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('kind', new T.Float32BufferAttribute(K, 1)); g.setAttribute('limb', new T.Float32BufferAttribute(L, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function material() {
    const m = new T.MeshLambertMaterial();
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float kind; attribute float limb; attribute vec4 iTop; attribute vec4 iLeg; attribute vec4 iSkin; varying vec3 vCl;
          void swing(inout vec3 p, inout vec3 n){ float ph = iTop.w, amp = iLeg.w; if (limb < 0.5) { p.y += (abs(cos(ph)) - 0.6) * 0.045 * min(amp, 1.0); float le = 0.10 * max(amp - 1.0, 0.0); p.z += (p.y - 0.9) * le; return; }
            bool leg = limb < 2.5; float sd = mod(limb, 2.0) > 0.5 ? 1.0 : -1.0, a = sin(ph) * sd * amp * (leg ? 0.46 : 0.40), piv = leg ? 0.92 : 1.40, mid = leg ? 0.48 : 1.13;
            float b = leg ? -(0.12 + max(0.0, cos(ph) * sd)) * 0.95 * amp : 0.18 + max(amp - 0.9, 0.0) * 2.0; if (p.y < mid) { float c = cos(b), q = sin(b), y = p.y - mid, z = p.z; p.y = mid + y * c + z * q; p.z = z * c - y * q; n.yz = vec2(n.y * c + n.z * q, n.z * c - n.y * q); }
            float c = cos(a), q = sin(a), y = p.y - piv, z = p.z; p.y = piv + y * c + z * q; p.z = z * c - y * q; n.yz = vec2(n.y * c + n.z * q, n.z * c - n.y * q); p.y += (abs(cos(ph)) - 0.6) * 0.045 * min(amp, 1.0); }`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 swP = position; swing(swP, objectNormal);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = swP; vCl = kind < 0.5 ? iTop.rgb : kind < 1.5 ? iLeg.rgb : kind < 2.5 ? iSkin.rgb : kind < 3.5 ? vec3(0.02, 0.014, 0.010) + iSkin.w * vec3(0.16, 0.10, 0.05) : vec3(0.02);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCl;').replace('#include <color_fragment>', 'diffuseColor.rgb = vCl;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.7;');
    };
    G.sunShadow(m); m.customProgramCacheKey = () => 'crowd'; return m;
  }
  class Crowd {
    constructor(world) {
      this.w = world; this.blocks = new Map(); this.last = 0; const g = figure(); this.at = {}; ['iTop', 'iLeg', 'iSkin'].forEach((k) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); this.at[k] = a; });
      const m = this.m = new T.InstancedMesh(g, material(), MAX); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.visible = false; m.receiveShadow = true; world.scene.add(m);
      // a soft dark patch under each of them
      const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
      const q = new T.PlaneGeometry(0.95, 0.95); q.rotateX(-Math.PI / 2); const s = this.sh = new T.InstancedMesh(q, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), MAX); s.instanceMatrix = m.instanceMatrix; s.frustumCulled = false; s.matrixAutoUpdate = false; s.count = 0; s.visible = false; world.scene.add(s);
    }
    // place on the way round a block, s metres along, o metres off the line: leaves it in u, v
    _way(b, s, o) { const L = 2 * H, k = Math.floor(s / L), t = s - k * L - H, h = H + o; if (k === 0) { this.u = t; this.v = -h; } else if (k === 1) { this.u = h; this.v = t; } else if (k === 2) { this.u = -t; this.v = h; } else { this.u = -h; this.v = -t; } this.u += b.i * BS; this.v += b.j * BS; }
    _make(c, i, j) {
      const w = this.w, b = { c, i, j, L: [] }, has = c.plain || c.blocks; if (!has.has(i + ',' + j) || c.one(i, j, i + 1, j) || c.one(i - 1, j, i, j) || c.one(i, j, i, j + 1) || c.one(i, j - 1, i, j)) return b;
      const P = 8 * H, N = 100, st = P / N, bad = []; let any = -1; for (let k = 0; k < N; k++) { this._way(b, k * st, 0); const a = c.plan.at(this.u, this.v); bad.push(!!w.collide({ x: a[0], y: 1, z: a[1] }, 1.1)); if (bad[k]) any = k; } // buildings that stand on the pavement
      const arcs = []; if (any < 0) arcs.push([0, P, true]); else { let s0 = -1; for (let q = 1; q <= N; q++) { const k = (any + q) % N; if (!bad[k]) { if (s0 < 0) s0 = any + q; } else if (s0 >= 0) { if (any + q - s0 > 4) arcs.push([s0 * st, (any + q - 1) * st, false]); s0 = -1; } } } if (!arcs.length) return b;
      const r = G.rng((Math.imul(i + 500, 73856093) ^ Math.imul(j + 500, 19349663) ^ (c.x | 0)) >>> 0 || 1), full = clamp(1.15 - Math.hypot(i, j) * BS / (c.r || 2000), 0.25, 1), n = Math.round((11 + 20 * r()) * full);
      for (let k = 0; k < n; k++) { const a = arcs[r() * arcs.length | 0], s = a[0] + r() * (a[1] - a[0]), stand = r() < 0.2, one = (ds, dir, still) => { const col = (l) => { C.set(l[r() * l.length | 0]); return [C.r, C.g, C.b]; }; b.L.push({ s: s + ds, a, o: (r() - 0.5) * 2.4, v: still ? 0 : (0.95 + r() * 0.65) * dir, dir, ph: r() * 6.28, size: 0.9 + r() * 0.14, wide: 0.92 + r() * 0.25, top: col(TOPS), leg: col(LEGS), skin: col(SKIN), hair: r() * r(), run: 0, wait: 0, yaw: null, still, x: 0, z: 0, rank: r() }); };
        if (stand) { const d0 = b.L.length; one(0, 1, true); one(0.95, -1, true); b.L[d0 + 1].o = b.L[d0].o; } else one(0, r() < 0.5 ? 1 : -1, false); }
      return b;
    }
    // a bomb has fallen: away from it, as soon as the sound arrives
    alarm(h) { this.blocks.forEach((b) => { b.L = b.L.filter((p) => { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < h.R) return false; if (d < Math.max(700, h.R * 2)) this._flee(b, p, h, d); return true; }); }); }
    _flee(b, p, h, d) { p.wait = d / 340 + Math.random() * 0.5; p.run = 22 + Math.random() * 25; p.vr = 3.2 + Math.random() * 1.8; this._way(b, this._in(p, p.s + 2), p.o); const a = b.c.plan.at(this.u, this.v); p.dir = Math.hypot(a[0] - h.x, a[1] - h.z) > Math.hypot(p.x - h.x, p.z - h.z) ? 1 : -1; p.still = false; if (!p.v) p.v = 1.1 + Math.random() * 0.4; }
    _in(p, s) { const P = 8 * H; return ((s % P) + P) % P; }
    view(camera) {
      const w = this.w, cam = camera.position, dt = clamp(w.now - this.last, 0, 0.1); this.last = w.now; const show = cam.y < HIGH + 20 && cam.y - Math.max(0, w.groundHeight(cam.x, cam.z)) < HIGH, c = show && w.street ? w.street.city : null;
      if (!c) { this.m.visible = this.sh.visible = false; if (this.blocks.size) this.blocks.clear(); return; }
      const o = c.plan.back(cam.x - c.x, cam.z - c.z), cu = o[0], cv = o[1], R = FAR + 95, i0 = Math.floor((cu - R) / BS), i1 = Math.ceil((cu + R) / BS), j0 = Math.floor((cv - R) / BS), j1 = Math.ceil((cv + R) / BS); let made = 0;
      this.blocks.forEach((b, k) => { if (b.c !== c || b.i < i0 - 1 || b.i > i1 + 1 || b.j < j0 - 1 || b.j > j1 + 1) this.blocks.delete(k); }); const S = w.scars, near = S ? S.near(cam.x, cam.z, 900) : [];
      const next = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (!this.blocks.has(i + ',' + j)) next.push([Math.hypot(i * BS - cu, j * BS - cv), i, j]); next.sort((q, e) => q[0] - e[0]);
      for (let q = 0; q < next.length && !made; q++) { const i = next[q][1], j = next[q][2], k = i + ',' + j; const b = this._make(c, i, j); this.blocks.set(k, b); if (!b.L.length) continue;
        b.L.forEach((p) => { this._way(b, this._in(p, p.s), p.o); const a = c.plan.at(this.u, this.v); p.x = a[0]; p.z = a[1]; }); near.forEach((h) => { b.L = b.L.filter((p) => Math.hypot(p.x - h.x, p.z - h.z) > h.R); if (w.now - h.t < 40) b.L.forEach((p) => { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < 700) { this._flee(b, p, h, d); p.wait = 0; } }); }); made = 1; } // one block a frame, the nearest first
      const W = G.game.weather, wet = W && W.rain > 0.2 ? 0.4 : 1, keep = (1 - 0.6 * (G.Sky.night || 0)) * wet, M = this.m.instanceMatrix.array, A = this.at.iTop.array, B = this.at.iLeg.array, K = this.at.iSkin.array, P8 = 8 * H; camera.getWorldDirection(_d); let n = 0;
      this.blocks.forEach((b) => { for (let q = 0; q < b.L.length && n < MAX; q++) { const p = b.L[q]; if (p.rank > keep && !p.run) continue; let v = p.v;
        if (p.run) { if (p.wait > 0) { p.wait -= dt; v = 0; } else { p.run = Math.max(0, p.run - dt); v = p.vr * p.dir * Math.min(1, 0.35 + p.run * 0.2); if (!p.run) { p.v = Math.abs(p.v || 1.1) * p.dir; } } }
        if (v) { let s = p.s + v * dt; if (!p.a[2] && (s < p.a[0] || s > p.a[1])) { s = clamp(s, p.a[0], p.a[1]); p.v = -p.v; p.dir = -p.dir; } p.s = p.a[2] ? ((s % P8) + P8) % P8 : s; }
        const s = this._in(p, p.s); this._way(b, s, p.o); const a = c.plan.at(this.u, this.v); let x = a[0], z = a[1]; const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); 
        if (near.length && v) for (let k = 0; k < near.length; k++) { const h = near[k], e = Math.hypot(x - h.x, z - h.z); if (e < h.R * 0.8 && e < Math.hypot(p.x - h.x, p.z - h.z)) { p.v = -p.v; p.dir = -p.dir; } } // not through the ruins
        const mx = x - p.x, mz = z - p.z; p.x = x; p.z = z; if (d > FAR || dx * _d.x + dz * _d.z + (0.3 - cam.y) * _d.y < -3) continue;
        let yaw = p.yaw; if (yaw === null || (v && mx * mx + mz * mz > 1e-7)) { let to; if (v && mx * mx + mz * mz > 1e-7) to = Math.atan2(mx, mz); else { this._way(b, this._in(p, s + p.dir * 0.5), p.o); const f = c.plan.at(this.u, this.v); to = Math.atan2(f[0] - x, f[1] - z); } if (yaw === null) yaw = to; else { let e = to - yaw; e -= Math.round(e / 6.2832) * 6.2832; yaw += e * Math.min(1, dt * 7); } p.yaw = yaw; }
        if (d < 1.1 && cam.y < 4) { x += dx / (d || 1) * (1.1 - d); z += dz / (d || 1) * (1.1 - d); } // aside for whoever walks into them
        const av = Math.abs(v); p.ph = (p.ph + av * dt / (0.72 + 0.36 * av) * 6.2832) % 6.2832; const far = clamp((FAR - d) / 18, 0, 1), k = p.size * far, si = Math.sin(yaw) * k, co = Math.cos(yaw) * k, e = n * 16, f = n * 4;
        M[e] = co * p.wide; M[e + 1] = 0; M[e + 2] = -si * p.wide; M[e + 3] = 0; M[e + 4] = 0; M[e + 5] = k; M[e + 6] = 0; M[e + 7] = 0; M[e + 8] = si; M[e + 9] = 0; M[e + 10] = co; M[e + 11] = 0; M[e + 12] = x; M[e + 13] = 0.31; M[e + 14] = z; M[e + 15] = 1;
        A[f] = p.top[0]; A[f + 1] = p.top[1]; A[f + 2] = p.top[2]; A[f + 3] = p.ph; B[f] = p.leg[0]; B[f + 1] = p.leg[1]; B[f + 2] = p.leg[2]; B[f + 3] = av < 0.05 ? 0.02 : av < 2 ? 0.55 + av * 0.25 : 1.0 + av * 0.12; K[f] = p.skin[0]; K[f + 1] = p.skin[1]; K[f + 2] = p.skin[2]; K[f + 3] = p.hair; n++; } });
      this.m.count = this.sh.count = n; this.m.visible = this.sh.visible = n > 0; if (!n) return; this.m.instanceMatrix.clearUpdateRanges(); this.m.instanceMatrix.addUpdateRange(0, n * 16); this.m.instanceMatrix.needsUpdate = true; Object.values(this.at).forEach((a) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; });
    }
  }
  const _d = new T.Vector3(); G.Crowd = Crowd;
})();
