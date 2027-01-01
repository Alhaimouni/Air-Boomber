// Takes the side view of the F-16 that flies along the bottom of the loading screen, and pictures of other aircraft in the game itself.
// The loading screen used those pictures until it got real photographs (see pack.py); they are still handy elsewhere.
// Run it after changing how an aircraft or the land looks:
//   node tools/loading/make.js http://localhost:8000/        (the game, served from the top folder; needs Playwright); add jet or f14,jet to take only those
// It writes PNG files to the folder in OUT (default: the current one). Then: python3 tools/loading/pack.py <that folder>
// pos: metres on the map; hour: time of day; cam: where the camera stands from the aircraft; frame: where the aircraft sits in the picture (-1 to 1)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), OUT = process.env.OUT || '.';
const SHOTS = {
  f14: { pos: [15300, 140, 1100], yaw: 35, pitch: 12, roll: -14, V: 140, ab: 1, hour: 18.1, cam: [10, 2, 30], fov: 42, frame: [0.28, 0.18] },
  sr71: { pos: [-20000, 9600, -13200], yaw: 90, pitch: 3, roll: -12, V: 500, ab: 1, hour: 17.6, cam: [-26, 5, 24], fov: 40, frame: [0.06, 0.2] },
  concorde: { pos: [7000, 700, -9000], yaw: 35, pitch: 7, roll: -6, V: 180, hour: 18.35, cam: [42, -4, -60], fov: 44, frame: [0.2, 0.2] },
  f16jo: { pos: [-48500, 620, 37500], yaw: 60, pitch: 6, roll: 35, V: 230, ab: 1, hour: 18.12, cam: [7, 3, 21], fov: 36, frame: [0.3, 0.2] },
  a380: { pos: [6200, 900, 52500], yaw: -150, pitch: 4, roll: -10, V: 130, hour: 18.65, cam: [-50, 10, -70], fov: 46, frame: [0.2, 0.2] },
  f22: { pos: [-20000, 4200, -19000], yaw: 80, pitch: 10, roll: 50, V: 240, nz: 3.6, alpha: 6, ab: 1, hour: 17.8, cam: [-6, 8, 32], fov: 36, frame: [0.3, 0.16] }
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await pg.addInitScript(() => {
    localStorage.setItem('airboomber.gfx', JSON.stringify({ preset: 'ultra', scale: 1, shadows: true, view: 60, fx: 1.6, sea: true, post: true, aa: true, v: 2 }));
    localStorage.setItem('airboomber.v1', JSON.stringify({ money: 0, owned: ['f16', 'a320'], sandbox: true, last: 0, defence: false, mute: true, dayLen: 0, clock: 17.5 }));
  });
  await pg.goto(process.argv[2], { waitUntil: 'commit' }); await pg.waitForFunction(() => window.G && G.game && G.game.state === 'hangar', null, { timeout: 240000 });
  await pg.evaluate(() => { let cb = null, t = 1e7; window.requestAnimationFrame = (f) => { cb = f; return 1; }; window.step = (n, dt) => { for (let i = 0; i < n; i++) { t += dt || 33; cb(t); } }; }); await pg.waitForFunction(() => { try { step(1); return true; } catch (e) { return false; } }, null, { polling: 200 });
  await pg.evaluate(fs.readFileSync(path.join(__dirname, 'studio.js'), 'utf8') + ';1');
  const save = (id, url) => { fs.writeFileSync(path.join(OUT, id + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log(id); };
  for (const id of process.argv[3] ? process.argv[3].split(',') : ['jet'].concat(Object.keys(SHOTS))) {
    if (id === 'jet') { save(id, await pg.evaluate(fs.readFileSync(path.join(__dirname, 'jet.js'), 'utf8'))); continue; }
    await pg.evaluate((id) => st.start(id), id); save(id, await pg.evaluate((o) => st.shot(o, 6), SHOTS[id]));
  }
  await b.close();
})();
