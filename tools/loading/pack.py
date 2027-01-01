# Turns the original photographs into img/loading, and prints the tiny copies for the SHOTS list in js/loading.js.
# Run from the top folder: python3 -I tools/loading/pack.py <folder with the originals, named as below>. Where each one comes from is in THIRD-PARTY.md.
# Raise ?v= behind the pictures in js/loading.js after it. The jet comes from make.js (jet.png in the same folder) and its smoke from smoke.py
import base64, io, os, sys
from PIL import Image, ImageFilter
D, O = sys.argv[1], 'img/loading/'
# the part to keep, in parts of the width and height of the original: left edge, top edge, width. The height follows from 16:9
CUT = {'f16jo': (.155, .06, .845), 'sr71': (0, .125, 1), 'f22': (0, .1, 1), 'f35': (0, .11, 1), 'b2': (0, .05, 1), 'a10': (0, .08, 1), 'a380': (0, .08, 1)}
for n, (x, y, w) in CUT.items():
    f = os.path.join(D, n + '.jpg')
    if not os.path.exists(f): print(n, 'missing'); continue
    m = Image.open(f).convert('RGB'); W, H = m.size; cw = w * W; ch = cw * 9 / 16; top = min(y * H, H - ch); box = (x * W, top, x * W + cw, top + ch)
    for name, size, q in ((n, (2560, 1440), 82), (n + '-s', (1920, 1080), 82)):
        if size[0] > cw + 1: size = (1920, 1080)  # never enlarged
        if size[0] > cw + 1: print(name, 'is smaller than full HD:', int(cw))
        m.resize(size, Image.LANCZOS, box).filter(ImageFilter.UnsharpMask(0.7, 45, 2)).save(O + name + '.webp', quality=q, method=6)
    b = io.BytesIO(); m.resize((24, 14), Image.LANCZOS, box).save(b, 'WEBP', quality=45)
    print(n, os.path.getsize(O + n + '.webp') >> 10, os.path.getsize(O + n + '-s.webp') >> 10, 'KB', base64.b64encode(b.getvalue()).decode())
p = os.path.join(D, 'jet.png')
if os.path.exists(p):
    s = Image.open(p); s = s.crop(s.getbbox()); s.resize((560, round(s.height * 560 / s.width)), Image.LANCZOS).save(O + 'jet.webp', quality=86, method=6)
