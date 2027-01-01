# Cockpits modelled after the real ones

Each aircraft can have its own cockpit, modelled in Blender and drawn by `js/pit.js`. The first is the Jordanian F-16 (`f16am`, an F-16AM after its
mid-life update). Aircraft without one keep the plain interior of `js/cockpit.js`.

    pip install bpy pillow numpy
    python3 tools/cockpit/build.py f16am --fast       # shapes and printing only, 5 seconds, flat shade
    python3 tools/cockpit/build.py f16am              # with the baked shade and wear, about a minute or two
    python3 tools/cockpit/build.py f16am --blend dir  # also writes cockpit-f16am.blend

It writes three files to `img/cockpit`: the shapes (`.bin`), the printed panels (`.webp`) and the baked shade (`-shade.webp`: red is how much light
reaches the spot, green the worn edges, blue the grime). Raise `VER` in `js/pit.js` after every build, or browsers keep the old files.

- `kit.py`: shapes (box, lathe, tube, sheet), and `Panel`, which prints in millimetres and places knobs, switches, gauges, displays and lights.
- `types_/f16am.py`: the layout. Metres, with the pilot's eye at 0, 0, 0; x right, y up, z aft.
- Every face must look at the seat. A `sheet` seen from behind is invisible: add `flip=True`.
- `s.screen(x, y, w, h, name)` is a place the game draws on; the names and sizes are in `TILE` in `js/pit.js`.
- A needle gets its angle from the printed scale (`face.map`), so the two cannot disagree.

To give another aircraft its cockpit: write `types_/<name>.py`, build it, and add a line to `OF` in `js/pit.js`. The stick and throttle positions and the
display pages there are still the ones of the F-16.

The layout follows photographs of F-16AM cockpits on Wikimedia Commons (looked at only, nothing copied from them) and the published descriptions of the
update's displays. What the photographs do not show is from general knowledge: the backs of the consoles, the walls behind the seat, parts of the small print.
The game has no fuel, so the fuel gauge and fuel flow are worked out from the throttle and change nothing in flight.
