// Aircraft finished in Blender (tools/fleet). The types in fleet.js and fleet2.js lay out the airframe and everything that moves on it; this file puts the
// shapes modelled in Blender in place of the plain ones: skins that run into each other in soft fillets, fittings, baked shade, and a picture of the joints,
// hatches and rivets of that type. One model is about 1 MB and is fetched when it is first needed; until then the plain shape is shown.
(function () {
  'use strict';
  const T = THREE, K = G.AF, VER = 2, all = {};
  const IDS = 'f16 f22 f35 f14 x29 su27 mig29 su57 su47 rafale typhoon j20 a10 b52 b1 tu160 xb70 b2 f117 sr71 x15 a320 a380 b747 concorde an225 beluga'.split(' ');
  const B = G.Blend = {
    has: (id) => IDS.indexOf(id) >= 0, ready: (id) => !!(all[id] && all[id].data), settled: (id) => !B.has(id) || !!(all[id] && (all[id].data || all[id].failed)),
    // fetches the model of a type; the promise ends with true once it can be used
    need(id) {
      if (!B.has(id)) return Promise.resolve(false); const e = all[id] || (all[id] = {}); if (e.wait) return e.wait;
      const u = 'img/fleet/' + id, model = fetch(u + '.bin?v=' + VER).then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
      const pic = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i.decode ? i.decode().then(() => i, () => i) : i); i.onerror = no; i.src = u + '.webp?v=' + VER; });
      return (e.wait = Promise.all([model, pic]).then((r) => { const n = new Uint32Array(r[0], 0, 1)[0]; e.data = JSON.parse(new TextDecoder().decode(new Uint8Array(r[0], 4, n))); e.bin = r[0]; e.off = 4 + n; e.pic = r[1]; return true; }).catch((err) => { console.warn('No Blender model for ' + id, err); e.failed = true; setTimeout(() => { e.wait = null; }, 20000); return false; }));
    },
    // the picture of the skin as a texture
    skin(id) {
      const e = all[id]; if (e.tex) return e.tex; const t = e.tex = new T.Texture(e.pic); t.colorSpace = T.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t;
    },
    // m: an aircraft fresh from its builder. Returns false when the model is not there yet
    dress(m, spec) {
      if (!B.has(spec.id)) return false; if (!B.ready(spec.id)) { B.need(spec.id); return false; }
      const e = all[spec.id], D = e.data, L = K.skins(m), arr = (o, C, n) => new C(e.bin, e.off + o, n), core = m.userData.core; if (L.length !== D.parts.length) { console.error('Blender model does not fit', spec.id, L.length, D.parts.length); return false; }
      const G3 = e.geo || (e.geo = D.parts.map((p) => { if (!p) return null; const g = new T.BufferGeometry(), n = p.n, k = D.r / 32767, P = arr(p.p, Int16Array, n * 3), A = arr(p.a, Int8Array, n * 3), U = arr(p.u, Int16Array, n * 2), V = arr(p.t, Uint16Array, n * 2), S = arr(p.s, Uint8Array, n), f3 = new Float32Array(n * 3), n3 = new Float32Array(n * 3), u2 = new Float32Array(n * 2), v2 = new Float32Array(n * 2), s1 = new Float32Array(n);
        for (let i = 0; i < n * 3; i++) { f3[i] = P[i] * k; n3[i] = A[i] / 127; } for (let i = 0; i < n * 2; i++) { u2[i] = U[i] * k; v2[i] = V[i] / 65535; } for (let i = 0; i < n; i++) s1[i] = S[i] / 255;
        g.setAttribute('position', new T.BufferAttribute(f3, 3)); g.setAttribute('normal', new T.BufferAttribute(n3, 3)); g.setAttribute('uv', new T.BufferAttribute(u2, 2)); g.setAttribute('uvs', new T.BufferAttribute(v2, 2)); g.setAttribute('sky', new T.BufferAttribute(s1, 1));
        if (p.e != null) { const E = arr(p.e, Uint16Array, n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) q[i] = E[i] / 65535 * 9; g.setAttribute('edg', new T.BufferAttribute(q, 3)); } g.setIndex(new T.BufferAttribute(arr(p.x, p.big ? Uint32Array : Uint16Array, p.i), 1)); g.userData = { k: 'm', skin: spec.id }; return g; }));
      L.forEach((l, i) => { const p = D.parts[i]; if (p === null) return; if (p === 0) { l.forEach((o) => { o.visible = false; }); return; } l.forEach((o) => { o.geometry = G3[i]; }); });
      // fittings: painted like the airframe, or in a colour of their own
      const F = e.fit || (e.fit = D.fit.map((p) => { const k = D.r / 32767, P = arr(p.p, Int16Array, p.n * 3), A = arr(p.a, Int8Array, p.n * 3), S = arr(p.s, Uint8Array, p.n), I = arr(p.x, p.big ? Uint32Array : Uint16Array, p.i), sides = p.twin ? [1, -1] : [1], n = p.n * sides.length, c = new T.Color(p.col), g = new T.BufferGeometry(), f3 = new Float32Array(n * 3), n3 = new Float32Array(n * 3), c3 = new Float32Array(n * 3), s1 = new Float32Array(n), ix = new Uint32Array(p.i * sides.length);
        sides.forEach((sd, q) => { const a = q * p.n; for (let i = 0; i < p.n; i++) for (let j = 0; j < 3; j++) { const o = (a + i) * 3 + j, w = j ? 1 : sd; f3[o] = P[i * 3 + j] * k * w; n3[o] = A[i * 3 + j] / 127 * w; c3[o] = j ? (j > 1 ? c.b : c.g) : c.r; s1[a + i] = S[i] / 255; } for (let i = 0; i < p.i; i++) ix[q * p.i + i] = a + I[sd < 0 && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]; });
        g.setAttribute('position', new T.BufferAttribute(f3, 3)); g.setAttribute('normal', new T.BufferAttribute(n3, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); if (p.mat !== 'paint') g.setAttribute('color', new T.BufferAttribute(c3, 3)); g.setAttribute('sky', new T.BufferAttribute(s1, 1)); g.setIndex(new T.BufferAttribute(ix, 1)); g.userData = { k: 'x' }; return g; }));
      const hull = L[0][0].material; D.fit.forEach((p, i) => { const o = new T.Mesh(F[i], p.mat === 'paint' ? hull : p.mat === 'glass' ? K.fitGlass() : p.mat === 'metal' ? K.bagMetal() : K.bagMat()); if (p.hide) o.userData.fpHide = true; (p.core ? core : m).add(o); });
      return (m.userData.blend = true);
    }
  };
  let glass = null; K.fitGlass = () => glass || (glass = Object.assign(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.07, envMapIntensity: 1.4 }), { userData: { noPaint: true } }));
})();
