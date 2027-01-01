// How a helicopter flies. The rotor pulls straight up out of its own disc: tilt the disc and the machine is drawn that way. The flight computer does what a
// pilot's hands do without thinking: let go of everything and it stops over its place (when slow) or keeps its speed (when fast), at the height it has.
//   W / S tilt it forward and back, A / D bank and turn it, Q / E turn it on the spot, Shift / Z up and down, B brake to a hover
(function () {
  'use strict';
  const V3 = THREE.Vector3, clamp = G.clamp, smooth = G.smoothstep, lerp = G.lerp, g0 = 9.80665, tan = Math.tan, SKIN = 0.6;
  const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new V3();

  // how high a building really stands at a point: many towers step back or end in a point, and the box round them is no place to land
  function topAt(b, x, z) {
    let L = b.tops; if (L === undefined) {
      if (b.mesh || !b.bm) return b.h; const out = [];
      for (let k = 0; k < 3; k++) { if (!b.bm[k] || !b.rg[k] || !b.rg[k][1]) continue; const a = b.bm[k].geometry.attributes.position.array, s = b.rg[k][0] * 3, e = s + b.rg[k][1] * 3;
        for (let i = s; i < e; i += 9) { const ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (Math.abs(ny) > 0.05 * Math.hypot(nx, ny, nz) && Math.abs(ny) > 1e-4) out.push(a[i] + b.bx, a[i + 1], a[i + 2] + b.bz, a[i + 3] + b.bx, a[i + 4], a[i + 5] + b.bz, a[i + 6] + b.bx, a[i + 7], a[i + 8] + b.bz); } }
      L = b.tops = out.length ? new Float32Array(out) : null;
    }
    if (!L) return b.h; let h = -1e9;
    for (let i = 0; i < L.length; i += 9) {
      const x0 = L[i], z0 = L[i + 2], ax = L[i + 3] - x0, az = L[i + 5] - z0, bx = L[i + 6] - x0, bz = L[i + 8] - z0, px = x - x0, pz = z - z0, D = ax * bz - az * bx, u = (px * bz - pz * bx) / D, v = (ax * pz - az * px) / D;
      if (u >= -1e-3 && v >= -1e-3 && u + v <= 1.002) { const y = L[i + 1] + u * (L[i + 4] - L[i + 1]) + v * (L[i + 7] - L[i + 1]); if (y > h) h = y; }
    }
    return h;
  }
  const FEET = [[0, 0], [1.8, 1.8], [-1.8, 1.8], [1.8, -1.8], [-1.8, -1.8]];
  // the ground, or the top of a building that one is above: a helicopter may land on either
  function floor(w, x, z, y) {
    let h = w.groundHeight(x, z), roof = null;
    if (w.forNear) w.forNear(x, z, 1, (b) => { if (!b.alive || b.h <= h) return; const q = G.inBox(b, x, z); if (Math.abs(q.x) > b.hw || Math.abs(q.z) > b.hd) return; let t = -1e9; for (const p of FEET) t = Math.max(t, topAt(b, x + p[0], z + p[1])); if (t > h && y > t - 1.2) { h = t; roof = b; } });
    floor.roof = roof; return h;
  }

  class HeliFlight extends G.Flight {
    constructor(spec) { super(spec); this.h = spec.heli; this.run = false; this.hu = null; this.hy = null; this.accU = 0; this.vfe = this.vle = 9999; this.t = Math.random() * 60; }

    reset(pos, heading, speed) {
      const h = this.h; super.reset(pos, heading, Math.min(speed, h.v * 0.62)); this.flaps = this.flapsTarget = 0; this.gear = this.gearTarget = h.fold && speed > 0 ? 0 : 1; this.hu = this.hy = null; this.accU = 0; this.th = this.ph = 0;
      if (speed > 0) { this.run = true; this.rpm = 1; this.throttle = 0.6; this.hu = Math.min(speed, h.v * 0.62); this.hy = pos.y; } else { this.run = false; this.rpm = 0; this.throttle = 0; _e.set((h.sit || 0) / 57.3, heading, 0, 'YXZ'); this.q.setFromEuler(_e); }
    }

    step(dt, input, world) {
      const s = this.spec, h = this.h, c = this.ctl; if (this.crashed) return; this.t += dt;
      const cr = (a, b, k) => a + clamp(b - a, -k * dt, k * dt);
      c.pitch = cr(c.pitch, input.pitch, 4); c.roll = cr(c.roll, input.roll, 4.5); c.yaw = cr(c.yaw, input.yaw, 4); this.brake = cr(this.brake, input.brake ? 1 : 0, 3);
      const lever = input.lever == null ? 0 : Math.abs(input.lever - 0.5) < 0.08 ? 0 : (input.lever - 0.5) * 2, up = clamp(input.throttleDelta / 0.45 + lever, -1, 1), sick = this.health < 50;
      const atm = G.atmosphere(this.pos.y); _e.setFromQuaternion(this.q, 'YXZ'); let th = _e.x, ps = _e.y, ph = -_e.z; // nose up, heading (to the left), bank to the right
      let fx = -Math.sin(ps), fz = -Math.cos(ps); const V = this.vel, u = V.x * fx + V.z * fz, v = V.x * -fz + V.z * fx, sp = Math.hypot(u, v);
      const bot = this.pos.y - s.gearH, gh = floor(world, this.pos.x, this.pos.z, bot), roof = floor.roof; this.agl = bot - gh;

      // the engine: the first touch of Shift starts it, a few seconds later the rotor carries
      if (up > 0.1 || !this.onGround) this.run = true; else if (this.onGround && (up < -0.1 || (this.rest = (this.rest || 0) + dt) > 5)) this.run = false; if (up > 0.1) this.rest = 0;
      this.rpm = clamp(this.rpm + (this.run ? (0.08 + 0.34 * this.rpm) * h.spool : -0.02 - 0.085 * this.rpm) * dt, 0, 1);

      if (this.onGround) {
        const surf = roof ? 'paved' : world.surfaceAt(this.pos.x, this.pos.z), sit = (h.sit || 0) / 57.3, k = 1 - Math.exp(-4 * dt), stop = (h.skid ? 7 : 2.2 + 5 * this.brake) * dt; this.surface = surf;
        this.throttle = cr(this.throttle, up > 0.1 ? 0.35 : 0, up > 0.1 ? 0.3 : 1); th += (sit - th) * k; ph += -ph * k; this.w.x = this.w.z = 0;
        this.w.y += (-clamp(c.yaw + c.roll * 0.6, -1, 1) * 0.6 * smooth(0.85, 1, this.rpm) - this.w.y) * Math.min(1, dt * 4); ps += this.w.y * dt;
        const f = sp > 1e-3 ? Math.max(0, sp - stop) / sp : 0; V.x *= f; V.z *= f; V.y = 0; this.pos.x += V.x * dt; this.pos.z += V.z * dt; this.hu = this.hy = null; this.nz = 1; this.accU = 0;
        this.pos.y = floor(world, this.pos.x, this.pos.z, bot) + s.gearH;
        if (!roof && surf === 'water') return this.crash('Sank in the sea');
        if (this.rpm > 0.96 && up > 0.1) { this.onGround = false; V.y = 0.5; this.events.push({ type: 'liftoff' }); }
      } else {
        // ---- along the nose. fast: 0 hovering to 1 flying
        const fast = smooth(9, 26, Math.abs(u)), push = -c.pitch, r = clamp(u / h.v, -0.5, 1.25), lim = lerp(h.tilt || 0.42, h.trim || 0.19, clamp(r, 0, 1)), prop = (h.prop || 0) * clamp(1.15 - r * 0.2, 0, 1.2), vTop = g0 * tan(h.trim || 0.19) + (h.prop || 0) * 0.95, drag = vTop * r * Math.abs(r);
        let a; // what the pilot asks for, m/s2, before the drag
        if (this.brake > 0.3) { a = clamp(-u * 0.55, -6, 6); this.hu = null; }
        else if (Math.abs(push) > 0.04) { a = push > 0 ? push * (g0 * tan(lim) + prop) - drag : push * (u > 4 ? 5 : 3.2 * smooth(-13, -8, u)); this.hu = null; }
        else { if (this.hu == null) this.hu = Math.abs(u) < 14 ? 0 : clamp(u + this.accU * 0.5, 0, h.v); a = clamp((this.hu - u) * 0.55, -3.6, 3.6); if (up < -0.1 && this.agl < 45 && u > 6) { a = Math.min(a, clamp((6 + this.agl * 0.45 - u) * 0.6, -4.5, 0)); this.hu = null; } } // coming in to land: the speed goes as the ground comes near
        let need = a + drag, pull = 0; if (h.prop) { pull = clamp(need, -1.5, prop); need -= pull; } // propellers push without the nose going down
        const thD = -clamp(Math.atan(need / g0), -0.42, lim) + (h.prop ? 0.012 : 0);
        // ---- sideways
        const bank = lerp(0.33, h.bank || 0.85, fast); let phD = c.roll * bank; if (Math.abs(c.roll) < 0.04) phD = clamp(-v * 0.11, -0.28, 0.28);
        const wob = this.gustRoll * 0.5 + (sick ? 0.05 * Math.sin(this.t * 2.3) : 0) + 0.006 * Math.sin(this.t * 1.1) + 0.004 * Math.sin(this.t * 2.9 + 1); // never quite still
        const turn = -g0 * tan(ph) / Math.max(u, 14) * fast - c.roll * 0.62 * (1 - fast) - c.yaw * (h.yaw || 1.15) * (1 - 0.72 * fast) - clamp(v * 0.05, -0.6, 0.6) * fast + (sick ? 0.1 : 0);
        // ---- the body follows with the inertia it has
        const wn = h.wn || 4; this.w.x += ((thD + wob * 0.4 - th) * wn * wn - 1.9 * wn * this.w.x) * dt; this.w.z += ((ph - phD - wob) * wn * wn * 1.3 - 2.05 * wn * this.w.z) * dt; this.w.y += (turn - this.w.y) * Math.min(1, dt * (h.wy || 3));
        th = clamp(th + this.w.x * dt, -0.9, 0.9); ph = clamp(ph - this.w.z * dt, -1.25, 1.25); ps += this.w.y * dt;
        // ---- up and down. Close to the ground it comes down ever more slowly and sets itself down
        const ahead = Math.max(gh, world.groundHeight(this.pos.x + V.x * 1.6, this.pos.z + V.z * 1.6), world.groundHeight(this.pos.x + V.x * 3.2, this.pos.z + V.z * 3.2)), low = bot - ahead, ceil = clamp((s.ceiling - this.pos.y) / 400, 0, 1); let vy;
        if (Math.abs(up) > 0.05) { vy = up > 0 ? up * h.climb * ceil : up * h.climb * 0.85; this.hy = null; } else { if (this.hy == null) this.hy = this.pos.y + V.y * (0.35 + Math.abs(V.y) * 0.085); vy = clamp((this.hy - this.pos.y) * 0.9, -3.5, 3.5); }
        vy = Math.max(vy, -(0.75 + Math.max(0, this.agl) * 0.42)); if (sp > 9 && this.agl < 8) vy = Math.max(vy, (2.5 - this.agl) * 0.8); if (sp > 6 && low < 5 && up > -0.05) { vy = Math.max(vy, Math.min(h.climb * 1.2, (6 - low) * 1.1)); this.hy = null; } // rising ground ahead
        if (sick) vy -= 1.2; const ay = clamp((vy - V.y) * 1.9, -5, 6.5), air = Math.sqrt(atm.rho / 1.225);
        // ---- forces: the tilted rotor, the propellers, the drag; the fin keeps the tail behind when flying
        const lift = (g0 + ay) * (0.35 + 0.65 * air), au = -lift * tan(clamp(th, -0.7, 0.7)) + pull - drag, av = lift * tan(clamp(ph, -1.1, 1.1)) - v * lerp(0.16, 0.9, fast);
        this.accU = au; fx = -Math.sin(ps); fz = -Math.cos(ps); V.x += (fx * au - fz * av) * dt; V.z += (fz * au + fx * av) * dt; V.y += ay * dt; this.pos.addScaledVector(V, dt);
        this.nz = (g0 + ay) / g0 / Math.max(0.3, Math.cos(ph) * Math.cos(th)); this.throttle += (clamp(0.44 + 0.34 * r * r + 0.3 * V.y / h.climb + 0.16 * (this.nz - 1), 0.08, 1) - this.throttle) * Math.min(1, dt * 3);
        // ---- touching something
        const b2 = this.pos.y - s.gearH, f2 = floor(world, this.pos.x, this.pos.z, b2); this.agl = b2 - f2;
        if (this.agl <= 0) {
          const top = floor.roof, sink = -V.y, sp2 = Math.hypot(V.x, V.z), surf = top ? 'paved' : world.surfaceAt(this.pos.x, this.pos.z), gx = world.groundHeight, slope = top ? 0 : Math.max(Math.abs(gx.call(world, this.pos.x + 4, this.pos.z) - gx.call(world, this.pos.x - 4, this.pos.z)), Math.abs(gx.call(world, this.pos.x, this.pos.z + 4) - gx.call(world, this.pos.x, this.pos.z - 4))) / 8;
          if (surf === 'water') return this.crash('Ditched in the sea'); if (this.agl < -3.5) return this.crash('Crashed into terrain');
          if (sink > 6) return this.crash('Hard landing — ' + G.units.sink(sink)); if (sp2 > (h.skid ? 13 : 22)) return this.crash('Hit the ground at speed'); if (Math.abs(ph) > 0.42 || Math.abs(th) > 0.5) return this.crash('The rotor struck the ground'); if (slope > 0.4) return this.crash('Rolled over on a steep slope');
          this.onGround = true; this.roof = top; this.rest = 0; this.surface = surf; this.pos.y = f2 + s.gearH; V.y = 0; this.events.push({ type: 'touchdown', sink, surf });
        }
      }
      if (h.fold) { this.gearTarget = this.onGround || (this.agl < 32 && sp < 32) ? 1 : sp > 36 || this.agl > 60 ? 0 : this.gearTarget; this.gear = cr(this.gear, this.gearTarget, 0.45); if (this.onGround) this.gear = 1; }
      _e.set(th, ps, -ph, 'YXZ'); this.q.setFromEuler(_e);
      this.V = V.length(); const va = _p.copy(V).sub(this.wind).length(); this.mach = va / atm.a; this.qbar = 0.5 * atm.rho * va * va; this.ias = va * Math.sqrt(atm.rho / 1.225); this.alpha = this.beta = 0; this.decel = 0; this.flaps = this.flapsTarget = 0;
    }
    stand() { return this.spec.gearH; }
  }
  // what the body runs into: anything that reaches higher than its skids
  HeliFlight.hit = (w, f) => {
    if (Math.hypot(f.vel.x, f.vel.z) < 2.5 && !(f.agl < -1)) return null; // settling beside a chimney or a wall is no crash
    const R = 2.6, x = f.pos.x, z = f.pos.z, y = f.pos.y - f.spec.gearH + SKIN; let hit = null;
    w.forNear(x, z, R, (b) => { if (hit || !b.alive || b === f.roof && f.onGround || y >= b.h) return; const q = G.inBox(b, x, z); if (Math.abs(q.x) > b.hw + R || Math.abs(q.z) > b.hd + R) return;
      if (b.tops === undefined) topAt(b, x, z); if (!b.tops) { hit = b; return; } for (let i = 0; i < 9 && !hit; i++) { const a = i * 0.785, r = i ? R : 0; if (topAt(b, x + Math.cos(a) * r, z + Math.sin(a) * r) > y + 0.6) hit = b; } });
    return hit;
  };
  HeliFlight.topAt = topAt; G.HeliFlight = HeliFlight;
})();
