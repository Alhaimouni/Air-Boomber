# Plant pictures

`build.py` makes `img/flora/plants.webp` (two masses of leaves, two fir boughs, meadow grass, corn, weeds with flowers, a dry bush)
and `img/flora/bark.webp` out of photographs from [Poly Haven](https://polyhaven.com/license), which are CC0 (free for any use, no
credit needed): fir_tree_01, island_tree_01, tree_small_02, grass_medium_02, weed_plant_02 and dandelion_01.

    python3 tools/flora/build.py <folder for the downloads>

Needs Pillow, numpy, scipy and curl. The grass and the corn have their average colour divided out, because `js/flora.js` colours them
like the ground they stand on. Raise the `?v=` behind the picture names in `js/flora.js` when they change.
