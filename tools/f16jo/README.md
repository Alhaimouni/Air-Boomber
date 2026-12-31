# The Jordanian F-16AM

Number 247 of the 1st Fighter Squadron, Royal Jordanian Air Force, with the falcon on its fin. Modelled in Blender, painted with Python, after photographs of the real aircraft. The falcon is redrawn by hand in code, not copied from a photo. The name of the pilot on the real one is left out.

- `shape.py`: the aircraft as numbers (sections, wing, canopy).
- `build.py <work>`: builds every part in Blender, bakes the shade in the corners, writes `parts.json`, the layout of the picture and `f16jo.blend`. Add `noao` to skip the bake.
- `paint.py <work> <img/f16jo>`: panel lines, rivets, wear, markings: `skin.webp`, `data.webp` (height, roughness, metal), `marks.webp`; writes `decals.json`, which `build.py` lays on the skin.
- `falcon.py`: the picture on the fin.
- `pack.py <work>`: writes `js/f16jodata.js`.
- `look.py`: check pictures.

    pip install bpy==5.3.1 pillow numpy
    W=/tmp/f16jo
    python tools/f16jo/build.py $W && python tools/f16jo/paint.py $W img/f16jo && python tools/f16jo/build.py $W && python tools/f16jo/pack.py $W

`build.py` runs twice because the marks are placed by `paint.py`. Raise `?v=` in `index.html` afterwards, and the `?v=` of the pictures in `js/f16jo.js` when they change. `js/f16jo.js` hangs the parts on hinges, legs and lights.
