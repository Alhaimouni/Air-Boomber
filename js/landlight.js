// What the land does to the light: mountains that stand in the way of the sun, the colours of the ground seen in an aircraft's skin,
// mist that lies on low ground, and how far off each point of the picture is (for glare and motion blur, see js/render.js).
//  - mountain shadow: for every 125 m of the home country, how high one must be to see the sun (looked up along the sun's direction).
//    Worked out in strips, a few each frame, and blended from one picture to the next, so the shadows creep and never jump
//  - ground in reflections: whatever looks down in a shiny surface sees a small map of the country's colours, lit by the present sun
// Like the weather, it is part of every shader that has haze.
(function () {
  'use strict';
  const T = THREE, SC = T.ShaderChunk, S0 = G.WX.S0, clamp = G.clamp;
  const SIZE = 192000, N = 1536, STRIPS = 48, M = 512;
  // U[0]: blend between the last two shadow pictures, on | U[1]: place x, z and height above ground of the aircraft, strength of the ground in reflections
  // U[2]: colour of the ground abroad | U[3]: mist at sea level (per metre), its depth in metres
  const U = Array.from({ length: 4 }, () => new T.Vector4()); U[3].set(0, 250, 0, 0);
  const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false };
  const shade = new T.WebGLRenderTarget(N, N, o), work = new T.WebGLRenderTarget(N, N, o), old = new T.WebGLRenderTarget(N, N, o);
  const ground = new T.DataTexture(new Uint8Array(M * M * 4), M, M, T.RGBAFormat, T.UnsignedByteType); ground.colorSpace = T.SRGBColorSpace; ground.magFilter = T.LinearFilter; ground.minFilter = T.LinearMipmapLinearFilter; ground.generateMipmaps = true;
  const LU = { value: U }, LT = { value: [shade.texture, ground] }; // in lists, because three.js copies bare vectors and textures for each material
  const NEAR = G.NEAR = 20000; // large, because a half float only counts in steps of a thousandth: this way a step is a thousandth of the distance at any distance
  const f1 = (v) => v.toFixed(1);

  SC.common += `
    uniform vec4 uLs[4]; uniform sampler2D uLsT[2];
    // the share of the sun that gets past the mountains to a point
    float landSun(vec3 p){
      if (uLs[0].y < 0.5) return 1.0; vec2 q = p.xz / ${f1(SIZE)}, e = abs(q); float k = 1.0 - smoothstep(0.47, 0.495, max(e.x, e.y)); if (k <= 0.0) return 1.0;
      vec4 s = textureLod(uLsT[0], q + 0.5, 0.0); vec2 l = smoothstep(-s.yw, s.yw, p.yy - s.xz); return 1.0 - k * (1.0 - mix(l.x, l.y, uLs[0].x)); }
    // the ground as a mirror sees it. c: the same direction in the picture of the sky, r: direction, ro: roughness
    vec3 landSeen(vec3 c, vec3 r, float ro){
      float w = uLs[1].w * smoothstep(0.04 + ro * 0.35, -0.04 - ro * 0.45, r.y); if (w <= 0.0) return c;
      float away = uLs[1].z / max(-r.y, 0.05); vec2 p = uLs[1].xy + r.xz * min(away, 60000.0), q = p / ${f1(SIZE)} + 0.5, e = abs(q - 0.5);
      vec3 g = mix(textureLod(uLsT[1], q, log2(max(1.0, away * (ro + 0.03) / 300.0))).rgb, uLs[2].rgb, smoothstep(0.47, 0.5, max(e.x, e.y)));
      g = mix(vec3(dot(g, vec3(0.3, 0.55, 0.15))), g, 0.62); // paint is dull: it takes up the brightness of the land more than its colour
      float lit = landSun(vec3(p.x, uLs[2].w, p.y)); g *= uWx[${S0 + 4}].rgb * (lit * uLs[3].z) + uWx[${S0 + 3}].rgb * 0.40;
      return mix(c, g / max(uWx[${S0}].x, 0.02), w * exp(-away / 26000.0)); }
  `;
  SC.lights_fragment_end += `
    #ifdef USE_FOG
      #if defined(STANDARD) && !defined(WATER)
        reflectedLight.indirectDiffuse = mix(vec3(dot(reflectedLight.indirectDiffuse, vec3(0.25, 0.6, 0.15))), reflectedLight.indirectDiffuse, 0.8); // sunlit streets and walls throw warm light back into the shade, which would otherwise be as blue as the sky
      #endif
      { float lsn = landSun(cameraPosition + vFogW); reflectedLight.directDiffuse *= lsn; reflectedLight.directSpecular *= lsn; reflectedLight.indirectDiffuse *= 0.72 + 0.28 * lsn; gWx *= 0.45 + 0.55 * lsn; } // behind a mountain part of the bright sky is hidden too
    #endif
    #if defined(STANDARD) && !defined(OWN_GROUND) && !defined(WATER)
      // a painted skin that catches a low sun goes bright along its edge and keeps its markings: it does not burn out from wing tip to wing tip
      { vec3 ds = reflectedLight.directSpecular; reflectedLight.directSpecular = ds / (1.0 + 0.55 * max(ds.r, max(ds.g, ds.b))); }
    #endif`;
  const swap = (k, a, b) => { if (SC[k].indexOf(a) < 0) throw new Error('landlight: ' + k); SC[k] = SC[k].replace(a, b); };
  swap('envmap_physical_pars_fragment', 'return PI * envMapColor.rgb', 'return PI * LANDSEEN(envMapColor.rgb, worldNormal, 1.0)');
  swap('envmap_physical_pars_fragment', 'return envMapColor.rgb', 'return LANDSEEN(envMapColor.rgb, reflectVec, roughness)');
  SC.envmap_physical_pars_fragment = '#ifdef OWN_GROUND\n#define LANDSEEN(c, r, o) (c)\n#else\n#define LANDSEEN(c, r, o) landSeen(c, r, o)\n#endif\n' + SC.envmap_physical_pars_fragment;
  swap('fog_pars_fragment', 'float airK(vec3 d)', `float mistK(vec3 d){ float H = uLs[3].y, y0 = max(cameraPosition.y, 0.0), y1 = max(cameraPosition.y + d.y, 0.0), dy = y0 - y1; return uLs[3].x * length(d) * (abs(dy) < 4.0 ? exp(-min(y0, y1) / H) : H * (exp(-y1 / H) - exp(-y0 / H)) / dy); }
    float airK(vec3 d)`);
  swap('fog_fragment', '* fogA * fogA', '* fogA * fogA - mistK(vFogW)');
  // what is solid leaves its nearness in the alpha of the picture: 1 + 20000 / metres. The sky leaves 0, and clouds and smoke lie between
  SC.fog_fragment += `
    #if defined(USE_FOG) && defined(OPAQUE)
      gl_FragColor.a = 1.0 + ${f1(NEAR)} / max(length(vFogW), 2.0);
    #endif`;
  Object.keys(T.ShaderLib).forEach((k) => { const u = T.ShaderLib[k].uniforms; if (u && u.fogColor) { u.uLs = LU; u.uLsT = LT; } });
  T.UniformsLib.fog.uLs = LU; T.UniformsLib.fog.uLsT = LT;

  const QVS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: QVS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, fog: false, blending: T.NoBlending });
  const march = pass(`uniform sampler2D tH; uniform vec2 dir; uniform float slope; uniform float top; varying vec2 vUv;
    void main(){ float S = -500.0, W = 20.0, t = 190.0;
      for (int i = 0; i < 62; i++) { float drop = t * slope; if (drop > top) break; vec2 q = vUv + dir * t; if (abs(q.x - 0.5) > 0.5 || abs(q.y - 0.5) > 0.5) break;
        float h = textureLod(tH, q, max(0.0, log2(t * 0.05 / 125.0))).r - drop - 14.0; if (h > S) { S = h; W = 14.0 + t * 0.012; } t *= 1.085; }
      gl_FragColor = vec4(S, W, 0.0, 1.0); }`, { tH: { value: null }, dir: { value: new T.Vector2() }, slope: { value: 1 }, top: { value: 3000 } });
  const keep = pass('uniform sampler2D a; varying vec2 vUv; void main(){ gl_FragColor = texture2D(a, vUv); }', { a: { value: shade.texture } });
  const join = pass('uniform sampler2D a; uniform sampler2D b; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(a, vUv).ba, texture2D(b, vUv).rg); }', { a: { value: old.texture }, b: { value: work.texture } });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new T.Mesh(geo, march), qs = new T.Scene(), qc = new T.Camera(); quad.frustumCulled = false; qs.add(quad);

  G.seaWind = { x: 0.906, z: 0.423 }; // where the wind over the sea blows to; the waves in js/world.js run that way (WD there)
  const L = G.LandLight = {
    U, _rt: shade, n: -1, done: new T.Vector3(), next: new T.Vector3(), ready: false,
    // h: heights of the home country on a grid of (NF + 1) points a side; cov: what grows there; paved: where the cities are
    build(h, NF, cov, CS, cities) {
      const a = NF / 2, W = NF + 1, d = new Uint16Array(a * a), half = T.DataUtils.toHalfFloat; let top = 0;
      for (let j = 0; j < a; j++) for (let i = 0; i < a; i++) { const k = (j * 2) * W + i * 2, v = Math.max(0, h[k], h[k + 1], h[k + W], h[k + W + 1]); if (v > top) top = v; d[j * a + i] = half(v); }
      const t = new T.DataTexture(d, a, a, T.RedFormat, T.HalfFloatType); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; march.uniforms.tH.value = t; march.uniforms.top.value = top;
      const g = ground.image.data, mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k), sm = G.smoothstep, enc = (v) => 255 * (v < 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const k = Math.round((j + 0.5) / M * NF) * W + Math.round((i + 0.5) / M * NF), y = h[k], c = (Math.floor((j + 0.5) / M * CS) * CS + Math.floor((i + 0.5) / M * CS)) * 4, sl = Math.hypot(h[k + 1] - h[k - 1], h[k + W] - h[k - W]) / (2 * SIZE / NF);
        let q = mix([0.125, 0.145, 0.065], [0.185, 0.170, 0.088], cov[c + 1] / 255); q = mix(q, [0.030, 0.050, 0.018], sm(0.35, 0.55, cov[c] / 255)); q = mix(q, [0.42, 0.295, 0.165], cov[c + 2] / 255); q = mix(q, cov[c + 2] > 128 ? [0.34, 0.20, 0.12] : [0.19, 0.178, 0.16], sm(0.45, 0.8, sl)); q = mix(q, [0.72, 0.76, 0.82], sm(1250, 1650, y) * (1 - sm(0.7, 1.0, sl)) * (1 - cov[c + 2] / 255));
        const x = (i + 0.5) / M * SIZE - SIZE / 2, z = (j + 0.5) / M * SIZE - SIZE / 2; for (const b of cities) { const r = Math.hypot(x - b.x, z - b.z) / b.r; if (r < 1.1) q = mix(q, cov[c + 2] > 128 ? [0.38, 0.31, 0.23] : [0.20, 0.20, 0.195], 0.85 * (1 - sm(0.85, 1.1, r))); }
        if (y < G.SEA) q = L.SEA; const s = (j * M + i) * 4; for (let n = 0; n < 3; n++) g[s + n] = clamp(enc(q[n]), 0, 255); g[s + 3] = 255; }
      ground.needsUpdate = true; this.ready = true; this.n = -1; this.fresh = true;
    },
    SEA: [0.020, 0.072, 0.108], // the sea from above, with a little sky in it
    _draw(R, mat, rt, strip) {
      const was = R.getRenderTarget(), ac = R.autoClear, au = R.shadowMap.autoUpdate; R.autoClear = false; R.shadowMap.autoUpdate = false; rt.scissorTest = strip >= 0; if (strip >= 0) rt.scissor.set(0, strip * N / STRIPS, N, N / STRIPS); else rt.scissor.set(0, 0, N, N);
      quad.material = mat; R.setRenderTarget(rt); R.render(qs, qc); R.setRenderTarget(was); R.autoClear = ac; R.shadowMap.autoUpdate = au;
    },
    _aim() { const s = this.next.copy(G.SUN), l = Math.hypot(s.x, s.z) || 1e-3; march.uniforms.dir.value.set(s.x / l / SIZE, s.z / l / SIZE); march.uniforms.slope.value = s.y / l; },
    _finish(R) { this._draw(R, keep, old, -1); this._draw(R, join, shade, -1); this.done.copy(this.next); this.n = -1; U[0].x = 0; },
    // once a frame. p: the aircraft (or whoever is looked at), gy: height of the ground under it, home: whether it is in the home country
    update(R, dt, on, p, gy, water, strength) {
      on = on && this.ready; U[0].y = on ? 1 : 0;
      if (on) {
        if (this.fresh || this.done.dot(G.SUN) < 0.9985) { this.fresh = false; this._aim(); this._draw(R, march, work, -1); this._finish(R); this._finish(R); U[0].x = 1; } // a jump in time: all at once
        else {
          U[0].x = Math.min(1, U[0].x + dt / 0.9);
          if (this.n < 0 && U[0].x >= 1 && this.done.dot(G.SUN) < 0.9999985) { this.n = 0; this._aim(); } // the sun has moved by a tenth of a degree
          if (this.n >= 0) { this._draw(R, march, work, this.n); if (++this.n >= STRIPS) this._finish(R); }
        }
      } else this.fresh = true;
      const low = 1 - G.smoothstep(0.12, 0.62, G.SUN.y); U[3].set(1.0e-5 + 2.5e-5 * low, 260, Math.max(G.SUN.y, 0.07), 0);
      const c = water ? this.SEA : [0.20, 0.185, 0.115]; U[1].set(p.x, p.z, Math.max(p.y - gy, 3), strength); U[2].set(c[0], c[1], c[2], gy);
    },
    indoor() { U[0].y = 0; U[1].w = 0; U[3].x = 0; }
  };
})();
