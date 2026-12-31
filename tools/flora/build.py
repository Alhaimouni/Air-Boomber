"""Puts photographs of twigs, leaves, grass blades and bark together into the pictures js/flora.js hangs its plants from.
See README.md here.   Usage: python3 tools/flora/build.py <folder for the downloads>"""
import json, math, os, random, subprocess, sys
import numpy as np
from PIL import Image
from scipy import ndimage

S = 512
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'img', 'flora')
rnd = random.Random(7)


def fetch(folder, asset, kind, ext):
    path = os.path.join(folder, '%s_%s.%s' % (asset, kind, ext))
    if not os.path.exists(path):
        info = json.loads(subprocess.run(['curl', '-sS', 'https://api.polyhaven.com/files/' + asset], capture_output=True, check=True).stdout)
        subprocess.run(['curl', '-sS', '-o', path, info[kind]['1k'][ext]['url']], check=True)
    return Image.open(path)


def sheet(folder, asset, colour, alpha):
    c = fetch(folder, asset, colour, 'jpg').convert('RGB')
    a = np.array(fetch(folder, asset, alpha, 'png')).astype(float)
    a = a[..., 0] if a.ndim == 3 else a
    c.putalpha(Image.fromarray((a / a.max() * 255).astype('uint8')))
    return c


def cut(im, box):  # boxes are in thousandths of the sheet
    k = im.size[0] / 1000
    p = im.crop([int(v * k) for v in box])
    a = np.array(p); lab, n = ndimage.label(a[..., 3] > 60, np.ones((3, 3)))  # the largest piece only
    if n > 1: a[ndimage.binary_dilation(lab != 1 + np.argmax(ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)))) & (lab != 1 + np.argmax(ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)))), 3] = 0
    p = Image.fromarray(a, 'RGBA'); return p.crop(p.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())


def lit(im, f, warm=0.0):
    a = np.array(im).astype(float)
    a[..., :3] *= np.array([f * (1 + warm), f, f * (1 - warm)])
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA')


