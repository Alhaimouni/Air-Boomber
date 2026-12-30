# The buildings of Oravento and Rashadun

The 12 buildings of Oravento and the 16 of Rashadun (after Amman) are modelled in Blender. The other cities build theirs in code (`js/city.js`).

- `shape.py`: the parts a model is put together from: walls with openings, windows, shutters, balconies, roofs.
- `models.py`: the 12 buildings of Oravento.
- `levant.py`: the 16 buildings of Rashadun: stone flats, villas, the shops of downtown, the small houses of the east, offices, a mosque, a garden wall.
- `kit.py`: works out the shade in the corners, bakes a picture of each building for the far view, and writes `js/towndata.js`, `img/town/far.webp` and `img/town/mask.webp` (with `--kit levant`: `js/levantdata.js` and `img/levant`).
- `look.py`: check pictures. Faces that look the wrong way come out magenta.

Run it with Blender as a Python module (about two minutes for everything):

    pip install bpy==5.3.1 pillow numpy
    python tools/town/kit.py
    python tools/town/kit.py --kit levant   # Rashadun
    python tools/town/kit.py --look out      # check pictures too
    python tools/town/kit.py --blend kit.blend   # save the scene to open in Blender

Do not edit the output files by hand. Raise `?v=` in `index.html` after a new run.

In the game, `js/town.js` draws the full models as instances up to 135 or 170 m from the camera, a limited number of them (`SETS`) and only those in view, and beyond that a plain shape with the baked picture. The plain shapes of each 700 m square are one mesh. `kitTown` and `kitLevant` in `js/city.js` place the buildings. A city picks its set with `kit` in the list of cities (`js/world.js`).
