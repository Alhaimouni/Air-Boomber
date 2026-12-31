"""Paints the aircraft: img/f16jo/skin.webp (colour), data.webp (height, roughness, metal) and marks.webp (what must read the right way round on both sides).
python paint.py <work folder> <out folder>     needs build.py to have run (sections, layout, ao.png)"""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *; import falcon
W_, O_ = sys.argv[1], sys.argv[2]; os.makedirs(O_, exist_ok=True); LAY = json.load(open(W_+'/lay.json')); ISL, AT = LAY['islands'], LAY['at']; SEC, TRK = np.load(W_+'/sec.npz'), np.load(W_+'/trunk.npz')
W, H = 4096, 2048; Q = W/AT[0]; rnd = np.random.default_rng(247); hexc = lambda h: np.array([h >> 16 & 255, h >> 8 & 255, h & 255], float)
X, Y = np.meshgrid((np.arange(W)+.5)/Q, (np.arange(H)+.5)/Q) # metres on the sheet
def at(n, a, b): x, y, s, f = ISL[n]; return (x + a*s)*Q, (y + (-b if f else b)*s)*Q
def back(n): x, y, s, f = ISL[n]; return (X-x)/s, (Y-y)/s*(-1 if f else 1)
RECT = {'bodyU': (0, 0, 14.1, 1.77), 'bodyL': (0, 1.80, 14.1, 3.42), 'trunk': (0, 3.45, 9.1, 5.745), 'wingU': (0, 5.745, 5.35, 9.2), 'wingL': (5.4, 5.745, 10.6, 9.2), 'spine': (9.1, 3.45, 13.85, 4.6), 'tailU': (13.86, 3.6, 16.08, 5.6), 'tailL': (16.1, 3.6, 18.4, 5.6), 'ventral': (11.2, 6.0, 13.3, 7.2), 'fin': (12.7, 5.7, 18.4, 9.2)}
def mask(n): a, b, c, d = RECT[n]; m = (X >= a) & (X < c) & (Y >= b) & (Y < d); return m & ~((X < 13.3) & (Y < 7.2)) if n == 'fin' else m
# where on the sheet a point of the body lies: by its distance from the middle (x) or its height (y)
def on(k, z, x=None, y=None):
    if k == 'trunk':
        i = min(len(TRK['z'])-2, max(0, int(np.searchsorted(TRK['z'], z)-1))); t = float(np.clip((z-TRK['z'][i])/(TRK['z'][i+1]-TRK['z'][i]), 0, 1)); p = TRK['p'][i]*(1-t) + TRK['p'][i+1]*t
        if x is not None: j = int(np.argmax(p[:, 0])); q = p[j:]; return float(np.interp(-abs(x), -q[:, 0], q[:, 3]))
        return float(np.interp(-y, -p[:, 1], p[:, 3]))
    S = SEC['u' if k == 'bodyU' else 'l']; Z = SEC['z']; i = min(len(Z)-2, max(0, int(np.searchsorted(Z, z)-1))); t = (z-Z[i])/(Z[i+1]-Z[i]); r = []
    for p in (S[i], S[i+1]):
        if x is not None: o = np.argsort(p[:, 0], kind='stable'); r.append(np.interp(x, p[o, 0], p[o, 2]))
        else: c = -p[:, 1] if k == 'bodyU' else p[:, 1]; c = np.maximum.accumulate(c) if k == 'bodyU' else np.maximum.accumulate(c[::-1])[::-1]; o = np.argsort(c, kind='stable'); r.append(np.interp(-y if k == 'bodyU' else y, c[o], p[o, 2]))
    return float(r[0]*(1-t) + r[1]*t)
