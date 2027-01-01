// Cities whose buildings are models made in Blender (tools/town): Oravento, and Rashadun after Amman; and the airports of all of them. Near by a house is drawn with every
// window, shutter and railing as geometry, all copies of a model in one go; further off as a few dozen triangles with a picture of it baked in
// Blender, all houses of a 700 m square in one mesh. A house that is hit is lifted out into a mesh of its own, like the other buildings (World._detach).
(function () {
  'use strict';
  const T = THREE, S0 = G.WX.S0, V3 = T.Vector3, CELL = 700;
  // vehicles shrink fast and carry a lot of detail: their full models reach only part of the way
  const REACH = { cars: 0.22, cars2: 0.22, cars3: 0.22, tugs: 0.5, fuel: 0.7, bus: 0.7, stairs: 0.7 };
  // near: how far the full models reach, in metres; most: how many of them are drawn at once, the nearest first (of these only the ones in view); look: how stained the walls are, how bright, and how rough the plaster and concrete
  const SETS = { town: { data: 'TOWNDATA', near: 170, most: 170, look: [0.42, 1, 1] }, levant: { data: 'LEVANTDATA', near: 135, most: 120, look: [0.15, 1.2, 1] }, airport: { data: 'AIRPORTDATA', near: 190, most: 110, look: [0.1, 1, 0.4] } };
  function open(id) {
    const S = SETS[id]; if (S.kits) return S; const D = G[S.data], s = atob(D.bin), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); D.bin = null; S.buf = u.buffer; S.D = D; S.kits = {};
    const blank = (r, g, b) => { const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; }, U = S.U = { uLk: { value: new T.Vector3(...S.look) }, tTown: { value: blank(150, 140, 125) }, tTownM: { value: blank(0, 0, 0) } }; // the pictures for far off
    const pic = (f, key, srgb) => new T.TextureLoader().load('img/' + id + '/' + f + '.webp?v=' + (id === 'airport' ? 2 : 1), (t) => { t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; U[key].value = t; });
    pic('far', 'tTown', true); pic('mask', 'tTownM', false); return S;
  }
  function kit(S, name) {
    if (S.kits[name]) return S.kits[name]; const D = S.D, m = D.models.find((q) => q.name === name), step = m.pos || D.pos, arr = (r, C) => new C(S.buf, r[0], r[1]), metres = (a) => { const n = a.length / 4, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a[i * 4 + k] / step; return o; };
    const hp = arr(m.hi[0], Int16Array), hn = arr(m.hi[1], Int8Array), hc = arr(m.hi[2], Uint8Array).slice();
    for (let i = 0; i < hc.length; i += 4) hc[i + 3] += hp[i + 3] * 4 + hn[i + 3] * 16; // paint, corner of the pane, surface
    const near = new T.BufferGeometry(), b = m.box;
    near.setAttribute('position', new T.BufferAttribute(metres(hp), 3)); near.setAttribute('normal', new T.BufferAttribute(hn, 4, true)); near.setAttribute('kCol', new T.BufferAttribute(hc, 4)); near.setIndex(new T.BufferAttribute(arr(m.hi[3], m.big ? Uint32Array : Uint16Array), 1));
    return (S.kits[name] = { name, reach: REACH[name] || 1, near, far: { p: metres(arr(m.lo[0], Int16Array)), n: arr(m.lo[1], Int8Array), uv: arr(m.lo[2], Uint16Array), ix: arr(m.lo[3], Uint16Array) }, x0: b[0], x1: b[1], z0: b[2], z1: b[3], h: b[4] });
  }

  function material(S, env, near, own) {
    const m = new T.MeshStandardMaterial({ roughness: 0.88, metalness: 0, side: own ? T.DoubleSide : T.FrontSide }), H = G.HU.uHit.value.length;
    const mine = m.userData.own = { uOrg: { value: new V3() }, uMv: { value: own ? 1 : 0 }, uLv: { value: 0 }, uCr: { value: 0 }, uCut: { value: 1e6 }, uWall: { value: new T.Vector4(1, 1, 1, 0) }, uAcc: { value: new V3(1, 1, 1) } };
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, G.HU, G.Photo.U, S.U, mine);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
          #ifdef USE_INSTANCING
          attribute vec4 iWall; attribute vec3 iAcc;
          #elif ${near ? 0 : 1}
          attribute vec4 fWall, fAcc; // colours of the house this corner belongs to; fAcc.a: its full model is on show
          #else
          uniform vec4 uWall; uniform vec3 uAcc;
          #endif
          uniform vec3 uOrg; uniform float uMv; varying vec3 vWp, vWo, vLc, vAcc; varying vec4 vWall; flat varying vec3 vNl;
          ${near ? 'attribute vec4 kCol; varying vec3 vCol; varying vec2 vPane; flat varying float vSurf, vPaint;' : 'attribute vec2 kUv; varying vec2 vKuv;'}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vLc = position; vNl = normal; vec4 kp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
          kp = instanceMatrix * kp; vWall = iWall; vAcc = iAcc;
          #elif ${near ? 0 : 1}
          vWall = fWall; vAcc = fAcc.rgb; if (fAcc.a > 0.5) transformed = vec3(0.0, -400.0, 0.0);
          #else
          vWall = uWall; vAcc = uAcc;
          #endif
          vWp = (modelMatrix * kp).xyz; vWo = uMv > 0.5 ? position + uOrg : vWp;
          ${near ? 'float kc = kCol.a + 0.5; vSurf = floor(kc / 16.0); kc = mod(kc, 16.0); vPane = vec2(mod(floor(kc / 4.0), 2.0), floor(kc / 8.0)); vPaint = floor(mod(kc, 4.0)); vCol = kCol.rgb / 255.0;' : 'vKuv = kUv;'}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vWp, vWo, vLc, vAcc; varying vec4 vWall; flat varying vec3 vNl; ${near ? 'varying vec3 vCol; varying vec2 vPane; flat varying float vSurf, vPaint;' : 'varying vec2 vKuv; uniform sampler2D tTown, tTownM;'}
          uniform vec4 uHit[${H}]; uniform vec4 uHitT[${H}]; uniform int uHitN; uniform float uNow, uLv, uCr, uCut; uniform vec3 uLk; ${G.Photo.PARS}
          vec2 gWb = vec2(0.0); vec3 gWt = vec3(1.0, 0.0, 0.0), gWu = vec3(0.0, 1.0, 0.0), gGlow = vec3(0.0); float gGlass = 0.0, gHot = 0.0, gMetal = 0.0;
          float fhash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
          ${G.ROOM}`)
        .replace('#include <color_fragment>', `
          { float dist = length(vWp - cameraPosition), id = 0.0, glass = 0.0, gut = 0.0, nk = 0.0, dmg = 0.0, hole = 0.0, soot = 0.0, hot = 0.0; vec3 c; vec4 sk = uWx[${S0}];
          vec2 tp = vec2(vLc.x + vLc.z, vLc.y); float tex = fnoise(tp * 0.4);
          for (int i = 0; i < ${H}; i++) { if (i >= uHitN) break; vec3 dv = vWo - uHit[i].xyz; float d = length(dv), R = uHit[i].w, age = uNow - uHitT[i].x, hr = uHitT[i].z; if (uHitT[i].w > 0.5) { if (d > R || d > age * 450.0) continue; float x = d / R * 1.5; dmg = max(dmg, 1.15 - x * 0.72); gut = max(gut, smoothstep(1.02, 0.42, x)); nk = 1.0; continue; } if (d > R * 1.25 || d > age * 340.0) continue;
            dmg = max(dmg, 1.0 - d / R * 0.9); hole = max(hole, 1.0 - d / (hr * (0.7 + 0.55 * tex + 0.25 * fnoise(tp * 1.5)))); vec3 sd = dv; sd.y *= sd.y > 0.0 ? 0.38 : 1.5; soot = max(soot, 1.0 - length(sd) / (hr * 2.7 + 1.0)); hot = max(hot, uHitT[i].y * exp(-age * 0.025) * (1.35 - d / (hr * 1.25))); }
          if (gut > 0.0) { float ph = fhash(floor(tp / vec2(4.2, 3.2)) + floor(vWall.a * 90.0)) * 0.55 + fnoise(tp * 0.07 + vWall.a * 9.0) * 0.45; if (abs(vNl.y) < 0.5) hole = max(hole, step(ph, gut * 0.40) * 0.5); }
          ${own ? 'if (vWo.y > uCut - 16.0 && vWo.y > uCut - fnoise(vec2(floor(tp.x / 3.6) * 0.37, 3.0)) * 11.0 - 3.5 * fnoise(tp * 0.9)) discard; if (uCr > 0.0 && fnoise(floor(tp / vec2(5.0, 3.7)) * 0.63 + 3.0) * 0.7 + 0.3 * tex < uCr) discard;' : ''}
          ${near ? `
          c = vCol * vCol * (0.8 * vCol + 0.2); if (vPaint > 1.5) c *= vAcc; else if (vPaint > 0.5) c *= vWall.rgb * uLk.y;
          bool ash = abs(vSurf - 9.0) < 0.5;
          if (ash) { vec3 n = vNl; vec2 a = vec2(abs(n.y) > 0.5 ? vLc.x : dot(vLc, normalize(vec3(n.z, 0.0, -n.x))), abs(n.y) > 0.5 ? vLc.z : vLc.y) / vec2(0.62, 0.29); float r = floor(a.y); a.x += 0.5 * mod(r, 2.0) + 0.2 * fhash(vec2(r, 3.0)); // courses of cut stone, no two blocks quite alike
            float px = dist * 0.0011, k = 1.0 - smoothstep(0.05, 0.16, px), h = fhash(vec2(floor(a.x), r) + floor(vWall.a * 90.0)); vec2 e = (0.5 - abs(fract(a) - 0.5)) * vec2(0.62, 0.29); float j = 1.0 - smoothstep(0.005, 0.012 + px, min(e.x, e.y));
            c *= mix(vec3(1.0), mix(vec3(0.86, 0.85, 0.83), vec3(1.07, 1.05, 1.0), h), k) * (1.0 - 0.34 * j * k * min(1.0, 0.012 / (px + 0.004))); }
          bool hall = abs(vSurf - 10.0) < 0.5; if (hall || (vSurf > 6.5 && vSurf < 7.5)) { glass = 1.0; id = hall ? vCol.r : fract(vCol.r + vWall.a); }
          else if (uPh > 0.0 && (vSurf < 6.5 || ash)) { // the photographs the rest of the game is made of
            float k = uPh * smoothstep(420.0, 200.0, dist); vec3 n = vNl; bool roof = n.y > 0.2; vec3 t = abs(n.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)); vec2 q = abs(n.y) > 0.96 ? vLc.xz : vec2(dot(vLc, t), vLc.y / sqrt(1.0 - n.y * n.y)); q += vWall.a * 7.0;
            float s = ash ? 2.0 : vSurf; if (s < 5.5) { vec4 a = phW(s, q / (s < 0.5 ? 3.1 : s < 1.5 ? 1.7 : s < 2.5 ? 4.6 : s < 3.5 ? 3.4 : 4.5)); float w = s < 0.5 ? 0.35 : ash ? 0.3 : 1.0; if (s < 2.5) w *= uLk.z; a.w *= w; c = phTint(c, a, k * w); 
              #ifndef USE_INSTANCING
              t = normalize(t);
              #else
              t = normalize(vec3(t.x, t.y, t.z));
              #endif
              gWb = a.xy * (s > 3.5 ? 0.8 : 0.6) * k * w; gWt = t; gWu = cross(n, t); if (gWu.y < 0.0) gWu = -gWu; }
            vec4 b = phW(2.0, q / vec2(17.0, 23.0) + vWall.a); b.w *= 0.4; c = phTint(c, b, (s > 3.5 ? 0.7 : uLk.x) * uPh); } // rain streaks and stains
          if (abs(vSurf - 8.0) < 0.5) gMetal = 1.0; else if (vSurf > 11.5) { if (vSurf < 12.5) gGlass = 1.0; /* a car's dark window */ else { gMetal = vSurf < 13.5 ? 1.45 : 1.7; if (vSurf > 13.5) gGlass = 0.35; } } /* gloss paint, lamps */` : `
          vec4 k = texture2D(tTown, vKuv), mk = texture2D(tTownM, vKuv); c = k.rgb * mix(vec3(1.0), vWall.rgb * uLk.y, mk.g) * mix(vec3(1.0), vAcc, mk.b * (1.0 - mk.r)); glass = mk.r; id = fract(mk.b / max(mk.r, 0.2) + vWall.a);
          if (uPh > 0.0) { vec3 n = vNl; vec3 t = abs(n.y) > 0.96 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(n.z, 0.0, -n.x)); vec2 q = abs(n.y) > 0.96 ? vLc.xz : vec2(dot(vLc, t), vLc.y); vec4 b = phW(2.0, q / vec2(17.0, 23.0) + vWall.a); b.w *= 0.4; c = phTint(c, b, (n.y > 0.2 ? 0.95 : uLk.x + 0.18) * uPh * (1.0 - glass) * smoothstep(6000.0, 2500.0, dist));
            if (n.y > 0.96 && glass < 0.1) { float rk = 1.0 - smoothstep(2500.0, 6000.0, dist), h = fract(vWall.a * 57.3); vec4 r1 = phW(5.0, q / 19.0); c = phTint(c, r1, rk * 1.1); c *= mix(vec3(1.0), mix(vec3(0.66, 0.66, 0.68), vec3(1.08, 1.0, 0.88), h), 0.8 * rk); // every owner has mended the roof in another way, and dust lies on all of them
              vec2 pi2 = floor(q / vec2(4.3, 3.1)); float ph = fhash(pi2 + floor(vWall.a * 90.0)); c *= 1.0 + (step(0.7, ph) * (fract(ph * 31.0) - 0.62) * 0.7) * rk * (1.0 - smoothstep(1.0, 3.5, fwidth(q.x) + fwidth(q.y))); }
            else if (abs(n.y) < 0.5) c *= (1.0 - 0.16 * smoothstep(3.0, 0.0, vLc.y) * (1.0 - glass)) * mix(vec3(1.0), mix(vec3(0.74, 0.71, 0.68), vec3(1.10, 1.06, 1.0), fract(vWall.a * 131.7)), (1.0 - glass) * 0.9); /* some walls are newly painted, others have stood for forty years */ }`}
          float gone = step(0.22, max(dmg * 1.5 - id * 0.75 - 0.12, uLv > id * 0.98 ? 1.0 : 0.0));
          if (glass > 0.02) { float h2 = fract(id * 17.3), h3 = fract(id * 61.7), lit = step(id, sk.z) * step(0.001, sk.z); vec3 lamp = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.82, 0.58), h2), g = vec3(0.035, 0.036, 0.036) * (0.6 + h2), glow = lamp * lit * 0.55;
            ${near ? `vec3 V = (vWp - cameraPosition) / max(dist, 0.01), N = normalize(cross(dFdx(vWp), dFdy(vWp))); if (dot(N, V) > 0.0) N = -N; vec3 Tn = normalize(cross(vec3(0.0, 1.0, 0.0), N));
            g = room(vPane, vec3(dot(V, Tn) / 1.6 * 5.0, V.y / 2.0 * 5.0, max(-dot(V, N), 0.02)), h3, clamp(dist / 200.0 - 0.3, 0.0, 1.0)) * 0.75;
            float drape = h2 < 0.62 ? smoothstep(0.0, 0.02, abs(vPane.x - 0.5) - (0.18 + 0.24 * h3)) : 0.0, fold = 0.75 + 0.25 * sin(vPane.x * 75.0 + 2.0 * sin(vPane.y * 3.0)); if (h2 > 0.8) { drape = smoothstep(0.0, 0.02, vPane.y - (0.25 + 0.6 * h3)); fold = 0.8 + 0.2 * step(0.3, fract(vPane.y * 22.0)); }
            vec3 cloth = (h3 < 0.5 ? vec3(0.62, 0.6, 0.55) : vec3(0.5, 0.42, 0.32)) * fold; g = mix(g, cloth * 0.42 * (0.35 + 0.65 * vCol.g), drape * (1.0 - gone)); glow = lamp * lit * mix(0.18 + g * 2.2, cloth * 0.8, drape);
            if (hall) { /* the glass of a big hall: a pale floor, a ceiling with rows of lamps and a wall far behind */
              float y0 = vLc.y > 5.3 ? 5.2 : 0.2, y1 = vLc.y > 5.3 ? max(16.0, vLc.y + 3.0) : 4.9, ty = (V.y < 0.0 ? y0 - vLc.y : y1 - vLc.y) / (abs(V.y) < 1e-3 ? 1e-3 : V.y), tz = 24.0 / max(length(V.xz), 0.05), t = min(ty, tz); vec3 q = vWp + V * t; float fine = clamp(1.5 - dist / 260.0, 0.0, 1.0);
              g = ty > tz ? vec3(0.2, 0.19, 0.175) * (0.7 + 0.5 * fine * step(0.55, fract((q.x + q.z) / 9.0)) * step(q.y, y0 + 3.4)) : V.y < 0.0 ? vec3(0.3, 0.29, 0.27) * (0.85 + 0.15 * step(0.04, fract(q.x / 3.0)) * step(0.04, fract(q.z / 3.0))) : vec3(0.26, 0.26, 0.25) + vec3(0.9, 0.86, 0.75) * fine * step(0.8, fract(q.x / 4.5)) * step(0.35, fract(q.z / 4.5));
              g *= mix(0.75, 0.3, clamp(t / 40.0, 0.0, 1.0)); glow = vec3(1.0, 0.86, 0.66) * (0.12 + g * 2.6) * step(0.001, sk.z) * step(id, 0.8); /* not in parked cars */ }` : 'glow *= 1.0 - 0.78 * smoothstep(0.35, 0.75, texture2D(tTownM, vKuv, 3.0).r); /* walls of glass: no glare from afar */'}
            g *= 1.0 - 0.6 * gone; c = mix(c, g, glass); gGlass = glass * (1.0 - gone); gGlow = glow * glass * (1.0 - min(1.0, dmg * 1.6)) * step(uLv, 0.01); }
          ${near ? 'if (abs(vSurf - 11.0) < 0.5) gGlow = c * 1.5 * sk.y * (1.0 - min(1.0, dmg * 1.6)); /* the letters of a sign shine at night */' : ''}
          if (gut > 0.0) { float fl = fnoise(vec2(floor(tp.x / 3.2) * 0.9, tp.y * 0.11) + vWall.a * 20.0); c = mix(c, vec3(0.155, 0.138, 0.118) * (0.55 + 0.75 * tex), min(0.85, gut)); c *= 1.0 - 0.72 * smoothstep(0.35, 0.95, gut * (0.45 + 0.75 * fl)); gGlass *= 1.0 - gut; }
          soot = clamp(soot, 0.0, 1.0); float sm = smoothstep(0.0, 0.75, soot * (0.75 + 0.6 * tex)); c *= mix(1.0, 0.13, sm); gGlass *= 1.0 - sm * 0.7;
          if (hole > 0.0) { float edge = smoothstep(0.0, 0.16, hole), slab = 1.0 - smoothstep(0.1, 0.16, abs(fract(vWo.y / 3.2 + (tex - 0.5) * 0.3 * hole) - 0.5) * (1.0 + hole)); c = mix(vec3(0.2, 0.19, 0.175) * (0.3 + 1.1 * tex), mix(vec3(0.012, 0.011, 0.01), vec3(0.11, 0.1, 0.09) * (0.5 + tex), slab * 0.8), edge); gGlass = 0.0; }
          float em = fnoise(tp * vec2(0.55, 1.1) + 3.0) * 0.6 + fnoise(tp * 2.6 + vec2(0.0, -uNow * 0.35)) * 0.4; gHot = clamp(hot, 0.0, 1.2) * smoothstep(0.0, 0.35, hole) * smoothstep(0.52, 0.8, em) * (0.75 + 0.25 * sin(uNow * 7.0 + em * 30.0));
          diffuseColor.rgb = c; }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor - gMetal * 0.4, 0.09, gGlass);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (gWb.x != 0.0 || gWb.y != 0.0) normal = normalize(normal - (gWt.x * normalize(vKx) + gWt.y * normalize(vKy) + gWt.z * normalize(vKz)) * gWb.x - (gWu.x * normalize(vKx) + gWu.y * normalize(vKy) + gWu.z * normalize(vKz)) * gWb.y);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.6, 0.75, 0.1) * gHot + gGlow; if (uWx[${S0}].y > 0.0) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.30) * 0.16 * uWx[${S0}].y * exp(-max(vWo.y - 2.0, 0.0) / 9.0);`)
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, vec3(0.16, 0.18, 0.2), gGlass);');
      // the house's own axes as the eye sees them, for the grain of tiles and bricks
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nflat varying vec3 vKx, vKy, vKz;').replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
          mat3 kA = mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix);
          #else
          mat3 kA = mat3(modelViewMatrix);
          #endif
          vKx = kA[0]; vKy = kA[1]; vKz = kA[2];`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec3 vKx, vKy, vKz;');
    };
    G.sunShadow(m); const key = 'town|' + near + '|' + own; m.customProgramCacheKey = () => key; if (env) { m.envMap = env; m.envMapIntensity = 1; } return m;
  }

  class Town {
    constructor(world, group, set) { this.w = world; this.group = group; this.S = open(set); this.sets = new Map(); this.cells = new Map(); this.at = new V3(1e9, 0, 0); this.lod = 0; this.dirty = true; this.on = []; }
    size(name) { return kit(this.S, name); }
    // put up one copy: rot as in b.rot, sx stretches it along its front; wall and accent are colours. o.plain: a garden wall and the like, no target
    add(name, x, z, rot, sx, wall, accent, seed, o) {
      const K = kit(this.S, name), w = this.w, rc = Math.cos(rot), rs = Math.sin(rot), hw = (K.x1 - K.x0) / 2 * sx, hd = (K.z1 - K.z0) / 2, mx = (K.x1 + K.x0) / 2 * sx, mz = (K.z1 + K.z0) / 2, cx = x + mx * rc - mz * rs, cz = z + mx * rs + mz * rc, ex = hw * Math.abs(rc) + hd * Math.abs(rs), ez = hw * Math.abs(rs) + hd * Math.abs(rc), h = (o && o.ch) || K.h * 0.88, vol = hw * hd * 4 * h * 0.6;
      if (!this.sets.has(name)) this.sets.set(name, { K, L: [] }); const e = { x, z, r: Math.hypot(hw, hd), b: null, wall, accent, seed, sx, name, near: false, M: new T.Matrix4().set(rc * sx, 0, -rs, x, 0, 1, 0, 0, rs * sx, 0, rc, z, 0, 0, 0, 1) }; this.sets.get(name).L.push(e);
      const ck = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let c = this.cells.get(ck); if (!c) this.cells.set(ck, c = { L: [] }); c.L.push(e); e.c = c;
      const b = e.b = Object.assign({ mesh: null, x: cx, z: cz, hw, hd, rot, rc, rs, ex, ez, h, top: K.h, vol, hp: 1 + vol / 50000, alive: true, scorched: false, ox0: x, oy0: 0, oz0: z, par: this.group, bm: null, rg: null, value: Math.max(1500, Math.round(vol * 0.5 * ((o && o.mult) || 1) / 100) * 100), name: null, airport: false, kind: 'bld', landmark: false, kit: this, copy: e, K }, o);
      b.maxHp = b.hp; w.buildings.push(b); if (!b.airport) w.targetCount++;
      for (let ix = Math.floor((cx - ex) / 250); ix <= Math.floor((cx + ex) / 250); ix++) for (let iz = Math.floor((cz - ez) / 250); iz <= Math.floor((cz + ez) / 250); iz++) { const k = ix + ',' + iz; let a = w.grid.get(k); if (!a) w.grid.set(k, a = []); a.push(b); }
      return b;
    }
    // once every house stands: the meshes
    ready() {
      const env = this.w.cityMat.envMap, near = material(this.S, env, true, false), far = material(this.S, env, false, false);
      this.cells.forEach((c) => this.merge(c, far));
      this.sets.forEach((s) => {
        const g = new T.BufferGeometry(), n = s.cap = Math.min(s.L.length, this.S.most); g.setIndex(s.K.near.index); Object.keys(s.K.near.attributes).forEach((k) => g.setAttribute(k, s.K.near.attributes[k]));
        g.setAttribute('iWall', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('iAcc', new T.InstancedBufferAttribute(new Float32Array(n * 3), 3));
        const m = s.near = new T.InstancedMesh(g, near, n); m.boundingSphere = new T.Sphere(new V3(s.L[0].x, 0, s.L[0].z), 100); m.receiveShadow = true; m.matrixAutoUpdate = false; m.count = 1; m.setMatrixAt(0, s.L[0].M); this.group.add(m); s.N = [];
      });
      { const own = new T.Mesh(new T.BufferGeometry(), material(this.S, env, true, true)); own.visible = false; this.group.add(own); } // gets the shader of a house that is hit built while loading
    }
    // all the plain shapes of a square as one mesh. It also casts the shadows, those of the detailed ones too
    merge(c, mat) {
      let nv = 0, ni = 0, x0 = 0, z0 = 0; c.L.forEach((e) => { const F = kit(this.S, e.name).far; nv += F.p.length / 3; ni += F.ix.length; x0 += e.x; z0 += e.z; }); x0 = c.x = Math.round(x0 / c.L.length); z0 = c.z = Math.round(z0 / c.L.length); c.R = Math.max(...c.L.map((e) => Math.hypot(e.x - x0, e.z - z0) + e.r));
      const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), V = new Uint16Array(nv * 2), W = new Uint8Array(nv * 4), A = new Uint8Array(nv * 4), X = new (nv < 65536 ? Uint16Array : Uint32Array)(ni), extra = [], q = (v) => Math.max(0, Math.min(255, Math.round(v * 255))); let o = 0, i0 = 0;
      c.L.forEach((e) => {
        const F = kit(this.S, e.name).far, n = F.p.length / 3, b = e.b, w = [q(e.wall.r), q(e.wall.g), q(e.wall.b), q(e.seed)], a = [q(e.accent.r), q(e.accent.g), q(e.accent.b), 0]; e.at = o; e.n = n;
        for (let i = 0; i < n; i++) { const j = o + i, x = F.p[i * 3] * e.sx, z = F.p[i * 3 + 2], u = F.n[i * 4], v = F.n[i * 4 + 2]; P[j * 3] = x * b.rc - z * b.rs + e.x - x0; P[j * 3 + 1] = F.p[i * 3 + 1]; P[j * 3 + 2] = x * b.rs + z * b.rc + e.z - z0; N[j * 4] = Math.round(u * b.rc - v * b.rs); N[j * 4 + 1] = F.n[i * 4 + 1]; N[j * 4 + 2] = Math.round(u * b.rs + v * b.rc); W.set(w, j * 4); A.set(a, j * 4); }
        V.set(F.uv, o * 2); for (let i = 0; i < F.ix.length; i++) if (F.n[F.ix[i] * 4 + 3] === 8) extra.push(F.ix[i] + o); else X[i0++] = F.ix[i] + o; o += n;
      });
      c.body = i0; c.all = ni; X.set(extra, i0); // the small things on the roofs come last, so that they can be left out far away
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('kUv', new T.BufferAttribute(V, 2, true)); g.setAttribute('fWall', new T.BufferAttribute(W, 4, true)); g.setAttribute('fAcc', new T.BufferAttribute(A, 4, true)); g.setIndex(new T.BufferAttribute(X, 1)); g.computeBoundingSphere();
      const m = c.m = new T.Mesh(g, mat); m.position.set(x0, 0, z0); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.layers.enable(2); this.group.add(m);
    }
    hide(e, on) { if (e.near === on) return; e.near = on; const a = e.c.m.geometry.attributes.fAcc; for (let i = 0; i < e.n; i++) a.array[(e.at + i) * 4 + 3] = on ? 255 : 0; a.addUpdateRange(e.at * 4, e.n * 4); a.needsUpdate = true; }
    // who is drawn how, worked out again when the eye has moved on a little
    view(cam, lod) {
      this.cells.forEach((c) => { const n = Math.hypot(cam.x - c.x, cam.y, cam.z - c.z) - c.R > 2300 * lod ? c.body : c.all, g = c.m.geometry; if (g.drawRange.count !== n) g.setDrawRange(0, n); });
      if (!this.dirty && this.at.distanceToSquared(cam) < 225 && Math.abs(lod / this.lod - 1) < 0.08) return; this.at.copy(cam); this.lod = lod; this.dirty = false;
      const lim = this.S.near * lod, L = []; if (cam.y < lim + 60) this.cells.forEach((c) => { if (Math.hypot(cam.x - c.x, cam.z - c.z) > lim + c.R) return; c.L.forEach((e) => { if (e.b.mesh || !e.b.alive) return; const d = Math.hypot(e.x - cam.x, Math.max(0, cam.y - e.b.top), e.z - cam.z) - e.r; if (d < lim * e.b.K.reach) L.push([d, e]); }); });
      if (!L.length && !this.on.length) { this.sets.forEach((s) => { s.near.visible = false; }); return; }
      if (L.length > this.S.most) { L.sort((a, b) => a[0] - b[0]); L.length = this.S.most; }
      this.sets.forEach((s) => { s.N.length = 0; }); const now = new Set(); L.forEach((q) => { now.add(q[1]); this.sets.get(q[1].name).N.push(q[1]); }); this.on.forEach((e) => { if (!now.has(e)) this.hide(e, false); }); this.on = L.map((q) => q[1]); this.on.forEach((e) => this.hide(e, true));
      this.fresh = true; this.sets.forEach((s) => { s.near.boundingSphere.center.copy(cam); s.near.boundingSphere.radius = lim + 60; });
    }
    // every frame, with the final camera: only the full models in view are sent. Their shadows come from the plain shapes, so none goes missing
    cut(pl) {
      if (!this.on.length) return; const fresh = this.fresh; this.fresh = false;
      this.sets.forEach((s) => {
        const V = s.V || (s.V = []); let n = 0, same = !fresh; for (let i = 0; i < s.N.length; i++) { const e = s.N[i], h = e.b.top / 2, R = Math.hypot(e.r, h) + 2; let on = true; for (let k = 0; k < 4 && on; k++) { const q = pl[k]; on = q.normal.x * e.x + q.normal.y * h + q.normal.z * e.z + q.constant > -R; } if (!on) continue; if (V[n] !== e) { V[n] = e; same = false; } n++; }
        if (same && V.length === n) return; V.length = n; this.fill(s.near, V);
      });
    }
    fill(m, L) {
      m.count = L.length; m.visible = L.length > 0; if (!m.visible) return; const A = m.geometry.attributes, M = m.instanceMatrix, W = A.iWall.array, C = A.iAcc.array; L.forEach((e, i) => { e.M.toArray(M.array, i * 16); W[i * 4] = e.wall.r; W[i * 4 + 1] = e.wall.g; W[i * 4 + 2] = e.wall.b; W[i * 4 + 3] = e.seed; C[i * 3] = e.accent.r; C[i * 3 + 1] = e.accent.g; C[i * 3 + 2] = e.accent.b; });
      [M, A.iWall, A.iAcc].forEach((a) => { a.clearUpdateRanges(); a.addUpdateRange(0, L.length * a.itemSize); a.needsUpdate = true; });
    }
    // World._raze: the house gone from the mesh of its square
    raze(b) { const e = b.copy, a = e.c.m.geometry.attributes.position; a.array.fill(0, e.at * 3, (e.at + e.n) * 3); a.addUpdateRange(e.at * 3, e.n * 3); a.needsUpdate = true; this.dirty = true; }
    // World._detach: the house as a mesh of its own, so that it can fall. Turned already, as the others are
    lift(b) {
      const e = b.copy, src = b.K.near, g = new T.BufferGeometry(), p = src.attributes.position.array.slice(), n0 = src.attributes.normal.array, n = new Float32Array(p.length);
      for (let i = 0, k = 0; i < p.length; i += 3, k += 4) { const x = p[i] * e.sx, z = p[i + 2], u = n0[k] / 127, v = n0[k + 2] / 127; p[i] = x * b.rc - z * b.rs; p[i + 2] = x * b.rs + z * b.rc; n[i] = u * b.rc - v * b.rs; n[i + 1] = n0[k + 1] / 127; n[i + 2] = u * b.rs + v * b.rc; }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('kCol', new T.BufferAttribute(src.attributes.kCol.array.slice(), 4)); g.setIndex(new T.BufferAttribute(src.index.array.slice(), 1)); g.computeBoundingSphere();
      const mat = material(this.S, this.w.cityMat.envMap, true, true), U2 = mat.userData.own; U2.uOrg.value.set(b.ox0, 0, b.oz0); U2.uWall.value.set(e.wall.r, e.wall.g, e.wall.b, e.seed); U2.uAcc.value.set(e.accent.r, e.accent.g, e.accent.b);
      const m = new T.Mesh(g, mat); m.layers.enable(2); m.position.set(b.ox0, 0, b.oz0); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.group.add(m); b.mesh = m;
      { const a = e.c.m.geometry.attributes.position; a.array.fill(0, e.at * 3, (e.at + e.n) * 3); a.addUpdateRange(e.at * 3, e.n * 3); a.needsUpdate = true; } this.dirty = true; this.w.farDirty = true; return m;
    }
    // World._panes: its windows in world coordinates
    panes(b) {
      const g = b.K.near, P = g.attributes.position.array, C = g.attributes.kCol.array, X = g.index.array, tri = [], col = [], area = []; let sum = 0;
      for (let i = 0; i < X.length; i += 3) { const sf = C[X[i] * 4 + 3] >> 4; if (sf !== 7 && sf !== 10) continue; const q = []; for (let k = 0; k < 3; k++) { const j = X[i + k] * 3, x = P[j] * b.copy.sx, z = P[j + 2]; q.push(b.ox0 + x * b.rc - z * b.rs, P[j + 1], b.oz0 + x * b.rs + z * b.rc); }
        const ux = q[3] - q[0], uy = q[4] - q[1], uz = q[5] - q[2], vx = q[6] - q[0], vy = q[7] - q[1], vz = q[8] - q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 0.05) continue; sum += l / 2; area.push(sum); tri.push(q.concat([nx / l, ny / l, nz / l])); col.push([0.3, 0.36, 0.4]); }
      return { tri, col, area, sum };
    }
  }
  G.Town = Town;
})();
