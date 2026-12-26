// Free flight: the box with the side quests that are still open, and short jobs offered in the air. A job is taken with Enter and
// ignored by flying on. Nothing here runs in the other modes. Marks go through Story.hud, photographs through Story.afterRender.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, hyp = Math.hypot, pick = (a) => a[Math.floor(Math.random() * a.length)];
  let g, api, J = null, next = 0, t2 = 0, last = '', html = '', shown = false;
  const _a = new V3();

  // ---------- things to look for on the ground or at sea
  const std = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7, side: T.DoubleSide });
  function boat() {
    const o = new T.Group(), sh = new T.Shape(); sh.moveTo(-1.9, -5); sh.lineTo(1.9, -5); sh.lineTo(2.1, 1); sh.quadraticCurveTo(1.7, 4.6, 0, 7); sh.quadraticCurveTo(-1.7, 4.6, -2.1, 1); sh.closePath();
    const hull = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: false }), std(0xf0ede4)); hull.rotation.x = Math.PI / 2; hull.position.y = 1.2; o.add(hull);
    const box = (w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), std(c)); m.position.set(x, y, z); o.add(m); }; box(2.6, 2, 3, 0xffffff, 0, 2.2, -0.6); box(2.7, 0.7, 2.2, 0x22303c, 0, 2.6, -0.1); box(3, 0.2, 3.6, 0xd8641e, 0, 3.3, -0.6); box(3.9, 0.25, 11, 0xd8641e, 0, 0.95, -0.4);
    o.scale.setScalar(1.7); return o;
  }
  function parachute() {
    const o = new T.Group(), c = new T.Mesh(new T.SphereGeometry(7, 20, 6, 0, 6.283, 0, 1.3), std(0xe8641e)); c.scale.set(1, 0.28, 1); c.position.set(6, -0.4, 3); o.add(c);
    const man = new T.Mesh(new T.CapsuleGeometry(0.32, 1.1, 4, 8), std(0x4b5a3c)); man.position.y = 0.9; o.add(man); const h = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), std(0xd9dde0)); h.position.y = 1.9; o.add(h); return o;
  }
  // coloured signal smoke, drifting up from a spot
  function signal(p, dt, rgb) { const n = dt * 14; for (let i = 0; i < n || Math.random() < n % 1; i++) { G.fx.smoke.spawn(p.x + Math.random() * 2, p.y + 2, p.z + Math.random() * 2, 1.5 + Math.random() * 2, 9 + Math.random() * 4, Math.random() * 2, 10, 4, 26, rgb[0], rgb[1], rgb[2], 0.7, 0.08, -0.2); if (i > 4) break; } }

  // ---------- the jobs. make() returns null when there is no good place for it now
  const km = (d) => (d / 1000).toFixed(d < 10000 ? 1 : 0) + ' km', dist = (x, z) => hyp(x - g.flight.pos.x, z - g.flight.pos.z);
  const near = (list, a, b) => list.map((q) => [q, dist(q.x, q.z)]).filter((q) => q[1] > a && q[1] < b);
  const KINDS = {
    deliver() {
      const L = near(G.AIRPORTS, 9000, 42000); if (!L.length) return null; const [ap, d] = pick(L), what = pick(g.spec.civil ? ['a football team', 'forty tourists', 'relief supplies', 'the mail'] : ['urgent medicine', 'a donor heart', 'a spare radio', 'secret papers']);
      return { name: 'Delivery', text: `Take ${what} to ${ap.name}.`, doing: `Land at ${ap.name} and stop`, x: ap.x, z: ap.z, label: 'DELIVERY', pay: 30000 + d * 1.5, time: d / 110 + 260,
        tick() { const f = g.flight, dd = dist(ap.x, ap.z), nav = dd < 9000; if (nav !== !!g.landNav) g.landNav = nav ? { phase: 'rtb', rtb: ap } : null; return f.onGround && f.V < 3 && Math.abs(f.pos.x - ap.x) < 700 && Math.abs(f.pos.z - ap.z) < 1950; }, end() { g.landNav = null; } };
    },
    photo() {
      const L = near(g.world.buildings.filter((b) => b.landmark && b.alive && b.name && !b.airport), 4000, 34000); if (!L.length) return null; const [b, d] = pick(L);
      return { name: 'Photograph', text: `A magazine wants a picture: ${b.name}.`, doing: `Fly close and low past it: ${b.name}`, x: b.x, z: b.z, y: b.top, label: 'CAMERA', pay: 32000 + d, time: d / 110 + 170,
        tick() { if (!b.alive) return null; const f = g.flight; if (dist(b.x, b.z) < 620 && f.pos.y < b.top + 650) { Jobs.shoot = b.name.toUpperCase(); return true; } return false; } };
    },
    boat() {
      const p = g.flight.pos, w = g.world, sea = (x, z) => [[0, 0], [900, 0], [-900, 0], [0, 900], [0, -900]].every((q) => w.rawHeight(x + q[0], z + q[1]) < G.SEA - 3); let at = null;
      for (let i = 0; i < 70 && !at; i++) { const a = Math.random() * 6.283, d = 7000 + Math.random() * 21000, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (hyp(x - G.CARRIER.x, z - G.CARRIER.z) > 2500 && sea(x, z)) at = [x, z]; } if (!at) return null;
      const a = Math.random() * 6.283, off = 500 + Math.random() * 1300, q = new V3(at[0], G.SEA + 0.4, at[1]), cx = q.x + Math.cos(a) * off, cz = q.z + Math.sin(a) * off, d = dist(cx, cz); let m = null;
      return { name: 'Lost boat', text: 'A fishing boat has not come home. Help to find it.', doing: 'Look for orange smoke on the sea, then fly low over the boat', x: cx, z: cz, label: 'SEARCH HERE', pay: 45000 + d, time: d / 110 + 260,
        start() { m = boat(); m.rotation.y = a; m.position.copy(q); g.scene.add(m); },
        tick(dt) { const dd = dist(q.x, q.z), t = g.time; m.position.y = q.y + Math.sin(t * 0.9) * 0.35; m.rotation.z = Math.sin(t * 1.1) * 0.07; if (dd < 12000) signal(q, dt, [1, 0.42, 0.08]); return dd < 480 && g.flight.pos.y < 480; }, end() { const o = m; if (o) setTimeout(() => { g.scene.remove(o); o.traverse((k) => { if (k.geometry) { k.geometry.dispose(); k.material.dispose(); } }); }, J && J.won ? 30000 : 0); } };
    },
    join() {
      if (g.spec.civil) return null; const L = g.traffic.filter((t) => t.kind === 'circle' && t.spec.civil && t.alt > 700 && t.alt < 6500 && t.model.visible).map((t) => [t, dist(t.model.position.x, t.model.position.z)]).filter((q) => q[1] > 3000 && q[1] < 30000); if (!L.length) return null; const [t, d] = pick(L), p = t.model.position;
      return { name: 'Silent airliner', text: 'An airliner does not answer its radio. Fly beside it so its crew can see you.', doing: 'Stay within 400 m of the airliner', get x() { return p.x; }, get z() { return p.z; }, get y() { return p.y; }, label: 'AIRLINER', pay: 45000 + d, time: d / 90 + 240, need: 12, n: 0,
        tick(dt) { if (t.alt < 0) return null; if (p.distanceTo(g.flight.pos) < 400) this.n += dt; return this.n >= this.need; } };
    },
    show() {
      const L = near(G.AIRPORTS, 5000, 36000); if (!L.length) return null; const [ap, d] = pick(L), v = g.spec.civil ? 95 : 135;
      return { name: 'Air show', text: `The crowd at ${ap.name} is waiting for a low pass.`, doing: `Fly along the runway below ${G.units.metric ? '75 m' : '250 ft'}, faster than ${Math.round(G.units.spd(v) / 10) * 10} ${G.units.spdU}`, x: ap.x, z: ap.z, label: 'AIR SHOW', pay: 38000 + d, time: d / 110 + 200,
        tick() { const f = g.flight; return !f.onGround && f.agl < 76 && f.V > v && Math.abs(f.pos.x - ap.x) < 70 && Math.abs(f.pos.z - ap.z) < 1700; } };
    }
  };

  const Jobs = G.Jobs = {
    mark: null, shoot: null, get cur() { return J; }, KINDS, boat, parachute, signal,
    init(game, a) { g = game; api = a; },
    offer(kind) {
      const L = kind ? [kind] : Object.keys(KINDS).filter((k) => k !== last).sort(() => Math.random() - 0.5); let q = null; for (let i = 0; i < L.length && !q; i++) { q = KINDS[L[i]](); if (q) last = L[i]; } if (!q) { next = g.time + 30; return; }
      q.pay = Math.round(q.pay / 1000) * 1000; q.on = false; q.t = 25; J = q; G.audio.beep(740, 0.12, 0.09, 'triangle'); setTimeout(() => G.audio.beep(990, 0.18, 0.09, 'triangle'), 130); this.draw(true);
    },
    // Enter: true when it took a job
    accept() { if (!J || J.on || g.state !== 'fly' || g.mode !== 'free') return false; J.on = true; J.t = J.time; if (J.start) J.start(); G.audio.beep(1175, 0.16, 0.1, 'triangle'); this.draw(true); return true; },
    close(won, text) { if (!J) return; const q = J; q.won = won; if (q.on && q.end) q.end(); J = null; this.mark = null; next = g.time + (won ? 40 : 75); if (won) api.earn(q.pay, q.name + ' done'); else if (text) api.msg(text, 'bad'); this.draw(true); },
    // a new flight, or the end of one
    stop() { if (J) { const q = J; if (q.on && q.end) q.end(); J = null; } this.mark = null; this.shoot = null; next = 0; html = ''; shown = false; },
    hide() { if (shown) { shown = false; html = ''; api.box(null); } },
    update(dt) {
      const f = g.flight; if (g.mode !== 'free' || g.spec.rocket || g.spec.carry || g.spec.space) return; if (g.state !== 'fly') { this.hide(); return; }
      if (!J) { if (f.onGround || f.agl < 120 || g.missiles.length) next = Math.max(next, g.time + 9); else if (g.time > next) this.offer(); }
      else {
        if (J.on || !g.missiles.length) J.t -= dt; const q = J; if (!q.on) { if (q.t <= 0 || (f.onGround && f.V < 20)) this.close(false); }
        else { const r = q.tick(dt); if (r) this.close(true); else if (r === null) this.close(false, q.name + ': no longer possible'); else if (q.t <= 0) this.close(false, q.name + ': out of time'); else this.mark = g.landNav ? null : { x: q.x, y: Math.max(q.y || 0, g.world.groundHeight(q.x, q.z)) + 40, z: q.z, n: q.label, c: '#ffc341' }; }
      }
      if ((t2 -= dt) <= 0) { t2 = 0.25; this.draw(); }
    },
    draw() {
      if (g.state !== 'fly' || g.mode !== 'free' || g.spec.rocket || g.spec.carry || g.spec.space) return; const f = g.flight, L = [], mm = (t) => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
      if (J) {
        L.push((J.on ? '' : 'NEW JOB · ') + J.name.toUpperCase());
        const d = dist(J.x, J.z), b = Math.atan2(J.x - f.pos.x, -(J.z - f.pos.z)) + f.euler().y, way = '↑↗→↘↓↙←↖'[((Math.round(b / 0.7854) % 8) + 8) % 8];
        if (J.on) { L.push('<span class="now">' + J.doing + '</span>', way + ' ' + km(d) + ' · <span class="' + (J.t < 30 ? 'late' : 'tm') + '">' + mm(J.t) + '</span> · ' + G.money(J.pay)); if (J.need) L.push('<div class="meter"><i style="width:' + Math.round(clamp(J.n / J.need, 0, 1) * 100) + '%"></i></div>'); }
        else L.push('<span class="now">' + J.text + '</span>', way + ' ' + km(d) + ' · ' + G.money(J.pay), '<kbd>Enter</kbd> takes it. Fly on to ignore it.');
      } else {
        const s = g.spec, all = G.Story.quests(), open = all.filter((q) => !q.done && !(q.id === 'space' || (q.id === 'carrier' && s.span > 22) || (q.id === 'subs' && !s.weapons.length) || (q.id === 'boom' && s.machLimit < 1.02) || (q.id === 'high' && s.ceiling < 14000)));
        L.push('SIDE QUESTS ' + all.filter((q) => q.done).length + ' / ' + all.length); open.sort((a, b2) => b2.n / b2.need - a.n / a.need).slice(0, innerHeight < 700 ? 2 : 3).forEach((q) => L.push('<span class="now">' + q.name + '</span>' + (q.need > 1 ? ' <span class="tm">' + Math.floor(q.n) + ' / ' + q.need + '</span>' : '') + '<br><span class="dim">' + q.note + '</span>'));
      }
      const h = L.join('|'); if (h !== html) { html = h; shown = true; api.box(L); }
    }
  };
})();
