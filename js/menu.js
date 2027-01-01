// The menus in front of the hangar: main menu, mode choice, aircraft choice and story, one screen at a time; also the settings window and the
// short help shown in flight. What the choices mean (saves, prices, starting a flight) stays in game.js, which hands itself over in init().
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), BACK = { modes: 'home', plane: 'modes', story: 'home' };
  const TITLES = { modes: 'Choose a mode', plane: 'Choose your aircraft', story: 'The Lantern War' };
  const KEYS = { home: '↑ ↓ and Enter to choose · drag to look around', modes: '← → and Enter to choose · Esc back', plane: 'Arrows change the aircraft · Enter starts · Esc back · drag to look around · L lights', story: '↑ ↓ chapter · Enter starts · Esc back' };
  const SHORT = { f16: 'F-16', f16jo: 'F-16 Jordan', a320: 'A320', su27: 'Su-27', a10: 'A-10', f35: 'F-35', f22: 'F-22', su47: 'Su-47', x29: 'X-29', f117: 'F-117', x15: 'X-15', f14: 'F-14', xb70: 'XB-70', concorde: 'Concorde', a380: 'A380', b747: '747', su57: 'Su-57', mig29: 'MiG-29', rafale: 'Rafale', typhoon: 'Typhoon', j20: 'J-20', b52: 'B-52', b1: 'B-1B', tu160: 'Tu-160', b2: 'B-2', sr71: 'SR-71', an225: 'An-225', apache: 'AH-64 Apache', blackhawk: 'Black Hawk', chinook: 'CH-47 Chinook', h145: 'H145 rescue', jetranger: 'Bell 206', raider: 'S-97 Raider', x3: 'X³', rocket: 'Moon rocket', beluga: 'BelugaXL' };
  const COLS = 3;
  G.flag = (s) => 'img/flags/' + s.origin.toLowerCase() + '.svg'; // a new country needs its flag there (4 x 3)
  let api = null, tiles = [];
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  const M = G.Menu = {
    view: 'home',
    shift: { home: [0.17, 0.02], modes: [0, 0.13], story: [0.13, 0], plane: [0, 0] }, // how far the aircraft moves right and up, in screens, to stand clear of each menu
    init(a) {
      api = a;
      $('planes').innerHTML = G.AIRCRAFT.map((s, i) => `<button class="pl" data-i="${i}"><img src="img/planes/${s.id}.webp" alt="" width="240" height="132" draggable="false"><img class="flag" src="${G.flag(s)}" alt="${s.origin}" draggable="false"><b>${SHORT[s.id] || s.name}</b><em></em></button>`).join('');
      tiles = Array.from($('planes').children); tiles.forEach((b, i) => { b.onclick = () => api.select(i); });
      $('goStory').onclick = () => { api.setMode('story'); M.go('story'); }; $('goModes').onclick = () => M.go('modes'); $('goSettings').onclick = $('btnSettings').onclick = $('btnSettings2').onclick = () => M.settings();
      $('btnBack').onclick = () => M.back();
      document.querySelectorAll('.mode').forEach((b) => { b.onclick = () => M.mode(b.dataset.mode); });
      $('btnMore').onclick = () => M.more(!M.moreOpen());
      // after a mouse click the keys go back to the menu, instead of pressing the same button again
      $('hangar').addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail > 0) b.blur(); });
      document.querySelectorAll('#setTabs button').forEach((b) => { b.onclick = () => M.settings(b.dataset.tab); });
      document.querySelectorAll('#unitPick button').forEach((b) => { b.onclick = () => { api.units(b.dataset.u); M.settings('game'); }; });
      $('sSound').onchange = () => api.mute(); $('btnSettingsClose').onclick = () => show('settings', false);
      $('btnHelpAll').onclick = () => { if (api.g.state === 'fly' || api.g.state === 'walk') api.press('KeyP'); M.settings('controls'); };
      M.go('home');
    },
    go(v) {
      api.wingOff(); M.view = v; $('hangar').dataset.view = v; $('viewTitle').textContent = TITLES[v] || ''; $('keysNote').textContent = KEYS[v];
      (v === 'story' ? $('storyPanel') : $('planeCard')).append($('go')); M.more(false); if (api.g.state === 'hangar') api.modeUI();
      if (v === 'home') $('goStory').focus({ preventScroll: true }); else if (v === 'modes') { const b = document.querySelector('.mode[data-mode="' + api.save.mode + '"]') || document.querySelector('.mode'); b.focus({ preventScroll: true }); } else if (document.activeElement) document.activeElement.blur();
    },
    back() { if (M.view === 'plane' && M.moreOpen()) M.more(false); else if (BACK[M.view]) M.go(BACK[M.view]); },
    // a mode was chosen: on to the aircraft, with one that can fly it
    mode(md) {
      api.setMode(md); M.go('plane'); const ok = (s) => api.owns(s.id) && !api.unfit(s, md);
      if (!ok(G.AIRCRAFT[api.idx])) { const i = G.AIRCRAFT.findIndex(ok); if (i >= 0) api.select(i); }
    },
    // time, weather and day length, folded away under the flight options; nobody has to open them
    moreOpen: () => !$('moreOpts').classList.contains('hidden'),
    more(on) { show('moreOpts', on); $('btnMore').setAttribute('aria-expanded', on); $('btnMore').firstElementChild.textContent = on ? 'Less' : 'More'; if (on) $('planeCard').scrollTop = 1e4; },
    reveal() { if (M.view === 'plane' && tiles[api.idx]) tiles[api.idx].scrollIntoView({ block: 'nearest' }); },
    refresh() {
      const md = api.save.mode;
      tiles.forEach((b, i) => {
        const s = G.AIRCRAFT[i], own = api.owns(s.id), no = md !== 'story' && api.unfit(s, md);
        b.classList.toggle('on', i === api.idx); b.setAttribute('aria-pressed', i === api.idx); b.classList.toggle('lock', !own); b.classList.toggle('no', !!no); b.title = s.name + ', ' + s.origin + (no ? '. ' + no : ''); b.querySelector('em').textContent = own ? '' : s.price >= 1e6 ? '$' + s.price / 1e6 + 'M' : '$' + s.price / 1e3 + 'K';
      });
      M.reveal();
    },
    items() { return Array.from(document.querySelectorAll(M.view === 'home' ? '#home .item' : '#modes .item')); },
    step(d) { const l = M.items(), i = l.indexOf(document.activeElement); l[i < 0 ? 0 : (i + d + l.length) % l.length].focus(); },
    key(code, target) {
      const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[code], ud = code === 'ArrowUp' || code === 'ArrowDown';
      if (code === 'Escape') M.back();
      else if (M.view === 'home' || M.view === 'modes') { if (d) M.step(d); else if (code === 'Enter' && M.items().indexOf(document.activeElement) < 0) M.step(0); }
      else if (d) { if (M.view === 'plane') M.plane(ud ? d * COLS : d, ud); else if (ud) G.Story.pick(d); }
      else if (code === 'Enter' && !$('btnStart').disabled && !(target && /^(SELECT|BUTTON|INPUT)$/.test(target.tagName))) $('btnStart').click();
    },
    plane(d, row) { const n = api.idx + d; if (row && (n < 0 || n >= G.AIRCRAFT.length)) return; api.select(n); },
    pad(what) {
      if (what === 'back') M.back();
      else if (what !== 'ok') M.key({ left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }[what]);
      else if (M.view === 'home' || M.view === 'modes') { const l = M.items(); (l.indexOf(document.activeElement) < 0 ? l[0] : document.activeElement).click(); }
      else if (!$('btnStart').disabled) $('btnStart').click();
    },

    // ---------- settings
    settingsOpen: () => !$('settings').classList.contains('hidden'),
    settings(tab) {
      if (tab) M._tab = tab; tab = M._tab || 'game'; api.syncGfxUI(); $('sSound').checked = !G.audio.muted;
      document.querySelectorAll('#setTabs button').forEach((b) => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-pressed', b.dataset.tab === tab); });
      document.querySelectorAll('#settings .pane').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== tab));
      document.querySelectorAll('#unitPick button').forEach((b) => { const on = (b.dataset.u === 'metric') === G.units.metric; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      show('settings', true);
    },

    // ---------- the short help: only the keys that matter where the player is now
    help(on) {
      show('help', on); if (!on) return; const g = api.g, s = g.spec || {}; let rows, tip = '';
      if (g.state === 'walk') {
        rows = G.Car.driving ? [['W / S', 'Drive / brake'], ['A / D', 'Steer'], ['Space', 'Handbrake'], ['V', 'Change view'], ['L / F', 'Headlights / horn'], ['E', 'Get out']] : [['W A S D', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['V', 'Change view'], ['E', 'Get in']];
      } else if (s.rocket) { rows = [['T', 'Launch, autopilot, park it, fly home'], ['W A S D', 'Fly or park it yourself'], ['Shift / Z', 'Engine up / down'], ['V', 'Landing camera']]; tip = 'Press T and it flies to the Moon and lands. Touch W A S D whenever you want to fly.'; }
      else if (s.drop) { rows = [['Enter', 'Drop from the B-52'], ['T', 'Autopilot, fly home, land it for me'], ['W A S D', 'Fly it yourself'], ['Shift / Z', 'Engine up / down'], ['G', 'Skids, for the landing'], ['B', 'Speed brakes'], ['V', 'Change view']]; tip = 'Press Enter to drop. It flies to the edge of space and back by itself; touch W A S D whenever you want to fly.'; }
      else if (s.heli) {
        rows = [['Shift / Z', 'Up / down'], ['W / S', 'Forward / slow down, back'], ['A / D', 'Turn left / right'], ['Q / E', 'Turn on the spot'], ['B', 'Brake to a hover']];
        if (s.weapons && s.weapons.length) rows.push(['Space', 'Fire'], ['X', 'Gun, rockets, missiles']); if (s.flares) rows.push(['C', 'Flares']); rows.push(['V', 'Change view']);
        tip = g.flight && g.flight.onGround ? 'To take off, hold Shift. Let go of the keys and it hovers by itself. To land, hold Z: anywhere flat will do, a roof too.' : 'Let go of the keys and it hovers by itself.';
      } else {
        rows = [['Shift / Z', 'Throttle up / down'], ['S / W', 'Nose up / down'], ['A / D', 'Roll left / right'], ['G', 'Landing gear'], ['F', 'Flaps'], ['B', 'Brakes']];
        if (s.weapons && s.weapons.length) rows.push(['Space', 'Drop a bomb']); if (s.flares) rows.push(['C', 'Flares']); rows.push(['V', 'Change view']);
        if (g.flight && g.flight.onGround) tip = 'To take off, hold Shift, then hold S gently.';
      }
      $('helpRows').innerHTML = rows.map((r) => `<tr><td><kbd>${r[0]}</kbd></td><td>${r[1]}</td></tr>`).join(''); $('helpTip').textContent = tip; show('helpTip', !!tip);
    }
  };
})();