lines, dots, white, grime, panels = [Image.new('L', (W*2, H*2)) for _ in range(5)]; DL, DD, DW, DG, DP = [ImageDraw.Draw(i) for i in (lines, dots, white, grime, panels)]
def path(n, pts, step=.05):
    """pts in the island's own coordinates; ('x', z, x) and ('y', z, y) are looked up on the body"""
    q = []
    for a, b in zip(pts[:-1], pts[1:]):
        k = max(1, int(math.hypot(b[1]-a[1], b[2]-a[2])/step)) if isinstance(a[0], str) else 1
        for i in range(k): t = i/k; q.append((a[0], a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t) if k > 1 or isinstance(a[0], str) else a)
    q.append(pts[-1]); return [at(n, p[1], on(n, p[1], **{p[0]: p[2]})) if isinstance(p[0], str) else at(n, *p) for p in q]
def seam(n, *pts, w=1.6, k=255, rivets=.032, D=None):
    p = path(n, pts); pp = [(x*2, y*2) for x, y in p]; (D or DL).line(pp, fill=k, width=max(1, round(w*2)), joint='curve')
    if rivets: # fasteners on both sides of the seam
        s = [0]; 
        for a, b in zip(pp[:-1], pp[1:]): s.append(s[-1] + math.hypot(b[0]-a[0], b[1]-a[1]))
        if s[-1] < 8: return
        A = np.array(pp); 
        for d in np.arange(6, s[-1]-4, rivets*Q*2):
            i = min(len(s)-2, int(np.searchsorted(s, d)-1)); i = max(0, i); t = (d-s[i])/max(1e-6, s[i+1]-s[i]); c = A[i]*(1-t)+A[i+1]*t; v = A[i+1]-A[i]; v = v/max(1e-6, np.hypot(*v)); 
            for sg in (-1, 1): e = c + np.array([-v[1], v[0]])*sg*7.5; DD.ellipse((e[0]-1.7, e[1]-1.7, e[0]+1.7, e[1]+1.7), fill=200)
def hatch(n, z0, z1, b0, b1, key=None, k=None, r=.03, **kw):
    """an access panel; its corners in the island's coordinates"""
    P = [(z0, b0), (z1, b0), (z1, b1), (z0, b1), (z0, b0)]; P = [(key, *p) for p in P] if key else P; seam(n, *P, rivets=r, **kw); DP.polygon([(x*2, y*2) for x, y in path(n, P)], fill=int(k if k else rnd.integers(70, 190)))

# ---------------- body, above
for z in (-5.07, -4.72, -3.62, -2.45, -1.45, -.62, .28, 1.05, 1.98, 2.9, 3.55, 4.35, 5.12, 5.72):
    for n in ('bodyU', 'bodyL'):
        if n == 'bodyU' and z in (-4.72,): continue
        e = 1.62 if z > -2.4 else 1.5; seam(n, (z, .0 if n == 'bodyL' or not -4.4 < z < -2.2 else .2), (z, e), w=2.4 if z == -5.07 else 1.7)
