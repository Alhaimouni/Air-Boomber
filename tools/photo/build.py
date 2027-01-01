"""Bakes photographs of real surfaces into the two picture strips the game loads (img/photo/*.webp). See README.md here.

Usage: python3 tools/photo/build.py <folder for the downloads>

Every surface becomes three grey tiles, one under the other: brightness (half grey = the photo's own average), height, and
warmth (half grey = average, lighter = redder). The game multiplies its own colours by them, so the map keeps its palette.
"""
import os, sys, urllib.request
import numpy as np
from PIL import Image

URL = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/%s/%s_%s_1k.jpg'
# the order is the layer number used in js/photo.js; the second number is how much of the photo's large light and dark patches stays
SETS = {
    'ground': (1024, [('marble_cliff_05', 0.5), ('aerial_rocks_02', 0.7), ('aerial_grass_rock', 0.35), ('aerial_ground_rock', 0.35), ('aerial_sand', 0.3), ('cliff_side', 0.45)]),
    'wall': (512, [('white_plaster_rough_01', 0.5), ('red_brick_03', 0.4), ('concrete_wall_006', 0.8), ('large_sandstone_blocks_01', 0.6), ('clay_roof_tiles_02', 0.6), ('aerial_asphalt_01', 0.6), ('asphalt_02', 0.6)]),
}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'img', 'photo')


def fetch(folder, name, kind):
    path = os.path.join(folder, '%s.%s.jpg' % (name, kind))
    if not os.path.exists(path):
        req = urllib.request.Request(URL % (name, name, kind), headers={'User-Agent': 'game-asset-fetch'})
        with urllib.request.urlopen(req) as r, open(path, 'wb') as f:
            f.write(r.read())
    return Image.open(path)


def smooth(a, s):
    """Blur that wraps round the edges, so the tile still repeats without a seam."""
    n = a.shape[0]
    k = np.exp(-0.5 * (np.fft.fftfreq(n) * n / (n / (2 * np.pi * s))) ** 2)
    return np.fft.ifft2(np.fft.fft2(a) * k[:, None] * k[None, :]).real


def tiles(folder, name, keep, n):
    rgb = np.asarray(fetch(folder, name, 'diff').convert('RGB').resize((n, n), Image.LANCZOS), np.float64) / 255
    lin = rgb ** 2.2
    lum = lin @ [0.2126, 0.7152, 0.0722]
    big = smooth(lum, n / 7)
    lum = lum / (big / big.mean()) ** (1 - keep)
    lum /= lum.mean()
    warm = np.log((lin[..., 0] + 0.02) / (lin[..., 2] + 0.02))
    warm -= warm.mean()
    h = np.asarray(fetch(folder, name, 'disp').convert('L').resize((n, n), Image.LANCZOS), np.float64) / 255
    h -= smooth(h, n / 7)
    h /= max(np.percentile(np.abs(h), 99.5) * 2, 1e-3)
    return [np.clip(q, 0, 1) for q in (lum * 0.5, h + 0.5, warm * 0.25 + 0.5)]


def main():
    folder = sys.argv[1]
    os.makedirs(folder, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    for key, (n, names) in SETS.items():
        for i, (name, keep) in enumerate(names):
            strip = np.concatenate(tiles(folder, name, keep, n))
            path = os.path.join(OUT, '%s%d.webp' % (key, i))
            Image.fromarray((strip * 255 + 0.5).astype(np.uint8)).convert('RGB').save(path, quality=72, method=6)
            print(name, os.path.getsize(path) // 1024, 'KB')


main()
