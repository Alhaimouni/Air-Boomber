// Sound (Web Audio): engines per aircraft, wheels and brakes, other aircraft going by, wind, transonic buffet, sonic boom, blasts, warnings. The sounds of the world around are in js/soundscape.js.
// Continuous sounds are made from noise and tones shaped by the flight; tyres, thunder, cabin and impacts use recordings in snd/.
(function () {
  'use strict';
  const clamp = G.clamp;
  // Recordings (CC0, see snd/README.md). Everything still works without them: each has a generated stand-in.
  const FILES = ['tyre1', 'tyre2', 'tyre3', 'squeal', 'cabin', 'thunder', 'crash', 'thump', 'burst',
    'splash', 'splash2', 'wave1', 'wave2', 'wave3', 'gull1', 'gull2', 'birds', 'crickets', 'city', 'rain', 'fire', 'siren', 'gun', 'horn', 'clang', 'plate', 'groan', 'bubbles', 'rock1', 'rock2', 'grass1', 'grass2', 'stone1', 'stone2', 'sand1', 'sand2', 'switch'];
  // a sound that repeats without a seam: its end is faded over its beginning
  function seamless(c, buf, x) {
    const sr = buf.sampleRate, a = buf.getChannelData(0), n = Math.min(Math.floor(x * sr), a.length >> 1), L = a.length - n, o = c.createBuffer(1, L, sr), d = o.getChannelData(0);
    for (let i = 0; i < L; i++) d[i] = a[i]; for (let i = 0; i < n; i++) { const k = i / n; d[i] = a[i] * Math.sqrt(k) + a[L + i] * Math.sqrt(1 - k); } return o;
  }
  G.seamless = seamless;
  // how a blast sounds on each kind of ground: brightness, loudness, pitch, echo, and whether something comes after it
  const KIND = { air: [1, 1, 1, 1, 0], water: [0.16, 0.8, 0.8, 0.7, 1], rock: [1, 1.05, 1.08, 1.9, 1], sand: [0.3, 0.85, 0.9, 0.5, 1], soil: [0.62, 0.95, 0.95, 0.9, 1] };
  class Audio {
    constructor() { this.ctx = null; this.muted = false; this.boomArmed = true; this.beepT = 0; this.rec = {}; this.voices = 0; this.roll = 0; this.stopV = 0; this.revK = 0; }
    init(ctx) {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC && !ctx) return;
      const c = this.ctx = ctx || new AC();
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      const pre = c.createGain(), lim = c.createWaveShaper(), cv = new Float32Array(2049); pre.gain.value = 0.4; for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2.5, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); } lim.curve = cv; // loud blasts are rounded off instead of cut
      this.master.connect(comp); comp.connect(pre); pre.connect(lim); lim.connect(c.destination);
      this._buffers(); this.loaded = this._load();
      // sounds from outside the aircraft; the canopy muffles them in the cockpit
      this.ext = c.createBiquadFilter(); this.ext.type = 'lowpass'; this.ext.frequency.value = 18000; this.ext.Q.value = 0.3; this.ext.connect(this.master);
      const echo = c.createConvolver(); echo.normalize = true; echo.buffer = this._echo(); const eg = c.createGain(); eg.gain.value = 0.55; echo.connect(eg); eg.connect(this.ext); this.echo = echo; // blasts rolling back off the land
      // engine bus
      this.engBus = c.createGain(); this.engBus.gain.value = 0;
      this.engLP = c.createBiquadFilter(); this.engLP.type = 'lowpass'; this.engLP.frequency.value = 9000;
      this.engBus.connect(this.engLP); this.engLP.connect(this.master);
      const src = (buf, rate) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; if (rate) s.playbackRate.value = rate; s.start(0, Math.random() * buf.duration); return s; };
      const chain = (node, type, freq, q, dest) => {
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.value = 0;
        node.connect(f); f.connect(g); g.connect(dest || this.engBus); return { f, g };
      };
      const osc = (type, f) => { const o = c.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.value = f; o.start(); return o; };
      const wave = (n, amp) => { const re = new Float32Array(n + 1), im = new Float32Array(n + 1); for (let i = 1; i <= n; i++) { const v = amp(i), a = Math.random() * 6.283; re[i] = v * Math.cos(a); im[i] = v * Math.sin(a); } return c.createPeriodicWave(re, im); };
      const flutter = c.createGain(); flutter.gain.value = 60; const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 5; src(this.brown).connect(fl); fl.connect(flutter); // nothing that turns in moving air holds a perfectly steady note
      // the jet: broad turbulent noise in three bands, breathing slightly as real exhaust does
      const jet = src(this.turb), jet2 = src(this.turb, 0.83);
      this.roar = chain(jet, 'bandpass', 800, 0.45); this.rumble = chain(jet2, 'lowpass', 140, 0.6); this.air = chain(jet, 'highpass', 2600, 0.4);
      // the fan and compressor: a clean blade tone with a faint second harmonic, two of them beating slowly, and under
      // high power the buzz of the fan tips, many harmonics of the shaft
      const blade = wave(4, (i) => [0, 1, 0.22, 0.1, 0.04][i]); this.osc1 = osc(blade, 500); this.osc2 = osc(blade, 502); this.osc3 = osc(wave(48, (i) => (i < 6 ? 0.15 : (0.3 + 0.7 * Math.random()) / Math.sqrt(i / 6))), 60);
      [this.osc1, this.osc2, this.osc3].forEach((o) => flutter.connect(o.detune));
      this.whine = chain(this.osc1, 'bandpass', 2000, 0.8); this.whine2 = chain(this.osc2, 'bandpass', 2000, 0.8); this.buzz = chain(this.osc3, 'bandpass', 900, 0.5);
      // afterburner: a low tearing roar, with the crackle of shock waves in the exhaust on top
      this.ab = chain(src(this.turb, 0.6), 'lowpass', 420, 0.5); this.crack = chain(src(this.crackle), 'highpass', 140, 0.4);
      // wind + transonic buffet
      this.wind = chain(src(this.turb), 'bandpass', 600, 0.4, this.master);
      this.buffet = chain(src(this.brown), 'lowpass', 90, 1, this.master);
      const bl = osc('sine', 11), bg = c.createGain(); bg.gain.value = 0; bl.connect(bg); bg.connect(this.buffet.g.gain); this.buffetLfo = bg;
      this.hiss = chain(src(this.white), 'highpass', 2500, 0.5, this.master);
      // hydraulic pump whine (gear, flaps) and the low rumble of gear / speed brakes in the airflow
      this.oscS = osc(wave(9, (i) => 1 / i), 210); flutter.connect(this.oscS.detune);
      this.servo = chain(this.oscS, 'bandpass', 900, 1.6, this.master);
      this.dragN = chain(src(this.brown), 'lowpass', 260, 0.8, this.master);
      this.rainN = chain(src(this.white), 'bandpass', 3200, 0.4, this.master); // rain drumming on the skin
      // on the ground: tyres on the runway, the pads biting (chopped by the anti-skid valve), the low moan of the discs, and
      // the squeal just before the aircraft stops; airliners also open their thrust reversers
      this.tyres = chain(src(this.brown), 'lowpass', 180, 0.7, this.ext);
      this.scrub = chain(src(this.turb), 'bandpass', 700, 0.7, this.ext); const sk = osc('triangle', 7.5), sg = this.skid = c.createGain(); sg.gain.value = 0; sk.connect(sg); sg.connect(this.scrub.g.gain);
      this.oscM = osc(wave(14, (i) => (i === 1 ? 0.5 : (0.4 + 0.6 * Math.random()) / i)), 170); const mj = c.createGain(); mj.gain.value = 260; fl.connect(mj); mj.connect(this.oscM.detune); this.moan = chain(this.oscM, 'bandpass', 420, 0.8, this.ext);
      this.sq = c.createGain(); this.sq.gain.value = 0; this.sq.connect(this.ext);
      this.rev = chain(jet2, 'bandpass', 430, 0.5, this.ext);
      // the nearest other aircraft going by
      this.pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); this.pan.connect(this.ext); this.byN = src(this.turb); this.byO = osc(blade, 900); this.by = chain(this.byN, 'lowpass', 2400, 0.4, this.pan); this.byW = chain(this.byO, 'bandpass', 900, 0.8, this.pan);
      this.cabG = c.createGain(); this.cabG.gain.value = 0; this.cabG.connect(this.master);
      this.loaded.then(() => { // the loops that come from recordings
        const R = this.rec; if (R.cabin) src(seamless(c, R.cabin, 0.38)).connect(this.cabG); if (R.squeal) { this.sqS = src(seamless(c, R.squeal, 0.5)); this.sqS.connect(this.sq); }
      });
    }
    _load() {
      if (!/^http/.test(location.protocol)) return Promise.resolve();
      return Promise.all(FILES.map((n) => fetch('snd/' + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => new Promise((ok, no) => this.ctx.decodeAudioData(b, ok, no))).then((b) => { this.rec[n] = b; }).catch(() => { /* the stand-in is used */ })));
    }
    // noise and blasts worked out once, when the sound starts
    _buffers() {
      const c = this.ctx, sr = c.sampleRate, make = (sec, fn) => { const b = c.createBuffer(1, Math.floor(sr * sec), sr); fn(b.getChannelData(0)); return b; }, R = () => Math.random() * 2 - 1, k1 = (f) => 1 - Math.exp(-6.283 * f / sr);
      const level = (d, to) => { let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; e = to / Math.sqrt(e / d.length); for (let i = 0; i < d.length; i++) d[i] *= e; };
      const round = (d) => { const n = Math.floor(sr * 0.25), L = d.length - n; for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * Math.sqrt(k) + d[L + i] * Math.sqrt(1 - k); } }; // so that a loop has no click; the last quarter second is then left out
      const loop = (sec, fn, rms) => { const b = make(sec + 0.25, (d) => { fn(d); level(d, rms); round(d); }), o = c.createBuffer(1, Math.floor(sr * sec), sr); o.getChannelData(0).set(b.getChannelData(0).subarray(0, o.length)); return o; };
      this.white = loop(3, (d) => { for (let i = 0; i < d.length; i++) d[i] = R(); }, 0.577);
      this.brown = loop(4, (d) => { let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * R()) / 1.02; d[i] = l; } }, 0.2);
      this.turb = loop(7, (d) => { // pink noise whose strength wanders, quickly and slowly
        let a = 0, b = 0, e = 0, s = 0, q = 0; const s1 = k1(1.3) , s2 = k1(9);
        for (let i = 0; i < d.length; i++) { const w = R(); a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; e = 0.57 * e + w * 1.0526913; s += (R() - s) * s1; q += (R() - q) * s2; d[i] = (a + b + e + w * 0.1848) * Math.max(0.35, 1 + s * 38 + q * 11); }
      }, 0.25);
      this.crackle = loop(5, (d) => { // sudden jumps in pressure that ease off, in ragged bunches
        let v = 0, u = 0, rate = 0; const back = Math.exp(-1 / (sr * 0.0011)), wander = k1(6);
        for (let i = 0; i < d.length; i++) { rate += (R() - rate) * wander; if (Math.random() < Math.max(0.1, 1 + rate * 45) * 170 / sr) u += Math.pow(Math.random(), 2.6) * 2.2 + 0.15; v += (u - v) * 0.6; u *= back; d[i] = v + R() * 0.02; }
        let m = 0; const hp = k1(60); for (let i = 0; i < d.length; i++) { m += (d[i] - m) * hp; d[i] -= m; }
      }, 0.16);
      // three blasts: the crack, the fireball's body falling in pitch, and pieces coming down
      this.booms = [0, 1, 2].map((n) => make(3.6, (d) => {
        let l1 = 0, l2 = 0, h = 0, ph = 0; const len = 0.42 + n * 0.12; for (let i = 0; i < d.length; i++) {
          const t = i / sr, w = R(), f = 60 + 2600 * Math.exp(-t * 9) + 240 * Math.exp(-t * 1.6), k = k1(f); l1 += (w - l1) * k; l2 += (l1 - l2) * k; h = w * Math.exp(-t * 85); ph += 6.283 * (30 + 62 * Math.exp(-t * 7)) / sr;
          const body = l2 * (2.4 + 5 * Math.min(1, t * 3)) * Math.exp(-t / len), lump = 1 + 0.45 * Math.sin(t * (23 + n * 5) + n) * Math.exp(-t * 2);
          d[i] = Math.tanh((h * 1.5 + body * lump * 2.1 + Math.sin(ph) * 0.95 * Math.exp(-t * 3.4)) * 1.5) * Math.min(1, i / 24);
        }
        for (let q = 0; q < 26; q++) { const at = Math.floor((0.35 + Math.random() * 2.3) * sr), T = 0.012 + Math.random() * 0.03, g = 0.10 * Math.random() * (1 - at / d.length), K = k1(900 + Math.random() * 2600); let y = 0; for (let i = 0; i < T * 5 * sr && at + i < d.length; i++) { y += (R() - y) * K; d[at + i] += y * g * Math.exp(-i / (T * sr)); } }
        const fade = Math.floor(sr * 0.4); for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
      }));
    }
    _echo() { const c = this.ctx, sr = c.sampleRate, b = c.createBuffer(2, Math.floor(sr * 2.6), sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; const hits = [0.13, 0.31, 0.55, 0.92, 1.4].map((t) => t + Math.random() * 0.07); for (let i = 0; i < d.length; i++) { const t = i / sr; l += (Math.random() * 2 - 1 - l) * (0.05 + 0.25 * Math.exp(-t * 3)); let e = Math.exp(-t * 2.1) * 0.35 * Math.min(1, t * 12); hits.forEach((h) => { if (t > h) e += 0.8 * Math.exp(-(t - h) * 16) * Math.exp(-h * 1.2); }); d[i] = l * e; } } return b; }
    setAircraft(spec) { this.snd = spec.sound; this.spec = spec; this.revK = 0; this.stopV = 0; this.boomArmed = true; }
    toggleMute() { this.muted = !this.muted; if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.05); return this.muted; }
    silence() { if (!this.ctx) return; const t = this.ctx.currentTime; [this.engBus, this.wind.g, this.buffet.g, this.hiss.g, this.servo.g, this.dragN.g, this.rainN.g, this.tyres.g, this.scrub.g, this.moan.g, this.sq, this.rev.g, this.by.g, this.byW.g, this.cabG].forEach((g) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.15); }); [this.buffetLfo, this.skid].forEach((g) => g.gain.setTargetAtTime(0, t, 0.05)); this.hushScape(t); }

    // the hydraulic whine on its own, for the wing test in the hangar
    hydraulics(on) { if (!this.ctx) return; const t = this.ctx.currentTime; this.oscS.frequency.setTargetAtTime(330, t, 0.03); this.servo.g.gain.setTargetAtTime(on ? 0.018 : 0, t, 0.06); }

    // st: {rpm, ab, V, mach, cockpit, rear (-1..1 camera behind aircraft), active, ground, paved, brake (0..1), by: the nearest other aircraft}
    update(st, dt) {
      const c = this.ctx; if (!c || !this.snd) return;
      const t = c.currentTime, s = this.snd, set = (p, v, tc) => p.setTargetAtTime(v, t, tc || 0.08);
      const rpm = st.rpm, r2 = 0.09 + 0.91 * Math.pow(rpm, 1.8), civ = !!(this.spec && this.spec.civil);
      const sup = st.mach > 1.02 && !st.cockpit ? 0.55 : 1; // outrunning own sound from outside
      const rear = clamp(st.rear, 0, 1), rearK = st.cockpit ? 0.55 : 0.6 + 0.5 * rear;
      set(this.engBus.gain, st.active ? (st.air === undefined ? 1 : st.air) : 0, 0.2);
      set(this.engLP.frequency, st.cockpit ? 1500 : 7000 + 9000 * rear); set(this.ext.frequency, st.cockpit ? 1400 : 18000, 0.05);
      const wf = s.whine[0] + (s.whine[1] - s.whine[0]) * rpm, shaft = wf / 24;
      set(this.osc1.frequency, wf); set(this.osc2.frequency, wf * 1.0007 + 0.4); set(this.osc3.frequency, shaft);
      set(this.whine.f.frequency, wf); set(this.whine2.f.frequency, wf);
      const wg = s.whine[2] * 0.95 * (0.25 + 0.75 * rpm) * (st.cockpit ? 0.7 : 1) * (1.3 - 0.75 * rear);
      set(this.whine.g.gain, wg); set(this.whine2.g.gain, wg * 0.4);
      set(this.buzz.f.frequency, shaft * 16); set(this.buzz.g.gain, s.whine[2] * (civ ? 2.2 : 0.8) * Math.pow(clamp((rpm - 0.55) / 0.45, 0, 1), 1.5) * (st.cockpit ? 1 : 1.2 - 0.8 * rear));
      const th = r2 * rearK * sup;
      set(this.roar.f.frequency, s.roar[0] * (0.45 + 0.6 * rpm)); set(this.roar.g.gain, s.roar[1] * th * 1.5);
      set(this.rumble.f.frequency, s.rumble[0] * (0.8 + 0.6 * rpm)); set(this.rumble.g.gain, s.rumble[1] * th * 1.7);
      set(this.air.g.gain, s.roar[1] * th * 0.5);
      set(this.ab.g.gain, s.ab * st.ab * rearK * 1.9 * sup); set(this.crack.g.gain, (s.ab * st.ab * 0.75 + s.roar[1] * (civ ? 0.05 : 0.16) * Math.pow(rpm, 5)) * (st.cockpit ? 0.35 : 0.35 + 0.9 * rear) * sup);
      if (G.Heli) G.Heli.sound(this, st, set);
      const v = clamp(st.V / 340, 0, 2.2);
      set(this.wind.f.frequency, 300 + 900 * v); set(this.wind.g.gain, st.active ? Math.min(0.5, v * v * (st.cockpit ? 0.3 : 0.18)) : 0);
      set(this.cabG.gain, st.active && st.cockpit ? (civ ? 0.21 : 0.11) * (0.35 + 0.65 * Math.max(rpm, v)) : 0, 0.15);
      // transonic: strongest at Mach 1
      const tr = st.active ? Math.exp(-Math.pow((st.mach - 1.0) / 0.055, 2)) : 0;
      set(this.buffet.g.gain, tr * 0.9); set(this.buffetLfo.gain, tr * 0.5); set(this.hiss.g.gain, tr * 0.12);
      this.transonic = tr;
      set(this.oscS.frequency, st.gearMove ? 210 : 330, 0.03);
      set(this.servo.g.gain, st.active ? (st.gearMove ? 0.05 : st.flapMove ? 0.026 : 0) * (st.cockpit ? 1 : 0.5) : 0, 0.05);
      const rn = clamp((st.rain || 0) / 60, 0, 1); set(this.rainN.f.frequency, st.cockpit ? 1500 : 3600); set(this.rainN.g.gain, st.active ? Math.sqrt(rn) * (0.05 + 0.13 * clamp(st.V / 150, 0, 1)) : 0, 0.4);
      set(this.dragN.g.gain, st.active ? Math.min(0.45, (st.buffet || 0) * 0.7) : 0, 0.15);
      this._wheels(st, dt, set, civ); this._flyby(st.by, st.active || st.foot, set); this.scape(st, dt);
      if (st.mach > 1.0 && this.boomArmed && st.active) { this.boomArmed = false; this.sonicBoom(); this.boomed = true; }
      if (st.mach < 0.94) this.boomArmed = true;
    }
    _wheels(st, dt, set, civ) {
      const V = st.V, on = st.active && st.ground, b = on ? st.brake || 0 : 0, kV = clamp(V / 75, 0, 1.3), big = clamp((this.spec && this.spec.mass || 12000) / 60000, 0, 1), fade = clamp((V - 0.6) / 2.5, 0, 1), rough = st.paved === false ? 2.2 : 1;
      set(this.tyres.f.frequency, 70 + 190 * kV); set(this.tyres.g.gain, on ? 1.15 * Math.pow(kV, 0.8) * rough * fade : 0, 0.06);
      if (on && V > 6 && st.paved !== false && dt) { this.roll += V * dt; if (this.roll > 22) { this.roll %= 22; const g = 0.10 * clamp(V / 45, 0.25, 1); this._hit(0, 0.09, 190, g); this._hit(0.045 + 6 / V * 0.5, 0.10, 150, g * 1.3); } } // joints between the slabs, nose wheel and then the main wheels
      // the pads: loud at speed, with the anti-skid letting go several times a second
      const bite = b * fade * clamp(V / 22, 0, 1), sk = V > 18 ? 0.4 : 0.1, sc = bite * (0.28 + 0.66 * kV); set(this.scrub.f.frequency, 380 + 620 * kV); set(this.scrub.g.gain, sc, 0.05); set(this.skid.gain, sc * sk, 0.05);
      // the moan drops as the wheels slow; the squeal comes in under about 60 kt
      const lo = b * fade * clamp((48 - V) / 22, 0, 1); set(this.oscM.frequency, (105 + 4.2 * V) * (1.15 - 0.4 * big), 0.05); set(this.moan.f.frequency, 300 + 6 * V, 0.05); set(this.moan.g.gain, lo * 0.22, 0.07);
      const sq = b * fade * clamp((30 - V) / 16, 0, 1) * (0.55 + 0.45 * Math.sin(this.roll * 0.9)); set(this.sq.gain, this.sqS ? sq * 0.42 : 0, 0.06); if (this.sqS) set(this.sqS.playbackRate, (0.92 + 0.012 * V) * (1.1 - 0.35 * big), 0.08);
      // airliners: the reversers open after a second and close again at about 60 kt
      const want = civ && !(this.spec && (this.spec.rocket || this.spec.space)) && b > 0.4 && V > 31 ? 1 : 0; this.revK += clamp(want - this.revK, -dt * 0.9, dt * 0.75); const rk = this.revK * this.revK; set(this.rev.g.gain, st.active ? rk * 1.5 : 0, 0.1); set(this.rev.f.frequency, 260 + 260 * rk, 0.1); if (rk > 0.01) { set(this.buzz.g.gain, this.snd.whine[2] * 2.4 * rk); set(this.osc3.frequency, this.snd.whine[1] / 24 * (0.6 + 0.35 * rk)); set(this.buzz.f.frequency, this.snd.whine[1] / 1.7); }
      // standing still at last: a creak, and the pressure let out of the brakes
      if (on) { if (V > 6) this.stopV = 1; else if (V < 0.5 && this.stopV) { this.stopV = 0; this._tone(this.ctx.currentTime, 0.16, 210, 120, 0.05, 'triangle'); this._hit(0, 0.12, 240, 0.22); this._hiss(0.16, 0.7, 0.07); } }
    }
    // by: { d: distance, v: how fast it is coming closer, pan: -1..1, f: tone of its engine, k: loudness }
    _flyby(by, active, set) {
      const g = by && active ? clamp(by.k * 70 / (by.d + 45), 0, 0.9) * clamp((2200 - by.d) / 700, 0, 1) : 0; set(this.by.g.gain, g, 0.12); set(this.byW.g.gain, g * 0.09, 0.12); if (g < 0.002) return;
      const dop = clamp(343 / (343 - clamp(by.v, -300, 220)), 0.55, 2.2); set(this.byN.playbackRate, dop, 0.1); set(this.byO.frequency, by.f * dop, 0.1); set(this.byW.f.frequency, by.f * dop, 0.1); set(this.by.f.frequency, clamp(5200 - by.d * 2.6, 500, 5200) * Math.min(1, dop), 0.1); if (this.pan.pan) set(this.pan.pan, clamp(by.pan, -0.9, 0.9), 0.08);
    }

    // a recording or a ready-made blast: buffer, start, loudness, speed, brightest tone let through, how much of it echoes
    _play(buf, when, gain, rate, cut, wet, dest) {
      const c = this.ctx; if (!buf || gain < 0.004 || this.voices > 60) return false; const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate || 1; g.gain.value = gain; let n = s;
      if (cut && cut < 16000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.4; s.connect(f); n = f; }
      n.connect(g); g.connect(dest || this.ext); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.echo); } this.voices++; s.onended = () => { this.voices--; }; s.start(when); return true;
    }
    _hit(after, dur, freq, gain) { this._burst(this.ctx.currentTime + after, dur, freq, gain, this.brown, 0.8, this.ext); }
    _hiss(after, dur, gain) { const c = this.ctx, t = c.currentTime + after, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.white; f.type = 'highpass'; f.frequency.value = 3200; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.ext); s.start(t, Math.random()); s.stop(t + dur + 0.05); }

    _burst(when, dur, freq, gain, buf, q, dest) {
      const c = this.ctx, s = c.createBufferSource(); s.buffer = buf || this.brown; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, when); f.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.15), when + dur); f.Q.value = q || 0.7;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), when + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      s.connect(f); f.connect(g); g.connect(dest || this.master); s.start(when, Math.random() * 2); s.stop(when + dur + 0.1);
    }
    _tone(when, dur, f0, f1, gain, type) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine';
      o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + dur);
      g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(gain, when + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(this.master); o.start(when); o.stop(when + dur + 0.05);
    }
    sonicBoom() { // N-wave: two sharp pressure jumps
      if (!this.ctx) return; const t = this.ctx.currentTime + 0.02;
      [0, 0.11].forEach((d, i) => { this._burst(t + d, 0.5, 900, 1.6 - i * 0.3, this.white); this._burst(t + d, 1.6, 160, 1.8); this._tone(t + d, 0.5, 70, 28, 1.2); });
      this._burst(t + 0.25, 4, 90, 0.7);
    }
    // p: where it was, for the side it comes from; kind: what it struck (see kindAt), which colours the blast and what is heard after it
    explosion(dist, scale, p, kind) { // sound arrives after dist / 343 s; far off, only the low part and the echo are left
      if (!this.ctx) return; const K = KIND[kind] || KIND.air, o = p ? this.side(this.where(p).pan * 0.8) : undefined; // on water the charge goes off below the surface, sand swallows it, rock throws it back
      const t = this.ctx.currentTime + dist / 343, vol = clamp(scale * 260 / (dist + 120), 0, 2.2) * K[1]; if (vol < 0.01) return;
      const far = clamp(dist / 4500, 0, 1), big = clamp(Math.sqrt(scale), 0.55, 2.2), cut = (14000 * Math.pow(1 - far * 0.93, 2) + 160) * K[0], q = this.booms[Math.floor(Math.random() * 3)];
      this._play(q, t, vol * 0.95, (1.12 + Math.random() * 0.16) / Math.pow(big, 0.45) * K[2], cut, (0.35 + far * 0.6) * K[3], o);
      if (scale < 0.6) this._play(this.rec.burst, t, vol * 0.7, 0.8 + Math.random() * 0.2, cut, 0.2, o);
      else { this._play(this.rec.thunder, t + 0.12, vol * (0.5 + far * 0.9), 0.62 + Math.random() * 0.2, 300 + cut * 0.4, 0.3, o); if (dist < 900) this._play(this.booms[Math.floor(Math.random() * 3)], t + 0.06 + Math.random() * 0.05, vol * 0.4, 0.55, 700, 0, o); }
      if (K[4] && scale > 0.12) this.aftermath(kind, t, vol / K[1], clamp(14000 * Math.pow(1 - far * 0.93, 2) + 160, 160, 14000), Math.min(scale, 3), o);
    }
    crash(dist, scale, p, kind) { this.explosion(dist, scale, p, kind); if (this.ctx) { const t = this.ctx.currentTime + dist / 343, v = clamp(scale * 200 / (dist + 120), 0, 1.4); this._play(this.rec.crash, t, v, 0.62, 9000, 0.3); this._play(this.rec.crash, t + 0.35, v * 0.6, 0.45, 5000, 0.3); } } // metal tearing inside the fireball
    thunder(dist, ground) { // a crack close by; from far off only the low rumble is left, arriving 3 seconds later for every kilometre
      if (!this.ctx || dist > 16000) return; const t = this.ctx.currentTime + dist / 343, n = clamp(1 - dist / 16000, 0, 1), v = n * n * 0.9;
      if (dist < 2500 && ground) { const k = 1 - dist / 2500; this._burst(t, 0.25, 7000, 1.5 * k, this.white); this._burst(t + 0.05, 0.6, 2600, k, this.white); }
      if (this.rec.thunder) { this._play(this.rec.thunder, t, v * 2.2, 0.8 + Math.random() * 0.3, 300 + 7000 * n * n, 0.5); this._play(this.rec.thunder, t + 0.9 + Math.random(), v * 1.3, 0.55 + Math.random() * 0.2, 200 + 2500 * n * n, 0.4); return; }
      for (let i = 0, d = 0; i < 5; i++) { this._burst(t + d, 1.6 + Math.random() * 2.4, 260 * n + 70, v * (0.4 + Math.random() * 0.7)); d += 0.25 + Math.random() * 0.9; }
    }
    glass(dist, scale) { // panes bursting, then a long rain of pieces hitting the street
      if (!this.ctx) return; const t = this.ctx.currentTime + dist / 343, vol = clamp(scale * 110 / (dist + 90), 0, 0.9); if (vol < 0.02) return;
      this._burst(t + 0.03, 0.4, 6500, vol, this.white, 1.2); this._burst(t + 0.1, 1.3, 5200, vol * 0.45, this.white, 2);
      for (let i = 0; i < 16; i++) { const d = 0.12 + Math.random() * Math.random() * 3.6, f = 2300 + Math.random() * 4200; this._tone(t + d, 0.05 + Math.random() * 0.12, f, f * 0.97, vol * 0.09 * (1 - d / 5), 'triangle'); }
    }
    megaBlast(dist, size) { // size: against the B61; a bigger bomb is louder far off and rumbles on for longer
      if (!this.ctx) return;
      const t = this.ctx.currentTime + dist / 343, z = Math.sqrt(size || 1), vol = clamp(30000 * z / (dist + 6000), 0.5, 2.5);
      this._play(this.booms[2], t, vol, 0.5, 6000, 0.8); this._play(this.rec.thunder, t + 0.8, vol * 1.2, 0.42, 1200, 0.6); this._play(this.rec.thunder, t + 5, vol * 0.8, 0.36, 700, 0.6); this._burst(t, 14 * z, 220, vol * 1.6); this._burst(t + 1.5, 22 * z, 90, vol * 1.2); this._tone(t, 3, 60, 22, vol * 1.3);
    }
    beep(f, dur, gain, type) { if (this.ctx) this._tone(this.ctx.currentTime, dur || 0.08, f, f, gain || 0.15, type || 'square'); }
    cash() { if (!this.ctx) return; const t = this.ctx.currentTime; this._tone(t, 0.12, 1320, 1320, 0.12, 'triangle'); this._tone(t + 0.09, 0.3, 1760, 1760, 0.12, 'triangle'); }
    release() { if (this.ctx) { const t = this.ctx.currentTime; if (!this._play(this.rec.thump, t, 0.55, 1.5, 3000, 0, this.master)) this._burst(t, 0.12, 500, 0.5); this._tone(t, 0.1, 140, 60, 0.3); this._hiss(0.02, 0.35, 0.05); } } // the ejector foot kicking the bomb off the rack
    // each main wheel is spun up from rest to the speed of the runway: a chirp of rubber for every leg, over the thump of the struts
    touchdown(sink, V) {
      if (!this.ctx) return; const t = this.ctx.currentTime, big = clamp((this.spec && this.spec.mass || 12000) / 60000, 0, 1.4), k = clamp((V === undefined ? 70 : V) / 75, 0.2, 1.2), r = 1.12 - 0.3 * Math.min(1, big), n = 2 + (big > 0.5 ? 2 : 0);
      for (let i = 0, d = 0; i < n; i++) { if (!this._play(this.rec['tyre' + (1 + (i + Math.floor(Math.random() * 2)) % 2)], t + d, k * (0.62 - i * 0.1), r * (0.94 + Math.random() * 0.14), 9000, 0.12)) this._burst(t + d, 0.3, 3200, 0.3 * k, this.white, 3, this.ext); d += 0.05 + Math.random() * 0.12; }
      this._play(this.rec.thump, t, clamp(0.35 + sink * 0.22, 0, 1.3), 0.8 - 0.25 * Math.min(1, big), 4000, 0.1); this._burst(t, 0.45, 170, 0.45 + sink * 0.18, this.brown, 0.8, this.ext); this._hiss(0.08, 0.5, 0.05);
    }
    clunk() { if (this.ctx) { const t = this.ctx.currentTime; this._burst(t, 0.2, 300, 0.5); } }
    lock() { if (this.ctx) { const t = this.ctx.currentTime; this._burst(t, 0.16, 420, 0.6); this._burst(t + 0.07, 0.12, 900, 0.3, this.white, 2); this._tone(t, 0.12, 110, 55, 0.35); } }
    pop() { if (this.ctx) { const t = this.ctx.currentTime; this._hit(0, 0.12, 700, 0.5); this._burst(t, 0.12, 2500, 0.22, this.white); this._hiss(0.04, 0.9, 0.07); } }
    whoosh(p) { // a rocket motor lighting, on the aircraft or at p
      if (!this.ctx) return; const w = p ? this.where(p) : null, k = w ? clamp(260 / (w.d + 160), 0, 1.3) : 1, t = this.ctx.currentTime + (w ? w.d / 343 : 0), o = w ? this.side(w.pan) : this.ext, hi = w ? clamp(1 - w.d / 4500, 0.08, 1) : 1; if (k < 0.02) return;
      this._burst(t, 2.2, 2600 * hi, 0.5 * k, this.turb, 0.5, o); this._burst(t, 1.7, 5000 * hi, 0.55 * k, this.crackle, 0.4, o);
    }
    // periodic warnings: kind 'missile' | 'stall' | 'lock'
    warn(kind, dt, urgency) {
      this.beepT -= dt; if (this.beepT > 0) return;
      if (kind === 'missile') { this.beep(1500, 0.07, 0.16); this.beepT = clamp(0.5 - urgency * 0.42, 0.08, 0.5); }
      else if (kind === 'stall') { this.beep(420, 0.16, 0.14, 'sawtooth'); this.beepT = 0.26; }
      else if (kind === 'lock') { this.beep(700, 0.05, 0.07); this.beepT = 1.1; }
      else if (kind === 'pullup') { this.beep(980, 0.14, 0.2); this.beepT = 0.3; }
      else if (kind === 'gear') { this.beep(520, 0.22, 0.13, 'square'); this.beepT = 0.42; }
    }
  }
  G.audio = new Audio();
})();
