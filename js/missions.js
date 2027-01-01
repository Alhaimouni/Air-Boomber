// The mission types of story mode that go beyond flying, bombing and landing: meeting and leading an airliner, a convoy on the road, attack
// boats at sea, slipping between radars at night, one single target, relief crates, a satellite at the edge of space, a run at three times
// the speed of sound, the giant aircraft, and the choice at the end. js/story.js runs the steps; each type here has
//   start(S, s)  when the step begins        tick(S, s, dt)  every frame; true: done, 'film': a film has taken over
//   label(S, s)  the count after its text    bar(S, s)  0 to 1, for the bar under it       blast(S, s, p, R, def)  a bomb went off: true when it hit
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, hyp = Math.hypot, TY = {}, M = G.Missions = { TY };
  let g, api, K, Story; // the game, its functions, the building kit of js/story.js, and the story
  M.init = (game, a, kit, story) => { g = game; api = a; K = kit; Story = story; };
  const _a = new V3(), _b = new V3(), _c = new V3(), _e = new T.Euler(0, 0, 0, 'YXZ'), _q = new T.Quaternion();
  const gy = (x, z) => Math.max(g.world.groundHeight(x, z), G.SEA), flat = (x, z) => hyp(x - g.flight.pos.x, z - g.flight.pos.z), say = (l) => G.Cinema.radio.say(l);
  const boom = (v, R, o) => { G.fx.explosion(v, R, g.camera.position, o || {}); G.audio.explosion(g.camera.position.distanceTo(v), R / 45); };

  // ---------- an aircraft that the story flies: it turns towards a point, keeps clear of the ground and banks as it should
  function actor(id, pos, h, sp, opt) {
    const spec = G.aircraftById(id), m = G.buildAircraft(spec, Object.assign({ noCockpit: true, lights: true }, opt)); if (m.userData.gear) m.userData.gear.visible = false; (m.userData.flames || []).forEach((q) => { q.visible = false; }); g.scene.add(m);
    const v = { m, spec, pos: pos.clone(), h, sp, bank: 0, w: 0, vy: 0 }; pose(v); return v;
  }
  function pose(v) { _e.set(Math.atan2(v.vy, Math.max(60, v.sp)) + (v.nose || 0), v.h, v.bank, 'YXZ'); v.m.position.copy(v.pos); v.m.quaternion.setFromEuler(_e); }
  const ground = (v, far) => { let y = gy(v.pos.x, v.pos.z); for (let d = 500; d <= far; d += 500) y = Math.max(y, gy(v.pos.x - Math.sin(v.h) * d, v.pos.z - Math.cos(v.h) * d)); return y; };
  function steer(v, dt, x, z, y, sp, turn, climb) {
    let e = Math.atan2(v.pos.x - x, v.pos.z - z) - v.h; e = Math.atan2(Math.sin(e), Math.cos(e)); v.w += (clamp(e * 0.7, -turn, turn) - v.w) * Math.min(1, dt * 1.2); v.h += v.w * dt; v.sp += clamp(sp - v.sp, -6 * dt, 6 * dt);
    v.vy += (clamp((y - v.pos.y) * 0.22, -climb, climb) - v.vy) * Math.min(1, dt * 0.9); v.pos.x -= Math.sin(v.h) * v.sp * dt; v.pos.z -= Math.cos(v.h) * v.sp * dt; v.pos.y += v.vy * dt; v.bank += (Math.atan(v.w * v.sp / 9.81) - v.bank) * Math.min(1, dt * 1.6); pose(v);
  }
  const ahead = (d, up) => { const f = g.flight; _a.set(0, 0, -1).applyQuaternion(f.q); _a.y = 0; _a.normalize(); const p = f.pos.clone().addScaledVector(_a, d); p.y = Math.max(p.y + (up || 0), gy(p.x, p.z) + 450); return p; }, heading = () => g.flight.euler().y;
  M.actor = actor; M.steer = steer; M.ground = ground;
  // lines spoken as a job goes on: an equal share of the work for each
  const lines = (S, s, k) => { const n = (s.mid || []).length; if (S.midN < n && k > (S.midN + 1) / (n + 1)) Story.mid(); };
  // a thin column of light that goes with something, so that it can be found from the outside view, which has no markers
  const beacon = (S, hex) => { const c = K.column(0, 0, hex, 9, 1500); c.material.opacity = 0.13; S.props.push(c); S.lamp = c; }, lampAt = (S, x, y, z) => { if (S.lamp) S.lamp.position.set(x, y + 790, z); };

  // ---------- an airliner without a radio: fly beside it, then show it the way
  const LINER = { id: 'a380', R: 3600, alt: 1500 };
  TY.meet = {
    start(S, s) { if (!S.v) { const q = s.at; S.v = actor(LINER.id, new V3(q[0] + LINER.R, LINER.alt, q[1]), 0, 130, { livery: 2 }); S.v.a = 0; } beacon(S, 0x6dff8f); },
    tick(S, s, dt) {
      const v = S.v, f = g.flight; v.a += 130 / LINER.R * dt; steer(v, dt, s.at[0] + Math.cos(v.a + 0.3) * LINER.R, s.at[1] - Math.sin(v.a + 0.3) * LINER.R, Math.max(LINER.alt, ground(v, 2500) + 500), clamp(f.V, 105, 135), 0.06, 12);
      const d = v.pos.distanceTo(f.pos), on = d < s.dist; if (on) S.p += dt; lampAt(S, v.pos.x, v.pos.y, v.pos.z); S.mark = { x: v.pos.x, y: v.pos.y, z: v.pos.z, n: on ? 'STAY BESIDE HER' : 'FLIGHT 880', c: on ? '#6dff8f' : '#ffc341' };
      lines(S, s, S.p / s.secs); if (d < 34) f.crash('Collision with the airliner'); return S.p >= s.secs;
    }, label: (S, s) => ' ' + Math.floor(S.p / s.secs * 100) + '%', bar: (S, s) => S.p / s.secs
  };
  TY.lead = {
    start(S, s) { if (!S.v) S.v = actor(LINER.id, ahead(-900), heading(), 125, { livery: 2 }); s.pts.forEach((p) => S.props.push(K.column(p[0], p[2], 0x39ff8a, 60))); S.nag = 0; },
    tick(S, s, dt) {
      const v = S.v, f = g.flight, d = v.pos.distanceTo(f.pos), low = ground(v, 3000); _a.set(0, 0, 520).applyQuaternion(f.q).add(f.pos);
      steer(v, dt, d < 620 ? v.pos.x - Math.sin(v.h) * 900 : _a.x, d < 620 ? v.pos.z - Math.cos(v.h) * 900 : _a.z, clamp(f.pos.y, low + 130, low + 2500), clamp(d < 500 ? f.V - 14 : d > 1500 ? 142 : f.V + (d - 800) * 0.02, 92, 142), 0.085, 24);
      const up = v.pos.y - gy(v.pos.x, v.pos.z); if (S.p > 0) S.meter = clamp(S.meter + (up > s.under ? 0.05 + (up - s.under) / 6000 : -0.09) * dt, 0, 1);
      if (S.meter >= 1) { S.meter = 0.45; S.alerts++; api.msg('The radar sees the airliner. Lead her lower', 'bad'); const q = Story.site(s.site); if (q) api.launchMissile(q); if (S.alerts === 1) say([['HADDAD', 'They fired at her and you got in the way. Keep her down in the valley!']]); }
      const p = s.pts[S.p]; S.nag -= dt; if (d > 4200 && S.nag < 0) { S.nag = 22; say([['SALMA', 'I have lost sight of you, little one. Come back for me.']]); }
      S.mark = { x: p[0], y: Math.max(p[1], gy(p[0], p[2]) + 60), z: p[2], n: d > 3200 ? 'WAIT FOR HER' : 'LEAD HER HERE', c: d > 3200 ? '#ffc341' : '#6dff8f' };
      if (flat(p[0], p[2]) < s.r && d < 3600) { S.props[S.p].visible = false; G.audio.beep(990, 0.18, 0.12, 'triangle'); S.p++; Story.mid(); if (S.p >= s.pts.length) return true; Story.show(); }
      if (d < 34) f.crash('Collision with the airliner'); return false;
    }, label: (S, s) => ' ' + S.p + ' / ' + s.pts.length, bar: (S) => S.meter, warn: true
  };

  // a bomb that would come down close to a moving target is led the rest of the way: somebody holds a laser on it. vx, vz: how the target moves
  function laser(b, dt, x, y, z, vx, vz, reach) {
    const up = b.pos.y - y; if (up < 6) return; const t = (b.vel.y + Math.sqrt(b.vel.y * b.vel.y + 19.62 * up)) / 9.81, ex = x + vx * t - b.pos.x - b.vel.x * t * 0.98, ez = z + vz * t - b.pos.z - b.vel.z * t * 0.98; if (hyp(ex, ez) > reach) return;
    const k = Math.min(1, dt * 2.5) / Math.max(0.5, t); b.vel.x += ex * k; b.vel.z += ez * k;
  }
  // moving targets on the ground or the water. list: {x, y, z, alive}, go(q): [vx, vz]. Leads the bombs in, and sets the cue: a bomb let go now would be caught
  function chaseBombs(S, dt, list, go, reach) {
    S.cue = false; const i = g.impact; list.forEach((q) => { if (!q.alive) return; const v = go(q); if (i && g.ammoCount() > 0 && !g.flight.onGround && hyp(q.x + v[0] * g.impactT - i.x, q.z + v[1] * g.impactT - i.z) < reach * 0.8) S.cue = true; });
    g.bombs.forEach((b) => { if (b.ally || b.fresh) return; let n = null, d = reach, w = null; list.forEach((q) => { if (!q.alive) return; const v = go(q), up = b.pos.y - (q.y || G.SEA), t = up > 6 ? (b.vel.y + Math.sqrt(b.vel.y * b.vel.y + 19.62 * up)) / 9.81 : 0, m = hyp(q.x + v[0] * t - b.pos.x - b.vel.x * t * 0.98, q.z + v[1] * t - b.pos.z - b.vel.z * t * 0.98); if (m < d) { d = m; n = q; w = v; } }); if (n) laser(b, dt, n.x, n.y || G.SEA, n.z, w[0], w[1], reach); });
  }
  const cueHud = (x, S) => { if (!S.cue || performance.now() % 300 > 190) return; x.fillStyle = '#ffc341'; x.textAlign = 'center'; x.font = 'bold 24px Consolas, monospace'; x.fillText('RELEASE', g.W / 2, g.H * 0.64); };

  // ---------- lorries on the road. The models are those of the batteries, on wheels and painted for the desert
  let truckM = null; const truckG = {};
  function truck(kind) {
    if (!truckG[kind]) {
      const A = G.AirDefModels, k = new A.Kit(); A.MODELS[kind](k, true); const q = k.build(), c = q.attributes.paint, col = new Float32Array(c.count * 3), P = q.attributes.position, r = new T.Color(0xb39a6b), e = new T.Color(0x7d6a45);
      for (let i = 0; i < c.count; i++) { const n = Math.sin(P.getX(i) * 1.1 + P.getZ(i) * 0.9) + Math.sin(P.getY(i) * 1.7 - P.getZ(i) * 0.6), b = c.getW(i) > 0.5 ? (n > 0.5 ? e : r) : null; col[i * 3] = c.getX(i) * (b ? b.r : 1); col[i * 3 + 1] = c.getY(i) * (b ? b.g : 1); col[i * 3 + 2] = c.getZ(i) * (b ? b.b : 1); }
      q.setAttribute('color', new T.BufferAttribute(col, 3)); truckG[kind] = q;
    }
    truckM = truckM || new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1 }); const m = new T.Mesh(truckG[kind].clone(), truckM); m.castShadow = true; return m;
  }
  function launcher() { const o = new T.Group(), t = new T.Group(); o.add(truck('tel')); const u = truck('tubes'); u.position.set(0, -0.9, -4.6); t.position.set(0, 0.9 + 1.5, 4.6); t.rotation.x = -Math.PI / 2 + 0.03; t.add(u); o.add(t); return o; } // the tubes lie down over the cabs for the road
  // the road between junctions, as one line of points
  function road(list) {
    const P = []; for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i], at = (p, q) => hyp(p.x - q[0], p.z - q[1]) < 90; let best = null; g.world.roadPaths.forEach((r) => { const f = at(r[0], a) && at(r[r.length - 1], b), w = at(r[0], b) && at(r[r.length - 1], a); if ((f || w) && (!best || r.length < best.length)) best = f ? r : r.slice().reverse(); }); if (best) best.forEach((p) => P.push(p)); }
    let s = 0; return P.map((p, i) => { if (i) s += hyp(p.x - P[i - 1].x, p.z - P[i - 1].z); return { x: p.x, z: p.z, y: p.d, s }; });
  }
  function onRoad(R, s, out) { let a = 0, b = R.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (R[m].s > s) b = m; else a = m; } const p = R[a], q = R[b], k = clamp((s - p.s) / Math.max(0.01, q.s - p.s), 0, 1); out.x = p.x + (q.x - p.x) * k; out.z = p.z + (q.z - p.z) * k; out.h = Math.atan2(p.x - q.x, p.z - q.z); out.y = Math.max(p.y + (q.y - p.y) * k, g.world.groundHeight(out.x, out.z) + 0.1); out.p = Math.atan2(q.y - p.y, Math.max(1, q.s - p.s)); return out; }
  const _r = {};
  // for the films: the column on its way, and the satellite. Both are gone when the film gives way to the flight
  let par = null; const gone = () => { if (par) { par.L.forEach(K.drop); par = null; } };
  M.parade = (list, s0, speed) => { if (!par || !par.R) { gone(); par = { R: road(list), s: s0, v: speed, L: [], p: [0, 0, 0] }; for (let i = 0; i < 6; i++) { const q = i === 1 || i === 5 ? truck('truck') : launcher(); par.L.push(K.put(q)); } M.cine(0); } return par.p; };
  M.showEye = (at) => { gone(); const o = satellite(); o.position.set(at[0], at[1], at[2]); o.rotation.set(1.05, 0.5, 0.12); par = { L: [o], p: at }; return at; };
  M.cine = (dt) => { if (!par || !par.R) return; par.s += par.v * dt; par.L.forEach((q, i) => { onRoad(par.R, par.s + 130 - 52 * i - (i % 2) * 9, _r); q.position.set(_r.x - Math.cos(_r.h) * 3, _r.y, _r.z + Math.sin(_r.h) * 3); _e.set(_r.p, _r.h, 0, 'YXZ'); q.quaternion.setFromEuler(_e); if (i === 2) { par.p[0] = q.position.x; par.p[1] = q.position.y; par.p[2] = q.position.z; } if (dt && Math.random() < dt * 9) G.fx.smoke.spawn(q.position.x + Math.sin(_r.h) * 7, q.position.y + 0.6, q.position.z + Math.cos(_r.h) * 7, Math.random() - 0.5, 1.2, Math.random() - 0.5, 4, 2, 11, 0.62, 0.54, 0.42, 0.26, 0.5, 0); }); };
  M.endFilm = gone;
  TY.convoy = {
    start(S, s) {
      S.road = road(s.road); S.run = S.run || 0; S.list = []; // a checkpoint starts the column again from the beginning
      for (let i = 0; i < s.n; i++) { const q = i === 1 || i === s.n - 1 ? truck('truck') : launcher(); S.props.push(K.put(q)); S.list.push({ m: q, alive: true, hp: i === 1 || i === s.n - 1 ? 0.4 : 0.6, back: 52 * i + (i % 2) * 9, tag: 'LAUNCHER', x: 0, y: 0, z: 0, truck: i === 1 || i === s.n - 1 }); }
      S.targets = S.list; S.left = s.n; S.off = 0; g.landNav = { phase: 'attack', targets: S.list }; beacon(S, 0xff6a3a); this.move(S, s, 0);
    },
    move(S, s, dt) {
      const all = S.list; S.off += s.speed * dt; let first = null;
      all.forEach((q) => { if (!q.alive) return; first = first || q; onRoad(S.road, s.skip + S.off - q.back, _r); q.x = _r.x - Math.cos(_r.h) * 3; q.z = _r.z + Math.sin(_r.h) * 3; q.y = _r.y; q.m.position.set(q.x, _r.y, q.z); _e.set(_r.p, _r.h, 0, 'YXZ'); q.m.quaternion.setFromEuler(_e);
        if (dt && Math.random() < dt * 9) { const b = Math.random() * 5; G.fx.smoke.spawn(q.x + Math.sin(_r.h) * (5 + b), q.y + 0.6, q.z + Math.cos(_r.h) * (5 + b), Math.random() - 0.5, 1 + Math.random(), Math.random() - 0.5, 4, 2, 11, 0.62, 0.54, 0.42, 0.26, 0.5, 0); } });
      if (first) { lampAt(S, first.x, first.y, first.z); S.head = s.skip + S.off - first.back; } return first;
    },
    tick(S, s, dt) {
      const q = this.move(S, s, dt), n = S.list.filter((t) => t.alive).length; if (!q) return true; chaseBombs(S, dt, S.list, (t) => [-Math.sin(t.m.rotation.y) * s.speed, -Math.cos(t.m.rotation.y) * s.speed], 75); const gone = S.off / s.len;
      if (gone >= 1) { Story.lose('The column reached the pass, and the mountain hid it'); return 'film'; }
      if (!S.warned && gone > 0.72) { S.warned = true; say([['HADDAD', 'They are almost at the pass. Hurry!']]); }
      if (n < S.left) { S.left = n; Story.mid(); Story.show(); api.msg(n + (n === 1 ? ' vehicle left' : ' vehicles left'), 'big'); }
      if (S.st > 18 + S.shots * 34 && !g.missiles.length && g.flight.agl > 90) { S.shots++; const t = S.list.filter((c) => c.alive && !c.truck), c = t[Math.floor(Math.random() * t.length)]; if (c && flat(c.x, c.z) < 9000) api.launchMissile({ x: c.x, y: c.y + 7, z: c.z }); }
      return false;
    },
    hud: cueHud,
    blast(S, s, p, R, def) {
      let hit = false; S.list.forEach((q) => { const d = hyp(q.x - p.x, q.z - p.z); if (!q.alive || d > Math.max(38, R * 0.85)) return; hit = true; q.hp -= def.power * clamp(1.5 - d / (R * 0.85), 0.3, 1); if (q.hp > 0) return; q.alive = false; boom(new V3(q.x, q.y + 2, q.z), q.truck ? 24 : 38, { hull: true });
        q.m.rotation.z = (Math.random() - 0.5) * 0.7; q.m.position.y -= 0.5; q.m.traverse((o) => { if (o.isMesh) o.material = K.std(0x1b1a19, 0.2, 0.9); }); G.fx.addEmitter({ x: q.x, y: q.y + 1.5, z: q.z, size: 7, life: 160, fire: 90 }); }); return hit;
    }, label: (S, s) => ' ' + (s.n - S.left) + ' / ' + s.n, bar: (S, s) => S.off / s.len, warn: true
  };

  // ---------- attack boats that run at the carrier, in waves. The ships themselves are those of js/navy.js
  TY.boats = {
    start(S, s) { S.wave = -1; S.list = []; S.sunk = 0; S.through = 0; this.next(S, s); },
    next(S, s) {
      const w = s.waves[++S.wave], cv = G.CARRIER; if (!w) return false;
      for (let i = 0; i < w.n; i++) { const a = w.a + (i - (w.n - 1) / 2) * 0.13, d = w.d + (i % 2) * 420, x = cv.x + Math.sin(a) * d, z = cv.z - Math.cos(a) * d; const q = g.navy.add({ type: w.type, x, z, yaw: Math.atan2(x - cv.x, z - cv.z), side: 'enemy', name: 'Attack boat', hp: w.hp || 1, hand: true, story: true }); q.tag = 'BOAT'; q.sp = w.speed; q.ph = i * 1.7; q.shot = 14 + i * 9; S.list.push(q); }
      S.targets = S.list; g.landNav = { phase: 'attack', targets: S.list }; if (S.wave) { Story.mid(); api.msg('More boats', 'bad'); } Story.show(); return true;
    },
    tick(S, s, dt) {
      const cv = G.CARRIER; let live = 0, near = 1e9;
      S.list.forEach((q) => {
        if (!q.alive) { if (!q.counted) { q.counted = true; S.sunk++; if (!q.through) api.msg('Boat sunk', 'big'); Story.show(); } return; }
        live++; const dx = cv.x - q.x, dz = cv.z - q.z, d = hyp(dx, dz); near = Math.min(near, d); const want = Math.atan2(-dx, -dz) + Math.sin(S.st * 0.35 + q.ph) * 0.45 * clamp(d / 4000 - 0.3, 0, 1); let e = want - q.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); q.yaw += clamp(e, -0.22 * dt, 0.22 * dt); q.v = q.sp; q.x -= Math.sin(q.yaw) * q.sp * dt; q.z -= Math.cos(q.yaw) * q.sp * dt;
        q.shot -= dt; if (q.shot < 0 && g.missiles.length < 1 && flat(q.x, q.z) < 6500 && g.flight.agl > 60) { q.shot = 46 + Math.random() * 20; api.launchMissile({ x: q.x, y: G.SEA + 6, z: q.z }); }
        if (d < s.reach) { q.through = q.counted = true; S.through++; S.sunk++; S.alerts++; const p = new V3(cv.x + (Math.random() - 0.5) * 24, cv.deckY - 4, cv.z + (Math.random() - 0.5) * 160); boom(p, 42, { hull: true }); G.fx.addEmitter({ x: p.x, y: p.y, z: p.z, size: 9, life: 45, fire: 25 }); g.navy.remove(q); q.alive = false; live--; api.msg('The carrier is hit', 'bad'); say([['HADDAD', S.through > 1 ? 'Another hit! She will not take many more.' : 'One got through. She is burning, but she floats.']]); Story.show(); }
      });
      chaseBombs(S, dt, S.list, (q) => [-Math.sin(q.yaw) * q.sp, -Math.cos(q.yaw) * q.sp], 150); S.near = near; if (S.through >= s.lose) { Story.lose('The carrier was lost'); return 'film'; } if (!live && !this.next(S, s)) return true; return false;
    },
    stop() { if (g.navy) g.navy.clear('story'); }, hud: cueHud,
    label: (S, s) => ' ' + S.sunk + ' / ' + s.waves.reduce((n, w) => n + w.n, 0), bar: (S, s) => clamp(1 - (S.near - s.reach) / 7000, 0, 1), warn: true
  };

  // ---------- between the radars at night. Each one sees as far as its red dome
  function dome(x, z, r) { const m = new T.Mesh(new T.SphereGeometry(r, 40, 14, 0, 6.2832, 0, 1.5708), K.glow(0xff3a20, 1, { opacity: 0.055, side: T.DoubleSide })); m.scale.y = 0.55; m.position.set(x, gy(x, z), z); const w = new T.Mesh(new T.TorusGeometry(r, 9, 6, 90), K.glow(0xff4a2a, 1.4, { opacity: 0.55 })); w.rotation.x = Math.PI / 2; w.position.y = 25; const o = new T.Group(); m.position.y = 0; o.add(m, w); o.position.set(x, gy(x, z), z); return K.put(o); }
  TY.sneak = {
    start(S, s) { S.rings = s.sites.map((q) => { const a = g.world.sams.filter((t) => t.city === q[0]), t = a[q[1] % a.length]; return { x: t.x, z: t.z, r: s.radar, t }; }); S.rings.forEach((q) => S.props.push(dome(q.x, q.z, q.r))); S.cols = s.pts.map((p) => { const c = K.column(p[0], p[2], 0x39ff8a, 45); S.props.push(c); return c; }); S.meter = 0; },
    tick(S, s, dt) {
      const f = g.flight; let inside = 0; S.rings.forEach((q) => { const d = hyp(f.pos.x - q.x, f.pos.z - q.z, (f.pos.y - gy(q.x, q.z)) / 0.55); inside = Math.max(inside, 1 - d / q.r); });
      S.meter = clamp(S.meter + (inside > 0 ? 0.1 + inside * 0.5 : -0.14) * dt, 0, 1); if (inside > 0 && Math.random() < dt * (3 + 6 * S.meter)) G.audio.beep(620 + 500 * S.meter, 0.05, 0.05, 'square');
      if (S.meter >= 1) { S.meter = 0.4; S.alerts++; api.msg('They see you. Get out of the red', 'bad'); const q = S.rings.slice().sort((a, b) => flat(a.x, a.z) - flat(b.x, b.z))[0]; if (!g.missiles.length) api.launchMissile(q.t); if (S.alerts === 1) say([['OWEIS', 'A black aeroplane is only invisible from far away. Keep out of the red circles.']]); }
      const p = s.pts[S.p]; S.mark = { x: p[0], y: Math.max(p[1], gy(p[0], p[2]) + 100), z: p[2], n: 'WAYPOINT', c: '#6dff8f' }; if (flat(p[0], p[2]) < s.r) { S.cols[S.p].visible = false; G.audio.beep(990, 0.18, 0.12, 'triangle'); S.p++; Story.mid(); if (S.p >= s.pts.length) return true; Story.show(); } return false;
    },
    label: (S, s) => ' ' + S.p + ' / ' + s.pts.length, bar: (S) => S.meter, warn: true
  };

  // ---------- one single target that belongs to the story: the archive
  function bunker(x, z) {
    const o = new T.Group(), c = K.std(0x8c8577, 0, 0.95), d = K.std(0x2b2d2e, 0.4, 0.6), box = (w, h, l, m, a, b, e, r) => { const q = new T.Mesh(new T.BoxGeometry(w, h, l), m); q.position.set(a, b, e); if (r) q.rotation.x = r; q.castShadow = q.receiveShadow = true; o.add(q); return q; };
    const sh = new T.Mesh(new T.CylinderGeometry(15, 24, 9, 4, 1), c); sh.rotation.y = Math.PI / 4; sh.position.y = 4.5; sh.scale.set(1.5, 1, 1); sh.castShadow = true; o.add(sh); box(30, 2.2, 15, c, 0, 10, 0); box(7, 6, 3, d, 0, 3, 17); box(12, 1, 8, c, 0, 6.6, 19);
    [-9, 9].forEach((k) => { const v = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 3, 12), d); v.position.set(k, 12, 0); o.add(v); }); const m = new T.Mesh(new T.CylinderGeometry(0.12, 0.3, 24, 6), d); m.position.set(12, 21, 3); o.add(m); const l = new T.Mesh(new T.SphereGeometry(0.9, 10, 8), K.glow(0xff3020, 5)); l.position.set(12, 33.5, 3); o.add(l);
    [[-26, 22], [26, 22], [-26, -22], [26, -22]].forEach((p) => { box(0.3, 9, 0.3, d, p[0], 4.5, p[1]); const q = new T.Mesh(new T.SphereGeometry(0.5, 8, 6), K.glow(0xffe0a0, 4)); q.position.set(p[0], 9, p[1]); o.add(q); }); o.position.set(x, gy(x, z), z); return K.put(o);
  }
  TY.strike = {
    start(S, s) { const o = bunker(s.at[0], s.at[1]); S.props.push(o); S.box = o; S.list = S.targets = [{ x: s.at[0], y: o.position.y + 6, z: s.at[1], alive: true, hp: s.hp || 1.5, tag: s.tag || 'ARCHIVE' }]; g.landNav = { phase: 'attack', targets: S.list }; beacon(S, 0xff6a3a); lampAt(S, s.at[0], o.position.y, s.at[1]); S.before = S.bombs; },
    tick(S) { const q = S.list[0]; if (q.alive) return false; S.box.visible = false; G.fx.addEmitter({ x: q.x, y: q.y - 4, z: q.z, size: 13, life: 200, fire: 150 }); Story.killCam(q); return 'film'; },
    blast(S, s, p, R, def) { const q = S.list[0], d = hyp(q.x - p.x, q.z - p.z); if (!q.alive || d > Math.max(40, R * 0.5)) return false; q.hp -= def.power; if (q.hp <= 0) { q.alive = false; boom(new V3(q.x, q.y, q.z), 80, { hull: true }); } else api.msg('A hit, but it still stands', ''); return true; }
  };

  // ---------- relief crates on parachutes, one for each town. A green smoke marks the field
  TY.supply = {
    start(S, s) { S.list = s.at.map((q) => ({ x: q[0], z: q[1], y: gy(q[0], q[1]), name: q[2], got: false })); S.list.forEach((q) => { q.col = K.column(q.x, q.z, 0x39ff8a, 60); S.props.push(q.col); }); S.boxes = []; },
    tick(S, s, dt) {
      const L = S.list.filter((q) => !q.got); if (!L.length) { S.wait = (S.wait || 0) + dt; return S.wait > 3; } const q = L[0]; // from north to south, one after the other
      if (flat(q.x, q.z) < 14000) G.Jobs.signal(q, dt, [0.2, 0.85, 0.3]); S.mark = { x: q.x, y: q.y + 20, z: q.z, n: q.name.toUpperCase(), c: '#6dff8f', drop: true, r: s.r * 0.7 };
      if (flat(q.x, q.z) < 1500) q.near = true; else if (q.near && flat(q.x, q.z) > 4200 && !g.bombs.length) { q.near = false; say([['SALMA', 'Missed it. Round again, we have all the bread in the world back here.']]); }
      if (g.ammo.length && g.ammo[0].count <= 0) { S.reload += dt; if (S.reload > 5) { S.reload = 0; g.ammo[0].count = g.ammo[0].max; api.msg('More crates at the door', ''); } } return false;
    },
    // a crate has come down
    crate(S, s, p) {
      let b = null, bd = 1e9; S.list.forEach((q) => { const d = hyp(q.x - p.x, q.z - p.z); if (!q.got && d < bd) { bd = d; b = q; } }); const o = crate(); o.position.copy(p); o.rotation.y = Math.random() * 6; S.props.push(K.put(o)); G.fx.dirt(p, new V3(), 2.5); if (!b) return;
      if (bd < s.r) { b.got = true; b.col.visible = false; S.best = Math.min(S.best === undefined ? 1e9 : S.best, bd); G.audio.cash(); api.msg(b.name + ' has its bread, ' + Math.round(bd) + ' m from the smoke', 'big'); Story.mid(); Story.show(); } else api.msg('The crate came down ' + (bd > 2000 ? 'far away' : Math.round(bd) + ' m from the smoke') + '. Try again', 'bad');
    }, label: (S, s) => ' ' + S.list.filter((q) => q.got).length + ' / ' + s.at.length
  };
  function crate() {
    const o = new T.Group(), w = K.std(0x9a7444, 0, 0.9), d = K.std(0x5c4226, 0, 0.9), b = new T.Mesh(new T.BoxGeometry(2.2, 1.9, 2.8), w); b.castShadow = true; o.add(b); [-0.95, 0, 0.95].forEach((z) => { const s = new T.Mesh(new T.BoxGeometry(2.3, 2, 0.18), d); s.position.z = z; o.add(s); });
    const p = new T.Mesh(new T.BoxGeometry(2.6, 0.25, 3.2), d); p.position.y = -1; o.add(p); const m = new T.Mesh(new T.BoxGeometry(1.1, 1.1, 0.04), new T.MeshBasicMaterial({ color: 0xe9efe9 })); m.position.z = 1.42; o.add(m); [[0.8, 0.22], [0.22, 0.8]].forEach((k) => { const q = new T.Mesh(new T.BoxGeometry(k[0], k[1], 0.05), new T.MeshBasicMaterial({ color: 0x2f8f4a })); q.position.z = 1.45; o.add(q); }); return o;
  }
  M.crate = crate;

  // ---------- the X-15 and the satellite
  function satellite() {
    const o = new T.Group(), b = K.std(0xc9b26a, 0.85, 0.3), d = K.std(0x23272c, 0.6, 0.4), p = K.std(0x1b2f6a, 0.7, 0.25), box = (w, h, l, m, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, l), m); q.position.set(x, y, z); o.add(q); return q; };
    box(5, 5, 8, b, 0, 0, 0); box(5.3, 1, 8.3, d, 0, 0, 0); box(0.5, 0.5, 9, d, 0, 0, 6); [-1, 1].forEach((s) => { box(6, 0.4, 0.4, d, s * 5, 0, 0); for (let i = 0; i < 4; i++) { box(5, 0.16, 7.4, p, s * (10.5 + i * 5.3), 0, 0); box(0.2, 0.3, 7.6, b, s * (7.9 + i * 5.3), 0, 0); } });
    const e = new T.Mesh(new T.SphereGeometry(2.1, 20, 14), K.glow(0xff6a20, 4, { opacity: 1, blending: T.NormalBlending })); e.position.set(0, -2.6, 0); o.add(e); const h = new T.Mesh(new T.SphereGeometry(3.6, 20, 14), K.glow(0xff6a20, 1, { opacity: 0.3 })); h.position.copy(e.position); o.add(h); const dish = K.dish(4, K.std(0xd9dde0, 0.3, 0.5)); dish.position.set(0, 3, -2); dish.rotation.x = 0.5; o.add(dish); return K.put(o);
  }
  TY.release = { tick: () => g.flight.mode !== 'hang' };
  TY.orbit = {
    tick(S, s, dt) {
      const f = g.flight;
      if (!S.sat && f.mode === 'boost') return false; if (!S.sat && f.pos.y < 52000) { if (f.vel.y < 0) { Story.lose('Too low. The satellite passed high above you'); return 'film'; } return false; }
      if (!S.sat) { const t = Math.max(4, f.vel.y / 9.6) * 0.86; S.sat = satellite(); S.props.push(S.sat); S.sat.position.set(f.pos.x + f.vel.x * t + 300, f.pos.y + f.vel.y * t - 4.8 * t * t + 120, f.pos.z + f.vel.z * t); if (S.sat.position.y < 76000) S.sat.position.y = Math.max(S.sat.position.y, f.pos.y); S.mid1 = true; Story.mid(); }
      const q = S.sat.position, d = q.distanceTo(f.pos); S.d = d; S.sat.rotation.y += dt * 0.1; S.mark = { x: q.x, y: q.y, z: q.z, n: 'HIS SATELLITE', c: '#ff8a3a' };
      if (d < 2600 || _a.copy(q).sub(f.pos).dot(f.vel) < 0) { _a.set(-26, 9, -34).applyQuaternion(f.q).add(f.pos); q.copy(_a); S.sat.rotation.set(0.3, 1.1, 0.15); S.props.splice(S.props.indexOf(S.sat), 1); const o = S.sat, done = () => { K.drop(o); S.sat = null; Story.next(); }; Story.film(s.pass(o), done); return 'film'; } return false;
    }, label: (S) => (S.sat && S.d ? ' ' + Math.round(S.d / 1000) + ' km' : '')
  };

  // ---------- Mach 3: a row of pictures from 17 km up, then away from everything that is fired
  TY.recon = {
    start(S, s) { s.pts.forEach((p) => { const c = K.column(p[0], p[2], 0xffc341, 420, 24000); c.material.opacity = 0.1; S.props.push(c); }); },
    tick(S, s) {
      const f = g.flight, p = s.pts[S.p], d = flat(p[0], p[2]), fast = f.mach > s.mach, high = f.pos.y > s.high; S.mark = { x: p[0], y: 400, z: p[2], n: p[3], c: fast && high ? '#6dff8f' : '#ffc341' };
      const past = (p[0] - f.pos.x) * f.vel.x + (p[2] - f.pos.z) * f.vel.z < 0; if (!(d < 900 || (past && d < s.r))) { if (past && d > s.r * 3) { Story.lose('You flew past without the picture'); return 'film'; } return false; }
      if (fast && high) { S.shoot = p[3]; S.from = p; Story.mid(); } else { S.alerts++; S.shoot = p[3] + ' · BLURRED'; S.from = p; say([['OWEIS', fast ? 'Too low. They could see you, and the picture is half hills.' : 'Too slow. That one is blurred, but I can use it.']]); } S.props[S.p].visible = false; S.p++; if (S.p >= s.pts.length) return true; Story.show(); return false;
    }, label: (S, s) => ' ' + S.p + ' / ' + s.pts.length
  };
  TY.outrun = {
    start(S) { S.gun = 1.5; },
    tick(S, s, dt) {
      const f = g.flight, ok = f.mach > s.mach; if (ok) S.p += dt; S.gun -= dt; if (S.gun < 0 && S.p < s.secs - 7) { S.gun = 6.5; const t = new V3(f.pos.x + f.vel.x * 9, 0, f.pos.z + f.vel.z * 9); t.x += (Math.random() - 0.5) * 7000; t.y = gy(t.x, t.z) + 8; if (g.missiles.length < 3) api.launchMissile({ x: t.x, y: t.y, z: t.z }); }
      lines(S, s, S.p / s.secs); S.mark = null; return S.p >= s.secs;
    }, label: (S, s) => ' ' + Math.floor(S.p / s.secs * 100) + '%', bar: (S, s) => S.p / s.secs
  };

  // ---------- the giant: a black An-225 on its way out to sea. Bombs are dropped on it from above; it shoots back from its tail
  const BOX = { x: 42, y: 9, z: 42 }, BLACK = { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }; M.BLACK = BLACK;
  TY.giant = {
    start(S, s) { const p = s.at; if (S.v && S.v.m) g.scene.remove(S.v.m); S.v = actor('an225', new V3(p[0], p[1], p[2]), p[3], 165, { paint: BLACK }); S.v.hp = s.hp; S.v.y0 = p[1]; S.legs = [[p[0] - Math.sin(p[3]) * 21000, p[2] - Math.cos(p[3]) * 21000], [p[0], p[2]]]; S.burns = []; S.flak = 9; beacon(S, 0xff6a3a); },
    tick(S, s, dt) {
      const v = S.v, f = g.flight, d = v.pos.distanceTo(f.pos); const leg = S.legs[0]; if (hyp(leg[0] - v.pos.x, leg[1] - v.pos.z) < 4500) S.legs.reverse(); // up and down over the sea, so that the chase stays on the map
      steer(v, dt, leg[0], leg[1], v.y0 + Math.sin(S.st * 0.11) * 120, d > 5000 ? 120 : 168, 0.035, 10); lampAt(S, v.pos.x, v.pos.y, v.pos.z);
      // what a bomb let go now would do: it keeps the speed of the aircraft and falls for as long as the height between them takes
      const h = f.pos.y - v.pos.y, t = h > 20 ? Math.sqrt(2 * h / 9.81) : 0; _b.copy(f.vel).multiplyScalar(t * 0.97).add(f.pos); _c.set(-Math.sin(v.h) * v.sp, 0, -Math.cos(v.h) * v.sp).multiplyScalar(t).add(v.pos); const miss = hyp(_b.x - _c.x, _b.z - _c.z);
      S.cue = h > 25 && t < 9 && miss < 110 && g.ammoCount() > 0; S.mark = { x: v.pos.x, y: v.pos.y, z: v.pos.z, n: h < 25 && d < 3000 ? 'GET ABOVE IT' : 'BLACK MRIYA', c: S.cue ? '#6dff8f' : '#ff8a3a' };
      for (let i = g.bombs.length - 1; i >= 0; i--) { const b = g.bombs[i]; if (b.ally || b.fresh) continue;
        laser(b, dt, v.pos.x, v.pos.y, v.pos.z, -Math.sin(v.h) * v.sp, -Math.cos(v.h) * v.sp, 260); // Strake's laser leads it in
        _a.copy(b.pos).sub(v.pos).applyQuaternion(_q.copy(v.m.quaternion).invert()); if (Math.abs(_a.x) < BOX.x && Math.abs(_a.y) < BOX.y && Math.abs(_a.z) < BOX.z && (Math.abs(_a.x) < 9 || Math.abs(_a.z) < 15)) { g.scene.remove(b.mesh); g.bombs.splice(i, 1); this.hit(S, s, b.pos.clone(), clamp(b.def.power, 0.9, 2)); } }
      if (v.hp <= 0) { Story.show(); const o = v; S.v = null; Story.film(s.fall(o), () => { g.scene.remove(o.m); Story.next(); }); return 'film'; }
      S.burns.forEach((q) => { _a.copy(q).applyQuaternion(v.m.quaternion).add(v.pos); G.fx.darkTrail(_a.x, _a.y, _a.z, 4); G.fx.flame(_a.x, _a.y, _a.z, 3.5); });
      S.flak -= dt; if (S.flak < 0 && d < 2600) { S.flak = 2.2 + Math.random() * 1.6; const tt = d / 760; g.flakBursts.push({ t: tt, p: new V3((Math.random() - 0.5) * 210, (Math.random() - 0.5) * 150, (Math.random() - 0.5) * 210).add(f.pos).addScaledVector(f.vel, tt) }); }
      if (d < 46) f.crash('Collision with the black Mriya'); return false;
    },
    hit(S, s, p, n) { const v = S.v; v.hp -= n; boom(p, 34, { air: true }); G.fx.shake = Math.max(G.fx.shake, 0.4); _a.copy(p).sub(v.pos).applyQuaternion(_q.copy(v.m.quaternion).invert()); if (S.burns.length < 5) S.burns.push(_a.clone().setY(1.5)); if (v.hp > 0) api.msg('Hit. It is burning', 'big'); Story.mid(); Story.show(); },
    hud: cueHud,
    label: (S, s) => ' ' + Math.round(clamp(S.v ? S.v.hp / s.hp : 0, 0, 1) * 100) + '% left'
  };

  // ---------- staying near a place while somebody else works
  TY.hold = {
    start(S, s) { S.props.push(K.column(s.at[0], s.at[1], 0x8fd8ff, s.r * 0.98, 900)); S.props[S.props.length - 1].material.opacity = 0.06; S.gun = 7; },
    tick(S, s, dt) { const d = flat(s.at[0], s.at[1]), on = d < s.r && g.flight.pos.y < s.top; if (on) S.p += dt; S.mark = { x: s.at[0], y: s.y, z: s.at[1], n: on ? s.say : 'COME CLOSER', c: on ? '#8fd8ff' : '#ffc341' }; lines(S, s, S.p / s.secs);
      S.gun -= dt; if (S.gun < 0 && !g.missiles.length && S.p < s.secs - 6) { S.gun = 11; const q = Story.site(s.site); if (q) api.launchMissile(q); } return S.p >= s.secs; },
    label: (S, s) => ' ' + Math.floor(S.p / s.secs * 100) + '%', bar: (S, s) => S.p / s.secs
  };

  // ---------- a choice: two roads for the story. The film behind it waits
  TY.choice = {
    start(S, s) { G.Cinema.choose(s.ask, s.options.map((o) => [o.title, o.text])); Story.film(s.shots, () => Story.next()); G.Cinema.picked = (i) => { S.road2 = s.options[i].id; Story.take(s.options[i].id); G.Cinema.film.skip(true); }; },
    tick: () => false
  };

  // ---------- fireworks over the city, for the last chapter
  const COL = [[1, 0.16, 0.08], [0.1, 0.4, 1], [1, 0.6, 0.12], [0.15, 1, 0.22], [0.75, 0.15, 1], [1, 0.9, 0.75]]; let fwT = 0;
  M.fireworks = (dt, c) => {
    fwT -= dt; if (fwT > 0) return; fwT = 0.1 + Math.random() * 0.3; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = c.y + Math.random() * 420, far = g.camera.position.distanceTo(_a.set(x, y, z)); if (far > 15000) return;
    const q = clamp(far / 1500, 0.9, 5.5), k = COL[Math.floor(Math.random() * COL.length)], k2 = Math.random() < 0.4 ? COL[Math.floor(Math.random() * COL.length)] : k, v = (95 + Math.random() * 50) * q, f = G.fx.fire; // the far ones are larger, or nobody would see them
    f.spawn(x, y, z, 0, 0, 0, 0.22, 30 * q, 60 * q, 1, 0.95, 0.85, 1, 0, 0);
    for (let i = 0; i < 96; i++) { const u = Math.random() * 2 - 1, t = Math.random() * 6.283, w = Math.sqrt(1 - u * u), n = i < 30 ? 0.5 : 0.92 + Math.random() * 0.12, m = i < 30 ? k2 : k; f.spawn(x, y, z, Math.cos(t) * w * v * n, u * v * n + 8, Math.sin(t) * w * v * n, 1.8 + Math.random() * 0.9, 21 * q, 11 * q, m[0], m[1], m[2], 0.9, 0.95, 8, -1, 0); } G.audio.explosion(Math.max(900, far), 0.25);
  };
})();
