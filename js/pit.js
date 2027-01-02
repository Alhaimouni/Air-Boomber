// Cockpits modelled in Blender after the real ones (tools/cockpit): one mesh of everything that stands still with its printed panels and baked shade,
// and on top of it what moves: needles, the horizon ball, compass cards, lit displays, stick, throttle and the landing gear lever.
// A cockpit is fetched when its aircraft is chosen; until it is there, or if it cannot be had, the plain interior of js/cockpit.js is used.
//   G.Cockpits.need(id)  K.realPit(id) -> builds it into the cockpit group; G.Cockpits.draw(g) draws its displays
(function () {
  'use strict';
  const T = THREE, K = G.AF, V3 = T.Vector3, clamp = G.clamp, VER = 2, OF = { f16jo: 'f16am', f16: 'f16c', f22: 'f22', f35: 'f35', f14: 'f14d', x29: 'x29', su27: 'su27', mig29: 'mig29', su57: 'su57', su47: 'su47', typhoon: 'typhoon', rafale: 'rafale', j20: 'j20', a10: 'a10c', f117: 'f117', sr71: 'sr71', b52: 'b52', b1: 'b1b', b2: 'b2', xb70: 'xb70', tu160: 'tu160', a320: 'a320', beluga: 'beluga', a380: 'a380', b747: 'b747', concorde: 'concorde', an225: 'an225', apache: 'ah64', blackhawk: 'uh60', chinook: 'ch47', h145: 'h145', jetranger: 'b206', raider: 's97', x3: 'x3', x15: 'x15', rocket: 'orion', maks: 'maks', laguna: 'laguna' }, DIRT = { laguna: 0.3, orion: 0.25, f22: 0.45, f35: 0.3, su57: 0.35, rafale: 0.45, j20: 0.4, typhoon: 0.7 }, all = {};
  const pic = (src, srgb) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new T.Texture(i); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; (i.decode ? i.decode() : Promise.resolve()).then(() => ok(t), () => ok(t)); }; i.onerror = no; i.src = src; });
  const C = G.Cockpits = {
    has: (id) => !!OF[id], ready: (id) => !!(all[OF[id]] && all[OF[id]].data),
    need(id) {
      const n = OF[id]; if (!n) return Promise.resolve(false); const e = all[n] || (all[n] = { id: n }); if (e.wait) return e.wait; const u = 'img/cockpit/' + n, v = '?v=' + VER;
      return (e.wait = Promise.all([fetch(u + '.bin' + v).then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }), pic(u + '.webp' + v, true), pic(u + '-shade.webp' + v, false)])
        .then((r) => { const k = new Uint32Array(r[0], 0, 1)[0]; e.bin = r[0]; e.off = 4 + k; e.pic = r[1]; e.shade = r[2]; e.data = JSON.parse(new TextDecoder().decode(new Uint8Array(r[0], 4, k))); return true; })
        .catch((err) => { console.warn('No cockpit for ' + id, err); setTimeout(() => { e.wait = null; }, 20000); return false; }));
    },
    // the aircraft is already flying with the plain interior when the real one arrives
    later(model, s, current) { if (!C.has(s.id) || C.ready(s.id)) return; C.need(s.id).then((ok) => { if (!ok || !current()) return; const ud = model.userData; model.remove(ud.cockpit, ud.fp); ud.fp.traverse((o) => { if (o.isMesh) o.visible = false; }); K.addCockpit(model, s); K.dress(model, ud.fp); }); }
  };

  // ---------- the displays: one canvas for each cockpit (its places come with the cockpit file), redrawn ten times a second. What is on a place follows
  // from its name: 'L:text|when|colour' a light, 'N:value:digits:colour:decimals' a counter, 'B:value:from:to' a moving bar, or a page of PAGES in js/pitpages.js
  const lb = C.show = { f: 0 }, MONO = C.MONO = (px) => 'bold ' + px + 'px "DejaVu Sans Mono", Consolas, monospace', SANS = C.SANS = (px) => 'bold ' + px + 'px Arial, sans-serif';
  const COL = C.COL = { w: '#e6efe8', g: '#58f07a', c: '#5fe0ff', y: '#ffd84a', r: '#ff5a48', a: '#ffb040', b: '#6aa8ff', k: '#0a0a0a', m: '#ff86e8' };
  const flow = C.flow = (f) => 900 + 8200 * Math.pow(f.rpm, 3) * clamp(f.throttle * 1.2, 0.1, 1) + f.ab * 34000, fuelLeft = C.fuel = () => Math.max(900, 6972 - lb.f);
  // every number an instrument can show
  const values = C.values = function (g) {
    const f = g.flight, e = f.euler(), v = lb.v || (lb.v = {}), kt = f.ias * G.KTS, alt = f.pos.y * G.FT, fu = fuelLeft(), T0 = G.Sky && G.Sky.hours != null ? G.Sky.hours : 10, hdg = ((-e.y * 57.2958) % 360 + 360) % 360, home = lb.home = g.mission && g.mission.rtb || g.landNav && g.landNav.rtb || g.homeAp, n1 = clamp((f.rpm - 0.1) / 0.9, 0, 1), dead = f.health < 25;
    v.ias = Math.max(0, kt); v.iasV = ((kt % 100) + 100) % 100; v.kmh = f.ias * 3.6; v.mach = f.mach; v.alt = ((alt % 1000) + 1000) % 1000; v.ft = alt; v.m = f.pos.y; v.mV = ((f.pos.y % 1000) + 1000) % 1000; v.km = f.pos.y / 1000; v.ralt = Math.max(0, f.agl * G.FT); v.raltm = Math.max(0, f.agl); v.raltc = Math.min(5000, v.ralt); v.vvi = clamp(f.vel.y * 0.19685, -6, 6); v.vvim = clamp(f.vel.y, -200, 200); v.fpm = f.vel.y * 196.85;
    v.aoa = f.onGround && f.V < 30 ? 0 : f.alpha * 57.3; v.aoau = clamp(v.aoa * 1.2 + 3, 0, 30); v.g = f.nz; v.yaw = f.w ? -f.w.y * 57.3 : 0; v.slip = f.beta ? f.beta * 57.3 : 0; v.oil = 12 + 42 * f.rpm; v.noz = f.ab > 0.02 ? 25 + 70 * f.ab : clamp(75 - 95 * f.rpm, 6, 75); v.rpm = 62 + 40 * n1; v.rpm0 = 100 * f.rpm; v.ftit = 380 + 480 * f.rpm + 60 * f.ab; v.egt = 300 + 420 * f.rpm + 50 * f.ab; v.ff = flow(f); v.ffk = v.ff / 1000; v.ffkg = v.ff * 0.4536; v.epr = 1 + 0.65 * f.rpm * f.throttle; v.nr = 100 * f.rpm; v.tq = 100 * f.throttle * f.rpm; v.tgt = 320 + 300 * f.rpm + 220 * f.throttle; // rotor speed, torque and turbine heat of a helicopter
    v.hydA = dead ? 0.6 : 3.05; v.hydB = f.health < 15 ? 0.4 : 3.1; v.hyd = v.hydA * 1000; v.hydk = dead ? 40 : 210; v.fuel = fu * 0.0049; v.fuel2 = fu * 0.0043; v.fuelk = fu / 1000; v.fuelt = fu; v.fuelkg = fu * 0.4536; v.fuelton = fu * 0.0009; v.fuelfwd = fu * 0.43; v.fuelaft = fu * 0.2; v.epu = 100; v.cabin = clamp(alt < 8000 ? alt / 1000 : alt < 23000 ? 8 : 8 + (alt - 23000) * 0.00045, 0, 50); v.cabinkm = v.cabin * 0.3048; v.oxy = 430; v.oxyl = 9; v.volts = 28; v.amps = 90; v.brakep = f.brake > 0.01 ? 2.2 : 0.1; v.brakeT = f.brakeTemp || 0;
    v.flap = f.flaps * 30; v.flap1 = f.flaps; v.gear = f.gear; v.canard = clamp(-v.aoa * 1.2 + (f.ctl ? f.ctl.pitch || 0 : 0) * 12, -60, 30); v.sweep = clamp(20 + (f.mach - 0.6) * 90, 20, 68); v.hdg = hdg; v.pitch = e.x * 57.3; v.gs = Math.hypot(f.vel.x, f.vel.z) * G.KTS; v.tas = f.V * G.KTS; v.thr = f.throttle * 100; v.ab = f.ab;
    v.dme = home ? Math.hypot(home.x - f.pos.x, home.z - f.pos.z) / 1852 : 0; v.dmekm = v.dme * 1.852; v.brg = home ? (Math.atan2(home.x - f.pos.x, f.pos.z - home.z) * 57.2958 + 360) % 360 : 0; v.flr = g.flares; v.chaff = 60; v.hh = T0 % 24 | 0; v.mm = (T0 % 1) * 60 | 0; v.ss = (performance.now() / 1000 | 0) % 60; v.hhmm = v.hh * 100 + v.mm; v.wpn = 0; { const w = g.currentWeapon ? g.currentWeapon() : null; if (w) v.wpn = w.count; lb.w = w; }
    v.bank = 180 - e.z * 57.29578; v.bank0 = -e.z * 57.29578; v.crs = v.brg - hdg; v.brgm = v.brg; v.hour = (T0 % 12) * 30; v.minute = (T0 % 1) * 360; v.second = v.ss * 6; lb.e = e; return v;
  };
  // when a light is on
  const WHEN = { off: () => false, on: () => true, fire: (f) => f.health < 35, engine: (f) => f.health < 50, hyd: (f) => f.rpm < 0.25 || f.health < 25, flcs: (f) => f.health < 20, hurt: (f) => f.health < 70, elec: (f) => f.health < 50, hot: (f) => f.ab > 0.9 && f.health < 60, brake: (f) => f.brakeTemp > 520, stall: (f) => f.stalled, ab: (f) => f.ab > 0.05, nws: (f) => f.onGround && f.V < 40,
    cfg: (f) => !f.onGround && f.gear < 0.5 && f.agl < 150 && f.ias * G.KTS < 190 && f.vel.y < -1, aoahi: (f, v) => f.gear > 0.9 && !f.onGround && v.aoa > 12, aoaok: (f, v) => f.gear > 0.9 && !f.onGround && v.aoa > 9 && v.aoa < 14, aoalo: (f, v) => f.gear > 0.9 && !f.onGround && v.aoa < 11, msl: (f, v, g) => (g.missiles || []).length > 0 && lb.slow, sam: (f, v, g) => lb.near, brk: (f) => f.brake > 0.05 && !f.onGround, flap: (f) => f.flaps > 0.02, gearup: (f) => f.gear < 0.01, parking: (f) => f.onGround && f.V < 1, gearm: (f) => f.gear > 0.001 && f.gear < 0.999, gear: (f) => f.gear >= 0.999,
    master: (f) => (f.health < 70 || f.brakeTemp > 520 || f.stalled || f.gearOver || f.flapOver) && lb.slow, lowalt: (f) => f.agl < 60 && !f.onGround && f.gear < 0.5 };
  C.draw = function (g) {
    const D = g.model.userData.cp.real.D, e = g.model.userData.cp.real.e, x = e.cv.getContext('2d'), f = g.flight, v = values(g); lb.now = performance.now() / 1000; lb.slow = lb.now % 1 < 0.5; lb.g = g; lb.f2 = f;
    const sn = Math.sin(v.hdg / 57.2958), cs = Math.cos(v.hdg / 57.2958); lb.rel = (wx, wz) => { const dx = wx - f.pos.x, dn = f.pos.z - wz; return [dx * cs - dn * sn, dx * sn + dn * cs]; }; // right and ahead of the nose, metres
    lb.sams = g.world && g.world.sams ? g.world.sams.filter((q) => q.alive) : []; lb.near = lb.sams.some((s) => Math.hypot(s.x - f.pos.x, s.z - f.pos.z) < 14000); const pick = lb.w ? lb.w.def.short : ''; if (pick !== lb.pick) { lb.pick = pick; lb.picked = lb.now; }
    const P = C.P = { x, txt(s, px, py, size, col, al) { x.font = MONO(size); x.fillStyle = col || COL.w; if (al) x.textAlign = al; x.fillText(s, px, py); }, ring(px, py, r, col, lw) { x.strokeStyle = col; x.lineWidth = lw || 2; x.beginPath(); x.arc(px, py, r, 0, 7); x.stroke(); }, arc(px, py, r, a, b, col, lw) { x.strokeStyle = col; x.lineWidth = lw || 2; x.beginPath(); x.arc(px, py, r, (a - 90) / 57.2958, (b - 90) / 57.2958); x.stroke(); }, line(a, col, lw) { x.strokeStyle = col; x.lineWidth = lw || 2; x.beginPath(); a.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); }, fill(a, col) { x.fillStyle = col; x.beginPath(); a.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.fill(); }, rect(a, b, w, h, col, lw) { if (lw) { x.strokeStyle = col; x.lineWidth = lw; x.strokeRect(a, b, w, h); } else { x.fillStyle = col; x.fillRect(a, b, w, h); } } };
    const names = e.names || (e.names = Object.keys(D.tiles)); e.turn = (e.turn || 0) + 1;
    names.forEach((n, i) => {
      const t = D.tiles[n], page = C.PAGES[n.split(':')[0]], big = t[2] * t[3] > 60000; if (big && e.seen && (i + e.turn) % 2) return; // the large pages take turns
      let W = t[2], H = t[3], k = 1; const ds = page && page.w; if (ds) { k = t[2] / ds; W = ds; H = t[3] / k; }
      x.save(); x.beginPath(); x.rect(t[0], t[1], t[2], t[3]); x.clip(); x.translate(t[0], t[1]); if (k !== 1) x.scale(k, k); x.fillStyle = page && page.bg || '#020403'; x.fillRect(0, 0, W, H); x.textBaseline = 'middle'; x.textAlign = 'center';
      if (n[1] === ':' && n[0] === 'L') lamp(x, n.slice(2).split('|'), W, H, f, v, g);
      else if (n[1] === ':' && n[0] === 'N') { const q = n.split(':'), dec = +q[4] || 0, neg = v[q[1]] < 0, c = q[3] || 'w', m = Math.pow(10, +q[2]) - 1, r = Math.min(m, Math.abs(v[q[1]] || 0) * Math.pow(10, dec)); let s = String(Math.round(c === 'w' && +q[2] > 3 && !dec ? Math.round(r / 10) * 10 : r)).padStart(+q[2], c === 'w' ? '0' : ' '); if (dec) s = s.slice(0, -dec).replace(/ $/, '0') + '.' + s.slice(-dec).replace(/ /g, '0'); if (neg) s = '-' + s.trim(); if (c === 'W') { x.fillStyle = '#e8e8e2'; x.fillRect(0, 0, W, H); } x.font = MONO(Math.min(H * 0.92, W / (s.length * 0.62))); x.fillStyle = c === 'W' ? '#0a0a0a' : COL[c] || COL.w; x.fillText(s, W / 2, H / 2 + 1); }
      else if (n[1] === ':' && n[0] === 'B') { const q = n.split(':'), r = clamp((v[q[1]] - q[2]) / (q[3] - q[2]), 0, 1); x.fillStyle = '#e9efe9'; x.fillRect(0, H * (1 - r), W, H * r); }
      else if (page) { try { page.draw(P, W, H, v, f, g, n); } catch (err) { if (!page.bad) { page.bad = 1; console.error('display ' + n, err); } } } else if (!e['no' + n]) { e['no' + n] = 1; console.warn('no display ' + n); }
      x.restore();
    }); e.seen = 1; e.tex.needsUpdate = true;
  };
  function lamp(x, q, W, H, f, v, g) {
    const lit = q[1] && (q[1].startsWith('gear') && q[1].length === 5 && q[1] !== 'gearm' ? f.gear >= 0.999 : (WHEN[q[1]] || WHEN.off)(f, v, g)), c = q[2] || 'a';
    if (c === 'dot') { x.fillStyle = lit ? '#3dff6a' : f.gear > 0.001 && lb.slow && q[1].startsWith('gear') ? '#6a2018' : '#11241a'; x.beginPath(); x.arc(W / 2, H / 2, Math.min(W, H) * 0.44, 0, 7); x.fill(); return; }
    const a = q[0].split('\n'), n = a.length, glow = c[0] === 'G'; let long = 1; a.forEach((t) => { long = Math.max(long, t.length); }); const size = Math.min(H * (glow ? 0.78 : 0.7) / n, W * 1.45 / long); x.font = SANS(size);
    if (glow) { x.fillStyle = '#0a0b0b'; x.fillRect(0, 0, W, H); x.fillStyle = lit ? COL[c[1]] : '#2b2e2c'; } else { x.fillStyle = lit ? COL[c] : '#0e0f10'; x.fillRect(0, 0, W, H); x.fillStyle = lit ? '#12100a' : '#565a56'; }
    a.forEach((t, i) => x.fillText(t, W / 2, H / 2 + 1 + (i - (n - 1) / 2) * size * 1.06, W - 3));
  }
  C.when = (k, f, v, g) => (WHEN[k] || WHEN.off)(f, v, g);

  // ---------- the printed and shaded surface. Every vertex carries: its place on the sheet and on the baked shade (pu), and roughness, metal, shade, wear (pm)
  function paint(e) {
    if (e.mat) return e.mat; const m = e.mat = new T.MeshStandardMaterial({ map: e.pic, vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 0.55 });
    m.userData.cabinKey = 'pit'; m.userData.cabin = (sh) => {
      sh.uniforms.tShade = { value: e.shade }; sh.uniforms.uDirt = { value: DIRT[e.id] ?? 1 };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 pl; attribute float pb; attribute vec4 pm; varying vec3 vPl; varying vec4 vPm;').replace('#include <project_vertex>', '#include <project_vertex>\nvPl = vec3(pl, pb); vPm = pm;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tShade; uniform float uDirt; varying vec3 vPl; varying vec4 vPm; vec4 gPit; float gInk;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 s = texture2D(tShade, vPl.xy).rgb; s.b = mix(0.5, s.b, uDirt); float b = step(0.5, vPl.z), worn = b * vPm.w * smoothstep(0.30, 0.75, s.g * 1.5 + (s.b - 0.5) * 1.6); vec3 q = sampledDiffuseColor.rgb; gInk = smoothstep(0.30, 0.62, min(q.r, min(q.g, q.b))) * step(vColor.r, 1.01) * step(0.98, vColor.r);
            diffuseColor.rgb *= mix(1.0, 0.84 + 0.32 * smoothstep(0.25, 0.75, s.b), b * (1.0 - gInk)); diffuseColor.rgb += b * (1.0 - gInk) * vec3(0.020, 0.018, 0.015) * smoothstep(0.52, 0.72, s.b); diffuseColor.rgb *= 1.0 + 0.7 * (1.0 - smoothstep(0.0, 0.16, dot(diffuseColor.rgb, vec3(0.333)))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.31, 0.32), worn * 0.7); gPit = vec4(mix(vPm.z, s.r, b), worn, s.b, b); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPm.x + gPit.w * (gPit.z - 0.5) * 0.35 - gPit.y * 0.2, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vPm.y, gPit.y * 0.7);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += gInk * vec3(0.26, 0.47, 0.30) * uWx[${G.WX.S0}].w;`) // the printing is lit from behind at night
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float a = gPit.x * gPit.x; reflectedLight.indirectDiffuse *= mix(a, 1.0, 0.12); reflectedLight.indirectSpecular *= a; reflectedLight.directDiffuse *= mix(1.0, gPit.x, 0.35); reflectedLight.directSpecular *= gPit.x; }');
    };
    return m;
  }
  const arr = (e, o, Ty, n) => new Ty(e.bin, e.off + o, n);
  function geometry(e, p) {
    if (e[p.g]) return e[p.g]; const g = new T.BufferGeometry(), n = p.n, k = e.data.r, P = arr(e, p.p, Int16Array, n * 3), f = new Float32Array(n * 3), U = arr(e, p.u, Uint16Array, n * 4), C4 = arr(e, p.k, Uint8Array, n * 4), M = arr(e, p.m, Uint8Array, n * 4), u = new Uint16Array(n * 2), l = new Uint16Array(n * 2), c = new Float32Array(n * 3), b = new Uint8Array(n);
    for (let i = 0; i < n * 3; i++) f[i] = P[i] / 32767 * k; for (let i = 0; i < n; i++) { u[i * 2] = U[i * 4]; u[i * 2 + 1] = U[i * 4 + 1]; l[i * 2] = U[i * 4 + 2]; l[i * 2 + 1] = U[i * 4 + 3]; for (let j = 0; j < 3; j++) { const q = C4[i * 4 + j] / 255; c[i * 3 + j] = q * q; } b[i] = C4[i * 4 + 3]; }
    g.setAttribute('position', new T.BufferAttribute(f, 3)); g.setAttribute('normal', new T.BufferAttribute(arr(e, p.a, Int8Array, n * 3), 3, true)); g.setAttribute('uv', new T.BufferAttribute(u, 2, true)); g.setAttribute('pl', new T.BufferAttribute(l, 2, true)); g.setAttribute('pb', new T.BufferAttribute(b, 1, true)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('pm', new T.BufferAttribute(M, 4, true)); g.setIndex(new T.BufferAttribute(arr(e, p.x, p.big ? Uint32Array : Uint16Array, p.i), 1)); return (e[p.g] = g);
  }
  const basis = (R) => new T.Matrix4().set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
  // flat faces in one piece: [matrix, [[x, y], ...], [[u, v], ...]]
  function faces(list) { const pos = [], nor = [], uv = [], idx = [], v = new V3(); list.forEach((q) => { const o = pos.length / 3, n = new V3(q[0].elements[8], q[0].elements[9], q[0].elements[10]); q[1].forEach((p, i) => { v.set(p[0], p[1], 0).applyMatrix4(q[0]); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(q[2] ? q[2][i][0] : 0, q[2] ? q[2][i][1] : 0); }); for (let i = 1; i < q[1].length - 1; i++) idx.push(o, o + i, o + i + 1); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  const inter = (m, v) => { const a = m[0], b = m[1]; if (v <= a[0]) return b[0]; for (let i = 1; i < a.length; i++) if (v <= a[i]) return b[i - 1] + (b[i] - b[i - 1]) * (v - a[i - 1]) / (a[i] - a[i - 1]); return b[b.length - 1]; };

  const FREE = { alt: 0.36, iasV: 3.6, mV: 0.36 }, DIRECT = { bank: 1, bank0: 1, crs: 1, brg: 1, hour: 1, minute: 1, second: 1 }; // needles that go round and round, and those whose value is their angle
  // the controls of a flight deck for two: both pilots' wheel or stick, the thrust, flap and speed brake levers, the other pilot, and the window panes
  function deck(c, P, s, h, F, mesh, D) {
    const k = F.deck, cx = k.cx, S = F.stick, civ = !!s.civil, put = (n, x, y, z, par) => { const g = new T.Group(); g.add(mesh(n)); g.position.set(x, y, z); (par || c).add(g); return g; }, side = k.hand === 'side', zc = -0.13;
    h.body(0.2); P.stickK = S.k; const both = (x, me) => { const g = put('stick', x + (side && !me ? -k.stick[0] : k.stick[0]), k.stick[1], k.stick[2] + (me ? 0 : zc)); return [g, k.wheel ? put('wheel', k.wheel[0], k.wheel[1], k.wheel[2], g) : null]; };
    const a = both(0, true), b = both(cx * 2, false); P.stick = a[0]; P.stick2 = b[0]; if (k.wheel) { P.wheel = a[1]; P.wheel2 = b[1]; }
    P.co = h.copilot({ tint: k.tint, x: cx * 2, cx, top: k.over, flapX: k.flapX, ped: k.ped, gear: D.gear && [D.gear.dn[0] - cx, D.gear.dn[1] + 0.02, D.gear.dn[2] + 0.06] }); P.sill = F.sill;
    if (k.coll) { h.arm(1, P.stick, [0, k.gy, 0], [0, 0, 0], { stick: 1, trig: 1 }, { out: S.out }); collective(c, P, h, k, mesh, cx * 2); } else {
    if (k.wheel) P.turn = h.arm(-1, P.wheel, [-0.168, 0.045, 0], [0, 0, 0], { r: 0.0175, short: 1 }, { turn: 1 }); else h.arm(-1, P.stick, [0, k.gy, 0], [0, 0, 0], { stick: 1, trig: 1 }, side ? { out: 0.35 } : undefined);
    P.levers = k.levers.map((x) => put('lever', cx + x, k.ly, -0.2)); P.flapL = put('flap', cx + k.flapX, k.ly, -0.2); P.brkL = put('brk', cx - k.flapX, k.ly, -0.2);
    const gap = k.levers.length > 1 ? k.levers[1] - k.levers[0] : 0.05, n = k.levers.length, hold = Math.min(n, Math.max(2, Math.floor(0.12 / gap))); P.thrP = [cx - (n - hold) / 2 * gap + 0.004, k.ly, -0.2, k.lh]; const th = P.thr = new T.Group(); th.position.set(P.thrP[0], k.ly + 0.15, -0.2); P.thrZ = -0.2; P.thrRange = 0; c.add(th); h.arm(1, th, [0, 0, 0], [0, 0, Math.PI / 2 - 0.12], { r: 0.024 }, { out: 0.7 }); }
    const pos = [], idx = []; k.panes.forEach((l) => { const o = pos.length / 3; l.forEach((q) => pos.push(q[0], q[1], q[2])); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); c.add(new T.Mesh(g, h.gm));
  }

  // the collective lever of a helicopter, beside the seat: it swings up with the power (js/heli.js) and the left hand goes with it
  function collective(c, P, h, k, mesh, x2) {
    const q = k.coll, mk = (x) => { const g = new T.Group(); g.add(mesh('coll')); g.position.set(q.p[0] + x, q.p[1], q.p[2]); c.add(g); return g; }; P.coll = [mk(0)]; if (x2) P.coll.push(mk(x2)); P.collG = q.g; P.collK = q.k || 0.26;
    const th = P.thr = new T.Group(); th.position.set(q.p[0] + q.g[0], q.p[1] + q.g[1], q.p[2] + q.g[2]); P.thrZ = th.position.z; P.thrRange = 0; c.add(th); h.arm(-1, th, [0, 0, 0], [q.rx, 0, 0], { r: q.r || 0.0195 }, { out: 0.45 });
  }

  // only what stands still, the lit displays and the needles, for something that is not an aircraft (js/carpit.js)
  C.fixed = function (id) {
    const e = all[OF[id]], D = e.data, mat = paint(e), group = new T.Group(), mesh = (n) => new T.Mesh(geometry(e, D.meshes.find((q) => q.g === n)), mat), place = (q, R) => basis(R).setPosition(q[0], q[1], q[2]); group.add(mesh('hull'));
    const cv = document.createElement('canvas'); cv.width = D.canvas[0]; cv.height = D.canvas[1]; const tex = new T.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; const TW = cv.width, TH = cv.height;
    group.add(new T.Mesh(faces(D.screens.map((q) => { const t = D.tiles[q[4]], w = q[2] / 2, h = q[3] / 2, a = t[0] / TW, b = (t[0] + t[2]) / TW, d = t[1] / TH, f = (t[1] + t[3]) / TH; return [place(q[0], q[1]), [[-w, -h], [w, -h], [w, h], [-w, h]], [[a, f], [b, f], [b, d], [a, d]]]; })), new T.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false })));
    const lens = new T.Mesh(faces(D.lenses.map((q) => [place(q[0], q[1]), [[-q[3] / 2, -q[4] / 2], [q[3] / 2, -q[4] / 2], [q[3] / 2, q[4] / 2], [-q[3] / 2, q[4] / 2]]])), new T.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.05, envMapIntensity: 0.5, depthWrite: false })); lens.renderOrder = 2; group.add(lens);
    const N = D.needles.map((q) => { const g = new T.Group(), b = new T.Mesh(new T.BoxGeometry(q.w, q.r + q.tail, 0.0012), new T.MeshStandardMaterial({ color: q.col, emissive: q.col, emissiveIntensity: 0.25, roughness: 0.55 })); b.position.y = (q.r - q.tail) / 2; g.add(b); const o = new T.Group(); o.applyMatrix4(place(q.at, q.R)); o.add(g); group.add(o); return { q, g, v: q.map[1][0] }; });
    return { D, group, mesh, tex, ctx: cv.getContext('2d'), needles(dt, v) { N.forEach((n) => { n.v += (inter(n.q.map, v[n.q.id] || 0) - n.v) * Math.min(1, dt * 9); n.g.rotation.z = -n.v / 57.29578; }); } };
  };

  // c: the cockpit group; h: { arm, body, gm } from js/cockpit.js
  K.realPit = function (id) {
    if (!C.ready(id)) return null; const e = all[OF[id]], D = e.data;
    return function (c, P, s, h) {
      const mat = paint(e), part = (n) => D.meshes.find((q) => q.g === n), mesh = (n) => new T.Mesh(geometry(e, part(n)), mat), own = new T.Group(), keep = []; c.add(own); P.real = { group: own, D, e }; own.add(mesh('hull'));
      // lit displays and the glass over the instruments
      if (!e.cv) { e.cv = document.createElement('canvas'); e.cv.width = D.canvas[0]; e.cv.height = D.canvas[1]; e.tex = new T.CanvasTexture(e.cv); e.tex.flipY = false; e.tex.colorSpace = T.SRGBColorSpace; e.tex.anisotropy = 4; } const tex = e.tex, TW = D.canvas[0], TH = D.canvas[1], TILE = D.tiles, F = D.cfg || {}, place = (q, R) => basis(R).setPosition(q[0], q[1], q[2]); own.add(new T.Mesh(faces(D.screens.map((q) => { const t = TILE[q[4]], w = q[2] / 2, hh = q[3] / 2; const a = (t[0] + 0.5) / TW, b = (t[0] + t[2] - 0.5) / TW, d = (t[1] + 0.5) / TH, f = (t[1] + t[3] - 0.5) / TH; return [place(q[0], q[1]), [[-w, -hh], [w, -hh], [w, hh], [-w, hh]], [[a, f], [b, f], [b, d], [a, d]]]; })), new T.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false })));
      const disc = (r) => Array.from({ length: 36 }, (_, i) => [Math.cos(i * 0.174533) * r, Math.sin(i * 0.174533) * r]), lens = new T.Mesh(faces(D.lenses.map((q) => [place(q[0], q[1]), q[2] === 'disc' ? disc(q[3]) : [[-q[3] / 2, -q[4] / 2], [q[3] / 2, -q[4] / 2], [q[3] / 2, q[4] / 2], [-q[3] / 2, q[4] / 2]]])), new T.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.07, envMapIntensity: 0.7, depthWrite: false })); lens.renderOrder = 2; own.add(lens);
      if (D.glass && D.glass.length) { const pos = [], idx = []; D.glass.forEach((l) => { const o = pos.length / 3; l.forEach((q) => pos.push(q[0], q[1], q[2])); for (let i = 1; i < l.length - 1; i++) idx.push(o, o + i, o + i + 1); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshPhysicalMaterial({ color: 0x9fe8c0, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.035, envMapIntensity: 0.16, depthWrite: false, side: T.DoubleSide })); m.renderOrder = 3; own.add(m); }
      // needles: one shape, drawn for all of them together
      const N = D.needles, ng = new T.BufferGeometry(); { const a = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 0.72, 0, 0, 1, 0, -0.5, 0.72, 0, 0, 0, 1, 0, 0.9, 1], ix = [0, 1, 5, 1, 2, 5, 2, 6, 5, 2, 3, 6, 3, 4, 6, 4, 5, 6, 4, 0, 5]; ng.setAttribute('position', new T.Float32BufferAttribute(a, 3)); ng.setIndex(ix); ng.computeVertexNormals(); }
      const nm = new T.InstancedMesh(ng, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, envMapIntensity: 0.6 }), N.length), B = N.map((q) => place(q.at, q.R)), m4 = new T.Matrix4(), rz = new T.Matrix4(), sc = new T.Matrix4(); nm.frustumCulled = false; N.forEach((q, i) => nm.setColorAt(i, new T.Color(q.col))); own.add(nm);
      const turn = (i, deg) => { const q = N[i]; rz.makeRotationZ(-deg / 57.29578); sc.makeScale(q.w, q.r + q.tail, 0.0012).setPosition(0, -q.tail, 0); nm.setMatrixAt(i, m4.copy(B[i]).multiply(rz).multiply(sc)); }, shown = N.map(() => null);
      // balls and cards
      const sheet = new T.MeshStandardMaterial({ map: e.pic, roughness: 0.6, envMapIntensity: 0.4 }), region = (g, r) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, r[0] + (0.003 + u.getX(i) * 0.994) * r[2], r[1] + (1 - (0.003 + u.getY(i) * 0.994)) * r[3]); return g; }, qz = new T.Quaternion(), qx = new T.Quaternion(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
      const balls = D.balls.map((q) => { const g = new T.SphereGeometry(q.r, 40, 28), o = new T.Mesh(region(g, D.pics[q.id === 'sai' ? 'adi' : q.id]), sheet); o.position.fromArray(q.at); own.add(o); if (q.id === 'compass') g.rotateY(-Math.PI / 2); else g.rotateY(Math.PI / 4); return { o, id: q.id, q: new T.Quaternion().setFromRotationMatrix(basis(q.R)) }; });
      const cards = D.cards.map((q) => { const o = new T.Mesh(region(new T.CircleGeometry(q.r, 48), D.pics[q.id]), sheet); o.position.fromArray(q.at); own.add(o); return { o, q: new T.Quaternion().setFromRotationMatrix(basis(q.R)) }; });
      // landing gear lever, stick and throttle, with the pilot's hands on them
      const Gr = D.gear || { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], up: [0, 0, 0], dn: [0, 0, 0] }, lever = new T.Group(), lq = new T.Quaternion().setFromRotationMatrix(basis(Gr.R)), up = new V3().fromArray(Gr.up), dn = new V3().fromArray(Gr.dn); let lv = 1; if (D.gear) lever.add(mesh('gear')); /* fixed wheels and skids have no lever */ lever.quaternion.copy(lq); own.add(lever);
      const S = F.stick || { k: 0.06, out: 0.35 }, Tq = F.thr || { pos: [-0.385, -0.478, -0.12], range: 0.17 }, gs = F.glass || { s: [0.475, 0.70, 1.7], p: [0, -0.355, -0.3] };
      if (F.deck) deck(c, P, s, h, F, mesh, D); else { h.body(0.2); const stick = P.stick = new T.Group(); stick.position.fromArray(D.stick); stick.add(mesh('stick')); c.add(stick); P.stickK = S.k; h.arm(1, stick, [0, D.gy, 0], [0, 0, 0], { stick: 1, trig: 1 }, { out: S.out });
      if (F.coll) collective(c, P, h, F, mesh, 0); else {
      const th = P.thr = new T.Group(), ta = [0, 0, -1.02], gg = new T.Group(); th.position.fromArray(Tq.pos); P.thrZ = Tq.pos[2]; P.thrRange = Tq.range; gg.rotation.set(ta[0], ta[1], ta[2]); gg.add(mesh('thr')); th.add(gg); c.add(th); h.arm(-1, th, [0, 0, 0], ta, { r: 0.0228 }, { out: 0.4 }); } }
      P.hud = D.hud ? D.hud.map((q) => new V3().fromArray(q)) : null; P.sill = F.sill || { x0: -0.47, x1: 0.47, z: -1.12, y: -0.36 };
      if (!F.deck && !F.noGlass) { const glass = new T.Mesh(new T.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), h.gm); glass.scale.fromArray(gs.s); glass.position.fromArray(gs.p); c.add(glass); }
      let fuelAt = 0; const e3 = new T.Euler();
      P.real.update = function (dt, st) {
        const g = G.game, f = g.flight, ls = Math.min(1, dt * 7); lv += (((P.co && P.gearSeen !== undefined ? P.gearSeen : st.gearTarget) ? 1 : 0) - lv) * ls; lever.position.lerpVectors(up, dn, lv); lever.quaternion.copy(lq).multiply(qx.setFromAxisAngle(X, 0.28 - lv * 0.56)); if (!f || !f.ias && f.ias !== 0) return;
        if (g.time < fuelAt) lb.f = 0; fuelAt = g.time; lb.f += flow(f) * dt / 3600; const V = values(g), hdg = V.hdg / 57.29578; e3.setFromQuaternion(f.q, 'YXZ');
        let moved = false; N.forEach((q, i) => { let to, d; const u = V[q.id] || 0; if (FREE[q.id]) to = u * FREE[q.id]; else if (DIRECT[q.id]) to = u; else to = inter(q.map, u); if (shown[i] !== null && !(q.id in DIRECT)) { d = to - shown[i]; if (FREE[q.id]) d = ((d + 540) % 360 + 360) % 360 - 180; to = shown[i] + d * Math.min(1, dt * 6); } if (shown[i] === null || Math.abs(to - shown[i]) > 0.02) { shown[i] = to; turn(i, to); moved = true; } }); if (moved) nm.instanceMatrix.needsUpdate = true;
        balls.forEach((b) => { if (b.id === 'compass') b.o.quaternion.copy(b.q).multiply(qx.setFromAxisAngle(Y, hdg)); else b.o.quaternion.copy(b.q).multiply(qz.setFromAxisAngle(Z, -e3.z)).multiply(qx.setFromAxisAngle(X, e3.x)); }); cards.forEach((b) => b.o.quaternion.copy(b.q).multiply(qz.setFromAxisAngle(Z, hdg)));
      };
      P.real.update(1, { gearTarget: 1 });
    };
  };
})();
