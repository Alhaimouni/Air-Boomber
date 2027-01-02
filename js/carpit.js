// The inside of the Renault Laguna as the driver sees it: modelled in Blender after the real one (tools/cockpit/types_/laguna.py) and drawn in the same way
// as an aircraft's cockpit, in a pass of its own with the light that comes in through the windows. From outside the car keeps the plain interior of js/laguna.js.
//   const p = G.CarPit(M, EYE)   p.load()   p.show(on) -> is it there?   p.update(dt, values)   p.group, p.light: for js/game.js
(function () {
  'use strict';
  const T = THREE, K = G.AF, C = G.Cockpits, V3 = T.Vector3, clamp = G.clamp, ID = 'laguna';
  const LED = '#ff4a30', F = (px) => '600 ' + px + 'px "Segoe UI", Arial, sans-serif';
  // digits of seven bars, as on the real displays
  const SEG = { 0: 119, 1: 36, 2: 93, 3: 109, 4: 46, 5: 107, 6: 123, 7: 37, 8: 127, 9: 111, '-': 8, C: 83, ' ': 0, o: 15 };
  function digits(x, s, px, py, h) { // left edge, middle
    const w = h * 0.5, t = h * 0.13; x.fillStyle = LED; for (const ch of s) {
      if (ch === ':' || ch === '.') { x.fillRect(px, py + h * 0.5 - t, t, t); if (ch === ':') x.fillRect(px, py - h * 0.25, t, t); px += t * 2.2; continue; }
      const k = SEG[ch] || 0, a = py - h / 2, b = (i, X, Y, W, H) => { if (k >> i & 1) x.fillRect(px + X, a + Y, W, H); };
      b(0, t, 0, w - 2 * t, t); b(1, 0, t * 0.7, t, h / 2 - t); b(2, w - t, t * 0.7, t, h / 2 - t); b(3, t, h / 2 - t / 2, w - 2 * t, t); b(4, 0, h / 2 + t * 0.3, t, h / 2 - t); b(5, w - t, h / 2 + t * 0.3, t, h / 2 - t); b(6, t, h - t, w - 2 * t, t); px += w + t * 1.4; }
    return px;
  }
  const two = (n) => String(Math.floor(n)).padStart(2, '0'), word = (x, s, px, py, h, al) => { x.font = F(h); x.textAlign = al || 'left'; x.fillText(s, px, py); };
  const lampOn = [(v) => v.hand, (v) => v.lights, () => false, () => false, (v) => v.start, () => false, (v) => v.start, (v) => v.fuel < 0.1, () => false], SIGN = ['(!)', '\u2261D', '\u25C1', '\u25B7', '\u00B1', 'ABS', '\u2668', '\u26FD', 'SRS'];
  const PAGE = {
    ctrip(x, W, H, v) { digits(x, v.trip.toFixed(1).padStart(5, ' '), W * 0.03, H / 2, H * 0.62); word(x, 'km', W * 0.27, H * 0.58, H * 0.4); digits(x, String(Math.round(v.avg)).padStart(3, ' '), W * 0.68, H / 2, H * 0.62); word(x, 'km/h', W * 0.86, H * 0.58, H * 0.4); x.fillRect(W * 0.46, H * 0.52, W * 0.10, H * 0.16); x.fillRect(W * 0.48, H * 0.34, W * 0.05, H * 0.2); },
    codo(x, W, H, v) { digits(x, String(Math.floor(154915 + v.odo)).padStart(6, '0'), W * 0.12, H / 2, H * 0.72); },
    cclock(x, W, H, v) { digits(x, two(v.hour) + ':' + two(v.hour % 1 * 60), W * 0.10, H / 2, H * 0.62); const e = digits(x, String(Math.round(v.temp)).padStart(2, ' '), W * 0.62, H / 2, H * 0.62); word(x, '\u00B0C', e + 2, H * 0.42, H * 0.42); },
    cclim(x, W, H) { const e = digits(x, '21', W * 0.16, H * 0.46, H * 0.44); word(x, '\u00B0C', e + 2, H * 0.32, H * 0.2); for (let i = 0; i < 4; i++) x.fillRect(W * (0.72 - i * 0.012), H * (0.74 - i * 0.13), W * (0.07 + i * 0.024), H * 0.06); },
    cradio(x, W, H, v) { digits(x, '98.5', W * 0.34, H / 2, H * 0.6); word(x, 'FM1', W * 0.04, H * 0.52, H * 0.42); word(x, 'MHz', W * 0.66, H * 0.62, H * 0.32); for (let i = 0; i < 6; i++) { const q = 0.2 + 0.6 * Math.abs(Math.sin(v.t * (2.1 + i * 0.7) + i)); x.fillRect(W * (0.82 + i * 0.027), H * (0.82 - 0.64 * q), W * 0.018, H * 0.64 * q); } }
  };
  G.CarPit = function (M, EYE) {
    const group = new T.Group(), hull = new T.Group(), mats = new Map(), m4 = new T.Matrix4(), rz = new T.Matrix4(), sc = new T.Matrix4(); let data = null, pit = null, wheel = null, shown = false, asked = 0;
    hull.position.set(...EYE); hull.rotation.y = Math.PI; group.add(hull); group.visible = false; M.body.add(group); const old = M.inside.concat(M.sw.children.slice());
    function build() {
      pit = C.fixed(ID); data = pit.D; hull.add(pit.group); wheel = pit.mesh('stick'); wheel.rotation.y = Math.PI; wheel.visible = false; M.sw.add(wheel);
      [hull, wheel].forEach((r) => r.traverse((o) => { o.layers.set(1); if (!o.isMesh) return; o.castShadow = false; const m = o.material; if (!m.transparent) { o.layers.enable(3); o.renderOrder = m.vertexColors ? -4 : 0; } if (m.isMeshStandardMaterial && !m.transparent) G.cabinLight(m); else G.nearDepth(m); }));
    }
    // the driver's clothes and skin, lit like the cabin while it is seen from inside
    const kind = (m) => { const a = m.material; return a.alphaTest || a.transparent ? 'hair' : m === M.man.body ? 'cloth' : a.defines && 'P_SKIN' in a.defines ? 'skin' : 'shoes'; };
    function swap(on) {
      [M.man.root].concat(M.grips.map((e) => e.q)).forEach((r) => r.traverse((o) => { if (!o.isMesh && !o.isSkinnedMesh) return; let e = mats.get(o); if (!e) { const a = o.material; let b; if (o.isSkinnedMesh) b = K.cabinMat(a, kind(o)); else { b = new T.MeshStandardMaterial({ color: a.color, map: a.map, vertexColors: a.vertexColors, side: a.side, roughness: a.roughness, envMapIntensity: 0.6, transparent: a.transparent, alphaTest: a.alphaTest }); b.userData = { fab: r === M.man.root ? null : a.roughness < 0.7 ? 'skin' : 'cloth' }; G.cabinLight(b); } mats.set(o, e = [a, b, o.layers.mask]); } o.material = e[on ? 1 : 0]; if (on) { o.layers.set(1); if (!o.material.transparent) o.layers.enable(3); } else o.layers.mask = e[2]; }));
      const par = on ? group : M.body; par.add(M.man.root, M.col);
    }
    const P = {
      group, light: { half: 1.75, mid: new V3(0, 0.95, -0.15), sky: new V3(0, 0.6, 1).normalize(), dim: 2.4, move: 0 },
      load() { if (data || asked) return; asked = 1; C.need(ID).then((ok) => { asked = 0; if (ok) build(); }); },
      get on() { return shown; },
      show(on) { on = !!on && !!data; if (on === shown) return shown; shown = group.visible = on; old.forEach((o) => { o.visible = !on; }); wheel.visible = on; swap(on); return shown; },
      // v: kmh, rev (hundreds), trip, odo, avg, hour, temp, lights, hand, start
      update(dt, v) {
        if (!shown) return; P.light.move = v.turn * 0.2; v.fuelc = clamp(v.fuel, 0, 1); pit.needles(dt, v);
        P.t = (P.t || 0) - dt; if (P.t > 0) return; P.t = 0.15; const x = pit.ctx; v.t = performance.now() / 1000;
        Object.keys(data.tiles).forEach((n) => { const t = data.tiles[n]; x.save(); x.beginPath(); x.rect(t[0], t[1], t[2], t[3]); x.clip(); x.translate(t[0], t[1]); x.fillStyle = '#060303'; x.fillRect(0, 0, t[2], t[3]); x.fillStyle = LED; x.textBaseline = 'middle';
          if (PAGE[n]) PAGE[n](x, t[2], t[3], v); else { const i = +n.slice(2); x.fillStyle = lampOn[i](v) ? [LED, '#58d070', '#58d070', '#58d070', LED, '#ffb040', '#ffb040', '#ffb040', LED][i] : '#1c1414'; word(x, SIGN[i], t[2] / 2, t[3] / 2 + 1, t[3] * 0.62, 'center'); } x.restore(); }); pit.tex.needsUpdate = true;
      }
    };
    return P;
  };
})();
