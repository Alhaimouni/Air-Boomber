# Turns the PNG files of make.js into img/loading, and prints the tiny copies for the SHOTS list in js/loading.js.
# Run from the top folder: python3 tools/loading/pack.py <folder with the PNG files>. Raise ?v= behind the pictures in js/loading.js and css/loading.css after it
import base64, io, os, sys
from PIL import Image
D, O = sys.argv[1], 'img/loading/'
for n in 'f14 sr71 concorde f16jo a380 f22'.split():
    p = os.path.join(D, n + '.png')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGB'); im.save(O + n + '.webp', quality=74, method=6); im.resize((1280, 720), Image.LANCZOS).save(O + n + '-s.webp', quality=72, method=6)
    b = io.BytesIO(); im.resize((24, 14), Image.LANCZOS).save(b, 'webp', quality=40, method=6); print(n, base64.b64encode(b.getvalue()).decode())
p = os.path.join(D, 'jet.png')
if os.path.exists(p):
    s = Image.open(p); s = s.crop(s.getbbox()); s.resize((560, round(s.height * 560 / s.width)), Image.LANCZOS).save(O + 'jet.webp', quality=86, method=6)
