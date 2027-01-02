// The spaceplane on the An-225's back, after the Soviet MAKS project (designed in the 1980s for this very aircraft, never built): an orbiter
// 19 m long with its fuel in a 32 m tank below it. The player flies the Antonov up, presses Enter, and goes on in the spaceplane: engines,
// tank away, space, the way down through the air, and a landing without engines at the airport it all started from.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, Q = T.Quaternion, clamp = G.clamp, smooth = G.smoothstep, mix = G.lerp, g0 = 9.80665, sq = (v) => v * v;
  const GO = 5000, APEX = 200000, SLOPE = 0.2126; // where it may leave the carrier (the real plan: 8.6 km), how high it goes, how steep it glides in
  const Y = new V3(0, 1, 0), ON_AN = new V3(0, 13.3, 1.5), TANK = new V3(0, -5, -5.5);
  const SPEC = {
    id: 'maks', name: 'MAKS spaceplane', role: 'Air-launched spaceplane', origin: 'Russia', price: 0, civil: true, space: true,
    mass: 27000, S: 95, span: 12.5, length: 19.3, thrustDry: 0, thrustAB: 0, machThrust: 0,
    CL0: 0.05, CLa: 3.0, alphaStall: 0.42, flapCL: 0.2, CD0: 0.045, k: 0.12, CDw: 0.06,
    maxG: 3, minG: -1, rollRate: 1.1, pitchRate: 0.32, yawRate: 0.1, tauRoll: 0.35, tauPitch: 0.4,
    qRef: 5000, machLimit: 25, ceiling: 1e6, gearH: 2.75, maxRot: 0.2, sinkLimit: 5, spool: 1, landPay: 600000, landText: 'Back from space and landed',
    weapons: [], flares: 0, cam: { dist: 40, height: 7, cockpit: [-0.44, 1.12, -6.15] },
    sound: { whine: [50, 80, 0, 'sine'], roar: [330, 0.9], rumble: [80, 1.1], ab: 1.4 }, stats: ''
  };
  const _a = new V3(), _b = new V3(), _c = new V3(), _n = new V3(), _q = new Q(), _q1 = new Q(), _e = new T.Euler(0, 0, 0, 'YXZ'), _m = new T.Matrix4(), O = new V3();
  let g = null, api = null, orb = null, tank = null, prop = null, loose = null, glow = null, t0 = -1, ready = false, told = false;

  class SpaceplaneFlight extends G.Flight {
    constructor(spec, from, ap) {
      super(spec); this.pos.copy(from.pos).add(_a.copy(ON_AN).applyQuaternion(from.q)); this.vel.copy(from.vel).addScaledVector(_a.set(0, 1, 0).applyQuaternion(from.q), 5); this.q.copy(from.q); this.w.copy(from.w);
      this.gear = this.gearTarget = 0; this.health = from.health; this.throttle = this.rpm = this.ab = 1; this.fuel = 1; this.ap = ap; this.mode = 'boost'; this.auto = true; this.t = 0; this.idle = 0; this.warp = 1; this.heat = 0; this.tgo = 0;
      const e = this.euler(); this.hdg = e.y; this.p0 = e.x; this.arrive = 135; this.slow = [142, 112]; this.gearAt = 420; this.stopAt = 85; // m/s at the gate, where the air brakes come out high and low, metres, m/s where the wheel brakes come on
      this.td = ap.z + 1400; // the wheels should touch 400 m past the runway's edge
    }
    say(type, o) { this.events.push(Object.assign({ type: 'maks', what: type }, o)); }
    // T: the one key. Autopilot, home from space, land it for me
    assist() {
      if (this.mode === 'float' || (this.mode === 'coast' && this.pos.y > 14000)) { this.home(); return; }
      if (this.mode === 'boost') { this.auto = !this.auto; if (this.auto) { const e = this.euler(); this.hdg = e.y; this.throttle = 1; } this.say('auto', { on: this.auto }); return; }
      if (this.mode !== 'glide') return;
      if (this.auto) { this.auto = false; this.say('auto', { on: false }); return; }
      if (this.onGround || this.canLand()) { this.auto = true; this.say('auto', { on: true }); } else this.say('no');
    }
    canLand() { const d = this.pos.z - this.td, h = this.agl; return d > 600 && h > d * 0.13 - 30 && h < d * 0.3 + 60 && Math.abs(this.pos.x - this.ap.x) < d * 0.25 + 40 && this.vel.z < -0.6 * this.V; }
    home() { // a smooth way down to a gate in front of the runway, gentle enough for people on board
      const d = this.pos.distanceTo(this.gate(_a)); this.tgo = clamp(Math.sqrt(6 * d / 25), 40, 420); this.mode = 'entry'; this.auto = true; this.say('home');
    }
    gate(o) { return o.set(this.ap.x, this.ref(9500), this.td + 9500); }
    // the glide path as a height over the distance to go: steep, then a long round-out onto a flat last part
    ref(d) { const a = d * 0.035, b = (d - 1150) * SLOPE; return a + 38 * Math.log(1 + Math.exp(clamp((b - a) / 38, -30, 30))); }
    turn(dt, want, rate) { this.q.rotateTowards(want, rate * dt); this.w.set(0, 0, 0); }
    // turning by hand where there is no air to turn against
    spin(dt, input, k) { _n.set(input.pitch * 0.45, -input.yaw * 0.3, -input.roll * 0.8).multiplyScalar(k); this.w.lerp(_n, clamp(dt / 0.5, 0, 1)); const l = this.w.length(); if (l > 1e-5) this.q.multiply(_q.setFromAxisAngle(_n.copy(this.w).multiplyScalar(1 / l), l * dt)).normalize(); }

    update(dt, input, world) {
      this.warp = this.mode === 'coast' && this.pos.y > 70000 && this.vel.y > 260 ? 3 : this.mode === 'entry' && this.pos.y > 80000 && this.tgo > 60 ? 2.5 : 1; super.update(dt * this.warp, input, world);
    }
    step(dt, input, world) {
      if (this.crashed) return; const steer = Math.max(Math.abs(input.pitch), Math.abs(input.roll), Math.abs(input.yaw)) > 0.15;
      if (this.mode === 'glide') { this.glide(dt, input, world, steer); return; }
      const c = this.ctl, cr = (a, b) => a + clamp(b - a, -4 * dt, 4 * dt), atm = G.atmosphere(this.pos.y), V = this.V = this.vel.length(), y = this.pos.y; c.pitch = cr(c.pitch, input.pitch); c.roll = cr(c.roll, input.roll); c.yaw = cr(c.yaw, input.yaw);
      this.qbar = 0.5 * atm.rho * V * V; this.ias = V * Math.sqrt(atm.rho / 1.225); this.mach = atm.rho > 0.002 ? V / atm.a : 1.5; this.alpha = this.beta = 0; this.stalled = false; this.onGround = false; this.gear = this.gearTarget = 0; this.flaps = this.flapsTarget = 0; this.brake = 0; this.flapOver = this.gearOver = false;
      const gh = world.groundHeight(this.pos.x, this.pos.z); this.agl = y - this.spec.gearH - gh; if (this.agl < 0) { this.crash('Crashed into terrain'); return; }
      const grav = g0 * sq(6371000 / (6371000 + y)), up = _b.set(0, 1, 0).applyQuaternion(this.q); this.t += dt; this.heat = 0;

      if (this.mode === 'boost') {
        if (this.auto && this.t > 1.5 && (steer || input.throttleDelta < 0)) { this.auto = false; this.say('auto', { on: false }); }
        const m = 38000 + 237000 * this.fuel, cap = 5.4e6 / m; let thr;
        if (this.auto) { this.throttle = 1; const p = mix(this.p0, 1.32, smooth(1.2, 26, this.t)); _e.set(p, this.hdg, 0, 'YXZ'); _q1.setFromEuler(_e); this.turn(dt, _q1, 0.16 * smooth(0.6, 4, this.t) + 0.02); }
        else { this.throttle = clamp(this.throttle + input.throttleDelta * dt * 1.6, 0, 1); this.spin(dt, input, 1); }
        thr = Math.min(cap * this.throttle, 3 * g0); this.ab = this.rpm = this.fuel > 0 ? this.throttle * mix(0.6, 1, smooth(0, 2.5, this.t)) : 0; if (this.fuel <= 0) thr = 0;
        this.fuel = Math.max(0, this.fuel - thr * m / (415 * g0) / 237000 * dt); const f = _a.set(0, 0, -1).applyQuaternion(this.q), lift = clamp(this.qbar / 9000, 0, 1);
        _c.copy(this.vel).addScaledVector(f, -this.vel.dot(f)); // the wings carry it at first and keep it flying where it points
        this.nz = thr / g0; this.vel.addScaledVector(f, thr * dt).addScaledVector(up, grav * lift * Math.max(0, up.y) * dt).addScaledVector(_c, -Math.min(1, lift * 0.7 * dt)).addScaledVector(this.vel, -0.5 * atm.rho * V * 26 / m * dt); this.vel.y -= grav * dt; this.pos.addScaledVector(this.vel, dt);
        this.idle = this.throttle < 0.02 ? this.idle + dt : 0; const apex = this.pos.y + (this.vel.y > 0 ? sq(this.vel.y) / 19 : 0);
        if (apex > (this.auto ? APEX : APEX * 1.2) || this.fuel <= 0 || this.idle > 1.2) { this.mode = this.pos.y < 14000 ? 'glide' : 'coast'; this.throttle = this.ab = this.rpm = 0; if (this.mode === 'glide') this.auto = false; this.fuel = undefined; this.say('tank'); }
        return;
      }
      this.throttle = this.ab = this.rpm = 0; this.nz = 0;
      if (this.mode === 'coast') {
        this.vel.y -= grav * dt; this.vel.addScaledVector(this.vel, -0.5 * atm.rho * V * 9 / this.spec.mass * dt); this.pos.addScaledVector(this.vel, dt); this.look(dt, input, steer);
        if (this.vel.y < 6) { if (this.pos.y > 100000) { this.mode = 'float'; this.say('float'); } else if (this.pos.y < 14000) { this.mode = 'glide'; this.auto = false; } else this.home(); }
      } else if (this.mode === 'float') { // held up here for as long as the player likes: everything on board floats
        _a.set(-Math.sin(this.hdg) * 60, 0, -Math.cos(this.hdg) * 60); this.vel.lerp(_a, 1 - Math.exp(-0.25 * dt)); this.pos.addScaledVector(this.vel, dt); this.look(dt, input, steer);
      } else { // entry: the acceleration that ends at the gate, at the right speed, just when the time is up
        const s = this.arrive, G1 = this.gate(_a), tg = Math.max(this.tgo, 0.4), vf = _c.set(0, -s * 0.208, -s * 0.978); this.tgo -= dt;
        _n.copy(G1).sub(this.pos).multiplyScalar(6 / (tg * tg)).addScaledVector(this.vel, -4 / tg).addScaledVector(vf, -2 / tg); this.nz = Math.min(6, _b.copy(_n).addScaledVector(Y, grav).length() / g0) * smooth(90000, 60000, y);
        this.vel.addScaledVector(_n, dt); this.pos.addScaledVector(this.vel, dt); this.heat = smooth(28000, 42000, y) * smooth(92000, 74000, y) * smooth(450, 1000, V);
        // belly first through the thin air, nose down again further down
        const a = mix(0.07, 0.62, smooth(9000, 32000, y)), hv = _b.set(this.vel.x, 0, this.vel.z); if (hv.length() < 40) hv.set(-Math.sin(this.hdg), 0, -Math.cos(this.hdg)); this.hdg = Math.atan2(-hv.x, -hv.z);
        const gam = Math.atan2(this.vel.y, Math.hypot(this.vel.x, this.vel.z) + 1), bank = clamp((_n.x * Math.cos(this.hdg) - _n.z * Math.sin(this.hdg)) * -0.02, -0.5, 0.5) * smooth(60000, 30000, y); _e.set(clamp(gam + a, -1.2, 0.6), this.hdg, bank, 'YXZ'); _q1.setFromEuler(_e); this.turn(dt, _q1, mix(0.8, 0.25, smooth(12000, 40000, y)));
        if (this.tgo <= 0.4) { this.mode = 'glide'; this.w.set(0, 0, 0); this.say('glide'); }
      }
    }
    // in space: turn it by hand, or it settles with the Earth below
    look(dt, input, steer) {
      if (steer) this.idle = 0; else this.idle += dt; if (steer || this.idle < 12) { this.spin(dt, input, 1); return; }
      const e = this.euler(); _e.set(-0.12, e.y, 0, 'YXZ'); _q1.setFromEuler(_e); this.turn(dt, _q1, 0.06);
    }
    glide(dt, input, world, steer) {
      if (this.auto && steer && !this.onGround) { this.auto = false; this.say('auto', { on: false }); }
      let inp = Object.assign({}, input, { throttleDelta: 0 });
      if (this.auto) {
        const e = this.euler(), V = Math.max(this.V, 1), ex = this.ap.x - this.pos.x; inp = { pitch: 0, roll: 0, yaw: 0, throttleDelta: 0, brake: false };
        if (this.onGround) { inp.yaw = clamp(ex * 0.02 - this.vel.x * 0.12, -0.5, 0.5); inp.brake = this.V < this.stopAt; }
        else {
          const d = this.pos.z - this.td, h = this.agl, vs = h < 14 ? -(0.7 + 0.12 * h) : clamp((this.ref(d - 20) - this.ref(d)) / 20 * V + 0.3 * (this.ref(d) - h), -48, 2), gam = Math.asin(clamp(this.vel.y / V, -1, 1));
          inp.pitch = clamp((Math.asin(clamp(vs / V, -0.5, 0.2)) - gam) * 9, -1, 1); const bank = clamp((clamp(ex * 0.12, -30, 30) - this.vel.x) * 0.035, -0.5, 0.5) * (h < 25 ? 0.25 : 1); inp.roll = clamp((bank + e.z) * 2.2, -1, 1);
          inp.brake = V > this.slow[h > 500 ? 0 : 1] && h > 20; if (h < this.gearAt) this.gearTarget = 1;
        }
      }
      super.step(dt, inp, world); this.throttle = this.rpm = this.ab = 0; this.heat = 0;
    }
  }

  // ---------- models
  const hide = (m) => { const u = m.userData; ['cockpit', 'fp'].forEach((k) => { if (u[k]) u[k].visible = false; }); (u.flames || []).forEach((q) => { q.visible = false; }); };
  function build(opt) {
    const o = G.buildAircraft(SPEC, opt), t = G.buildAircraft(Object.assign({}, SPEC, { id: 'maksTank', rocket: true }), { noCockpit: true, detail: !opt.noCockpit || opt.detail }); hide(o); G.poseAircraft(o, { gear: 0, flaps: 0, brake: 0, pitch: 0, roll: 0, yaw: 0, alpha: 0, onGround: false, V: 0, rpm: 0, ab: 0, throttle: 0, steer: 0, decel: 0, bump: 0, brakeTemp: 15, gearTarget: 0, flapsTarget: 0, nz: 1 }, 0);
    return [o, t];
  }
  function mount(an, p) { const box = an.userData.core || an; p[0].position.copy(ON_AN); p[1].position.copy(ON_AN).add(TANK); p.forEach((q) => { q.quaternion.identity(); q.visible = true; box.add(q); }); }
  // the glowing air under the belly on the way down
  function makeGlow() {
    const geo = new T.SphereGeometry(1, 40, 24); glow = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, uniforms: { k: { value: 0 }, t: { value: 0 }, d: { value: new V3(0, 0, -1) } },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 vP; varying vec3 vN; varying vec3 vE; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        uniform float k; uniform float t; uniform vec3 d; varying vec3 vP; varying vec3 vN; varying vec3 vE; void main(){
          #include <logdepthbuf_fragment>
          float f = dot(normalize(vP), d), w = smoothstep(-0.75, 0.9, f), soft = abs(dot(normalize(vN), normalize(vE))), rim = soft * soft * 0.5, fl = 0.9 + 0.1 * sin(t * 31.0 + vP.z * 7.0); gl_FragColor = vec4(mix(vec3(1.0, 0.22, 0.08), vec3(1.0, 0.62, 0.38), w * w) * w * rim * k * fl, 1.0); }` }));
    glow.scale.set(9.5, 5.2, 13.5); glow.position.y = -0.8; glow.renderOrder = 4; glow.userData.noCast = true;
  }

  // one line of exhaust from each engine, laid along the way it has come
  const last = new V3(); let laying = false, acc = 0;
  function exhaust(f, dt, size, z) { // size, z: for the X-15, whose one engine is smaller
    size = size || 1; const air = smooth(32000, 6000, f.pos.y), p = _a.set(0, z ? 0 : 0.1, z || 17).applyQuaternion(f.q).add(f.pos); if (air < 0.03 || f.ab < 0.05) { laying = false; return; } if (!laying) { last.copy(p); laying = true; acc = 0; }
    const L = last.distanceTo(p), gap = (4 + f.V * 0.006) * size / clamp(G.fx.quality || 1, 0.6, 1.2), n = Math.min(14, Math.floor((acc + L) / gap)); b0.set(0, 0, 1).applyQuaternion(f.q);
    for (let i = 1; i <= n; i++) { const k = clamp((i * gap - acc) / Math.max(L, 1e-3), 0, 1); _c.lerpVectors(last, p, k); const v = 8 + Math.random() * 8, s = (5 + f.V * 0.005) * size; G.fx.smoke.spawn(_c.x, _c.y, _c.z, b0.x * v + (Math.random() - 0.5) * 5, b0.y * v + (Math.random() - 0.5) * 5, b0.z * v + (Math.random() - 0.5) * 5, 11 + Math.random() * 6, s, (26 + Math.random() * 12) * size, 0.9, 0.9, 0.9, 0.62 * air, 1.4, -0.04); }
    acc = n ? Math.max(0, acc + L - n * gap) : acc + L; last.copy(p);
  }
  const b0 = new V3();

  const M = G.Maks = {
    SPEC, GO, Flight: SpaceplaneFlight,
    init(game, a) { g = game; api = a; },
    // the Antonov as it flies with 275 t on its back. The engines are given a bit more so that the climb takes minutes, not half an hour
    spec(s, on) { return on && s.id === 'an225' ? Object.assign({}, s, { carry: true, mass: 620000, thrustDry: s.thrustDry * 1.4, cam: Object.assign({}, s.cam, { dist: 150, height: 40 }) }) : s; },
    hangar(m) { mount(m, build({ noCockpit: true, detail: true })); },
    // every flight begins here, with or without a spaceplane
    start(s) {
      G.X15.start(s); [prop, loose].forEach((q) => { if (q) g.scene.remove(q.m); }); prop = loose = orb = tank = null; t0 = -1; ready = told = laying = false; if (!s.carry) return;
      const p = build({}), o = orb = p[0]; tank = p[1]; G.Cockpits.later(o, SPEC, () => { setTimeout(() => { if (orb === o && g.model !== o) hide(o); }, 0); return orb === o; }); M.glowOn(orb, 9.5, 5.2, 13.5); glow.position.y = -0.8; mount(g.model, p);
    },
    // nobody else uses the runway while a glider without engines is coming down to it
    clears(ap) { const f = g.flight; return !!(g.spec && g.spec.space) && f.ap === ap && (f.mode === 'entry' || f.mode === 'glide') && !(f.onGround && f.V < 2); },
    get height() { return Math.round(G.units.alt(GO) / 100) * 100; },
    // shared with js/x15.js: the glow of the air round a hull `m`, and the line of exhaust
    glowOn(m, x, y, z) { if (!glow) makeGlow(); glow.visible = false; glow.scale.set(x, y, z); glow.position.y = 0; m.add(glow); },
    heat(f) { if (!glow) return; glow.visible = f.heat > 0.02 && g.view !== 1; if (!glow.visible) return; const u = glow.material.uniforms; u.k.value = f.heat; u.t.value = g.time % 100; u.d.value.copy(f.vel).normalize().applyQuaternion(_q.copy(f.q).invert()); },
    exhaust, still() { laying = false; }, again() { api.fade(api.restart); },
    key(code) {
      const s = g.spec, f = g.flight, A = G.audio; if (s.drop) return G.X15.key(code);
      if (s.carry) {
        if (code !== 'Enter' || f.onGround) return false; if (t0 >= 0) return true;
        const no = f.pos.y < GO ? 'Climb to ' + M.height.toLocaleString('en-US') + ' ' + G.units.altU + ' first' : f.V < 110 ? 'Too slow to launch' : Math.abs(f.euler().z) > 0.45 || Math.abs(f.euler().x) > 0.5 ? 'Fly level to launch' : ''; if (no) { api.msg(no, 'bad'); return true; }
        t0 = 2.2; A.whoosh(); api.msg('Engines starting', 'big'); return true;
      }
      if (!s.space) return false;
      if (code === 'KeyT') { if (f.onGround && f.V < 2) api.fade(api.restart); else f.assist(); return true; }
      if ((code === 'KeyG' || code === 'KeyF') && f.mode !== 'glide') { api.msg(code === 'KeyG' ? 'The wheels stay in until the landing' : 'Flaps do nothing up here'); return true; }
      if (code === 'KeyF') { api.msg('It has no flaps'); return true; }
      return code === 'Enter' && !f.onGround;
    },
    // let go: the player goes on in the spaceplane, the Antonov dives away to the side
    release() {
      const an = g.flight, m = g.model, sp = Object.assign({}, SPEC, { cam: Object.assign({}, SPEC.cam, { dist: 118, height: 14 }) }), f = new SpaceplaneFlight(sp, an, g.homeAp);
      prop = { m, v: an.vel.clone(), t: 0 }; g.scene.add(orb); orb.position.copy(f.pos); orb.quaternion.copy(f.q); tank.position.copy(TANK); orb.add(tank);
      const low = tank.userData.struts[1], box = m.userData.core || m; low.position.copy(ON_AN).add(TANK); box.add(low); prop.low = low; prop.y = low.position.y; // its four posts stay on the Antonov and sink into its back
      if (m.userData.cockpit) hide(m); if (m.userData.core) m.userData.core.visible = true;
      f.wind = an.wind; g.flight = f; g.model = orb; g.spec = sp; g.gearPrev = 0; g.flapPrev = g.flapSet = 0; g.gearMove = g.flapMove = false; g.hasFlown = true; g.landing = false; g.buffet = 0; g.gearWarn = false; g.spaceSeen = false; G.audio.setAircraft(sp); G.audio.clunk(); G.fx.shake = Math.max(G.fx.shake, 0.7); api.msg('SPACEPLANE AWAY', 'big'); api.earn(150000, 'Launched from the back of the Antonov');
    },
    event(ev) {
      const f = g.flight, A = G.audio; if (g.spec.drop) { G.X15.event(ev); return; }
      if (ev.what === 'auto') { A.beep(ev.on ? 990 : 520, 0.09, 0.14); api.msg(ev.on ? (f.mode === 'glide' ? 'Landing itself' : 'Autopilot on') : f.mode === 'glide' ? 'You are landing it' : 'You are flying', ''); }
      else if (ev.what === 'no') { A.beep(330, 0.15, 0.14); api.msg('Not lined up with the runway: land it by hand', 'bad'); }
      else if (ev.what === 'tank') { A.clunk(); G.fx.shake = Math.max(G.fx.shake, 0.35); if (tank && tank.parent === orb) { orb.remove(tank); tank.userData.struts[0].visible = false; tank.position.copy(TANK).applyQuaternion(f.q).add(f.pos); tank.quaternion.copy(f.q); g.scene.add(tank); loose = { m: tank, v: _a.set(0, -7, 0).applyQuaternion(f.q).add(f.vel).clone(), t: 0 }; } api.msg('Fuel tank away', ''); if (f.mode === 'glide') api.msg('No engines now: glide down and land', 'bad'); }
      else if (ev.what === 'float') { A.beep(880, 0.2, 0.14); api.msg('YOU ARE IN SPACE', 'big'); }
      else if (ev.what === 'home') api.msg('Going home to ' + f.ap.name, '');
      else if (ev.what === 'glide') api.msg(f.ap.name + ' ahead. No engines: one try', '');
    },
    // once a frame, after the flight model
    update(dt) {
      const s = g.spec, f = g.flight; if (s.drop) { G.X15.update(dt); return; }
      if (s.carry) {
        if (!ready && f.pos.y >= GO && !f.onGround) { ready = true; if (!told) { told = true; G.audio.beep(880, 0.15, 0.16); setTimeout(() => G.audio.beep(1175, 0.2, 0.16), 160); api.msg('High enough. Press Enter to launch the spaceplane', 'big'); } } else if (ready && f.pos.y < GO - 100) ready = false;
        if (t0 >= 0) { t0 -= dt; const k = smooth(2.0, 0.2, t0); G.fx.shake = Math.max(G.fx.shake, 0.3 * k); (orb.userData.flames || []).forEach((q) => { q.visible = k > 0.03; q.scale.set(1, 1, Math.max(0.05, k * 0.55)); }); if (t0 <= 0) { t0 = -1; M.release(); } }
      } else if (s.space && !g.spaceSeen && f.pos.y > 100000) { g.spaceSeen = true; api.earn(250000, 'Crossed the Kármán line: you are in space'); }
    },
    // moving things, after the player's model has been placed
    sync(dt) {
      const f = g.flight, s = g.spec; if (s.drop) { G.X15.sync(dt); return; }
      if (prop) { // nose down and off to the left, so that the flames pass over it
        const m = prop.m, t = prop.t += dt; prop.low.position.y = prop.y - 2.6 * smooth(0.1, 1.3, t); prop.low.visible = t < 1.3; const e = _e.setFromQuaternion(m.quaternion, 'YXZ'), k = 1 - Math.exp(-0.5 * dt); e.x += (-0.16 - e.x) * k; e.z += (0.42 * smooth(1.5, 5, t) - e.z) * k; e.y += e.z * 0.05 * dt; m.quaternion.setFromEuler(e); const v = Math.max(120, prop.v.length()); _a.set(0, 0, -1).applyQuaternion(m.quaternion); _a.y -= 0.03; prop.v.lerp(_a.multiplyScalar(v), 1 - Math.exp(-0.9 * dt)); m.position.addScaledVector(prop.v, dt); if (t > 60 || m.position.distanceTo(f.pos) > 16000 || m.position.y < 400) { g.scene.remove(m); prop = null; }
      }
      if (loose) { const h = dt * (f.warp || 1); loose.t += h; loose.v.y -= 9.5 * h; loose.m.position.addScaledVector(loose.v, h); loose.m.quaternion.multiply(_q.setFromAxisAngle(_a.set(1, 0.15, 0).normalize(), 0.05 * h)); if (loose.t > 90 || loose.m.position.y < 300) { g.scene.remove(loose.m); loose = null; } }
      if (!s.space) return; const to = f.mode === 'boost' ? mix(118, 78, smooth(3, 14, f.t)) : f.mode === 'coast' ? 58 : f.onGround ? 40 : 46; s.cam.dist += (to - s.cam.dist) * (1 - Math.exp(-0.9 * dt)); s.cam.height = s.cam.dist * 0.13;
      const thin = 1 - Math.min(1, G.atmosphere(f.pos.y).rho / 1.2); (g.model.userData.flames || []).forEach((q) => { const w = 1 + thin * thin * 1.1; q.scale.x = q.scale.y = w; });
      M.heat(f);
      if (f.heat > 0.3) G.fx.shake = Math.max(G.fx.shake, 0.05 * f.heat); if (g.state === 'fly' && f.mode === 'boost') exhaust(f, dt); else laying = false;
    },

    // ---------- the panel, like the Moon rocket's: what is happening and which key to press
    hud(x, W, H, small) {
      if (g.spec.drop) { G.X15.hud(x, W, H, small); return; }
      const f = g.flight, s = g.spec, U = G.units, n = (v) => Math.round(v).toLocaleString('en-US'), goal = n(M.height) + ' ' + U.altU; let t, h = [], bar = 0, marks = [], hot = false;
      if (s.carry) {
        bar = clamp(f.pos.y / GO, 0, 1); if (t0 >= 0) { t = 'ENGINES STARTING'; } else if (f.onGround) { t = 'TAKE OFF AND CLIMB TO ' + goal; h = [['Shift', 'throttle'], ['S', 'nose up']]; } else if (f.pos.y >= GO) { t = 'READY TO LAUNCH'; h = [['Enter', 'launch the spaceplane']]; hot = true; } else t = 'CLIMB TO ' + goal;
      } else {
        const m = f.mode; bar = clamp(f.pos.y / APEX, 0, 1); marks = [0.5];
        if (m === 'boost') { t = f.auto ? 'CLIMBING TO SPACE' : 'YOU ARE FLYING · FUEL ' + Math.round(f.fuel * 100) + '%'; h = f.auto ? [['W A S D', 'fly it yourself']] : [['W A S D', 'steer'], ['Shift / Z', 'engine'], ['T', 'autopilot']]; }
        else if (m === 'coast') { t = 'ENGINES OFF, STILL RISING'; h = [['W A S D', 'turn'], ['T', 'fly home']]; }
        else if (m === 'float') { t = 'YOU ARE IN SPACE'; h = [['W A S D', 'turn and look'], ['T', 'fly home']]; }
        else if (m === 'entry') { t = f.heat > 0.15 ? 'COMING HOME THROUGH THE HOT AIR' : 'COMING HOME'; }
        else if (f.onGround) { t = f.V < 2 ? 'HOME' : 'ROLLING OUT'; h = f.V < 2 ? [['T', 'fly again']] : f.auto ? [] : [['B', 'brakes']]; }
        else { t = f.auto ? 'LANDING ITSELF' : 'YOU ARE LANDING IT'; h = f.auto ? [['W A S D', 'land it yourself']] : [['W A S D', 'steer'], ['G', 'wheels'], ['B', 'air brakes'], ['T', 'land for me']]; }
        if (f.warp > 1) t += '   ▸▸ ' + f.warp + '×';
      }
      M.panel(x, W, H, small, { t, h, bar, marks, hot });
    },
    // t: what is happening; h: the keys; bar: how far along, marks on it; hot: blinks
    panel(x, W, H, small, o) {
      const { t, h, bar, marks, hot } = o; x.font = '600 16px "Segoe UI", system-ui, sans-serif'; const tw = x.measureText(t).width;
      x.font = '12px "Segoe UI", system-ui, sans-serif'; const wd = h.map((q) => [x.measureText(q[0]).width + 12, x.measureText(q[1]).width]), sum = wd.reduce((a, q) => a + q[0] + q[1] + 6, 0) + 16 * (h.length - 1), w = Math.max(380, sum + 28, tw + 40), hh = 74, cx = W / 2, x0 = cx - w / 2, y0 = small ? 14 : H - hh - 58 - (o.lift || 0); x.save(); x.textBaseline = 'middle'; x.fillStyle = 'rgba(8,12,16,0.55)'; x.fillRect(x0, y0, w, hh); x.textAlign = 'center'; x.fillStyle = hot && performance.now() % 900 < 550 ? '#ffc341' : '#ffffff'; x.font = '600 16px "Segoe UI", system-ui, sans-serif'; x.fillText(t, cx, y0 + 18);
      const lx = x0 + 24, rx = x0 + w - 24, ly = y0 + 37; x.lineWidth = 3; x.strokeStyle = 'rgba(200,215,225,0.3)'; x.beginPath(); x.moveTo(lx, ly); x.lineTo(rx, ly); x.stroke(); x.strokeStyle = x.fillStyle = '#6dff8f'; x.beginPath(); x.moveTo(lx, ly); x.lineTo(mix(lx, rx, bar), ly); x.stroke(); x.beginPath(); x.arc(mix(lx, rx, bar), ly, 5, 0, 6.283); x.fill(); x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 1.5; marks.forEach((q) => { x.beginPath(); x.moveTo(mix(lx, rx, q), ly - 5); x.lineTo(mix(lx, rx, q), ly + 5); x.stroke(); });
      x.font = '12px "Segoe UI", system-ui, sans-serif'; let kx = cx - sum / 2; x.textAlign = 'left';
      h.forEach((q, i) => { x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(kx, y0 + 50, wd[i][0], 16); x.fillStyle = '#ffffff'; x.fillText(q[0], kx + 6, y0 + 58.5); kx += wd[i][0] + 6; x.fillStyle = 'rgba(200,215,225,0.8)'; x.fillText(q[1], kx, y0 + 58.5); kx += wd[i][1] + 16; }); x.restore();
    }
  };
})();
