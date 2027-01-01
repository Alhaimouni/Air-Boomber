// Everything that sails: the ships modelled in Blender (tools/ships), how they steer, the white water behind them, and what goes on out there:
// merchant lanes, fishing boats, yachts, the escorts of the carrier, patrol boats after a smuggler, gunnery practice, an enemy squadron.
// Every type is one instanced draw at each of three levels of detail, all wakes are one draw, all ships' lamps are one draw.
// g.navy.add({ type, x, z, yaw, side, route | hand, ... }) puts a ship in, for missions too. G.buildShip(type) gives a loose model for films.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, smooth = G.smoothstep, rnd = Math.random, hyp = Math.hypot, PI = Math.PI, S0 = G.WX.S0, VER = 1;
  const ROWS = 48, COLS = 8, NODES = 62, MAXW = 48, REACH = 38000, PROF = 40, LAMPS = 700;
  const wind = () => G.seaWind || { x: 0.906, z: 0.423 };

  // L, B: size on the water; v: usual speed in m/s; R: tightest turn; acc: how fast the speed changes; hp: a 500 lb bomb on deck takes about 120; sea: how much the waves throw it about; pay: for sinking an enemy
  const TYPES = {
    destroyer: { name: 'Destroyer', L: 152, B: 20, v: 11, top: 16, R: 420, acc: 0.25, hp: 230, sea: 0.35, pay: 320000, armed: 1, smoke: 0.5 },
    frigate: { name: 'Frigate', L: 139, B: 19.6, v: 10.5, top: 15, R: 400, acc: 0.25, hp: 190, sea: 0.4, pay: 260000, armed: 1, smoke: 0.5 },
    attack: { name: 'Missile boat', L: 54, B: 10.4, v: 15, top: 21, R: 210, acc: 0.8, hp: 75, sea: 0.8, pay: 130000, armed: 1, lift: 0.022, smoke: 0.6 },
    patrol: { name: 'Patrol boat', L: 26, B: 6.2, v: 12, top: 19, R: 110, acc: 1.4, hp: 35, sea: 1.2, pay: 60000, lift: 0.035, spray: 1, smoke: 0 },
    rhib: { name: 'Navy boat', L: 10.4, B: 3, v: 15, top: 21, R: 60, acc: 3, hp: 8, sea: 1.6, pay: 20000, lift: 0.05, spray: 1, smoke: 0 },
    gofast: { name: 'Smuggler boat', L: 14, B: 2.9, v: 23, top: 27, R: 105, acc: 3, hp: 8, sea: 1.5, pay: 40000, lift: 0.06, spray: 1, smoke: 0 },
    oiler: { name: 'Supply ship', L: 200, B: 29.6, v: 7.5, top: 9, R: 900, acc: 0.1, hp: 260, sea: 0.2, pay: 200000, smoke: 1 },
    container: { name: 'Container ship', L: 295, B: 42.8, v: 9.5, top: 11, R: 1100, acc: 0.06, hp: 420, sea: 0.1, pay: 150000, smoke: 1.3 },
    tanker: { name: 'Oil tanker', L: 248, B: 43, v: 6.8, top: 8, R: 1100, acc: 0.05, hp: 330, sea: 0.1, pay: 150000, smoke: 1.2 },
    bulk: { name: 'Cargo ship', L: 188, B: 32.2, v: 6.5, top: 8, R: 800, acc: 0.07, hp: 260, sea: 0.15, pay: 120000, smoke: 1.1 },
    cruise: { name: 'Cruise ship', L: 286, B: 36, v: 9.5, top: 11, R: 900, acc: 0.08, hp: 420, sea: 0.08, pay: 200000, smoke: 0.8 },
    trawler: { name: 'Fishing boat', L: 31, B: 8.4, v: 3.4, top: 5, R: 120, acc: 0.4, hp: 30, sea: 1.3, pay: 20000, smoke: 0.35 },
    yacht: { name: 'Sailing boat', L: 14, B: 4.2, v: 3.6, top: 5, R: 50, acc: 0.5, hp: 8, sea: 1.1, pay: 15000, sail: 1, smoke: 0 },
    sub: { name: 'Submarine', L: 104, B: 11, sea: 0 }, rig: { name: 'Gas platform', L: 60, B: 60, v: 0, hp: 700, sea: 0, pay: 200000, fixed: 1, smoke: 0 }, carrier: { name: 'Aircraft carrier', L: 320, B: 41, sea: 0 }
  };
  const TINT = { container: [0x1b4f8c, 0x23282d, 0x7a1f1c, 0x1f5c4a], tanker: [0x1d2023, 0x23364a, 0x5a1d1a], bulk: [0x2b5646, 0x2a2e33, 0x7a2a20, 0x24466e], trawler: [0x1e5a9a, 0xb13324, 0x2e7a5a, 0xe2e0d6, 0x2b8f9a], yacht: [0xffffff, 0xf2efe6, 0x26436e, 0xe8e8e4], gofast: [0xb5251c, 0x15181b], cruise: [0xffffff] };

  // ---------- the models: one file for all, fetched while the game loads
  let DATA = null; const near = {};
  function load() {
    const get = () => fetch('img/ships/ships.bin?v=' + VER).then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
    return get().catch(get).then((b) => {
      const n = new Uint32Array(b, 0, 1)[0], off = 4 + n; DATA = {}; JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))).forEach((m) => { m.buf = b; m.off = off; DATA[m.name] = m; });
    }).catch((e) => { console.warn('No ship models', e); });
  }
  function model(type) {
    if (near[type]) return near[type]; const m = DATA[type], n = m.n, at = (o, C, k) => new C(m.buf, m.off + o, k), q = at(m.pos, Int16Array, n * 4), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = q[i * 4 + k] / m.step;
    const pos = new T.BufferAttribute(P, 3), nor = new T.BufferAttribute(at(m.nor, Int8Array, n * 4), 4, true), col = new T.BufferAttribute(at(m.col, Uint8Array, n * 4), 4, true), X = at(m.idx, m.big ? Uint32Array : Uint16Array, m.cut[2]), idx = new T.BufferAttribute(X, 1);
    const geo = m.cut.map((c) => { const g = new T.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('kN', nor); g.setAttribute('kCol', col); g.setIndex(idx); g.setDrawRange(0, c); return g; });
    // how high the ship is along its length, for bombs and low flying
    const z0 = m.box[0][2], z1 = m.box[1][2], top = new Float32Array(PROF); for (let i = 0; i < m.cut[0]; i++) { const v = X[i] * 3, k = clamp(Math.floor((P[v + 2] - z0) / (z1 - z0) * PROF), 0, PROF - 1); if (P[v + 1] > top[k]) top[k] = P[v + 1]; }
    return (near[type] = { geo, box: m.box, top, lamps: m.lamps, marks: m.marks });
  }

  function paint(inst) {
    const m = new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0 }), own = m.userData.own = { uTint: { value: new T.Vector4(1, 1, 1, 0) } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 kN, kCol; ${inst ? 'attribute vec4 iTint;' : 'uniform vec4 uTint;'} varying vec4 vK, vTi; varying vec3 vLc, vWs; flat varying float vSf;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvK = kCol; vSf = floor(kN.w * 127.0 + 0.5); vTi = ${inst ? 'iTint' : 'uTint'}; vLc = position; vec4 kq = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          kq = instanceMatrix * kq;
          #endif
          vWs = (modelMatrix * kq).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec4 vK, vTi; varying vec3 vLc, vWs; flat varying float vSf; vec3 gLit = vec3(0.0); float gGl = 0.0, gMt = 0.0, gWear = 0.0;
          float nH(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
          float nS(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(nH(i), nH(i + vec2(1, 0)), f.x), mix(nH(i + vec2(0, 1)), nH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `{ vec3 c = vK.rgb * vK.rgb * (0.8 * vK.rgb + 0.2); float dist = length(vWs - cameraPosition), fine = 1.0 - smoothstep(250.0, 1500.0, dist), side = vLc.z + vLc.x * 0.7; vec4 sk = uWx[${S0}];
          if (abs(vSf - 4.0) < 0.5) c *= vTi.rgb;
          if (abs(vSf - 1.0) < 0.5) { gGl = 1.0; c = mix(c, vec3(0.03, 0.045, 0.06), 0.5); float id = nH(floor(vec2(side / 2.3, vLc.y / 2.9)) + 7.0); gLit = mix(vec3(1.0, 0.68, 0.36), vec3(1.0, 0.86, 0.66), fract(id * 7.0)) * 0.75 * sk.y * step(id, 0.62); }
          else if (abs(vSf - 3.0) < 0.5) gLit = c * mix(0.6, 3.0, sk.y);
          else {
            if (abs(vSf - 2.0) < 0.5) gMt = 0.8;
            float a = nS(vec2(side * 0.9, vLc.y * 0.14)), b = nS(vec2(side * 0.11, vLc.y * 0.3) + 4.0);
            if (abs(vSf - 5.0) < 0.5) { a = nS(vLc.xz * 0.35); b = nS(vLc.xz * 0.06 + 9.0); c *= 0.80 + 0.22 * a + 0.20 * b; gWear = 1.0; } // decks: tread and stains
            else if (abs(vSf - 6.0) < 0.5) c *= 1.0 - 0.10 * fine * step(0.5, fract((vLc.x + vLc.z) * 1.8)); // containers are ribbed
            else { float rs = smoothstep(0.66, 0.95, a * 0.7 + b * 0.45) * 0.42; c = mix(c * (0.92 + 0.14 * b), vec3(0.20, 0.085, 0.035), rs * step(vLc.y, 24.0) * (abs(vSf - 4.0) < 0.5 ? 1.0 : 0.25)); } // rust runs down the plates
            c *= mix(0.55, 1.0, smoothstep(-0.2, 1.1, vLc.y + 0.5 * (b - 0.5))); // wet at the waterline
            gLit = c * vec3(1.0, 0.70, 0.42) * 0.10 * sk.y; }
          if (vTi.a > 0.0) { float n = nS(vLc.zx * 0.13 + vLc.y * 0.2) * 0.65 + nS(vLc.zy * 0.6) * 0.35, k = smoothstep(n - 0.15, n + 0.2, vTi.a * 1.25); c = mix(c, vec3(0.018, 0.016, 0.015), k * 0.93); gLit *= 1.0 - k; gGl *= 1.0 - k; gLit += vec3(1.1, 0.24, 0.03) * smoothstep(0.045, 0.0, abs(vTi.a * 1.25 - n - 0.06)) * step(vTi.a, 0.95); }
          diffuseColor.rgb = c * mix(0.62, 1.0, vK.a); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.92, gWear), 0.1, gGl);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gMt;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gLit;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vK.a; reflectedLight.indirectSpecular *= vK.a;');
    };
    G.sunShadow(m); m.customProgramCacheKey = () => 'ship' + (inst ? 1 : 0); return m;
  }
  // a loose ship, for films and for what does not sail with the others
  G.buildShip = function (type, tint) {
    const o = new T.Group(); if (!DATA) return o; const M = model(type), m = new T.Mesh(M.geo[2], paint(false)); m.receiveShadow = true; const c = new T.Color(tint == null ? (TINT[type] || [0xffffff])[0] : tint); m.material.userData.own.uTint.value.set(c.r, c.g, c.b, 0); o.add(m); o.userData.ship = m; o.userData.marks = M.marks; return o;
  };

  // ---------- white water. Each ship has a ribbon laid along the way it came: churned foam behind the propellers that thins out to lace, foam along the
  // hull, and the V of waves that every ship drags along. Foam keeps its place on the sea while the ship moves on.
  function wakeMesh() {
    const g = new T.InstancedBufferGeometry(), P = [], X = []; for (let i = 0; i < ROWS; i++) for (let j = 0; j <= COLS; j++) { const u = j / COLS * 2 - 1; P.push(u, 0, i); } // u: across, i: row
    for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < COLS; j++) { const a = i * (COLS + 1) + j, b = a + COLS + 1; X.push(a, b, a + 1, a + 1, b, b + 1); } // seen from above
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(X); g.instanceCount = 0;
    const A = new T.InstancedBufferAttribute(new Float32Array(MAXW * 4), 4), C = new T.InstancedBufferAttribute(new Float32Array(MAXW * 4), 4); A.setUsage(T.DynamicDrawUsage); C.setUsage(T.DynamicDrawUsage); g.setAttribute('wA', A); g.setAttribute('wB', C); // row, length, beam, speed; seed, strength, drift, height
    const trk = new T.DataTexture(new Float32Array(ROWS * MAXW * 4), ROWS, MAXW, T.RGBAFormat, T.FloatType); trk.needsUpdate = true;
    const U = { tTrk: { value: trk }, uT: { value: 0 }, uSunW: { value: new V3(0, 1, 0) } }, m = new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.9, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 wA, wB; uniform highp sampler2D tTrk; flat varying vec4 vA; flat varying vec4 vB; varying vec4 vQ; varying vec4 vPt;
          vec4 node(int i){ return texelFetch(tTrk, ivec2(clamp(i, 0, ${ROWS - 1}), int(wA.x + 0.5)), 0); }`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `int wi = int(position.z + 0.5); vec4 n0 = node(wi), a0 = node(wi - 1), a1 = node(wi + 1); vec2 tn = normalize(a0.xy - a1.xy + vec2(1e-5, 0.0)), sd = vec2(-tn.y, tn.x); // tn: the way the ship went, sd: to starboard
          float halfW = max(wA.z * 1.6, wA.z * 0.5 + 0.40 * n0.z); halfW = min(halfW, wA.z * 0.5 + 4.0 + wA.w * 6.0); halfW = mix(halfW, min(halfW, wA.z * 0.8 + 0.6 * sqrt(max(n0.z, 0.0))), smoothstep(1.8, 4.0, n0.z / (wA.y + 20.0))); vA = wA; vB = wB; vQ = vec4(n0.z, position.x * halfW, n0.w, halfW); vec2 wp = n0.xy + sd * position.x * halfW; vPt = vec4(wp, tn);
          vec3 transformed = vec3(wp.x, ${(G.SEA + 0.14).toFixed(2)}, wp.y);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          flat varying vec4 vA, vB; varying vec4 vQ, vPt; uniform float uT; uniform vec3 uSunW; float gW; vec2 gTl;
          float sh(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
          float sn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh(i), sh(i + vec2(1, 0)), f.x), mix(sh(i + vec2(0, 1)), sh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `{ float L = vA.y, B = vA.z, v = vA.w, d = vQ.x, u = vQ.y, au = abs(u), age = max(vQ.z, 0.0), hw = vQ.w, pw = vB.y; vec2 tn = normalize(vPt.zw), sd = vec2(-tn.y, tn.x), p = vec2(vB.z - d, u) + vB.x * 97.0; /* p: a place on the water, measured along the track, so that foam stays where it was left */
            float sz = clamp(B / 12.0, 0.35, 2.2), px = max(fwidth(p.x), fwidth(p.y)), ast = d - L * 0.96, on = smoothstep(0.0, B * 0.5, ast), old = clamp(ast / max(v, 1.0), 0.0, 400.0); // old: seconds since the stern went by
            vec2 q = p * vec2(0.55, 1.0) / sz, wr = vec2(sn(q * 0.11 + 31.0), sn(q * 0.11 - 17.0)) - 0.5; q += wr * 7.0;
            float big = sn(q * 0.055), mid = sn(q * 0.16 + 5.0), sm = mix(sn(q * 0.42 - 9.0), 0.5, smoothstep(1.5, 5.0, px / sz)), fin = mix(sn(p * 0.55) * 0.6 + sn(p * 1.5) * 0.4, 0.5, smoothstep(0.5, 2.2, px)), web = 1.0 - abs(sm * 2.0 - 1.0);
            // churned water
            float c0 = B * (0.38 + 0.22 * (1.0 - exp(-max(ast, 0.0) / (B * 5.0)))) + 0.36 * sqrt(max(ast, 0.0)) * sqrt(sz), ac = au / c0 + (big - 0.5) * 0.4 + (mid - 0.5) * 0.3 + (sm - 0.5) * 0.15, e = 1.0 - smoothstep(0.66, 1.06, ac);
            float lace = big * 0.22 + mid * 0.24 + sm * 0.22 + web * 0.12 + fin * 0.20, th = mix(0.22, 0.60, 1.0 - exp(-old / 16.0)), foam = on * e * smoothstep(th, th + 0.34, lace + 0.15 * smoothstep(0.35, 0.95, ac) * exp(-old / 30.0)) * exp(-old / 52.0);
            foam = max(foam, on * e * exp(-old / 4.0) * (0.66 + 0.34 * mix(fin, sm, 0.5))); float slick = on * (1.0 - smoothstep(0.45, 1.15, ac)) * (0.20 + 0.16 * mid) * exp(-old / 75.0) * mix(0.6, 1.0, smoothstep(0.3, 1.2, sz));
            // along the hull, and the wave the bow throws off
            float t = clamp(d / L, 0.0, 1.0), hull = B * 0.5 * min(1.0, 1.0 - pow(max(0.0, 1.0 - t / 0.42), 1.9)) , ins = step(d, L) * step(0.0, d), run = clamp(v / 12.0, 0.0, 1.6), rim = B * (0.05 + 0.10 * t) * (0.6 + 0.8 * run);
            float edge = ins * smoothstep(rim * (0.5 + 1.1 * mid) + 0.4, 0.0, au - hull) * (0.55 + 0.45 * fin) * min(1.0, run + 0.15);
            // waves: crests stand still beside the ship, at an angle to its way, strongest on the arms of a V
            float lam = clamp(0.64 * v * v, 3.0, 190.0), arm = B * 0.30 + 0.335 * d, w = 1.6 + 0.045 * d + B * 0.06, env = exp(-pow((au - arm) / (w * 2.2), 2.0)) * step(0.0, d), dk = exp(-d / (L * 2.4 + 90.0)) * min(1.0, run * 1.3);
            float ph = (d * 0.816 - au * 0.577) * 6.2832 / (lam * 0.667), cr = cos(ph + (big - 0.5) * 2.2), tr = cos(d * 6.2832 / lam) * smoothstep(arm, arm * 0.4, au) * smoothstep(L * 0.2, L, d) * 0.5;
            float ln = (au - B * 0.5 * min(1.0, t * 5.0) - 0.21 * d) / (0.9 + 0.020 * d + B * 0.04), bw = exp(-ln * ln) * step(0.0, d) * exp(-d / L * 1.15) * min(1.0, run) * smoothstep(0.30, 0.72, mid * 0.45 + sm * 0.3 + fin * 0.25) * 0.95, nose = step(0.0, d) * exp(-d / (L * 0.16 + 3.0)) * smoothstep(B * 0.16 + 1.0, 0.0, abs(au - hull - B * 0.05)) * min(1.2, run);
            gTl = (tn * (sin(ph) * env * 0.8 + sin(d * 6.2832 / lam) * 0.18 * smoothstep(arm, arm * 0.5, au)) + sd * sign(u) * sin(ph) * env) * dk * 0.34;
            gW = clamp(max(max(foam, edge), max(bw * 0.85, nose)), 0.0, 1.0) * pw; slick *= pw; float wavy = (env * (0.16 + 0.24 * cr) * smoothstep(0.0, L * 0.25, d) + max(tr, 0.0) * 0.12) * dk * pw;
            // the shadow of the ship on the water beside it
            float shd = 0.0; if (uSunW.y > 0.03 && d > -0.5 * L && d < 2.0 * L) { vec2 s2 = -uSunW.xz / max(uSunW.y, 0.12); for (int i = 0; i < 7; i++) { vec2 q = -s2 * vB.w * (float(i) + 0.5) / 7.0; float dd = d - dot(q, tn), uu = abs(u + dot(q, sd)), tt = dd / L; if (tt > 0.0 && tt < 1.0 && uu < B * 0.5 * min(1.0, tt * 4.0)) shd += (0.42 - 0.035 * float(i)) * (1.0 - shd); } }
            float rim2 = smoothstep(0.0, hw * 0.16 + 0.5, hw - au); float a = (1.0 - (1.0 - gW * 0.94) * (1.0 - slick) * (1.0 - clamp(wavy, 0.0, 0.5)) * (1.0 - shd * 0.55)) * rim2; if (a < 0.008) discard;
            vec3 wc = mix(vec3(0.012, 0.045, 0.065), vec3(0.050, 0.150, 0.175), slick / max(slick + wavy + shd, 1e-3)) * (1.0 - shd * 0.8);
            diffuseColor = vec4(mix(wc, vec3(0.84, 0.89, 0.91) * (0.74 + 0.30 * fin) * (1.0 - shd * 0.5), clamp(gW * 1.15, 0.0, 1.0)), a); }`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3(-gTl.x, 1.0, -gTl.y)), 0.0)).xyz);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.28, 0.95, gW);');
    };
    m.customProgramCacheKey = () => 'wake'; const q = new T.Mesh(g, m); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = 0.9; return { m: q, A, C, trk, U, g };
  }

  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ'), _p = new V3(), _s = new V3(1, 1, 1), _a = new V3(), _pl = [], _fr = new T.Frustum(), _pm = new T.Matrix4();
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  class Navy {
    constructor(scene, world, api) {
      this.scene = scene; this.w = world; this.api = api; this.ships = []; this.t = 0; this.sets = new Map(); this.shells = []; this.rockets = []; this.cam = new V3(); this.wakes = []; this.ok = !!DATA; if (!this.ok) return;
      const wk = this.wk = wakeMesh(); scene.add(wk.m);
      this.lampMesh = G.Sky.makeLamps(Array.from({ length: LAMPS }, () => [0, -500, 0, 1, 1, 1, 0, 0])); const L = this.lampMesh; L.frustumCulled = false; L.geometry.setDrawRange(0, 0); if (world.lampMesh) { const a = L.material.uniforms, b = world.lampMesh.material.uniforms; ['px', 'foc', 'dens', 'time'].forEach((k) => { a[k] = b[k]; }); } scene.add(L);
      this.mat = paint(true); Object.keys(TYPES).forEach((k) => { if (k !== 'sub' && k !== 'carrier') this._set(k); });
      const C = G.CARRIER; this.carrier = { type: 'carrier', S: TYPES.carrier, still: true, x: C.x, z: C.z, yaw: 0, v: 9, flow: 9, pow: 0.9, seed: 3.1, pos: new V3(C.x, G.SEA, C.z), roll: 0, pitch: 0, heave: 0, alive: true, tint: new T.Color(1, 1, 1), burn: 0 };
      this._fill(); for (let i = 0; i < 300; i++) this._sail(0.5); // everything has been at sea for a while, so that wakes are there from the start
      this._hoses();
    }
    _set(k) {
      const M = model(k), n = 20, tint = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      const ms = M.geo.map((g0) => { const g = new T.BufferGeometry(); Object.keys(g0.attributes).forEach((q) => g.setAttribute(q, g0.attributes[q])); g.setIndex(g0.index); g.setDrawRange(0, g0.drawRange.count); const ti = tint.clone(); ti.setUsage(T.DynamicDrawUsage); g.setAttribute('iTint', ti); const m = new T.InstancedMesh(g, this.mat, n); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.count = 0; m.visible = false; this.scene.add(m); return m; });
      this.sets.set(k, { M, ms, n });
    }

    // ---------- putting ships in and taking them out
    add(o) {
      const S = TYPES[o.type], r = this.r || (this.r = G.rng(2027)), ti = TINT[o.type], s = Object.assign({ side: 'civil', speed: S.v, v: 0, w: 0, alive: true, hp: S.hp, maxHp: S.hp, burn: 0, roll: 0, pitch: 0, heave: 0, seed: r() * 50, ph: r() * 6.283, i: 0, name: S.name, smokeT: r() * 2, gunT: 4 + r() * 8, tr: [], yaw: 0, pow: 1 }, o);
      s.S = S; s.M = model(s.type); s.hp = s.maxHp = o.hp || S.hp; s.tint = new T.Color(o.tint == null ? (ti ? ti[Math.floor(r() * ti.length)] : 0xffffff) : o.tint); s.pos = new V3();
      if (s.route && o.x == null) { const k = ((o.at || 0) * s.route.length) | 0, a = s.route[k], b = s.route[(k + 1) % s.route.length]; s.x = a[0]; s.z = a[1]; s.i = (k + 1) % s.route.length; s.yaw = Math.atan2(a[0] - b[0], a[1] - b[1]); }
      if (s.lead && o.x == null) this._station(s, 1); if (o.v == null && !s.anchor) s.v = s.speed; s.home = [s.x, s.z, s.yaw, s.i, s.hp]; s.wl = S.L + clamp(s.speed * 105, 0, 1900); this._place(s); this.ships.push(s); return s;
    }
    remove(s) { const i = this.ships.indexOf(s); if (i >= 0) this.ships.splice(i, 1); s.alive = false; }
    clear(what) { for (let i = this.ships.length - 1; i >= 0; i--) if (!what || this.ships[i][what]) this.remove(this.ships[i]); }
    _place(s) { s.pos.set(s.x, G.SEA + s.heave, s.z); }

    // the sea by squares of 1.5 km: where there is room and depth for a ship
    _deep(x, z, r) { const w = this.w; for (let i = 0; i < 9; i++) { const a = i * 0.785, q = i < 8 ? r : 0; if (w.rawHeight(x + Math.cos(a) * q, z + Math.sin(a) * q) > G.SEA - 5) return false; } return true; }
    lane(pts) { // the shortest way by water through these points
      const C = 1500, X0 = 6000, Z0 = -64000, NX = 60, NZ = 94, g = this.grid || (this.grid = new Uint8Array(NX * NZ).map((_, k) => (this._deep(X0 + (k % NX) * C, Z0 + Math.floor(k / NX) * C, 800) ? 1 : 0))), cell = (p) => { let b = 0, bd = 1e12; for (let k = 0; k < g.length; k++) if (g[k]) { const d = hyp(X0 + (k % NX) * C - p[0], Z0 + Math.floor(k / NX) * C - p[1]); if (d < bd) { bd = d; b = k; } } return b; }, xy = (k) => [X0 + (k % NX) * C, Z0 + Math.floor(k / NX) * C];
      const see = (a, b) => { const n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 500); for (let i = 1; i < n; i++) if (!this._deep(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 700)) return false; return true; };
      const out = []; for (let q = 0; q < pts.length - 1; q++) {
        if (see(pts[q], pts[q + 1])) { out.push(pts[q]); continue; } const s = cell(pts[q]), e = cell(pts[q + 1]), D = new Float32Array(g.length).fill(1e9), P = new Int32Array(g.length).fill(-1), open = [s]; D[s] = 0;
        while (open.length) { let bi = 0; for (let i = 1; i < open.length; i++) if (D[open[i]] < D[open[bi]]) bi = i; const k = open.splice(bi, 1)[0]; if (k === e) break; const x = k % NX, z = Math.floor(k / NX); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = x + i, b = z + j, m = b * NX + a; if ((!i && !j) || a < 0 || b < 0 || a >= NX || b >= NZ || !g[m]) continue; const d = D[k] + hyp(i, j); if (d < D[m] - 1e-6) { if (D[m] > 1e8) open.push(m); D[m] = d; P[m] = k; } } }
        const way = []; for (let k = e; k >= 0; k = P[k]) way.unshift(xy(k)); way[0] = pts[q]; way[way.length - 1] = pts[q + 1]; for (let i = 0; i < way.length - 1;) { let j = way.length - 1; while (j > i + 1 && !see(way[i], way[j])) j--; out.push(way[i]); i = j; }
      }
      out.push(pts[pts.length - 1]); return out;
    }
    there(pts, off) { // out and back, each way on its own side of the lane
      const L = this.lane(pts), R = [], side = (A) => { for (let i = 0; i < A.length; i++) { const p = A[Math.max(0, i - 1)], q = A[Math.min(A.length - 1, i + 1)], l = hyp(q[0] - p[0], q[1] - p[1]) || 1; R.push([A[i][0] - (q[1] - p[1]) / l * off, A[i][1] + (q[0] - p[0]) / l * off]); } }; side(L); side(L.slice().reverse()); return R;
    }

    // ---------- what sails where
    _fill() {
      const C = G.CARRIER, add = (o) => this.add(o), circ = (x, z, rx, rz, n, tilt) => Array.from({ length: n || 10 }, (_, i) => { const a = i / (n || 10) * 6.283, p = Math.cos(a) * rx, q = Math.sin(a) * rz, c = Math.cos(tilt || 0), s = Math.sin(tilt || 0); return [x + p * c - q * s, z + p * s + q * c]; });
      const port = [11600, -13500], gulf = [13000, 46000], east = [88000, -14000], south = [66000, 68000], north = [72000, -52000], roads = [14500, 24500];
      // merchant ships on their lanes
      const A = this.there([port, [26000, -6500], [44000, -4000], east], 420), B = this.there([port, [20500, 7500], roads, gulf], 420), D = this.there([gulf, [40000, 46500], south], 420), E = this.there([[12500, -17500], [16500, -30000], [34000, -33000], north], 420), F = this.there([roads, [34000, 27500], [60000, 27000], [90000, 33000]], 420);
      [['container', A, 0.03], ['tanker', A, 0.3], ['container', A, 0.9], ['bulk', A, 0.62], ['tanker', B, 0.12], ['container', B, 0.42], ['bulk', B, 0.65], ['cruise', B, 0.9], ['tanker', D, 0.1], ['container', D, 0.6], ['bulk', D, 0.85], ['bulk', E, 0.1], ['cruise', E, 0.45], ['tanker', E, 0.8], ['container', F, 0.15], ['tanker', F, 0.7]].forEach((q, i) => add({ type: q[0], route: q[1], at: q[2], tint: TINT[q[0]][i % TINT[q[0]].length] }));
      // waiting at anchor off the port, their bows to the wind
      const ya = Math.atan2(wind().x, wind().z); [['tanker', 13300, -6200], ['bulk', 14600, -4700], ['container', 12400, -3900], ['bulk', 11900, 40800], ['tanker', 13400, 39600]].forEach((q, i) => { if (this._deep(q[1], q[2], 250)) add({ type: q[0], x: q[1], z: q[2], yaw: ya + (i % 3 - 1) * 0.07, anchor: true, speed: 0 }); });
      // the carrier's screen
      add({ type: 'destroyer', side: 'ally', route: circ(C.x + 500, C.z, 1500, 3200, 12), at: 0.02, name: 'Destroyer', drill: 1 }); add({ type: 'destroyer', side: 'ally', route: circ(C.x + 500, C.z, 1500, 3200, 12), at: 0.5 });
      add({ type: 'frigate', side: 'ally', route: circ(C.x - 200, C.z - 500, 3000, 5200, 14).reverse(), at: 0.3, drill: 1 });
      // taking on fuel under way: the supply ship with a destroyer 50 m off its side
      const O = add({ type: 'oiler', side: 'ally', route: this.there([[21500, 9500], [22500, -7500]], 900), at: 0.1 }); this.oiler = O; this.thirsty = add({ type: 'destroyer', side: 'ally', lead: O, off: [52, 12], close: true, tint: 0xffffff });
      for (let i = 0; i < 2; i++) add({ type: 'rhib', side: 'ally', route: circ(C.x, C.z - 100, 420, 760, 12), at: i ? 0.02 : 0.1, jink: 0.25 }); add({ type: 'rhib', side: 'ally', route: circ(C.x + 2500, C.z - 2600, 900, 500, 9), at: 0.5, jink: 0.3 });
      // the coast guard after a smuggler, up and down the coast in front of the city
      const H = this.there([[11200, -16500], [12800, -9500], [11600, -2500], [13600, 6500]], 700); const go = this.gofast = add({ type: 'gofast', route: H, at: 0.05, jink: 0.55, tint: 0xb5251c }); add({ type: 'patrol', side: 'ally', lead: go, off: [-38, -230], chase: 1 }); add({ type: 'patrol', side: 'ally', lead: go, off: [55, -330] });
      add({ type: 'patrol', side: 'ally', route: this.there([[11800, 9500], [12600, 22000]], 300), at: 0.2 }); add({ type: 'patrol', side: 'ally', route: this.there([[12000, 36000], [12500, 50500]], 300), at: 0.4 });
      // the enemy: two warships and their missile boats, one group north-east and one in the south
      [[31500, -11000, 4200], [22500, 43500, 3800]].forEach((q, n) => { const R = circ(q[0], q[1], q[2], q[2] * 0.62, 12, 0.4 + n), l = add({ type: 'frigate', side: 'enemy', route: R, at: 0.1, name: 'Enemy frigate', tint: 0xffffff }); [[190, -160], [-200, -190], [20, 420]].forEach((f, i) => { if (i < 2 || !n) add({ type: 'attack', side: 'enemy', lead: l, off: f, name: 'Enemy missile boat' }); }); });
      // small craft: fishing grounds and sailing boats
      const r = G.rng(91); [[17500, -14500], [18500, 13000], [14000, 30500], [26500, 9000], [20000, 52500]].forEach((c) => { for (let i = 0, k = 0; i < 3 && k < 30; k++) { const x = c[0] + r.range(-1700, 1700), z = c[1] + r.range(-1700, 1700); if (!this._deep(x, z, 900)) continue; i++; add({ type: 'trawler', route: circ(x, z, r.range(350, 750), r.range(250, 600), 9, r() * 3), at: r() }); } });
      [[11300, -8600], [11700, 4600], [11500, 13800]].forEach((c) => { for (let i = 0, k = 0; i < 6 && k < 60; k++) { const x = c[0] + r.range(-1100, 1100), z = c[1] + r.range(-1500, 1500); if (!this._deep(x, z, 420)) continue; i++; const a = r() * 6.283; add({ type: 'yacht', route: [0, 2.1, 4.2].map((q) => [x + Math.cos(a + q) * 380, z + Math.sin(a + q) * 380]), at: r(), tint: TINT.yacht[i % 4] }); } });
      // gas platforms with a flare, and the supply boat of one
      [[24500, 1200, 0.5], [26800, -1500, 2.2], [30500, 33500, 1]].forEach((q) => { if (this._deep(q[0], q[1], 300)) add({ type: 'rig', x: q[0], z: q[1], yaw: q[2], speed: 0 }); });
    }
    _hoses() { // four hoses between the supply ship and the destroyer beside it
      const mk = (f) => { const P = []; for (let i = 0; i <= 16; i++) { const t = i / 16; P.push(new V3(14.6 + (43.5 - 14.6) * t, 30.5 + (13.5 - 30.5) * t - Math.sin(t * PI) * 5 - Math.abs(Math.sin(t * PI * 3)) * 2.4, -f)); } return new T.TubeGeometry(new T.CatmullRomCurve3(P), 34, 0.3, 5); }, m = this.hose = new T.Group(), mt = new T.MeshStandardMaterial({ color: 0x17191b, roughness: 0.8 }); [-36, -14, 30].forEach((f) => m.add(new T.Mesh(mk(f), mt))); this.scene.add(m);
    }

    // ---------- steering
    _station(s, jump) { // the place of a ship in a formation
      const l = s.lead, c = Math.cos(l.yaw), q = Math.sin(l.yaw), x = l.x + s.off[0] * c - s.off[1] * q, z = l.z - s.off[0] * q - s.off[1] * c; if (jump) { s.x = x; s.z = z; s.yaw = l.yaw; } return [x, z];
    }
    _sail(dt) {
      const near0 = this.foe; this.t += dt; const E = this.ships;
      for (let n = 0; n < E.length; n++) {
        const s = E[n], S = s.S; if (S.fixed || s.anchor) { this._rock(s, dt); continue; }
        if (!s.alive) { s.v *= Math.exp(-dt / (S.L > 60 ? 14 : 4)); s.w *= Math.exp(-dt / 6); }
        else if (!s.hand) {
          let tx, tz, want = s.speed; if (s.target) { tx = s.target.x; tz = s.target.z; want = s.rush || S.top; }
          else if (s.lead && s.lead.alive) { const l = s.lead, p = this._station(s), fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw), along = (p[0] - s.x) * fx + (p[1] - s.z) * fz; if (s.close) { /* side by side: held exactly */ const k = 1 - Math.exp(-dt * 0.6); s.x += l.vx * dt + (p[0] - s.x - l.vx * dt) * k; s.z += l.vz * dt + (p[1] - s.z - l.vz * dt) * k; s.yaw += turn(l.yaw - s.yaw) * k; s.v = l.v; s.w = l.w; this._trace(s, dt); this._rock(s, dt); continue; } const ahead = 60 + S.R * 0.8; tx = p[0] + fx * ahead; tz = p[1] + fz * ahead; want = clamp(l.v + along * 0.05, 1, S.top); }
          else if (s.route) { const R = s.route, p = R[s.i], d = hyp(p[0] - s.x, p[1] - s.z); if (d < S.R * 1.15 + 20) s.i = (s.i + 1) % R.length; tx = p[0]; tz = p[1]; if (s.lead && !s.lead.alive) s.lead = null; }
          else { tx = s.x - Math.sin(s.yaw) * 500; tz = s.z - Math.cos(s.yaw) * 500; want = s.lead ? 2 : want; }
          let to = Math.atan2(s.x - tx, s.z - tz); if (s.jink) to += Math.sin(this.t * 0.23 + s.ph) * s.jink * (0.6 + 0.4 * Math.sin(this.t * 0.071 + s.ph * 2)); if (s.dodge > 0) { s.dodge -= dt; to += Math.sin(this.t * 0.42 + s.ph) * 0.9; want = S.top; }
          s.v += clamp(want - s.v, -S.acc * dt, S.acc * dt); const mx = Math.max(s.v, 0.5) / S.R, w = clamp(turn(to - s.yaw) * 0.6, -mx, mx); s.w += (w - s.w) * Math.min(1, dt / (S.L > 60 ? 4 : 0.8)); s.yaw += s.w * dt;
        }
        s.vx = -Math.sin(s.yaw) * s.v; s.vz = -Math.cos(s.yaw) * s.v; if (!s.hand) { s.x += s.vx * dt; s.z += s.vz * dt; }
        this._trace(s, dt); this._rock(s, dt);
      }
    }
    _trace(s, dt) { // where it has been: [x, z, way made, time]
      const Q = s.tr, seg = s.wl / (NODES - 2), l = Q[0]; s.way = (s.way || 0) + (s.hand && s.ox != null ? hyp(s.x - s.ox, s.z - s.oz) : s.v * dt); s.ox = s.x; s.oz = s.z; if (!l || s.way - l[2] >= seg) { const o = Q.length >= NODES ? Q.pop() : [0, 0, 0, 0]; o[0] = s.x; o[1] = s.z; o[2] = s.way; o[3] = this.t; Q.unshift(o); }
    }
    _rock(s, dt) { // rolling in the swell, leaning in turns, bow up at speed, going down
      const S = s.S, k = S.sea, t = this.t + s.seed, sp = clamp(s.v / 18, 0, 1.3), q = S.L > 100 ? 0.5 : S.L > 40 ? 0.9 : 1.7;
      s.roll = k * (0.026 * Math.sin(t * q) + 0.016 * Math.sin(t * q * 1.7 + 1)) + s.w * s.v * (S.L > 40 ? -0.035 : 0.075); s.pitch = k * 0.016 * Math.sin(t * q * 1.3 + 2); s.heave = k * 0.22 * Math.sin(t * q * 1.1 + 4);
      if (S.lift) { s.pitch += S.lift * sp + (S.L < 30 ? Math.abs(Math.sin(t * 3.1)) * 0.035 * sp : 0); s.heave += S.L * 0.012 * sp; } if (S.sail) { const W = wind(), c = Math.cos(s.yaw), n = Math.sin(s.yaw); s.roll += -0.24 * (W.x * c - W.z * n); }
      if (s.sink != null) { s.sink += dt; const e = s.sink / s.sinkT, a = smooth(0, 0.7, e); s.roll += s.list * a; s.pitch += s.trim * smooth(0.25, 1, e); s.heave -= (s.M.box[1][1] + S.L * 0.5 * Math.abs(Math.sin(s.trim))) * Math.pow(clamp((e - 0.18) / 0.82, 0, 1), 1.6) * 1.05; }
      this._place(s);
    }

    // ---------- every frame
    update(dt, cam, fight) {
      if (!this.ok) return; this.cam.copy(cam); const g = G.game, f = g.flight, fx = G.fx, fly = g.state === 'fly' && f && !f.crashed; this._sail(dt);
      const E = this.ships, W = wind(), A = this.api; let soot = 0;
      for (let n = E.length - 1; n >= 0; n--) {
        const s = E[n], S = s.S, M = s.M || (s.M = model(s.type)), d = hyp(s.x - cam.x, s.z - cam.z, cam.y); s.d = d;
        if (s.sink != null) { this._burning(s, dt, d); if (s.sink > s.sinkT) { if (s.story || s.hand) this.remove(s); else { s.sink = null; s.gone = 260 + rnd() * 120; } } continue; }
        if (s.gone != null) { s.gone -= dt; if (s.gone < 0 && hyp(s.home[0] - cam.x, s.home[1] - cam.z) > 14000) this._again(s); continue; }
        if (s.fire > 0) { s.fire -= dt; if (d < 9000 && rnd() < dt * 5) this._smoke(s, 0.14); }
        if (S.smoke && !s.anchor && M.marks.stack && d < 6500 && soot < 5) { soot++; s.smokeT -= dt; if (s.smokeT < 0) { s.smokeT = 0.45; this._at(s, M.marks.stack, _a); const k = S.smoke; fx.smoke.spawn(_a.x, _a.y + 1, _a.z, s.vx * 0.5 + W.x * 4, 3, s.vz * 0.5 + W.z * 4, 5 + rnd() * 3, 2.2 * k + 0.6, 13 * k + 3, 0.2, 0.19, 0.18, 0.15, 0.25, -0.25); } }
        if (S.spray && s.v > 9 && d < 2600) { s.sprT = (s.sprT || 0) - dt; if (s.sprT < 0) { s.sprT = 0.07; const sd = rnd() < 0.5 ? 1 : -1; this._at(s, [sd * S.B * 0.4, 0.5, -S.L * (0.05 + 0.25 * rnd())], _a); const c = Math.cos(s.yaw) * sd, q = -Math.sin(s.yaw) * sd, k = S.L / 14; fx.smoke.spawn(_a.x, _a.y, _a.z, s.vx * 0.6 + c * 5, 2.5 + rnd() * 2, s.vz * 0.6 + q * 5, 0.7 + rnd() * 0.4, 0.8 * k, 3 * k, 1, 1, 1, 0.4, 1.2, 7, -0.45); } }
        if (s.type === 'rig' && d < 12000) { this._at(s, M.marks.flare, _a); for (let i = 0; i < 2; i++) fx.fire.spawn(_a.x + rnd(), _a.y + 1, _a.z + rnd(), W.x * 6, 9 + rnd() * 6, W.z * 6, 0.5 + rnd() * 0.45, 3, 7.5, 1, 0.6, 0.2, 0.8, 0.4, -6); if (rnd() < dt * 3) fx.smoke.spawn(_a.x + 3, _a.y + 13, _a.z, W.x * 7, 5, W.z * 7, 7, 4, 20, 0.13, 0.12, 0.11, 0.2, 0.2, -0.3); }
        if (s.chase && s.lead && s.lead.alive && d < 5200) { s.gunT -= dt; if (s.gunT < 0) { s.gunT = 7 + rnd() * 9; s.burst = 7; } if (s.burst > 0) { s.bt = (s.bt || 0) - dt; if (s.bt < 0) { s.bt = 0.13; s.burst--; this._warn(s); } } }
        if (s.drill && d < 9500) this._drill(s, dt, d);
        if (s.side === 'enemy') { const r = fly ? hyp(f.pos.x - s.x, f.pos.z - s.z) : 1e9; if (r < 5200) s.dodge = S.L < 60 ? 3 : 0; if (S.armed && r < 4300 && f.pos.y < 3200 && (s.fire2 || fight)) this._flak(s, dt, r); }
      }
      this._shots(dt);
    }
    _at(s, p, o) { return o.set(p[0], p[1], p[2]).applyEuler(_e.set(s.pitch, s.yaw, s.roll, 'YXZ')).add(s.pos); }
    _again(s) { s.gone = null; s.alive = true; [s.x, s.z, s.yaw, s.i, s.hp] = s.home; s.burn = s.fire = 0; s.v = s.speed; s.tr.length = 0; if (s.lead) this._station(s, 1); if (s.lead0) { s.lead = s.lead0; this._station(s, 1); } this._place(s); }
    _smoke(s, k) { const L = s.S.L, p = this._at(s, [(rnd() - 0.5) * s.S.B * 0.5, 4 + L * 0.05 * rnd(), (s.hitZ || 0) + (rnd() - 0.5) * L * 0.3], _a), q = clamp(L / 90, 0.3, 1.6); const W = wind(), c = 0.13 + rnd() * 0.10; G.fx.smoke.spawn(p.x, p.y, p.z, W.x * (5 + rnd() * 5), 10 + rnd() * 7, W.z * (5 + rnd() * 5), 11 + rnd() * 9, 5 * q, (40 + rnd() * 22) * q, c, c * 0.95, c * 0.9, k * 1.9, 0.10, -0.5, rnd() < 0.4 ? 1.1 : 0.2, 1.6); if (rnd() < 0.6) G.fx.flame(p.x, p.y, p.z, 7 * q, 0, 8, 0); }
    _burning(s, dt, d) {
      const e = s.sink / s.sinkT, L = s.S.L; s.burn = Math.min(0.9, s.burn + dt * 0.1); if (d > 16000) return; if (e < 0.82 && rnd() < dt * (L > 60 ? 9 : 7)) this._smoke(s, 0.18);
      if (s.S.armed && e < 0.5 && rnd() < dt * 0.16) { this._at(s, [0, 8, (rnd() - 0.5) * L * 0.7], _a); G.fx.explosion(_a, 26, this.cam, { air: true }); G.audio.explosion(d, 0.5, _a); }
      if (d < 2600 && rnd() < dt * 0.45) G.audio.sinking(s.pos, L);
      if (e > 0.2 && rnd() < dt * 3) { this._at(s, [0, 0, (rnd() - 0.5) * L], _a); G.fx.smoke.spawn(_a.x, G.SEA + 1, _a.z, (rnd() - 0.5) * 6, 3, (rnd() - 0.5) * 6, 3, 3, 12, 1, 1, 1, 0.35, 0.8, 2, -0.45); } // air bursting out of the hull
      if (e > 0.9 && !s.boil) { s.boil = true; G.fx.impacts.foam.add(s.x, s.z, clamp(L * 0.5, 9, 75), 0.9); }
    }
    _shot(p, v, life, hit) { this.shells.push({ p: p.clone(), v: v.clone(), t: life, hit }); }
    _warn(s) { // a burst across the smuggler's bow
      const l = s.lead, T0 = 1.1, a = this._at(s, [0, 4.1, -10], new V3()), tx = l.x + l.vx * (T0 + 0.9) + (rnd() - 0.5) * 9, tz = l.z + l.vz * (T0 + 0.9) + (rnd() - 0.5) * 9, v = new V3((tx - a.x) / T0, (G.SEA - a.y) / T0 + 4.9 * T0, (tz - a.z) / T0); G.fx.fire.spawn(a.x, a.y, a.z, v.x, v.y, v.z, T0, 0.55, 0.45, 1, 0.5, 0.15, 1, 0, 9.81); G.fx.flame(a.x, a.y, a.z, 0.8); this._shot(a, v, T0, 0.7); G.audio.gun(a, 0.4);
    }
    _drill(s, dt, d) { // gunnery at a patch of sea far ahead, and now and then a missile sent up and blown up high over the sea
      const M = s.M.marks; s.gunT -= dt; if (s.gunT < 0 && M.gun) { s.salvo = (s.salvo || 0) + 1; s.gunT = s.salvo % 4 ? 2.6 : 24 + rnd() * 16; const a = this._at(s, M.gun, new V3()), h = s.yaw + (rnd() - 0.5) * 0.12, R = 2600 + rnd() * 500, T0 = 7, v = new V3(-Math.sin(h) * R / T0, 4.9 * T0, -Math.cos(h) * R / T0), q = v.clone().normalize(); if (!this._deep(a.x + v.x * T0, a.z + v.z * T0, 150) || hyp(a.x + v.x * T0 - G.CARRIER.x, a.z + v.z * T0 - G.CARRIER.z) < 1200 || this.ships.some((o) => hyp(o.x - a.x - v.x * T0, o.z - a.z - v.z * T0) < 500)) return;
        for (let i = 0; i < 5; i++) G.fx.boil(a.x + q.x * i * 2, a.y + q.y * i * 2, a.z + q.z * i * 2, q.x * 26, 3, q.z * 26, 2.4 + rnd(), 2.2, 13, i < 2 ? 1.7 : 0.9, 6, 0.55, 0.6, 1.6, -0.2); G.fx.flame(a.x, a.y, a.z, 8, q.x * 20, q.y * 20, q.z * 20); G.audio.gun(a, 3); this._shot(a, v, T0, 3); }
      s.mslT = (s.mslT == null ? 18 : s.mslT) - dt; if (s.mslT < 0 && M.vls && d > 500) { s.mslT = 75 + rnd() * 50; this.launch(s); }
    }
    launch(s) {
      const p = this._at(s, s.M.marks.vls, new V3()), a = Math.atan2(s.x - this.cam.x, s.z - this.cam.z), m = G.buildMissile(); this.scene.add(m); this.rockets.push({ m, p, v: new V3(0, 30, 0), dir: new V3(Math.sin(a + 0.5) * 0.75, 0.9, Math.cos(a + 0.5) * 0.75).normalize(), t: 0 }); G.audio.whoosh(p); for (let i = 0; i < 14; i++) { const q = rnd() * 6.283; G.fx.boil(p.x, p.y, p.z, Math.cos(q) * 11, 2 + rnd() * 7, Math.sin(q) * 11, 4 + rnd() * 4, 2.5, 18, 0.9, 4, 0.78, 0.6, 1.2, -0.2); }
    }
    _flak(s, dt, r) {
      const g = G.game, f = g.flight; s.aaT = (s.aaT == null ? 1.5 : s.aaT) - dt; if (s.aaT > 0) return; const big = s.S.L > 100; s.aaT = (big ? 1.5 : 2.3) * (0.7 + rnd() * 0.6); const tt = Math.hypot(r, f.pos.y) / 760, err = Math.max(90, (g.diff ? g.diff.flakErr : 200) * 1.25), at = new V3((rnd() - 0.5) * 2, (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 2).multiplyScalar(err).add(f.pos).addScaledVector(f.vel, tt); g.flakBursts.push({ t: tt, p: at });
      const a = this._at(s, s.M.marks.gun, _a).clone(); for (let i = 0; i < 5; i++) { const e = 20 + err * 0.5, v = new V3(at.x + (rnd() - 0.5) * e, at.y + (rnd() - 0.5) * e, at.z + (rnd() - 0.5) * e).sub(a).divideScalar(tt); G.fx.fire.spawn(a.x + v.x * i * 0.05, a.y + v.y * i * 0.05, a.z + v.z * i * 0.05, v.x, v.y, v.z, tt, 1.1, 0.8, 1, 0.45, 0.15, 1, 0, 0); } G.fx.flame(a.x, a.y, a.z, 3); for (let i = 0; i < (big ? 1 : 4); i++) G.audio.gun(a, big ? 1.4 : 0.8, i * 0.13);
    }
    _shots(dt) {
      for (let i = this.shells.length - 1; i >= 0; i--) { const q = this.shells[i]; q.t -= dt; q.v.y -= 9.81 * dt; q.p.addScaledVector(q.v, dt); if (q.t > 0 && q.p.y > G.SEA) continue; this.shells.splice(i, 1); q.p.y = G.SEA; const d = this.cam.distanceTo(q.p); if (d > 12000) continue; if (q.hit > 2) { G.fx.impacts.strike(q.p, 20); G.audio.explosion(d, 0.3, q.p, 'water'); } else for (let k = 0; k < 4; k++) G.fx.smoke.spawn(q.p.x, G.SEA, q.p.z, (rnd() - 0.5) * 2, 7 + rnd() * 6, (rnd() - 0.5) * 2, 0.9 + rnd() * 0.4, 0.5, 2.4, 1, 1, 1, 0.5, 0.6, 12, -0.45); }
      for (let i = this.rockets.length - 1; i >= 0; i--) {
        const q = this.rockets[i]; q.t += dt; const sp = Math.min(620, 30 + q.t * q.t * 42), e = smooth(0.9, 2.6, q.t); _a.set(0, 1, 0).lerp(q.dir, e).normalize(); q.v.copy(_a).multiplyScalar(sp); const st = sp * dt; for (let k = 0; k < 3; k++) { const u = k / 3; G.fx.trail(q.p.x + _a.x * (st * u - 5), q.p.y + _a.y * (st * u - 5), q.p.z + _a.z * (st * u - 5), 2.4, 0.5, 11); } q.p.addScaledVector(q.v, dt); q.m.position.copy(q.p); q.m.lookAt(q.p.x - _a.x, q.p.y - _a.y, q.p.z - _a.z); if (q.t < 7) G.fx.flame(q.p.x - _a.x * 4, q.p.y - _a.y * 4, q.p.z - _a.z * 4, 4);
        if (q.t > 9) { this.scene.remove(q.m); this.rockets.splice(i, 1); G.fx.explosion(q.p, 24, this.cam, { air: true }); G.audio.explosion(this.cam.distanceTo(q.p), 0.3, q.p); }
      }
    }

    // ---------- hits
    _local(s, p) { const dx = p.x - s.x, dz = p.z - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [dx * c - dz * n, p.y - s.pos.y, dx * n + dz * c]; } // metres to starboard, up, towards the stern
    _top(s, z) { const M = s.M || (s.M = model(s.type)), b = M.box; return M.top[clamp(Math.floor((z - b[0][2]) / (b[1][2] - b[0][2]) * PROF), 0, PROF - 1)]; }
    touch(p, r) { // the ship that a point within r metres would strike
      if (!this.ok || p.y > 130) return null; for (const s of this.ships) { if (s.gone != null || (s.sink != null && s.sink > s.sinkT * 0.6)) continue; const S = s.S; if (Math.abs(p.x - s.x) > S.L * 0.6 + r || Math.abs(p.z - s.z) > S.L * 0.6 + r) continue; const q = this._local(s, p), M = s.M || (s.M = model(s.type)), b = M.box, k = (q[2] - b[0][2]) / (b[1][2] - b[0][2]) * PROF; if (k < -r || k > PROF + r || Math.abs(q[0]) > Math.min(b[1][0], S.B * 0.55) + r) continue; if (q[1] < M.top[clamp(Math.floor(k), 0, PROF - 1)] + r) return s; } return null;
    }
    // what a blast at p with damage radius R does to the ships there; gives back the ones it reached
    hit(p, R) {
      const out = []; if (!this.ok) return out; this.ships.slice().forEach((s) => {
        if (!s.alive || Math.abs(p.x - s.x) > R + s.S.L || Math.abs(p.z - s.z) > R + s.S.L) return; const q = this._local(s, p), z = clamp(q[2], -s.S.L / 2, s.S.L / 2), d = hyp(Math.max(0, Math.abs(q[0]) - s.S.B / 2), Math.max(0, q[1] - this._top(s, z)), q[2] - z); if (d > R * 0.9) return;
        const k = 1 - d / (R * 0.9), dmg = 125 * (R / 50) * (d < 2 ? 1 : k * k * 0.75); out.push(s); s.hitZ = z; this.hurt(s, dmg);
      }); return out;
    }
    hurt(s, dmg) {
      if (!s.alive) return; s.hp -= dmg; s.burn = clamp(0.5 * (1 - s.hp / s.maxHp), s.burn, 0.5); if (dmg > 12) s.fire = Math.max(s.fire || 0, 25); s.dodge = s.S.L < 60 ? 12 : 0; if (s.onHit) s.onHit(s, dmg);
      if (s.hp > 0) { if (!s.story && dmg > 12) this.api.msg(s.name + ' hit — ' + Math.round(100 * s.hp / s.maxHp) + '% left', ''); return; }
      s.alive = false; const L = s.S.L; s.sink = 0; s.boil = false; s.sinkT = s.S.fixed ? 60 : clamp(L * 0.42, 7, 75); s.list = (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.6); s.trim = (rnd() < 0.5 ? -1 : 1) * (L > 60 ? 0.08 + rnd() * 0.22 : 0.3 + rnd() * 0.3); if (s.S.fixed) { s.trim *= 0.5; s.list *= 0.5; } if (s.lead) s.lead0 = s.lead;
      if (this.t - (this.bangT || -9) > 0.15) this.bangs = 0; this.bangT = this.t; _a.set(s.x, G.SEA + 6, s.z); if (this.bangs++ < 5) { G.fx.explosion(_a, clamp(L * 0.5, 20, 75), this.cam, { air: true }); G.audio.explosion(this.cam.distanceTo(_a), clamp(L / 90, 0.4, 1.4), _a); } // a nuclear blast reaches dozens at once
      if (s.onSink) s.onSink(s); if (s.story) return; const A = this.api; if (s.side === 'enemy') { A.earn(s.S.pay, s.name + ' sunk'); A.msg(s.name + ' sunk', 'big'); } else if (s.side === 'ally') A.earn(-Math.round(s.S.pay * 0.4), 'You sank one of your own ships'); else if (s === this.gofast) { A.earn(s.S.pay, 'Smuggler boat stopped'); } else A.earn(-Math.round(s.S.pay * 0.3), 'You sank a ' + s.name.toLowerCase());
    }

    // ---------- last thing before a frame is drawn: who is in the picture, and how finely
    view(cam) {
      if (!this.ok) return; const C = cam.position, k = this.w.lodK || 1; _fr.setFromProjectionMatrix(_pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.sets.forEach((q) => { q.n0 = 0; q.n1 = 0; q.n2 = 0; }); const WK = this.wakes; WK.length = 0; const sp = this._sp || (this._sp = new T.Sphere());
      const lit = G.Sky.lamps > 0.01, L = this.lampMesh.geometry.attributes; let nl = 0;
      const wake = (s, d) => { if (s.v < 0.6 && !s.fading) return; if (d < 26000) WK.push([d, s]); };
      for (const s of this.ships) {
        if (s.gone != null) continue; const S = s.S, d = Math.hypot(s.x - C.x, C.y - G.SEA, s.z - C.z); if (d > REACH) continue; const wl = s.wl * 0.5; sp.center.set(s.x + Math.sin(s.yaw) * wl, G.SEA, s.z + Math.cos(s.yaw) * wl); sp.radius = wl + S.L; if (_fr.intersectsSphere(sp)) wake(s, d);
        sp.center.set(s.x, G.SEA + S.L * 0.1, s.z); sp.radius = Math.max(S.L * 0.62, 45); if (S.L * 900 * k < d || !_fr.intersectsSphere(sp)) continue;
        const Q = this.sets.get(s.type), lv = d < (S.L * 4 + 150) * k ? 2 : d < (S.L * 22 + 300) * k ? 1 : 0, m = Q.ms[lv], i = Q['n' + lv]; if (i >= Q.n) continue; Q['n' + lv]++; _m.compose(s.pos, _q.setFromEuler(_e.set(s.pitch, s.yaw, s.roll, 'YXZ')), _s); _m.toArray(m.instanceMatrix.array, i * 16); const a = m.geometry.attributes.iTint.array; a[i * 4] = s.tint.r; a[i * 4 + 1] = s.tint.g; a[i * 4 + 2] = s.tint.b; a[i * 4 + 3] = s.burn;
        if (lit && s.alive) nl = this._lamps(Q.M, _m, L, nl, d);
      }
      this.sets.forEach((Q) => Q.ms.forEach((m, i) => { const n = Q['n' + i]; m.count = n; m.visible = n > 0; if (n) { const a = m.geometry.attributes.iTint; [m.instanceMatrix, a].forEach((b) => { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; }); } }));
      const K = this.carrier, M = near.carrier; { const d = Math.hypot(K.x - C.x, C.y, K.z - C.z); K.wl = 320 + 8 * 105; if (d < REACH) wake(K, d); if (this.w.carrierMesh) this.w.carrierMesh.geometry.setDrawRange(0, DATA.carrier.cut[d < 2600 * k ? 2 : 0]); if (lit && M) { _m.makeTranslation(K.x, G.SEA, K.z); nl = this._lamps(M, _m, L, nl, d); } }
      (G.game.subs || []).forEach((q) => { if (!q.alive || q.depth > 0.25) { if (q.nv) q.nv.tr.length = 0; return; } const s = q.nv || (q.nv = { type: 'sub', S: TYPES.sub, tr: [], seed: q.a * 9, way: 0, wl: 700, v: 7, pow: 1, hand: true }), p = q.m.position; s.x = p.x; s.z = p.z; _a.set(0, 0, -1).applyQuaternion(q.m.quaternion); s.yaw = Math.atan2(-_a.x, -_a.z); s.pow = 0.8 * (1 - q.depth * 4); this._trace(s, 0); const d = p.distanceTo(C); if (d < 16000) wake(s, d); });
      this._ribbons(WK); const o = this.oiler, t = this.thirsty; if (this.hose) { const on = o && t && o.alive && t.alive && t.lead === o && o.d < 5000 && Math.abs(turn(t.yaw - o.yaw)) < 0.03; this.hose.visible = !!on; if (on) { this.hose.position.copy(o.pos); this.hose.rotation.y = o.yaw; } }
      this.lampMesh.visible = nl > 0; if (nl) { this.lampMesh.geometry.setDrawRange(0, nl); [L.position, L.to, L.col, L.info].forEach((a) => { a.clearUpdateRanges(); a.addUpdateRange(0, nl * 3); a.needsUpdate = true; }); }
      this.wk.U.uT.value = this.t; this.wk.U.uSunW.value.copy(G.SUN);
    }
    _lamps(M, m, L, n, d) { const Q = M.lamps; for (let i = 0; i < Q.length && n < LAMPS; i++) { const q = Q[i]; if (d > 9000 && q[6] < 1) continue; _a.set(q[0], q[1], q[2]).applyMatrix4(m); _a.toArray(L.position.array, n * 3); _a.toArray(L.to.array, n * 3); L.col.array.set([q[3], q[4], q[5]], n * 3); L.info.array.set([q[6] * 1.5, 0, -1], n * 3); n++; } return n; }
    _ribbons(WK) {
      const w = this.wk, D = w.trk.image.data, now = this.t; if (WK.length > MAXW) { WK.sort((a, b) => a[0] - b[0]); WK.length = MAXW; }
      WK.forEach((e, r) => {
        const s = e[1], S = s.S, Q = s.tr, L = S.L, fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), way = s.way || 0; let j = 0;
        for (let i = 0; i < ROWS; i++) {
          const d = (s.wl) * Math.pow(i / (ROWS - 1), 1.75) - B0(S) * (1 - i / (ROWS - 1)), b = d - L / 2, k = (r * ROWS + i) * 4; let x, z, t = 0; // d: metres behind the bow, b: behind the middle
          if (s.still) { x = s.x - fx * b; z = s.z - fz * b; t = Math.max(0, b) / s.v; }
          else if (b <= 0 || !Q || !Q.length) { x = s.x - fx * b; z = s.z - fz * b; }
          else {
            while (j < Q.length && way - Q[j][2] < b) j++; const q1 = Q[j], q0 = j ? Q[j - 1] : null, d0 = q0 ? way - q0[2] : 0, x0 = q0 ? q0[0] : s.x, z0 = q0 ? q0[1] : s.z, t0 = q0 ? now - q0[3] : 0;
            if (q1) { const d1 = way - q1[2], u = d1 > d0 ? (b - d0) / (d1 - d0) : 0; x = x0 + (q1[0] - x0) * u; z = z0 + (q1[1] - z0) * u; t = t0 + (now - q1[3] - t0) * u; } else { const l = Q[Q.length - 1], p = Q[Math.max(0, Q.length - 2)], ex = Q.length > 1 ? l[0] - p[0] : -fx, ez = Q.length > 1 ? l[1] - p[1] : -fz, n = hyp(ex, ez) || 1, o = b - (way - l[2]); x = l[0] + ex / n * o; z = l[1] + ez / n * o; t = 999; }
          }
          D[k] = x; D[k + 1] = z; D[k + 2] = d; D[k + 3] = t;
        }
        const A = w.A.array, C = w.C.array; A[r * 4] = r; A[r * 4 + 1] = L; A[r * 4 + 2] = S.B; A[r * 4 + 3] = Math.max(s.v, 1); C[r * 4] = s.seed; C[r * 4 + 1] = s.pow * smooth(0.5, 3.5, s.v) * (s.sink != null ? 1 - smooth(0.5, 0.9, s.sink / s.sinkT) : 1); C[r * 4 + 2] = s.still ? now * s.flow : way; C[r * 4 + 3] = clamp(L * 0.13, 3, 34);
      });
      w.g.instanceCount = WK.length; w.m.visible = WK.length > 0; if (WK.length) { w.A.needsUpdate = w.C.needsUpdate = w.trk.needsUpdate = true; }
    }
  }
  const B0 = (S) => Math.min(6, S.B * 0.4); // the ribbon starts a little ahead of the bow

  G.Navy = Navy; Navy.load = load; Navy.model = model; Navy.TYPES = TYPES; Navy.ready = () => !!DATA;
})();