def put(cell, im, x, y, length, turn, squash=1.0):
    """lays a piece with its foot (middle of the lower edge) at x, y, pointing up and then turned clockwise by turn degrees"""
    h = max(2, int(length)); w = max(2, int(im.size[0] * h / im.size[1] * squash))
    im = im.resize((w, h), Image.LANCZOS)
    n = 2 * max(w, h) + 4
    big = Image.new('RGBA', (n, n)); big.paste(im, (n // 2 - w // 2, n // 2 - h)); big = big.rotate(-turn, Image.BICUBIC)
    paste(cell, big, int(x - n / 2), int(y - n / 2))


def paste(cell, big, x, y):
    lay = Image.new('RGBA', cell.size); lay.paste(big, (x, y)); cell.alpha_composite(lay)


def leaves(pieces, twig, seed, warm):
    r = random.Random(seed); c = Image.new('RGBA', (S, S))
    for i in range(9):
        a = r.uniform(-70, 70); put(c, lit(twig, 0.45), S / 2 + r.uniform(-20, 20), S * 0.72, S * r.uniform(0.3, 0.5), a, 0.4)
    n = 900
    for i in range(n):  # from the back to the front, the back ones in shade
        t = i / n; a = r.uniform(0, 6.283); d = math.sqrt(r.random()) * (0.385 + 0.045 * math.sin(a * 5 + seed) + 0.025 * math.sin(a * 9))
        put(c, lit(r.choice(pieces), 0.62 + 0.85 * t * r.uniform(0.75, 1.1), warm + r.uniform(-0.06, 0.08)), S / 2 + math.cos(a) * d * S, S / 2 + math.sin(a) * d * S * 0.96, r.uniform(27, 44), math.degrees(a) + 90 + r.uniform(-75, 75), r.uniform(0.6, 1.0))
    return c


def bough(big, small, seed, dense):
    r = random.Random(seed); c = Image.new('RGBA', (S, S)); n = 15
    for back in (1, 0):
        for i in range(n):
            t = i / n; y = S * (0.90 - 0.73 * t); ln = S * (0.37 * (1 - t) ** 0.8 + 0.12) * r.uniform(0.85, 1.12)
            for s in (-1, 1):
                put(c, lit(r.choice(big if ln > 90 else big + small), (0.62 if back else 1.0) * r.uniform(0.88, 1.12), r.uniform(-0.03, 0.05)), S / 2, y + r.uniform(-9, 9), ln, s * (r.uniform(46, 64) - back * 16), dense)
    put(c, big[0], S / 2, S * 0.30, S * 0.28, 0, 0.8)
    return c


def grass(green, dry, seed, n, tall, lean, share, wide=1.0):
    r = random.Random(seed); c = Image.new('RGBA', (S, S))
    for i in range(n):
        t = i / n; u = r.gauss(0, 0.17); u = max(-0.4, min(0.4, u)); p = r.choice(dry if r.random() < share else green)
        ln = S * tall * r.uniform(0.45, 1.0) * (1 - 0.5 * abs(u)); put(c, lit(p if r.random() < 0.5 else p.transpose(Image.FLIP_LEFT_RIGHT), (0.55 + 0.6 * t) * r.uniform(0.85, 1.15)), S * (0.5 + u), S * 0.995, ln, u * lean + r.uniform(-9, 9), wide)
    return c


def even(c, level=0.30):
    """the same picture with its average colour divided out, for the game to colour as it does the ground"""
    a = np.array(c).astype(float) / 255; lin = a[..., :3] ** 2.2; w = a[..., 3:]
    mean = (lin * w).sum((0, 1)) / w.sum(); lin = np.clip(lin / mean * level, 0, 1)
    a[..., :3] = lin ** (1 / 2.2); return Image.fromarray((a * 255).astype('uint8'), 'RGBA')


def filled(c):  # the empty parts take the average colour, so that small copies get no dark rim
    a = np.array(c).astype(float); w = a[..., 3:] / 255; mean = (a[..., :3] * w).sum((0, 1)) / max(w.sum(), 1)
    k = np.clip(w * 4, 0, 1); a[..., :3] = a[..., :3] * k + mean * (1 - k); return Image.fromarray(a.astype('uint8'), 'RGBA')


def main(folder):
    os.makedirs(folder, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    fir = sheet(folder, 'fir_tree_01', 'twig_diff', 'twig_alpha')
    twigs = [cut(fir, b) for b in [(305, 400, 650, 780), (640, 440, 960, 835), (650, 30, 940, 375), (190, 40, 430, 315)]]; tips = [cut(fir, (530, 90, 595, 230)), cut(fir, (490, 255, 620, 400))]
    lf = sheet(folder, 'island_tree_01', 'leaves_diff', 'leaves_alpha')
    # one leaf at a time: columns of the sheet
    lv = [cut(lf, b) for b in [(10, 10, 150, 400), (165, 10, 345, 395), (360, 20, 485, 365), (515, 40, 655, 365), (10, 620, 185, 980)]]
    gr = sheet(folder, 'grass_medium_02', 'Diffuse', 'Alpha')
    green = [cut(gr, b) for b in [(25, 10, 180, 965), (360, 220, 410, 730), (670, 165, 830, 895), (855, 15, 985, 998)]]
    dry = [cut(gr, b) for b in [(450, 50, 615, 770), (550, 440, 640, 810)]]
    dd = sheet(folder, 'dandelion_01', 'Diffuse', 'Alpha'); wd = sheet(folder, 'weed_plant_02', 'Diffuse', 'Alpha')
    heads = [cut(dd, (580, 15, 775, 245)), cut(dd, (815, 15, 985, 245))]; dl = [cut(dd, (25, 215, 160, 925)), cut(dd, (215, 210, 385, 790)).transpose(Image.FLIP_TOP_BOTTOM).transpose(Image.FLIP_TOP_BOTTOM)]
    dock = [cut(wd, (235, 10, 830, 285)).rotate(90, expand=True), cut(wd, (755, 150, 980, 500))]
    A = leaves(lv, dry[0], 1, -0.04); B = leaves(lv, dry[0], 2, 0.03)
    C = bough(twigs, tips, 3, 0.95); D = bough(twigs, tips, 4, 1.15)
    meadow = grass(green, dry, 5, 230, 0.95, 90, 0.14, 0.75)
    corn = grass(green, dry, 6, 120, 0.66, 26, 0.0, 0.55)
    r = random.Random(8)
    for i in range(34):  # ears of corn on straight stalks
        u = r.uniform(-0.36, 0.36); x = S * (0.5 + u); ln = S * r.uniform(0.62, 0.80); a = u * 20 + r.uniform(-4, 4); put(corn, lit(green[1], 0.9 + 0.3 * i / 34, 0.05), x, S * 0.995, ln, a, 0.35)
        ex = x + math.sin(math.radians(a)) * ln * 0.95; ey = S - math.cos(math.radians(a)) * ln * 0.95
        for k in range(11):
            for s in (-1, 1): put(corn, lit(dry[1], (1.0 + 0.12 * s) * r.uniform(0.85, 1.15)), ex, ey - k * 6.5, 25, s * 24 + a, 1.5)
    weeds = grass(green, dry, 9, 130, 0.78, 80, 0.12, 0.7)
    for i in range(26): u = r.uniform(-0.36, 0.36); put(weeds, lit(r.choice(dl + dl + dock), 0.55 + 0.5 * i / 26), S * (0.5 + u * 0.6), S * 0.99, S * r.uniform(0.18, 0.34), u * 170, 0.9)
    for i in range(9): u = r.uniform(-0.34, 0.34); ln = S * r.uniform(0.35, 0.72); put(weeds, green[1], S * (0.5 + u), S * 0.99, ln, u * 25, 0.4); put(weeds, lit(r.choice(heads), 1.05), S * (0.5 + u) + math.sin(math.radians(u * 25)) * ln, S * 0.99 - ln + 16, 32, u * 60, r.uniform(0.6, 1))
    scrub = Image.new('RGBA', (S, S))  # a low dry bush: thin branches, then sparse small leaves
    for i in range(60): u = r.uniform(-1, 1); put(scrub, lit(r.choice(dry), r.uniform(0.4, 0.8)), S / 2 + u * 30, S * 0.99, S * r.uniform(0.45, 0.85), u * 44, 0.25)
    for i in range(900): t = i / 900; a = r.uniform(0.0, 6.2832); d = r.uniform(0.1, 1) ** 0.6 * (0.30 + 0.05 * math.sin(a * 7)); put(scrub, lit(r.choice(lv), (0.45 + 0.7 * t) * r.uniform(0.8, 1.15), 0.05), S / 2 + math.cos(a) * d * S * 1.25, S * 0.60 - math.sin(a) * d * S * 1.05, r.uniform(18, 32), r.uniform(0, 360), 0.7)
    W = Image.new('RGBA', (4 * S, 2 * S))
    for i, c in enumerate([A, B, C, D, even(meadow), even(corn), weeds, scrub]): W.paste(filled(c), (i % 4 * S, i // 4 * S))
    W.save(os.path.join(OUT, 'plants.webp'), quality=82, alpha_quality=80, method=6, exact=True)
    bark = Image.new('RGB', (512, 512)); bark.paste(fetch(folder, 'tree_small_02', 'branch_diff', 'jpg').convert('RGB').resize((256, 512), Image.LANCZOS), (0, 0)); bark.paste(fetch(folder, 'fir_tree_01', 'bark_diff', 'jpg').convert('RGB').resize((256, 512), Image.LANCZOS), (256, 0))
    bark.save(os.path.join(OUT, 'bark.webp'), quality=75, method=6)


main(sys.argv[1])