seam('bodyU', ('x', -1.2, .16), ('x', 2.9, .16)); seam('bodyU', ('x', -1.2, .42), ('x', 5.9, .42)); seam('bodyU', ('x', .3, .70), ('x', 5.9, .66)); seam('bodyL', ('y', -5.05, -.12), ('y', -2.5, -.18)); seam('bodyL', ('x', -2.4, .70), ('x', 5.9, .66)); seam('bodyU', ('y', -5.05, .30), ('y', -4.45, .42))
hatch('bodyU', -5.0, -4.52, .33, .05, 'y'); hatch('bodyL', -4.95, -4.3, .02, -.13, 'y'); hatch('bodyL', -4.2, -3.7, .06, -.14, 'y'); hatch('bodyL', -3.55, -2.95, .06, -.18, 'y'); hatch('bodyU', -4.3, -3.7, .52, .30, 'y'); hatch('bodyU', -3.5, -2.6, .60, .30, 'y')
for z0, z1, a, b in ((-.55, .2, .20, .39), (.35, 1.0, .20, .39), (1.12, 1.9, .20, .39), (2.05, 2.8, .20, .39), (3.0, 3.5, .20, .39), (3.62, 4.3, .20, .40), (4.42, 5.05, .20, .40), (-1.35, -.7, .47, .66), (.4, .95, .46, .66), (2.1, 2.8, .46, .64), (3.65, 4.25, .45, .63), (4.5, 5.0, .45, .62), (-2.2, -1.6, .72, .92), (-1.3, -.75, .78, 1.0), (4.45, 5.0, .75, 1.08), (5.2, 5.65, .75, 1.08), (3.1, 3.5, .75, 1.08)): hatch('bodyU', z0, z1, a, b, 'x')
for z0, z1, a, b in ((-1.3, -.7, .78, 1.02), (3.65, 4.25, .74, 1.08), (4.45, 5.05, .74, 1.08), (3.1, 3.5, .74, 1.08), (5.2, 5.65, .75, 1.08)): hatch('bodyL', z0, z1, a, b, 'x')
hatch('bodyU', .42, .92, 0, .11, 'x', k=60) # refuelling receptacle
for n in ('bodyU', 'bodyL'): hatch(n, 5.97, 6.83, .64, 1.06); [seam(n, (6.0+i*.14, .66), (6.0+i*.14, 1.04), rivets=0, w=1.1) for i in range(1, 6)]
# ---------------- belly
Ztr = np.linspace(-3.2, 5.7, 60)
for z in (-2.95, -2.42, -1.05, -.35, .42, 1.98, 2.7, 3.5, 4.3, 5.1): seam('trunk', (z, .25), (z, 2.2))
for y in (-.52, -.78): seam('trunk', *[('y', z, y - (0 if z < 1.5 else 0) + max(0, z-1.8)*.11) for z in np.linspace(-2.75, 5.3, 12)])
seam('trunk', *[('x', z, .42) for z in np.linspace(-2.9, 4.6, 12)]); seam('trunk', *[('x', z, .16) for z in np.linspace(2.0, 5.5, 8)])
for z0, z1, a, b in ((-2.3, -1.75, -.55, -.75), (-1.65, -1.12, -.55, -.75), (-.95, -.42, -.55, -.75), (-.25, .35, -.55, -.75), (.5, 1.1, -.55, -.75), (1.2, 1.9, -.55, -.75), (2.05, 2.6, -.55, -.72), (-.95, -.45, -.82, -1.0), (2.08, 2.6, -.8, -.95)): hatch('trunk', z0, z1, a, b, 'y')
for z0, z1, a, b in ((-.9, -.42, .05, .38), (-.28, .34, .05, .38), (2.1, 2.62, .2, .4), (2.8, 3.42, .2, .4), (3.6, 4.2, .19, .38), (2.1, 2.62, .01, .13), (3.6, 4.2, .01, .13), (4.4, 5.0, .01, .13)): hatch('trunk', z0, z1, a, b, 'x')
# ---------------- wings and tails: spars along the span, ribs along the chord
def surf(n, le, te, x0, x1, sp, ribs, doors, tip=None):
    for c in sp: seam(n, *[(le(x)+c*(te(x)-le(x)), x) for x in (x0, x1)], rivets=.036)
    for x in ribs: seam(n, (le(x)+.13*(te(x)-le(x)), x), (le(x)+.78*(te(x)-le(x)), x), rivets=.036)
    for c0, c1, a, b in doors: P = [(le(x)+c*(te(x)-le(x)), x) for c, x in ((c0, a), (c1, a), (c1, b), (c0, b), (c0, a))]; seam(n, *P, rivets=.03); DP.polygon([(x*2, y*2) for x, y in path(n, P)], fill=int(rnd.integers(80, 180)))
