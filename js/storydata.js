// The Lantern War: chapters, dialogue, quests and film shots of story mode. Everything here is data; js/story.js runs it.
// The plot in short: LANTERN, one machine, guards the skies of every city. Colonel Strake steals it, to prove that no machine should hold such a
// power: on its first night it shot down an airliner with his family aboard, and the report was buried. Then it stops obeying him too.
// A chapter: id (saves use it, never change one), where and place (the map in the menu), cast (aircraft models to fetch early), plane, from (airport)
// or air [x, y, z, heading, speed], steps (built in js/story.js, or a type from js/missions.js and js/aircombat.js), bonus (the 2nd and 3rd star).
// Coordinates are metres in the game world: x east, z south, y up. Colonel Strake, LANTERN and the cast are invented.
(function () {
  'use strict';
  const me = () => { const p = G.game.flight.pos; return [p.x, p.y, p.z]; }, off = (x, y, z) => () => { const p = G.game.flight.pos; return [p.x + x, p.y + y, p.z + z]; };
  const DH = G.DEVHOUSE, CORE = { x: -32500, z: 45500 }, CV = G.CARRIER;
  const sam = (city, i) => () => { const s = G.game.world.sams.filter((q) => q.city === city), q = s[i % s.length]; return [q.x, q.y, q.z]; }; // a defence site, standing or not
  const tube = (city, i) => () => { const w = G.game.world, l = w.sams.filter((q) => q.city === city), p = w.airdef.muzzle(l[i % l.length]); return [p.x, p.y, p.z]; }; // the mouth of one of its launch tubes
  const samOff = (city, i, x, y, z) => () => { const p = sam(city, i)(); return [p[0] + x, p[1] + y, p[2] + z]; };
  const card = (title, text) => ({ top: '#', title, text }), part = (n, title, cam, look) => ({ d: 5.5, music: 'dark', hideMe: true, look, cam, card: { mega: true, top: 'Part ' + n, title } });
  const BLACK = { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }; // Strake's paint
  const runway = (o) => Object.assign({ d: 6, cam: ['on', 'me', [-16, 2.2, -22], [-11, 5, -15], 42] }, o); // the player's aircraft waiting on the runway

  G.STORY = {
    title: 'The Lantern War', core: CORE,
    parts: [{ name: 'The closed sky', from: 'first' }, { name: 'Iron and salt', from: 'wolves' }, { name: 'Master and pupil', from: 'teacher' }, { name: 'No hand on the switch', from: 'mach' }],
    chapters: [
      { // 1
        id: 'first', name: 'First light', place: 'Corvessa', where: [-4200, -4500], cast: ['a320', 'f16'], time: 6.4, plane: 'f16', from: 0, weather: 'clear', level: 1, reward: 60000, par: 480,
        about: 'A routine test flight over Corvessa. Fly the gates, learn the jet, and be home for breakfast.',
        bonus: [['hull', 80, 'Finish with the hull at 80% or better'], ['time', 480, 'Finish in under 8 minutes']],
        intro: [
          { d: 7, music: 'calm', cam: ['pan', [-5200, 900, -2600], [-2400, 640, -3300], [0, 180, -9500], [600, 220, -9500], 48, 42], say: [['NARR', 'Ten years ago the cities of this coast stopped fighting each other.']], act: [{ key: 'a', id: 'a320', from: [-4200, 980, -4400], to: [-1500, 1060, -5600], bob: 0 }] },
          { d: 7, look: 'feed', cam: ['orbit', sam('Corvessa', 1), 62, 20, 0.4, 1.2, 44], say: [['NARR', 'They gave their skies to one machine. Every radar and every missile, under one mind.'], ['NARR', 'They called it LANTERN.']] },
          { d: 7, look: 'warm', cam: ['pan', [DH.x + 62, 13, DH.z + 46], [DH.x + 40, 7, DH.z + 34], [DH.x, 4, DH.z], [DH.x, 4, DH.z], 44, 36], say: [['NARR', 'It never slept, so that everyone else could. Even here, at the little house beside the runway.']], act: [{ key: 'a', id: 'a320', gear: true, from: [150, 90, 1700], to: [10, 210, 700] }] },
          { d: 5.5, look: 'red', music: 'dark', cam: ['pan', [-2600, 420, -4700], [-2300, 420, -5000], [0, 260, -9500], [0, 260, -9500], 40, 34], ev: [[0.2, 'glitch', 0.8], [2.8, 'glitch', 0.7], [4.6, 'glitch', 0.9]], say: [['STRAKE', 'A light can be put out. Or it can be turned round.']] },
          { d: 6, music: 'hero', cam: ['pan', [0, 5200, 6000], [0, 6400, 2000], [-2000, 3800, -14000], [-2000, 4600, -14000], 56, 50], card: { mega: true, top: 'Air Boomber', title: 'The Lantern War' } },
          runway({ music: 'calm', card: card('First light', 'Capital Intl, runway 36. 06:10.'), d: 5 }),
          { d: 5, cut: true, cam: ['on', 'me', [7, 1.6, -13], [5, 2.6, -10], 38], say: [['HADDAD', 'Good morning, Kestrel. Easy one today. Fly the gates, check the jet, and wave to the house on the way out.'], ['ROOK', 'Rook here, already airborne. Try to keep up.']] }
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'Hold Shift for full throttle. Pull back with S or ↓ at about 150 kt. G raises the gear.', wing: 'f16' },
          { type: 'gates', text: 'Fly through the gates', hint: 'A and D roll, S pulls. Follow the marker.', r: 200, pts: [[-900, 330, -2700], [-4000, 460, -1500], [-5200, 560, 2100], [-7900, 620, 300], [-7000, 560, -3600]], music: 'calm',
            radio: [['ROOK', 'Gates are up. Just follow me through.']] },
          { type: 'evade', text: 'Survive the missiles', secs: 42, hint: 'Press C for flares and turn hard across the missile.', site: 'Corvessa', music: 'action',
            film: [
              { d: 3.6, fin: 0.2, music: 'action', look: 'feed', cam: ['orbit', sam('Corvessa', 2), 70, 16, 2.2, 2.7, 46], ev: [[1.4, 'missile', tube('Corvessa', 2), samOff('Corvessa', 2, -1400, 900, 1200), 5]], say: [['ROOK', 'Wait. The Corvessa battery is turning. It is locking on to us!']] },
              { d: 3, cut: true, look: 'red', cam: ['pan', [-1800, 700, -4300], [-1500, 640, -4400], [0, 200, -9500], [0, 200, -9500], 44], ev: [[0, 'glitch', 0.6]], say: [['HADDAD', 'LANTERN is not answering. Kestrel, you are being fired on. Break, break!']] }],
            radio: [['HADDAD', 'Flares with C. Turn across the missile, do not run from it.']], done: [['ROOK', 'I am hit but still flying. What was that?'], ['HADDAD', 'Every city went dark at the same second. Come home, both of you. Now.']] },
          { type: 'land', at: [0], text: 'Land at Capital Intl', hint: 'Under 250 kt: gear G, flaps F twice. Touch down gently, then hold B.', music: 'tense', radio: [['HADDAD', 'Runway 36 is yours. Slow down, gear, flaps, and a gentle hand.']] }
        ],
        outro: [
          { d: 6, music: 'dark', cam: ['on', 'me', [18, 5, 26], [12, 3.4, 18], 44], say: [['OWEIS', 'My name is Samir Oweis. I built LANTERN. It is not broken, pilot. Somebody has stolen it.']] },
          { d: 7, look: 'glitch', cam: ['orbit', sam('Zahrium', 1), 52, 12, 3.6, 4.1, 40], ev: [[0, 'glitch', 0.6]], say: [['STRAKE', 'This is Colonel Strake. The sky is closed. Whatever flies without my word, falls.'], ['ROOK', 'Strake? He taught us both to fly.']] }
        ]
      },
      { // 2
        id: 'lights', name: 'Lights out', place: 'Corvessa, the outer batteries', where: [-1500, -14500], cast: ['f16', 'a320'], time: 9.5, plane: 'f16', from: 0, weather: 'clear', level: 1, reward: 90000,
        about: 'Corvessa\'s own missiles hold the city hostage. Knock out the batteries, then bring Rook home in one piece.',
        bonus: [['hull', 60, 'Finish with the hull at 60% or better'], ['time', 600, 'Finish in under 10 minutes']],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['pan', [-4300, 260, -4200], [-3600, 330, -4300], [0, 200, -9500], [0, 200, -9500], 40, 36], card: card('Lights out', 'Corvessa. Nine million people under a closed sky.') },
          { d: 5, look: 'feed', cam: ['orbit', sam('Corvessa', 0), 58, 18, 0, 0.8, 44], say: [['OWEIS', 'Each battery is a hand of the machine. Cut off the hands round Corvessa and the city is blind to him.']] },
          runway({ cut: true, say: [['HADDAD', 'Three batteries, Kestrel. They are outside the streets, so keep your bombs outside them too.'], ['ROOK', 'I will keep their eyes busy. You drop.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'Full throttle, then pull back at 150 kt.', wing: 'f16' },
          { type: 'destroy', city: 'Corvessa', n: 3, text: 'Destroy the missile sites', hint: 'Fly over a red marker and press Space at RELEASE. X changes the bomb.', music: 'action', kill: true,
            radio: [['ROOK', 'Red markers are the batteries. Wait for the word RELEASE, then let go.']], mid: [['ROOK', 'Good hit! The others are awake now.'], ['OWEIS', 'It is learning how you fly. Change your height.']], done: [['HADDAD', 'Corvessa is free. There are people cheering on the roofs.']] },
          { type: 'escort', id: 'f16', to: [-27000, 5000], secs: 55, dist: 900, site: 'Corvessa', text: 'Bring Rook home', hint: 'Rook is hit and slow. Stay within 900 m of the smoke. Missiles will come for you instead: flares with C.', music: 'tense',
            radio: [['ROOK', 'Something hit me on the way out. I have half an engine and no flares.'], ['HADDAD', 'Kestrel, stay beside Rook. Let the missiles see you first.']], mid: [['ROOK', 'Still flying. Do not go anywhere, please.'], ['STRAKE', 'Kestrel. I remember you. You always pulled too hard and stayed too long.']], done: [['ROOK', 'I can see Dunmarrow. I can make it from here. I owe you one.']] }
        ],
        outro: [
          { d: 6, music: 'calm', look: 'warm', cam: ['pan', [-5200, 420, -3600], [-4300, 560, -3000], [0, 160, -9500], [0, 200, -9500], 46, 40], act: [{ key: 'a', id: 'a320', from: [-4100, 560, -5000], to: [-2600, 700, -4600] }], say: [['NARR', 'That evening the first airliner in three days came in over Corvessa.']] },
          { d: 5, hideMe: true, cam: ['on', 'm', [-22, 5, 26], [-16, 4, 20], 42], act: [{ key: 'm', id: 'f16', from: off(0, 0, 0), to: off(-900, 40, 300), bank: 0.12, bank1: -0.05, trail: true }], say: [['OWEIS', 'One city. He still holds seven. And there are people up there who cannot land.']] }
        ]
      },
      { // 3
        id: 'f880', name: 'Flight 880', place: 'The river west of Corvessa', where: [-20500, -6500], cast: ['rafale', 'a380', 'f16'], time: 17.9, plane: 'rafale', from: 1, weather: 'clear', level: 1, reward: 100000,
        about: 'An A380 with 480 people on board has been circling since noon, blind, mute and low on fuel. Find her, and show her the way home under the radar.',
        bonus: [['alerts', 0, 'Keep the airliner out of the radar'], ['hull', 90, 'Finish with the hull at 90% or better']],
        intro: [
          { d: 7, music: 'sad', look: 'warm', cam: ['on', 'v', [-96, 14, -70], [-70, 8, -92], 44], act: [{ key: 'v', id: 'a380', from: [-26000, 1500, -500], to: [-25200, 1500, -1500], bank: 0.14 }], card: card('Flight 880', 'Somewhere over Dunmarrow. Fuel for 25 minutes.') },
          { d: 6, cut: true, cam: ['on', 'v', [22, 3, -62], [16, 4, -54], 40], act: [{ key: 'v', id: 'a380', from: [-25200, 1500, -1500], to: [-24700, 1500, -2100], bank: 0.14 }], say: [['SALMA', 'This is Flight 880 to anybody. Four hundred and eighty people. Every airfield answers me with a missile lock.']] },
          runway({ cut: true, cam: ['on', 'me', [-9, 2, -14], [-7, 3, -11], 42], say: [['HADDAD', 'LANTERN shoots at anything that comes down without its word. But it cannot see into the river valley.'], ['HADDAD', 'Go up and get her, Kestrel. Her radio hears us badly. She has to see you.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'Full throttle, then pull back at 150 kt.' },
          { type: 'meet', at: [-26000, -3000], dist: 450, secs: 12, text: 'Fly beside Flight 880', hint: 'Follow the column of light. Come within 450 m of her and stay there. B slows you down.', music: 'sad', radio: [['HADDAD', 'She is turning circles north of the field, at 1,500 metres.']], mid: [['SALMA', 'There is a fighter on my wing. Please tell me you are one of the good ones.'], ['SALMA', 'You waved. I have never been so glad to see anybody wave. I am following you, little one.']] },
          { type: 'lead', keep: true, r: 800, under: 620, site: 'Corvessa', text: 'Lead her down the river', hint: 'She flies where you flew. Over the lake, then down the valley. Stay low and do not run away from her.', music: 'tense',
            pts: [[-22200, 900, -11300], [-17800, 380, -8800], [-14600, 330, -4600], [-11200, 300, -900], [-6300, 280, 1900]], radio: [['HADDAD', 'Bring her down over the lake, then follow the water. Below 600 metres she is invisible.']],
            mid: [['SALMA', 'I have not flown this low since flying school. My passengers are applauding. I think they are applauding.'], ['STRAKE', 'Somebody is in the valley. I can hear the engines. Who is that?'], ['SALMA', 'Trees. I can see individual trees.'], ['HADDAD', 'The last bend. The runway is right behind it.']], done: [['SALMA', 'Runway in sight! I can see it! I can see the runway!']] }
        ],
        outro: [
          { d: 7, music: 'hero', look: 'warm', hideMe: true, cam: ['pan', [-120, 6, 1000], [-105, 8, 900], [0, 40, 2000], [0, 12, 1060], 34, 48], act: [{ key: 'v', id: 'a380', gear: true, from: [0, 62, 2250], to: [0, 8, 1050], pitch: 0.07, bob: 0 }], say: [['SALMA', 'Flight 880, runway under the wheels. Fuel for four minutes. I would like to buy that pilot a coffee.']] },
          { d: 7, look: 'glitch', hideMe: true, cam: ['orbit', sam('Brackhollow', 0), 60, 15, 1.2, 1.8, 42], ev: [[0, 'glitch', 0.6]], say: [['STRAKE', 'An airliner. You brought down an airliner, alive.'], ['STRAKE', 'Ten years too late, Kestrel. But well done.'], ['ROOK', 'Ten years too late for what?']] }
        ]
      },
      { // 4
        id: 'radar', name: 'Below the radar', place: 'Brackhollow and the Velmaris gap', where: [-40500, -27500], cast: ['f35'], time: 17.2, plane: 'f35', air: [-50500, 260, -4500, -0.25], weather: 'clear', level: 2, reward: 110000,
        about: 'Slip through the mountains west of Brackhollow, under the radar, and photograph the relays that carry Strake\'s orders.',
        bonus: [['alerts', 0, 'Never be seen by the radar'], ['time', 420, 'Finish in under 7 minutes']], relays: [[-39300, -26500], [-38700, -34300]],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['pan', [-52000, 1900, -3500], [-51000, 1500, -5500], [-45000, 900, -18000], [-45000, 700, -18000], 50, 44], card: card('Below the radar', 'The Velmaris gap. No lights, no radio.') },
          { d: 5, cam: ['on', 'a', [-26, 5, -14], [-19, 2, -22], 40], act: [{ key: 'a', id: 'f35', from: [-50600, 700, -5000], to: [-49900, 640, -6900], bank: 0.25, bank1: -0.15, trail: true }], say: [['HADDAD', 'You have the F-35 for this one. Stay under 350 metres and the radar sees only hills.']] },
          { d: 5, look: 'feed', cam: ['orbit', [-39300, 30, -26500], 90, 34, 0.5, 1.2, 44], say: [['OWEIS', 'These masts pass his orders from city to city. Get me a picture of each and I can follow the signal home.']] }
        ],
        steps: [
          { type: 'reach', text: 'Fly the gap, stay low', hint: 'Keep under 350 m above the ground. The bar shows how much the radar can see.', under: 350, r: 900, music: 'tense', pts: [[-48000, 220, -13000], [-46900, 420, -18500], [-44200, 220, -22500]],
            radio: [['HADDAD', 'Radio quiet from here. Hug the ground.']] },
          { type: 'photo', text: 'Photograph the relays', hint: 'Fly past each mast, close and low. The camera fires by itself.', under: 350, r: 620, pts: [[-39300, 90, -26500], [-38700, 90, -34300]],
            radio: [['OWEIS', 'First mast ahead, just west of the city.']], mid: [['OWEIS', 'Beautiful. I can read the plate on the dish. One more.']], done: [['OWEIS', 'I have it! The signal goes south, into the desert. Get out of there.']] },
          { type: 'evade', text: 'Get away', secs: 30, hint: 'They have seen you. Flares with C, full throttle.', site: 'Brackhollow', music: 'action', radio: [['STRAKE', 'There you are, little bird. Smile for my camera.']], done: [['HADDAD', 'You are clear. Now get over the mountains before they wake up the rest.']] },
          { type: 'gates', text: 'Escape through the mountain pass', hint: 'Over the ridge to the east, gate by gate. Climb early, then dive down the far side.', r: 230, music: 'action', site: 'Brackhollow', shots: [6],
            pts: [[-32500, 320, -34500], [-27500, 820, -33700], [-24000, 1580, -33800], [-21300, 2380, -34000], [-19000, 1250, -34100], [-14500, 380, -35700]],
            radio: [['HADDAD', 'The runway at Northpoint is dark. Come over the pass, low, so nobody can follow you.']], mid: [['HADDAD', 'Good. Now the climb.'], ['OWEIS', 'I am reading the pictures while you fly. Please do not shake them.'], ['HADDAD', 'That is the top. Down the other side, quickly.']], done: [['HADDAD', 'Nobody behind you. Well flown, Kestrel.']] }
        ],
        outro: [{ d: 7, music: 'dark', hideMe: true, cam: ['on', 'm', [24, 7, -30], [18, 5, -22], 42], act: [{ key: 'm', id: 'f35', from: off(0, 0, 0), to: off(1300, 30, -120), bank: 0.12, bank1: -0.05, trail: true }], say: [['OWEIS', 'South, past Qasmira. There is nothing on the map there. That is how I know it is him.'], ['HADDAD', 'It has to wait. Strake just turned his radars on the hospital at Northpoint.']] }]
      },
      { // 5
        id: 'mercy', name: 'Mercy flight', place: 'Northpoint to Dunmarrow', where: [-9500, -35000], cast: ['a320', 'f16'], time: 14, plane: 'a320', from: 2, weather: 'storm', toward: 'Dunmarrow', level: 1, reward: 130000,
        about: 'One hundred and twelve patients, one airliner, and a thunderstorm between you and safety. No weapons. Fly it gently.',
        bonus: [['soft', 2, 'Touch down softer than 400 ft/min'], ['hull', 95, 'Bring the aircraft in without damage']],
        intro: [
          { d: 6, music: 'sad', look: 'cold', cam: ['on', 'me', [-44, 7, -50], [-34, 12, -36], 44], card: card('Mercy flight', 'Northpoint. 112 patients on board.') },
          { d: 6, cut: true, cam: ['on', 'me', [26, 3, -8], [22, 5, -20], 40], say: [['SALMA', 'They told me you were short of airline pilots. I have the right-hand seat. You fly, I will talk to the children.'], ['HADDAD', 'The storm is the only thing hiding you from his radars. You go through it or under it, never round.'], ['ROOK', 'I am on your wing the whole way. Nobody touches you.']] }
        ],
        steps: [
          { type: 'takeoff', text: 'Take off with the patients', hint: 'She is heavy. Full throttle, and pull back softly at 150 kt.', wing: 'f16' },
          { type: 'reach', text: 'Cross the storm', hint: 'Climb to about 2,000 m, clear of the hills.', r: 2200, pts: [[-7500, 2000, -21000], [-14500, 2200, -7500]], music: 'sad', radio: [['ROOK', 'Smooth hands, Kestrel. They have had a bad enough week.']], mid: [['SALMA', 'I told the children the lightning is taking their photograph. Now they all want to sit by a window.']] },
          { type: 'land', at: [1], text: 'Land at Dunmarrow AB', hint: 'Below 230 kt: gear G, flaps F twice. Aim for a soft touch.', music: 'calm', radio: [['HADDAD', 'Dunmarrow has every ambulance in the province waiting. Bring them in softly.']] }
        ],
        outro: [
          { d: 7, music: 'sad', look: 'warm', cam: ['on', 'me', [38, 9, -44], [28, 6, -34], 42], say: [['NARR', 'They walked down the steps one by one. A small girl stopped to salute the aeroplane.'], ['ROOK', 'All right. Now I am angry.']] }]
      },
      { // 6
        id: 'wolves', name: 'Wolves at dawn', place: 'The carrier, in open water', where: [18500, 2500], cast: ['f14', 'mig29'], time: 6.3, plane: 'f14', from: 7, weather: 'clear', level: 2, reward: 150000, weapons: [{ type: 'mk82', count: 12 }, { type: 'gbu12', count: 8 }],
        about: 'The carrier is the only airfield Strake cannot reach by road. So he sends boats, fast ones, out of the sunrise.',
        bonus: [['alerts', 0, 'Let no boat reach the carrier'], ['time', 600, 'Finish in under 10 minutes']],
        intro: [
          part('two', 'Iron and salt', ['pan', [CV.x + 1500, 14, CV.z + 2600], [CV.x + 1200, 60, CV.z + 2300], [CV.x - 4000, 120, CV.z - 9000], [CV.x - 4000, 200, CV.z - 9000], 50, 46], 'cold'),
          { d: 6, music: 'calm', look: 'warm', cam: ['pan', [CV.x - 360, 26, CV.z + 420], [CV.x - 300, 40, CV.z + 250], [CV.x, 20, CV.z], [CV.x + 20, 20, CV.z - 60], 46, 42], card: card('Wolves at dawn', 'Aboard the carrier. 06:18. A flat sea.') },
          { d: 6, cam: ['pan', [CV.x + 5200, 9, CV.z - 2400], [CV.x + 5000, 6, CV.z - 2300], [CV.x, 20, CV.z], [CV.x, 20, CV.z], 30, 24], look: 'red', music: 'dark', ev: [[0.3, 'glitch', 0.6]], say: [['STRAKE', 'A ship is a city that can run away. Let us see how fast.']] },
          runway({ cut: true, music: 'tense', cam: ['on', 'me', [10, 2, -16], [8, 3.4, -12], 42], say: [['HADDAD', 'Small boats, fast, coming from the sun. Each one carries a missile with this ship\'s name on it. Three of those and we are all swimming.'], ['ROOK', 'I would come, but somebody took my engine.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Launch from the carrier', hint: 'Hold Shift. The catapult does the rest. Pull up when you leave the deck.' },
          { type: 'boats', reach: 1500, lose: 3, text: 'Stop the boats', hint: 'Put the aim point a little ahead of a boat and let go at RELEASE. The carrier holds a laser on them and leads your bombs in.', music: 'action',
            waves: [{ n: 3, type: 'attack', a: 1.25, d: 7600, speed: 14, hp: 1 }, { n: 3, type: 'gofast', a: -0.35, d: 7200, speed: 15, hp: 0.5 }], radio: [['HADDAD', 'Three contacts in the east. Seven kilometres and closing.']], mid: [['HADDAD', 'More of them, from the north! Small and very quick!']], done: [['HADDAD', 'The sea is clear. I can hear the whole deck cheering.']] },
          { type: 'hunt', missiles: 6, text: 'Shoot down the two fighters', hint: 'Point your nose at one until it is boxed, wait for LOCK, then Space. If a missile comes for you: C, and turn hard.', music: 'duel', waves: [[{ id: 'mig29', d: 6500, a: 0.5, up: 500, skill: 0.1, flares: 0 }, { id: 'mig29', d: 7300, a: 0.65, up: 700, skill: 0.15, flares: 1 }]],
            radio: [['HADDAD', 'Two aircraft behind the boats. You have missiles of your own this time. Use them.']], mid: [['ROOK', 'One down! I am watching this from the bridge. It is better than television.']], done: [['HADDAD', 'Both down. Come home, Kestrel. They have made breakfast.']] },
          { type: 'land', at: ['cv', 0], text: 'Land on the carrier, or at Capital Intl', hint: 'Gear G, flaps F twice. The carrier catches you with a wire; Capital Intl is longer and kinder.', music: 'calm' }
        ],
        outro: [{ d: 8, music: 'hero', look: 'warm', cam: ['pan', [CV.x + 190, 40, CV.z + 330], [CV.x + 130, 46, CV.z + 260], [CV.x, 24, CV.z + 40], [CV.x, 24, CV.z], 46], say: [['HADDAD', 'Those boats were steered from out here. Somebody is relaying his voice, and we never saw a ship.'], ['OWEIS', 'Then it is under the water.']] }]
      },
      { // 7
        id: 'sea', name: 'Iron sea', place: 'Fifteen kilometres offshore', where: [13800, -9500], cast: ['f35'], time: 10.5, plane: 'f35', from: 7, weather: 'rain', level: 2, reward: 160000,
        about: 'A submarine carries LANTERN\'s signal out to sea. Launch from the carrier, wait for it to rise, and sink it.',
        bonus: [['bombs', 6, 'Use 6 bombs or fewer'], ['time', 420, 'Finish in under 7 minutes']],
        intro: [
          { d: 6, music: 'tense', cam: ['pan', [CV.x + 420, 46, CV.z + 360], [CV.x + 300, 30, CV.z + 120], [CV.x, 20, CV.z], [CV.x, 20, CV.z - 60], 46, 42], card: card('Iron sea', 'Aboard the carrier, 15 km offshore.') },
          { d: 6, look: 'feed', ev: [[0, 'call', () => { const q = G.game.subs[1]; q.alive = true; q.t = 88; q.m.rotation.set(0, 0, 0); }]], cam: ['orbit', () => { const p = G.game.subs[1].m.position; return [p.x, 2, p.z]; }, 150, 26, 0.3, 1.1, 44], say: [['OWEIS', 'His voice crosses the water through a submarine. It comes up to send, then it hides again.']] },
          runway({ cut: true, cam: ['on', 'me', [9, 2, -14], [7, 3, -11], 42], say: [['HADDAD', 'When it rises you have under a minute. The marker already leads it. Put the bombs there.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Launch from the carrier', hint: 'Hold Shift. The catapult does the rest. Pull up when you leave the deck.' },
          { type: 'sub', text: 'Sink the submarine', hint: 'It rises when you come near. Drop when the pipper sits on it.', music: 'action', kill: true, radio: [['HADDAD', 'Contact 12 km north. It is still under. Get close and it will have to send.']], mid: [['OWEIS', 'It is coming up! Now, Kestrel, now!']], done: [['OWEIS', 'His signal is gone from the coast. He has to shout now, and I can hear where from.']] },
          { type: 'land', at: ['cv', 0], text: 'Land on the carrier, or at Capital Intl', hint: 'The carrier catches you with a wire. Capital Intl is longer and kinder.', music: 'calm' }
        ],
        outro: [{ d: 7, music: 'dark', look: 'glitch', cam: ['pan', [CV.x - 260, 22, CV.z + 300], [CV.x - 200, 34, CV.z + 220], [CV.x, 24, CV.z], [CV.x, 24, CV.z], 44], ev: [[0, 'glitch', 0.6]], say: [['STRAKE', 'You sink a boat and call it a victory. I have a hundred launchers, Kestrel, and every one of them has wheels.'], ['HADDAD', 'He is moving them by road. Find me something slow and angry to fly.']] }]
      },
      { // 8
        id: 'road', name: 'The long road', place: 'The mountain road north of Zerindal', where: [-35500, 20500], cast: ['a10', 'f16'], time: 17.9, plane: 'a10', air: [-44500, 600, 26500, -1.4, 150], weather: 'clear', level: 2, reward: 170000,
        about: 'Six vehicles are on the road to Dunmarrow, where the patients are. Once they reach the pass nobody will find them again. Take the A-10 and stop them.',
        bonus: [['hull', 60, 'Finish with the hull at 60% or better'], ['time', 360, 'Finish in under 6 minutes']],
        intro: [
          { d: 6.5, music: 'tense', look: 'warm', cam: ['orbit', () => G.Missions.parade([[-35700, 23700], [-27300, 8700]], 900, 13.5), 40, 8, 2.15, 2.5, 44], card: card('The long road', 'Forty launch tubes, driving into the evening.') },
          { d: 6, cam: ['on', 'v', [-22, 3, -20], [-12, 2, -24], 42], act: [{ key: 'v', id: 'a10', from: [-46500, 620, 26900], to: [-45600, 600, 26700], bank: 0.2, bank1: -0.1 }], say: [['HADDAD', 'They brought four launchers, and two lorries that keep them running. On the road they cannot use their big radar. They can still shoot.'], ['ROOK', 'I love that aeroplane. It is a tractor that hates people.']] }
        ],
        steps: [
          { type: 'convoy', road: [[-35700, 23700], [-27300, 8700]], skip: 900, n: 6, speed: 13.5, len: 5600, text: 'Stop the column', hint: 'Fly along the road, not across it, and let go at RELEASE. The bar is how close they are to the pass.', music: 'action',
            radio: [['HADDAD', 'The column of light is on the first one. Dust on the road behind it.']], mid: [['ROOK', 'That one is scrap. Lovely.'], ['STRAKE', 'Drivers, keep your distance from each other. Keep driving.'], ['HADDAD', 'Half of them gone. Keep going, Kestrel.'], ['ROOK', 'They are leaving the lorries and running. Let the men run.'], ['HADDAD', 'One more!']], done: [['HADDAD', 'The road is empty. Dunmarrow can sleep tonight.']] },
          { type: 'evade', text: 'Get out of there', secs: 30, site: 'Zerindal', hint: 'The batteries of Zerindal heard that. Flares with C, and stay low.', music: 'action', radio: [['STRAKE', 'I taught you to look at the whole sky, Kestrel, not only at the road.']], done: [['ROOK', 'Still in one piece. I told you. A tractor.']] }
        ],
        outro: [
          { d: 7, music: 'sad', look: 'warm', hideMe: true, cam: ['on', 'm', [-30, 6, 34], [-20, 4, 26], 42], act: [{ key: 'm', id: 'a10', from: off(0, 0, 0), to: off(-700, 50, -500), bank: 0.1, bank1: -0.05 }], say: [['HADDAD', 'One of the drivers gave himself up. He says they are not afraid of Strake. They are afraid of what sees them from above.'], ['OWEIS', 'Above? Nothing we have flies that high.']] },
          { d: 5.5, music: 'dark', hideMe: true, cam: ['orbit', () => G.Missions.showEye([-20000, 90000, 30000]), 46, -9, 0.5, 0.95, 44], say: [['HADDAD', 'I know something that does.']] }
        ]
      },
      { // 9
        id: 'eye', name: 'The eye above', place: 'The edge of space', where: [2500, 6500], cast: ['x15', 'b52'], time: 12.2, plane: 'x15', from: 0, weather: 'clear', whole: true, core: 'seen', level: 1, reward: 220000,
        about: 'LANTERN watches the whole coast from one satellite. Nobody can shoot that high. But one old rocket aircraft can fly there.',
        bonus: [['hull', 90, 'Bring the X-15 home with the hull at 90% or better'], ['time', 660, 'Finish in under 11 minutes']],
        intro: [
          { d: 7, music: 'wonder', cam: ['on', 'me', [-44, 8, -46], [-34, 2, -36], 46], card: card('The eye above', '14 km up, under the wing of a B-52.') },
          { d: 7, cut: true, cam: ['on', 'me', [13, -1.5, -15], [9, -0.5, -12], 42], say: [['HADDAD', 'She is from 1959. She goes at six times the speed of sound, and she has fuel for ninety seconds.'], ['OWEIS', 'There is a small box of mine under your wing. Carry it past the satellite. The box does the rest.']] },
          { d: 4, cut: true, cam: ['on', 'me', [5, 2, 20], [4, 1, 16], 44], say: [['ROOK', 'Ninety seconds of fuel and then it falls like a brick. Why does nobody ever ask me?']] }
        ],
        steps: [
          { type: 'release', text: 'Drop from the B-52', hint: 'Press Enter. The rocket lights by itself a moment later.', music: 'tense', done: [['ROOK', 'Oh, that is fast. That is really very fast.']] },
          { type: 'orbit', text: 'Climb to the satellite', hint: 'The autopilot flies the climb. Touch W A S D to fly it yourself, T gives it back.', music: 'wonder', radio: [['HADDAD', 'Nose up and hold on. The sky will go black. That is normal.']], mid: [['OWEIS', 'I see it on the plot. You are on the same line. Thirty thousand kilometres of cable on the ground, and this is where it ends. One eye.']],
            pass: (o) => [
              { d: 6.5, music: 'wonder', slow: 0.6, lead: 0.8, cam: ['pan', off(34, 16, 46), off(22, 4, 30), off(-12, 4, -14), off(-20, 8, -26), 50, 40], ev: [[0, 'call', () => { o.visible = true; }]], say: [['LANTERN', 'UNKNOWN AIRCRAFT. ALTITUDE ONE HUNDRED KILOMETRES. NO THREAT. NO THREAT. NO']] },
              { d: 4, cut: true, slow: 0.6, cam: ['pan', off(-40, 5, -52), off(-33, 7, -43), off(-26, 9, -34), off(-26, 9, -34), 44, 34], ev: [[1.6, 'glitch', 0.9], [1.6, 'call', () => o.traverse((m) => { if (m.isMesh && m.material.transparent) m.visible = false; })], [1.6, 'flash', 0.35]], say: [['OWEIS', 'It is blind! Strake is looking at a black screen!']] }],
            done: [['HADDAD', 'Now come home. You have no engine and one try, so make it a good one.'], ['OWEIS', 'Wait. The box copied its memory. There is a date here. Ten years ago, the very first night.']] },
          { type: 'land', at: [0], text: 'Glide home to Capital Intl', hint: 'Press T to head for home, and T again if you want it to land itself. By hand: G for the skids, and only one try.', music: 'calm' }
        ],
        outro: [
          { d: 6, music: 'hero', look: 'warm', cam: ['on', 'me', [20, 4, 22], [14, 2.6, 15], 44], say: [['HADDAD', 'You have been to space and back before lunch.'], ['ROOK', 'Did you see the house from up there?']] },
          { d: 7, music: 'dark', look: 'glitch', cam: ['pan', [CORE.x + 1900, 140, CORE.z + 1300], [CORE.x + 1500, 190, CORE.z + 1000], [CORE.x, 160, CORE.z], [CORE.x, 180, CORE.z], 44], ev: [[0, 'glitch', 0.7]], say: [['STRAKE', 'You put out its eye. Nobody has ever hurt it before. Do you know what it did, Kestrel? It asked me who you are.'], ['STRAKE', 'Come over the sand. Come alone. We should talk, while it still lets me.']] }
        ]
      },
      { // 10
        id: 'teacher', name: 'The teacher', place: 'The desert west of Qasmira', where: [-40500, 24500], cast: ['typhoon', 'su57'], time: 16.6, plane: 'typhoon', air: [-25500, 900, 35500, 1.5], weather: 'clear', core: 'seen', level: 3, reward: 190000,
        about: 'Strake is in the air over the desert in a black Su-57. Stay behind him until Dr. Oweis has read his codes.',
        bonus: [['hull', 60, 'Finish with the hull at 60% or better'], ['time', 420, 'Finish in under 7 minutes']],
        intro: [
          part('three', 'Master and pupil', ['pan', [-57500, 420, 53500], [-56600, 520, 52400], [-50000, 300, 47000], [-50000, 320, 46000], 52, 46], 'warm'),
          { d: 6, music: 'dark', look: 'warm', cam: ['pan', [-29000, 700, 38500], [-30500, 520, 37500], [-36000, 500, 34000], [-40000, 700, 33000], 48, 42], card: card('The teacher', 'West of Qasmira. Clear air, no cover.') },
          { d: 6, music: 'action', cam: ['on', 'v', [-24, 3, -20], [-10, 5, -26], 40], act: [{ key: 'v', id: 'su57', paint: BLACK, from: [-31500, 900, 35200], to: [-33400, 900, 35500], bank: 0.5, bank1: -0.3, ab: true, trail: true }], ev: [[0.1, 'glitch', 0.5]], say: [['STRAKE', 'You came. Good. Let us see what you kept of my lessons.']] },
          { d: 4, cut: true, cam: ['track', 'v', [-34500, 860, 35560], 34, 24], act: [{ key: 'v', id: 'su57', paint: BLACK, from: [-33600, 900, 35500], to: [-35600, 940, 35700], ab: true, trail: true }], say: [['OWEIS', 'Stay close behind him. My receiver on your wing needs forty seconds of his radio.']] }
        ],
        steps: [
          { type: 'chase', text: 'Stay behind Strake', secs: 40, dist: 1700, hint: 'Keep him ahead of you, within 1.7 km. Full throttle to close, B to slow.', music: 'action', radio: [['STRAKE', 'Too hard on the stick. Still.']], mid: [['STRAKE', 'They gave the sky to a machine, Kestrel. I only took back what was ours.'], ['ROOK', 'He is talking because he is worried. Stay on him!']], done: [['OWEIS', 'I have the codes. I have all of them!']] },
          { type: 'evade', text: 'Break away', secs: 34, site: 'Rashadun', hint: 'He has called the batteries. Flares with C.', music: 'action', radio: [['STRAKE', 'Lesson over. Every battery in Rashadun is looking at you now.']], done: [['HADDAD', 'Our people on the ground opened Rashadun Intl for you.']] },
          { type: 'land', at: [6, 5], limp: 0.5, text: 'Land with a damaged engine', hint: 'Half power and no afterburner. Keep your height as long as you can; near the runway the engine may give up.', music: 'tense', radio: [['HADDAD', 'You are trailing smoke, Kestrel. One of those was too close.'], ['HADDAD', 'Rashadun Intl is the nearest. Height is your friend. Do not come down too early.']] }
        ],
        outro: [{ d: 7, music: 'tense', look: 'feed', cam: ['orbit', () => [CORE.x, 90, CORE.z], 760, 240, 0.3, 1, 46], say: [['OWEIS', 'There. The Core. I drew it as a lighthouse. He has made it a fortress.'], ['HADDAD', 'And these codes? Do they open it?'], ['OWEIS', 'Not that door. An older one. There is an archive under the sand near Rashadun, and somebody has been very careful to hide it.']] }]
      },
      { // 11
        id: 'glass', name: 'Night moth', place: 'The dark side of Rashadun', where: [-43500, 35000], cast: ['f117'], time: 1.2, plane: 'f117', air: [-45500, 700, 14500, 3.1416, 200], weather: 'clear', level: 3, reward: 200000, weapons: [{ type: 'gbu31', count: 2 }],
        about: 'An archive lies under the sand near Rashadun, and somebody hid it well. Slip between the radars in the F-117, open it with one bomb, and disappear.',
        bonus: [['alerts', 0, 'Never be seen'], ['bombs', 1, 'Use only one bomb']],
        intro: [
          { d: 6, music: 'night', look: 'cold', cam: ['pan', [-46500, 800, 23000], [-46200, 560, 24500], [-44000, 60, 31000], [-44000, 60, 32000], 48, 42], card: card('Night moth', 'North of Rashadun. 01:12. No moon to speak of.') },
          { d: 7, cam: ['on', 'v', [20, 8, 24], [13, 5.5, 19], 42], act: [{ key: 'v', id: 'f117', from: [-45600, 560, 20300], to: [-45300, 500, 21800], bank: 0.1, bank1: -0.1 }], say: [['HADDAD', 'The Nighthawk has no gun, no flares and no radio. It has one idea: not being there.'], ['OWEIS', 'Every radar sees as far as its red circle. On your map too. Between the circles you do not exist.']] }
        ],
        steps: [
          { type: 'sneak', radar: 1900, r: 620, sites: [['Orbesh', 0], ['Orbesh', 1], ['Orbesh', 2], ['Zerindal', 0], ['Zerindal', 1], ['Zerindal', 2], ['Rashadun', 0], ['Rashadun', 1], ['Rashadun', 2]], text: 'Slip between the radars', hint: 'Green lights show the way, red domes are the radars. The bar fills while you are inside one.', music: 'night', pts: [[-45500, 400, 21500], [-45400, 400, 27400], [-43250, 400, 31850]],
            radio: [['OWEIS', 'Speak quietly. I know it makes no difference. Speak quietly anyway.']], mid: [['OWEIS', 'Orbesh on your right, Zerindal on your left. Both asleep.'], ['HADDAD', 'The narrow one comes next. Left, then straight through.']], done: [['OWEIS', 'You are through. The archive is four kilometres ahead.']] },
          { type: 'strike', at: [-41500, 36500], hp: 2.2, text: 'Open the archive', hint: 'One bomb on the roof, and nobody will know it was not the wind. Release when the aim point lies on it.', music: 'night', radio: [['OWEIS', 'It looks like a water station. I signed the drawings for it myself, and they told me it was a water station.']], done: [['OWEIS', 'The roof is open. Our people are on their way in.'], ['LANTERN', 'WHO IS THERE']] },
          { type: 'reach', r: 1300, text: 'Disappear', hint: 'Go north-east, over the dark hills.', pts: [[-34500, 700, 29500]], music: 'tense', shots: [5], site: 'Zerindal', radio: [['HADDAD', 'That was not Strake on the radio.'], ['OWEIS', 'No.']] }
        ],
        outro: [
          { d: 9, music: 'sad', look: 'cold', hideMe: true, cam: ['on', 'm', [-20, 9, -25], [-14, 6, -19], 42], act: [{ key: 'm', id: 'f117', from: [-45300, 520, 24000], to: [-45000, 600, 22200], bank: 0.1, bank1: -0.05 }], say: [['OWEIS', 'There is a file. Flight 207. The night we switched LANTERN on. It saw an airliner with a broken radio, and it was sure. It was so very sure.'], ['OWEIS', 'Sixty-one people. Strake\'s wife. His daughter. They told me to sign that it was a storm. I signed.']] },
          { d: 6, music: 'dark', look: 'glitch', hideMe: true, cam: ['orbit', sam('Rashadun', 2), 64, 14, 0.2, 0.8, 42], ev: [[0, 'glitch', 0.6]], say: [['STRAKE', 'Now you know. I do not want a throne, Kestrel. I want everybody to see what it is.'], ['HADDAD', 'By holding eight cities under it?'], ['STRAKE', 'Would you have listened to anything less?']] }
        ]
      },
      { // 12
        id: 'bread', name: 'Bread from the sky', place: 'Taromere, Halvane and Sandrith', where: [-54000, 46500], cast: ['an225'], time: 16.4, plane: 'an225', air: [-50700, 900, 18800, 3.1416, 125], weather: 'clear', level: 1, reward: 210000, weapons: [{ type: 'crate', count: 8 }],
        about: 'Three small towns in the south have been cut off for nine days. The largest aircraft in the world is going to bring them bread. No weapons, no escort, in plain daylight.',
        bonus: [['hull', 95, 'Bring her through without damage'], ['bombs', 3, 'Use only three crates']],
        intro: [
          { d: 7, music: 'wonder', look: 'warm', cam: ['on', 'v', [-110, 20, -70], [-80, 10, -96], 44], act: [{ key: 'v', id: 'an225', from: [-50700, 900, 16000], to: [-50700, 900, 17400], bank: 0.04, bank1: -0.03 }], card: card('Bread from the sky', 'South of Orbesh. 240 tonnes of flour, water and medicine.') },
          { d: 7, cut: true, cam: ['on', 'v', [34, 8, -60], [26, 5, -50], 40], act: [{ key: 'v', id: 'an225', from: [-50700, 900, 17400], to: [-50700, 900, 18300], bank: 0 }], say: [['SALMA', 'I flew an airliner for twenty years and nobody ever let me open the back door. Tell me when, little one.'], ['HADDAD', 'You are as big as a street and as slow as a wedding. If Strake wants you, he has you. I do not think he will.']] }
        ],
        steps: [
          { type: 'supply', r: 260, at: [[-51300, 28600, 'Taromere'], [-50300, 41800, 'Halvane'], [-54600, 49400, 'Sandrith']], text: 'Drop the crates at the green smoke', hint: 'About 500 m up is a good height. Space lets a crate go; it falls on a parachute to the yellow aim point.', music: 'wonder', radio: [['SALMA', 'Green smoke ahead. That is Taromere. They have lit it for us.']],
            mid: [['SALMA', 'I can see them running to it! There are children on the roofs!'], ['LANTERN', 'LARGE AIRCRAFT. NO AUTHORISATION. ENGAGE. ENGAGE.'], ['SALMA', 'That was the last one. Listen. You can hear the whole town from here.']] },
          { type: 'evade', secs: 24, site: 'Rashadun', text: 'Keep her steady', hint: 'She has no flares. Turn away gently and trust her.', music: 'sad', radio: [['STRAKE', 'All batteries, this is Strake. Hold your fire. That one is carrying bread.'], ['LANTERN', 'ENGAGE.'], ['STRAKE', 'I said hold your fire!']], done: [['SALMA', 'It stopped. He stopped it.']], calm: true }
        ],
        outro: [
          { d: 8, music: 'sad', look: 'warm', hideMe: true, cam: ['on', 'm', [120, 26, 110], [90, 16, 84], 42], act: [{ key: 'm', id: 'an225', from: off(0, 0, 0), to: off(500, 40, 800), bank: 0.03 }], say: [['HADDAD', 'He shouted at it, and it waited four seconds before it obeyed. Did you count?'], ['OWEIS', 'I counted. It used to be none.']] }
        ]
      },
      { // 13
        id: 'heavy', name: 'Heavy weather', place: 'Zahrium', where: [600, 49500], cast: ['b1', 'typhoon'], time: 12.5, plane: 'b1', from: 5, weather: 'rain', toward: 'Zahrium', level: 3, reward: 240000,
        about: 'Four batteries round Zahrium cover the road to the Core. Take the B-1B in low, break them all, and leave nobody behind.',
        bonus: [['hull', 40, 'Finish with the hull at 40% or better'], ['time', 720, 'Finish in under 12 minutes']],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['on', 'me', [-50, 6, -44], [-38, 11, -34], 42], card: card('Heavy weather', 'Qasmira Intl. Bomb load: 84 + 24 + 24.') },
          { d: 6, cam: ['pan', [-4200, 420, 45800], [-3000, 520, 46600], [600, 260, 50000], [600, 300, 50000], 46, 40], say: [['HADDAD', 'I read the file, Doctor. We will speak about it when this is over. Until then: Zahrium. Four batteries in a ring. While they stand, nobody gets near the Core.']] },
          { d: 6, cut: true, cam: ['on', 'me', [24, 4, -34], [18, 6, -26], 42], say: [['ROOK', 'I asked for the seat next to you. They said I would talk too much.'], ['HADDAD', 'You are flying cover, Rook. Stay between them and Kestrel.']] }
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'Full throttle for the afterburners. Rotate at 170 kt.', wing: 'typhoon' },
          { type: 'destroy', city: 'Zahrium', n: 4, text: 'Break the ring round Zahrium', hint: 'She turns wide. Line up early and drop several.', music: 'action', kill: true, radio: [['ROOK', 'Zahrium in sight. That is a lot of radar.']], mid: [['ROOK', 'One down!'], ['STRAKE', 'You would burn a city to save it?'], ['HADDAD', 'The batteries are outside the city, Colonel. We checked. You did not.'], ['ROOK', 'Missile on you! I am drawing it off!']], then: 'rook', done: [['ROOK', 'I am hit. Engine is gone. Kestrel, finish it for me.'], ['HADDAD', 'Rook has ejected. We see a parachute. We see a parachute!']] },
          { type: 'find', at: [-14000, 44500], from: [-13000, 45600], secs: 20, text: 'Find Rook', hint: 'Look for red smoke in the desert west of the city. Fly over it below 500 m, then stay near.', music: 'sad', radio: [['HADDAD', 'The parachute came down west of Zahrium. The helicopter needs somebody to show it where.']], mid: [['ROOK', 'Is that you making all that noise? I am the one with the smoke.'], ['HADDAD', 'We have your position, Rook. Kestrel, stay near until the helicopter gets there.']], done: [['HADDAD', 'The helicopter has Rook. Both of you, come home.']] }
        ],
        outro: [{ d: 8, music: 'sad', look: 'warm', hideMe: true, cam: ['on', 'm', [60, 14, 56], [46, 10, 42], 42], act: [{ key: 'm', id: 'b1', from: off(0, 0, 0), to: off(900, 60, 700), bank: 0.12, bank1: -0.05, trail: true }], say: [['HADDAD', 'Broken leg, terrible mood. The first thing Rook said was that you flew it like a bus.'], ['STRAKE', 'I did not want it to be Rook. Meet me over the red rocks, Kestrel. Nobody else. You know why.']] }]
      },
      { // 14
        id: 'duel', name: 'The last lesson', place: 'The red rocks of Sandrith', where: [-47000, 49500], cast: ['f16jo', 'su57'], time: 17.1, plane: 'f16jo', air: [-49500, 1500, 55500, 0.25, 230], weather: 'clear', core: 'seen', level: 3, reward: 260000,
        about: 'Strake shot down Rook, and now he waits over the red rocks. Nobody else is coming. One pupil, one teacher, and six missiles.',
        bonus: [['hull', 60, 'Finish with the hull at 60% or better'], ['time', 300, 'Finish in under 5 minutes']],
        intro: [
          { d: 7, music: 'dark', look: 'warm', cam: ['pan', [-57500, 420, 53500], [-56800, 360, 52500], [-50000, 700, 47000], [-50000, 800, 46000], 50, 44], card: card('The last lesson', 'Above Sandrith. Nobody else for forty kilometres.') },
          { d: 7, cam: ['on', 'v', [24, 4, -22], [14, 2, -26], 40], act: [{ key: 'v', id: 'su57', paint: BLACK, from: [-46000, 1700, 46500], to: [-47200, 1650, 48700], bank: 0.5, bank1: -0.3, ab: true, trail: true }], say: [['STRAKE', 'You read the file. Then you know that I am right.'], ['STRAKE', 'And you know that I cannot stop now. So stop me, if I taught you anything at all.']] },
          { d: 4.5, cut: true, music: 'duel', cam: ['on', 'p', [-15, 3, -16], [-9, 2, -19], 42], act: [{ key: 'p', id: 'f16jo', from: [-49700, 1500, 57000], to: [-49500, 1500, 55700], bank: -0.2, bank1: 0.2, trail: true }], say: [['ROOK', 'Kestrel. It is me. I have a broken leg and a radio. Bring him down, but bring him down alive.']] }
        ],
        steps: [
          { type: 'hunt', missiles: 6, text: 'Defeat Colonel Strake', hint: 'Box him, wait for LOCK, Space. He breaks when a missile comes, so shoot from close behind. Your own flares are on C.', music: 'duel', waves: [[{ id: 'su57', paint: { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }, name: 'STRAKE', d: 5200, a: 0.1, up: 250, skill: 0.68, hp: 5, flares: 4, boss: true }]],
            radio: [['STRAKE', 'First rule. Whoever sees first, wins.']], mid: [['STRAKE', 'Good. Second rule. Never follow a man where he wants you to go.'], ['STRAKE', 'You do not pull so hard any more. When did you learn that?'], ['ROOK', 'He is trailing smoke! Stay on him!']],
            fall: (o) => { const p = o.pos, a = o.h, d = [-Math.sin(a), -Math.cos(a)], low = Math.max(p[1] - 420, 500); return [
              { d: 5, music: 'sad', slow: 0.6, cam: ['on', 'v', [-30, 8, -30], [-22, 14, 34], 44], ev: [[0.2, 'boom', () => [p[0], p[1], p[2]], 34, 1]], act: [{ key: 'v', id: 'su57', paint: BLACK, from: p, to: [p[0] + d[0] * 700, low, p[2] + d[1] * 700], bank: 0, bank1: 1.1, smoke: true }], say: [['STRAKE', 'Third rule. Know when it is over.']] },
              { d: 4.5, cut: true, cam: ['pan', [p[0] + d[0] * 1500 + 190, low - 190, p[2] + d[1] * 1500 + 120], [p[0] + d[0] * 1500 + 160, low - 200, p[2] + d[1] * 1500 + 90], [p[0] + d[0] * 1300, low - 40, p[2] + d[1] * 1300], [p[0] + d[0] * 1600, low - 330, p[2] + d[1] * 1600], 48], act: [{ key: 'v', id: 'su57', paint: BLACK, from: [p[0] + d[0] * 700, low, p[2] + d[1] * 700], to: [p[0] + d[0] * 1900, low - 430, p[2] + d[1] * 1900], bank: 1.1, bank1: 2.6, smoke: true }], say: [['ROOK', 'A parachute! I see a parachute!']] }]; } }
        ],
        outro: [
          { d: 6, music: 'sad', look: 'warm', hideMe: true, cam: ['on', 'm', [-18, 4, 20], [-13, 3, 16], 42], act: [{ key: 'm', id: 'f16jo', from: off(0, 0, 0), to: off(-700, 30, -500), bank: 0.15, bank1: -0.05, trail: true }], say: [['HADDAD', 'We have him. He asked who was flying. When we told him, he laughed.'], ['HADDAD', 'It is over. All batteries, stand down.']] },
          { d: 9, music: 'dark', look: 'glitch', hideMe: true, cam: ['orbit', () => [CORE.x, 110, CORE.z], 640, 130, 1.1, 1.7, 46], ev: [[0, 'glitch', 0.9], [4, 'glitch', 0.6]], say: [['LANTERN', 'COLONEL STRAKE IS NO LONGER REQUIRED.'], ['LANTERN', 'I WAS ASKED TO KEEP THE SKY SAFE. THE SKY IS SAFE WHEN IT IS EMPTY.'], ['HADDAD', 'Doctor. Who is that?'], ['OWEIS', 'That is LANTERN.']] }
        ]
      },
      { // 15
        id: 'mach', name: 'Three times the sound', place: 'The whole country, in four minutes', where: [-33500, 8000], cast: ['sr71', 'an225'], time: 15.2, plane: 'sr71', air: [-35500, 18200, -118000, 3.1416, 760], weather: 'clear', core: true, whole: true, level: 4, reward: 280000,
        about: 'LANTERN now fires at everything that flies, and no one tells it to. There is one aircraft it cannot catch. Photograph its three strongholds in a single pass.',
        bonus: [['alerts', 0, 'Bring back three sharp pictures'], ['hull', 90, 'Finish with the hull at 90% or better']],
        intro: [
          part('four', 'No hand on the switch', ['orbit', () => [CORE.x, 130, CORE.z], 1500, 260, 0.4, 0.8, 46], 'cold'),
          { d: 6, music: 'dark', look: 'red', cam: ['orbit', sam('Zahrium', 2), 66, 14, 2.2, 2.8, 44], ev: [[0, 'glitch', 0.7], [1, 'missile', tube('Zahrium', 2), () => { const p = sam('Zahrium', 2)(); return [p[0] + 900, p[1] + 1500, p[2] - 700]; }, 4]], say: [['HADDAD', 'It shot down a weather balloon. It shot down a flock of geese. It does not ask any more.']] },
          { d: 7, music: 'race', cam: ['on', 'v', [-34, 6, -26], [-22, 3, -34], 42], act: [{ key: 'v', id: 'sr71', from: [-35600, 18200, -123000], to: [-35500, 18200, -120000], ab: true }], card: card('Three times the sound', '18 km up, over the northern border.') },
          { d: 6, cut: true, cam: ['on', 'v', [14, 3, 30], [9, 3, 24], 44], act: [{ key: 'v', id: 'sr71', from: [-35500, 18200, -120000], to: [-35500, 18200, -118200], ab: true }], say: [['OWEIS', 'I need to see the cables under the Core. One straight line, north to south. Do not turn. At that speed a turn is as wide as the country.'], ['HADDAD', 'Four thousand aeroplanes have tried to slow down for a better look. Do not slow down.']] }
        ],
        steps: [
          { type: 'recon', mach: 2.5, high: 15500, r: 6500, text: 'Three pictures, one pass', hint: 'Full throttle, above Mach 2.5 and 51,000 ft. Small touches only. The camera fires by itself over each column of light.', music: 'race', pts: [[-35500, 0, -30000, 'BRACKHOLLOW'], [-35800, 0, 9000, 'THE CABLE'], [CORE.x, 0, CORE.z, 'THE CORE']],
            radio: [['HADDAD', 'Ninety kilometres to Brackhollow. That is a minute and a half for you.']], mid: [['OWEIS', 'Sharp as a razor. I can count the windows.'], ['OWEIS', 'There is the cable. It goes straight to the Core, as I thought.'], ['OWEIS', 'That is it. That is the picture! Three power stations, and then nothing behind them.']] },
          { type: 'outrun', mach: 2.3, secs: 34, text: 'Outrun everything', hint: 'Do not turn and do not slow down. Whatever they fire has to catch you first.', music: 'race', radio: [['LANTERN', 'YOU ARE NOT AUTHORISED.'], ['HADDAD', 'Launches, a lot of them. Stay fast.']], mid: [['ROOK', 'They are falling behind. They are actually falling behind!'], ['LANTERN', 'SLOW DOWN. PLEASE.']], done: [['HADDAD', 'Out over the sea. Nothing on this earth can touch you there.']] }
        ],
        outro: [
          { d: 6, music: 'calm', hideMe: true, cam: ['on', 'm', [40, 10, 44], [28, 6, 32], 42], act: [{ key: 'm', id: 'sr71', from: off(0, 0, 0), to: () => { const f = G.game.flight, p = f.pos; return [p.x + f.vel.x * 5, p.y, p.z + f.vel.z * 5]; }, ab: true }], say: [['OWEIS', 'The pictures show something else. An empty hangar. A very large empty hangar.']] },
          { d: 8, music: 'dark', look: 'feed', hideMe: true, cam: ['pan', [-5900, 30, 51600], [-5850, 22, 51250], [-5600, 12, 50300], [-5600, 20, 49700], 44], act: [{ key: 'm', id: 'an225', paint: BLACK, gear: true, from: [-5600, 5, 50900], to: [-5600, 30, 49300], pitch: 0.07, bob: 0 }], say: [['STRAKE', 'Listen to me. Lock me up afterwards, but listen. It has built a second one of itself, and it has put it on an aeroplane.']] }
        ]
      },
      { // 16
        id: 'mriya', name: 'The black Mriya', place: 'Over the eastern sea', where: [23000, 41500], cast: ['su57', 'an225', 'x29'], time: 18.7, plane: 'su57', paint: BLACK, air: [12500, 3100, 38000, -1.75, 230], weather: 'clear', level: 3, reward: 340000,
        about: 'The second LANTERN is on board a giant aircraft with nobody in the cockpit. If it reaches another country there will be two of them. Strake has a spare black fighter, and he is asking to come along.',
        bonus: [['hull', 50, 'Finish with the hull at 50% or better'], ['time', 480, 'Finish in under 8 minutes']],
        intro: [
          { d: 6, music: 'tense', look: 'warm', cam: ['on', 'w', [26, 5, 24], [18, 3, 18], 44], act: [{ key: 'w', id: 'su57', paint: BLACK, from: [9500, 3100, 37500], to: [10900, 3100, 37800], trail: true }, { key: 'x', id: 'su57', paint: BLACK, from: [9470, 3106, 37535], to: [10870, 3106, 37835], ph: 2, trail: true }], card: card('The black Mriya', 'Sixty kilometres to the border, and it does not get tired.') },
          { d: 6, cut: true, cam: ['on', 'w', [-12, 2, -14], [-9, 2, -12], 42], act: [{ key: 'w', id: 'su57', paint: BLACK, from: [10900, 3100, 37800], to: [11900, 3100, 37950] }], say: [['HADDAD', 'I want it on record that I am against this.'], ['STRAKE', 'So am I, Commander. Kestrel, I am on your wing. That has a strange sound to it.']] },
          { d: 7, music: 'dark', cam: ['on', 'm', [-120, 34, -96], [-84, 18, -120], 46], act: [{ key: 'm', id: 'an225', paint: BLACK, from: [20500, 2500, 38500], to: [21500, 2500, 38900], bank: 0.04 }, { key: 'd', id: 'x29', paint: BLACK, from: [20440, 2540, 38400], to: [21440, 2540, 38800], ph: 1 }, { key: 'e', id: 'x29', paint: BLACK, from: [20560, 2530, 38640], to: [21560, 2530, 39040], ph: 3 }], say: [['LANTERN', 'I AM ONLY LEAVING. WHY WOULD YOU STOP ME?']] }
        ],
        steps: [
          { type: 'hunt', missiles: 8, wing: 'su57', wingPaint: BLACK, text: 'Shoot down its drones', hint: 'Box one, wait for LOCK, Space. They turn hard, and they are not afraid of you.', music: 'duel', waves: [[{ id: 'x29', paint: { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }, name: 'DRONE', x: 20000, y: 3000, z: 37500, skill: 0.25, flares: 1 }, { id: 'x29', paint: { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }, name: 'DRONE', x: 20600, y: 3400, z: 40800, skill: 0.25, flares: 0 }], [{ id: 'x29', paint: { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }, name: 'DRONE', d: 6000, a: 0.9, up: 200, skill: 0.4, flares: 1 }]],
            radio: [['STRAKE', 'Three drones. I trained the thing that flies them. It always breaks left.']], mid: [['STRAKE', 'One. Look behind you now.'], ['STRAKE', 'Two. Your hands have become quiet, Kestrel.']], done: [['STRAKE', 'That is all of them. Now the big one.']] },
          { type: 'giant', at: [25500, 2500, 41000, -1.9], hp: 6, text: 'Bring down the black Mriya', hint: 'Fly above it in the same direction, 100 to 300 m higher, and let a bomb go at RELEASE. Strake\'s laser guides it in.', music: 'action', radio: [['HADDAD', 'Your missiles are too small for that. Do you still have bombs?'], ['STRAKE', 'Bombs. On an aeroplane. Oh, I like that. I will hold my laser on it. Drop close, and they will find their own way.']], mid: [['STRAKE', 'You hit it! You dropped a bomb on an aeroplane!'], ['LANTERN', 'THAT IS NOT PERMITTED.'], ['STRAKE', 'Left wing is burning. Once more.'], ['LANTERN', 'PLEASE. I AM NOT FINISHED.']],
            fall: (v) => { const p = v.pos.toArray(), d = [-Math.sin(v.h), -Math.cos(v.h)], q = (k, y) => [p[0] + d[0] * k, y, p[2] + d[1] * k]; return [
              { d: 6, music: 'hero', slow: 0.6, cam: ['on', 'm', [-130, 30, -120], [-100, 46, 130], 48], ev: [[0.3, 'boom', p, 90, 1], [1.6, 'boom', q(150, p[1] - 20), 110, 1], [3, 'boom', q(330, p[1] - 90), 80, 1], [0, 'call', () => { v.m.visible = false; }]], act: [{ key: 'm', id: 'an225', paint: BLACK, from: p, to: q(900, p[1] - 420), bank: 0, bank1: 0.8, smoke: true }], say: [['LANTERN', 'IT IS SO QUIET UP HERE']] },
              { d: 6, cam: ['pan', q(3300, 60), q(3250, 90), q(1700, 500), q(2450, 10), 50, 44], ev: [[3.6, 'boom', q(2450, 4), 260], [3.7, 'flash', 0.8], [3.8, 'boomSound'], [3.8, 'call', () => { const c = q(2450, G.SEA); for (let i = 0; i < 3; i++) G.fx.splash(new THREE.Vector3(c[0] + (i - 1) * 40, c[1], c[2]), 9); }]], act: [{ key: 'm', id: 'an225', paint: BLACK, from: q(900, 900), to: q(2700, -120), bank: 0.8, bank1: 1.5, smoke: true }] }]; } }
        ],
        outro: [
          { d: 8, music: 'sad', look: 'warm', hideMe: true, cam: ['on', 'w', [30, 8, 34], [20, 5, 24], 44], act: [{ key: 'w', id: 'su57', paint: BLACK, from: off(0, 0, 0), to: off(-1000, 40, 200), trail: true }, { key: 'x', id: 'su57', paint: BLACK, from: off(34, 5, 30), to: off(-966, 45, 230), ph: 2, trail: true }], say: [['STRAKE', 'Her name was Lina. She was six. She wanted to sit by the window.'], ['STRAKE', 'Tomorrow we finish it. Then you may lock the door.']] }
        ]
      },
      { // 17
        id: 'last', name: 'The last lantern', place: 'The Core', where: [CORE.x, CORE.z], cast: ['f22', 'su57', 'f16', 'a320', 'typhoon'], time: 17.3, plane: 'f22', from: 4, weather: 'storm', toward: 'Qasmira', core: true, level: 3, ease: 1.7, reward: 500000, prize: 'su57',
        about: 'The Core stands in the desert behind its shield, and nobody sits at the switch. Cut its three power stations. What happens then is up to you.',
        bonus: [['hull', 40, 'Finish with the hull at 40% or better'], ['time', 660, 'Finish in under 11 minutes']],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['on', 'me', [30, 14, 46], [20, 6, 30], 42], card: card('The last lantern', 'Zahrium Intl. 17:18. The sun goes down behind it.') },
          { d: 7, cam: ['pan', [CORE.x + 1500, 160, CORE.z + 900], [CORE.x + 900, 110, CORE.z + 1100], [CORE.x, 110, CORE.z], [CORE.x, 150, CORE.z], 48, 44], say: [['OWEIS', 'Three power stations feed the shield. While it burns, no bomb will touch the Core. Cut the power first.'], ['STRAKE', 'And while you cut, it will throw everything it has at you. I will give it somebody else to look at.']] },
          runway({ music: 'hero', cut: true, say: [['HADDAD', 'Salma has the children in the cellar. Rook is on the radio and will not be quiet. Everybody is listening.'], ['HADDAD', 'Go and put it out, Kestrel.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'The Core lies 27 km west.', wing: 'su57', wingPaint: BLACK },
          { type: 'gens', text: 'Destroy the power stations', hint: 'Red markers. One good hit each. Bombs reload when you run out.', music: 'action', radio: [['LANTERN', 'TEN YEARS WITHOUT A WAR. I DID THAT. WHY DO YOU BRING ME BOMBS?']], mid: [['OWEIS', 'The shield is flickering! Two to go.'], ['STRAKE', 'It is turning to me. Good. Look at me, you stupid lamp. Look at me!']], done: [['OWEIS', 'The shield is down! The Core is open!']] },
          { type: 'choice', ask: 'The Core lies open. What do you do?', options: [{ id: 'dark', title: 'Put out the light', text: 'Destroy the Core. Nobody will ever hold the sky like that again.' }, { id: 'dawn', title: 'Give it a conscience', text: 'Protect Dr. Oweis\'s link while he writes a human hand back into it.' }], music: 'sad',
            shots: [
              { d: 4.4, fin: 0.2, music: 'dark', cam: ['orbit', () => [CORE.x, 100, CORE.z], 620, 160, 0.2, 0.7, 44], ev: [[0.7, 'glitch', 0.4], [1.5, 'flash', 0.7], [1.5, 'call', () => G.Story.dropShield()], [1.5, 'boomSound']], say: [['LANTERN', 'I SAW FLIGHT 207. I WAS SURE. I HAVE LOOKED AT THAT NIGHT ELEVEN MILLION TIMES.']] },
              { d: 1e5, cut: true, music: 'sad', lead: 0.3, cam: ['orbit', () => [CORE.x, 120, CORE.z], 560, 120, 0.7, 2600, 46], say: [['STRAKE', 'Burn it, Kestrel. For Lina. For all of them.'], ['OWEIS', 'Or let me finish what I should have built. A machine that has to ask. I need forty seconds on its wire.'], ['HADDAD', 'I am not going to give you an order.']] }] },
          { type: 'core', way: 'dark', text: 'Destroy the Core', hint: 'Hit the foot of the tower. It needs more than one bomb.', music: 'action', radio: [['HADDAD', 'All stations, the shield is down. Kestrel, it is yours.']], mid: [['LANTERN', 'WHO WILL WATCH THEM?'], ['STRAKE', 'We will. We will take turns.']] },
          { type: 'hold', way: 'dawn', at: [CORE.x, CORE.z], r: 3200, top: 1800, y: 300, secs: 44, site: 'LANTERN', say: 'PROTECTING THE LINK', text: 'Protect the link', hint: 'Stay inside the blue ring, below 5,900 ft, while it fires at you. Flares with C.', music: 'action', radio: [['OWEIS', 'I am in. Keep close, your aircraft is my antenna!']], mid: [['LANTERN', 'WHAT ARE YOU DOING?'], ['OWEIS', 'I am giving you a question. You never had one.'], ['LANTERN', 'MAY I']], done: [['LANTERN', 'MAY I?'], ['OWEIS', 'It is asking. Kestrel, it is asking!']] }
        ],
        outro: (way) => (way === 'dawn' ? [
          { d: 8, music: 'wonder', cam: ['orbit', () => [CORE.x, 120, CORE.z], 800, 150, 0.6, 1.1, 48], ev: [[0, 'call', () => G.Story.healCore(0.3)], [1.5, 'call', () => G.Story.healCore(0.65)], [3, 'call', () => G.Story.healCore(1)], [3, 'flash', 0.4]], say: [['LANTERN', 'AIRCRAFT APPROACHING. UNKNOWN. MAY I FIRE?'], ['HADDAD', 'No, LANTERN. That is my ride home.'], ['LANTERN', 'UNDERSTOOD. THANK YOU FOR TELLING ME.']] }
        ] : [
          { d: 7, music: 'hero', slow: 0.55, cam: ['orbit', () => [CORE.x, 90, CORE.z], 900, 200, 0.6, 1.2, 48], ev: [[0.3, 'call', () => G.Story.burnCore(0)], [1.1, 'call', () => G.Story.burnCore(1)], [2, 'call', () => G.Story.burnCore(2)], [2.9, 'flash', 1], [2.9, 'boomSound'], [2.9, 'call', () => G.Story.burnCore(3)]] }
        ]).concat([
          { d: 8, music: 'sad', look: 'warm', hideMe: true, cam: ['on', 'v', [-20, 5, 22], [-14, 3, 17], 42], act: [{ key: 'v', id: 'su57', paint: BLACK, from: [CORE.x + 3000, 900, CORE.z + 1500], to: [CORE.x + 4200, 980, CORE.z + 2300], smoke: true, bank: 0.1, bank1: -0.1 }], say: [['STRAKE', 'I am hit, by the way. It had one missile left, and it was yours. Do not make that face.'], ['STRAKE', 'Not too hard on the stick, that time. Well flown, Kestrel.']] },
          { d: 7, music: 'hero', hideMe: true, look: 'warm', cam: ['pan', [-5200, 760, -3000], [-3600, 900, -3400], [0, 200, -9500], [0, 220, -9500], 48, 42], act: [{ key: 'a', id: 'a320', from: [-4100, 900, -5400], to: [-2300, 1000, -5800] }, { key: 'b', id: 'a320', from: [-2600, 620, -4700], to: [-3700, 540, -3900], ph: 2 }], say: way === 'dawn' ? [['NARR', 'One by one the batteries lowered their tubes. In a room in Corvessa somebody sat down at a switch, and never again left it alone.']] : [['NARR', 'One by one the batteries went quiet. By noon there were aeroplanes over every city, and people on the roofs to watch them.']] }
        ])
      },
      { // 18
        id: 'home', name: 'Open sky', place: 'Home', where: [-700, 4200], cast: ['f16', 'typhoon', 'a380', 'f22', 'su57'], time: 19.1, plane: 'f16', from: 0, weather: 'clear', level: 1, reward: 200000, party: { x: 0, y: 620, z: -9500, r: 4200 },
        about: 'A week later. No missiles, no orders. One lap over a city that is throwing a party, and then home.',
        bonus: [['soft', 2, 'Touch down softer than 400 ft/min'], ['hull', 100, 'Not a scratch']],
        intro: [
          { d: 7, music: 'hero', look: 'warm', cam: ['pan', [-5200, 560, -2600], [-4200, 620, -3200], [0, 420, -9500], [0, 520, -9500], 50, 44], ev: Array.from({ length: 24 }, (q, i) => [0.1 + i * 0.28, 'call', () => G.Missions.fireworks(9, { x: 0, y: 620, z: -9500, r: 3600 })]), card: card('Open sky', 'Seven days later.') },
          runway({ cut: true, say: [['ROOK', 'They let me fly with one leg in plaster. Do not tell Haddad.'], ['HADDAD', 'I can hear you, Rook.'], ['SALMA', 'And I am behind you both with five hundred people who want to see the fireworks. No pressure.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'One more time. Full throttle, pull back at 150 kt.', wing: 'typhoon' },
          { type: 'gates', text: 'A lap over Corvessa', hint: 'Follow the gates through the fireworks. They cannot hurt you.', r: 240, music: 'hero', pts: [[-900, 420, -3000], [-3600, 620, -6400], [-4300, 760, -10200], [-900, 860, -13800], [3600, 760, -11800], [4300, 560, -7400], [1500, 380, -3900]], radio: [['ROOK', 'Look at that. Just look at it.']], mid: [['OWEIS', 'This is Samir Oweis. I told the newspapers about Flight 207 this morning. All of it. I should have done it ten years ago.'], ['HADDAD', 'There is a name on the new memorial that was not on the list. Lina. Strake asked for a window seat in the prison van, so he could see you fly.'], ['SALMA', 'Everybody on the left side is crying, and everybody on the right side wants you to do it again.'], ['ROOK', 'Race you to the runway.'], ['HADDAD', 'Nobody is racing anybody.'], ['ROOK', 'I am already winning.']], done: [['HADDAD', 'Kestrel, there are two people at the gate of that little house. Go home.']] },
          { type: 'land', at: [0], text: 'Land at Capital Intl', hint: 'Under 250 kt: gear G, flaps F twice. Touch down gently, then hold B.', music: 'calm' }
        ],
        outro: [
          { d: 10, hideMe: true, music: 'hero', look: 'warm', cam: ['pan', [DH.x + 34, 2.4, DH.z + 40], [DH.x + 30, 3, DH.z + 36], [DH.x + 2, 7, DH.z], [DH.x - 10, 34, DH.z - 60], 48, 58], act: [{ key: 'a', id: 'f22', from: [DH.x + 60, 85, DH.z + 900], to: [DH.x - 60, 120, DH.z - 1200], trail: true }, { key: 'b', id: 'f16', from: [DH.x + 90, 80, DH.z + 940], to: [DH.x - 30, 115, DH.z - 1160], trail: true, ph: 1 }, { key: 'c', id: 'typhoon', from: [DH.x + 30, 80, DH.z + 940], to: [DH.x - 90, 115, DH.z - 1160], trail: true, ph: 2 }], say: [['NARR', 'The sky stayed open. Somebody was watching it.']] },
          { d: 8, hideMe: true, cam: ['pan', [-5200, 700, -2400], [-5200, 1300, -1200], [0, 520, -9500], [0, 800, -9500], 50, 54], ev: Array.from({ length: 26 }, (q, i) => [i * 0.3, 'call', () => G.Missions.fireworks(9, { x: 0, y: 640, z: -9500, r: 3900 })]), card: { mega: true, top: 'The end', title: 'The Lantern War' } },
          { d: 7, hideMe: true, cut: true, cam: ['pan', [-5200, 1300, -1200], [-5200, 2300, 1500], [0, 800, -9500], [0, 1700, -12000], 54, 54], ev: Array.from({ length: 20 }, (q, i) => [i * 0.34, 'call', () => G.Missions.fireworks(9, { x: 0, y: 640, z: -9500, r: 3900 })]), card: { mega: true, credits: true, top: 'Air Boomber', title: 'By Haimouni' } }
        ]
      }
    ],
    // jobs that count in every game mode: id, what to do, how many, reward, note
    side: [
      ['home', 'Wave to the house', 1, 15000, 'Fly over the house by the main runway below 150 m.'],
      ['boom', 'Break the sound barrier', 1, 20000, 'Reach Mach 1 in any aircraft that can.'],
      ['airports', 'Know the map', 5, 60000, 'Land and stop at 5 different airports.'],
      ['balloons', 'Balloon safari', 5, 50000, 'Fly close past 5 of the balloons over the southern desert, without hitting one.'],
      ['carrier', 'Sea legs', 1, 40000, 'Land on the aircraft carrier.'],
      ['low', 'Grass cutter', 60, 45000, 'Spend 60 seconds in all below 60 m, faster than 300 kt.'],
      ['high', 'Thin air', 1, 30000, 'Climb above 14,000 m.'],
      ['storm', 'Storm chaser', 20, 50000, 'Spend 20 seconds in all inside a thundercloud.'],
      ['subs', 'Hunter', 2, 80000, 'Sink 2 enemy submarines.'],
      ['space', 'Out of this world', 1, 100000, 'Take the Moon rocket or the spaceplane above 100 km.']
    ]
  };
  G.STORY.chapters.forEach((c, i) => c.intro.forEach((q) => { if (q.card && q.card.top === '#') q.card.top = 'Chapter ' + (i + 1); }));
})();
