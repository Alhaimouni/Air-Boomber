// What a bomb leaves behind on the ground: a hole dug into the land, with a raised lip and earth thrown round it, trees blown down, burning wrecks.
// The hole is real: `dig` changes the height of the ground for everything that asks (World.groundHeight), every ground material leaves out what lies
// inside it (G.holed), and a mesh of its own shows the slopes. What the blast does to cars and lamp posts is in js/street.js, to buildings in js/world.js.
(function () {
  'use strict';
  const T = THREE, MAXH = 120, NU = 8, NH = 32, NA = 4, MAXM = 160, CROSS = 0.9, clamp = G.clamp, smooth = G.smoothstep, UP = new T.Vector3(0, 1, 0), hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const U = { uScar: { value: Array.from({ length: NU }, () => new T.Vector4(0, 0, 0, 0)) }, uScarN: { value: 0 }, uHole: { value: Array.from({ length: NH }, () => new T.Vector4(0, 0, 0, 0)) }, uHoleN: { value: 0 }, uHoleB: { value: new T.Vector3(0, 0, 0) }, uAsh: { value: Array.from({ length: NA }, () => new T.Vector4(0, 0, 1, 0)) }, uAshN: { value: 0 } };
  // no crater is quite round: how far its edge lies out in a direction, the same here and in the shaders. n: number of the hole
  const rim = (a, n) => { const s = (n * 2.399) % 6.2832; return 1 + 0.050 * Math.sin(3 * a + s) + 0.035 * Math.sin(5 * a + s * 2.7) + 0.022 * Math.sin(9 * a + s * 4.1); };
  const HOLES = `uniform vec4 uHole[${NH}]; uniform int uHoleN; uniform vec3 uHoleB;
    float holeRim(vec2 d, float n){ float a = atan(d.y, d.x), s = mod(n * 2.399, 6.2832); return 1.0 + 0.050 * sin(3.0 * a + s) + 0.035 * sin(5.0 * a + s * 2.7) + 0.022 * sin(9.0 * a + s * 4.1); }
    bool inHole(vec2 p, float after){ if (uHoleN == 0) return false; vec2 b = abs(p - uHoleB.xy); if (max(b.x, b.y) > uHoleB.z) return false;
      for (int i = 0; i < uHoleN; i++) { vec2 d = p - uHole[i].xy; float q = dot(d, d), r = uHole[i].z; if (q > r * r * 1.25 || uHole[i].w <= after) continue; r *= holeRim(d, uHole[i].w); if (q < r * r) return true; } return false; }\n`;
  // burnt and covered with ash as far as a nuclear blast reaches
  const ASH = `uniform vec4 uAsh[${NA}]; uniform int uAshN; float ah(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float an(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ah(i), ah(i + vec2(1, 0)), f.x), mix(ah(i + vec2(0, 1)), ah(i + vec2(1, 1)), f.x), f.y); }
    vec3 ashed(vec3 c, vec2 p){ for (int i = 0; i < uAshN; i++) { vec2 d = p - uAsh[i].xy; float R = uAsh[i].z, r = length(d) / R; if (r > 1.3) continue; float n = an(p * 0.0061 + uAsh[i].w * 7.0), m = an(p * 0.023) * 0.6 + an(p * 0.11) * 0.4, a = atan(d.y, d.x), ray = an(vec2(a * 9.0, r * 1.5) + uAsh[i].w); float k = smoothstep(1.0, 0.45, r * (0.66 + 0.34 * n + 0.34 * ray)) * (0.78 + 0.30 * m);
      c = mix(c, mix(vec3(0.112, 0.100, 0.085), c, 0.20) * (0.45 + 0.50 * n + 0.45 * m), min(k, 0.97)); } return c; }\n`;
  // A ground material that is left out where there is a hole. wet: no ash lies on it. only: a condition in GLSL for materials that draw more than ground (vHol: place in the world)
  G.holed = function (m, only, wet) {
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r); sh.uniforms.uHole = U.uHole; sh.uniforms.uHoleN = U.uHoleN; sh.uniforms.uHoleB = U.uHoleB; sh.uniforms.uAsh = U.uAsh; sh.uniforms.uAshN = U.uAshN;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHol;').replace('#include <project_vertex>', '{ vec4 hp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nhp = instanceMatrix * hp;\n#endif\nvHol = (modelMatrix * hp).xyz; }\n#include <project_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHol;\n' + HOLES + (wet ? '' : ASH)).replace('#include <alphatest_fragment>', wet ? '#include <alphatest_fragment>' : `if (uAshN > 0${only ? ' && ' + only : ''}) diffuseColor.rgb = ashed(diffuseColor.rgb, vHol.xz);\n#include <alphatest_fragment>`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (${only ? '(' + only + ') && ' : ''}inHole(vHol.xz, 0.0)) discard;`);
    };
    m.customProgramCacheKey = function () { return key.call(this) + '|holed'; }; return m;
  };

  // ---------- the look of it. flat: for holes too small or too far to be cut out of the ground; over: the earth and soot thrown over the ground round it
  const NZ = `float sh(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }`;
  function groundMat(over, flat) {
    const m = new T.MeshStandardMaterial({ transparent: !!(over || flat), depthWrite: !over && !flat, roughness: 1 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, G.Photo.U); s.uniforms.uSunW = { value: G.SUN }; s.uniforms.uHole = U.uHole; s.uniforms.uHoleN = U.uHoleN; s.uniforms.uHoleB = U.uHoleB;
      // dig: radius, height over the ground as it was, number, 1 after a nuclear blast. soil: sand, paving, rock. far: how far out the soot goes, in radii, and how strongly here
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 dig; attribute vec3 soil; attribute vec2 far; varying vec4 vDig; varying vec3 vSoil; varying vec2 vFar; varying vec3 vP; varying vec3 vGw; varying vec3 vWn;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvDig = dig; vSoil = soil; vFar = far; vWn = normal; ${flat ? 'transformed.y -= min(dig.y, 0.0);' : ''} vP = position; vGw = position + modelMatrix[3].xyz; { vec3 e = transformed + modelMatrix[3].xyz - cameraPosition; transformed -= normalize(e) * (dig.w > 0.5 ? min(3.0, length(e) * 0.0025) : min(${over || flat ? '2.0' : '1.6'} + dig.x * 0.03, length(e) * ${over || flat ? '0.01' : '0.0095'})); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vDig; varying vec3 vSoil; varying vec2 vFar; varying vec3 vP; varying vec3 vGw; varying vec3 vWn; uniform vec3 uSunW; vec3 gGn; float gSh;\n${NZ}\n${HOLES}\n${G.Photo.PARS}`)
        .replace('#include <color_fragment>', `{ if (inHole(vGw.xz, vDig.z + 0.5)) discard; /* a later bomb dug here again */
          float rc = vDig.x, hy = vDig.y, nk = vDig.w, r0 = length(vP.xz), r = r0 / rc / holeRim(vP.xz, vDig.z), px = max(fwidth(vP.x), fwidth(vP.z)); vec2 sd = vec2(mod(vDig.z * 31.7, 97.0), mod(vDig.z * 17.3, 89.0)), dv = vP.xz / max(r0, 0.01), q = vP.xz / rc; gSh = 1.0;
          ${over ? 'if (r < 1.30) discard;' : ''} ${flat ? `if (r > 1.5) discard; if (vGw.y - min(hy, 0.0) < ${(G.SEA + 0.6).toFixed(2)}) discard;` : ''}
          float f1 = smoothstep(0.35, 0.10, px / max(rc * 0.10, 0.5)), f2 = smoothstep(0.35, 0.10, px / 1.2), f3 = smoothstep(0.35, 0.10, px / 0.25);
          float a1 = atan(vP.z, vP.x), cl = mix(0.5, sn(q * 9.0 + sd) * 0.6 + sn(q * 21.0 - sd) * 0.4, f1), g = mix(0.5, sn(vP.xz * 0.9 + sd), f2), gr = mix(0.5, sn(vP.xz * 4.3 - sd), f3), gr2 = mix(0.5, sn(vP.zx * 11.0 + sd), f3);
          vec3 earth = mix(vec3(0.130, 0.098, 0.068), vec3(0.37, 0.26, 0.165), vSoil.x); earth = mix(earth, mix(vec3(0.150, 0.138, 0.120), vec3(0.34, 0.215, 0.14), vSoil.x), vSoil.z); /* freshly broken stone is paler than the weathered face */
          vec3 deepC = mix(earth * vec3(1.25, 1.12, 0.98) + 0.02, vec3(0.19, 0.175, 0.15), 0.45 * (1.0 - vSoil.x)), c; float a = 1.0;
          vec2 bump = (vec2(sn(q * 9.0 + sd + vec2(0.12, 0.0)), sn(q * 9.0 + sd + vec2(0.0, 0.12))) - sn(q * 9.0 + sd)) * 2.2 * f1 + (vec2(sn(vP.xz * 0.9 + sd + vec2(0.15, 0.0)), sn(vP.xz * 0.9 + sd + vec2(0.0, 0.15))) - sn(vP.xz * 0.9 + sd)) * 1.5 * f2 + (vec2(gr, gr2) - 0.5) * 0.6;
          float wall = smoothstep(0.30, 0.62, r) * smoothstep(1.02, 0.94, r), run = sn(vec2(a1 * (nk > 0.5 ? 26.0 : 11.0), r * 2.0) + sd) * 0.6 + sn(vec2(a1 * (nk > 0.5 ? 61.0 : 27.0), r * 3.0) - sd) * 0.4; run = mix(0.5, run, f1); // furrows where loose earth ran down
          if (r < 1.0) {
            float dn = -hy + (cl - 0.5) * rc * 0.05, lay = clamp(dn / max(rc * 0.34, 0.8), 0.0, 1.0); c = mix(earth, deepC, smoothstep(0.15, 0.6, lay)); // topsoil, then what lies under it
            c *= 1.0 + 0.22 * wall * sin(dn / max(rc * 0.045, 0.35) + cl * 3.0) * f1; c *= 0.55 + 0.50 * cl + 0.35 * (g - 0.5) + 0.4 * (gr - 0.5); c *= 1.0 - 0.38 * wall * (1.0 - run) ; 
            c *= mix(0.62, 1.0, smoothstep(0.05, 0.85, r)); c = mix(c, earth * (0.5 + 0.5 * cl), 0.6 * smoothstep(0.42, 0.18, r)); // loose earth that fell back to the bottom
            c = mix(c, vec3(0.040, 0.036, 0.032) * (0.6 + cl), (0.30 + 0.30 * nk) * smoothstep(0.75, 0.1, r + 0.5 * (g - 0.5)));
            float pv = vSoil.y * smoothstep(0.6, 0.2, abs(dn - 0.45) / (0.5 + 0.006 * rc)) * smoothstep(0.80, 0.88, r); c = mix(c, (dn < 0.35 ? vec3(0.045) : vec3(0.125, 0.117, 0.104)) * (0.6 + 0.8 * gr), pv * smoothstep(0.25, 0.6, cl + 0.3 * (gr - 0.5)) * 0.8); // the broken edge of the paving
            bump += dv * 0.0; }
          else { float lip = smoothstep(${flat ? '1.5, 1.0' : '1.9, 1.15'}, r), rays = mix(0.5, sn(vec2(a1 * 5.0, 3.0) + sd) * 0.55 + sn(vec2(a1 * 13.0, 9.0) - sd) * 0.45, 1.0), thrown = smoothstep(1.35 + 2.6 * rays, 1.0, r) * (0.5 + 0.5 * g), lump = 0.5 + 0.9 * (cl - 0.5) + 0.5 * (gr - 0.5);
            float soot = smoothstep(vFar.x, 1.2, r * (0.75 + 0.5 * sn(q * 1.7 + sd))) * (0.50 + 0.25 * g) * (1.0 - 0.45 * max(vSoil.z, vSoil.x)); if (nk > 0.5) soot = smoothstep(1.0, 0.42, r / vFar.x * (0.72 + 0.56 * sn(q * 1.1 + sd))) * (0.80 + 0.22 * g); float e = clamp(max(lip * (0.75 + 0.5 * cl), thrown), 0.0, 1.0);
            vec3 ash = mix(vec3(0.020, 0.018, 0.016), mix(vec3(0.115, 0.103, 0.088), earth * 0.75, 0.4) * (0.45 + 0.6 * sn(q * 2.3 - sd) + 0.5 * sn(vP.xz * 0.021 + sd)), nk * smoothstep(1.3, 2.6, r)); c = mix(ash, earth * (0.5 + 0.9 * lump), e); a = max(e * 0.97, soot * mix(0.88, 0.95, nk)) * vFar.y; ${over ? '' : 'a = 1.0;'} bump *= e; }
          if (uPh > 0.0 && px < 3.0) { // grain and stones from photographs, laid on the slope itself
            float l = vSoil.z > 0.5 ? 5.0 : 3.0, k1 = uPh * smoothstep(3.0, 0.8, px), k2 = uPh * smoothstep(0.25, 0.06, px), on = r < 1.0 ? 1.0 : clamp(a * 1.2, 0.0, 1.0);
            vec4 p1 = phG(l, vP.xz / (r < 2.0 ? 9.0 : 31.0)), p2 = phG(3.0, vP.zx / 2.3); c = phTint(c, p1, k1 * 0.9); c = phTint(c, p2, k2); bump += (p1.xy * 0.9 * k1 + p2.yx * 1.1 * k2) * on; }
          if (a < 0.01) discard; gGn = normalize(normalize(vWn) + vec3(-bump.x, 0.0, -bump.y) * 0.55); gGn.y = max(gGn.y, 0.05);
          { vec3 S = uSunW; float aa = dot(S.xz, S.xz); if (r < 1.0 && aa > 1e-4) { vec2 h = q; float b = dot(h, S.xz), t = (-b + sqrt(max(b * b + aa * max(1.0 - dot(h, h), 0.0), 0.0))) / aa; gSh = smoothstep(-0.03, 0.04, hy / rc - 0.05 + S.y * t); } } // the far lip between here and the sun
          ${flat ? 'a *= smoothstep(1.5, 1.25, r);' : ''} diffuseColor = vec4(c, a); }`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gGn, 0.0)).xyz);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= gSh; reflectedLight.indirectDiffuse *= mix(1.0, 0.55, smoothstep(0.0, 0.35, -vDig.y / vDig.x));');
    };
    G.sunShadow(m); const k = 'scar' + (over ? 1 : flat ? 2 : 0); m.customProgramCacheKey = () => k; return m;
  }
  const LIP = [0.9, 0.93, 0.965, 1.0, 1.04, 1.09, 1.16, 1.24, 1.34], inner = (n) => Array.from({ length: n }, (_, i) => (i + 1) / (n + 1) * 0.9).concat(LIP), IN = inner(12), INN = inner(30), OUT = [1.24, 1.34, 1.5, 1.7, 2.0, 2.4, 3.0, 3.8, 4.6];
  // a trunk lying along +z with the stumps of its branches and a torn root plate
  function trunkGeo() {
    const P = [], N = [], C = [], add = (g, col) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(...col); };
    const r = G.rng(5), tr = new T.CylinderGeometry(0.004, 0.015, 1, 6, 1, true); tr.rotateX(Math.PI / 2); tr.translate(0, 0.03, 0.5); add(tr, [0.090, 0.068, 0.048]);
    for (let i = 0; i < 9; i++) { const z = 0.2 + i * 0.083, R = 0.105 * (1.12 - z) + 0.012, b = new T.ConeGeometry(R, 0.17, 9, 1, true), q = b.attributes.position; for (let k = 0; k < q.count; k++) { const m = 0.6 + r() * 0.7; q.setX(k, q.getX(k) * m); q.setZ(k, q.getZ(k) * m); } b.rotateX(Math.PI / 2); b.scale(1, 0.55, 1); b.translate(0, 0.035, z + 0.06); add(b, i % 3 ? [0.038, 0.062, 0.024] : [0.070, 0.060, 0.030]); } // boughs, half of them crushed
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, l = 0.03 + r() * 0.035, b = new T.ConeGeometry(0.007, l, 4, 1, true); b.translate(0, l / 2, 0); b.rotateX(-0.25 - r() * 0.5); b.rotateZ(a); b.translate(0, 0.03, 0); add(b, [0.055, 0.040, 0.028]); } // roots
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
  }
  // blocks of earth, paving or rock thrown out, lying round the holes near the camera
  function blockGeo() { const g = new T.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.72 + 0.5 * hash(Math.round(p.getX(i) * 50) + Math.round(p.getY(i) * 50) * 7 + Math.round(p.getZ(i) * 50) * 13); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
  const CELL = 250;
  class Scars {
    constructor(world) { this.w = world; this.hits = []; this.queue = []; this.marks = []; this.t = 0; this.fell = []; this.ver = 0; this.holes = []; this.grid = new Map(); this.num = 0; this.down = []; this.mat = groundMat(); this.matFlat = groundMat(false, true); this.matOver = groundMat(true);
      const m = this.log = new T.InstancedMesh(trunkGeo(), G.sunShadow(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })), 600); m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; world.scene.add(m);
      const k = this.rock = new T.InstancedMesh(blockGeo(), G.sunShadow(new T.MeshStandardMaterial({ roughness: 1, flatShading: true, envMapIntensity: 0.6 })), 900); k.setColorAt(0, new T.Color(1, 1, 1)); k.count = 0; k.visible = false; k.frustumCulled = false; k.matrixAutoUpdate = false; k.receiveShadow = true; world.scene.add(k);
      const g = new T.BufferGeometry(); [['position', 3], ['normal', 3], ['dig', 4], ['soil', 3], ['far', 2]].forEach((q) => g.setAttribute(q[0], new T.BufferAttribute(new Float32Array(9 * q[1]), q[1]))); [this.mat, this.matFlat, this.matOver].forEach((q) => { const o = new T.Mesh(g, q); o.receiveShadow = true; o.visible = false; world.scene.add(o); }); } // never seen: has the shaders built before the first bomb falls
    // ---------- the shape of the ground
    // how much lower (-) or higher (+) the ground has become at a place that stood at height y0
    dig(x, z, y0) {
      if (!this.holes.length) return 0; const L = this.grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)); if (!L) return 0; let o = 0;
      for (let i = 0; i < L.length; i++) {
        const h = L[i], dx = x - h.x, dz = z - h.z, q = dx * dx + dz * dz; if (q > h.reach2) continue; const r = Math.sqrt(q) / h.rc / rim(Math.atan2(dz, dx), h.n);
        if (r < CROSS) { // a flat floor of fallen earth, slopes that grow steeper towards the lip, and lumps
          const t = clamp((r - 0.14) / (CROSS - 0.14), 0, 1), p = -h.d * (1 - Math.pow(t, 1.65)), lump = this._lump(h, dx, dz) * h.d * (h.nuke ? 0.09 : 0.12) * Math.min(1, (CROSS - r) * 5), plane = h.y + dx * h.gx + dz * h.gz - y0, k = smooth(0.55, CROSS, r); o = Math.min(o, plane + (o - plane) * k + p + lump); }
        else if (r < 2.1) { const u = r < 1 ? (r - CROSS) / (1 - CROSS) : Math.pow((2.1 - r) / 1.1, 2.3); o += h.h * (r < 1 ? Math.sin(u * 1.5708) : u) * (0.8 + 0.5 * (this._lump(h, dx, dz) + 0.5)); }
      }
      return o;
    }
    _lump(h, dx, dz) { const k = 7 / h.rc, x = dx * k + h.n * 3.1, z = dz * k, i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), H = (p, q) => hash(p * 1.7 + q * 91.3); return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b - 0.5; }
    // is this place inside a hole? pad: in radii
    inside(x, z, pad) { const L = this.holes.length && this.grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)); if (!L) return false; for (let i = 0; i < L.length; i++) { const h = L[i], dx = x - h.x, dz = z - h.z, r = h.rc * (pad || CROSS); if (dx * dx + dz * dz < r * r) return true; } return false; }
    _index() { this.grid.clear(); this.holes.forEach((h) => { const R = h.rc * 2.45; h.reach2 = R * R; for (let i = Math.floor((h.x - R) / CELL); i <= Math.floor((h.x + R) / CELL); i++) for (let j = Math.floor((h.z - R) / CELL); j <= Math.floor((h.z + R) / CELL); j++) { const k = i + ',' + j; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(h); } }); this.t = 0; }
    _drop(m) { [m.a, m.b].forEach((o) => { if (o) { this.w.scene.remove(o); o.geometry.dispose(); } }); if (m.hole) { const i = this.holes.indexOf(m.hole); if (i >= 0) this.holes.splice(i, 1); } }
    // the ground made whole again near a place: runways before a new flight
    mend(x, z, r) { const n = this.marks.length; this.marks = this.marks.filter((m) => { if (Math.hypot(m.x - x, m.z - z) > r + m.rc) return true; this._drop(m); return false; }); if (this.marks.length !== n) this._index(); }

    // dig a hole of radius rc at a place. o: depth and lip in radii, nuke, far: how far out the ground is scorched, in radii
    mark(p, rc, o) {
      const w = this.w; o = o || {}; if (!w || G.devGuard(p.x, p.z, rc * 3.2) || w.onDeck(p.x, p.z) || w.rawHeight(p.x, p.z) < G.SEA + 0.4) return;
      const H = (x, z) => w.groundHeight(x, z), y0 = H(p.x, p.z), e = Math.max(rc * 0.8, 5), gx = clamp((H(p.x + e, p.z) - H(p.x - e, p.z)) / (2 * e), -1, 1), gz = clamp((H(p.x, p.z + e) - H(p.x, p.z - e)) / (2 * e), -1, 1), yc = (H(p.x + e, p.z) + H(p.x - e, p.z) + H(p.x, p.z + e) + H(p.x, p.z - e)) / 4;
      const pave = w.surfaceAt(p.x, p.z) === 'paved' ? 1 : 0, gk = G.groundKind(w, p.x, p.z), far = o.far || 4.5; let d = rc * (o.depth || 0.46) * (1 - 0.35 * gk.rock);
      if (!o.nuke) for (let i = 0; i < 8; i++) { const a = i * 0.785, h = w.rawHeight(p.x + Math.cos(a) * rc, p.z + Math.sin(a) * rc); d = Math.min(d, Math.max(0.3, h - G.SEA - 0.6 + (h > 0.5 ? 1e3 : 0))); } // beside the water it cannot go below it
      const n = ++this.num, h = { x: p.x, z: p.z, rc, d, h: rc * (o.lip || 0.10) * (1 - 0.4 * pave), y: Math.min(yc, y0 + d * 0.5), gx, gz, n, nuke: !!o.nuke }; this.holes.push(h); this._index();
      for (let i = this.marks.length - 1; i >= 0; i--) { const m = this.marks[i]; if (Math.hypot(m.x - p.x, m.z - p.z) + m.rc * 1.6 < rc * CROSS * 0.85) { [m.a, m.b].forEach((q) => { w.scene.remove(q); q.geometry.dispose(); }); m.a = m.b = null; } } // swallowed whole
      const seg = o.nuke ? 144 : rc > 9 ? 56 : 40, rings = OUT.slice(); if (far > 4.6) for (let k = 5; k < far; k *= 1.16) rings.push(k); rings[rings.length - 1] = far; const m = { x: p.x, z: p.z, rc, hole: h, a: this._mesh(o.nuke ? INN : IN, seg, h, H, [gk.sand, pave, pave ? 0 : gk.rock], far, this.mat, true), b: this._mesh(rings, seg, h, H, [gk.sand, pave, pave ? 0 : gk.rock], far, this.matOver, false) }; this.marks.push(m);
      { const fx = G.fx, D = fx && fx.decals; if (D) fx.decals = D.filter((q) => { const on = Math.hypot(q.position.x - p.x, q.position.z - p.z) < rc + q.scale.x; if (on) w.scene.remove(q); return !on; }); }
      if (this.marks.length > MAXM) { this._drop(this.marks.shift()); this._index(); } this._blocks(m, pave, gk); this.look = 1; return h;
    }
    _mesh(rings, seg, h, H, soil, far, mat, core) {
      const w = this.w, P = [], N = [], D = [], F = [], I = [], pad = h.nuke ? 0.42 : 0.06, rc = h.rc, e = Math.max(rc * 0.03, 0.25), y0 = h.y, B = (x, z) => Math.max(w.rawHeight(x, z), G.SEA);
      const put = (x, z, k) => { const X = h.x + x, Z = h.z + z, y = H(X, Z), E = k > 2.2 ? Math.max(e, 8) : e, up = pad + (h.nuke ? 0 : w.kerbAt(X, Z)); P.push(x, y - y0 + (core && k < 0.8 ? 0 : core ? up * smooth(0.8, 1, k) : up), z); if (k > 2.2 && h.nuke) P[P.length - 2] += 9 * Math.min(1, Math.hypot(H(X + 30, Z) - y, H(X, Z + 30) - y) / 30); D.push(rc, y - B(X, Z), h.n, h.nuke ? 1 : 0); const a = (H(X + E, Z) - H(X - E, Z)) / (2 * E), b = (H(X, Z + E) - H(X, Z - E)) / (2 * E), l = Math.hypot(a, 1, b); N.push(-a / l, 1 / l, -b / l); F.push(far, G.devGuard(X, Z, 6) || (k > 1.5 && w.rawHeight(X, Z) < G.SEA + 0.6) ? 0 : 1); };
      if (core) put(0, 0, 0); rings.forEach((k, j) => { for (let i = 0; i < seg; i++) { const a = i / seg * 6.28318, r = k * rc * (k < 3 ? rim(a, h.n) : 1); put(Math.cos(a) * r, Math.sin(a) * r, k); const o = (core ? 1 : 0) + j * seg, n = (i + 1) % seg; if (!j) { if (core) I.push(0, o + n, o + i); } else I.push(o - seg + i, o + n, o + i, o - seg + i, o - seg + n, o + n); } });
      const n = P.length / 3, S = new Float32Array(n * 3), g = new T.BufferGeometry(); for (let i = 0; i < n; i++) S.set(soil, i * 3); [['position', P, 3], ['normal', N, 3], ['dig', D, 4], ['soil', S, 3], ['far', F, 2]].forEach((q) => g.setAttribute(q[0], new T.Float32BufferAttribute(q[1], q[2]))); g.setIndex(I); g.computeBoundingSphere();
      const m = new T.Mesh(g, mat); m.position.set(h.x, y0, h.z); m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true; w.scene.add(m); return m;
    }
    _blocks(m, pave, gk) {
      const rc = m.rc, L = m.rocks = [], n = Math.round(clamp(26 + rc * 1.1, 26, 150)), c = pave ? [[0.125, 0.118, 0.106], [0.05, 0.05, 0.05], [0.10, 0.078, 0.056]] : gk.rock > 0.5 ? [[0.17, 0.155, 0.14], [0.24, 0.22, 0.19]] : gk.sand > 0.5 ? [[0.30, 0.215, 0.14], [0.22, 0.16, 0.11]] : [[0.11, 0.082, 0.056], [0.15, 0.115, 0.08]];
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random(), k = u < 0.3 ? 0.25 + Math.random() * 0.6 : 1 + 1.7 * Math.pow(Math.random(), 1.8), s = Math.min(rc * 0.07, 5) * (0.3 + Math.pow(Math.random(), 3) * 1.3) + 0.12; L.push([m.x + Math.cos(a) * k * rc, m.z + Math.sin(a) * k * rc, s, Math.random() * 6.28, (Math.random() - 0.5) * 0.9, pave && Math.random() < 0.5 ? 0.35 : 0.8, c[Math.random() * c.length | 0]]); }
    }

    // ---------- the blast
    // a weapon has gone off at p: R = how far it does damage, def: which one it was
    hit(p, R, nuke, def) {
      const w = this.w, g = w.groundHeight(p.x, p.z); if (!nuke && p.y - g > R * 0.6) return; const h = { x: p.x, z: p.z, R: nuke ? R : R * 0.85, t: w.now, nuke, n: ++this.ver, rc: 0 }; this.hits.push(h); if (this.hits.length > MAXH) this.hits.shift(); this.t = 0;
      const k = def && def.pen ? { depth: 0.62, lip: 0.13 } : {}, high = p.y - g; // one that bursts high up presses the ground down and scorches it; it digs no deep hole
      if (nuke) { const o = Scars.bowl(R, high); h.rc = o[0]; this.mark(p, o[0], { depth: o[1], lip: o[2], nuke: true }); }
      else if (high < 5 + R * 0.05 || (def && def.pen)) { h.rc = R * 0.111; this.mark(p, h.rc, k); }
      if (w.street) { w.street.at.x = 1e9; this._burn(h); } if (w.crowd) w.crowd.alarm(h); if (w.trees) this._trees(h); if (w.homes) { if (nuke) this._homes(p, R, h); else w.fellHomes(p, R * 0.8); } if (G.Flora.grass) G.Flora.grass.clear(p.x, p.z, h.R);
    }
    // country houses fall as the wave gets to them: all of them close by, further out fewer and fewer
    _homes(p, R, h) { const L = []; this.w.eachHome(p.x, p.z, R * 1.5, (e, d) => { const k = d / R; if (Math.random() < 1.15 - Math.max(0, k - 0.75) * 1.55) L.push([d, e]); }); L.sort((a, b) => a[0] - b[0]); if (L.length) this.down.push({ L, i: 0, t: h.t, p }); }
    // the hits that can matter within r of a place
    near(x, z, r) { return this.hits.filter((h) => Math.hypot(h.x - x, h.z - z) < h.R + r); }
    // is this place inside a hit? Gives the one that struck it hardest. At the devhouse nothing is touched
    at(x, z, L) { let b = null, k = 1; (L || this.hits).forEach((h) => { const d = Math.hypot(h.x - x, h.z - z) / h.R; if (d < k) { k = d; b = h; } }); if (b && G.devGuard(x, z, 0)) return null; this.k = k; return b; }
    // some of the cars go on burning, and a few blow up a moment later
    _burn(h) {
      const L = []; this.w.street.parked(h.x, h.z, h.R, (x, y, z) => { const d = Math.hypot(x - h.x, z - h.z); if (d > Math.max(h.R * 0.2, h.rc * 1.3) && d < h.R * (h.nuke ? 0.8 : 1) && !this.hits.some((o) => o !== h && Math.hypot(o.x - x, o.z - z) < o.R)) L.push([x, z]); });
      for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0, a = L[i]; L[i] = L[j]; L[j] = a; }
      L.slice(0, h.nuke ? 14 : 6).forEach((q, i) => this.queue.push({ x: q[0], z: q[1], t: h.nuke ? Math.hypot(q[0] - h.x, q[1] - h.z) / 450 + 0.5 + Math.random() * 4 : i < 3 ? 0.5 + Math.random() * 3.2 : 0.1, bang: i < 3 }));
    }
    _trees(h) {
      const w = this.w, TR = w.trees, A = TR.data, L = [], n = A.length / 4, r2 = h.R * h.R; for (let i = 0; i < n; i++) { const s = A[i * 4 + 3]; if (s <= 0) continue; const dx = A[i * 4] - h.x, dz = A[i * 4 + 2] - h.z, d = dx * dx + dz * dz; if (d > r2 || G.devGuard(A[i * 4], A[i * 4 + 2], 0)) continue; if (d > r2 * 0.03 && d > h.rc * h.rc * 1.7) L.push([A[i * 4], A[i * 4 + 2], (s % 100) * (0.75 + 0.2 * Math.random()), Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.7, h.t + Math.sqrt(d) / 340]); A[i * 4 + 3] = 0; }
      TR.tex.needsUpdate = true; const keep = L.length > 260 ? L.filter(() => Math.random() < 260 / L.length) : L; this.fell.push(...keep); if (this.fell.length > 600) this.fell.splice(0, this.fell.length - 600); this.lay = 1;
    }
    // no tree is planted again where one was blown down
    bare(x, z) { const H = this.hits; for (let i = 0; i < H.length; i++) { const dx = H[i].x - x, dz = H[i].z - z; if (dx * dx + dz * dz < H[i].R * H[i].R) return !G.devGuard(x, z, 0); } return false; }
    update(dt, cam) {
      const w = this.w, fx = G.fx; for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if ((q.t -= dt) > 0) continue; this.queue.splice(i, 1); const p = new T.Vector3(q.x, w.groundHeight(q.x, q.z) + 1, q.z);
        if (q.bang) { fx.fuelBlast(p, 0, 0, 0, 6, 0.42, true); G.audio.explosion(cam.distanceTo(p), 0.25, p); } fx.addEmitter({ x: q.x, y: p.y, z: q.z, size: 2.6, life: 45 + Math.random() * 40, fire: 30 + Math.random() * 25 }); }
      if (this.down.length) this.down = this.down.filter((v) => { const A = []; while (v.i < v.L.length && v.L[v.i][0] < (w.now - v.t) * 450 && A.length < 400) A.push(v.L[v.i++][1]); if (A.length) w.ruinHomes(A, v.p); return v.i < v.L.length; });
      if (this.lay) { // falling away from the blast
        const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), X = new T.Vector3(1, 0, 0), S = new T.Vector3(), q2 = new T.Quaternion(); let busy = false;
        this.fell.forEach((f, i) => { const t = clamp((w.now - f[4]) / (0.5 + f[2] * 0.05), 0, 1), y = w.groundHeight(f[0], f[1]), e = 4, up = Math.atan2(w.groundHeight(f[0] + Math.sin(f[3]) * e, f[1] + Math.cos(f[3]) * e) - y, e); if (t < 1) busy = true; Q.setFromAxisAngle(UP, f[3]); q2.setFromAxisAngle(X, -(up + (Math.PI / 2 - up) * (1 - t * t))); Q.multiply(q2); M.compose(V.set(f[0], y, f[1]), Q, S.set(f[2], f[2], f[2])); this.log.setMatrixAt(i, M); });
        this.log.count = this.fell.length; this.log.instanceMatrix.needsUpdate = true; if (!busy) this.lay = 0; }
      if ((this.t -= dt) > 0) return; this.t = 0.5; const L = this.hits.map((h) => [Math.hypot(h.x - cam.x, h.z - cam.z) - h.R, h]).sort((a, b) => a[0] - b[0]).slice(0, NU); L.forEach((e, i) => U.uScar.value[i].set(e[1].x, e[1].z, e[1].R, 0)); U.uScarN.value = L.length;
this._view(cam); this.log.visible = this.fell.some((f) => Math.hypot(f[0] - cam.x, f[1] - cam.z) < 3000) && cam.y - w.groundHeight(cam.x, cam.z) < 2500;
    }

    // which holes are cut out of the ground: those that show most from here. The others are drawn flat
    _view(cam) {
      const M = this.marks, V = []; M.forEach((m) => { if (!m.a) return; const d = Math.hypot(m.x - cam.x, m.hole.y - cam.y, m.z - cam.z), on = d < 400 * m.rc; m.a.visible = m.b.visible = on; if (on) V.push([Math.max(d - m.rc, 1) / m.rc, m]); }); V.sort((a, b) => a[0] - b[0]); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0;
      V.forEach((e, i) => { const m = e[1], cut = i < NH; m.a.material = cut ? this.mat : this.matFlat; if (!cut) return; const r = m.rc * (CROSS + 0.045); U.uHole.value[n++].set(m.x, m.z, r, m.hole.n); x0 = Math.min(x0, m.x - r * 1.12); x1 = Math.max(x1, m.x + r * 1.12); z0 = Math.min(z0, m.z - r * 1.12); z1 = Math.max(z1, m.z + r * 1.12); });
      U.uHoleN.value = n; if (n) U.uHoleB.value.set((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2);
      const B = this.hits.filter((h) => h.nuke); B.slice(-NA).forEach((h, i) => U.uAsh.value[i].set(h.x, h.z, h.R * 1.05, hash(h.x * 0.01 + h.n))); U.uAshN.value = Math.min(NA, B.length);
      const k = this.rock, w = this.w; if (this.look || !this.rat || this.rat.distanceToSquared(cam) > 900) { this.look = 0; (this.rat || (this.rat = new T.Vector3())).copy(cam); k.count = 0; const O = new T.Object3D(), c = new T.Color();
        V.forEach((e) => { const m = e[1]; if (!m.rocks || e[0] * m.rc > 250 + m.rc * 22) return; m.rocks.forEach((q) => { if (k.count >= 900 || w.rawHeight(q[0], q[1]) < G.SEA + 0.5) return; O.position.set(q[0], w.groundHeight(q[0], q[1]) + q[2] * 0.15, q[1]); O.scale.set(q[2], q[2] * q[5], q[2] * (0.7 + 0.5 * hash(q[3]))); O.rotation.set(q[4], q[3], q[4] * 0.7); O.updateMatrix(); k.setColorAt(k.count, c.setRGB(...q[6])); k.setMatrixAt(k.count++, O.matrix); }); });
        k.visible = k.count > 0; k.instanceMatrix.needsUpdate = true; k.instanceColor.needsUpdate = true; }
    }
  }
  // the hole a nuclear blast leaves: radius, depth and lip in radii. high: how far above the ground it went off
  Scars.bowl = (R, high) => (high > R * 0.1 ? [Math.min(R * 0.055, 330), 0.10, 0.02] : [Math.min(R * 0.11, 150 + R * 0.05), 0.33, 0.07]);
  Scars.U = U; Scars.hash = hash; Scars.PARS = `uniform vec4 uScar[${NU}]; uniform int uScarN;\nbool scarred(vec2 p){ for (int i = 0; i < uScarN; i++) { vec2 d = p - uScar[i].xy; if (dot(d, d) < uScar[i].z * uScar[i].z) return true; } return false; }\n`;
  G.Scars = Scars;
})();
