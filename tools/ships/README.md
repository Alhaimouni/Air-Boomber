# Ships

The fifteen kinds of ship, the submarine, the gas platform and the aircraft carrier in the game are built here in Blender and packed into one file, `img/ships/ships.bin`. Everything is our own work; no outside models or pictures.

    SHIPS_TMP=/tmp/ships python tools/ships/build.py            # all of them
    SHIPS_TMP=/tmp/ships python tools/ships/build.py destroyer  # only this one is built again, the others come from SHIPS_TMP

It needs Python with `bpy`, `numpy` and `pillow`.

- `kit.py`: the parts (hulls, houses, guns, rails, boats, lamps, lettering). x is to starboard, y up from the waterline, f towards the bow, all in metres. A part has a level: 0 is always drawn, 1 within a few kilometres, 2 only close by.
- `ships.py`: the ships. `s.marks` are places the game needs: gun, missile tubes, funnel, flare.
- `carrier.py`: the carrier. Its deck must keep the outline and height of `G.CARRIER` in `js/world.js`, and the catapult and wires their places.
- `build.py`: bakes soft shadows into the corners and writes the file. Raise `VER` in `js/navy.js` after a new build, or browsers keep the old file.

How they sail, their wakes and what they do is in `js/navy.js`.
