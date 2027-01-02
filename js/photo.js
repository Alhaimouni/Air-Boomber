// Photographs of real surfaces (rock, grass, sand, plaster, brick, asphalt...) laid over the colours the shaders work out.
// The pictures are in img/photo, made by tools/photo/build.py. They load while the menu is up; until then, and if one of them
// cannot be had, uPh is 0 and everything looks as it does without them.
(function () {
  'use strict';
  const T = THREE;
  // layers. ground: metres are chosen where they are used; the names match the order in tools/photo/build.py
  const SETS = { ground: [1024, 6], wall: [512, 7] };
  const blank = () => { const t = new T.DataArrayTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1); t.needsUpdate = true; return t; };
  const P = G.Photo = { done: false, U: { tPhG: { value: blank() }, tPhW: { value: blank() }, uPh: { value: 0 } }, set: SETS };

  // One look gives everything: xy = slope of the surface, z = brightness against its average, w = warmth against its average
  P.PARS = `uniform mediump sampler2DArray tPhG; uniform mediump sampler2DArray tPhW; uniform float uPh;
    vec4 phG(float l, vec2 q){ return texture(tPhG, vec3(q, l)) * 2.0 - 1.0; } vec4 phGd(float l, vec2 q, vec2 dx, vec2 dy){ return textureGrad(tPhG, vec3(q, l), dx, dy) * 2.0 - 1.0; } vec4 phW(float l, vec2 q){ return texture(tPhW, vec3(q, l)) * 2.0 - 1.0; }
    vec3 phTint(vec3 c, vec4 s, float k){ return c * max(1.0 + s.z * k, 0.06) * (1.0 + vec3(0.32, 0.0, -0.42) * s.w * k); }\n`;
  const picture = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.crossOrigin = 'anonymous'; i.src = url; });
  async function load(key) {
    const n = SETS[key][0], count = SETS[key][1], out = new Uint8Array(n * n * 4 * count), c = document.createElement('canvas'); c.width = n; c.height = n * 3; const x = c.getContext('2d', { willReadFrequently: true });
    const imgs = await Promise.all(Array.from({ length: count }, (_, i) => picture('img/photo/' + key + i + '.webp?v=1'))); await window.Loading.over; // the work on them waits until the menu is up, so it does not hold up the start
    for (let l = 0; l < count; l++) {
      x.drawImage(imgs[l], 0, 0); const d = x.getImageData(0, 0, n, n * 3).data, m = n - 1, at = n * n * 4, k = n / 1024 * 2.2; let o = l * at;
      for (let j = 0; j < n; j++) { const up = ((j + m) & m) * n, dn = ((j + 1) & m) * n, row = j * n; for (let i = 0; i < n; i++, o += 4) {
        out[o] = Math.max(0, Math.min(255, 127.5 - (d[at + (row + ((i + 1) & m)) * 4] - d[at + (row + ((i + m) & m)) * 4]) * k)); out[o + 1] = Math.max(0, Math.min(255, 127.5 - (d[at + (dn + i) * 4] - d[at + (up + i) * 4]) * k));
        out[o + 2] = d[(row + i) * 4]; out[o + 3] = d[at * 2 + (row + i) * 4]; } }
      await new Promise((r) => setTimeout(r, 0)); // one surface at a time, so the menu keeps moving
    }
    const t = new T.DataArrayTexture(out, n, n, count); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = G.game && G.game.shared ? (key === 'wall' ? 4 : 2) : 8; /* keeps the ground sharp when it is seen at a low angle; a chip that shares its memory cannot afford that */ t.needsUpdate = true; return t;
  }
  P.load = () => Promise.all([load('ground'), load('wall')]).then((t) => { P.U.tPhG.value = t[0]; P.U.tPhW.value = t[1]; P.U.uPh.value = 1; P.done = true; }).catch(() => { P.done = true; }); // no pictures: the plain surfaces stay
  P.load();
})();
