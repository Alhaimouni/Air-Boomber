// The trip as the player sees it: the stages dropping away, the lander folding out its legs, a camera that always looks where the trip is
// going, and a small panel that says what is happening and which key to press.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, smooth = G.smoothstep, mix = G.lerp, M = G.MOON;
  const GREEN = '#6dff8f', AMBER = '#ffc341', RED = '#ff4b3a', DIM = 'rgba(200,215,225,0.75)';
  let g = null, parts = null, debris = [], legs = null;
  const F = new V3(0, 0, -1), U = new V3(0, 1, 0), at = new V3(), P = new V3(), f0 = new V3(), u0 = new V3(), a = new V3(), b = new V3(), c = new V3(), qB = new T.Quaternion(), qT = new T.Quaternion(), q1 = new T.Quaternion(), m4 = new T.Matrix4(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), O = new V3(), L = {};
  const cam = { dist: 180, lift: 0, fresh: true }, slew = (v, to, k) => v + (to - v) * k;
  let msg = null, earn = null, fade = null, restart = null, big = 0, tick = '', beepT = 0;
  const dest = (f) => f.dest === 'moon' ? M.site.pos : f.home, landing = (f) => f.lander && (f.mode === 'land' || f.mode === 'down' || (f.range < 9000 && f.V < 260));

  // the parts of the rocket after each separation are built with it, so that nothing stutters on the way
  function build(s) {
    if (parts) return; const mk = (id, o) => { const q = Object.assign({}, s, { id }, o); return { spec: q, model: G.buildAircraft(q, {}) }; };
    parts = { core: mk('rocketCore'), empty: mk('rocketEmpty'), b1: mk('rocketBooster'), b2: mk('rocketBooster'), lander: mk('lander', { name: 'Moon Lander', gearH: 4.6, span: 10, length: 9, mass: 40000, dryMass: 14000, fuelMass: 46000, thrust: 2600000, sound: { whine: [50, 80, 0, 'sine'], roar: [420, 0.55], rumble: [90, 0.7], ab: 0.8 }, cam: { dist: 40, height: 0, cockpit: [0, 1.4, -2] } }) };
    legs = parts.lander.model.userData.fold; legs.forEach((l) => G.flattenModel(l));
  }
  // the crew cabin (js/pit.js draws it): one for the whole trip, it goes along from stage to stage
  let cab = null, inside = false;
  function cabin(s) { if (cab) return; cab = {}; G.Cockpits.need('rocket').then((ok) => { if (!ok) { cab = null; return; } const h = new T.Group(); G.AF.addCockpit(h, s); cab.c = h.userData.cockpit; cab.cp = h.userData.cp; if (g.spec && g.spec.rocket && g.model) board(g.model, g.spec); }); }
  function board(m, s) { const c = cab && cab.c; if (!c) return; if (c.parent) { c.parent.userData.cockpit = c.parent.userData.cp = undefined; } m.add(c); m.userData.cockpit = c; m.userData.cp = cab.cp; c.position.fromArray(s.cam.cockpit); c.visible = false; }
  function swap(p) { g.scene.remove(g.model); g.model = p.model; g.spec = g.flight.spec = p.spec; p.model.visible = true; g.scene.add(p.model); p.model.position.copy(g.flight.pos); p.model.quaternion.copy(g.flight.q); board(p.model, p.spec); G.audio.setAircraft(p.spec); }
  function drop(p, off, push, spin) { const f = g.flight, m = p.model; m.visible = true; (m.userData.flames || []).forEach((q) => { q.visible = false; }); m.quaternion.copy(f.q); m.position.copy(off).applyQuaternion(f.q).add(f.pos); g.scene.add(m); debris.push({ m, v: push.clone().applyQuaternion(f.q).add(f.vel), w: spin, t: 0 }); }
  function clear() { debris.forEach((d) => g.scene.remove(d.m)); debris.length = 0; }

  // Smoke of the launch. Only the two boosters make it: the core burns clean, so the trail ends where they drop off. It is laid evenly along
  // the way the nozzles have come, so that it is one column and not a row of balls, and swells and thins out with height. On the pad it hits the ground and
  // rolls out to both sides, as from a flame trench.
  const puff = { on: false, acc: 0, pad: 0, last: [new V3(), new V3()], now: new V3() }, R = Math.random;
  function launchSmoke(dt, f, fx, rho, engines) {
    const air = Math.pow(Math.min(1, rho / 1.2), 0.35), s0 = 7 + f.V * 0.012, gap = s0 * 0.5 / clamp(fx.quality || 1, 0.6, 1.2), run = (f.V + 40) * dt / gap, sm = fx.smoke, down = f.agl < 130 ? smooth(130, 25, f.agl) : 0;
    const from = puff.acc; puff.acc += run; const n = Math.floor(puff.acc); puff.acc -= n;
    b.set(0, 0, 1).applyQuaternion(f.q);
    if (f.mode !== 'count') for (let e = 0; e < 2; e++) { const en = engines[e + 1], p = puff.now.set(en[0], en[1], en[2] + 23).applyQuaternion(f.q).add(f.pos), l = puff.last[e]; if (!puff.on) l.copy(p);
      for (let i = 0; i < Math.min(n, 16); i++) { const k = clamp((i + 1 - from) / Math.max(run, 1e-6), 0, 1), v = 42 + R() * 16, w = 3 + 4 * (1 - air), g = 0.86 + R() * 0.08; a.lerpVectors(l, p, k); const y = Math.max(a.y, 3); if (down > 0.6 && y < 6) continue;
        sm.spawn(a.x + (R() - 0.5) * 1.5, y, a.z + (R() - 0.5) * 1.5, b.x * v + (R() - 0.5) * w * 2, down > 0 ? b.y * v * (1 - down) : b.y * v, b.z * v + (R() - 0.5) * w * 2, 15 + R() * 9, s0 * (0.85 + R() * 0.3), (38 + R() * 18) / air, g, g * 0.98, g * 0.95, 0.85 * smooth(0.02, 0.35, air), 1.5, -0.08); }
      l.copy(p); }
    puff.on = true; if (down <= 0) return;
    puff.pad += dt * 70 * down * f.ab * clamp(fx.quality || 1, 0.5, 1.2); const gy = f.pos.y - f.agl - 37; // cloud at the foot of the tower
    while (puff.pad > 1) { puff.pad--; const side = R() < 0.72, t = side ? (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.9 : R() * 6.283, sp = (side ? 42 + R() * 50 : 16 + R() * 20), g = 0.88 + R() * 0.08, hot = side && R() < 0.4 ? 1.1 : 0;
      sm.spawn(f.pos.x + Math.cos(t) * 9, gy + 3 + R() * 4, f.pos.z + Math.sin(t) * 9, Math.cos(t) * sp, 1.5 + R() * 7, Math.sin(t) * sp, 16 + R() * 14, 11, 48 + R() * 34, g, g * 0.985, g * 0.96, 0.8, 0.75, -0.35, hot, 4); }
  }

  const S = G.Space = {
    init(game, api) { g = game; msg = api.msg; earn = api.earn; fade = api.fade; restart = api.restart; },
    get inside() { return inside && g.view === 1 && !!g.model.userData.cockpit; },
    start(s) { build(s); clear(); inside = false; cabin(s); board(g.model, s); G.Moon.keep = [parts.empty.model, parts.b1.model, parts.b2.model]; g.flight.home.copy(G.Moon.lz); cam.fresh = true; cam.shift = null; big = 0; puff.on = false; puff.acc = puff.pad = 0; g.spaceDone = g.moonNear = g.moonLanded = false; },
    stop() { if (g && parts) clear(); if (g) G.Moon.off(); },
    key(code) { if (code === 'KeyV' && g.state === 'fly') { const was = S.inside; if (!g.view && g.model.userData.cockpit) { g.view = 1; inside = true; } else if (was) inside = false; else { g.view = 1 - g.view; inside = false; } g.camYaw = g.camPitch = 0; return true; } // outside, in the cabin, on the hull
      if (code !== 'KeyT' && code !== 'Space') return false; g.flight.assist(); return true; },

    event(ev) {
      const f = g.flight, fx = G.fx, A = G.audio, moon = ev.body === 'moon';
      if (ev.type === 'count') { big = 3; tick = '3'; A.beep(660, 0.14, 0.2); }
      else if (ev.type === 'tick') { tick = String(ev.n); big = 1; A.beep(660, 0.14, 0.2); }
      else if (ev.type === 'liftoff') {
        g.hasFlown = true; g.landing = false; big = 0; if (ev.hop) return; A.beep(1100, 0.5, 0.2); msg(moon ? 'Lift-off from the Moon' : 'LIFT-OFF', 'big');
        if (!moon) fx.shake = Math.max(fx.shake, 1);
      } else if (ev.type === 'stage') {
        A.clunk(); fx.shake = Math.max(fx.shake, 0.4);
        if (ev.part === 'boosters') { drop(parts.b1, a.set(6.2, 0, 0), b.set(13, 0, 2), new V3(0.05, 0.22, 0)); drop(parts.b2, a.set(-6.2, 0, 0), b.set(-13, 0, 2), new V3(-0.04, -0.22, 0)); swap(parts.core); msg('Boosters away', ''); }
        else { drop(parts.empty, a.set(0, 0, 0), b.set(0, 0, 9), new V3(0.03, 0.012, 0)); debris[debris.length - 1].v.addScaledVector(U, -8); /* out of the camera's way */ a.set(0, 0, -21).applyQuaternion(f.q); f.pos.add(a); cam.shift = a.clone().negate(); swap(parts.lander); msg('The lander is free', ''); }
      } else if (ev.type === 'auto') { A.beep(ev.on ? 990 : 520, 0.09, 0.14); msg(ev.on ? (f.mode === 'land' ? 'Parking itself' : 'Autopilot on') : f.mode === 'land' ? 'You are parking' : 'You are flying', ''); }
      else if (ev.type === 'guard') { A.beep(1400, 0.25, 0.2); msg('Too fast: braking for you', 'bad'); }
      else if (ev.type === 'land') A.beep(880, 0.12, 0.16);
      else if (ev.type === 'again') fade(restart);
      else if (ev.type === 'touchdown') {
        A.touchdown(ev.sink || 1); fx.shake = Math.max(fx.shake, 0.25); const m = ev.off < 100 ? 'Parked ' + (ev.off < 10 ? ev.off.toFixed(1) : Math.round(ev.off)) + ' m from the centre' : '';
        const park = (k) => { if (ev.pad) earn(Math.round(k * (1 - 0.8 * ev.off / M.site.pad) / 1000) * 1000, m); else if (m) msg(m, ''); };
        if (moon) { if (!g.moonLanded) { g.moonLanded = true; earn(5000000, 'You landed on the Moon'); msg('THE EAGLE HAS LANDED', 'big'); park(500000); } else if (m) msg(m, ''); if (ev.pad && f.fuel < 0.98) { f.fuel = 1; msg('Tanks filled', ''); } }
        else if (g.hasFlown) { const far = g.spaceDone; earn(far ? 600000 : 20000, far ? 'Returned from space and landed' : 'Lander is down'); if (far) { msg('WELCOME HOME', 'big'); park(100000); } g.hasFlown = false; g.spaceDone = g.moonNear = g.moonLanded = false; }
      } else return false; return true;
    },

    // after the flight model: milestones, and hitting the base on the Moon
    after() {
      const f = g.flight; if (f.body === 'moon' && !f.onGround && G.Moon.hitsBase(f.pos)) { f.crash('Flew into the Moon base'); return; }
      if (!g.spaceDone && f.pos.y > 100000 && f.dest === 'moon') { g.spaceDone = true; earn(250000, 'Crossed the Kármán line — you are in space'); }
      if (!g.moonNear && f.moonDist < 40000) { g.moonNear = true; earn(1000000, 'Lunar approach'); }
    },

    // the moving parts, plumes, dust and dropped stages
    sync(dt) {
      const f = g.flight, fx = G.fx, rho = G.atmosphere(f.pos.y).rho, thin = 1 - Math.min(1, rho / 1.2), ud = g.model.userData;
      if (g.spec.id === 'lander') legs.forEach((l) => { l.rotation.y = (1 - smooth(0, 1, f.legs)) * 2.05; });
      (ud.flames || []).forEach((q, i) => { const w = 1 + thin * thin * 0.9, long = f.stage === 0 && i ? 1.9 : 1; q.scale.set(w, w, Math.max(0.05, long * f.ab * (1 + 0.025 * Math.sin(g.time * 23)) * (1 + 0.3 * thin))); });
      const sit = S.inside; if (ud.cockpit) ud.cockpit.visible = sit && g.state === 'fly'; if (ud.core) ud.core.visible = !(sit && g.state === 'fly');
      if (g.state !== 'fly') return;
      debris.forEach((d) => { const h = dt * (f.warp || 1); d.t += h; d.v.y -= 9.8 * h * (d.m.position.y < 1e5 ? 1 : 0.7); d.m.position.addScaledVector(d.v, h); q1.setFromAxisAngle(a.copy(d.w).normalize(), d.w.length() * h); d.m.quaternion.multiply(q1); if (d.t > 60 || d.m.position.y < 30) g.scene.remove(d.m); }); debris = debris.filter((d) => d.t <= 60 && d.m.position.y >= 30);
      if (f.ab < 0.05 || f.onGround && f.mode !== 'count') { puff.on = false; return; }
      if (f.stage === 0) launchSmoke(dt, f, fx, rho, ud.engines);
      if (f.lander && f.agl < 45 && !f.onGround) { // the plume blows dust flat over the ground; without air it flies straight and never billows
        const moon = f.body === 'moon', k = (1 - f.agl / 45) * (f.off < M.site.pad ? 0.35 : 1), n = Math.random() < k ? 2 : 1; a.copy(f.pos).addScaledVector(f.up, -f.agl - g.spec.gearH + 0.6); c.crossVectors(f.up, Math.abs(f.up.y) > 0.9 ? X : Y).normalize(); b.crossVectors(f.up, c);
        for (let i = 0; i < n; i++) { const t = Math.random() * 6.283, r = 3 + Math.random() * 5, sp = (moon ? 26 : 14) * (0.6 + Math.random() * 0.8), x = c.x * Math.cos(t) + b.x * Math.sin(t), y = c.y * Math.cos(t) + b.y * Math.sin(t), z = c.z * Math.cos(t) + b.z * Math.sin(t); fx.smoke.spawn(a.x + x * r, a.y + y * r, a.z + z * r, x * sp + f.up.x, y * sp + f.up.y, z * sp + f.up.z, moon ? 1.3 : 2.5, 1.2, moon ? 7 : 9, 0.62, 0.61, 0.59, 0.3 * k + 0.05, moon ? 0 : 1, 0); }
      }
    },

    camera(k, dt) {
      const f = g.flight, dead = g.state === 'dead', land = landing(f), pad = f.mode === 'pad' || f.mode === 'count', e = dt > 0 ? dt : 0; let dist, lift, rate = 1.1;
      // where to look
      if (pad || (f.stage === 0 && f.dest === 'moon')) { const y = 0.3, up = smooth(10, 500, f.agl), p = mix(0.06, -0.33, up); // from the side while the boosters burn, with the trail below in the picture
        f0.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); u0.copy(Y); dist = mix(175, 235, up); lift = -0.17 * up; }
      else if (land) {
        u0.copy(f.up); if (f.body === 'moon') f0.copy(M.site.ez).negate(); else f0.set(G.PAD.x - f.home.x, 0, G.PAD.z - f.home.z); f0.addScaledVector(u0, -f0.dot(u0)).normalize();
        const p = f.mode === 'down' ? 0.24 : -mix(0.28, 1.12, smooth(8, 130, f.agl)); f0.multiplyScalar(Math.cos(p)).addScaledVector(u0, Math.sin(p)); dist = f.mode === 'down' ? 27 : mix(34, 60, smooth(60, 700, f.agl)); lift = f.mode === 'down' ? 0 : -0.08; rate = 1.4;
      } else {
        f0.copy(dest(f)).sub(f.pos).normalize(); u0.copy(f.body === 'moon' && f.range < 60000 ? f.up : M.S); if (Math.abs(f0.dot(u0)) > 0.95) u0.copy(M.site.ez); dist = f.lander ? 40 : 150; lift = 0.2; rate = 0.7;
      }
      m4.lookAt(O, f0, u0); qT.setFromRotationMatrix(m4);
      if (cam.fresh) { cam.fresh = false; qB.copy(qT); cam.dist = dist; cam.lift = lift; } qB.slerp(qT, 1 - Math.exp(-rate * e)); cam.dist = slew(cam.dist, dist, 1 - Math.exp(-1.2 * e)); cam.lift = slew(cam.lift, lift, 1 - Math.exp(-1.2 * e));
      F.set(0, 0, -1).applyQuaternion(qB); U.set(0, 1, 0).applyQuaternion(qB); if (cam.shift) { cam.shift.multiplyScalar(Math.exp(-1.1 * e)); if (cam.shift.lengthSq() < 0.01) cam.shift = null; }
      const rho = Math.min(1, G.atmosphere(f.pos.y).rho), shake = G.fx.shake * 1.2 + f.ab * (f.lander ? 0.02 : 0.05 + 0.35 * rho * smooth(3000, 0, f.agl)), rnd = () => (Math.random() - 0.5) * shake;
      if (S.inside && !dead) { // in the seat: the head turns with the mouse, and the engines are felt
        const e = g.spec.cam.cockpit; k.position.set(e[0] + rnd() * 0.02, e[1] + rnd() * 0.02, e[2]).applyQuaternion(f.q).add(f.pos); q1.setFromAxisAngle(Y, g.camYaw - 0.2); k.quaternion.copy(f.q).multiply(q1); q1.setFromAxisAngle(X, clamp(g.camPitch - 0.2, -1.4, 1.4)); k.quaternion.multiply(q1); k.up.copy(U); k.fov = clamp(68 * Math.sqrt(g.zoom), 30, 90); k.near = 0.04; f.look.copy(F); return;
      }
      if (g.view === 1 && !dead) {
        if (f.lander && land) { // the parking camera: straight down past the legs, with "forward" at the top of the picture
          a.copy(F).addScaledVector(f.up, -F.dot(f.up)).normalize(); c.set(1, 0, 0).applyQuaternion(f.q); b.set(0, 1, 0).applyQuaternion(f.q); if (Math.abs(b.dot(a)) > Math.abs(c.dot(a))) c.copy(b); if (c.dot(a) < 0) c.negate(); // between two legs
          k.position.copy(f.pos).addScaledVector(c, 3.1).addScaledVector(f.up, -1.9); k.up.copy(a); b.copy(k.position).sub(f.up); k.lookAt(b); f.look.copy(a); k.fov = 82;
        } else { // on the hull, looking back past the engines
          const l = f.lander; k.position.set(0, l ? 4.2 : 9.5, l ? -5 : -26).applyQuaternion(f.q).add(f.pos); b.set(0, l ? 0.5 : 0, l ? 6 : 30).applyQuaternion(f.q).add(f.pos); k.up.set(0, 1, 0).applyQuaternion(f.q); k.lookAt(b); k.fov = l ? 76 : 70; f.look.copy(F);
        }
        k.fov = clamp(k.fov * Math.sqrt(g.zoom), 28, 100); k.near = 0.3; return;
      }
      q1.setFromAxisAngle(Y, g.camYaw); k.quaternion.copy(qB).multiply(q1); q1.setFromAxisAngle(X, clamp(g.camPitch, -1.45, 1.45)); k.quaternion.multiply(q1); a.set(0, 0, -1).applyQuaternion(k.quaternion); b.set(0, 1, 0).applyQuaternion(k.quaternion); f.look.copy(a);
      const d = cam.dist * g.zoom * (dead ? 2.2 : 1); at.copy(f.pos); if (cam.shift) at.add(cam.shift); if (f.mode === 'down') at.addScaledVector(f.up, 1.5);
      k.position.copy(at).addScaledVector(a, -d).addScaledVector(b, d * cam.lift);
      // never inside the ground
      if (f.body === 'moon') { M.local(k.position, L); const h = (L.on ? M.height(L.x, L.z) : 0) + 2.2; if (L.y < h) k.position.addScaledVector(f.up, h - L.y); } else { const h = g.world.groundHeight(k.position.x, k.position.z) + 2; if (k.position.y < h) k.position.y = h; }
      k.position.x += rnd(); k.position.y += rnd(); k.position.z += rnd(); k.up.copy(U); k.fov = 56; k.near = 1;
    },

    // ---------- the panel
    hud(x, W, H, proj) {
      const f = g.flight, V = G.units, cx = W / 2, land = landing(f) && f.mode !== 'fly', down = f.mode === 'down', moon = f.dest === 'moon', man = f.mode === 'fly' && !f.auto, ph = f.plan.phase;
      let t, h; if (f.mode === 'pad') { t = 'READY FOR THE MOON'; h = [['T', 'launch'], ['V', 'cabin']]; }
      else if (f.mode === 'count') { t = 'COUNTDOWN'; h = []; }
      else if (down) { t = f.body === 'moon' ? 'YOU ARE ON THE MOON' : 'HOME'; h = f.body === 'moon' ? [['T', 'fly home'], ['Shift', 'hop']] : [['T', 'new rocket']]; }
      else if (f.mode === 'land') { t = f.touched ? 'YOU ARE PARKING' : 'PARKING ITSELF'; h = f.touched ? [['W A S D', 'slide'], ['Shift / Z', 'up / down'], ['T', 'park for me']] : [['W A S D', 'park it yourself']]; }
      else if (man) { t = 'YOU ARE FLYING'; h = [['W A S D', 'turn to the ring'], ['Shift / Z', 'engine'], ['T', 'autopilot']]; }
      else { t = f.stopping || ph === 'stop' ? 'BRAKING FOR YOU' : ph === 'brake' ? 'BRAKING' : ph === 'hop' ? 'COMING IN TO LAND' : ph === 'coast' ? (f.turning ? 'TURNING ROUND TO BRAKE' : f.stage < 2 ? 'ENGINES OFF' : moon ? 'GLIDING TO THE MOON' : 'GLIDING HOME') : f.body === 'moon' && !moon ? 'LEAVING THE MOON' : 'CLIMBING'; h = f.stopping ? [] : [['W A S D', 'fly it yourself']]; }
      const w = 420, x0 = cx - w / 2, y0 = S.inside ? 12 : H - 122; x.save(); x.shadowBlur = 0; x.textBaseline = 'middle'; x.fillStyle = 'rgba(8,12,16,0.55)'; x.fillRect(x0, y0, w, 108);
      x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.font = '600 16px "Segoe UI", system-ui, sans-serif'; x.fillText(t + (f.warp > 1 ? '   ▸▸ ' + f.warp + '×' : ''), cx, y0 + 18);
      // the way from the Earth to the Moon
      const e = clamp(1 - f.moonDist / (M.pos.length() - M.r), 0, 1), lx = x0 + 28, rx = x0 + w - 28, ly = y0 + 40, px = mix(lx + 12, rx - 10, e);
      x.lineWidth = 2; x.strokeStyle = 'rgba(200,215,225,0.35)'; x.beginPath(); x.moveTo(lx + 9, ly); x.lineTo(rx - 7, ly); x.stroke(); x.fillStyle = '#4d9bff'; x.beginPath(); x.arc(lx, ly, 8, 0, 6.283); x.fill(); x.fillStyle = '#c9ccd0'; x.beginPath(); x.arc(rx, ly, 6, 0, 6.283); x.fill();
      x.fillStyle = GREEN; x.beginPath(); const dr = moon ? 1 : -1; x.moveTo(px + 7 * dr, ly); x.lineTo(px - 6 * dr, ly - 6); x.lineTo(px - 6 * dr, ly + 6); x.closePath(); x.fill();
      // speed, how far, fuel
      const near = f.lander && f.range < 6000 || f.onGround, km = f.range / 1000, box = (bx, n, v, u, col) => { x.textAlign = 'center'; x.fillStyle = DIM; x.font = '11px "Segoe UI", system-ui, sans-serif'; x.fillText(n, bx, y0 + 60); x.fillStyle = col || GREEN; x.font = 'bold 17px Consolas, monospace'; x.fillText(v + ' ' + u, bx, y0 + 76); };
      box(x0 + 74, f.mode === 'land' ? (f.vv <= 0 ? 'SINKING' : 'RISING') : 'SPEED', f.mode === 'land' ? Math.abs(f.vv).toFixed(1) : Math.round(V.spd(f.V)).toLocaleString('en-US'), f.mode === 'land' ? 'm/s' : V.spdU, f.mode === 'land' && f.vv < -5 && f.agl < 40 ? RED : GREEN);
      if (near) box(cx, 'HEIGHT', String(V.alt(Math.max(0, f.agl))), V.altU); else box(cx, moon ? 'TO THE MOON' : 'TO HOME', km < 100 ? km.toFixed(1) : Math.round(km).toLocaleString('en-US'), 'km');
      box(x0 + w - 74, f.health < 95 ? 'HULL' : 'FUEL', Math.round(f.health < 95 ? f.health : f.fuel * 100) + '%', '', (f.health < 95 ? f.health < 50 : f.fuel < 0.15) ? RED : GREEN);
      // keys
      x.font = '12px "Segoe UI", system-ui, sans-serif'; const wd = h.map((q) => [x.measureText(q[0]).width + 12, x.measureText(q[1]).width]), sum = wd.reduce((s, q) => s + q[0] + q[1] + 6, 0) + 16 * (h.length - 1); let kx = cx - sum / 2;
      h.forEach((q, i) => { x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(kx, y0 + 88, wd[i][0], 16); x.fillStyle = '#ffffff'; x.textAlign = 'left'; x.fillText(q[0], kx + 6, y0 + 96.5); kx += wd[i][0] + 6; x.fillStyle = DIM; x.fillText(q[1], kx, y0 + 96.5); kx += wd[i][1] + 16; });

      if (big > 0 && f.mode === 'count') { x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.font = '700 92px "Segoe UI", system-ui, sans-serif'; x.fillText(tick, cx, H * 0.3); }
      const Q = [0, 0];
      if (man) { // where to point the nose, and where it points
        const cp = g.camera.position, off = (v) => { P.copy(cp).addScaledVector(v, 4000); return proj(g, P, Q) && Q[0] > 0 && Q[0] < W && Q[1] > 0 && Q[1] < H; }, burn = f.plan.acc > 0.5; x.lineWidth = 2.5; a.set(0, 0, -1).applyQuaternion(f.q); const on = a.dot(f.plan.dir) > 0.985, col = on ? GREEN : AMBER, seen = off(f.plan.dir), rx2 = Q[0], ry = Q[1];
        if (seen) { x.strokeStyle = x.fillStyle = col; x.beginPath(); x.arc(rx2, ry, 22, 0, 6.283); x.stroke(); x.textAlign = 'center'; x.font = 'bold 13px "Segoe UI", system-ui, sans-serif'; x.fillText(on ? (burn ? (f.throttle > 0.1 ? 'KEEP BURNING' : 'HOLD SHIFT') : f.throttle > 0.05 ? 'ENGINE OFF: Z' : 'GLIDE') : 'POINT HERE', rx2, ry + 36); }
        else { b.copy(f.plan.dir).transformDirection(g.camera.matrixWorldInverse); const an = Math.atan2(-b.y, b.x), r = Math.min(W, H) * 0.34; x.save(); x.translate(cx + Math.cos(an) * r, H / 2 + Math.sin(an) * r); x.rotate(an); x.strokeStyle = AMBER; x.beginPath(); x.moveTo(-10, -11); x.lineTo(8, 0); x.lineTo(-10, 11); x.stroke(); x.restore(); }
        if (off(a)) { x.fillStyle = col; x.beginPath(); x.arc(Q[0], Q[1], 5, 0, 6.283); x.fill(); }
      }
      if (f.lander && !down && f.range < 30000 && f.off > M.site.pad && (man || f.mode === 'land')) { P.copy(dest(f)); if (proj(g, P, Q) && Q[0] > 0 && Q[0] < W && Q[1] > 0 && Q[1] < y0) { x.strokeStyle = x.fillStyle = AMBER; x.lineWidth = 2; x.beginPath(); x.moveTo(Q[0], Q[1] - 6); x.lineTo(Q[0] - 7, Q[1] - 18); x.lineTo(Q[0] + 7, Q[1] - 18); x.closePath(); x.fill(); x.textAlign = 'center'; x.font = 'bold 12px "Segoe UI", system-ui, sans-serif'; x.fillText('PAD ' + (f.off < 1000 ? Math.round(f.off) + ' m' : (f.off / 1000).toFixed(1) + ' km'), Q[0], Q[1] - 28); } }
      if (land && !down) this.parking(x, W, H, f); x.restore();
    },
    // like the parking display of a car: the pad from above, where the lander is on it and where it is sliding to
    parking(x, W, H, f) {
      const R = 74, cx = W - R - 28, cy = H - R - 34, T0 = dest(f), pad = M.site.pad, sc = f.off < 24 ? 32 : f.off < 90 ? 110 : f.off < 380 ? 440 : 1600; this.zoom = slew(this.zoom || sc, sc, 0.08); const k = R / this.zoom, up = f.up;
      a.copy(f.look).addScaledVector(up, -f.look.dot(up)).normalize(); b.crossVectors(a, up); c.copy(T0).sub(f.pos); const ex = c.dot(b), ey = c.dot(a), vx = f.vel.dot(b), vy = f.vel.dot(a), good = f.off < pad * 0.8, col = good ? GREEN : AMBER;
      x.fillStyle = 'rgba(8,12,16,0.62)'; x.beginPath(); x.arc(cx, cy, R + 6, 0, 6.283); x.fill(); x.save(); x.beginPath(); x.arc(cx, cy, R + 4, 0, 6.283); x.clip();
      const px = cx + ex * k, py = cy - ey * k; x.fillStyle = good ? 'rgba(109,255,143,0.16)' : 'rgba(255,195,65,0.16)'; x.strokeStyle = col; x.lineWidth = 2; x.beginPath(); x.arc(px, py, Math.max(4, pad * k), 0, 6.283); x.fill(); x.stroke(); x.lineWidth = 1; [0.62, 0.3].forEach((q) => { x.beginPath(); x.arc(px, py, pad * k * q, 0, 6.283); x.stroke(); }); x.beginPath(); x.moveTo(px - 5, py); x.lineTo(px + 5, py); x.moveTo(px, py - 5); x.lineTo(px, py + 5); x.stroke();
      if (Math.hypot(ex, ey) * k > R) { const an = Math.atan2(-ey, ex); x.save(); x.translate(cx + Math.cos(an) * (R - 8), cy + Math.sin(an) * (R - 8)); x.rotate(an); x.fillStyle = AMBER; x.beginPath(); x.moveTo(8, 0); x.lineTo(-6, -8); x.lineTo(-6, 8); x.closePath(); x.fill(); x.restore(); }
      const s = Math.max(6, 4.5 * k); x.strokeStyle = x.fillStyle = '#ffffff'; x.lineWidth = 2; x.beginPath(); [0.785, 2.356, 3.927, 5.498].forEach((q) => { x.moveTo(cx, cy); x.lineTo(cx + Math.cos(q) * s, cy + Math.sin(q) * s); }); x.stroke(); x.beginPath(); x.arc(cx, cy, 4, 0, 6.283); x.fill();
      if (f.drift > 0.4) { x.strokeStyle = '#7fd4ff'; x.lineWidth = 2.5; const q = Math.min(1, R / Math.max(1, Math.hypot(vx, vy) * 4 * k)); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + vx * 4 * k * q, cy - vy * 4 * k * q); x.stroke(); } x.restore();
      x.fillStyle = col; x.textAlign = 'center'; x.font = 'bold 13px "Segoe UI", system-ui, sans-serif'; x.fillText(good ? 'OVER THE PAD' : 'PAD ' + (f.off < 1000 ? Math.round(f.off) + ' m' : (f.off / 1000).toFixed(1) + ' km'), cx, cy - R - 18);
      const now = performance.now(); if (good && f.agl < 60 && now > beepT) { beepT = now + clamp(f.agl * 22, 90, 1100); G.audio.beep(1250, 0.05, 0.1); } // faster as the ground comes closer
    }
  };
})();
