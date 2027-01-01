// What a helicopter does to the world round it: guns, rockets and guided missiles, the storm of dust or spray under the rotor, and its sound.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, smooth = G.smoothstep, rnd = Math.random;
  let api = null, g = null, tick = 0, dust = 0; const shots = [], _a = new V3(), _b = new V3(), _c = new V3(), _q = new T.Quaternion(), FWD = new V3(0, 0, -1), ZERO = new V3();
  const aim = { p: new V3(), t: 0, dir: new V3(), target: null, ok: false };

  // ---------- shapes of what flies
  const std = (c, m, r) => Object.assign(new T.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), { userData: { noPaint: true } });
  let shape = null;
  function shapes() {
    if (shape) return shape; const green = std(0x3b4034, 0.2, 0.6), dark = std(0x16181a, 0.3, 0.5), eye = std(0x0c0e12, 0.6, 0.1), glow = new T.MeshBasicMaterial({ color: new T.Color(6, 2.6, 0.8), fog: false }), g2 = (geo, mat, x, y, z, rx) => { const o = new T.Mesh(geo, mat); o.position.set(x || 0, y || 0, z || 0); o.rotation.x = rx || 0; return o; };
    const tube = (L, r, cap, fins, span) => { const o = new T.Group(); o.add(g2(new T.CylinderGeometry(r, r, L * 0.9, 12), green, 0, 0, L * 0.05, Math.PI / 2), g2(new T.SphereGeometry(r, 12, 8), cap, 0, 0, -L * 0.4)); for (let i = 0; i < fins; i++) { const f = g2(new T.BoxGeometry(span, 0.012, L * 0.1), dark, 0, 0, L * 0.44); f.rotation.z = i * Math.PI / fins; o.add(f); } return G.flattenModel(o, []); };
    return (shape = { rocket: tube(1.4, 0.06, dark, 2, 0.34), missile: tube(1.65, 0.09, eye, 2, 0.34), gun: new T.Mesh(new T.BoxGeometry(0.07, 0.07, 7), glow) });
  }

  // ---------- aiming. The sight rests on the ground ahead and sticks to a target that comes near it
  function look() {
    const f = g.flight, w = g.currentWeapon(); aim.ok = false; aim.target = null; if (!w || !w.def.kind || f.agl < 2 || w.count <= 0) return false; const D = w.def, W = g.world;
    _a.set(0, 0, -1).applyQuaternion(f.q); const el = Math.asin(clamp(_a.y, -1, 1)), hd = Math.hypot(_a.x, _a.z) || 1, hx = _a.x / hd, hz = _a.z / hd;
    let best = null, ba = 0.34; const tryIt = (o, x, y, z) => { const dx = x - f.pos.x, dy = y - f.pos.y, dz = z - f.pos.z, d = Math.hypot(dx, dy, dz); if (d > D.range || d < 40) return; const az = Math.acos(clamp((dx * hx + dz * hz) / (Math.hypot(dx, dz) || 1), -1, 1)) * (o === aim.was ? 0.6 : 1); if (az < ba && dy / d > -0.95) { ba = az; best = [o, x, y, z]; } };
    W.sams.forEach((s) => { if (s.alive) tryIt(s, s.x, W.groundHeight(s.x, s.z) + 2.5, s.z); }); (g.subs || []).forEach((s) => { if (s.alive && !s.friendly && s.depth < 0.6) tryIt(s, s.m.position.x, s.m.position.y + 3, s.m.position.z); });
    g.navy.ships.forEach((s) => { if (s.alive && s.side === 'enemy' && s.gone == null) tryIt(s, s.x, G.SEA + 5, s.z); });
    aim.was = best && best[0];
    if (best) { aim.p.set(best[1], best[2], best[3]); aim.target = best[0]; aim.ok = true; } else {
      const down = clamp(Math.max(0.11 - el * 0.9, Math.atan(Math.max(0, f.agl) / (D.range * 0.62))), -0.15, 1), c = Math.cos(down), dx = hx * c, dy = -Math.sin(down), dz = hz * c; let d = 25, hit = false;
      while (d < D.range) { _b.set(f.pos.x + dx * d, f.pos.y + dy * d, f.pos.z + dz * d); const gh = Math.max(W.groundHeight(_b.x, _b.z), G.SEA); if (_b.y <= gh) { _b.y = gh; hit = true; break; } if (_b.y < gh + 320 && W.collide(_b, 1) || g.navy.touch(_b, 1)) { hit = true; break; } d += clamp((_b.y - gh) * 0.55, 7, 60); }
      if (!hit) return false; aim.p.copy(_b); aim.ok = true;
    }
    const far = aim.p.distanceTo(f.pos); aim.t = far / D.speed; aim.ok = far > 45; return aim.ok; // no mark under its own nose
  }
  function predict() { if (!look()) { g.impact = null; return; } if (!g.impact) g.impact = new V3(); g.impact.copy(aim.p); g.impactT = aim.t; }

  // ---------- firing
  const burst = (x, y, z, size, life, vx, vy, vz) => G.fx.fire.spawn(x, y, z, vx, vy, vz, life, size, size * 0.7, 1, 0.66, 0.28, 0.95, 0, 0);
  const spot = (q) => _c.set(q[0], q[1], q[2]).applyQuaternion(g.flight.q).add(g.flight.pos);
  function fire(w) {
    const D = w.def, f = g.flight, H = g.model.userData.heli, P = H.points, A = G.audio; if (!P || (!look() && D.kind === 'missile')) { g.dropT = 0.2; if (P) api.msg('Nothing in range ahead', ''); return; }
    if (!aim.ok) aim.p.copy(f.pos).addScaledVector(_a.set(0, -0.06, -1).applyQuaternion(f.q), 1500);
    const n = w.count--, side = n % 2, list = D.kind === 'gun' ? [P.muzzle] : D.kind === 'rocket' ? P.rocket : P.missile, at = spot(list[side % list.length]).clone(), far = at.distanceTo(aim.p); g.dropT = D.every;
    const to = aim.p.clone(), sp = D.spread * far; to.x += (rnd() + rnd() - 1) * sp; to.y += D.kind === 'missile' ? 0 : (rnd() + rnd() - 1) * sp * 0.25; to.z += (rnd() + rnd() - 1) * sp; const dir = D.kind === 'missile' ? new V3(0, 0.02, -1).applyQuaternion(f.q) : to.clone().sub(at).normalize();
    const mesh = shapes()[D.kind].clone(); mesh.visible = true; mesh.position.copy(at); mesh.quaternion.setFromUnitVectors(FWD, dir); g.scene.add(mesh);
    shots.push({ D, mesh, pos: at, dir, v: D.kind === 'gun' ? D.speed : Math.max(40, f.V) + (D.kind === 'rocket' ? 60 : 20), to, target: D.kind === 'missile' ? aim.target : null, t: 0, acc: 0 });
    const c = A.ctx, t = c && c.currentTime;
    if (D.kind === 'gun') { burst(at.x + dir.x * 0.7, at.y + dir.y * 0.7, at.z + dir.z * 0.7, 0.6, 0.045, f.vel.x, f.vel.y, f.vel.z); G.fx.shake = Math.max(G.fx.shake, 0.07); if (c) { A._hit(0, 0.07, 210, 0.6); if (!A._play(A.rec.gun, t, 0.55, 0.78 + rnd() * 0.08, 9000, 0.12)) A._hit(0, 0.04, 1500, 0.22); } }
    else { for (let i = 0; i < 3; i++) G.fx.trail(at.x - dir.x * (1 + i), at.y - dir.y, at.z - dir.z * (1 + i), 0.6, 0.24, 0.8, f.vel.x * 0.5, f.vel.y * 0.5, f.vel.z * 0.5); burst(at.x, at.y, at.z, 1.3, 0.09, f.vel.x, f.vel.y, f.vel.z); G.fx.shake = Math.max(G.fx.shake, D.kind === 'rocket' ? 0.1 : 0.2); if (c) { if (D.kind === 'missile') A.whoosh(); else { A._burst(t, 0.5, 1900, 0.42, A.turb, 0.5, A.ext); A._hit(0, 0.1, 320, 0.4); } } }
    G.Story.onEvent({ type: 'bomb' });
  }
  function strike(s) { // a round of the gun: a puff where it lands, and a little harm
    const p = s.pos, W = g.world, d = g.camera.position.distanceTo(p), wet = W.surfaceAt(p.x, p.z) === 'water' && p.y < G.SEA + 1.5, ship = g.navy.touch(p, 2), wall = ship || W.collide(p, 1.5);
    if (wet && !ship) G.fx.splash(p, 0.5); else { G.fx.fire.spawn(p.x, p.y + 0.4, p.z, 0, 2, 0, 0.16, 2.6, 1, 1, 0.75, 0.4, 1, 0, 0); G.fx.smoke.spawn(p.x, p.y + 0.5, p.z, (rnd() - 0.5) * 4, 4 + rnd() * 5, (rnd() - 0.5) * 4, 1.3 + rnd(), 1, 5.5, wall ? 0.6 : 0.5, wall ? 0.58 : 0.44, wall ? 0.55 : 0.35, 0.6, 1.3, 1.5); if (rnd() < 0.4) G.fx.chunks.spawn(p.x, p.y + 0.6, p.z, (rnd() - 0.5) * 12, 5 + rnd() * 10, (rnd() - 0.5) * 12, 0.2 + rnd() * 0.25); }
    if (G.audio.ctx && rnd() < 0.5) G.audio.explosion(d, 0.1, p); if (G.audio.ctx && wet && !ship && rnd() < 0.4) G.audio._play(G.audio.rec.splash2, G.audio.ctx.currentTime + d / 343, clamp(60 / (d + 60), 0, 0.6), 0.6 + rnd() * 0.3, 7000, 0); const r = W.blast(p, s.D.radius, s.D.power, null, true); api.subs(p, s.D.radius); g.navy.hit(p, s.D.radius); G.Story.blast(p, s.D.radius, s.D);
    if (r.penalty) api.earn(-r.penalty, 'You hit your own base'); if (r.destroyed) { api.earn(r.money, r.destroyed + (r.destroyed === 1 ? ' building' : ' buildings') + ' destroyed'); r.names.slice(0, 2).forEach((n) => api.msg(n + ' destroyed', 'big')); if (r.names.indexOf('SAM site') >= 0) g.flares = g.spec.flares; }
  }
  function update(dt) {
    const W = g.world;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], D = s.D, k = D.kind; s.t += dt; let end = s.t > D.range / D.speed * 1.7 + 1;
      if (k === 'rocket') s.v = Math.min(D.speed, s.v + 750 * dt); else if (k === 'missile') {
        s.v = Math.min(D.speed, s.v + 260 * dt); const tg = s.target; if (tg && tg.alive) { if (tg.S) s.to.set(tg.x, G.SEA + 4, tg.z); else if (tg.m) s.to.copy(tg.m.position); } _a.copy(s.to); const d = _a.distanceTo(s.pos); _a.y += clamp((d - 350) * 0.16, 0, 130); _a.sub(s.pos).normalize(); // it climbs a little and comes down on the target from above
        const ang = s.dir.angleTo(_a), m = (s.t < 0.35 ? 0.2 : d < 400 ? 4 : 1.5) * dt; if (ang > 1e-4) s.dir.lerp(_a, Math.min(1, m / ang)).normalize();
      }
      const L = s.v * dt, n = Math.max(1, Math.ceil(L / (k === 'gun' ? 6 : 5))), x0 = s.pos.x, y0 = s.pos.y, z0 = s.pos.z; let hit = false;
      for (let j = 0; j < n && !hit; j++) { s.pos.addScaledVector(s.dir, L / n); const gh = Math.max(W.groundHeight(s.pos.x, s.pos.z), G.SEA); if (s.pos.y <= gh) { s.pos.y = gh; hit = true; } else if (s.t > 0.06 && (s.pos.y < gh + 330 && W.collide(s.pos, 0.6) || g.navy.touch(s.pos, 0.5))) hit = true; else if (k !== 'gun' && s.pos.distanceToSquared(s.to) < 9) hit = true; }
      s.mesh.position.copy(s.pos); if (k === 'gun') s.mesh.scale.z = clamp(s.t * 8, 0.2, 1); s.mesh.quaternion.setFromUnitVectors(FWD, s.dir);
      if (k !== 'gun') { // smoke laid evenly along the way it came
        s.acc += L; const st = k === 'rocket' ? 5 : 3.2, burn = k === 'rocket' ? 1.1 : 3; if (s.t < burn) { for (; s.acc > st; s.acc -= st) { const q = s.acc / Math.max(L, 1e-3); G.fx.trail(s.pos.x + (x0 - s.pos.x) * Math.min(1, q), s.pos.y + (y0 - s.pos.y) * Math.min(1, q), s.pos.z + (z0 - s.pos.z) * Math.min(1, q), k === 'rocket' ? 0.55 : 0.8, k === 'rocket' ? 0.34 : 0.5, k === 'rocket' ? 1.5 : 2.6); } burst(s.pos.x - s.dir.x, s.pos.y - s.dir.y, s.pos.z - s.dir.z, k === 'rocket' ? 0.8 : 1.2, 0.05, 0, 0, 0); } else s.acc = 0;
      }
      if (!hit && !end) continue; g.scene.remove(s.mesh); shots.splice(i, 1); if (!hit) continue;
      if (k === 'gun') strike(s); else api.detonate({ def: D }, s.pos);
    }
  }
  function clear() { shots.forEach((s) => g.scene.remove(s.mesh)); shots.length = 0; aim.was = null; }

  // ---------- the air the rotor throws down: a ring of dust, grit or spray running outwards, strongest just before the wheels touch
  function wash(dt) {
    const f = g.flight, s = g.spec, R = s.span / 2, h = f.agl, k = f.rpm * f.rpm * (1 - smooth(R * 0.5, R * 2.3, h)) * (f.onGround ? 0.35 + 0.65 * smooth(0, 0.3, f.throttle) : 1) * (1 - smooth(8, 24, f.V)); if (k < 0.02 || f.crashed) { dust = 0; return; }
    const wet = f.surface2 === 'water', hard = f.surface2 === 'paved'; if ((tick -= dt) <= 0) { tick = 0.15; f.surface2 = f.pos.y - s.gearH - f.agl > g.world.groundHeight(f.pos.x, f.pos.z) + 2 ? 'paved' : g.world.surfaceAt(f.pos.x, f.pos.z); }
    dust += dt * k * (wet ? 130 : hard ? 20 : 62) * Math.min(1, G.fx.quality || 1) * clamp(R / 7, 0.6, 1.3); const y = f.pos.y - s.gearH - Math.max(0, h) + 0.25, sm = G.fx.smoke, big = clamp(R / 7, 0.6, 1.3) * (wet ? 0.8 : 1);
    for (; dust > 1; dust--) { const a = rnd() * 6.283, c = Math.cos(a), q = Math.sin(a), r = R * (0.55 + rnd() * 0.6), v = (9 + rnd() * 9) * (0.55 + 0.45 * k);
      if (wet) sm.spawn(f.pos.x + c * r, y, f.pos.z + q * r, c * v + f.vel.x * 0.4, 1.5 + rnd() * 3, q * v + f.vel.z * 0.4, 1.1 + rnd() * 1.2, 2.2 * big, (8 + rnd() * 5) * big, 0.84, 0.88, 0.91, 0.085 * k, 1.1, 1.6);
      else sm.spawn(f.pos.x + c * r, y, f.pos.z + q * r, c * v + f.vel.x * 0.4, 0.7 + rnd() * 2, q * v + f.vel.z * 0.4, 1.7 + rnd() * 1.9, 1.2 * big, (6 + rnd() * 4) * big, hard ? 0.62 : 0.6, hard ? 0.61 : 0.535, hard ? 0.58 : 0.43, (hard ? 0.09 : 0.3) * k, 1.0, -0.12); }
  }
  // a frame of flight, after the model stands where it will be drawn
  function frame(dt) {
    const f = g.flight, H = g.model.userData.heli; wash(dt); const slow = smooth(5, 9, f.V) * (1 - smooth(14, 22, f.V)); // the shudder when it flies out of its own downwash
    g.buffet = f.onGround ? 0.1 * f.rpm * (1 - f.rpm) * 4 : 0.05 + slow * 0.3 + 0.3 * smooth(0.9, 1.08, f.V / f.h.v) + (f.health < 50 ? 0.3 : 0); g.gearMove = f.gear > 0.001 && f.gear < 0.999; g.flapMove = false; g.gearWarn = false; g.wingRumble = 0; g.gearPrev = f.gear;
    if (H.ready && H.gun) { let y = 0, x = 0.06; const w = g.currentWeapon(); if (aim.ok && !f.onGround && w && w.def.kind === 'gun') { _a.copy(aim.p).sub(f.pos).applyQuaternion(_q.copy(f.q).invert()).normalize(); y = clamp(Math.atan2(-_a.x, -_a.z), -1.5, 1.5); x = clamp(Math.asin(_a.y), -1, 0.19); } const k = Math.min(1, dt * 7); H.gunA[0] += (y - H.gunA[0]) * k; H.gunA[1] += (x - H.gunA[1]) * k; }
  }

  // ---------- the sound: every blade that comes past throws a thump; the tail rotor hums; in a hard turn and at speed the blades slap
  function sound(A, st, set) {
    const c = A.ctx, s = A.spec, h = s && s.heli; let N = A.heli; if (!h) { if (N && N.on) { N.on = false; [N.beat, N.slap, N.hum].forEach((x) => set(x.g.gain, 0, 0.1)); } return; }
    if (!N) {
      N = A.heli = {}; const sr = c.sampleRate, n = 8, b = c.createBuffer(1, sr, sr), d = b.getChannelData(0), b2 = c.createBuffer(1, sr, sr), e = b2.getChannelData(0), P = Math.floor(sr / n); // eight blades in a second, each a little different
      for (let j = 0; j < n; j++) { const amp = 0.88 + 0.2 * rnd(), ph = rnd() * 0.3; let l = 0; for (let i = 0; i < P; i++) { const t = i / P, o = (j * P + i) % sr, env = Math.pow(1 - t, 2.2) * Math.min(1, t * 22); l += ((rnd() * 2 - 1) - l) * 0.22; d[o] = amp * (env * (Math.sin(6.283 * (3.1 * t + ph) * (1 - 0.35 * t)) * 0.8 + l * 0.95)); e[o] = amp * Math.pow(1 - t, 9) * Math.min(1, t * 60) * ((rnd() * 2 - 1) * 0.5 + l * 1.6); } }
      const mk = (buf, type, fr) => { const q = c.createBufferSource(), f = c.createBiquadFilter(), g1 = c.createGain(); q.buffer = buf; q.loop = true; f.type = type; f.frequency.value = fr; g1.gain.value = 0; q.connect(f); f.connect(g1); g1.connect(A.engBus); q.start(); return { q, f, g: g1 }; };
      N.beat = mk(b, 'lowpass', 420); N.slap = mk(b2, 'bandpass', 900); const o = c.createOscillator(), f = c.createBiquadFilter(), g1 = c.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 600; g1.gain.value = 0; o.connect(f); f.connect(g1); g1.connect(A.engBus); o.start(); N.hum = { q: o, f, g: g1 };
    }
    N.on = true; const f = g.flight, r = st.rpm, R = h.snd, work = st.active && f && !f.onGround ? clamp(0.5 + 0.3 * st.V / h.v + 0.4 * Math.max(0, (f.nz || 1) - 1), 0.4, 1.3) : 0.42, slap = st.active && f && !f.onGround ? clamp(Math.max(0, (f.nz || 1) - 1.08) * 1.6 + smooth(0.6, 1, st.V / h.v) * 0.5 + (f.vel.y < -2 ? 0.35 : 0), 0, 1.2) : 0;
    const rate = Math.max(0.05, R[0] * r / 8), q = Math.pow(r, 1.5) * (st.cockpit ? 0.7 : 1); set(N.beat.q.playbackRate, rate); set(N.slap.q.playbackRate, rate); set(N.beat.f.frequency, 160 + 520 * r * work); set(N.beat.g.gain, 2.1 * R[1] * q * work); set(N.slap.g.gain, 1.5 * R[1] * q * (0.18 + slap));
    set(N.hum.q.frequency, Math.max(5, R[2] * r)); set(N.hum.f.frequency, R[2] * 4); set(N.hum.g.gain, R[3] * q);
  }

  Object.assign(G.Heli, { arms: { init(a) { api = a; g = a.g; }, shapes, predict, fire, update, clear, aim, shots }, frame, sound });
})();
