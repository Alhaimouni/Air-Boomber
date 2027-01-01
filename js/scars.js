// What a bomb leaves behind on the ground: a crater with earth thrown round it, parked cars burnt and turned over, trees blown down, no traffic there any more.
// The hollow is not in the land itself (you can walk and drive over it): the disc that covers it works out, for each point seen, where the line of sight
// would meet the bowl.
(function () {
  'use strict';
  const T = THREE, MAXH = 120, NU = 8, clamp = G.clamp, UP = new T.Vector3(0, 1, 0), hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const U = { uScar: { value: Array.from({ length: NU }, () => new T.Vector4(0, 0, 0, 0)) }, uScarN: { value: 0 } };
  const NZ = `float sh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }`;
  function groundMat() {
    const m = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 dig; attribute vec3 soil; varying vec4 vDig; varying vec3 vSoil; varying vec3 vP; varying vec3 vE; varying float vH0;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDig = dig; vSoil = soil; vP = position; vH0 = modelMatrix[3].y; { vec3 o = modelMatrix[3].xyz; vE = position + o - cameraPosition; transformed -= normalize(vE) * min(2.0 + dig.x * 0.03, length(vE) * 0.01); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vDig; varying vec3 vSoil; varying vec3 vP; varying vec3 vE; varying float vH0; uniform vec3 uSunW; vec3 gGn; float gSh;\n${NZ}`)
        .replace('#include <color_fragment>', `{ float rc = vDig.x; vec2 q = vP.xz / rc, sd = vec2(vDig.w * 31.7, vDig.w * 17.3); vec3 V = normalize(vE); V.y -= dot(V.xz, vDig.yz); vec3 S = uSunW; S.y -= dot(S.xz, vDig.yz);
          float an = atan(q.y, q.x); vec2 dv = vec2(cos(an), sin(an)); float edge = 1.0 + 0.16 * (sn(dv * 2.2 + sd) - 0.5) + 0.10 * (sn(dv * 6.0 + sd) - 0.5), r = length(q) / edge; gSh = 1.0; gGn = vec3(0.0, 1.0, 0.0); const float D = 0.42; float px = max(fwidth(vP.x), fwidth(vP.z)), nf = mix(0.3, 1.0, smoothstep(1.2, 0.3, px / max(rc * 0.06, 0.4))), g = mix(0.5, sn(vP.xz * 1.9 + sd), smoothstep(0.5, 0.15, px)), g2 = sn(vP.xz * 0.45 + sd), a = 0.0; vec3 c;
          vec3 earth = mix(mix(vec3(0.115, 0.085, 0.058), vec3(0.36, 0.25, 0.155), vSoil.x), vec3(0.17, 0.155, 0.135), vSoil.y * 0.6); earth = mix(earth, mix(vec3(0.150, 0.138, 0.120), vec3(0.34, 0.215, 0.14), vSoil.x), vSoil.z); /* freshly broken stone is paler than the weathered face */
          if (vP.y + vH0 < ${(G.SEA + 0.6).toFixed(2)}) discard; /* not on the water */
          if (r < 1.0) { vec2 k = q / edge; float A = D * dot(V.xz, V.xz), B = 2.0 * D * dot(k, V.xz) - V.y, C = D * (r * r - 1.0), t = A > 1e-5 ? (-B + sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A) : -C / max(B, 1e-4); /* where the eye meets the bowl */
            vec2 h = k + V.xz * t; float hr = min(length(h), 1.0), y = D * (hr * hr - 1.0), lumps = sn(h * 7.0 + sd) * 0.6 + sn(h * 19.0 - sd) * 0.4; vec2 lg = vec2(sn((h + vec2(0.03, 0.0)) * 9.0 + sd) - sn(h * 9.0 + sd), sn((h + vec2(0.0, 0.03)) * 9.0 + sd) - sn(h * 9.0 + sd));
            lg *= nf; lumps = mix(0.5, lumps, nf); gGn = normalize(vec3(-2.0 * D * h.x - lg.x * 1.6, 1.0, -2.0 * D * h.y - lg.y * 1.6)); c = earth * (0.62 + 0.75 * lumps) * mix(0.45, 1.0, smoothstep(0.1, 0.75, hr)); c = mix(c, vec3(0.2, 0.193, 0.18) * (0.6 + 0.5 * lumps), vSoil.y * smoothstep(0.90, 0.95, hr + 0.05 * (lumps - 0.5))); /* the broken edge of the paving */
            float b = dot(h, S.xz), aa = max(dot(S.xz, S.xz), 1e-4), ts = (-b + sqrt(max(b * b + aa * (1.0 - hr * hr), 0.0))) / aa; gSh = smoothstep(-0.03, 0.05, y + S.y * ts); a = 1.0; }
          else { float rim = smoothstep(1.55, 1.0, r), rays = sn(vec2(an * 5.0, 3.0) + sd) * 0.55 + sn(vec2(an * 13.0, 9.0) - sd) * 0.45, thrown = smoothstep(1.3 + 2.4 * rays, 1.0, r) * (0.55 + 0.45 * g), lumps = mix(0.5, sn(vP.xz * 2.7 / max(rc * 0.12, 1.0) + sd), nf);
            float soot = smoothstep(4.4, 1.2, r * (0.8 + 0.5 * g2)) * (0.55 + 0.25 * g) * (1.0 - 0.45 * max(vSoil.z, vSoil.x)); gGn = normalize(vec3(dv.x * 0.55 * smoothstep(1.0, 1.15, r) * rim + (lumps - 0.5) * 0.5 * thrown, 1.0, dv.y * 0.55 * smoothstep(1.0, 1.15, r) * rim + (g - 0.5) * 0.5 * thrown));
            float e = clamp(max(rim, thrown), 0.0, 1.0); c = mix(vec3(0.018, 0.016, 0.014), earth * (0.65 + 0.7 * lumps), e); a = max(e * 0.96, soot * 0.88); a *= smoothstep(4.5, 3.6, r); }
          if (a < 0.01) discard; diffuseColor = vec4(c, a); }`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(gGn + vec3(-vDig.y, 0.0, -vDig.z)), 0.0)).xyz);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= gSh;');
      s.uniforms.uSunW = { value: G.SUN };
    };
    G.sunShadow(m); m.customProgramCacheKey = () => 'scar'; return m;
  }
  const RING = [0.4, 0.8, 1, 1.2, 1.6, 2.2, 3, 3.8, 4.5], SEG = 40;
  // a trunk lying along +z with the stumps of its branches and a torn root plate
  function trunkGeo() {
    const P = [], N = [], C = [], add = (g, col) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(...col); };
    const r = G.rng(5), tr = new T.CylinderGeometry(0.004, 0.015, 1, 6, 1, true); tr.rotateX(Math.PI / 2); tr.translate(0, 0.03, 0.5); add(tr, [0.050, 0.038, 0.027]);
    for (let i = 0; i < 9; i++) { const z = 0.2 + i * 0.083, R = 0.105 * (1.12 - z) + 0.012, b = new T.ConeGeometry(R, 0.17, 9, 1, true), q = b.attributes.position; for (let k = 0; k < q.count; k++) { const m = 0.6 + r() * 0.7; q.setX(k, q.getX(k) * m); q.setZ(k, q.getZ(k) * m); } b.rotateX(Math.PI / 2); b.scale(1, 0.55, 1); b.translate(0, 0.035, z + 0.06); add(b, i % 3 ? [0.020, 0.036, 0.013] : [0.036, 0.034, 0.016]); } // boughs, half of them crushed
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, l = 0.03 + r() * 0.035, b = new T.ConeGeometry(0.007, l, 4, 1, true); b.translate(0, l / 2, 0); b.rotateX(-0.25 - r() * 0.5); b.rotateZ(a); b.translate(0, 0.03, 0); add(b, [0.055, 0.040, 0.028]); } // roots
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
  }
  class Scars {
    constructor(world) { this.w = world; this.hits = []; this.queue = []; this.marks = []; this.t = 0; this.fell = []; this.ver = 0; this.mat = groundMat();
      const m = this.log = new T.InstancedMesh(trunkGeo(), G.sunShadow(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })), 600); m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; world.scene.add(m);
      const g = new T.BufferGeometry(); [['position', 3], ['normal', 3], ['dig', 4], ['soil', 3]].forEach((k) => g.setAttribute(k[0], new T.BufferAttribute(new Float32Array(9 * k[1]), k[1]))); const q = new T.Mesh(g, this.mat); q.receiveShadow = true; q.visible = false; world.scene.add(q); } // never seen: has the shader built before the first bomb falls
    // the cover for a hollow of radius rc at a place; rc 0.22 of the scorched patch
    mark(p, r) {
      const w = this.w, rc = r / 4.5; if (!w || G.devGuard(p.x, p.z, r * 0.8) || w.rawHeight(p.x, p.z) < G.SEA + 0.4) return;
      const H = (x, z) => w.groundHeight(x, z), y0 = H(p.x, p.z), e = Math.max(rc, 6), gx = clamp((H(p.x + e, p.z) - H(p.x - e, p.z)) / (2 * e), -1, 1), gz = clamp((H(p.x, p.z + e) - H(p.x, p.z - e)) / (2 * e), -1, 1), pave = w.surfaceAt(p.x, p.z) === 'paved' ? 1 : 0, gk = G.groundKind(w, p.x, p.z), des = gk.sand, sd = Math.random(), P = [0, 0.35, 0], I = [], up = 0.35;
      RING.forEach((k, j) => { for (let i = 0; i < SEG; i++) { const a = i / SEG * 6.2832, x = Math.cos(a) * k * rc, z = Math.sin(a) * k * rc, o = 1 + j * SEG; P.push(x, H(p.x + x, p.z + z) - y0 + up, z); const n = (i + 1) % SEG; if (!j) I.push(0, o + n, o + i); else I.push(o - SEG + i, o + n, o + i, o - SEG + i, o - SEG + n, o + n); } });
      const n = P.length / 3, g = new T.BufferGeometry(), dig = new Float32Array(n * 4), soil = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { dig.set([rc, gx, gz, sd], i * 4); soil.set([des, pave, pave ? 0 : gk.rock], i * 3); N[i * 3 + 1] = 1; }
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('dig', new T.BufferAttribute(dig, 4)); g.setAttribute('soil', new T.BufferAttribute(soil, 3)); g.setIndex(I); g.computeBoundingSphere();
      const m = new T.Mesh(g, this.mat); m.position.set(p.x, y0, p.z); m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true; m.userData.far = 400 * rc; w.scene.add(m); this.marks.push(m); if (this.marks.length > 160) { const o = this.marks.shift(); w.scene.remove(o); o.geometry.dispose(); }
    }
    // a weapon has gone off at p: R = how far it does damage
    hit(p, R, nuke) {
      const w = this.w, g = w.groundHeight(p.x, p.z); if (!nuke && p.y - g > R * 0.6) return; const h = { x: p.x, z: p.z, R: nuke ? R : R * 0.85, t: w.now, nuke, n: ++this.ver }; this.hits.push(h); if (this.hits.length > MAXH) this.hits.shift(); this.t = 0;
      if (w.street) { w.street.at.x = 1e9; if (!nuke) this._burn(h); } if (w.crowd) w.crowd.alarm(h); if (w.trees) this._trees(h); if (w.homes) w.fellHomes(p, nuke ? R : R * 0.8); if (G.Flora.grass) G.Flora.grass.clear(p.x, p.z, h.R);
    }
    // the hits that can matter within r of a place
    near(x, z, r) { return this.hits.filter((h) => Math.hypot(h.x - x, h.z - z) < h.R + r); }
    // is this place inside a hit? Gives the one that struck it hardest. At the devhouse nothing is touched
    at(x, z, L) { let b = null, k = 1; (L || this.hits).forEach((h) => { const d = Math.hypot(h.x - x, h.z - z) / h.R; if (d < k) { k = d; b = h; } }); if (b && G.devGuard(x, z, 0)) return null; this.k = k; return b; }
    // some of the cars go on burning, and a few blow up a moment later
    _burn(h) {
      const L = []; this.w.street.parked(h.x, h.z, h.R, (x, y, z) => { const d = Math.hypot(x - h.x, z - h.z); if (d > h.R * 0.2 && d < h.R && !this.hits.some((o) => o !== h && Math.hypot(o.x - x, o.z - z) < o.R)) L.push([x, z]); });
      for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0, a = L[i]; L[i] = L[j]; L[j] = a; }
      L.slice(0, 6).forEach((q, i) => this.queue.push({ x: q[0], z: q[1], t: i < 3 ? 0.5 + Math.random() * 3.2 : 0.1, bang: i < 3 }));
    }
    _trees(h) {
      const w = this.w, TR = w.trees, A = TR.data, L = [], n = A.length / 4, r2 = h.R * h.R; for (let i = 0; i < n; i++) { const s = A[i * 4 + 3]; if (s <= 0) continue; const dx = A[i * 4] - h.x, dz = A[i * 4 + 2] - h.z, d = dx * dx + dz * dz; if (d > r2 || G.devGuard(A[i * 4], A[i * 4 + 2], 0)) continue; if (d > r2 * 0.05) L.push([A[i * 4], A[i * 4 + 2], (s % 100) * (0.75 + 0.2 * Math.random()), Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.7, h.t + Math.sqrt(d) / 340]); A[i * 4 + 3] = 0; }
      TR.tex.needsUpdate = true; const keep = L.length > 260 ? L.filter(() => Math.random() < 260 / L.length) : L; this.fell.push(...keep); if (this.fell.length > 600) this.fell.splice(0, this.fell.length - 600); this.lay = 1;
    }
    // no tree is planted again where one was blown down
    bare(x, z) { const H = this.hits; for (let i = 0; i < H.length; i++) { const dx = H[i].x - x, dz = H[i].z - z; if (dx * dx + dz * dz < H[i].R * H[i].R) return !G.devGuard(x, z, 0); } return false; }
    update(dt, cam) {
      const w = this.w, fx = G.fx; for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if ((q.t -= dt) > 0) continue; this.queue.splice(i, 1); const p = new T.Vector3(q.x, w.groundHeight(q.x, q.z) + 1, q.z);
        if (q.bang) { fx.fuelBlast(p, 0, 0, 0, 6, 0.42, true); G.audio.explosion(cam.distanceTo(p), 0.25); } fx.addEmitter({ x: q.x, y: p.y, z: q.z, size: 2.6, life: 45 + Math.random() * 40, fire: 30 + Math.random() * 25 }); }
      if (this.lay) { // falling away from the blast
        const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), X = new T.Vector3(1, 0, 0), S = new T.Vector3(), q2 = new T.Quaternion(); let busy = false;
        this.fell.forEach((f, i) => { const t = clamp((w.now - f[4]) / (0.5 + f[2] * 0.05), 0, 1), y = w.groundHeight(f[0], f[1]), e = 4, up = Math.atan2(w.groundHeight(f[0] + Math.sin(f[3]) * e, f[1] + Math.cos(f[3]) * e) - y, e); if (t < 1) busy = true; Q.setFromAxisAngle(UP, f[3]); q2.setFromAxisAngle(X, -(up + (Math.PI / 2 - up) * (1 - t * t))); Q.multiply(q2); M.compose(V.set(f[0], y, f[1]), Q, S.set(f[2], f[2], f[2])); this.log.setMatrixAt(i, M); });
        this.log.count = this.fell.length; this.log.instanceMatrix.needsUpdate = true; if (!busy) this.lay = 0; }
      if ((this.t -= dt) > 0) return; this.t = 0.5; const L = this.hits.map((h) => [Math.hypot(h.x - cam.x, h.z - cam.z) - h.R, h]).sort((a, b) => a[0] - b[0]).slice(0, NU); L.forEach((e, i) => U.uScar.value[i].set(e[1].x, e[1].z, e[1].R, 0)); U.uScarN.value = L.length;
      this.marks.forEach((m) => { m.visible = m.position.distanceTo(cam) < m.userData.far; }); this.log.visible = this.fell.some((f) => Math.hypot(f[0] - cam.x, f[1] - cam.z) < 3000) && cam.y - w.groundHeight(cam.x, cam.z) < 2500;
    }
  }
  Scars.U = U; Scars.hash = hash; Scars.PARS = `uniform vec4 uScar[${NU}]; uniform int uScarN;\nbool scarred(vec2 p){ for (int i = 0; i < uScarN; i++) { vec2 d = p - uScar[i].xy; if (dot(d, d) < uScar[i].z * uScar[i].z) return true; } return false; }\n`;
  G.Scars = Scars;
})();
