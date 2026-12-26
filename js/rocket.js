// The Moon rocket: three stages (boosters and core, core, lander), gravity of the Earth and the Moon, an autopilot that can fly the
// whole trip, and a landing assist that turns the last kilometres into parking: let go of the keys and it holds still.
(function () {
  'use strict';
  const V3 = THREE.Vector3, Q = THREE.Quaternion, clamp = G.clamp, smooth = G.smoothstep, g0 = 9.80665;

  // The Moon keeps its place in the sky. Z looks at the Earth, S is the side the sunlight comes from; the base lies between the two, so
  // that the sun is low enough for long shadows and the Earth stands above the horizon.
  const M = G.MOON = { pos: new V3(120000, 520000, -200000), r: 40000, g: 1.62 };
  M.Z = M.pos.clone().normalize().negate(); M.S = new V3(0, 1, 0).addScaledVector(M.Z, -M.Z.y).normalize(); M.W = new V3().crossVectors(M.Z, M.S);
  M.sun = M.S.clone().addScaledVector(M.Z, -0.05).normalize();
  { const a = 56 * Math.PI / 180, b = 45 * Math.PI / 180, up = M.Z.clone().multiplyScalar(Math.cos(a)).addScaledVector(M.S, Math.sin(a) * Math.cos(b)).addScaledVector(M.W, Math.sin(a) * Math.sin(b)).normalize();
    const ez = M.Z.clone().addScaledVector(up, -M.Z.dot(up)).normalize().negate(), ex = new V3().crossVectors(up, ez); // the Earth stands towards -z
    M.site = { up, ex, ez, pos: M.pos.clone().addScaledVector(up, M.r), pad: 26, half: 12000 }; }
  M.height = () => 0; // ground above the round Moon at (x, z) of the site's own map; js/moon.js replaces it
  const _r = new V3();
  // where a point is on the site's map: x, z, y above the round Moon, and on: whether the detailed ground reaches that far
  M.local = function (p, o) {
    const s = M.site; _r.copy(p).sub(M.pos); const l = _r.length(), u = _r.dot(s.up), k = u > 0 ? M.r / u : 1e9; o.x = _r.dot(s.ex) * k; o.z = _r.dot(s.ez) * k; o.y = l - M.r; o.on = u > 0 && Math.max(Math.abs(o.x), Math.abs(o.z)) < s.half; return o;
  };
  const _l = {}; M.ground = function (p) { M.local(p, _l); return _l.on ? M.height(_l.x, _l.z) : 0; };

  const RE = 600000; // gravity fall-off scale (compressed so the trip takes minutes, not days)
  const CRUISE = 3600, WAY = 900, ASIDE = 300; // cruise speed; where the landing begins: this high, and this far to the side of the pad
  // what is left at each stage. dry: everything but the fuel of the stage that burns
  const STAGES = [{ dry: 136000, fuel: 424000, thrust: 14e6, isp: 330 }, { dry: 96000, fuel: 424000, thrust: 9.4e6, isp: 330 }, { dry: 14000, fuel: 46000, thrust: 2.6e6, isp: 1100 }];
  const BOOST_OUT = 0.55;
  const _f = new V3(), _u = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _w = new V3(), _q = new Q(), _qi = new Q(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _F = new V3(), _h = new V3(), _v = new V3(), _g = new V3(), _n = new V3();

  class RocketFlight {
    constructor(spec) {
      this.spec = spec; this.isRocket = true;
      this.pos = new V3(); this.vel = new V3(); this.q = new Q(); this.w = new V3(); this.up = new V3(0, 1, 0); this.acc = new V3(); this.dragA = new V3(); this.rcs = new V3();
      this.gear = 1; this.gearTarget = 1; this.flaps = 0; this.flapsTarget = 0; this.brake = 0; this.crashReason = '';
      this.alpha = 0; this.beta = 0; this.stalled = false; this.surface = 'paved'; this.events = []; this.brakeTemp = 15; this.decel = 0; this.wind = new V3(); this.gustRoll = 0; this.wet = 0;
      this.home = new V3(); this.look = new V3(0, 0, -1); // home: the landing pad on Earth; look: which way "forward" is for the player, set by the camera
      this.plan = { dir: new V3(0, 1, 0), acc: 0, phase: 'pad', d: 0 }; this.zero();
    }
    zero() {
      this.throttle = 0; this.rpm = 0; this.ab = 0; this.fuel = 1; this.stage = 0; this.onGround = true; this.body = 'earth'; this.crashed = false; this.health = 100; this.events.length = 0;
      this.mode = 'pad'; this.auto = true; this.dest = 'moon'; this.count = 0; this.cut = 0; this.idle = 0; this.touched = false; this.stopping = false; this.legs = 1; this.nz = 1; this.qbar = 0; this.mach = 0; this.V = 0; this.ias = 0; this.agl = 0; this.alt = 0; this.gLocal = g0; this.moonDist = 1e9; this.thrust = 0; this.airborne = 0; this.off = 1e9; this.vv = 0; this.drift = 0;
    }
    reset(pos) { this.zero(); this.pos.copy(pos); _e.set(Math.PI / 2, 0, 0, 'YXZ'); this.q.setFromEuler(_e); this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.up.set(0, 1, 0); this.plan.phase = 'pad'; }
    get lander() { return this.stage === 2; }
    say(type, o) { this.events.push(Object.assign({ type }, o)); }
    // the pad at the end of the trip: the ground point, and which way is up there
    target(o) { if (this.dest === 'moon') { o.up = M.site.up; o.p = M.site.pos; o.aside = M.site.ez; } else { o.up = Y; o.p = this.home; o.aside = E; } return o; }

    // one key for everything: launch, fly me there, park it, fly me home
    assist() {
      if (this.crashed) return; if (this.mode === 'pad') { this.mode = 'count'; this.count = 3; this.auto = true; this.say('count'); return; }
      if (this.mode === 'count') return;
      if (this.mode === 'down') { if (this.body === 'earth') { this.say('again'); return; } this.dest = 'earth'; this.auto = true; this.touched = false; this.mode = 'fly'; this.plan.phase = 'climb'; this.onGround = false; this.airborne = 0; this.say('liftoff', { body: this.body }); return; }
      if (this.mode === 'land') { if (this.off > 1200) { this.mode = 'fly'; this.auto = true; this.touched = false; this.replan(); this.say('auto', { on: true }); return; } if (this.auto && !this.touched) this.touched = true; else { this.auto = true; this.touched = false; } this.say('auto', { on: !this.touched }); return; }
      this.auto = !this.auto; this.stopping = false; if (this.auto) this.replan(); this.say('auto', { on: this.auto });
    }
    replan() { this.plan.phase = 'climb'; }

    update(dt, input, world) {
      this.warp = this.mode === 'fly' && this.auto && this.plan.phase === 'coast' && this.lander && this.range > 150000 && this.plan.d > this.V * this.V / 50 + this.V * 26 ? 3 : 1; dt *= this.warp; // nothing happens on the long glide: the clock runs faster
      const n = Math.min(8, Math.max(1, Math.ceil(dt / 0.01))); for (let i = 0; i < n; i++) this.step(dt / n, input, world); }

    step(dt, input, world) {
      if (this.crashed) return;
      const S = STAGES[this.stage], P = this.plan, steer = Math.max(Math.abs(input.pitch), Math.abs(input.yaw), Math.abs(input.roll)) > 0.15, thr = input.throttleDelta;
      const mass = S.dry + S.fuel * this.fuel, atm = G.atmosphere(this.pos.y), V = this.V = this.vel.length();
      // gravity: the Earth's weakens with altitude and hands over to the Moon's near it
      _d.copy(M.pos).sub(this.pos); const d = _d.length(); _d.multiplyScalar(1 / d); this.moonDist = d - M.r; this.body = this.moonDist < 200000 ? 'moon' : 'earth'; const moon = this.body === 'moon';
      const re = RE / (RE + Math.max(this.pos.y, 0)), gE = g0 * re * re * smooth(M.r * 2, M.r * 5, d), gM = d < M.r * 8 ? M.g * (M.r / d) * (M.r / d) : 0;
      _g.set(0, -gE, 0).addScaledVector(_d, gM); this.dragA.copy(_v.copy(this.vel).sub(this.wind)).multiplyScalar(-0.5 * atm.rho * _v.length() * (this.lander ? 22 : 32) / mass); this.gLocal = moon ? gM : gE;
      if (moon) this.up.copy(_d).negate(); else this.up.copy(Y); const up = this.up;
      const gearH = this.lander ? this.spec.gearH : 37, gh = moon ? M.ground(this.pos) : world.groundHeight(this.pos.x, this.pos.z);
      this.alt = moon ? this.moonDist : this.pos.y; this.agl = this.alt - gearH - gh; this.vv = this.vel.dot(up);
      this.drift = _a.copy(this.vel).addScaledVector(up, -this.vv).length();
      const T = this.target(TG); this.off = _a.copy(this.pos).sub(T.p).addScaledVector(T.up, -_a.dot(T.up)).length(); this.range = this.pos.distanceTo(T.p);
      // air
      _v.copy(this.vel).sub(this.wind); const Va = _v.length(); this.qbar = 0.5 * atm.rho * Va * Va; this.ias = Va * Math.sqrt(atm.rho / 1.225); this.mach = atm.rho > 0.01 ? Va / atm.a : 1.5; // no sound barrier where there is no air
      _f.set(0, 0, -1).applyQuaternion(this.q);

      // ---------- on the ground
      if (this.onGround) {
        this.w.set(0, 0, 0); this.vel.set(0, 0, 0); this.agl = 0; this.nz = 1; this.legs = this.lander ? 1 : this.legs;
        if (this.mode === 'pad') { if (thr > 0) this.assist(); this.throttle = this.ab = this.rpm = this.thrust = 0; return; }
        if (this.mode === 'count') { // engines light in the last second and build up before the clamps let go
          const was = Math.ceil(this.count); this.count -= dt; if (Math.ceil(this.count) !== was && this.count > 0) this.say('tick', { n: Math.ceil(this.count) });
          this.throttle = this.ab = this.rpm = smooth(1.2, 0, this.count); if (this.count > 0) return; this.mode = 'fly'; this.onGround = false; this.airborne = 0; P.phase = 'climb'; this.say('liftoff', { body: 'earth' });
        } else { this.throttle = this.ab = this.rpm = this.thrust = 0; if (thr > 0 && (this.idle += dt) > 0.25) { if (this.body === 'earth' && !this.flying) { this.idle = 0; this.say('again'); return; } this.idle = 0; this.auto = false; this.touched = true; this.mode = 'land'; this.onGround = false; this.airborne = 0; this.say('liftoff', { body: this.body, hop: true }); } else if (thr <= 0) this.idle = 0; if (this.onGround) return; }
      }
      this.airborne += dt; this.legs += clamp((this.lander && (this.agl < 30000 || this.mode === 'land') ? 1 : 0) - this.legs, -0.4 * dt, 0.4 * dt);

      // ---------- who flies
      this.planTrip(dt, V); let want = null, acc = 0; this.rcs.set(0, 0, 0); const cap = Math.min(S.thrust * (1 + 0.15 * (1 - Math.min(1, atm.rho / 1.225))) / mass, 4.5 * g0) * (this.fuel > 0 ? 1 : 0); this.cap = cap;
      if (this.mode === 'fly') {
        if (this.auto && !this.stopping && this.airborne > 1.5 && (steer || thr < 0)) { this.auto = false; this.say('auto', { on: false }); }
        if (!this.auto) this.guard(V);
        if (this.lander && (P.phase === 'hop' || P.phase === 'brake' || P.phase === 'stop' || !this.auto) && this.airborne > 8 && this.agl < (this.auto && !this.stopping ? 2600 : 1600) && V < 75 && (!this.auto || this.stopping || this.off < 1300)) { this.mode = 'land'; this.touched = !this.auto || this.stopping; this.stopping = false; this.say('land'); }
      } else if (this.mode === 'land') {
        if (steer || thr) this.touched = true;
        if (this.agl > 3200) { this.mode = 'fly'; this.auto = false; this.dest = moon && this.vv > 0 ? 'earth' : this.dest; this.say('auto', { on: false }); }
      }
      if (this.mode === 'land') { this.park(dt, input, thr, T); want = _w; acc = -1; }
      else if (this.auto) { want = P.dir; acc = P.acc; }

      // ---------- engine and attitude
      let rate = 0.4;
      if (want) {
        const c = clamp(_f.dot(want), -1, 1), err = Math.acos(c); _n.crossVectors(_f, want); if (_n.lengthSq() < 1e-8) _n.set(1, 0, 0).applyQuaternion(this.q); _n.normalize();
        rate = this.mode === 'land' ? 1.2 : this.lander ? 0.55 : 0.3; const wr = Math.min(rate, err * (this.lander ? 1.6 : 0.9)); _qi.copy(this.q).invert(); _n.multiplyScalar(wr).applyQuaternion(_qi); _n.z = -input.roll * 0.5 * (this.mode === 'land' ? 1 : 0);
        this.w.lerp(_n, clamp(dt / 0.35, 0, 1));
        if (acc >= 0) { const t = c > 0.86 && cap > 0 ? clamp(acc * c / cap, 0, 1) : 0; this.throttle += clamp(t - this.throttle, -2.5 * dt, 2.5 * dt); }
      } else {
        this.throttle = clamp(this.throttle + thr * dt * 1.6, 0, 1);
        _qi.copy(this.q).invert(); _b.copy(_v).applyQuaternion(_qi); let al = 0, be = 0; if (Va > 20 && !this.lander) { al = Math.atan2(-_b.y, Math.max(-_b.z, 0.5)); be = Math.asin(clamp(_b.x / Va, -1, 1)); }
        const st = clamp(this.qbar / 9000, 0, 1) * 0.5; _n.set(input.pitch * 0.4 - 1.4 * al * st, -input.yaw * 0.4 - 1.4 * be * st, -input.roll * 0.7); this.w.lerp(_n, clamp(dt / 0.45, 0, 1));
      }
      if (this.health < 50) this.throttle = Math.min(this.throttle, 0.75);
      // near the ground by hand the lever covers only what a lander needs, so that a small movement is a small change
      let Tm = this.fuel > 0 ? this.throttle * cap : 0; const th = Tm * mass; this.thrust = th; this.fuel = Math.max(0, this.fuel - th / (S.isp * g0) / S.fuel * dt); this.ab = this.rpm = this.mode === 'land' ? clamp(Math.sqrt(this.throttle) * 0.9, 0, 1) : this.fuel > 0 ? this.throttle : 0; this.nz = Tm / g0;
      _F.copy(_g).addScaledVector(_f, Tm).add(this.rcs); _F.add(this.dragA);
      this.acc.copy(_F); this.vel.addScaledVector(_F, dt); this.pos.addScaledVector(this.vel, dt);
      const wm = this.w.length(); if (wm > 1e-6) { _n.copy(this.w).multiplyScalar(1 / wm); _q.setFromAxisAngle(_n, wm * dt); this.q.multiply(_q).normalize(); }

      // ---------- stages
      if (this.stage === 0 && this.fuel < BOOST_OUT) { this.stage = 1; this.say('stage', { part: 'boosters' }); }
      if (this.stage < 2) {
        const falling = this.vv < -25 && this.throttle < 0.05; this.cut = this.throttle < 0.02 && this.airborne > 5 && (this.pos.y > 90000 || falling) || this.fuel <= 0 ? this.cut + dt : 0;
        if (this.cut > 1.6 || this.fuel <= 0 && this.cut > 0.6) { this.stage = 2; this.fuel = 1; this.legs = 0; this.throttle = 0; this.say('stage', { part: 'core' }); if (falling && this.pos.y < 90000 && this.vv < 0) { this.dest = 'earth'; this.auto = true; this.replan(); } }
      }
      this.touch(world, gearH, moon, dt);
    }

    // the way to the point above the pad, as a direction in _h. Returns the distance; sets this.round when the way is not straight: the Moon
    // is in between, or the lander is so low that it would skim the hills
    aim(T) {
      const y = _a.copy(this.pos).sub(T.p).dot(T.up), near = this.range < 150000, low = near ? Math.max(0, this.off * 0.3 - y) * 0.9 : 0; this.round = low > 0;
      _w.copy(T.p).addScaledVector(T.up, WAY + low).addScaledVector(T.aside, ASIDE); _h.copy(_w).sub(this.pos); const d = _h.length(); _h.multiplyScalar(1 / Math.max(d, 1));
      _c.copy(M.pos).sub(this.pos); const t = _c.dot(_h); this.blocked = false;
      if (t > 0 && t < d && _c.lengthSq() - t * t < (M.r + 600) * (M.r + 600)) { // go round at about 18 km
        _c.normalize().negate(); _h.addScaledVector(_c, -_h.dot(_c)); if (_h.lengthSq() < 1e-4) _h.copy(M.W); _h.normalize().addScaledVector(_c, clamp((18000 - this.moonDist) / 12000, -0.4, 1.2)).normalize(); this.round = this.blocked = true;
      }
      return d;
    }
    // work out where to point and how hard to burn: the autopilot obeys it, and by hand it is what the guide on the screen shows
    planTrip(dt, V) {
      const P = this.plan, T = this.target(TG), d = P.d = this.aim(T), s = this.vel.dot(_h), aB = this.dest === 'earth' ? 27 : 33, h = this.agl, set = () => { P.acc = P.dir.length(); P.dir.normalize(); };
      _v0.copy(this.vel).addScaledVector(_h, -s); // drifting off the line
      if (this.stopping) { P.phase = 'stop'; const need = Math.max(V * V / (2 * Math.max(h - 700, 300)), 6); P.dir.copy(this.vel).multiplyScalar(-need / Math.max(V, 1)).sub(_g); set(); if (V < 40) { this.stopping = false; this.auto = false; } return; }
      // too low and too fast: first stop falling
      if (this.vv < -40 && h < 80000 && this.lander) { const nv = this.vv * this.vv / (2 * Math.max(h - 250, 40)); if (nv > (Math.min(this.cap || 30, 44) - this.gLocal) * 0.85) { P.dir.copy(this.vel).multiplyScalar(-0.15).addScaledVector(this.up, nv + this.vv * 0.15).sub(_g); set(); return; } }
      const straight = !this.round && s > 0 && _v0.length() < s * 0.2; if (P.phase === 'stop' || P.phase === 'pad') P.phase = 'climb';
      if (this.lander && (this.blocked || (this.range < 150000 && !(P.phase === 'brake' && straight && d > 2500) && !(P.phase === 'coast' && straight && d > 15000)))) {
        // close by: follow a speed that falls with the distance, always with time left to turn round
        P.phase = 'hop'; const vh = this.blocked ? 700 + Math.max(0, this.moonDist - 20000) * 0.02 : Math.min(1200, 15 * (Math.sqrt(169 + d / 7.5) - 13));
        P.dir.copy(_h).multiplyScalar(vh).sub(this.vel).multiplyScalar(1 / 5).clampLength(0, 40).sub(_g).sub(this.dragA); if (h < 500 && P.dir.dot(this.up) > 0) P.dir.addScaledVector(this.up, (500 - h) * 0.03); set(); return;
      }
      if (P.phase === 'hop') P.phase = 'climb';
      const vc = Math.min(CRUISE, aB * (Math.sqrt(169 + 1.8 * d / aB) - 13)), toGo = s * s / (2 * aB); // fast, but with time left to turn round and brake
      if (P.phase === 'climb') {
        if (s >= vc * 0.995) P.phase = 'coast'; else {
          const low = this.lander ? 150 : 900, high = this.lander ? 2500 : 42000, k = smooth(low, high, h);
          _a.copy(_h).multiplyScalar(vc).sub(this.vel).multiplyScalar(1 / 8).clampLength(0, 40).sub(_g).normalize(); P.dir.copy(this.up).multiplyScalar(1 - k).addScaledVector(_a, k).normalize();
          P.acc = clamp((vc - s) * 0.8 + 3, 0, 60); if (this.qbar > 30000) P.acc = Math.min(P.acc, 22); if (this.lander && h < 400) P.acc = Math.min(P.acc, 9 + this.gLocal); return;
        }
      }
      if (P.phase === 'coast') {
        P.acc = 0; this.turning = d < toGo + s * 13; if (this.turning) P.dir.copy(this.vel).multiplyScalar(-1).normalize(); else P.dir.copy(_h);
        if (s < Math.min(CRUISE * 0.4, vc * 0.6)) P.phase = 'climb'; if (d < toGo * 1.02 && this.lander) P.phase = 'brake';
        if (this.auto) this.rcs.copy(_v0).multiplyScalar(-0.12).addScaledVector(_g, -1).addScaledVector(_h, _g.dot(_h)).clampLength(0, 6);
        return;
      }
      P.dir.copy(_h).multiplyScalar(-Math.max(0, s * s - 900) / (2 * Math.max(d, 40))).addScaledVector(_v0, -0.4).sub(_g).sub(this.dragA); set(); if (V > 150 && P.dir.dot(this.vel) > 0) P.dir.copy(this.vel).multiplyScalar(-1 / V);
      if (s < 20) P.phase = 'climb';
    }
    // by hand and too fast to stop in time: brake for the player
    guard(V) {
      const vr = -this.vv; if (!this.lander && !(this.body === 'moon')) return; if (vr < 60) return;
      const moon = this.body === 'moon', cap = Math.min(this.cap, 44) - this.gLocal, room = this.agl - 900 - vr * 7; if (moon) { _a.copy(this.vel).normalize(); _c.copy(M.pos).sub(this.pos); const t = _c.dot(_a); if (t < 0 || Math.sqrt(Math.max(0, _c.lengthSq() - t * t)) > M.r + 1500) return; }
      if (V * V / (2 * Math.max(room, 50)) > cap * 0.72) { this.stopping = true; this.auto = true; this.say('guard'); }
    }
    // the landing assist. With no key pressed it brings the lander over the pad and sets it down by itself; the first touch gives the
    // player the steering: W A S D slide it over the ground, letting go stops it, and it only settles once it is over the pad
    park(dt, input, thr, T) {
      const up = this.up, h = Math.max(0, this.agl), here = this.range < 60000; _a.copy(T.p).sub(this.pos); _a.addScaledVector(up, -_a.dot(up)); const off = _a.length();
      _h.set(0, 0, 0); let vv; const over = here && off < M.site.pad * 0.8;
      if (!this.touched) { if (here) { _h.copy(_a).multiplyScalar(0.24).clampLength(0, clamp(off * 0.06, 28, 90)); } vv = -(0.75 + 0.15 * h); if (here && off > 14 && h < 60) vv = clamp((35 - h) * 0.3, -2, 3); }
      else {
        _b.copy(this.look).addScaledVector(up, -this.look.dot(up)); if (_b.lengthSq() < 1e-6) _b.copy(M.site.ez).negate(); _b.normalize(); _c.crossVectors(_b, up); const vm = clamp(5 + h * 0.05 + (here && off > 60 ? off * 0.05 : 0), 5, 28), fx = input.yaw, fy = -input.pitch;
        _h.copy(_b).multiplyScalar(fy * vm).addScaledVector(_c, fx * vm); if (!fx && !fy && over) _h.copy(_a).multiplyScalar(0.3).clampLength(0, 1.5); // over the pad it finds the middle by itself
        vv = thr > 0 ? 4 + 0.05 * h : thr < 0 ? -(1.1 + 0.22 * h) : over ? -(0.75 + 0.13 * h) : clamp((32 - h) * 0.25, -(0.6 + 0.08 * h), 2); // away from the pad it waits 32 m up
      }
      vv = clamp(vv, -45, 30); const vv0 = this.vv;
      _v0.copy(this.vel).addScaledVector(up, -vv0); _h.sub(_v0).multiplyScalar(1.1).clampLength(0, 5.5); this.lean = _h.length();
      const av = clamp((vv - vv0) * 1.6 + this.gLocal, 0, this.cap || 0); _w.copy(up).addScaledVector(_h, 0.035).normalize(); // leans into the way it is pushed
      const need = av / Math.max(0.5, _f.dot(up)), t = this.cap > 0 ? clamp(need / this.cap, 0, 1) : 0; this.throttle += clamp(t - this.throttle, -3 * dt, 3 * dt);
      this.rcs.copy(_h).addScaledVector(_f, -need); this.rcs.addScaledVector(up, -this.rcs.dot(up)); this.rcs.copy(_h).addScaledVector(_n.copy(_f).addScaledVector(up, -_f.dot(up)), -this.throttle * this.cap).clampLength(0, 7);
    }

    // contact with the Earth or the Moon
    touch(world, gearH, moon) {
      const gh = moon ? M.ground(this.pos) : world.groundHeight(this.pos.x, this.pos.z), h = (moon ? this.pos.distanceTo(M.pos) - M.r : this.pos.y) - gh; _f.set(0, 0, -1).applyQuaternion(this.q); const lean = _f.dot(this.up);
      if (h > Math.max(this.lander ? 3 : 5, gearH * Math.abs(lean))) return; const vv = this.vel.dot(this.up), side = _a.copy(this.vel).addScaledVector(this.up, -vv).length(), where = moon ? 'on the Moon' : 'on landing';
      if (vv > 0.2 || (this.airborne < 2 && vv > -1.5)) return; if (!this.lander) return this.crash('The rocket fell back: only the lander has legs');
      if (!moon && world.surfaceAt(this.pos.x, this.pos.z) === 'water') return this.crash('Came down in the sea');
      if (vv < -6 || side > 5) return this.crash((moon ? 'Hit the Moon at ' : 'Hit the ground at ') + Math.round(G.units.spd(this.vel.length())) + ' ' + G.units.spdU);
      if (lean < 0.88) return this.crash('Tipped over ' + where);
      if (moon) { const l = M.local(this.pos, {}); if (l.on && Math.hypot(M.height(l.x + 5, l.z) - M.height(l.x - 5, l.z), M.height(l.x, l.z + 5) - M.height(l.x, l.z - 5)) > 5.5) return this.crash('Tipped over on a steep slope'); }
      this.onGround = true; this.mode = 'down'; this.flying = false; this.idle = 0; this.sink = -vv; this.throttle = this.ab = this.rpm = 0; this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.surface = moon ? 'moon' : world.surfaceAt(this.pos.x, this.pos.z);
      this.pos.addScaledVector(this.up, gearH - h); _q.setFromUnitVectors(_f, this.up); this.q.premultiply(_q).normalize();
      const t = this.dest === (moon ? 'moon' : 'earth') ? this.off : 1e9; this.say('touchdown', { sink: -vv, body: this.body, off: t, pad: t < M.site.pad });
    }
    crash(reason) { if (this.crashed) return; this.crashed = true; this.crashReason = reason; this.events.push({ type: 'crash', reason }); }
    euler() { _e.setFromQuaternion(this.q, 'YXZ'); return _e; }
  }
  const Y = new V3(0, 1, 0), E = new V3(0, 0, 1), TG = {}, _v0 = new V3();
  G.RocketFlight = RocketFlight; G.LANDER = { stages: STAGES };
})();
