# Cockpits modelled after the real ones

Each aircraft can have its own cockpit, modelled in Blender and drawn by `js/pit.js`. So far: the Jordanian F-16 (`f16am`,
an F-16AM after its mid-life update), F-16C (`f16c`), F-22 (`f22`), F-35 (`f35`), F-14D (`f14d`), X-29 (`x29`), Su-27, MiG-29, Su-57, Su-47,
Typhoon, Rafale, J-20, A-10C (`a10c`), F-117 and SR-71. Aircraft without one keep the plain interior of `js/cockpit.js`.

    pip install bpy pillow numpy
    python3 tools/cockpit/build.py f16am --fast       # shapes and printing only, 5 seconds, flat shade
    python3 tools/cockpit/build.py f16am              # with the baked shade and wear, about a minute or two
    python3 tools/cockpit/build.py f16am --blend dir  # also writes cockpit-f16am.blend

It writes three files to `img/cockpit`: the shapes (`.bin`), the printed panels (`.webp`) and the baked shade (`-shade.webp`: red is how much light
reaches the spot, green the worn edges, blue the grime). Raise `VER` in `js/pit.js` after every build, or browsers keep the old files.

- `kit.py`: shapes (box, lathe, tube, sheet), and `Panel`, which prints in millimetres and places knobs, switches, gauges, displays and lights.
- `types_/f16am.py`: the layout. Metres, with the pilot's eye at 0, 0, 0; x right, y up, z aft.
- Every face must look at the seat. A `sheet` seen from behind is invisible: add `flip=True`.
- `types_/parts.py`: what several cockpits share: panel, tub, hood, head-up display, seats, sticks, throttles, instruments, consoles laid out from a list.
  `low()` lowers the sloping side panels so that they start under a tall main panel; call it before `tub()`.
- `types_/ru.py`: what the Russian types share: dials in metres and km/h with Cyrillic printing, sight, warning lights, consoles.
- `s.screen(x, y, w, h, name)` is a place the game draws on: a page of `js/pitpages.js`, a number `N:value:digits:colour`, a bar `B:value:from:to` or a lamp
  `L:text|when|colour`. `build.py` packs them on one canvas; the values and the conditions are in `js/pit.js`.
- A needle gets its angle from the printed scale (`face.map`), so the two cannot disagree.

To give another aircraft its cockpit: write `types_/<name>.py`, build it, and add a line to `OF` in `js/pit.js`. `DIRT` there makes the wear weaker.

The layouts follow photographs of the real cockpits on Wikimedia Commons (looked at only, nothing copied from them) and the published descriptions of the
displays. What the photographs do not show is from general knowledge: the backs of the consoles, the walls behind the seat, parts of the small print.
The game has no fuel, so the fuel gauge and fuel flow are worked out from the throttle and change nothing in flight.
