// What a bomb or missile does to the ground it strikes. Water, rock, sand and soil each answer in their own way:
//  - water: hardly any fire. A white crown and a tall column go up, fall back as a curtain of spray, and leave a boiling patch of foam that the waves slowly pull apart
//  - rock: a short hard flash, grey stone dust and splinters thrown off square to the slope, boulders bouncing down and the dust of a slide running after them. Snow higher up
//  - sand: the fire is swallowed by a high curtain of sand, a skirt of dust races out, and a pale cloud hangs in the air and drifts away with the wind
//  - soil: dark earth thrown up round the fireball
// The puffs belong to a pool of their own (fx.spray): each knows the slope it stands on, can be drawn out along its flight (stretch), and ends up going with the wind.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smooth = G.smoothstep, rnd = Math.random, MAXF = 24, LIFE = 95, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // what lies at a place. rock, sand, snow: 0 to 1; a, b: how steeply the ground rises towards x and z
  function ground(w, x, z) {
    const y = w.groundHeight(x, z), g = { kind: 'soil', y, a: 0, b: 0, rock: 0, sand: 0, snow: 0 }; if (w.onDeck(x, z)) { g.kind = 'paved'; return g; }
    const h = w.rawHeight(x, z); if (h < G.SEA + 0.4) { g.kind = 'water'; g.y = G.SEA; return g; } if (w.surfaceAt(x, z) === 'paved') { g.kind = 'paved'; return g; }
    const e = 22, L = G.Lands; g.a = clamp((w.groundHeight(x + e, z) - w.groundHeight(x - e, z)) / (2 * e), -1.6, 1.6); g.b = clamp((w.groundHeight(x, z + e) - w.groundHeight(x, z - e)) / (2 * e), -1.6, 1.6);
    let cold = 0; if (Math.max(Math.abs(x), Math.abs(z)) < 96000) g.sand = clamp(w.desertAt(x, z), 0, 1); else { const n = L.coverN, i = clamp((x + L.FH) / L.FS * n | 0, 0, n - 1), j = clamp((z + L.FH) / L.FS * n | 0, 0, n - 1), k = (j * n + i) * 4; cold = L.cover[k + 1] / 255; g.sand = L.cover[k + 2] / 255; }
    const lean = Math.hypot(g.a, g.b); g.rock = Math.max(smooth(0.24, 0.5, lean), smooth(650, 1100, h)); g.snow = smooth(1350, 1700, h + cold * 1500) * (1 - g.sand); if (h < -2.5) g.sand = 1; // the beach
    g.kind = g.rock > 0.5 || g.snow > 0.5 ? 'rock' : g.sand > 0.5 ? 'sand' : 'soil'; return g;
  }

  // ---------- foam on the water: one flat sheet for each strike, all drawn together
  const NZ = `float sh(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }`;
  class Foam {
    constructor(scene) {
      const g = new T.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); this.info = new T.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4); this.info.setUsage(T.DynamicDrawUsage); g.setAttribute('foam', this.info); // foam: age, seed, radius it spreads to, strength
      const m = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.85, metalness: 0 });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 foam; varying vec4 vF; varying vec2 vQf;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvF = foam; { float S = length(instanceMatrix[0].xyz); vQf = position.xz * S; vec3 e = (instanceMatrix * vec4(position, 1.0)).xyz - cameraPosition; transformed -= normalize(e) * min(1.5 + S * 0.02, length(e) * 0.01) / S; }`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vF; varying vec2 vQf; float gWhite; vec2 gTilt;\n${NZ}`)
          .replace('#include <color_fragment>', `{ float t = vF.x, R = vF.z, r = length(vQf), old = t / ${LIFE.toFixed(1)}; vec2 sd = vec2(vF.y * 91.7, vF.y * 47.3), d = vQf / max(r, 0.01), w = vec2(sn(vQf * 0.05 + sd), sn(vQf.yx * 0.05 - sd)) - 0.5; vec2 q = vQf + w * R * 0.30;
            float rf = R * (0.28 + 0.72 * (1.0 - exp(-t * 0.42))) * (1.0 + old * 0.35), rr = length(q) / rf, big = sn(q * 0.085 + sd), mid = sn(q * 0.24 - sd + w * 2.0), fine = sn(q * 0.8 + sd) * 0.6 + sn(q * 2.1 - sd) * 0.4, ray = sn(vec2(atan(q.y, q.x) * 5.0 + sd.x, rr * 1.4));
            float body = smoothstep(1.15, 0.15, rr + (big - 0.5) * 0.9 + (ray - 0.5) * 0.22 + (mid - 0.5) * 0.35);
            float web = 1.0 - abs(mid * 2.0 - 1.0), web2 = 1.0 - abs(sn(q * 0.11 + sd * 2.0) * 2.0 - 1.0), px = max(fwidth(vQf.x), fwidth(vQf.y)); fine = mix(fine, 0.5, smoothstep(0.5, 2.0, px)); web = mix(web, 0.5, smoothstep(1.2, 4.0, px)); float patch0 = sn(q * 0.06 + sd * 3.0) * 0.5 + mid * 0.3 + sn(q * vec2(0.34, 0.5) + sd) * 0.2, lace = patch0 * 0.72 + web * web2 * 0.28 + (fine - 0.5) * 0.3; // once the boiling stops, foam gathers in strings between the clear cells
            float white = body * mix(smoothstep(0.02, 0.5, body * 1.1 + fine * 0.4 - 0.25), smoothstep(0.36 + old * 0.34, 0.74 + old * 0.3, lace) * 0.8, smoothstep(3.0, 16.0, t)) * smoothstep(1.0, 0.55, old) * vF.w;
            // waves running out from the strike, broken where the swell crosses them
            float rw = 6.0 + t * 11.5, x = r - rw + (big - 0.5) * 16.0, pack = exp(-x * x / (400.0 + 90.0 * t)) * smoothstep(0.5, 2.5, t) * exp(-t * 0.11) * smoothstep(R * 1.95, R * 1.4, r), ph = sin(x * 0.30), crest = pack * smoothstep(0.3, 1.0, ph) * smoothstep(0.45, 0.85, mid * 0.5 + fine * 0.55) * vF.w; gTilt = d * cos(x * 0.30) * pack * 0.45;
            float milk = smoothstep(1.25, 0.2, rr + (big - 0.5) * 0.5) * exp(-t * 0.035) * smoothstep(0.0, 1.0, t) * 0.62 * vF.w; /* water full of fine bubbles: pale green-blue */
            gWhite = clamp(max(white, crest * 0.4), 0.0, 1.0); float wavy = pack * 0.35 * (0.5 + 0.5 * ph), a = 1.0 - (1.0 - gWhite * 0.95) * (1.0 - milk) * (1.0 - wavy); if (a < 0.01) discard;
            vec3 c = mix(vec3(0.012, 0.05, 0.075), vec3(0.10, 0.27, 0.29), milk / max(milk + wavy, 1e-3)); diffuseColor = vec4(mix(c, vec3(0.82, 0.88, 0.90) * (0.72 + 0.35 * fine), gWhite), a * smoothstep(1.0, 0.94, max(abs(vQf.x), abs(vQf.y)) / (R * 2.0))); }`)
          .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-gTilt.x, 1.0, -gTilt.y)), 0.0)).xyz);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.3, 0.9, gWhite);');
      };
      G.sunShadow(m); m.customProgramCacheKey = () => 'foam'; const q = this.mesh = new T.InstancedMesh(g, m, MAXF); q.frustumCulled = false; q.matrixAutoUpdate = false; q.visible = false; q.count = 0; q.receiveShadow = true; q.renderOrder = 1; scene.add(q); this.list = []; this.M = new T.Matrix4();
    }
    add(x, z, R, k) { this.list.push({ x, z, R, t: 0, sd: rnd(), k: k || 1 }); if (this.list.length > MAXF) this.list.shift(); }
    update(dt) {
      const L = this.list, q = this.mesh, A = this.info.array; for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += dt) > LIFE) L.splice(i, 1); q.visible = L.length > 0; if (!L.length) return;
      q.count = L.length; L.forEach((f, i) => { const S = f.R * 2; this.M.makeScale(S, S, S); this.M.setPosition(f.x, G.SEA + 0.15, f.z); q.setMatrixAt(i, this.M); A[i * 4] = f.t; A[i * 4 + 1] = f.sd; A[i * 4 + 2] = f.R; A[i * 4 + 3] = f.k; }); q.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true;
    }
  }

  class Impacts {
    constructor(fx, scene) { this.fx = fx; this.foam = new Foam(scene); this.live = []; }
    // one puff: c colour, o: st how far it is drawn out along its flight, g the ground below it, hug: follows the land, roll: runs downhill, heat as in the spawn of a particle
    puff(x, y, z, vx, vy, vz, life, s0, s1, c, al, drag, grav, g, o) {
      const P = o && o.pool || this.fx.spray, i = P.spawn(x, y, z, vx, vy, vz, life, s0, s1, c[0], c[1], c[2], al, drag, grav, o && o.heat || 0, o && o.cool || 0), j = i * 3; P.st[i] = o && o.st || 1; if (P.st[i] > 1) { P.sd[i] += 1; P.rot[i] = 0; P.spin[i] = 0; const l = Math.hypot(vx, vy, vz) || 1; P.up[j] = vx / l; P.up[j + 1] = vy / l; P.up[j + 2] = vz / l; }
      P.pl[j] = g.a; P.pl[j + 1] = g.b; P.pl[j + 2] = g.y - g.a * g.x - g.b * g.z; P.hug[i] = o && o.hug && g.rough ? 1 : 0; P.roll[i] = o && o.roll || 0; P.fin[i] = o && o.fin || 9; P.w0[i] = o && o.w0 || 0.05; if (!(o && o.heat > 0)) P.al[i] = al * 0.06;
    }
    // p: where it struck, R: how far it does damage. Gives back false where the ordinary explosion fits better (streets, decks, walls)
    strike(p, R) {
      const g = ground(G.game.world, p.x, p.z); if (g.kind === 'paved') return false; g.x = p.x; g.z = p.z; g.rough = Math.hypot(g.a, g.b) > 0.04; const s = R / 50, rs = Math.sqrt(s), q = clamp(this.fx.quality || 1, 0.4, 1.4), N = (n) => Math.max(3, Math.round(n * q)), l = Math.hypot(g.a, 1, g.b), I = { p: { x: p.x, y: g.y, z: p.z }, g, s, rs, q, R, t: 0, n: [-g.a / l, 1 / l, -g.b / l], acc: 0 };
      this[g.kind](I, N); this.live.push(I); if (this.live.length > 12) this.live.shift(); return g.kind;
    }
    // a direction at e0 to e1 radians above the ground, leaning the way the ground does
    dir(I, e0, e1, tilt) { const a = rnd() * 6.2832, e = e0 + rnd() * (e1 - e0), c = Math.cos(e), k = tilt === undefined ? 0.8 : tilt; return [Math.cos(a) * c + I.n[0] * k * 0.9, Math.sin(e) + (I.n[0] * Math.cos(a) + I.n[2] * Math.sin(a)) * -c * k, Math.sin(a) * c + I.n[2] * k * 0.9]; }
    // jets of water, sand or stone going up and falling back. H: how high the fastest get
    crown(I, n, e0, e1, H, k0, k1, c, o) {
      const V = Math.sqrt(19.6 * H), p = I.p, s = I.s; for (let i = 0; i < n; i++) { const d = this.dir(I, e0, e1, o.tilt), v = V * (k0 + rnd() * (k1 - k0)), t = 0.86 + rnd() * 0.2, r = (o.r || 0) * s; this.puff(p.x + d[0] * r, p.y + (o.up || 1) * s, p.z + d[2] * r, d[0] * v, d[1] * v, d[2] * v, (o.life || 0) + Math.max(1, d[1] * v / 4.9) * (0.8 + rnd() * 0.35) * (o.fall || 1), o.s0 * s * (0.7 + rnd() * 0.6), o.s1 * s * (0.7 + rnd() * 0.6), [c[0] * t, c[1] * t, c[2] * t], o.al, o.drag || 0.1, 9.81, I.g, { st: (o.st || 2.6) * (0.8 + rnd() * 0.5), fin: o.fin, w0: o.w0, heat: o.heat }); }
    }
    // low dust or spray racing out over the ground
    skirt(I, n, sp, c, al, life, s0, s1, drag, o) {
      const g = I.g, s = I.s; for (let i = 0; i < n; i++) { const a = (i + rnd()) / n * 6.2832, v = sp * I.rs * (0.45 + rnd() * 0.75), x = Math.cos(a), z = Math.sin(a), r = (3 + rnd() * 5) * s, t = 0.9 + rnd() * 0.16, lift = g.a * x + g.b * z; this.puff(I.p.x + x * r, I.p.y + lift * r + s * (1 + rnd() * 3), I.p.z + z * r, x * v, lift * v + 1 + rnd() * 4, z * v, life * (0.7 + rnd() * 0.7), s0 * s, s1 * s * (0.7 + rnd() * 0.6), [c[0] * t, c[1] * t, c[2] * t], al, drag, o && o.grav || 0, g, Object.assign({ hug: 1, fin: 1.5, w0: 0.28 }, o)); }
    }
    // a slow cloud that stays in the air
    hang(I, n, up, c, al, life, s0, s1, o) {
      for (let i = 0; i < n; i++) { const d = this.dir(I, 0.35, 1.5), v = up * I.rs * (0.35 + rnd() * 0.9), t = 0.9 + rnd() * 0.16, s = I.s; this.puff(I.p.x + d[0] * 5 * s, I.p.y + (2 + rnd() * 6) * s, I.p.z + d[2] * 5 * s, d[0] * v * 0.8, Math.abs(d[1]) * v + 2, d[2] * v * 0.8, life * (0.65 + rnd() * 0.7), s0 * s, s1 * s * (0.7 + rnd() * 0.6), [c[0] * t, c[1] * t, c[2] * t], al, 0.85, -0.25, I.g, Object.assign({ fin: 0.7, w0: 0.3 }, o)); }
    }
    fire(I, n, k, hot) { // the fireball, cut short by what is thrown over it
      const fx = this.fx, p = I.p, s = I.s, rs = I.rs; fx.fire.spawn(p.x, p.y + 2 * s, p.z, 0, 0, 0, 0.11, 26 * s * k, 54 * s * k, 1, 1, 1, 1, 0, 0, 2.6, 2);
      for (let i = 0; i < n; i++) { const d = this.dir(I, 0.05, 1.45), v = (18 + rnd() * 50) * rs * k; this.puff(p.x, p.y + 2 * s, p.z, d[0] * v, Math.max(1, d[1] * v), d[2] * v, 1.6 + rnd() * 1.8, 6 * s * k, (20 + rnd() * 16) * s * k, [hot, hot * 0.95, hot * 0.88], 0.95, 3, -1.4, I.g, { heat: 1.6 + rnd() * 0.5, cool: 2.1 + rnd() * 1.2 }); }
    }
    sparks(I, n) { const f = this.fx.fire, p = I.p; for (let i = 0; i < n; i++) { const d = this.dir(I, 0, 1.4), v = (25 + rnd() * 90) * I.rs; f.spawn(p.x, p.y + 1, p.z, d[0] * v, Math.abs(d[1]) * v, d[2] * v, 0.5 + rnd() * 1.1, (0.5 + rnd() * 0.5) * I.rs, 0.25 * I.rs, 1, 0.62, 0.22, 1, 0.9, 14); } }
    stones(I, n, sp, size, c) { const C = this.fx.chunks, p = I.p; for (let i = 0; i < n; i++) { const d = this.dir(I, 0.25, 1.4), v = sp * I.rs * (0.35 + rnd()), t = 0.75 + rnd() * 0.5; C.spawn(p.x + d[0] * 3, p.y + 2, p.z + d[2] * 3, d[0] * v, Math.abs(d[1]) * v, d[2] * v, (0.35 + rnd() * rnd() * size) * I.rs, [c[0] * t, c[1] * t, c[2] * t], true); } }

    water(I, N) {
      const W = [0.87, 0.90, 0.915], H = I.H = 24 + I.R * 1.15, fx = this.fx, p = I.p, s = I.s; I.life = 11;
      fx.fire.spawn(p.x, p.y + 2 * s, p.z, 0, 0, 0, 0.09, 14 * s, 34 * s, 1, 1, 1, 1, 0, 0, 2.2, 2); // one blink of light through the water
      this.crown(I, N(12), 0.9, 1.4, H * 0.4, 0.5, 1, [0.50, 0.52, 0.54], { s0: 5, s1: 14, al: 0.85, st: 2 }); // the first spray is dirty with the gas of the charge
      this.crown(I, N(30), 1.05, 1.42, H * 0.6, 0.5, 1, W, { s0: 6, s1: 19, al: 0.72, st: 1.9, r: 3, fall: 0.85, w0: 0.14, heat: -0.45 });
      this.crown(I, N(36), 1.34, 1.56, H, 0.3, 1.03, W, { s0: 7, s1: 21, al: 0.8, st: 1.9, r: 3, fall: 0.74, w0: 0.14, heat: -0.45 });
      this.crown(I, N(20), 0.8, 1.5, H * 0.85, 0.4, 1, W, { s0: 1.4, s1: 6, al: 0.45, st: 2.2, r: 3, w0: 0.35, heat: -0.45 }); // single ropes of water thrown clear
      this.skirt(I, N(30), 22, W, 0.46, 5, 5, 25, 0.95, { fin: 1.2, heat: -0.45 }); this.foam.add(p.x, p.z, I.R * 0.62);
    }
    sand(I, N) {
      const des = [0.70, 0.55, 0.375], dust = [0.765, 0.63, 0.46], dark = [0.47, 0.365, 0.255]; I.life = 4.5; I.dust = dust; this.fire(I, N(18), 1, 0.25); this.sparks(I, N(40));
      this.crown(I, N(38), 0.95, 1.38, 18 + I.R * 0.8, 0.4, 1, des, { s0: 5, s1: 20, al: 0.88, st: 1.9, r: 3, life: 0.8, drag: 0.16, fin: 5 });
      this.crown(I, N(22), 1.35, 1.56, 22 + I.R * 1.05, 0.35, 1, dark, { s0: 6, s1: 21, al: 0.85, st: 1.8, r: 1, life: 1.2, drag: 0.16, fin: 5 });
      this.crown(I, N(20), 0.7, 1.45, 18 + I.R * 0.9, 0.35, 1, dark, { s0: 1.4, s1: 6, al: 0.5, st: 2.2, r: 3, w0: 0.3 });
      this.skirt(I, N(40), 30, dust, 0.5, 15, 7, 38, 0.8); this.hang(I, N(26), 24, dust, 0.42, 30, 9, 50); this.stones(I, N(10), 24, 0.7, [0.30, 0.22, 0.14]);
    }
    rock(I, N) {
      const g = I.g, c = mix(mix([0.60, 0.575, 0.54], [0.68, 0.53, 0.40], g.sand), [0.92, 0.94, 0.97], g.snow * 0.85), dk = mix(mix([0.37, 0.355, 0.33], [0.43, 0.31, 0.22], g.sand), [0.62, 0.64, 0.67], g.snow * 0.7); I.dust = c; I.slope = Math.hypot(g.a, g.b); I.life = I.slope > 0.2 ? 10 : 1;
      this.fire(I, N(20), 1, 0.2); this.sparks(I, N(60));
      this.crown(I, N(34), 0.55, 1.4, 12 + I.R * 0.62, 0.35, 1, c, { s0: 4.5, s1: 18, al: 0.85, st: 1.9, r: 2, life: 0.9, drag: 0.25, fin: 5 }); this.crown(I, N(20), 0.9, 1.5, 15 + I.R * 0.8, 0.35, 1, dk, { s0: 5, s1: 18, al: 0.85, st: 1.9, r: 1, life: 1.2, drag: 0.25, fin: 5 });
      this.crown(I, N(24), 0.35, 1.45, 14 + I.R * 0.9, 0.3, 1, dk, { s0: 1.2, s1: 5, al: 0.5, st: 2.4, r: 2, w0: 0.3 }); // splinters, each with its thread of dust
      this.skirt(I, N(28), 24, c, 0.48, 13, 6, 32, 0.95, { roll: 0.35 }); this.hang(I, N(26), 22, c, 0.42, 27, 8, 46); this.stones(I, N(26 + 10 * I.s), 26, 2.1, mix(mix([0.27, 0.26, 0.24], [0.33, 0.20, 0.13], g.sand), [0.5, 0.52, 0.55], g.snow * 0.5));
    }
    soil(I, N) {
      const c = [0.40, 0.335, 0.255], dust = [0.64, 0.58, 0.48]; I.life = 0; this.fire(I, N(22), 1, 0.2); this.sparks(I, N(40));
      this.crown(I, N(34), 0.75, 1.4, 10 + I.R * 0.55, 0.45, 1, c, { s0: 4, s1: 15, al: 0.95, st: 2.6, r: 2, life: 0.7, drag: 0.16 }); this.crown(I, N(30), 0.5, 1.45, 12 + I.R * 0.7, 0.4, 1, [0.27, 0.21, 0.15], { s0: 0.9, s1: 2.6, al: 0.85, st: 4.5, r: 2 });
      this.skirt(I, N(28), 26, dust, 0.58, 8, 7, 30, 1.0); this.hang(I, N(18), 19, [0.36, 0.33, 0.29], 0.62, 16, 9, 38); this.stones(I, N(12), 24, 0.8, [0.13, 0.095, 0.065]);
    }

    update(dt) {
      this.foam.update(dt);
      for (let i = this.live.length - 1; i >= 0; i--) {
        const I = this.live[i], p = I.p, s = I.s, g = I.g, t0 = I.t; I.t += dt; if (I.t > I.life) { this.live.splice(i, 1); continue; }
        if (g.kind === 'water') { // the column comes down as a curtain: fine mist stays behind it, and white water leaps up where it lands
          const V = Math.sqrt(19.6 * I.H), top = Math.max(0, V * I.t - 6.4 * I.t * I.t), T1 = V / 6.4; // (the air slows spray: it is down sooner than a stone would be)
          I.acc += dt * 15 * I.q * smooth(0.3, 1, I.t) * (1 - smooth(T1 * 0.75, T1 * 1.05, I.t)); while (I.acc > 1) { I.acc--; const a = rnd() * 6.283, h = top * Math.sqrt(rnd()), r = (2 + rnd() * 9) * s * (1.5 - h / I.H) * (0.6 + 0.12 * I.t); this.puff(p.x + Math.cos(a) * r, p.y + h, p.z + Math.sin(a) * r, Math.cos(a) * 2, -5 - rnd() * 8, Math.sin(a) * 2, 4 + rnd() * 4, 9 * s, (26 + rnd() * 14) * s, [0.90, 0.935, 0.955], 0.13, 0.25, 2.4, g, { heat: -0.45, fin: 1, w0: 0.4 }); }
          const A = T1 * 0.62, B = T1 * 1.1; if (I.t > A && I.t < B) { I.ac2 = (I.ac2 || 0) + dt * 15 * I.q; while (I.ac2 > 1) { I.ac2--; const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 15 * s, v = 5 + rnd() * 9; this.puff(p.x + Math.cos(a) * r, p.y + 0.5, p.z + Math.sin(a) * r, Math.cos(a) * v * 0.7, v, Math.sin(a) * v * 0.7, 2 + rnd() * 2, 3 * s, (9 + rnd() * 6) * s, [0.90, 0.935, 0.955], 0.6, 0.4, 7, g, { heat: -0.45, w0: 0.25, fin: 4 }); } }
        } else if (g.kind === 'rock' && I.slope > 0.2) { // loosened stone slides down and drags its dust along
          const k = smooth(0.2, 0.6, I.slope), W = G.game.world; I.acc += dt * 16 * I.q * k * (1 - I.t / I.life) * smooth(0.5, 1.4, I.t);
          while (I.acc > 1) { I.acc--; const D = (2 + 11 * I.t * (0.35 + 0.65 * rnd())) * Math.min(I.rs, 1.6) * (0.6 + k * 0.5), dx = -g.a / I.slope, dz = -g.b / I.slope, o = (rnd() - 0.5) * (12 * s + D * 0.5), x = p.x + dx * D - dz * o, z = p.z + dz * D + dx * o, v = 6 + rnd() * 9; this.puff(x, W.groundHeight(x, z) + 1, z, dx * v, -v * I.slope * 0.7 + 1, dz * v, 7 + rnd() * 7, 3.5 * s, (15 + rnd() * 9) * s, I.dust, 0.45, 0.55, 0, g, { hug: 1, roll: 0.8, fin: 1.5, w0: 0.28 }); }
        } else if (g.kind === 'sand') { I.acc += dt * 9 * I.q * smooth(0.8, 2, I.t); while (I.acc > 1) { I.acc--; const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 24 * s; this.puff(p.x + Math.cos(a) * r, p.y + g.a * Math.cos(a) * r + g.b * Math.sin(a) * r + 1, p.z + Math.sin(a) * r, Math.cos(a) * 5, 2 + rnd() * 3, Math.sin(a) * 5, 9 + rnd() * 9, 6 * s, (22 + rnd() * 12) * s, I.dust, 0.36, 0.6, -0.1, g, { hug: 1, fin: 1, w0: 0.3 }); } } // the curtain lands and stirs the sand up once more
      }
    }
  }
  G.Impacts = Impacts; G.groundKind = ground;
})();
