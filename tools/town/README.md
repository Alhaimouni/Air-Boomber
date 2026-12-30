# The buildings of Oravento

The 12 buildings of this town are modelled in Blender. The other cities build theirs in code (`js/city.js`).

- `shape.py`: the parts a model is put together from: walls with openings, windows, shutters, balconies, roofs.
- `models.py`: the 12 buildings.
- `kit.py`: works out the shade in the corners, bakes a picture of each building for the far view, and writes `js/towndata.js`, `img/town/far.webp` and `img/town/mask.webp`.
- `look.py`: check pictures. Faces that look the wrong way come out magenta.

Run it with Blender as a Python module (about two minutes for everything):

    pip install bpy==5.3.1 pillow numpy
    python tools/town/kit.py
    python tools/town/kit.py --look out      # check pictures too
    python tools/town/kit.py --blend kit.blend   # save the scene to open in Blender

Do not edit the three output files by hand. Raise `?v=` in `index.html` after a new run.

In the game, `js/town.js` draws every model as instances: the full model up to about 210 m, then a box shape with the baked picture. `kitTown` in `js/city.js` places the buildings.
