// People: Haimouni (in his flight suit or at home) and Yoshi. Real human bodies, faces, hair and clothes (js/peopledata.js, built by
// tools/people from public-domain MakeHuman data) over one skeleton, a gait recorded from real people (js/gait.js), and a set of
// things they can do. Used on foot, in the car and round the house.
//
//   const p = G.Person('pilot' | 'haimouni' | 'yoshi');  scene.add(p.root);   // feet at y = 0, facing +z, metres
//   p.update(dt, { v: speed in m/s, turn: rad/s, air: bool, act: name or null, look: [yaw, pitch], talk: bool, smile: 0..1 })   every frame; moving root is up to you
//   act: 'sit', 'type' (sitting, at a laptop), 'drive', 'garden' (kneeling, hands in the flowers), 'water', 'pick', 'talk', 'wave', 'sleep' (lying on the back)
//   p.hand(side, v) / p.foot(side, v)   side -1 is x < 0 (their right), 1 is x > 0; v: a point in root's own coordinates to reach for, or null to let go
//   p.showHand(side, on)   hide a hand where something else draws it;  p.head: the head with its hair, eyes and glasses, to hide in first person
//   p.bones: hips spine chest neck head, armL foreL handL fingL tipL thumbL thighL shinL footL toeL and the same with R   (L is x > 0)
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, PI = Math.PI, ss = G.smoothstep, D = G.PEOPLE;
  const A0 = 0.49, EY = [0.0312, 0.0125, 0.0705]; // arms are modelled held a little away from the body; where the glasses expect the eyes
  const LOOK = { pilot: { him: true, scale: 1 }, haimouni: { him: true, scale: 1 }, yoshi: { him: false, scale: 0.935 }, crew: { him: true, scale: 1 }, aircrew: { him: true, scale: 1 } }; // the last two sit on the flight deck (js/crewdata.js, js/copilot.js)
  const BIN = [D.bin, G.CREW && G.CREW.bin], BUF = []; D.bin = null; if (G.CREW) { Object.assign(D.who, G.CREW.who); Object.assign(D.img, G.CREW.img); G.CREW = null; }
  const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' }; ['L', 'R'].forEach((s) => Object.assign(PARENT, { ['arm' + s]: 'chest', ['fore' + s]: 'arm' + s, ['hand' + s]: 'fore' + s, ['thigh' + s]: 'hips', ['shin' + s]: 'thigh' + s, ['foot' + s]: 'shin' + s, ['toe' + s]: 'foot' + s, ['fing' + s]: 'hand' + s, ['tip' + s]: 'fing' + s, ['thumb' + s]: 'hand' + s }));

  // ---------- reading the figures
  const MAT = {}, GEO = {}, TEX = {}, once = (o, k, f) => o[k] || (o[k] = f());
  const arr = (r, C) => { const f = r[2] || 0; if (!BUF[f]) { const s = atob(BIN[f]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); BUF[f] = u.buffer; BIN[f] = null; } return new C(BUF[f], r[0], r[1]); };
  const part = (who, n) => { let w = D.who[who], p = w.parts[n]; return typeof p === 'string' ? D.who[p].parts[n] : p; };
  const tex = (k, srgb) => once(TEX, k, () => { const t = new T.Texture(), im = new Image(); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = D.img[k]; return t; });
  const MORPH = ['blink', 'talk', 'smile'];
  function geo(p) {
    const g = new T.BufferGeometry(), n = p.n, q = arr(p.pos, Uint16Array), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = p.lo[i % 3] + q[i] / 65535 * p.rg[i % 3];
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(arr(p.nor, Int8Array), 3, true)); g.setAttribute('uv', new T.BufferAttribute(arr(p.uv, Uint16Array), 2, true));
    g.setAttribute('skinIndex', new T.BufferAttribute(arr(p.si, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(arr(p.sw, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(arr(p.ix, Uint16Array), 1));
    if (p.md) { g.morphAttributes.position = MORPH.map((k) => { const m = p.md[k], ix = arr(m[0], Uint16Array), d = arr(m[1], Int8Array), o = new Float32Array(n * 3); for (let i = 0; i < ix.length; i++) for (let j = 0; j < 3; j++) o[ix[i] * 3 + j] = d[i * 3 + j] / 127 * m[2]; return new T.BufferAttribute(o, 3); }); g.morphTargetsRelative = true; }
    return g;
  }
  // skin with pores and a warm edge to the shadows; cloth with its weave; both only worked out up close
  function mat(kind, p) {
    const o = { map: tex(p.img, true), roughness: { skin: 0.52, head: 0.5, hair: 0.5, fur: 0.8, shoes: 0.45, eyes: 0.12 }[kind] || 0.86 };
    if (kind === 'hair') Object.assign(o, { alphaTest: 0.42, side: T.DoubleSide }); if (kind === 'fur') Object.assign(o, { transparent: true, depthWrite: false, side: T.DoubleSide, alphaTest: 0.03 }); if (kind === 'cloth' || kind === 'shoes') o.side = T.DoubleSide; if (kind === 'eyes') o.color = 0xd8d4d0;
    if (p.nrm) { o.normalMap = tex(p.img + '_n'); o.normalScale = new T.Vector2(0.8, 0.8); }
    const m = new T.MeshStandardMaterial(o), skin = kind === 'skin' || kind === 'head'; if (skin) m.defines.P_SKIN = 1; if (skin || kind === 'cloth') { m.defines.P_PULL = skin ? !/^yoshi/.test(p.img) ? '0.0' : '(abs(position.x) > 0.2 ? 0.045 : 0.0)' : p.skirt ? '0.045' : '0.03'; m.onBeforeCompile = near; } return G.sunShadow(m);
  }
  function near(sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;').replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>
      #if defined(P_PULL) && defined(REV_DEPTH)
        if (isPerspectiveMatrix(projectionMatrix)) gl_Position.z *= gl_Position.w / max(gl_Position.w - P_PULL, 0.01);
      #elif defined(P_PULL) && defined(USE_LOGDEPTHBUF) && defined(USE_LOGDEPTHBUF_EXT) // cloth lies over what is just under it, so that skin never comes through; arms and hands lie over both
        if (vIsPerspective != 0.0) vFragDepth -= P_PULL;
      #elif defined(P_PULL)
        { vec4 q = projectionMatrix * (mvPosition + vec4(0.0, 0.0, P_PULL, 0.0)); gl_Position.z = q.z / q.w * gl_Position.w; }
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; float pH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float pN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(pH(i), pH(i + vec3(1, 0, 0)), f.x), mix(pH(i + vec3(0, 1, 0)), pH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(pH(i + vec3(0, 0, 1)), pH(i + vec3(1, 0, 1)), f.x), mix(pH(i + vec3(0, 1, 1)), pH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float nr = 1.0 - smoothstep(2.0, 5.0, length(vViewPosition)); if (nr > 0.0) {
        #ifdef P_SKIN
          float h = pN(vRest * 900.0) * 0.00007 * nr;
        #else
          float h = pN(vRest * vec3(520.0, 260.0, 520.0)) * 0.00022 * nr;
        #endif
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float d = dot(sx, a); normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * a + dFdy(h) * b)); } }`)
      .replace('#include <opaque_fragment>', `
      #ifdef P_SKIN
        { float f = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight *= mix(vec3(1.0), vec3(1.12, 0.97, 0.92), f * 0.7); }
      #endif
      #include <opaque_fragment>`);
  }

  // ---------- how the body moves through one stride: recorded people (js/gait.js) at five speeds, blended by the speed they go at
  const M = G.GAIT, MN = M.n, MB = M.bones, MC = MB.length * 3, MW = MC + 2, CL = M.clips, MD = (() => { const s = atob(M.bin), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const q = new Int16Array(u.buffer), o = new Float32Array(q.length); for (let i = 0; i < q.length; i++) o[i] = q[i] / 10000; M.bin = null; return o; })();
  const WALKS = 3, TOP = CL[CL.length - 1], RUN0 = 2.1, RUN1 = 2.9; // the first three are walks; between these speeds (in leg lengths per second) a walk becomes a run
  // which two recordings to mix at speed v, how much of the second, and how long the stride is
  const pace = (v, o) => { let i = 0, u = 0; if (v >= RUN0) { if (v < RUN1) { i = WALKS - 1; u = ss(RUN0, RUN1, v); } else { i = WALKS; u = clamp((v - CL[i].v) / (TOP.v - CL[i].v), 0, 1); } } else { while (i < WALKS - 2 && v > CL[i + 1].v) i++; u = clamp((v - CL[i].v) / (CL[i + 1].v - CL[i].v), 0, 1); }
    const a = CL[i], b = CL[i + 1], m = (k) => a[k] + (b[k] - a[k]) * u; o.i = i; o.u = u; o.on = m('on'); o.off = m('off'); o.s = m('s'); o.amp = 1;
    if (v < CL[0].v) { o.amp = Math.sqrt(Math.max(0, v / CL[0].v)); o.s *= o.amp; } else if (v > TOP.v) { const r = v / TOP.v; o.s *= Math.pow(r, 0.55); o.amp = Math.min(1.3, Math.pow(r, 0.4)); o.off -= 0.05 * (o.amp - 1) / 0.3; } else if (v > CL[WALKS - 1].v && v < RUN1) o.s = Math.max(o.s, CL[WALKS - 1].s * Math.sqrt(v / CL[WALKS - 1].v) * (1 - u) + o.s * u); return o; };
  const pose = (o, ph, c) => { const x = (ph - Math.floor(ph)) * MN, j = Math.floor(x), k = x - j, A = o.i * MN, B = A + MN, j0 = (j % MN) * MW + c, j1 = ((j + 1) % MN) * MW + c, p = MD[A * MW + j0], q = MD[B * MW + j0]; return (p + (MD[A * MW + j1] - p) * k) * (1 - o.u) + (q + (MD[B * MW + j1] - q) * k) * o.u; };
  // standing easy: arms hanging with bent elbows, one foot a little turned out
  const IDLE = { hips: [0.01, 0, 0], spine: [-0.015, 0, 0], chest: [0.05, 0, 0], neck: [0.06, 0, 0], head: [-0.07, 0, 0], armL: [0.08, -0.6, -0.36], foreL: [-0.38, 0, 0.16], handL: [-0.25, 0.35, 0.28], armR: [0.05, 0.56, 0.37], foreR: [-0.31, 0, -0.14], handR: [-0.22, -0.35, -0.26], thighL: [-0.02, 0.17, 0.035], shinL: [0.05, 0, 0], footL: [-0.03, 0, -0.03], thighR: [-0.05, -0.1, -0.03], shinR: [0.08, 0, 0], footR: [-0.03, 0, 0.03], toeL: [0, 0, 0], toeR: [0, 0, 0] };

  const _q = new T.Quaternion(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _n = new V3(), _k = new V3(), _m = new T.Matrix4(), _e = new T.Euler(), PC = {}, PA = {}, FEET = ['L', 'R'].map(() => ({ h: new V3(), k: new V3(), a: new V3(), ball: new V3(), qt: new T.Quaternion(), qs: new T.Quaternion(), qf: new T.Quaternion(), low: 0 })), qH = new T.Quaternion(), P = {}; MB.forEach((n) => { P[n] = [0, 0, 0]; }); ['L', 'R'].forEach((s) => ['fing', 'tip', 'thumb'].forEach((n) => { P[n + s] = [0, 0, 0]; }));
  class Person {
    constructor(look) {
      if (!LOOK[look]) look = 'pilot'; const L = LOOK[look], W = D.who[look], him = L.him, root = this.root = new T.Group(), in_ = this.in = new T.Group(), b = this.bones = {}; this.look = look; this.him = him; this.scale = L.scale; in_.scale.setScalar(L.scale); root.add(in_);
      const at = {}; for (const k in W.at) { at[k] = W.at[k]; if (k.endsWith('L')) at[k.slice(0, -1) + 'R'] = [-W.at[k][0], W.at[k][1], W.at[k][2]]; }
      const mk = (n) => { if (b[n]) return b[n]; const q = PARENT[n], o = new T.Bone(), p = q ? at[q] : [0, 0, 0], s = at[n]; (q ? mk(q) : in_).add(o); o.position.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]); return (b[n] = o); }, list = D.bones.map(mk); in_.updateMatrixWorld(true);
      const skel = new T.Skeleton(list, D.bones.map((n) => new T.Matrix4().makeTranslation(-at[n][0], -at[n][1], -at[n][2])));
      this.LT = at.thighL[1] - at.shinL[1]; this.LS = at.shinL[1] - at.footL[1]; this.ank = at.footL[1]; this.ball = at.toeL[2] - at.footL[2]; this.legs = (this.LT + this.LS) / 0.835; this.hh = at.hips[1] - at.thighL[1];
      const head = this.head = new T.Group(); head.position.set(0, 0.055, 0.012); b.head.add(head);
      const skin = (n, par, r, y) => { const p = part(look, n), shared = p.img, m = new T.SkinnedMesh(once(GEO, shared, () => geo(p)), once(MAT, shared, () => mat(n, p))); m.bindMode = 'attached'; m.bind(skel, new T.Matrix4()); m.boundingSphere = new T.Sphere(new V3(0, y, 0), r); m.castShadow = n !== 'fur'; m.receiveShadow = true; if (p.md) m.updateMorphTargets(); par.add(m); return m; };
      this.body = skin('cloth', in_, 1.7, 0.9); skin('shoes', in_, 1.7, 0.9); skin('skin', in_, 1.7, 0.9); this.face = [skin('head', head, 0.6, 0), skin('fur', head, 0.6, 0)]; const hair = skin('hair', head, 0.8, 0), soft = skin('hair', head, 0.8, 0); soft.material = once(MAT, 'soft' + part(look, 'hair').img, () => { const m = mat('hair', part(look, 'hair')); m.alphaTest = 0.02; m.transparent = true; m.depthWrite = false; return m; }); soft.castShadow = false; soft.renderOrder = 2; this.face[1].renderOrder = 1; // the solid strands, then their soft ends
      this.rest = { L: b.armL.position.clone(), R: b.armR.position.clone() };
      // the eyes turn on their own
      const E = W.eye, E0 = (D.who[W.parts.eyes] || W).eye, H = at.head, ep = part(look, 'eyes'); this.eyes = [1, -1].map((s) => { const g = once(GEO, ep.img + s, () => { const q = geo(ep), P = q.attributes.position, I = q.index.array, ix = []; for (let i = 0; i < I.length; i += 3) if (P.getX(I[i]) * s > 0) ix.push(I[i], I[i + 1], I[i + 2]); q.setIndex(ix); q.deleteAttribute('skinIndex'); q.deleteAttribute('skinWeight'); q.translate(-E0[0] * s, -E0[1], -E0[2]); return q; }), e = new T.Mesh(g, once(MAT, ep.img, () => mat('eyes', ep))); e.position.set(E[0] * s, E[1] - H[1] - 0.055, E[2] - H[2] - 0.012); e.receiveShadow = true; head.add(e); return e; });
      if (look === 'pilot') this.glasses();
      this.hw = at.thighL[0]; this.gw = 0; this.vg = 0; this.va = 0; this.low = 0; this.ball_ = [at.toeL[0] - at.footL[0], at.toeL[1] - at.footL[1] - 0.012, this.ball]; this.bone = { shin: at.shinL.map((x, i) => x - at.thighL[i]), foot: at.footL.map((x, i) => x - at.shinL[i]) };
      this.ph = Math.random(); this.t = Math.random() * 20; this.v = 0; this.w = {}; this.lean = 0; this.turn = 0; this.reach = {}; this.lk = [0, 0]; this.blink = 2; this.gz = [0, 0]; this.gT = 0; this.mouth = 0; this.sm = 0; this.gr = [0, 0]; this.pl = [0, 1].map(() => ({ on: false, x: 0, z: 0, ex: 0, ez: 0, w: 0 })); this.update(0.001, {});
    }
    glasses() { // aviators
      const g = new T.Group(), gold = once(MAT, 'gold', () => new T.MeshStandardMaterial({ color: 0xb09040, metalness: 0.9, roughness: 0.25 })), lens = once(MAT, 'lens', () => new T.MeshStandardMaterial({ color: 0x2b2118, metalness: 0.75, roughness: 0.16 }));
      const sh = new T.Shape(), rim_ = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * 2 * PI, dn = Math.max(0, -Math.sin(a)), x = Math.cos(a) * 0.0275 * (1 - 0.18 * dn) - 0.004 * dn, y = Math.sin(a) * (dn ? 0.0265 : 0.0165); rim_.push(new V3(x, y, 0)); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
      [1, -1].forEach((s) => { const l = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false }), lens); l.position.set(0.0325 * s, 0.009, 0.0985); l.rotation.y = s * 0.2; if (s > 0) l.scale.x = -1; g.add(l); l.material.side = T.DoubleSide; const p0 = new V3(0.058 * s, 0.018, 0.092), p1 = new V3(0.083 * s, 0.02, -0.012), e = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, p0.distanceTo(p1), 6), gold); e.position.copy(p0).lerp(p1, 0.5); e.quaternion.setFromUnitVectors(new V3(0, 1, 0), p1.sub(p0).normalize()); g.add(e); const rim = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rim_.slice(0, -1), true), 40, 0.0008, 5, true), gold); rim.position.copy(l.position); rim.rotation.copy(l.rotation); rim.scale.x = l.scale.x; rim.translateZ(0.0006); g.add(rim); });
      const br = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, 0.022, 6), gold); br.rotation.z = PI / 2; br.position.set(0, 0.02, 0.104); g.add(br); const e = this.eyes[0].position; g.position.set(0, e.y - EY[1] - 0.004, e.z - EY[2] + 0.008); g.scale.set(e.x / EY[0] * 1.06, 1, 1); this.head.add(g); this.shades = g;
    }
    hand(side, v) { this.reach[side > 0 ? 'armL' : 'armR'] = v ? (this.reach[side > 0 ? 'armL' : 'armR'] || new V3()).copy(v) : null; }
    foot(side, v) { this.reach[side > 0 ? 'thighL' : 'thighR'] = v ? (this.reach[side > 0 ? 'thighL' : 'thighR'] || new V3()).copy(v).setY(v.y + (this.ank - 0.09) * this.scale) : null; }
    showHand(side, on) { this.bones[side > 0 ? 'handL' : 'handR'].scale.setScalar(on ? 1 : 1e-4); }

    update(dt, o) {
      const b = this.bones, him = this.him; this.t += dt; const t = this.t, e = (k) => 1 - Math.exp(-k * dt), want = Math.max(0, o.v || 0) / this.scale; this.v += (want - this.v) * e(want > this.v ? 9 : 12); const v = this.v < 0.03 ? 0 : this.v;
      // what they are doing fades in and out
      const act = o.act || null, W = this.w; if (act && !W[act]) W[act] = 1e-4; if (act !== this.act) { this.act = act; this.actT = 0; } this.actT += dt; let busy = 0; for (const k in W) { W[k] += ((k === act ? 1 : 0) - W[k]) * e(o.snap ? 1e3 : 5.5); if (W[k] < 1e-3 && k !== act) delete W[k]; else busy = Math.max(busy, W[k]); }
      this.turn += (clamp(o.turn || 0, -6, 6) - this.turn) * e(6); const acc = clamp((want - this.v) * 0.05, -0.1, 0.14); this.lean += (acc - this.lean) * e(8);
      // the recordings give the joints, the speed gives which of them; turning on the spot takes small steps, and whoever stops brings the feet together first
      // (the arms and the back change over from a walk to a run more slowly than the legs)
      this.vg += (v - this.vg) * e(v > this.vg ? 9 : 7); this.va += (this.vg - this.va) * e(4.5); const spin = o.turn || 0, step = (1 - ss(0.1, 0.6, v)) * ss(0.5, 1.6, Math.abs(this.turn)), go = want > 0.05 || v > 0.5, L = this.legs * 0.835, vl = Math.max(this.vg / L, step * 0.45), q = pace(vl, PC), wide = him || vl > RUN0 ? 1 : 0.88; q.s *= wide; q.amp *= wide; pace(Math.max(this.va / L, step * 0.45), PA); const stride = q.s * L;
      if (go && !this.go && this.gw < 0.25) this.ph = Math.random() < 0.5 ? 0.28 : 0.78; this.go = go; // the first step starts from the feet side by side
      const left = (((0.28 - this.ph) % 0.5) + 0.5) % 0.5, end = !go && !step && left > 0.02 && this.gw > 0.05; if (go) this.ph += v * dt / Math.max(0.25, stride); else if (step) this.ph += step * dt * 0.9; else if (end) this.ph += Math.min(left, dt * 1.15); this.ph %= 1;
      this.gw += ((go ? 1 : step ? 0.8 : end ? 0.55 : 0) - this.gw) * e(go ? 9 : 8); const mv = this.gw * (1 - busy), run = ss(RUN0, RUN1, vl) * mv, ph = this.ph, amp = go ? q.amp : Math.max(q.amp, step ? 0.5 : 0.35), still = 1 - this.gw;
      // standing still, the weight rests on one leg and now and then moves to the other
      const air = this.air = (this.air || 0) + ((o.air ? 1 : 0) - (this.air || 0)) * e(12), br = Math.sin(t * 1.45), idle = still * (1 - busy), sway = (Math.tanh(4 * Math.sin(t * 0.19 + Math.sin(t * 0.07))) + 0.1 * Math.sin(t * 0.7) + 0.05 * Math.sin(t * 1.13)) * idle;
      const set = (n, x, y, z) => { const p = P[n]; p[0] = x || 0; p[1] = y || 0; p[2] = z || 0; }, add = (n, x, y, z) => { const p = P[n]; p[0] += x; p[1] += y; p[2] += z; };
      for (let i = 0; i < MB.length; i++) { const n = MB[i], p = P[n], r = IDLE[n], leg = n[0] === 't' || n[0] === 's' && n !== 'spine' || n[0] === 'f' && n[2] === 'o'; for (let j = 0; j < 3; j++) { let x = pose(leg || !i ? q : PA, ph, i * 3 + j); if (leg || i < 3) x = r[j] + (x - r[j]) * (j ? Math.min(1, amp) : amp); p[j] = r[j] + (x - r[j]) * this.gw; } }
      if (!him) { P.hips[2] *= 1.25; P.spine[2] *= 1.2; ['L', 'R'].forEach((S, i) => { P['arm' + S][2] -= (i ? -1 : 1) * 0.03; }); }
      // on top of that: leaning into a start, a stop and a bend, breathing, and looking about
      const bend = clamp(this.turn * v * 0.018, -0.22, 0.22); add('hips', 0.3 * this.lean + 0.03 * run * clamp(v - 4, 0, 3), -0.04 * sway, 0.05 * sway * (him ? 0.8 : 1.15) - bend * 0.5); add('spine', 0.006 * br + this.lean, 0.02 * sway, -0.055 * sway - bend * 0.25); add('chest', 0.012 * br, clamp(this.turn * 0.05, -0.2, 0.2), -0.02 * sway);
      this.lk[0] += (clamp(o.look ? o.look[0] : clamp(this.turn * 0.18, -0.45, 0.45) + idle * 0.45 * Math.sin(t * 0.31) * Math.sin(t * 0.17), -1.1, 1.1) - this.lk[0]) * e(5); this.lk[1] += (clamp(o.look ? o.look[1] : 0.03 * Math.sin(t * 0.4), -0.6, 0.6) - this.lk[1]) * e(5); // look: yaw to their left, pitch up
      add('neck', -this.lk[1] * 0.4, this.lk[0] * 0.4, 0); add('head', -this.lean * 0.7 - this.lk[1] * 0.6, this.lk[0] * 0.6, 0.02 * sway + bend * 0.5);
      ['L', 'R'].forEach((S, i) => { const sd = i ? -1 : 1, free = Math.max(0, -sway * sd); // the leg that carries less bends a little
        add('thigh' + S, -free * 0.2, 0.1 * free * sd, 0); add('shin' + S, free * 0.36, 0, 0); add('foot' + S, -free * 0.16, 0, 0); add('arm' + S, 0.02 * Math.sin(t * 0.53 + i * 2) * idle, 0, sd * 0.012 * br); add('fore' + S, 0.03 * Math.sin(t * 0.41 + i) * idle, 0, 0);
        if (air > 0.001) { const f = (n, x, z) => { const p = P[n + S]; p[0] += (x - p[0]) * air; if (z !== undefined) p[2] += (z - p[2]) * air; }; f('thigh', i ? -0.15 : -0.75); f('shin', i ? 0.6 : 1); f('foot', 0.4); f('arm', -0.12, -sd * 0.2); f('fore', -0.6); }
        const gr = this.reach['arm' + S] && act !== 'type' && act !== 'game' && act !== 'piano' ? 0.85 : 0; this.gr[i] += (gr - this.gr[i]) * e(9); const G_ = Math.max(0.2, this.gr[i], 0.75 * run, HOLDS[act] || 0) + 0.04 * Math.sin(t * 0.6 + sd); set('fing' + S, 0, 0, -sd * G_ * 1.05); set('tip' + S, 0, 0, -sd * G_ * 1.15); set('thumb' + S, 0, 0, -sd * G_ * 0.45); });
      let y = null, dz = 0, lie = 0;
      for (const k in W) { const w = W[k], F = ACT[k]; if (!F) continue; const Q = F(t, this.actT, him, v); for (const n in Q) { if (n === 'y') { y = (y === null ? 0 : y) + Q.y * (k === 'garden' ? this.legs : 1) * w; continue; } if (n === 'z') { dz += Q.z * w; continue; } if (n === 'lie') { lie += Q.lie * w; continue; } const p = P[n], q = Q[n]; if (p) for (let i = 0; i < 3; i++) p[i] += (q[i] - p[i]) * w; } }
      // where the legs put the feet, seen from the hips
      const legs = busy < 0.999, B = this.bone, hx = pose(q, ph, MC) * L * mv * amp + sway * 0.035; qH.setFromEuler(_e.set(P.hips[0], P.hips[1], P.hips[2])); let low = 1e9;
      if (legs) FEET.forEach((f, i) => { const S = i ? 'R' : 'L', sd = i ? -1 : 1, r = (n, a, o) => { const p = P[n + S]; return o.setFromEuler(_e.set(p[0], p[1], p[2])).premultiply(a); }; r('thigh', qH, f.qt); r('shin', f.qt, f.qs); r('foot', f.qs, f.qf);
        f.h.set(sd * this.hw, -this.hh, 0).applyQuaternion(qH); f.k.set(sd * B.shin[0], B.shin[1], B.shin[2]).applyQuaternion(f.qt).add(f.h); f.a.set(sd * B.foot[0], B.foot[1], B.foot[2]).applyQuaternion(f.qs).add(f.k); f.ball.set(sd * this.ball_[0], this.ball_[1], this.ball_[2]).applyQuaternion(f.qf).add(f.a);
        _a.set(0, 0, 1).applyQuaternion(f.qf); const up = clamp(Math.asin(clamp(-_a.y, -1, 1)) - 0.05, 0, 0.8) * (1 - air) * (1 - busy); P['toe' + S][0] = Math.min(P['toe' + S][0], 0) * (1 - ss(0, 0.2, up)) - up; // the toes stay flat as the heel comes up
        _b.set(0, 0.012 - this.ank, -0.06).applyQuaternion(f.qf); f.low = Math.min(f.ball.y, f.a.y + _b.y, f.ball.y + 0.07 * Math.sin(Math.asin(clamp(_a.y, -1, 1)) + up)); low = Math.min(low, f.low); });
      if (legs) { this.low += (low - this.low) * (dt > 0.05 || this.actT < dt * 1.5 ? 1 : e(45)); low = this.low; } const stand = !legs ? 0.96 : -low + pose(q, ph, MC + 1) * L * mv * run * (vl > TOP.v ? 1.15 : 1); b.hips.position.set(hx, y === null ? stand : stand * (1 - busy) + y, dz);
      for (const n in P) { const p = P[n]; b[n].rotation.set(p[0], p[1], p[2]); }
      // a foot on the ground stays exactly where it came down, whatever the body above it does, until it is lifted again
      if (legs) FEET.forEach((f, i) => { const g = this.pl[i], p = (ph + i * 0.5) % 1, p1 = p > 0.9 ? p - 1 : p, on = this.air < 0.1 && busy < 0.5 && (still > 0.6 && !step || p1 > Math.max(0.03, q.on) && p1 < q.off - 0.03), x = f.ball.x + hx, z = f.ball.z;
        if (on && !g.on) { g.x = x + g.ex; g.z = z + g.ez; } else if (on) { const a = spin * dt, x0 = g.x; g.x -= g.z * a; g.z += x0 * a - v * dt; g.ex = clamp(g.x - x, -0.16, 0.16); g.ez = clamp(g.z - z, -0.2 - 0.18 * run, 0.2 + 0.18 * run); if (still > 0.6) { g.x -= g.ex * e(0.5); g.z -= g.ez * e(0.5); } } else { const k = Math.exp(-dt * (5 + 5 * v)); g.ex *= k; g.ez *= k; } g.on = on;
        const w = 1 - busy, dy = on ? clamp(-stand - f.low, still > 0.6 ? -0.05 : -0.05 * (1 - ss(q.off - 0.3, q.off - 0.12, p1)), 0.05) : Math.max(0, -stand - f.low); g.w += (dy - g.w) * (o.snap ? 1 : e(30)); if (this.air < 0.5) this.plant(i ? 'R' : 'L', f, g.ex * w, g.w * w, g.ez * w); });
      ['L', 'R'].forEach((S) => { const sd = S === 'L' ? 1 : -1, r = this.rest[S], soft = him ? 1 - busy : 0, d = clamp(-P['arm' + S][2] * sd / A0, -1.5, 1) * (1 - Math.min(1, Math.abs(P['arm' + S][0]) * 0.6)); b['arm' + S].position.set(r.x - sd * (0.034 + 0.016 * soft) * d, r.y - (0.014 + 0.022 * soft) * d, r.z); }); // the collar bones come down with the arms
      this.in.rotation.x = -lie * PI / 2; this.in.position.y = lie * 0.12;
      // hands and feet that hold on to something
      for (const k in this.reach) if (this.reach[k]) this.ik(k, this.reach[k]);
      // the face: the eyes move in quick jumps, they blink, talk and smile
      this.blink -= dt; const shut = act === 'sleep' ? 1 : this.blink < 0 ? Math.sin(clamp(-this.blink / 0.16, 0, 1) * PI) : 0; if (this.blink < -0.16) this.blink = 1.5 + Math.random() * 4; this.gT -= dt; if (this.gT < 0) { this.gT = 0.6 + Math.random() * 2.6; this.gz = [(Math.random() - 0.5) * 0.34, (Math.random() - 0.5) * 0.12]; }
      const ex = this.gz[0] + clamp((o.look ? o.look[0] : 0) - this.lk[0], -0.35, 0.35); this.eyes.forEach((q) => { q.rotation.x += (-this.gz[1] - q.rotation.x) * e(30); q.rotation.y += (ex - q.rotation.y) * e(30); });
      const say = o.talk || act === 'talk' || act === 'sitTalk' ? clamp(0.45 + 0.5 * Math.sin(t * 11) + 0.4 * Math.sin(t * 17.3 + 1), 0, 1) * (Math.sin(t * 1.3) > -0.6 ? 1 : 0) : 0; this.mouth += (say - this.mouth) * e(18); this.sm += ((o.smile !== undefined ? o.smile : act === 'wave' || act === 'talk' || act === 'sitTalk' ? 0.7 : 0.15) - this.sm) * e(3); this.face.forEach((m) => { const q = m.morphTargetInfluences; q[0] = shut; q[1] = this.mouth * 0.8; q[2] = this.sm; });
    }
    // move an ankle by (x, y, z), seen from the hips: the knee bends to suit, and the foot keeps its angle
    plant(S, f, x, y, z) {
      if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-4) return; const b = this.bones, l1 = f.k.distanceTo(f.h), l2 = f.a.distanceTo(f.k); _c.copy(f.k).sub(f.h).normalize(); _b.copy(f.a).sub(f.k).normalize(); // thigh and shin as they are
      _a.copy(f.a).sub(f.h); _d.set(x, y, z).add(_a); const D = clamp(_d.length(), 0.2, l1 + l2 - 0.002); _d.normalize(); const p = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - p * p)); _n.set(0, 0, 1).applyQuaternion(f.qt).multiplyScalar(0.02).addScaledVector(_c, l1); _n.addScaledVector(_d, -_n.dot(_d)).normalize();
      _k.copy(_d).multiplyScalar(p).addScaledVector(_n, h); _d.multiplyScalar(D).sub(_k).normalize(); _k.normalize(); _q.setFromUnitVectors(_c, _k); f.qt.premultiply(_q); _q.setFromUnitVectors(_b, _d); f.qs.premultiply(_q);
      b['thigh' + S].quaternion.copy(qH).invert().multiply(f.qt); b['shin' + S].quaternion.copy(f.qt).invert().multiply(f.qs); b['foot' + S].quaternion.copy(f.qs).invert().multiply(f.qf);
    }
    // two-bone reach: the elbow or knee is found from the lengths of the two bones; to: in root's coordinates
    ik(name, to) {
      const b = this.bones, arm = name[0] === 'a', up = b[name], s = name[name.length - 1], lo = b[(arm ? 'fore' : 'shin') + s], end = b[(arm ? 'hand' : 'foot') + s], par = up.parent, sd = s === 'L' ? 1 : -1, l1 = lo.position.length(), l2 = end.position.length();
      this.in.updateMatrix(); par.updateMatrix(); _m.copy(par.matrix); for (let o = par.parent; o && o !== this.root; o = o.parent) { o.updateMatrix(); _m.premultiply(o.matrix); } _a.copy(to).applyMatrix4(_m.invert()).sub(up.position); // the target, from the shoulder or hip
      const D = clamp(_a.length(), 0.08, l1 + l2 - 0.003); _a.normalize(); const p = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - p * p)); if (arm) _b.set(sd * 0.55, -0.75, -0.45); else _b.set(sd * 0.15, 0.1, 1); _b.addScaledVector(_a, -_b.dot(_a)).normalize();
      _c.copy(_a).multiplyScalar(p).addScaledVector(_b, h); _d.copy(_a).multiplyScalar(D).sub(_c); // elbow, and from there to the hand
      up.quaternion.setFromUnitVectors(_b.copy(lo.position).normalize(), _c.normalize()); _q.copy(up.quaternion).invert(); _d.applyQuaternion(_q).normalize(); lo.quaternion.setFromUnitVectors(_b.copy(end.position).normalize(), _d);
      if (!arm) { _q.copy(up.quaternion).multiply(lo.quaternion).premultiply(par.quaternion).invert(); end.quaternion.copy(_q); }
    }
    // where a bone is, in root's coordinates
    where(name, out) { const o = this.bones[name]; this.root.updateMatrixWorld(true); return this.root.worldToLocal(out.setFromMatrixPosition(o.matrixWorld)); }
  }

  // ---------- things they do: joint angles, y = height of the hips
  const sit = (kn, hy) => ({ y: hy, hips: [-0.12, 0, 0], spine: [0.08, 0, 0], chest: [0.05, 0, 0], thighL: [-1.45, 0.12, 0.05], thighR: [-1.45, -0.12, -0.05], shinL: [kn, 0, 0], shinR: [kn, 0, 0], footL: [0.02, 0, 0], footR: [0.02, 0, 0] });
  const arms = (o, a, f, h) => { ['L', 'R'].forEach((s, i) => { const q = i ? -1 : 1; o['arm' + s] = [a[0], a[1] * q, -q * (A0 - a[2])]; o['fore' + s] = [f[0], f[1] * q, f[2] * q]; o['hand' + s] = [h[0], h[1] * q, h[2] * q]; }); return o; };
  const HOLDS = { water: 1, pick: 0.5, garden: 0.5, drive: 0.9, cook: 0.9, eat: 0.6, sip: 0.8, paint: 0.8, trim: 0.9, wash: 0.5, read: 0.45, sit: 0.15 }; // how far the fingers close
  const ACT = G.PERSON_ACTS = {
    sit: (t, at, him) => Object.assign(arms(sit(1.45, 0.52), him ? [-0.3, 0.05, 0.0] : [-0.2, 0.05, 0.02], him ? [-1.1, 0.45, 0] : [-0.95, 0.2, 0], [0.3, -1.2, 0]), { head: [0.02 + 0.04 * Math.sin(t * 0.5), 0.25 * Math.sin(t * 0.21), 0] }),
    type: (t) => { const o = arms(sit(1.45, 0.52), [-0.42, 0.1, 0.1], [-1.05, -0.4, 0], [-0.05, -1.35, 0]); o.spine = [0.18, 0, 0]; o.head = [0.22 + 0.03 * Math.sin(t * 0.7), 0.05 * Math.sin(t * 0.4), 0]; o.handL[0] += 0.09 * Math.sin(t * 13) * Math.max(0, Math.sin(t * 1.7)); o.handR[0] += 0.09 * Math.sin(t * 11 + 1) * Math.max(0, Math.sin(t * 1.3 + 1)); return o; },
    drive: () => arms(Object.assign(sit(1.05, 0.5), { hips: [-0.3, 0, 0] }), [-0.9, 0.1, 0.1], [-0.6, -0.2, 0], [-0.1, -0.5, 0]),
    garden: (t) => { const s = Math.sin(t * 1.6), o = { y: 0.52, z: 0, hips: [0.45, 0, 0], spine: [0.32, 0, 0], chest: [0.2, 0.06 * s, 0], neck: [0.05, 0, 0], head: [0.02, 0.12 * Math.sin(t * 0.6), 0], thighL: [-1.98, 0.1, 0.06], thighR: [-0.5, -0.05, -0.04], shinL: [1.55, 0, 0], shinR: [1.62, 0, 0], footL: [-0.02, 0, 0], footR: [0.75, 0, 0] }; arms(o, [-1.15, 0.05, 0.05], [-0.45, -0.25, 0], [-0.1, -0.7, 0]); o.armR[0] += 0.18 * s; o.foreR[0] += 0.22 * s; o.armL[0] += 0.1 * Math.sin(t * 1.1 + 1); o.foreL[0] -= 0.12 * Math.sin(t * 1.1 + 1); return o; },
    water: (t) => ({ armR: [-0.75, 0, A0 - 0.12], foreR: [-0.75, 0.1, 0], handR: [0.25 + 0.08 * Math.sin(t * 1.2), -0.2, 0], head: [0.22, -0.1 + 0.15 * Math.sin(t * 0.6), 0], spine: [0.08, -0.08 + 0.12 * Math.sin(t * 0.6), 0] }),
    pick: (t) => { const s = 0.5 - 0.5 * Math.cos(t * 1.5), o = { spine: [0.12 + 0.18 * s, 0, 0], chest: [0.1 * s, 0, 0], head: [0.15, 0, 0] }; arms(o, [-1.0 - 0.3 * s, 0.05, 0.08], [-0.75 + 0.5 * s, -0.3, 0], [0, -0.8, 0]); return o; },
    talk: (t) => { const g = Math.max(0, Math.sin(t * 0.9)), s = Math.sin(t * 2.7); return { armR: [-0.35 - 0.25 * g, 0.1, A0 - 0.16], foreR: [-0.9 - 0.5 * g + 0.15 * s, 0.35, 0], handR: [0.1 * s, -0.7, 0], head: [0.03 * Math.sin(t * 2.1), 0.08 * Math.sin(t * 0.8), 0.04 * Math.sin(t * 1.3)] }; },
    wave: (t) => ({ armR: [-0.35, 0, -1.6], foreR: [-0.5, 0.2, -0.75 + 0.35 * Math.sin(t * 7)], handR: [0, 1.2, 0], head: [-0.04, 0, 0.05] }),
    sleep: (t) => ({ y: 0.96, lie: 1, spine: [0.01 * Math.sin(t), 0, 0], armL: [0, 0, -(A0 - 0.2)], armR: [-0.35, 0, A0 - 0.12], foreR: [-1.4, 0.7, 0], head: [0.1, 0.25, 0] })
  };
  G.Person = (look) => new Person(look);
})();
