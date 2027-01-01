// Draws the small aircraft pictures of the hangar menu (img/planes/<id>.webp) from the game's own models.
// Run it after changing how an aircraft looks, or after adding one:
//   node tools/thumbs/make.js http://localhost:8000/        (the game, served from this folder; needs Playwright); add f16,f22 to draw only those
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage({ viewport: { width: 640, height: 360 } });
  await pg.goto(process.argv[2], { waitUntil: 'commit' }); await pg.waitForFunction(() => window.G && G.game && G.game.state === 'hangar', null, { timeout: 240000 });
  await pg.evaluate(() => { window.requestAnimationFrame = () => 0; return Promise.all(['std', 'stealth', 'liner'].map((k) => G.AF.tile(k).ready)).then(() => 1); });
  for (const id of process.argv[3] ? process.argv[3].split(',') : await pg.evaluate(() => G.AIRCRAFT.map((s) => s.id))) {
    const url = await pg.evaluate(async (id) => {
      await G.Blend.need(id); if (G.Heli.has(id)) await G.Heli.need(id);
      const T = THREE, R = G.game.renderer, s = G.aircraftById(id), W = 480, H = 264, sc = new T.Scene(), k = new T.DirectionalLight(0xfff3e0, 3), h = new T.HemisphereLight(0xffffff, 0xa0a4a8, 1.6), m = G.buildAircraft(s, { noCockpit: true, detail: true });
      if (m.userData.gear && m.userData.gear.isObject3D) m.userData.gear.visible = false; (m.userData.flames || []).forEach((f) => { f.visible = false; }); m.traverse((o) => { if (o.material && o.material.blending === T.AdditiveBlending) o.visible = false; }); // a glow on a clear background comes out as a black ball
      k.position.set(-1, 2.2, -1); sc.add(k, h, m); sc.environment = G.game.hangar.scene.environment;
      const c = new T.PerspectiveCamera(20, W / H, 1, 3000), a = s.rocket ? 0 : 2.3, p = s.rocket ? 0 : 0.42, d = new T.Vector3(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)); if (s.rocket) { m.rotation.x = Math.PI / 2; m.rotation.order = 'ZXY'; m.rotation.z = -1.1; }
      m.updateMatrixWorld(true); const bx = new T.Box3().setFromObject(m), mid = bx.getCenter(new T.Vector3()), size = bx.getSize(new T.Vector3()).length();
      const rt = new T.WebGLRenderTarget(W, H, { type: T.FloatType, samples: 4 }), px = new Float32Array(W * H * 4), v = new T.Vector3(); let dist = size * 2.6;
      for (let n = 0; n < 4; n++) { // move the camera until the aircraft fills the picture
        c.position.copy(mid).addScaledVector(d, dist); c.lookAt(mid); c.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        m.traverse((o) => { if (!o.isMesh || !o.visible || o.geometry.isInstancedBufferGeometry) return; let q = o.parent, vis = true; while (q) { vis = vis && q.visible; q = q.parent; } if (!vis) return; const g = o.geometry.attributes.position; for (let i = 0; i < g.count; i += 3) { v.fromBufferAttribute(g, i).applyMatrix4(o.matrixWorld).project(c); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } });
        const right = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 1), hh = Math.tan(c.fov * 0.008727) * dist; mid.addScaledVector(right, (x0 + x1) / 2 * hh * c.aspect).addScaledVector(up, (y0 + y1) / 2 * hh); dist *= Math.max(x1 - x0, y1 - y0) / 1.88;
      }
      c.position.copy(mid).addScaledVector(d, dist); c.lookAt(mid); R.setClearColor(0, 0); R.setRenderTarget(rt); R.clear(); R.render(sc, c); R.readRenderTargetPixels(rt, 0, 0, W, H, px); R.setRenderTarget(null);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H), f = (q) => { q *= 0.8; q = q * (2.51 * q + 0.03) / (q * (2.43 * q + 0.59) + 0.14); q = Math.min(1, Math.max(0, q)); return 255 * (q < 0.0031 ? q * 12.92 : 1.055 * Math.pow(q, 1 / 2.4) - 0.055); };
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = ((H - 1 - j) * W + i) * 4, q = (j * W + i) * 4, al = Math.min(1, px[o + 3]); for (let n = 0; n < 3; n++) im.data[q + n] = al > 0.004 ? f(px[o + n] / al) : 0; im.data[q + 3] = al * 255; }
      x.putImageData(im, 0, 0); const o = document.createElement('canvas'); o.width = W / 2; o.height = H / 2; const y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(cv, 0, 0, W / 2, H / 2); return o.toDataURL('image/webp', 0.86);
    }, id);
    fs.writeFileSync(path.join(__dirname, '../../img/planes', id + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
