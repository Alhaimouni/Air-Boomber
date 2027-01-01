// What an aircraft does to the sea and the land when it flies close above them. The air that holds it up is thrown down, strikes the surface and runs out to both sides:
//  - water: the sea is pressed flat and roughened in a strip along the way it came, two lines of white water tear off beside the wings and spread apart, small waves run out
//    from them and spray is lifted and blown away. The strip (one ribbon mesh) keeps its place on the sea while the aircraft flies on, and turns to lace and is gone in a quarter of a minute
//  - dry land: sand comes up in two rolls that grow together into a long wall of dust and drift off with the wind. Fields and grass give little, rock some, streets next to nothing, and wet ground hardly any
//  - grass bends away from the air (uniforms used by the grass in js/flora.js)
//  - a helicopter that hovers lays rings of small waves round itself (one disc mesh) and blows the spray outwards
// The lower, the heavier and the faster, the more. The puffs are of the same kind as those of a bomb strike (js/impact.js) but live in a pool of their own, so a long low flight never eats up an explosion.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, smooth = G.smoothstep, rnd = Math.random, N = 150, COLS = 6, LIFE = 15, _v = new V3();
  const NZ = `float sh(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }`;
  const SPREAD = (b, t) => b * (0.34 + 0.55 * (1 - Math.exp(-t * 0.5))) + 0.9 * t; // how far out the lines of white water are after t seconds. The same in the shader

  // the grass: place and heading of the aircraft | strength, half the width, metres it stays bent behind, 1 for a rotor
  G.gustU = { uGa: { value: new T.Vector4() }, uGb: { value: new T.Vector4(0, 1, 1, 0) } };
  G.GUST = `uniform vec4 uGa; uniform vec4 uGb;
    vec3 gustAt(vec2 p, float time){ // xy: which way the blades are pushed, z: how hard
      if (uGb.x < 0.01) return vec3(0.0); vec2 q = p - uGa.xy; float r = length(q), shake = 0.62 + 0.38 * sin(time * 23.0 + p.x * 1.9 + p.y * 1.3) * sin(time * 13.0 - p.x * 0.7 + p.y * 2.3);
      if (uGb.w > 0.5) { float k = uGb.x * smoothstep(0.05, 0.5, r / uGb.y) * smoothstep(2.6, 0.8, r / uGb.y); return vec3(q / max(r, 0.1), k * shake); }
      float al = dot(q, uGa.zw); vec2 l = q - uGa.zw * al; float w = length(l), e = uGb.y * (1.0 + max(-al, 0.0) / uGb.z * 0.6), k = uGb.x * smoothstep(e * 1.5, e * 0.4, w) * smoothstep(uGb.y * 0.8, -uGb.y * 0.3, al) * exp(min(al, 0.0) / uGb.z);
      return vec3(normalize(l / max(w, 0.1) * smoothstep(0.0, e * 0.3, w) - uGa.zw * 0.55), k * shake); }`;

  const wet = (m, key, U, vs, fs) => { // both meshes lie on the sea and are lit as the sea is
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vs[0]).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);').replace('#include <begin_vertex>', vs[1]);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NZ}\nfloat gW; vec2 gTl;\n` + fs[0]).replace('#include <color_fragment>', fs[1])
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-gTl.x, 1.0, -gTl.y)), 0.0)).xyz);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.30, 0.95, gW);');
    }; G.sunShadow(m); m.customProgramCacheKey = () => key; return m;
  };
  const sheet = (g, m, scene) => { const q = new T.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.visible = false; q.receiveShadow = true; q.renderOrder = 0.95; scene.add(q); return q; };
  const MAT = () => { const m = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.9, metalness: 0 }); return m; };

  // ---------- the strip on the water
  function ribbon(scene) {
    const g = new T.BufferGeometry(), I = [], W = COLS + 1; for (let i = 0; i < N - 1; i++) for (let j = 0; j < COLS; j++) { const a = i * W + j, b = a + W; I.push(a, a + 1, b, a + 1, b + 1, b); } // seen from above
    ['position', 'rA', 'rB'].forEach((k, i) => { const a = new T.BufferAttribute(new Float32Array(N * W * [3, 4, 4][i]), [3, 4, 4][i]); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); }); g.setIndex(I); const U = { uS: { value: new T.Vector2(0, 10) } }; // uS: how far the front of the strip has come, metres until it is fully there. rA: metres across, metres along, seconds since, strength; rB: way it flew, wing span, jet
    const m = wet(MAT(), 'lowfly', U, ['attribute vec4 rA; attribute vec4 rB; varying vec4 vA; varying vec4 vB;', 'vec3 transformed = position; vA = rA; vB = rB;'], ['varying vec4 vA; varying vec4 vB; uniform vec2 uS;', `{
      float u = vA.x, au = abs(u), t = max(vA.z, 0.0), k = vA.w * smoothstep(0.0, uS.y, uS.x - vA.y), b = vB.z, z = clamp(b / 12.0, 0.7, 3.5), px = max(fwidth(vA.x), fwidth(vA.y)); vec2 p = vec2(vA.y, u), q = p / z, tn = normalize(vB.xy), sd = vec2(-tn.y, tn.x);
      float big = sn(q * 0.11 + 7.0), mid = mix(sn(q * 0.34 - 3.0), 0.5, smoothstep(2.0, 6.0, px / z)), sm = mix(sn(q * vec2(0.95, 0.80) + 11.0), 0.5, smoothstep(0.8, 2.4, px / z)), fin = mix(sn(p * 2.3) * 0.6 + sn(p * 5.1) * 0.4, 0.5, smoothstep(0.25, 1.0, px));
      float comb = mix(sn(vec2(q.x * 0.8 + big * 5.0 + q.y * 0.35 * sign(u), q.y * 0.30 + mid * 1.5)), 0.5, smoothstep(0.6, 1.8, px / z)), web = 1.0 - abs(mid * 2.0 - 1.0), web2 = 1.0 - abs(sm * 2.0 - 1.0); // comb: water drawn out sideways by the air
      float c = b * (0.34 + 0.55 * (1.0 - exp(-t * 0.5))) + 0.9 * t, w = (0.9 + 0.55 * t) * z, a1 = au + ((big - 0.5) * 4.6 + (mid - 0.5) * 2.4) * z * min(1.0, 0.45 + t * 0.4), thick = 0.25 + 1.1 * smoothstep(0.25, 0.75, sn(q * vec2(0.07, 0.10) + 23.0 + sign(u) * 9.0) * 0.6 + big * 0.4);
      float line = thick * exp(-pow((a1 - c) / (w * (a1 > c ? 0.7 : 1.7)), 2.0)), fill = smoothstep(c + w * 1.4, c * 0.55, a1), jet = vB.w * exp(-pow(u / ((1.1 + 1.3 * t) * z), 2.0));
      float old = clamp(t / 9.0, 0.0, 1.0), lace = comb * 0.30 * (1.0 - old) + mid * 0.22 + sm * 0.26 + web * web2 * (0.10 + 0.45 * old) + fin * 0.22, body = (line * 0.95 + jet * 0.95 + fill * 0.36) * k;
      float foam = clamp(body, 0.0, 1.0) * smoothstep(0.62 - 0.42 * body + old * 0.16, 0.92 - 0.34 * body + old * 0.10, lace + 0.05) * exp(-t / 5.0) * (0.55 + 0.45 * smoothstep(0.35, 0.65, sm));
      // waves running out on both sides, and the roughened skin of the water between the lines
      float lam = (1.5 + 0.35 * t) * z, x = a1 - c - lam, pack = exp(-pow((x - lam * 0.8) / (lam * (1.5 + 0.22 * t)), 2.0)) * k * exp(-t * 0.16) * smoothstep(0.0, 0.25, t), ph = x * 6.2832 / lam - t * 2.2; pack *= 1.0 - smoothstep(0.15, 0.5, px / lam);
      float rough = fill * k * exp(-t / 7.0); vec2 chop = vec2(sn(p * 1.1 + 4.0) - sn(p * 1.1 + vec2(4.6, 4.0)), comb - 0.5 + (sm - 0.5)) * rough * 0.30;
      gTl = sd * (sign(u) * cos(ph) * pack * 0.46 + chop.y) + tn * chop.x; gW = clamp(foam, 0.0, 1.0);
      float veil = rough * (0.20 + 0.26 * comb), wavy = pack * (0.30 + 0.34 * sin(ph)), a = 1.0 - (1.0 - gW * 0.95) * (1.0 - veil) * (1.0 - wavy); a *= smoothstep(0.0, 1.5 * z, (c + w * 2.0 + lam * 4.0) - au); if (a < 0.006) discard;
      vec3 wc = mix(vec3(0.010, 0.040, 0.060), vec3(0.070, 0.190, 0.215), veil / max(veil + wavy, 1e-3) * 0.75); diffuseColor = vec4(mix(wc, vec3(0.83, 0.89, 0.91) * (0.74 + 0.32 * fin), gW), a); }`]);
    const q = sheet(g, m, scene); q.userData.U = U; return q;
  }
  // ---------- the rings round a rotor
  function disc(scene) {
    const g = new T.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); const U = { uC: { value: new T.Vector4() }, uK: { value: new T.Vector3() } }; // uC: middle, radius of the rotor, half the size of the sheet; uK: strength, seconds, how it drifts
    const m = wet(MAT(), 'rotorwash', U, ['uniform vec4 uC; varying vec2 vQr;', `vQr = position.xz * uC.w; vec3 transformed = vec3(uC.x + vQr.x, ${(G.SEA + 0.13).toFixed(2)}, uC.y + vQr.y);`], ['varying vec2 vQr; uniform vec4 uC; uniform vec3 uK;', `{
      float R = uC.z, r = length(vQr), x = r / R, k = uK.x, t = uK.y, px = max(fwidth(vQr.x), fwidth(vQr.y)); vec2 d = vQr / max(r, 0.05), wp = vQr + uC.xy - floor(uC.xy / 512.0) * 512.0;
      float n1 = sn(wp * 0.35), n2 = sn(wp * 0.9 + 9.0), fin = mix(sn(wp * 2.6) * 0.6 + sn(wp * 5.3) * 0.4, 0.5, smoothstep(0.25, 1.0, px));
      float ray = sn(d * 9.0 + (r * 0.20 - t * 2.1)) * 0.5 + sn(d * 21.0 - (r * 0.34 - t * 4.0)) * 0.5; // gusts running outwards
      float ring = smoothstep(0.25, 0.75, x) * smoothstep(3.1, 1.1, x), ph1 = r * 3.1 - t * 15.0 + n1 * 3.5, ph2 = r * 1.35 - t * 9.0 + n1 * 5.0, near = 1.0 - smoothstep(0.35, 1.1, px);
      float amp = ring * k * (0.45 + 0.9 * ray); gTl = d * (cos(ph1) * 0.18 * near + cos(ph2) * 0.16) * amp + (vec2(n2, sn(wp.yx * 0.9 - 5.0)) - 0.5) * ring * k * 0.32;
      float edge = smoothstep(0.55, 0.95, x) * smoothstep(2.1, 1.0, x), foam = edge * k * smoothstep(0.50, 0.86, ray * 0.55 + fin * 0.28 + n2 * 0.22 + 0.10 * k + 0.04 * sin(ph2)); gW = clamp(foam, 0.0, 1.0) * 0.85;
      float veil = ring * k * (0.16 + 0.26 * ray), dip = smoothstep(0.9, 0.2, x) * k * 0.22, a = 1.0 - (1.0 - gW) * (1.0 - veil) * (1.0 - dip) * (1.0 - amp * 0.25 * (0.5 + 0.5 * sin(ph2))); if (a < 0.006) discard;
      diffuseColor = vec4(mix(mix(vec3(0.010, 0.045, 0.065), vec3(0.080, 0.205, 0.225), veil / max(veil + dip, 1e-3)), vec3(0.83, 0.89, 0.91) * (0.74 + 0.32 * fin), gW), a); }`]);
    const q = sheet(g, m, scene); q.userData.U = U; return q;
  }

  const WATER = [0.90, 0.935, 0.955], GREY = [0.62, 0.61, 0.58];
  class LowFly {
    constructor(fx, scene, pool) {
      this.fx = fx; this.pool = pool; this.strip = ribbon(scene); this.disc = disc(scene); this.path = []; this.way = 0; this.at = new V3(); this.gT = 0; this.g = null; this.k = 0; this.j = 0; this.acc = [0, 0, 0]; this.t = 0; this.span = 12; this.head = null; this.rotor = 0;
    }
    stat() { return { k: +this.k.toFixed(2), jet: +this.j.toFixed(2), puffs: this.pool.alive, path: this.path.length, kind: this.g && this.g.kind }; }
    clear() { this.path.length = 0; this.head = null; this.k = this.j = this.rotor = 0; this.g = null; }
    // one frame of the player's flight, once the model stands where it will be drawn
    frame(f, s, m, dt, wx) {
      const b = s.span, W = G.game.world, V = f.V, x = f.pos.x, z = f.pos.z; if (!(dt > 0)) return; if (s.rocket || s.space || f.crashed) { this.k = this.j = this.rotor = 0; this.head = null; G.gustU.uGb.value.x = 0; return; }
      if (this.at.distanceTo(f.pos) > V * dt * 3 + 40) this.clear(); const px = this.at.x, pz = this.at.z; this.at.copy(f.pos); this.span = b;
      const h = Math.max(0, f.agl), H = 16 + 2.4 * b, close = s.heli ? 1 - smooth(b * 0.25, b * 1.25, h) : 1 - smooth(H * 0.12, H, h); let k = 0, j = 0, ro = 0;
      if (close > 0.001) { // what lies below is only looked at when it matters
        if ((this.gT -= dt) <= 0 || !this.g) { this.gT = 0.07; const q = this.g = G.groundKind(W, x, z); q.x = x; q.z = z; q.rough = Math.hypot(q.a, q.b) > 0.04; if (s.heli && f.pos.y - s.gearH - f.agl > q.y + 2) { q.kind = 'paved'; q.y = f.pos.y - s.gearH - f.agl; q.a = q.b = 0; q.rough = false; } }
        if (s.heli) { ro = close * f.rpm * f.rpm * (f.onGround ? 0.35 + 0.65 * smooth(0, 0.3, f.throttle) : 1); k = ro * 0.55 * smooth(14, 40, V); ro *= 1 - smooth(10, 30, V); }
        else {
          const lift = clamp(0.55 + 0.45 * (f.nz || 1), 0.3, 1.7), heavy = clamp(Math.pow(s.mass / (b * b * 125), 0.35), 0.75, 1.35); k = close * heavy * (f.onGround ? 0.22 : lift) * smooth(25, 75, V) * (1 + 0.7 * smooth(0.8, 0.98, f.mach));
          j = (0.45 * f.rpm + 0.55 * f.ab) * (1 - smooth(3, 10 + b * 0.55, h)) * (s.civil && b > 30 ? 0.6 : 1) * smooth(4, 40, V + 60 * (f.ab || 0));
        }
      }
      this.k = clamp(k, 0, 1.6); this.j = j; this.rotor = ro; const q = this.g, wetG = q && q.kind === 'water';
      // ---- the strip: a point every few metres, closer when flying slowly
      this.way += Math.hypot(x - px, z - pz); const vx = f.vel.x / Math.max(V, 1), vz = f.vel.z / Math.max(V, 1), l = Math.hypot(vx, vz) || 1, K = wetG ? Math.min(1, this.k) : 0, P = this.path, step = clamp(V * LIFE / (N - 12), 3, 45);
      const n = { x: x + vx / l * s.length * 0.9, z: z + vz / l * s.length * 0.9, tx: vx / l, tz: vz / l, s: this.way + s.length * 0.9, t: this.t, k: K, j: wetG ? clamp(j, 0, 1) : 0, b };
      if (K > 0.01 || (this.head && this.head.k > 0)) { const last = P[P.length - 1]; if (!last || n.s - last.s > step || (K <= 0.01) !== (last.k <= 0.01)) { if (!last || (last.k <= 0.01 && n.s - last.s > step)) P.push(Object.assign({}, n, { k: 0, j: 0 })); P.push(n); while (P.length > N - 1) P.shift(); } this.head = n; this.strip.userData.U.uS.value.set(n.s, s.length * 1.7); } else this.head = null;
      // ---- grass
      { const A = G.gustU.uGa.value, B = G.gustU.uGb.value, gk = wetG ? 0 : s.heli ? Math.max(ro, k) : this.k; A.set(x, z, vx / l, vz / l); B.set(clamp(gk, 0, 1.2), s.heli ? b * 0.5 : b * 0.55 + 2, Math.max(8, V * 0.55), s.heli && V < 25 ? 1 : 0); }
      if (q && (this.k > 0.02 || j > 0.02 || ro > 0.02)) this.throwUp(f, s, m, dt, wx, q);
    }
    puff(x, y, z, vx, vy, vz, life, s0, s1, c, al, drag, grav, g, o) { o.pool = this.pool; this.fx.impacts.puff(x, y, z, vx, vy, vz, life, s0, s1, c, al, drag, grav, g, o); }
    throwUp(f, s, m, dt, wx, g) {
      const q = clamp(this.fx.quality || 1, 0.35, 1.2), V = f.V, b = s.span, z = clamp(b / 12, 0.75, 3.2), W = G.game.world, l = Math.hypot(f.vel.x, f.vel.z) || 1, tx = f.vel.x / l, tz = f.vel.z / l, sx = -tz, sz = tx, rain = wx && wx.view ? clamp(wx.view.rain / 6, 0, 1) : 0, water = g.kind === 'water';
      // where a puff starts: d metres back along the way since the last frame, o metres to the side
      const at = (d, o) => { _v.set(f.pos.x - tx * d + sx * o, 0, f.pos.z - tz * d + sz * o); _v.y = water ? G.SEA : g.kind === 'paved' ? g.y : W.groundHeight(_v.x, _v.z); return _v; };
      if (this.rotor > 0.02) this.rotorWash(f, b, dt, q, g, rain, water);
      const go = V * dt, rate = (i, per, k) => { this.acc[i] += Math.min(go / per, 9) * q * k; const n = Math.floor(this.acc[i]); this.acc[i] -= n; return Math.min(n, 14); }, k = Math.min(1.3, this.k), R = (a, c) => a + rnd() * (c - a), J = this.j;
      if (water) {
        for (let n = rate(0, 0.95 * Math.pow(z, 0.6), smooth(0.04, 0.5, k) * 2); n > 0; n--) { // torn off along both lines
          const e = rnd() < 0.5 ? -1 : 1, p = at(rnd() * go + R(-0.55, 0.35) * s.length, e * b * (rnd() < 0.3 ? R(0.02, 0.3) : R(0.22, 0.55))), o = R(1, 12) * (0.5 + 0.5 * k), fine = rnd() < 0.45;
          if (fine) this.puff(p.x, p.y + 0.3, p.z, sx * e * o * 1.3 + tx * V * 0.05, R(1.5, 5) * k * Math.sqrt(z), sz * e * o * 1.3 + tz * V * 0.05, R(0.7, 1.7), 0.6 * z, R(1.8, 4.2) * z, WATER, R(0.25, 0.5) * Math.min(1, k), 0.9, 6, g, { heat: -0.45, st: 1.5, fin: 22, w0: 0.3 });
          else this.puff(p.x, p.y + 0.4, p.z, sx * e * o, R(1, 4.5) * k * Math.sqrt(z), sz * e * o, R(1.8, 4.6), 2.4 * z, R(8, 18) * z, WATER, R(0.06, 0.15) * Math.min(1, k), 0.9, 0.7, g, { heat: -0.45, fin: 12, w0: 0.5 }); // and the mist that stays
        }
        if (J > 0.05) for (let n = rate(1, 2.2 * z, J); n > 0; n--) { const p = at(rnd() * go + s.length * 0.5, R(-0.09, 0.09) * b); this.puff(p.x, p.y + 0.4, p.z, R(-3, 3) - tx * R(4, 14), R(4, 12) * J, R(-3, 3) - tz * R(4, 14), R(1.4, 2.8), 1.1 * z, R(4, 8) * z, WATER, 0.42, 0.6, 6, g, { heat: -0.45, st: 1.6, fin: 16, w0: 0.28 }); }
        return;
      }
      const much = (g.kind === 'sand' ? 1 : g.kind === 'rock' ? 0.45 + 0.35 * g.snow : g.kind === 'paved' ? 0.06 : 0.16 + 0.8 * g.sand) * (1 - 0.92 * rain * (1 - g.snow)); if (much < 0.02) return;
      const c = g.kind === 'paved' ? GREY : [0, 1, 2].map((i) => { const a = [0.62, 0.565, 0.465][i], d = [0.78, 0.645, 0.475][i], e = [0.92, 0.94, 0.97][i], v = a + (d - a) * clamp(g.sand * 1.4, 0, 1); return v + (e - v) * g.snow; });
      for (let n = rate(0, 0.95 * z, smooth(0.04, 0.5, k) * 2 * (0.3 + 0.7 * much)); n > 0; n--) { // two rolls of dust that grow together
        const e = rnd() < 0.5 ? -1 : 1, p = at(rnd() * go + R(-0.5, 0.45) * s.length, e * b * R(0, 0.5)), o = R(1, 10) * (0.5 + 0.5 * k), t = R(0.9, 1.06), big = rnd() < 0.34;
        this.puff(p.x, p.y + 0.5, p.z, sx * e * o + tx * V * 0.04, (big ? R(2, 11) : R(1, 5)) * k * Math.sqrt(z), sz * e * o + tz * V * 0.04, big ? R(7, 15) : R(1.5, 3.5), (big ? 3.4 : 2.2) * z, (big ? R(18, 36) : R(6, 11)) * z, [c[0] * t, c[1] * t, c[2] * t], (big ? 0.29 : 0.46) * Math.min(1, k) * (0.25 + 0.75 * much), big ? 0.75 : 1, -0.12, g, { hug: 1, fin: 34, w0: 0.24 });
      }
      if (J > 0.05 && g.kind !== 'paved') for (let n = rate(1, 3 * z, J * (0.25 + 0.75 * much)); n > 0; n--) { const p = at(rnd() * go + s.length * 0.5, R(-0.09, 0.09) * b), t = R(0.88, 1.02); this.puff(p.x, p.y + 0.5, p.z, R(-3, 3) - tx * R(4, 16), R(2, 9) * J, R(-3, 3) - tz * R(4, 16), R(5, 11), 1.6 * z, R(9, 18) * z, [c[0] * t, c[1] * t, c[2] * t], 0.4 * (0.25 + 0.75 * much), 0.7, -0.1, g, { hug: 1, fin: 12, w0: 0.3 }); }
    }
    // the air a rotor throws down: a ring running outwards, strongest just before the wheels touch
    rotorWash(f, b, dt, q, g, rain, water) {
      const k = this.rotor, R = b / 2, big = clamp(R / 7, 0.6, 1.3), hard = g.kind === 'paved'; this.acc[2] += dt * k * q * big * (water ? 120 : hard ? 20 : 13 + 62 * Math.max(g.sand, g.snow)) * (water ? 1 : 1 - 0.85 * rain);
      for (let n = 0; this.acc[2] > 1 && n < 20; n++) { this.acc[2]--; const a = rnd() * 6.283, c = Math.cos(a), e = Math.sin(a), r = R * (0.65 + rnd() * 0.55), v = (9 + rnd() * 9) * (0.55 + 0.45 * k), x = f.pos.x + c * r, z = f.pos.z + e * r, y = water || hard ? g.y : G.game.world.groundHeight(x, z), dx = f.vel.x * 0.35, dz = f.vel.z * 0.35;
        if (water && rnd() < 0.55) this.puff(x, y + 0.2, z, c * v * 1.1 + dx, 1 + rnd() * 3.2 * k, e * v * 1.1 + dz, 0.6 + rnd() * 0.8, 0.5 * big, (1.8 + rnd() * 1.8) * big, WATER, 0.42 * k, 1.1, 5, g, { heat: -0.45, st: 1.7, fin: 9, w0: 0.34 }); // drops torn off the small waves
        else if (water) this.puff(x, y + 0.3, z, c * v + dx, 0.8 + rnd() * 2, e * v + dz, 1.4 + rnd() * 1.8, 2.6 * big, (8 + rnd() * 7) * big, WATER, 0.095 * k, 1.1, -0.1, g, { heat: -0.45, fin: 5, w0: 0.52 });
        else { const d = clamp(g.sand * 1.4, 0, 1), m = (i) => hard ? GREY[i] : ([0.60, 0.54, 0.44][i] * (1 - d) + [0.78, 0.645, 0.475][i] * d) * (1 - g.snow) + 0.93 * g.snow; this.puff(x, y + 0.3, z, c * v + dx, 0.7 + rnd() * 2, e * v + dz, 2 + rnd() * (2 + 3 * d), 1.3 * big, (7 + rnd() * 6) * big, [m(0), m(1), m(2)], (hard ? 0.1 : 0.2 + 0.2 * Math.max(d, g.snow)) * k, 0.95, -0.12, g, { hug: 1, fin: 7, w0: 0.32 }); } }
    }
    // every frame, also when nobody flies: what is there ages
    update(dt) {
      this.t += dt; const P = this.path, D = this.disc, now = this.t; while (P.length && now - P[0].t > LIFE) P.shift(); const L = this.head && P.length ? P.concat(this.head) : P, n = L.length; this.strip.visible = n > 1;
      if (G.game.state !== 'fly') { this.head = null; this.rotor = 0; G.gustU.uGb.value.x = 0; }
      if (n > 1) {
        const g = this.strip.geometry, A = g.attributes.position.array, B = g.attributes.rA.array, C = g.attributes.rB.array, W = COLS + 1, y = G.SEA + 0.13;
        for (let i = 0; i < n; i++) {
          const e = L[i], t = now - e.t, z = clamp(e.b / 12, 0.7, 3.5), hw = e.k > 0.01 || (L[i - 1] && L[i - 1].k > 0.01) || (L[i + 1] && L[i + 1].k > 0.01) ? SPREAD(e.b, t) + (1.8 + 1.1 * t) * z + (1.5 + 0.35 * t) * z * 4 : 0, fade = e.k * (1 - smooth(LIFE - 4, LIFE, t)), p0 = L[Math.max(0, i - 1)], p1 = L[Math.min(n - 1, i + 1)]; let tx = p1.x - p0.x, tz = p1.z - p0.z; const l = Math.hypot(tx, tz); if (l > 0.5) { tx /= l; tz /= l; } else { tx = e.tx; tz = e.tz; }
          for (let j = 0; j < W; j++) { const u = (j / COLS * 2 - 1) * hw, o = i * W + j; A[o * 3] = e.x - tz * u; A[o * 3 + 1] = y; A[o * 3 + 2] = e.z + tx * u; B[o * 4] = u; B[o * 4 + 1] = e.s; B[o * 4 + 2] = t; B[o * 4 + 3] = fade; C[o * 4] = tx; C[o * 4 + 1] = tz; C[o * 4 + 2] = e.b; C[o * 4 + 3] = e.j; }
        }
        ['position', 'rA', 'rB'].forEach((k) => { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * W * a.itemSize); a.needsUpdate = true; }); g.setDrawRange(0, (n - 1) * COLS * 6);
      }
      const r = this.g && this.g.kind === 'water' ? this.rotor : 0; this.ring = (this.ring || 0) + (r - (this.ring || 0)) * Math.min(1, dt * 2.5); D.visible = this.ring > 0.015; if (D.visible) { const u = D.userData.U; u.uC.value.set(this.at.x, this.at.z, this.span / 2, this.span * 1.6); u.uK.value.set(Math.min(1, this.ring), now % 600, 0); }
    }
  }
  G.LowFly = LowFly;
})();
