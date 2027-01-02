// Helicopters modelled in Blender (tools/heli): loading a model, its surfaces, the turning rotors and what the pilot sees of them.
// How they fly is in heliflight.js, their weapons in heliarms.js.
(function () {
  'use strict';
  const T = THREE, K = G.AF, V3 = T.Vector3, clamp = G.clamp, smooth = G.smoothstep, VER = 1, all = {}, RAD = Math.PI / 180;
  const Y = new V3(0, 1, 0), X = new V3(1, 0, 0), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _v = new V3();

  // ---------- fetching: geometry, a picture of the paint, and a picture of shade, gloss, metal and height
  const pic = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i.decode ? i.decode().then(() => i, () => i) : i); i.onerror = no; i.src = u + '?v=' + VER; });
  function need(id) {
    const e = all[id] || (all[id] = {}); if (e.wait) return e.wait; const u = 'img/heli/' + id;
    const bin = fetch(u + '.bin?v=' + VER).then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
    return (e.wait = Promise.all([bin, pic(u + '.webp'), pic(u + '-data.webp')]).then((r) => {
      const n = new Uint32Array(r[0], 0, 1)[0], D = JSON.parse(new TextDecoder().decode(new Uint8Array(r[0], 4, n)));
      e.parts = D.parts.map((p) => geometry(r[0], 4 + n, D.r, p)); e.D = D; e.skin = skinMat(D, texture(r[1], true), texture(r[2], false)); return true;
    }).catch((err) => { console.warn('No helicopter model for ' + id, err); setTimeout(() => { e.wait = null; }, 15000); return false; }));
  }
  const texture = (img, srgb) => { const t = new T.Texture(img); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  function geometry(buf, off, R, p) {
    const n = p.n, arr = (o, C, c) => new C(buf, off + o, c), P = arr(p.p, Int16Array, n * 3), A = arr(p.a, Int8Array, n * 3), g = new T.BufferGeometry(), f = new Float32Array(n * 3), m = new Float32Array(n * 3), k = R / 32767;
    for (let i = 0; i < n * 3; i++) { f[i] = P[i] * k; m[i] = A[i] / 127; }
    g.setAttribute('position', new T.BufferAttribute(f, 3)); g.setAttribute('normal', new T.BufferAttribute(m, 3));
    if (p.u != null) { const U = arr(p.u, Uint16Array, n * 2), u = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) u[i] = U[i] / 65535; g.setAttribute('uv', new T.BufferAttribute(u, 2)); }
    if (p.k != null) { const C = arr(p.k, Uint8Array, n * 4), c = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { const q = C[i * 4 + j] / 255; c[i * 3 + j] = q * q; } s[i] = C[i * 4 + 3] / 255; } g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('sheen', new T.BufferAttribute(s, 1)); }
    g.setIndex(new T.BufferAttribute(arr(p.x, p.big ? Uint32Array : Uint16Array, p.i), 1)); g.computeBoundingSphere(); return { g, group: p.g, m: p.m };
  }

  // ---------- surfaces. The picture of the sky is dark below the horizon, so bellies get the light that the ground throws back (as in skin.js)
  const GROUND = (ao) => `#include <aomap_fragment>
    #if NUM_DIR_LIGHTS > 0
      { vec3 kU = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), kR = reflect(-normalize(vViewPosition), normal), kL = vec3(0.46, 0.43, 0.37) * directionalLights[0].color * max(0.0, dot(directionalLights[0].direction, kU));
        reflectedLight.indirectDiffuse += kL * (0.5 - 0.5 * dot(normal, kU)) * BRDF_Lambert(material.diffuseColor) * ${ao}; reflectedLight.indirectSpecular += kL * RECIPROCAL_PI * smoothstep(0.15, -0.35, dot(kR, kU)) * material.specularColor * ${ao}; }
    #endif`;
  function skinMat(D, map, data) {
    const m = new T.MeshStandardMaterial({ map, alphaTest: 0.5, side: T.DoubleSide, aoMap: data, roughnessMap: data, metalnessMap: data, roughness: 1, metalness: 1, bumpMap: data, bumpScale: 2.2, envMapIntensity: 1 });
    m.userData.noPaint = true; m.onBeforeCompile = (sh) => { // height is in the fourth channel; the inside of the shell is a dark lining
      sh.fragmentShader = sh.fragmentShader.replace('#include <bumpmap_pars_fragment>', T.ShaderChunk.bumpmap_pars_fragment.replace(/\)\.x/g, ').a')).replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.030, 0.031, 0.033);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (!gl_FrontFacing) roughnessFactor = 0.9;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (!gl_FrontFacing) metalnessFactor = 0.0;').replace('#include <aomap_fragment>', GROUND('(gl_FrontFacing ? texture2D(aoMap, vAoMapUv).r : 0.15)'));
    }; m.customProgramCacheKey = () => 'heliskin'; return m;
  }
  const sheen = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sheen; varying float vSh;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSh = sheen;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSh;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = 0.75 - 0.45 * vSh;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = smoothstep(0.7, 0.8, vSh) * 0.9;').replace('#include <aomap_fragment>', GROUND('0.8'));
  };
  let part = null, glass = null;
  const partMat = () => { if (!part) { part = new T.MeshStandardMaterial({ vertexColors: true }); part.userData.noPaint = true; part.onBeforeCompile = sheen; part.customProgramCacheKey = () => 'helipart'; } return part; };
  const glassMat = () => { if (!glass) { glass = new T.MeshStandardMaterial({ color: 0x10161a, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.34, envMapIntensity: 1.9, depthWrite: false, side: T.DoubleSide }); glass.userData.noPaint = true; } return glass; };

  // ---------- rotors. Turning slowly, the blades are seen; at speed the eye (and a camera) only sees the arc each blade sweeps while the picture is taken:
  // a faint band, its density worked out from the width of the blade, lying where the blade is at that moment
  const discVS = `#include <common>
    #include <logdepthbuf_pars_vertex>
    uniform float uCone; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){ vec3 p = position; p.y += uCone * length(p.xz); vP = p; vN = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0)); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w;
      #include <logdepthbuf_vertex>
    }`, discFS = `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform vec4 uB; uniform vec3 uS; uniform vec3 uCol; uniform vec3 uTip; uniform vec3 cSun; uniform vec3 cSky; uniform vec3 sunD; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vW;
    void main(){
      #include <logdepthbuf_fragment>
      float r = length(vP.xz), R = uB.x; if (r > R || r < uB.y) discard; // uB: tip, root, chord, blades; uS: azimuth, smear (radians), strength
      float k = uB.w / 6.2831853, c = uB.z / r * k, s = min(uS.y * k, 1.0), a = fract((atan(-vP.z, vP.x) - uS.x) * k + c * 0.5), cov;
      if (s + c >= 1.0) cov = c; else { float q = a > 0.5 + s * 0.5 * sign(uS.y) ? a - 1.0 : a; q = a; cov = min(1.0, c / max(s, 1e-4)) * smoothstep(0.0, c, q) * (1.0 - smoothstep(s, s + c, q)); }
      cov = min(cov * uS.z, 0.92) * smoothstep(uB.y, uB.y * 1.15, r) * (1.0 - smoothstep(R * 0.993, R, r));
      vec3 v = normalize(-vW); float f = sign(dot(v, vN)), gr = 1.0 + 1.6 * (1.0 - abs(dot(v, vN))); // seen edge on, the eye looks through more of it
      vec3 col = mix(uCol, uTip, smoothstep(R * 0.945, R * 0.955, r) * step(0.0, uTip.x)); col *= cSun * (0.25 + 0.75 * max(0.0, f * dot(sunD, vN))) + cSky;
      float al = 1.0 - pow(1.0 - cov, min(gr, 2.2)); if (al < 0.003) discard; gl_FragColor = vec4(col, al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const ring = {}, SUNU = { cSun: { value: new V3() }, cSky: { value: new V3() }, sunD: { value: new V3() } };
  function disc(r) {
    const key = r.R + '|' + r.R0, g = ring[key] || (ring[key] = (() => { const q = new T.RingGeometry(r.R0, r.R * 1.01, 64, 4); q.rotateX(-Math.PI / 2); return q; })());
    const c = r.col || [0.032, 0.034, 0.036], tip = r.kind === 'main' ? [0.3, 0.24, 0.05] : r.kind === 'fan' ? [-1, 0, 0] : [0.32, 0.28, 0.2];
    const o = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: discVS, fragmentShader: discFS, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uB: { value: new T.Vector4(r.R, r.R0, r.chord, r.n) }, uS: { value: new V3() }, uCone: { value: 0 }, uCol: { value: new V3(c[0], c[1], c[2]) }, uTip: { value: new V3(tip[0], tip[1], tip[2]) }, cSun: SUNU.cSun, cSky: SUNU.cSky, sunD: SUNU.sunD } }));
    o.renderOrder = 5; o.castShadow = o.receiveShadow = false; o.userData.noCast = true; o.raycast = () => {}; return o;
  }
  // the blades themselves: they bend up under load, and are left out of the picture (not out of the shadow) once the band takes over
  function bladeMat(u) {
    const m = new T.MeshStandardMaterial({ vertexColors: true }); m.userData.noPaint = true;
    const bend = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uBend; varying float vRr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRr = length(position.xz); transformed.y += vRr * uBend.x + vRr * vRr * uBend.y;'); };
    m.onBeforeCompile = (sh) => { sheen(sh); bend(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHide; varying float vRr;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vRr > uHide) discard;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.3, 0.6, 0.1))), 0.7);\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => 'heliblade'; const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.onBeforeCompile = bend; d.customProgramCacheKey = () => 'heliblade-d'; return [m, d];
  }

  // ---------- putting one together
  function fill(m, spec, opt) {
    const e = all[spec.id], D = e.D, ud = m.userData, H = ud.heli, grp = {}; H.ready = true; H.D = D; H.points = D.points;
    const G0 = (n) => grp[n] || (grp[n] = (() => { const o = new T.Group(); (n === 'crew' || (n === 'body' && !spec.heli.see) ? ud.core : m).add(o); return o; })());
    D.rotors.forEach((r) => {
      const at = new T.Group(), tilt = new T.Group(), spin = new T.Group(), u = { uBend: { value: new T.Vector2() }, uHide: { value: 99 } }; at.position.set(r.at[0], r.at[1], r.at[2]); at.quaternion.setFromUnitVectors(Y, _v.set(r.axis[0], r.axis[1], r.axis[2]).normalize());
      m.add(at); at.add(tilt); tilt.add(spin); const q = disc(r); tilt.add(q); grp[r.group] = spin; H.rotors.push({ r, tilt, spin, disc: q, u, a: (r.phase || 0), mats: bladeMat(u) });
    });
    Object.keys(D.pivots).forEach((k) => { G0(k).position.set(D.pivots[k][0], D.pivots[k][1], D.pivots[k][2]); });
    e.parts.forEach((p) => {
      const rot = H.rotors.find((q) => q.r.group === p.group), o = new T.Mesh(p.g, p.m === 'skin' ? e.skin : p.m === 'glass' ? glassMat() : rot ? rot.mats[0] : partMat()); if (rot) { o.customDepthMaterial = rot.mats[1]; o.frustumCulled = false; }
      o.castShadow = p.m !== 'glass'; o.receiveShadow = p.m !== 'glass'; if (p.m === 'glass') { o.renderOrder = 3; H.glass = o; } G0(p.group).add(o);
    });
    H.gun = grp.gun; H.stab = grp.stab; H.gear = grp.gear; if (D.fold) ud.gear = grp.gear; ud.driver = null;
    ud.engines = D.points.exhaust.slice(); ud.jets = { L: D.points.exhaust.map((q) => ({ x: q[0], y: q[1], z: q[2], r: 0.3, n: 1 })), fan: true };
    if (!opt.noCockpit) K.outside(m, spec); // stub wings and engine pods seen from the seat
    if (!opt.parked) { if (!opt.noCockpit || opt.detail) G.Lights.mount(m, spec); } pose(m, REST, 0);
  }
  const REST = { rpm: 0, pitch: 0, roll: 0, yaw: 0, gear: 1, V: 0, throttle: 0, onGround: true };
  function build(spec, opt) {
    const m = new T.Group(), ud = m.userData; opt = opt || {};
    Object.assign(ud, { heli: { rotors: [], spec, ready: false, gunA: [0, 0] }, tips: [], flames: [], engines: [[0, 1, 1]], surf: [], core: new T.Group(), baseColor: new T.Color(0x2a2d30), tipAt: new V3(1.5, 0, 0) }); m.add(ud.core);
    if (!opt.noCockpit) { K.glass = K.glass || glassMat(); K.addCockpit(m, spec); const fx = ud.cockpit; if (fx) fx.userData.heli = true; }
    if (all[spec.id] && all[spec.id].D) fill(m, spec, opt);
    else { ud.plain = true; need(spec.id).then((ok) => { if (ok && !ud.heli.ready) { fill(m, spec, opt); ud.plain = false; } }); }
    return m;
  }

  // ---------- once a frame: everything that moves
  const A0 = { dy: 0, dip: 0 };
  function pose(m, st, dt) {
    const H = m.userData.heli, S = G.Sky, rpm = st.rpm || 0, l = S && S.light || [1, 1, 1], a = S && S.amb || [1, 1, 1]; if (!H.ready) return A0;
    SUNU.cSun.value.set(2.6 * l[0], 2.45 * l[1], 2.25 * l[2]); SUNU.cSky.value.set(0.75 * a[0], 0.85 * a[1], 1.0 * a[2]); if (G.SUN) SUNU.sunD.value.copy(G.SUN);
    H.rotors.forEach((q) => {
      const r = q.r, main = r.kind === 'main', w = r.rpm * Math.PI / 30 * rpm * (r.kind === 'prop' ? 1 : 1), sm = w * (main ? 0.0062 : 0.011), n = r.n; q.a = (q.a + r.dir * w * dt) % (Math.PI * 2); q.spin.rotation.y = q.a;
      // a rotor at rest hangs a little; turning, it is drawn straight and then up into a shallow cone
      const lift = main ? (st.onGround ? 0.008 : 0.03 + 0.014 * clamp((st.nz || 1) - 1, -1, 1.5)) * rpm * rpm : 0, hang = main ? -0.0042 * (1 - rpm) * (1 - rpm) * (r.R / 7) : 0; q.u.uBend.value.set(lift, hang); q.disc.material.uniforms.uCone.value = lift;
      const blur = sm > 0.055; q.u.uHide.value = blur ? r.R0 : 99; q.disc.visible = blur && !H.noDisc;
      if (blur) q.disc.material.uniforms.uS.value.set(r.dir > 0 ? q.a - sm : q.a, sm, main ? 1.15 : 0.8);
      if (main) { const c = 0.055 * Math.min(1, rpm * 1.2); q.tilt.rotation.x += (st.pitch * c - q.tilt.rotation.x) * Math.min(1, dt * 7); q.tilt.rotation.z += (-st.roll * c - q.tilt.rotation.z) * Math.min(1, dt * 7); }
    });
    if (H.stab) H.stab.rotation.x = -0.5 * (1 - smooth(12, 34, st.V)) * (st.onGround ? 0.3 : 1); // the tailplane stands steep in the downwash and comes level with speed
    if (H.gun) { H.gun.rotation.order = 'YXZ'; H.gun.rotation.y = H.gunA[0]; H.gun.rotation.x = H.gunA[1]; }
    if (H.D.fold) { const g = st.gear; H.gear.visible = g > 0.03; H.gear.position.y = (1 - g) * 0.75; H.gear.scale.y = 0.25 + 0.75 * g; }
    const P = m.userData.cp;
    if (P && m.userData.cockpit && m.userData.cockpit.visible) { if (P.stick) { P.stick.rotation.x = st.pitch * 0.13; P.stick.rotation.z = -st.roll * 0.13; } if (P.stick2) P.stick2.rotation.copy(P.stick.rotation); if (P.real) P.real.update(dt, st); if (P.co) P.co.update(dt, st, P);
      if (P.coll) { const a = (st.throttle - 0.4) * P.collK, c = Math.cos(a), s = Math.sin(a), g = P.collG, p = P.coll[0].position; P.coll.forEach((o) => { o.rotation.x = a; }); P.thr.position.set(p.x + g[0], p.y + g[1] * c - g[2] * s, p.z + g[1] * s + g[2] * c); P.thr.rotation.x = a; } // the lever beside the seat comes up with the power
      else if (P.thr) P.thr.position.z = P.thrZ - st.throttle * P.thrRange; if (P.arms) K.poseArms(P.arms, m.userData.cockpit); }
    return A0;
  }
  G.Heli = { build, pose, need, all, has: (id) => { const s = G.aircraftById(id); return !!(s && s.heli); }, ready: (id) => !!(all[id] && all[id].D), RAD };
})();