WT = lambda x: 3.15
for n in ('wingU', 'wingL'): surf(n, wle, WT, 1.2, 4.5, (.17, .30, .44, .58, .70), (1.75, 2.35, 2.95, 3.44, 4.05), ((.46, .56, 2.45, 2.65), (.32, .42, 3.05, 3.2), (.46, .56, 3.55, 3.75), (.19, .28, 1.85, 2.1)))
tle, tte = (lambda x: 4.86 + (x-1.19)*.8391), (lambda x: 6.98 if x < 2.52 else 6.98-(x-2.52)*.62)
for n in ('tailU', 'tailL'): surf(n, tle, tte, 1.22, 2.76, (.10, .86), (1.5, 1.95, 2.4), ())
fle, fte = (lambda y: 3.60 + (y-.98)*1.245), (lambda y: 6.28 + (y-.98)*.505)
for y in (1.02, 1.1, 2.68): seam('fin', (fle(y), y), (fte(y), y))
for c in (.12, .40, .56, .70): seam('fin', *[(fle(y)+c*(fte(y)-fle(y)), y) for y in (1.1, 2.68)])
seam('ventral', (2.9, .5), (4.38, .5)); seam('ventral', (3.4, .34), (3.5, 1.0))
for z in (3.05, 3.8, 4.55, 5.3, 6.05, 6.7): seam('spine', (z, 0), (z, .8))
seam('spine', (3.1, .14), (6.9, .16)); [hatch('spine', z, z+.5, .30, .52) for z in (3.95, 4.7, 5.45, 6.12)]
# ---------------- white lines and small stencils (too small to read, so they may be mirrored)
line = lambda n, *p, w=1.3: seam(n, *p, w=w, rivets=0, D=DW)
line('bodyU', ('x', -.55, .27), ('x', 2.6, .27)); line('bodyU', ('x', .30, .135), ('x', 1.02, .135), w=2); line('bodyU', ('x', .30, 0), ('x', .30, .135), w=2)
line('bodyU', ('x', -1.0, .44), ('x', -.62, .44)); line('bodyU', (5.12, .02), (5.12, 1.5), w=1); line('bodyL', (5.12, .4), (5.12, 1.5), w=1)
for n in ('wingU',): line(n, (wle(1.25)+.62, 1.3), (wle(3.3)+.42, 3.3)); line(n, (2.18, 1.3), (2.30, 3.35))
def stencil(n, a, b, rows=3, w=.10, h=.016, vert=False):
    for i in range(rows):
        d = 0; L = w*(1 if i == 0 else rnd.uniform(.5, .95))
        while d < L:
            l = rnd.uniform(.006, .02); p = at(n, *((a+d, b+i*h) if not vert else (a+i*h, b+d))); q = at(n, *((a+min(L, d+l), b+i*h+.009) if not vert else (a+i*h+.009, b+min(L, d+l)))); DW.rectangle((min(p[0], q[0])*2, min(p[1], q[1])*2, max(p[0], q[0])*2, max(p[1], q[1])*2), fill=int(rnd.integers(120, 190))); d += l+.006
for _ in range(46): n = ['bodyU', 'bodyL', 'trunk'][int(rnd.integers(3))]; z = rnd.uniform(-4.2, 5.2) if n != 'trunk' else rnd.uniform(-2.5, 4.4); stencil(n, z, rnd.uniform(.45, 1.1) if n != 'trunk' else rnd.uniform(.5, 1.5), int(rnd.integers(1, 4)), rnd.uniform(.05, .13))
for n in ('wingU', 'wingL'): [stencil(n, wle(x)+rnd.uniform(.8, 2.0 if x < 3 else 1.2), x, int(rnd.integers(1, 4)), .09, vert=True) for x in np.linspace(1.4, 4.2, 9)]
for n in ('tailU', 'tailL'): stencil(n, 6.3, 1.4, 2, .1, vert=True); stencil(n, 6.4, 2.2, 1, .1, vert=True)
# ---------------- colour
def noise(sx, sy, seed): # soft noise with a grain of sx by sy metres
    r = np.random.default_rng(seed); a = r.random((max(2, int(AT[1]/sy))+2, max(2, int(AT[0]/sx))+2)).astype(np.float32); return np.asarray(Image.fromarray(a, 'F').resize((W, H), Image.BICUBIC))*2-1
