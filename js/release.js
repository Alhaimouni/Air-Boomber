// How a bomb leaves the aircraft and flies. It hangs on a station, it is pushed off along the aircraft's own "down", whichever way that points at the moment, and it
// takes along the speed, the attitude and the turning of the aircraft. From then on it is a body of its own: the air turns its nose into the wind by way of the
// fins, it overshoots and swings a few times, and while it flies crooked the air pushes it aside and brakes it. Released upside down it goes up first and then over.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, Q = T.Quaternion, clamp = G.clamp, smooth = G.smoothstep, g0 = 9.81, H = 1 / 60;
  const _n = new V3(), _u = new V3(), _p = new V3(), _w = new V3(), _r = new V3(), _d = new V3(), _q = new Q(), _c = new V3();

  const air = { rho: 1.225, a: 340 };
  const atm = (y) => { const h = y > 0 ? y : 0, t = h < 11000 ? 288.15 - 0.0065 * h : 216.65; air.rho = h < 11000 ? 1.225 * Math.pow(t / 288.15, 4.256) : 0.3639 * Math.exp(-(h - 11000) / 6341.6); air.a = Math.sqrt(401.874 * t); return air; };
  // the parachute opens between the first and the third second and then holds the bomb at def.chute m/s
  const opened = (D, t) => (D.chute ? smooth(1, 3.2, t) : 0);
  const area = (D) => Math.PI * D.r * D.r, cdAt = (D, M) => (D.cd || 0.14) * (1 + 1.7 * smooth(0.85, 1.1, M) - 0.5 * smooth(1.2, 2.2, M));
  const chuteK = (D, t, V) => (D.chute ? opened(D, t) * g0 * V / (D.chute * D.chute) : 0);

  const R = G.Release = {
    opened,
    // the rack pushes this fast (m/s); the heaviest ones are only let go with a shove
    push: (D) => (D.m > 3000 ? 2 : 4),

    // where the next bomb hangs, in the aircraft's own axes: on a pylon, or in the bay behind the belly skin, from where it comes out. w: the rack, first: it is the one shown under the wings
    station(out, model, spec, w, first) {
      const ud = model && model.userData || {}, S = ud.stores, D = w.def, n = w.count;
      if (S && S.length) { out.copy(S[first ? Math.max(0, Math.ceil(n / w.max * S.length) - 1) : n % S.length].position); out.y += G.Flex.at(out.x, out.z); return out; }
      const big = spec.span > 22, x = D.r > 0.5 || w.max < 2 ? 0 : (n % 2 ? 1 : -1) * Math.min(spec.span * 0.035, 0.95), z = big && D.len < 5 ? ((n >> 1) % 4 - 1.5) * spec.length * 0.045 : 0, h = ud.hull, lo = h ? h.low(x, z) : null;
      return out.set(x, (lo == null ? -1 : lo) + D.r * 1.15, z);
    },

    // the bomb at the moment it is let go. b: an object with pos, vel, q, w (turning, in the world's axes)
    begin(b, f, D, at, wind) {
      b.def = D; b.t = 0; b.wind = wind; b.pos.copy(at).applyQuaternion(f.q).add(f.pos); b.q.copy(f.q);
      _w.copy(f.w).cross(at); _w.y -= R.push(D); b.vel.copy(f.vel).add(_w.applyQuaternion(f.q));
      b.w.copy(f.w); b.w.x -= D.m > 3000 ? 0.12 : 0.45; b.w.applyQuaternion(f.q); // the front foot of the rack pushes harder: nose away from the aircraft
      return b;
    },

    // one short step of its flight
    step(b, dt) {
      const D = b.def, A = atm(b.pos.y); _u.copy(b.vel); if (b.wind) _u.sub(b.wind); const V = Math.max(1, _u.length()); _u.multiplyScalar(1 / V);
      _n.set(0, 0, -1).applyQuaternion(b.q); const c = _n.dot(_u), k = 0.5 * A.rho * V * V * area(D) / D.m, o = opened(D, b.t);
      // the fins turn the nose into the air. A bomb with a guidance kit damps its own swinging, the others swing it out
      const w2 = 11.5 * k / D.len * (D.shape === 'drum' ? 0.5 : 1) + 7 * o, damp = 2 * ((D.kit ? 0.16 + 0.34 * smooth(0.6, 1.6, b.t) : 0.15) + 0.3 * o) * Math.sqrt(w2);
      b.w.addScaledVector(_w.crossVectors(_n, _u), w2 * dt); const s = b.w.dot(_n); b.w.addScaledVector(_n, -s);
      _w.set(_u.z, 0, -_u.x).multiplyScalar(g0 / V); b.w.sub(_w).multiplyScalar(Math.exp(-damp * dt)).add(_w); // it comes to rest along its curved path, not along a straight line
      const spin = s + ((D.kit || D.chute ? 0 : Math.min(3, V * 0.011)) - s) * Math.min(1, dt * 0.5); b.w.addScaledVector(_n, spin); // canted fins set it slowly spinning
      // sideways the air has a whole cylinder to push on, from the front only its nose
      _p.copy(_n).addScaledVector(_u, -c); const sn2 = _p.lengthSq(); b.slip = Math.sqrt(sn2);
      b.vel.addScaledVector(_p, 5 * k * c * dt).addScaledVector(_u, -(k * (cdAt(D, V / A.a) + 0.56 * D.len / D.r * sn2) + chuteK(D, b.t, V) * V) * dt); b.vel.y -= g0 * dt;
      b.pos.addScaledVector(b.vel, dt); b.pos.y += 0.5 * g0 * dt * dt; b.t += dt;
      const w = b.w.length(); if (w > 1e-5) b.q.premultiply(_q.setFromAxisAngle(_w.copy(b.w).multiplyScalar(1 / w), w * dt)).normalize();
      b.w.addScaledVector(_n, -spin).addScaledVector(_p.set(0, 0, -1).applyQuaternion(b.q), spin); // the spin stays about its own long axis
    },
    fly(b, dt) { const n = Math.max(1, Math.ceil(dt / H - 0.01)); for (let i = 0; i < n; i++) R.step(b, dt / n); },

    // where a bomb let go now would land. The first seconds are flown as they will be, swinging and all; after that it flies straight and longer steps do
    ghost: { pos: new V3(), vel: new V3(), q: new Q(), w: new V3() },
    predict(f, D, at, wind, world, out) {
      const b = R.begin(R.ghost, f, D, at, wind), p = b.pos, v = b.vel; let armed = false, gh, hit = false, py = p.y, px = p.x, pz = p.z, pg = world.groundHeight(px, pz);
      const near = () => { // has it reached the ground (or the height at which it goes off)? Then back to the moment between the two last looks
        gh = world.groundHeight(p.x, p.z); let lim = gh; if (D.burst) { const l = Math.max(gh, G.SEA) + D.burst; if (p.y > l) armed = true; else if (armed) lim = l; }
        if (p.y > lim) { px = p.x; py = p.y; pz = p.z; pg = gh; return false; }
        const a = Math.max(0, py - (lim === gh ? pg : lim)), e = a / Math.max(1e-3, a + lim - p.y); p.x = px + (p.x - px) * e; p.z = pz + (p.z - pz) * e; b.back = 1 - e; return hit = true;
      };
      for (let i = 1; i <= 216 && !hit; i++) { R.step(b, H); if (i % 6 === 0 && near()) b.t -= 0.1 * b.back; }
      const dt = 0.1;
      while (!hit && b.t < 90) {
        const A = atm(p.y); _u.copy(v); if (wind) _u.sub(wind); const V = Math.max(1, _u.length()), k = (0.5 * A.rho * V * area(D) / D.m * cdAt(D, V / A.a) + chuteK(D, b.t, V)) * dt;
        v.addScaledVector(_u, -Math.min(0.9, k)); v.y -= g0 * dt; p.addScaledVector(v, dt); p.y += 0.5 * g0 * dt * dt; b.t += dt; if (near()) { b.t -= dt * b.back; break; }
        if (D.chute && b.t > 4 && _u.x * _u.x + _u.z * _u.z < 64) { // hanging from its parachute: straight down from here, but for the wind
          const s = D.chute / g0; p.x += _u.x * s; p.z += _u.z * s; gh = world.groundHeight(p.x, p.z); const h = p.y - gh, T1 = Math.max(0, h > (D.burst || 0) ? h - (D.burst || 0) : h) / D.chute; if (wind) { p.x += wind.x * T1; p.z += wind.z * T1; } b.t += T1; break;
        }
      }
      out.copy(p); out.y = world.groundHeight(p.x, p.z); return b.t;
    },

    // A bomb that comes back. In level flight upside down, or pushed over, the aircraft falls onto the bomb or the bomb onto the aircraft. Gives the speed of the knock (m/s), 0: none
    touch(b, f, model) {
      const h = model.userData.hull; if (!h || b.clear || b.t > 12) return 0;
      _q.copy(f.q).invert(); _r.copy(b.pos).sub(f.pos).applyQuaternion(_q); if (_r.lengthSq() > h.far * h.far) { b.clear = true; return 0; }
      _d.copy(b.vel).sub(f.vel).applyQuaternion(_q).sub(_c.copy(f.w).cross(_r)); if (_d.y < 0.3) return 0; // on its way out
      const D = b.def; _p.set(0, 0, -1).applyQuaternion(b.q).applyQuaternion(_q); let lift = 0; // nose, middle and tail, each against the skin above it: how deep the deepest one is in
      for (let i = -1; i < 2; i++) { const e = i * D.len * 0.42, lo = h.low(_r.x + _p.x * e, _r.z + _p.z * e), y = _r.y + _p.y * e; if (lo != null && y + D.r > lo && y < lo + Math.max(1.2, D.r * 3)) lift = Math.max(lift, y + D.r - lo + 0.02); }
      if (!lift) return 0;
      const v = _d.y; _r.y -= lift; b.pos.copy(_r).applyQuaternion(f.q).add(f.pos); b.vel.addScaledVector(_c.set(0, 1, 0).applyQuaternion(f.q), -1.45 * v); // it is knocked away again ...
      _c.set(-0.55 - 0.3 * Math.random(), (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8).multiplyScalar(Math.min(5, v) * Math.min(1, 2.5 / D.len)); b.w.add(_c.applyQuaternion(f.q)); return v; // ... and tumbles
    },

    // the underside of an aircraft as a small map, made once when it is set up
    hull(model, spec) {
      const ud = model.userData, NX = 72, NZ = 96, hx = spec.span * 0.54, hz = spec.length * 0.66, sx = NX / (2 * hx), sz = NZ / (2 * hz), L = new Float32Array(NX * NZ).fill(99), off = new Set([ud.cockpit, ud.fp, ud.gear].concat(ud.flames || [], ud.stores || []).filter(Boolean)), v = new V3(), mm = new T.Matrix4();
      model.updateMatrixWorld(true); const inv = new T.Matrix4().copy(model.matrixWorld).invert();
      const put = (i, j, y) => { if (i >= 0 && i < NX && j >= 0 && j < NZ) { const k = j * NX + i; if (y < L[k]) L[k] = y; } };
      (function walk(o) {
        if (off.has(o) || !o.visible) return; o.children.forEach(walk); if (!o.isMesh || !o.geometry.attributes.position || o.material.transparent || o.material.isShaderMaterial || o.material.visible === false) return;
        const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, W = new Float32Array(P.count * 3); mm.multiplyMatrices(inv, o.matrixWorld);
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mm); W[i * 3] = (v.x + hx) * sx - 0.5; W[i * 3 + 1] = v.y; W[i * 3 + 2] = (v.z + hz) * sz - 0.5; put(Math.round(W[i * 3]), Math.round(W[i * 3 + 2]), v.y); }
        for (let i = 0; i + 2 < n; i += 3) {
          const a = (I ? I.getX(i) : i) * 3, b = (I ? I.getX(i + 1) : i + 1) * 3, c = (I ? I.getX(i + 2) : i + 2) * 3, ax = W[a], az = W[a + 2], bx = W[b] - ax, bz = W[b + 2] - az, cx = W[c] - ax, cz = W[c + 2] - az, det = bx * cz - cx * bz; if (Math.abs(det) < 1e-5) continue;
          const x0 = Math.ceil(ax + Math.min(0, bx, cx)), x1 = Math.floor(ax + Math.max(0, bx, cx)), z0 = Math.ceil(az + Math.min(0, bz, cz)), z1 = Math.floor(az + Math.max(0, bz, cz));
          for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const qx = x - ax, qz = z - az, s = (qx * cz - cx * qz) / det, t = (bx * qz - qx * bz) / det; if (s >= -1e-4 && t >= -1e-4 && s + t <= 1.0002) put(x, z, W[a + 1] + s * (W[b + 1] - W[a + 1]) + t * (W[c + 1] - W[a + 1])); }
        }
      })(model);
      ud.hull = { far: Math.hypot(hx, hz) + 6, low(x, z) { const i = Math.round((x + hx) * sx - 0.5), j = Math.round((z + hz) * sz - 0.5); if (i < 0 || i >= NX || j < 0 || j >= NZ) return null; const y = L[j * NX + i]; return y > 90 ? null : y; } };
    }
  };
})();
