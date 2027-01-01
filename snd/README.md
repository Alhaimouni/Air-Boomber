Recorded sounds, all CC0 1.0 (public domain), from the npm package `game-sound-effects` 0.2, which collects them from
Freesound (FSD50K, CC0 clips only) and OpenGameArt.

| File | From |
|---|---|
| tyre1, tyre2, tyre3 | freesound/tire_skid-1, -2, -3 |
| squeal | freesound/tire_skid-4, from 2.3 s to 4.6 s |
| cabin | opengameart/airplane-1, first 4.8 s |
| thunder | opengameart/thunder-1 |
| crash | opengameart/car_crash-1 |
| thump | opengameart/ground_slam-1 |
| burst | freesound/firework-1 |
| splash, splash2 | opengameart/splash-3, -5 |
| wave1, wave2, wave3 | opengameart/ocean_wave-4, -2, -1 |
| gull1, gull2 | opengameart/seagull-2, -5 |
| birds | opengameart/forest-1, first 10 s |
| crickets | opengameart/crickets-2, first 8 s |
| city | freesound/traffic-4, first 11 s |
| rain | opengameart/rain-2, first 7 s |
| fire | opengameart/campfire-2 |
| siren | opengameart/siren-1, first 8.5 s |
| gun | opengameart/gunshot-4, the first shot |
| horn | opengameart/steam_whistle-1 (played slowly it is a ship's horn) |
| clang, plate | opengameart/clang-1, impact-sounds/impactPlate_heavy_001 |
| groan | freesound/gate-3 (slowly: metal bending) |
| bubbles | opengameart/bubbles-1 |
| rock1, rock2 | impact-sounds/impactMining_001, _003 |
| grass1, grass2, stone1, stone2, sand1, sand2 | impact-sounds/footstep_grass_001, _002, footstep_concrete_001, _003, footstep_snow_001, _003 |
| switch | interface-sounds/switch_002 |

The ones from impact-sounds and interface-sounds come from Kenney (kenney.nl), CC0 1.0, through the same package.

js/audio.js loads them; js/soundscape.js plays most of the later ones. If one is missing the game plays its own generated sound instead.