half = lambda im: np.asarray(im.resize((W, H), Image.LANCZOS), np.float32)/255
UP, LO, NOSE = hexc(0x656c76), hexc(0x7c848c), hexc(0x92979a); C = np.zeros((H, W, 3), np.float32) + UP
for n in ('bodyL', 'trunk', 'wingL', 'tailL', 'ventral'): C[mask(n)] = LO
za, b = back('bodyL'); m = mask('bodyL'); E = np.interp(za, SEC['z'], SEC['l'][:, 0, 2]); f = np.clip((b - (E - .16))/.12, 0, 1)*np.clip((-3.6 - za)/.4, 0, 1)*m; C += (UP-LO)*f[..., None] # the two greys meet softly under the nose
za, b = back('trunk'); f = np.clip((.45-b)/.15, 0, 1)*mask('trunk')*.6; C += (UP-LO)*f[..., None]
for n in ('bodyU', 'bodyL'): za, b = back(n); C[mask(n) & (za < -5.07)] = NOSE
# fin: the falcon
A = falcon.draw(); S = falcon.S; src = [(168, 432), (668, 40), (888, 105), (668, 492)]; dst = [(3.60, .98), (6.24, 3.10), (7.27, 2.95), (6.28, .98)]; M = []; R = []; SS = 2; FX0, FY0 = int(12.7*Q), int(5.7*Q); fw, fh = W-FX0, H-FY0
for (u, v), (z, y) in zip(src, dst): x, w = at('fin', z, y); x = (x-FX0)*SS; w = (w-FY0)*SS; M += [[x, w, 1, 0, 0, 0, -u*S*x, -u*S*w], [0, 0, 0, x, w, 1, -v*S*x, -v*S*w]]; R += [u*S, v*S]
F = A.transform((fw*SS, fh*SS), Image.PERSPECTIVE, tuple(np.linalg.solve(np.array(M), np.array(R))), Image.BICUBIC, fillcolor=(64, 66, 75)).resize((fw, fh), Image.LANCZOS); m = mask('fin')[FY0:, FX0:]; C[FY0:, FX0:][m] = np.asarray(F, np.float32)[m]
za, b = back('fin'); C[mask('fin') & (b < 1.02)] = UP
# wear: each panel its own shade, cloudy fading, streaks along the airflow, dirt round the seams
P = half(panels); L = half(lines); B = half(dots); T = half(white); fin = mask('fin')*1.0; wear = 1-.75*fin
k = 1 + wear*((P > .1)*(P-.5)*.13 + .050*noise(.9, .5, 1) + .035*noise(.22, .16, 2) + .035*noise(.6, .035, 3) + .018*noise(.03, .02, 4))
for n in ('wingU', 'wingL', 'tailU', 'tailL'): k += mask(n)*.035*noise(.5, .05, 5)
soft = np.asarray(lines.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(7)), np.float32)/255; k -= wear*np.clip(soft*1.3, 0, .30)*.36
# stains: engine heat at the end, oil under the belly, soot behind the gun (upper left strake; shared by both sides, so faint)
z, b = back('trunk'); st = mask('trunk')*np.clip((b-1.35)/.5, 0, 1)*np.clip((z+.5)/3, 0, 1); k -= .13*st*(.6+.4*noise(1.4, .05, 6))
z, b = back('bodyL'); k -= .10*mask('bodyL')*np.clip((z-4)/2, 0, 1); z, b = back('bodyU'); k -= .10*mask('bodyU')*np.clip((z-5)/1.2, 0, 1)*(.7+.3*noise(.5, .06, 7))
C *= k[..., None]; metal = np.zeros((H, W), np.float32); 
for n in ('bodyU', 'bodyL'): # bare metal ring in front of the nozzle
    z, b = back(n); z1 = 5.74 + .012*np.sin(b*40); f = np.clip((z-z1)/.012, 0, 1)*mask(n)*(z < 5.95)*(b < .72); C += (hexc(0x6f6d6a)*(1+.10*noise(.02, .2, 8)[..., None]) - C)*f[..., None]*.9; metal = np.maximum(metal, f)
