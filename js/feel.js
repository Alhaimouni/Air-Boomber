// What flying feels like: the stick under the keyboard, the camera that is pulled along behind the aircraft, and the pilot's head and eyes.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, Q = T.Quaternion, clamp = G.clamp, smooth = G.smoothstep;
  const X = new V3(1, 0, 0), Y = new V3(0, 1, 0);

  // ---------- the stick. A key is either down or up, a hand is not: the stick moves slowly at first and faster the longer the key is held, so a tap is a small
  // correction and a held key reaches the stop after about half a second. Let go, and it springs back to the middle
  class Stick {
    constructor() { this.v = { pitch: 0, roll: 0, yaw: 0 }; }
    reset() { this.v.pitch = this.v.roll = this.v.yaw = 0; }
    read(key, dt) {
      const v = this.v;
      for (const k in v) {
        const to = key[k]; let a = v[k];
        if (to && a * to >= 0) a = to > 0 ? Math.min(to, a + (1.3 + 2 * a) * dt) : Math.max(to, a - (1.3 - 2 * a) * dt);
        else { a *= Math.exp(-18 * dt); a -= clamp(a, -0.5 * dt, 0.5 * dt); }
        v[k] = a;
      }
      return v;
    }
  }

  // ---------- shaking: a few swings of unrelated length added up. Unlike a new random number for every picture it looks the same at any frame rate
  const noise = (t, i) => (Math.sin(t * 6.283 + i * 2.1) + Math.sin(t * 9.71 + i * 4.7) * 0.7 + Math.sin(t * 15.13 + i * 1.3) * 0.4) * 0.5;

  const _f = new V3(), _u = new V3(), _a = new V3(), _b = new V3(), _r = new V3(), _q = new Q(), _q2 = new Q(), _m = new T.Matrix4();
  const turn = (v, ax, a) => v.applyQuaternion(_q.setFromAxisAngle(ax, a));

  const F = G.Feel = {
    stick: new Stick(), up: new V3(0, 1, 0), off: new V3(), offV: new V3(), head: new V3(), headV: new V3(), look: [0, 0], acc: new V3(), vel: new V3(), pos: new V3(), fov: 0, t: 0, strain: 0, flight: null,
    reset(f) { F.flight = f; F.stick.reset(); F.up.set(0, 1, 0); [F.off, F.offV, F.head, F.headV, F.acc].forEach((v) => v.set(0, 0, 0)); F.look[0] = F.look[1] = 0; F.fov = 0; F.strain = 0; F.vel.copy(f.vel); F.pos.copy(f.pos); },

    // once a frame, before either camera: how hard the aircraft is being pushed, in the world's directions
    sense(f, s, dt, live) {
      if (f !== F.flight || F.pos.distanceToSquared(f.pos) > Math.pow(f.vel.length() * 0.4 + 60, 2)) F.reset(f); // a new flight, or moved by a checkpoint
      F.pos.copy(f.pos); if (!(dt > 0)) return; F.t += dt;
      if (live) F.acc.copy(f.vel).sub(F.vel).multiplyScalar(1 / dt).clampLength(0, 120); else F.acc.set(0, 0, 0); F.vel.copy(f.vel);
      F.rate = clamp(9 * Math.sqrt(12 / Math.max(12, s.span)), 3.5, 9) * 0.5; // a big airframe shakes slowly
    },

    // the outside camera hangs on a soft spring: pull up and the aircraft climbs in the picture before the camera follows, light the afterburner and it draws away,
    // brake and it comes back. It leans a little into a bank, and goes over the top of a loop with the aircraft instead of turning round there
    chase(cam, f, s, dt, o) {
      const dead = o.dead, C = o.fwd, up = F.up, wd = s.cam.dist, soft = clamp(4.4 - s.span * 0.028, 2.4, 4.2);
      _f.set(0, 0, -1).applyQuaternion(f.q);
      if (dead) { _f.y = clamp(_f.y, -0.25, 0.25); _f.normalize(); } else if (s.heli) { const d = f.V > 12 ? 0.35 * smooth(12, 40, f.V) / f.V : 0; _f.y = 0; _f.normalize().addScaledVector(f.vel, d); _f.y = clamp(_f.y, -0.3, 0.3) - 0.04; _f.normalize(); } // it nods and flares a great deal: the camera stays level and watches
      else if (!f.onGround && f.V > 40) _f.addScaledVector(f.vel, 0.7 / f.V).normalize(); // between where it points and where it goes
      if (F.away) { F.away = false; C.copy(_f); up.set(0, 1, 0); F.off.set(0, 0, 0); F.offV.set(0, 0, 0); } // back from the cockpit
      // turn the camera's direction towards it, and carry its "up" along
      const g0 = clamp(C.dot(_f), -1, 1), ang = Math.acos(g0) * (1 - Math.exp(-soft * dt));
      if (ang > 1e-6) { _a.crossVectors(C, _f); if (_a.lengthSq() < 1e-10) _a.copy(up); _a.normalize(); _q.setFromAxisAngle(_a, ang); C.applyQuaternion(_q).normalize(); up.applyQuaternion(_q); }
      up.addScaledVector(C, -up.dot(C)); if (up.lengthSq() < 1e-4) { up.set(0, 1, 0).addScaledVector(C, -C.y); if (up.lengthSq() < 1e-4) up.set(1, 0, 0); } up.normalize();
      // which way is up: the sky, with a share of the aircraft's own bank. Straight up or down there is no answer, and the camera waits
      const flat = 1 - smooth(0.8, 0.98, Math.abs(C.y)), k = dead ? 0 : (s.heli ? 0.14 : 0.27) * Math.max(0, Math.cos(o.yaw));
      _u.set(0, 1 - k, 0); if (k) { _b.set(0, 1, 0).applyQuaternion(f.q); _u.addScaledVector(_b, k); } _u.addScaledVector(C, -_u.dot(C));
      if (flat > 0 && _u.lengthSq() > 1e-6) { _u.normalize(); _r.crossVectors(C, up); const e = Math.atan2(_u.dot(_r), _u.dot(up)); up.applyQuaternion(_q.setFromAxisAngle(C, clamp(e * 2.6, -1.4, 1.4) * flat * dt)); } // turning about the line of sight
      // the spring. Lengthwise it is softer, so that thrust and brakes can be seen
      const w = clamp(6.2 - wd * 0.02, 3.6, 5.8), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, along = F.acc.dot(C); _a.copy(F.acc).addScaledVector(C, along * 1.6).multiplyScalar(wd / 26 > 1 ? Math.sqrt(wd / 26) : 1);
      if (dead) _a.set(0, 0, 0);
      for (let i = 0; i < n; i++) { F.offV.addScaledVector(F.off, -w * w * h).addScaledVector(F.offV, -2 * 0.85 * w * h).addScaledVector(_a, -h); F.off.addScaledVector(F.offV, h); }
      F.off.clampLength(0, wd * 0.17);
      F.fov += (clamp(along * 0.28, -2, 4.5) * (dead ? 0 : 1) - F.fov) * Math.min(1, dt * 2.2);
      // the player's own look round, about the camera's axes
      _f.copy(C); _u.copy(up); turn(_f, _u, o.yaw); _r.crossVectors(_f, _u).normalize(); const p = clamp(o.pitch - 0.16, -1.5, 1.5); turn(_f, _r, p); turn(_u, _r, p);
      const lv = (dead ? 1 : smooth(0.1, 0.9, Math.abs(Math.sin(o.yaw / 2)) * 1.4)) * (1 - smooth(0.9, 0.99, Math.abs(_f.y))); // seen from the side or the front the horizon is level
      if (lv > 0) { _u.multiplyScalar(1 - lv); _u.y += lv; _u.addScaledVector(_f, -_u.dot(_f)); if (_u.lengthSq() < 1e-4) _u.copy(up); _u.normalize(); _r.crossVectors(_f, _u).normalize(); }
      _b.copy(f.pos); _b.y += s.cam.height * 0.35; _b.add(F.off); // what the camera looks at: the aircraft, or the place where it would be without the push
      const sh = o.shake * 0.42, t = F.t * F.rate; _b.addScaledVector(_r, noise(t, 1) * sh).addScaledVector(_u, noise(t, 2) * sh);
      cam.position.copy(_b).addScaledVector(_f, -wd * o.zoom);
      const low = o.ground(cam.position.x, cam.position.z) + 1.5; if (cam.position.y < low) cam.position.y = low;
      cam.up.copy(_u); cam.lookAt(_b); cam.rotateZ(noise(t, 3) * o.shake * 0.006);
      cam.fov = 58 + clamp(f.V / 340, 0, 2) * 6 + F.fov; cam.near = 1;
    },

    // the pilot's head. The neck gives: back into the seat with the afterburner, forward under the brakes, down in a pull-up, up off the seat in a bump.
    // In a turn the eyes go to where the aircraft will be
    seat(cam, f, s, mq, dt, o) {
      F.away = true;
      _q2.copy(mq).invert(); _a.copy(F.acc).applyQuaternion(_q2); _b.set(0, 1, 0).applyQuaternion(_q2); // what the seat pushes with, less the one g of sitting still
      _a.addScaledVector(_b, 9.81); _a.y -= 9.81; _a.set(clamp(_a.x, -25, 25) * 0.1, clamp(_a.y, -25, 80) * 0.055, clamp(_a.z, -35, 35) * 0.2);
      const w = 9, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, H = F.head;
      for (let i = 0; i < n; i++) { F.headV.addScaledVector(H, -w * w * h).addScaledVector(F.headV, -2 * 0.55 * w * h).addScaledVector(_a, -h); H.addScaledVector(F.headV, h); }
      H.set(clamp(H.x, -0.03, 0.03), clamp(H.y, -0.05, 0.03), clamp(H.z, -0.06, 0.03));
      const free = Math.abs(o.yaw) > 0.03 || Math.abs(o.pitch) > 0.03 || f.onGround, e = f.euler(), bank = clamp(-e.z, -1.1, 1.1) * Math.max(0, Math.cos(e.x)), L = F.look, ease = Math.min(1, dt * 1.7);
      L[0] += ((free ? 0 : -bank * 0.085) - L[0]) * ease; L[1] += ((free ? 0 : clamp(f.w.x * 0.22, -0.03, 0.09) + Math.abs(bank) * 0.03) - L[1]) * ease;
      const E = s.cam.cockpit, t = F.t * F.rate, sh = o.shake;
      cam.position.set(E[0] + H.x + noise(t, 1) * sh * 0.007, E[1] + H.y + noise(t, 2) * sh * 0.012, E[2] + H.z).applyQuaternion(mq).add(o.at);
      _q.setFromAxisAngle(Y, o.yaw + L[0]); _q2.setFromAxisAngle(X, clamp(o.pitch + L[1] - (s.span > 22 ? 0.17 : 0.12) + noise(t, 4) * sh * 0.0035, -1.45, 1.45)); // a pilot's resting gaze takes in the top of the panel
      cam.quaternion.copy(mq).multiply(_q).multiply(_q2);
      cam.fov = clamp(64 * Math.sqrt(o.zoom), 28, 100); cam.near = 0.04;
    },

    // blood leaves the head in a long hard turn: nothing for the first seconds, then the edges of the picture go dark, and a few seconds of easy flying bring them back
    gDark(nz, dt) {
      F.strain = clamp(F.strain + (nz > 5.5 ? (nz - 5) * 0.045 : -0.4) * dt, 0, 1);
      return Math.max(clamp((F.strain - 0.35) / 0.65, 0, 1) * 0.82, nz < -2 ? clamp((-2 - nz) / 2, 0, 0.9) : 0);
    },

    // shaking of the airframe that the wings themselves make: fighters rumble long before the stall, airliners only close to it
    wingBuffet(f, s) { return f.onGround || f.V < 40 ? 0 : smooth(s.maxG > 5 ? 0.5 : 0.78, 1, f.alpha / s.alphaStall) * clamp(f.qbar / 16000, 0.25, 1.1) * 0.8; },
    // rolling along the ground: the faster, the rougher
    roll(f) { return f.onGround ? clamp(f.V / 80, 0, 1) * (f.surface === 'paved' ? 0.045 : 0.2) : 0; }
  };
  G.Stick = Stick;
})();
