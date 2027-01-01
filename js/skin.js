// What the outside of an aircraft is made of: panel lines, factory paint schemes, weathering, soot, heat-stained metal, and the soft shade in
// corners, intakes and wheel bays. All of it hangs on one extra vertex attribute worked out once when the aircraft is built:
//   skn = where the vertex sits on the airframe at rest (x, y, z) and how much of the sky is hidden from it (w); sup = how far the skin faces up.
// So the paint stays put on moving flaps and swing wings, and the shade costs nothing while flying.
(function () {
  'use strict';
  const T = THREE, K = G.AF, V3 = T.Vector3, clamp = G.clamp;

  // ---------- panel tiles: 'std' riveted military skin, 'stealth' large sealed panels, 'liner' airliner skin. Drawn by tools/skin/build.py, 2048 px a side;
  // they load while the menu is up. One texture holds everything: xy = slope of the skin, z = tone of the paint, w = grime
  const SKIN_V = 1, SIZE = { std: 6, stealth: 8, liner: 10 }, tiles = {}; // metres a tile covers
  K.tile = function (kind) {
    if (tiles[kind]) return tiles[kind];
    const t = new T.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    const e = tiles[kind] = { t: { value: t }, size: SIZE[kind], ready: null }, im = new Image();
    e.ready = new Promise((ok) => { im.onerror = ok; im.onload = async () => { await window.Loading.over; // after the start of the game, not in the middle of it. Without the picture the paint is plain
      const n = im.width, h = n / 4, d = new Uint8Array(n * n * 4), c = document.createElement('canvas'); c.width = n; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
      for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) { x.drawImage(im, 0, p * n + q * h, n, h, 0, 0, n, h); const s = x.getImageData(0, 0, n, h).data; for (let i = 0, o = q * h * n * 4 + p, l = s.length; i < l; i += 4, o += 4) d[o] = s[i]; await new Promise((r) => setTimeout(r, 0)); } // a strip at a time, so the menu keeps moving
      t.dispose(); t.image = { data: d, width: n, height: n }; t.needsUpdate = true; ok(); }; });
    im.src = 'img/skin/' + kind + '.webp?v=' + SKIN_V; return e;
  };
  Object.keys(SIZE).forEach(K.tile);

  // four tileable cloud patterns in one picture, spread over the whole 0..1 range: one look-up in place of dozens of sums a pixel
  let nz = null;
  function noise() {
    if (nz) return nz; const N = 256, d = new Uint8Array(N * N * 4), hs = (i, j, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 2147483647 / 3 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    for (let c = 0; c < 4; c++) {
      const f = new Float32Array(N * N); let lo = 9, hi = -9;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0, a = 0.5; for (let o = 0; o < 5; o++) { const n = 4 << o, x = i / N * n, y = j / N * n, x0 = x | 0, y0 = y | 0, s = c * 7 + o; let u = x - x0, w = y - y0; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; v += a * ((hs(x0, y0, s) * (1 - u) + hs(x1, y0, s) * u) * (1 - w) + (hs(x0, y1, s) * (1 - u) + hs(x1, y1, s) * u) * w); a *= 0.5; } f[j * N + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      for (let i = 0; i < f.length; i++) d[i * 4 + c] = (f[i] - lo) / (hi - lo) * 255;
    }
    nz = new T.DataTexture(d, N, N, T.RGBAFormat); nz.wrapS = nz.wrapT = T.RepeatWrapping; nz.magFilter = T.LinearFilter; nz.minFilter = T.LinearMipmapLinearFilter; nz.generateMipmaps = true; nz.needsUpdate = true; return nz;
  }

  K.noise = noise;

  // ---------- factory schemes. c: colours; how: the pattern on top; k: size of the patches (per metre); soft: width of the sprayed edge;
  // under: colour below; line: how far the skin must turn down (0 = level sides) before the lower colour starts
  const SCH = K.SCHEMES = {
    f16: { how: 'viper', c: [0x5c656e, 0x858d95], under: 0xa7aeb4, line: -0.25 },
    a10: { how: 'cloud', c: [0x929a9d, 0x6c7578], k: 0.05, soft: 0.05, at: 0.53, under: 0x9aa2a5, line: -0.45 },
    su27: { how: 'cloud3', c: [0x9db9cc, 0x6f93b1, 0x8298a8], k: 0.05, soft: 0.012, at: 0.52, under: 0xaec6d4, line: -0.3 },
    mig29: { how: 'cloud', c: [0xa3ada4, 0x76857b], k: 0.055, soft: 0.015, at: 0.5, under: 0xb4bfc2, line: -0.3 },
    su47: { how: 'cloud', c: [0x34383e, 0x2c3035], k: 0.03, soft: 0.1, at: 0.5, under: 0x363a40, line: -0.4 },
    su57: { how: 'pixel', c: [0x8297a8, 0x4e5f70], k: 0.06, soft: 0.01, at: 0.47, under: 0xa9bccb, line: -0.2 },
    f14: { how: 'cloud', c: [0x8f979d, 0x838b92], k: 0.04, soft: 0.1, at: 0.5, under: 0xa9b0b5, line: -0.35 },
    x29: { how: 'x29', c: [0xeff0f0, 0xc23a24, 0x16181b], under: 0xeff0f0, line: -9 },
    an225: { how: 'mriya', c: [0xeef0f2, 0xf0c21a, 0x1c4fa8], under: 0xa8b5d2, line: -9 },
    maks: { how: 'cloud', c: [0xeceeef, 0xe2e5e7], k: 0.03, soft: 0.2, at: 0.5, under: 0x1a1c1f, line: -0.3 }, // white above, black heat shield below
    f22: { how: 'cloud', c: [0x8b939a, 0x6d757d], k: 0.045, soft: 0.09, at: 0.5, under: 0x8d959c, line: -0.3 },
    j20: { how: 'cloud', c: [0x5d656d, 0x4d555d], k: 0.05, soft: 0.05, at: 0.5, under: 0x6a727a, line: -0.35 },
    b1: { how: 'cloud', c: [0x5d646b, 0x4f565d], k: 0.02, soft: 0.08, at: 0.55, under: 0x5d646b, line: -0.5 }
  };
  const S3 = (h) => new T.Color(h);
  // o: { kind: 'paint' | 'trim' | 'heat' | 'petal' | 'liner' | 'band' (exhaust.js), nz: how the nozzle stands, metric: uv runs in metres along the skin, sch, dirt, ex: exhausts [|x|, y, z, r] }
  K.coat = function (mat, o) {
    const u = { tNz: { value: noise() }, uSc: { value: [S3(0), S3(0), S3(0), S3(0)] }, uSp: { value: new T.Vector4(0.05, 0.03, 0.5, -0.3) }, uEx: { value: [new T.Vector4(0, 0, 1e4, 1), new T.Vector4(0, 0, 1e4, 1)] }, uDt: { value: o.dirt == null ? 1 : o.dirt }, uNz: o.nz || { value: new T.Vector4(0, 1, 0, 0) } }, s = o.sch, paint = o.kind === 'paint', tl = paint && o.metric && !o.skin && o.tile2, own = paint && o.skin;
    // uTl: tiles per metre, strength of relief, tone, grime. uEg: width of the bare metal nose of a wing, how worn that edge is, width of the gaps at hinges
    if (tl) { const q = K.tile(tl.kind); u.tTl = q.t; u.uTl = { value: new T.Vector4(1 / (q.size * tl.k), tl.relief, tl.tone, tl.grime) }; } if (own) { u.tAt = { value: o.skin }; u.uAt = { value: o.tile2 ? 0.8 + 0.2 * o.tile2.relief : 1 }; } if (paint || o.kind === 'duct') u.uEg = { value: new T.Vector3(o.edge ? o.edge[0] : 0, o.edge ? o.edge[1] : 0, o.edge ? o.edge[2] : 0.01) };
    if (s) { s.c.forEach((h, i) => u.uSc.value[i].set(h)); u.uSc.value[3].set(s.under); u.uSp.value.set(s.k || 0.05, s.soft || 0.03, s.at || 0.5, s.line); } (o.ex || []).forEach((e, i) => { if (i < 2) u.uEx.value[i].set(e[0], e[1], e[2], e[3]); });
    const soot = paint && o.ex && o.ex.length ? o.ex.length > 1 ? 2 : 1 : 0, cloud = (q) => `texture2D(tNz, ${q}).r`;
    const pat = !s ? '' : `vec2 sp = vSkn.xz * uSp.x + vec2(vSkn.y * uSp.x * 0.8, 0.37); vec3 sc;
      ${s.how === 'viper' ? 'float wob = (nA.g - 0.5) * 1.6, up = smoothstep(0.33, 0.39, vSup + wob * 0.12) * (1.0 - smoothstep(3.0, 3.09, vSkn.z + wob * 1.4)) * (1.0 - smoothstep(3.2, 3.29, abs(vSkn.x) + wob * 0.5)); sc = mix(uSc[1], uSc[0], up);'
        : s.how === 'x29' ? `// NASA test colours: black bands edged with red along the body, up the tail, across the wing roots and the canards; anti-glare panel and nose tip in black
          sc = uSc[0]; float ax = abs(vSkn.x), z = vSkn.z, y = vSkn.y, d = 9.0, t = 0.1; bool flat_ = abs(vSup) > 0.6;
          if (y > 0.05 && ax > 0.93 && z < -1.05 && z > -3.5) { d = z - (-3.35 + 0.85 * (ax - 0.95)) - 0.3; t = 0.085; }
          else if (flat_ && ax > 0.5 && z > -1.6 && y > 0.05) { d = z - (-0.95 + 2.3 * pow(max(0.0, (3.0 - ax) / 2.4), 1.7) - 1.1 * max(0.0, ax - 3.0)); t = 0.13; }
          else if (ax < 1.0 && y < 0.6) { float n = smoothstep(-7.1, -8.35, z); d = y - mix(-0.3, -0.16, smoothstep(-3.0, -8.0, z)); t = 0.095 + 0.03 * smoothstep(-3.5, -5.5, z) + 0.4 * n;
            if (z > 3.3 && z < 4.6) { float up = max(abs(z - 3.95) - 0.17, 0.0) , v = z - 3.95; d = z > 3.95 && y < -0.2 ? max(d, v - 0.02) : d; if (y > -0.3 && y < 0.22) { d = abs(v) < abs(d) + 0.08 ? v : d; t = 0.13; } } else if (z >= 4.6) d = 9.0; }
          float e = max(fwidth(d), 0.003), q = abs(d); if (e > 0.2) e = 0.003;
          sc = mix(sc, uSc[1], smoothstep(t + 0.03 - e, t + 0.03 + e, q) * (1.0 - smoothstep(t + 0.062 - e, t + 0.062 + e, q))); sc = mix(sc, uSc[2], 1.0 - smoothstep(t - e, t + e, q));
          if (z < -4.6 && z > -7.6 && y > -0.02) { float w = max(0.0, z + 6.75) / 1.9, a = ax - 0.36 * sqrt(w), w2 = max(0.0, z + 7.3) / 1.9, a2 = ax - 0.36 * sqrt(w2), f = max(fwidth(a), 0.003); if (z > -6.75) sc = mix(sc, uSc[2], 1.0 - smoothstep(-f, f, a)); if (z < -5.9 && z > -7.3 && a > 0.02) sc = mix(sc, uSc[1], 1.0 - smoothstep(0.02, 0.035, abs(a2))); }`
        : s.how === 'mriya' ? `// yellow over blue with white edges round the nose and along the body, bluish grey below them, following the belly up to the tail; the same sweep on the fins
          sc = uSc[0]; float ax = abs(vSkn.x), zt = max(0.0, vSkn.z - 8.0), h = vSkn.y - 0.0052 * zt * zt - 0.32 * exp(-pow((vSkn.z + 35.0) / 5.0, 2.0)) + 0.45 * smoothstep(-30.0, -12.0, vSkn.z), e = max(fwidth(h), 0.004);
          float yb = -1.42, yt = mix(-0.42, yb, smoothstep(-16.0, 16.0, vSkn.z)), bt = -1.52, bb = mix(-2.42, -2.0, smoothstep(-34.0, -10.0, vSkn.z)); if (ax < (vSkn.z < 21.0 ? 5.4 : 5.6 - vSkn.z * 0.105) && vSkn.y < 2.6) {
            sc = mix(sc, uSc[1], smoothstep(yb - e, yb + e, h) * (1.0 - smoothstep(yt - e, yt + e, h))); sc = mix(sc, uSc[2], smoothstep(bb - e, bb + e, h) * (1.0 - smoothstep(bt - e, bt + e, h))); sc = mix(sc, uSc[3], 1.0 - smoothstep(bb - 0.14 - e, bb - 0.14 + e, h)); }
          else if (ax > 15.4 && ax < 17.0) { float q = (vSkn.z - 35.0) / 8.0, f = vSkn.y - (3.2 + 6.5 * q * q), g = max(fwidth(f), 0.004); sc = mix(sc, uSc[2], smoothstep(-g, g, f + 1.1 * q) * (1.0 - smoothstep(-g, g, f - 0.9 * q))); sc = mix(sc, uSc[1], smoothstep(-g, g, f + 1.9 * q) * (1.0 - smoothstep(-g, g, f + 1.25 * q))); }`
        : s.how === 'pixel' ? 'vec2 px = floor(vSkn.xz * 3.2) / 3.2 + vec2(floor(vSkn.y * 3.2) / 3.2 * 0.8, 0.0); float pn = texture2D(tNz, px * uSp.x + 0.37, -8.0).r; sc = mix(uSc[0], uSc[1], step(uSp.z, pn - smoothstep(3.5, 6.5, abs(vSkn.x)) * 0.22 + 0.06));'
        : `float pn = ${cloud('sp')}; sc = mix(uSc[0], uSc[1], smoothstep(uSp.z - uSp.y, uSp.z + uSp.y, pn));` + (s.how === 'cloud3' ? ` float pm = ${cloud('sp.yx + 0.41')}; sc = mix(sc, uSc[2], smoothstep(0.6 - uSp.y, 0.6 + uSp.y, pm));` : '')}
      float dn = 1.0 - smoothstep(uSp.w - 0.07, uSp.w + 0.07, vSup + (nA.g - 0.5) * 0.16); diffuseColor.rgb *= mix(sc, uSc[3], dn);`;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 skn; attribute float sup; varying vec4 vSkn; varying float vSup;${paint || o.kind === 'duct' ? ' attribute vec3 edg; varying vec3 vEdg;' : ''}${o.metric ? ' varying vec2 vSk;' : ''}${own ? ' attribute vec2 uvs; varying vec2 vAt;' : ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\nvSkn = skn; vSup = sup;${paint || o.kind === 'duct' ? ' vEdg = edg;' : ''}${o.metric ? ' vSk = uv;' : ''}${own ? ' vAt = uvs;' : ''}`)
      // the petals swing on their hinges: every ring of the nozzle moves in or out from the engine's own axis
      if (o.kind === 'petal' && o.n || o.kind === 'liner' && o.n) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uNz; uniform vec4 uEx[2];').replace('#include <begin_vertex>', `#include <begin_vertex>
        { float sx = skn.x < 0.0 ? -1.0 : 1.0; vec2 d0 = vec2(skn.x - sx * uEx[0].x, skn.y - uEx[0].y), d1 = vec2(skn.x - sx * uEx[1].x, skn.y - uEx[1].y); if (uEx[1].z < 9e3 && dot(d1, d1) < dot(d0, d0)) d0 = d1;
          transformed.xy += d0 * uNz.z * clamp((skn.z - uNz.x) / (uNz.y - uNz.x), 0.0, 1.2); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vSkn; varying float vSup; uniform sampler2D tNz; uniform vec3 uSc[4]; uniform vec4 uSp; uniform vec4 uEx[2]; uniform float uDt; uniform vec4 uNz; float kRough = 0.0; float kMetal = 0.0; vec2 kSlope = vec2(0.0); vec3 gGlow = vec3(0.0);${paint || o.kind === 'duct' ? ' varying vec3 vEdg; uniform vec3 uEg;' : ''}${tl ? ' uniform sampler2D tTl; uniform vec4 uTl;' : ''}${o.metric ? ' varying vec2 vSk;' : ''}${own ? ' varying vec2 vAt; uniform sampler2D tAt; uniform float uAt; const vec3 kY = vec3(0.299, 0.587, 0.114); float kH = 0.0;' : ''}`)
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + (paint ? `
          vec4 nA = texture2D(tNz, vSkn.zx * 0.061 + vSkn.y * 0.047); ${pat}
          vec4 nB = texture2D(tNz, ${o.metric ? 'vec2(vSk.x * 0.83, vSk.y * 0.052)' : 'vec2((vSkn.x + vSkn.y) * 0.83, vSkn.z * 0.052)'}); // drawn out along the airflow
          diffuseColor.rgb *= 1.0 + (nA.b - 0.5) * 0.17 * uDt; float dn2 = smoothstep(0.2, -0.6, vSup);
          float grime = smoothstep(0.5, 0.92, nB.a) * (0.14 + 0.4 * dn2) * uDt; kRough = (nA.a - 0.5) * 0.2 - 0.09;
          ${tl ? `vec4 tq = texture2D(tTl, vSk * uTl.x); kSlope = tq.xy * 2.0 - 1.004; kSlope *= abs(kSlope) * 0.5 * uTl.y; diffuseColor.rgb *= 1.0 + (tq.z - 0.502) * uTl.z; grime += tq.w * 1.1 * uTl.w * (0.55 + 0.75 * nA.b + 0.35 * dn2);` : ''}
          ${own ? 'vec3 tq = texture2D(tAt, vAt).rgb; kH = dot(tq, kY); diffuseColor.rgb *= (1.0 + (tq.b - kH) * 0.62) * (1.0 - 0.85 * clamp(0.60 - kH, 0.0, 0.5)); grime += max(0.0, tq.r - kH) * 1.5 * uDt * (0.6 + 0.6 * nA.b + 0.3 * dn2);' : ''}
          grime = min(grime, 0.9); kRough += grime * 0.22; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.50, 0.46, 0.41), grime);
          { float gp = min(vEdg.y, vEdg.z), gd = max(0.6 * (1.0 - smoothstep(uEg.z * 0.6, uEg.z * 1.5, gp)), 0.22 * exp(-max(gp, 0.0) / (uEg.z * 5.0))); diffuseColor.rgb *= 1.0 - gd; kRough += gd * 0.3; // the slot along a hinge
            float wr = uEg.y * smoothstep(0.045, 0.0, vEdg.x) * smoothstep(0.42, 0.7, nB.g * 0.6 + nA.a * 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.31, 0.31), wr * 0.7); kMetal = wr * 0.5; // sand and rain wear the paint off the leading edge
            if (uEg.x > 0.0) { float e = uEg.x, f = max(fwidth(vEdg.x), 1e-4), b = 1.0 - smoothstep(e - f, e + f, vEdg.x); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.45 * smoothstep(0.012 + f, 0.004, abs(vEdg.x - e))), vec3(0.62, 0.63, 0.64) * (0.92 + 0.16 * nB.r), b); kMetal = max(kMetal, b * 0.92); kRough -= b * 0.12; } }
          ${[0, 1].slice(0, soot).map((i) => `{ vec4 e = uEx[${i}]; float d = length(vec2(abs(vSkn.x) - e.x, vSkn.y - e.y)); float q = smoothstep(e.z - 3.4 * e.w, e.z - 0.2 * e.w, vSkn.z) * exp(-max(0.0, d - e.w) / (e.w * 0.5)) * (0.45 + 0.55 * nB.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.04, 0.036), q * 0.62); kRough += q * 0.2; }`).join('')}`
          : o.kind === 'petal' || o.kind === 'liner' || o.kind === 'band' ? `
          vec2 qa = vec2(abs(vSkn.x), vSkn.y), q0 = qa - uEx[0].xy, q1 = qa - uEx[1].xy; vec2 qd = uEx[1].z < 9e3 && dot(q1, q1) < dot(q0, q0) ? q1 : q0;
          float an = atan(qd.y, qd.x) / 6.2831853 + 0.5, zt = (vSkn.z - uNz.x) / (uNz.y - uNz.x), pn = ${o.n ? `an * ${(o.n).toFixed(1)}` : 'vSkn.x * 1.35'}, id = floor(pn), h1 = fract(sin(id * 12.99 + sign(vSkn.x) * 3.1) * 437.58), h2 = fract(h1 * 57.3), px = fwidth(zt) * 1.2;
          vec4 nB = texture2D(tNz, vec2(${o.n ? 'an * 4.0' : 'vSkn.x * 0.9'} + h1, vSkn.z * 0.16)), nA = texture2D(tNz, vec2(${o.n ? 'an * 2.0' : 'vSkn.x * 0.4'}, vSkn.z * 0.4 + h2));
          ${o.kind === 'liner' ? `
          float deep = clamp(-zt, 0.0, 1.0), soot = smoothstep(0.35, 0.8, nB.r) * 0.55 + smoothstep(0.75, 1.02, zt) * 0.35;
          diffuseColor.rgb *= (0.86 + 0.24 * h1) * mix(vec3(1.0), vec3(0.62, 0.52, 0.43), deep); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.066, 0.058), soot * 0.72);
          { float cz = zt - 0.47; diffuseColor.rgb *= 1.0 - 0.55 * smoothstep(0.02 + px, 0.01, abs(cz)); } // the hinges at the throat
          ${o.holes ? 'vec2 hv = vec2(' + (o.n ? 'pn * 7.0' : 'vSkn.x * 42.0') + ', vSkn.z * 38.0); vec2 hw = fwidth(hv); hv.x += step(0.5, fract(hv.y * 0.5)) * 0.5; float hd = length(fract(hv) - 0.5); diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.26, 0.16, hd) * (1.0 - smoothstep(0.25, 0.7, max(hw.x, hw.y)));' : ''}
          gGlow = vec3(1.0, 0.30, 0.055) * uNz.w * (0.25 + 1.6 * smoothstep(0.9, -0.3, zt)) * (0.7 + 0.5 * nA.r); kRough = (nB.g - 0.5) * 0.2;`
          : o.kind === 'band' ? 'diffuseColor.rgb *= 0.72 + 0.5 * nB.r; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.85, 0.68, 0.5), nA.g * 0.6); { float bn = an * 48.0; float bd = length(vec2(fract(bn) - 0.5, (zt + 0.06) * 22.0)); diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.24, 0.12, bd) * (1.0 - smoothstep(0.3, 0.8, fwidth(bn))); } kRough = (nB.b - 0.5) * 0.35;'
          : `
          float ht = ${(o.heat || 0).toFixed(2)}; vec3 bs = diffuseColor.rgb * (0.80 + 0.36 * h1 + 0.22 * (nB.r - 0.5));
          // tempering colours: straw, then purple and blue, in uneven belts across the hot half; each petal has its own
          float tb = zt * 1.15 + (h2 - 0.5) * 0.28 + (nA.r - 0.5) * 0.45; vec3 tc = mix(vec3(1.0), vec3(1.04, 0.99, 0.90), smoothstep(0.12, 0.42, tb)); tc = mix(tc, vec3(0.90, 0.80, 0.82), smoothstep(0.46, 0.62, tb)); tc = mix(tc, vec3(0.78, 0.87, 0.98), smoothstep(0.62, 0.80, tb)); tc = mix(tc, vec3(0.84, 0.82, 0.79), smoothstep(0.84, 1.0, tb));
          bs *= mix(vec3(1.0), tc, ht); bs = mix(bs, vec3(0.06, 0.054, 0.05), smoothstep(0.62, 1.02, zt + (nB.b - 0.5) * 0.3) * 0.62 + smoothstep(0.55, 0.9, nB.g) * 0.2);
          { float a1 = smoothstep(0.014 + px, 0.006, abs(zt - 0.13)), a2 = smoothstep(0.012 + px, 0.005, abs(zt - 0.56)); bs *= 1.0 - 0.5 * max(a1, a2 * ${o.tile ? '1.0' : '0.75'}); } ${o.tile && o.n ? 'bs *= 1.0 - 0.4 * smoothstep(0.012 + px, 0.005, abs(zt - 0.34 - 0.10 * abs(fract(pn) - 0.5)));' : ''}
          diffuseColor.rgb = bs; kRough = (nB.b - 0.5) * 0.34 + smoothstep(0.6, 1.0, zt) * 0.16;`}`
          : o.kind === 'duct' ? 'float zq = vSkn.z * 2.2; float zf = max(fwidth(zq), 1e-4); diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.02 + zf, 0.008, abs(fract(zq) - 0.5)); vec4 nA = texture2D(tNz, vSkn.zx * 0.5 + vSkn.y * 0.3); diffuseColor.rgb *= 0.86 + 0.24 * nA.r; kRough = (nA.g - 0.5) * 0.2;' : o.kind === 'heat' ? `
          vec4 nB = texture2D(tNz, ${o.flat ? 'vec2(vSkn.x * 0.9, vSkn.z * 0.06)' : 'vec2(atan(vSkn.y - uEx[0].y, abs(vSkn.x) - uEx[0].x) * 1.7, vSkn.z * 0.09)'}), nA = texture2D(tNz, vSkn.zx * 0.31);
          diffuseColor.rgb = mix(mix(vec3(0.22, 0.20, 0.185), vec3(0.40, 0.40, 0.41), nB.r), mix(vec3(0.27, 0.20, 0.14), vec3(0.19, 0.21, 0.28), nA.g), smoothstep(0.35, 0.75, nB.b) * ${o.flat ? '0.25' : '0.7'}); kRough = (nB.g - 0.5) * 0.3;` : ''))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + kRough, 0.05, 1.0);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, kMetal);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (own ? `
          { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), r1 = cross(q1, normal), r2 = cross(normal, q0); float dt = dot(q0, r1) * faceDirection; vec2 dh = vec2(dot(texture2D(tAt, vAt + dFdx(vAt)).rgb, kY) - kH, dot(texture2D(tAt, vAt + dFdy(vAt)).rgb, kY) - kH) * 0.016 * uAt; vec3 gr = sign(dt) * (dh.x * r1 + dh.y * r2); normal = normalize(abs(dt) * normal - gr); }` : tl ? `
          { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vSk), s1 = dFdy(vSk); vec3 a = cross(q1, normal), b = cross(normal, q0), tT = a * s0.x + b * s1.x, tB = a * s0.y + b * s1.y; float dt = max(dot(tT, tT), dot(tB, tB));
            if (dt > 0.0) { float sc = inversesqrt(dt) * faceDirection; normal = normalize(normal - tT * sc * kSlope.x - tB * sc * kSlope.y); } }` : ''))
        // the picture of the sky is dark below the horizon; what is really down there is sunlit land. Bellies and leaning fins get the light it throws back
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          { float kA = 1.0 - vSkn.w; vec3 kL = vec3(0.0); ${o.kind === 'duct' ? 'float dp = max(vEdg.x, 0.0); kA = 0.62 / (1.0 + 2.2 * dp + 5.0 * dp * dp); reflectedLight.directDiffuse *= exp(-dp * 1.2);' : ''}
            #if NUM_DIR_LIGHTS > 0
              vec3 kU = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), kR = reflect(-normalize(vViewPosition), normal);
              kL = vec3(0.46, 0.43, 0.37) * directionalLights[0].color * max(0.0, dot(directionalLights[0].direction, kU));
              reflectedLight.indirectDiffuse += kL * (0.5 - 0.5 * dot(normal, kU)) * BRDF_Lambert(material.diffuseColor);
              reflectedLight.indirectSpecular += kL * RECIPROCAL_PI * smoothstep(0.15, -0.35, dot(kR, kU)) * material.specularColor;
            #endif
            reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, vec3(dot(reflectedLight.indirectDiffuse, vec3(0.2126, 0.7152, 0.0722))) * (0.35 + 0.65 * diffuseColor.rgb / max(1e-3, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)))), 0.5); // shade on an aircraft is filled from the ground and its own paint as well as from the blue sky
            reflectedLight.indirectDiffuse *= ${paint ? 'mix(kA, kA * kA, 0.45)' : 'kA'}; reflectedLight.indirectSpecular *= kA * kA;${paint ? ' { float gz = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); reflectedLight.indirectSpecular *= 1.15 + 1.9 * gz * gz * gz; } // satin paint: turned edges and shoulders catch the sky' : ''}
            reflectedLight.directSpecular *= smoothstep(0.0, 0.45, kA); }`);
    };
    const key = ['coat', o.kind, o.metric ? 1 : 0, o.flat ? 1 : 0, s ? s.how : '', soot, tl ? 1 : 0, own ? 1 : 0, o.n || 0, o.heat || 0, o.tile || 0, o.holes || 0].join('|'); mat.customProgramCacheKey = () => key; return mat;
  };

  // ---------- the soft shade: the airframe is looked at from all round into small depth pictures, and each vertex counts the views that see it
  const known = new Map();
  function shade(L, full) {
    const ND = full ? 28 : 14, N = full ? 208 : 104, Z = new Float32Array(N * N), lo = new V3(1e9, 1e9, 1e9), hi = new V3(-1e9, -1e9, -1e9); L.forEach((e) => { const P = e.P; for (let i = 0; i < P.length; i += 3) { lo.x = Math.min(lo.x, P[i]); hi.x = Math.max(hi.x, P[i]); lo.y = Math.min(lo.y, P[i + 1]); hi.y = Math.max(hi.y, P[i + 1]); lo.z = Math.min(lo.z, P[i + 2]); hi.z = Math.max(hi.z, P[i + 2]); } });
    const c = lo.clone().add(hi).multiplyScalar(0.5), d = new V3(), u = new V3(), v = new V3(), scr = new Float32Array(3 * Math.max(...L.map((e) => e.P.length / 3))); L.forEach((e) => { const n = e.P.length / 3; e.a = new Float32Array(n); e.wa = new Float32Array(n); e.b = new Float32Array(n); e.wb = new Float32Array(n); });
    for (let k = 0; k < ND; k++) {
      const y = 1 - 2 * (k + 0.5) / ND, rr = Math.sqrt(1 - y * y), an = k * 2.39996 + 0.7; d.set(Math.cos(an) * rr, y, Math.sin(an) * rr); u.set(0, 1, 0); if (Math.abs(y) > 0.8) u.set(1, 0, 0); u.cross(d).normalize(); v.crossVectors(d, u); Z.fill(-1e9);
      // a picture just large enough for this view
      let ru = 0, rv = 0; for (let q = 0; q < 8; q++) { const px = (q & 1 ? hi.x : lo.x) - c.x, py = (q & 2 ? hi.y : lo.y) - c.y, pz = (q & 4 ? hi.z : lo.z) - c.z; ru = Math.max(ru, Math.abs(px * u.x + py * u.y + pz * u.z)); rv = Math.max(rv, Math.abs(px * v.x + py * v.y + pz * v.z)); }
      const su = (N - 4) / (2 * ru), sv = (N - 4) / (2 * rv), tx = Math.max(1 / su, 1 / sv), h = N / 2;
      [false, true].forEach((late) => {
        L.forEach((e) => { if (e.late !== late) return; const P = e.P, I = e.I, nv = P.length / 3; for (let i = 0; i < nv; i++) { const x = P[i * 3] - c.x, yy = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z; scr[i * 3] = (x * u.x + yy * u.y + z * u.z) * su + h; scr[i * 3 + 1] = (x * v.x + yy * v.y + z * v.z) * sv + h; scr[i * 3 + 2] = x * d.x + yy * d.y + z * d.z; }
          const nt = I ? I.length : nv;
          for (let t = 0; t < nt; t += 3) {
            const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, g = (I ? I[t + 2] : t + 2) * 3, ax = scr[a], ay = scr[a + 1], bx = scr[b] - ax, by = scr[b + 1] - ay, gx = scr[g] - ax, gy = scr[g + 1] - ay, det = bx * gy - gx * by; if (det > -1e-6 && det < 1e-6) continue;
            const x0 = Math.ceil(ax + Math.min(0, bx, gx) - 0.5), x1 = Math.floor(ax + Math.max(0, bx, gx) - 0.5), y0 = Math.ceil(ay + Math.min(0, by, gy) - 0.5), y1 = Math.floor(ay + Math.max(0, by, gy) - 0.5); if (x1 < x0 || y1 < y0) continue; const za = scr[a + 2], zb = (scr[b + 2] - za) / det, zg = (scr[g + 2] - za) / det;
            for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const qx = i + 0.5 - ax, qy = j + 0.5 - ay, s = qx * gy - gx * qy, w = bx * qy - qx * by; if (det > 0 ? s < 0 || w < 0 || s + w > det : s > 0 || w > 0 || s + w < det) continue; const z = za + s * zb + w * zg, m = j * N + i; if (z > Z[m]) Z[m] = z; }
          } });
        L.forEach((e) => { if (e.late !== late) return; const P = e.P, M = e.N, n = P.length / 3;
          for (let i = 0; i < n; i++) { const nx = M[i * 3], ny = M[i * 3 + 1], nz = M[i * 3 + 2], co = nx * d.x + ny * d.y + nz * d.z, w = Math.abs(co); if (w < 0.08) continue; const o = (co > 0 ? 1 : -1) * tx * 1.1, x = P[i * 3] + nx * o - c.x, yy = P[i * 3 + 1] + ny * o - c.y, z = P[i * 3 + 2] + nz * o - c.z, i0 = (x * u.x + yy * u.y + z * u.z) * su + h | 0, j0 = (x * v.x + yy * v.y + z * v.z) * sv + h | 0, open = x * d.x + yy * d.y + z * d.z + tx * 0.7 + 0.015 >= Z[clamp(j0, 0, N - 1) * N + clamp(i0, 0, N - 1)] ? w : 0;
            if (co > 0) { e.a[i] += open; e.wa[i] += w; } else { e.b[i] += open; e.wb[i] += w; } } });
      });
    }
    return L.map((e) => { const n = e.P.length / 3, o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = e.wa[i] ? e.a[i] / e.wa[i] : 0, b = e.wb[i] ? e.b[i] / e.wb[i] : 0, f = b < a + 0.18; o[i * 2] = 1 - Math.min(1, Math.max(a, b) * 1.06); o[i * 2 + 1] = f ? e.N[i * 3 + 1] : -e.N[i * 3 + 1]; } return o; });
  }
  const _m = new T.Matrix4(), _i = new T.Matrix4(), _n = new T.Matrix3(), _v = new V3();
  // give every solid piece under `root` its place on the airframe m. key: aircraft whose shade is remembered; left out: no shade (first-person nose)
  K.dress = function (m, root, key) {
    m.updateMatrixWorld(true); _i.copy(m.matrixWorld).invert(); const ud = m.userData, L = [], late = new Set(); if (key) [ud.gear].concat(ud.stores || []).forEach((g) => { if (g) g.traverse((o) => late.add(o)); });
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.normal || o.material.transparent || !o.material.isMeshStandardMaterial) return; const A = o.geometry.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3); _m.multiplyMatrices(_i, o.matrixWorld); _n.getNormalMatrix(_m);
      for (let i = 0; i < n; i++) { _v.fromBufferAttribute(A.position, i).applyMatrix4(_m); P[i * 3] = _v.x; P[i * 3 + 1] = _v.y; P[i * 3 + 2] = _v.z; _v.fromBufferAttribute(A.normal, i).applyMatrix3(_n).normalize(); N[i * 3] = _v.x; N[i * 3 + 1] = _v.y; N[i * 3 + 2] = _v.z; }
      L.push({ o, P, N, I: o.geometry.index && o.geometry.index.array, late: late.has(o) });
    });
    if (!L.length) return; let S = null; if (key) { const kk = key + '|' + L.map((e) => e.P.length).join(); S = known.get(kk); if (!S) known.set(kk, S = shade(L, K.full)); }
    L.forEach((e, q) => { const g0 = e.o.geometry, g = new T.BufferGeometry(), n = e.P.length / 3, a = new Float32Array(n * 4), b = new Float32Array(n), s = S && S[q], sky = g0.attributes.sky && g0.attributes.sky.array /* shade baked in Blender */, ed = g0.attributes.edg ? null : new Float32Array(n * 3).fill(9);
      for (let i = 0; i < n; i++) { a[i * 4] = e.P[i * 3]; a[i * 4 + 1] = e.P[i * 3 + 1]; a[i * 4 + 2] = e.P[i * 3 + 2]; a[i * 4 + 3] = !s ? 0 : sky ? Math.min(1, (1 - sky[i]) * 1.05 + s[i * 2] * 0.15) : s[i * 2]; b[i] = s ? s[i * 2 + 1] : e.N[i * 3 + 1]; }
      Object.keys(g0.attributes).forEach((k) => { if (k !== 'sky') g.setAttribute(k, g0.attributes[k]); }); g.setIndex(g0.index); g.userData = g0.userData; g.setAttribute('skn', new T.BufferAttribute(a, 4)); g.setAttribute('sup', new T.BufferAttribute(b, 1)); if (ed) g.setAttribute('edg', new T.BufferAttribute(ed, 3)); // edg: see foil in airframe.js
      e.o.geometry = g; });
  };
})();
