# Surface photographs

`img/photo/ground0-4.webp` and `wall0-6.webp` are made by `build.py` from photographs published by
[Poly Haven](https://polyhaven.com/license) under CC0 (free for any use, no credit needed).

    pip install numpy pillow
    python3 tools/photo/build.py /tmp/photos

| File | Photograph | Used for |
| --- | --- | --- |
| ground0 | marble_cliff_05 | rock close by |
| ground1 | aerial_rocks_02 | rock from further off |
| ground2 | aerial_grass_rock | grass, green fields, gardens |
| ground3 | aerial_ground_rock | dry ground, ploughed fields, gravel desert |
| ground4 | aerial_sand | sand |
| ground5 | cliff_side | beds and joints of a mountain face |
| wall0 | white_plaster_rough_01 | light walls |
| wall1 | red_brick_03 | red walls, chimneys |
| wall2 | concrete_wall_006 | grey walls; stains over all fronts, roofs and paving |
| wall3 | large_sandstone_blocks_01 | yellow stone walls |
| wall4 | clay_roof_tiles_02 | pitched roofs |
| wall5 | aerial_asphalt_01 | streets and flat roofs from the air |
| wall6 | asphalt_02 | streets, paving and flat roofs close by |

Each file holds three grey tiles, one under the other: brightness, height and warmth. `js/photo.js` loads them and the
shaders in `js/world.js` multiply the game's own colours by them, so a new photograph never changes the palette of the map.
Put a new surface at the end of its list in `build.py`, raise the count in `SETS` in `js/photo.js`, and raise the `?v=` number there
whenever a picture changes.
