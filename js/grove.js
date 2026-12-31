// Olive trees and date palms close to the camera: trunks with bark, twigs of photographed leaves, fronds cut into leaflets.
// Further off the simple shapes made here (`olive`, `palm`) stand in the same places; they give way where the full trees begin.
(function () {
  'use strict';
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), W = 0xffffff, OLIVE = 16, PALM = 17, R = { olive: 85, palm: 140 }, MAX = { olive: 110, palm: 130 };
  const Q = G.Grove = { R, OLIVE, PALM };

  // ---------- seen from afar
  Q.olive = () => { // three rounded masses on a short trunk
    const r = G.rng(9), L = [], ball = new T.IcosahedronGeometry(1, 0), tr = new T.CylinderGeometry(0.7, 1, 1, 4, 1, true);
    [[0, 3.1, 0, 1.9, 1.5, 1.9], [1.25, 2.6, 0.5, 1.5, 1.2, 1.4], [-1.1, 2.7, -0.6, 1.6, 1.25, 1.5]].forEach((p) => L.push([ball, p[0], p[1], p[2], p[3], p[4], p[5], W, r() * 6, OLIVE])); L.push([tr, 0, 0.9, 0, 0.28, 1.8, 0.28, 0x8a7a68, 0, OLIVE]); return G.Country.merge(L, true);
  };
  // the middle line of a frond: where it is at t (0 the crown, 1 the tip)
  const frond = (a, e, L) => (t) => { const c = Math.cos(e) * L * t * (1 - 0.12 * t); return V(Math.cos(a) * c, 9 + Math.sin(e) * L * t - L * 0.52 * t * t, Math.sin(a) * c); };
  Q.palm = () => {
    const pos = [], r = G.rng(4), L = [], F = 11; for (let i = 0; i < F; i++) { const a = i * 2.39996, e = 1.15 - 1.55 * i / F, f = frond(a, e, 3.9), s = V(-Math.sin(a), 0, Math.cos(a)); const p = [0, 0.45, 1].map((t, k) => { const m = f(t), w = [0.12, 0.62, 0.05][k]; return [m, m.clone().addScaledVector(s, w).add(V(0, -w * 0.55, 0)), m.clone().addScaledVector(s, -w).add(V(0, -w * 0.55, 0))]; });
      for (let k = 0; k < 2; k++) [1, 2].forEach((j) => { [p[k][0], p[k][j], p[k + 1][j], p[k][0], p[k + 1][j], p[k + 1][0]].forEach((v) => pos.push(v.x, v.y, v.z)); }); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const n = []; for (let i = 0; i < pos.length; i += 3) { const v = V(pos[i], (pos[i + 1] - 8) * 1.4, pos[i + 2]).normalize(); v.y = Math.abs(v.y) + 0.3; v.normalize(); n.push(v.x, v.y, v.z); } g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    L.push([g, 0, 0, 0, 1, 1, 1, 0x66743c, 0, PALM], [new T.CylinderGeometry(0.75, 1, 1, 4, 1, true), 0, 4.5, 0, 0.3, 9, 0.3, 0x8a7558, 0, PALM]); return G.Country.merge(L, true);
  };

  // ---------- seen from the ground
  function olive(seed) {
    const r = G.rng(seed), B = G.Flora.shape(), fork = V(0.12, 1.05, 0.05), cell = G.Flora.cell; B.limb(V(0, -0.15, 0), V(0.16, 0.5, -0.04), 0.36, 0.27, 0, 7); B.limb(V(0.16, 0.5, -0.04), fork, 0.27, 0.22, 0, 7);
    for (let m = 0; m < 12; m++) { const t = (m + 0.5) / 12, cy = 1 - 1.55 * t, a = m * 2.39996 + r() * 0.5, q = Math.sqrt(Math.max(0, 1 - cy * cy)), k = 0.7 + r() * 0.3, c = V(Math.cos(a) * q * 2.25 * k, 2.95 + cy * 1.35 * k, Math.sin(a) * q * 2.25 * k), size = 0.72 + r() * 0.35; if (m % 2) B.limb(fork, c, 0.11, 0.03, 0, 4);
      for (let i = 0; i < 4; i++) { const d = V(r() * 2 - 1, r() * 1.8 - 0.7, r() * 2 - 1).normalize(), p = c.clone().addScaledVector(d, size * 0.6), n = V(p.x, (p.y - 2.5) * 1.2, p.z).normalize().add(d.clone().multiplyScalar(0.6)).normalize(), f = d.clone().add(V(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(), u = V(-f.z, 0.001, f.x).normalize(), w = f.clone().cross(u), g = r() * 6.283, h = size * (1.02 + r() * 0.35);
        const U = u.clone().multiplyScalar(Math.cos(g) * h).addScaledVector(w, Math.sin(g) * h), X = u.clone().multiplyScalar(-Math.sin(g) * h).addScaledVector(w, Math.cos(g) * h), z = r() * 2 | 0; B.quad([p.clone().sub(U).sub(X), p.clone().add(U).sub(X), p.clone().add(U).add(X), p.clone().sub(U).add(X)], n, [cell(z, 0, 1), cell(z, 1, 1), cell(z, 1, 0), cell(z, 0, 0)], 0, 0.62 + 0.42 * Math.max(0, d.y) + 0.12 * cy); } }
    return B.geo();
  }
  function palm(seed) {
    const r = G.rng(seed), B = G.Flora.shape(); let a0 = V(0, -0.2, 0), y = 0; for (let k = 0; k < 9; k++) { const b = V(0.04 * Math.sin(k), 1 + k, 0.04 * Math.cos(k * 1.7)); B.limb(a0, b, 0.27 + (k ? 0 : 0.12), 0.335, 1, 7); a0 = b; } // each year's growth flares over the last
    const F = 34; for (let i = 0; i < F; i++) { const a = i * 2.39996 + r() * 0.3, dead = i > 28, e = dead ? -1.2 - r() * 0.2 : 1.35 - 1.95 * i / 29 + (r() - 0.5) * 0.2, L = (dead ? 2.0 : 3.7) + r() * 0.7, f = frond(a, e, L), s = V(-Math.sin(a), 0, Math.cos(a)), n = 4, W0 = dead ? 0.35 : 0.62;
      const row = Array.from({ length: n + 1 }, (_, k) => { const t = k / n, m = f(t), w = W0 * (0.25 + 1.15 * Math.sin(Math.PI * Math.pow(t * 0.93 + 0.05, 0.75))) * (t > 0.99 ? 0.35 : 1); return [m, w, t]; });
      for (let k = 0; k < n; k++) [-1, 1].forEach((j) => { const p = row[k], q = row[k + 1], o = (z) => z[0].clone().addScaledVector(s, j * z[1]).add(V(0, -0.55 * z[1], 0)), nn = V(Math.cos(a) * 0.35 + s.x * j * 0.4, 0.85, Math.sin(a) * 0.35 + s.z * j * 0.4).normalize(), lit = (z) => (dead ? 0.55 : 0.62 + 0.42 * z[2] - 0.010 * i); B.quad([p[0], o(p), o(q), q[0]], nn, [[0, p[2] * 30], [1, p[2] * 30], [1, q[2] * 30], [0, q[2] * 30]], dead ? 3 : 2, [lit(p), lit(p), lit(q), lit(q)]); }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, d = V(Math.cos(a), 0, Math.sin(a)), c = d.clone().multiplyScalar(0.75).add(V(0, 8.0, 0)); B.limb(V(0, 8.95, 0), c.clone().add(V(0, 0.45, 0)), 0.03, 0.03, 4, 3); B.limb(c.clone().add(V(0, 0.5, 0)), c.clone().add(V(0, -0.45, 0)), 0.10, 0.20, 4, 6); } // dates
    return B.geo();
  }
  const material = () => { const TR = G.Terrain; return new T.ShaderMaterial({ side: T.DoubleSide, fog: true, uniforms: Object.assign({}, G.game.world.trees.mat.uniforms, G.Flora.U), vertexShader: `attribute vec4 pic; attribute vec4 at; attribute vec4 how; varying vec4 vC; varying float vShade; varying float vSeen; varying vec3 vN; varying vec3 vW; varying vec3 vLit; varying vec3 vTint; uniform float uCloudT; uniform vec3 uSun; uniform sampler2D tDet;
      #include <common>
      #include <fog_pars_vertex>
      ${TR.CLOUDS} ${TR.LIT}
      #include <logdepthbuf_pars_vertex>
      void main(){ float c = cos(how.x), s = sin(how.x); vec3 p = vec3(c * position.x + s * position.z, position.y, c * position.z - s * position.x) * at.w, n = vec3(c * normal.x + s * normal.z, normal.y, c * normal.z - s * normal.x);
        p.xz += vec2(0.8, 0.6) * sin(uCloudT * 1.1 + at.x * 0.7 + p.y * 0.4 + (pic.z > 1.5 ? pic.y * 0.12 : 0.0)) * 0.0016 * position.y * position.y * at.w; vC = pic; vN = n; vTint = how.yzw; p += at.xyz; vW = p; vLit = treeLit(n, p, p - cameraPosition) * pic.w; vShade = 1.0; vSeen = 1.0;
        vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`, fragmentShader: TR.treeLight('uniform sampler2D tPlants; uniform sampler2D tBark; varying vec4 vC; varying vec3 vLit; varying vec3 vTint;', `vec4 t;
        if (vC.z < 0.5) { t = texture2D(tPlants, vC.xy); vec2 px = fwidth(vC.xy) * vec2(2048.0, 1024.0); if (t.a * (1.0 + 0.35 * max(0.0, log2(max(px.x, px.y)))) < 0.42) discard; float l = dot(t.rgb, vec3(0.3, 0.55, 0.15)); t.rgb = mix(vec3(l), t.rgb, 0.35) * vec3(0.74, 0.76, 0.60) * vTint; }
        else if (vC.z < 1.5) t = vec4(texture2D(tBark, vC.xy).rgb * vec3(1.25, 1.10, 0.92), 1.0);
        else if (vC.z < 3.5) { float a = fwidth(vC.y), e = fract(vC.y - vC.x * 1.6), w = mix(0.80 - 0.62 * vC.x * vC.x, 1.0, smoothstep(0.35, 0.9, a)); if (e > w || (a > 0.6 && vC.x > 0.72)) discard; float rib = 1.0 - smoothstep(0.03, 0.07, vC.x); t = vec4(vC.z > 2.5 ? vec3(0.15, 0.10, 0.055) : mix(vec3(0.042, 0.056, 0.022), vec3(0.092, 0.108, 0.044), abs(e / w - 0.5) * 1.4) * vTint, 1.0); t.rgb = mix(t.rgb, vec3(0.15, 0.15, 0.055), rib * 0.8); }
        else t = vec4(mix(vec3(0.20, 0.075, 0.02), vec3(0.34, 0.16, 0.04), step(0.5, fract(vC.y * 3.0 + floor(vC.x * 24.0) * 0.5))), 1.0);`, 'vLit') }); };

  Q.Near = class {
    constructor(scene) { this.scene = scene; this.sets = []; this.at = V(1e9, 0, 0); }
    add(kind, list) { if (!list || !list.length) return; const g = new Map(); list.forEach((q) => { const k = Math.floor(q[0] / 300) + ',' + Math.floor(q[2] / 300); let a = g.get(k); if (!a) g.set(k, a = []); a.push(q); }); this.sets.push({ kind, g, m: null }); }
    view(cam) {
      if (!G.Flora.ready || this.at.distanceToSquared(cam) < 100) return; this.at.copy(cam); const c = Q.c || (Q.c = new T.Color());
      this.sets.forEach((s) => {
        const L = [], F = R[s.kind] + 12; for (let i = Math.floor((cam.x - F) / 300); i <= Math.floor((cam.x + F) / 300); i++) for (let j = Math.floor((cam.z - F) / 300); j <= Math.floor((cam.z + F) / 300); j++) { const a = s.g.get(i + ',' + j); if (a) for (let n = 0; n < a.length; n++) { const q = a[n], e = Math.hypot(q[0] - cam.x, q[1] - cam.y, q[2] - cam.z); if (e < F) L.push([e, q]); } }
        if (!L.length) { if (s.m) s.m.visible = false; return; }
        if (!s.m) { const g = s.kind === 'olive' ? olive(6) : palm(12); ['at', 'how'].forEach((n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX[s.kind] * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); }); s.m = new T.Mesh(g, this.mat || (this.mat = material())); s.m.frustumCulled = false; s.m.matrixAutoUpdate = false; this.scene.add(s.m); }
        L.sort((a, b) => a[0] - b[0]); const g = s.m.geometry, A = g.attributes.at, H = g.attributes.how, n = Math.min(L.length, MAX[s.kind]); for (let i = 0; i < n; i++) { const q = L[i][1]; A.array.set([q[0], q[1], q[2], q[3]], i * 4); c.set(q[7]); const k = s.kind === 'olive' ? 1.75 / Math.max(0.05, c.r + c.g + c.b) : 1; H.array.set([q[6], c.r * k + (s.kind === 'olive' ? 0.55 : 0), c.g * k + (s.kind === 'olive' ? 0.40 : 0), c.b * k + (s.kind === 'olive' ? 0.75 : 0)], i * 4); }
        g.instanceCount = n; s.m.visible = true; A.needsUpdate = H.needsUpdate = true;
      });
    }
  };
})();
