// The other pilot on a flight deck: a real figure from js/people.js (airline uniform, or a flight suit in the bombers) sitting in the right-hand
// seat. They breathe, scan the instruments and look out; every minute or so they reach over and press or turn something; and they work the gear
// and flap levers when you call for them.
//
//   const co = K.copilot({ civ, x, cx, dark, rubber, strap, trim, levers })   co.group goes into the cockpit, co.update(dt, st, P) every frame it is seen
(function () {
  'use strict';
  const T = THREE, K = G.AF, V3 = T.Vector3, clamp = G.clamp, ss = G.smoothstep, PI = Math.PI, A0 = 0.49, rnd = (a, b) => a + Math.random() * (b - a);
  // seated upright with the feet forward by the pedals
  G.PERSON_ACTS.copilot = (t) => { const o = { y: 0.52 + LEAN[2], hips: [-0.13, 0, 0], spine: [0.07 + LEAN[0], LEAN[1] * 0.5, 0], chest: [0.05 + LEAN[0] * 0.3, LEAN[1] * 0.5, 0], thighL: [-1.4, 0.12, 0.05], thighR: [-1.4, -0.12, -0.05], shinL: [0.9, 0, 0], shinR: [0.9, 0, 0], footL: [0.1, 0, 0], footR: [0.1, 0, 0] }; ['L', 'R'].forEach((s, i) => { const q = i ? -1 : 1; o['arm' + s] = [-0.5, 0, -q * (A0 - 0.1)]; o['fore' + s] = [-0.8, 0.2 * q, 0]; o['hand' + s] = [0.1, -1.3 * q, 0]; }); return o; };
  const LEAN = [0, 0, 0]; // forward, round to the side, up off the seat

  // the person's own materials, lit by the cabin instead of the outside world
  const MATS = new Map();
  function cabin(m, kind, tint) { // tint: what the cloth is dyed with, for the orange suits in the capsule
    const k = m.uuid + kind + (tint || ''); if (MATS.has(k)) return MATS.get(k); const c = m.clone(); c.defines = Object.assign({}, m.defines); delete c.defines.P_PULL; delete c.defines.P_SKIN; if (tint) c.color.multiply(new T.Color().setRGB(tint[0], tint[1], tint[2])); c.envMapIntensity = 0.6; c.userData = { fab: { cloth: 'cloth', skin: 'skin', head: 'skin' }[kind] }; G.cabinLight(c);
    const lit = c.onBeforeCompile, key = c.customProgramCacheKey(), skin = kind === 'skin' || kind === 'head', pull = kind === 'cloth';
    c.onBeforeCompile = (sh) => { lit(sh); // cloth lies over the skin just under it, and thin skin lets warm light through at its edges
      if (pull) sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.012, 0.0)); gl_Position.z = q.z / q.w * gl_Position.w; }');
      if (skin) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{ float f = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight *= mix(vec3(1.0), vec3(1.12, 0.97, 0.92), f * 0.7); }\n#include <opaque_fragment>'); };
    c.customProgramCacheKey = () => key + (skin ? '|s' : pull ? '|c' : ''); MATS.set(k, c); return c;
  }

  K.cabinMat = cabin;

  // ribbons laid on the clothes (shoulder straps, tie, the front of the shirt), each point moving with the piece of cloth under it
  // list: [{ at: k => [x, y, half width], off: metres above the cloth }]
  function ribbons(cloth, list, mat) {
    const g = cloth.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = [], nor = [], uv = [], bi = [], bw = [], idx = [], N = 17, M = 4;
    list.forEach((r) => { const path = []; for (let i = 0; i < N; i++) path.push(r.at(i / (N - 1)));
      let zs = path.map((q) => { let z = -1; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) - q[0]) < 0.035 && Math.abs(p.getY(i) - q[1]) < 0.03) z = Math.max(z, p.getZ(i)); return z; }); zs = zs.map((z, i) => (z < -0.5 ? zs[i - 1] || 0.1 : z)); zs = zs.map((z, i) => Math.max(z, ((zs[i - 1] || z) + (zs[i + 1] || z)) / 2) + r.off);
      const base = pos.length / 3; path.forEach((q, i) => { let v = 0, bd = 1e9; for (let c = 0; c < p.count; c++) { const d = Math.hypot(p.getX(c) - q[0], p.getY(c) - q[1], p.getZ(c) - zs[i]); if (d < bd) { bd = d; v = c; } }
        const a = path[Math.max(i - 1, 0)], b = path[Math.min(i + 1, N - 1)], dz = (zs[Math.min(i + 1, N - 1)] - zs[Math.max(i - 1, 0)]) / ((b[1] - a[1]) || 1), l = Math.hypot(1, dz);
        for (let e = 0; e <= M; e++) { const u = e / M * 2 - 1; pos.push(q[0] + u * q[2], q[1], zs[i] - u * u * (r.round || 0.002)); const nx = u * 0.35, nl = Math.hypot(nx, 1); nor.push(nx / nl, -dz / l / nl, 1 / l / nl); uv.push(u * q[2] * 9, q[1] * 9); for (let k = 0; k < 4; k++) { bi.push(si.getComponent(v, k)); bw.push(sw.getComponent(v, k)); } if (i && e) { const t = base + i * (M + 1) + e, s = t - M - 1, up = b[1] > a[1]; if (up) idx.push(s - 1, s, t - 1, s, t, t - 1); else idx.push(s - 1, t - 1, s, s, t - 1, t); } } }); });
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); o.setAttribute('skinIndex', new T.Uint16BufferAttribute(bi, 4)); o.setAttribute('skinWeight', new T.Float32BufferAttribute(bw, 4)); o.setIndex(idx); return new T.SkinnedMesh(o, mat);
  }

  K.copilot = function (o) {
    const p = G.Person(o.civ ? 'crew' : 'aircrew'), root = p.root, group = new T.Group(), b = p.bones, inner = o.x > 0 ? 1 : -1, IN = inner > 0 ? 'L' : 'R', OUT = inner > 0 ? 'R' : 'L';
    // The figure moves on its own, away from the scene, and only its finished pose is shown here. Its joints are then small numbers next to the
    // seat rather than kilometres from the middle of the world, where they would tremble.
    const shown = [], solid = []; let cloth = null;
    root.traverse((m) => { if (m.isSkinnedMesh) shown.push(m); }); shown.forEach((m) => { const kind = m.material.alphaTest || m.material.transparent ? 'hair' : /head/.test(D(m)) ? 'head' : m === p.body ? 'cloth' : m.material.defines && 'P_SKIN' in m.material.defines ? 'skin' : 'shoes'; const c = new T.SkinnedMesh(m.geometry, cabin(m.material, kind, kind === 'cloth' ? o.tint : null)); c.bindMode = 'detached'; c.bind(m.skeleton, new T.Matrix4()); c.boundingSphere = new T.Sphere(kind === 'hair' || kind === 'head' ? new V3(0, 1.22, 0.05) : new V3(0, 0.75, 0.2), kind === 'hair' || kind === 'head' ? 0.35 : 0.95); if (m.morphTargetInfluences) c.morphTargetInfluences = m.morphTargetInfluences, c.morphTargetDictionary = m.morphTargetDictionary; c.userData.order = m.renderOrder; group.add(c); if (m === p.body) cloth = c; });
    function D(m) { return m === p.face[0] ? 'head' : ''; }
    const eyes = p.eyes.map((e) => { const c = new T.Mesh(e.geometry, cabin(e.material, 'eyes')); c.matrixAutoUpdate = false; group.add(c); return c; });
    { const lay = (list, mat) => { const s = ribbons(cloth, list, cabin(mat, 'cloth')); s.bindMode = 'detached'; s.bind(p.body.skeleton, new T.Matrix4()); s.boundingSphere = cloth.boundingSphere; group.add(s); };
      lay([-1, 1].map((sd) => ({ off: 0.012, at: (k) => [sd * (0.022 + 0.066 * ss(0, 0.6, k)), 1.08 + 0.42 * k, 0.021] })), o.strap);
      if (o.civ) { const top = p.bones.neck && 1.492; lay([{ off: 0.001, round: 0.006, at: (k) => [0, 1.03 + (top - 1.03) * k, 0.052 - 0.022 * k] }], o.shirt); lay([{ off: 0.006, round: 0.005, at: (k) => [0, 1.05 + (top + 0.004 - 1.05) * k, [0.004, 0.036, 0.034, 0.030, 0.025, 0.020, 0.013, 0.019, 0.017][Math.round(k * 8)]] }], o.tie); } }
    // headset
    const hs = new T.Group(); hs.matrixAutoUpdate = false; group.add(hs); { const add = (m, x, y, z) => { m.position.set(x, y, z); hs.add(m); return m; }, band = add(new T.Mesh(new T.TorusGeometry(0.1, 0.0055, 10, 40, PI), o.dark), 0, 0.005, -0.012); band.scale.set(0.92, 1.27, 2.2);
      [-1, 1].forEach((s) => { const c = add(new T.Mesh(new T.CylinderGeometry(0.029, 0.034, 0.024, 28), o.dark), s * 0.097, -0.002, -0.012); c.rotation.z = -s * PI / 2; c.scale.set(1.15, 1, 0.9); const r = add(new T.Mesh(new T.TorusGeometry(0.0265, 0.0095, 12, 28), o.rubber), s * 0.084, -0.002, -0.012); r.rotation.y = PI / 2; r.scale.set(0.9, 1.15, 1); add(new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.004, 20), o.trim), s * 0.1105, -0.002, -0.012).rotation.z = PI / 2; });
      const bm = new T.CatmullRomCurve3([[0.1, -0.012, -0.004], [0.094, -0.045, 0.04], [0.066, -0.072, 0.088], [0.03, -0.079, 0.108]].map((q) => new V3(-inner * q[0], q[1], q[2]))); add(new T.Mesh(new T.TubeGeometry(bm, 24, 0.0021, 8), o.dark), 0, 0, 0); const mc = add(new T.Mesh(new T.CapsuleGeometry(0.0062, 0.009, 6, 14), o.rubber), -inner * 0.024, -0.079, 0.11); mc.rotation.z = PI / 2; }

    // where the seat is: the eyes come level with yours
    const look = [0, 0], F = { [IN]: 0.3, [OUT]: 0.3 }, v = new V3(), w = new V3(), q = new V3(), tip = new V3();
    const fingers = () => { ['L', 'R'].forEach((s) => { const sd = s === 'L' ? 1 : -1, f = F[s]; b['fing' + s].rotation.set(0, 0, -sd * f * 0.8); b['tip' + s].rotation.set(0, 0, -sd * f); b['thumb' + s].rotation.set(0, 0, -sd * f * 0.3); }); root.updateMatrixWorld(true); };
    const run = (dt, snap) => { p.update(dt, { act: 'copilot', look, talk: S.talk > 0, smile: S.talk > 0 ? 0.45 : 0.06, snap }); fingers(); };
    const S = { talk: 0, next: rnd(14, 40), gaze: 0, job: null, gear: null, flap: null, queue: [] };
    LEAN[0] = LEAN[1] = LEAN[2] = 0; for (let i = 0; i < 30; i++) run(0.05, true); eyes.forEach((e, i) => { w.setFromMatrixPosition(p.eyes[i].matrixWorld); v.addScaledVector(w, 0.5); });
    const y0 = -0.035 - v.y, z0 = 0.0 + v.z; group.position.set(o.x, y0, z0); group.rotation.y = PI;
    const local = (a, out) => out.set(o.x - a.x, a.y - y0, z0 - a.z), shY = { L: p.rest.L.y, R: p.rest.R.y };
    // feet by the pedals, hands on the thighs
    [-1, 1].forEach((s) => p.foot(s, local(q.set(o.x + s * -0.13, -0.955, -0.52), w)));
    const lap = (s, out) => { const sd = s === 'L' ? 1 : -1; w.setFromMatrixPosition(b['shin' + s].matrixWorld); return out.setFromMatrixPosition(b['thigh' + s].matrixWorld).lerp(w, 0.66).add(q.set(-sd * 0.012, 0.098, 0)); };
    run(0.05, true); const rest = { L: lap('L', new V3()), R: lap('R', new V3()) }; p.hand(1, rest.L); p.hand(-1, rest.R); run(0.05, true);
    const tipAt = (s, out) => out.copy(b['tip' + s].position).multiplyScalar(0.8).applyMatrix4(b['tip' + s].matrixWorld);

    // things to reach for: in the cockpit's own coordinates; n is the way a press goes
    const cx = o.cx, k = inner, py = o.ped || 0, JOBS = [ // o.ped: how much lower the pedestal stands than the plain one
      { at: () => [cx + k * rnd(0.2, 0.31), o.top, rnd(-0.16, 0.02)], n: [0, 1, 0], up: 1, times: [1, 3], w: 3 },
      { at: () => (o.keys ? [cx + k * rnd(-0.02, 0.07), -0.452, -0.47] : [cx + k * rnd(0.02, 0.1), -0.476 + py, rnd(-0.42, -0.34)]), n: [0, -1, 0], times: [3, 6], w: 3 },
      { at: () => [cx + k * (Math.random() < 0.5 ? 0.21 : 0.07), -0.344, -0.568], n: [0, 0, -1], times: [0, 0], turn: 1, w: 3 },
      { at: () => [cx + k * rnd(0.12, 0.18), -0.476 + py, rnd(-0.36, -0.32)], n: [0, -1, 0], times: [2, 4], w: 1 },
      { ear: 1, w: 1 }, { chat: 1, w: 1.4 }];
    const LEVER = { gear: { at: () => (o.gear ? [cx + o.gear[0], o.gear[1], o.gear[2]] : [cx + k * 0.215, -0.47, -0.585]), n: [0, 0, -1], grab: 1, w: 0 }, flap: { at: () => [cx + k * o.flapX, -0.38 + py, -0.2], n: [0, -1, 0], grab: 1, w: 0 } };
    const start = (J, tag) => {
      if (J.chat) { S.talk = rnd(1.6, 3.4); S.gaze = S.talk + 0.6; look[0] = inner * 0.95; look[1] = -0.03; return; }
      const j = S.job = { t: 0, J, tag, go: tag ? 0.55 : rnd(0.85, 1.25), n: J.times ? Math.round(rnd(J.times[0], J.times[1])) : 0, to: new V3(), wrist: new V3(), lean: 0, twist: 0, yaw: 0 }; if (J.ear) { tipAt(IN, tip); j.n = 1; j.ear = 1; }
      if (J.ear) j.to.copy(w.set(inner * 0.118, -0.002, 0.0).applyMatrix4(p.head.matrixWorld)); else local(q.fromArray(J.at()), j.to);
      j.dir = J.n ? new V3(-J.n[0], J.n[1], -J.n[2]) : new V3(-inner, 0, 0); j.hold = (J.grab ? 0.45 : J.turn ? rnd(1.2, 2.4) : J.ear ? rnd(0.6, 1.2) : 0.25 + j.n * 0.42);
      w.setFromMatrixPosition(b['arm' + IN].matrixWorld); const d = w.distanceTo(j.to); j.lean = J.up || J.ear ? 0 : clamp((d - 0.62) * 2.6, 0, 0.62); j.shrug = J.up ? 0.085 : 0.02 * (d > 0.66); j.rise = J.up ? 0.045 : 0;
      // find where the wrist has to be for the fingertips to land on it
      const keep = LEAN.slice(); const f0 = F[IN]; LEAN[0] = j.lean; LEAN[1] = -inner * j.lean * 0.8; LEAN[2] = j.rise; F[IN] = J.grab ? 0.9 : 0.22; p.rest[IN].y = shY[IN] + j.shrug; j.wrist.copy(j.to).addScaledVector(q.copy(j.to).sub(w).normalize(), -0.17);
      for (let i = 0; i < 9; i++) { p.hand(inner, j.wrist); run(0, true); tipAt(IN, tip); j.miss = tip.distanceTo(j.to); j.wrist.addScaledVector(q.copy(j.to).sub(tip), 0.8); } LEAN[0] = keep[0]; LEAN[1] = keep[1]; LEAN[2] = keep[2]; F[IN] = f0; p.rest[IN].y = shY[IN]; p.hand(inner, rest[IN]); if (j.miss > 0.06 && !tag) S.job = null;
    };
    const total = JOBS.reduce((a, J) => a + J.w, 0), pick = () => { let r = Math.random() * total; return JOBS.find((J) => (r -= J.w) < 0) || JOBS[0]; };

    const place = () => { eyes.forEach((e, i) => { e.matrix.copy(p.eyes[i].matrixWorld); e.matrixWorldNeedsUpdate = true; }); hs.matrix.copy(p.head.matrixWorld); hs.matrixWorldNeedsUpdate = true; };
    const GAZE = [[0, 0.02, 5], [0, -0.42, 4], [-0.85, -0.02, 2.2], [0.35, -0.1, 1.5], [0.8, -0.35, 1.2], [0.45, -0.6, 1.2]];
    const update = (dt, st, P) => {
      dt = Math.min(dt, 0.1); S.talk -= dt;
      // the levers: they answer your call, and the lever goes with their hand
      const g = st.gearTarget ? 1 : 0, f = st.flapsTarget || 0; if (S.gear === null) { S.gear = P.gearSeen = g; S.flap = P.flapSeen = f; }
      if (g !== S.gear) { S.gear = g; S.queue.push('gear'); } if (Math.abs(f - S.flap) > 0.01) { S.flap = f; S.queue.push('flap'); }
      if (S.queue.length && !(S.job && S.job.tag)) { const n = S.queue[0]; S.queue = S.queue.filter((x) => x !== n); const was = S.job ? S.hand : null; start(LEVER[n], n); if (was && S.job) S.job.from = was.clone(); S.next = rnd(35, 110); }
      S.next -= dt; if (S.next < 0 && !S.job) { S.next = rnd(35, 110); start(o.next || pick()); }
      const j = S.job; let e = 0;
      if (j) {
        j.t += dt; const a = j.go, z = j.hold; e = ss(0, a, j.t) * (1 - ss(a + z, a + z + 1.1, j.t)); const i = clamp((j.t - a) / z, 0, 1);
        v.copy(j.from && j.t < a ? j.from : rest[IN]).lerp(j.wrist, e); v.y += Math.sin(e * PI) * (j.J.up ? 0 : 0.07); v.z += Math.sin(e * PI) * (j.J.up ? 0.1 : 0.0); // clear of the yoke and levers on the way
        const push = j.t > a && i < 1 && j.n ? Math.max(0, Math.sin(i * j.n * 2 * PI)) : 0; v.addScaledVector(j.dir, push * 0.012 - (1 - e) * 0.03 * (e > 0 ? 1 : 0)); S.hand = (S.hand || new V3()).copy(v); p.hand(inner, v);
        LEAN[0] = j.lean * e; LEAN[1] = -inner * LEAN[0] * 0.8; LEAN[2] = j.rise * e; p.rest[IN].y = shY[IN] + j.shrug * e; F[IN] = 0.3 + ((j.J.grab ? 0.9 : 0.22) - 0.3) * e; j.twist = j.J.turn ? Math.sin(i * 9) * 0.35 * e : 0;
        if (j.tag && j.t > a + 0.1) { if (j.tag === 'gear') P.gearSeen = S.gear; else P.flapSeen = S.flap; }
        if (j.t > a + z + 1.1) { S.job = null; p.hand(inner, rest[IN]); LEAN[0] = LEAN[1] = LEAN[2] = 0; F[IN] = 0.3; p.rest[IN].y = shY[IN]; if (Math.random() < 0.25 && !j.tag) S.next = 1.5; }
        else if (!j.ear && j.t < a + z) { q.setFromMatrixPosition(p.head.matrixWorld); w.copy(j.to).sub(q); look[0] = clamp(Math.atan2(w.x, w.z), -1.1, 1.1); look[1] = clamp(Math.atan2(w.y, Math.hypot(w.x, w.z)), -0.6, 0.6); S.gaze = rnd(0.3, 1); }
      }
      if (S.talk > 0) S.gaze = Math.max(S.gaze, 0.2);
      S.gaze -= dt; if (S.gaze < 0) { let r = Math.random() * 15.1; const n = GAZE.find((x) => (r -= x[2]) < 0) || GAZE[0]; look[0] = inner * n[0] + rnd(-0.12, 0.12); look[1] = n[1] + rnd(-0.05, 0.05); S.gaze = rnd(1.6, 6.5); }
      run(dt); if (j && j.twist) { b['hand' + IN].rotation.y += j.twist; root.updateMatrixWorld(true); }
      place(); S.e = e; // S.e: how far through a reach, so that the shadows are redrawn with it
    };
    place(); return { group, update, person: p, S, start: (i) => { S.job = null; start(JOBS[i] || LEVER[i], LEVER[i] ? i : undefined); return S.job ? S.job.miss : 'no reach'; } };
  };
})();