# chips along the edges of the wings
g = noise(.05, .03, 9); 
for n, le in (('wingU', wle), ('wingL', wle), ('tailU', tle), ('tailL', tle)): z, b = back(n); f = np.clip(1-(z-le(b))/.035, 0, 1)*mask(n)*np.clip(g*2.2-.3, 0, 1); C += (hexc(0x9aa0a4)-C)*f[..., None]*.7; metal = np.maximum(metal, f*.7)
AO = np.asarray(Image.open(W_+'/ao.png').convert('L').filter(ImageFilter.MedianFilter(3)).resize((W, H), Image.BICUBIC), np.float32)/255; ao = 1-(1-np.clip(AO*1.05, 0, 1))*.62
for n in ('wingU', 'wingL', 'tailU', 'tailL', 'fin', 'ventral'): m = mask(n); ao[m] = np.maximum(ao[m], .90)
C *= (1-np.clip(L, 0, 1)*(.52*wear+.05))[..., None]*(1-B*.20*wear)[..., None]; C += (hexc(0xd9dcde)-C)*(T*.8)[..., None]; C *= ao[..., None]
Image.fromarray(np.clip(C, 0, 255).astype(np.uint8)).save(O_+'/skin.webp', quality=88, method=6)
rough = .56 + .06*noise(.5, .3, 11) + .05*noise(.08, .05, 12) - .20*metal + .10*np.clip(soft, 0, .5); hgt = .75 - .62*np.clip(L, 0, 1) - .25*B + .05*noise(.35, .3, 13)*wear
d = np.stack([hgt, rough, metal], -1); Image.fromarray(np.clip(d*255, 0, 255).astype(np.uint8)).resize((2048, 1024), Image.LANCZOS).save(O_+'/data.webp', quality=90, method=6)

# ---------------- marks: words, numbers, badges. 2048 x 1024 with a clear ground
K = 3; mk = Image.new('RGBA', (2048*K, 1024*K), (235, 238, 240, 0)); D = ImageDraw.Draw(mk); DEC = {}; WHT, LGT, BLK = (232, 235, 237, 255), (176, 181, 186, 255), (24, 25, 28, 255)
def font(px, bold=True): return ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf' if os.path.exists('/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf') else '/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf', px)
def word(box, s, col, fill=.98, narrow=.62):
    x, y, w, h = [q*K for q in box]; f = font(400); b = f.getbbox(s); t = Image.new('L', (b[2]-b[0], b[3]-b[1])); ImageDraw.Draw(t).text((-b[0], -b[1]), s, font=f, fill=255); th = min(h*fill, w*fill/(t.width*narrow)*t.height); t = t.resize((int(min(w*fill, t.width/t.height*th*.95)), int(th)), Image.LANCZOS); mk.paste(Image.new('RGBA', t.size, col), (int(x+(w-t.width)/2), int(y+(h-t.height)/2)), t)
def put(name, px, size, at_, where, side='b', **k): DEC[name] = dict(px=px, size=size, at=at_, on=where, side=side, **k)
word((8, 8, 1400, 100), 'ROYAL JORDANIAN AIR FORCE', WHT); put('title', [8, 8, 1400, 100], [2.20, .125], [5.35, .875], 'body')
word((8, 120, 760, 64), '1ST FIGHTER SQUADRON', WHT); put('squadron', [8, 120, 760, 64], [1.25, .095], [5.35, .745], 'body')
word((1430, 8, 260, 140), '247', LGT); put('number', [1430, 8, 260, 140], [.40, .19], [-4.72, .055], 'body')

