// Step 1: writes the plain bodies, wings and tails of the aircraft in js/fleet.js and js/fleet2.js for Blender: <work>/<id>/plain.json + plain.bin
//   node tools/fleet/export.js http://localhost:8000/ <work folder> f16,f22        (the game, served from this folder; needs Playwright)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [,, url, work, ids] = process.argv, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage({ viewport: { width: 640, height: 360 } });
  pg.on('pageerror', (e) => console.log('error', e.message));
  await pg.goto(url, { waitUntil: 'commit' }); await pg.waitForFunction(() => window.G && G.game && G.game.state === 'hangar', null, { timeout: 240000 }); await pg.evaluate(() => { window.requestAnimationFrame = () => 0; });
  for (const id of ids.split(',')) {
    const r = await pg.evaluate((id) => {
      const K = G.AF, s = G.aircraftById(id), T = THREE; K.full = true; K.id = id; K.pit = false; K.wicks = 0; K.res = 2; let info; try { info = K.builders[id](s, {}); } finally { K.res = 1; }
      const m = info.m, ud = m.userData, seen = new Map(), parts = [], foils = [], bin = []; let at = 0; m.updateMatrixWorld(true); const pivots = new Set((ud.surf || []).map((q) => q.pivot));
      const put = (a) => { const f = new Float32Array(a); bin.push(f); const o = at; at += f.length; return o; };
      K.skins(m).forEach((e) => {
        const o = e[0], g = o.geometry, A = g.attributes; let moves = false; for (let q = o; q; q = q.parent) if (pivots.has(q)) moves = true; if (info.swing && !moves) { const q = new T.Box3().setFromObject(o); moves = Math.max(q.max.x, -q.min.x) > info.swing.out; }
        const foil = g.userData.foil; let fi = -1; if (foil) { fi = foils.indexOf(foil); if (fi < 0) fi = foils.push(foil) - 1; }
        parts.push({ n: A.position.count, i: g.index.count, at: [put(A.position.array), put(A.normal.array), put(A.uv.array), A.edg ? put(A.edg.array) : -1, put(g.index.array)], mats: e.map((q) => q.matrixWorld.elements.slice()), moves, foil: fi, fin: !!g.userData.fin, loft: !!o.userData.loft, core: ud.core.children.indexOf(o) >= 0, first: ud.core.children[0] === o, color: o.material.color.getHex(), own: !!o.material.userData.own, x: o.userData.loft ? o.userData.loft.rows[0][7] : 0 });
      });
      const all = new Float32Array(at); let k = 0; bin.forEach((f) => { all.set(f, k); k += f.length; }); let str = ''; const u8 = new Uint8Array(all.buffer); for (let i = 0; i < u8.length; i += 32768) str += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
      // everything else, only as an obstacle for the light: nozzles, canopies
      return { head: { id, parts, foils, span: s.span, length: s.length, engines: ud.engines, gear: info.gear || null }, bin: btoa(str) };
    }, id);
    const d = path.join(work, id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'plain.json'), JSON.stringify(r.head)); fs.writeFileSync(path.join(d, 'plain.bin'), Buffer.from(r.bin, 'base64')); console.log(id, r.head.parts.length, 'parts', r.head.parts.reduce((a, p) => a + p.i / 3, 0), 'triangles');
  }
  await b.close();
})();
