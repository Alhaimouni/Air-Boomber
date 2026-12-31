// The F-16AM of the Royal Jordanian Air Force, number 247 of the 1st Fighter Squadron with the falcon on its fin.
// The shape is a Blender model (tools/f16jo, js/f16jodata.js), the paint is img/f16jo. This file hangs its parts on the hinges, legs and lights of the game.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, K = G.AF, M = K.M, D = G.F16JODATA; let bin = null, mats = null;
  const raw = () => { if (!bin) { const s = atob(D.bin); bin = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i); } return bin.buffer; };

  // one part as geometry in metres. from: the point that becomes its origin; sides: 1 right, -1 left, or both in one
  function geometry(p, sides, from) {
    const b = raw(), n = p.n, P = new Int16Array(b, p.at[0], n * 3), N = new Int8Array(b, p.at[1], n * 3), U = p.at[2] >= 0 ? new Uint16Array(b, p.at[2], n * 2) : null, I = p.big ? new Uint32Array(b, p.at[3], p.i) : new Uint16Array(b, p.at[3], p.i), k = sides.length;
    const pos = new Float32Array(n * 3 * k), nor = new Float32Array(n * 3 * k), uv = new Float32Array(n * 2 * k), idx = new (n * k > 65535 ? Uint32Array : Uint16Array)(p.i * k), o = from || [0, 0, 0];
    sides.forEach((sd, q) => {
      const a = q * n; for (let i = 0; i < n; i++) { const j = (a + i) * 3, l = i * 3; pos[j] = (P[l] / D.pos - o[0]) * sd; pos[j + 1] = P[l + 1] / D.pos - o[1]; pos[j + 2] = P[l + 2] / D.pos - o[2]; nor[j] = N[l] / 127 * sd; nor[j + 1] = N[l + 1] / 127; nor[j + 2] = N[l + 2] / 127; if (U) { uv[(a + i) * 2] = U[i * 2] / 65535; uv[(a + i) * 2 + 1] = U[i * 2 + 1] / 65535; } }
      for (let i = 0; i < p.i; i++) idx[q * p.i + i] = a + I[sd < 0 && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i];
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(idx, 1)); return g;
  }
  function materials() {
    if (mats) return mats;
    const pic = (f, srgb) => { const t = new T.TextureLoader().load('img/f16jo/' + f + '.webp?v=1'); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; return t; }, data = pic('data');
    const flat = (c, me, ro, o) => { const q = new T.MeshStandardMaterial(Object.assign({ color: c, metalness: me, roughness: ro, side: T.DoubleSide }, o)); q.userData.noPaint = true; return q; };
    mats = {
      skin: flat(0xffffff, 1, 1, { map: pic('skin', true), bumpMap: data, bumpScale: 0.012, roughnessMap: data, metalnessMap: data, side: T.FrontSide }),
      decal: flat(0xffffff, 0.02, 0.58, { map: pic('marks', true), transparent: true, depthWrite: false, side: T.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      light: flat(0x8b9195, 0.05, 0.5), grey: flat(0x6b727b, 0.05, 0.55), dark: flat(0x1b1d20, 0.2, 0.6), hole: flat(0x050506, 0, 0.95), duct: flat(0xb9bcbc, 0.02, 0.5), bay: flat(0xc9cbc6, 0.03, 0.6), cabin: flat(0x23262a, 0.05, 0.8), frame: flat(0x3c4148, 0.1, 0.5),
      steel: flat(0x9b9c9b, 0.85, 0.35), missile: flat(0xd2d5d4, 0.05, 0.42), yellow: flat(0xc79a22, 0.05, 0.5), brown: flat(0x5e4326, 0.05, 0.55), white: flat(0xd9dcdb, 0.05, 0.42), chrome: flat(0xe8e8e8, 1, 0.12), tire: M.tire, hub: flat(0xc6c9c9, 0.3, 0.42),
      smoke: new T.MeshPhysicalMaterial({ color: 0x15140f, metalness: 0.5, roughness: 0.06, transparent: true, opacity: 0.55, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.4 })
    };
    mats.decal.userData.decal = true; mats.smoke.userData.noPaint = true; return mats;
  }

  K.builders.f16jo = function (s) {
    const { m, core } = K.kit.begin(), ud = m.userData, S = materials(), full = K.full, lod = full ? 0 : 1; core.add(K.at(K.box(0.02, 0.02, 0.02, S.grey), 0, 0, 1)); // out of sight: the first part names the colour of what the game bolts on
    const gear = ud.gear = new T.Group(); m.add(gear);
    const brake = ud.brakeMat = new T.MeshStandardMaterial({ color: 0x3a3d41, metalness: 0.7, roughness: 0.45, emissive: 0xff3a05, emissiveIntensity: 0, side: T.DoubleSide }), lamp = ud.lampMat = new T.MeshBasicMaterial({ color: 0x30343a, fog: false, toneMapped: false }); brake.userData.noPaint = lamp.userData.noPaint = true;
    const mat = (p) => (p.mat === 'glass' ? K.glass : p.mat === 'brake' ? brake : p.mat === 'lamp' ? lamp : S[p.mat]), both = (p) => (p.side === 'b' ? [1, -1] : p.side === 'l' ? [-1] : [1]);
    const mesh = (p, sides, from) => { const q = new T.Mesh(geometry(p, sides, from), mat(p)); if (p.hide) q.userData.fpHide = true; if (p.name === 'mid') q.userData.fpKeep = true; if (p.mat === 'decal') q.renderOrder = 1; return q; };
    // legs: turning on their roots, with the part that steers, the part that slides in the oleo and the wheel
    const R = { main: [0.40, -0.92, 1.30], nose: [0, -0.90, -2.28] }, legs = {}; ud.legs = []; ud.oleoD = 0.352 * 0.42; ud.gearArm = 3.93;
    if (full) [['nose', 1], ['main', 1], ['main', -1]].forEach(([k, sd], i) => {
      const r = R[k], nose = k === 'nose', root = new T.Group(), piv = new T.Group(), steer = new T.Group(), low = new T.Group(), wh = new T.Group(); root.position.set(r[0] * sd, r[1], r[2]); gear.add(root); root.add(piv); piv.add(steer); steer.add(low); low.add(wh);
      const l = legs[k + sd] = { root, piv, steer, low, fold: nose ? 'aft' : 'fwd', nose, x: nose ? 0 : 1.18 * sd, L: s.gearH + r[1] - (nose ? 0.228 : 0.352), r: nose ? 0.228 : 0.352, doors: [], wheels: [wh], phase: nose ? -0.06 : i * 0.01 }; ud.legs.push(l);
    });
    const hinged = {}; ud.keep = [];
    D.parts.forEach((p) => {
      if (p.lod !== lod) return;
      if (p.leg) {
        if (!full) { gear.add(mesh(p, both(p))); return; }
        both(p).forEach((sd) => { const r = R[p.leg], l = legs[p.leg + (p.leg === 'nose' ? 1 : sd)]; if (p.part === 'wheel') { l.wheels[0].position.set((p.hub[0] - r[0]) * sd, p.hub[1] - r[1], p.hub[2] - r[2]); l.wheels[0].add(mesh(p, [sd], p.hub)); } else l[p.part].add(mesh(p, [sd], r)); }); return;
      }
      if (full && p.door) { both(p).forEach((sd) => { const k = p.door + sd; let h = hinged[k]; if (!h) { h = hinged[k] = new T.Group(); h.position.set(p.pivot[0] * sd, p.pivot[1], p.pivot[2]); m.add(h); ud.keep.push(h); legs[p.door + (p.door === 'nose' ? 1 : sd)].doors.push({ o: h, sd: p.sd * sd }); } h.add(mesh(p, [sd], p.pivot)); }); return; }
      if (full && p.kind) {
        both(p).forEach((sd) => { const k = p.name + sd; let h = hinged[k]; if (!h) { h = hinged[k] = new T.Group(); h.position.set(p.pivot[0] * sd, p.pivot[1], p.pivot[2]); m.add(h); const a = new V3(p.axis[0], p.axis[1] * sd, p.axis[2] * sd); K.regSurf(m, { kind: p.kind, max: p.max, pivot: h, axis: a.normalize(), sgn: p.sgn, side: sd }); } h.add(mesh(p, [sd], p.pivot)); }); return;
      }
      (p.where === 'core' ? core : m).add(mesh(p, both(p)));
    });
    K.nozzle(m, 0.60, 0.465, 1.04, 0, 0, 6.42, false, 'f16', 1.1); ud.engines = [[0, 0, 6.94]]; K.flames(m, ud.engines, 0.455, 6.2);
    ud.tipAt = new V3(4.50, 0.10, 2.3); ud.tipAft = new V3(4.62, 0.10, 3.15); ud.flapTips = [[3.42, 0.08, 3.15], [-3.42, 0.08, 3.15]];
    return { m, pylons: [[2.92, 1]], wingY: 0.3 };
  };
})();