# rescue arrow
x, y = 800*K, 124*K; D.polygon([(x, y+27*K), (x+50*K, y), (x+50*K, y+12*K), (x+330*K, y+12*K), (x+330*K, y+44*K), (x+50*K, y+44*K), (x+50*K, y+56*K)], fill=(214, 178, 52, 255)); word((860, 139, 250, 26), 'RESCUE', BLK); put('rescue', [798, 122, 336, 60], [.52, .10], [-3.85, .36], 'body')
# ejection seat triangle
x, y = 1200*K, 116*K; D.polygon([(x, y), (x+90*K, y), (x+45*K, y+78*K)], fill=WHT); D.polygon([(x+9*K, y+5*K), (x+81*K, y+5*K), (x+45*K, y+67*K)], fill=(168, 44, 40, 255)); word((1222, 124, 46, 14), 'DANGER', WHT); word((1228, 142, 34, 12), 'SEAT', WHT); put('seat', [1198, 114, 94, 82], [.135, .12], [-3.02, .42], 'body')
# squadron badge: wreath, crown, falcon's head
def badge(cx, cy, r):
    cx, cy, r = cx*K, cy*K, r*K; e = lambda q, c, dx=0, dy=0: D.ellipse((cx+dx-q, cy+dy-q, cx+dx+q, cy+dy+q), fill=c); e(r*.80, (44, 47, 54, 255), 0, r*.14)
    for s in (-1, 1):
        for i in range(11): a = math.radians(100+i*15.5)*1; px, py = cx + s*math.cos(a-math.pi/2+math.pi/2)*-r*.74, cy + r*.14 + math.sin(a)*r*.74; D.ellipse((px-r*.10, py-r*.10, px+r*.10, py+r*.10), fill=(196, 201, 205, 255))
    e(r*.56, (196, 201, 205, 255), 0, r*.14); e(r*.50, (58, 62, 71, 255), 0, r*.14)
    D.polygon([(cx-r*.26, cy-r*.62), (cx-r*.32, cy-r*.92), (cx-r*.13, cy-r*.76), (cx, cy-r*1.0), (cx+r*.13, cy-r*.76), (cx+r*.32, cy-r*.92), (cx+r*.26, cy-r*.62)], fill=(196, 201, 205, 255))
    D.polygon([(cx-r*.40, cy+r*.16), (cx-r*.20, cy-r*.06), (cx+r*.05, cy-r*.14), (cx+r*.40, cy-r*.10), (cx+r*.18, cy+r*.12), (cx+r*.34, cy+r*.30), (cx+r*.04, cy+r*.34), (cx-r*.10, cy+r*.52), (cx-r*.12, cy+r*.26), (cx-r*.26, cy+r*.24)], fill=(226, 229, 231, 255))
