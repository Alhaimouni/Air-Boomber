// Global namespace + aircraft / weapon data (SI units unless noted)
window.G = {};
(function () {
  'use strict';
  G.KTS = 1.94384;
  G.FT = 3.28084;
  // The units the player reads, chosen in Settings: knots with feet, or km/h with metres. Everything inside the game stays in SI.
  const U = G.units = {
    metric: false,
    get spdU() { return U.metric ? 'km/h' : 'kt'; }, get altU() { return U.metric ? 'm' : 'ft'; },
    spd: (ms) => ms * (U.metric ? 3.6 : G.KTS),
    alt: (m) => (U.metric ? Math.round(m) : Math.round(m * G.FT / 10) * 10),
    vs: (ms) => (U.metric ? ms.toFixed(1) : String(Math.round(ms * 196.85 / 10) * 10)), // m/s, or feet a minute
    sink: (ms) => (U.metric ? ms.toFixed(1) + ' m/s' : Math.round(ms * 196.85) + ' ft/min'),
    limit: (kt) => (U.metric ? Math.round(kt * 0.1852) * 10 + ' km/h' : kt + ' kt'), // a limit or target given in knots
    text: (s) => (U.metric ? s.replace(/(\d+) kt\b/g, (q, n) => U.limit(+n)).replace(/(\d+) ft\/min/g, (q, n) => (n / 196.85).toFixed(1) + ' m/s') : s) // the same inside a written sentence
  };
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.smoothstep = (a, b, x) => { const t = G.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  G.rng = function (seed) {
    let s = seed >>> 0;
    const f = function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  };
  G.money = (n) => '$' + Math.round(n).toLocaleString('en-US');

  // International Standard Atmosphere
  G.atmosphere = function (alt) {
    const h = Math.max(alt, 0);
    let T, rho;
    if (h < 11000) {
      T = 288.15 - 0.0065 * h;
      rho = 1.225 * Math.pow(T / 288.15, 4.256);
    } else {
      T = 216.65;
      rho = 0.3639 * Math.exp(-(h - 11000) / 6341.6);
    }
    return { T, rho, a: Math.sqrt(401.874 * T) };
  };

  // Bombs. chute: speed at which it sinks under its parachute (m/s), canopy: [parachutes, radius of each], burst: height above the ground at which it goes off,
  // m: mass in kg, cd: how hard the air brakes it, nose first, kit: has a guidance kit, whose fins stop it swinging,
  // pen: passes through what it hits and goes off under the ground, pay: share of the usual reward, so that one bomb on a city does not buy the whole hangar.
  // The radii of the nuclear bombs grow more slowly than those of the real ones, or nobody could fly clear of them on this map
  G.WEAPONS = {
    mk82:   { name: 'Mk-82 500 lb',        short: 'MK82',  radius: 55,  power: 1.0, m: 227, cd: 0.13, len: 2.2, r: 0.14, color: 0x4a5240 },
    mk84:   { name: 'Mk-84 2000 lb',       short: 'MK84',  radius: 105, power: 2.6, m: 925, cd: 0.13, len: 3.3, r: 0.23, color: 0x4a5240 },
    gbu31:  { name: 'GBU-31 JDAM 2000 lb', short: 'JDAM',  radius: 110, power: 2.8, m: 960, cd: 0.18, kit: true, len: 3.9, r: 0.23, color: 0x6b6f66 },
    gbu12:  { name: 'GBU-12 Paveway 500 lb', short: 'GBU12', radius: 60, power: 1.2, m: 277, cd: 0.25, kit: true, len: 3.3, r: 0.14, color: 0x4a5240 },
    fab500: { name: 'FAB-500 M-62',        short: 'FAB500', radius: 75, power: 1.6, m: 500, cd: 0.16, len: 2.5, r: 0.2,  color: 0x7a7f84 },
    kab1500:{ name: 'KAB-1500 guided',     short: 'KAB1500', radius: 135, power: 3.6, m: 1525, cd: 0.2, kit: true, len: 4.6, r: 0.29, color: 0x8a8f94 },
    ls6:    { name: 'LS-6 500 kg guided',  short: 'LS-6',  radius: 80,  power: 1.8, m: 550, cd: 0.18, kit: true, len: 3.0, r: 0.19, color: 0x8a8f94 },
    b61:    { name: 'B61-12 thermonuclear', short: 'B61 NUKE', radius: 1500, power: 400, m: 324, cd: 0.14, kit: true, len: 3.6, r: 0.17, color: 0xb9bcc0, nuke: true },
    b83:    { name: 'B83 thermonuclear 1.2 Mt', short: 'B83 NUKE', radius: 2400, power: 600, m: 1100, cd: 0.14, len: 3.7, r: 0.23, color: 0xc9ccce, nuke: true, chute: 80, canopy: [1, 5], pay: 0.03, shape: 'slim' },
    b53:    { name: 'B53 thermonuclear 9 Mt', short: 'B53 NUKE', radius: 3800, power: 900, m: 4010, cd: 0.3, len: 3.8, r: 0.635, color: 0x8d9296, nuke: true, chute: 72, canopy: [3, 6], pay: 0.02, shape: 'drum' },
    tsar:   { name: 'Tsar Bomba 50 Mt', short: 'TSAR BOMBA', radius: 6000, power: 1500, m: 27000, cd: 0.25, len: 8, r: 1.05, color: 0xaeb3b0, nuke: true, chute: 85, canopy: [1, 20], burst: 1500, pay: 0.012, shape: 'tsar' },
    crate:  { name: 'Relief crate', short: 'CRATES', crate: true, chute: 15, canopy: [1, 5], radius: 10, power: 0, m: 1100, cd: 0.9, len: 2.8, r: 1.1, color: 0x9a7444 },
    gbu57:  { name: 'GBU-57 MOP 30,000 lb bunker buster', short: 'MOP', radius: 190, power: 14, m: 13600, cd: 0.14, kit: true, len: 6.2, r: 0.4, color: 0x9a9fa3, pen: true, shape: 'mop' },
    // carried by helicopters (js/heliarms.js): kind, range and speed, seconds between shots, spread per metre of distance
    hydra:   { name: 'Hydra 70 rockets',       short: 'ROCKETS',  kind: 'rocket',  radius: 24, power: 0.8,  range: 3800, speed: 620, every: 0.14, spread: 0.013 },
    hellfire:{ name: 'AGM-114 Hellfire guided missile', short: 'HELLFIRE', kind: 'missile', radius: 38, power: 1.7, range: 7500, speed: 400, every: 0.7, spread: 0 },
    m230:    { name: 'M230 30 mm gun',         short: '30 MM',    kind: 'gun',     radius: 6,  power: 0.16, range: 2600, speed: 800, every: 0.096, spread: 0.008 }
  };

  // sound: whine [idleHz, fullHz, gain, type], roar [bandHz, gain], rumble [lowpassHz, gain], ab gain
  G.AIRCRAFT = [
    {
      id: 'f16', name: 'F-16C Fighting Falcon', role: 'Multirole fighter', origin: 'USA', price: 0,
      mass: 12000, S: 27.87, span: 9.96, length: 15.06,
      thrustDry: 76300, thrustAB: 127000, machThrust: 0.1,
      CL0: 0.08, CLa: 4.0, alphaStall: 0.44, flapCL: 0.45, CD0: 0.0195, k: 0.115, CDw: 0.026,
      maxG: 9, minG: -3, rollRate: 4.2, pitchRate: 0.95, yawRate: 0.35, tauRoll: 0.14, tauPitch: 0.22,
      qRef: 5500, machLimit: 2.0, ceiling: 15240, wheelM: 1.1, wheelN: -2.4, gearH: 2.0, maxRot: 0.17, sinkLimit: 6, spool: 0.65,
      weapons: [{ type: 'mk82', count: 12 }, { type: 'mk84', count: 4 }], flares: 30,
      cam: { dist: 26, height: 5, cockpit: [0, 0.93, -3.75] },
      sound: { whine: [900, 3400, 0.05, 'sawtooth'], roar: [900, 0.5], rumble: [160, 0.5], ab: 0.9 },
      stats: 'Mach 2.0 · 9 g · 1 × F110-GE-129'
    },
    {
      id: 'a320', name: 'Airbus A320-200', role: 'Airliner (civil)', origin: 'Europe', price: 0, civil: true,
      mass: 68000, S: 122.6, span: 34.1, length: 37.57,
      thrustDry: 240000, thrustAB: 0, machThrust: -0.5,
      CL0: 0.28, CLa: 5.5, alphaStall: 0.26, flapCL: 0.95, CD0: 0.021, k: 0.037, CDw: 0.09,
      maxG: 2.5, minG: -1, rollRate: 0.42, pitchRate: 0.13, yawRate: 0.08, tauRoll: 0.6, tauPitch: 0.7,
      qRef: 3200, machLimit: 0.82, ceiling: 12100, wheelM: 1.6, wheelN: -12.6, gearH: 3.9, maxRot: 0.2, sinkLimit: 4, spool: 0.3,
      weapons: [], flares: 0,
      cam: { dist: 62, height: 12, cockpit: [-0.5, 0.95, -15.95] },
      sound: { whine: [240, 760, 0.07, 'sawtooth'], roar: [520, 0.42], rumble: [110, 0.4], ab: 0 },
      stats: 'Mach 0.82 · 2.5 g · 2 × CFM56-5B'
    },
    {
      id: 'su27', name: 'Sukhoi Su-27 Flanker', role: 'Air superiority fighter', origin: 'Russia', price: 150000,
      mass: 23400, S: 62, span: 14.7, length: 21.9,
      thrustDry: 150000, thrustAB: 245000, machThrust: 0.22,
      CL0: 0.1, CLa: 4.1, alphaStall: 0.52, flapCL: 0.4, CD0: 0.021, k: 0.11, CDw: 0.027,
      maxG: 9, minG: -3, rollRate: 3.6, pitchRate: 1.0, yawRate: 0.35, tauRoll: 0.18, tauPitch: 0.24,
      qRef: 5200, machLimit: 2.35, ceiling: 19000, wheelM: 1.5, wheelN: -4.9, gearH: 2.3, maxRot: 0.198, sinkLimit: 6, spool: 0.6,
      weapons: [{ type: 'fab500', count: 10 }, { type: 'kab1500', count: 2 }], flares: 36,
      cam: { dist: 34, height: 6.5, cockpit: [0, 1.34, -5.8] },
      sound: { whine: [620, 2500, 0.045, 'sawtooth'], roar: [650, 0.55], rumble: [130, 0.6], ab: 1.0 },
      stats: 'Mach 2.35 · 9 g · 2 × AL-31F'
    },
    {
      id: 'a10', name: 'A-10C Thunderbolt II', role: 'Ground attack', origin: 'USA', price: 200000,
      mass: 15500, S: 47.0, span: 17.53, length: 16.26,
      thrustDry: 80600, thrustAB: 0, machThrust: -0.55,
      CL0: 0.3, CLa: 5.0, alphaStall: 0.3, flapCL: 0.6, CD0: 0.044, k: 0.058, CDw: 0.12,
      maxG: 7.3, minG: -3, rollRate: 2.0, pitchRate: 0.6, yawRate: 0.3, tauRoll: 0.25, tauPitch: 0.3,
      qRef: 3800, machLimit: 0.6, ceiling: 13700, wheelM: 0.1, wheelN: -5.7, gearH: 2.1, maxRot: 0.22, sinkLimit: 6.5, spool: 0.4,
      weapons: [{ type: 'mk82', count: 18 }, { type: 'gbu12', count: 6 }], flares: 48,
      cam: { dist: 30, height: 6, cockpit: [0, 1.08, -4.8] },
      sound: { whine: [1500, 5200, 0.07, 'sine'], roar: [1300, 0.3], rumble: [150, 0.3], ab: 0 },
      stats: 'Mach 0.56 · 7.3 g · 2 × TF34-GE-100'
    },
    {
      id: 'f35', name: 'F-35A Lightning II', role: 'Stealth multirole', origin: 'USA', price: 450000,
      mass: 22000, S: 42.7, span: 10.7, length: 15.7,
      thrustDry: 125000, thrustAB: 191000, machThrust: 0.08,
      CL0: 0.1, CLa: 3.9, alphaStall: 0.5, flapCL: 0.4, CD0: 0.02, k: 0.125, CDw: 0.032,
      maxG: 9, minG: -3, rollRate: 3.8, pitchRate: 0.9, yawRate: 0.35, tauRoll: 0.16, tauPitch: 0.24,
      qRef: 5500, machLimit: 1.6, ceiling: 15240, wheelM: 1.0, wheelN: -4.5, gearH: 1.95, maxRot: 0.193, sinkLimit: 6, spool: 0.6,
      weapons: [{ type: 'gbu31', count: 2 }, { type: 'gbu12', count: 8 }], flares: 30,
      cam: { dist: 27, height: 5.2, cockpit: [0, 0.95, -4.35] },
      sound: { whine: [700, 2700, 0.035, 'sawtooth'], roar: [600, 0.7], rumble: [120, 0.75], ab: 1.1 },
      stats: 'Mach 1.6 · 9 g · 1 × F135-PW-100'
    },
    {
      id: 'f22', name: 'F-22A Raptor', role: 'Stealth air dominance', origin: 'USA', price: 700000,
      mass: 27000, S: 78.04, span: 13.56, length: 18.92,
      thrustDry: 232000, thrustAB: 312000, machThrust: 0.14,
      CL0: 0.1, CLa: 3.8, alphaStall: 0.6, flapCL: 0.35, CD0: 0.018, k: 0.12, CDw: 0.022,
      maxG: 9, minG: -3, rollRate: 4.0, pitchRate: 1.1, yawRate: 0.45, tauRoll: 0.15, tauPitch: 0.2,
      qRef: 5000, machLimit: 2.25, ceiling: 19800, wheelM: 1.5, wheelN: -5.0, gearH: 2.15, maxRot: 0.23, sinkLimit: 6, spool: 0.7,
      weapons: [{ type: 'gbu31', count: 2 }, { type: 'gbu12', count: 6 }], flares: 36,
      cam: { dist: 31, height: 6, cockpit: [0, 1.12, -5.5] },
      sound: { whine: [800, 3000, 0.035, 'sawtooth'], roar: [750, 0.65], rumble: [140, 0.7], ab: 1.1 },
      stats: 'Mach 2.25 · 9 g · supercruise · 2 × F119-PW-100'
    },
    {
      id: 'su47', name: 'Sukhoi Su-47 Berkut', role: 'Forward-swept wing fighter', origin: 'Russia', price: 450000,
      mass: 26000, S: 62, span: 16.7, length: 22.6,
      thrustDry: 176000, thrustAB: 304000, machThrust: 0.12,
      CL0: 0.12, CLa: 4.3, alphaStall: 0.68, flapCL: 0.4, CD0: 0.021, k: 0.105, CDw: 0.028,
      maxG: 9, minG: -3, rollRate: 3.7, pitchRate: 1.2, yawRate: 0.42, tauRoll: 0.16, tauPitch: 0.19,
      qRef: 4800, machLimit: 2.2, ceiling: 18800, wheelM: 2.3, wheelN: -5.2, gearH: 2.6, maxRot: 0.21, sinkLimit: 6, spool: 0.6,
      weapons: [{ type: 'fab500', count: 8 }, { type: 'kab1500', count: 2 }], flares: 36,
      cam: { dist: 35, height: 6.5, cockpit: [0, 1.36, -6.1] },
      sound: { whine: [600, 2400, 0.045, 'sawtooth'], roar: [630, 0.58], rumble: [125, 0.65], ab: 1.0 },
      stats: 'Mach 2.2 · 9 g · 2 × D-30F6'
    },
    {
      id: 'x29', name: 'Grumman X-29', role: 'Forward-swept wing research jet', origin: 'USA', price: 380000,
      mass: 7400, S: 17.54, span: 8.29, length: 14.7,
      thrustDry: 47000, thrustAB: 71200, machThrust: 0.12,
      CL0: 0.1, CLa: 4.1, alphaStall: 0.72, flapCL: 0.42, CD0: 0.0205, k: 0.112, CDw: 0.03,
      maxG: 7, minG: -3, rollRate: 3.6, pitchRate: 1.15, yawRate: 0.38, tauRoll: 0.14, tauPitch: 0.17,
      qRef: 5200, machLimit: 1.6, ceiling: 16760, wheelM: 0.9, wheelN: -4.5, gearH: 1.75, maxRot: 0.22, sinkLimit: 6, spool: 0.6,
      weapons: [{ type: 'mk82', count: 4 }], flares: 16,
      cam: { dist: 24, height: 4.6, cockpit: [0, 0.82, -4.05] },
      sound: { whine: [950, 3500, 0.05, 'sawtooth'], roar: [950, 0.46], rumble: [170, 0.45], ab: 0.85 },
      stats: 'Mach 1.6 · 7 g · 1 × F404-GE-400'
    },
    {
      id: 'su57', name: 'Sukhoi Su-57 Felon', role: 'Stealth multirole', origin: 'Russia', price: 650000,
      mass: 26000, S: 78.8, span: 14.1, length: 20.1,
      thrustDry: 176000, thrustAB: 294000, machThrust: 0.12,
      CL0: 0.1, CLa: 3.9, alphaStall: 0.6, flapCL: 0.35, CD0: 0.019, k: 0.118, CDw: 0.024,
      maxG: 9, minG: -3, rollRate: 3.8, pitchRate: 1.1, yawRate: 0.45, tauRoll: 0.16, tauPitch: 0.2,
      qRef: 5000, machLimit: 2.0, ceiling: 20000, wheelM: 1.6, wheelN: -5.2, gearH: 2.3, maxRot: 0.18, sinkLimit: 6, spool: 0.65,
      weapons: [{ type: 'fab500', count: 8 }, { type: 'kab1500', count: 2 }], flares: 36,
      cam: { dist: 32, height: 6, cockpit: [0, 1.2, -5.5] },
      sound: { whine: [560, 2300, 0.04, 'sawtooth'], roar: [600, 0.6], rumble: [125, 0.65], ab: 1.0 },
      stats: 'Mach 2.0 · 9 g · 2 × AL-41F1'
    },
    {
      id: 'mig29', name: 'Mikoyan MiG-29 Fulcrum', role: 'Air superiority fighter', origin: 'Russia', price: 180000,
      mass: 15300, S: 38, span: 11.36, length: 17.3,
      thrustDry: 100000, thrustAB: 163000, machThrust: 0.2,
      CL0: 0.1, CLa: 4.0, alphaStall: 0.5, flapCL: 0.4, CD0: 0.021, k: 0.12, CDw: 0.027,
      maxG: 9, minG: -3, rollRate: 4.0, pitchRate: 1.0, yawRate: 0.35, tauRoll: 0.15, tauPitch: 0.22,
      qRef: 5300, machLimit: 2.25, ceiling: 18000, wheelM: 1.0, wheelN: -3.9, gearH: 1.9, maxRot: 0.178, sinkLimit: 6, spool: 0.65,
      weapons: [{ type: 'fab500', count: 6 }], flares: 30,
      cam: { dist: 29, height: 5.5, cockpit: [0, 1.05, -4.35] },
      sound: { whine: [680, 2700, 0.045, 'sawtooth'], roar: [700, 0.55], rumble: [135, 0.6], ab: 1.0 },
      stats: 'Mach 2.25 · 9 g · 2 × RD-33'
    },
    {
      id: 'rafale', name: 'Dassault Rafale C', role: 'Omnirole fighter', origin: 'France', price: 320000,
      mass: 15000, S: 45.7, span: 10.9, length: 15.27,
      thrustDry: 100000, thrustAB: 150000, machThrust: 0.14,
      CL0: 0.06, CLa: 3.3, alphaStall: 0.56, flapCL: 0.3, CD0: 0.018, k: 0.14, CDw: 0.024,
      maxG: 9, minG: -3.2, rollRate: 4.4, pitchRate: 1.1, yawRate: 0.4, tauRoll: 0.13, tauPitch: 0.2,
      qRef: 5000, machLimit: 1.8, ceiling: 15800, wheelM: 1.5, wheelN: -3.5, gearH: 1.85, maxRot: 0.226, sinkLimit: 6.5, spool: 0.7,
      weapons: [{ type: 'gbu12', count: 6 }, { type: 'mk82', count: 6 }], flares: 32,
      cam: { dist: 27, height: 5, cockpit: [0, 0.9, -4.15] },
      sound: { whine: [950, 3300, 0.045, 'sawtooth'], roar: [850, 0.5], rumble: [150, 0.5], ab: 0.9 },
      stats: 'Mach 1.8 · 9 g · 2 × Snecma M88'
    },
    {
      id: 'typhoon', name: 'Eurofighter Typhoon', role: 'Multirole fighter', origin: 'Europe', price: 360000,
      mass: 16000, S: 51.2, span: 10.95, length: 15.96,
      thrustDry: 120000, thrustAB: 180000, machThrust: 0.16,
      CL0: 0.05, CLa: 3.2, alphaStall: 0.56, flapCL: 0.3, CD0: 0.0175, k: 0.145, CDw: 0.022,
      maxG: 9, minG: -3, rollRate: 4.4, pitchRate: 1.15, yawRate: 0.4, tauRoll: 0.13, tauPitch: 0.2,
      qRef: 5000, machLimit: 2.0, ceiling: 16800, wheelM: 1.7, wheelN: -3.2, gearH: 1.9, maxRot: 0.227, sinkLimit: 6, spool: 0.7,
      weapons: [{ type: 'gbu12', count: 6 }, { type: 'gbu31', count: 2 }], flares: 32,
      cam: { dist: 28, height: 5.2, cockpit: [0, 0.96, -4.35] },
      sound: { whine: [900, 3200, 0.04, 'sawtooth'], roar: [800, 0.55], rumble: [145, 0.55], ab: 1.0 },
      stats: 'Mach 2.0 · 9 g · 2 × EJ200'
    },
    {
      id: 'j20', name: 'Chengdu J-20 Mighty Dragon', role: 'Stealth air superiority', origin: 'China', price: 600000,
      mass: 27000, S: 78, span: 13.0, length: 21.2,
      thrustDry: 172000, thrustAB: 284000, machThrust: 0.12,
      CL0: 0.07, CLa: 3.5, alphaStall: 0.55, flapCL: 0.3, CD0: 0.0185, k: 0.125, CDw: 0.023,
      maxG: 9, minG: -3, rollRate: 3.6, pitchRate: 1.0, yawRate: 0.4, tauRoll: 0.17, tauPitch: 0.22,
      qRef: 5000, machLimit: 2.0, ceiling: 20000, wheelM: 2.0, wheelN: -5.6, gearH: 2.3, maxRot: 0.16, sinkLimit: 6, spool: 0.65,
      weapons: [{ type: 'ls6', count: 6 }], flares: 36,
      cam: { dist: 33, height: 6, cockpit: [0, 1.14, -6.35] },
      sound: { whine: [600, 2400, 0.04, 'sawtooth'], roar: [620, 0.6], rumble: [125, 0.65], ab: 1.0 },
      stats: 'Mach 2.0 · 9 g · 2 × WS-10C'
    },
    {
      id: 'b52', name: 'B-52H Stratofortress', role: 'Strategic heavy bomber', origin: 'USA', price: 800000,
      mass: 185000, S: 370, span: 56.4, length: 48.5,
      thrustDry: 608000, thrustAB: 0, machThrust: -0.4,
      CL0: 0.3, CLa: 5.2, alphaStall: 0.27, flapCL: 0.8, CD0: 0.019, k: 0.042, CDw: 0.09,
      maxG: 2.0, minG: -0.8, rollRate: 0.3, pitchRate: 0.11, yawRate: 0.07, tauRoll: 0.8, tauPitch: 0.8,
      qRef: 3000, machLimit: 0.84, ceiling: 15000, wheelM: 5.0, wheelN: -12.5, gearH: 3.5, maxRot: 0.13, sinkLimit: 4, spool: 0.3,
      weapons: [{ type: 'mk82', count: 51 }, { type: 'mk84', count: 18 }, { type: 'gbu31', count: 12 }, { type: 'b53', count: 2 }], flares: 0,
      cam: { dist: 80, height: 15, cockpit: [-0.5, 1.55, -20.9] },
      sound: { whine: [260, 800, 0.05, 'sawtooth'], roar: [450, 0.5], rumble: [95, 0.75], ab: 0 },
      stats: 'Mach 0.84 · 31 t of bombs · 8 × TF33-P-3'
    },
    {
      id: 'b1', name: 'B-1B Lancer', role: 'Supersonic heavy bomber', origin: 'USA', price: 950000,
      mass: 150000, S: 181, span: 36.0, length: 44.5,
      thrustDry: 260000, thrustAB: 548000, machThrust: 0.05,
      CL0: 0.18, CLa: 4.6, alphaStall: 0.3, flapCL: 0.75, CD0: 0.017, k: 0.06, CDw: 0.03,
      maxG: 3.0, minG: -1, rollRate: 0.75, pitchRate: 0.2, yawRate: 0.1, tauRoll: 0.45, tauPitch: 0.55,
      qRef: 3600, machLimit: 1.25, ceiling: 18000, wheelM: 2.6, wheelN: -14.5, gearH: 3.6, maxRot: 0.16, sinkLimit: 4.5, spool: 0.45,
      weapons: [{ type: 'mk82', count: 84 }, { type: 'mk84', count: 24 }, { type: 'gbu31', count: 24 }], flares: 40,
      cam: { dist: 72, height: 13, cockpit: [-0.5, 1.15, -17.7] },
      sound: { whine: [420, 1500, 0.035, 'sawtooth'], roar: [520, 0.65], rumble: [105, 0.8], ab: 1.2 },
      stats: 'Mach 1.25 · swing wing · 4 × F101-GE-102'
    },
    {
      id: 'tu160', name: 'Tupolev Tu-160 Blackjack', role: 'Supersonic strategic bomber', origin: 'Russia', price: 1000000,
      mass: 215000, S: 400, span: 46.0, length: 54.1,
      thrustDry: 548000, thrustAB: 980000, machThrust: 0.35,
      CL0: 0.16, CLa: 4.5, alphaStall: 0.3, flapCL: 0.7, CD0: 0.016, k: 0.058, CDw: 0.013,
      maxG: 2.5, minG: -1, rollRate: 0.6, pitchRate: 0.17, yawRate: 0.09, tauRoll: 0.5, tauPitch: 0.6,
      qRef: 3600, vq: 560, machLimit: 2.05, ceiling: 16000, wheelM: 2.6, wheelN: -17.2, gearH: 4.0, maxRot: 0.15, sinkLimit: 4.5, spool: 0.4,
      weapons: [{ type: 'fab500', count: 60 }, { type: 'kab1500', count: 12 }, { type: 'tsar', count: 1 }], flares: 40,
      cam: { dist: 86, height: 15, cockpit: [-0.5, 1.3, -21.6] },
      sound: { whine: [380, 1300, 0.035, 'sawtooth'], roar: [480, 0.7], rumble: [95, 0.9], ab: 1.3 },
      stats: 'Mach 2.05 · swing wing · 4 × NK-32'
    },
    {
      id: 'b2', name: 'B-2A Spirit', role: 'Stealth strategic bomber', origin: 'USA', price: 1200000,
      mass: 150000, S: 478, span: 52.4, length: 21.0,
      thrustDry: 308000, thrustAB: 0, machThrust: -0.15,
      CL0: 0.12, CLa: 4.4, alphaStall: 0.3, flapCL: 0.35, CD0: 0.0095, k: 0.062, CDw: 0.012,
      maxG: 2.4, minG: -1, rollRate: 0.5, pitchRate: 0.14, yawRate: 0.08, tauRoll: 0.6, tauPitch: 0.7,
      qRef: 3200, machLimit: 0.95, ceiling: 15200, wheelM: 1.5, wheelN: -6.3, gearH: 3.4, maxRot: 0.17, sinkLimit: 4.5, spool: 0.35,
      weapons: [{ type: 'b61', count: 4 }, { type: 'b83', count: 2 }, { type: 'mk84', count: 16 }, { type: 'mk82', count: 40 }, { type: 'gbu57', count: 2 }], flares: 0,
      cam: { dist: 70, height: 13, cockpit: [-0.6, 1.35, -7.6] },
      sound: { whine: [300, 900, 0.025, 'sine'], roar: [380, 0.5], rumble: [90, 0.8], ab: 0 },
      stats: 'Mach 0.95 · 16 × B61/B83 · 4 × F118-GE-100'
    }
    ,{
      // the fastest air-breathing crewed aircraft ever flown: Mach 3.3 at 85,000 ft
      id: 'sr71', name: 'SR-71A Blackbird', role: 'Mach 3 strategic reconnaissance', origin: 'USA', price: 1500000,
      mass: 62000, S: 170, span: 16.94, length: 32.74,
      thrustDry: 220000, thrustAB: 480000, machThrust: 0.7,
      CL0: 0.04, CLa: 2.7, alphaStall: 0.42, flapCL: 0.05, CD0: 0.0115, k: 0.1, CDw: 0.012,
      maxG: 3.2, minG: -1, rollRate: 1.5, pitchRate: 0.34, yawRate: 0.12, tauRoll: 0.3, tauPitch: 0.4,
      qRef: 6000, vq: 640, machLimit: 3.3, ceiling: 26000, wheelM: 3.6, wheelN: -8.6, gearH: 2.5, maxRot: 0.176, sinkLimit: 5, spool: 0.4,
      weapons: [], flares: 24,
      cam: { dist: 52, height: 9, cockpit: [0, 0.9, -11.0] },
      sound: { whine: [400, 1500, 0.03, 'sawtooth'], roar: [620, 0.7], rumble: [100, 0.9], ab: 1.5 },
      stats: 'Mach 3.3 · 85,000 ft · unarmed · 2 × J58 turbo-ramjets'
    }
    ,{
      // the fastest crewed aircraft of all: Mach 6.7 and 108 km high, dropped from a B-52 and landed on skids. js/x15.js flies it
      id: 'x15', name: 'North American X-15', role: 'Rocket research aircraft', origin: 'USA', price: 1400000, civil: true, drop: true,
      mass: 5900, S: 18.6, span: 6.8, length: 15.45, thrustDry: 0, thrustAB: 0, machThrust: 0, wet: 14200, thrust: 253500,
      CL0: 0.02, CLa: 3.3, alphaStall: 0.4, flapCL: 0.18, CD0: 0.034, k: 0.2, CDw: 0.05,
      maxG: 7, minG: -2, rollRate: 2.2, pitchRate: 0.5, yawRate: 0.14, tauRoll: 0.22, tauPitch: 0.3,
      qRef: 7000, machLimit: 6.7, ceiling: 108000, wheelM: 5.7, wheelN: -6, gearH: 1.33, maxRot: 0.15, sinkLimit: 5, spool: 1, landPay: 300000, landText: 'X-15 back on the ground',
      weapons: [], flares: 0, cam: { dist: 27, height: 4.4, cockpit: [0, 0.63, -4.42] },
      sound: { whine: [50, 80, 0, 'sine'], roar: [420, 0.9], rumble: [90, 1.0], ab: 1.5 },
      stats: 'Mach 6.7 · 108 km · 254 kN rocket engine'
    }
    ,{
      // the largest aircraft ever built: 88.4 m span, 84 m long, 640 t at take-off, six engines
      id: 'an225', name: 'Antonov An-225 Mriya', role: 'Heaviest aircraft ever built (civil cargo)', origin: 'Ukraine', price: 1800000, civil: true,
      mass: 450000, S: 905, span: 88.4, length: 84.0,
      thrustDry: 1377000, thrustAB: 0, machThrust: -0.5,
      CL0: 0.3, CLa: 5.4, alphaStall: 0.26, flapCL: 0.95, CD0: 0.02, k: 0.04, CDw: 0.09,
      maxG: 2.0, minG: -0.8, rollRate: 0.24, pitchRate: 0.09, yawRate: 0.06, tauRoll: 0.9, tauPitch: 0.9,
      qRef: 3000, machLimit: 0.72, ceiling: 11000, wheelM: 6.5, wheelN: -33.5, gearH: 4.45, maxRot: 0.082, sinkLimit: 4, spool: 0.26, cargo: 250, landPay: 90000,
      weapons: [], flares: 0,
      cam: { dist: 140, height: 26, cockpit: [-0.6, 2.55, -36.9] },
      sound: { whine: [200, 640, 0.08, 'sawtooth'], roar: [440, 0.6], rumble: [85, 0.8], ab: 0 },
      stats: '88.4 m span · 640 t · 6 × D-18T turbofans · 32 wheels'
    }
    ,{
      id: 'f117', name: 'Lockheed F-117A Nighthawk', role: 'Stealth attack aircraft', origin: 'USA', price: 480000,
      mass: 21000, S: 84.8, span: 13.21, length: 20.09,
      thrustDry: 96000, thrustAB: 0, machThrust: -0.1,
      CL0: 0.06, CLa: 2.7, alphaStall: 0.42, flapCL: 0.1, CD0: 0.0185, k: 0.16, CDw: 0.03,
      maxG: 6, minG: -2, rollRate: 2.2, pitchRate: 0.6, yawRate: 0.25, tauRoll: 0.22, tauPitch: 0.28,
      qRef: 5000, machLimit: 0.92, ceiling: 13700, wheelM: 1.5, wheelN: -5, gearH: 1.8, maxRot: 0.2, sinkLimit: 5, spool: 0.55,
      weapons: [{ type: 'gbu31', count: 2 }, { type: 'b61', count: 2 }], flares: 0,
      cam: { dist: 31, height: 6.2, cockpit: [0, 0.98, -5.35] },
      sound: { whine: [700, 2200, 0.025, 'sine'], roar: [600, 0.36], rumble: [130, 0.45], ab: 0 },
      stats: 'Mach 0.92 · invisible to radar · 2 × F404-F1D2'
    }
    ,{
      id: 'f14', name: 'Grumman F-14D Tomcat', role: 'Carrier fighter, swing wing', origin: 'USA', price: 340000,
      mass: 27000, S: 52.5, span: 19.55, length: 19.1,
      thrustDry: 143000, thrustAB: 240000, machThrust: 0.22,
      CL0: 0.12, CLa: 4.6, alphaStall: 0.42, flapCL: 0.6, CD0: 0.0195, k: 0.105, CDw: 0.025,
      maxG: 7.5, minG: -3, rollRate: 3.0, pitchRate: 0.85, yawRate: 0.36, tauRoll: 0.2, tauPitch: 0.24,
      qRef: 5000, machLimit: 2.34, ceiling: 16150, wheelM: 1.6, wheelN: -5.3, gearH: 2.35, maxRot: 0.167, sinkLimit: 7.5, spool: 0.6,
      weapons: [{ type: 'gbu12', count: 4 }, { type: 'mk84', count: 4 }], flares: 40,
      cam: { dist: 33, height: 6.2, cockpit: [0, 0.96, -5.7] },
      sound: { whine: [620, 2500, 0.045, 'sawtooth'], roar: [650, 0.58], rumble: [125, 0.62], ab: 1.05 },
      stats: 'Mach 2.34 · wings sweep by themselves · 2 × F110-GE-400'
    }
    ,{
      id: 'xb70', name: 'North American XB-70A Valkyrie', role: 'Mach 3 bomber prototype', origin: 'USA', price: 1600000,
      mass: 190000, S: 585, span: 32.0, length: 56.6,
      thrustDry: 510000, thrustAB: 800000, machThrust: 1.25,
      CL0: 0.05, CLa: 2.6, alphaStall: 0.42, flapCL: 0.05, CD0: 0.0098, k: 0.11, CDw: 0.005,
      maxG: 3, minG: -1, rollRate: 0.8, pitchRate: 0.2, yawRate: 0.1, tauRoll: 0.45, tauPitch: 0.55,
      qRef: 4600, vq: 640, machLimit: 3.1, ceiling: 23600, wheelM: 4.6, wheelN: -10.5, gearH: 4.5, maxRot: 0.12, sinkLimit: 4.5, spool: 0.4,
      weapons: [{ type: 'mk84', count: 14 }, { type: 'b61', count: 4 }], flares: 0,
      cam: { dist: 90, height: 16, cockpit: [-0.45, 1.42, -21.9] },
      sound: { whine: [380, 1400, 0.035, 'sawtooth'], roar: [520, 0.75], rumble: [92, 0.95], ab: 1.5 },
      stats: 'Mach 3.1 · wing tips fold down · 6 × YJ93-GE-3'
    }
    ,{
      id: 'concorde', name: 'Concorde', role: 'Supersonic airliner (civil)', origin: 'Europe', price: 1300000, civil: true,
      mass: 150000, S: 358, span: 25.6, length: 61.66,
      thrustDry: 560000, thrustAB: 680000, machThrust: 0.55,
      CL0: 0.05, CLa: 2.7, alphaStall: 0.42, flapCL: 0.08, CD0: 0.0112, k: 0.115, CDw: 0.006,
      maxG: 2.5, minG: -1, rollRate: 0.75, pitchRate: 0.19, yawRate: 0.1, tauRoll: 0.45, tauPitch: 0.55,
      qRef: 4400, vq: 600, machLimit: 2.04, ceiling: 18300, wheelM: 4.0, wheelN: -13, gearH: 5.0, maxRot: 0.162, sinkLimit: 4.5, spool: 0.4, landPay: 80000,
      weapons: [], flares: 0,
      cam: { dist: 96, height: 17, cockpit: [-0.45, 0.8, -23.1] },
      sound: { whine: [400, 1500, 0.04, 'sawtooth'], roar: [540, 0.72], rumble: [98, 0.9], ab: 1.3 },
      stats: 'Mach 2.04 · nose lowers for landing · 4 × Olympus 593'
    }
    ,{
      id: 'a380', name: 'Airbus A380-800', role: 'Largest airliner in the world (civil)', origin: 'Europe', price: 1400000, civil: true,
      mass: 420000, S: 845, span: 79.8, length: 72.7,
      thrustDry: 1360000, thrustAB: 0, machThrust: -0.5,
      CL0: 0.3, CLa: 5.3, alphaStall: 0.26, flapCL: 0.95, CD0: 0.0175, k: 0.043, CDw: 0.09,
      maxG: 2.2, minG: -0.9, rollRate: 0.28, pitchRate: 0.1, yawRate: 0.065, tauRoll: 0.85, tauPitch: 0.85,
      qRef: 3100, machLimit: 0.89, ceiling: 13100, wheelM: 3.6, wheelN: -29.4, gearH: 6.6, maxRot: 0.15, sinkLimit: 4, spool: 0.26, landPay: 95000,
      weapons: [], flares: 0,
      cam: { dist: 126, height: 25, cockpit: [-0.6, 0.85, -32.9] },
      sound: { whine: [190, 620, 0.06, 'sawtooth'], roar: [430, 0.55], rumble: [85, 0.72], ab: 0 },
      stats: 'Two full decks · 79.8 m span · 575 t · 4 × Trent 900'
    }
    ,{
      id: 'b747', name: 'Boeing 747-400', role: 'Jumbo jet (civil)', origin: 'USA', price: 900000, civil: true,
      mass: 300000, S: 525, span: 64.4, length: 70.7,
      thrustDry: 1100000, thrustAB: 0, machThrust: -0.5,
      CL0: 0.28, CLa: 5.2, alphaStall: 0.26, flapCL: 0.98, CD0: 0.018, k: 0.045, CDw: 0.035,
      maxG: 2.3, minG: -0.9, rollRate: 0.33, pitchRate: 0.11, yawRate: 0.07, tauRoll: 0.75, tauPitch: 0.8,
      qRef: 3200, machLimit: 0.92, ceiling: 13750, wheelM: 1.8, wheelN: -26.2, gearH: 5.5, maxRot: 0.149, sinkLimit: 4, spool: 0.28, landPay: 75000,
      weapons: [], flares: 0,
      cam: { dist: 116, height: 23, cockpit: [-0.55, 3.0, -30.6] },
      sound: { whine: [210, 700, 0.07, 'sawtooth'], roar: [460, 0.55], rumble: [90, 0.7], ab: 0 },
      stats: 'Mach 0.92 · the famous hump · 4 × CF6-80C2'
    }
    ,{
      id: 'rocket', name: 'Artemis Moon Rocket', role: 'Space launch vehicle', origin: 'USA', price: 2000000, civil: true, rocket: true,
      mass: 560000, S: 80, span: 16, length: 72, thrustDry: 14000000, thrustAB: 0,
      dryMass: 60000, fuelMass: 500000, thrust: 14000000, isp: 1100, cdA: 32,
      maxG: 4.5, rollRate: 0.7, machLimit: 25, ceiling: 1e9, gearH: 37,
      weapons: [], flares: 0,
      cam: { dist: 190, height: 0, cockpit: [0, 1.4, -30] },
      sound: { whine: [50, 80, 0.0, 'sine'], roar: [320, 1.0], rumble: [75, 1.3], ab: 1.6 },
      stats: 'To the Moon · 14,000 kN thrust · 500 t of propellant'
    }
    ,{
      // A330 wings, engines and lower fuselage under an 8.8 m wide cargo hold, painted as a smiling beluga whale; the cockpit sits below the cargo floor
      id: 'beluga', name: 'Airbus BelugaXL (A330-743L)', role: 'Oversize cargo transport (civil)', origin: 'Europe', price: 500000, civil: true,
      mass: 185000, S: 361.6, span: 60.3, length: 63.1,
      thrustDry: 632000, thrustAB: 0, machThrust: -0.5,
      CL0: 0.28, CLa: 5.4, alphaStall: 0.26, flapCL: 0.95, CD0: 0.041, k: 0.037, CDw: 0.1,
      maxG: 2.3, minG: -0.9, rollRate: 0.3, pitchRate: 0.11, yawRate: 0.07, tauRoll: 0.8, tauPitch: 0.8,
      qRef: 3100, machLimit: 0.69, ceiling: 11000, wheelM: 1.6, wheelN: -20.3, gearH: 4.9, maxRot: 0.139, sinkLimit: 4, spool: 0.27, cargo: 50.5, landPay: 60000,
      weapons: [], flares: 0,
      cam: { dist: 104, height: 21, cockpit: [-0.5, -0.1, -24.2] },
      sound: { whine: [210, 680, 0.075, 'sawtooth'], roar: [470, 0.52], rumble: [92, 0.62], ab: 0 },
      stats: 'Mach 0.69 · 50.5 t payload · 2,209 m³ hold · 2 × Trent 700'
    },
    {
      // number 247 of the 1st Fighter Squadron with the falcon on its fin; modelled in Blender (js/f16jo.js)
      id: 'f16jo', name: 'F-16AM Royal Jordanian Air Force', role: 'Multirole fighter', origin: 'Jordan', price: 250000, ownPaint: true,
      mass: 11600, S: 27.87, span: 9.96, length: 15.03,
      thrustDry: 65000, thrustAB: 106000, machThrust: 0.12,
      CL0: 0.08, CLa: 4.0, alphaStall: 0.44, flapCL: 0.45, CD0: 0.0185, k: 0.115, CDw: 0.021,
      maxG: 9, minG: -3, rollRate: 4.5, pitchRate: 1.0, yawRate: 0.35, tauRoll: 0.13, tauPitch: 0.21,
      qRef: 5400, machLimit: 2.0, ceiling: 15240, wheelM: 1.57, wheelN: -2.36, gearH: 2.0, maxRot: 0.2, sinkLimit: 6, spool: 0.6,
      weapons: [{ type: 'mk82', count: 12 }, { type: 'mk84', count: 4 }], flares: 30,
      cam: { dist: 26, height: 5, cockpit: [0, 0.94, -3.15] },
      sound: { whine: [1500, 5200, 0.07, 'sine'], roar: [1300, 0.3], rumble: [150, 0.3], ab: 0.9 },
      stats: 'Mach 2.0 · 9 g · 1 × F100-PW-220E'
    },
    // helicopters: shapes from Blender (tools/heli), flight in js/heliflight.js. heli: top speed and climb in m/s, steepest bank and nose-down tilt (radians), push of the
    // propellers (m/s2), how quickly it answers; snd: blades a second, loudness, tone of the tail rotor, loudness
    {
      id: 'apache', name: 'AH-64E Apache', role: 'Attack helicopter', origin: 'USA', price: 0, ownPaint: true,
      mass: 8000, span: 14.63, length: 15.05, S: 168, machLimit: 0.24, ceiling: 6100, maxG: 3.5, minG: -0.5, gearH: 2.05, wheelM: -0.9, wheelN: 9.8, maxRot: 0.2, sinkLimit: 6,
      thrustDry: 113796, thrustAB: 0,
      heli: { see: 1, v: 81, climb: 13, bank: 0.98, tilt: 0.44, trim: 0.2, wn: 4.6, wy: 3.4, yaw: 1.3, spool: 1, sit: 7, snd: [19.3, 0.62, 94, 0.05] },
      weapons: [{ type: 'hydra', count: 38 }, { type: 'hellfire', count: 16 }, { type: 'm230', count: 600 }], flares: 60,
      cam: { dist: 25, height: 5.0, cockpit: [0, 0.85, -1.53] },
      sound: { whine: [1100, 3600, 0.03, 'sine'], roar: [900, 0.14], rumble: [90, 0.2], ab: 0 },
      stats: '293 km/h · 30 mm gun, rockets, Hellfire · 2 × T700'
    },
    {
      id: 'blackhawk', name: 'MH-60M Black Hawk', role: 'Armed special operations helicopter', origin: 'USA', price: 90000, ownPaint: true,
      mass: 9500, span: 16.36, length: 17.1, S: 210, machLimit: 0.24, ceiling: 5800, maxG: 3, minG: -0.5, gearH: 2.0, wheelM: -1.3, wheelN: 8.7, maxRot: 0.2, sinkLimit: 6,
      thrustDry: 125813, thrustAB: 0,
      heli: { v: 82, climb: 12, bank: 0.9, tilt: 0.42, trim: 0.19, wn: 4.1, wy: 3, yaw: 1.15, spool: 1, snd: [17.2, 0.66, 79, 0.05] },
      weapons: [{ type: 'hydra', count: 38 }, { type: 'hellfire', count: 8 }, { type: 'm230', count: 600 }], flares: 60,
      cam: { dist: 28, height: 5.6, cockpit: [-0.5, -0.07, -3.4] },
      sound: { whine: [1000, 3300, 0.032, 'sine'], roar: [850, 0.15], rumble: [85, 0.22], ab: 0 },
      stats: '295 km/h · 30 mm gun, rockets, Hellfire · 2 × T700'
    },
    {
      id: 'chinook', name: 'CH-47F Chinook', role: 'Heavy transport helicopter', origin: 'USA', price: 120000, ownPaint: true, cargo: 10, landPay: 45000, landText: 'Troops and cargo delivered',
      mass: 15000, span: 18.28, length: 15.7, S: 262, machLimit: 0.25, ceiling: 6000, maxG: 2.5, minG: -0.5, gearH: 2.45, wheelM: 4.6, wheelN: -2.0, maxRot: 0.2, sinkLimit: 6,
      thrustDry: 220725, thrustAB: 0,
      heli: { v: 84, climb: 11, bank: 0.72, tilt: 0.36, trim: 0.16, wn: 3, wy: 2.2, yaw: 0.9, spool: 0.8, snd: [22.5, 0.85, 45, 0.03] },
      weapons: [], flares: 60,
      cam: { dist: 36, height: 7.2, cockpit: [-0.55, -0.19, -6.42] },
      sound: { whine: [800, 2500, 0.035, 'sine'], roar: [700, 0.2], rumble: [70, 0.3], ab: 0 },
      stats: '302 km/h · lifts 10 t · 2 rotors, no tail rotor'
    },
    {
      id: 'h145', name: 'Airbus H145 air ambulance', role: 'Rescue helicopter (civil)', origin: 'Europe', price: 60000, civil: true, ownPaint: true, landPay: 50000, landText: 'Patient brought in safely',
      mass: 3600, span: 10.80, length: 11.7, S: 92, machLimit: 0.22, ceiling: 6000, maxG: 3, minG: -0.5, gearH: 1.65, wheelM: 0.3, wheelN: -2.7, maxRot: 0.2, sinkLimit: 6,
      thrustDry: 49442, thrustAB: 0,
      heli: { v: 74, climb: 11, bank: 0.95, tilt: 0.42, trim: 0.18, wn: 5.4, wy: 4, yaw: 1.5, spool: 1.15, skid: 1, snd: [31.9, 0.42, 533, 0.02] },
      weapons: [], flares: 0,
      cam: { dist: 20, height: 4.0, cockpit: [0.36, 0.01, -2.52] },
      sound: { whine: [1500, 4600, 0.028, 'sine'], roar: [1000, 0.1], rumble: [110, 0.12], ab: 0 },
      stats: '268 km/h · 5 blades, shrouded tail fan · 2 × Arriel'
    },
    {
      id: 'jetranger', name: 'Bell 206 JetRanger', role: 'Light helicopter (civil)', origin: 'USA', price: 0, civil: true, ownPaint: true, landPay: 40000, landText: 'Passengers delivered safely',
      mass: 1300, span: 10.16, length: 9.85, S: 81, machLimit: 0.18, ceiling: 4100, maxG: 2.5, minG: -0.5, gearH: 1.5, wheelM: 0.45, wheelN: -1.65, maxRot: 0.2, sinkLimit: 6,
      thrustDry: 15941, thrustAB: 0,
      heli: { v: 61, climb: 8, bank: 0.85, tilt: 0.38, trim: 0.17, wn: 5, wy: 3.6, yaw: 1.4, spool: 1.2, skid: 1, snd: [13.1, 0.6, 85, 0.03] },
      weapons: [], flares: 0,
      cam: { dist: 18, height: 3.6, cockpit: [0.32, 0, -1.53] },
      sound: { whine: [1700, 5200, 0.03, 'sine'], roar: [1100, 0.08], rumble: [120, 0.1], ab: 0 },
      stats: '222 km/h · 2 blades · 1 × Allison 250'
    },
    {
      id: 'raider', name: 'Sikorsky S-97 Raider', role: 'High-speed attack helicopter', origin: 'USA', price: 220000, ownPaint: true,
      mass: 4900, span: 10.36, length: 10.9, S: 84, machLimit: 0.35, ceiling: 7000, maxG: 4.5, minG: -0.5, gearH: 1.6, wheelM: -0.53, wheelN: 3.73, maxRot: 0.2, sinkLimit: 6,
      thrustDry: 81717, thrustAB: 0,
      heli: { v: 118, climb: 18, bank: 1.12, tilt: 0.44, trim: 0.05, prop: 4.4, wn: 6, wy: 4.4, yaw: 1.7, spool: 1.15, fold: 1, sit: 2, snd: [28, 0.5, 280, 0.045] },
      weapons: [{ type: 'hydra', count: 28 }, { type: 'hellfire', count: 8 }, { type: 'm230', count: 500 }], flares: 60,
      cam: { dist: 22, height: 4.4, cockpit: [0.42, 0.2, -2.43] },
      sound: { whine: [1300, 4300, 0.034, 'sine'], roar: [1000, 0.16], rumble: [100, 0.2], ab: 0 },
      stats: '425 km/h · two rotors on one mast, pusher propeller'
    },
    {
      id: 'x3', name: 'Eurocopter X³', role: 'Fastest helicopter: 472 km/h (civil)', origin: 'Europe', price: 260000, civil: true, ownPaint: true, landPay: 50000, landText: 'Passengers delivered safely',
      mass: 5200, span: 12.60, length: 12.0, S: 125, machLimit: 0.39, ceiling: 6500, maxG: 4, minG: -0.5, gearH: 1.72, wheelM: 1.15, wheelN: -2.9, maxRot: 0.2, sinkLimit: 6,
      thrustDry: 81619, thrustAB: 0,
      heli: { v: 131, climb: 20, bank: 1.08, tilt: 0.4, trim: 0.04, prop: 4.8, wn: 5.4, wy: 4, yaw: 1.5, spool: 1.1, fold: 1, snd: [28.3, 0.45, 142, 0.05] },
      weapons: [], flares: 0,
      cam: { dist: 24, height: 4.8, cockpit: [0.42, 0.18, -2.73] },
      sound: { whine: [1400, 4500, 0.034, 'sine'], roar: [1000, 0.15], rumble: [100, 0.18], ab: 0 },
      stats: '472 km/h · two propellers on short wings · 2 × RTM322'
    }
  ];
  G.aircraftById = (id) => G.AIRCRAFT.find((a) => a.id === id);
})();
