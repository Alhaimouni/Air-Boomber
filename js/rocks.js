// Crags and boulders on the mountains: solid rocks near the camera, so that slopes have edges, shadows and a broken outline.
// Where they lie depends only on the place (each 125 m square has its own numbers), so they are always found where they were left.
(function () {
  'use strict';
  const T = THREE, C = 125, FAR = 1500, MID = 320, SMALL = 420, clamp = G.clamp;
  // a lump cut flat on many sides, as stone breaks
  function rock(seed, detail) {
    const r = G.rng(seed), g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, cuts = [], v = new T.Vector3();
    for (let i = 0; i < 13; i++) cuts.push([new T.Vector3(r() * 2 - 1, r() * 1.7 - 0.7, r() * 2 - 1).normalize(), 0.50 + r() * 0.36]);
    const f = [r() * 9, r() * 9, r() * 9]; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let R = 1.05; cuts.forEach((c) => { const d = v.dot(c[0]); if (d > 0.01) R = Math.min(R, c[1] / d); });
      R *= 1 + 0.06 * Math.sin(v.x * 7 + f[0]) * Math.sin(v.y * 9 + f[1]) + 0.05 * Math.sin(v.z * 13 + f[2] + v.x * 5); p.setXYZ(i, v.x * R, v.y * R, v.z * R); }
    g.computeVertexNormals(); g.deleteAttribute('uv'); return g; // one normal to a face: hard edges
  }
  G.rockShape = rock;
  function material() {
    const m = new T.MeshLambertMaterial(), S0 = G.WX.S0;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, G.Terrain.U, G.Photo.U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw; varying vec3 vRn; varying vec2 vRk;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { float away = distance(cameraPosition, instanceMatrix[3].xyz), sz = length(instanceMatrix[1].xyz), lim = sz < 3.2 ? ${SMALL.toFixed(1)} : ${FAR.toFixed(1)}; transformed *= smoothstep(lim, lim * 0.86, away); }
          vRw = (instanceMatrix * vec4(transformed, 1.0)).xyz; mat3 rkM = mat3(instanceMatrix); vRn = rkM * (normal / vec3(dot(rkM[0], rkM[0]), dot(rkM[1], rkM[1]), dot(rkM[2], rkM[2]))); vRk = vec2(position.y, instanceColor.b);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRw; varying vec3 vRn; varying vec2 vRk; uniform sampler2D tDet; uniform float uCloudT;\n${G.Photo.PARS}\n${G.Terrain.CLOUDS}`)
        .replace('#include <color_fragment>', `float tone = vColor.r, des = vColor.g; vec3 rn = normalize(vRn), an = abs(rn); vec2 q = an.y > max(an.x, an.z) ? vRw.xz : an.x > an.z ? vRw.zy : vRw.xy; float dst = distance(vRw, cameraPosition);
          vec3 c = mix(mix(vec3(0.120, 0.112, 0.102), vec3(0.265, 0.245, 0.220), tone), mix(vec3(0.260, 0.120, 0.070), vec3(0.500, 0.300, 0.185), tone), des);
          float k = uPh * smoothstep(1500.0, 500.0, dst); vec4 s1 = phG(0.0, q / 23.0), s2 = phG(1.0, q.yx / 7.0); c = phTint(c, s1, k * 0.8); c = phTint(c, s2, k * 0.5 * smoothstep(300.0, 60.0, dst)); rn = normalize(rn + (an.y > max(an.x, an.z) ? vec3(s1.x, 0.0, s1.y) : an.x > an.z ? vec3(0.0, s1.y, s1.x) : vec3(s1.x, s1.y, 0.0)) * 0.35 * k);
          c *= 0.62 + 0.38 * smoothstep(-0.35, 0.5, vRk.x); c = mix(c, vec3(0.10, 0.12, 0.05), smoothstep(0.72, 0.95, rn.y) * 0.55 * (1.0 - des) * smoothstep(1500.0, 900.0, vRw.y)); // darker at the foot, moss on top
          c = mix(c, vec3(0.80, 0.84, 0.90), smoothstep(1250.0, 1700.0, vRw.y + (tone - 0.5) * 300.0) * smoothstep(0.45, 0.75, rn.y) * (1.0 - des)); diffuseColor.rgb = c;`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(rn, 0.0)).xyz);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= cloudShade(vRw.xz); reflectedLight.indirectDiffuse += diffuseColor.rgb * uWx[${S0 + 3}].rgb * (0.38 + 0.62 * gWx) * mix(vec3(0.10, 0.10, 0.08), vec3(0.17, 0.25, 0.38), rn.y * 0.5 + 0.5);`);
    };
    G.sunShadow(m); m.customProgramCacheKey = () => 'rock'; return m;
  }
  class Rocks {
    constructor(world) {
      this.w = world; this.at = new T.Vector3(1e9, 0, 0); this.cells = new Map(); const mat = material(), mk = (g, max) => { const m = new T.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.visible = false; m.receiveShadow = true; m.max = max; world.scene.add(m); return m; };
      this.hi = [3, 8, 21].map((s) => mk(rock(s, 2), 260)); this.lo = [3, 8, 21].map((s) => mk(rock(s, 1), 900)); this.all = [...this.hi, ...this.lo];
    }
    // the rocks of one square: x, y, z, turn, lean, width, height, tone, desert
    _cell(i, j) {
      const w = this.w, r = G.rng((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x5bd1e995) >>> 0 || 1), L = [], x0 = i * C, z0 = j * C, H = (x, z) => w.rawHeight(x, z), mid = H(x0 + C / 2, z0 + C / 2); if (mid < 3) return L;
      const lean = Math.hypot(H(x0 + C, z0 + C / 2) - H(x0, z0 + C / 2), H(x0 + C / 2, z0 + C) - H(x0 + C / 2, z0)) / C, des = clamp(w.desertAt(x0, z0), 0, 1), hard = G.smoothstep(0.42, 0.85, lean), loose = G.smoothstep(0.10, 0.35, lean) * (0.35 + 0.65 * G.smoothstep(60, 500, mid)); if (hard + loose < 0.02) return L;
      const big = hard * 4.2 + r(), few = loose * 7 + hard * 5;
      for (let k = 0; k < big + few; k++) { const x = x0 + r() * C, z = z0 + r() * C, crag = k < big - 0.6, q = r(), s = crag ? 5 + 15 * q * q : 0.7 + 2.3 * q * q, a = r(), b = r(), c = r(); if (w._keepOff(x, z) || w.surfaceAt(x, z) !== 'grass') continue;
        const y = Math.min(H(x, z), H(x + s * 0.5, z), H(x - s * 0.5, z), H(x, z + s * 0.5), H(x, z - s * 0.5)); L.push([x, y + s * (crag ? 0.10 : 0.16), z, a * 6.283, (b - 0.5) * 0.7, s, s * (crag ? 0.75 + c * 0.7 : 0.6 + c * 0.35), 0.25 + 0.6 * r(), des]); }
      return L;
    }
    view(cam) {
      const w = this.w; if (cam.y - Math.max(0, w.rawHeight(cam.x, cam.z)) > FAR) { if (this.on) { this.on = false; this.at.x = 1e9; this.all.forEach((m) => { m.visible = false; }); } return; } this.on = true;
      if (this.at.distanceToSquared(cam) < 1600) return; this.at.copy(cam); const R = FAR, i0 = Math.floor((cam.x - R) / C), i1 = Math.floor((cam.x + R) / C), j0 = Math.floor((cam.z - R) / C), j1 = Math.floor((cam.z + R) / C); if (this.cells.size > 4000) this.cells.clear();
      const near = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i + 0.5) * C - cam.x, (j + 0.5) * C - cam.z); if (d < R) near.push([d, i, j]); } near.sort((a, b) => a[0] - b[0]);
      this.all.forEach((m) => { m.count = 0; });
      near.forEach((e) => { const k = e[1] * 65536 + e[2]; let L = this.cells.get(k); if (!L) this.cells.set(k, L = this._cell(e[1], e[2]));
        for (let n = 0; n < L.length; n++) { const q = L[n], d = Math.hypot(q[0] - cam.x, q[1] - cam.y, q[2] - cam.z); if (d > (q[5] < 3.2 ? SMALL : FAR)) continue; const v = (q[3] * 977 | 0) % 3; let m = this[d < (q[5] < 3.2 ? 60 : MID) ? 'hi' : 'lo'][v]; if (m.count >= m.max) { m = this.lo[v]; if (m.count >= m.max) continue; }
          const a = m.instanceMatrix.array, o = m.count * 16, c = Math.cos(q[3]), s = Math.sin(q[3]), cl = Math.cos(q[4]), sl = Math.sin(q[4]), W = q[5], H = q[6]; // turned round the upright, then leaning
          a[o] = c * W; a[o + 1] = 0; a[o + 2] = -s * W; a[o + 3] = 0; a[o + 4] = s * sl * H; a[o + 5] = cl * H; a[o + 6] = c * sl * H; a[o + 7] = 0; a[o + 8] = s * cl * W * 0.8; a[o + 9] = -sl * W * 0.8; a[o + 10] = c * cl * W * 0.8; a[o + 11] = 0; a[o + 12] = q[0]; a[o + 13] = q[1]; a[o + 14] = q[2]; a[o + 15] = 1;
          m.instanceColor.array.set([q[7], q[8], 1], m.count * 3); m.count++; } });
      this.all.forEach((m) => { m.visible = m.count > 0; if (!m.count) return; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, m.count * 3); m.instanceColor.needsUpdate = true; });
    }
  }
  G.Rocks = Rocks;
})();