badge(1380, 210, 88); put('badge', [1286, 116, 188, 188], [.36, .36], [-1.38, .47], 'body')
# roundel of the Royal Jordanian Air Force: black, white, green, the red wedge with the white star
cx, cy, r = 160*K, 360*K, 150*K; e = lambda q, c: D.ellipse((cx-q, cy-q, cx+q, cy+q), fill=c); e(r, (20, 20, 22, 255)); e(r*.667, (236, 238, 238, 255)); e(r*.333, (0, 104, 56, 255)); D.pieslice((cx-r, cy-r, cx+r, cy+r), 225, 315, fill=(178, 28, 40, 255)); sr = r*.17; sy = cy-r*.66
D.polygon([(cx+math.sin(i*math.pi/7)*(sr if i % 2 == 0 else sr*.45), sy-math.cos(i*math.pi/7)*(sr if i % 2 == 0 else sr*.45)) for i in range(14)], fill=(240, 240, 240, 255))
put('roundelU', [8, 208, 304, 304], [.80, .80], [1.70, 3.0], 'wing', up=1); put('roundelL', [8, 208, 304, 304], [.60, .60], [2.03, 3.75], 'wing', up=-1)
# the stylised 5 high on the fin
f5 = [(415, 60), (570, 60), (552, 100), (462, 100), (450, 135), (520, 135), (545, 160), (520, 235), (485, 265), (375, 265), (390, 225), (470, 225), (490, 172), (400, 172)]
ox, oy, s = 330, 215, 1.0; D.polygon([((ox + (x-370)*s)*K, (oy + (y-55)*s)*K) for x, y in f5], fill=WHT); put('fin5', [326, 211, 210, 222], [.235, .25], [6.02, 2.60], 'fin')
# gun: a trough with a slotted plate, left side only (nose to the left)
x, y = 560*K, 220*K; D.rounded_rectangle((x, y, x+700*K, y+120*K), 58*K, fill=(48, 50, 54, 255)); D.rounded_rectangle((x+4*K, y+6*K, x+330*K, y+108*K), 50*K, fill=(17, 17, 18, 255)); D.ellipse((x+24*K, y+26*K, x+118*K, y+92*K), fill=(3, 3, 3, 255))
for i in range(9): D.rounded_rectangle((x+(350+i*36)*K, y+22*K, x+(366+i*36)*K, y+98*K), 7*K, fill=(8, 8, 9, 255))
for i in range(40): q = x+(12+i*17.4)*K; D.ellipse((q, y-13*K, q+5*K, y-8*K), fill=(40, 42, 46, 220)); D.ellipse((q, y+126*K, q+5*K, y+131*K), fill=(40, 42, 46, 220))
put('gun', [556, 204, 710, 150], [.80, .17], [-2.32, .285], 'body', 'l')
# soot the gun leaves on the paint behind it
so = np.zeros((130, 700, 4), np.float32); yy, xx = np.mgrid[0:130, 0:700]; so[..., :3] = (26, 26, 28); fall = np.clip(1-xx/690, 0, 1)**1.3*np.exp(-((yy-65)/(20+xx*.05))**2)*np.clip(xx/40, 0, 1); so[..., 3] = 150*fall; mk.paste(Image.fromarray(so.astype(np.uint8)).resize((700*K, 130*K)), (560*K, 370*K)); put('soot', [560, 370, 700, 130], [1.5, .20], [-1.18, .285], 'body', 'l')
# formation light strips and small notices
for i, (nm, z, y, w, h) in enumerate((('stripN', -4.86, .40, .30, .045),)): px = [1300, 330+i*30, 200, 22]; D.rounded_rectangle([q*K for q in (px[0], px[1], px[0]+px[2], px[1]+px[3])], 5*K, fill=(168, 176, 128, 255)); put(nm, px, [w, h], [z, y], 'body' if y < 1 else 'fin')
for i, (s, z, y, w) in enumerate((('JET INTAKE', -2.72, -.70, .30), ('DANGER', -2.72, -.62, .22), ('NO STEP', -1.9, .30, .15), ('ARRESTING HOOK DANGER', 4.2, -.42, .42))): px = [1300, 400+i*32, 260, 26]; word(px, s, (198, 60, 52, 255) if s in ('DANGER', 'JET INTAKE') else WHT); put('note%d' % i, px, [w, .04], [z, y], 'body')
word([1300, 540, 260, 40], 'NO STEP', WHT); put('noflap', [1300, 540, 260, 40], [.26, .045], [2.72, 2.3], 'wing', up=1)
mk = mk.resize((2048, 1024), Image.LANCZOS); a = np.array(mk); flat = np.array(mk.convert('RGBA')); 
# spread the colour under the clear parts, so that small versions of the picture do not get a pale rim
rgb = flat[..., :3].astype(np.float32); al = flat[..., 3:4].astype(np.float32)/255; acc = rgb*al; wgt = al.copy()
def g_(q, r):
    for ax in (0, 1): c = np.cumsum(np.concatenate([np.zeros_like(q.take([0], ax)), np.pad(q, [(r, r) if i == ax else (0, 0) for i in range(3)], mode='edge')], ax), ax); n = q.shape[ax]; q = (c.take(range(2*r+1, 2*r+1+n), ax) - c.take(range(n), ax))/(2*r+1)
    return q
for r_ in (2, 5, 12): acc = acc + g_(acc, r_)*(1-al)*.2; wgt = wgt + g_(wgt, r_)*(1-al)*.2
rgb = np.where(al > .98, rgb, acc/np.maximum(wgt, 1e-5)); out = np.concatenate([np.clip(rgb, 0, 255), al*255], -1).astype(np.uint8); Image.fromarray(out).crop((0, 0, 2048, 600)).save(O_+'/marks.webp', quality=92, method=6, exact=True)
for d_ in DEC.values(): d_['px'] = [int(q) for q in d_['px']]
json.dump(DEC, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decals.json'), 'w'), indent=1); print(len(DEC), 'marks', {f: os.path.getsize(O_+'/'+f)//1024 for f in os.listdir(O_)})
