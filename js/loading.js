// The loading screen: real photographs of the game's aircraft, and an F-16 that flies from 0 to 100 trailing smoke.
// This file runs before all the others. While the world is being built the page itself cannot run anything for seconds at a time, so everything that
// moves here is an animation of transform or opacity handed over in advance: the browser keeps those going by itself. How long the building takes is
// remembered from the last start on this device, so the aircraft keeps an even pace.
// The photographs are public domain, listed in THIRD-PARTY.md and cut to size by tools/loading/pack.py. Each start opens with the next one.
(function () {
  'use strict';
  const box = document.getElementById('loading'), KEY = 'airboomber.boot', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // id, name, the part to keep when the screen is narrow (percent from the left), and a tiny copy (24 x 14) that stands in until the picture arrives
  const SHOTS = [
    ['f16jo', 'F-16 Royal Jordanian Air Force', 90, 'UklGRnYAAABXRUJQVlA4IGoAAADQAwCdASoYAA4APt1cpkyopSOiMAgBEBuJZgCdMoADTmDZu3P7x4AA/uLoY/nbYZNmcTsRuQk1G7QxXyNVoO1VelKwNvjjWWHU7rolYKLRfF/Nrf5P9ZyBTuD7b+rcjKq5G3WZB/6qAAAA'],
    ['sr71', 'SR-71 Blackbird', 30, 'UklGRrIAAABXRUJQVlA4IKYAAABwBACdASoYAA4APt1apkyopSOiMAgBEBuJZQDE3rALP6XPxSG3OQPTiQJ9lADb+AA2pGKF7dM/+nt05uv6ckh2H5nJB5D8f9p/6DY1T197d5E834suzYoCFdB7FAQglVdYeIzF03VTO1dcmskOBjZ3Cweu77xZe70KOIILck8qHyYtUSCSAD6We4lewcFNIYFX0k9XH1msUjvU1j/b2yIfDTqkAAAA'],
    ['f22', 'F-22 Raptor', 36, 'UklGRmQAAABXRUJQVlA4IFgAAACwAwCdASoYAA4APt1cpkyopSOiMAgBEBuJQBOmUABQkK3FwxUAAADHi2HADY5Ow6Q9QkECWSNHyCIluw21+5dTXEk4VX1Jc6A8U66JYY579UkYKYJmSAAA'],
    ['a380', 'Airbus A380', 20, 'UklGRngAAABXRUJQVlA4IGwAAADwAwCdASoYAA4APt1apkyopSOiMAgBEBuJQBOmUABp1mkKVXWOWPEgAP7De51r1zoQ6dNUZUklsb4kzdZ5lGLS2UX91J252QZT63OTRwQNi/1sCv3K5Z9hc/6Os2SoMnAI1pOSUcNfE+4AAAA='],
    ['f35', 'F-35 Lightning II', 50, 'UklGRoYAAABXRUJQVlA4IHoAAABQBACdASoYAA4APt1cpkyopSOiMAgBEBuJQBWHKBsgAplnTAyENsxo1sHwAP3Mf8bGbZjG5btygUblHAKbaH6Oanir05JkKH9DsMnONPSDPQf4uomsXOFKx9lk9RW/Rpm4hd8HxVeIypDGRKe/Cf+tNEbpRxOPViGAAA=='],
    ['a10', 'A-10 Thunderbolt II', 24, 'UklGRrwAAABXRUJQVlA4ILAAAABwBACdASoYAA4APt1apkyopSOiMAgBEBuJQBadO4FwEs6AadaBW+BpL4YaQAD+ol9af/6Ny9bXmKhZ5ldsuxjBugJqAVXxR+CLVmLNpAnleaBLyO7DjQ9nFOVYnd9gFENUZ5P1CQLx7+Jf2H4KSb78IJyQ+SYONrjcgRqhtWLp3WGbPgfoePWBz992RXEx0xddklOx/Gr0E/Mabjk0aybCezmrtEu0KEPmyn/nmSAAAA=='],
    ['b2', 'B-2 Spirit', 88, 'UklGRpIAAABXRUJQVlA4IIYAAAAQBACdASoYAA4APt1apkyopSOiMAgBEBuJZwAAQhN/O8qwfjyPFD9c0AD+1gfCA9YZIUyGFAT86LIlrV/aVyWOFMlXMU6Cl+53Teoo0I352qBdN1mfH4xdrdbO+mPVFDLrkrU9Wfbw3v+WbS8H8s3H/uscCqUUdn00H+0naPG32dhDfPSIAA==']
  ];
  // the two stages, with a first guess of their milliseconds: 'files' is the download, measured by what has arrived; 'build' is everything after it.
  // Building is one single movement on purpose: pausing the game's start to redraw the screen in between cost seconds
  const STAGES = [['files', 2500], ['build', 5000]];
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* first start */ }
  const old = mem.ms || {}, ms = STAGES.map((s) => Math.min(60000, Math.max(30, +old[s[0]] || s[1]))), sum = ms.reduce((a, b) => a + b, 0), ends = ms.map((_, i) => ms.slice(0, i + 1).reduce((a, b) => a + b, 0) / sum * 100);

  // ---------- the aircraft and the number
  const run = box.querySelector('.run'), smoke = box.querySelector('.smoke'), strip = box.querySelector('.num i');
  strip.innerHTML = Array.from({ length: 101 }, (_, i) => `<b>${i}%</b>`).join('');
  let way = 0; const measure = () => { way = innerWidth - run.offsetWidth - 2 * run.offsetLeft; }; measure();
  const at = (p, sign) => `translate3d(${(way * p * sign / 100).toFixed(2)}px, 0, 0)`; // plain pixels: with var() or vw the browser would not run these by itself
  // where the aircraft is now, by the real clock: after a freeze the page's own animation clock is still seconds behind what is on the screen
  let from = 0, to = 0, t1 = 0, span = 1, curve = [0, 0, 1, 1], anims = [];
  const now = () => { const k = Math.min(1, (performance.now() - t1) / span), B = (a, b, u) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u; let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const u = (lo + hi) / 2; if (B(curve[0], curve[2], u) < k) lo = u; else hi = u; } return from + (to - from) * (k >= 1 ? 1 : B(curve[1], curve[3], lo)); };
  // fly to p percent over t milliseconds. Never backwards
  const OUT = [0, 0, 0.58, 1], EVEN = [0.2, 0.7, 0.45, 1], SLOW = [0.08, 0.6, 0.25, 1]; // EVEN keeps creeping on when a stage takes longer than last time
  function fly(p, t, bend) {
    const a = now(); p = Math.max(a, Math.min(100, p)); const was = anims; from = a; to = p; t1 = performance.now(); span = Math.max(1, t); curve = bend;
    const o = { duration: span, easing: `cubic-bezier(${bend})`, fill: 'both' }, i = Math.floor(a), j = Math.floor(p + 1e-6), row = (n) => `translate3d(0, ${(-n / 101 * 100).toFixed(4)}%, 0)`, w = (n) => (p > a ? Math.min(1, Math.max(0, (n - a) / (p - a))) : 1);
    const N = [{ transform: row(i), offset: 0, easing: 'step-end' }]; for (let n = i + 1; n <= j; n++) N.push({ transform: row(n), offset: w(n), easing: 'step-end' }); N.push({ transform: row(j), offset: 1 }); // the number changes as the aircraft passes each percent
    anims = [run.animate([{ transform: at(a, 1) }, { transform: at(p, 1) }], o), smoke.animate([{ transform: at(a, -1) }, { transform: at(p, -1) }], o), strip.animate(N, o)]; // the smoke stays where it was left in the air
    was.forEach((q) => q.cancel()); box.setAttribute('aria-valuenow', Math.round(p));
  }
  fly(0, 1, OUT); const sized = () => { measure(); fly(to, Math.max(1, t1 + span - performance.now()), EVEN); }; addEventListener('resize', sized);

  // ---------- the photographs. The next one is asked for only when it is nearly its turn, and after the game's own files in the queue
  const shots = box.querySelector('.shots'), small = innerWidth < innerHeight || Math.max(innerWidth, innerHeight * 16 / 9) * Math.min(devicePixelRatio || 1, 2) <= 2150, HOLD = 5500;
  let cur = 0, idx = ((mem.shot | 0) % SHOTS.length + SHOTS.length) % SHOTS.length, over = false, timer = 0, shownAt = 0; const first = idx;
  function show(first) {
    const s = SHOTS[idx], d = document.createElement('div'), im = new Image(); d.className = 'shot'; d.innerHTML = `<span>${s[1]}</span>`; idx = (idx + 1) % SHOTS.length;
    im.alt = ''; im.style.objectPosition = s[2] + '% 50%'; im.fetchPriority = first ? 'auto' : 'low';
    if (first) { shots.style.backgroundImage = `url(data:image/webp;base64,${s[3]})`; shots.style.backgroundPosition = s[2] + '% 50%'; }
    im.onload = () => (im.decode ? im.decode().catch(() => 0) : Promise.resolve()).then(() => {
      if (over) return; const t = performance.now(), wait = first ? 0 : Math.max(0, shownAt + HOLD - t); shownAt = t + wait; d.prepend(im); shots.appendChild(d);
      d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: first ? 500 : 1400, delay: wait, fill: 'both', easing: 'ease-in-out' });
      if (!calm) im.animate([{ transform: 'scale(1.05) translate3d(0.8%, 0, 0)' }, { transform: 'scale(1) translate3d(0, 0, 0)' }], { duration: 16000, delay: wait, fill: 'both', easing: 'ease-out' });
      if (!cur) timer = setTimeout(() => show(), wait + HOLD - 2500);
    });
    im.src = 'img/loading/' + s[0] + (small ? '-s' : '') + '.webp?v=2';
  }
  show(true);

  // ---------- the stages
  const took = {}; let t0 = performance.now(); const began = t0;
  function enter(name) {
    const i = STAGES.findIndex((s) => s[0] === name), t = performance.now(); if (i <= cur) return;
    took[STAGES[cur][0]] = t - t0; cur = i; t0 = t; if (old[name]) fly(ends[i] - 0.4, ms[i] * 2, EVEN); else fly(ends[i] - 0.4, ms[i] * 6, SLOW); // the first start here: no telling how long it takes
  }
  // the download: a file counts half when it has arrived and half when it has run. The big ones by their size on the way (kilobytes)
  const KB = { 'peopledata.js': 1900, 'crewdata.js': 540, 'levantdata.js': 340, 'towndata.js': 340, 'airportdata.js': 340, 'f16jodata.js': 300, 'three.min.js': 170, 'game.js': 0 }, weight = (u) => { const n = u.split('?')[0].split('/').pop(); return n in KB ? KB[n] : 14; };
  const list = () => Array.from(document.scripts).filter((s) => s.src); let got = 0; const seen = new Set();
  let all = Object.values(KB).reduce((a, b) => a + b, 0) + 68 * 14;
  function count(key, w) { if (cur || seen.has(key)) return; seen.add(key); got += w; const p = ends[0] * Math.min(1, got / (all * 2)); if (p > to + 0.3) fly(p, 450, OUT); }
  let eyes = null; try { eyes = new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (/\.js(\?|$)/.test(e.name)) count('d' + e.name, weight(e.name)); })); eyes.observe({ type: 'resource', buffered: true }); } catch (e) { /* no matter */ }
  const ran = (e) => { const s = e.target; if (!s || s.tagName !== 'SCRIPT' || !s.src) return; count('r' + s.src, weight(s.src)); };
  document.addEventListener('load', ran, true);
  document.addEventListener('DOMContentLoaded', () => { all = list().reduce((a, s) => a + weight(s.src), 0); });

  // wait until the browser has taken over the animations (a few hundredths of a second), or nothing at all in a hidden tab
  const drawn = () => new Promise((ok) => { if (document.hidden) { ok(); return; } const t = setTimeout(ok, 1000); Promise.all(anims.map((q) => q.ready)).catch(() => 0).then(() => requestAnimationFrame(() => { clearTimeout(t); setTimeout(ok, 0); })); });
  let open = null;
  window.Loading = {
    over: new Promise((ok) => { open = ok; }), // kept once the game has started: work that can wait waits for this
    // js/game.js freezes the page while it starts the graphics, so it is run only once the screen is ready for that
    // Nothing can be fetched and shown during the freeze either: the photographs it will need are asked for now, and each knows when to appear
    game(src) { enter('build'); clearTimeout(timer); for (let n = Math.min(3, Math.ceil(ms[1] / HOLD)); n > 0; n--) show(); drawn().then(() => { const s = document.createElement('script'); s.src = src; document.body.appendChild(s); }); },
    // the game is ready: reach 100, fly off, and leave. The menu can be used at once
    done() {
      if (over) return; const t = performance.now(); took[STAGES[cur][0]] = t - t0; over = true; removeEventListener('resize', sized); clearTimeout(timer); if (eyes) eyes.disconnect(); document.removeEventListener('load', ran, true);
      const m = {}; STAGES.forEach((s) => { if (took[s[0]] != null) m[s[0]] = Math.round(took[s[0]]); }); try { localStorage.setItem(KEY, JSON.stringify({ ms: m, shot: (first + 1) % SHOTS.length, all: Math.round(t - began) })); } catch (e) { /* no save */ }
      fly(100, 260, OUT); box.classList.add('done');
      const end = () => { box.classList.add('hidden'); box.replaceChildren(); };
      if (!calm) box.querySelector('.jet').animate([{ transform: 'none' }, { transform: 'translate3d(60vw, -7vh, 0) rotate(-7deg)' }], { duration: 650, delay: 240, easing: 'ease-in', fill: 'both' });
      box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 380, easing: 'ease-in', fill: 'both' }); setTimeout(end, 950); setTimeout(open, 960);
    }
  };
})();
