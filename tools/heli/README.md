# Helicopters, modelled in Blender

Seven types: `apache`, `blackhawk`, `chinook`, `h145`, `jetranger`, `raider`, `x3`. Each is one file in `types_/`, written in metres with the nose towards -Z.

    pip install bpy numpy scikit-image pillow
    python3 tools/heli/build.py apache                 # writes img/heli/apache.bin, .webp and -data.webp
    python3 tools/heli/build.py apache --look --tmp /tmp/heli   # also renders pictures of it
    python3 tools/heli/build.py apache --blend folder  # also saves the .blend file

- `kit.py`: shapes. The body is a smooth blend of lofted volumes, so engines, sponsons and tail grow out of it without seams.
- `paint.py`: the paint: panels, rivets, glass, markings, wear. The data picture holds shade, roughness, metal and height.
- `build.py`: joins them, bakes the shade in Cycles and packs the file the game reads.

After a change: raise `VER` in `js/heli.js`, and draw the menu picture again with `node tools/thumbs/make.js http://localhost:8000/ apache`.

In the game: `js/heli.js` (model, rotors), `js/heliflight.js` (flight, landing on roofs), `js/heliarms.js` (gun, rockets, missiles, dust, sound). Speeds and handling stand under `heli` in `js/data.js`.
