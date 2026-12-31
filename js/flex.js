// Wings that bend. On the ground they stand as modelled; as they take up the weight they rise, more in a hard pull, and they swing after a gust or a
// firm touchdown. The bending is done in the vertex shader of everything that reaches past the wing root (skin, flaps, engines, lamps, shadow),
// by where a point stands on the aircraft, so parts that hang on each other stay together.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp;
  // where the wing leaves the body (x), how far the tip rises for each g (metres), how often it swings (Hz), and the stretch of z over which the tail
  // is left out. The 747 and the B-52 follow figures given by crews (2 to 3 m from the ground to level flight); the others are estimates by size and build
  const TYPES = {
    b747: [3.3, 2.6, 1.1], b52: [2.0, 3.2, 0.9], an225: [4.2, 3.2, 0.75], a380: [3.8, 3.0, 0.85], beluga: [3.2, 2.3, 1.0], a320: [2.0, 0.85, 1.7],
    b2: [6, 0.8, 1.5], tu160: [6.9, 0.9, 1.3], b1: [4.6, 0.8, 1.5], concorde: [3.5, 0.12, 2.6], a10: [1.6, 0.07, 3.6], f14: [2.8, 0.07, 3.4], su27: [1.9, 0.05, 4], su47: [1.9, 0.05, 4],
    su57: [2.2, 0.035, 4.5], j20: [1.8, 0.035, 4.5], f22: [2, 0.03, 5], mig29: [1.6, 0.03, 5], f16: [1.1, 0.032, 5], f16jo: [1.1, 0.032, 5], f35: [1.6, 0.025, 5], typhoon: [1.2, 0.03, 5], rafale: [1.3, 0.03, 5], x29: [1, 0.018, 6]
  };
  const U = { uFxI: { value: new T.Matrix4() }, uFx: { value: new T.Vector4(1, 1, 0, 0) }, uFxZ: { value: new T.Vector2(1e4, 2e4) }, uFxU: { value: new V3(0, 1, 0) }, uFxR: { value: new V3(1, 0, 0) } };
  // flexD: rise and slope at a place on the aircraft; flexP: a vertex of a mesh, moved
  const PARS = `uniform mat4 uFxI; uniform vec4 uFx; uniform vec2 uFxZ; uniform vec3 uFxU; uniform vec3 uFxR;
    vec2 flexD(vec3 a){ float t = clamp((abs(a.x) - uFx.x) * uFx.y, 0.0, 1.1), A = (a.x > 0.0 ? uFx.z : uFx.w) * (1.0 - smoothstep(uFxZ.x, uFxZ.y, a.z)); return A * vec2(t * t * (1.4 - 0.4 * t), sign(a.x) * t * (2.8 - 1.2 * t) * uFx.y); }
    vec3 flexP(vec3 p){ if (uFx.z == 0.0 && uFx.w == 0.0) return p; mat3 M = mat3(modelMatrix); return p + (uFxU * flexD((uFxI * (modelMatrix * vec4(p, 1.0))).xyz).x) * M / dot(M[0], M[0]); }
    vec3 flexN(vec3 n, vec3 p){ if (uFx.z == 0.0 && uFx.w == 0.0) return n; mat3 M = mat3(modelMatrix); vec3 w = M * n; w -= uFxR * flexD((uFxI * (modelMatrix * vec4(p, 1.0))).xyz).y * dot(w, uFxU); return normalize(w * M); }`;
  const put = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = flexN(objectNormal, position);').replace('#include <project_vertex>', 'transformed = flexP(transformed);\n#include <project_vertex>'); };
  const shadow = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); shadow.onBeforeCompile = put; shadow.customProgramCacheKey = () => 'flexdepth';

  function mount(m, spec) {
    const y = TYPES[spec.id], ud = m.userData; if (!y) return; m.updateMatrixWorld(true); const inv = new T.Matrix4().copy(m.matrixWorld).invert(), mm = new T.Matrix4(), v = new V3(), off = new Set([ud.cockpit, ud.fp].concat(ud.flames || []).filter(Boolean)), done = new Map(), keep = [ud.brakeMat, ud.abMat, ud.lampMat];
    let half = 0, wingAft = -1e3; const list = [], tail = [];
    (function walk(o) {
      if (off.has(o)) return; if (o.isMesh && o.geometry.attributes.position && !o.material.isShaderMaterial) { let far = 0; const P = o.geometry.attributes.position, n = P.count; mm.multiplyMatrices(inv, o.matrixWorld);
        for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mm); const x = Math.abs(v.x); if (x > far) far = x; if (x > half) half = x; if (x > spec.span * 0.3 && v.z > wingAft && !(v.z > spec.length * 0.33 && spec.span > 40)) wingAft = v.z; if (v.z > 0 && x > y[0]) tail.push(x, v.z); } if (far > y[0] + 0.05) list.push(o); }
      o.children.forEach(walk);
    })(m);
    half = Math.min(half, spec.span * 0.52);
    // the tailplane: whatever stands past the root behind the wing. It keeps its shape
    let z1 = 1e4; for (let i = 0; i < tail.length; i += 2) if (tail[i + 1] > wingAft + 0.05 && tail[i + 1] < z1) z1 = tail[i + 1];
    ud.flex = { r0: y[0], k: 1 / (half - y[0]), a: y[1], w: y[2] * 6.2832, z0: wingAft, z1: Math.min(wingAft + Math.max(0.5, spec.length * 0.03), 1e4), y: [0, 0], v: [0, 0], half, n: list.length };
    list.forEach((o) => {
      let q = o.material; if (keep.indexOf(q) < 0) { q = done.get(o.material); if (!q) { q = o.material.clone(); q.onBeforeCompile = o.material.onBeforeCompile; q.customProgramCacheKey = o.material.customProgramCacheKey; q.userData = o.material.userData; done.set(o.material, q); } }
      if (!q.userData.flex || q !== o.material) { if (!done.has(q)) { done.set(q, q); const before = q.onBeforeCompile, key = q.customProgramCacheKey(); q.onBeforeCompile = function (sh, r) { if (before) before.call(this, sh, r); put(sh); }; q.customProgramCacheKey = () => key + '|flex'; q.needsUpdate = true; } }
      o.material = q; if (o.castShadow) o.customDepthMaterial = shadow;
    });
  }

  let cur = null;
  const X = { TYPES, PARS, U, mount,
    rest() { cur = null; U.uFx.value.z = U.uFx.value.w = 0; },
    // how far the skin at (x, z) has risen
    at(x, z) { if (!cur) return 0; const F = cur, t = clamp((Math.abs(x) - F.r0) * F.k, 0, 1.1); return (x > 0 ? F.y[0] : F.y[1]) * t * t * (1.4 - 0.4 * t) * (1 - G.smoothstep(F.z0, F.z1, z)); },
    // once a frame, when the model stands where it will be drawn. bump: sink rate of a touchdown; rough: shaking of the airframe
    sync(m, f, dt, bump, rough) {
      const F = m.userData.flex; if (!F) { X.rest(); return; } cur = F; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, lf = clamp(f.nz || 0, -3, 9), base = F.a * (lf < 1 ? lf : 1 + (lf - 1) * 0.55), roll = f.ctl && !f.onGround ? clamp(f.ctl.roll, -1, 1) * F.a * 0.1 : 0;
      const shake = F.a * ((rough || 0) * 0.35 + (f.onGround ? clamp(f.V / 70, 0, 1) * (f.surface === 'paved' ? 0.07 : 0.35) : 0.03)) * F.w * 3;
      for (let i = 0; i < 2; i++) { const tgt = base + (i ? -roll : roll); if (bump) F.v[i] -= bump * 0.9 * Math.min(1, F.a);
        if (!F.live) { F.y[i] = tgt; F.v[i] = 0; } // a flight that starts in the air starts with its wings loaded
        for (let j = 0; j < n; j++) { F.v[i] += ((tgt - F.y[i]) * F.w * F.w - 2 * 0.16 * F.w * F.v[i]) * h + (Math.random() - 0.5) * shake * Math.sqrt(h); F.y[i] = clamp(F.y[i] + F.v[i] * h, -F.a * 1.6, F.a * 4.5); } }
      if (dt) F.live = true; m.updateMatrixWorld(); const e = m.matrixWorld; U.uFxI.value.copy(e).invert(); U.uFxU.value.setFromMatrixColumn(e, 1); U.uFxR.value.setFromMatrixColumn(e, 0); U.uFx.value.set(F.r0, F.k, F.y[0], F.y[1]); U.uFxZ.value.set(F.z0, F.z1);
    },
    // a point in the world that hangs on the aircraft
    move(v) { if (!cur) return v; _p.copy(v).applyMatrix4(U.uFxI.value); return v.addScaledVector(U.uFxU.value, X.at(_p.x, _p.z)); }
  };
  const _p = new V3(); G.Flex = X;
})();
