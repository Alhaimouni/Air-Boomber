// The North American X-15: hung under the wing of a B-52 at 45,000 ft, dropped, and flown on one rocket engine to Mach 6 and the edge of space.
// The engine burns for about a minute and a half; everything after that is falling and gliding, down to a landing on steel skids.
// The way home and the landing are those of the spaceplane in js/maks.js. Figures: NASA fact sheet FS-052 (weights, thrust, records)
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, Q = T.Quaternion, K = G.AF, clamp = G.clamp, smooth = G.smoothstep, mix = G.lerp, g0 = 9.80665, sq = (v) => v * v;
  const DROP = 13700, SPEED = 236, FAR = 440000, APEX = 107000, BURN = 97; // where the B-52 lets it go, how fast, how far from home; how high the autopilot goes; propellant in kg/s
  const ON = new V3(5.25, -0.62, -5.6); // its place under the bomber's right wing
  const _a = new V3(), _b = new V3(), _c = new V3(), _n = new V3(), _q = new Q(), _q1 = new Q(), _q0 = new Q(), _e = new T.Euler(0, 0, 0, 'YXZ');
  let g = null, api = null, bomber = null, loose = null, dust = 0;

  class X15Flight extends G.Maks.Flight {
    constructor(spec) {
      const s = Object.assign({}, spec, { mass: spec.wet }); super(s, { pos: new V3(), vel: new V3(), q: new Q(), w: new V3(), health: 100 }, { x: 0, z: 0 });
      this.dry = spec.mass; this.full = spec.wet - spec.mass; this.mode = 'hang'; this.throttle = this.rpm = this.ab = 0; this.fuel = 1; this.rate = new V3(); this.top = 0; this.fast = 0; this.vfe = 330; this.vle = 330; this.arrive = 165; this.slow = [172, 150]; this.gearAt = 260; this.stopAt = 999;
    }
    begin(ap) { this.ap = ap; this.td = ap.z + 1350; this.q.identity(); this.hdg = 0; this.vel.set(0, 0, -SPEED); this.pos.set(ap.x, DROP, ap.z + FAR); this.V = SPEED; }
    drop() { this.mode = 'boost'; this.t = 0; this.auto = true; this.p0 = 0; this.throttle = 1; this.vel.y -= 2.5; this.say('drop'); }
    // how far it can still come: height and speed turned into distance, with a margin
    reach() { return (this.pos.y + sq(this.V) / 19.6) * 2.2; }
    get burning() { return this.mode === 'boost' && this.ab > 0.05; }
    empty() { this.fuel = 0; this.spec.mass = this.dry; this.throttle = 0; }
    home() {
      if (this.pos.distanceTo(this.gate(_a)) > this.reach() || this.pos.y < 5000) { this.say('far'); return false; }
      this.empty(); this.ab = this.rpm = 0; super.home(); return true;
    }
    // T: the autopilot, then home, then the landing
    assist() {
      if (this.mode === 'hang' || this.mode === 'entry') return;
      if (this.mode === 'boost') { this.auto = !this.auto; if (this.auto) { const e = this.euler(); this.hdg = e.y; this.p0 = e.x; this.t = Math.max(this.t, 2); this.throttle = 1; } this.say('auto', { on: this.auto }); return; }
      if (this.mode === 'coast') { this.home(); return; }
      if (!this.auto && !this.onGround && !this.canLand() && this.pos.y > 9000) { this.home(); return; }
      super.assist();
    }
    update(dt, input, world) {
      const calm = Math.max(Math.abs(input.pitch), Math.abs(input.roll), Math.abs(input.yaw)) < 0.15; this.calm = calm;
      this.warp = this.mode === 'coast' && this.pos.y > 60000 && calm ? 3 : this.mode === 'entry' && this.tgo > 60 ? 2 : 1;
      G.Flight.prototype.update.call(this, dt * this.warp, input, world);
    }
    step(dt, input, world) {
      if (this.crashed) return; const steer = Math.max(Math.abs(input.pitch), Math.abs(input.roll), Math.abs(input.yaw)) > 0.15;
      this.top = Math.max(this.top, this.pos.y); if (this.pos.y < 80000) this.fast = Math.max(this.fast, this.mach);
      if (this.mode === 'glide') { this.brakeTemp = 15; super.glide(dt, this.onGround ? Object.assign({}, input, { brake: true }) : input, world, steer); this.air(); return; } // steel on the ground brakes by itself
      if (this.mode === 'entry') { super.step(dt, input, world); this.heat *= 0.35; this.mach = this.V / G.atmosphere(this.pos.y).a; return; }
      if (this.mode === 'hang') { this.pos.addScaledVector(this.vel, dt); this.V = SPEED; const at = G.atmosphere(this.pos.y); this.mach = SPEED / at.a; this.qbar = 0.5 * at.rho * SPEED * SPEED; this.ias = SPEED * Math.sqrt(at.rho / 1.225); this.nz = 1; this.alpha = 0; this.agl = this.pos.y - world.groundHeight(this.pos.x, this.pos.z); this.gear = this.gearTarget = 0; return; }

      this.t += dt; this.gear = this.gearTarget = 0; this.flaps = this.flapsTarget = 0;
      if (this.auto && this.mode === 'boost' && this.t > 1.5 && (steer || input.throttleDelta < 0)) { this.auto = false; this.say('auto', { on: false }); }
      // the engine: it lights a moment after the drop, runs between half and full thrust, and can be cut and lit again
      if (this.mode === 'boost') {
        if (!this.auto) this.throttle = clamp(this.throttle + input.throttleDelta * dt * 0.8, 0, 1); else this.throttle = 1;
        const want = this.t < 1.3 || this.throttle < 0.2 || this.fuel <= 0 ? 0 : Math.max(0.5, this.throttle), was = this.ab; this.ab += clamp(want - this.ab, -3 * dt, 1.6 * dt); this.rpm = this.ab; if (was <= 0.02 && this.ab > 0.02) this.say('light');
        const m = this.spec.mass = this.dry + this.full * this.fuel; if (this.ab > 0) { this.vel.addScaledVector(_a.set(0, 0, -1).applyQuaternion(this.q), this.spec.thrust * this.ab / m * dt); this.fuel = Math.max(0, this.fuel - BURN * this.ab / this.full * dt); }
        const apex = this.pos.y + (this.vel.y > 0 ? sq(this.vel.y) / 19.2 : 0);
        if (this.fuel <= 0 || (this.auto && apex > APEX)) { this.empty(); this.mode = 'coast'; this.say('burnout'); }
      } else { this.ab = Math.max(0, this.ab - 3 * dt); this.rpm = this.ab; }

      // the wings do their work in the air; above it small jets turn it, and the two are blended by how hard the air presses
      _q0.copy(this.q); const thr = this.throttle, ab = this.ab; G.Flight.prototype.step.call(this, dt, Object.assign({}, input, { throttleDelta: 0 }), world); if (this.crashed) return; this.throttle = thr; this.ab = this.rpm = ab; // the flight model all aircraft share
      if (this.auto) {
        const gam = Math.atan2(this.vel.y, Math.hypot(this.vel.x, this.vel.z)); let p;
        if (this.mode === 'boost') p = Math.min(mix(this.p0, 0.8, smooth(1, 30, this.t)), gam + 0.3); else p = this.pos.y > 60000 && this.vel.y > -500 ? mix(-0.1, gam, smooth(75000, 45000, this.pos.y)) : gam + 0.2;
        this.q.copy(_q0); _e.set(p, this.hdg, 0, 'YXZ'); this.turn(dt, _q1.setFromEuler(_e), this.mode === 'boost' ? 0.14 : 0.07);
        if (this.mode === 'coast' && this.vel.y < 0 && this.pos.y < 74000) { if (!this.home()) this.auto = false; }
      } else {
        const k = smooth(400, 2600, this.qbar); if (k < 1) { _q1.copy(this.q); this.q.copy(_q0); _n.set(input.pitch * 0.4, -input.yaw * 0.25, -input.roll * 0.9); this.rate.lerp(_n, clamp(dt / 0.5, 0, 1)); const l = this.rate.length(); if (l > 1e-5) this.q.multiply(_q.setFromAxisAngle(_n.copy(this.rate).multiplyScalar(1 / l), l * dt)); this.q.slerp(_q1, k).normalize(); this.w.multiplyScalar(k); } else this.rate.copy(this.w);
        if (this.mode === 'coast' && this.pos.y < 32000 && this.vel.y < 0) { this.mode = 'glide'; this.say('own'); }
      }
      this.air();
    }
    air() { if (this.qbar < 1500) this.stalled = false; this.heat = smooth(3e7, 1.3e8, this.qbar * this.V); }
  }

  const POSE = { gear: 0, flaps: 0, brake: 0, pitch: 0, roll: 0, yaw: 0, alpha: 0, onGround: false, V: 0, rpm: 1, ab: 0, throttle: 0, steer: 0, decel: 0, bump: 0, brakeTemp: 15, gearTarget: 0, flapsTarget: 0, nz: 1 };
  function build() {
    const s = G.aircraftById('b52'), m = G.buildAircraft(s, { noCockpit: true, detail: true }); G.poseAircraft(m, POSE, 0); if (m.userData.gear) m.userData.gear.visible = false; (m.userData.flames || []).forEach((q) => { q.visible = false; });
    // the pylon that carries it, between the body and the inboard engines
    const p = K.fin([[-9.6, 1.25], [-2.6, 1.3], [-3.4, 0.02], [-8.6, 0.02]], 0.36, K.paint(0xb9bdbf, 0.45)); p.position.x = ON.x; p.castShadow = true; (m.userData.core || m).add(p); return streaks(m);
  }
  // vapour from its engines, drawn as four long soft streaks that go with it: rows of puffs look like beads at this speed
  let lineM = null;
  function streaks(m) {
    if (!lineM) { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'), im = x.createImageData(64, 256); for (let j = 0; j < 256; j++) for (let i = 0; i < 64; i++) { const u = Math.abs(i / 31.5 - 1), v = j / 255, o = (j * 64 + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 255 * Math.pow(1 - u * u, 2) * smooth(0, 0.1, v) * Math.pow(1 - v, 1.3) * 0.38; } x.putImageData(im, 0, 0); lineM = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, side: T.DoubleSide }); }
    const L = 260, P = [], U = [], I = [], E = m.userData.engines || [], pods = []; E.forEach((e) => { const q = pods.find((o) => Math.abs(o[0] - e[0]) < 3); if (q) { q[0] = (q[0] + e[0]) / 2; } else pods.push(e.slice()); });
    pods.forEach((e) => [[1, 0], [0, 1]].forEach((d) => { const b = P.length / 3; [[22, 0.6, 1], [22 + L, 4, 0]].forEach((q) => [-1, 1].forEach((k) => { P.push(e[0] + d[0] * k * q[1], e[1] + d[1] * k * q[1], e[2] + q[0]); U.push((k + 1) / 2, q[2]); })); I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }));
    const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g2.setIndex(I); const o = m.userData.lines = new T.Mesh(g2, lineM); o.renderOrder = 2; m.add(o); return m;
  }
  // the lower fin on its parachute
  function canopy() {
    const c = new T.Group(), n = 16, geo = new T.SphereGeometry(2.4, n * 2, 8, 0, Math.PI * 2, 0, 1.25), col = [], P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), w = Math.floor((a + Math.PI) / (Math.PI * 2) * n) % 2; col.push(...(w ? [0.95, 0.95, 0.93] : [0.93, 0.38, 0.1])); } geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    c.add(new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9 }))); const L = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; L.push(Math.cos(a) * 2.27, 0.76, Math.sin(a) * 2.27, 0, -4.6, 0); } const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(L, 3)); c.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xd8d8d2 }))); return c;
  }

  const X = G.X15 = {
    Flight: X15Flight, DROP, FAR,
    init(game, a) { g = game; api = a; },
    spec(s) { return s.drop ? Object.assign({}, s, { space: true, cam: Object.assign({}, s.cam, { dist: 54, height: 3 }) }) : s; },
    // every flight begins here, with or without an X-15
    start(s) { [bomber, loose].forEach((q) => { if (q) g.scene.remove(q.m); }); bomber = loose = null; G.Maks.still(); if (s.drop) G.Maks.glowOn(g.model, 3.6, 2.4, 10); },
    begin(ap) {
      const f = g.flight; f.begin(ap); const put = () => { const m = build(); g.scene.add(m); bomber = { m, v: f.vel.clone(), t: -1 }; m.position.copy(f.pos).sub(ON); }; put();
      if (bomber.m.userData.plain) G.Blend.need('b52').then((ok) => { if (ok && bomber && g.flight === f && f.mode === 'hang') { g.scene.remove(bomber.m); put(); } });
    },
    key(code) {
      const f = g.flight, m = f.mode;
      if (code === 'Enter') { if (m === 'hang') { f.drop(); return true; } return !f.onGround; }
      if (code === 'KeyT') return G.X15.assist();
      if (code === 'KeyG') {
        if (m !== 'glide') api.msg(m === 'hang' ? 'Press Enter to drop first' : 'The skids stay in until the landing'); else if (f.gearTarget) api.msg('The skids cannot be pulled in again'); else { f.gearTarget = 1; f.say('skids'); } return true;
      }
      if (code === 'KeyF' && m !== 'glide') { api.msg('Flaps are for the landing'); return true; }
      return false;
    },
    assist() { const f = g.flight; if (f.onGround && f.V < 2) { G.Maks.again(); return true; } if (f.mode === 'hang') api.msg('Press Enter to drop'); else f.assist(); return true; },
    event(ev) {
      const f = g.flight, A = G.audio, w = ev.what;
      if (w === 'drop') { A.clunk(); G.fx.shake = Math.max(G.fx.shake, 0.6); if (bomber) bomber.t = 0; g.hasFlown = true; g.landing = false; api.msg('DROPPED', 'big'); api.earn(40000, 'Dropped from the B-52'); }
      else if (w === 'light') { A.whoosh(); G.fx.shake = Math.max(G.fx.shake, 0.8); if (f.t < 6) api.msg('Engine lit', ''); }
      else if (w === 'burnout') { A.clunk(); api.msg('Engine out at ' + Math.round(f.V * 3.6).toLocaleString('en-US') + ' km/h. Gliding from here', ''); }
      else if (w === 'auto') { A.beep(ev.on ? 990 : 520, 0.09, 0.14); api.msg(ev.on ? (f.mode === 'glide' ? 'Landing itself' : 'Autopilot on') : f.mode === 'glide' ? 'You are landing it' : 'You are flying', ''); }
      else if (w === 'no') { A.beep(330, 0.15, 0.14); api.msg('Not lined up with the runway: land it by hand', 'bad'); }
      else if (w === 'far') { A.beep(330, 0.15, 0.14); api.msg('Too low and slow to reach ' + f.ap.name + ': land it by hand on flat ground', 'bad'); }
      else if (w === 'home') api.msg('Going home to ' + f.ap.name, '');
      else if (w === 'own') api.msg('Back in thick air. Glide to flat ground, press G for the skids', '');
      else if (w === 'glide') api.msg(f.ap.name + ' ahead. No engine: one try', '');
      else if (w === 'skids') { A.clunk(); api.msg('Skids down, lower fin away', ''); }
    },
    update(dt) {
      const f = g.flight; if (!g.fastSeen && f.fast >= 6) { g.fastSeen = true; api.earn(100000, 'Mach 6'); } if (!g.spaceSeen && f.top > 100000) { g.spaceSeen = true; api.earn(150000, 'Crossed the Kármán line: you are in space'); }
      if (f.mode === 'glide' && f.auto && f.gearTarget && !f.finOff) f.say('skids'); // the autopilot lowered them
      if (f.gearTarget && !f.finOff) { f.finOff = true; const v = g.model.userData.ventral; if (v) { const m = new T.Group(), fin = v.clone(); fin.visible = true; fin.position.set(0, 1.46, -5.9); m.add(fin); const ch = canopy(); ch.scale.setScalar(0.05); m.add(ch); m.position.set(0, -1.46, 5.9).applyQuaternion(f.q).add(f.pos); m.quaternion.copy(f.q); g.scene.add(m); if (loose) g.scene.remove(loose.m); loose = { m, fin, ch, v: _a.set(0, -4, 0).applyQuaternion(f.q).add(f.vel).clone(), t: 0 }; } }
    },
    sync(dt) {
      const f = g.flight, s = g.spec, ud = g.model.userData, fly = g.state === 'fly';
      if (bomber) {
        const m = bomber.m; if (f.mode === 'hang') { m.position.copy(f.pos).sub(ON); m.quaternion.identity(); } else { const t = bomber.t += dt; _e.set(0, 0, 0.4 * smooth(2, 6, t), 'YXZ'); bomber.y = (bomber.y || 0) + _e.z * 0.05 * dt; _e.y = bomber.y; m.quaternion.setFromEuler(_e); bomber.v.set(-Math.sin(bomber.y) * SPEED, 0, -Math.cos(bomber.y) * SPEED); m.position.addScaledVector(bomber.v, dt); if (t > 90 || m.position.distanceTo(f.pos) > 18000) { g.scene.remove(m); bomber = null; } }
        if (bomber) bomber.m.userData.lines.visible = bomber.m.position.y > 9000;
      }
      if (loose) { const q = loose, t = q.t += dt, o = smooth(0.8, 2.2, t); q.v.y -= 9.81 * dt; q.v.multiplyScalar(Math.exp(-(0.1 + 1.6 * o) * dt)); q.m.position.addScaledVector(q.v, dt); q.ch.visible = o > 0; q.ch.scale.set(0.05 + 0.95 * o, 0.3 + 0.7 * o, 0.05 + 0.95 * o); q.ch.position.set(0, 4.8, 0); _a.copy(q.v).multiplyScalar(-1); if (_a.lengthSq() > 1) q.m.quaternion.slerp(_q.setFromUnitVectors(_b.set(0, 1, 0), _a.normalize()), 1 - Math.exp(-2.5 * o * dt)); if (t > 80 || q.m.position.y < g.world.groundHeight(q.m.position.x, q.m.position.z) + 0.4) { g.scene.remove(q.m); loose = null; } }
      if (fly && !f.seen) { f.seen = true; g.camYaw = 0.75; g.camPitch = 0.1; } if (fly && f.mode === 'boost' && f.t < 2.5) { const k = Math.exp(-2.2 * dt); g.camYaw *= k; g.camPitch *= k; } // first seen from the side, past the tail of the bomber
      const to = f.mode === 'hang' ? 54 : f.mode === 'boost' ? mix(46, 32, smooth(3, 14, f.t)) : 27; s.cam.dist += (to - s.cam.dist) * (1 - Math.exp(-0.9 * dt)); s.cam.height = s.cam.dist * (f.mode === 'hang' ? 0.05 : 0.15);
      const thin = 1 - Math.min(1, G.atmosphere(f.pos.y).rho / 1.2); (ud.flames || []).forEach((q) => { const w = 1 + thin * thin * 1.2; q.scale.x = q.scale.y = w; });
      G.Maks.heat(f); if (f.heat > 0.3) G.fx.shake = Math.max(G.fx.shake, 0.05 * f.heat); if (fly && f.mode === 'boost' && f.ab > 0.05) G.Maks.exhaust(f, dt, 0.42, 14); else G.Maks.still();
      if (fly && f.onGround && f.V > 9) for (dust += dt * clamp(f.V * 1.2, 15, 120); dust > 1; dust--) [1.32, -1.32].forEach((x) => { // the skids scrape: sparks on the runway, dust beside it
        _a.set(x, -1.28, 6.0).applyQuaternion(f.q).add(f.pos); const v = f.vel, r = () => Math.random() - 0.5, pv = f.surface === 'paved';
        if (pv && Math.random() < 0.8) G.fx.fire.spawn(_a.x, _a.y, _a.z, v.x * 0.75 + r() * 3, 0.6 + Math.random() * 2.2, v.z * 0.75 + r() * 4, 0.25 + Math.random() * 0.35, 0.09, 0.03, 1, 0.72, 0.3, 1, 0.8, 7);
        const b = Math.random() * dt, c = pv ? 0.7 : 0.62; // spread along the way it has come, large and faint: one low veil, not a row of puffs
        G.fx.smoke.spawn(_a.x - v.x * b, _a.y + 0.15, _a.z - v.z * b, v.x * 0.45 + r(), 0.35 + Math.random() * 0.5, v.z * 0.45 + r(), 1.5, 1.3, pv ? 4.5 : 8, c, pv ? c : 0.55, pv ? c : 0.44, pv ? 0.045 : 0.13, 0.8, 0);
      });
    },
    hud(x, W, H, small) {
      const f = g.flight, m = f.mode, n = (v) => Math.round(v).toLocaleString('en-US'); let t, h = [], bar = clamp(f.pos.y / 108000, 0, 1), hot = false; const mach = 'MACH ' + f.mach.toFixed(1), high = n(f.pos.y / 1000) + ' km';
      if (m === 'hang') { t = 'READY TO DROP FROM THE B-52'; h = [['Enter', 'drop'], ['V', 'cockpit']]; hot = true; }
      else if (m === 'boost') { t = (f.t < 1.6 ? 'FALLING CLEAR' : f.auto ? 'CLIMBING TO THE EDGE OF SPACE' : 'YOU ARE FLYING') + ' · FUEL ' + Math.round(f.fuel * 100) + '% · ' + mach; h = f.auto ? [['W A S D', 'fly it yourself']] : [['W A S D', 'steer'], ['Shift / Z', 'engine'], ['T', 'autopilot']]; }
      else if (m === 'coast') { t = (f.pos.y > 80000 ? 'AT THE EDGE OF SPACE' : f.vel.y > 0 ? 'ENGINE OUT, STILL RISING' : 'FALLING BACK') + ' · ' + high; h = [['W A S D', 'turn'], ['T', 'fly home']]; }
      else if (m === 'entry') t = (f.heat > 0.15 ? 'COMING HOME THROUGH THE HOT AIR' : 'COMING HOME') + ' · ' + mach;
      else if (f.onGround) { t = f.V < 2 ? 'DOWN · ' + n(f.top / 1000) + ' km HIGH, MACH ' + f.fast.toFixed(1) : 'SLIDING ON THE SKIDS'; h = f.V < 2 ? [['T', 'fly again']] : []; }
      else { t = f.auto ? 'LANDING ITSELF' : 'YOU ARE LANDING IT'; h = f.auto ? [['W A S D', 'land it yourself']] : [['W A S D', 'steer'], ['G', 'skids'], ['F', 'flaps'], ['B', 'speed brakes'], ['T', 'land for me']]; }
      if (f.warp > 1) t += '   ▸▸ ' + f.warp + '×'; G.Maks.panel(x, W, H, small, { t, h, bar, marks: [100 / 108], hot, lift: f.onGround && f.V < 2 ? 40 : 0 });
    }
  };
})();
