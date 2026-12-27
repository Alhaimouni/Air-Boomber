// The back end of a jet engine, the part the player looks at for the whole flight: variable nozzles built from real overlapping petals, the
// pale liner inside, the flame holder and the turbine at the bottom, the flat nozzles of the F-22, and the afterburner plume.
// Everything is in the aircraft's frame: +Z is aft. The colours of the petals are worked out in skin.js ('petal' and 'liner').
(function () {
  'use strict';
  const T = THREE, K = G.AF, M = K.M, clamp = G.clamp, std = K.std, at = K.at, fus = K.fus, loft = K.skin, PI2 = Math.PI * 2;

  // n: petals; len: how far the petals run (1 = as given by the type); saw: length of the points at the end; bulge: how long the petals stay
  // cylindrical before they close; band: width of the bare ring in front; col, metal, rough: the petals; heat: how far they are stained;
  // tile: petals covered with tiles (stealth types); rods: actuators round the ring; in: colour of the liner; holes: liner full of cooling holes
  const STYLES = {
    f16: { n: 12, bulge: 1.7, band: 0.1, col: 0x8b8c8e, heat: 0.75, in: 0xa39c8e },
    f14: { n: 12, bulge: 1.65, band: 0.14, col: 0x7d7c7a, heat: 0.8, in: 0x9d9586 },
    xb70: { n: 18, bulge: 1.4, band: 0.2, col: 0x9a9893, heat: 1, in: 0x8f8778 },
    concorde: { n: 8, bulge: 2.0, band: 0.16, col: 0xa3a09a, heat: 0.7, in: 0x938b7e },
    f35: { n: 15, bulge: 1.5, band: 0.16, col: 0x9ca1a5, metal: 0.25, rough: 0.62, heat: 0.25, saw: 0.2, tile: true, in: 0xdcd8cc, holes: true },
    su27: { n: 16, bulge: 1.35, band: 0.2, col: 0xa8a6a2, heat: 1, rods: 16, in: 0x8a8274 },
    x29: { n: 12, bulge: 1.5, band: 0.12, col: 0x6d6a66, heat: 0.7, in: 0x9a9184 },
    su47: { n: 15, bulge: 1.45, band: 0.2, col: 0x8f8d8a, heat: 0.9, rods: 15, in: 0x958c7e },
    su57: { n: 16, bulge: 1.35, band: 0.22, col: 0x9c9c9c, heat: 0.8, saw: 0.09, rods: 16, in: 0x9a9284 },
    mig29: { n: 18, bulge: 1.5, band: 0.16, col: 0x8a8886, heat: 0.9, rods: 9, in: 0x9f9786 },
    j20: { n: 15, bulge: 1.45, band: 0.14, col: 0x8e9194, heat: 0.5, saw: 0.14, in: 0xb9b3a5 },
    typhoon: { n: 14, bulge: 1.5, band: 0.12, col: 0x8f8e8c, heat: 0.8, in: 0xb5ad9c },
    rafale: { n: 12, bulge: 1.9, band: 0.1, col: 0x777778, heat: 0.55, in: 0x9c9587 },
    b1: { n: 12, bulge: 1.6, band: 0.14, col: 0x83827f, heat: 0.8, rods: 12, in: 0x958d80 },
    tu160: { n: 18, bulge: 1.6, band: 0.16, col: 0xa3a09b, heat: 0.9, in: 0x988f80 },
    sr71: { n: 24, bulge: 1.25, band: 0.24, col: 0x6c6a68, heat: 1, in: 0x7d7468 }
  };

  // ---------- patches with their own corners, so that every plate keeps a crisp edge
  function Sheet() { this.p = []; this.uv = []; this.ix = []; }
  Sheet.prototype.grid = function (rows, u0) { // rows of points [x, y, z]
    const o = this.p.length / 3, W = rows[0].length; rows.forEach((r) => { let L = 0; r.forEach((q, j) => { if (j) L += Math.hypot(q[0] - r[j - 1][0], q[1] - r[j - 1][1]); this.p.push(q[0], q[1], q[2]); this.uv.push((u0 || 0) + L, q[2]); }); });
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < W - 1; j++) { const a = o + i * W + j, b = a + 1, c = a + W, d = c + 1; this.ix.push(a, b, c, b, d, c); }
  };
  Sheet.prototype.mesh = function (mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.ix); g.computeVertexNormals(); g.userData.k = 'e'; return new T.Mesh(g, mat); };

  // ---------- what is at the bottom: turbine blades behind the glowing ring of the flame holder
  let bottom = null;
  function bottomTex() {
    if (bottom) return bottom; const N = 256, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.translate(N / 2, N / 2); return x; }, a = mk(), e = mk();
    a.fillStyle = '#0b0a0a'; a.fillRect(-N, -N, 2 * N, 2 * N); for (let i = 0; i < 44; i++) { a.save(); a.rotate(i / 44 * PI2); const g = a.createLinearGradient(-6, 0, 9, 0); g.addColorStop(0, '#15120f'); g.addColorStop(0.5, '#75695c'); g.addColorStop(1, '#211c18'); a.fillStyle = g; a.beginPath(); a.moveTo(-2, -44); a.quadraticCurveTo(-9, -84, -3, -122); a.lineTo(11, -120); a.quadraticCurveTo(3, -84, 3, -44); a.fill(); a.restore(); }
    const g = e.createRadialGradient(0, 0, 6, 0, 0, N / 2); [[0, '#ff9a4a'], [0.3, '#ffb066'], [0.55, '#ffe2b0'], [0.74, '#ffd08a'], [0.9, '#ff8a3a'], [1, '#c23c0c']].forEach((q) => g.addColorStop(q[0], q[1])); e.fillStyle = g; e.fillRect(-N, -N, 2 * N, 2 * N);
    e.globalCompositeOperation = 'multiply'; for (let i = 0; i < 24; i++) { e.save(); e.rotate(i / 24 * PI2); const s = e.createLinearGradient(-9, 0, 9, 0); s.addColorStop(0, '#fff'); s.addColorStop(0.5, '#a8623c'); s.addColorStop(1, '#fff'); e.fillStyle = s; e.fillRect(-9, -N / 2, 18, N / 2); e.restore(); }
    return (bottom = [a, e].map((x) => { const t = new T.CanvasTexture(x.canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }));
  }
  // the glow has its own material for every aircraft, driven by poseAircraft
  function glow(ud) {
    if (ud.abMat) return ud.abMat; const t = bottomTex(), m = ud.abMat = new T.MeshStandardMaterial({ color: 0xffffff, map: t[0], roughness: 0.7, metalness: 0.3, emissive: 0xffffff, emissiveMap: t[1], emissiveIntensity: 0, side: T.DoubleSide }); m.userData.noPaint = true;
    ud.nz = { value: new T.Vector4(0, 1, 0, 0) }; return m; // z of the hinges and of the lip, how far the petals have moved, afterburner
  }
  // what sits inside the pipe throws no shadow of its own: it lies in the shadow of the pipe already
  function quiet(g, but) { g.traverse((o) => { if (o.isMesh && o.material !== but) o.userData.noCast = true; }); }
  const mats = {};
  function matOf(key, col, metal, rough, coat) { return mats[key] || (mats[key] = (() => { const m = std(col, metal, rough); m.userData.noPaint = true; m.userData.coat = coat; return m; })()); }

  // ---------- the round nozzle. r1: at the hinges, r2: at the lip (fully open), deep: how far the pipe runs forward of the hinges
  K.nozzle = function (m, r1, r2, len, x, y, z, twin, style, deep) {
    const ud = m.userData, S = STYLES[style] || STYLES.f16, n = S.n, z0 = -len / 2, z1 = len / 2, th = 0.03 * r1, D = deep == null ? r1 * 2.1 : deep; ud.soot = r1; ud.petals = n; const fire = glow(ud); ud.nz.value.set(z + z0, z + z1, 0, 0);
    const petal = matOf('p' + style, S.col, S.metal == null ? 0.38 : S.metal, S.rough || 0.46, { kind: 'petal', n, heat: S.heat, tile: S.tile ? 1 : 0 }), liner = matOf('l' + style, S.in, 0.1, 0.72, { kind: 'liner', n, holes: S.holes ? 1 : 0 });
    (twin ? [1, -1] : [1]).forEach((sd) => {
      const nz = new T.Group(); nz.position.set(x * sd, y, z); m.add(nz);
      if (!K.full) { nz.add(K.cyl(r1, r2, len, petal, true)); const c = new T.Mesh(new T.CircleGeometry(r1 * 0.95, 14), M.hole); c.position.z = -len * 0.2; nz.add(c); return; }
      const R = (t) => r1 + (r2 - r1) * Math.pow(t, S.bulge), NL = 7, pt = (r, a, q) => [Math.cos(a) * r, Math.sin(a) * r, q], out = new Sheet(), inn = new Sheet(), step = PI2 / n;
      // the outer petals: flat plates with raised edges, over the sealing strips that close the gaps between them
      const zAt = (t, u) => z0 + (z1 - z0) * t + (S.saw ? S.saw * Math.pow(t, 6) * (1 - Math.abs(u)) : 0);
      for (let i = 0; i < n; i++) {
        const ac = (i + 0.5) * step, h = step * 0.4, flat = (r, u, k) => r * Math.cos(h) / Math.cos(u * h) * (k || 1), line = (us, dr) => Array.from({ length: NL + 1 }, (_, j) => { const t = j / NL; return us.map((u, q) => pt(flat(R(t), u) + (Array.isArray(dr) ? dr[q] : dr) * (0.35 + 0.65 * Math.min(1, t * 6)), ac + u * h, zAt(t, u))); });
        const e = 0.02 * r1, U = S.saw ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1]; out.grid(line(U, e), ac * r1);
        out.grid(line([-1, -1], [-1.4 * e, e])); out.grid(line([1, 1], [e, -1.4 * e]));
        if (!S.tile) out.grid(line([-0.09, -0.05, 0.05, 0.09], [e, 1.9 * e, 1.9 * e, e])); // the stiffener down the middle
        const hs = step * 0.5, as = ac + hs; out.grid(Array.from({ length: NL + 1 }, (_, j) => { const t = j / NL, r = R(t) * Math.cos(h) - 0.012 * r1; return [-1, 0, 1].map((u) => pt(r, as + u * (hs - h) * 1.35, z0 + (z1 - z0) * t * 0.985)); }), as * r1);
        // the lip: the thickness of the petal, seen from behind
        const lip = (r, k) => U.map((u) => { const q = pt(flat(r, u) + k, ac + u * h, zAt(1, u)); return q; }); out.grid([lip(r2, e), lip(r2, -th)]);
      }
      nz.add(out.mesh(petal));
      // inside: flaps that open from the throat to the lip, flaps that close from the pipe to the throat, then the pipe with its ribs
      const rl = r2 - th, rt = r2 * 0.83, rp = r1 * 0.88, zt = z1 - len * 0.52, prof = [[z1 - 0.004, rl], [z1 - len * 0.18, rl * 0.975], [z1 - len * 0.36, (rl + rt) / 2 * 0.985], [zt, rt], [zt - len * 0.1, rt * 1.02], [z0 + len * 0.12, rp * 0.97], [z0, rp]];
      for (let i = 0; i < n; i++) {
        const ac = (i + (S.saw ? 0 : 0.5)) * step, h = step * 0.46, f = (r, u) => r * Math.cos(h) / Math.cos(u * h);
        inn.grid(prof.map((q) => [-1, 0, 1].map((u) => pt(f(q[1], u), ac + u * h, q[0] - (S.saw && q[0] > z1 - 0.01 ? Math.abs(u) * S.saw * 0.4 : 0)))));
        inn.grid(prof.map((q) => [-1, 1].map((u) => pt(q[1] * Math.cos(h) + 0.012 * r1, ac + step / 2 + u * step * 0.09, q[0] - 0.01))));
      }
      const ribs = [], NR = 9; for (let i = 0; i <= NR * 2; i++) ribs.push([z0 - D * i / (NR * 2), rp * (i % 2 ? 0.975 : 1)]);
      const C = 32; inn.grid(ribs.map((q) => Array.from({ length: C + 1 }, (_, j) => pt(q[1], j / C * PI2, q[0])))); nz.add(inn.mesh(liner));
      // the flame holder: two rings on spokes; behind it the turbine and its cone
      const zb = z0 - D, F = Math.max(D, r1 * 0.9), dark = matOf('holder', 0x4a423a, 0.6, 0.5, { kind: 'liner', n: 1, holes: 0 }), g = new T.Mesh(new T.CircleGeometry(rp, 32), fire); g.position.z = zb + 0.01; nz.add(g);
      const zh = zb + F * 0.32, ring = (r, w) => { const s = new Sheet(); s.grid([[-w, r + w * 0.75], [w * 0.8, r], [-w, r - w * 0.75]].map((q) => Array.from({ length: 29 }, (_, j) => pt(q[1], j / 28 * PI2, zh - q[0])))); nz.add(s.mesh(dark)); }; ring(rp * 0.72, rp * 0.05); ring(rp * 0.42, rp * 0.045);
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI2, b = at(K.box(rp * 0.6, rp * 0.035, rp * 0.07, dark), Math.cos(a) * rp * 0.68, Math.sin(a) * rp * 0.68, zh - rp * 0.03); b.rotation.z = a; nz.add(b); }
      nz.add(fus([[zb, rp * 0.36], [zb + F * 0.16, rp * 0.3], [zb + F * 0.36, rp * 0.14], [zb + F * 0.44, 0]], 1, 1, dark, 20));
      // the ring the petals hang on, with the actuators that move them
      const band = matOf('band', 0xa9a49c, 0.85, 0.34, { kind: 'band' }), bw = S.band * len; nz.add(fus([[z0 - bw, rp], [z0 - bw, r1 * 0.985], [z0 - bw * 0.95, r1 * 1.012], [z0 - bw * 0.1, r1 * 1.026], [z0 + bw * 0.35, r1 * 1.034], [z0 + bw * 0.4, r1 * 0.99]], 1, 1, band, 48));
      for (let i = 0; i < (S.rods || 0); i++) { const a = (i + (S.rods === n ? 0 : 0.5)) / S.rods * PI2, r = r1 * 1.035, l = bw + len * 0.16, b = at(K.box(0.05 * r1, 0.075 * r1, l, band), Math.cos(a) * r, Math.sin(a) * r, z0 - bw * 0.6 + l / 2); b.rotation.z = a; nz.add(b); }
      quiet(nz, petal); (ud.nozzles || (ud.nozzles = [])).push(nz);
    });
  };
  // closes the cut-off end of a lofted body round its engines. holes: [x, y, r]
  K.bulkhead = function (body, holes, mat) {
    const D = body.userData.loft.rows, q = D[D.length - 1], N = 48, s = new T.Shape(), e = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
    for (let i = 0; i < N; i++) { const a = i / N * PI2, up = a <= Math.PI, p = 2 / (up ? q[5] : q[6]), X = q[7] + e(Math.cos(a), p) * q[1], Y = q[4] + e(Math.sin(a), p) * (up ? q[2] - q[4] : q[4] - q[3]); if (i) s.lineTo(X, Y); else s.moveTo(X, Y); }
    s.closePath(); holes.forEach((h) => { const c = new T.Path(); c.absarc(h[0], h[1], h[2], 0, PI2, true); s.holes.push(c); }); const g = new T.ShapeGeometry(s, 24); g.userData.k = 'e'; return at(new T.Mesh(g, mat), 0, 0, q[0]);
  };

  // the bare, heat-stained metal skin round the last metres of an engine. rows: sections of the pipe, [z, halfWidth, top, bottom, ...]; it stands
  // a finger's width proud of the paint, so where the pipe sinks into the body the edge of the metal follows the curve by itself
  K.bareMetal = function (rows, z0, z1, col, off) {
    const q = [0, 0.02, 0.35, 0.7, 1].map((t) => { const a = K.loft.sec(rows, z0 + (z1 - z0) * t).slice(), w = t ? off : 0; a[1] += w; a[2] += w; a[3] -= w; return a; });
    return loft(q, matOf('bare' + col, col, 0.5, 0.42, { kind: 'band' }), { dense: true, open: 'fa', seg: 40 });
  };
  // ---------- the flat nozzle of the F-22: two thick wedges that end in a blunt V and swing together with the tailplanes, between fixed side plates
  // x, y, z: middle of the hinge line; w, h: half width and half height there; len: to the corners of the V, tip: the V itself
  K.flatNozzle = function (m, x, y, z, w, h, len, tip, reg) {
    const ud = m.userData, fire = glow(ud), petal = matOf('pf22', 0x868a8d, 0.5, 0.5, { kind: 'petal', n: 0, heat: 0.45, tile: 1 }), liner = matOf('lf22', 0xcfc9ba, 0.1, 0.7, { kind: 'liner', n: 0, holes: 1 }); ud.nz.value.set(z, z + len, 0, 0); ud.petals = 0;
    [1, -1].forEach((sd) => {
      [1, -1].forEach((v) => {
        const pv = new T.Group(); pv.position.set(x * sd, y + v * h * 0.8, z); m.add(pv); const o = new Sheet(), n = new Sheet(), NL = 8, us = [-1, -0.67, -0.33, 0, 0.33, 0.67, 1], zE = (u) => len + tip * (1 - Math.abs(u)), W = (t) => w * (1 - 0.03 * t);
        const yo = (t) => v * (h - (h * 0.56) * Math.pow(t, 1.35)) - v * h * 0.8, yi = (t) => v * (t < 0.42 ? h * (0.84 - 0.42 * Math.sin(t / 0.42 * Math.PI / 2)) : h * (0.42 - 0.02 * (t - 0.42))) - v * h * 0.8, rows = (f) => Array.from({ length: NL + 1 }, (_, j) => { const t = j / NL; return us.map((u) => [u * W(t), f(t), t * zE(u)]); });
        o.grid(rows(yo)); n.grid(rows(yi)); [-1, 1].forEach((u) => o.grid(Array.from({ length: NL + 1 }, (_, j) => { const t = j / NL; return [[u * W(t), yo(t), t * zE(u)], [u * W(t), yi(t), t * zE(u)]]; })));
        o.grid([us.map((u) => [u * W(1), yo(1), zE(u)]), us.map((u) => [u * W(1), yi(1), zE(u)])]); pv.add(o.mesh(petal), n.mesh(liner)); if (K.full && reg) reg(pv, sd);
      });
      if (!K.full) { m.add(at(K.box(w * 1.96, h * 1.5, 0.04, M.hole), x * sd, y, z + 0.1)); return; }
      const f = at(new T.Mesh(new T.PlaneGeometry(w * 1.96, h * 1.66), fire), x * sd, y, z + 0.02); m.add(f);
      for (let i = 0; i < 5; i++) m.add(at(K.box(0.035, h * 1.6, 0.05, matOf('holder', 0x4a423a, 0.6, 0.5, { kind: 'liner', n: 1, holes: 0 })), x * sd + (i - 2) * w * 0.36, y, z + 0.1));
    });
    // side plates and the island between the two engines
    [[x + w + 0.035, 0.03], [-(x + w + 0.035), 0.03], [0, x - w - 0.012]].forEach((q) => {
      const s = new Sheet(), a = Math.max(0.028, q[1]), P = [[0, h], [len * 0.5, h * 0.8], [len * 0.92, h * 0.42], [len * 1.02, h * 0.1]], ring = (p) => [[-a, p[1]], [a, p[1]], [a, -p[1]], [-a, -p[1]], [-a, p[1]]];
      for (let k = 0; k < 4; k++) s.grid(P.map((p) => { const r = ring(p); return [[q[0] + r[k][0], y + r[k][1], z + p[0]], [q[0] + r[k + 1][0], y + r[k + 1][1], z + p[0]]]; })); m.add(s.mesh(petal));
    });
  };

  // ---------- the back of a turbofan without afterburner. All z along the engine, r = radius
  // fan: [z, r, zl, rl] the guide vanes deep in the fan duct and the lip of the nacelle; cowl: the bare core cowl [[z, r]...], last one its lip; plug: the cone
  let vaneM = null;
  function vanes() {
    if (vaneM) return vaneM; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#15171a'; x.fillRect(0, 0, N, N); x.translate(N / 2, N / 2);
    for (let i = 0; i < 40; i++) { x.save(); x.rotate(i / 40 * PI2); const g = x.createLinearGradient(-4, 0, 7, 0); g.addColorStop(0, '#2a2d30'); g.addColorStop(0.5, '#a4a8ab'); g.addColorStop(1, '#34383c'); x.fillStyle = g; x.fillRect(-4, -N / 2, 9, N / 2); x.restore(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; vaneM = new T.MeshStandardMaterial({ map: t, metalness: 0.3, roughness: 0.6, side: T.DoubleSide }); vaneM.userData.noPaint = true; return vaneM;
  }
  const bare = (k, c, me, ro) => matOf(k, c, me, ro, undefined);
  K.hotEnd = function (g, x, y, z, fan, cowl, plug) {
    const h = new T.Group(); h.position.set(x, y, z); g.add(h); const sg = K.full ? 36 : 14, e = cowl[cowl.length - 1], th = 0.035 * e[1] + 0.008, wall = bare('fanwall', 0x9a9ea1, 0.25, 0.55), metal = bare('cowl', 0x9a9793, 0.72, 0.36), inside = bare('tailin', 0x6b6864, 0.4, 0.6), cone = bare('plug', 0x85807a, 0.65, 0.42);
    const disc = (r, q, mat) => { const d = new T.Mesh(new T.CircleGeometry(r, sg), mat); d.position.z = q; h.add(d); };
    if (fan) { disc(fan[1], fan[0], K.full ? vanes() : M.duct); h.add(fus([[fan[0], fan[1]], [(fan[0] + fan[2]) / 2, (fan[1] + fan[3]) / 2 * 1.01], [fan[2] - 0.004, fan[3] - 0.03], [fan[2], fan[3]]], 1, 1, wall, sg)); }
    const zd = e[0] - e[1] * 1.5, sect = (q) => { for (let i = 1; i < cowl.length; i++) if (q <= cowl[i][0]) { const a = cowl[i - 1], b = cowl[i]; return a[1] + (b[1] - a[1]) * clamp((q - a[0]) / (b[0] - a[0]), 0, 1); } return e[1]; };
    h.add(fus(cowl, 1, 1, metal, sg)); h.add(fus([[e[0], e[1]], [e[0], e[1] - th], [(e[0] + zd) / 2, sect((e[0] + zd) / 2) - th * 1.3], [zd, sect(zd) - th * 1.5]], 1, 1, inside, sg));
    let turb = M.hole; if (K.full) { turb = mats.turb || (mats.turb = new T.MeshStandardMaterial({ map: bottomTex()[0], metalness: 0.4, roughness: 0.55, side: T.DoubleSide })); turb.userData.noPaint = true; }
    disc(sect(zd), zd + 0.01, turb); h.add(fus([[zd, plug[0][1] * 0.95]].concat(plug), 1, 1, cone, sg));
    if (K.full) for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * PI2, r = (e[1] + plug[0][1]) / 2, b = at(K.box(e[1] - plug[0][1] + 0.02, 0.03 * e[1], e[1] * 0.5, inside), Math.cos(a) * r, Math.sin(a) * r, zd + e[1] * 0.45); b.rotation.z = a; h.add(b); } // struts that hold the cone
    quiet(h, metal); return h;
  };
  // the deck of bare metal that the exhaust of a B-2 runs over, laid on the wing behind the slot
  K.exhaustDeck = function (m, x, z0, w0, z1At, w1) {
    m.updateMatrixWorld(true); const NZ = K.full ? 7 : 2, NX = K.full ? 8 : 2, s = new Sheet(), t = new Sheet(), rows = [];
    for (let i = 0; i <= NZ; i++) rows.push(Array.from({ length: NX + 1 }, (_, j) => { const f = i / NZ, u = j / NX * 2 - 1, X = x + u * (w0 + (w1 - w0) * f), z = z0 + (z1At(X) - z0) * f, y = K.over(m, X, z); return [X, (y == null ? 0.1 : y) + 0.012, z]; }));
    s.grid(rows); t.grid(rows.map((r) => r.map((q) => [-q[0], q[1], q[2]]).reverse())); const mat = bare('deck', 0x565557, 0.45, 0.5); m.add(s.mesh(mat), t.mesh(mat));
  };

  // ---------- the afterburner plume. A slim cylinder is drawn round it and the light is added up along the line of sight through the gas, so it is
  // right from every side, also from straight behind: a violet root, a smooth hot core, and an orange sheath that frays out
  const FV = `#include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 vP; varying vec3 vC;
    void main(){ vP = position; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`;
  const FF = `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform float t; uniform float asp; uniform float fire; varying vec3 vP; varying vec3 vC;
    float h(vec2 n){ return fract(sin(dot(n, vec2(12.99, 78.23))) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
    void main(){
      #include <logdepthbuf_fragment>
      vec3 d = normalize(vP - vC); float A = dot(d.xy, d.xy), B = dot(vP.xy, d.xy), C = dot(vP.xy, vP.xy) - 1.0;
      float L = A > 1e-7 ? (-B + sqrt(max(0.0, B * B - A * C))) / A : 1e3; if (d.z > 1e-5) L = min(L, (1.0 - vP.z) / d.z); if (d.z < -1e-5) L = min(L, -vP.z / d.z); L = max(L, 0.0);
      const float N = 16.0; float dt = L / N, w = dt * length(vec3(d.xy, d.z * asp)); vec3 sum = vec3(0.0); float j = h(gl_FragCoord.xy);
      for (float i = 0.0; i < N; i++) {
        vec3 p = vP + d * dt * (i + j); float z = p.z, r = length(p.xy) * 1.5, s = z * asp * 1.5; // r and s in nozzle radii
        float fl = mix(ns(vec2(s * 0.8 - t * 16.0, r * 1.6)), 0.5, smoothstep(0.1, 0.6, z)); // the tail burns steady: nothing flickers or glints there
        float R = 0.86 * (1.0 + fire * 0.35 * smoothstep(0.0, 0.3, z)) * (1.0 + 0.10 * sin(min(s, 3.14))) * (1.0 - 0.55 * z) * (0.90 + 0.2 * fl), sheath = exp(-pow(r / R, 4.0) * 1.6) * pow(max(1.0 - z, 0.0), 1.5);
        float rc = 0.56 * (1.0 - 0.5 * z);
        float core = exp(-pow(r / (rc * 0.95), 2.0) * 1.8) * pow(max(1.0 - z, 0.0), 1.6);
        sum += (mix(vec3(0.30, 0.26, 0.95), vec3(1.0, 0.36, 0.09), smoothstep(0.0, 0.42, z)) * sheath * (0.35 + 0.85 * fl) * 0.42
          + mix(vec3(0.75, 0.55, 1.1), vec3(1.25, 0.55, 0.2), smoothstep(0.0, 0.35, z)) * core * 1.0) * w; }
      sum = mix(sum, vec3(1.9, 1.15, 0.5) * dot(sum, vec3(0.9)), fire); gl_FragColor = vec4(sum, 1.0); }`;
  K.flameT = { value: 0 }; let cyl = null;
  // wide, high: for a plume that is not round; fire: the yellow-white fire of a rocket instead of an afterburner
  K.flames = function (model, engines, r, len, wide, high, fire) {
    if (!cyl) { cyl = new T.CylinderGeometry(1, 1, 1, 20, 1); cyl.rotateX(Math.PI / 2); cyl.translate(0, 0, 0.5); cyl.computeBoundingSphere(); }
    const mat = new T.ShaderMaterial({ uniforms: { t: K.flameT, asp: { value: len / (r * 1.5) }, fire: { value: fire ? 1 : 0 } }, vertexShader: FV, fragmentShader: FF, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide, toneMapped: false });
    model.userData.flames = engines.map((e) => { const grp = new T.Group(); grp.position.set(e[0], e[1], e[2] - 0.12 * r); const a = new T.Mesh(cyl, mat); a.scale.set(r * 1.5 * (wide || 1), r * 1.5 * (high || 1), len); a.renderOrder = 3; grp.add(a); grp.visible = false; model.add(grp); return grp; });
  };
})();
