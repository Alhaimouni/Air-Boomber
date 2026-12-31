# Water-worn mountains

`img/land/relief.gz` holds what running water did to the mountains: for each point of a 3072 x 3072 grid (62.5 m), how many metres
higher or lower the land is than the smooth mountains the game computes, and for each point of a 1537 x 1537 grid how much water runs there.
`G.Terrain.loadRelief` and `sharpen` (js/terrain.js) read it. If the file is missing the game still runs, with the smooth mountains.

Make it again whenever a road, river, city, airport or island on the home map moves, or the land would no longer meet it:

1. Serve the game with `img/land/relief.gz` taken away, so that the smooth land is measured, not the worn one.
2. `node tools/land/dump.js` writes `heights.f32`, `roadDist.f32` and `pts.json` (see the top of that file for the port and folder).
3. `python3 tools/land/erode.py <that folder> img/land/relief.gz` (numpy, scipy and numba; about a minute).

Land near roads, buildings, water and airports is kept as it was: the wear fades to nothing there.
