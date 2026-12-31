// The ground of an airport: runway, shoulders, taxiways, stands, car park. One mesh and one shader for all of it; the paint, the slabs, the
// rubber left by tyres and the ragged edge towards the grass are worked out from the metres, so nothing blurs under the wheels.
// Places are metres east (x) and south (z) of the middle of the runway. `lay` = those metres (or metres from the middle of a slab) and the kind:
// 0 runway, 1 its shoulders, 2 taxiway in grass, 3 taxiway beside stands, 4 link to the runway, 5 stands at the terminal, 6 flight line, 7 yards, 8 car park
(function () {
  'use strict';
  const T = THREE, F = G.Airfield = {}, S0 = G.WX.S0;
  // where the links meet the taxiway, metres south; the same places stand in the shader
  F.LINKS = [-1700, -600, 600, 1700];

  const PARS = `uniform sampler2D tNum; float gStone = 0.0;
    /* paving seen from any height: large tone and stains from the photographs, stone in the asphalt close by */
    vec3 paving(vec3 c, vec2 p, float w, float lay){ if (uPh <= 0.0) return c * (0.9 + 0.2 * fnoise(p * 0.06)); vec2 q = vec2(0.8 * p.x + 0.6 * p.y, 0.8 * p.y - 0.6 * p.x); /* turned, so its repeats do not line up with the slabs */ c = phTint(c, phW(5.0, q / 61.0), uPh * 0.5); if (w < 1.6 && w > 0.04) c = phTint(c, phW(lay, q / 13.0), uPh * 0.45 * smoothstep(1.6, 0.4, w) * smoothstep(0.04, 0.12, w)); if (w < 0.25) { vec4 s = phW(6.0, p / 3.1); gStone = s.z; c = phTint(c, s, uPh * (1.0 - w / 0.25) * 0.75); } return c; }
    /* a joint or seam every s metres: x, or both ways */
    float seam(float x, float s, float h, float w){ float d = 0.5 * s - abs(fract(x / s) - 0.5) * s; return aab(d, -1.0, h, w); }
    float cracks(vec2 p, float w){ if (w > 0.35) return 0.0; float m = fnoise(p * 0.031 + 5.0); if (m < 0.5) return 0.0; float k = abs(fnoise(p * 0.16 + fnoise(p * 0.21) * 1.4) - 0.5); return smoothstep(0.010, 0.004, k) * smoothstep(0.5, 0.62, m) * (1.0 - w / 0.35); }\n`;

  const BODY = `
      float kind = floor(vSt.z + 0.5), wx = fw2.x, wz = fw2.y, nl = uWx[${S0}].y, rim = 99.0; vec2 a = abs(p); float n1 = fnoise(p * 0.023 + kind); gPool = vec3(0.0);
      /* paint wears off the stones that stand highest */
      #define WORN (w < 0.6 ? 1.0 - (1.0 - w / 0.6) * clamp(0.12 + 0.3 * n1 - gStone * 1.5 * (0.3 + n1), 0.0, 0.8) : 1.0)
      vec3 white = vec3(0.54, 0.54, 0.52), yel = vec3(0.56, 0.35, 0.03); float wear = 1.0;
      if (kind < 0.5) { /* the runway. e = metres from the nearer end, u = metres right of the middle for a pilot who lands there */
        float e = 1800.0 - a.y, u = p.x * sign(p.y), lane = floor(p.x / 7.5); c = vec3(0.098, 0.098, 0.097) * (0.84 + 0.2 * n1 + 0.10 * fhash(vec2(lane, floor(p.y / 410.0 + fhash(vec2(lane, 3.0))))));
        c = paving(c, p, w, 5.0); wear = WORN; c *= 1.0 - 0.42 * seam(p.x, 7.5, 0.05, wx); c *= 1.0 - 0.45 * cracks(p, w); c *= 1.0 - 0.25 * seam(p.y, 60.0, 0.04, wz) * step(w, 1.0);
        float m = aab(a.x, 28.2, 29.1, wx) + aab(a.x, -0.45, 0.45, wx) * aab(mod(e - 100.0, 60.0), 0.0, 36.0, wz) * step(100.0, e);
        if (e < 1000.0) { m += aab(e, 6.0, 51.0, wz) * aab(a.x, 1.75, 28.0, wx) * mix(0.5, aab(mod(a.x - 1.75, 3.5), 0.0, 1.75, wx), clamp(2.0 - wx, 0.0, 1.0)); /* threshold */
          m += aab(e, 300.0, 345.0, wz) * aab(a.x, 11.0, 18.0, wx); float b = a.x - 11.0, n = e < 200.0 ? 3.0 : e < 700.0 ? 2.0 : 1.0; /* aiming point, then bars every 150 m */
          m += (aab(e, 150.0, 172.5, wz) + aab(e, 450.0, 472.5, wz) + aab(e, 600.0, 622.5, wz) + aab(e, 750.0, 772.5, wz) + aab(e, 900.0, 922.5, wz)) * step(0.0, b) * step(b, n * 3.3 - 1.4) * aab(mod(b, 3.3), -1.0, 1.8, wx);
          if (e > 61.0 && e < 83.0 && a.x < 9.0) m += textureGrad(tNum, vec2((u + 9.0) / 36.0 + (p.y > 0.0 ? 0.5 : 0.0), (e - 61.0) / 22.0), vec2(dFdx(p.x) / 36.0, dFdx(e) / 22.0), vec2(dFdy(p.x) / 36.0, dFdy(e) / 22.0)).r; }
        c = mix(c, white, clamp(m, 0.0, 1.0) * wear * 0.92);
        /* rubber: long streaks where wheels touch down, over the paint as well */
        if (a.x < 17.0) { float tz = smoothstep(130.0, 330.0, e) * smoothstep(1150.0, 480.0, e), wide = mix(3.0, 6.5, tz), t1 = exp(-pow((a.x - 5.2) / wide, 2.0)), st = fnoise(vec2(p.x * 1.9, p.y * 0.012)) * 0.6 + (wx < 0.5 ? fnoise(vec2(p.x * 6.5, p.y * 0.021 + 9.0)) : 0.5) * 0.4;
        c *= 1.0 - clamp((0.12 + 0.88 * tz) * t1 * smoothstep(0.22, 0.68, st) * 0.95, 0.0, 0.86); }
         if (nl > 0.0) { vec2 l = vec2(a.x - 31.0, mod(p.y + 30.0, 60.0) - 30.0); gPool = vec3(1.0, 0.9, 0.7) * nl * 0.5 * exp(-dot(l, l) / 30.0); }
      } else if (kind < 4.5) {
        bool sh = kind < 1.5, link = kind > 3.5; float ends = sh ? 1860.0 - a.y : 1e3; c = (sh ? vec3(0.128, 0.125, 0.118) : vec3(0.108, 0.108, 0.106)) * (0.84 + 0.26 * n1); c = paving(c, p, w, 5.0); wear = WORN; c *= 1.0 - 0.45 * cracks(p + 40.0, w);
        if (sh) { rim = min(42.0 - a.x, ends); if (a.y > 1800.0) { float v = mod(a.y - 1800.0 - a.x, 20.0); c = mix(c, yel, aab(v, 0.0, 1.1, w) * wear * 0.8 * step(a.x, 38.0)); c = mix(c, white, aab(a.x, 28.2, 29.1, wx) * 0.5); } c *= 1.0 - 0.3 * seam(p.y, 30.0, 0.04, wz) * step(w, 0.6); }
        else { float q = link ? p.y : p.x, dl = 1e3, along = p.y; c *= 1.0 - 0.38 * seam(p.x, 7.5, 0.05, wx); if (a.x < 6.0) c *= 1.0 - 0.34 * exp(-pow((a.x - 3.0) / 1.1, 2.0)) * (0.5 + 0.8 * fnoise(p * vec2(1.4, 0.03))); /* wheel tracks */
          if (!link) { float z = p.y; dl = min(min(abs(z - 600.0), abs(z + 600.0)), min(abs(z - 1700.0), abs(z + 1700.0))); rim = min(p.x < 0.0 ? (dl < 15.6 ? 99.0 : p.x + 15.0) : kind > 2.5 ? 99.0 : 15.0 - p.x, 1750.0 - a.y); } else rim = 15.0 - a.x;
          float dash = kind > 2.5 && !link && p.x > 0.0 ? aab(mod(along, 9.0), 0.0, 4.5, wz) : 1.0; dash *= !link && p.x < 0.0 ? step(15.0, dl) : 1.0; if (link && p.y > 34.0) dash = 1.0;
          c = mix(c, yel, clamp(aab(a.x, -0.17, 0.17, wx) + (aab(a.x, 13.7, 13.9, wx) + aab(a.x, 14.2, 14.4, wx)) * dash + (!link && p.x < 0.0 ? aab(dl, -0.17, 0.17, wz) : 0.0), 0.0, 1.0) * wear * 0.95);
          if (link) { float h = p.y; c = mix(c, yel, clamp(aab(h, 0.9, 1.2, wz) + aab(h, 0.3, 0.6, wz) + (aab(h, -0.6, -0.3, wz) + aab(h, -1.2, -0.9, wz)) * aab(mod(p.x, 1.8), 0.0, 0.9, wx), 0.0, 1.0) * step(a.x, 13.5) * wear); /* wait here for the runway */ }
          if (nl > 0.0 && !link && p.x < 2.0) { vec2 l = vec2(p.x, mod(p.y - 30.0 + 45.0, 90.0) - 45.0); gPool = vec3(0.3, 0.5, 1.0) * nl * 0.12 * exp(-dot(l, l) / 24.0); } }
      } else if (kind < 6.5) { /* poured concrete. The line plane noses follow lies every 80 m, the way along the stands 153 m from the middle */
        bool term = kind < 5.5; vec2 cell = floor(p / 7.5); float tone = fhash(cell + kind), big = fhash(floor(cell / 4.0) + 7.0); c = vec3(0.245, 0.238, 0.222) * (0.80 + 0.2 * n1 + (0.13 * (tone - 0.5) + 0.05 * step(0.93, tone)) * clamp(1.5 - w * 0.4, 0.0, 1.0) + 0.10 * (big - 0.5));
        c = paving(c, p, w, 2.0); wear = WORN; float jo = max(seam(p.x, 7.5, 0.035, w), seam(p.y, 7.5, 0.035, w)); c *= 1.0 - 0.55 * jo; if (tone > 0.6) c *= 1.0 - 0.5 * cracks(p + 90.0, w);
        if (w < 1.5) { vec2 g = p / 5.3, gi = floor(g), gf = fract(g) - 0.5; float h = fhash(gi + 11.0); if (h > 0.86) { gf -= (vec2(fhash(gi + 1.7), fhash(gi + 5.1)) - 0.5) * 0.5; float s = length(gf) * 5.3 / (0.25 + 5.0 * (h - 0.86)); c *= 1.0 - 0.45 * smoothstep(1.0, 0.35, s + 0.5 * (fnoise(p * 2.3) - 0.5)) * smoothstep(1.5, 0.5, w); } } /* drops of oil */
        if (term) { float q = mod(p.y + 40.0, 80.0) - 40.0, aq = abs(q), lead = p.x + 153.0; bool in3 = a.y < 280.0;
          if (abs(lead) < 6.0 || (in3 && lead > 0.0 && aq < 6.0)) c *= 1.0 - 0.22 * (exp(-pow((abs(lead) - 3.0) / 1.0, 2.0)) + (in3 && lead > 0.0 ? exp(-pow((aq - 3.4) / 0.9, 2.0)) * step(p.x, 182.0) : 0.0)) * (0.4 + fnoise(p * vec2(0.05, 1.2) + p.yx * vec2(0.0, 0.02)));
          if (in3 && p.x > 145.0 && aq < 14.0) { float o = fnoise(p * 0.35) * 0.6 + fnoise(p * 1.3) * 0.4; c *= 1.0 - 0.5 * smoothstep(0.42, 0.75, o) * exp(-pow((aq - 5.5) / 3.0, 2.0) - pow((p.x - 172.0) / 11.0, 2.0)); }
          float y1 = aab(abs(lead), -0.17, 0.17, wx); if (in3) y1 += aab(aq, -0.17, 0.17, wz) * step(0.0, lead) * step(p.x, 184.0) + aab(p.x, 176.0, 176.4, wx) * step(aq, 2.2); c = mix(c, yel, clamp(y1, 0.0, 1.0) * wear * 0.95);
          if (in3 && p.x > 128.0) { float ed = 34.0; c = mix(c, vec3(0.42, 0.035, 0.025), aab(abs(aq - ed), -0.15, 0.15, wz) * wear * 0.9); float hs = aq - ed; if (hs > 0.0 && p.x > 176.0 && p.x < 206.0) c = mix(c, white, mix(0.12, aab(mod(p.x + p.y, 2.4), 0.0, 0.3, w), clamp(1.5 - w, 0.0, 1.0)) * 0.7 * wear); c = mix(c, vec3(0.42, 0.035, 0.025), aab(p.x, 128.0, 128.3, wx) * step(ed, aq) * wear); }
          float road = p.x - 207.0; if (road > -0.5) { c = mix(c, white, (aab(road, -0.12, 0.12, wx)) * 0.85 * wear); } if (a.y > 474.0) rim = 480.0 - a.y; if (p.x < -209.0) rim = 99.0;
          if (nl > 0.0) { vec2 m = vec2(p.x - 208.0, mod(p.y, 80.0) - 40.0); gPool = vec3(1.0, 0.9, 0.72) * nl * (1.3 * exp(-dot(m, m) / 2600.0) * smoothstep(300.0, 230.0, a.y) + 0.05); } }
        else { rim = 72.5 - p.x; c *= 1.0 - 0.2 * exp(-pow((p.x - 8.0) / 9.0, 2.0)) * fnoise(p * vec2(0.06, 0.9)); }
      } else { c = vec3(0.105, 0.105, 0.104) * (kind > 7.5 ? 0.82 : 1.0) * (0.84 + 0.26 * n1); c = paving(c, p, w, 5.0); wear = WORN; c *= 1.0 - 0.5 * cracks(p, w); c *= 1.0 - 0.35 * seam(p.y, 12.0, 0.04, w) * step(w, 0.6); if (fhash(floor(p / vec2(9.0, 17.0))) > 0.88) c *= 1.0 - 0.22 * step(0.12, min(fract(p.x / 9.0), fract(p.y / 17.0))); gPool = vec3(1.0, 0.85, 0.62) * 0.12 * nl; }
      if (rim < 1.6) { float g = fnoise(p * 0.9) * 0.65 + fnoise(p * 3.7) * 0.35; if (w < 0.8 && rim < g * 0.9 - 0.12) discard; c = mix(c, c * vec3(1.15, 1.02, 0.78), smoothstep(1.6, 0.3, rim + g * 0.5) * 0.7); } /* grass and earth creep over the edge */`;

  let mat = null;
  F.material = function () {
    if (mat) return mat;
    // the two numbers, white on black: 18 for the north end, 36 for the south one
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#fff'; x.font = 'bold 250px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    ['18', '36'].forEach((s, i) => { const m = x.measureText(s), h = m.actualBoundingBoxAscent || 180; x.save(); x.translate(128 + i * 256, 250); x.scale(230 / m.width, 244 / h); x.fillText(s, 0, 0); x.restore(); });
    const t = new T.CanvasTexture(c); t.anisotropy = 16;
    mat = G.paintGround(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), 'airfield', PARS, BODY, 'field'); const was = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh, r) { was.call(this, sh, r); sh.uniforms.tNum = { value: t }; }; return mat;
  };

  // slabs of one airport in one mesh, cut into pieces of about 60 m: over kilometres one flat piece is not exact enough and the ground shows through
  F.Slabs = class {
    constructor() { this.p = []; this.l = []; this.i = []; }
    // k: kind; ox, oz: what the metres of the paint are counted from; turn: the slab runs east and west
    add(x0, x1, z0, z1, y, k, ox, oz, turn) {
      const nx = Math.max(1, Math.round((x1 - x0) / 60)), nz = Math.max(1, Math.round((z1 - z0) / 60)), b = this.p.length / 3;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz; this.p.push(x, y, z); if (turn) this.l.push(z - oz, x - ox, k); else this.l.push(x - ox, z - oz, k); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, d = a + nx + 1; this.i.push(a, d, a + 1, a + 1, d, d + 1); }
    }
    mesh(material) {
      const g = new T.BufferGeometry(), n = this.p.length / 3, nr = new Float32Array(n * 3); for (let i = 0; i < n; i++) nr[i * 3 + 1] = 1;
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setAttribute('lay', new T.Float32BufferAttribute(this.l, 3)); g.setIndex(this.i);
      const m = new T.Mesh(g, material); m.receiveShadow = true; return m;
    }
  };
})();
