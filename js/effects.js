// Particles (smoke / fire), blast effects, shock rings, scorch marks, clouds.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp;

  // Four smoke puffs, and below them four jets (water or earth thrown up, tip at the top), in one texture: red = density, green/blue = the slope of its surface (for sunlight), alpha = a finer
  // turbulence that decides which parts of a fireball are still burning and how the puff frays apart as it ages.
  function puffAtlas() {
    const S = 128, W = S * 4, d = new Uint8Array(W * S * 2 * 4), H = new Float32Array(S * S);
    for (let q = 0; q < 8; q++) {
      const ox = (q % 4) * S, oy = (q >> 2) * S, sd = q * 37.7 + 11;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1; if (q > 3) { // strands side by side that end at different heights, torn finer towards the tip
          const bend = u + (G.fbm(v * 1.3 + sd, 3.1, 2) - 0.5) * 0.35, wd = 0.72 - 0.16 * v, tip = 1.05 - 1.1 * Math.pow(Math.abs(bend), 2.2) - (1 - G.fbm(bend * 8 + sd, 7.7, 4) * 1.2) * 1.5, n = G.fbm(bend * 7 + sd, v * 1.7 - sd, 4), f = G.fbm(bend * 15 + sd, v * 5 + sd, 3);
          const h = clamp((1 - Math.abs(bend) / wd) * 1.5, 0, 1) * clamp((tip - v) * 1.15, 0, 1) * clamp((v + 1) * 2.2, 0, 1) * clamp((1 - Math.abs(u)) * 6, 0, 1) * clamp(0.62 + (n - 0.5) * 1.7 + (f - 0.5) * 0.9, 0, 1), k = ((oy + y) * W + ox + x) * 4; H[y * S + x] = h; d[k] = h * 255; d[k + 3] = clamp((f - 0.5) * 2 + (n - 0.5) + 0.5, 0, 1) * 255; continue; }
        const w = (G.fbm(u * 1.6 + sd, v * 1.6 + 5, 3) - 0.5) * 0.7, r = Math.hypot(u + w * 0.5, v - w * 0.5);
        const n = G.fbm(u * 2.6 + sd + w, v * 2.6 + sd - w, 5), b = 1 - Math.abs(G.fbm(u * 3.4 + sd, v * 3.4 - sd, 4) * 2 - 1), e = clamp((1 - Math.hypot(u, v)) * 5, 0, 1);
        const h = clamp((1.02 - r) * 1.15 + (n - 0.5) * 1.1 + (b - 0.6) * 0.35, 0, 1) * e; H[y * S + x] = h;
        const k = ((oy + y) * W + ox + x) * 4; d[k] = h * 255; d[k + 3] = clamp((n - 0.5) * 2.1 + 0.5 + (b - 0.7) * 0.4, 0, 1) * 255;
      }
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const at = (i, j) => H[clamp(j, 0, S - 1) * S + clamp(i, 0, S - 1)], k = ((oy + y) * W + ox + x) * 4, e = q > 3 ? 130 : 420;
        d[k + 1] = clamp(127 + (at(x - 2, y) - at(x + 2, y)) * e, 0, 255); d[k + 2] = clamp(127 + (at(x, y - 2) - at(x, y + 2)) * e, 0, 255);
      }
    }
    const t = new T.DataTexture(d, W, S * 2, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  const _tv = new T.Vector3(); let FLOOR = 0; // surface level under the action: 0 on land, lower over the sea
  const VS = `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 iP; attribute vec4 iC; attribute vec4 iM; attribute vec4 iR; attribute vec4 iG; uniform float ground; uniform vec3 sunW; uniform vec3 drift; uniform vec2 cut; varying vec3 vSun; varying vec3 vUp;
    varying vec2 vQ; varying vec2 vT; varying vec4 vC; varying vec3 vM; varying vec2 vRot; varying float vY; varying float vD; varying vec3 vWx; varying float vSh; varying vec3 vFc; varying float vTh; uniform float cloud; uniform vec3 fogC; uniform float fogD;
    ${G.thinHaze}
    void main(){ // iM: spin, seed, heat, wear
      float a = iM.x, ca = cos(a), sa = sin(a); vQ = position.xy; vRot = vec2(ca, sa); float c = floor(iM.y * 4.0);
      vT = vec2(position.x * 0.48 + 0.5 + mod(c, 4.0), position.y * 0.48 + 0.5 + floor(c * 0.25)) * vec2(0.25, 0.5);
      vC = iC; vM = vec3(iM.z, iM.w, iP.w);
      // iR.w: 1 for the puffs of a storm, which ride with the wind between two sorts; 0 for the rest. Every mesh with this shader needs iR: a missing attribute reads as (0, 0, 0, 1), which made smoke slide downwind and jump back.
      // A puff faces the eye, and which way up it is comes from the world (iR), never from the camera: when the aircraft banks or turns, the clouds stay put
      vec3 P = iP.xyz + drift * iR.w, eye = P - cameraPosition; vD = max(length(eye), 0.01); vec3 F = eye / vD, U = iR.xyz; U -= F * dot(U, F); float ul = length(U); U = ul > 0.02 ? U / ul : normalize(vec3(1.0, 0.0, 0.0) - F * F.x); vec3 Rt = cross(F, U);
      // iG: the ground below (height = x * iG.x + z * iG.y + iG.z), and how far the puff is drawn out along its up; seen from the end it is as round as any other
      float py = position.y * (1.0 + (iG.w - 1.0) * min(ul, 1.0)); vec2 o = vec2(position.x * ca - py * sa, position.x * sa + py * ca) * iP.w * 0.5;
      vSun = vec3(dot(sunW, Rt), dot(sunW, U), -dot(sunW, F)); vUp = vec3(Rt.y, U.y, -F.y);
      vec3 q3 = Rt * o.x + U * o.y; vec4 mv = viewMatrix * vec4(P + q3, 1.0); vY = P.y + q3.y - ground - dot(P.xz + q3.xz, iG.xy) - iG.z; gl_Position = projectionMatrix * mv;
      vFc = hazeAt(fogC, eye); vTh = cloud > 0.5 ? 1.0 : thin(eye, fogD); vWx = vec3(0.0); vSh = 1.0; if (uWx[0].x > 0.5) { if (cloud < 0.5) vSh = 0.15 + 0.85 * wxShade(P); /* smoke under a storm cloud is out of the sun */ vec3 wd = eye; vWx = wxPath(cameraPosition, wd, cloud > 0.5 ? uWx[0].y : 1.0); }
      if (cloud > 0.5) vC.a *= 1.0 - uWx[0].y * smoothstep(0.9, 0.985, vWx.y); // from inside thick weather a cloud beyond it is gone, not a pale outline
      if (cloud > 0.5) { float q = length(eye) * uWx[${G.WX.S0 + 3}].w; vC.a *= exp(-min(q * q, 30.0)); if (vC.a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); } // from within a cloud the others are out of sight
      if (cloud > 0.5 && iP.w > 1500.0) { vC.a *= smoothstep(0.3, 0.8, vD / iP.w); if (vC.a < 0.01 || vWx.y > 0.975) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // storm clouds thin out as you enter them: the haze takes over
        for (int i = 0; i < 6; i++) { if (float(i) >= uWx[0].x) break; vec4 A = uWx[1 + i * 3]; float fl = uWx[3 + i * 3].w; if (fl > 0.0) { vec2 q = (P.xz - A.xy) / A.z; vC.rgb += vec3(0.3, 0.34, 0.44) * fl * max(0.0, 1.0 - dot(q, q) * 0.8); } } }
      if (vD < cut.x || vD >= cut.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // while a mushroom cloud stands: only what is behind it, or before it
      #include <logdepthbuf_vertex>
    }`;
  const FS = `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D map; varying vec3 vSun; varying vec3 vUp; uniform float fogD; uniform float cloud;
    varying vec2 vQ; varying vec2 vT; varying vec4 vC; varying vec3 vM; varying vec2 vRot; varying float vY; varying float vD; varying vec3 vWx; varying float vSh; varying vec3 vFc; varying float vTh;
    vec3 ramp(float t){ // colour of burning gas by temperature: dull red, orange, yellow, white
      return vec3(3.4, 0.55, 0.06) * smoothstep(0.1, 0.5, t) + vec3(3.4, 1.9, 0.32) * smoothstep(0.42, 0.85, t) + vec3(5.0, 4.4, 3.0) * smoothstep(0.95, 1.75, t); }
    void main(){
      #include <logdepthbuf_fragment>
      vec4 t = texture2D(map, vT); float wear = vM.y, heat = vM.x;
      float dens = smoothstep(wear * 0.6, wear * 0.6 + 0.5 + wear * 0.2, t.r + (t.a - 0.5) * wear * 0.7);
      float a = vC.a * dens * smoothstep(0.4, 4.0, vD) * smoothstep(-0.04, 0.16, vY / max(vM.z, 1.0));
      if (a < 0.003) discard;
      vec2 s = (t.gb - 0.5) * 2.0 + vQ * 0.55; s = vec2(s.x * vRot.x - s.y * vRot.y, s.x * vRot.y + s.y * vRot.x);
      vec3 n = normalize(vec3(s, 0.75)); float l = dot(n, vSun), w = clamp(l * 0.6 + 0.4, 0.0, 1.0), sky = 0.5 + 0.5 * dot(n, vUp);
      vec3 sl = uWx[${G.WX.S0 + 4}].rgb, lit = sl * vec3(1.25, 1.14, 0.98) * w * w * 1.15 + uWx[${G.WX.S0 + 3}].rgb * mix(vec3(0.17, 0.17, 0.18), vec3(0.34, 0.42, 0.55), sky) * mix(1.0, 1.25, cloud);
      lit += sl * vec3(1.0, 0.9, 0.7) * pow(max(-vSun.z, 0.0), 3.0) * (1.0 - dens) * 0.6;   // thin edges light up against the sun
      lit *= vSh;
      if (heat < -0.4 && heat > -0.5) lit = mix(lit, sl * vec3(1.02, 0.99, 0.94) + uWx[${G.WX.S0 + 3}].rgb * vec3(0.24, 0.28, 0.34), 0.62) * vSh; // spray passes light from drop to drop, so it stays white on the side away from the sun too
      else if (heat < -0.1 && heat > -0.5) lit = max(lit, vFc * vSh); // vapour scatters the light around it, so it is never darker than the haze
      vec3 c = vC.rgb * lit * mix(1.0, 0.72 + 0.4 * t.a, 1.0 - cloud); float ff = 1.0 - exp(-vD * vD * fogD * fogD * vTh * vTh); c = mix(c, vFc, ff); if (vWx.y > 0.0) c = wxMix(c, vFc, vWx, 1.0); c *= a;
      if (heat > 0.02) { float q = heat * (0.3 + 1.05 * t.a) * (0.55 + 0.6 * t.r); c = c * (1.0 - smoothstep(0.1, 0.6, q) * 0.8) + ramp(q) * a * (1.0 - vWx.y); }
      else if (heat < -0.5) { float core = max(0.0, 1.0 - length(vQ)); c = vC.rgb * vC.a * (1.0 - vWx.y) * (core * core * 9.0 + core * 0.5); a = 0.0; }
      float av = a > 0.0 ? a : 1.0; gl_FragColor = vec4(c / av, 1.0); // the curve of the screen belongs to the colour itself, not to the colour times its cover: on the low setting that made every edge glow
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * av, a);
    }`;

  const lin = (v) => (v > 0 ? Math.pow(v, 2.2) : 0);
  // particle pools hold the simulation; one Sprites mesh draws all of them together, far to near
  class Particles {
    constructor(n, kind) {
      this.n = n; this.next = 0; this.kind = kind; this.alive = 0; const F = (k) => new Float32Array(n * k);
      this.pos = F(3); this.vel = F(3); this.size = F(1); this.life = F(1); this.max = F(1); this.s0 = F(1); this.s1 = F(1); this.base = F(4); this.drag = F(1); this.grav = F(1);
      this.al = F(1); this.ht = F(1); this.h0 = F(1); this.cool = F(1); this.rot = F(1); this.spin = F(1); this.sd = F(1); this.wr = F(1); this.up = F(3);
      if (kind === 3) { this.pl = F(3); this.st = F(1); this.hug = F(1); this.roll = F(1); this.fin = F(1); this.w0 = F(1); this.turn = 0; } // what strikes the ground throws up (js/impact.js)
    }
    spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, drag, grav, heat, cool) {
      const i = this.next, j = i * 3, q = i * 4; this.next = (i + 1) % this.n; this.live = true; this.up[j] = this.up[j + 2] = 0; this.up[j + 1] = 1;
      this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
      this.life[i] = this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1;
      this.base[q] = lin(r); this.base[q + 1] = lin(g); this.base[q + 2] = lin(b); this.base[q + 3] = a;
      this.drag[i] = drag || 0; this.grav[i] = grav || 0; this.h0[i] = heat || 0; this.cool[i] = cool || 0; this.rot[i] = Math.random() * 6.283; this.spin[i] = (Math.random() - 0.5) * 0.7; this.sd[i] = Math.random() * 0.999;
      if (this.kind === 1 && !heat) { if (s0 < 3 && s1 < 3) this.h0[i] = -1; else { this.h0[i] = 0.7 + 0.6 * b; this.cool[i] = 1.6 / Math.max(0.3, life); } } // small = spark, large = flame
      // a puff is often drawn before its first update: without these it would show for one frame at the size and strength of whatever used the slot before
      const h = this.h0[i]; this.size[i] = s0; this.ht[i] = h; this.wr[i] = 0; this.al[i] = this.kind === 2 ? 0 : this.kind === 1 || h > 0 ? a : a * 0.25; return i;
    }
    update(dt) {
      if (!this.live) return; const p = this.pos, v = this.vel, kd = this.kind, pl = this.pl, wd = G.fx.wind, W = G.game.world; let alive = 0; if (pl) this.turn = (this.turn + 1) % 8;
      for (let i = 0; i < this.n; i++) {
        if (this.life[i] <= 0) continue; this.life[i] -= dt; if (this.life[i] <= 0) continue; alive++;
        const age = this.max[i] - this.life[i], k = age / this.max[i], d = Math.exp(-this.drag[i] * dt), j = i * 3, A = this.base[i * 4 + 3];
        if (pl) { v[j] = wd.x + (v[j] - wd.x) * d; v[j + 1] = v[j + 1] * d - this.grav[i] * dt; v[j + 2] = wd.z + (v[j + 2] - wd.z) * d; } else { v[j] *= d; v[j + 1] = v[j + 1] * d - this.grav[i] * dt; v[j + 2] *= d; } p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
        if (pl) {
          if (this.hug[i] && i % 8 === this.turn) pl[j + 2] = W.groundHeight(p[j], p[j + 2]) - pl[j] * p[j] - pl[j + 1] * p[j + 2]; if (this.roll[i]) { const f = this.roll[i] * 9.8 * dt * (1 - k); v[j] -= pl[j] * f; v[j + 2] -= pl[j + 1] * f; }
          const y = pl[j] * p[j] + pl[j + 1] * p[j + 2] + pl[j + 2], lo = y + (this.hug[i] ? this.size[i] * 0.16 : 0.2);
          if (p[j + 1] < lo) { if (this.hug[i]) { p[j + 1] += (lo - p[j + 1]) * Math.min(1, dt * 6); v[j + 1] = Math.max(v[j + 1], 0); } else { p[j + 1] = lo; v[j + 1] = 0; const e = Math.exp(-5 * dt); v[j] *= e; v[j + 2] *= e; if (age > 0.3) this.base[i * 4 + 3] *= Math.exp(-3.5 * dt); } } // what falls back is gone
          if (this.st[i] > 1) { const l = Math.hypot(v[j], v[j + 1], v[j + 2]), e = Math.min(1, dt * 5); if (l > 4) { let a = this.up[j] + (v[j] / l - this.up[j]) * e, b = this.up[j + 1] + (v[j + 1] / l - this.up[j + 1]) * e, c = this.up[j + 2] + (v[j + 2] / l - this.up[j + 2]) * e; if (v[j + 1] < 0) { a = -v[j] / l; b = -v[j + 1] / l; c = -v[j + 2] / l; a = this.up[j] + (a - this.up[j]) * e; b = this.up[j + 1] + (b - this.up[j + 1]) * e; c = this.up[j + 2] + (c - this.up[j + 2]) * e; } const n = Math.hypot(a, b, c) || 1; this.up[j] = a / n; this.up[j + 1] = b / n; this.up[j + 2] = c / n; } } // falling, the strands trail above
        } else if (p[j + 1] < FLOOR + 0.3 && this.grav[i] > 0) { p[j + 1] = FLOOR + 0.3; v[j + 1] = 0; v[j] *= 0.5; v[j + 2] *= 0.5; }
        this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(k); this.rot[i] += this.spin[i] * dt * (1 - k);
        const h = this.h0[i]; this.ht[i] = h > 0 ? h * Math.exp(-this.cool[i] * age) : h;
        if (h === -1) { this.al[i] = A * (1 - k * k); this.wr[i] = 0; } else if (kd === 1) { this.al[i] = A * Math.min(1, (1 - k) * 2.5); this.wr[i] = k; }
        else if (kd === 2) { this.al[i] = A * Math.min(1, k * 12) * Math.min(1, (1 - k) * 3.5); this.wr[i] = Math.max(0, k - 0.6); }
        else if (pl) { this.al[i] = A * Math.min(1, h > 0 ? 1 : age * this.fin[i] + 0.06) * Math.min(1, (1 - k) * 1.5); this.wr[i] = this.w0[i] + (1 - this.w0[i]) * k; }
        else { this.al[i] = A * Math.min(1, h > 0 ? 1 : age * 9 + 0.25) * Math.min(1, (1 - k) * 1.7); this.wr[i] = k * 0.95; }
      }
      this.alive = alive; if (!alive) this.live = false;
    }
  }

  const quadGeo = (n) => {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    ['iP', 'iC', 'iM', 'iR', 'iG'].forEach((k) => g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage))); for (let i = 3, a = g.attributes.iG.array; i < a.length; i += 4) a[i] = 1; g.instanceCount = 0; return g;
  };
  const BK = 2048, cnt = new Uint32Array(BK + 1);
  const bucket = (d2) => { const b = BK - 1 - Math.floor(Math.log2(d2 + 1) * 58); return b < 0 ? 0 : b >= BK ? BK - 1 : b; }; // far first
  class Sprites {
    constructor(scene, tex, pools, order) {
      this.pools = pools; this.n = pools.reduce((a, p) => a + p.n, 0); this.geo = quadGeo(this.n); this.key = new Uint16Array(this.n); this.ref = new Uint32Array(this.n);
      this.mat = G.spriteMat(tex, 0); this.mesh = new T.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; scene.add(this.mesh); this.far = behind(this.mesh, tex, 0, 4.2); this.mid = behind(this.mesh, tex, 0, 4.7);
    }
    draw(cam) {
      let m = 0; cnt.fill(0); const K = this.key, Rf = this.ref, A = this.geo.attributes, P = A.iP.array, C = A.iC.array, M = A.iM.array, R = A.iR.array, E = A.iG.array;
      this.pools.forEach((o, oi) => { if (!o.alive) return; const p = o.pos; for (let i = 0; i < o.n; i++) if (o.life[i] > 0) { const dx = p[i * 3] - cam.x, dy = p[i * 3 + 1] - cam.y, dz = p[i * 3 + 2] - cam.z, b = bucket(dx * dx + dy * dy + dz * dz); K[m] = b; Rf[m++] = i * 8 + oi; cnt[b + 1]++; } });
      this.mesh.visible = m > 0; this.geo.instanceCount = m; if (!m) return; for (let b = 0; b < BK; b++) cnt[b + 1] += cnt[b];
      for (let j = 0; j < m; j++) {
        const o = this.pools[Rf[j] & 7], i = Rf[j] >> 3, q = cnt[K[j]]++ * 4; P[q] = o.pos[i * 3]; P[q + 1] = o.pos[i * 3 + 1]; P[q + 2] = o.pos[i * 3 + 2]; P[q + 3] = o.size[i];
        C[q] = o.base[i * 4]; C[q + 1] = o.base[i * 4 + 1]; C[q + 2] = o.base[i * 4 + 2]; C[q + 3] = o.al[i]; M[q] = o.rot[i]; M[q + 1] = o.sd[i]; M[q + 2] = o.ht[i]; M[q + 3] = o.wr[i];
        // its own "up", kept square to the line of sight as for the clouds below: flying over smoke never spins it round
        const u = o.up, h = i * 3; if (o.pl) { E[q] = o.pl[h]; E[q + 1] = o.pl[h + 1]; E[q + 2] = o.pl[h + 2] - FLOOR; E[q + 3] = o.st[i]; if (o.st[i] > 1) { R[q] = u[h]; R[q + 1] = u[h + 1]; R[q + 2] = u[h + 2]; R[q + 3] = 0; continue; } } else { E[q] = E[q + 1] = E[q + 2] = 0; E[q + 3] = 1; }
        let x = P[q] - cam.x, y = P[q + 1] - cam.y, z = P[q + 2] - cam.z; const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l;
        let d = u[h] * x + u[h + 1] * y + u[h + 2] * z, a = u[h] - x * d, b = u[h + 1] - y * d, e = u[h + 2] - z * d, n = Math.sqrt(a * a + b * b + e * e); if (n < 0.05) { a = 1 - x * x; b = -y * x; e = -z * x; n = Math.sqrt(a * a + b * b + e * e) || 1; }
        R[q] = u[h] = a / n; R[q + 1] = u[h + 1] = b / n; R[q + 2] = u[h + 2] = e / n; R[q + 3] = 0;
      }
      [A.iP, A.iC, A.iM, A.iR, A.iG].forEach((a) => { a.clearUpdateRanges(); a.addUpdateRange(0, m * 4); a.needsUpdate = true; });
    }
  }
  const SG = { value: 0 }, SU = { sunW: { value: new T.Vector3(0, 1, 0) }, drift: { value: new T.Vector3() }, fogC: { value: new T.Color(0xa9c3dc) }, fogD: { value: 0 }, uWx: G.WX.u };
  G.spriteMat = (tex, cloud) => new T.ShaderMaterial({ uniforms: Object.assign({ map: { value: tex }, cloud: { value: cloud }, cut: { value: new T.Vector2(0, 1e9) }, ground: cloud ? { value: -1e6 } : SG }, SU), vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });

  // the same puffs once more, for the ones that stand behind a mushroom cloud and are drawn before it
  const behind = (mesh, tex, cloud, order) => { const m = new T.Mesh(mesh.geometry, G.spriteMat(tex, cloud)); m.frustumCulled = false; m.renderOrder = order; m.visible = false; mesh.parent.add(m); return m; };
  const cutAt = (m, a, b) => m.material.uniforms.cut.value.set(a, b);

  function chunkGeo() { // a broken lump rather than a neat cube
    const g = new T.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed(), p = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (0.6 + 0.6 * h(x, y, z)), y * (0.6 + 0.6 * h(y, z, x)), z * (0.6 + 0.6 * h(z, x, y))); }
    g.computeVertexNormals(); return g;
  }

  // rigid debris chunks: ballistic flight, ground bounce with energy loss, spin, then settle
  class Debris {
    constructor(scene, n) {
      this.n = n; this.next = 0; this.alive = 0;
      this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.w = new Float32Array(n * 3);
      this.s = new Float32Array(n * 3); this.life = new Float32Array(n); this.own = new Uint8Array(n); this.stone = new Uint8Array(n); this.gy = new Float32Array(n); this.c = new T.Color();
      const mat = new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0.05 });
      this.mesh = new T.InstancedMesh(chunkGeo(), mat, n);
      this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = false;
      const c = new T.Color(), d = new T.Object3D(); d.scale.set(0, 0, 0); d.updateMatrix();
      for (let i = 0; i < n; i++) { const g = 0.13 + Math.random() * 0.15; this.mesh.setColorAt(i, c.setRGB(g, g * 0.97, g * 0.92)); this.mesh.setMatrixAt(i, d.matrix); }
      this.d = d; this.mesh.visible = false; scene.add(this.mesh);
    }
    // c: its colour (otherwise concrete), stone: it smokes where it strikes the ground
    spawn(x, y, z, vx, vy, vz, size, c, stone) {
      const i = this.next, j = i * 3; if (c || this.own[i]) { const g = 0.13 + Math.random() * 0.15; this.mesh.setColorAt(i, this.c.setRGB(c ? c[0] : g, c ? c[1] : g * 0.97, c ? c[2] : g * 0.92)); this.mesh.instanceColor.needsUpdate = true; } this.own[i] = c ? 1 : 0; this.stone[i] = stone ? 1 : 0; this.next = (i + 1) % this.n;
      this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
      this.r[j] = Math.random() * 6; this.r[j + 1] = Math.random() * 6; this.r[j + 2] = Math.random() * 6;
      this.w[j] = (Math.random() - 0.5) * 9; this.w[j + 1] = (Math.random() - 0.5) * 9; this.w[j + 2] = (Math.random() - 0.5) * 9;
      this.s[j] = size * (0.5 + Math.random()); this.s[j + 1] = size * (0.3 + Math.random() * 0.6); this.s[j + 2] = size * (0.5 + Math.random());
      this.life[i] = 16 + Math.random() * 10;
    }
    update(dt) {
      if (!this.alive && !this._dirty) { let any = false; for (let i = 0; i < this.n; i++) if (this.life[i] > 0) { any = true; break; } if (!any) { this.mesh.visible = false; return; } }
      const p = this.p, v = this.v, r = this.r, w = this.w, s = this.s, d = this.d, W = G.game.world; let alive = 0;
      for (let i = 0; i < this.n; i++) {
        if (this.life[i] <= 0) continue;
        const j = i * 3; this.life[i] -= dt;
        if (this.life[i] <= 0) { d.scale.set(0, 0, 0); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix); continue; }
        alive++;
        let rest = s[j + 1] * 0.5 + 0.3 + this.gy[i]; const moving = Math.abs(v[j]) + Math.abs(v[j + 1]) + Math.abs(v[j + 2]) > 0.4 || p[j + 1] > rest + 0.05;
        if (moving) {
          v[j + 1] -= 9.81 * dt; const dr = Math.exp(-0.08 * dt); v[j] *= dr; v[j + 2] *= dr;
          p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
          r[j] += w[j] * dt; r[j + 1] += w[j + 1] * dt; r[j + 2] += w[j + 2] * dt;
          if (W) { this.gy[i] = W.groundHeight(p[j], p[j + 2]); rest = s[j + 1] * 0.5 + 0.3 + this.gy[i]; if (p[j + 1] < rest && this.gy[i] <= G.SEA + 0.01) { this.life[i] = 1e-4; continue; } } // into the water: gone
          if (p[j + 1] < rest) { // impact: lose energy, keep some bounce
            const ga = W ? clamp((W.groundHeight(p[j] + 4, p[j + 2]) - this.gy[i]) / 4, -1.5, 1.5) : 0, gb = W ? clamp((W.groundHeight(p[j], p[j + 2] + 4) - this.gy[i]) / 4, -1.5, 1.5) : 0, steep = ga * ga + gb * gb; p[j + 1] = rest;
            if (this.stone[i] && v[j + 1] < -9 && Math.random() < 0.7) G.fx.smoke.spawn(p[j], p[j + 1], p[j + 2], v[j] * 0.2, 2.5, v[j + 2] * 0.2, 2.5 + Math.random() * 2, 1.2, 6 + Math.random() * 5, 0.62, 0.57, 0.5, 0.45, 1.2, 0);
            if (steep > 0.05) { const into = -(v[j + 1] - ga * v[j] - gb * v[j + 2]) / (1 + steep); if (into > 0) { const k = into * (into > 3 ? 1.32 : 1); v[j] = (v[j] - ga * k) * 0.9; v[j + 1] += k; v[j + 2] = (v[j + 2] - gb * k) * 0.9; } const f = Math.exp(-(steep > 0.2 ? 0.35 : 1.6) * dt); v[j] *= f; v[j + 2] *= f; w[j] = clamp(v[j + 2] * 1.5, -9, 9); w[j + 2] = clamp(-v[j] * 1.5, -9, 9); } else
            if (v[j + 1] < -2) { v[j + 1] = -v[j + 1] * 0.28; v[j] *= 0.6; v[j + 2] *= 0.6; w[j] *= 0.5; w[j + 1] *= 0.5; w[j + 2] *= 0.5; }
            else { v[j + 1] = 0; v[j] *= 0.8; v[j + 2] *= 0.8; w[j] *= 0.7; w[j + 1] *= 0.7; w[j + 2] *= 0.7; }
          }
        }
        const k = Math.min(1, this.life[i] / 2);
        d.position.set(p[j], p[j + 1], p[j + 2]); d.rotation.set(r[j], r[j + 1], r[j + 2]); d.scale.set(s[j] * k, s[j + 1] * k, s[j + 2] * k); d.updateMatrix();
        this.mesh.setMatrixAt(i, d.matrix);
      }
      this.alive = alive; this.mesh.visible = alive > 0; this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // an open cone along z, narrow end forward, that fades out at both ends (the fourth colour channel is opacity)
  function coneMesh() {
    const N = 48, M = 14, P = [], C = [], I = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M, a = i / N * 6.2832, r = 0.2 + 0.8 * Math.pow(v, 0.7); P.push(Math.cos(a) * r, Math.sin(a) * r, v); C.push(1, 1, 1, 0.34 * G.smoothstep(0, 0.5, v) * (1 - G.smoothstep(0.6, 1, v)) * (0.85 + 0.15 * Math.sin(a * 3) * Math.sin(a * 5 + 1))); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); m.renderOrder = 5; m.visible = false; return m;
  }

  class FX {
    constructor(scene) {
      this.scene = scene;
      const tex = puffAtlas();
      this.smoke = new Particles(6000, 0); this.fire = new Particles(3000, 1); this.mush = new Particles(3500, 2); this.wave = new Particles(2000, 0); // wave: dust on the front of a nuclear blast, moved by js/nuke.js
      this.spray = new Particles(3000, 3); const low = new Particles(2400, 3); this.sprites = new Sprites(scene, tex, [this.smoke, this.fire, this.mush, this.wave, this.spray, low], 5);
      this.emitters = []; this.decals = []; this.streaks = []; this.shocks = []; this.shake = 0; this.flash = 0;
      this.decalGeo = new T.PlaneGeometry(2, 2); this.decalGeo.rotateX(-Math.PI / 2);
      { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128);
        for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const u = i / 64 - 1, v = j / 64 - 1, an = Math.atan2(v, u), r = Math.hypot(u, v) * (0.8 + 0.55 * G.fbm(Math.cos(an) * 3 + 9, Math.sin(an) * 3 + 9, 4)) + (G.fbm(u * 6 + 20, v * 6 + 20, 3) - 0.5) * 0.35, k = (j * 128 + i) * 4; im.data[k] = 14; im.data[k + 1] = 12; im.data[k + 2] = 10; im.data[k + 3] = 235 * (1 - G.smoothstep(0.25, 0.92, r)); }
        x.putImageData(im, 0, 0); const dt = new T.CanvasTexture(c); dt.colorSpace = T.SRGBColorSpace;
        this.decalMat = new T.MeshStandardMaterial({ map: dt, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }); }
      this.lights = [];
      for (let i = 0; i < 2; i++) { const l = new T.PointLight(0xff9a48, 0, 0, 1.6); scene.add(l); this.lights.push(l); }
      this.chunks = new Debris(scene, 900); this.glass = new G.Glass(scene, 14000); this.wreck = new G.Wreck(scene); this.camPos = new T.Vector3(); this.px = 0.001;
      this._clouds(tex); this.cone = coneMesh(); scene.add(this.cone);
      this.wind = new T.Vector3(5, 0, 2); this.nukes = new G.Nukes(scene, this, SU); this.impacts = new G.Impacts(this, scene); this.low = new G.LowFly(this, scene, low); // low: water and dust under an aircraft that flies close above them (js/lowfly.js)
    }

    // cumulus: flat-based heaps of puffs, lit by the sun
    _clouds(tex) {
      const r = G.rng(77), D = [];
      // fair weather clouds: many scraps, some full heaps, a few big ones. All stand on one flat, shaded base, where the air gets damp enough
      for (let i = 0; i < 190; i++) {
        const cx = r.range(-75000, 50000), cz = r.range(-75000, 45000), cy = 2150 + r.range(-160, 160) + (r() < 0.2 ? 1300 : 0), c = r(), big = c < 0.5 ? 0 : c < 0.88 ? 1 : 2, sp = [r.range(260, 560), r.range(750, 1350), r.range(1700, 2600)][big], n = [r.int(4, 8), r.int(13, 20), r.int(34, 46)][big], el = r.range(0.45, 0.9), turn = r() * 3.1416, ct = Math.cos(turn), st = Math.sin(turn), top = [0.35, 0.75, 0.8][big] * r.range(0.7, 1.15);
        const T0 = []; for (let k = 0; k < 1 + big * 2; k++) T0.push([r.range(-0.55, 0.55) * Math.min(big, 1), r.range(-0.45, 0.45) * Math.min(big, 1), r.range(0.55, 1)]); // towers
        for (let k = 0; k < n; k++) {
          const t = T0[k % T0.length], a = r() * 6.283, q = Math.sqrt(r()), low = k % 3 === 0, X = low ? Math.cos(a) * q : t[0] + Math.cos(a) * q * 0.42, Z = low ? Math.sin(a) * q : t[1] + Math.sin(a) * q * 0.42, y = low ? 0 : r() * (1 - 0.6 * q) * t[2];
          const sz = sp * r.range(0.42, 0.72) * (low ? 0.95 - 0.35 * q : 1 - 0.35 * y) * (big === 0 ? 1.3 : 1), x0 = X * sp, z0 = Z * sp * el, sh = 0.80 + Math.min(1, y * 1.5) * 0.2;
          D.push([cx + x0 * ct - z0 * st, cy + sz * 0.30 + y * top * sp, cz + x0 * st + z0 * ct, sz, sh, sh, sh * (1.03 - 0.03 * y), (big ? 0.72 : 0.5) + 0.22 * (1 - q), low ? 0 : r() * 6.283, r() * 0.999, 0, 0.12 + 0.3 * q]);
        }
      }
      this.cl0 = D; this.cl = D.slice(); const g = quadGeo(D.length + G.WX.MAX * G.WX.PUFFS); this.cloudMat = G.spriteMat(tex, 1); const m = this.cloudMesh = new T.Mesh(g, this.cloudMat); g.instanceCount = D.length; m.frustumCulled = false; m.renderOrder = 4.8; this.scene.add(m); this.cloudFar = behind(m, tex, 1, 4); this.clT = 0; this._sortClouds(new T.Vector3());
    }
    _sortClouds(cam) {
      const W = G.game.weather, D = this.cl; // storm clouds join the same batch and move with their storm
      if (W && (W.version !== this.clV || W.active)) { this.clV = W.version; D.length = 0; for (let i = 0; i < this.cl0.length; i++) D.push(this.cl0[i]);
        W.cells.forEach((c) => { if (!c.puffs) return; const dx = cam.x - c.x, dz = cam.z - c.z, l = Math.hypot(dx, dz) || 1, back = c.k === 2 && l > c.R * 1.6 && cam.y < c.top - 1500; // seen from the side and not too near, the far half of a storm is hidden behind the near half
          c.puffs.forEach((p) => back && p[1] < c.top - 2200 && (p[0] * dx + p[2] * dz) / l < -0.1 * c.R && Math.abs(p[0] * dz - p[2] * dx) / l < 0.72 * c.R || D.push(Object.assign([c.x + p[0], p[1], c.z + p[2], p[3], p[4], p[5], p[6], p[7] * c.fade, p[8], p[9], 0, p[10], 0], { own: p }))); }); }
      this.cloudMesh.geometry.instanceCount = D.length; D.forEach((c) => { c[12] = (c[0] - cam.x) * (c[0] - cam.x) + (c[1] - cam.y) * (c[1] - cam.y) + (c[2] - cam.z) * (c[2] - cam.z); }); D.sort((a, b) => b[12] - a[12]);
      const A = this.cloudMesh.geometry.attributes, P = A.iP.array, C = A.iC.array, M = A.iM.array, R = A.iR.array; if (W) this.clN = W.now;
      // each puff's own "up": kept square to the line of sight. Correcting it here does not change the picture, and a puff passing overhead never spins round
      for (let i = 0; i < D.length; i++) {
        const c = D[i], o = c.own || c, u = o.up || (o.up = [0, 1, 0]), l = Math.sqrt(c[12]) || 1, x = (c[0] - cam.x) / l, y = (c[1] - cam.y) / l, z = (c[2] - cam.z) / l; let d = u[0] * x + u[1] * y + u[2] * z, a = u[0] - x * d, b = u[1] - y * d, e = u[2] - z * d, n = Math.hypot(a, b, e);
        if (n < 0.05) { d = x; a = 1 - x * d; b = -y * d; e = -z * d; n = Math.hypot(a, b, e) || 1; } u[0] = a / n; u[1] = b / n; u[2] = e / n; R[i * 4] = u[0]; R[i * 4 + 1] = u[1]; R[i * 4 + 2] = u[2]; R[i * 4 + 3] = c.own ? 1 : 0;
      }
      for (let i = 0; i < D.length; i++) for (let k = 0; k < 4; k++) { P[i * 4 + k] = D[i][k]; C[i * 4 + k] = D[i][4 + k]; M[i * 4 + k] = D[i][8 + k]; }
      A.iR.needsUpdate = A.iP.needsUpdate = A.iC.needsUpdate = A.iM.needsUpdate = true;
    }

    setView(h, cam, fog, floor) {
      FLOOR = SG.value = floor;
      this.px = 2 * Math.tan(cam.fov * Math.PI / 360) / h; SU.sunW.value.copy(G.SUN); const W = G.game.weather; if (W) SU.drift.value.copy(W.amb).multiplyScalar(1.5 * (W.now - (this.clN || 0))); // storm puffs ride with their storm between two sorts
      SU.fogC.value.copy(G.Sky.U.uFogA.value); SU.fogD.value = fog.density;
      this.sprites.draw(cam.position); const d = this.nukes.draw(cam), on = d > 0, S = this.sprites, C = this.cloudMesh;
      // with a mushroom cloud standing, from back to front: clouds and smoke behind it, itself, the dust before it, the clouds before it, and the smoke near the eye
      S.far.visible = S.mid.visible = on && S.mesh.visible; this.cloudFar.visible = on && C.visible; const near = on ? Math.max(300, d - this.nukes.reach) : 1e9; cutAt(S.mesh, 0, near); if (!on) { cutAt(C, 0, 1e9); return; }
      const e = Math.max(d, near); cutAt(S.mid, near, e); cutAt(S.far, e, 1e9); cutAt(C, 0, d); cutAt(this.cloudFar, d, 1e9);
    }

    // burning gas that cools into smoke: heat 1.5 = white-hot, 1 = yellow-orange, 0.5 = red; cool = how fast it goes out
    boil(x, y, z, vx, vy, vz, life, s0, s1, heat, cool, g, a, drag, grav) { this.smoke.spawn(x, y, z, vx, vy, vz, life, s0, s1, g, g * 0.95, g * 0.9, a, drag, grav, heat, cool); }
    // something burning thrown out on a ballistic arc, drawing a line of smoke behind it
    streak(p, v, size, life, heat, g) { if (this.streaks.length < 70) this.streaks.push({ x: p.x, y: p.y, z: p.z, vx: v[0], vy: v[1], vz: v[2], s: size, t: 0, life, h: heat, g: g || 0.12, a: 0 }); }
    shock(p, maxR, k, speed) { this.shocks.push({ v: speed || 340, p: new T.Vector3(p.x, p.y, p.z), r: 2, max: maxR, k0: k, k }); if (this.shocks.length > 2) this.shocks.shift(); }
    trail(x, y, z, size, alpha, life, vx, vy, vz) { this.smoke.spawn(x, y, z, vx || 0, vy || 0, vz || 0, life, size, size * 4, 1, 1, 1, alpha, 0.3, 0, -0.3); } // heat -0.3 marks white vapour
    // the veil of vapour round an aircraft close to the speed of sound: one smooth cone fixed to the airframe. k: 0 (none) to 1
    vapour(model, spec, k) {
      const c = this.cone; c.visible = k > 0.02; if (!c.visible) return; if (c.parent !== model) model.add(c);
      const a = G.Sky.amb, h = SU.fogC.value; c.position.z = spec.length * 0.02; c.scale.set(spec.span * 0.46, spec.span * 0.4, spec.length * 0.3); c.rotation.z = Math.random() * 6.283;
      c.material.opacity = k * (0.85 + Math.random() * 0.15); c.material.color.setRGB(Math.max(0.85 * a[0], h.r), Math.max(0.88 * a[1], h.g), Math.max(0.92 * a[2], h.b));
    }
    darkTrail(x, y, z, size) { this.boil(x, y, z, 0, 2, 0, 4, size, size * 5, 0.9, 5, 0.1, 0.7, 0.2, -1); }
    flame(x, y, z, size, vx, vy, vz) { this.fire.spawn(x, y, z, vx || 0, vy || 0, vz || 0, 0.5, size, size * 2, 1, 0.6, 0.2, 0.9, 1, 0); }

    addEmitter(e) {
      if (G.devGuard(e.x, e.z)) return; // nothing keeps burning at the devhouse
      e.t = 0; e.acc = 0; this.emitters.push(e);
      if (this.emitters.length > 80) this.emitters.shift();
    }

    // a patch of soot. The holes bombs dig are made in js/scars.js (Scars.hit)
    decal(p, r) {
      if (G.devGuard(p.x, p.z, r * 0.8)) return; // nor is its garden scorched
      const m = new T.Mesh(this.decalGeo, this.decalMat); m.position.set(p.x, (G.game.world ? G.game.world.groundHeight(p.x, p.z) : 0) + 0.45, p.z); m.rotation.y = Math.random() * 6.28; m.scale.set(r, 1, r); m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m);
      this.decals.push(m); if (this.decals.length > 160) this.scene.remove(this.decals.shift());
    }
    light(p, intensity, dur, up) {
      const l = this.lights[0].userData.t > this.lights[1].userData.t ? this.lights[1] : this.lights[0];
      l.position.set(p.x, p.y + (up || 20), p.z); l.intensity = intensity; l.userData.t = dur; l.userData.d = dur; l.userData.i = intensity;
    }

    // conventional blast; R = damage radius. o.n: outward normal of the wall it went off against; o.air: nothing around it; o.hull: a ship or vehicle blowing up, not the ground
    explosion(p, R, camPos, o) {
      o = o || {}; const s = R / 50, rs = Math.sqrt(s), f = this.fire, sm = this.smoke, rnd = Math.random, q = clamp(this.quality || 1, 0.4, 1.4), N = (n) => Math.max(3, Math.round(n * q)), n = o.n, gy = G.game.world ? G.game.world.groundHeight(p.x, p.z) : 0, y = Math.max(p.y, gy + 1);
      const low = !o.air && p.y - gy < 25 * rs, dir = (sp, e0) => { const a = rnd() * 6.283, e = e0 + rnd() * (1.45 - e0), c = Math.cos(e); let x = Math.cos(a) * c, yy = Math.sin(e), z = Math.sin(a) * c; if (o.air || (n && !n.y)) yy = yy * 2 - 1; if (n) { const d = x * n.x + yy * n.y + z * n.z; if (d < 0) { x -= 2 * d * n.x; yy -= 2 * d * n.y; z -= 2 * d * n.z; } x += n.x * 0.55; yy += n.y * 0.55; z += n.z * 0.55; } return [x * sp, yy * sp, z * sp]; };
      const kind = low && !n && !o.hull && this.impacts.strike(p, R), wet = kind === 'water'; // open ground answers in its own way (js/impact.js)
      if (kind) { if (!wet) { if (!o.dig) this.decal(p, R * 0.5); if (kind === 'soil') this.addEmitter({ x: p.x, y: gy + 2, z: p.z, size: 4 + 3 * s, life: 18 + 12 * s, fire: 5 + 3 * s }); } this.shock(p, R * 5, clamp(s, 0.5, 1.4) * (wet ? 0.6 : 1)); this.light(p, (wet ? 2500 : 7000) * s * s, wet ? 0.25 : 0.6); const d = camPos ? camPos.distanceTo(p) : 1000; this.shake = Math.max(this.shake, clamp(s * 130 / (d + 30), 0, 1.3)); return; }
      // the flash: a tenth of a second of white light
      f.spawn(p.x, y + 2 * s, p.z, 0, 0, 0, 0.13, 30 * s, 62 * s, 1, 1, 1, 1, 0, 0, 2.6, 2);
      for (let i = 0; i < N(26); i++) { const v = dir((22 + rnd() * 58) * rs, 0.05); this.boil(p.x, y, p.z, v[0], v[1], v[2], 2.4 + rnd() * 2.6, 7 * s, (24 + rnd() * 18) * s, 1.7 + rnd() * 0.5, 1.5 + rnd() * 1.1, 0.16 + rnd() * 0.08, 0.95, 3.1, -1.6); } // fireball
      for (let i = 0; i < N(20); i++) { const v = dir((8 + rnd() * 20) * rs, 0.3); this.boil(p.x + v[0] * 0.2, y + rnd() * 6 * s, p.z + v[2] * 0.2, v[0], Math.abs(v[1]) + 8 * rs, v[2], 6 + rnd() * 6, 10 * s, (42 + rnd() * 26) * s, 1.15 + rnd() * 0.4, 1.0 + rnd() * 0.7, 0.2 + rnd() * 0.1, 0.88, 0.95, -0.9); } // rolls upward, goes out, leaves the smoke column
      for (let i = 0; i < N(12); i++) { const v = dir((34 + rnd() * 50) * rs, 0.15); this.streak({ x: p.x, y, z: p.z }, v, (1.3 + rnd() * 1.6) * rs, 1.3 + rnd() * 1.5, rnd() < 0.5 ? 1.1 : 0.35, 0.3); }
      for (let i = 0; i < N(60); i++) { const v = dir((25 + rnd() * 95) * rs, 0); f.spawn(p.x, y, p.z, v[0], v[1], v[2], 0.6 + rnd() * 1.7, (0.5 + rnd() * 0.6) * rs, 0.25 * rs, 1, 0.62, 0.22, 1, 0.9, 14); }
      if (low) { // the ground: a skirt of dust racing out, and earth thrown up in the middle
        for (let i = 0; i < N(30); i++) { const a = rnd() * 6.283, sp = (26 + rnd() * 30) * rs; sm.spawn(p.x + Math.cos(a) * 4 * s, gy + 1 + rnd() * 3, p.z + Math.sin(a) * 4 * s, Math.cos(a) * sp, 1 + rnd() * 5, Math.sin(a) * sp, 5 + rnd() * 6, 8 * s, (34 + rnd() * 26) * s, 0.62, 0.57, 0.49, 0.62, 1.25, -0.15); }
        for (let i = 0; i < N(16); i++) { const a = rnd() * 6.283, sp = rnd() * 16 * rs; sm.spawn(p.x, gy + 1, p.z, Math.cos(a) * sp, (24 + rnd() * 44) * rs, Math.sin(a) * sp, 2.6 + rnd() * 2.2, 5 * s, 22 * s, 0.4, 0.34, 0.27, 0.9, 0.9, 13); }
        if (!o.dig) this.decal(p, R * 0.5); this.addEmitter({ x: p.x, y: gy + 2, z: p.z, size: 4 + 5 * s, life: 18 + 12 * s, fire: 6 + 4 * s });
      }
      if (n) for (let i = 0; i < N(22); i++) { const v = dir((10 + rnd() * 26) * rs, 0); sm.spawn(p.x, y, p.z, v[0], v[1], v[2], 5 + rnd() * 6, 7 * s, (30 + rnd() * 20) * s, 0.72, 0.7, 0.66, 0.6, 1.5, 0.9); } // pulverised concrete off the wall
      if (!o.air) for (let i = 0; i < Math.round((8 + 8 * s) * q); i++) { const v = dir((10 + rnd() * 30) * rs, 0.1); this.chunks.spawn(p.x, y + 1, p.z, v[0], v[1], v[2], (0.5 + rnd() * rnd() * 1.8) * rs); }
      this.shock(p, R * 5, clamp(s, 0.5, 1.4)); this.light(p, 9000 * s * s, 0.75);
      const d = camPos ? camPos.distanceTo(p) : 1000;
      this.shake = Math.max(this.shake, clamp(s * 130 / (d + 30), 0, 1.3));
    }

    // Aviation fuel going up with the momentum of the aircraft still in it. dir/V: line of flight; k: size of the fuel load
    fuelBlast(p, dx, dy, dz, V, k, ground) {
      const rnd = Math.random, q = clamp(this.quality || 1, 0.4, 1.4), N = (n) => Math.max(4, Math.round(n * q)), f = this.fire, rk = Math.sqrt(k);
      f.spawn(p.x, p.y + 2, p.z, 0, 0, 0, 0.12, 20 * k, 46 * k, 1, 1, 1, 1, 0, 0, 2.6, 2);
      for (let i = 0; i < N(64); i++) { // the burning cloud, drawn out along the way it was going
        const a = rnd() * 6.283, e = rnd() * 3.14 - 1.57, sp = (8 + rnd() * 34) * rk, fw = V * (0.04 + rnd() * rnd() * 0.75); let vy = Math.sin(e) * sp + dy * fw; if (ground) vy = Math.abs(vy) * 0.7 + rnd() * 16 * rk;
        this.boil(p.x, p.y + 1, p.z, Math.cos(a) * Math.cos(e) * sp + dx * fw, vy, Math.sin(a) * Math.cos(e) * sp + dz * fw, 3.5 + rnd() * 5, 4 * k, (13 + rnd() * 17) * k, 0.84 + rnd() * 0.5, 0.7 + rnd() * 0.9, 0.17 + rnd() * 0.1, 0.95, 1.7, -2.2);
      }
      for (let i = 0; i < N(18); i++) { const a = rnd() * 6.283, sp = rnd() * 9 * rk; this.boil(p.x + Math.cos(a) * 5 * k, p.y + 2 + rnd() * 5, p.z + Math.sin(a) * 5 * k, Math.cos(a) * sp + dx * V * 0.05, 9 + rnd() * 13 * rk, Math.sin(a) * sp + dz * V * 0.05, 9 + rnd() * 9, 7 * k, (34 + rnd() * 24) * k, 0.8 + rnd() * 0.3, 0.8 + rnd() * 0.6, 0.15 + rnd() * 0.1, 0.9, 0.55, -0.8); }
      for (let i = 0; i < N(14); i++) { const a = rnd() * 6.283, sp = 12 + rnd() * 40, fw = V * rnd() * 0.6; this.streak(p, [Math.cos(a) * sp + dx * fw, (ground ? 12 : -8) + rnd() * 42 + (ground ? 0 : dy * fw), Math.sin(a) * sp + dz * fw], (0.9 + rnd() * 1.3) * rk, 1.6 + rnd() * 2, 1.15, 0.08); }
      for (let i = 0; i < N(80); i++) { const a = rnd() * 6.283, e = rnd() * 3.14 - 1.57, sp = 20 + rnd() * 80, fw = V * rnd() * 0.6; f.spawn(p.x, p.y + 1, p.z, Math.cos(a) * Math.cos(e) * sp + dx * fw, Math.sin(e) * sp * (ground ? 0.5 : 1) + (ground ? 25 : 0) + dy * fw * (ground ? 0 : 1), Math.sin(a) * Math.cos(e) * sp + dz * fw, 0.8 + rnd() * 2, 0.5 + rnd() * 0.5, 0.25, 1, 0.6, 0.2, 1, 0.7, 13); }
      this.light(p, 3200 * k * k, 1.2);
    }
    // the player's aircraft (or any other) destroyed in the open: over land, over water or in mid-air
    aircraftBlast(p, vel, span, where, camPos) {
      const V = Math.hypot(vel.x, vel.y, vel.z) || 1, dx = vel.x / V, dy = vel.y / V, dz = vel.z / V, k = clamp(Math.sqrt(span / 11), 0.8, 2.4), rnd = Math.random, d = camPos ? camPos.distanceTo(p) : 300;
      if (where === 'water') { this.splash(p, 3.2 * k, vel); this.fuelBlast(p, dx, 0, dz, V, k * 0.62, true); this.addEmitter({ x: p.x, y: p.y + 1, z: p.z, size: 7 * k, life: 30, fire: 26 }); }
      else if (where === 'ground') {
        this.fuelBlast(p, dx, 0, dz, V, k, true); this.dirt(p, vel, 4.2 * k); this.decal(p, 20 * k); this.decal({ x: p.x + dx * 24 * k, y: 0, z: p.z + dz * 24 * k }, 13 * k);
        for (let i = 0; i < 6; i++) { const t = (i + 0.3) * V * 0.055; this.addEmitter({ x: p.x + dx * t + (rnd() - 0.5) * 8 * k, y: p.y + 0.5, z: p.z + dz * t + (rnd() - 0.5) * 8 * k, size: (i ? 2.5 : 7) * k, life: (i ? 40 : 90) + rnd() * 20, fire: (i ? 25 : 70) }); }
      } else this.fuelBlast(p, dx, dy, dz, V, k * 0.85, false);
      this.shock(p, 260 * k, 1); this.shake = Math.max(this.shake, clamp(150 * k / (d + 30), 0.3, 1.5)); this.flash = Math.max(this.flash, clamp(26 * k / (d + 40), 0, 0.35));
    }
    // earth torn up and thrown forward by something hitting the ground
    dirt(p, v, s) {
      const n = Math.round(clamp(7 * s, 6, 34) * clamp(this.quality || 1, 0.4, 1.2)), rnd = Math.random;
      for (let i = 0; i < n; i++) { const a = rnd() * 6.283, sp = (3 + rnd() * 9) * Math.sqrt(s), fw = rnd() * 0.3; this.smoke.spawn(p.x, p.y + 0.5, p.z, Math.cos(a) * sp + v.x * fw, (3 + rnd() * 11) * Math.sqrt(s), Math.sin(a) * sp + v.z * fw, 2.5 + rnd() * 4, 1.8 * s, (6 + rnd() * 5) * s, 0.5, 0.44, 0.35, 0.72, 1.1, 2.4); }
      for (let i = 0; i < n * 0.4; i++) { const a = rnd() * 6.283, sp = 4 + rnd() * 14; this.chunks.spawn(p.x, p.y + 1, p.z, Math.cos(a) * sp + v.x * rnd() * 0.3, 6 + rnd() * 16, Math.sin(a) * sp + v.z * rnd() * 0.3, 0.3 + rnd() * 0.5); }
    }
    splash(p, s, v) { // white water: a column, a ring of spray, and foam left on the surface
      const rnd = Math.random, n = Math.round(24 * clamp(this.quality || 1, 0.4, 1.3)), y = G.SEA + 0.5, vx = v ? v.x * 0.1 : 0, vz = v ? v.z * 0.1 : 0;
      for (let i = 0; i < n; i++) { const a = rnd() * 6.283, sp = rnd() * 5 * Math.sqrt(s); this.smoke.spawn(p.x, y, p.z, Math.cos(a) * sp + vx, (10 + rnd() * 21) * Math.sqrt(s), Math.sin(a) * sp + vz, 2.6 + rnd() * 2, 1.6 * s, 7 * s, 0.93, 0.96, 1, 0.85, 0.5, 11); }
      for (let i = 0; i < n; i++) { const a = rnd() * 6.283, sp = (9 + rnd() * 9) * Math.sqrt(s); this.smoke.spawn(p.x, y + 0.5, p.z, Math.cos(a) * sp + vx, 3 + rnd() * 5, Math.sin(a) * sp + vz, 3 + rnd() * 4, 1.6 * s, 9 * s, 0.9, 0.95, 0.98, 0.6, 1.3, 1.5); }
    }

    // a nuclear blast. The fireball, its cloud, the front and the dust are in js/nuke.js; here are the light and the shaking
    megaBlast(p, R, camPos) {
      const s = R / 1500, gy = G.game.world ? G.game.world.groundHeight(p.x, p.z) : 0, d = camPos ? camPos.distanceTo(p) : 5000; this.nukes.add(p, R);
      this.shock(p, R * 5, 2.2, G.Nukes.SPEED); this.shocks[this.shocks.length - 1].gy = gy;
      this.light(p, 9e6 * s * s, 5 * Math.sqrt(s), R * 0.35);
      const a = clamp(4000 * s / (d + 500), 0.25, 1) * 1.4; this.flash = Math.max(this.flash, a); this.pulse = { t: 0.16 * Math.sqrt(s), a: a * 0.9 }; // two flashes: the front of the fireball turns opaque for a moment and hides it
      this.pendingShake = { t: d / G.Nukes.SPEED, a: clamp(9000 * s / (d + 500), 0.3, 2.5) };
    }

    // An aircraft flying into a building. Unlike a bomb this is a fuel fire with momentum: the fireball bursts back out
    // of the entry wound and rolls up the facade, a jet of flame and wreckage is punched out of the far side along the
    // line of flight, pulverised concrete and glass rain down, and the floors it hit go on burning under black smoke.
    planeImpact(p, vel, span, mass, camPos, far) {
      const V = Math.hypot(vel.x, vel.y, vel.z) || 1, dx = vel.x / V, dy = vel.y / V, dz = vel.z / V, f = this.fire, sm = this.smoke, rnd = Math.random;
      const s = clamp(span / 12, 0.8, 3.2), k = clamp(Math.sqrt(mass / 12000), 0.8, 5), y = Math.max(p.y, 2), wx = -dz, wz = dx, half = span * 0.42, q = this.quality || 1, rs = Math.sqrt(s);
      const N = (n) => Math.max(4, Math.round(n * Math.min(1.3, q) * Math.min(1.7, 0.7 + k * 0.25))), ex = far || { x: p.x + dx * 24, y, z: p.z + dz * 24 };
      f.spawn(p.x - dx * 4, y, p.z - dz * 4, 0, 0, 0, 0.13, 18 * s, 42 * s, 1, 1, 1, 1, 0, 0, 2.6, 2);
      for (let i = 0; i < N(66); i++) { // fuel fireball blowing back out of the hole and climbing the wall
        const o = (rnd() - 0.5) * 2 * half, back = (12 + rnd() * 46) * rs;
        this.boil(p.x + wx * o - dx * 3, y + (rnd() - 0.5) * 5, p.z + wz * o - dz * 3, -dx * back + (rnd() - 0.5) * 24, 2 + rnd() * 24, -dz * back + (rnd() - 0.5) * 24, 3.5 + rnd() * 5, 4 * s, (12 + rnd() * 15) * s, 0.82 + rnd() * 0.5, 0.75 + rnd() * 0.9, 0.17 + rnd() * 0.1, 0.95, 1.5, -2.6);
      }
      for (let i = 0; i < N(34); i++) { // the same fuel punched through and bursting out of the far side
        const sp = V * (0.1 + rnd() * 0.42), o = (rnd() - 0.5) * 1.4 * half;
        this.boil(ex.x + wx * o, ex.y + (rnd() - 0.5) * 5, ex.z + wz * o, dx * sp + (rnd() - 0.5) * 30, dy * sp + 3 + rnd() * 16, dz * sp + (rnd() - 0.5) * 30, 3.5 + rnd() * 4.5, 4 * s, (12 + rnd() * 15) * s, 0.82 + rnd() * 0.5, 0.8 + rnd() * 0.9, 0.17 + rnd() * 0.1, 0.93, 1.7, -2);
      }
      for (let i = 0; i < N(20); i++) { // thick black fuel smoke boiling up the face
        const o = (rnd() - 0.5) * 2 * half; this.boil(p.x + wx * o - dx * 5, y + rnd() * 8, p.z + wz * o - dz * 5, -dx * rnd() * 10 + (rnd() - 0.5) * 8, 9 + rnd() * 13, -dz * rnd() * 10 + (rnd() - 0.5) * 8, 10 + rnd() * 9, 8 * s, 40 * s, 0.7, 1.1, 0.15 + rnd() * 0.09, 0.9, 0.45, -0.8);
      }
      for (let i = 0; i < N(26); i++) { // pulverised concrete and plaster: a pale cloud thrown out and sinking
        const a = rnd() * 6.283, sp = 10 + rnd() * 30, g = 0.68 + rnd() * 0.16; sm.spawn(p.x - dx * 4, y + (rnd() - 0.5) * 6, p.z - dz * 4, Math.cos(a) * sp - dx * 14, (rnd() - 0.5) * 14, Math.sin(a) * sp - dz * 14, 6 + rnd() * 6, 7 * s, 40 * s, g, g * 0.97, g * 0.92, 0.6, 1.1, 1.3);
      }
      for (let i = 0; i < N(14); i++) { const a = rnd() * 6.283, sp = 8 + rnd() * 26, fr = i % 2, fw = fr ? V * (0.15 + rnd() * 0.35) : -V * 0.05 - rnd() * 16; this.streak(fr ? ex : p, [Math.cos(a) * sp + dx * fw, 4 + rnd() * 30, Math.sin(a) * sp + dz * fw], (1 + rnd() * 1.4) * rs, 1.8 + rnd() * 2.4, 1.15, 0.1); }
      for (let i = 0; i < N(80); i++) { const a = rnd() * 6.283, sp = 12 + rnd() * 60, fw = i % 2 ? V * rnd() * 0.4 : -20 * rnd(), c = i % 2 ? ex : p; f.spawn(c.x, y, c.z, Math.cos(a) * sp + dx * fw, 4 + rnd() * 45, Math.sin(a) * sp + dz * fw, 1.2 + rnd() * 2.6, 0.6 + rnd() * 0.6, 0.3, 1, 0.6, 0.22, 1, 0.5, 14); }
      for (let i = 0; i < Math.round(12 + 5 * s); i++) this.chunks.spawn(p.x + wx * (rnd() - 0.5) * 2 * half - dx * 3, y + (rnd() - 0.5) * 4, p.z + wz * (rnd() - 0.5) * 2 * half - dz * 3, -dx * rnd() * 14 + (rnd() - 0.5) * 9, rnd() * 7, -dz * rnd() * 14 + (rnd() - 0.5) * 9, (0.6 + rnd() * 1.6) * rs);
      for (let i = 0; i < Math.round(10 + 5 * s); i++) { const sp = V * (0.1 + rnd() * 0.35); this.chunks.spawn(ex.x + dx * 2, ex.y, ex.z + dz * 2, dx * sp + (rnd() - 0.5) * 18, dy * sp + rnd() * 14, dz * sp + (rnd() - 0.5) * 18, (0.5 + rnd() * 1.2) * rs); }
      // the fire that stays: the floors that were hit, fed by the fuel, with flames licking out along the wing line
      const E = (x, yy, z, size, life, fire) => this.addEmitter({ x, y: yy, z, size, life, fire, vx: -dx * 3, vz: -dz * 3 });
      E(p.x - dx * 2, y, p.z - dz * 2, 6 + 3.4 * s, 150, 110); E(p.x + wx * half * 0.6 - dx * 2, y + 2, p.z + wz * half * 0.6 - dz * 2, 4 + 2 * s, 110, 75); E(p.x - wx * half * 0.6 - dx * 2, y - 2, p.z - wz * half * 0.6 - dz * 2, 4 + 2 * s, 110, 75);
      this.addEmitter({ x: ex.x + dx * 2, y: ex.y + 1, z: ex.z + dz * 2, size: 5 + 2.6 * s, life: 120, fire: 85, vx: dx * 3, vz: dz * 3 });
      if (y > 14) this.addEmitter({ x: p.x - dx * 12, y: 2, z: p.z - dz * 12, size: 4 + 2 * s, life: 70, fire: 40 }); // burning wreckage in the street below
      this.shock(p, 300, 1.2); this.light({ x: p.x - dx * 14, y: y - 10, z: p.z - dz * 14 }, 2400 * Math.min(s * s, 3), 1.5);
      const d = camPos ? camPos.distanceTo(p) : 500;
      this.shake = Math.max(this.shake, clamp(s * k * 90 / (d + 30), 0.3, 1.6)); this.flash = Math.max(this.flash, clamp(40 * s / (d + 40), 0, 0.4));
    }

    // throw n chunks outward from a point
    debris(x, y, z, n, speed, size) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, sp = speed * (0.3 + Math.random());
        this.chunks.spawn(x, Math.max(y, 1), z, Math.cos(a) * sp, speed * (Math.random() * 1.1 - 0.15), Math.sin(a) * sp, size);
      }
    }
    // a pancaking building hits the ground: dust rolls outward along the streets
    collapseEnd(b) {
      const n = Math.round(clamp(12 + b.top * 0.2, 12, 54) * clamp(this.quality || 1, 0.4, 1.2)), sp = 14 + Math.sqrt(b.top) * 2.9, sz = 12 + b.hw * 0.6;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + Math.random() * 0.3, g = 0.5 + Math.random() * 0.14;
        this.smoke.spawn(b.x + Math.cos(a) * b.hw, 3 + Math.random() * 8, b.z + Math.sin(a) * b.hd, Math.cos(a) * sp, 2 + Math.random() * 4, Math.sin(a) * sp, 11 + Math.random() * 11, sz, sz * 3.6, g + 0.1, g * 0.96 + 0.1, g * 0.9 + 0.09, 0.8, 0.5, -0.25);
      }
      this.debris(b.x, 4, b.z, Math.round(clamp(b.top * 0.06, 3, 14)), 10 + Math.sqrt(b.top), clamp(b.hw * 0.1, 1, 3));
      const d = this.camPos.distanceTo(_tv.set(b.x, 0, b.z));
      this.shake = Math.max(this.shake, clamp(b.top * 0.9 / (d + 60), 0, 0.8));
      if (b.top > 50 && G.audio) G.audio.explosion(d, clamp(b.top / 220, 0.3, 1.3), _tv, 'rock');
    }
    // a toppled tower slams down along (dx,dz)
    toppleImpact(px, pz, dx, dz, len, wid) {
      for (let s = 0; s < len; s += 16) {
        const x = px + dx * s, z = pz + dz * s, g = 0.48 + Math.random() * 0.16;
        for (let k = -1; k <= 1; k += 2) this.smoke.spawn(x, 4, z, -dz * k * 20 + dx * 5, 4 + Math.random() * 6, dx * k * 20 + dz * 5, 9 + Math.random() * 7, 16 + wid * 0.5, 60 + wid * 1.5, g, g * 0.95, g * 0.86, 0.62, 0.6, -0.2);
        if (s % 32 === 0) this.debris(x, 5, z, 4, 16, clamp(wid * 0.1, 1.2, 3.5));
      }
      const d = this.camPos.distanceTo(_tv.set(px + dx * len * 0.5, 0, pz + dz * len * 0.5));
      this.shake = Math.max(this.shake, clamp(len * 2.2 / (d + 60), 0, 1.4));
      if (G.audio) G.audio.explosion(d, clamp(len / 150, 0.6, 1.8), _tv, 'rock');
    }
    // anti-aircraft shell burst
    flak(p) {
      const r = Math.random; this.fire.spawn(p.x, p.y, p.z, 0, 0, 0, 0.12, 10, 24, 1, 1, 1, 1, 0, 0, 2.4, 3);
      for (let i = 0; i < 11; i++) this.boil(p.x, p.y, p.z, (r() - 0.5) * 60, (r() - 0.5) * 60, (r() - 0.5) * 60, 5 + r() * 4, 4, 22 + r() * 10, 1.3, 5, 0.1, 0.85, 2.6, 0);
      for (let i = 0; i < 14; i++) this.fire.spawn(p.x, p.y, p.z, (r() - 0.5) * 160, (r() - 0.5) * 160, (r() - 0.5) * 160, 0.4 + r() * 0.5, 0.6, 0.3, 1, 0.7, 0.3, 1, 1, 10);
    }
    collapseStart(b) {
      const r = Math.random; // floors letting go: dust jets out of the windows all the way up
      for (let i = 0; i < 26; i++) { const a = r() * 6.283, g = 0.6 + r() * 0.14, c = Math.cos(a), sn = Math.sin(a), hh = i < 12 ? 3 : r() * b.top * 0.8; this.smoke.spawn(b.x + c * b.hw, hh, b.z + sn * b.hd, c * 24, 1 + r() * 3, sn * 24, 6 + r() * 5, 6, 20 + b.hw * 1.1, g, g * 0.97, g * 0.91, 0.75, 1.3, 0.4); }
    }
    collapseDust(b, k) {
      const r = Math.random, top = b.top * (1 - k * k), n = Math.round(3 * clamp(this.quality || 1, 0.4, 1.3));
      for (let i = 0; i < n; i++) { const a = r() * 6.283, g = 0.55 + r() * 0.16, c = Math.cos(a), sn = Math.sin(a), sp = 9 + r() * 14 * (0.4 + k); // boiling out at the foot, thinner higher up
        this.smoke.spawn(b.x + c * b.hw * 1.1, i ? r() * Math.min(top, 26) : r() * top, b.z + sn * b.hd * 1.1, c * sp, 4 + r() * 9, sn * sp, 7 + r() * 7, 9 + b.hw * 0.2, 26 + b.hw * 1.2, g, g * 0.96, g * 0.89, 0.8, 0.7, -0.35); }
      if (r() < 0.4) this.boil(b.x + (r() - 0.5) * b.hw * 2, r() * Math.min(top, 60), b.z + b.hd * (r() < 0.5 ? 1 : -1), 0, 5, 0, 2.5, 3, 14, 1.1, 1.2, 0.1, 0.8, 0.5, -1);
    }

    update(dt, camPos) {
      const w = this.wind; if (camPos) this.camPos.copy(camPos);
      const budget = (this.emitters.length > 40 ? 0.5 : 1) * (this.quality || 1);
      for (let i = this.emitters.length - 1; i >= 0; i--) {
        const e = this.emitters[i]; e.t += dt;
        if (e.t > e.life) { this.emitters.splice(i, 1); continue; }
        const fade = 1 - e.t / e.life;
        const far = camPos ? Math.hypot(camPos.x - e.x, camPos.z - e.z) > 9000 : false, burning = e.t < e.fire, R = Math.random, s = e.size, ox = e.vx || 0, oz = e.vz || 0;
        e.acc += dt * (far ? 1.4 : 6) * budget;
        while (e.acc > 1) { // one puff in three carries the smoke; the others are flame that cools into it
          e.acc--; const fl = burning && R() < 0.62, h = Math.min(1, fade * 3);
          if (fl) this.boil(e.x + (R() - 0.5) * s * 1.1, e.y + R() * s * 0.2, e.z + (R() - 0.5) * s * 1.1, ox + w.x * 0.3 + (R() - 0.5) * 2, 5 + R() * 5 + s * 0.35, oz + w.z * 0.3 + (R() - 0.5) * 2, 1.6 + R() * 1.4, s * 0.55, s * 1.5, 1.25 + R() * 0.35, 1.5, 0.08, 0.85 * h, 0.3, -1.5);
          else { const g = 0.17 + R() * 0.12; this.boil(e.x + (R() - 0.5) * s, e.y + s * 0.4 + R() * 3, e.z + (R() - 0.5) * s, ox + w.x + (R() - 0.5) * 3, 8 + R() * 6, oz + w.z + (R() - 0.5) * 3, 10 + R() * 8, s * 0.8, s * 5.4, burning ? 0.5 : 0, 2.2, g, 0.7 * h, 0.06, 0); }
        }
      }
      for (let i = this.streaks.length - 1; i >= 0; i--) {
        const k = this.streaks[i]; k.t += dt; if (k.t > k.life || k.y < FLOOR) { this.streaks.splice(i, 1); continue; }
        const d = Math.exp(-0.35 * dt); k.vx *= d; k.vz *= d; k.vy = k.vy * d - 11 * dt; const n = Math.max(1, Math.min(4, Math.round(Math.hypot(k.vx, k.vy, k.vz) * dt / (k.s * 0.9)))), f = 1 - k.t / k.life;
        for (let j = 0; j < n; j++) { const u = j / n * dt; this.boil(k.x + k.vx * u, k.y + k.vy * u, k.z + k.vz * u, k.vx * 0.06, k.vy * 0.06 + 0.6, k.vz * 0.06, 1.1 + Math.random() * 1.5, k.s * (0.5 + 0.5 * f), k.s * (1.6 + 1.6 * f), k.h * f, 3, k.g, 0.8 * (0.35 + 0.65 * f), 0.8, 0); }
        k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
      }
      for (let i = this.shocks.length - 1; i >= 0; i--) { const k = this.shocks[i]; k.r += k.v * dt; k.k = k.k0 * (1 - k.r / k.max); if (k.r >= k.max) this.shocks.splice(i, 1); }
      this.lights.forEach((l) => { if (l.userData.t > 0) { l.userData.t -= dt; l.intensity = l.userData.i * Math.max(0, l.userData.t / l.userData.d); } else l.intensity = 0; });
      if (this.pendingShake) { this.pendingShake.t -= dt; if (this.pendingShake.t <= 0) { this.shake = Math.max(this.shake, this.pendingShake.a); this.pendingShake = null; } }
      this.shake *= Math.exp(-2.2 * dt); this.flash *= Math.exp(-1.7 * dt);
      if (this.pulse) { this.flash *= Math.exp(-9 * dt); if ((this.pulse.t -= dt) <= 0) { this.flash = Math.max(this.flash, this.pulse.a); this.pulse = null; } }
      this.nukes.update(dt); this.impacts.update(dt); this.spray.update(dt); this.low.update(dt); this.low.pool.update(dt); this.smoke.update(dt); this.mush.update(dt); this.fire.update(dt); this.chunks.update(dt); this.glass.update(dt, this.px); if (G.game.world) this.wreck.update(dt, G.game.world, this);
      if ((this.clT -= dt) <= 0) { this.clT = 1.5; this._sortClouds(this.camPos); }
    }
  }
  G.FX = FX;
})();
