// Air combat in story mode: enemy aircraft that turn, chase and shoot, and the player's own air-to-air missiles. Point the nose at an enemy, wait for the lock,
// press Space. Aircraft are flown here as points that bank and turn (js/missions.js steer); the enemy's missiles are those of the batteries in
// js/game.js, so flares and hard turns work against them in the same way.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, hyp = Math.hypot, TY = G.Missions.TY, M = G.Missions;
  G.WEAPONS.aam = { name: 'AIM-120 air-to-air missile', short: 'AIM-120', aam: true, radius: 10, power: 1, m: 152, cd: 0.1, len: 3.7, r: 0.09, color: 0xc9ccce };
  const RANGE = 5200, CONE = 0.44, LOCK = 1.3, _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new T.Euler(0, 0, 0, 'YXZ'), _q = new T.Quaternion();
  let g, api, story, foes = [], shots = [], falling = [], want = null, lockT = 0, beep = 0, fill = 0;
  const gy = (x, z) => Math.max(g.world.groundHeight(x, z), G.SEA), aimed = () => { const w = g.currentWeapon(); return !!(w && w.def.aam); };

  const Air = G.Air = {
    init(game, a, st) { g = game; api = a; story = st; }, get foes() { return foes; }, get target() { return lockT >= LOCK ? want : null; },
    clear() { foes.forEach((f) => g.scene.remove(f.m)); shots.forEach((s) => g.scene.remove(s.m)); falling.forEach((f) => g.scene.remove(f.m)); foes = []; shots = []; falling = []; want = null; lockT = 0; },
    // the rack for air combat is added when the first enemy of a flight appears
    arm(n) { let i = g.ammo.findIndex((q) => q.def.aam); if (i < 0) { g.ammo.push({ def: G.WEAPONS.aam, count: n, max: n }); i = g.ammo.length - 1; } g.ammo[i].count = g.ammo[i].max = n; g.weaponIdx = i; g.impact = null; },
    bombs() { const i = g.ammo.findIndex((q) => !q.def.aam && q.count > 0); if (i >= 0) g.weaponIdx = i; },

    // o: id, paint, hp, skill 0..1, name, x, y, z or a bearing and distance from the player
    spawn(o) {
      const f = g.flight, h = f.euler().y; let p; if (o.x !== undefined) p = new V3(o.x, o.y, o.z); else { const a = h + (o.a || 0); p = new V3(f.pos.x - Math.sin(a) * o.d, f.pos.y + (o.up || 0), f.pos.z - Math.cos(a) * o.d); } p.y = Math.max(p.y, gy(p.x, p.z) + 700);
      const v = M.actor(o.id, p, Math.atan2(p.x - f.pos.x, p.z - f.pos.z), 220, { paint: o.paint || null }); Object.assign(v, { hp: o.hp || 1, max: o.hp || 1, skill: o.skill || 0.3, name: o.name || 'BANDIT', alive: true, aim: 0, next: 7 + Math.random() * 6, mode: 'in', modeT: 0, ph: Math.random() * 6, flares: o.flares === undefined ? 2 : o.flares, x: p.x, z: p.z, boss: !!o.boss }); foes.push(v); return v;
    },

    // Space
    fire() {
      const w = g.currentWeapon(), t = Air.target; if (!w || w.count <= 0 || g.flight.onGround) return; g.dropT = 0.55; if (!t) { G.audio.beep(240, 0.12, 0.1, 'square'); api.msg(want ? 'Wait for the lock' : 'Point the nose at an enemy first', ''); return; }
      w.count--; const f = g.flight, m = G.buildMissile(); m.scale.set(0.42, 0.42, 0.5); g.scene.add(m); _a.set(w.count % 2 ? g.spec.span * 0.3 : -g.spec.span * 0.3, -1.2, 0).applyQuaternion(f.q).add(f.pos);
      _b.set(0, 0, -1).applyQuaternion(f.q); shots.push({ m, t: 0, foe: t, pos: _a.clone(), dir: _b.clone(), sp: f.V + 20, min: 1e9, lost: 0 }); t.warned = 0; G.audio.whoosh(); G.fx.shake = Math.max(G.fx.shake, 0.18);
    },

    update(dt) {
      if (!foes.length && !shots.length && !falling.length) { want = null; lockT = 0; return; }
      const f = g.flight; foes.forEach((v) => { if (v.alive) Air.fly(v, dt); });
      // the lock: the enemy nearest to the nose
      const was = want; let bs = 1e9; want = null; _b.set(0, 0, -1).applyQuaternion(f.q);
      if (aimed()) foes.forEach((v) => { if (!v.alive) return; _a.copy(v.pos).sub(f.pos); const d = _a.length(), a = _a.normalize().angleTo(_b), s = a + d / 30000 - (v === was ? 0.06 : 0); if (d < RANGE && a < (v === was ? CONE * 1.35 : CONE) && s < bs) { bs = s; want = v; } });
      if (want !== was) lockT = 0; else if (want) { const k = lockT; lockT += dt; beep -= dt; if (lockT < LOCK ? beep < 0 : k < LOCK) { beep = 0.2; G.audio.beep(lockT < LOCK ? 900 : 1500, lockT < LOCK ? 0.05 : 0.3, 0.05, 'square'); } }
      const r = g.ammo.find((q) => q.def.aam); if (r && r.count <= 0 && foes.some((v) => v.alive)) { fill += dt; if (fill > 6) { fill = 0; r.count = r.max; api.msg('Missiles reloaded', ''); } }
      for (let i = shots.length - 1; i >= 0; i--) if (Air.home(shots[i], dt)) { g.scene.remove(shots[i].m); shots.splice(i, 1); }
      for (let i = falling.length - 1; i >= 0; i--) { // what is left of them comes down in a burning spiral
        const v = falling[i]; v.t += dt; v.vy -= 7 * dt; v.h += v.spin * dt; v.sp *= Math.exp(-0.12 * dt); v.pos.x -= Math.sin(v.h) * v.sp * dt; v.pos.z -= Math.cos(v.h) * v.sp * dt; v.pos.y += v.vy * dt; v.bank += v.roll * dt; _e.set(Math.atan2(v.vy, v.sp), v.h, v.bank, 'YXZ'); v.m.position.copy(v.pos); v.m.quaternion.setFromEuler(_e); G.fx.darkTrail(v.pos.x, v.pos.y, v.pos.z, 3); if (Math.random() < 0.6) G.fx.flame(v.pos.x, v.pos.y, v.pos.z, 4);
        if (v.pos.y < gy(v.pos.x, v.pos.z) + 3 || v.t > 30) { v.pos.y = gy(v.pos.x, v.pos.z) + 2; const wet = g.world.surfaceAt(v.pos.x, v.pos.z) === 'water'; G.fx.explosion(v.pos, 46, g.camera.position, { hull: true }); G.audio.explosion(g.camera.position.distanceTo(v.pos), 1, v.pos, G.audio.kindAt(v.pos)); if (!wet) G.fx.addEmitter({ x: v.pos.x, y: v.pos.y, z: v.pos.z, size: 8, life: 90, fire: 60 }); g.scene.remove(v.m); falling.splice(i, 1); }
      }
    },

    // one enemy for one moment: get behind the player, shoot, break away from what comes at it
    fly(v, dt) {
      const f = g.flight, d = v.pos.distanceTo(f.pos); v.modeT -= dt; v.next -= dt; const inbound = shots.find((s) => s.foe === v && s.pos.distanceTo(v.pos) < 2600);
      _a.copy(f.pos).sub(v.pos).normalize(); _b.set(-Math.sin(v.h), 0, -Math.cos(v.h)); const ang = Math.acos(clamp(_a.x * _b.x + _a.z * _b.z, -1, 1)), turn = 0.095 + 0.09 * v.skill;
      if (inbound && v.mode !== 'break') { v.mode = 'break'; v.modeT = 3.4; v.side = Math.random() < 0.5 ? 1 : -1; if (v.flares > 0 && Math.random() < 0.35 + 0.4 * v.skill) { v.flares--; for (let i = 0; i < 5; i++) G.fx.fire.spawn(v.pos.x, v.pos.y - 2, v.pos.z, (Math.random() - 0.5) * 30, -6, (Math.random() - 0.5) * 30, 2.4, 4, 1.5, 1, 0.9, 0.7, 1, 0.8, 6); if (Math.random() < 0.3 + 0.35 * v.skill) inbound.fooled = true; } }
      else if (v.modeT <= 0) { if (v.mode === 'away') v.mode = 'in'; else if (v.mode === 'break') v.mode = 'in'; else if (d < 650 || v.modeT < -11 - 9 * v.skill) { v.mode = 'away'; v.modeT = 5 + Math.random() * 2.5; v.side = Math.random() < 0.5 ? 1 : -1; } }
      let tx, tz, ty = f.pos.y + Math.sin(story.T * 0.3 + v.ph) * 260, sp = clamp(f.V + (d - 1600) * 0.03, 170, 225 + 40 * v.skill), w = turn;
      if (v.mode === 'break') { tx = v.pos.x - Math.sin(v.h + v.side * 1.5) * 900; tz = v.pos.z - Math.cos(v.h + v.side * 1.5) * 900; ty = v.pos.y + (v.side > 0 ? 260 : -260); w = turn * 1.35; sp = 250; }
      else if (v.mode === 'away') { tx = v.pos.x - Math.sin(v.h + v.side * 0.35) * 2000; tz = v.pos.z - Math.cos(v.h + v.side * 0.35) * 2000; sp = 255; }
      else { _c.set(0, 0, 1).applyQuaternion(f.q); tx = f.pos.x + _c.x * 380; tz = f.pos.z + _c.z * 380; } // his tail
      const low = Math.max(ground(v) + 320, 300); ty = clamp(ty, low, Math.max(low + 400, 4300)); M.steer(v, dt, tx, tz, ty, sp, w, 75); if (v.pos.y < low - 200) v.pos.y += (low - 200 - v.pos.y) * Math.min(1, dt * 2); v.x = v.pos.x; v.z = v.pos.z; v.y = v.pos.y;
      const ab = v.sp > 235; (v.m.userData.flames || []).forEach((q) => { q.visible = ab; q.scale.set(1, 1, 1); }); if (Math.abs(v.w) > 0.13) (v.m.userData.tips || []).forEach((q) => { _c.set(q[0], q[1], q[2]).applyQuaternion(v.m.quaternion).add(v.pos); G.fx.trail(_c.x, _c.y, _c.z, 0.8, 0.3, 1.5); });
      if (v.hp < v.max) { _c.set(0, 0, v.spec.length * 0.4).applyQuaternion(v.m.quaternion).add(v.pos); G.fx.darkTrail(_c.x, _c.y, _c.z, 1.2 + 1.3 * (1 - v.hp / v.max)); }
      // his shot: the player has to have been in front of him for a while
      if (ang < 0.5 && d < 4800 && d > 500) v.aim += dt; else v.aim = Math.max(0, v.aim - dt); if (v.aim > 0.6) g.locked = true;
      if (v.aim > 3.2 - 1.2 * v.skill && v.next < 0 && g.missiles.length < (v.boss ? 2 : 1) && g.samGrace < 0) { v.aim = 0; v.next = 22 - 8 * v.skill + Math.random() * 8; Air.shoot(v); }
      if (d < 20) { Air.kill(v); f.crash('Collision with an enemy aircraft'); }
    },
    shoot(v) { const m = G.buildMissile(); m.scale.setScalar(0.5); g.scene.add(m); _a.copy(g.flight.pos).sub(v.pos).normalize(); g.missiles.push({ mesh: m, pos: v.pos.clone().addScaledVector(_a, 12), dir: _a.clone(), speed: 330, t: 1.2, dist: 1e9, minDist: 1e9, away: 0, decoy: null, pop: 1, y0: 0 }); api.msg('Missile from ' + v.name.toLowerCase().replace(/^./, (c) => c.toUpperCase()), 'bad'); G.audio.whoosh(v.pos); },

    // one of the player's missiles on its way. true: it is over
    home(s, dt) {
      const v = s.foe; s.t += dt; s.sp = s.t < 3 ? Math.min(820, s.sp + 330 * dt) : s.sp - (18 + s.sp * 0.02) * dt;
      if (v.alive && !s.fooled) { const d = s.pos.distanceTo(v.pos), t = Math.min(4, d / Math.max(200, s.sp)); _a.set(-Math.sin(v.h) * v.sp * t, v.vy * t, -Math.cos(v.h) * v.sp * t).add(v.pos).sub(s.pos).normalize(); const a = s.dir.angleTo(_a), k = (s.t < 0.35 ? 0.3 : 340 / Math.max(260, s.sp)) * dt; if (a > 1e-4) s.dir.lerp(_a, Math.min(1, k / a)).normalize(); if (d < s.min) { s.min = d; s.lost = 0; } else s.lost += dt; if (d < Math.max(16, s.sp * dt * 0.7)) { Air.hit(v, s.pos); return true; } }
      else s.lost += dt;
      s.pos.addScaledVector(s.dir, s.sp * dt); s.m.position.copy(s.pos); _b.copy(s.pos).add(s.dir); s.m.lookAt(_b); s.m.rotateY(Math.PI); if (s.t < 4) { _c.copy(s.dir).multiplyScalar(-3).add(s.pos); G.fx.trail(_c.x, _c.y, _c.z, 1.6, 0.5, 3.4); G.fx.flame(_c.x, _c.y, _c.z, 1.8); }
      if (s.lost > 1.6 || s.t > 13 || s.pos.y < gy(s.pos.x, s.pos.z)) { G.fx.explosion(s.pos, 14, g.camera.position, { air: true }); if (v.alive && story.cur) api.msg(s.fooled ? 'Flares. Your missile missed' : 'Missed', ''); return true; } return false;
    },
    hit(v, p) { v.hp--; G.fx.explosion(p, 24, g.camera.position, { air: true }); G.audio.explosion(g.camera.position.distanceTo(p), 0.7, p); if (v.onHit) v.onHit(v); if (v.hp <= 0) Air.kill(v); else { v.mode = 'break'; v.modeT = 4; v.side = -(v.side || 1); v.flares = Math.max(v.flares, 1); api.msg('Hit', 'big'); } },
    kill(v) { if (!v.alive) return; v.alive = false; const i = foes.indexOf(v); if (i >= 0) foes.splice(i, 1); if (want === v) { want = null; lockT = 0; } Object.assign(v, { t: 0, vy: v.vy || 0, spin: (Math.random() - 0.5) * 0.9, roll: (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 2) }); if (v.keep) { v.onKill(v); return; } falling.push(v); api.msg(v.name === 'DRONE' ? 'Drone destroyed' : 'Enemy aircraft down', 'big'); api.earn(60000, 'Air victory'); },

    // the box round the enemy, the ring that closes while the missile looks, and the way to the nearest one. In both views: nobody can fight what they cannot find
    hud(x) {
      if (!foes.length) return; const W = g.W, H = g.H, cam = g.camera, f = g.flight; let near = null, nd = 1e12; x.textAlign = 'center'; x.font = '12px Consolas, monospace';
      foes.forEach((v) => { const d = v.pos.distanceTo(f.pos); if (d < nd) { nd = d; near = v; } _a.copy(v.pos).applyMatrix4(cam.matrixWorldInverse); if (_a.z > -1) return; _a.applyMatrix4(cam.projectionMatrix); const px = (_a.x * 0.5 + 0.5) * W, py = (-_a.y * 0.5 + 0.5) * H; if (px < 20 || px > W - 20 || py < 20 || py > H - 20) return; v.seen = g.time;
        const on = v === want, lk = on && lockT >= LOCK, s = 14, c = lk ? '#ff4b3a' : on ? '#ffc341' : '#ff9a8a'; x.strokeStyle = x.fillStyle = c; x.lineWidth = lk ? 2.4 : 1.4; x.strokeRect(px - s, py - s, s * 2, s * 2); x.fillText(v.name + ' ' + (d / 1000).toFixed(1) + ' km', px, py + s + 13); if (v.max > 1) { x.fillRect(px - s, py - s - 8, s * 2 * v.hp / v.max, 3); }
        if (on) { const r = lk ? 22 : 22 + 46 * (1 - lockT / LOCK); x.beginPath(); x.arc(px, py, r, 0, 6.283); x.stroke(); if (lk && g.ammoCount() > 0) { x.font = 'bold 18px Consolas, monospace'; if (performance.now() % 400 < 270) x.fillText('LOCK · SPACE', px, py - 34); x.font = '12px Consolas, monospace'; } } });
      if (near && near.seen !== g.time) { _a.copy(near.pos).applyMatrix4(cam.matrixWorldInverse); const a = Math.atan2(-_a.y, _a.x), r = Math.min(W, H) * 0.34, px = W / 2 + Math.cos(a) * r, py = H / 2 + Math.sin(a) * r; x.strokeStyle = x.fillStyle = '#ff9a8a'; x.lineWidth = 2.4; x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(-10, -9); x.lineTo(8, 0); x.lineTo(-10, 9); x.stroke(); x.restore(); x.fillText(near.name + ' ' + (nd / 1000).toFixed(1) + ' km', px, py + 24); }
    },
    // red points on the map (js/hud.js)
    dots(dot) { foes.forEach((v) => dot(v.pos.x, v.pos.z, '#ff5a3a', 3)); }
  };
  const ground = (v) => { let y = gy(v.pos.x, v.pos.z); for (let d = 400; d <= 2400; d += 400) y = Math.max(y, gy(v.pos.x - Math.sin(v.h) * d, v.pos.z - Math.cos(v.h) * d)); return y; };

  // the step: waves of enemy aircraft. A wave is a list for spawn()
  TY.hunt = {
    start(S, s) { Air.arm(s.missiles || 6); S.wave = 0; S.down = 0; S.total = s.waves.reduce((n, w) => n + w.length, 0); this.wave(S, s); g.landNav = null; S.mark = null; },
    wave(S, s) { const w = s.waves[S.wave++]; if (!w) return false; w.forEach((o) => { const v = Air.spawn(o); if (o.boss) { S.boss = v; v.keep = true; v.onHit = () => { if (v.hp > 0) G.Story.mid(); G.Story.show(); }; v.onKill = () => { S.fell = v; }; } }); g.samGrace = Math.max(g.samGrace, 5); return true; },
    tick(S, s) {
      if (S.fell) { const v = S.fell; S.fell = null; S.boss = null; Air.clear(); const o = { pos: v.pos.toArray(), h: v.h }; G.Story.film(s.fall(o), () => { G.Story.next(); }); g.scene.remove(v.m); return 'film'; }
      const d = S.total - s.waves.slice(S.wave).reduce((n, w) => n + w.length, 0) - Air.foes.length; if (d !== S.down) { S.down = d; if (!S.boss) G.Story.mid(); G.Story.show(); }
      if (Air.foes.length) return false; if (this.wave(S, s)) { api.msg('More of them', 'bad'); G.Story.show(); return false; } return !s.fall;
    },
    stop() { Air.clear(); Air.bombs(); },
    label: (S) => (S.boss ? ' ' + Math.round(S.boss.hp / S.boss.max * 100) + '% left' : ' ' + S.down + ' / ' + S.total)
  };
})();
