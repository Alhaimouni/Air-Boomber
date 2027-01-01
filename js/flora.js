// Plants near the camera: trees with a trunk and hundreds of leafy twigs, and grass, corn and weeds standing on the ground. The pictures of
// twigs, leaves and blades are photographs put together by tools/flora/build.py. Everything is fixed to the ground and never turns to the
// camera. Until the pictures are there (or if they cannot be had) the simple trees of js/terrain.js stand alone, and nothing grows.
(function () {
  'use strict';
  const T = THREE, TR = G.Terrain, clamp = G.clamp, smoothstep = G.smoothstep, F = G.Flora = { ready: false, fine: 1 /* 0-1, from the graphics settings */ }, NEAR = 180, BLEND = 45;
  const S = 512; // one tree in the wide picture of all of them, seen from afar
  const picture = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.crossOrigin = 'anonymous'; i.src = url; });
  const tex = (img, wrap) => { const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t; };
  const U = F.U = { tPlants: { value: null }, tBark: { value: null }, uReach: { value: 1 } };
  Promise.all([picture('img/flora/plants.webp?v=1'), picture('img/flora/bark.webp?v=1')]).then((p) => { U.tPlants.value = tex(p[0]); U.tBark.value = tex(p[1], true); F.ready = true; }).catch(() => 0);

  // ---------- the shape of a tree, one unit high
  const V = (x, y, z) => new T.Vector3(x, y, z);
  function shape() {
    const P = [], N = [], C = [], I = []; // C: picture u, v, bark 1, light 0-1
    const quad = (p, n, uv, bark, lit) => { const o = P.length / 3; for (let i = 0; i < 4; i++) { P.push(p[i].x, p[i].y, p[i].z); const m = Array.isArray(n) ? n[i] : n; N.push(m.x, m.y, m.z); C.push(uv[i][0], uv[i][1], bark, lit.length ? lit[i] : lit); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const limb = (a, b, ra, rb, half, sides) => { const d = b.clone().sub(a), L = d.length(), u = V(d.z, 0, -d.x); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize(); d.normalize(); const w = d.clone().cross(u);
      for (let i = 0; i < sides; i++) { const ring = [i, i + 1].map((k) => { const t = k / sides * 6.2832; return u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); }), at = (e, k, r) => e.clone().addScaledVector(ring[k], r), u0 = half * 0.5 + 0.02 + 0.46 * i / sides, u1 = half * 0.5 + 0.02 + 0.46 * (i + 1) / sides, v = L * 6;
        quad([at(a, 0, ra), at(a, 1, ra), at(b, 1, rb), at(b, 0, rb)], [ring[0], ring[1], ring[1], ring[0]], [[u0, 0], [u1, 0], [u1, v], [u0, v]], 1, 0.62); } };
    return { quad, limb, geo: () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('pic', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); return g; } };
  }
  const cell = (k, u, v) => [(k % 4 + 0.006 + u * 0.988) / 4, ((k >> 2) + 0.006 + v * 0.988) / 2];
  F.shape = shape; F.cell = cell;
  // a fir: whorls of boughs, each folded along its stem so that it is seen from the side as well as from above
  function fir(seed, fine) {
    const r = G.rng(seed), B = shape(), tiers = fine ? 20 : 13; B.limb(V(0, -0.02, 0), V(0, 0.5, 0), 0.013, 0.008, 1, fine ? 7 : 4); B.limb(V(0, 0.5, 0), V(0, 0.97, 0), 0.008, 0.002, 1, 4);
    for (let k = 0; k < tiers; k++) { const t = k / (tiers - 1), y = 0.09 + 0.86 * t, len = (0.205 * Math.pow(1 - t, 0.78) + 0.022) * (k ? 1 : 0.8), n = t > 0.85 ? 4 : fine ? 6 : 5, a0 = r() * 6.28;
      for (let i = 0; i < n; i++) { const a = a0 + (i + (r() - 0.5) * 0.5) / n * 6.283, L = len * (0.76 + r() * 0.42), sink = 0.42 - 0.95 * t + (r() - 0.5) * 0.3, dir = V(Math.cos(a), -sink, Math.sin(a)).normalize(), side = V(-Math.sin(a), 0, Math.cos(a)), w = L * (fine ? 0.62 : 0.86), foot = V(0, y + (r() - 0.5) * 0.02, 0), tip = foot.clone().addScaledVector(dir, L * 1.06), pc = 2 + (r() * 2 | 0), up = V(0, 1, 0), fold = 0.55 + r() * 0.35;
        [-1, 1].forEach((s) => { const e = side.clone().multiplyScalar(s * w).addScaledVector(up, -w * fold), uE = 0.5 + s * 0.46, nT = dir.clone().multiplyScalar(1.0).addScaledVector(up, 0.42).addScaledVector(side, s * 0.45).normalize(), nF = dir.clone().multiplyScalar(0.8).addScaledVector(up, 0.5).normalize(), dark = 0.30 + 0.28 * t;
          B.quad([foot, foot.clone().add(e), tip.clone().add(e), tip], [nF, nT, nT, nT], [cell(pc, 0.5, 0.91), cell(pc, uE, 0.91), cell(pc, uE, 0.02), cell(pc, 0.5, 0.02)], 0, [dark, 0.62 + 0.2 * t, 1, 1]); }); } }
    const s = 0.035; [0, 1].forEach((q) => { const e = q ? V(0, 0, s) : V(s, 0, 0), a = V(0, 0.90, 0), b = V(0, 1, 0); B.quad([a.clone().sub(e), a.clone().add(e), b.clone().add(e), b.clone().sub(e)], V(0, 1, 0), [cell(2, 0.05, 0.9), cell(2, 0.95, 0.9), cell(2, 0.95, 0.02), cell(2, 0.05, 0.02)], 0, 0.95); });
    return B.geo();
  }
  // a broadleaf: a trunk that forks, and masses of leaves round the end of each fork
  function broad(seed, fine) {
    const r = G.rng(seed), B = shape(), mid = V(0, 0.62, 0), masses = 24, per = fine ? 11 : 4, fork = V((r() - 0.5) * 0.05, 0.30 + r() * 0.05, (r() - 0.5) * 0.05); B.limb(V(0, -0.02, 0), fork, 0.030, 0.021, 0, fine ? 8 : 5);
    for (let m = 0; m < masses; m++) { const t = (m + 0.5) / masses, cy = 1 - 1.72 * t, a = m * 2.39996 + r() * 0.5, q = Math.sqrt(Math.max(0, 1 - cy * cy)), R = 0.60 + r() * 0.36, c = V(Math.cos(a) * q * 0.36 * R, 0.62 + cy * 0.31 * R, Math.sin(a) * q * 0.36 * R), size = 0.085 + r() * 0.055; if (m % 3 === 0 || (fine && m % 2)) B.limb(fork, c, 0.012, 0.003, 0, fine ? 4 : 3);
      for (let i = 0; i < per; i++) { const d = V(r() * 2 - 1, r() * 1.8 - 0.8, r() * 2 - 1).normalize(), p = c.clone().addScaledVector(d, size * (0.35 + 0.55 * r())), out = p.clone().sub(mid); out.y *= 0.9; const deep = clamp(out.length() / 0.40, 0, 1), n = out.normalize().multiplyScalar(0.7).addScaledVector(d, 0.65).add(V(0, 0.18, 0)).normalize();
        const f = d.clone().multiplyScalar(0.8).add(V(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(), u = V(-f.z, 0.001, f.x).normalize(), w = f.clone().cross(u), g = r() * 6.283, h = size * (fine ? 0.88 : 1.35) * (0.8 + r() * 0.4), U1 = u.clone().multiplyScalar(Math.cos(g) * h).addScaledVector(w, Math.sin(g) * h), W1 = u.clone().multiplyScalar(-Math.sin(g) * h).addScaledVector(w, Math.cos(g) * h), k = r() * 2 | 0;
        const lit = clamp((0.34 + 0.72 * deep * deep) * (0.74 + 0.36 * d.y + 0.12 * cy), 0.24, 1.15); B.quad([p.clone().sub(U1).sub(W1), p.clone().add(U1).sub(W1), p.clone().add(U1).add(W1), p.clone().sub(U1).add(W1)], n, [cell(k, 0, 1), cell(k, 1, 1), cell(k, 1, 0), cell(k, 0, 0)], 0, lit); } }
    return B.geo();
  }

  // ---------- which trees stand in each of the eight pictures: [x, z, height, shape, turn], in widths of the picture
  const GROUPS = []; { const r = G.rng(77); for (let k = 0; k < 8; k++) { const con = k % 2 === 0, L = []; if (k > 3) L.push([0, 0, 0.93, con ? (k >> 1) & 1 : 2 + ((k >> 1) & 1), k]); else { const n = con ? 8 : 6; for (let i = 0; i < n; i++) { const a = i * 2.39996 + k, d = (con ? 0.37 : 0.30) * Math.sqrt((i + 0.4) / n); L.push([Math.cos(a) * d, Math.sin(a) * d, ((con ? 0.62 : 0.56) + r() * (con ? 0.32 : 0.24)) * (1 - 0.42 * i / n), con ? r() * 2 | 0 : 2 + (r() * 2 | 0), r() * 6.283]); } } GROUPS.push(L); } }
  const SHAPES = [(f) => fir(5, f), (f) => fir(18, f), (f) => broad(3, f), (f) => broad(41, f)];
  const TWIG = `uniform sampler2D tPlants; uniform sampler2D tBark; varying vec4 vC; vec4 twig(){ if (vC.z > 0.5) return vec4(texture2D(tBark, vC.xy).rgb * vec3(0.8, 0.78, 0.74), 1.0); vec4 t = texture2D(tPlants, vC.xy); /* one triangle is all bark or all leaf */ t.rgb *= vC.x < 0.5 ? vec3(0.86, 0.87, 1.02) : vec3(0.84, 0.86, 0.90); return t; }`;
  // the far pictures are taken of these same trees, so that nothing changes when one takes over from the other
  function bake(R) {
    const rt = new T.WebGLRenderTarget(S * 8, S * 2, { format: T.RGBAFormat, type: T.UnsignedByteType, colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }), sc = new T.Scene(), geo = SHAPES.map((f) => f(true)), all = [];
    const mat = (k, top) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, uK: { value: k } }, vertexShader: `attribute vec4 pic; attribute vec4 at; attribute float turn; uniform float uK; varying vec4 vC; varying vec3 vL; void main(){ float c = cos(turn), s = sin(turn); vec3 p = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z) * at.w + at.xyz; vC = pic; vL = p;
        gl_Position = vec4((uK + p.x * 0.98 + 0.5) / 4.0 - 1.0, 2.0 * (${top ? '0.75 - p.z * 0.49' : '0.25 - (2.0 * p.y - 0.985) * 0.245'}) - 1.0, ${top ? '0.8 - p.y * 1.4' : '-p.z * 0.8'}, 1.0); }`,
      fragmentShader: `${TWIG} varying vec3 vL; uniform float uK; void main(){ vec4 t = twig(); if (t.a < 0.4 || abs(vL.x) > 0.5 || abs(vL.z) > 0.5) discard; gl_FragColor = vec4(t.rgb * vC.w, 1.0); }` });
    GROUPS.forEach((L, k) => L.forEach((e) => [false, true].forEach((top) => { const g = geo[e[3]].clone(); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array([e[0], 0, e[1], e[2]]), 4)); g.setAttribute('turn', new T.InstancedBufferAttribute(new Float32Array([e[4]]), 1)); g.instanceCount = 1; const m = new T.Mesh(g, mat(k, top)); m.frustumCulled = false; sc.add(m); all.push(m); })));
    const old = R.getRenderTarget(), col = R.getClearColor(new T.Color()), al = R.getClearAlpha(), ac = R.autoClear, sh = R.shadowMap.autoUpdate; R.setClearColor(new T.Color(0, 0, 0), 0); R.autoClear = true; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.render(sc, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); R.setRenderTarget(old); R.setClearColor(col, al); R.autoClear = ac; R.shadowMap.autoUpdate = sh;
    all.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); geo.forEach((g) => g.dispose()); return rt.texture;
  }

  const FINE = 60, MAXT = [420, 1500];
  class NearTrees {
    constructor(trees, scene) {
      this.t = trees; this.ball = new T.Sphere(); const u = trees.mat.uniforms;
      this.mat = new T.ShaderMaterial({ side: T.DoubleSide, fog: true, uniforms: Object.assign({}, u, U), vertexShader: `attribute vec4 pic; attribute vec4 at; attribute vec2 how; varying vec4 vC; varying float vShade; varying float vSeen; varying vec3 vN; varying vec3 vW; varying vec3 vLit; uniform float uCloudT; uniform float uNear; uniform vec3 uSun; uniform sampler2D tDet;
        #include <common>
        #include <fog_pars_vertex>
        ${TR.CLOUDS} ${TR.LIT}
        #include <logdepthbuf_pars_vertex>
        void main(){ float c = cos(how.x), s = sin(how.x); vec3 p = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z) * at.w, n = vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z);
          p.xz += vec2(0.8, 0.6) * sin(uCloudT * 1.3 + at.x * 0.7 + p.y * 0.25) * 0.05 * position.y * position.y * at.w * 0.12; vC = pic; vShade = how.y * pic.w; vN = n; p += at.xyz; vW = p; vLit = treeLit(n, p, p - cameraPosition) * vShade; /* at the corners is enough for so many small leaves */ vSeen = smoothstep(uNear, uNear - ${BLEND.toFixed(1)}, distance(cameraPosition, at.xyz));
          vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
          #include <logdepthbuf_vertex>
          #include <fog_vertex>
        }`, fragmentShader: TR.treeLight(`${TWIG} varying vec3 vLit;`, `vec4 t = twig(); vec2 px = fwidth(vC.xy) * vec2(2048.0, 1024.0); float a = t.a * (1.0 + 0.35 * max(0.0, log2(max(px.x, px.y)))); if (a < 0.42 || fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vSeen) discard;`, 'vLit') });
      const mk = (g, max) => { ['at', 'how'].forEach((n, i) => { const a = new T.InstancedBufferAttribute(new Float32Array(max * (i ? 2 : 4)), i ? 2 : 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); }); g.instanceCount = 0; const m = new T.Mesh(g, this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.max = max; scene.add(m); return m; };
      this.m = [true, false].map((f) => SHAPES.map((s) => mk(s(f), MAXT[f ? 0 : 1])));
    }
    view(cam) {
      const t = this.t, V = t.vis, A = t.data, P = t.per, p = cam.position, NEAR = t.near.value; const all = this.all || (this.all = []); let count = 0; this.m.forEach((l) => l.forEach((m) => { m.n = 0; }));
      for (let q = 0; q < V.length && V[q][0] < NEAR; q++) { const s = V[q][1]; for (let i = s * P * 4, e = i + t.count[s] * 4; i < e; i += 4) { const x = A[i], y = A[i + 1], z = A[i + 2], w = A[i + 3], size = w % 100, dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > (NEAR + 30) * (NEAR + 30)) continue;
        this.ball.center.set(x, y + size * 0.45, z); this.ball.radius = size * 0.75; if (!t.fr.intersectsSphere(this.ball)) continue;
        let yaw = Math.floor(x * 2) * 0.6180339 + Math.floor(z * 2) * 0.7548777; yaw -= Math.floor(yaw); const a = yaw * 6.2832, c = Math.cos(a), sn = Math.sin(a), L = GROUPS[Math.floor(w / 100)], tone = 0.78 + 0.44 * ((yaw * 7.3) % 1);
        for (let k = 0; k < L.length; k++) { const g = L[k], X = x + (c * g[0] - sn * g[1]) * size, Z = z + (sn * g[0] + c * g[1]) * size, D = Math.hypot(X - p.x, dy, Z - p.z); if (D > NEAR) continue; const e = all[count] || (all[count] = {}); count++; e.D = D; e.X = X; e.Y = L.length > 1 ? t.heightAt(X, Z) - 0.2 : y; e.Z = Z; e.h = g[2] * size; e.s = g[3]; e.a = g[4] + a; e.tone = tone * (0.93 + 0.14 * ((k * 0.37) % 1)); } } }
      // the nearest are drawn first, so that what they hide costs nothing
      const L = all.slice(0, count).sort((q, r) => q.D - r.D); for (let i = 0; i < count; i++) { const e = L[i], m = this.m[e.D < FINE ? 0 : 1][e.s]; if (m.n >= m.max) continue; const o = m.n++, at = m.geometry.attributes.at.array, h = m.geometry.attributes.how.array; at[o * 4] = e.X; at[o * 4 + 1] = e.Y; at[o * 4 + 2] = e.Z; at[o * 4 + 3] = e.h; h[o * 2] = e.a; h[o * 2 + 1] = e.tone; }
      this.m.forEach((l) => l.forEach((m) => { m.visible = m.n > 0; m.geometry.instanceCount = m.n; if (m.n) ['at', 'how'].forEach((n) => { const a = m.geometry.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, m.n * a.itemSize); a.needsUpdate = true; }); }));
    }
  }

  // ---------- grass
  const C = 10, REACH = 96, MOST = 20000, CELLS = Math.ceil(REACH / C), BINS = 256, src = [], from = new Uint16Array(MOST), bin = new Uint8Array(MOST), at = new Uint16Array(BINS);
  class Grass {
    constructor(world) {
      this.w = world; this.cells = new Map(); const S0 = G.WX.S0, P = [], N = [], UV = [], I = []; // three upright pictures crossed at the root
      for (let k = 0; k < 3; k++) { const a = k * 1.0472 + 0.2, c = Math.cos(a) * 0.55, s = Math.sin(a) * 0.55, o = P.length / 3, off = (k - 1) * 0.13; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach((q) => { P.push(q[0] * c - s * off, q[1], q[0] * s + c * off); N.push(0, 1, 0); UV.push(q[0] * (k & 1 ? -0.5 : 0.5) + 0.5, 1 - q[1]); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); ['ga', 'gb'].forEach((n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); });
      // Blades hide each other many times over, so the light on them is worked out at the corners and not again at every point
      const farU = G.farU, L = this.L = { uSunD: { value: G.SUN }, uSunC: { value: new T.Vector3() }, uSkyC: { value: new T.Vector3() }, tNs: { value: null }, mNs: { value: null }, uNs: { value: 0 } };
      const m = new T.MeshBasicMaterial({ side: T.DoubleSide }); m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, TR.U, U, L, farU, G.gustU);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ga; attribute vec4 gb; uniform float uCloudT; uniform float uReach; varying vec4 vG; varying vec3 vGc; varying vec3 vGl; uniform vec3 uSunD; uniform vec3 uSunC; uniform vec3 uSkyC; uniform sampler2D tNs; uniform mat4 mNs; uniform float uNs; uniform sampler2D tFar; uniform mat4 mFar; uniform float uFarOn; uniform sampler2D tDet;\n#include <packing>\n' + G.GUST + TR.CLOUDS)
          .replace('#include <begin_vertex>', `float kind = floor(gb.w), h1 = fract(ga.w), lim = floor(ga.w) * uReach, hh = fract(gb.w) * 2.0, a1 = h1 * 251.3, ca = cos(a1), sa = sin(a1), away = distance(cameraPosition, ga.xyz), k1 = smoothstep(lim, lim * 0.72, away);
            float wd = (0.75 + 0.35 * fract(h1 * 37.0)) * (1.12 + away * 0.012) * (kind < 0.5 ? 0.62 + hh * 0.5 : kind > 2.5 ? 0.25 + hh * 0.95 : 1.0); vec3 transformed = vec3((ca * position.x - sa * position.z) * wd, position.y * hh, (sa * position.x + ca * position.z) * wd) * k1;
            transformed.xz += vec2(0.8, 0.6) * (sin(uCloudT * 2.1 + ga.x * 0.35 + ga.z * 0.22) + 0.5 * sin(uCloudT * 5.3 + ga.x * 1.7)) * 0.07 * hh * position.y * position.y + (vec2(fract(h1 * 91.0), fract(h1 * 173.0)) - 0.5) * 0.35 * hh * position.y; { vec3 gu = gustAt(ga.xz, uCloudT); transformed.xz += gu.xy * gu.z * hh * position.y * 0.85; transformed.y *= 1.0 - 0.45 * min(gu.z, 1.0); } /* an aircraft low overhead (js/lowfly.js) */ transformed += ga.xyz;
            vG = vec4((mod(kind, 4.0) + 0.004 + uv.x * 0.992) / 4.0, (1.0 + 0.004 + uv.y * 0.992) / 2.0, position.y, kind); vGc = gb.rgb * (0.86 + 0.28 * fract(h1 * 57.0)); vec3 lp = vec3(ga.x, transformed.y, ga.z); float lit = max(uSunD.y, 0.0) * cloudShade(ga.xz) * landSun(ga.xyz), sky = 1.0;
            if (uFarOn > 0.5) { vec3 q = (mFar * vec4(lp, 1.0)).xyz; if (all(lessThan(abs(q.xy - 0.5), vec2(0.45))) && q.z < 1.0) lit *= step(q.z - 0.00045, textureLod(tFar, vec2(q.x * 0.5, q.y), 0.0).r); }
            if (uNs > 0.5) { vec4 q = mNs * vec4(lp, 1.0); q.xyz /= q.w; if (all(lessThan(abs(q.xyz - 0.5), vec3(0.49)))) lit *= step(q.z - 0.0008, unpackRGBAToDepth(textureLod(tNs, q.xy, 0.0))); }
            if (uWx[0].x > 0.5) { float g = wxGet(ga.xyz - cameraPosition).w; lit *= g; sky = 0.38 + 0.62 * g; }
            vGl = (uSunC * lit + uSkyC * sky) * 0.3183 + uWx[${S0 + 3}].rgb * sky * vec3(0.17, 0.25, 0.38) * (0.6 + 0.4 * position.y);`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vG; varying vec3 vGc; varying vec3 vGl; uniform sampler2D tPlants;`)
          .replace('#include <color_fragment>', `vec4 t = texture2D(tPlants, vG.xy); vec2 gx = fwidth(vG.xy) * vec2(2048.0, 1024.0); if (t.a * (1.0 + 0.45 * max(0.0, log2(max(gx.x, gx.y)))) < 0.4) discard; diffuseColor.rgb = (vG.w < 1.5 ? mix(vec3(dot(t.rgb, vec3(0.34))), t.rgb, vG.w < 0.5 ? 0.6 : 0.1) / 0.30 * vGc : mix(t.rgb, t.rgb / 0.10 * vGc, vG.w < 2.5 ? 0.25 : 0.45)) * mix(0.48, 1.06, smoothstep(0.0, 0.75, vG.z)) * vGl;`); };
      m.customProgramCacheKey = () => 'grass'; this.m = new T.Mesh(g, m); this.m.frustumCulled = false; this.m.matrixAutoUpdate = false; this.m.visible = false; world.scene.add(this.m); this.fr = new T.Frustum(); this.pm = new T.Matrix4(); this.ball = new T.Sphere(); this.ball.radius = C * 0.9;
    }
    // the noise picture the ground shader reads, and what it makes of it
    _noise(u, v, c) { const im = TR.U.tDet.value.image, n = im.width, d = im.data, x = (u - Math.floor(u)) * n - 0.5, y = (v - Math.floor(v)) * n - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (p, r) => d[((((r % n) + n) % n) * n + (((p % n) + n) % n)) * 4 + c]; return ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b) / 255; }
    _cell(i, j) {
      const w = this.w, x0 = i * C, z0 = j * C, H = (x, z) => w.rawHeight(x, z), HALF = 96000, mx = x0 + C / 2, mz = z0 + C / 2, y0 = H(mx, mz), none = null, home = Math.abs(mx) < HALF && Math.abs(mz) < HALF; if (w.surfaceAt(mx, mz) === 'water' || y0 > 1250 || Math.hypot(H(mx + 5, mz) - y0, H(mx, mz + 5) - y0) > 2.6) return none;
      if ([[1, 1], [9, 1], [1, 9], [9, 9], [5, 5]].every((e) => w.surfaceAt(x0 + e[0], z0 + e[1]) !== 'grass') || w.airdef.holds(mx, mz, 8) || G.devGuard(mx, mz, 8) || (mx > -72 && mx < -40 && mz > 1185 && mz < 1500) || (w.roadClose && w.roadClose(mx, mz, 26))) return none;
      const LD = G.Lands, CS = w.coverN, sz = home ? HALF * 2 : LD.FS, cv = home ? w.cover : LD.cover, ci = (mx / sz + 0.5) * CS | 0, cj = (mz / sz + 0.5) * CS | 0; if (ci < 0 || cj < 0 || ci >= CS || cj >= CS) return none;
      const k = (cj * CS + ci) * 4, wood = smoothstep(0.38, 0.52, cv[k] / 255), farm = home && cv[k + 1] / 255 > 0.35 && wood < 0.5, cold = home ? 0 : cv[k + 1] / 255, des = cv[k + 2] / 255, wet = smoothstep(0.42, 0.85, cv[k + 3] / 255); if (y0 > 1100 - cold * 1400) return none;
      const mow = G.AIRPORTS.some((a) => Math.abs(mx - a.x) < 330 && Math.abs(mz - a.z) < 3400) || G.AIRPORTS.some((a) => mx > a.x && mx < a.x + 780 && Math.abs(mz - a.z) < 920), near = []; w.forNear(mx, mz, 22, (b) => { if (b.alive !== false) near.push(b); });
      const yards = farm && w.farmyards ? w.farmyards.filter((f) => Math.abs(f[0] - mx) < 30 && Math.abs(f[1] - mz) < 30) : [];
      const r = G.rng((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x2545f491) >>> 0 || 1), A = this._noise(mx * 0.00019, mz * 0.00019, 0), n = 170, out = [];
      for (let q = 0; q < n; q++) { const x = x0 + r() * C, z = z0 + r() * C, u = r(), v = r(), t = r();
        if (w.surfaceAt(x, z) !== 'grass' || (w.scars && w.scars.bare(x, z))) continue; let inside = false; for (let b = 0; b < yards.length && !inside; b++) inside = Math.hypot(x - yards[b][0], z - yards[b][1]) < 18.5 + 2.5 * u; const edge = farm ? 6.5 + 1.5 * u : 0.5; /* a trodden yard round farm buildings */ for (let b = 0; b < near.length && !inside; b++) { const l = G.inBox(near[b], x, z); inside = Math.abs(l.x) < near[b].hw + edge && Math.abs(l.z) < near[b].hd + edge; } if (inside) continue;
        const bu = (0.80 * x - 0.60 * z) * 0.00143 + 0.37, bv = (0.60 * x + 0.80 * z) * 0.00143 + 0.37, Br = this._noise(bu, bv, 0), Bg = this._noise(bu, bv, 1), Cr = this._noise((0.45 * x - 0.893 * z) * 0.0111 + Br * 0.3, (0.893 * x + 0.45 * z) * 0.0111 + Bg * 0.3, 0), dry = clamp(A * 0.9 + Br * 0.55 - 0.42, 0, 1), rough = this._noise(x * 0.031, z * 0.031, 0);
        let kind = 0, h = (0.20 + 0.30 * rough) * (0.6 + 0.7 * u), keep = 0.95, c = [0.092 + 0.123 * dry, 0.126 + 0.072 * dry, 0.048 + 0.05 * dry]; const L = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
        if (mow) { h = 0.10 + 0.06 * u; keep = 1; c = L(c, [0.24, 0.26, 0.12], 0.45); }
        else if (des > 0.5) { keep = 0.035 + 0.10 * smoothstep(0.62, 0.8, rough); kind = u < 0.6 ? 3 : 0; h = kind ? 0.45 + 0.6 * v : 0.25 + 0.2 * v; c = kind ? [0.15, 0.13, 0.07] : [0.30, 0.25, 0.14]; }
        else if (farm) { const f = G.Fields.at(x, z), fh = (f.id & 255) / 256, f2 = ((f.id >>> 8) & 255) / 256, e = Math.abs(f.s), grown = G.Fields.grown(f.k);
          if (f.k < 0.16 && e < 2.6) { if (e > 0.7 && e < 1.7) continue; h = 0.08 + 0.06 * u; keep = 0.35; } else if (e < (f.k < 0.16 ? 5 : 1.9)) { kind = t < 0.18 ? 2 : t < 0.18 + grown * 0.25 ? 3 : 0; h = kind === 3 ? 0.7 + 0.7 * v : 0.40 + 0.40 * v; c = [0.105, 0.125, 0.055]; }
          else if (fh < 0.24) { kind = 1; h = 0.50 + 0.10 * v; c = L([0.070, 0.098, 0.036], [0.112, 0.138, 0.054], f2); } else if (fh < 0.46) { kind = 1; h = 0.82 + 0.12 * v; c = L([0.262, 0.216, 0.108], [0.330, 0.278, 0.155], f2); } else if (fh < 0.60) { keep = 0.05; h = 0.12 + 0.12 * v; }
          else if (fh < 0.86) { h = (0.10 + 0.22 * rough) * (0.7 + 0.6 * v); c = L([0.098, 0.118, 0.050], [0.158, 0.160, 0.076], f2); if (t < 0.012) { kind = 2; h = 0.4 + 0.3 * v; } } else if (fh < 0.98) { h = 0.20 + 0.12 * v; c = L([0.205, 0.185, 0.098], [0.265, 0.225, 0.135], f2); } else { kind = 1; h = 0.95 + 0.12 * v; c = [0.30, 0.27, 0.06]; } c = L(c, [0.142, 0.148, 0.070], 0.26); }
        else { if (t < 0.035) { kind = 2; h = 0.35 + 0.35 * v; } else if (t < 0.05 + wood * 0.05) { kind = 3; h = 0.5 + 0.9 * v; } else if (y0 > 500) { h *= 0.8; c = L(c, [0.16, 0.145, 0.085], smoothstep(450, 1100, y0) * 0.8); } c = L(c, [0.05, 0.085, 0.028], wet * 0.5); if (wood > 0) { keep = 1 - 0.6 * wood; c = L(c, [0.068, 0.080, 0.034], wood * 0.8); } }
        if (r() > keep) continue; const s = 0.84 + 0.32 * Cr; out.push(x, H(x, z) - 0.04, z, r(), c[0] * s, c[1] * s, c[2] * s, kind + clamp(h * 0.5, 0.02, 0.98)); }
      const N = out.length / 8; if (!N) return none; const D = new Float32Array(out); D.n = N; D.y = y0; for (let q = 0; q < N; q++) D[q * 8 + 3] = Math.floor(REACH * (0.13 + 0.87 * Math.pow(1 - q / Math.max(N, 60), 1.6))) + D[q * 8 + 3] * 0.998; // far off only the first few of each square are drawn
      return D;
    }
    // the ground has changed there
    clear(x, z, r) { for (const k of [...this.cells.keys()]) { const j = ((k % 65536) + 65536) % 65536 - 32768, i = (k - j - 32768) / 65536; if (Math.abs((i + 0.5) * C - x) < r + C && Math.abs((j + 0.5) * C - z) < r + C) this.cells.delete(k); } }
    view(cam) {
      const w = this.w, p = cam.position, up = p.y - Math.max(0, w.rawHeight(p.x, p.z)); if (up > REACH * 0.9 || up < -5) { this.m.visible = false; return; } if (this.cells.size > 3000) this.cells.clear();
      this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const ci = Math.floor(p.x / C), cj = Math.floor(p.z / C), a = this.g.attributes.ga.array, b = this.g.attributes.gb.array; U.uReach.value = 0.5 + 0.5 * F.fine; at.fill(0); let n = 0, fresh = Math.abs(p.x - this.lx) + Math.abs(p.z - this.lz) < 60 ? 12 : 1e9; this.lx = p.x; this.lz = p.z; // all at once only after a jump
     
      if (!this.order) { this.order = []; for (let j = -CELLS; j <= CELLS; j++) for (let i = -CELLS; i <= CELLS; i++) { const d = Math.hypot(i, j); if (d <= CELLS + 0.5) this.order.push([d, i, j]); } this.order.sort((q, r) => q[0] - r[0]); }
      for (const o of this.order) { const i = ci + o[1], j = cj + o[2], X = (i + 0.5) * C, Z = (j + 0.5) * C; this.ball.center.set(X, p.y - up, Z); const key = i * 65536 + j + 32768; let D = this.cells.get(key); if (D === undefined) { if (fresh <= 0) continue; this.ball.radius = C * 2; const seen = this.fr.intersectsSphere(this.ball); this.ball.radius = C * 0.9; if (!seen) continue; fresh--; this.cells.set(key, D = this._cell(i, j)); } if (!D) continue;
        this.ball.center.y = D.y; if (!this.fr.intersectsSphere(this.ball)) continue; const d = Math.hypot(X - p.x, D.y - p.y, Z - p.z) / U.uReach.value - C * 0.75;
        for (let q = 0; q < D.n && n < MOST; q++) { const s = q * 8; if (D[s + 3] < d) break; const e = Math.min(BINS - 1, Math.hypot(D[s] - p.x, D[s + 1] - p.y, D[s + 2] - p.z) * 2 | 0); src[n] = D; from[n] = s; bin[n++] = e; at[e]++; } }
      // the nearest first, so that the blades behind them are skipped by the graphics chip and not worked out in full
      for (let e = 0, o = 0; e < BINS; e++) { const c = at[e]; at[e] = o; o += c; }
      for (let q = 0; q < n; q++) { const D = src[q], s = from[q], t = at[bin[q]]++ * 4; a[t] = D[s]; a[t + 1] = D[s + 1]; a[t + 2] = D[s + 2]; a[t + 3] = D[s + 3]; b[t] = D[s + 4]; b[t + 1] = D[s + 5]; b[t + 2] = D[s + 6]; b[t + 3] = D[s + 7]; }
      const L = this.L, sun = G.game.sun, hemi = G.game.hemi, sm = sun.shadow.map; L.uSunC.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); L.uSkyC.value.set(hemi.color.r, hemi.color.g, hemi.color.b).multiplyScalar(hemi.intensity); L.uNs.value = sm && sun.castShadow ? 1 : 0; L.tNs.value = sm ? sm.texture : null; L.mNs.value = sun.shadow.matrix;
      this.g.instanceCount = n; this.m.visible = n > 0; if (n) ['ga', 'gb'].forEach((k) => { const t = this.g.attributes[k]; t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; });
    }
  }
  F.view = function (world, cam) {
    if (!F.ready || !world.trees) return; const t = world.trees;
    if (!F.trees) { t.useAtlas(bake(G.game.renderer), S); F.trees = new NearTrees(t, world.scene); F.grass = new Grass(world); } t.near.value = NEAR - 60 * (1 - F.fine);
    F.trees.view(cam); F.grass.view(cam);
  };
})();
