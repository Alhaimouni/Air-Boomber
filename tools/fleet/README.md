# Aircraft finished in Blender

The aircraft are laid out in `js/fleet.js` and `js/fleet2.js` (sections, outlines, hinges, gear, paint). This tool takes those plain shapes into Blender and
makes one airframe of them. The game then shows the Blender model for the player's aircraft, the hangar and parked aircraft seen from close by.

1. `node tools/fleet/export.js http://localhost:8000/ <work> f16,f22` writes the plain shapes (the game must be served from this folder; needs Playwright).
2. `python tools/fleet/model.py <work> f16` works in Blender (`pip install bpy==5.3.1 numpy scipy pillow`): soft fillets where parts meet, hidden parts cut away, shade baked in. Also saves `<work>/f16/f16.blend`.
3. `python tools/fleet/paint.py <work> f16 img/fleet` draws the skin: joints, hatches, rivets, wear.
4. `python tools/fleet/pack.py <work> f16 img/fleet` writes the model.

After that raise `VER` in `js/blend.js` and draw the menu pictures again: `node tools/thumbs/make.js http://localhost:8000/ f16,f22`.

- **Run all four steps again after any change to the shape of a type** in `fleet.js` or `fleet2.js`, or the game shows the old shape.
- A new type needs a line in `types_.py` and its id in `IDS` in `js/blend.js`.
- `sheet` names thin covers that get no fillets; `nofil` lists points with no fillets near them (a thin tail tip, a sharp wing edge).
- `details.py` can add fittings to a type. None are used yet.
- Moving parts (flaps, tails, swing wings) keep their plain shape, so hinges work as before.
- While a model is loading, or if it cannot be loaded, the plain shape is shown.
