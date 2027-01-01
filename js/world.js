// World: sky, terrain, sea, airport, building registry, damage / collapse.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smoothstep = G.smoothstep;

  // ---------- noise
  const SEED = 1337;
  function hash2(ix, iz) {
    let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) ^ SEED;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, o) {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  }
  G.fbm = fbm;

  const AIRPORTS = G.AIRPORTS = [
    { name: 'Capital Intl', x: 0, z: 0 },
    { name: 'Dunmarrow AB', x: -27000, z: 5000, city: 'Dunmarrow' },
    { name: 'Northpoint', x: -7000, z: -36000, city: 'Northpoint' },
    { name: 'Brackhollow Intl', x: -41500, z: -30000, city: 'Brackhollow' },
    { name: 'Zahrium Intl', x: -5600, z: 50000, city: 'Zahrium' },
    { name: 'Qasmira Intl', x: -27800, z: 41500, city: 'Qasmira' },
    { name: 'Rashadun Intl', x: -42500, z: 41800, city: 'Rashadun', noLink: true }
  ];
  // City names are invented; comments elsewhere name the real place each one is modelled on: Corvessa is New York,
  // Dunmarrow is Westfield, Brackhollow is London, Velmaris is Paris, Zahrium is Dubai, Qasmira is Cairo, Rashadun is Amman,
  // Zerindal is Zarqa, Orbesh is Irbid, Taromere is Jerash, Halvane is Madaba and Sandrith is Petra. Saves store a city or
  // airport by its position in these lists, so names can change but the order must not.
  // the first entry is the original metropolis (elliptical); the rest are circular
  const CITIES = G.CITIES = [
    { name: 'Corvessa', x: 0, z: -9500, rx: 6000, rz: 5200, r: 6000, seed: 5, main: true },
    { name: 'Dunmarrow', x: -23400, z: 4600, r: 2100, seed: 31, style: 'temperate', town: true, core: 0.22, mid: 0.52, hmax: 150, hmid: 60, tallP: 0.3 },
    { name: 'Northpoint', x: -9900, z: -36200, r: 2100, seed: 47, style: 'temperate', town: true, core: 0.22, mid: 0.52, hmax: 150, hmid: 60, tallP: 0.3 },
    { name: 'Brackhollow', x: -34500, z: -30000, r: 3600, seed: 11, style: 'london', core: 0.2, mid: 0.6, hmax: 230, hmid: 60, tallP: 0.18 },
    { name: 'Velmaris', x: -56000, z: -8000, r: 3400, seed: 12, style: 'paris', core: 0.1, mid: 0.8, hmax: 170, hmid: 26, tallP: 0.02 },
    { name: 'Zahrium', x: 600, z: 50000, r: 3800, seed: 13, style: 'gulf', core: 0.42, mid: 0.72, hmax: 400, hmid: 75, tallP: 0.45 },
    { name: 'Qasmira', x: -21000, z: 42000, r: 3500, seed: 14, style: 'cairo', core: 0.1, mid: 0.72, hmax: 140, hmid: 34, tallP: 0.07 },
    // Jordan: the capital, the northern governorates of Zarqa and Irbid, Jerash and Madaba, and Petra in the south
    { name: 'Rashadun', x: -48000, z: 34000, r: 3600, seed: 15, style: 'levant', kit: 'levant', core: 0, mid: 0.52, hmax: 120, hmid: 22, tallP: 0.012 },
    { name: 'Zerindal', x: -40500, z: 28200, r: 1900, seed: 21, style: 'levant', green: 0.6, core: 0, mid: 0.4, hmax: 60, hmid: 18, tallP: 0, ind: 0.2 },
    { name: 'Orbesh', x: -50500, z: 22000, r: 2200, seed: 22, style: 'levant', core: 0, mid: 0.45, hmax: 70, hmid: 20, tallP: 0.006 },
    { name: 'Taromere', x: -52500, z: 28000, r: 800, seed: 24, style: 'levant', town: true, core: 0, mid: 0.2, hmax: 30, hmid: 14, tallP: 0, ind: 0 },
    { name: 'Halvane', x: -51500, z: 41500, r: 850, seed: 25, style: 'levant', town: true, core: 0, mid: 0.2, hmax: 30, hmid: 14, tallP: 0, ind: 0 },
    { name: 'Sandrith', x: -56000, z: 50500, r: 950, seed: 23, style: 'levant', town: true, green: 0.22, core: 0, mid: 0.25, hmax: 30, hmid: 14, tallP: 0, ind: 0 },
    // a small town built from models made in Blender (js/town.js). flat: the plain is level there already, so the land is left as it was
    { name: 'Oravento', x: -5600, z: 3500, r: 640, seed: 26, style: 'temperate', town: true, flat: true, kit: true, core: 0, mid: 0.6, hmax: 30, hmid: 14, tallP: 0, ind: 0 }
  ];
  function cityS(c, a) {
    const sd = c.seed || 5, n = fbm(Math.cos(a) * 1.5 + sd * 1.37 + 20, Math.sin(a) * 1.5 + sd * 0.71 + 20, 3);
    return clamp(0.52 + (n - 0.28) * 1.25, 0.48, 1);
  }
  // normalised distance from a city's centre: below 1 is inside its outline
  G.cityDn = function (c, x, z) {
    const rx = c.rx || c.r, rz = c.rz || c.r, dx = (x - c.x) / rx, dz = (z - c.z) / rz, d = Math.hypot(dx, dz);
    if (d > 1.15) return d;
    return d / (cityS(c, Math.atan2(dz, dx)) * (0.93 + 0.14 * fbm(x / 520 + (c.seed || 5), z / 520, 2)));
  };
  // point on the outline in direction a, pushed out by `out` metres
  G.cityEdge = function (c, a, out) {
    const s = cityS(c, a), rx = (c.rx || c.r) * s + (out || 0), rz = (c.rz || c.r) * s + (out || 0);
    return [c.x + Math.cos(a) * rx, c.z + Math.sin(a) * rz];
  };
  const ISLANDS = G.ISLANDS = [
    { x: 22000, z: -20000, r: 4800, h: 520 }, { x: 31000, z: 4000, r: 3200, h: 300 }, { x: 18500, z: 21000, r: 2600, h: 170 },
    { x: 40000, z: -40000, r: 6500, h: 850 }, { x: 27000, z: 38000, r: 3800, h: 320 }, { x: 47000, z: 19000, r: 5200, h: 600 },
    { x: 16000, z: -42000, r: 2400, h: 140 }, { x: 36000, z: 58000, r: 4200, h: 260 }, { x: 58000, z: -8000, r: 3600, h: 380 }
  ];
  const LAKES = G.LAKES = [
    { x: -14000, z: -22000, r: 2300 }, { x: -22000, z: -12000, r: 1900 }, { x: -44500, z: -17000, r: 2700 }, { x: -52000, z: -36000, r: 2100 },
    { x: -20000, z: -47000, r: 2500 }, { x: -65000, z: -22000, r: 2000 }, { x: -39000, z: -3000, r: 1800 }, { x: -59000, z: 7000, r: 2200 },
    { x: -12500, z: 19500, r: 1500 }, { x: -36000, z: 49000, r: 1600 }, { x: -70000, z: -46000, r: 2400 }, { x: -30000, z: -58000, r: 2000 },
    { x: -58300, z: 37500, r: 2000 }, { x: -58600, z: 41000, r: 2000 } // the Dead Sea
  ];
  // land cover: where forests and farmland sit (shared by the ground shader and tree placement)
  function forestF(x, z) {
    const f = fbm(x / 2300 + 9, z / 2300 + 3, 3) * 0.75 + fbm(x / 700, z / 700 + 5, 2) * 0.25;
    return smoothstep(0.5, 0.62, f) * (1 - desertF(x, z));
  }
  function farmF(x, z, fo) {
    return (1 - smoothstep(0.02, 0.3, flatMask(x, z))) * (1 - desertF(x, z)) * (1 - fo) * smoothstep(0.3, 0.45, fbm(x / 5200 + 31, z / 5200 + 7, 2));
  }
  const DRY = [[-96, 30], [-84, 25], [-66, 9], [-52, 12], [-40, 14], [-30, 22], [-20, 32], [-10, 30], [2, 25], [12, 33], [30, 14], [50, 34], [96, 28]]; // where green country turns to desert, from west to east (km)
  function desertF(x, z) {
    const X = x / 1000; let i = 0; while (i < DRY.length - 2 && X > DRY[i + 1][0]) i++; const a = DRY[i], b = DRY[i + 1], mid = (a[1] + (b[1] - a[1]) * smoothstep(a[0], b[0], X)) * 1000;
    return smoothstep(mid - 6000, mid + 6000, z + (fbm(x / 7000, z / 7000 + 4, 3) - 0.5) * 11000);
  }
  G.desertF = desertF;
  function flatMask(x, z) {
    const zc = clamp(z, -12500, 3000);
    let m = smoothstep(8200, 17500, Math.hypot(x, z - zc));
    for (let i = 1; i < AIRPORTS.length; i++) {
      const a = AIRPORTS[i], zz = clamp(z, a.z - 3500, a.z + 3500);
      m = Math.min(m, smoothstep(5800, 12500, Math.hypot(x - a.x, z - zz)));
    }
    for (let i = 1; i < CITIES.length; i++) { const c = CITIES[i]; if (c.flat) continue; m = Math.min(m, smoothstep(c.r + 3200, c.r + 11000, Math.hypot(x - c.x, z - c.z))); }
    return m;
  }
  function rawH(x, z) {
    const m = flatMask(x, z), des = desertF(x, z);
    const ridge = 1 - Math.abs(fbm(x / 9000 + 5, z / 9000 + 9, 4) * 2 - 1);
    let h = m * m * (ridge * ridge * 3100 + fbm(x / 2500, z / 2500, 3) * 500) * (1 - 0.5 * des) + Math.min(1, m * 5) * fbm(x / 1800 + 3, z / 1800, 2) * 60;
    h += Math.min(1, m * 4) * des * Math.abs(Math.sin(x / 520 + fbm(x / 3000, z / 3000, 2) * 9)) * 45; // dunes
    const inl = G.Lands.home(x, z), s = 1 - smoothstep(-1300, 1300, inl); // the coast; ranges begin some way behind it
    h *= 1 - (1 - smoothstep(0, 9000, inl)) * smoothstep(20, 400, h) * 0.8; h = h * (1 - s) - s * 80;
    for (let i = 0; i < LAKES.length; i++) {
      const lk = LAKES[i], d = Math.hypot(x - lk.x, z - lk.z) * (0.8 + 0.4 * vnoise(x / 1900 + i * 3, z / 1900));
      if (d < lk.r * 2) { const k = smoothstep(lk.r * 2, lk.r * 0.85, d); h = h * (1 - k) + (-15) * k; }
    }
    for (let i = 0; i < ISLANDS.length; i++) {
      const il = ISLANDS[i], d = Math.hypot(x - il.x, z - il.z) * (0.36 + 1.25 * fbm(x / (il.r * 0.85) + i * 7, z / (il.r * 0.85) + 3, 4));
      if (d < il.r) { const t = 1 - d / il.r, hi = -80 + smoothstep(0, 0.28, t) * 84 + smoothstep(0.28, 1, t) * il.h * (0.35 + 0.65 * fbm(x / 1500, z / 1500 + i, 3)); if (hi > h) h = hi; }
    }
    return h;
  }

  // ---------- geometry builder with facade attributes
  const colCache = {};
  const C = (hex) => colCache[hex] || (colCache[hex] = new T.Color(hex));
  G.C = C;
  const F0 = [1, 1, 0, 0];
  // Buildings stand at the angle of their street: b.rot, with its cosine and sine in b.rc and b.rs. inBox gives a place as seen from the middle of the building
  // along its own walls, outBox turns such a direction back. ex and ez are half the size of the upright box round it
  const IN = { x: 0, z: 0 };
  const inBox = G.inBox = (b, x, z) => { const dx = x - b.x, dz = z - b.z; if (b.rot) { IN.x = dx * b.rc + dz * b.rs; IN.z = dz * b.rc - dx * b.rs; } else { IN.x = dx; IN.z = dz; } return IN; };
  const outBox = G.outBox = (b, x, z) => { if (b.rot) { IN.x = x * b.rc - z * b.rs; IN.z = x * b.rs + z * b.rc; } else { IN.x = x; IN.z = z; } return IN; };
  const gap = (b, x, z) => { const q = inBox(b, x, z); IN.x = Math.max(Math.abs(q.x) - b.hw, 0); IN.z = Math.max(Math.abs(q.z) - b.hd, 0); return IN; };
  class GB {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.f = []; this.F = { p: [], n: [], c: [], u: [], f: [] }; this.M = { p: [], n: [], c: [], u: [], f: [] }; this._t = this; this.fine = 0; this.minx = 1e9; this.maxx = -1e9; this.minz = 1e9; this.maxz = -1e9; this.maxy = 0; this.ox = 0; this.oz = 0; this.or = 0; this.N = []; this.W = []; } // F: small parts, drawn only up close; M: medium parts, dropped at long range
    _v(v, nx, ny, nz, col, uu, vv, fac) {
      let px = v[0], pz = v[2]; if (this.or) { const c = Math.cos(this.or), s = Math.sin(this.or), x = px, n = nx; px = x * c - pz * s; pz = x * s + pz * c; nx = n * c - nz * s; nz = n * s + nz * c; } px += this.ox; pz += this.oz;
      const t = this._t; t.p.push(px, v[1], pz); t.n.push(nx, ny, nz); t.c.push(col.r, col.g, col.b); t.u.push(uu, vv);
      t.f.push(fac[0], fac[1], fac[2], fac[3]);
      if (px < this.minx) this.minx = px; if (px > this.maxx) this.maxx = px;
      if (pz < this.minz) this.minz = pz; if (pz > this.maxz) this.maxz = pz;
      if (v[1] > this.maxy) this.maxy = v[1];
    }
    tri(a, b, c, col, up) {
      let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (up && ny < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      this._v(a, nx, ny, nz, col, 0, 0, F0); this._v(b, nx, ny, nz, col, 0, 0, F0); this._v(c, nx, ny, nz, col, 0, 0, F0);
    }
    quad(a, b, c, d, col, fac, u0, u1, v0, v1) {
      fac = fac || F0;
      const e = d[0] === a[0] && d[1] === a[1] && d[2] === a[2] ? c : d; // a wall that starts at nothing is a triangle: without this it has no direction and shines white
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      u0 = u0 || 0; u1 = u1 || 0; v0 = v0 || 0; v1 = v1 || 0;
      this._v(a, nx, ny, nz, col, u0, v0, fac); this._v(b, nx, ny, nz, col, u1, v0, fac); this._v(c, nx, ny, nz, col, u1, v1, fac);
      this._v(a, nx, ny, nz, col, u0, v0, fac); this._v(c, nx, ny, nz, col, u1, v1, fac); this._v(d, nx, ny, nz, col, u0, v1, fac);
    }
    // extrude polygon [[x,z],...] between y0..y1; o: top (scale), twist (rad), segs, cx, cz, cap, capCol
    prism(poly, y0, y1, col, fac, o) {
      o = o || {};
      let P = poly;
      let A = 0;
      for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; A += P[i][0] * P[j][1] - P[j][0] * P[i][1]; }
      if (A > 0) P = P.slice().reverse();
      const n = P.length, top = o.top === undefined ? 1 : o.top, tw = o.twist || 0, segs = o.segs || (tw ? 20 : 1);
      let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (let i = 0; i < n; i++) { const q = P[i]; if (q[0] < bx0) bx0 = q[0]; if (q[0] > bx1) bx1 = q[0]; if (q[1] < bz0) bz0 = q[1]; if (q[1] > bz1) bz1 = q[1]; }
      if (this.N) this._note(P, y0, y1, col, fac, top, tw, o);
      const keep = this._t, tier = this._tier(bx1 - bx0, Math.abs(y1 - y0), bz1 - bz0); if (tier && keep === this) this._t = tier === 1 ? this.F : this.M;
      let cx = o.cx, cz = o.cz;
      if (cx === undefined) { cx = 0; cz = 0; P.forEach((p) => { cx += p[0] / n; cz += p[1] / n; }); }
      const lv = [];
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, sc = 1 + (top - 1) * t, a = tw * t, ca = Math.cos(a), sa = Math.sin(a), y = y0 + (y1 - y0) * t;
        lv.push(P.map((p) => { const dx = (p[0] - cx) * sc, dz = (p[1] - cz) * sc; return [cx + dx * ca - dz * sa, y, cz + dx * sa + dz * ca]; }));
      }
      let per = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, len = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]);
        for (let s = 0; s < segs; s++) {
          this.quad(lv[s][i], lv[s][j], lv[s + 1][j], lv[s + 1][i], col, fac, per, per + len, lv[s][0][1], lv[s + 1][0][1]);
        }
        per += len;
      }
      if (o.cap !== false && top > 0.03) {
        const tp = lv[segs], cc = o.capCol || col;
        const tris = T.ShapeUtils.triangulateShape(tp.map((p) => new T.Vector2(p[0], p[2])), []);
        tris.forEach((f) => this.tri(tp[f[0]], tp[f[1]], tp[f[2]], cc, true));
      }
      this._t = keep;
      return this;
    }
    // for js/fittings.js: where the flat roofs and the walls with windows are
    _note(P, y0, y1, col, fac, top, tw, o) {
      const c = Math.cos(this.or), s = Math.sin(this.or), n = P.length, Q = P.map((p) => [p[0] * c - p[1] * s + this.ox, p[0] * s + p[1] * c + this.oz]); let x = 0, z = 0; Q.forEach((p) => { x += p[0] / n; z += p[1] / n; });
      let w, d, r = 0, round = false; if (n === 4) { w = Math.hypot(Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]); d = Math.hypot(Q[2][0] - Q[1][0], Q[2][1] - Q[1][1]); r = Math.atan2(Q[1][1] - Q[0][1], Q[1][0] - Q[0][0]); }
      else { let lo = 1e9, hi = 0; Q.forEach((p) => { const e = Math.hypot(p[0] - x, p[1] - z); lo = Math.min(lo, e); hi = Math.max(hi, e); }); w = d = lo * 2; round = lo > hi * 0.62; if (!round) w = d = hi * 2; }
      this.N.push({ x, z, r, w, d, round, box: n === 4, flat: (n === 4 || round) && top === 1 && !tw && o.cap !== false, y0, y1, wall: col.getHex() });
      if (fac && fac[2] >= 1 && fac[2] < 1.5 && top === 1 && !tw && y1 - y0 > 6) this.W.push({ P: Q, y0, y1, f: fac, c: col.getHex() });
    }
    _cover(x, z, w, d, y0, y1) { const c = Math.cos(this.or), s = Math.sin(this.or); if (this.N) this.N.push({ x: x * c - z * s + this.ox, z: x * s + z * c + this.oz, r: this.or, w, d, flat: false, y0, y1 }); }
    // Sort a part by size: 1 = small (could not cover a pixel from a few kilometres away), 2 = medium (the same from
    // ten), 0 = the bulk. Each tier is drawn only out to the range where it still shows (see World.update).
    _tier(a, b, c) { if (this.fine) return 1; const mx = Math.max(a, b, c), mid = a + b + c - mx - Math.min(a, b, c); return mid < 2.3 && mid * mx < 13 ? 1 : mid < 6.5 && mx < 14 ? 2 : 0; }
    box(x, y, z, w, h, d, col, fac, capCol, rot) {
      let P = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
      const ca = Math.cos(rot || 0), sa = Math.sin(rot || 0);
      P = P.map((p) => [x + p[0] * ca - p[1] * sa, z + p[0] * sa + p[1] * ca]);
      return this.prism(P, y, y + h, col, fac, { capCol });
    }
    cyl(x, y, z, r, h, n, col, fac, o) { if (r < 1.1 && n > 6) n = 6; return this.prism(GB.ngon(x, z, r, r, n), y, y + h, col, fac, o); }
    static ngon(x, z, rx, rz, n, rot) {
      const P = []; rot = rot || 0;
      for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; P.push([x + Math.cos(a) * rx, z + Math.sin(a) * rz]); }
      return P;
    }
    static rect(x, z, w, d) { return [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]]; }
    // gable roof over rectangle; ridge along X if alongX
    gable(x, y, z, w, d, h, col, alongX, wallCol) {
      this._cover(x, z, w, d, y, y + h); const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, wc = wallCol || col;
      if (alongX) {
        this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, z], [x0, y + h, z], col);
        this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, z], [x1, y + h, z], col);
        this.tri([x0, y, z0], [x0, y, z1], [x0, y + h, z], wc); this.tri([x1, y, z1], [x1, y, z0], [x1, y + h, z], wc);
      } else {
        this.quad([x1, y, z1], [x1, y, z0], [x, y + h, z0], [x, y + h, z1], col);
        this.quad([x0, y, z0], [x0, y, z1], [x, y + h, z1], [x, y + h, z0], col);
        this.tri([x0, y, z1], [x1, y, z1], [x, y + h, z1], wc); this.tri([x1, y, z0], [x0, y, z0], [x, y + h, z0], wc);
      }
      return this;
    }
    // roof slanting along x from yA (x0) to yB (x1), closed sides
    wedge(x0, x1, z0, z1, y0, yA, yB, col, fac, roofCol) {
      this._cover((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, Math.min(yA, yB), Math.max(yA, yB) + 2); this.quad([x0, yA, z1], [x1, yB, z1], [x1, yB, z0], [x0, yA, z0], roofCol || col);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, yB, z1], [x0, yA, z1], col, fac, 0, x1 - x0, y0, yB);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, yA, z0], [x1, yB, z0], col, fac, 0, x1 - x0, y0, yA);
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, yB, z0], [x1, yB, z1], col, fac, 0, z1 - z0, y0, yB);
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, yA, z1], [x0, yA, z0], col, fac, 0, z1 - z0, y0, yA);
      return this;
    }
    add(geom, x, y, z, sx, sy, sz, col, rx, ry, rz) {
      const big = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)); // small copies of round shapes use a lighter mesh
      if (geom.userData.lo && big < 4.2) geom = geom.userData.lo; else if (geom.userData.mid && big < 13) geom = geom.userData.mid;
      const g = geom.index ? (geom.userData.flat || (geom.userData.flat = geom.toNonIndexed())) : geom;
      if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, keep = this._t;
      const tier = this._tier((bb.max.x - bb.min.x) * Math.abs(sx), (bb.max.y - bb.min.y) * Math.abs(sy), (bb.max.z - bb.min.z) * Math.abs(sz)); if (tier && keep === this) this._t = tier === 1 ? this.F : this.M;
      { const e = Math.max(Math.abs(sx) * (bb.max.x - bb.min.x), Math.abs(sz) * (bb.max.z - bb.min.z)), f = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)); this._cover(x, z, e, e, y - f, y + f); }
      const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx, sy, sz));
      const nm = new T.Matrix3().getNormalMatrix(m);
      const pos = g.attributes.position, nor = g.attributes.normal, v = new T.Vector3(), nn = new T.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m); nn.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        this._v([v.x, v.y, v.z], nn.x, nn.y, nn.z, col, 0, 0, F0);
      }
      this._t = keep;
      return this;
    }
    // open shapes (stadium bowls, arches, dishes) can be seen from inside: give every wall a second face looking the other way
    twoSided() {
      [this, this.F, this.M].forEach((t) => { const nv = t.p.length / 3; for (let i = 0; i < nv; i += 3) for (let k = 0; k < 3; k++) { const v = i + (k ? 3 - k : 0); for (let q = 0; q < 3; q++) { t.p.push(t.p[v * 3 + q]); t.n.push(-t.n[v * 3 + q]); t.c.push(t.c[v * 3 + q]); } t.u.push(t.u[v * 2], t.u[v * 2 + 1]); for (let q = 0; q < 4; q++) t.f.push(t.f[v * 4 + q]); } });
      return this;
    }
    build() {
      const g = new T.BufferGeometry(), all = (a, k) => a.concat(this.F[k], this.M[k]);
      g.setAttribute('position', new T.Float32BufferAttribute(all(this.p, 'p'), 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(all(this.n, 'n'), 3));
      g.setAttribute('color', new T.Float32BufferAttribute(all(this.c, 'c'), 3));
      g.setAttribute('fuv', new T.Float32BufferAttribute(all(this.u, 'u'), 2));
      g.setAttribute('facade', new T.Float32BufferAttribute(all(this.f, 'f'), 4));
      g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    }
  }
  G.GB = GB;

  // Facades. Glass is drawn as glass: each pane reflects the sky and the skyline at its own slight angle, with rooms behind
  // it. Damage is a list of recent hits (uHit: centre and radius); round each one panes are blown out, cracked or stained by
  // smoke, and the wall itself is torn open in the middle. A building that is coming down has a material of its own (uMv = 1)
  // so that its wounds travel with it and its remaining windows give way (uLv).
  const HITS = 16, HU = { uHit: { value: Array.from({ length: HITS }, () => new T.Vector4()) }, uHitT: { value: Array.from({ length: HITS }, () => new T.Vector4()) }, uHitN: { value: 0 }, uNow: { value: 0 } };
  G.HU = HU;
  // names over the shops: 32 of them on one picture, white on nothing, two to a row
  HU.tSign = { value: null };
  G.signs = () => { if (HU.tSign.value) return;
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), F = ['700 44px Georgia, serif', '700 42px Arial, sans-serif', 'italic 700 44px Georgia, serif', '400 44px "Arial Narrow", Arial, sans-serif', '700 40px "Trebuchet MS", Verdana, sans-serif'];
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    ['Bakery', 'CAF\u00c9 CENTRAL', 'PHARMACY', 'Old Town Books', 'Florist', 'HARDWARE', 'Corner Deli', 'BARBER', 'GROCERY', 'Shoes & Leather', 'OPTICIAN', 'Pizzeria', 'JEWELLER', 'Tailor', 'MUSIC SHOP', 'Toys', 'BICYCLES', 'LAUNDRY', 'ELECTRONICS', 'Travel', 'FURNITURE', 'Stationery', 'SPORTS', 'Fish Market', 'BUTCHER', 'Kitchens', 'PHOTO STUDIO', 'Ice Cream', 'Tea House', 'ANTIQUES', 'FABRICS', 'Garden & Home'].forEach((t, i) => { x.font = F[i % 5]; x.fillText(t, (i % 2) * 512 + 256, (i >> 1) * 64 + 34, 480); });
    const t = HU.tSign.value = new T.CanvasTexture(c); t.anisotropy = 8; t.minFilter = T.LinearMipmapLinearFilter; };
  // look through the window into a box-shaped room
  G.ROOM = `vec3 room(vec2 p, vec3 d, float h, float far){
          vec3 base = mix(vec3(0.16,0.155,0.15), vec3(0.3,0.28,0.25), h); if (far > 0.99) return base * 0.42;
          vec3 inv = 1.0 / (abs(d) + 1e-4); vec2 lim = vec2(d.x > 0.0 ? 1.0 - p.x : p.x, d.y > 0.0 ? 1.0 - p.y : p.y) * inv.xy; float tz = 1.4 * inv.z, t = min(tz, min(lim.x, lim.y));
          vec2 q = p + d.xy * t; float z = d.z * t / 1.4; vec3 c;
          if (t == tz) c = base * (0.55 + 0.3 * step(0.45, fract(q.x * 3.0 + h * 5.0)) * step(q.y, 0.45 + 0.3 * h));
          else if (t == lim.y) c = d.y > 0.0 ? base * 1.15 + vec3(1.0,0.95,0.82) * step(0.62, h) * step(0.32, abs(fract(q.x * 2.0) - 0.5)) * step(0.3, abs(fract(z * 2.0) - 0.5)) * 1.6 : base * vec3(0.5,0.46,0.42);
          else c = base * 0.8;
          c *= mix(1.0, 0.35, z); return mix(c, base * 0.42, far); }`;
  // A car seen from above: q = metres from its middle (x across, y towards its nose), w = size of a pixel in metres. Returns colour and cover.
  const CARS = `vec4 carTop(vec2 q, float h, float w){
      float b = aab(q.x, -0.92, 0.92, w) * aab(q.y, -2.25, 2.25, w); if (b <= 0.0) return vec4(0.0);
      float k = fract(h * 7.31); vec3 c = k < 0.34 ? vec3(0.62, 0.63, 0.63) : k < 0.52 ? vec3(0.27, 0.28, 0.3) : k < 0.72 ? vec3(0.025, 0.027, 0.03) : k < 0.8 ? vec3(0.32, 0.03, 0.025) : k < 0.9 ? vec3(0.03, 0.08, 0.2) : vec3(0.34, 0.27, 0.17);
      float gl = aab(q.x, -0.74, 0.74, w) * (aab(q.y, 0.35, 1.05, w) + aab(q.y, -1.75, -1.2, w)); return vec4(mix(c * (0.8 + 0.25 * step(q.y, 0.3) * step(-1.2, q.y)), vec3(0.02, 0.025, 0.03), min(gl, 1.0) * 0.85), b); }`;
  const cityPatch = function (sh) {
    G.signs(); Object.assign(sh.uniforms, HU, G.Photo.U, this.userData.own || (this.userData.own = { uOrg: { value: new T.Vector3() }, uMv: { value: 0 }, uLv: { value: 0 }, uCr: { value: 0 }, uCut: { value: 1e6 } }));
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fuv;\nattribute vec4 facade;\nuniform vec3 uOrg; uniform float uMv;\nvarying vec2 vFuv;\nvarying vec4 vFacade; varying vec3 vWp; varying vec3 vWo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFuv = fuv; vFacade = facade; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWo = uMv > 0.5 ? position + uOrg : vWp;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vFuv; varying vec4 vFacade; varying vec3 vWp; varying vec3 vWo; vec2 gWb = vec2(0.0); vec3 gWt = vec3(1.0, 0.0, 0.0), gWu = vec3(0.0, 1.0, 0.0);
        ${G.Photo.PARS}
        uniform vec4 uHit[${HITS}]; uniform vec4 uHitT[${HITS}]; uniform int uHitN; uniform float uNow; uniform float uLv; uniform float uCr; uniform float uCut; uniform sampler2D tSign;
        float fhash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
        float aab(float x, float a, float b, float w){ w = max(w, 1e-4); return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0); }
        ${CARS}
        ${G.STREET.HASH}
        ${G.FIT.RULES}
        // look through the window into a box-shaped room: p = place on the pane, d = view ray in room units
        ${G.Sky.POOL} vec3 gWin = vec3(0.0);
        ${G.ROOM}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gPool = vec3(-1.0); float gGlass = 0.0, gRough = -1.0, gLod = 0.0, gHot = 0.0; vec3 gSpec = vec3(0.04); vec2 gTilt = vec2(0.0);
        {
          float st = vFacade.z, gut = 0.0, nk = 0.0, dmg = 0.0, hole = 0.0, soot = 0.0, hot = 0.0, dist = length(vWp - cameraPosition);
          vec2 tp = st > 0.5 ? vFuv : vWo.xz; float tex = fnoise(tp * 0.4), big = fnoise(vWo.xz * 0.05 + vWo.y * 0.09);
          for (int i = 0; i < ${HITS}; i++) { if (i >= uHitN) break;
            vec3 dv = vWo - uHit[i].xyz; float d = length(dv), R = uHit[i].w, age = uNow - uHitT[i].x, hr = uHitT[i].z; if (uHitT[i].w > 0.5) { if (d > R || d > age * 450.0) continue; float x = d / R * 1.5; dmg = max(dmg, 1.15 - x * 0.72); gut = max(gut, smoothstep(1.02, 0.42, x)); nk = 1.0; continue; } if (d > R * 1.25 || d > age * 340.0) continue;
            dmg = max(dmg, 1.0 - d / R * 0.9); float rag = 0.7 + 0.55 * tex + 0.25 * fnoise(tp * 1.5); hole = max(hole, 1.0 - d / (hr * rag));
            vec3 sd = dv; sd.y *= sd.y > 0.0 ? 0.38 : 1.5; soot = max(soot, 1.0 - length(sd) / (hr * 2.7 + 1.0)); hot = max(hot, uHitT[i].y * exp(-age * 0.025) * (1.35 - d / (hr * 1.25))); }
          if (st < -0.5) hole = soot = hot = 0.0; // the ground of a block has its own craters (js/scars.js)
          if (vWo.y > uCut - 16.0) { float col = floor(tp.x / 3.6), rag = fnoise(vec2(col * 0.37 + vFacade.w, 3.0)) * 11.0 + 3.5 * fnoise(vec2(tp.x * 0.9, vWo.y * 0.9)); if (vWo.y > uCut - rag) discard; } // the floors above have come down
          float open2 = 0.0; if (gut > 0.0 && st > 0.5) { vec2 pn = floor(vFuv / vec2(5.4, 3.7)); float ph = fhash(pn + floor(vFacade.w + 0.5) * 1.7) * 0.55 + fnoise(vFuv * 0.055 + vFacade.w) * 0.45; hole = max(hole, step(ph, gut * 0.34) * 0.5); } // cladding stripped off, the bare frame behind it
          if (uCr > 0.0) { float cr = fnoise(floor(vFuv / vec2(5.0, 3.7) + vFacade.w) * 0.63 + 3.0) * 0.7 + 0.3 * tex; if (cr < uCr) discard; }
          if (st > 0.5) {
            vec2 cw = vFacade.xy, cell = vFuv / cw, id = floor(cell), f = fract(cell), wf = f, fw = fwidth(cell); float wm, avg; bool curtain = (st > 1.5 && st < 2.5);
            if (st < 1.5) { wm = aab(f.x,0.22,0.78,fw.x)*aab(f.y,0.22,0.78,fw.y); avg = 0.31; wf = (f - 0.22) / 0.56; }
            else if (curtain) { wm = aab(f.x,0.025,0.975,fw.x)*aab(f.y,0.025,0.98,fw.y); avg = 0.9; }
            else if (st < 3.5) { wm = aab(f.y,0.3,0.82,fw.y)*aab(f.x,0.02,0.98,fw.x); avg = 0.5; wf.y = (f.y - 0.3) / 0.52; }
            else { wm = aab(f.x,0.28,0.72,fw.x)*smoothstep(0.0,0.05,f.y); avg = 0.42; wf = vec2((f.x - 0.28) / 0.44, f.y); }
            // no two fronts alike: offices with stone piers, bands of cladding or deep frames; houses with sills, ledges, balconies and units on the wall
            float sd = floor(vFacade.w + 0.5), kindH = fract(sd * 0.6180340), clad = 0.0, ledge = 0.0, balc = 0.0, shade = 0.0, box = 0.0, bars = 0.0; vec3 cladC = kindH < 0.3 ? vec3(0.46, 0.44, 0.40) : kindH < 0.55 ? vec3(0.30, 0.31, 0.32) : kindH < 0.8 ? vec3(0.60, 0.59, 0.56) : vec3(0.23, 0.17, 0.13);
            float fine = 1.0 - smoothstep(0.35, 1.0, max(fw.x, fw.y));
            if (curtain && st < 1.99 + 0.3) { float style = fract(sd * 0.7548777), e; float mech = step(0.5, id.y) * (1.0 - step(0.5, mod(id.y + sd, 15.0)));
              if (style < 0.24) { float n = 2.0 + mod(sd, 3.0), px = fract(cell.x / n) * n; e = 1.0 - aab(px, 0.55, n + 1.0, fw.x); clad = mix(0.55 / n, e, 1.0 - smoothstep(0.5, 1.5, fw.x)); }         // piers running up the whole front
              else if (style < 0.46) { e = 1.0 - aab(f.y, 0.40, 2.0, fw.y); clad = mix(0.40, e, 1.0 - smoothstep(0.35, 1.0, fw.y)); }                                              // bands
              else if (style < 0.66) { e = 1.0 - aab(f.x, 0.17, 0.83, fw.x) * aab(f.y, 0.24, 0.90, fw.y); clad = mix(0.56, e, fine); }                                                  // a deep frame round every window
              else if (style < 0.8) { e = 1.0 - aab(fract(cell.x / 6.0) * 6.0, 1.0, 9.0, fw.x) * aab(fract(cell.y / 4.0) * 4.0, 0.42, 9.0, fw.y); clad = mix(0.25, e, 1.0 - smoothstep(0.6, 2.0, max(fw.x, fw.y))); } // a coarse grid over several floors
              clad = max(clad, mech * step(15.0, id.y + sd)); wm *= 1.0 - clad; avg *= 1.0 - clad; }
            else if (st < 1.5) { ivec2 ci = ivec2(id); int si = int(sd); float near2 = fine;
              bars = aab(abs(wf.x - 0.5), -1.0, 0.035, fw.x / 0.56) + (kindH > 0.45 ? aab(abs(wf.y - 0.62), -1.0, 0.03, fw.y / 0.56) : 0.0);                                          // window bars
              ledge = max(aab(f.y, 0.155, 0.22, fw.y) * aab(f.x, 0.17, 0.83, fw.x), kindH > 0.35 ? aab(f.x, 0.165, 0.835, fw.x) * aab(f.y, 0.155, 0.845, fw.y) - wm : 0.0) * fine;       // sill, and in some houses a frame of paler stone
              if (kindH < 0.62) ledge = max(ledge, aab(f.y, -0.02, 0.055, fw.y) * (1.0 - smoothstep(0.4, 1.2, fw.y))); shade = aab(f.y, 0.11, 0.155, fw.y) * aab(f.x, 0.17, 0.83, fw.x) * 0.5 * fine;
              if (dist < 2600.0) { float far3 = 1.0 - smoothstep(0.3, 0.8, max(fw.x, fw.y)); if (hasBalcony(ci, si)) { balc = aab(f.x, 0.03, 0.97, fw.x) * aab(f.y, -0.03, 0.3, fw.y) * far3; wm = max(wm, aab(f.x, 0.22, 0.78, fw.x) * aab(f.y, 0.0, 0.78, fw.y) * step(0.3, 1.0)); }
                if (hasBalcony(ci + ivec2(0, 1), si)) shade = max(shade, aab(f.x, 0.03, 0.97, fw.x) * smoothstep(0.55, 1.0, f.y) * 0.55 * far3);
                if (hasUnit(ci, si)) box = aab(f.x, 0.5, 0.82, fw.x) * aab(f.y, 0.04, 0.2, fw.y) * far3; wm *= 1.0 - max(balc, box); } }
            float sW = floor(vFacade.w * 64.0 + 0.5) / 64.0; /* rounded: a value handed across a triangle is never quite constant, and the hashes would turn that into specks */
            float hsh = fhash(id + sW), h2 = fhash(id.yx + sW * 1.7), h3 = fhash(floor(vec2(id.x * 0.5, id.y)) + sW);
            float lod = 1.0 - smoothstep(0.35, 1.0, max(fw.x, fw.y)); gLod = lod;
            float wmA = mix(avg, wm, lod);
            vec3 tint = diffuseColor.rgb, wall = curtain ? mix(vec3(0.2), tint, 0.3) * 0.5 : tint * (0.84 + 0.2 * big + 0.14 * (tex - 0.5));
            if (uPh > 0.0 && !curtain) { // what the wall is made of follows from its colour: red is brick, yellow is cut stone, dark is concrete, the rest is plaster
              float wl = tint.r > tint.g * 1.9 ? 1.0 : tint.b < tint.r * 0.66 ? 3.0 : tint.r < 0.36 ? 2.0 : 0.0, wm2 = wl > 2.5 ? 3.4 : wl > 1.5 ? 4.6 : wl > 0.5 ? 1.7 : 3.1;
              vec4 w2 = phW(2.0, vFuv / vec2(17.0, 23.0) + sW * 0.13); w2.w *= 0.4; wall = phTint(wall, w2, (wl < 0.5 ? 0.3 : 0.5) * uPh); // rain streaks and stains over the whole front
              if (dist < 900.0) { float k = uPh * smoothstep(900.0, 300.0, dist); vec4 w1 = phW(wl, vFuv / wm2); float wk = wl < 0.5 ? 0.35 : 1.0; w1.w *= wk; wall = phTint(wall, w1, k * wk); gWb = w1.xy * 0.7 * k * wk; } }
            wall = mix(wall, wall * 1.22 + 0.035, ledge); wall *= 1.0 - shade; wall = mix(wall, tint * 0.95 * (0.72 + 0.28 * smoothstep(0.02, 0.06, f.y)), balc); wall = mix(wall, vec3(0.5, 0.5, 0.48) * (0.7 + 0.3 * step(0.5, fract(f.x * 24.0))), box);
            if (clad > 0.0) wall = mix(wall, mix(cladC, tint, 0.18) * (0.84 + 0.2 * big + 0.14 * (tex - 0.5)), clamp(clad / max(1.0 - wmA, 0.02), 0.0, 1.0));
            wall *= mix(0.62, 1.0, smoothstep(0.0, 9.0, vWo.y));                                   // ground-level grime and shade
            float span = curtain ? 1.0 - smoothstep(0.2 - fw.y * 0.5, 0.2 + fw.y * 0.5, f.y) : 0.0; span = mix(0.2, span, lod);            // the opaque band that hides each floor slab
            // which panes have gone, and which are only cracked
            float pr = fhash(id * 1.31 + sW + 3.7), br = max(dmg * 1.5 - pr * 0.75 - 0.12, uLv > pr * 0.98 ? 1.0 : 0.0), gone = step(0.22, br), crack = step(0.02, br) * (1.0 - gone) * (1.0 - nk), rem = 0.0, lines = 0.0;
            if (br > 0.0 && lod > 0.02) {
              vec2 c = wf - 0.5 - (vec2(hsh, h2) - 0.5) * 0.35; float an = atan(c.y, c.x), r = max(abs(wf.x - 0.5), abs(wf.y - 0.5)) * 2.0;
              float saw = abs(fract(an * 1.75 + hsh * 7.0) - 0.5) * 2.0, saw2 = abs(fract(an * 4.1 + h2 * 9.0) - 0.5) * 2.0;
              rem = step(0.62 + 0.3 * saw + 0.12 * saw2 - 0.18 * step(0.75, h2), r) * gone;                // teeth of glass left in the frame
              float ra = length(c); lines = (smoothstep(0.09, 0.0, abs(fract(an * 2.2 + hsh * 5.0 + ra) - 0.5) * ra * 1.5) + smoothstep(0.05, 0.0, abs(fract(ra * 3.1 + 0.12 * sin(an * 9.0)) - 0.5) * 0.35)) * crack * lod; }
            float open = gone * (1.0 - rem * lod); open2 = open * wmA;
            vec3 inside = vec3(0.05);
            vec3 V = (vWp - cameraPosition) / max(dist, 0.01), N = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz); if (dot(N, V) > 0.0) N = -N;
            float near = clamp(dist / 420.0 - 0.35, 0.0, 1.0);
            vec3 Tn = cross(vec3(0.0,1.0,0.0), N); float tl = length(Tn);
            float along = dot(dFdx(vWp), Tn) * dFdx(vFuv.x) + dot(dFdy(vWp), Tn) * dFdy(vFuv.x);
            if (tl > 0.3) { Tn /= tl; vec2 rs = vec2(cw.x * 2.0, cw.y); inside = room(fract(vFuv / rs), vec3(dot(V, Tn) / rs.x * 5.0, V.y / rs.y * 5.0, max(-dot(V, N), 0.02)), h3, near); }
            float cloth = 0.0; vec3 clothC = vec3(0.0);
            if (lod > 0.02 && br < 0.02) { float pull = fract(h2 * 7.7);
              if (st < 1.5) { float half2 = abs(wf.x - 0.5) * 2.0, drawn = h2 < 0.18 ? 0.0 : h2 < 0.75 ? 0.62 + 0.12 * sin(wf.y * 3.0) : 1.1; cloth = aab(half2, drawn, 9.0, fw.x / 0.28); clothC = mix(vec3(0.42, 0.39, 0.33), h3 < 0.5 ? vec3(0.45, 0.44, 0.42) : h3 < 0.75 ? vec3(0.30, 0.22, 0.16) : vec3(0.22, 0.27, 0.30), step(0.4, pull)) * (0.78 + 0.22 * sin(wf.x * 62.0) * clamp(1.0 - fw.x * 40.0, 0.0, 1.0));
                float roll = h2 > 0.84 ? 1.0 - pull * 0.9 : 2.0; if (h2 > 0.84) { cloth = aab(wf.y, roll, 9.0, fw.y / 0.56); clothC = vec3(0.40, 0.38, 0.33); } cloth *= 0.85; }
              else { float roll = h2 > 0.45 ? 1.0 - 0.75 * pull * pull : 2.0; cloth = aab(wf.y, roll, 9.0, fw.y) * 0.7; clothC = vec3(0.34, 0.34, 0.32) * (0.86 + 0.14 * step(0.4, fract(vFuv.y * 9.0)) * clamp(1.0 - fw.y * 30.0, 0.0, 1.0)); } }
            inside = mix(inside, clothC * 0.62, cloth * lod);
            float reveal = st < 1.5 ? (1.0 - smoothstep(0.0, 0.10, 1.0 - wf.y)) * 0.6 + (1.0 - smoothstep(0.0, 0.07, min(wf.x, 1.0 - wf.x))) * 0.35 : curtain ? (1.0 - smoothstep(0.0, 0.07, 1.0 - wf.y)) * 0.4 : 0.0; reveal *= lod;
            float glassA = wmA * (1.0 - open);
            // intact glass: a tinted, partly mirrored coating over the room behind
            vec3 g = mix(inside * mix(vec3(0.75), tint * 2.2, 0.7), tint * 0.3 + 0.01, span);
            vec3 refl = curtain ? (mix(vec3(0.34), tint * 1.25, 0.55) * 0.72 + 0.05) * mix(0.42, 1.0, smoothstep(8.0, 130.0, vWo.y)) /* low down the glass mirrors the other side of the street, not the sky */ : vec3(0.16, 0.18, 0.2);
            vec3 voidC = inside * 0.42 * (1.0 - 0.6 * soot); voidC = mix(voidC, vec3(0.2,0.195,0.185) * (0.7 + 0.5 * tex), step(f.y, 0.09) * lod * step(st, 3.5)); // floor slab showing in an empty frame
            g = mix(g, vec3(0.5, 0.49, 0.46), clamp(bars, 0.0, 1.0) * lod * 0.85); g *= (1.0 - shade * 0.8) * (1.0 - reveal); vec3 c = mix(wall, g, wmA); c = mix(c, voidC, wmA * open); c += vec3(0.55,0.62,0.64) * lines * wm;
            vec3 shopGlow = vec3(0.0);
            float shopK = floor(st * 4.0 + 0.5) * 0.25; shopK -= floor(shopK); float shopS = floor(sW + 0.5);
            if (shopK > 0.2 && vWo.y < 4.6 && tl > 0.3) { // the ground floor of the bigger buildings: shop windows, doors and signs
              float bw = 8.5, bi = floor(vFuv.x / bw), bx = fract(vFuv.x / bw) * bw, hs = fhash(vec2(bi, shopS)), hs2 = fract(hs * 17.3), pw = max(fwidth(vFuv.x), fwidth(vWo.y)), nt = uWx[${G.WX.S0}].y, y = vWo.y;
              vec3 stone = mix(vec3(0.24, 0.23, 0.215), tint, 0.3) * (0.8 + 0.3 * tex), sign = hs2 < 0.2 ? vec3(0.35, 0.03, 0.03) : hs2 < 0.4 ? vec3(0.03, 0.10, 0.26) : hs2 < 0.55 ? vec3(0.03, 0.17, 0.08) : hs2 < 0.7 ? vec3(0.42, 0.29, 0.04) : hs2 < 0.85 ? vec3(0.05) : vec3(0.42, 0.40, 0.36);
              vec2 rs = vec2(bw, 3.4); vec3 rm = tl > 0.3 ? room(vec2(bx / bw, clamp(y / 3.4, 0.0, 1.0)), vec3(dot(V, Tn) / rs.x * 5.0, V.y / rs.y * 5.0, max(-dot(V, N), 0.02)), hs, clamp(dist / 260.0 - 0.3, 0.0, 1.0)) : vec3(0.05);
              float pane = aab(bx, 0.45, bw - 0.45, pw) * aab(y, 0.45, 3.15, pw), frame = 0.0; frame = aab(abs(fract((bx - 0.45) / 1.9 + 0.5) - 0.5) * 1.9, -1.0, 0.05, pw); float door = aab(bx, 3.3, 5.2, pw) * aab(y, -1.0, 2.6, pw); pane = max(pane, door); pane *= 1.0 - frame * 0.85;
              float band = aab(y, 3.25, 4.15, pw) * aab(bx, 0.2, bw - 0.2, pw), let2 = 0.0;
              { float sx = (along < 0.0 ? bw - bx : bx) - bw * 0.5, nm = floor(fract(hs * 71.3) * 32.0); vec2 su = vec2(sx / 5.12 + 0.5, (y - 3.38) / 0.64); if (band > 0.0 && su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0) let2 = textureLod(tSign, vec2((mod(nm, 2.0) + su.x) * 0.5, 1.0 - (floor(nm * 0.5) + 1.0 - su.y) / 16.0), log2(max(pw * 100.0, 1.0))).r; }
              /* what stands in the window: goods on a low stage, a poster or two on the glass, all of it lit from above */
              { float nw = clamp(1.6 - pw * 9.0, 0.0, 1.0), gi = floor(bx / 0.62), gh = fhash(vec2(gi + bi * 13.0, shopS + 2.0)), gf = fract(bx / 0.62), tall2 = 1.05 + 1.0 * gh * gh + 0.4 * fract(gh * 9.0); vec3 gc = gh < 0.2 ? vec3(0.34, 0.07, 0.05) : gh < 0.36 ? vec3(0.07, 0.13, 0.24) : gh < 0.5 ? vec3(0.42, 0.33, 0.14) : gh < 0.64 ? vec3(0.09, 0.19, 0.10) : gh < 0.82 ? vec3(0.40, 0.38, 0.34) : vec3(0.05);
                float gd = aab(gf, 0.12 + 0.2 * fract(gh * 31.0), 0.88, pw / 0.62) * aab(y, 0.75, tall2, pw) * step(0.12, fract(gh * 57.0)); rm = mix(rm, gc * (0.55 + 0.45 * smoothstep(0.7, tall2, y)) * (0.8 + 0.4 * step(0.5, fract(y * 5.0 + gh * 3.0))), gd * nw * 0.9);
                rm = mix(rm, vec3(0.17, 0.14, 0.11), aab(y, 0.45, 0.75, pw) * 0.85); rm *= vec3(1.06, 0.96, 0.82) * (0.45 + 0.65 * smoothstep(0.6, 3.0, y));
                float pi2 = fract(hs * 23.0) * (bw - 3.0) + 1.0; if (hs2 > 0.45) rm = mix(rm, mix(sign * 1.5 + 0.08, vec3(0.5, 0.48, 0.42), step(0.5, fract(y * 3.1))), aab(bx, pi2, pi2 + 0.7, pw) * aab(y, 1.5, 2.45, pw) * 0.85); }
              vec3 joinery = mix(sign * 0.55 + 0.02, vec3(0.035, 0.035, 0.035), step(0.6, fract(hs * 41.0))); vec3 riser = joinery * (0.8 + 0.35 * tex);
              stone = mix(stone, joinery, aab(bx, 0.22, bw - 0.22, pw) * aab(y, 0.0, 3.25, pw)); stone *= 1.0 - 0.45 * aab(bx, 0.36, 0.45, pw) - 0.45 * aab(bx, bw - 0.45, bw - 0.36, pw);
              vec3 sc = mix(mix(stone, riser, frame * aab(bx, 0.45, bw - 0.45, pw)), rm * (0.9 + hs) + 0.012, pane); sc = mix(sc, vec3(0.45, 0.42, 0.34), aab(abs(bx - 4.98), -1.0, 0.035, pw) * aab(y, 0.95, 1.45, pw) * door);
              sc = mix(sc, sign * (0.9 + 0.2 * tex), band); sc *= 1.0 - 0.4 * aab(y, 3.12, 3.25, pw) - 0.3 * band * aab(y, 3.25, 3.29, pw); sc = mix(sc, hs2 < 0.85 ? vec3(0.62, 0.59, 0.50) : vec3(0.04), let2); float shut = step(0.86, hs); sc = mix(sc, vec3(0.2, 0.2, 0.19) * (0.8 + 0.25 * step(0.5, fract(y * 6.0)) * clamp(1.0 - pw * 8.0, 0.0, 1.0)), shut * aab(bx, 0.45, bw - 0.45, pw) * aab(y, -1.0, 3.15, pw));
              float mid2 = 1.0 - smoothstep(4.25, 4.6, y); c = mix(c, sc, mid2 * (1.0 - open)); glassA = mix(glassA, pane * (1.0 - shut) * 0.75, mid2); if (nt > 0.0 && dmg < 0.1) shopGlow = nt * mid2 * (1.0 - shut) * (vec3(1.0, 0.78, 0.5) * pane * (0.25 + rm * 2.2) * step(0.3, hs2 + 0.15) + (sign * 1.6 + let2 * 0.7) * band * step(0.25, fract(hs * 5.0))); }
            diffuseColor.rgb = c * (0.82 + 0.18 * smoothstep(0.0, 7.0, vFuv.y)); gGlass = glassA; /* less sky reaches the foot of a wall */ if (curtain || st > 2.5) diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 70.0, vWo.y));
            { // rooms with the lights on after dark: single windows in houses, whole stretches of floor in offices
              vec4 sk = uWx[${G.WX.S0}]; if (sk.z > 0.0) { float who = curtain || st > 2.5 ? fhash(floor(vec2(id.x / 5.0 + h3 * 0.7, id.y)) + sW * 2.3) * 0.75 + hsh * 0.25 : hsh; float grp = fhash(floor(id / vec2(7.0, 3.0)) + sW * 3.1), far2 = 1.0 - smoothstep(0.12, 0.3, max(fw.x / 7.0, fw.y / 3.0)); float lit = mix(sk.z * mix(0.45, 0.25 + 1.1 * grp * grp, far2), step(who, sk.z), lod); vec3 lamp = mix(vec3(1.0, 0.62, 0.30), curtain ? vec3(0.86, 0.94, 1.0) : vec3(1.0, 0.80, 0.55), curtain ? step(0.35, h2) : h2);
                gWin = lamp * lit * glassA * (1.0 - span) * (1.0 - min(1.0, dmg * 1.6)) * step(uLv, 0.01) * mix(0.34 + inside * 2.6, vec3(0.62), near) * (curtain ? 0.5 : 0.95) * (0.65 + 0.7 * fhash(id.yx + 5.5)); } } gWin = mix(gWin, shopGlow, shopK > 0.2 && vWo.y < 4.4 && tl > 0.3 ? 1.0 : 0.0); gSpec = refl * (1.0 - 0.35 * span) ; gRough = mix(0.17, 0.07, lod) + crack * 0.2;
            gWt = Tn; gWb *= 1.0 - wmA;
            gTilt = ((vec2(hsh, h2) - 0.5) * 0.011 + (wf - 0.5) * vec2(0.004, 0.006) + crack * (vec2(fhash(id + floor(wf * 3.0)), pr) - 0.5) * 0.16) * lod;
          } else if (st < -0.5) { // the ground of a city block: see kerbed() in city.js
            float kind = floor(0.5 - st), hw = vFacade.w; vec2 q = vFuv, aq = abs(q), f2 = fwidth(q); float w = max(f2.x, f2.y), rim = hw - max(aq.x, aq.y), fine = clamp(1.3 - w, 0.0, 1.0), blk = fhash(floor(vFacade.xy / 10.0 + 0.5)); // rounded, because a value handed across a triangle is never quite constant

            vec3 base = diffuseColor.rgb, pave = mix(vec3(0.27, 0.265, 0.25), base, 0.25), c = base; float alley = 0.0;
            vec2 fl = abs(fract(q / 2.0) - 0.5) * 2.0; float seam = clamp(aab(1.0 - fl.x, -0.05, 0.04, w) + aab(1.0 - fl.y, -0.05, 0.04, w), 0.0, 1.0);
            if (kind < 2.5) { // gardens: two rows of plots back to back, each with a drive, a fence and its own way of keeping the grass
              vec2 g = kind < 1.5 ? q : q.yx, ag = abs(g); float bk = floor(blk * 97.0), lot = floor((g.x + hw) / 22.67), lx = (fract((g.x + hw) / 22.67) - 0.5) * 22.67, h = fhash(vec2(lot + step(0.0, g.y) * 7.0, bk)), h2 = fract(h * 13.7);
              bool dry = base.r > base.g * 1.02; vec3 grass = mix(base * vec3(0.8, 0.82, 0.8), base * vec3(1.15, 1.0, 0.75), h) * (0.62 + 0.3 * big + 0.35 * fnoise(q * 0.35) + 0.3 * (fnoise(q * 2.7) - 0.5) * fine + 0.3 * (fnoise(q * 11.0) - 0.5) * clamp(1.0 - w * 8.0, 0.0, 1.0));
              if (h2 > 0.72) grass = mix(grass, vec3(0.2, 0.17, 0.13), 0.6 * fnoise(q * 0.12 + 5.0)); if (dry && h2 < 0.4) grass = mix(grass, vec3(0.1, 0.15, 0.05), 0.75 * smoothstep(0.45, 0.6, fnoise(q * 0.11)));
              c = grass; c = mix(c, vec3(0.3, 0.29, 0.27), aab(lx, 5.0, 8.4, w) * step(38.0, ag.y));                                    // drives
              c = mix(c, vec3(0.28, 0.25, 0.22), aab(lx, -9.0 + 5.0 * h, -2.0 + 5.0 * h, w) * aab(ag.y, 20.0, 27.0, w) * 0.8);         // terraces
              if (h2 > 0.8) { float pl = aab(lx, -5.0, 3.0, w) * aab(ag.y, 9.0, 13.5, w); c = mix(c, vec3(0.42, 0.4, 0.37), aab(lx, -6.2, 4.2, w) * aab(ag.y, 7.8, 14.7, w)); c = mix(c, vec3(0.06, 0.32, 0.4), pl); }
              float fence = max(aab(abs(lx), 10.95, 11.5, w) * step(ag.y, 58.0), aab(ag.y, -0.3, 0.3, w)); c = mix(c, dry ? vec3(0.42, 0.36, 0.27) : vec3(0.05, 0.085, 0.03), fence * 0.85); alley = 0.0;
            } else if (kind < 3.5) { // paving between the big buildings, with a service lane and planting along the kerb
              c = base * (0.8 + 0.28 * fnoise(q * 0.09 + blk * 40.0)); c *= 1.0 - 0.22 * seam * fine; vec2 lane = vec2(aab(aq.x, -1.0, 4.0, w), aab(aq.y, -1.0, 4.0, w)); alley = max(lane.x, lane.y); c = mix(c, vec3(0.045, 0.047, 0.05) * (0.85 + 0.4 * tex), alley);
              float al = aq.x > aq.y ? q.y : q.x, pl = aab(rim, 5.6, 8.4, w) * aab(abs(fract(al / 17.0) - 0.5) * 17.0, -1.0, 5.2, w) * step(8.0, min(aq.x, aq.y) + 0.0); c = mix(c, vec3(0.07, 0.115, 0.04) * (0.7 + 0.7 * tex), pl);
            } else if (kind < 4.5) { // a works yard: slabs, oil, bays full of cars and stacked goods
              c = base * (0.75 + 0.35 * fnoise(q * 0.06)) ; vec2 jt = abs(fract(q / 6.0) - 0.5) * 6.0; c *= 1.0 - 0.3 * clamp(aab(3.0 - jt.x, -0.08, 0.06, w) + aab(3.0 - jt.y, -0.08, 0.06, w), 0.0, 1.0); c *= 1.0 - 0.45 * smoothstep(0.62, 0.85, fnoise(q * 0.16 + 7.0));
              float pk = q.x / 2.7, hc = fhash(vec2(floor(pk), step(0.0, q.y) + blk * 50.0)); if (rim > 5.0 && aq.y > hw - 11.5) { c = mix(c, vec3(0.5), aab(abs(fract(pk) - 0.5) * 2.7, 1.28, 1.35, w) * 0.7); if (hc > 0.4 && w < 3.0) { vec4 k = carTop(vec2((fract(pk) - 0.5) * 2.7, aq.y - hw + 8.2), hc, w); c = mix(c, k.rgb, k.a); } }
            } else if (kind < 5.5) { // a park: paths, a pond, worn grass
              c = base * (0.55 + 0.35 * big + 0.4 * fnoise(q * 0.3) + 0.3 * (fnoise(q * 2.7) - 0.5) * fine + 0.3 * (fnoise(q * 11.0) - 0.5) * clamp(1.0 - w * 8.0, 0.0, 1.0)); c = mix(c, c * vec3(1.35, 1.12, 0.8), 0.7 * smoothstep(0.5, 0.75, fnoise(q * 0.045 + blk * 30.0)));
              float r1 = length(q), wob = 5.0 * (fnoise(q * 0.05 + blk * 9.0) - 0.5), path = max(aab(abs(r1 - 40.0 + wob), -1.0, 1.7, w), max(aab(abs(q.x - q.y + wob * 2.0), -1.0, 2.2, w), aab(abs(q.x + q.y + wob * 2.0), -1.0, 2.2, w)) * step(15.0, r1)); c = mix(c, vec3(0.36, 0.31, 0.23) * (0.85 + 0.3 * tex), path);
              float pond = r1 - 14.0 - 5.0 * fnoise(q * 0.09 + blk * 20.0); c = mix(c, vec3(0.24, 0.21, 0.15), smoothstep(1.8, 0.8, pond)); c = mix(c, vec3(0.03, 0.075, 0.09), smoothstep(w * 0.5 + 0.2, -w * 0.5 - 0.2, pond)); }
            else { vec2 t6 = floor(q / 6.0); c = base * (0.82 + 0.13 * mod(t6.x + t6.y, 2.0) * fine + 0.2 * (big - 0.5)); c *= 1.0 - 0.16 * seam * fine; float ring = aab(abs(max(aq.x, aq.y) - hw + 14.0), -1.0, 1.2, w); c = mix(c, vec3(0.2, 0.17, 0.14), ring * 0.7); }
            if (uPh > 0.0 && dist < 3000.0) { float k = uPh * smoothstep(3000.0, 1200.0, dist); bool lawn = c.g > c.r * 1.04 && c.g > c.b * 1.3; if (lawn) { vec4 g1 = phG(2.0, vWo.xz / 31.0); g1.w *= 0.35; c = phTint(c, g1, k * 0.4); if (w < 0.6) { g1 = phG(2.0, vWo.zx / 6.3); g1.w *= 0.4; c = phTint(c, g1, k * (1.0 - w / 0.6) * 0.6); } } else { c = phTint(c, phW(2.0, vWo.xz / 19.0), k * 0.5); if (w < 0.25) c = phTint(c, phW(6.0, vWo.xz / 3.7), k * (1.0 - w * 4.0) * 0.7); } }
            gPool = vec3(0.0); if (uWx[${G.WX.S0}].y > 0.0) { float al2 = aq.x > aq.y ? q.y : q.x; vec2 lp = vec2(rim + 1.5, mod(al2, 42.5) - 21.25); gPool = vec3(1.0, 0.62, 0.30) * mix(exp(-dot(lp, lp) / 110.0) * 2.2 + 0.05, 0.2, smoothstep(6.0, 34.0, w)) * uWx[${G.WX.S0}].y; }
            float side = kind > 3.5 && kind < 4.5 ? 3.0 : 4.6; vec3 pv = pave * (0.86 + 0.2 * tex) * (1.0 - 0.2 * seam * fine); c = mix(c, pv, aab(rim, -1.0, side, w) * (1.0 - alley)); c = mix(c, vec3(0.38, 0.37, 0.35), aab(rim, -1.0, 0.35, w) * (1.0 - alley)); diffuseColor.rgb = c;
          } else { diffuseColor.rgb *= 0.86 + 0.16 * big + 0.16 * (tex - 0.5) * clamp(1.0 - dist / 900.0, 0.0, 1.0);
            if (uPh > 0.0 && dist < 5000.0) { vec3 rn = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz); if (dot(rn, vWp - cameraPosition) > 0.0) rn = -rn; rn = normalize(floor(rn * 64.0 + 0.5)); /* in steps: far from the middle of the map the smallest wobble in it would scatter the picture */ float k = uPh * smoothstep(5000.0, 2500.0, dist), near = uPh * smoothstep(800.0, 250.0, dist);
              if (rn.y > 0.96) { vec4 r1 = phW(5.0, vWo.xz / 23.0); diffuseColor.rgb = phTint(diffuseColor.rgb, r1, k * 1.3); vec4 r2 = phW(2.0, vWo.zx / 41.0 + 0.3); diffuseColor.rgb = phTint(diffuseColor.rgb, r2, k * 0.8); if (near > 0.0) diffuseColor.rgb = phTint(diffuseColor.rgb, phW(6.0, vWo.xz / 4.0), near * 0.8); } // flat roofs: felt, patches and puddle marks
              else if (rn.y > 0.25) { vec3 t = normalize(vec3(rn.z, 0.0, -rn.x)); vec2 q = vec2(dot(vWo, t), vWo.y / sqrt(1.0 - rn.y * rn.y)); vec4 r2 = phW(2.0, q / 13.0); diffuseColor.rgb = phTint(diffuseColor.rgb, r2, k * 0.5); // pitched roofs: tiles running down the slope
                if (near > 0.0) { vec4 r1 = phW(4.0, q / 4.5); diffuseColor.rgb = phTint(diffuseColor.rgb, r1, near); gWb = r1.xy * 0.8 * near; gWt = t; gWu = cross(rn, t); if (gWu.y < 0.0) gWu = -gWu; } }
              else if (rn.y > -0.5 && near > 0.0) { vec2 q = vec2(dot(vWo, normalize(vec3(rn.z, 0.0, -rn.x))), vWo.y); diffuseColor.rgb = phTint(diffuseColor.rgb, phW(diffuseColor.r > diffuseColor.g * 1.9 ? 1.0 : 0.0, q / 2.6), near * (diffuseColor.r > diffuseColor.g * 1.9 ? 0.8 : 0.3)); } } }
          if (gut > 0.0 && st > -0.5) { float fl = st > 0.5 ? fnoise(vec2(floor(vFuv.x / 3.2) * 0.9, vFuv.y * 0.11) + vFacade.w) : fnoise(vWo.xz * 0.11), ch = gut * (0.45 + 0.75 * fl); diffuseColor.rgb = mix(diffuseColor.rgb, (vec3(0.20, 0.187, 0.168) + 0.25 * diffuseColor.rgb) * (0.55 + 0.75 * tex), min(0.9, gut * 1.1) * (1.0 - open2 * 0.8)); diffuseColor.rgb *= 1.0 - 0.62 * smoothstep(0.45, 0.95, ch); gGlass *= 1.0 - gut; } // burnt, and grey with dust
          soot = clamp(soot, 0.0, 1.0); float sk = smoothstep(0.0, 0.75, soot * (0.75 + 0.6 * tex)); diffuseColor.rgb *= mix(1.0, 0.13, sk); gGlass *= 1.0 - sk * 0.7;
          if (hole > 0.0) { // torn open: broken concrete round the edge, dark floors inside, slabs sagging across the gap
            float edge = smoothstep(0.0, 0.16, hole), slab = 1.0 - smoothstep(0.1, 0.16, abs(fract(vWo.y / 3.7 + (tex - 0.5) * 0.3 * hole) - 0.5) * (1.0 + hole)); 
            vec3 in3 = mix(vec3(0.012, 0.011, 0.01), vec3(0.11, 0.1, 0.09) * (0.5 + tex), slab * 0.8); diffuseColor.rgb = mix(vec3(0.2, 0.19, 0.175) * (0.3 + 1.1 * tex), in3, edge); gGlass = 0.0; }
          vec2 ep = st > 0.5 ? vFuv : vWo.xz + vWo.y; float em = fnoise(ep * vec2(0.55, 1.1) + 3.0) * 0.6 + fnoise(ep * 2.6 + vec2(0.0, -uNow * 0.35)) * 0.4;
          gHot = clamp(hot, 0.0, 1.2) * smoothstep(0.0, 0.35, hole) * smoothstep(0.52, 0.8, em) * (0.75 + 0.25 * sin(uNow * 7.0 + em * 30.0));
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gRough > 0.0) roughnessFactor = mix(roughnessFactor, gRough, gGlass);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (gGlass > 0.05) { vec3 bU = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), bT = cross(bU, normal); normal = normalize(normal + bT * gTilt.x + bU * gTilt.y); }\nelse if (gWb.x != 0.0 || gWb.y != 0.0) normal = normalize(normal - (viewMatrix * vec4(gWt * gWb.x + gWu * gWb.y, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.6, 0.75, 0.1) * gHot + gWin; if (uWx[' + G.WX.S0 + '].y > 0.0 && vWo.y < 40.0) totalEmissiveRadiance += diffuseColor.rgb * (vWo.y < 1.2 && vFacade.z < 0.5 ? (gPool.x < 0.0 ? lampPool(vWo.xz) : gPool) * 0.8 : vec3(1.0, 0.62, 0.30) * 0.16 * uWx[' + G.WX.S0 + '].y * exp(-max(vWo.y - 2.0, 0.0) / 9.0));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, gSpec, gGlass);');
  };
  // paved ground that shows the pools of light under the street lamps
  G.lampLit = function (m) {
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <project_vertex>', '#include <project_vertex>\nvLp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;\n' + G.Sky.POOL).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uWx[' + G.WX.S0 + '].y > 0.0) totalEmissiveRadiance += diffuseColor.rgb * lampPool(vLp.xz) * 0.8;'); }; return m;
  };
  const NOISE = `float fhash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
        float aab(float x, float a, float b, float w){ w = max(w, 1e-4); return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0) * min(1.0, (b - a) / w); }`;
  // paved ground with something painted on it: body runs with p (metres), w (pixel size), c (colour, to change) and glow
  function paintGround(m, name, pars, body, attr) {
    G.lampLit(m); const lamp = m.onBeforeCompile;
    m.onBeforeCompile = (sh) => { lamp(sh); sh.uniforms.uNow = HU.uNow; Object.assign(sh.uniforms, G.Photo.U, G.Scars.U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt;' + (attr ? ' attribute vec3 lay;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = ' + (attr ? 'lay' : 'vec3(position.xz, 0.0)') + ';');
      if (attr === 'field') sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', '#include <logdepthbuf_vertex>\n#ifdef REV_DEPTH\ngl_Position.z *= 1.0 + 0.004 * position.y;\n#endif'); // airport ground lies a few centimetres over the land: a hair nearer still, or the land shows through from afar
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSt; uniform float uNow; vec3 gGlow = vec3(0.0), gPool = vec3(-1.0);\n' + G.Photo.PARS + NOISE + CARS + G.Scars.PARS + 'bool gScar = false;\n' + pars)
        .replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 p = vSt.xy; vec2 fw2 = fwidth(p); float w = max(fw2.x, fw2.y), dist = length(vLp - cameraPosition); vec3 c = diffuseColor.rgb;\n' + body + '\ndiffuseColor.rgb = c; }')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gGlow;').replace('lampPool(vLp.xz)', '(gPool.x < 0.0 ? lampPool(vLp.xz) : gPool)'); };
    G.sunShadow(m); m.customProgramCacheKey = () => 'ground|' + name; return G.holed(m);
  }
  // the moving cars of one street, painted: a = metres from its middle, l = metres along it, ids = its number
  const TRAFFIC = () => G.STREET.HASH + `
    void traffic(inout vec3 c, float a, float l, vec2 id, bool ns, float w, float up, float nl){ float aa = abs(a); if (aa > 13.0) return; float dir = (a > 0.0 ? 1.0 : -1.0) * (ns ? -1.0 : 1.0);
      ${G.STREET.MOVING} if (!runs || gScar || (ln > 0.5 && minor(int(ns ? id.x : id.y)))) return; carLights(qm, w, nl, up); if (up <= 0.0) return; vec4 k = carTop(qm, hm, w); c = mix(c * (1.0 - 0.4 * up * aab(qm.x, -1.2, 1.2, 0.6) * aab(qm.y, -2.6, 2.6, 0.6)), k.rgb, k.a * up); }`;
  const LIGHTS = `void carLights(vec2 q, float w, float nl, float up){ if (nl <= 0.0) return; gGlow += nl * (vec3(1.0, 0.9, 0.7) * (0.9 * up * aab(q.y, 2.0, 2.7, w) * aab(abs(q.x), 0.4, 1.0, w) + 0.10 * aab(abs(q.x), -1.0, 1.7, 1.5) * smoothstep(17.0, 3.0, q.y) * step(2.2, q.y)) + vec3(0.9, 0.03, 0.01) * up * aab(q.y, -2.6, -2.0, w) * aab(abs(q.x), 0.45, 1.0, w)); }\n`;
  // worn asphalt under foot: grain, patches where the road was dug up, cracks, all gone before they could shimmer
  const ASPHALT = `vec3 asphalt(vec3 c, vec2 p, float w){ if (uPh > 0.0) { float far = uPh * smoothstep(3.0, 1.0, w); if (far > 0.0) c = phTint(c, phW(5.0, p / 29.0), far * 0.9); if (w < 0.3) c = phTint(c, phW(6.0, p.yx / 5.0), uPh * (1.0 - w / 0.3) * 0.6); }
      float k = clamp(1.4 - w * 14.0, 0.0, 1.0); if (k <= 0.0) return c; float n = fnoise(p * 1.7), g = fnoise(p * 23.0 + n * 5.0) * 0.6 + fnoise(p.yx * 41.0 - n * 7.0) * 0.4, crack = abs(fnoise(p * 0.55 + n * 0.5) - 0.5);
      c *= 1.0 + ((g - 0.5) * 0.55 * clamp(1.0 - w * 30.0, 0.0, 1.0) + (n - 0.5) * 0.16 + (fnoise(p * 6.0) - 0.5) * 0.14) * k; c *= 1.0 - 0.3 * k * smoothstep(0.007, 0.002, crack) * smoothstep(0.55, 0.7, fnoise(p * 0.09)); return c; }\n`;
  G.streetMaterial = (hex) => paintGround(new T.MeshStandardMaterial({ color: hex, roughness: 0.93 }), 'street', LIGHTS + ASPHALT + TRAFFIC(), `
      vec2 r = mod(p, 170.0) - 85.0, s = abs(r), id = floor(p / 170.0); float n1 = fnoise(p * 0.07), n2 = w < 1.0 ? fnoise(p * 0.9) : 0.5, nl = uWx[S0].y; gScar = uScarN > 0 && scarred(vLp.xz); bool mnx = minor(int(id.x)), mnz = minor(int(id.y)); vec3 verge = (diffuseColor.r > diffuseColor.b * 1.15 ? vec3(0.20, 0.175, 0.11) : vec3(0.095, 0.145, 0.05)) * (0.7 + 0.35 * n1 + 0.3 * n2); // dry in the desert cities
      c = mix(c, vec3(dot(c, vec3(0.3333))) * vec3(1.06, 1.0, 0.92), 0.92) * 1.8; c *= 0.82 + 0.3 * n1 + 0.16 * (n2 - 0.5) * clamp(1.0 - w, 0.0, 1.0); c = asphalt(c, p, w);
      bool ns = s.x < 17.2 && s.y >= 17.2, ew = s.y < 17.2 && s.x >= 17.2; float up = smoothstep(${(G.STREET.NEAR * 0.8).toFixed(1)}, ${(G.STREET.NEAR * 0.98).toFixed(1)}, dist) * step(w, 3.0); // nearer than that the cars are real (street.js)
      if (ns || ew) {
        float a = ns ? r.x : r.y, l = ns ? p.y : p.x, dI = ns ? s.y : s.x, aa = abs(a), open = smoothstep(24.0, 25.0, dI); bool mn = ns ? mnx : mnz; float po = mn ? 9.1 : 14.95, kb = mn ? 10.5 : 15.9; vec3 paint = vec3(0.55), yel = vec3(0.5, 0.34, 0.05); if (w < 0.23) { float worn = 1.0 - 0.55 * smoothstep(0.45, 0.8, fnoise(p * 2.3)) * clamp(1.4 - w * 6.0, 0.0, 1.0); paint = mix(c, paint, worn); yel = mix(c, yel, worn); }
        { float ln = mn ? 3.4 : 3.4 + 6.6 * step(6.6, aa), off = abs(aa - ln); c *= 1.0 + 0.10 * exp(-pow((off - 0.8) / 0.42, 2.0)) - 0.17 * exp(-off * off / 0.16) * (0.6 + 0.8 * n1); if (w < 0.25) c *= 1.0 - 0.35 * smoothstep(0.70, 0.86, fnoise(vec2(a, l) * vec2(1.9, 1.1) + 40.0)) * exp(-off * off / 0.9) * (1.0 - w * 4.0); }                                        // tyre-polished lanes
        if (w < 0.4) { vec2 mh = vec2(aa - 9.9, mod(l + ihash(int(id.x), int(id.y), 3) * 60.0, 57.0) - 28.0); float mr = length(mh); c = mix(c, vec3(0.055, 0.05, 0.045) * (0.8 + 0.5 * step(0.5, fract(mh.y * 7.0))), aab(mr, -1.0, 0.36, w)); } // manholes
        float dug = ihash(int(floor(l / 23.0)), int(id.x) * 31 + int(id.y), a > 0.0 ? 1 : 2); if (dug > 0.8) c = mix(c, c * 0.72, aab(aa - 5.0 * dug, 0.0, 3.2, w) * aab(mod(l, 23.0), 3.0, 9.0 + 60.0 * (dug - 0.8), w));
        c = mix(c, yel, (aab(aa, 0.14, 0.3, w)) * open * 0.85);
        if (!mn) c = mix(c, paint, aab(aa, 6.52, 6.68, w) * aab(fract(l / 9.0), 0.0, 0.4, w / 9.0) * open * 0.8);
        c = mix(c, paint, aab(aa, po - 1.75, po - 1.61, w) * open * (mn ? 0.35 : 0.6));
        c = mix(c, paint, aab(dI, 18.6, 22.4, w) * mix(0.5, step(fract(a / 1.5), 0.5), clamp(1.6 - w * 2.0, 0.0, 1.0)) * step(aa, kb - 0.4) * 0.72);  // crossings
        c = mix(c, paint, aab(dI, 24.0, 24.5, w) * step(aa, po - 1.95) * step(0.0, a * (ns ? r.y : -r.x)) * 0.7);
        if (mn) { // side streets are narrower: a strip of grass and planting between the parked cars and the pavement
          float gr = aab(aa, kb + 0.45, 99.0, w); vec3 g = mix(vec3(0.27, 0.265, 0.25) * (0.85 + 0.3 * n2), verge, step(0.22, fract(l / 21.25 + 0.1)) * step(dI, 80.0)); if (uPh > 0.0 && w < 1.5) { vec4 g1 = phG(2.0, p / 6.3); g1.w *= 0.4; g = phTint(g, g1, uPh * (1.0 - w / 1.5) * 0.7); } g = mix(vec3(0.33, 0.32, 0.3), g, gr); c = mix(c, g, aab(aa, kb, 99.0, w) * smoothstep(17.4, 17.8, dI)); c *= 1.0 - 0.3 * aab(aa, kb - 0.6, kb, 0.5); }
        else { c = mix(c, vec3(0.3, 0.29, 0.27) * (0.85 + 0.3 * n2), aab(aa, 16.6, 17.5, w) * 0.8); c *= 1.0 - 0.3 * aab(aa, 15.9, 16.6, 0.5); }                                // gutter and kerb
        if (up > 0.0 && aa > po - 1.95 && aa < po + 2.0) { ${G.STREET.PARKED} if (there) { vec4 k = carTop(q, h, w); if (gScar) k.rgb = mix(vec3(0.05, 0.036, 0.028), mix(k.rgb, vec3(0.2, 0.18, 0.155), 0.6), step(0.72, h)); c = mix(c * (1.0 - 0.45 * up * aab(q.x, -1.3, 1.3, 0.6) * aab(q.y, -2.6, 2.6, 0.6)), k.rgb, k.a * up); } }
        if (up + nl > 0.0) traffic(c, a, l, id, ns, w, up, nl); if (nl > 0.0) { vec2 lp = vec2(aa - 15.5, mod(l, 42.5) - 21.25); gPool = vec3(1.0, 0.62, 0.30) * mix(exp(-dot(lp, lp) / 170.0) * 2.0 + 0.18, 0.38, smoothstep(6.0, 34.0, w)) * nl; } else gPool = vec3(0.0);
      } else { c *= 0.94; if (mnx && mnz) { vec2 cn = s - vec2(10.5); float k = step(0.0, min(cn.x, cn.y)); c = mix(c, vec3(0.27, 0.265, 0.25) * (0.85 + 0.3 * n2), k); } if (up + nl > 0.0) { traffic(c, r.x, p.y, id, true, w, up, nl); traffic(c, r.y, p.x, id, false, w, up, nl); } gPool = vec3(1.0, 0.62, 0.30) * 0.3 * nl; }`.replace(/S0/g, G.WX.S0), true);
  G.highwayMaterial = (tex) => paintGround(new T.MeshStandardMaterial({ map: tex, roughness: 0.9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 'highway', LIGHTS + ASPHALT + G.STREET.HASH, `
      vec2 rd = vec2((0.5 - vMapUv.x) * 26.0, vMapUv.y * 40.0), rw = fwidth(rd); w = max(rw.x, rw.y); float a = rd.x, aa = abs(a), r = rd.y; c *= 0.85 + 0.3 * fnoise(rd * vec2(0.5, 0.04)); c = asphalt(c, rd, w);
      if (aa < 12.0 && w < 3.0) { ${G.STREET.HIGHWAY} float up = smoothstep(${(G.STREET.NEAR * 0.8).toFixed(1)}, ${(G.STREET.NEAR * 0.98).toFixed(1)}, dist); if (runs && !(uScarN > 0 && scarred(vLp.xz))) { carLights(qm, w, uWx[${G.WX.S0}].y, up); vec4 k = carTop(qm, hm, w); c = mix(c * (1.0 - 0.4 * up * aab(qm.x, -1.2, 1.2, 0.6) * aab(qm.y, -2.6, 2.6, 0.6)), k.rgb, k.a * up); } }`);
  G.paintGround = paintGround;
  // the roads of an airport, 14 or 15 m wide: a broken line in the middle, a line along each edge
  G.accessMaterial = () => paintGround(new T.MeshStandardMaterial({ color: 0x2f3134, roughness: 0.95 }), 'access', ASPHALT, `
      float a = abs(p.x), nl = uWx[${G.WX.S0}].y; c = asphalt(c * (0.9 + 0.25 * fnoise(p * 0.07)), p, w); c *= 1.0 - 0.12 * aab(abs(a - 3.2), 0.6, 1.3, 0.8);
      c = mix(c, vec3(0.52), (aab(a, -0.1, 0.1, w) * aab(fract(p.y / 9.0), 0.0, 0.4, w / 9.0) + aab(a, vSt.z - 0.75, vSt.z - 0.6, w)) * 0.75); if (nl > 0.0) gPool = vec3(1.0, 0.8, 0.55) * 0.14 * nl;`, 'field');
  function makeCityMaterial(env) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0, side: T.DoubleSide });
    m.onBeforeCompile = cityPatch; G.sunShadow(m); G.holed(m, 'vFacade.z < 0.5 && vHol.y < 1.6'); if (env) { m.envMap = env; m.envMapIntensity = 1; m.defines = Object.assign(m.defines || {}, { OWN_GROUND: 1 }); } return m; /* towers mirror streets of their own */
  }

  // ---------- World
  const TR = G.Terrain, N0 = 384, N = TR.N, SIZE = 192000, HALF = SIZE / 2, CELL = SIZE / N;
  const PAD = G.PAD = { name: 'Space Center', x: 4300, z: 1500 };
  const SEA = G.SEA = -6;
  // aircraft carrier: bow points north (-z); deck outline in local x,z
  const CARRIER = G.CARRIER = { name: 'Aircraft Carrier', x: 15500, z: 1500, deckY: 16,
    deck: [[-19, -166], [19, -166], [30, -120], [37, -60], [37, 150], [30, 166], [-30, 166], [-39, 120], [-39, -20], [-28, -110]] };
  function onDeck(x, z) {
    const lx = x - CARRIER.x, lz = z - CARRIER.z;
    if (lx < -40 || lx > 38 || lz < -167 || lz > 167) return false;
    const P = CARRIER.deck; let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > lz) !== (P[j][1] > lz) && lx < (P[j][0] - P[i][0]) * (lz - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside; }
    return inside;
  }
  const CITY = CITIES[0];
  G.CITY = CITY;

  const _ax = new T.Vector3(), _q = new T.Quaternion(), _v = new T.Vector3();
  const _hm = new T.Matrix4();
  class World {
    constructor(scene, cityEnv) {
      this.scene = scene;
      this.buildings = []; this.grid = new Map(); this.collapsing = []; this.sams = []; this.cityGroups = []; this.curGroup = null;
      this.paved = []; this.lamps = [];
      this.cityMat = makeCityMaterial(cityEnv); this.cityMat.side = T.FrontSide; this.cityMat.shadowSide = T.DoubleSide; // the insides of closed buildings are never seen: not drawing them saves a quarter of a frame downtown
      { const own = new T.Mesh(new T.BufferGeometry(), makeCityMaterial(cityEnv)); own.visible = false; this.scene.add(own); } // a building that is hit is drawn from both sides; this gets that shader built while loading
 this.hits = []; this.hitT = 0; this.now = 0; this.farDirty = true;
      this.destroyedCount = 0; this.targetCount = 0;
      this.airdef = new G.AirDef(this); this._terrain(); AIRPORTS.forEach((a, i) => this._airport(a, i)); G.airportsReady(this); this._carrier(); this._spaceCenter();
      G.buildCity(this); this.airdef.ready(); this._paved(); this._roads();
      this._batch();
      this._trees(); this._scenery(); this._nightLamps(); this.devhouse = new G.DevHouse(this);
      this._map();
    }

    // where the rivers and highways run (lines on the map, in metres)
    _paths() {
      const V = (x, z) => new T.Vector3(x, 0, z);
      const wiggle = (ax, az, bx, bz, amp, seed) => { // a meandering course that keeps clear of cities and airports
        const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, n = Math.ceil(l / 450), ctl = [];
        for (let s = 0; s <= n; s++) { const t = s / n, e = Math.sin(t * Math.PI), o = e * amp * (vnoise(seed + t * 4.3, seed * 1.7) - 0.5) * 2 + Math.min(1, e * 4) * 620 * (fbm(t * l / 2100 + seed * 9, seed * 3.1, 2) - 0.5) * 2; ctl.push(V(ax + dx * t + nx * o, az + dz * t + nz * o)); }
        for (let k = 0; k < 6; k++) {
          ctl.forEach((p) => {
            CITIES.forEach((c) => { const R = c.r + 1100, ex = p.x - c.x, ez = p.z - c.z, q = Math.hypot(ex, ez); if (q < R) { p.x = c.x + ex / q * R; p.z = c.z + ez / q * R; } });
            AIRPORTS.forEach((a) => { const ex = p.x - a.x - 200, ez = (p.z - a.z) * 0.42, q = Math.hypot(ex, ez); if (q < 1750) { p.x = a.x + 200 + ex / q * 1750; p.z = a.z + ez / q * 1750 / 0.42; } });
            const ex = p.x - PAD.x, ez = p.z - PAD.z, q = Math.hypot(ex, ez); if (q < 1900) { p.x = PAD.x + ex / q * 1900; p.z = PAD.z + ez / q * 1900; }
          });
          if (k < 5) for (let i = 1; i < ctl.length - 1; i++) { ctl[i].x = (ctl[i - 1].x + ctl[i].x * 2 + ctl[i + 1].x) / 4; ctl[i].z = (ctl[i - 1].z + ctl[i].z * 2 + ctl[i + 1].z) / 4; }
        }
        return ctl;
      };
      const L = LAKES, rivers = this.rivers = [[0, 1], [1, 6], [2, 3], [2, 5], [4, 11], [6, 7], [3, 10]].map((p, i) => wiggle(L[p[0]].x, L[p[0]].z, L[p[1]].x, L[p[1]].z, 2600, i + 2)); // lake to lake, and out to the sea
      rivers.push(wiggle(L[0].x, L[0].z, 9000, -26000, 2200, 31), wiggle(L[1].x, L[1].z, 8500, 9000, 3000, 37), wiggle(L[4].x, L[4].z, 9500, -52000, 2600, 41));
      rivers.push(wiggle(-57200, 15500, L[12].x, L[12].z - 1500, 1100, 53)); // the River Jordan runs down to the Dead Sea
      // which places a highway runs between; the way it takes is worked out in _heights, once the land is there (js/roads.js)
      this.roadPairs = [['Corvessa', 'Dunmarrow'], ['Corvessa', 'Northpoint'], ['Brackhollow', 'Velmaris'], ['Northpoint', 'Brackhollow'], ['Dunmarrow', 'Velmaris'], ['Dunmarrow', 'Qasmira'], ['Qasmira', 'Zahrium'], ['Qasmira', 'Rashadun'], ['Rashadun', 'Zerindal'], ['Rashadun', 'Taromere'], ['Taromere', 'Orbesh'],
        ['Zerindal', 'Orbesh'], ['Rashadun', 'Halvane'], ['Halvane', 'Sandrith'], ['Sandrith', 'Qasmira'], ['Zerindal', 'Qasmira'], ['Orbesh', 'Dunmarrow'], ['Orbesh', 'Velmaris'], ['Zahrium', 'Corvessa'], ['Brackhollow', 'Dunmarrow'], ['Northpoint', 'Velmaris'], ['Oravento', 'Corvessa']];
      const ap = AIRPORTS[6]; this.roadPairs.push(['Rashadun', { x: ap.x + 562, z: ap.z - 402.5, u: [1, 0] }]); // the only airport without a street to its city
    }

    // the shape of the land: broad ranges, then river gorges, then erosion that drains into them, then road cuttings
    _heights() {
      const M = N0 * 2, a0 = N0 + 1, am = M + 1, a = N + 1, c0 = SIZE / N0, cm = SIZE / M;
      let h = new Float32Array(a0 * a0); for (let j = 0; j < a0; j++) for (let i = 0; i < a0; i++) h[j * a0 + i] = rawH(i * c0 - HALF, j * c0 - HALF);
      h = TR.refine(h, N0);
      // broken, ridged relief, stronger the higher the land
      for (let j = 0; j < am; j++) for (let i = 0; i < am; i++) { const k = j * am + i, e = h[k]; if (e < 1) continue; const x = i * cm - HALF, z = j * cm - HALF, A = Math.min(e * 0.6, 800);
        const r1 = 1 - Math.abs(2 * vnoise(x / 2700 + 3, z / 2700) - 1), r2 = 1 - Math.abs(2 * vnoise(x / 1250, z / 1250 + 7) - 1), r3 = vnoise(x / 560 + 1, z / 560); h[k] = Math.max(1, e + A * ((r1 * r1 - 0.35) * 0.75 + (r2 - 0.5) * 0.45 * r1 + (r3 - 0.5) * 0.28)); }
      const rm = TR.lineField(this.rivers, M, SIZE, 4200).dist;
      for (let k = 0; k < h.length; k++) { const d = rm[k]; if (d > 4200 || h[k] <= 0) continue; const w = Math.max(0, d - 260), cap = w * 0.12 + w * w * 0.00011; if (h[k] > cap) h[k] = cap + (h[k] - cap) * smoothstep(1500, 4200, d); }
      const flow = this.flow = TR.erode(h, M, 7, 0.17); this.flowN = M;
      h = TR.refine(h, M);
      const rf = TR.lineField(this.rivers, N, SIZE, 520).dist;
      for (let j = 0; j < a; j++) for (let i = 0; i < a; i++) {
        const k = j * a + i, x = i * CELL - HALF, z = j * CELL - HALF; let e = h[k]; if (e > 3) e += Math.min(e * 0.16, 34) * (vnoise(x / 290, z / 290) - 0.5) * 2 - Math.min(e * 0.08, 55) * Math.abs(2 * vnoise(x / 620 + 4, z / 620 + 9) - 1) + Math.min(e * 0.03, 20);
        if (e < -0.3 && e > -45) e = Math.min(-0.3, e + 13 * (fbm(x / 640, z / 640 + 5, 2) - 0.5) * smoothstep(-0.3, -4, e)); // an irregular shoreline
        const d = rf[k]; if (d < 520) { const w = 120 + 50 * vnoise(x / 1500 + 8, z / 1500), bed = -14 + 14.5 * smoothstep(w * 0.55, w + 150, d); if (e > bed) e = d < w + 150 ? bed : bed + (e - bed) * smoothstep(w + 150, 520, d); }
        h[k] = e;
      }
      this.heights = h; this.hN = N;
      // highways keep a gentle grade: cut and fill the land to meet them
      // ground they keep off: airports with their link roads, the space center, the devhouse and sights outside the cities
      const keep = AIRPORTS.map((q, i) => [q.x - (i ? 900 : 1000), q.x + 1000, q.z - (i ? 2900 : 4700), q.z + (i ? 2900 : 3300)]); AIRPORTS.forEach((q) => { const c = CITIES.find((t) => t.name === q.city); if (c && !q.noLink) keep.push([Math.min(q.x, c.x), Math.max(q.x, c.x), q.z - 700, q.z + 100]); });
      keep.push([PAD.x - 1900, PAD.x + 1900, PAD.z - 1900, PAD.z + 1900], [-59700, -57100, 49000, 51200], [-54900, -53800, 38500, 41400], [-25000, -23500, 44600, 46100], [-54300, -53400, 27700, 28800]);
      const plan = G.Roads.plan(this.roadPairs, (x, z) => this.rawHeight(x, z), (x, z) => rf[clamp(Math.round((z + HALF) / CELL), 0, N) * a + clamp(Math.round((x + HALF) / CELL), 0, N)], SEA, keep), roads = this.roadPaths = plan.paths; this.roadHubs = plan.hubs; this.roadClose = plan.close;
      const f = TR.lineField(roads, N, SIZE, 1700); this.roadDist = f.dist;
      for (let k = 0; k < h.length; k++) { const d = f.dist[k]; if (d > 1700 || h[k] < 0 || (f.val[k] < 0.02 && h[k] < 0.02) || h[k] < SEA) continue; if (rf[k] < 330) { if (d < 135) h[k] = Math.min(h[k], f.val[k]); continue; } if (d < 460) h[k] = f.val[k] + (h[k] - f.val[k]) * smoothstep(135, 460, d); h[k] = Math.min(h[k], f.val[k] + Math.max(0, d - 135) * 0.8); }
      roads.forEach((P) => P.forEach((p, i) => { p.d = G.Roads.deck(p); if (!i || i === P.length - 1) return; const o = P[i - 1], q = P[i + 1], l = Math.hypot(q.x - o.x, q.z - o.z) || 1, nx = -(q.z - o.z) / l * 14, nz = (q.x - o.x) / l * 14; // never under the land beside another road
        for (let s = -1; s <= 1; s++) for (let t = -0.5; t <= 0.5; t += 0.5) p.d = Math.max(p.d, this.rawHeight(p.x + nx * s + (q.x - o.x) * t * 0.5, p.z + nz * s + (q.z - o.z) * t * 0.5) + 0.2); }));
      this.heights = TR.sharpen(h); this.hN = TR.NF;
    }

    _terrain() {
      this._paths(); this._heights(); const hs = this.heights, NH = this.hN, CH = SIZE / NH, wf = TR.flow;
      // land-cover textures: forest, farmland, desert and the beds of streams, plus highways drawn as lines
      const CS = this.coverN = 1024, cim = this.cover = new Uint8Array(CS * CS * 4), fw = this.flowN + 1;
      for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
        const x = (i + 0.5) / CS * SIZE - HALF, z = (j + 0.5) / CS * SIZE - HALF, k = (j * CS + i) * 4;
        const fx = Math.min(NH - 2, (x + HALF) / CH) | 0, fz = Math.min(NH - 2, (z + HALF) / CH) | 0, q = fz * (NH + 1) + fx, hh = hs[q]; if (hh < -2) { cim[k + 2] = hh > -40 ? desertF(x, z) * 255 : 0; continue; }
        let fo = 0, fa = 0; const slope = Math.hypot(hs[q + 2] - hh, hs[q + 2 * NH + 2] - hh) / CH / 2;
        if (hh < 1500) { fo = forestF(x, z); if (hh > 25) fo = Math.max(fo, smoothstep(0.4, 0.52, fbm(x / 1500 + 2, z / 1500 + 8, 2)) * smoothstep(25, 160, hh) * (1 - desertF(x, z))); fo *= (1 - smoothstep(1000, 1350, hh)) * (1 - smoothstep(0.72, 1.0, slope)); if (hh < 40) fa = farmF(x, z, fo) * (1 - smoothstep(0.06, 0.16, slope)); }
        if (this._nearField(x, z)) fo = fa = 0; else if (this._keepOff(x, z)) fo = 0;
        const sx = Math.round((x + HALF) / SIZE * (fw - 1)), sz = Math.round((z + HALF) / SIZE * (fw - 1));
        cim[k] = fo * 255; cim[k + 1] = fa * 255; cim[k + 2] = desertF(x, z) * 255; const wr = wf ? wf[(fz >> 1) * (N + 1) + (fx >> 1)] : 0; cim[k + 3] = wr ? Math.min(255, wr * 1.15) : hh > 2 ? clamp(Math.log2(this.flow[sz * fw + sx]) * 24, 0, 255) : 0;
      }
      this.flow = TR.flow = null;
      const coverTex = new T.DataTexture(cim, CS, CS, T.RGBAFormat, T.UnsignedByteType); coverTex.magFilter = coverTex.minFilter = T.LinearFilter; coverTex.needsUpdate = true;
      const LS = 2048, lc = document.createElement('canvas'); lc.width = lc.height = LS; const lx = lc.getContext('2d');
      const tm = (v) => (v + HALF) / SIZE * LS;
      lx.fillStyle = '#000'; lx.fillRect(0, 0, LS, LS); lx.lineCap = 'round'; lx.lineJoin = 'round';
      lx.strokeStyle = '#ff0000'; lx.lineWidth = 1.1; // highways between cities
      this.roadPaths.forEach((pts) => { lx.beginPath(); pts.forEach((q, k) => (k ? lx.lineTo(tm(q.x), tm(q.z)) : lx.moveTo(tm(q.x), tm(q.z)))); lx.stroke(); });
      lx.globalCompositeOperation = 'lighter'; lx.filter = 'blur(7px)';
      CITIES.forEach((c) => { const R0 = (c.r + 5200) / SIZE * LS, g = lx.createRadialGradient(tm(c.x), tm(c.z), (c.r * 0.6) / SIZE * LS, tm(c.x), tm(c.z), R0); const gk = c.green === undefined ? 1 : c.green; g.addColorStop(0, 'rgba(0,255,0,' + 0.95 * gk + ')'); g.addColorStop(0.55, 'rgba(0,255,0,' + 0.6 * gk + ')'); g.addColorStop(1, 'rgba(0,255,0,0)'); lx.fillStyle = g; lx.beginPath(); lx.arc(tm(c.x), tm(c.z), R0, 0, 6.2832); lx.fill(); });
      lx.strokeStyle = 'rgba(0,255,0,0.4)'; lx.lineWidth = 22;
      this.roadPaths.forEach((pts) => { lx.beginPath(); pts.forEach((q, k) => { if (k % 12 === 0) { if (k) lx.lineTo(tm(q.x), tm(q.z)); else lx.moveTo(tm(q.x), tm(q.z)); } }); lx.stroke(); });
      lx.filter = 'none'; lx.globalCompositeOperation = 'source-over';
      const lineTex = new T.CanvasTexture(lc); lineTex.flipY = false; lineTex.anisotropy = 2;
      const U = TR.U; U.tDet.value = TR.detailTexture(); U.tGeo.value = TR.geoTexture(hs, CH, SEA);
      // how much a place belongs to the open sea: 1 on the coast and beyond, 0 inland (lakes and rivers)
      const LD = G.Lands, ON = 256, od = new Uint8Array(ON * ON); for (let j = 0; j < ON; j++) for (let i = 0; i < ON; i++) od[j * ON + i] = (1 - smoothstep(1700, 5700, LD.home((i + 0.5) / ON * SIZE - HALF, (j + 0.5) / ON * SIZE - HALF))) * 255;
      const ot = LD.U.tOcean.value = new T.DataTexture(od, ON, ON, T.RedFormat, T.UnsignedByteType); ot.magFilter = ot.minFilter = T.LinearFilter; ot.needsUpdate = true; LD.build();
      const heightU = { value: null }, crown = { value: TR.crownTexture() };
      const NG = TR.NF, GUV = `(p * ${(1 / SIZE).toExponential(8)} + 0.5) * ${(NG / (NG + 1)).toFixed(8)} + ${(0.5 / (NG + 1)).toFixed(8)}`;
      // Metres above (+) or below (-) the water, smooth between the points of the grid and a little ragged. Land and sea both end where this is 0,
      // so a bank is a curve and not the corners of the triangles
      const SHORE = `float waterline(vec2 p){ vec2 n = vec2(${(NG + 1).toFixed(1)}), q = (${GUV}) * n - 0.5, i = floor(q), f = q - i; vec2 f2 = f * f, f3 = f2 * f, w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
        vec2 a = w0 + w1, b = w2 + w3, x0 = (i - 0.5 + w1 / a) / n, x1 = (i + 1.5 + w3 / b) / n; float h = (textureLod(tGeo, x0, 0.0).a * a.x + textureLod(tGeo, vec2(x1.x, x0.y), 0.0).a * b.x) * a.y + (textureLod(tGeo, vec2(x0.x, x1.y), 0.0).a * a.x + textureLod(tGeo, x1, 0.0).a * b.x) * b.y;
        return (h - 0.5) * 24.0 + (texture2D(tDet, p * 0.0043).r - 0.5) * 1.5 + (texture2D(tDet, p.yx * 0.017).g - 0.5) * 0.7; }\n`;
      // far: the same ground for the other countries, whose shape comes from another set of pictures
      const makeLand = (far) => { const landMat = new T.MeshLambertMaterial(); landMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U, G.Photo.U, LD.U, { tCover: { value: coverTex }, tLines: { value: lineTex }, tCrown: crown, tH: heightU, uSunV: { value: G.SUN } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (far ? LD.FAR_PARS : TR.LAND_PARS + LD.BEND)).replace('#include <begin_vertex>', TR.LAND_VERT);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec3 vTp; uniform sampler2D tOcean; uniform sampler2D tPaved; ${far ? LD.FAR + 'uniform sampler2D tFarCover;' : ''} uniform sampler2D tCover; uniform sampler2D tLines; uniform sampler2D tDet; uniform sampler2D tGeo; uniform sampler2D tCrown; uniform float uCloudT;
            float thash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } uniform vec3 uSunV;
            #define uSunXZ uSunV.xz
            ${G.Fields.GLSL}${far ? '' : SHORE}
            ${G.Photo.PARS}
            ${TR.CLOUDS}`)
          .replace('#include <color_fragment>', `
            vec3 gN; float gRd = 0.0; vec3 dPx = dFdx(vTp), dPy = dFdy(vTp);
            {
              vec2 p = vTp.xz; float dst = length(vTp - cameraPosition), cold = 0.0;
              ${far ? `vec4 fg = farGround(p); if (fg.x < (dst > 9000.0 ? -7.5 : -18.0)) discard; vec4 geo = vec4(-fg.yz / sqrt(1.0 + dot(fg.yz, fg.yz)) * 0.5 + 0.5, clamp(0.59 + fg.w * 0.0035, 0.2, 1.0), 1.0);
              vec4 cov = texture2D(tFarCover, p / ${LD.FS.toFixed(1)} + 0.5), lin = vec4(0.0); cold = cov.g; cov.g = 0.0;`
              : `if (dst < 9000.0 && texelFetch(tPaved, ivec2((p / ${SIZE.toFixed(1)} + 0.5) * vec2(textureSize(tPaved, 0))), 0).r > 0.5) discard; // hidden under a city
              vec4 geo = texture2D(tGeo, ${GUV}); if (geo.a < 0.02) discard; // deep under water
              float wl = 99.0; if (dst < 9000.0 && geo.a < 0.72 && abs(vTp.y - ${SEA.toFixed(1)}) < 9.0) { wl = waterline(p); if (wl < -0.3) discard; } /* a little overlap, so no gap opens between the two */
              vec2 uv = p / ${SIZE.toFixed(1)} + 0.5; vec4 cov = texture2D(tCover, uv), lin = texture2D(tLines, uv);`}
              float nearK = clamp(1.0 - dst / 9000.0, 0.0, 1.0), h = vTp.y;
              // the same small noise picture at four sizes: 5 km, 700 m, 90 m and 11 m across
              const mat2 R1 = mat2(0.80, 0.60, -0.60, 0.80), R2 = mat2(0.45, 0.893, -0.893, 0.45), R3 = mat2(0.96, -0.28, 0.28, 0.96); // turned against each other so that no grid shows
              vec4 dA = texture2D(tDet, p * 0.00019),  dB = texture2D(tDet, R1 * p * 0.00143 + 0.37), dC = texture2D(tDet, R2 * p * 0.0111 + dB.rg * 0.3), dD = vec4(0.5); if (nearK > 0.0) dD = mix(dD, texture2D(tDet, R3 * p * 0.089 + dC.rg * 0.3), min(1.0, nearK * 4.0));
              if (dst > 40000.0) dA = mix(dA, textureLod(tDet, p * 0.0000071 + 0.2, 0.0), smoothstep(40000.0, 200000.0, dst) * 0.85); // from space, patterns hundreds of km wide
              vec2 sl = geo.rg * 2.0 - 1.0; vec2 bB = (dB.ba - 0.5) * R1, bC = (dC.ba - 0.5) * R2, bD = (dD.ba - 0.5) * R3; float steep = dot(sl, sl);
              float relief = smoothstep(0.004, 0.09, steep); float mid = 1.0 - smoothstep(1200.0, 5000.0, dst); bC *= mid; dC.r = mix(0.5, dC.r, mid * 0.7 + 0.3); // small bumps would only show as a pattern from afar
              vec2 bump = (bB * 0.6 + bC * 0.3) * relief + (bC * 0.10 + bD * 0.22) * nearK;
              vec2 rs = sl + bB * 0.25 * relief + bC * 0.22 * relief; float slope = dot(rs, rs) + (dC.r - 0.5) * (0.05 + 0.10 * relief) + max(geo.b - 0.60, 0.0) * 0.55 * relief - smoothstep(900.0, 250.0, h) * smoothstep(0.42, 0.68, dB.g * 0.7 + dC.g * 0.3) * 0.12 * relief * (1.0 - cov.b); /* ridges are blown bare, and grass holds on in patches, not in bands */${far ? ' { float up = smoothstep(15000.0, 90000.0, dst) * smoothstep(150.0, 1500.0, h); slope += up * (0.17 + (dA.g - 0.5) * 0.9 + (dA.r - 0.5) * 0.7 + (dB.r - 0.5) * 0.5); }' : ''} // from far off the small crags blur away, but their bare rock still shows
              float des = cov.b;
              // grass: lush in hollows, dry on ridges and exposed ground
              float dry = clamp(dA.r * 0.9 + dB.r * 0.55 - 0.42 - (geo.b - 0.59) * -0.6, 0.0, 1.0);
              vec3 c = mix(vec3(0.092, 0.126, 0.048), vec3(0.215, 0.198, 0.098), dry); c = mix(c, vec3(0.16, 0.145, 0.085), smoothstep(450.0, 1100.0, h + dB.r * 300.0 + cold * 900.0) * 0.8);
              // farmland: a patchwork of fields, some split in two, with hedges between them and rows along them
              ${far ? 'float sub = 0.0;' : `float town = texture2D(tPaved, uv).g, sub = smoothstep(0.03, 0.42, town + (dB.r - 0.5) * 0.30 + (dC.g - 0.5) * 0.12) * (1.0 - des) * smoothstep(0.14, 0.05, steep) * smoothstep(0.75, 0.5, cov.r) * smoothstep(20000.0, 14000.0, dst);`}
              float past = ${far ? '0.0' : '(1.0 - des) * smoothstep(0.14, 0.03, steep) * smoothstep(430.0, 240.0, h) * smoothstep(0.75, 0.55, cov.r) * smoothstep(15000.0, 10000.0, dst)'};
              if (max(cov.g, past) > 0.03 && sub < 0.97) {
                Field f = fieldAt(p); float fc = ${far ? 'cov.g' : `texture2D(tCover, (p + f.sz * 0.5 - f.r) / ${SIZE.toFixed(1)} + 0.5).g`}, fh = f8(f.id, 0u); bool crop = fc + (f8(f.id, 4u) - 0.5) * 0.5 > 0.42; if (!crop) fh = 0.605 + fh * 0.25; /* whole fields are under the plough or in grass, so no edge runs through the middle of one */ float fh2 = f8(f.id, 8u), fh3 = f8(f.id, 16u), pw = dst * 0.0012; vec2 rr = f.sz.x > f.sz.y ? f.r.yx : f.r; /* rr.x across the rows, which run the long way */
                vec3 field = fh < 0.24 ? mix(vec3(0.070, 0.098, 0.036), vec3(0.112, 0.138, 0.054), fh2) : fh < 0.46 ? mix(vec3(0.262, 0.216, 0.108), vec3(0.330, 0.278, 0.155), fh2) : fh < 0.60 ? mix(vec3(0.118, 0.084, 0.056), vec3(0.186, 0.138, 0.092), fh2) : fh < 0.86 ? mix(vec3(0.098, 0.118, 0.050), vec3(0.158, 0.160, 0.076), fh2) : fh < 0.98 ? mix(vec3(0.205, 0.185, 0.098), vec3(0.265, 0.225, 0.135), fh2) : vec3(0.30, 0.27, 0.060);
                bool grazed = fh >= 0.60 && fh < 0.86; float lie = f8(f.id, 24u); field = mix(field, vec3(0.142, 0.148, 0.070), 0.26); if (!crop) field = mix(c, field, 0.55) * (0.86 + 0.28 * fh3); /* seen through air and weeds no two fields differ as much as paint does */
                /* damp hollows, thin soil, patches the drill missed: every field its own share */
                float bl = (dB.r - 0.5) * 0.7 + (dC.r - 0.5) * 0.5 + (dA.g - 0.5) * 0.5; field *= 1.0 + bl * (0.35 + 0.75 * fh3); field = mix(field, field * vec3(1.18, 0.96, 0.80), clamp((dB.g - 0.5) * 2.2 * fh2 + 0.1, 0.0, 0.8));
                if (dst < 12000.0) { /* strips, tracks, edges and hedges: from further off they are thinner than a pixel */
                if (!grazed) { float sw = 9.0 + 9.0 * floor(lie * 3.0), kS = clamp(1.5 - pw / sw * 3.0, 0.0, 1.0); field *= 1.0 + (step(0.5, fract(rr.x / (2.0 * sw))) - 0.5) * 0.13 * kS * step(0.35, fh3); /* strips worked up and down */
                  float tr = abs(fract(rr.x / 24.0) - 0.5) * 24.0, kT = clamp(1.4 / (0.7 + pw), 0.0, 1.0); field = mix(field, field * 0.70 + vec3(0.02, 0.014, 0.008), (1.0 - smoothstep(0.35, 0.65 + pw, abs(tr - 1.0))) * kT * 0.8); /* wheel tracks */
                  if (dst < 1500.0) field *= 1.0 + sin(rr.x * (fh < 0.60 && fh >= 0.46 ? 4.2 : 8.4)) * 0.13 * clamp(1.4 - (length(dFdx(f.q)) + length(dFdy(f.q))) * 3.2, 0.0, 1.0) * smoothstep(400.0, 60.0, dst); vec2 hd = min(f.r, f.sz - f.r); field *= 1.0 - 0.10 * step(min(hd.x, hd.y), 13.0) * clamp(1.5 - pw / 6.0, 0.0, 1.0); }
                else field = mix(field, field * vec3(0.72, 0.82, 0.66), smoothstep(0.52, 0.66, dC.g * 0.6 + dB.g * 0.4) * 0.8);
                float e = abs(f.s), lane = step(f.k, 0.16), gr = lane > 0.5 ? 0.75 : max((f.k - 0.45) / 0.55, 0.0), al = f.ax > 0.5 ? f.q.x : f.q.y, ragged = (dC.g - 0.5) * 7.0 + (dD.r - 0.5) * 4.0;
                field = mix(field, vec3(0.105, 0.125, 0.055), (1.0 - smoothstep(1.6, 2.6 + pw, e)) * clamp(2.6 / (pw + 1.8), 0.0, 1.0) * 0.75); /* the grass strip between two crops */
                if (lane > 0.5) field = mix(field, vec3(0.265, 0.228, 0.168) * (0.8 + 0.4 * dD.r), (1.0 - smoothstep(2.0, 2.8 + pw, e)) * clamp(2.8 / (pw + 2.0), 0.0, 1.0));
                /* the hedge: low growth all along where the edge is grown, and crowns, each with its shade on the side away from the sun. Near by the crowns are real trees */
                float hc = lane > 0.5 ? 5.5 : 0.0, he = abs(e - hc), far1 = smoothstep(3300.0, 4500.0, dst), cell = floor(al / 11.0), ch = thash(vec2(cell, floor(f.k * 997.0))), here = step(ch, gr * 0.85), cw = 3.0 + 3.4 * fract(ch * 57.0); vec2 cp = vec2((fract(al / 11.0) - 0.5) * 11.0, e - hc);
                float low = (1.0 - smoothstep(1.4, 2.4 + pw, he + ragged * 0.12)) * clamp(2.4 / (pw + 1.4), 0.0, 1.0) * step(0.02, gr), crown = (1.0 - smoothstep(cw - 0.8, cw + 0.6 + pw, length(cp) + ragged * 0.25)) * here * clamp(5.0 / (pw + 3.0), 0.0, 1.0) * far1;
                vec2 sd2 = normalize(uSunXZ + 1e-4); float away = (f.ax > 0.5 ? sd2.y : sd2.x) * sign(f.s), shd = (1.0 - smoothstep(cw, cw + 2.5 + pw, abs(e - hc - 3.5))) * step(0.0, -away) * abs(away) * here * clamp(5.0 / (pw + 3.0), 0.0, 1.0) * far1;
                field *= 1.0 - 0.5 * shd; field = mix(field, vec3(0.044, 0.062, 0.025) * (0.75 + 0.6 * dD.g), max(low * 0.85, crown) * smoothstep(12000.0, 9000.0, dst)); } c = mix(c, field, crop ? smoothstep(0.02, 0.10, max(cov.g, past)) : past);
              }
${far ? '' : `/* the edge of a town: gardens, paddocks, yards and waste ground, in small plots */
              lin.g = max(lin.g, min(1.0, town * 1.5));
              if (sub > 0.01) { Field f = fieldAt(p * 2.7 + 9000.0); float e = abs(f.s) / 2.7, u0 = f8(f.id, 0u), u1 = f8(f.id, 8u), u2 = f8(f.id, 16u), pw = dst * 0.0012;
                vec3 g = u0 < 0.50 ? mix(vec3(0.088, 0.122, 0.044), vec3(0.150, 0.165, 0.072), u1) : u0 < 0.68 ? vec3(0.190, 0.165, 0.095) : u0 < 0.80 ? vec3(0.175, 0.140, 0.098) : u0 < 0.90 ? vec3(0.235, 0.215, 0.185) : vec3(0.062, 0.088, 0.034); g *= 0.72 + 0.35 * dB.r + 0.25 * dC.r + 0.2 * u2;
                float rows = f.sz.x > f.sz.y ? f.r.y : f.r.x; if (u0 > 0.40 && u0 < 0.80) g *= 1.0 + 0.22 * (step(0.5, fract(rows / 22.0)) - 0.5) * clamp(1.6 - pw * 0.4, 0.0, 1.0);
                float yard = (1.0 - smoothstep(9.0, 16.0, length(f.r / 2.7 - f.sz / 5.4 * vec2(0.5 + u1, 0.5 + u2)) + (dC.r - 0.5) * 8.0)) * step(0.45, u2); g = mix(g, vec3(0.26, 0.235, 0.195), yard * 0.8);
                float lane = step(f.k, 0.42); g = mix(g, lane > 0.5 ? vec3(0.215, 0.195, 0.165) : vec3(0.050, 0.068, 0.028), (1.0 - smoothstep(1.8, 2.8 + pw, e + (dC.g - 0.5) * 2.0 * (1.0 - lane))) * clamp(2.6 / (pw + 1.8), 0.0, 1.0) * 0.85); c = mix(c, g, sub); }`}
              // desert: sand and gravel plains, pale dry wadis where water once ran, wind ripples
              if (des > 0.01) {
                vec3 sd = mix(vec3(0.47, 0.335, 0.190), vec3(0.36, 0.235, 0.125), smoothstep(0.3, 0.7, dA.r + (dB.r - 0.5) * 0.5)); sd = mix(sd, sd * vec3(0.70, 0.68, 0.68), smoothstep(0.48, 0.72, dB.r * 0.6 + dA.g * 0.5) * 0.8);
                float wv = abs(dA.r * 2.0 - 0.9) + (dB.r - 0.5) * 0.05, wadi = 1.0 - smoothstep(0.012, 0.045, wv); sd = mix(sd, vec3(0.53, 0.43, 0.29), wadi * 0.6);
                float scrub = smoothstep(0.70, 0.80, dC.r + dD.r * 0.25 - 0.1 + smoothstep(0.12, 0.02, wv) * 0.12) * (1.0 - wadi); sd = mix(sd, vec3(0.13, 0.13, 0.065), scrub * 0.55);
                sd *= 1.0 + sin(dot(p, vec2(0.34, 0.2)) + dB.r * 26.0) * 0.045 * nearK;
                // settled land near towns and roads: small walled plots, some planted, some ploughed, dirt lanes between
                float lie = smoothstep(0.36, 0.62, dA.g * 0.45 + dB.g * 0.55); if (lin.g * (0.14 + 0.80 * lie) > 0.06 && steep < 0.1) {
                Field f = fieldAt(p * 2.7 + 9000.0); float e = abs(f.s) / 2.7, ph = f8(f.id, 0u), ph2 = f8(f.id, 8u), ph3 = f8(f.id, 16u), pw = dst * 0.0012, planted = step(ph, lin.g * (0.14 + 0.80 * lie)) * smoothstep(0.10, 0.03, steep); /* worked land lies together where the soil is good */
                vec3 plot = ph2 < 0.20 ? mix(vec3(0.120, 0.140, 0.058), vec3(0.170, 0.178, 0.078), ph3) : ph2 < 0.48 ? vec3(0.235, 0.205, 0.110) : ph2 < 0.76 ? vec3(0.300, 0.215, 0.130) : vec3(0.385, 0.300, 0.180); plot = mix(plot, sd, 0.30 + 0.25 * ph3); plot *= 0.80 + 0.5 * dB.r * ph3 + 0.3 * (dC.r - 0.5);
                float rows = f.sz.x > f.sz.y ? f.r.y : f.r.x; plot *= 1.0 + sin(rows * 0.62) * 0.09 * clamp(1.3 - pw * 0.5, 0.0, 1.0);
                float brd = (1.0 - smoothstep(1.2, 2.2 + pw, e + (dC.g - 0.5) * 2.0)) * clamp(2.2 / (pw + 1.6), 0.0, 1.0); plot = mix(plot, f.k < 0.5 ? vec3(0.42, 0.33, 0.21) : vec3(0.15, 0.15, 0.075), brd * 0.8); sd = mix(sd, plot, planted * 0.9); }
                c = mix(c, sd, des);
              }
              c *= 0.72 + 0.32 * dC.r + 0.24 * mix(0.5, dD.g, nearK);
              // photographs: one tile 17 m wide for low flight and one stretched over 150 m that still shows from a few kilometres, turned against each other
              float phN = uPh * smoothstep(2600.0, 500.0, dst), phF = uPh * smoothstep(16000.0, 5000.0, dst), phR = uPh * smoothstep(60000.0, 25000.0, dst);
              if (phF > 0.0) { float pl = des > 0.5 ? (dB.r + (dC.g - 0.5) * 0.3 > 0.5 ? 4.0 : 3.0) : dry + (dC.g - 0.5) * 0.3 > 0.62 ? 3.0 : 2.0;
                vec4 pf = phG(pl, R1 * p / 151.0); pf.w *= 0.35; c = phTint(c, pf, phF * 0.42); bump += pf.xy * R1 * 0.10 * phF;
                if (phN > 0.0) { vec4 pn = phG(pl, R3 * p / 17.0); pn.w *= 0.4; c = phTint(c, pn, phN * 0.6); bump += pn.xy * R3 * 0.32 * phN; } }
              if (dst < 340.0) { // tufts, bare patches and stones under a low aircraft or a walker: the picture is bent by the larger ones, so its repeats do not show
                float k1 = smoothstep(340.0, 70.0, dst), k2 = smoothstep(45.0, 8.0, dst); vec4 dE = texture2D(tDet, R1 * p * 0.27 + dD.rg * 0.10 + dC.rg * 0.5), dF = texture2D(tDet, R2 * p * 1.3 + dE.rg * 0.06); c *= 1.0 + (dE.r - 0.5) * 0.55 * k1 + (dF.r - 0.5) * 0.7 * k2;
                c = mix(c, mix(vec3(0.20, 0.165, 0.11), vec3(0.42, 0.32, 0.20), des), smoothstep(0.62, 0.8, dE.g * 0.6 + dD.r * 0.45) * 0.4 * k1); if (uPh > 0.0 && dst < 90.0) { vec4 pe = phG(des > 0.5 ? 4.0 : 3.0, R2 * p / 3.1); pe.w *= 0.4; float ke = smoothstep(90.0, 25.0, dst); c = phTint(c, pe, ke * 0.75); bump += pe.xy * R2 * 0.4 * ke; } bump += ((dE.ba - 0.5) * 0.35 * k1 + (dF.ba - 0.5) * 0.3 * k2); }
              // stream beds: greener ground where water gathers
              float wet = smoothstep(0.42, 0.85, cov.a); c = mix(c, mix(vec3(0.05, 0.085, 0.028), vec3(0.42, 0.34, 0.23), des), wet * 0.5);
              // woods
              float fo = smoothstep(0.38, 0.52, cov.r + (dB.r - 0.5) * 0.45 + (dC.r - 0.5) * 0.25);
              if (fo > 0.0) { vec4 cr = texture2D(tCrown, p * 0.0042); vec4 cr2 = texture2D(tCrown, p.yx * 0.00151 + 0.2); vec3 leaf = mix(vec3(0.020, 0.042, 0.014), vec3(0.058, 0.088, 0.026), cr.a * 0.6 + dB.r * 0.5); leaf = mix(leaf, leaf * vec3(0.62, 0.80, 0.85), smoothstep(250.0, 600.0, h));
                leaf *= (0.35 + 1.0 * cr.b) * (0.75 + 0.5 * cr2.b); float lowK = smoothstep(450.0, 160.0, dst); /* close by one looks at the floor between the trunks: needles, soil and moss */
                if (lowK > 0.0) { vec3 fl = mix(vec3(0.088, 0.070, 0.042), vec3(0.060, 0.078, 0.030), smoothstep(0.42, 0.62, dD.g * 0.6 + dC.r * 0.4)) * (0.6 + 0.8 * dD.r); if (uPh > 0.0) { vec4 ff = phG(3.0, R2 * p / 3.7); ff.w *= 0.4; fl = phTint(fl, ff, 0.9); } leaf = mix(leaf, fl, lowK); }
                c = mix(c, leaf, fo); bump = mix(bump, (cr.rg - 0.5) * 0.95 * clamp(1.4 - dst / 16000.0, 0.35, 1.0) + (cr2.rg - 0.5) * 0.4, fo); }
              // rock shows wherever the ground is too steep to hold soil; layered sandstone in the south
              float gul = ${far ? '0.0' : 'max(smoothstep(0.30, 0.62, cov.a) * smoothstep(0.05, 0.16, steep), smoothstep(0.55, 0.46, geo.b) * smoothstep(0.50, 0.32, steep) * 0.9)'}; // gullies on the slopes and the foot of a wall: worn debris instead of bare rock
              float ledge = 0.0, rk = smoothstep(0.30, 0.46, slope + smoothstep(700.0, 1700.0, h) * 0.16 + (dB.r - 0.5) * 0.10); 
              if (rk > 0.0) { float band = texture2D(tDet, vec2(h * 0.0042 + dB.r * 0.10, 0.31)).r; vec3 rc = mix(mix(vec3(0.120, 0.112, 0.102), vec3(0.265, 0.245, 0.220), mix(dC.r, 0.5, phR * 0.8) * 0.65 + dB.r * 0.35), mix(vec3(0.260, 0.120, 0.070), vec3(0.500, 0.300, 0.185), band), des); rc *= 0.70 + 0.6 * mix(dD.r, 0.5, phR); rc *= 0.80 + 0.40 * texture2D(tDet, vec2(h * 0.0021 + dA.g * 0.25, dot(p, vec2(0.000031, 0.000047)))).r; // beds of paler and darker stone
                rc = mix(rc, mix(vec3(0.30, 0.285, 0.26), vec3(0.50, 0.36, 0.23), des) * (0.75 + 0.5 * dC.r), gul * 0.55);
                if (phR > 0.0) { /* A face is looked at from the side, so the pictures are laid on the plane it is turned to and not drawn out down the slope. What they know of its shape is turned with them: along the face, and up it. So every ledge has a lit top and a dark foot */
                  vec2 an = abs(sl); float ax = step(0.0, an.x - an.y + (dB.g - 0.5) * 0.24), flatK = step(max(an.x, an.y), 0.50 + (dB.b - 0.5) * 0.16); vec2 q = ax > 0.5 ? vec2(p.y, h * 1.3) : vec2(p.x, h * 1.3), gx = ax > 0.5 ? dPx.zy : dPx.xy, gy = ax > 0.5 ? dPy.zy : dPy.xy; gx.y *= 1.3; gy.y *= 1.3;
                  if (flatK > 0.5) { q = p; gx = dPx.xz; gy = dPy.xz; } /* how fast the place changes from pixel to pixel, told outright: where the plane switches, the card would guess wrong and leave a line */
                  vec2 su = flatK > 0.5 ? vec2(1.0, 0.0) : ax > 0.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0), sv = flatK > 0.5 ? vec2(0.0, 1.0) : -sl / sqrt(max(steep, 1e-4)) * sqrt(max(1.0 - steep, 0.05));
                  const vec2 S0R = vec2(1.0 / 1900.0, 1.0 / 1250.0); vec4 r0 = phGd(1.0, q * S0R, gx * S0R, gy * S0R); r0.w *= 0.5; rc = phTint(rc, r0, phR * mix(0.95, 0.70, phF)); vec2 rb = r0.xy * 0.95 * phR; /* cliffs and terraces, hundreds of metres across */
                  ledge = smoothstep(0.02, 0.34, r0.y + r0.z * 0.25) * (1.0 - flatK) * phR;
                  if (phF > 0.0) { vec4 r1 = phGd(5.0, q / 430.0, gx / 430.0, gy / 430.0), r2 = phGd(1.0, q.yx / 97.0, gx.yx / 97.0, gy.yx / 97.0); r2.w *= 0.4; r1.w *= 0.35; rc = phTint(rc, r1, phF * 0.85 * (1.0 - 0.7 * gul)) * (1.0 + 0.16 * phF); rc = phTint(rc, r2, phF * 0.5); rb += (r1.xy * 0.85 + r2.yx * 0.35) * phF; }
                  if (phN > 0.0) { vec4 r3 = phGd(0.0, q / 23.0, gx / 23.0, gy / 23.0); rc = phTint(rc, r3, phN * 0.8); rb += r3.xy * 0.45 * phN; }
                  bump = bump * (1.0 - rk) + (su * rb.x + sv * rb.y) * rk * (1.0 - 0.6 * gul); }
                rk *= 1.0 - ledge * 0.85 * smoothstep(1250.0, 700.0, h + (dB.g - 0.5) * 300.0) * (1.0 - des); /* grass holds on the ledges, snow lies on them higher up */
                c = mix(c, rc, rk); bump += (bB * 0.5 + (bC * 0.5 + bD * 0.25 * nearK) * (1.0 - phR)) * rk * (1.0 - 0.5 * phR); } /* the ground's own patterns are laid flat from above and would draw out into hair on a steep face */
              // snow lies on high ground but slides off the steep faces
              float sn = smoothstep(1180.0, 1620.0, h + ${far ? '-250.0 + cold * 1900.0' : '0.0'} + (dB.r - 0.5) * 520.0 + (geo.b - 0.59) * -500.0) * (1.0 - smoothstep(0.36, 0.58, slope - gul * 0.10 - ledge * 0.22)) * (1.0 - des); c = mix(c, vec3(0.80, 0.84, 0.90), sn); bump *= 1.0 - sn * 0.55;
              // beaches, darker where the waves reach
              float bh = ${far ? 'h' : `(wl < 90.0 ? mix(wl + ${SEA.toFixed(1)}, h, smoothstep(2.0, 6.0, wl)) : h)`} + (dC.r - 0.5) * 1.2, sand = smoothstep(-0.4, -1.4, bh); float ocean = ${far ? '1.0 - cold * 0.6' : `texture2D(tOcean, uv).r`}; // lakes and rivers have muddy, grown-over banks instead
              /* a river bank: rough grass going over to wet mud and gravel at the water */ vec3 bank = mix(vec3(0.105, 0.120, 0.052), vec3(0.200, 0.168, 0.112), smoothstep(-3.6, -5.2, bh + (dB.g - 0.5) * 2.4 + (dC.g - 0.5) * 1.6)) * (0.62 + 0.5 * dC.r + 0.3 * dD.g); c = mix(c, mix(bank, vec3(0.50, 0.42, 0.28) * (0.85 + 0.3 * dD.r), max(ocean, des * 0.8)), sand); c *= 1.0 - mix(0.12, 0.45, ocean) * smoothstep(-4.4, -5.6, bh); c = mix(c, vec3(0.055, 0.085, 0.035) * (0.7 + 0.9 * dD.r), smoothstep(-2.2, -3.6, bh) * smoothstep(-6.4, -5.0, bh) * (1.0 - max(ocean, des * 0.8)) * 0.6);
              float road = smoothstep(0.32, 0.5, lin.r) * clamp(dst / 9000.0 - 0.2, 0.0, 1.0); c = mix(c, vec3(0.10), road * 0.8); gRd = smoothstep(0.2, 0.6, lin.r) * clamp(dst / 9000.0 - 0.2, 0.0, 1.0) * (0.25 + lin.g); // the road itself is a mesh; this only carries it into the distance
              // far off, the thinned-out mesh is too coarse to hold a river: there the water is painted from the fine map
              float wtr = smoothstep(0.53, 0.47, geo.a) * smoothstep(4500.0, 7500.0, dst); c = mix(c, mix(vec3(0.05, 0.13, 0.22), vec3(0.24, 0.36, 0.50), pow(1.0 - clamp((cameraPosition.y - h) / dst, 0.0, 1.0), 3.0)), wtr); bump *= 1.0 - wtr;
              diffuseColor.rgb = c * clamp(0.42 + geo.b, 0.62, 1.22);
              sl += bump; gN = normalize(vec3(sl.x, sqrt(max(1.0 - dot(sl, sl), 0.06)), sl.y));
            }`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, 0.6, 0.28) * 0.10 * gRd * uWx[' + G.WX.S0 + '].y;') // lit highways
          .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= cloudShade(vTp.xz); reflectedLight.indirectDiffuse += diffuseColor.rgb * uWx[' + (G.WX.S0 + 3) + '].rgb * (0.38 + 0.62 * gWx) * mix(vec3(0.10, 0.10, 0.08), vec3(0.17, 0.25, 0.38), gN.y * 0.5 + 0.5);');
      };
      G.sunShadow(landMat); const key = 'land' + (far ? 1 : 0); landMat.customProgramCacheKey = () => key; return G.holed(landMat); };
      this.land = new TR.Land(this.scene, hs, SIZE, makeLand(false)); heightU.value = this.land.tex; G.LandLight.build(hs, TR.NF, cim, CS, CITIES);
      this.abroad = new TR.Land(this.scene, null, LD.FS, makeLand(true), LD.patches());
      // Animated sea: two long swells plus scrolling ripples from the noise picture, shallows and surf from the height map.
      // It is laid only where there is water, so the GPU spends nothing on sea hidden under the land.
      const seaU = this.seaU = { time: { value: 0 }, amp: { value: 1 }, wind: { value: 0.35 } }; // wind: 0 calm, 1 a storm
      // far: the ocean beyond the home map. It is one sheet that closes round the whole planet, so it has no edge
      const makeSea = (far) => { const seaMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.10, metalness: 0 }); seaMat.defines.WATER = 1; seaMat.customProgramCacheKey = () => 'sea' + (far ? 1 : 0); seaMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U, LD.U, { uTime: seaU.time, uAmp: seaU.amp, uWind: seaU.wind });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + LD.BEND).replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; transformed = bend(transformed);`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec3 vWp; uniform vec2 uAnchor; uniform sampler2D tOcean; ${far ? LD.FAR + LD.GLOBE : ''} uniform float uTime; uniform float uAmp; uniform float uWind; uniform sampler2D tDet; uniform sampler2D tGeo; uniform float uCloudT; ${far ? '' : SHORE}
            ${TR.CLOUDS}`)
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            vec2 p = vWp.xz; ${far ? `float depth = max(abs(p.x), abs(p.y)) < ${(LD.FH - 2000).toFixed(1)} ? ${SEA.toFixed(1)} - farGround(p).x : 74.0; if (depth < -5.5) discard;`
            : `float depth = -((texture2D(tGeo, ${GUV}).a - 0.5) * 24.0); if (depth < -5.7) discard; if (depth < 5.0 && length(vWp - cameraPosition) < 9000.0) { depth = -waterline(p); if (depth < 0.0) discard; } /* metres of water */`}`)
          .replace('#include <color_fragment>', `#include <color_fragment>
            float sDist = length(vWp - cameraPosition), sFade = uAmp / (1.0 + sDist * 0.00016);
            /* everything runs before the wind (WD): crests lie across it, three sizes of them, each as fast as real waves of its length, and turned a little against each other */
            const vec2 WD = vec2(0.906, 0.423); const mat2 T1 = mat2(0.906, -0.423, 0.423, 0.906), T2 = mat2(0.707, -0.707, 0.707, 0.707), T3 = mat2(0.988, -0.156, 0.156, 0.988); /* T * p: along the run of the waves, and across */
            vec2 e1 = T1 * p, e2 = T2 * p, e3 = T3 * p; const vec2 ST = vec2(1.0, 0.42); vec4 w1 = texture2D(tDet, e1 * ST * 0.0021 - vec2(uTime * 0.0200, 0.0)), w2 = texture2D(tDet, e2 * ST * 0.0079 - vec2(uTime * 0.038, 0.0) + 0.31), w3 = texture2D(tDet, e3 * ST * 0.027 - vec2(uTime * 0.070, 0.0) + w1.r * 0.25), wl = texture2D(tDet, p * 0.00017 + 0.6), wg = texture2D(tDet, e1.yx * vec2(0.00061, 0.00037) + wl.rg * 0.2 - uTime * vec2(0.0, 0.002)); if (sDist > 30000.0) wl = mix(wl, textureLod(tDet, p * 0.0000059 + 0.1, 0.0), smoothstep(30000.0, 160000.0, sDist) * 0.85);
            float ph1 = dot(p, vec2(0.0380, 0.0177)) - uTime * 0.64 + w1.r * 3.0 + wl.g * 9.0, ph2 = dot(p, vec2(0.0330, 0.0560)) - uTime * 0.80 + w1.g * 4.0;
            float gust = smoothstep(0.30, 0.72, wl.r * 0.5 + wg.r * 0.5); /* patches of fresher wind, darker and rougher from above */
            vec2 sw = WD * cos(ph1) * 0.034 + vec2(0.508, 0.861) * cos(ph2) * 0.026; sw *= clamp(1.3 - sDist / 2600.0, 0.0, 1.0) * (0.4 + 1.2 * gust); if (sDist < 700.0) sw += (texture2D(tDet, p * 0.093 + w2.rg * 0.4 - WD * uTime * 0.07).ba - 0.5) * 0.45 * (1.0 - sDist / 700.0);
            sw += ((w1.ba - 0.5) * ST * 0.34 * T1 + (w2.ba - 0.5) * ST * 0.60 * T2 + (w3.ba - 0.5) * ST * 0.70 * T3) * (0.62 + 0.6 * gust) * (0.75 + 0.7 * uWind);
            depth = max(depth, 0.0); float open = ${far ? '1.0' : `texture2D(tOcean, p / ${SIZE.toFixed(1)} + 0.5).r`}; vec4 gl = vec4(0.0);
            vec3 deepC = mix(vec3(0.034, 0.047, 0.034), mix(vec3(0.006, 0.030, 0.050), vec3(0.010, 0.044, 0.058), wl.r), open), shalC = mix(vec3(0.080, 0.082, 0.050), vec3(0.075, 0.180, 0.165), open); /* rivers carry silt, the open sea is clear */
            diffuseColor.rgb = mix(shalC, deepC, 1.0 - exp(-max(depth, 0.0) * ${far ? '0.09' : 'mix(0.55, 0.22, open)'}));
            sFade *= mix(0.45, 1.0, open); // lakes and rivers lie calmer than the sea
            float crest = w1.r * 0.42 + w2.r * 0.40 + w3.r * 0.18 + (wg.g - 0.5) * 0.34 + (gust - 0.5) * 0.10, lim = 0.77 - 0.12 * uWind, cap = smoothstep(lim, lim + 0.07, crest) * smoothstep(0.40, 0.62, w3.g * 0.6 + w2.g * 0.4); /* a crest breaks where waves of all sizes stand on top of each other */
            float trail = smoothstep(lim - 0.11, lim + 0.06, crest); if (trail > 0.0 && sDist < 5000.0) trail *= smoothstep(0.52, 0.80, textureLod(tDet, e1 * vec2(0.006, 0.055) - vec2(uTime * 0.008, 0.0), max(0.0, log2(sDist * 0.02))).g) * 0.30 * (1.0 - sDist / 5000.0); else trail = 0.0; /* and leaves thin foam drawn out down the wind */
            cap = max(cap, trail) * open * clamp(1.4 - sDist * 0.00016, 0.0, 1.0) * uAmp;
            float surf = (1.0 - smoothstep(0.5, 2.6, depth + (w2.r - 0.5) * 2.2 + sin(uTime * 0.55 + w1.r * 12.0) * 0.5)) * (0.45 + 0.55 * w3.g) * open;
            cap = clamp(max(cap * 0.55, surf * 0.75), 0.0, 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.88), cap);
            ${far ? 'float beyond = smoothstep(620000.0, 780000.0, length(p)); if (beyond > 0.0) { gl = globeAt(p + (texture2D(tDet, p * 0.0000019).rg - 0.5) * 2.4e5 + (texture2D(tDet, p.yx * 0.000011).rg - 0.5) * 5.0e4, sDist); gl.a *= beyond; diffuseColor.rgb = mix(diffuseColor.rgb, gl.rgb, gl.a); }' : ''} // land and cloud on the rest of the planet`)
          .replace('#include <normal_fragment_maps>', 'vec2 hq = p - uAnchor; float hl = length(hq), ha = hl > 40000.0 ? hl / 6371000.0 : 0.0; normal = normalize((viewMatrix * vec4(normalize(vec3(-sw.x * sFade * 1.7 * (1.0 - gl.a), cos(ha), -sw.y * sFade * 1.7 * (1.0 - gl.a)) + vec3(hq.x, 0.0, hq.y) * (sin(ha) / max(hl, 1.0))), 0.0)).xyz);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + 0.13 * clamp(sDist / 400.0, 0.0, 1.0) + (0.15 + 0.08 * uWind + 0.05 * gust) * clamp(sDist / 7000.0, 0.0, 1.0), 0.7, cap); roughnessFactor = mix(roughnessFactor, 1.0, gl.a);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= (1.0 - cap) * (1.0 - gl.a);')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float cs = cloudShade(vWp.xz); reflectedLight.directDiffuse *= cs; reflectedLight.directSpecular *= cs * cs * mix(1.0, 0.35 + 2.6 * w3.r * w3.r * (0.4 + 1.2 * w2.g), uAmp * clamp(1.0 - sDist / 9000.0, 0.0, 1.0)); } /* the path of the sun breaks up into glints */');
      }; return G.holed(seaMat, null, true); };
      this.seas = [new T.Mesh(this.land.seaGeometry(SEA + 0.5), makeSea(false)), new T.Mesh(LD.oceanGeometry(), makeSea(true))].map((sea, k) => { sea.renderOrder = 82 + k; sea.position.y = SEA; sea.frustumCulled = false; sea.matrixAutoUpdate = false; sea.updateMatrix(); this.scene.add(sea); return sea; });
    }
    // the grass of an airport and the open ground round the space center
    _nearField(x, z) {
      for (let i = 0; i < AIRPORTS.length; i++) { const a = AIRPORTS[i]; if (Math.abs(z - a.z) < 2300 && x > a.x - 420 && x < a.x + 900) return true; }
      return Math.hypot(x - PAD.x, z - PAD.z) < 1000;
    }

    rawHeight(x, z) {
      if (x < -HALF || x > HALF || z < -HALF || z > HALF) return G.Lands.height(x, z);
      const n = this.hN, c = SIZE / n, fx = clamp((x + HALF) / c, 0, n - 0.001), fz = clamp((z + HALF) / c, 0, n - 0.001);
      const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, hs = this.heights, k = iz * (n + 1) + ix;
      // the same two triangles the GPU draws, so wheels meet the ground exactly where it is seen
      return u + v <= 1 ? hs[k] + u * (hs[k + 1] - hs[k]) + v * (hs[k + n + 1] - hs[k]) : hs[k + n + 2] + (1 - u) * (hs[k + n + 1] - hs[k + n + 2]) + (1 - v) * (hs[k + 1] - hs[k + n + 2]);
    }
    groundHeight(x, z) { if (onDeck(x, z)) return CARRIER.deckY; const h = Math.max(this.rawHeight(x, z), SEA) + this.airdef.rise(x, z); return this.scars ? h + this.scars.dig(x, z, h) : h; } // with the holes bombs have dug
    onDeck(x, z) { return onDeck(x, z); }
    surfaceAt(x, z) {
      if (onDeck(x, z)) return 'paved';
      if (this.scars && this.scars.inside(x, z)) return 'grass'; // bare earth in a crater
      if (this.rawHeight(x, z) < SEA + 0.4) return 'water';
      for (let i = 0; i < this.paved.length; i++) { const p = this.paved[i]; if (x > p[0] && x < p[1] && z > p[2] && z < p[3]) return 'paved'; }
      for (let i = 0; i < CITIES.length; i++) { const t = CITIES[i]; if (Math.abs(x - t.x) < t.r + 200 && Math.abs(z - t.z) < t.r + 200 && G.cityPaved(t, x, z)) return 'paved'; }
      return 'grass';
    }

    _airport(ap, idx) {
      const sc = this.scene, ox = ap.x, oz = ap.z, main = idx === 0;
      const fld = new G.Airfield.Slabs(), rds = new G.Airfield.Slabs(); if (!this.fieldMat) { this.fieldMat = G.Airfield.material(); this.roadMat = G.accessMaterial(); }
      const pave = (x0, x1, z0, z1) => this.paved.push([x0 + ox, x1 + ox, z0 + oz, z1 + oz]);
      const lay = (x0, x1, z0, z1, k, y, u, v, turn) => { fld.add(x0, x1, z0, z1, y, k, u || 0, v || 0, turn); pave(x0, x1, z0, z1); };
      const road = (x0, x1, z0, z1) => { const wide = x1 - x0 > z1 - z0; if (x1 < x0 || z1 < z0) return; rds.add(x0, x1, z0, z1, 0.05, (wide ? z1 - z0 : x1 - x0) / 2, (x0 + x1) / 2, (z0 + z1) / 2, wide); pave(x0, x1, z0, z1); };
      lay(-30, 30, -1800, 1800, 0, 0.08); [[-42, -29, -1860, 1860], [29, 42, -1860, 1860], [-29, 29, -1860, -1799], [-29, 29, 1799, 1860]].forEach((t) => lay(t[0], t[1], t[2], t[3], 1, 0.03));
      G.Airfield.LINKS.forEach((z) => lay(29, 130, z - 15, z + 15, 4, 0.05, 80, z, true));
      const E = G.APRON_END, A = G.buildAirport(this, ap, idx); lay(160, E, -480, 480, 5, 0.05, (160 + E) / 2, 0); // aircraft stand on this one; behind it the buildings, the road past them and the car park
      lay(E, 646, -480, -410, 7, 0.05); lay(E, 646, -395, 500, 7, 0.05); road(646, 660, -395, 500); lay(660, A.lot[1], A.lot[2], A.lot[3], 8, 0.03);
      if (main) { road(-390, 660, -1950, -1935); road(646, 660, -1935, -410); }
      if (main) { road(E, 660, -410, -395); road(-410, -390, -4200, 1200); road(-390, 130, 1185, 1200); }
      else if (!ap.noLink) { const t = CITIES.find((c) => c.name === ap.city), tx = t.x - ox, reach = (z, s) => { let x = tx - s * t.r; for (let i = 0; i < 40 && !G.cityPaved(t, x + ox, z + oz); i++) x += s * 25; return x; }; if (tx > 0) road(E, reach(-402, 1), -410, -395); else { road(reach(-202, -1), -95, -210, -195); road(-110, -95, -1935, -210); road(-110, 660, -1950, -1935); road(646, 660, -1935, -410); road(E, 660, -410, -395); } } // west of the runway the road goes round its end
      else road(E, 660, -410, -395);
      // lights
      const L = (x, z, r, g, b) => { this.lamps.push([x + ox, 0.6, z + oz, r, g, b, 1.5, 0.45]); };
      for (let z = -1800; z <= 1800; z += 60) { L(-31, z, 1, 0.95, 0.8); L(31, z, 1, 0.95, 0.8); }
      for (let x = -27; x <= 27; x += 6) { L(x, 1802, 0.1, 1, 0.2); L(x, -1802, 1, 0.1, 0.1); }
      for (let i = 1; i <= 14; i++) for (let k = -1; k <= 1; k++) L(k * 3, 1800 + i * 30, 1, 1, 1);
      for (let z = -1740; z <= 1740; z += 90) L(145, z, 0.2, 0.4, 1);
      // the flight line beside the take-off end, noses towards the taxiway: any of these can be taken on foot (js/walk.js)
      const line = G.flightLine(idx); lay(160, 305, line.z0, 1700, 6, 0.05, 232.5, (line.z0 + 1700) / 2);
      [[-1750, -480, 2], [-480, 480, 3], [480, line.z0, 2], [line.z0, 1700, 3], [1700, 1750, 2]].forEach((t) => lay(130, 160, t[0], t[1], t[2], 0.05, 145, 0));
      [[fld, this.fieldMat], [rds, this.roadMat]].forEach((q) => { const m = q[0].mesh(q[1]); m.position.set(ox, 0, oz); m.matrixAutoUpdate = false; m.updateMatrix(); sc.add(m); });
      line.forEach((p) => G.parkAircraft(this, p.id, ox + p.x, 0, oz + p.z, Math.PI / 2, 0));
    }

    _carrier() {
      const c = CARRIER, gb = new GB(), hull = C(0x5d646c), deckC = C(0x33363a), white = C(0xe6e6e0), yel = C(0xd9b02a), Y = c.deckY;
      gb.prism([[0, -168], [14, -140], [20, -80], [20, 140], [16, 166], [-16, 166], [-20, 140], [-20, -80], [-14, -140]], -12, Y - 3, hull, null, { top: 1.0, cap: false });
      gb.prism(c.deck, Y - 3, Y, hull, null, { capCol: deckC });
      gb.box(-39, Y - 9, 40, 10, 6, 60, hull); gb.box(34, Y - 9, -10, 8, 6, 50, hull); // elevators / sponsons
      // deck markings
      for (let z = -160; z < 160; z += 16) gb.box(-4, Y, z + 4, 0.7, 0.06, 8, white);
      gb.box(-16, Y, -60, 0.6, 0.06, 200, white); gb.box(8, Y, -60, 0.6, 0.06, 200, white);
      gb.box(-22, Y, 60, 0.7, 0.06, 215, yel, null, null, 0.14); gb.box(4, Y, 60, 0.7, 0.06, 215, white, null, null, 0.14);
      for (let i = 0; i < 4; i++) gb.box(-9, Y + 0.05, 95 + i * 13, 44, 0.12, 0.5, C(0x9aa0a6), null, null, 0.14); // arrestor wires
      gb.box(-10, Y, -155, 0.7, 0.06, 20, yel); gb.box(10, Y, -155, 0.7, 0.06, 20, yel);
      [[24, 20], [26, 80], [-33, 30], [30, -70]].forEach((t) => { gb.box(t[0], Y, t[1], 2.2, 1.3, 3.6, yel); gb.box(t[0], Y + 1.3, t[1] + 0.6, 1.6, 0.9, 1.4, C(0x2a2c30)); });
      gb.box(34, Y, 125, 3, 9, 3, C(0xd9b02a)); gb.box(30, Y + 9, 125, 12, 1, 1.4, C(0xd9b02a)); // deck crane
      for (let z = -50; z <= 150; z += 25) { gb.box(36.4, Y, z, 0.3, 1.1, 0.3, white); gb.box(-38.4, Y, z * 0.6 + 50, 0.3, 1.1, 0.3, white); }
      const m = new T.Mesh(gb.build(), this.cityMat); m.position.set(c.x, 0, c.z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m);
      // island superstructure (solid: you can fly into it)
      const ib = new GB(), grey = C(0x6c737b);
      ib.box(0, 0, 0, 11, 16, 34, grey, [3, 4, 1, 2]); ib.box(0, 16, -3, 12, 6, 22, grey, [2.2, 3, 3, 4]); ib.box(0, 22, -3, 8, 5, 12, grey, [2, 2.5, 3, 5]);
      ib.cyl(0, 27, 2, 1, 16, 8, grey); ib.box(0, 36, 2, 8, 3, 1, C(0x8a9097)); ib.box(0, 30, -6, 5, 3, 3, C(0x8a9097)); ib.add(new T.SphereGeometry(1, 12, 8), 0, 30, 10, 2.6, 2.6, 2.6, white);
      this.addBuilding(ib, c.x + 30, Y, c.z + 45, { name: 'carrier island', airport: true, ch: Y + 40, hp: 9 });
      // parked jets along the deck edge
      [['f35', 27, -40, 0.5], ['f16', 28, -15, 0.5], ['f35', 27, 105, 0.4], ['f22', -31, 70, -2.2]].forEach((p) => {
        G.parkAircraft(this, p[0], c.x + p[1], Y, c.z + p[2], p[3], 0, true);
      });
      this.paved.push([c.x - 40, c.x + 38, c.z - 167, c.z + 167]);
      const radarMat = new T.MeshStandardMaterial({ color: 0x8a9097, metalness: 0.6, roughness: 0.4 });
      const spin = (x, y, z, w, h, sp) => { const r = new T.Mesh(new T.BoxGeometry(w, h, 0.5), radarMat); r.position.set(x, y, z); this.scene.add(r); (this.spinners || (this.spinners = [])).push({ m: r, sp }); };
      spin(c.x + 30, Y + 41, c.z + 47, 9, 3.4, 1.6); spin(c.x + 30, Y + 33, c.z + 39, 4, 2, -3.2);
      this.apRadars.forEach((a) => spin(a[0], a[1], a[2], 7, 2.6, 1.4));
      // escort destroyers
      const ship = (x, z, rot) => {
        const sb = new GB(), hc = C(0x6a7179), sc2 = C(0x7c838b), dk = C(0x3c4046);
        sb.prism([[0, -78], [7, -55], [9, -10], [9, 62], [6, 76], [-6, 76], [-9, 62], [-9, -10], [-7, -55]], -9, 4, hc, null, { capCol: dk });
        sb.box(0, 4, 4, 13, 6, 46, sc2, [2.4, 3, 1, 3]); sb.box(0, 10, -6, 10, 6, 18, sc2, [1.8, 2.5, 3, 4]); sb.box(0, 16, -8, 6, 3, 8, sc2);
        sb.cyl(0, 19, -6, 0.5, 16, 6, dk); sb.box(0, 30, -6, 6, 1.6, 0.6, dk); sb.cyl(0, 10, 20, 2.4, 9, 10, dk, null, { top: 0.8 });
        sb.cyl(0, 4, -40, 3, 2.4, 10, sc2); sb.add(new T.CylinderGeometry(0.35, 0.35, 9, 6), 0, 6, -46, 1, 1, 1, dk, Math.PI / 2.3, 0, 0);
        sb.box(0, 4, 52, 12, 1.2, 22, dk); sb.box(0, 4, 36, 11, 5, 8, sc2);
        const m = new T.Mesh(sb.build(), this.cityMat); m.position.set(x, 0, z); m.rotation.y = rot; m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true; this.scene.add(m);
      };
      ship(c.x + 950, c.z - 700, 0.05); ship(c.x - 1150, c.z + 450, -0.08); ship(c.x + 300, c.z + 1500, 0.02);
    }

    _spaceCenter() {
      const p = PAD, sc = this.scene, red = C(0xb5382c), grey = C(0x9a9a96), wh = C(0xe8e8e4);
      const slab = (x0, x1, z0, z1, col, y) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshStandardMaterial({ color: col, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2 + p.x, y || 0.06, (z0 + z1) / 2 + p.z); m.receiveShadow = true; sc.add(m); this.paved.push([x0 + p.x, x1 + p.x, z0 + p.z, z1 + p.z]); };
      slab(-90, 90, -90, 90, 0x6a6c6e); slab(-12, 12, 90, 900, 0x55585a); slab(-760, -12, 880, 900, 0x55585a);
      { const gb = new GB(); // service tower with swing arms
        gb.box(0, 0, 0, 13, 92, 13, red, [2.2, 3.5, 4, 3]); gb.box(0, 92, 0, 6, 14, 6, red); gb.cyl(0, 106, 0, 0.6, 22, 6, wh);
        [22, 44, 66].forEach((y) => gb.box(10, y, 0, 12, 2, 3, grey));
        this.addBuilding(gb, p.x - 30, 0, p.z, { name: 'launch tower', airport: true }); }
      [[55, 55], [-55, 55], [55, -55], [-55, -55]].forEach((o) => { const gb = new GB(); gb.cyl(0, 0, 0, 1.6, 120, 8, wh, null, { top: 0.3 }); this.addBuilding(gb, p.x + o[0], 0, p.z + o[1], { name: 'lightning mast', airport: true, fill: 0.05 }); });
      { const gb = new GB(); // vehicle assembly building
        gb.box(0, 0, 0, 160, 150, 120, wh, [10, 150, 4, 2], C(0xbdbdb8)); gb.box(-100, 0, 0, 50, 60, 100, grey, [4, 4, 3, 5]); gb.box(0, 30, 60.4, 30, 110, 0.6, C(0x4a5058));
        this.addBuilding(gb, p.x - 300, 0, p.z + 1000, { name: 'Vehicle Assembly Building', airport: true }); }
      { const gb = new GB(); gb.box(0, 0, 0, 60, 14, 30, wh, [3, 3.5, 3, 4]); gb.cyl(26, 14, 0, 6, 0.8, 16, grey); this.addBuilding(gb, p.x - 500, 0, p.z + 700, { name: 'Launch control', airport: true }); }
    }

    // register a building built in local coordinates
    addBuilding(gb, x, y, z, o) {
      o = o || {}; if (o.landmark || o.airport) gb.twoSided();
      const mesh = null, par = o.group || this.curGroup || this.scene; // drawn as part of a batch until it is hit (see _batch)
      const hw = (gb.maxx - gb.minx) / 2, hd = (gb.maxz - gb.minz) / 2, rot = o.rot || 0, rc = Math.cos(rot), rs = Math.sin(rot), mx = (gb.maxx + gb.minx) / 2, mz = (gb.maxz + gb.minz) / 2, cx = x + mx * rc - mz * rs, cz = z + mx * rs + mz * rc, ex = hw * Math.abs(rc) + hd * Math.abs(rs), ez = hw * Math.abs(rs) + hd * Math.abs(rc);
      const h = o.ch || gb.maxy, vol = hw * 2 * hd * 2 * h * (o.fill || 0.6);
      const b = {
        mesh, x: cx, z: cz, hw, hd, rot, rc, rs, ex, ez, h, top: gb.maxy, vol, hp: 1 + vol / 50000, alive: true, scorched: false,
        ox0: x, oy0: y, oz0: z, par, bm: null, rg: null, value: Math.max(1500, Math.round(vol * 0.5 * (o.mult || 1) / 100) * 100), name: o.name || null, airport: !!o.airport, kind: o.kind || 'bld', landmark: !!o.landmark
      };
      if (o.hp) b.hp = o.hp; if (o.value) b.value = o.value;
      b.maxHp = b.hp;
      if (!b.landmark && !b.airport) { b.fit = G.FIT.roofs(gb, Math.round(cx * 7 + cz * 13)); if (gb.W.length) b.walls = gb.W; }
      this.buildings.push(b);
      (this._pend || (this._pend = [])).push({ b, gb }); if (this._batched) this._batch();
      if (!b.airport) this.targetCount++;
      const c0x = Math.floor((cx - ex) / 250), c1x = Math.floor((cx + ex) / 250), c0z = Math.floor((cz - ez) / 250), c1z = Math.floor((cz + ez) / 250);
      for (let ix = c0x; ix <= c1x; ix++) for (let iz = c0z; iz <= c1z; iz++) {
        const k = ix + ',' + iz; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b);
      }
      return b;
    }

    // pavements: how high the ground stands above the street at a point, in metres
    // u, v: place on the plan of city c (js/cityplan.js)
    addKerb(c, u, v, hw, hd, h) {
      const K = c.kerbs || (c.kerbs = new Map()); (this.kerbed || (this.kerbed = new Set())).add(c);
      for (let ix = Math.floor((u - hw) / 170); ix <= Math.floor((u + hw) / 170); ix++) for (let iz = Math.floor((v - hd) / 170); iz <= Math.floor((v + hd) / 170); iz++) { const k = ix + ',' + iz; let a = K.get(k); if (!a) K.set(k, a = []); a.push([u - hw, u + hw, v - hd, v + hd, h]); }
    }
    kerbAt(x, z) { let h = 0; if (this.kerbed && !(this.scars && this.scars.inside(x, z, 1.2))) for (const c of this.kerbed) { const R = c.r * 1.12 + 400; if (Math.abs(x - c.x) > R || Math.abs(z - c.z) > R) continue; const o = c.plan.back(x - c.x, z - c.z), u = o[0], v = o[1], a = c.kerbs.get(Math.floor(u / 170) + ',' + Math.floor(v / 170)); if (a) for (let i = 0; i < a.length; i++) if (u > a[i][0] && u < a[i][1] && v > a[i][2] && v < a[i][3]) h = Math.max(h, a[i][4]); } return h; }

    // something solid that no blast, crash or falling tower can hurt; it draws itself
    addShielded(o) {
      const b = Object.assign({ mesh: null, bm: null, rg: null, top: o.h, vol: 0, hp: Infinity, maxHp: Infinity, alive: true, scorched: false, value: 0, kind: 'bld', shield: true }, o);
      for (let ix = Math.floor((b.x - b.hw) / 250); ix <= Math.floor((b.x + b.hw) / 250); ix++) for (let iz = Math.floor((b.z - b.hd) / 250); iz <= Math.floor((b.z + b.hd) / 250); iz++) {
        const k = ix + ',' + iz; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b);
      }
      return b;
    }
    // something that can be destroyed but draws itself: b.own.hit is told when that happens
    enlist(b) {
      this.buildings.push(b); this.targetCount++;
      for (let ix = Math.floor((b.x - b.hw) / 250); ix <= Math.floor((b.x + b.hw) / 250); ix++) for (let iz = Math.floor((b.z - b.hd) / 250); iz <= Math.floor((b.z + b.hd) / 250); iz++) { const k = ix + ',' + iz; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b); }
    }

    // Buildings are merged into one mesh per 700 m cell (two, in fact: the bulk, and a layer of small parts that is only
    // drawn up close), so a city costs a few dozen draw calls instead of thousands. A building keeps its vertex range and is
    // lifted out into a mesh of its own the moment it has to move.
    _batch() {
      const pend = this._pend || []; this._pend = []; this._batched = true; if (!pend.length) return;
      const CS = 700, groups = new Map(); this.fineBatches = this.fineBatches || [];
      pend.forEach((e) => { const k = e.b.par.uuid + '|' + Math.floor(e.b.ox0 / CS) + ',' + Math.floor(e.b.oz0 / CS); let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(e); });
      groups.forEach((list) => {
        let cx = 0, cz = 0; list.forEach((e) => { cx += e.b.ox0; cz += e.b.oz0; }); cx = Math.round(cx / list.length); cz = Math.round(cz / list.length);
        const mk = (k) => {
          const src = (gb) => (k === 1 ? gb.F : k === 2 ? gb.M : gb); let nv = 0; list.forEach((e) => { nv += src(e.gb).p.length / 3; }); if (!nv) return null;
          const P = new Float32Array(nv * 3), Nn = new Int8Array(nv * 3), Cc = new Uint16Array(nv * 3), U = new Float32Array(nv * 2), Fc = new Float32Array(nv * 4); let o = 0;
          list.forEach((e) => {
            const a = src(e.gb), n = a.p.length / 3, b = e.b, dx = b.ox0 - cx, dz = b.oz0 - cz;
            (b.rg || (b.rg = [null, null, null]))[k] = [o, n];
            for (let i = 0; i < n; i++) {
              const j = (o + i) * 3;
              const px = a.p[i * 3], pz = a.p[i * 3 + 2], nx = a.n[i * 3], nz = a.n[i * 3 + 2]; P[j] = px * b.rc - pz * b.rs + dx; P[j + 1] = a.p[i * 3 + 1] + b.oy0; P[j + 2] = px * b.rs + pz * b.rc + dz;
              Nn[j] = Math.round((nx * b.rc - nz * b.rs) * 127); Nn[j + 1] = Math.round(a.n[i * 3 + 1] * 127); Nn[j + 2] = Math.round((nx * b.rs + nz * b.rc) * 127);
              Cc[j] = Math.min(65535, a.c[i * 3] * 65535); Cc[j + 1] = Math.min(65535, a.c[i * 3 + 1] * 65535); Cc[j + 2] = Math.min(65535, a.c[i * 3 + 2] * 65535);
            }
            U.set(a.u, o * 2); Fc.set(a.f, o * 4); o += n;
          });
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3, true)); g.setAttribute('color', new T.BufferAttribute(Cc, 3, true));
          g.setAttribute('fuv', new T.BufferAttribute(U, 2)); g.setAttribute('facade', new T.BufferAttribute(Fc, 4)); g.computeBoundingSphere();
          const m = new T.Mesh(g, this.cityMat); m.position.set(cx, 0, cz); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); if (k !== 1) m.layers.enable(2); list[0].b.par.add(m);
          return m;
        };
        const bm = [mk(0), mk(1), mk(2)];
        list.forEach((e) => { e.b.bm = bm; e.b.bx = cx; e.b.bz = cz; });
        [1, 2].forEach((k) => { if (bm[k]) { const bs = bm[k].geometry.boundingSphere; this.fineBatches.push({ m: bm[k], x: cx + bs.center.x, y: bs.center.y, z: cz + bs.center.z, r: bs.radius, far: k === 1 ? 4200 : 10000 }); } });
      });
    }
    // tells the towns of Blender models what is in view
    cutTowns(cam) { if (!this.towns) return; const F = this._fr || (this._fr = new T.Frustum()), M = this._fm || (this._fm = new T.Matrix4()); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (let i = 0; i < this.towns.length; i++) this.towns[i].cut(F.planes); }
    // lift a building out of its batch into a mesh of its own, so it can be moved
    _detach(b) {
      if (b.mesh) return b.mesh; if (b.kit) return b.kit.lift(b); this.fitDirty = true;
      const g = new T.BufferGeometry(), parts = b.bm ? [0, 1, 2].filter((k) => b.bm[k] && b.rg[k] && b.rg[k][1] > 0) : [];
      if (parts.length) {
        let total = 0; parts.forEach((k) => { total += b.rg[k][1]; });
        ['position', 'normal', 'color', 'fuv', 'facade'].forEach((nm) => {
          const a0 = b.bm[parts[0]].geometry.attributes[nm], sz = a0.itemSize, arr = new a0.array.constructor(total * sz); let o = 0;
          parts.forEach((k) => { const a = b.bm[k].geometry.attributes[nm], s0 = b.rg[k][0], n = b.rg[k][1]; arr.set(a.array.subarray(s0 * sz, (s0 + n) * sz), o); o += n * sz; });
          g.setAttribute(nm, new T.BufferAttribute(arr, sz, a0.normalized));
        });
        const pa = g.attributes.position.array, dx = b.bx - b.ox0, dz = b.bz - b.oz0;
        for (let i = 0; i < pa.length; i += 3) { pa[i] += dx; pa[i + 1] -= b.oy0; pa[i + 2] += dz; }
        parts.forEach((k) => { const a = b.bm[k].geometry.attributes.position, s0 = b.rg[k][0] * 3, n = b.rg[k][1] * 3; a.array.fill(0, s0, s0 + n); a.addUpdateRange(s0, n); a.needsUpdate = true; });
      } else g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3));
      g.computeBoundingSphere();
      const mat = makeCityMaterial(this.cityMat.envMap); mat.userData.own = { uOrg: { value: new T.Vector3(b.ox0, b.oy0, b.oz0) }, uMv: { value: 1 }, uLv: { value: 0 }, uCr: { value: 0 }, uCut: { value: 1e6 } };
      const m = new T.Mesh(g, mat); m.layers.enable(2); m.position.set(b.ox0, b.oy0, b.oz0); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
      (b.par || this.scene).add(m); b.mesh = m; b.bm = null;
      return m;
    }

    forNear(x, z, r, fn) {
      const c0x = Math.floor((x - r) / 250), c1x = Math.floor((x + r) / 250), c0z = Math.floor((z - r) / 250), c1z = Math.floor((z + r) / 250);
      this._stamp = (this._stamp || 0) + 1;
      for (let ix = c0x; ix <= c1x; ix++) for (let iz = c0z; iz <= c1z; iz++) {
        const a = this.grid.get(ix + ',' + iz); if (!a) continue;
        for (let i = 0; i < a.length; i++) { const b = a[i]; if (b._s === this._stamp) continue; b._s = this._stamp; fn(b); }
      }
    }

    collide(p, r) {
      let hit = null;
      this.forNear(p.x, p.z, r, (b) => {
        if (hit || !b.alive) return;
        if (p.y >= b.h + r) return; const q = inBox(b, p.x, p.z); if (Math.abs(q.x) < b.hw + r && Math.abs(q.z) < b.hd + r) hit = b;
      });
      return hit;
    }

    nearestClearance(p) {
      let best = 1e9;
      this.forNear(p.x, p.z, 120, (b) => {
        if (!b.alive) return;
        const q = gap(b, p.x, p.z), d = Math.hypot(q.x, q.z, Math.max(p.y - b.h, 0)); if (d < best) best = d;
      });
      return best;
    }

    // record a wound: R = how far glass is broken, heat = glowing embers, hole = radius of wall torn away
    addHit(p, R, heat, hole, nuke) {
      this.hits.push({ x: p.x, y: p.y, z: p.z, R, nuke: nuke ? 1 : 0, t: this.now, heat: heat || 0, hole: hole || 0 }); if (this.hits.length > 220) this.hits.shift(); this.hitT = 0;
    }
    _hitUniforms(cam) { // the shader gets the ones that show most from here
      const H = this.hits; let L = H; if (H.length > HITS) { H.forEach((h) => { h.k = h.R / (Math.hypot(h.x - cam.x, h.y - cam.y, h.z - cam.z) + 20); }); L = H.slice().sort((a, b) => b.k - a.k).slice(0, HITS); }
      L.forEach((h, i) => { HU.uHit.value[i].set(h.x, h.y, h.z, h.R); HU.uHitT.value[i].set(h.t, h.heat, Math.max(h.hole, 0.01), h.nuke); }); HU.uHitN.value = L.length;
    }
    // where a weapon struck a building: the outward normal of the face it met
    wallAt(p) {
      const b = this.collide(p, 2.5); if (!b) return null; const l = inBox(b, p.x, p.z), lx = l.x, lz = l.z, up = p.y - b.h;
      if (up > -2) return { b, x: 0, y: 1, z: 0 };
      const o = b.hw - Math.abs(lx) < b.hd - Math.abs(lz) ? outBox(b, Math.sign(lx) || 1, 0) : outBox(b, 0, Math.sign(lz) || 1); return { b, x: o.x, y: 0, z: o.z };
    }
    // the windowed triangles of a building, in world coordinates, for throwing glass off exactly where it was
    _panes(b) {
      if (b.panes) return b.panes; if (b.kit) return (b.panes = b.kit.panes(b)); const tri = [], col = [], area = []; let sum = 0;
      const take = (g, s0, n, ox, oy, oz) => { const P = g.attributes.position, C = g.attributes.color, F = g.attributes.facade; if (!F) return;
        for (let i = s0; i < s0 + n; i += 3) { if (F.array[i * 4 + 2] < 0.5) continue; const q = []; for (let k = 0; k < 3; k++) q.push(P.getX(i + k) + ox, P.getY(i + k) + oy, P.getZ(i + k) + oz);
          const ux = q[3] - q[0], uy = q[4] - q[1], uz = q[5] - q[2], vx = q[6] - q[0], vy = q[7] - q[1], vz = q[8] - q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 0.5) continue;
          sum += l / 2; area.push(sum); tri.push(q.concat([nx / l, ny / l, nz / l])); col.push([C.getX(i), C.getY(i), C.getZ(i)]); } };
      if (b.mesh) take(b.mesh.geometry, 0, b.mesh.geometry.attributes.position.count, b.ox0, b.oy0, b.oz0);
      else if (b.bm) [0, 2].forEach((k) => { if (b.bm[k] && b.rg[k] && b.rg[k][1]) take(b.bm[k].geometry, b.rg[k][0], b.rg[k][1], b.bx, 0, b.bz); });
      return (b.panes = { tri, col, area, sum });
    }
    _shed(b, tries, fn) {
      const w = this._panes(b); if (!w.sum) return;
      for (let i = 0; i < tries; i++) { const a = Math.random() * w.sum; let lo = 0, hi = w.area.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (w.area[m] < a) lo = m + 1; else hi = m; }
        const t = w.tri[lo]; let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const o = 1 - u - v;
        if (fn(t[0] * o + t[3] * u + t[6] * v, t[1] * o + t[4] * u + t[7] * v, t[2] * o + t[5] * u + t[8] * v, t[9], t[10], t[11], w.col[lo]) === false) return; }
    }
    // glass bursting off every facade within R of p, as the pressure wave reaches it
    shatter(p, R, amount) {
      const fx = G.fx; if (!fx) return; const q = clamp(fx.quality || 1, 0.35, 1.5) * (amount || 1); let left = Math.round(2600 * q); const near = [];
      this.forNear(p.x, p.z, R, (b) => { if (b.shield) return; const g = gap(b, p.x, p.z), d = Math.hypot(g.x, Math.max(p.y - b.h, 0), g.z); if (d < R && (b.alive || b.falling)) near.push([d, b]); });
      near.sort((a, b) => a[0] - b[0]); if (near.length > 40) near.length = 40;
      near.forEach((e) => { const b = e[1], want = Math.min(left, Math.round(R * R * 0.32 * q * (1 - e[0] / R))); let got = 0; if (want < 1) return;
        this._shed(b, want * 7, (x, y, z, nx, ny, nz, c) => { const d = Math.hypot(x - p.x, y - p.y, z - p.z); if (d > R || Math.random() > 1.15 - d / R) return; const k = 1 - d / R, s = 4 + 24 * k * Math.random(), ix = (x - p.x) / (d + 1), iy = (y - p.y) / (d + 1), iz = (z - p.z) / (d + 1);
          fx.glass.spawn(x + nx * 0.3, y, z + nz * 0.3, nx * s + ix * s * 0.7 + (Math.random() - 0.5) * 5, iy * s * 0.6 + (Math.random() - 0.3) * 6, nz * s + iz * s * 0.7 + (Math.random() - 0.5) * 5, 0.35 + Math.random() * Math.random() * 1.7, 0.3, c, d / 340 + Math.random() * 0.12, 10); return ++got < want ? undefined : false; });
        left -= got; });
    }

    // apply blast; returns stats. delayFn(dist) -> seconds before collapse starts
    blast(p, radius, power, delayFn, noTopple) {
      const out = { money: 0, destroyed: 0, damaged: 0, names: [], penalty: 0 };
      if (!noTopple) { const near = this.collide(p, radius * 0.5); this.addHit(p, radius * (power > 100 ? 1.05 : 1.25), power > 100 ? 0.2 : 1, near || power < 100 ? Math.min(radius * 0.17, 17) : 0.01); this.shatter(p, radius * 1.2, power > 100 ? 1.6 : 1); }
      this.forNear(p.x, p.z, radius + 200, (b) => {
        if (!b.alive) return;
        const q = gap(b, p.x, p.z), d = Math.hypot(q.x, q.z, Math.max(p.y - b.h, 0));
        if (d > radius) return;
        if (b.shield) { out.shield = b.name; return; }
        const f = 1 - d / radius;
        b.hp -= power * 4 * f * f;
        if (b.hp <= 0) {
          this.destroy(b, delayFn ? delayFn(d) : Math.random() * 0.4, power > 100 || noTopple ? null : p);
          if (b.airport) out.penalty += b.fine || 20000; else { out.money += b.value; out.destroyed++; if (b.name) out.names.push(b.name); }
        } else {
          if (!b.scorched) { this.scorch(b, p); if (!b.airport) { out.money += Math.round(b.value * 0.1); out.damaged++; } }
        }
      });
      return out;
    }

    // a building that was hurt but stands: its wounds are drawn by the facade shader, this adds the fire in them
    scorch(b, p) {
      b.scorched = true; if (!G.fx) return;
      const l = p ? inBox(b, p.x, p.z) : { x: 0, z: 0 }, lx = l.x, lz = l.z, w = outBox(b, clamp(lx, -b.hw, b.hw), clamp(lz, -b.hd, b.hd)), x = b.x + w.x, z = b.z + w.z, y = p ? clamp(p.y, 2, b.top * 0.92) : b.top * 0.7;
      if (p && Math.hypot(x - p.x, y - p.y, z - p.z) > 22) return; // only broken windows at that distance
      const n = outBox(b, Math.sign(lx) * (Math.abs(lx) > b.hw - 3 ? 1 : 0), Math.sign(lz) * (Math.abs(lz) > b.hd - 3 ? 1 : 0)), ox = n.x, oz = n.z;
      G.fx.addEmitter({ x: x + ox * 1.5, y, z: z + oz * 1.5, size: clamp(4 + b.hw * 0.14, 5, 11), life: 70, fire: 45, vx: ox * 2.5, vz: oz * 2.5 });
    }

    // from: blast position; tall slender buildings hit off-centre may topple away from it
    destroy(b, delay, from) {
      if (!b.alive || b.shield) return;
      if (b.own) { this.destroyedCount++; b.own.hit(delay, from); this._mapKill(b); return; }
      b.alive = false; if (!b.airport) this.destroyedCount++;
      this._fall(b, delay, from); this._mapKill(b);
    }
    _fall(b, delay, from) {
      b.falling = true; this._panes(b); this._detach(b);
      const c = { b, t: -delay, dust: 0, deb: 0, mode: 'pancake' };
      const wide = Math.max(b.hw, b.hd) * 2;
      if (from && b.top > 55 && b.top / wide > 1.5 && Math.random() < 0.55) {
        let dx = b.x - from.x, dz = b.z - from.z; const l = Math.hypot(dx, dz);
        if (l < 2) { const a = Math.random() * 6.283; dx = Math.cos(a); dz = Math.sin(a); } else { dx /= l; dz /= l; }
        c.mode = 'topple'; c.dx = dx; c.dz = dz; c.th = 0.04; c.om = 0.05;
        const sup = Math.abs(dx * (b.rc || 1) + dz * (b.rs || 0)) * b.hw + Math.abs(dz * (b.rc || 1) - dx * (b.rs || 0)) * b.hd;
        c.px = b.x + dx * sup; c.pz = b.z + dz * sup;
      } else c.dur = clamp(Math.sqrt(2 * b.top / 5.2), 1.3, 11.5); // resisted free fall
      this.collapsing.push(c);
    }

    // A nuclear blast: thousands of buildings at once. What falls is decided and paid for now, but it falls as the pressure wave gets there, and only the
    // tallest and a scattering of the others collapse one by one; the rest are swept away into heaps drawn together. Otherwise the picture would stop for seconds.
    // What is left follows the distance, as after real blasts: nothing where the hole is; then everything flat; then burnt-out shells of the strong buildings, many without
    // their upper floors, among houses that are gone; further out, to half as far again, broken windows and here and there a fallen house.
    wipe(p, R, power) {
      const out = { money: 0, destroyed: 0, damaged: 0, names: [], penalty: 0 }, L = [], rnd = Math.random, pit = G.Scars.bowl(R, p.y - this.groundHeight(p.x, p.z))[0] * 1.3; let cuts = 64;
      this.addHit(p, R * 1.5, 0, 0.01, true); this.shatter(p, R * 1.2, 1.6);
      this.forNear(p.x, p.z, R * 1.35 + 100, (b) => {
        if (!b.alive) return; const q = gap(b, p.x, p.z), d = Math.hypot(q.x, q.z), x = d / R; if (x > 1.35) return; if (b.shield) { if (x < 1) out.shield = b.name; return; }
        const c = Math.hypot(b.x - p.x, b.z - p.z), plain = !b.landmark && !b.airport && !b.own && !b.name, weak = clamp(1 - b.vol / 60000, 0, 1); if (x > 1 && (!plain || weak < 0.8 || rnd() > (1.35 - x) * 1.5)) return;
        b.hp -= power * 4 * (1 - Math.min(x, 1)) * (1 - Math.min(x, 1)); const lim = (rnd() < 0.24 ? 0.34 : 0.46) + 0.36 * weak * rnd() ** 0.3 + (rnd() - 0.5) * 0.16; // a few are luckier
        if (x <= 1 && c > pit && (plain ? x > lim : b.hp > 0)) {
          if (!b.scorched) { b.scorched = true; if (!b.airport) { out.money += Math.round(b.value * (plain ? 0.5 : 0.1)); out.damaged++; } } if (!plain) return;
          const g = clamp((1.02 - x) / (1.02 - lim), 0, 1); b.hp = Math.min(Math.max(b.hp, 0.2), b.maxHp * 0.3); L.push({ b, d, g, cut: b.top > 16 && g > 0.2 && rnd() < 0.35 + 0.6 * g && cuts-- > 0 ? clamp(b.top * (1 - g * (0.2 + 0.55 * rnd())), 9, b.top - 5) : 0, shell: true }); return;
        }
        if (b.airport) out.penalty += b.fine || 20000; else { out.money += b.value; out.destroyed++; if (b.name) out.names.push(b.name); }
        if (b.own) { this.destroy(b, d / 450, null); return; }
        b.alive = false; b.falling = true; if (!b.airport) this.destroyedCount++; L.push({ b, d, gone: c < pit, full: c > pit && (!!b.mesh || !!b.landmark) });
      });
      const F = L.filter((e) => !e.shell && !e.gone); F.slice().sort((a, b) => b.b.top - a.b.top).slice(0, 180).forEach((e) => { e.full = true; }); for (let i = 0; i < 110 && F.length; i++) F[Math.floor(rnd() * F.length)].full = true;
      L.sort((a, b) => a.d - b.d); const cells = new Map(); L.forEach((e) => { if (e.gone || (e.shell ? !e.cut : e.full)) return; const k = Math.floor(e.b.x / 1200) + ',' + Math.floor(e.b.z / 1200); let c = cells.get(k); if (!c) cells.set(k, c = { n: 0, m: null }); c.n += e.cut ? 2 : 1; e.c = c; });
      if (L.length) (this.waves || (this.waves = [])).push({ L, i: 0, r: 0, p, fires: 26 });
      return out;
    }
    _sweep(dt) {
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const v = this.waves[i], t0 = performance.now(); v.r += 450 * dt; let puffs = 0;
        while (v.i < v.L.length && v.L[v.i].d <= v.r && performance.now() - t0 < 5) {
          const e = v.L[v.i++], b = e.b; if (e.shell) { this._shell(e, v); continue; } this._mapKill(b);
          if (e.gone) { if (b.mesh) { if (b.mesh.parent) b.mesh.parent.remove(b.mesh); b.mesh = null; } this._raze(b); b.falling = false; continue; }
          if (e.full) { this._fall(b, Math.random() * 0.5, v.i % 4 ? null : v.p); continue; }
          this._raze(b); b.falling = false; this._heap(b, e.c); if (G.fx && puffs < 5 && Math.random() < 0.3) { puffs++; const g = 0.5 + Math.random() * 0.14, s = Math.min(b.hw + b.hd, 60); G.fx.smoke.spawn(b.x, 6, b.z, (Math.random() - 0.5) * 20, 5 + Math.random() * 8, (Math.random() - 0.5) * 20, 9 + Math.random() * 9, 10 + s * 0.6, 50 + s * 2, g, g * 0.96, g * 0.89, 0.75, 0.6, -0.3); }
        }
        this.farDirty = true; if (v.i >= v.L.length) this.waves.splice(i, 1);
      }
    }
    // the front reaches a strong building: it stands, burnt out and stripped (the facade shader draws that); of some the upper floors come down
    _shell(e, v) {
      const b = e.b; if (!b.alive || b.falling) return; if (e.g > 0.25 && (b.fit || b.walls)) { b.fit = b.walls = null; this.fitDirty = true; } // tanks, balconies and awnings
      if (e.cut) { this._detach(b); (this.shears || (this.shears = [])).push({ b, y: b.top + 12, to: e.cut, v: 0, dust: 0, c: e.c }); }
      if (v.fires > 0 && Math.random() < 0.3 * e.g + 0.05 && G.fx) { v.fires--; const s = (Math.random() - 0.5) * 1.4, o = outBox(b, b.hw * s, b.hd * (Math.random() < 0.5 ? 1 : -1)); G.fx.addEmitter({ x: b.x + o.x, y: Math.max(3, (e.cut || b.top) * (0.3 + 0.55 * Math.random())), z: b.z + o.z, size: clamp(4 + b.hw * 0.15, 5, 12), life: 80 + Math.random() * 70, fire: 60 + Math.random() * 40 }); }
    }
    _shearing(dt) {
      const fx = G.fx; this.farDirty = true; this.shears = this.shears.filter((c) => {
        const b = c.b; if (!b.alive || !b.mesh) return false; c.v += 7 * dt; c.y = Math.max(c.to, c.y - c.v * dt); b.mesh.material.userData.own.uCut.value = c.y + 7;
        if (fx && (c.dust -= dt) <= 0) { c.dust = 0.25; const a = Math.random() * 6.283, g = 0.46 + Math.random() * 0.12; fx.debris(b.x + Math.cos(a) * b.hw, c.y, b.z + Math.sin(a) * b.hd, 2, 9, clamp(b.hw * 0.1, 1, 3)); fx.smoke.spawn(b.x + Math.cos(a) * b.hw, c.y, b.z + Math.sin(a) * b.hd, Math.cos(a) * 9, -6, Math.sin(a) * 9, 7 + Math.random() * 6, 7, 24 + b.hw, g, g * 0.96, g * 0.89, 0.7, 0.7, 0.2); }
        if (c.y > c.to) return true; const h = b.top; b.top = b.h = c.to; this._heap(b, c.c, c.to - 7, 0.94, 6); this._heap(b, c.c, 0, 1.45, clamp(h * 0.05, 1.5, 6)); b.panes = null; return false; });
    }
    // take a building out of the mesh it shares with its neighbours, without making one of its own
    _raze(b) {
      b.panes = null; if (b.kit) { b.kit.raze(b); return; } this.fitDirty = true; if (!b.bm) return;
      for (let k = 0; k < 3; k++) { if (!b.bm[k] || !b.rg[k] || !b.rg[k][1]) continue; const a = b.bm[k].geometry.attributes.position, s = b.rg[k][0] * 3, n = b.rg[k][1] * 3; a.array.fill(0, s, s + n); a.addUpdateRange(s, n); a.needsUpdate = true; }
      b.bm = null;
    }
    // a plain heap of slabs for a building that was swept away; those of one 1200 m square are drawn in one go
    _heapMesh(n) {
      if (!this.heapGeo) {
        const r = G.rng(9), P = [], C = [], q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), put = (geo, S, x, y, z, g) => { const p = geo.attributes.position; for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j); v.set(v.x * S[0], v.y * S[1], v.z * S[2]).applyQuaternion(q); P.push(v.x + x, v.y + y, v.z + z); C.push(g, g * 0.96, g * 0.9); } }, bx = new T.BoxGeometry(1, 1, 1).toNonIndexed();
        q.identity(); put(new T.OctahedronGeometry(1, 0), [0.95, 0.34, 0.95], 0, 0, 0, 0.13);
        for (let i = 0; i < 11; i++) { const a = i * 2.4 + r() * 0.5, d = 0.12 + i * 0.075 + r() * 0.1, g = 0.16 + r() * 0.2; e.set((r() - 0.5) * 1.2, r() * 6.28, (r() - 0.5) * 1.2); q.setFromEuler(e); put(bx, i % 4 === 3 ? [0.07, 0.14, 0.75 + r() * 0.3] : [0.22 + r() * 0.28, 0.13, 0.16 + r() * 0.24], Math.cos(a) * d, 0.62 * (1 - d), Math.sin(a) * d, g); }
        const g = this.heapGeo = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
        this.heapMat = G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, color: 0xbdb8b0, roughness: 1, flatShading: true, envMapIntensity: 0.55 }));
      }
      const m = new T.InstancedMesh(this.heapGeo, this.heapMat, n); m.count = 0; m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = true; this.scene.add(m); return m;
    }
    // y, k, hh: how high it lies, how wide against the building, how tall
    _heap(b, c, y, k, hh) {
      if (!c.m) { c.m = this._heapMesh(c.n); c.m.boundingSphere = new T.Sphere(new T.Vector3((Math.floor(b.x / 1200) + 0.5) * 1200, 0, (Math.floor(b.z / 1200) + 0.5) * 1200), 950); }
      if (!y && this.scars && this.scars.inside(b.x, b.z, 1.3)) return; const h = hh || clamp(Math.max(b.top * 0.12, Math.min(b.top * 0.3, 4.5)), 1.5, 16), a = (k ? 0 : (Math.random() - 0.5) * 0.4) - (b.rot || 0), x = b.hw * (k || 1.1), z = b.hd * (k || 1.1), i = c.m.count++; _hm.makeRotationY(a); _hm.scale(_v.set(x, h, z)); _hm.setPosition(b.x, (b.oy0 || 0) + (y || 0), b.z); c.m.setMatrixAt(i, _hm); c.m.instanceMatrix.addUpdateRange(i * 16, 16); c.m.instanceMatrix.needsUpdate = true;
    }

    update(dt, cam) {
      const fx = G.fx;
      if (this.seaU) this.seaU.time.value += dt;
      this.devhouse.update(dt, cam); if (cam) this.airdef.update(dt, cam, clamp(this.lodK || 1, 0.75, 4));
      this.now += dt; HU.uNow.value = this.now; if (cam && (this.hitT -= dt) <= 0) { this.hitT = 0.4; this._hitUniforms(cam); }
      if (this.scars && cam) this.scars.update(dt, cam); if (this.waves && this.waves.length) this._sweep(dt); if (this.shears && this.shears.length) this._shearing(dt); if (this.collapsing.length) this.farDirty = true;
      // level of detail: lodK is how many screen pixels a metre covers relative to a 1080p screen at the normal field of view,
      // so every cut-off below sits where the object has shrunk to well under a pixel, whatever the resolution or zoom
      const lod = clamp(this.lodK || 1, 0.75, 4), full = this.cullDist || 46000;
      if (cam && this.towns) for (let i = 0; i < this.towns.length; i++) this.towns[i].view(cam, lod); TR.U.uCloudT.value = this.now; if (cam) this.trees.update(cam); if (cam) G.cullParked(this, cam, lod);
      if (cam && this.treeChunks) { const td = full * 0.55 + 9000, y2 = cam.y * cam.y; for (let i = 0; i < this.treeChunks.length; i++) { const t = this.treeChunks[i], dx = cam.x - t.x, dz = cam.z - t.z; if (t.low) { const f = dx * dx + dz * dz + y2 > t.swap * t.swap; if (f !== t.is) { t.is = f; t.im.geometry = f ? t.low : t.full; t.im.material = f ? this.cheapMat : this.countryMat; } }
        if (t.far) { const lim = Math.min(t.far * lod, full) + t.pad; t.im.visible = dx * dx + dz * dz + y2 < lim * lim; } else t.im.visible = Math.abs(dx) < td && Math.abs(dz) < td && cam.y < 60000; } }
      if (cam && this.fineBatches) { for (let i = 0; i < this.fineBatches.length; i++) { const t = this.fineBatches[i], dx = cam.x - t.x, dy = cam.y - t.y, dz = cam.z - t.z, lim = t.far * lod + t.r; t.m.visible = dx * dx + dy * dy + dz * dz < lim * lim; } }
      if (this.spinners) for (let i = 0; i < this.spinners.length; i++) this.spinners[i].m.rotation.y += this.spinners[i].sp * dt;
      if (this.rotors) for (let i = 0; i < this.rotors.length; i++) this.rotors[i].m.rotation.z += this.rotors[i].sp * dt;
      if (cam) for (let i = 0; i < this.cityGroups.length; i++) { const g = this.cityGroups[i]; g.group.visible = Math.hypot(cam.x - g.x, cam.z - g.z) < (this.cullDist || 46000) + g.r; }
      for (let i = this.collapsing.length - 1; i >= 0; i--) {
        const c = this.collapsing[i], b = c.b, m = b.mesh;
        c.t += dt;
        if (c.t < 0) continue;
        const own = m.material.userData.own;
        if (!c.started) { c.started = true; m.matrixAutoUpdate = true; if (fx) { this._burst(b, c); fx.collapseStart(b); fx.debris(b.x, Math.min(b.top * 0.6, 60), b.z, 6, 14, clamp(b.hw * 0.12, 1.2, 4)); } }
        let done = false;
        c.dust -= dt; c.deb -= dt; own.uLv.value = Math.min(1, c.t / (c.dur ? c.dur * 0.55 : 2.2) + 0.12); own.uCr.value = clamp((c.dur ? c.t / c.dur : c.th / 1.53) - 0.25, 0, 1) * 0.5;
        if (c.mode === 'topple') {
          c.om += 1.5 * 9.81 / b.top * Math.sin(c.th) * dt * 1.5; c.th += c.om * dt;
          const th = Math.min(c.th, 1.53), sink = b.top * 0.12 * (th / 1.53) * (th / 1.53);
          _ax.set(c.dz, 0, -c.dx); _q.setFromAxisAngle(_ax, th);
          _v.set(b.ox0 - c.px, 0, b.oz0 - c.pz).applyQuaternion(_q);
          m.position.set(c.px + _v.x, _v.y - sink, c.pz + _v.z); m.quaternion.copy(_q);
          if (c.dust <= 0 && fx) { c.dust = 0.15; fx.collapseDust(b, 0.2); }
          if (c.deb <= 0 && fx && th > 0.3) { c.deb = 0.25; const s = Math.sin(th) * b.top * Math.random(); fx.debris(c.px + c.dx * s, Math.cos(th) * b.top * 0.6, c.pz + c.dz * s, 2, 8, clamp(b.hw * 0.1, 1, 3)); }
          if (c.th >= 1.53) {
            done = true;
            const out = { money: 0, destroyed: 0, damaged: 0, names: [], penalty: 0 };
            for (let sdist = b.hw + 25; sdist < b.top; sdist += 45) {
              const r = this.blast({ x: c.px + c.dx * sdist, y: 4, z: c.pz + c.dz * sdist }, 32, 1.1, null, true);
              out.money += r.money; out.destroyed += r.destroyed; out.damaged += r.damaged;
            }
            if (fx) fx.toppleImpact(c.px, c.pz, c.dx, c.dz, b.top, Math.max(b.hw, b.hd));
            if (G.onCrush && out.money) G.onCrush(out);
            this._rubble(b, c);
          }
        } else {
          const k = c.t / c.dur;
          m.position.set(b.ox0 + Math.sin(c.t * 37) * 0.35, -b.top * k * k, b.oz0 + Math.cos(c.t * 29) * 0.35);
          m.rotation.z = (c.tilt || (c.tilt = (Math.random() - 0.5) * 0.14)) * k * k; m.rotation.x = (c.tilt2 || (c.tilt2 = (Math.random() - 0.5) * 0.1)) * k * k;
          if (c.dust <= 0 && fx) { c.dust = 0.1; fx.collapseDust(b, k); }
          if (c.deb <= 0 && fx && b.top > 25) { c.deb = 0.3; const a = Math.random() * 6.283; fx.debris(b.x + Math.cos(a) * b.hw, b.top * (1 - k * k) * Math.random(), b.z + Math.sin(a) * b.hd, 2, 9 + b.top * 0.03, clamp(b.hw * 0.1, 1, 3.2)); }
          if (k >= 1) { done = true; if (fx) fx.collapseEnd(b); this._rubble(b); }
        }
        if (done) {
          if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); b.falling = false; b.panes = null;
          if (fx) fx.addEmitter({ x: b.x, y: 3, z: b.z, size: clamp(10 + b.hw * 0.6, 12, 60), life: 70 + Math.random() * 60, fire: 25 });
          this.collapsing.splice(i, 1);
        }
      }
    }

    // all the glass still in a building that has begun to fall, let go floor by floor as it drops
    _burst(b, c) {
      const fx = G.fx, q = clamp(fx.quality || 1, 0.35, 1.4), n = Math.round(clamp(this._panes(b).sum * 0.16, 60, 2400) * q), topple = c.mode === 'topple', dur = c.dur || 3; let i = 0;
      this._shed(b, n, (x, y, z, nx, ny, nz, col) => { const t = Math.pow(Math.random(), 1.4) * dur * 0.75, k = t / dur, yy = topple ? y : y - b.top * k * k; if (yy < 1) return; const s = 3 + Math.random() * 13, l = topple ? Math.min(1, y / b.top) * t * 6 : 0; i++;
        fx.glass.spawn(x + nx * 0.4 + (topple ? c.dx * l * t : 0), yy, z + nz * 0.4 + (topple ? c.dz * l * t : 0), nx * s + (Math.random() - 0.5) * 5 + (topple ? c.dx * l * 2 : 0), topple ? 0 : -9 * k * Math.random(), nz * s + (Math.random() - 0.5) * 5 + (topple ? c.dz * l * 2 : 0), 0.4 + Math.random() * Math.random() * 2, 0.3, col, t, 9); });
    }

    _rubble(b, c) {
      if (!this.rubbleGeo) { // a heap of broken slabs, beams and bent steel, unit-sized
        const r = G.rng(5), P = [], q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), col = [], bx = new T.BoxGeometry(1, 1, 1).toNonIndexed(), bp = bx.attributes.position;
        for (let i = 0; i < 230; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 1.02, hh = Math.max(0, 1 - d * d) * r(), k = r(), S = k < 0.55 ? [0.1 + r() * 0.24, 0.1, 0.1 + r() * 0.2] : k < 0.85 ? [0.04, 0.12, 0.3 + r() * 0.3] : [0.012, 0.05, 0.5 + r() * 0.3], g = k < 0.85 ? 0.16 + r() * 0.2 : 0.07; e.set((r() - 0.5) * 1.1, r() * 6.28, (r() - 0.5) * 1.1); q.setFromEuler(e);
          for (let j = 0; j < bp.count; j++) { v.fromBufferAttribute(bp, j); v.set(v.x * S[0], v.y * S[1], v.z * S[2]).applyQuaternion(q); P.push(v.x + Math.cos(a) * d, v.y + hh * 0.9, v.z + Math.sin(a) * d); col.push(g, g * 0.96, g * 0.9); } }
        const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = Math.max(0, p.getY(i)), z = p.getZ(i), n = 0.8 + 0.3 * Math.sin(x * 9 + z * 7); P.push(x * 0.97 * n, y * 0.62 * n - 0.02, z * 0.97 * n); col.push(0.13, 0.125, 0.115); } // the packed core
        const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(P, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); out.computeVertexNormals(); this.rubbleGeo = out;
        this.rubbleMat = G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, color: 0xbdb8b0, roughness: 1, flatShading: true, envMapIntensity: 0.55 }));
      }
      const m = new T.Mesh(this.rubbleGeo, this.rubbleMat);
      if (c) { // toppled: a long ridge of rubble where the tower fell
        m.position.set(c.px + c.dx * b.top * 0.48, 0, c.pz + c.dz * b.top * 0.48);
        m.scale.set(b.top * 0.55, clamp(Math.max(b.hw, b.hd) * 0.6, 4, 20), Math.max(b.hw, b.hd) * 1.3); m.rotation.y = -Math.atan2(c.dz, c.dx);
      } else { m.position.set(b.x, 0, b.z); m.scale.set(b.hw * 1.2, clamp(b.top * 0.1, 3, 22), b.hd * 1.2); m.rotation.y = (Math.random() - 0.5) * 0.4 - (b.rot || 0); }
      m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true; m.layers.enable(2);
      (b.par || this.scene).add(m);
      for (let i = 0; i < 3 && G.fx; i++) { const a = Math.random() * 6.283; G.fx.addEmitter({ x: b.x + Math.cos(a) * b.hw * 0.6, y: 4, z: b.z + Math.sin(a) * b.hd * 0.6, size: 4 + Math.random() * 3, life: 50 + Math.random() * 40, fire: 40 }); }
    }

    addCityGroup(c, group) { this.scene.add(group); this.cityGroups.push({ x: c.x, z: c.z, r: c.r, group }); }

    // highway ribbons laid over the terrain between the cities (bridges where they cross water)
    // the land under a city is hidden by its streets and blocks, yet the graphics card would still work out every pixel of it. This map says where
    // nothing of it can show, so that it is left out there. Blocks with a landmark have their own ground and are not counted
    // fn(house, distance) for every country house within R of a place that still stands
    eachHome(x, z, R, fn) { for (let i = Math.floor((x - R) / 500); i <= Math.floor((x + R) / 500); i++) for (let j = Math.floor((z - R) / 500); j <= Math.floor((z + R) / 500); j++) (this.homes.get(i + ',' + j) || []).forEach((h) => { const q = h[0], d = Math.hypot(q[0] - x, q[2] - z); if (!q.down && d < R && !G.devGuard(q[0], q[2], 0)) fn(h, d); }); }
    // country houses inside a blast fall to a low heap of grey rubble
    fellHomes(p, R) { const L = []; this.eachHome(p.x, p.z, R, (h) => { if (p.y - h[0][1] < R) L.push(h); }); return this.ruinHomes(L); }
    ruinHomes(L) {
      const d = new T.Object3D(), c = new T.Color(), ims = new Set(); let n = 0;
      L.forEach((h) => { const q = h[0]; if (q.down) return; q.down = true; n++; const gone = this.scars && this.scars.inside(q[0], q[2], 1.25) ? 0 : 1; q[3] *= 1.12 * gone; q[5] *= 1.08 * gone; q[4] *= q[4] > 0 ? (0.13 + 0.07 * Math.random()) * gone : 1; q[7] = [0xb4aa9a, 0xc8beac, 0x989084][n % 3];
        d.position.set(q[0], q[1], q[2]); d.scale.set(q[3], q[4], q[5]); d.rotation.set(0, q[6], 0); d.updateMatrix(); h[1].setMatrixAt(h[2], d.matrix); h[1].setColorAt(h[2], c.set(q[7])); ims.add(h[1]); });
      ims.forEach((m) => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }); if (n && this.close) this.close.at.x = 1e9; return n;
    }
    townNear(x, z) { const N = 2048, i = ((x + HALF) / SIZE * N) | 0, j = ((z + HALF) / SIZE * N) | 0; return i < 0 || j < 0 || i >= N || j >= N || !this.nearTown ? 0 : this.nearTown[j * N + i] / 255; }
    _paved() {
      const N = 2048, S = SIZE / N, d = new Uint8Array(N * N); (this.streetPlans || []).forEach((c) => {
        const full = (x, z) => { const o = c.plan.back(x - c.x, z - c.z, true), u = o[0], v = o[1], i = Math.round(u / 170), j = Math.round(v / 170); if (c.plain.has(i + ',' + j)) return true; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (Math.abs(u - (i + a) * 170) < 98 && Math.abs(v - (j + b) * 170) < 98 && c.plain.has((i + a) + ',' + (j + b))) return true; return false; };
        const at = (v) => Math.floor((v + HALF) / S), r = c.r + 400; for (let j = at(c.z - r); j <= at(c.z + r); j++) for (let i = at(c.x - r); i <= at(c.x + r); i++) { let ok = i >= 0 && j >= 0 && i < N && j < N; for (let a = 0; a <= 4 && ok; a++) for (let b = 0; b <= 4 && ok; b++) ok = full(i * S - HALF - 0.5 + a * (S + 1) / 4, j * S - HALF - 0.5 + b * (S + 1) / 4); if (ok) d[j * N + i] = 255; } });
      // green: how near a city's edge a place is, 1 in the city and 0 some 500 m out. Gardens, sheds, hedges and loose houses go by it, so that a city thins out into its country
      const near = this.nearTown = new Uint8Array(N * N), W = 5; (this.streetPlans || []).forEach((c) => { const at = (v) => clamp(Math.floor((v + HALF) / S), 0, N - 1), r = c.r + 1800, x0 = at(c.x - r), x1 = at(c.x + r), z0 = at(c.z - r), z1 = at(c.z + r), w = x1 - x0 + 1, h = z1 - z0 + 1; let a = new Float32Array(w * h), b = new Float32Array(w * h);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = d[(j + z0) * N + i + x0] ? 1 : 0;
        for (let k = 0; k < 4; k++) { const st = k & 1 ? w : 1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = k & 1 ? j : i, m = k & 1 ? h : w; let q = 0; for (let e = Math.max(-W, -u); e <= Math.min(W, m - 1 - u); e++) q += a[j * w + i + e * st]; b[j * w + i] = q / (2 * W + 1); } const t = a; a = b; b = t; }
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j + z0) * N + i + x0; near[k] = Math.max(near[k], Math.min(255, a[j * w + i] * 460)); } });
      const rg = new Uint8Array(N * N * 2); for (let k = 0; k < N * N; k++) { rg[k * 2] = d[k]; rg[k * 2 + 1] = near[k]; }
      const t = new T.DataTexture(rg, N, N, T.RGFormat, T.UnsignedByteType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; TR.U.tPaved.value = t;
    }
    _roads() {
      this.roadRuns = [];
      const rc = document.createElement('canvas'); rc.width = 64; rc.height = 128; const rx = rc.getContext('2d');
      rx.fillStyle = '#27292c'; rx.fillRect(0, 0, 64, 128);
      for (let i = 0; i < 500; i++) { const v = 32 + Math.floor(Math.random() * 22); rx.fillStyle = `rgba(${v},${v},${v},0.5)`; rx.fillRect(Math.random() * 64, Math.random() * 128, 2, 3); }
      rx.fillStyle = '#e6e6e0'; rx.fillRect(4, 0, 2, 128); rx.fillRect(58, 0, 2, 128);
      rx.fillStyle = '#e0b020'; rx.fillRect(31, 0, 2, 128);
      rx.fillStyle = '#dcdcd6'; rx.fillRect(17, 0, 1.5, 60); rx.fillRect(45, 0, 1.5, 60);
      const tex = new T.CanvasTexture(rc); tex.wrapT = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 16;
      const pos = [], uv = [], idx = []; let vi = 0;
      const bank = [], stone = [], quad = (L, a, b, c, d) => L.push(a, b, c, a, c, d); // verges, and the concrete of the bridges
      this.roadPaths.forEach((pts) => {
        let run = 0, last = null; const runs = []; this.roadRuns.push(runs);
        pts.forEach((p, i) => {
          const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)]; let dx = q.x - o.x, dz = q.z - o.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          if (i) run += Math.hypot(p.x - o.x, p.z - o.z); const y = p.d, gr = this.rawHeight(p.x, p.z), hi = y - gr > 3.2, at = (s, dy) => [p.x - dz * s, y + dy, p.z + dx * s];
          pos.push(...at(p.w, 0), ...at(-p.w, 0)); uv.push(0, run / 40, 1, run / 40); if (i) idx.push(vi - 2, vi - 1, vi, vi - 1, vi + 1, vi); vi += 2; runs.push({ x: p.x, y, z: p.z, run, on: i > 0 });
          if (p.gate && pts.length > 2) { const s0 = i ? pts[i - 1] : pts[1]; [1, -1].forEach((s) => { pos.push(...at(s * 13, 0), ...at(s * 17, 0), s0.x - dz * s * 13, s0.d - 0.02, s0.z + dx * s * 13); uv.push(0.02, 0, 0.02, 0, 0.02, 0); idx.push(vi, vi + 1, vi + 2); vi += 3; }); } // opens out to the width of the street
          const now = { hi, e: [1, -1].map((s) => hi || (last && last.hi) ? { a: at(s * p.w, -0.03), b: at(s * (p.w + 0.1), 0.85), c: at(s * (p.w + 0.5), 0.85), d: at(s * (p.w + 0.55), -1.7), m: at(s * 2, -1.7) } : null), v: [1, -1].map((s) => [at(s * p.w, -0.03), at(s * (p.w + 6), -Math.max(0.5, y - gr) - 0.5)]) };
          if (last) { const bridge = hi && last.hi; if (bridge && !last.e[0]) last.e = [1, -1].map((s) => null); for (let k = 0; k < 2; k++) { if (bridge && last.e[k] && now.e[k]) { const A = last.e[k], B = now.e[k]; quad(stone, A.a, B.a, B.b, A.b); quad(stone, A.b, B.b, B.c, A.c); quad(stone, A.c, B.c, B.d, A.d); quad(stone, A.d, B.d, B.m, A.m); if (!k) quad(stone, A.m, B.m, last.e[1].m, last.e[1].m); } else if (!p.gate && !pts[i - 1].gate) quad(bank, last.v[k][0], p && now.v[k][0], now.v[k][1], last.v[k][1]); } }
          if (hi && i % 2 === 0) [6.5, -6.5].forEach((s) => { const n = 8, top = at(s, -1.6), low = Math.min(gr, SEA) - 8; for (let k = 0; k < n; k++) { const t = k / n * 6.2832, t2 = (k + 1) / n * 6.2832, f = (v, yy) => [top[0] + Math.cos(v) * 1.5, yy, top[2] + Math.sin(v) * 1.5]; quad(stone, f(t, low), f(t2, low), f(t2, top[1]), f(t, top[1])); } });
          last = now;
        });
      });
      // where highways meet, and where one ends, there is a roundabout
      this.roadEnds = this.roadHubs.map((h) => ({ x: h.x, z: h.z, y: G.Roads.deck(h), r: 30 })); this.roadLinks = [];
      [[bank, 0x565240], [stone, 0x8f8b82]].forEach((L) => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(L[0].flat(), 3)); b.computeVertexNormals(); const o = new T.Mesh(b, G.sunShadow(new T.MeshStandardMaterial({ color: L[1], roughness: 1, side: T.DoubleSide }))); o.receiveShadow = true; o.frustumCulled = false; this.scene.add(o); });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, G.highwayMaterial(tex));
      m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m);
      const ring = (r0, r1, dy, mat, uv) => { const P = [], U = [], I = [], N = 40; this.roadEnds.forEach((e) => { const s = P.length / 3; for (let k = 0; k <= N; k++) { const t = k / N * 6.2832, c = Math.cos(t), n = Math.sin(t); P.push(e.x + c * r0, e.y + dy[0], e.z + n * r0, e.x + c * r1, e.y + dy[1], e.z + n * r1); U.push(uv, k, uv, k); if (k) I.push(s + k * 2 - 2, s + k * 2, s + k * 2 - 1, s + k * 2 - 1, s + k * 2, s + k * 2 + 1); } });
        const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); q.setIndex(I); q.computeVertexNormals(); const o = new T.Mesh(q, mat); o.receiveShadow = true; o.frustumCulled = false; this.scene.add(o); };
      const plain = (c) => G.sunShadow(new T.MeshStandardMaterial({ color: c, roughness: 1, side: T.DoubleSide }));
      ring(9, 30, [0.03, 0.03], plain(0x323336), 0.02); ring(30, 36, [0.03, -0.6], plain(0x4a4a34), 0); ring(8.6, 9.1, [0.25, 0.22], plain(0x9a978e), 0); ring(9.1, 9.12, [0.22, 0.0], plain(0x9a978e), 0); ring(0, 8.6, [0.7, 0.25], plain(0x3c5226), 0); ring(29.2, 29.5, [0.05, 0.05], plain(0xb8b8b2), 0);
    }

    // everything that is a point of light at night
    _nightLamps() {
      const r = G.rng(77), Q = this.lamps;
      (this.streetPlans || []).forEach((c) => c.blocks.forEach((k) => { const q = k.split(','), x = q[0] * 170, z = q[1] * 170; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d, i) => { const w = r(), s = i % 3 ? 21.25 : -21.25, a = c.plan.at(x + d[0] * 69.5 + d[1] * s, z + d[1] * 69.5 + d[0] * s); Q.push([a[0], 8.1, a[1], 1, w > 0.7 ? 0.86 : 0.6, w > 0.7 ? 0.7 : 0.26, 0.75 + 0.5 * r(), 0]); }); }));
      this.buildings.forEach((b) => { if (b.top > 110 && b.hw < 90) Q.push([b.x, b.top + 1.5, b.z, 1, 0.06, 0.03, 1.1, 0]); }); // warning lights for aircraft
      const y = (p) => p.d + 1;
      (this.roadPaths || []).forEach((pts) => { const ph = [r(), r()]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l * 6, nz = (b.x - a.x) / l * 6;
        if (i % 10 < 2) Q.push([a.x + nx, y(a), a.z + nz, 1, 0.95, 0.82, 1, 0, [b.x + nx, y(b), b.z + nz], ph[0]]); if (i % 9 < 2) Q.push([b.x - nx, y(b), b.z - nz, 1, 0.95, 0.82, 1, 0, [a.x - nx, y(a), a.z - nz], ph[1]]); } });
      this.lampMesh = G.Sky.makeLamps(Q); this.scene.add(this.lampMesh); this.lamps = null; this._papi();
    }
    // height lights (PAPI) on the left of both ends of every runway, level with the touchdown zone
    _papi() {
      const L = [], box = new T.BoxGeometry(1.5, 0.7, 1.9), M = new T.Matrix4(), boxes = new T.InstancedMesh(box, new T.MeshLambertMaterial({ color: 0xd8641e }), AIRPORTS.length * 8);
      AIRPORTS.forEach((a) => { [1, -1].forEach((s) => G.Sky.PAPI.forEach((deg, i) => { const x = a.x - s * (41 + i * 9), z = a.z + s * 1450; boxes.setMatrixAt(L.length, M.makeTranslation(x, 0.45, z)); L.push([x, 1, z + s * 1.2, deg, -s, s, i]); })); });
      boxes.frustumCulled = false; this.scene.add(boxes); this.papi = G.Sky.makePapi(L, this.lampMesh.material); this.scene.add(this.papi);
    }

    // ground kept clear of trees and farms: airports, the space center, roads and their verges
    _open(x, z) { const h = this.rawHeight(x, z); return h > -0.6 && !this._keepOff(x, z) && this.surfaceAt(x, z) === 'grass' && !(this.scars && this.scars.bare(x, z)); }
    _keepOff(x, z) {
      if (this.airdef.holds(x, z, 6)) return true;
      if (this.roadDist[Math.round((z + HALF) / CELL) * (N + 1) + Math.round((x + HALF) / CELL)] < 75) return true;
      for (let i = 0; i < AIRPORTS.length; i++) { const a = AIRPORTS[i]; if ((Math.abs(x - a.x) < 320 && Math.abs(z - a.z) < 3400) || (x > a.x && x < a.x + 760 && Math.abs(z - a.z) < 900)) return true; }
      return Math.hypot(x - PAD.x, z - PAD.z) < 1200;
    }
    // Trees are planted around the camera as it moves, from the same forest map that colours the ground. Woods beyond their
    // reach are carried by the canopy pattern on the ground, so forests look full at any distance.
    _trees() {
      const r = G.rng(99), CS = this.coverN;
      const plant = (x, z, rnd) => {
        const jx = x + (rnd() - 0.5) * 150, jz = z + (rnd() - 0.5) * 150, LD = G.Lands, home = Math.abs(jx) < HALF && Math.abs(jz) < HALF && Math.abs(x) < HALF && Math.abs(z) < HALF, S = home ? SIZE : LD.FS, cv = home ? this.cover : LD.cover, i = (jx / S + 0.5) * CS | 0, j = (jz / S + 0.5) * CS | 0; if (i < 0 || j < 0 || i >= CS || j >= CS) return null;
        const k = (j * CS + i) * 4, fo = cv[k] / 255, cold = home ? 0 : cv[k + 1] / 255, fa = home ? cv[k + 1] / 255 : 0, des = cv[k + 2] / 255, t = rnd();
        const tn = home && des < 0.6 && fo <= 0.35 ? this.townNear(x, z) : 0; if (tn > 0.12 && t < 0.25 + tn * 0.5) { const f = G.Fields.at(x * 2.7 + 9000, z * 2.7 + 9000), off = (Math.sign(f.s || 1) * 9 - f.s) / 2.7 + (rnd() - 0.5) * 3, X = x + (f.ax ? 0 : off), Z = z + (f.ax ? off : 0); return Math.abs(off) < 30 && this._open(X, Z) ? [7 + rnd() * 8, (rnd() < 0.5 ? 1 : 5) + (rnd() < 0.5 ? 2 : 0), X, Z] : null; }
        if (fo <= 0.35 && des < 0.5 && (fa > 0.4 || (home && this.rawHeight(x, z) < 320))) { // farmland: trees stand in the hedges, hardly any out in the crops
          const f = G.Fields.at(x, z), gr = G.Fields.grown(f.k), e = Math.abs(f.s); if (e > 24 || t > 0.12 + gr * 1.05) { if (t > 0.012 || e < 30) return null; return this._open(x, z) ? [9 + rnd() * 6, 5 + (rnd() < 0.5 ? 2 : 0)] : null; }
          const off = Math.sign(f.s || 1) * (f.k < 0.16 ? 5.5 : 0) - f.s + (rnd() - 0.5) * 1.6, X = x + (f.ax ? 0 : off), Z = z + (f.ax ? off : 0); if (!this._open(X, Z)) return null;
          return rnd() < 0.42 ? [8 + rnd() * 5, 1 + (rnd() < 0.5 ? 2 : 0), X, Z] : [9 + rnd() * rnd() * 11, 5 + (rnd() < 0.5 ? 2 : 0), X, Z];
        }
        if (des > 0.6 || t > (fo > 0.35 ? 0.35 + fo : 0.045 + 0.02 * fa) * (1 - des)) return null;
        const h = this.rawHeight(x, z); if (h < -0.6 || h > 1350 - cold * 1500 || (home && this._keepOff(x, z)) || this.surfaceAt(x, z) !== 'grass' || (this.scars && this.scars.bare(x, z))) return null;
        const con = h > 420 - cold * 900 || vnoise(x / 6000 + 2, z / 6000) > 0.56 ? 0 : 1, wood = fo > 0.35, size = wood ? 27 + rnd() * 12 : 11 + rnd() * 8;
        return [size * (h > 1000 ? 0.75 : 1), (wood ? 0 : 4) + con + (rnd() < 0.5 ? 2 : 0)];
      };
      this.trees = new TR.Trees(this.scene, (x, z) => this.groundHeight(x, z), plant, (this.parkTrees || []).concat(this.apTrees || [])); this.treeChunks = [];
      const d = new T.Object3D(), c = new T.Color();
      // farmsteads scattered through the fields
      const K = G.Country, barn = K.barn(), rest = K.barnRest(), restLow = K.barnRest(true), yard = K.yard(); // walls take each farm's colour, roofs, silo and yard do not
      this.close = new K.Near(this.scene); const nearBarns = [];
      const farms = this.farmyards = [];
      for (let i = 0; i < 16000 && farms.length < 1400; i++) {
        let x = r.range(-70000, 6500), z = r.range(-60000, 20000); const f = G.Fields.at(x, z), off = Math.sign(f.s || 1) * 20 - f.s; if (Math.abs(off) > 190) continue; if (f.ax) z += off; else x += off; const ry = f.ax ? 0 : Math.PI / 2;
        if (farmF(x, z, forestF(x, z)) < 0.6 || this.surfaceAt(x, z) !== 'grass' || this.rawHeight(x, z) < -0.2 || this._keepOff(x, z)) continue;
        { const h = this.rawHeight(x, z); if ([[20, 0], [-20, 0], [0, 20], [0, -20]].some((q) => Math.abs(this.rawHeight(x + q[0], z + q[1]) - h) > 0.35)) continue; }
        if (AIRPORTS.some((a) => Math.abs(x - a.x) < 800 && Math.abs(z - a.z) < 3600)) continue;
        farms.push([x, z, ry]); if (farms.length % 3) this.lamps.push([x + 6, this.rawHeight(x, z) + 4, z + 6, 1, 0.72, 0.4, 0.7, 0]);
      }
      // in squares of country, so that only the farms in view and not too far off are sent
      const fmat = this.countryMat = K.material('far'), cheap = this.cheapMat = K.cheap(), ymat = K.material('yard'), cols = [0x8a3a2c, 0xd8d2c0, 0x6e5a48, 0xa8a49a, 0x7a3428], squares = new Map();
      farms.forEach((p) => { const k = Math.floor(p[0] / 6000) + ',' + Math.floor(p[1] / 6000); let a = squares.get(k); if (!a) squares.set(k, a = []); a.push(p); });
      squares.forEach((list) => {
        const pair = [barn, rest, yard].map((g) => new T.InstancedMesh(g, g === yard ? ymat : fmat, list.length)); let sx = 0, sz = 0;
        list.forEach((p, i) => { d.position.set(p[0], this.rawHeight(p[0], p[1]), p[1]); d.scale.setScalar(r.range(0.9, 1.5)); d.rotation.y = p[2] + (r() < 0.5 ? 0 : Math.PI) + r.range(-0.06, 0.06); d.updateMatrix(); pair.forEach((m) => m.setMatrixAt(i, d.matrix)); pair[0].setColorAt(i, c.set(cols[(r() * cols.length) | 0])); nearBarns.push([p[0], d.position.y, p[1], d.scale.x, d.scale.x, d.scale.x, d.rotation.y, 0xffffff]); sx += p[0]; sz += p[1]; });
        pair.forEach((m) => { m.computeBoundingSphere(); m.matrixAutoUpdate = false; m.receiveShadow = true; if (m.material === fmat) m.layers.enable(2); this.scene.add(m); this.treeChunks.push({ im: m, x: sx / list.length, z: sz / list.length, far: m.material === fmat ? 17000 : 6500, pad: 4500, low: m.geometry === rest ? restLow : m.geometry === barn ? barn : null, full: m.geometry, swap: 5500 }); });
      });
      this.close.add(K.barnNear, nearBarns, K.NEAR, 40);
    }

    // ---------- scenery that fills the open country: villages and pylons along the highways, sprawl round the cities,
    // olive and palm groves, irrigated fields, greenhouses, desert rocks and mesas, Bedouin camps, wind and solar farms.
    // All instanced and non-colliding, bucketed into chunks so distant ones are skipped.
    _scenery() {
      const r = G.rng(4242), d = new T.Object3D(), col = new T.Color(), v = new T.Vector3(), self = this;
      const K = G.Country, merge = K.merge; // parts: [geometry, x, y, z, sx, sy, sz, colour, ry, what it is made of]
      const mat = this.countryMat, flatMat = K.crop(false), ringMat = K.crop(true);
      const lists = new Map();
      // item: [x, y, z, sx, sy, sz, ry, colour]
      const put = (key, x, y, z, sx, sy, sz, ry, hex) => { let a = lists.get(key); if (!a) lists.set(key, a = []); a.push([x, y, z, sx, sy, sz, ry, hex]); };
      const nearAp = (x, z, pad) => AIRPORTS.some((a) => Math.abs(x - a.x) < 900 + (pad || 0) && Math.abs(z - a.z) < 3700 + (pad || 0)) || Math.hypot(x - PAD.x, z - PAD.z) < 1500;
      const ok = (x, z, flat) => {
        if (this.roadClose(x, z, 42)) return -9;
        const h = self.rawHeight(x, z); if (h < -0.2 || h > 1400) return -1;
        if (self.surfaceAt(x, z) !== 'grass' || nearAp(x, z) || self.airdef.holds(x, z, 12)) return -1;
        if (flat && (Math.abs(self.rawHeight(x + 30, z) - h) > flat || Math.abs(self.rawHeight(x, z + 30) - h) > flat)) return -1;
        return h;
      };
      // out in the fields a house stands by the nearest lane or hedge, square to it, never in the middle of the crop
      const byLane = (x, z) => { if (farmF(x, z, forestF(x, z)) < 0.4) return null; const f = G.Fields.at(x, z), off = Math.sign(f.s || 1) * 17 - f.s, X = x + (f.ax ? 0 : off), Z = z + (f.ax ? off : 0); return Math.abs(off) > 190 ? null : [X, Z, f.ax ? 0 : Math.PI / 2]; };
      const B = new T.BoxGeometry(1, 1, 1), CY = new T.CylinderGeometry(1, 1, 1, 14), CN4 = new T.ConeGeometry(1, 1, 4, 1), CN = new T.ConeGeometry(1, 1, 14, 1), ICO = new T.IcosahedronGeometry(1, 0), SPH = new T.SphereGeometry(1, 20, 12);
      const DISC = new T.CircleGeometry(1, 48); DISC.rotateX(-Math.PI / 2); const SEC_A = new T.CircleGeometry(1, 20, 0, Math.PI * 0.8); SEC_A.rotateX(-Math.PI / 2); const SEC_B = new T.CircleGeometry(1, 28, Math.PI * 0.8, Math.PI * 1.2); SEC_B.rotateX(-Math.PI / 2);
      const FY = 0.35; // every flat piece lies at one height: they never overlap, so nothing can flicker
      const PLN = new T.PlaneGeometry(1, 1); PLN.rotateX(-Math.PI / 2);
      const geos = {
        flatHouse: K.flat(), flatHouse2: K.flat2(), gableHouse: K.house(),
        minaret: merge([[B, 0, 3.5, 0, 9, 7, 9, 0xf2ecdc, 0, 10], [SPH, 0, 7, 0, 3.2, 3, 3.2, 0x4f8f6a], [B, 6.5, 3, -3, 3, 6, 3, 0xf2ecdc, 0, 10], [CY, 6.5, 14, -3, 1.1, 16, 1.1, 0xf2ecdc, 0, 1], [CY, 6.5, 19, -3, 1.9, 0.7, 1.9, 0xe6dcc6], [CN, 6.5, 24.5, -3, 1.3, 5, 1.3, 0x4f8f6a]]),
        steeple: merge([[B, 0, 4, 0, 9, 8, 16, 0xd8d2c4, 0, 10], [CN4, 0, 10.5, 0, 7.5, 5, 12.5, 0x7c4a3a, Math.PI / 4, 3], [B, 0, 9, -10, 5, 18, 5, 0xd8d2c4, 0, 10], [CN4, 0, 23, -10, 4, 10, 4, 0x4c5a54, Math.PI / 4, 4]]),
        waterTower: merge([[CY, 0, 9, 0, 0.9, 18, 0.9, 0xb8b8b4], [CY, 0, 20, 0, 4.2, 5, 4.2, 0xe8e8e4], [CN, 0, 23.6, 0, 4.4, 2.2, 4.4, 0xcfcfc8]]),
        pylon: merge([[CN4, 0, 17, 0, 3.4, 34, 3.4, 0x9aa0a6, Math.PI / 4], [B, 0, 27, 0, 16, 0.5, 0.5, 0x9aa0a6], [B, 0, 22, 0, 12, 0.5, 0.5, 0x9aa0a6], [B, 0, 32, 0, 9, 0.5, 0.5, 0x9aa0a6]]),
        rock: K.stone('rock'), rock2: K.stone('rock2'), boulder: K.stone('boulder'), mesa: K.mesa(5), mesa2: K.mesa(23),
        olive: G.Grove.olive(), palm: G.Grove.palm(), greenhouse: K.green(), tent: K.tent(),
        solar: merge([[B, 0, 1.6, 0, 110, 0.15, 3.6, 0x1c2d52], [B, -40, 0.7, 0, 0.3, 1.4, 0.3, 0x8a8c8e], [B, 0, 0.7, 0, 0.3, 1.4, 0.3, 0x8a8c8e], [B, 40, 0.7, 0, 0.3, 1.4, 0.3, 0x8a8c8e]]),
        mast: merge([[CY, 0, 30, 0, 0.6, 20, 0.6, 0xc8102e], [CY, 0, 10, 0, 0.7, 20, 0.7, 0xf2f2f2], [CY, 0, 50, 0, 0.5, 20, 0.5, 0xf2f2f2], [B, 0, 1.5, 3, 4, 3, 4, 0xb8b8b4]]),
        turbine: merge([[CY, 0, 40, 0, 1.6, 80, 1.6, 0xf0f0ee], [B, 0, 81, 0.5, 3, 3, 8, 0xf0f0ee]]),
        disc: DISC, sectorA: SEC_A, sectorB: SEC_B, field: PLN
      };
      const flatKeys = { disc: 1, sectorA: 1, sectorB: 1, field: 1 };
      [DISC, SEC_A, SEC_B, PLN].forEach((g) => g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)));
      const CREAM = [0xf2ecdc, 0xeae2cf, 0xf6f1e4, 0xe4dac4, 0xd9cdb2, 0xf8f4ea], TEMP = [0xe8e2d2, 0xd9c9a8, 0xc9d6dc, 0xe6d5c3, 0xdcc0a6, 0xf0ede6, 0xbfc9d6];
      this.villages = [];
      // a cluster of houses round a mosque or a church
      const village = (cx, cz, n, rad) => {
        const des = desertF(cx, cz) > 0.5; let made = 0;
        for (let i = 0; i < n; i++) {
          const a = r() * 6.283, rr = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, h = ok(x, z, 2.5); if (h < 0) continue;
          if (i === 0) put(des ? 'minaret' : 'steeple', x, h, z, 1, 1, 1, r() * 6.28, des ? r.pick(CREAM) : r.pick(TEMP));
          else if (i === 1 && n > 9) put('waterTower', x, h, z, 1, 1, 1, 0, 0xffffff);
          else { const k = des ? (r.chance(0.35) ? 'flatHouse2' : 'flatHouse') : 'gableHouse', s = r.range(0.85, 1.25); put(k, x, h, z, s, s, s, Math.round(r() * 4) * 1.5708 + r.range(-0.2, 0.2), des ? r.pick(CREAM) : r.pick(TEMP)); }
          made++;
        }
        if (made > 3) this.villages.push([cx, cz]);
      };
      // along the highways: a village every few kilometres and a line of pylons
      (this.roadPaths || []).forEach((pts) => {
        let since = 900 + r() * 900, gap = 1500 + r() * 1500;
        for (let i = 1; i < pts.length - 1; i++) {
          const p = pts[i], q = pts[i + 1]; let dx = q.x - p.x, dz = q.z - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; since += l;
          if (i % 14 === 0) { const x = p.x - dz * 58, z = p.z + dx * 58, h = ok(x, z); if (h >= 0) put('pylon', x, h, z, 1, 1, 1, Math.atan2(dx, dz), 0xffffff); }
          if (since > gap) {
            since = 0; gap = 1500 + r() * 1800; const sd = r.chance(0.5) ? 1 : -1, off = r.range(170, 360);
            village(p.x - dz * off * sd, p.z + dx * off * sd, r.int(7, 18), r.range(110, 210));
          }
        }
      });
      // loose houses thinning out beyond every city's edge
      CITIES.forEach((c) => {
        const n = c.town ? 220 : 800, des = desertF(c.x, c.z) > 0.5;
        for (let i = 0; i < n; i++) {
          let p = G.cityEdge(c, r() * 6.283, 150 + r() * r() * 2600); const l = des ? null : byLane(p[0], p[1]); if (l) p = l; const h = ok(p[0], p[1], 2.5); if (h < 0) continue;
          const k = des ? (r.chance(0.4) ? 'flatHouse2' : 'flatHouse') : 'gableHouse', s = r.range(0.9, 1.3);
          put(k, p[0], h, p[1], s, s, s, (l ? l[2] : 0) + Math.round(r() * 4) * 1.5708 + r.range(-0.12, 0.12), des ? r.pick(CREAM) : r.pick(TEMP));
        }
      });
      // and the last houses of a town, in the small plots the ground shader draws round it
      { const q = G.rng(777), N = 2048, S = SIZE / N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const e = this.nearTown[j * N + i] / 255; if (e < 0.03 || e > 0.999) continue; for (let n = vnoise(i * 0.31, j * 0.31) * 2.2 * (0.25 + e) * (e > 0.3 ? 1.6 : 1) + q(); n > 1; n--) {
          const x0 = (i + q()) * S - HALF, z0 = (j + q()) * S - HALF, f = G.Fields.at(x0 * 2.7 + 9000, z0 * 2.7 + 9000), off = (Math.sign(f.s || 1) * 38 - f.s) / 2.7, x = x0 + (f.ax ? 0 : off), z = z0 + (f.ax ? off : 0), ry = (f.ax ? 0 : Math.PI / 2) + (q() < 0.3 ? Math.PI / 2 : 0), des = desertF(x, z) > 0.5, k = des ? (q() < 0.5 ? 'flatHouse2' : 'flatHouse') : 'gableHouse', s = q.range(0.9, 1.35), hex = des ? q.pick(CREAM) : q.pick(TEMP);
          if (Math.abs(off) > 60) continue; const h = ok(x, z, 2.5); if (h >= 0) put(k, x, h, z, s, s, s, ry, hex); } } }
      // hamlets away from the roads
      for (let i = 0; i < 1500; i++) { const x = r.range(-80000, 6500), z = r.range(-60000, 64000); if (ok(x, z, 3) >= 0 && !CITIES.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 900)) village(x, z, r.int(5, 11), r.range(80, 150)); }
      // desert rocks and boulders
      for (let i = 0; i < 70000; i++) {
        const x = r.range(-82000, 7000), z = r.range(12000, 66000); if (desertF(x, z) < 0.5 || r() > 0.45 + flatMask(x, z)) continue;
        const h = ok(x, z); if (h < 0) continue; const s = r.range(2, 9) * (r.chance(0.08) ? 3 : 1);
        put(s > 12 ? 'boulder' : i & 1 ? 'rock' : 'rock2', x, h - s * 0.15, z, s * r.range(0.8, 1.4), s * r.range(0.7, 1.5), s * r.range(0.8, 1.4), r() * 6.28, r.pick([0xb89a70, 0xa8845c, 0xc4a57c, 0x9a7654, 0xb08060]));
      }
      const jordan = (n) => CITIES.find((c) => c.name === n);
      // sandstone mesas ring Petra, standing in for the mountains the valley is cut into
      { const c = jordan('Sandrith');
        for (let i = 0; i < 150; i++) {
          const a = r() * 6.283, rr = r.range(1500, 7500), x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
          if (x > c.x - 3900 && x < c.x - 950 && z > c.z - 1500 && z < c.z + 650) continue;
          const h = ok(x, z); if (h < 0 || this.roadPaths.some((pp) => pp.some((p, k) => k % 3 === 0 && Math.abs(p.x - x) < 220 && Math.abs(p.z - z) < 220))) continue;
          const s = r.range(45, 150); put(i & 1 ? 'mesa' : 'mesa2', x, h - 2, z, s, r.range(30, 95), s * r.range(0.7, 1.3), r() * 6.28, r.pick([0xc8b09c, 0xbca48e, 0xd2bca4, 0xb09a86, 0xd8c4ac]));
        } }
      // olive groves on the plains of the north and round Madaba, date palms by the Dead Sea and the desert towns
      const grove = (cx, cz, key, nx, nz, sp, hexes) => {
        if (ok(cx, cz, 2) < 0 || ok(cx + nx * sp, cz + nz * sp, 2) < 0) return;
        const ry = r() * 0.6, ca = Math.cos(ry), sa = Math.sin(ry);
        for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
          const lx = a * sp + r.range(-1.5, 1.5), lz = b * sp + r.range(-1.5, 1.5), x = cx + lx * ca - lz * sa, z = cz + lx * sa + lz * ca, h = self.rawHeight(x, z); if (h < -0.2 || self.surfaceAt(x, z) !== 'grass') continue;
          const s = r.range(0.75, 1.2); put(key, x, h, z, s, s, s, r() * 6.28, r.pick(hexes));
        }
      };
      ['Orbesh', 'Taromere', 'Halvane', 'Rashadun', 'Zerindal'].forEach((n, k) => { const c = jordan(n); for (let i = 0; i < (k < 3 ? 80 : 45); i++) { const p = G.cityEdge(c, r() * 6.283, r.range(350, 3600)); grove(p[0], p[1], 'olive', r.int(6, 10), r.int(6, 10), 13, [0x5a6b3a, 0x66754a, 0x4f6034, 0x6f7d50]); } });
      CITIES.forEach((c) => { if (desertF(c.x, c.z) < 0.5) return; for (let i = 0; i < 34; i++) { const p = G.cityEdge(c, r() * 6.283, r.range(250, 3000)); grove(p[0], p[1], 'palm', r.int(3, 6), r.int(3, 6), 11, [0xffffff, 0xe8f0e0, 0xd8e8d0]); } });
      [[-55600, 36000], [-55700, 39500], [-55900, 42300], [-56000, 34500]].forEach((p) => { for (let i = 0; i < 6; i++) grove(p[0] + r.range(-500, 500), p[1] + r.range(-800, 800), 'palm', 5, 5, 11, [0xffffff, 0xe0ecd8]); });
      // irrigated circles and field strips on the flat desert plains, plus plastic greenhouses
      const GREENS = [0x4c6434, 0x5a6e3c, 0x43592f, 0x74824a, 0x94875a, 0x6a5a40];
      const flats = CITIES.filter((c) => desertF(c.x, c.z) > 0.5 && c.name !== 'Sandrith').map((c) => [c.x, c.z, c.r + 3100]).concat(AIRPORTS.filter((a) => desertF(a.x, a.z) > 0.5).map((a) => [a.x, a.z, 5600]));
      // every flat piece claims its rectangle, so no two ever overlap (overlapping coplanar pieces flicker) and none covers a highway
      const claims = new Map(), CL = 500, roadCells = new Set();
      (this.roadPaths || []).forEach((pts) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 20); for (let k = 0; k <= n; k++) roadCells.add(Math.floor((a.x + (b.x - a.x) * k / n) / 40) + ',' + Math.floor((a.z + (b.z - a.z) * k / n) / 40)); } });
      const free = (x0, x1, z0, z1) => {
        for (let ix = Math.floor(x0 / CL); ix <= Math.floor(x1 / CL); ix++) for (let iz = Math.floor(z0 / CL); iz <= Math.floor(z1 / CL); iz++) { const a = claims.get(ix + ',' + iz); if (a) for (let i = 0; i < a.length; i++) { const c = a[i]; if (x0 < c[1] && x1 > c[0] && z0 < c[3] && z1 > c[2]) return false; } }
        for (let ix = Math.floor((x0 - 30) / 40); ix <= Math.floor((x1 + 30) / 40); ix++) for (let iz = Math.floor((z0 - 30) / 40); iz <= Math.floor((z1 + 30) / 40); iz++) if (roadCells.has(ix + ',' + iz)) return false;
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const x = x0 + (x1 - x0) * i / 4, z = z0 + (z1 - z0) * j / 4; if (flatMask(x, z) > 0 || ok(x, z) < 0) return false; }
        return true;
      };
      const claim = (x0, x1, z0, z1) => { const c = [x0, x1, z0, z1]; for (let ix = Math.floor(x0 / CL); ix <= Math.floor(x1 / CL); ix++) for (let iz = Math.floor(z0 / CL); iz <= Math.floor(z1 / CL); iz++) { const k = ix + ',' + iz; let a = claims.get(k); if (!a) claims.set(k, a = []); a.push(c); } };
      this.airdef.spots.forEach((l) => l.forEach((p) => claim(p[0] - 135, p[0] + 135, p[1] - 135, p[1] + 135))); // ground kept for air defence
      const late = []; // things that stand beside the fields are placed after every field has claimed its ground
      for (let i = 0; i < 3000; i++) {
        const fz0 = flats[i % flats.length], fa = r() * 6.283, fr = Math.sqrt(r()) * fz0[2], x = fz0[0] + Math.cos(fa) * fr, z = fz0[1] + Math.sin(fa) * fr;
        if (desertF(x, z) < 0.6 || flatMask(x, z) > 0 || ok(x, z) < 0) continue;
        const t = r();
        if (t < 0.22) { const s = r.range(170, 360), g1 = r.pick(GREENS), g2 = r.pick(GREENS), split = r.chance(0.6), ry = r() * 6.28; if (!free(x - s - 12, x + s + 12, z - s - 12, z + s + 12)) continue;
          claim(x - s - 12, x + s + 12, z - s - 12, z + s + 12);
          if (split) { put('sectorA', x, FY, z, s, 1, s, ry, g2); put('sectorB', x, FY, z, s, 1, s, ry, g1); } else put('disc', x, FY, z, s, 1, s, 0, g1);
          late.push(['flatHouse', x + s + 22, z, 0, 0xe8e8e4]); }
        else if (t < 0.62) { const w = r.range(60, 150), l = r.range(120, 320), ry = Math.round(r() * 2) * 1.5708, n = r.int(1, 4), along = Math.abs(Math.sin(ry)) > 0.5; // along: the strip's long side runs east-west
          for (let k = 0; k < n; k++) { const fx = x + (along ? 0 : k * (w + 8)), fz = z + (along ? k * (w + 8) : 0), hx = (along ? l : w) / 2, hz = (along ? w : l) / 2, col = r.pick(GREENS);
            if (!free(fx - hx - 3, fx + hx + 3, fz - hz - 3, fz + hz + 3)) continue; claim(fx - hx - 3, fx + hx + 3, fz - hz - 3, fz + hz + 3); put('field', fx, FY, fz, w, 1, l, ry, col); } }
        else if (t < 0.75) { const ry = r() * 3.14, n = r.int(4, 10), cl = r.pick([0xf2f4f2, 0xe6ece8, 0xdfe6e0]); for (let k = 0; k < n; k++) late.push(['greenhouse', x + Math.cos(ry) * k * 9.5, z - Math.sin(ry) * k * 9.5, ry, cl, 26]); }
        else if (t < 0.8) { for (let k = 0; k < 3; k++) late.push(['tent', x + r.range(-25, 25), z + r.range(-25, 25), r() * 6.28, r.pick([0x2c2620, 0x3a3028, 0x4a3c30, 0xd8d0c0]), 8]); }
      }
      const clear = (x, z, pad) => { const a = claims.get(Math.floor(x / CL) + ',' + Math.floor(z / CL)); if (a) for (let i = 0; i < a.length; i++) { const c = a[i]; if (x > c[0] - pad && x < c[1] + pad && z > c[2] - pad && z < c[3] + pad) return false; } return true; };
      late.forEach((q) => { if (ok(q[1], q[2]) >= 0 && clear(q[1], q[2], q[5] || 6)) put(q[0], q[1], 0, q[2], q[0] === 'flatHouse' ? 0.8 : 1, q[0] === 'flatHouse' ? 0.8 : 1, q[0] === 'flatHouse' ? 0.8 : 1, q[3], q[4]); });
      // nothing else (rocks, houses, trees) may stand in a field
      lists.forEach((list, key) => { if (flatKeys[key]) return; let n = 0; for (let i = 0; i < list.length; i++) { const it = list[i]; if (clear(it[0], it[2], key === 'greenhouse' ? 26 : 4)) list[n++] = it; } list.length = n; });
      ['flatHouse', 'flatHouse2', 'gableHouse', 'minaret', 'steeple'].forEach((k) => { (lists.get(k) || []).forEach((q, i) => { if (i % 4 === 3) return; const w = (i * 0.618) % 1; this.lamps.push([q[0] + (w - 0.5) * 16, q[1] + 4.5, q[2] + 7, 1, 0.66 + 0.22 * w, 0.34 + 0.4 * w, 0.55 + 0.5 * w, 0]); }); });
      // solar farms outside the desert cities
      [['Zerindal', 2800, 0.3], ['Rashadun', 4600, 2.3], ['Sandrith', 2300, 1.2], ['Zahrium', 5200, 3.6], ['Qasmira', 4700, 5.2], ['Orbesh', 3000, 0.9]].forEach((q) => {
        const c = jordan(q[0]), p = G.cityEdge(c, q[2], q[1]);
        for (let k = 0; k < 16; k++) for (let j = 0; j < 2; j++) { const x = p[0] + j * 124, z = p[1] + k * 7.5; if (ok(x, z, 1.5) >= 0 && ok(x + 55, z, 1.5) >= 0 && ok(x - 55, z, 1.5) >= 0) put('solar', x, self.rawHeight(x, z), z, 1, 1, 1, 0, 0xffffff); }
      });
      // radio masts on high ground
      for (let i = 0; i < 4000 && (lists.get('mast') || []).length < 70; i++) { const x = r.range(-80000, 6500), z = r.range(-60000, 64000), h = ok(x, z); if (h > 260 && h < 1300 && self.rawHeight(x + 400, z) < h && self.rawHeight(x - 400, z) < h && self.rawHeight(x, z + 400) < h && self.rawHeight(x, z - 400) < h) put('mast', x, h, z, 1, 1, 1, 0, 0xffffff); }
      // a wind farm on the ridge between Madaba and Petra; the rotors turn
      const blade = new T.BoxGeometry(1, 1, 1), rotorG = merge([0, 1, 2].map((k) => [blade, 0, 0, 0, 1, 1, 1, 0xf4f4f2]));
      { const pos = [], nor = [], pa = blade.toNonIndexed().attributes.position, na = blade.toNonIndexed().attributes.normal, m4 = new T.Matrix4(), q = new T.Quaternion();
        for (let k = 0; k < 3; k++) { m4.compose(new T.Vector3(0, 0, 0), q.setFromEuler(new T.Euler(0, 0, k * 2.0944)), new T.Vector3(1, 1, 1)); const m2 = new T.Matrix4().makeTranslation(0, 19, 0).scale(new T.Vector3(2.2, 38, 0.5)); m4.multiply(m2); const n3 = new T.Matrix3().getNormalMatrix(m4);
          for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(na, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); } }
        rotorG.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rotorG.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); rotorG.deleteAttribute('color'); }
      const rotMat = new T.MeshLambertMaterial({ color: 0xf4f4f2 }); this.rotors = [];
      for (let k = 0; k < 18; k++) {
        const x = -51800 + (k % 9) * 420 + (k > 8 ? 210 : 0), z = 45600 + (k > 8 ? 900 : 0) + Math.sin(k * 1.7) * 160, h = ok(x, z); if (h < 0) continue;
        put('turbine', x, h, z, 1, 1, 1, 0, 0xffffff);
        const rm = new T.Mesh(rotorG, rotMat); rm.position.set(x, h + 81, z + 5); rm.rotation.z = k * 0.7; this.scene.add(rm); this.rotors.push({ m: rm, sp: 1.1 + (k % 3) * 0.15, x, z });
      }
      // build the instanced meshes, split into chunks; small things get small chunks and a short draw distance (see update)
      const FAR = { rock: 6500, rock2: 6500, tent: 6000, olive: 6500, palm: 7000, pylon: 12000, greenhouse: 15000, flatHouse: 17000, flatHouse2: 17000, gableHouse: 17000, solar: 17000, waterTower: 20000, minaret: 22000, steeple: 22000 };
      const leafMat = K.cheap(true), simple = { pylon: 1, solar: 1, mast: 1, turbine: 1, waterTower: 1 };
      const lows = { rock: geos.rock, rock2: geos.rock2, boulder: geos.boulder, greenhouse: K.green(true), tent: K.tent(true), flatHouse: K.flat(true), flatHouse2: K.flat2(true), gableHouse: K.house(true), mesa: K.mesa(5, true), mesa2: K.mesa(23, true) }; // for whole chunks far away
      this.homes = new Map(); // where every country house stands, for bombs
      lists.forEach((list, key) => {
        const buckets = new Map(), far = FAR[key] || 0, mesa = /^mesa/.test(key), house = /House/.test(key), CH = mesa || house || (far && far < 10000) ? 3000 : far ? 6000 : 8000, low = lows[key] || null;
        list.forEach((it) => { const k = Math.floor(it[0] / CH) + ',' + Math.floor(it[2] / CH); let a = buckets.get(k); if (!a) buckets.set(k, a = []); a.push(it); });
        buckets.forEach((items) => {
          const im = new T.InstancedMesh(geos[key], flatKeys[key] ? (key === 'field' ? flatMat : ringMat) : key === 'olive' || key === 'palm' ? leafMat : simple[key] ? this.cheapMat : mat, items.length); let sx = 0, sz = 0;
          items.forEach((it, i) => { d.position.set(it[0], it[1], it[2]); d.scale.set(it[3], it[4], it[5]); d.rotation.set(0, it[6], 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.set(it[7])); sx += it[0]; sz += it[2]; });
          im.computeBoundingSphere(); im.matrixAutoUpdate = false; if (!flatKeys[key]) im.castShadow = false; im.receiveShadow = !!flatKeys[key] || /House|rock|boulder|mesa/.test(key); if (/House|rock|boulder|mesa|minaret|steeple|waterTower|tent|greenhouse/.test(key)) im.layers.enable(2); // these throw shadows on the land
          if (house || key === 'minaret' || key === 'steeple') items.forEach((it, i) => { const k = Math.floor(it[0] / 500) + ',' + Math.floor(it[2] / 500); let a = this.homes.get(k); if (!a) this.homes.set(k, a = []); a.push([it, im, i]); });
          this.scene.add(im); this.treeChunks.push({ im, x: sx / items.length, z: sz / items.length, far, pad: CH * 0.75, low, full: geos[key], swap: house ? 1400 : /^(mesa|rock|boulder|tent)/.test(key) ? 3200 : 5500 });
        });
      });
      [['gableHouse', K.houseNear], ['flatHouse', K.flatNear], ['flatHouse2', K.flat2Near], ['tent', K.tentNear], ['greenhouse', K.greenNear]].forEach((q) => this.close.add(q[1], lists.get(q[0]), q[0] === 'greenhouse' ? 200 : K.NEAR, q[0] === 'greenhouse' ? 24 : 60)); ['rock', 'rock2', 'boulder'].forEach((k) => this.close.add(() => K.stone(k, true), lists.get(k), K.STONE, 90, true));
      this.grove = new G.Grove.Near(this.scene); ['olive', 'palm'].forEach((k) => this.grove.add(k, lists.get(k)));
      this.sceneryCount = 0; lists.forEach((l) => { this.sceneryCount += l.length; });
    }

    // last thing before a frame is drawn: choose the ground patches this camera needs
    // The sea lies under the land near every shore and river, and the land goes on under the water. Whichever fills more of the picture is drawn first, so that the
    // graphics chip skips the other one behind it. Looked up at 60 points of the picture
    _seaOrder(camera) {
      if (!this.seas) return; const o = camera.position, d = this._sd || (this._sd = new T.Vector3()); let wet = 0, all = 0;
      for (let j = 0; j < 6; j++) for (let i = 0; i < 10; i++) { d.set(i / 4.5 - 1, j / 2.5 - 1, 0.5).applyMatrix4(camera.projectionMatrixInverse).transformDirection(camera.matrixWorld); if (d.y > -0.004) continue; const t = (o.y - SEA) / -d.y; if (t < 0) continue; all++; if (this.rawHeight(o.x + d.x * t, o.z + d.z * t) < SEA) wet++; }
      const first = wet > all * 0.35; this.seas.forEach((s, k) => { s.renderOrder = (first ? 78 : 82) + k; });
    }
    view(camera, dens) { this._seaOrder(camera); const y = Math.max(camera.position.y, 1), far = 3.3 / dens / G.airK(y, 0); this.land.update(camera, far); this.abroad.update(camera, far); this.trees.view(camera); (this.street || (this.street = new G.Street(this))).view(camera); (this.fittings || (this.fittings = new G.Fittings(this))).view(camera); (this.rocks || (this.rocks = new G.Rocks(this))).view(camera.position); (this.crowd || (this.crowd = new G.Crowd(this))).view(camera); G.Flora.view(this, camera); this.close.view(camera.position); this.grove.view(camera.position); }
    desertAt(x, z) { return desertF(x, z); }
    // how far the finest ground and the trees reach, from the graphics settings
    setDetail(viewKm, fx) { G.Flora.fine = clamp(fx, 0, 1); this.abroad.range = clamp(viewKm / 46, 0.6, 1.4) * 8000; this.land.range = this.abroad.range / 2; this.trees.far.value = clamp(2200 + 2400 * fx, 2800, 4700); }

    // ---------- minimap
    _map() {
      const S = 2048, c = this.mapCanvas = document.createElement('canvas'); c.width = c.height = S;
      const x = this.mapCtx = c.getContext('2d');
      const SPAN = this.mapSpan = 128000; this.mapScale = S / SPAN; this.mapX0 = -74000; this.mapZ0 = -60000;
      const img = x.createImageData(384, 384);
      for (let j = 0; j < 384; j++) for (let i = 0; i < 384; i++) {
        const wx = this.mapX0 + (i + 0.5) / 384 * SPAN, wz = this.mapZ0 + (j + 0.5) / 384 * SPAN, h = this.rawHeight(wx, wz), k = (j * 384 + i) * 4;
        if (h < SEA) { img.data[k] = 16; img.data[k + 1] = 42; img.data[k + 2] = 66; }
        else { const v = clamp(h / 1500, 0, 1), ds = desertF(wx, wz); img.data[k] = 24 + v * 70 + ds * 62; img.data[k + 1] = 44 + v * 50 + ds * 22; img.data[k + 2] = 26 + v * 60 + ds * 10; }
        img.data[k + 3] = 255;
      }
      const tmp = document.createElement('canvas'); tmp.width = tmp.height = 384; tmp.getContext('2d').putImageData(img, 0, 0);
      x.imageSmoothingEnabled = true; x.drawImage(tmp, 0, 0, S, S);
      this.mapFar = G.Lands.mapCanvas((a, b) => this.rawHeight(a, b), desertF); this.mapFarSpan = G.Lands.FS;
      const mx = (wx) => (wx - this.mapX0) * this.mapScale, mz = (wz) => (wz - this.mapZ0) * this.mapScale;
      this.mx = mx; this.mz = mz;
      x.fillStyle = '#ffb13a'; x.fillRect(mx(PAD.x) - 2, mz(PAD.z) - 2, 4, 4);
      x.fillStyle = '#e8edf2'; x.fillRect(mx(CARRIER.x) - 1.5, mz(CARRIER.z - 166), 3, Math.max(5, 332 * this.mapScale));
      x.fillStyle = '#23262a';
      CITIES.forEach((t) => { x.beginPath(); for (let i = 0; i <= 72; i++) { const p = G.cityEdge(t, i / 72 * 6.2832, 120); if (i) x.lineTo(mx(p[0]), mz(p[1])); else x.moveTo(mx(p[0]), mz(p[1])); } x.fill(); });
      AIRPORTS.forEach((a) => {
        x.fillStyle = '#5a5f66'; x.fillRect(mx(a.x + 130), mz(a.z - 1750), 2, 3500 * this.mapScale); x.fillRect(mx(a.x + 160), mz(a.z - 480), 400 * this.mapScale, 960 * this.mapScale);
        x.fillStyle = '#c4cad0'; x.fillRect(mx(a.x - 30) - 1, mz(a.z - 1800), Math.max(3, 60 * this.mapScale), 3600 * this.mapScale);
      });
      x.fillStyle = '#8a8f96'; (this.villages || []).forEach((p) => x.fillRect(mx(p[0]) - 1, mz(p[1]) - 1, 2, 2));
      this.buildings.forEach((b) => {
        const t = clamp(b.h / 200, 0, 1);
        x.fillStyle = b.kind === 'sam' ? '#ff4040' : `rgb(${110 + t * 120},${120 + t * 110},${130 + t * 100})`;
        const w = Math.max(1.5, b.hw * 2 * this.mapScale), d = Math.max(1.5, b.hd * 2 * this.mapScale); x.save(); x.translate(mx(b.x), mz(b.z)); x.rotate(b.rot || 0); x.fillRect(-w / 2, -d / 2, w, d); x.restore();
      });
    }
    _mapKill(b) {
      const x = this.mapCtx; if (!x) return;
      x.fillStyle = '#5a1c10';
      const w = Math.max(2.5, b.hw * 2 * this.mapScale + 1), d = Math.max(2.5, b.hd * 2 * this.mapScale + 1); x.save(); x.translate(this.mx(b.x), this.mz(b.z)); x.rotate(b.rot || 0); x.fillRect(-w / 2, -d / 2, w, d); x.restore();
    }
  }
  G.World = World;
})();
