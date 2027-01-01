// What the world sounds like, on top of the engine and the blasts of js/audio.js:
//  - after a strike: water thrown up and falling back, stones rolling down a mountain, sand sifting out of the air, clods of earth coming down
//  - flying low: the ground throws the aircraft's own sound back (the closer, the quicker the echo), the air rushes over the land, swells, trees and houses go by
//  - combat: missiles passing with a crack, guns on the ground and on ships, shell bursts and splinters on the skin, hits, metal groaning in sinking ships
//  - the aircraft: the afterburner lighting, the frame creaking and the pilot's breathing under g, a fire on board
//  - standing outside: surf and gulls on the shore, birds by day, crickets by night, traffic in town, rain, fires, sirens after an air raid, ships' horns
// Places are given as {x, y, z}; a sound from there comes late, from its own side, and duller the farther off it is.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smooth = G.smoothstep, rnd = Math.random, hyp = Math.hypot, _r = new T.Vector3(), _v = new T.Vector3();
  const cam = () => G.game && G.game.camera, pick = (a) => a[Math.floor(rnd() * a.length)];
  const forest = (w, x, z) => { const home = Math.max(Math.abs(x), Math.abs(z)) < 96000, L = G.Lands, n = home ? w.coverN : L.coverN, c = home ? w.cover : L.cover, u = home ? (x + 96000) / 192000 : (x + L.FH) / L.FS, v = home ? (z + 96000) / 192000 : (z + L.FH) / L.FS; if (!c) return 0; return (c[(clamp(v * n | 0, 0, n - 1) * n + clamp(u * n | 0, 0, n - 1)) * 4] || 0) / 255; };

  const more = {
    // how far off a place is, and on which side: -1 left, 1 right
    where(p) { const c = cam(); _v.set(p.x - c.position.x, p.y - c.position.y, p.z - c.position.z); const d = _v.length() || 1; return { d, pan: _v.dot(_r.set(1, 0, 0).applyQuaternion(c.quaternion)) / d * Math.min(1, d / 30) }; },
    side(pan) { const c = this.ctx; if (!pan || !c.createStereoPanner) return this.ext; const s = c.createStereoPanner(); s.pan.value = clamp(pan, -1, 1) * 0.8; s.connect(this.ext); return s; },
    // what a strike hits: the ground there, or nothing in particular when it goes off in the air
    kindAt(p, R) { const w = G.game.world; if (p.y > Math.max(w.groundHeight(p.x, p.z), G.SEA) + (R || 20) * 0.35 + 3) return 'air'; return G.groundKind(w, p.x, p.z).kind; },

    // noise that swells and goes: something rushing past, spray, a gust
    swell(t, up, down, type, f0, f1, gain, dest, buf, q) {
      const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf || this.turb; s.loop = true; f.type = type; f.Q.value = q || 0.6; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + up + down);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), t + up); g.gain.exponentialRampToValueAtTime(0.0001, t + up + down); s.connect(f); f.connect(g); g.connect(dest || this.ext); s.start(t, rnd() * 2); s.stop(t + up + down + 0.05);
    },

    // what follows the blast. t: when the blast is heard, vol and cut: as loud and as bright as it was, scale: 1 for an ordinary bomb
    aftermath(kind, t, vol, cut, scale, dest) {
      const R = this.rec, rs = Math.sqrt(scale), v = Math.min(vol, 1.4); if (v < 0.03 || this.voices > 30) return;
      if (kind === 'water') { // up it goes, hangs, and comes down as a curtain: the same times as the column of js/impact.js
        const V = Math.sqrt(19.6 * (24 + 57 * scale)), T1 = V / 6.4, top = Math.min(cut, 6500); this.swell(t + 0.03, 0.35 * rs + 0.05, T1 * 0.55, 'bandpass', 500, Math.min(top, 2400), v * 0.5, dest, this.white, 0.5);
        const n = scale < 0.25 ? 1 : scale < 0.6 ? 2 : 4; for (let i = 0; i < n; i++) this._play(i % 2 ? R.wave2 : R.splash, t + T1 * (0.55 + 0.5 * (i + rnd() * 0.6) / n), v * (0.85 - 0.1 * i), (0.78 - 0.2 * Math.min(1, rs)) * (0.9 + rnd() * 0.25), top, 0.05, dest);
        this.swell(t + T1 * 0.55, T1 * 0.3, T1 * 0.9 + 1, 'bandpass', Math.min(top, 2600), 900, v * 0.34, dest, this.white, 0.4);
      } else if (kind === 'rock') {
        if (cut > 2500) this.swell(t, 0.003, 0.12, 'highpass', 1800, 900, v * 0.8, dest, this.white); this._play(R.thunder, t + 0.5, v * 0.5, 0.9, cut * 0.5 + 200, 0.9, dest);
        for (let i = 0, n = Math.round(4 + 4 * rs), d = 0.5; i < n; i++) { d += 0.12 + rnd() * 0.55; this._play(rnd() < 0.5 ? R.rock1 : R.rock2, t + d, v * (1.7 - 1.1 * i / n) * (0.5 + rnd() * 0.5), 0.5 + rnd() * 0.6, cut, 0.25, dest); }
        this.swell(t + 0.4, 0.5, 2.6 * rs, 'bandpass', 900, 350, v * 0.6, dest);
      } else if (kind === 'sand') { this.swell(t + 0.25, 0.5, 3.4 * rs, 'bandpass', Math.min(cut, 3800), 1900, v * 0.3, dest, this.white, 0.5); this.swell(t + 0.1, 0.3, 1.5 * rs, 'lowpass', 700, 200, v * 0.7, dest); }
      else if (kind === 'soil') { const t1 = 1.1 * rs; for (let i = 0; i < 12; i++) this._burst(t + t1 * (0.5 + rnd() * 1.8), 0.05 + rnd() * 0.08, Math.min(cut, 260 + rnd() * 500), v * (0.4 + rnd() * 0.6), this.brown, 0.8, dest); this.swell(t + 0.5, 0.5, 1.6 * rs, 'bandpass', 1300, 600, v * 0.32, dest); }
    },

    // ---------- guns. size: 0.3 a machine gun, 1 an anti-aircraft gun, 3 a ship's main gun
    gun(p, size, at) {
      if (!this.ctx) return; const w = this.where(p), vol = clamp(size * 130 / (w.d + 90), 0, 1.3); if (vol < 0.015) return; const t = this.ctx.currentTime + w.d / 343 + (at || 0), far = clamp(w.d / 4000, 0, 1), cut = 12000 * Math.pow(1 - far * 0.9, 2) + 200, o = this.side(w.pan);
      this._play(this.rec.gun, t, vol * 1.3, (size > 2 ? 0.42 : size > 0.6 ? 0.68 : 1) * (0.95 + rnd() * 0.1), cut, 0.35, o); if (size > 0.6) this._play(pick(this.booms), t, vol * (size > 2 ? 0.9 : 0.35), size > 2 ? 1.1 : 1.9, cut * 0.6, 0.5, o);
    },
    // a shell bursting in the air; very close, its splinters reach the skin
    flak(p, near) {
      if (!this.ctx) return; const w = this.where(p); this.explosion(w.d, 0.3, p); if (w.d > 320) return; const t = this.ctx.currentTime + w.d / 343, k = 1 - w.d / 320, o = this.side(w.pan); this.swell(t, 0.002, 0.16, 'bandpass', 3200, 900, 1.1 * k, o, this.white);
      if (near < 110) for (let i = 0, n = 3 + Math.floor(rnd() * 5 * (1 - near / 110)); i < n; i++) this._play(this.rec.plate, t + 0.05 + rnd() * 0.35, 0.16 + rnd() * 0.16, 2 + rnd() * 1.6, 9000, 0, this.master);
    },
    // the aircraft is struck: dmg in points of 100
    struck(dmg) { if (!this.ctx) return; const t = this.ctx.currentTime, k = clamp(0.35 + dmg / 60, 0.4, 1.3), R = this.rec; this._play(R.plate, t, k, 0.7, 9000, 0, this.master); this._play(R.clang, t + 0.02, k * 0.45, 0.55 + rnd() * 0.15, 6000, 0, this.master); this._burst(t, 0.5, 260, k); if (dmg > 25) { this._play(R.crash, t + 0.05, k * 0.6, 0.8, 7000, 0, this.master); this.creak(0.4, 0.5); } },
    // metal bending: a low moan that slides in pitch
    creak(after, gain, dest, low) { const b = this.rec.groan, c = this.ctx; if (!b || this.voices > 40) return; const t = c.currentTime + after, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), r = (low || 1) * (0.26 + rnd() * 0.16), L = 0.5 + rnd() * (low ? 2.6 : 0.8); s.buffer = b; s.playbackRate.setValueAtTime(r, t); s.playbackRate.linearRampToValueAtTime(r * (0.75 + rnd() * 0.55), t + L); f.type = 'lowpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + L * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + L); s.connect(f); f.connect(g); g.connect(dest || this.master); this.voices++; s.onended = () => { this.voices--; }; s.start(t, rnd() * 1.2); s.stop(t + L + 0.05); },

    // ---------- ships
    horn(p, L) { const b = this.rec.horn, c = this.ctx; if (!b) return; const w = this.where(p), vol = clamp(620 / (w.d + 260), 0, 1.6), t = c.currentTime + w.d / 343, r = L > 180 ? 0.27 : L > 60 ? 0.36 : 0.6, D = Math.min(b.duration / r - 0.2, L > 60 ? 4.6 : 1.5), s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), e = c.createGain(); s.buffer = b; s.playbackRate.value = r; f.type = 'lowpass'; f.frequency.value = clamp(4200 - w.d, 500, 4200);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.25); g.gain.setValueAtTime(vol, t + D - 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + D); s.connect(f); f.connect(g); g.connect(this.side(w.pan)); e.gain.value = 0.5; g.connect(e); e.connect(this.echo); s.start(t, 0.15); s.stop(t + D + 0.05); },
    // a ship going down: plates giving way, air boiling up
    sinking(p, L) { if (!this.ctx) return; const w = this.where(p), v = clamp(260 / (w.d + 160), 0, 1) * clamp(L / 90, 0.4, 1.2); if (v < 0.05) return; const o = this.side(w.pan), a = w.d / 343; if (rnd() < 0.55) this.creak(a, v * 0.7, o, L > 60 ? 0.5 : 0.8); else this._play(this.rec.bubbles, this.ctx.currentTime + a, v * 0.9, 0.4 + rnd() * 0.25, 2600, 0.1, o); if (rnd() < 0.3) this._play(this.rec.clang, this.ctx.currentTime + a + rnd(), v * 0.5, 0.3 + rnd() * 0.15, 3000, 0.6, o); },

    // ---------- on deck: steam behind the shuttle, and the wire running out
    catapult() { if (!this.ctx) return; const t = this.ctx.currentTime; this._burst(t, 0.25, 420, 0.9); this._play(this.rec.clang, t, 0.4, 0.45, 5000, 0.2); this.swell(t + 0.05, 0.5, 2.3, 'highpass', 2600, 1500, 0.2, this.ext, this.white); this.swell(t, 0.7, 1.9, 'bandpass', 180, 900, 0.5); this._play(this.rec.thump, t + 2.2, 0.9, 0.6, 3000, 0.2); },
    wire() { if (!this.ctx) return; const t = this.ctx.currentTime; this._play(this.rec.thump, t, 1.1, 0.7, 5000, 0.1); this._play(this.rec.clang, t + 0.02, 0.5, 0.8, 9000, 0.2); this._play(this.rec.squeal, t + 0.08, 0.5, 0.62, 5000, 0.1); this._burst(t, 0.9, 200, 0.7, this.brown, 0.8, this.ext); },
    click() { if (this.ctx) this._play(this.rec.switch, this.ctx.currentTime, 0.16, 1.1 + rnd() * 0.15, 9000, 0, this.master); },
    // a shoe on the ground. on: 'paved', 'sand', or anything else for grass and earth
    step(k, on) { if (!this.ctx) return; const t = this.ctx.currentTime, R = this.rec, b = on === 'paved' ? pick([R.stone1, R.stone2]) : on === 'sand' ? pick([R.sand1, R.sand2]) : pick([R.grass1, R.grass2]); if (!this._play(b, t, 0.3 * k, 0.9 + rnd() * 0.2, 9000, 0, this.ext)) this._burst(t, 0.07, 420 + rnd() * 160, 0.1 * k); },
    // the town has been bombed: a few seconds later sirens are on their way
    raid(p) { if (!this.raidAt || this.ctx && this.ctx.currentTime > this.raidAt.end) this.raidAt = this.ctx && { x: p.x, y: p.y, z: p.z, t: this.ctx.currentTime + 7 + rnd() * 5, end: this.ctx.currentTime + 75 }; },

    // ---------- the sounds that go on, made the first time the game asks for them
    _scape() {
      const c = this.ctx, ch = (buf, type, f, q, dest, rate) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate || 1; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(dest || this.ext); s.start(0, rnd() * buf.duration); return { s, f: b, g }; }, pan = () => { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); p.connect(this.ext); return p; };
      const S = this.sc = { t: 0, slow: 0, kind: '', wood: 0, cl: 1e9, ab: 1, nz: 1, next: {}, loops: {}, sea: 1e9, town: 0, day: 1 };
      S.rush = ch(this.turb, 'bandpass', 420, 0.5); S.grit = ch(this.white, 'bandpass', 3600, 0.5); S.mp = pan(); S.rocket = ch(this.turb, 'lowpass', 2600, 0.4, S.mp, 0.9); S.tear = ch(this.crackle, 'highpass', 200, 0.4, S.mp); S.sp = pan(); S.ship = ch(this.brown, 'lowpass', 120, 0.9, S.sp); S.wash = ch(this.turb, 'bandpass', 900, 0.4, S.sp); S.throb = c.createOscillator(); S.throb.frequency.value = 3.2; const tg = S.tg = c.createGain(); tg.gain.value = 0; S.throb.connect(tg); tg.connect(S.ship.g.gain); S.throb.start();
      S.air = ch(this.turb, 'bandpass', 380, 0.5); S.fp = pan(); S.vp = pan();
      // the aircraft's own sound thrown back by the ground under it
      const d = S.echo = c.createDelay(1), lp = c.createBiquadFilter(), g = S.echoG = c.createGain(); d.delayTime.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 2400; g.gain.value = 0; this.engBus.connect(d); d.connect(lp); lp.connect(g); g.connect(this.ext);
      this.loaded.then(() => { const R = this.rec, L = (n, dest, rate) => { if (!R[n]) return; const o = S.loops[n] = ch(G.seamless(c, R[n], Math.min(1.2, R[n].duration * 0.25)), 'lowpass', 16000, 0.3, dest, rate); return o; }; L('birds'); L('crickets'); L('city'); L('rain'); L('fire', S.fp); L('siren', S.vp); if (S.loops.siren) S.loops.siren.f.frequency.value = 1800; });
      return S;
    },
    hushScape(t) { const S = this.sc; if (!S) return; [S.rush, S.grit, S.rocket, S.tear, S.ship, S.wash, S.air].concat(Object.values(S.loops)).map((q) => q.g).concat(S.echoG, S.tg).forEach((g) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.15); }); S.ab = 1; },

    // every frame, after the engine. st: as in update() of js/audio.js
    scape(st, dt) {
      const g = G.game, c = this.ctx; if (!g || !g.world || !g.camera || !(dt > 0)) return; const S = this.sc || this._scape(), w = g.world, f = g.flight, C = g.camera.position, t = c.currentTime, set = (p, v, k) => p.setTargetAtTime(v, t, k || 0.1), due = (n, a, b) => { S.next[n] = (S.next[n] === undefined ? rnd() * a : S.next[n]) - dt; if (S.next[n] > 0) return false; S.next[n] = a + rnd() * (b - a); return true; };
      const earth = C.y < 20000 && !(f && f.body === 'moon') && !(st.active && g.spec.rocket), fly = st.active && f && earth, heli = fly && g.spec.heli, V = fly ? f.V : 0, agl = fly ? Math.max(0, f.agl) : 1e9, L = S.loops, far = (d, r) => clamp(1 - d / r, 0, 1);
      S.t += dt; S.slow -= dt; if (S.slow <= 0 && earth) this._survey(S, w, fly && f, C, agl);

      // ---------- low over the ground
      const air = fly && !f.onGround, near = air ? 1 - smooth(6, 90, agl) : 0, sp = clamp(V / 230, 0, 1.3), wet = S.kind === 'water', dry = S.kind === 'sand', in1 = st.cockpit ? 0.7 : 1;
      set(S.rush.f.frequency, 220 + 480 * sp); set(S.rush.g.gain, 0.72 * near * sp * sp * in1); const wash = heli ? f.rpm * f.rpm * (1 - smooth(3, 26, agl)) : 0;
      set(S.grit.f.frequency, wet ? 4200 : 2300, 0.2); set(S.grit.g.gain, (wet ? 0.2 : dry ? 0.09 : 0.03) * Math.max(near * near * sp * sp, wash * 0.75));
      const back = air ? (1 - smooth(8, 80, agl)) * smooth(1, 5, agl) : 0; set(S.echo.delayTime, clamp(2 * (agl + 2) / 343, 0.012, 0.6), 0.12); set(S.echoG.gain, 0.5 * back * (st.cockpit ? 0.35 : 1), 0.15);
      if (near > 0.15 && V > 45) { // single things going by underneath: swells, treetops
        const p = (rnd() - 0.5) * 1.6; if (wet) { if (due('swell', 46 / V, 150 / V)) this.swell(t, 0.05, 0.2, 'bandpass', 1500, 700, 0.34 * near * sp * in1, this.side(p), this.white, 0.5); } else if (S.wood > 0.25 && agl < 45) { if (due('tree', 24 / V, 90 / V)) this.swell(t, 0.04, 0.16, 'bandpass', 1900, 650, 0.45 * S.wood * sp * (1 - agl / 60) * in1, this.side(p), this.turb, 0.7); }
      }
      if (air && agl < 320 && V > 45 && (S.ct = (S.ct || 0) - dt) < 0) { S.ct = 0.04; const d = w.nearestClearance(f.pos); if (d > S.cl && S.cl < 60 && t - (S.by || 0) > 0.3) { S.by = t; const k = far(S.cl, 75) * sp; this.swell(t, 0.07, 0.42, 'bandpass', 1100, 260, 1.9 * k * in1, this.side(rnd() < 0.5 ? -0.7 : 0.7)); this._burst(t, 0.3, 160, 0.5 * k, this.brown, 0.8, this.ext); } S.cl = d; } // a house or a tower

      // ---------- missiles in the air: the motor, and the crack as one goes past
      let m = null, md = 1e9; if (fly) g.missiles.forEach((q) => { const d = q.pos.distanceTo(C); if (q.sd !== undefined && d > q.sd && q.sd < 320 && !q.gone) { q.gone = true; const k = far(q.sd, 340), o = this.side(this.where(q.pos).pan); this.swell(t, 0.004, 0.14, 'highpass', 2600, 1200, 2.8 * k, o, this.white); this.swell(t + 0.02, 0.05, 1.1, 'bandpass', 1900, 300, 2.4 * k, o); } q.sv = q.sd === undefined ? 0 : clamp((q.sd - d) / dt, -600, 300); q.sd = d; if (d < md) { md = d; m = q; } });
      if (m) { const k = clamp(300 / (md + 60), 0, 1.8) * (m.t < 3.5 ? 1 : 0.4); S.mv = (S.mv || 0) + (m.sv - (S.mv || 0)) * Math.min(1, dt * 8); const dop = clamp(343 / (343 - Math.min(S.mv, 190)), 0.5, 2); set(S.rocket.s.playbackRate, 0.9 * dop, 0.06); set(S.rocket.f.frequency, clamp(4200 - md * 1.4, 350, 4200), 0.06); set(S.rocket.g.gain, k, 0.06); set(S.tear.g.gain, k * 0.7, 0.06); if (S.mp.pan) set(S.mp.pan, clamp(this.where(m.pos).pan, -0.9, 0.9), 0.06); } else { set(S.rocket.g.gain, 0, 0.15); set(S.tear.g.gain, 0, 0.15); }

      // ---------- the aircraft and the one who flies it
      if (fly && !heli) {
        const ab = f.ab > 0.04 ? 1 : 0; if (ab && !S.ab && this.snd.ab) { const k = Math.min(1.2, this.snd.ab) * in1; this._burst(t, 0.45, 340, 0.75 * k, this.brown, 0.8, this.ext); this.swell(t, 0.05, 0.6, 'bandpass', 500, 1200, 0.5 * k); } S.ab = ab; // the fuel in the tailpipe catches
        const nz = Math.abs(f.nz || 1), civ = g.spec.civil, load = clamp(nz / (g.spec.maxG || 7), 0, 1.2); S.nz += (nz - S.nz) * Math.min(1, dt * 3);
        if (!f.onGround && load > 0.7 && due('creak', 0.7, 3)) this.creak(0, (st.cockpit ? 0.075 : 0.03) * load);
        if (st.cockpit && !civ && S.nz > 4 && due('breath', 1.9, 2.3)) { const k = clamp((S.nz - 3.4) / 4, 0.15, 1); this.swell(t, 0.1, 0.34, 'bandpass', 900, 1900, 0.6 * k, this.master, this.white, 1.4); this.swell(t + 1.0, 0.05, 0.55, 'bandpass', 1300, 600, 0.5 * k, this.master, this.white, 1.1); } // breathing against the g: a quick gulp of air, held, and let go
        if (f.health < 45 && !f.onGround && due('pop', 1.5, 6)) { this._burst(t, 0.2, 620, 0.6 * in1, this.brown, 0.8, this.ext); this.swell(t, 0.01, 0.3, 'bandpass', 900, 300, 0.4 * in1); }
      }

      // ---------- ships
      let s = null, sd = 1e9; if (earth && g.navy && g.navy.ok) g.navy.ships.forEach((q) => { if (!q.alive || q.gone != null || !(q.d < 6000)) return; if (q.d < sd) { sd = q.d; s = q; } });
      const calm = st.foot ? (st.cockpit ? 0.3 : 1) : fly && f.onGround && V < 3 ? 0.5 * clamp(1 - f.rpm * 2.5, 0, 1) : 0;
      if (s && sd < 900) { const n = s.S.L > 60, k = clamp(45 / (sd + 50), 0, 0.5) * (s.S.sail ? 0.3 : 1); set(S.ship.f.frequency, n ? 110 : 210, 0.3); set(S.ship.g.gain, k * 0.9, 0.3); set(S.tg.gain, k * 0.4, 0.3); set(S.throb.frequency, (n ? 2.2 : 7) * (0.7 + s.v / 14), 0.3); set(S.wash.g.gain, k * clamp(s.v / 12, 0, 1.2) * 0.7, 0.3); if (S.sp.pan) set(S.sp.pan, clamp(this.where(s.pos).pan, -0.9, 0.9), 0.2); } else { set(S.ship.g.gain, 0, 0.4); set(S.tg.gain, 0, 0.4); set(S.wash.g.gain, 0, 0.4); }
      if (s && !s.S.sail && s.type !== 'rig' && s.side !== 'enemy' && !(t < s.hornT) && S.t > 6 && (air && C.y < 260 && sd < 800 || calm && sd < 4500 && due('port', 50, 160))) { s.hornT = t + 110; this.horn(s.pos, s.S.L); } // a greeting to whoever comes by low

      // ---------- standing outside
      const day = S.day, rain = clamp((st.rain || 0) / 40, 0, 1), dryAir = 1 - clamp(rain * 3, 0, 1), lp = (n, v, k) => { if (L[n]) set(L[n].g.gain, v, k || 0.6); };
      const land = calm && !wet; lp('birds', land ? calm * dryAir * day * (dry ? 0.17 : 0.6) * (1 - S.town * 0.6) * (1 - 0.7 * far(S.sea, 200)) : 0); lp('crickets', land ? calm * dryAir * (1 - day) * (dry ? 0.1 : 0.22) * (1 - S.town * 0.7) : 0); lp('city', calm * S.town * (0.14 + 0.2 * day)); lp('rain', st.foot ? Math.sqrt(rain) * 0.5 * (st.cockpit ? 0.5 : 1) : 0);
      set(S.air.f.frequency, 300 + 120 * Math.sin(S.t * 0.31) + 60 * Math.sin(S.t * 0.83)); set(S.air.g.gain, calm * (0.025 + 0.06 * clamp(hyp(g.weather.amb.x, g.weather.amb.z) / 15, 0, 1)) * (1 + 0.5 * Math.sin(S.t * 0.47)), 0.3);
      if (calm && S.sea < 420) { const k = calm * Math.pow(far(S.sea, 420), 1.6); if (due('wave', 2.2, 4.6)) this._play(pick([this.rec.wave1, this.rec.wave2, this.rec.wave3]), t, 0.8 * k, 0.62 + rnd() * 0.25, 1500 + 7000 * k, 0.05, this.side(S.seaPan + (rnd() - 0.5) * 0.6)); if (day > 0.5 && dryAir > 0.5 && due('gull', 5, 17)) { const o = this.side((rnd() - 0.5) * 1.8), v = 0.16 * calm * (0.3 + 0.7 * rnd()); for (let i = 0, n = 1 + Math.floor(rnd() * 3), a = 0; i < n; i++, a += 0.9 + rnd() * 0.8) this._play(rnd() < 0.6 ? this.rec.gull1 : this.rec.gull2, t + a, v, 0.82 + rnd() * 0.2, 7000, 0.25, o); } }
      let e = null, ed = 260; if (earth && (calm || heli || air && agl < 200)) G.fx.emitters.forEach((q) => { if (q.fire && q.t > q.fire) return; const d = hyp(q.x - C.x, q.y - C.y, q.z - C.z); if (d < ed) { ed = d; e = q; } }); if (L.fire) { lp('fire', fly && f.health < 35 ? 0.55 : e ? clamp(14 * Math.sqrt(e.size || 3) / (ed + 12), 0, 1) * far(ed, 260) : 0, 0.3); if (S.fp.pan) set(S.fp.pan, e && !(fly && f.health < 35) ? clamp(this.where(e).pan, -0.9, 0.9) : 0, 0.2); }
      const q = this.raidAt; if (q && t > q.end) this.raidAt = null; if (L.siren) { let v = 0; if (q && t > q.t) { const o = this.where(q); v = clamp(260 / (o.d + 220), 0, 0.8) * Math.min(1, (t - q.t) / 6, (q.end - t) / 6) * (st.foot ? 0.35 : heli ? 0.16 : 0.05) * far(o.d, 3200); if (S.vp.pan) set(S.vp.pan, clamp(o.pan, -0.9, 0.9), 0.2); } lp('siren', v, 0.4); }
    },
    // what lies around, a few times a second in flight and once a second on foot
    _survey(S, w, f, C, agl) {
      S.slow = f ? 0.2 : 0.8; const P = f ? f.pos : C; S.day = smooth(-3, 6, G.Sky.el); if (f && agl > 400) { S.kind = ''; S.wood = 0; return; }
      const k = G.groundKind(w, P.x, P.z); S.kind = k.kind; S.wood = k.kind === 'soil' || k.kind === 'rock' ? forest(w, P.x, P.z) : 0; if (f && !f.onGround) return;
      let d = 1e9, a0 = 0; for (let r = 20; r < 430 && d > 1e8; r *= 1.9) for (let i = 0; i < 10; i++) { const a = i * 0.628; if (w.rawHeight(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r) < G.SEA - 0.3) { d = r; a0 = a; break; } } S.sea = d + Math.max(0, C.y - G.SEA) * 0.5; S.seaPan = d < 1e8 ? this.where({ x: C.x + Math.cos(a0) * d, y: C.y, z: C.z + Math.sin(a0) * d }).pan : 0;
      S.town = 0; G.CITIES.forEach((c) => { const q = hyp(c.x - C.x, c.z - C.z) - (c.r || 1200); S.town = Math.max(S.town, clamp(1 - q / 900, 0, 1)); });
    }
  };
  Object.assign(Object.getPrototypeOf(G.audio), more);
})();
