"""Step 3: lays the skin of an aircraft out flat and draws its joints, hatches, rivets and wear: img/fleet/<id>.webp, and <work>/<id>/lay.npz with the place of every corner on it.
python paint.py <work folder> <id> <img/fleet>
The picture holds no paint colours, those come from js/skin.js: brightness is the height of the skin, blue the tone of each panel, red the dirt."""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from types_ import TYPES, big
W_, ID, O_ = sys.argv[1:4]; D = W_+'/'+ID; S = TYPES[ID]; H = json.load(open(D+'/plain.json')); M = np.load(D+'/model.npz'); TW, TH = S['tex']; SS = 2; rnd = np.random.default_rng(sum(map(ord, ID))*7); ST = S['style']; BIG = big(S)
class Chart: pass
C = {}; own = {} # chart name -> chart; part -> list of (corner numbers, chart, along, across)
def chart(n): C.setdefault(n, Chart()); c = C[n]; c.n = n; c.a = getattr(c, 'a', []); c.b = getattr(c, 'b', []); c.p = getattr(c, 'p', []); return c
def comps(n, f):
    up = np.arange(n)
    while True: # labels spread along the faces
        m = up[f].min(1); q = up.copy(); np.minimum.at(q, f[:, 0], m); np.minimum.at(q, f[:, 1], m); np.minimum.at(q, f[:, 2], m); q = q[q]
        if (q == up).all(): return up
        up = q
for i, h in enumerate(H['parts']):
    w, uv, f, nn = (M['%d_%s' % (i, k)] for k in ('w', 'uv', 'f', 'n')); L = own[i] = []
    if not len(w): continue
    if h['foil'] >= 0: # both skins of a wing and its flaps share one drawing
        F = np.array(H['foils'][h['foil']]); s = F[:, 1 if h['fin'] else 0]; a, b = uv[:, 1], np.clip(uv[:, 0], s.min(), s.max()); c = chart('f%d' % h['foil']); c.kind = 'foil'; c.fin = h['fin']; c.F = F
        ok = (uv[:, 0] > s.min()-.01) & (uv[:, 0] < s.max()+.01); c.a.append(a[ok]); c.b.append(b[ok]); c.p.append(w[ok]); L.append((np.arange(len(w)), c, a, b)); c.moves = getattr(c, 'moves', False)
    elif h['n'] == 24: c = chart('p%d' % i); c.kind = 'plate'; v = M['%d_v' % i]; e = np.argsort(np.ptp(v, axis=0)); a, b = v[:, e[2]], v[:, e[1]]; c.a.append(a); c.b.append(b); c.p.append(w); L.append((np.arange(len(w)), c, a, b))
    else:
        lab = comps(len(w), f); fn = np.cross(w[f[:, 1]]-w[f[:, 0]], w[f[:, 2]]-w[f[:, 0]]); sym = len(h['mats']) == 1 and abs(w[:, 0].min()+w[:, 0].max()) < .05; side = {}
        for l in np.unique(lab[f[:, 0]]): side[l] = 'u' if fn[lab[f[:, 0]] == l][:, 1].sum() > 0 else 'l'
        sd = np.array([side.get(l, 'u') for l in lab])
        for q in 'ul':
            k = np.nonzero(sd == q)[0]
            if not len(k): continue
            c = chart('p%d%s' % (i, q)); c.kind = 'body'; c.sym = sym; a, b = uv[k, 1], np.abs(uv[k, 0]) if sym else uv[k, 0]; c.a.append(a); c.b.append(b); c.p.append(w[k]); L.append((k, c, a, b))
for c in C.values(): c.a, c.b, c.p = np.concatenate(c.a), np.concatenate(c.b), np.vstack(c.p); c.a0, c.b0 = c.a.min(), c.b.min(); c.w, c.h = np.ptp(c.a), np.ptp(c.b)
# ---------- packing: rows of falling height, the scale as large as fits
def pack(s, put=False):
    x = y = row = 0; g = 8
    for c in sorted(C.values(), key=lambda c: -c.h):
        w, h = c.w*s+g, c.h*s+g
        if w > TW: return False
        if x+w > TW: # a short piece may still go on top of the row further along
            x = 0; y += row; row = 0
        if y+h > TH: return False
        if put: c.x, c.y = x+g/2, y+g/2
        x += w; row = max(row, h)
    return True
lo, hi = 5, 900
for _ in range(30): m = (lo+hi)/2; lo, hi = (m, hi) if pack(m) else (lo, m)
Q = min(lo, 330); pack(Q, True); print(ID, 'charts', len(C), 'pixels per metre %.0f' % Q)
for i, h in enumerate(H['parts']):
    n = len(M['%d_w' % i]); u2 = np.zeros((n, 2))
    for k, c, a, b in own[i]: u2[k] = np.column_stack([(c.x+(a-c.a0)*Q)/TW, 1-(c.y+(b-c.b0)*Q)/TH])
    own[i] = u2
np.savez(D+'/lay.npz', **{str(i): u for i, u in own.items()})
# ---------- drawing, in metres on each chart
lines, dots, tone, soft = [Image.new('L', (TW*SS, TH*SS), k) for k in (0, 0, 128, 0)]; DL, DD, DT, DS = [ImageDraw.Draw(i) for i in (lines, dots, tone, soft)]; K = Q*SS
def xy(c, p): return [((c.x+(a-c.a0)*Q)*SS, (c.y+(b-c.b0)*Q)*SS) for a, b in p]
def clip(c, p): return [(min(max(a, c.a0-.02), c.a0+c.w+.02), min(max(b, c.b0-.02), c.b0+c.h+.02)) for a, b in p]
LW = max(2, .0085*K) if not BIG else max(2, .012*K) # width of a joint
def seam(c, p, w=1, k=255, rivets=0, d=None):
    q = xy(c, clip(c, p)); (d or DL).line(q, fill=k, width=max(1, round(LW*w)), joint='curve')
    if rivets:
        A = np.array(q); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(A, axis=0).T))]); r = max(1., .0042*K) if not BIG else max(1., .007*K)
        for t in np.arange(rivets*K/2, s[-1], rivets*K):
            j = min(len(s)-2, int(np.searchsorted(s, t)-1)); e = A[j]+(A[j+1]-A[j])*(t-s[j])/max(1e-6, s[j+1]-s[j]); v = A[j+1]-A[j]; v = v/max(1e-6, np.hypot(*v)); g = LW*.5+r*2.4
            for sg in (-1, 1): x, y = e[0]-v[1]*sg*g, e[1]+v[0]*sg*g; DD.ellipse((x-r, y-r, x+r, y+r), fill=210)
def fill(c, p, k): DT.polygon(xy(c, clip(c, p)), fill=int(np.clip(k, 0, 255)))
def rrect(a0, a1, b0, b1, r=.03):
    r = min(r, abs(a1-a0)*.3, abs(b1-b0)*.3); p = []
    for (x, y, t0) in ((a1-r, b1-r, 0), (a0+r, b1-r, 90), (a0+r, b0+r, 180), (a1-r, b0+r, 270)): p += [(x+r*math.cos(math.radians(t0+t)), y+r*math.sin(math.radians(t0+t))) for t in (0, 30, 60, 90)]
    return p+[p[0]]
def saw(a, b0, b1, w): # a joint in points, as on stealth types
    n = max(1, round(abs(b1-b0)/w)); return [(a+(w*.45 if i % 2 else 0), b0+(b1-b0)*i/(2*n)) for i in range(2*n+1)]
def hatch(c, a0, a1, b0, b1, kind=None, t=None, w=.8):
    kind = kind or ('hex' if ST == 'stealth' else 'rect'); e = min(abs(b1-b0)*.4, abs(a1-a0)*.35); bm = (b0+b1)/2
    p = {'rect': lambda: rrect(a0, a1, b0, b1), 'round': lambda: [(a0+(a1-a0)*(.5+.5*math.cos(q)), b0+(b1-b0)*(.5+.5*math.sin(q))) for q in np.linspace(0, 2*math.pi, 25)], 'hex': lambda: [(a0, bm), (a0+e, b0), (a1-e, b0), (a1, bm), (a1-e, b1), (a0+e, b1), (a0, bm)], 'saw': lambda: saw(a0, b0, b1, abs(b1-b0)/2)+saw(a1, b0, b1, abs(b1-b0)/2)[::-1]+[(a0, b0)]}[kind]()
    if t is None: t = rnd.normal(0, 13)
    fill(c, p, 128+t); seam(c, p, w, rivets=0 if ST == 'stealth' or kind == 'saw' else (.03 if not BIG else .06)); return p
def grille(c, a0, a1, b0, b1, n=6):
    p = rrect(a0, a1, b0, b1, .02); fill(c, p, 20); seam(c, p, .8)
    for i in range(1, n): seam(c, [(a0+(a1-a0)*i/n, b0), (a0+(a1-a0)*i/n, b1)], .9, 200)
# where on a chart a point of the airframe is: found by its station and one or two of x, y
def find(c, z, x=None, y=None):
    d = (c.p[:, 2]-z)**2*1.5
    if x is not None: d = d+(np.abs(c.p[:, 0])-abs(x))**2
    if y is not None: d = d+(c.p[:, 1]-y)**2
    j = np.argsort(d)[:4]; w = 1/(d[j]+1e-6); return float((c.a[j]*w).sum()/w.sum()), float((c.b[j]*w).sum()/w.sum())
z0 = min(c.p[:, 2].min() for c in C.values()); z1 = max(c.p[:, 2].max() for c in C.values()); FR = S.get('frames')
if not FR:
    FR = []; z = z0+S['pitch']*1.3
    while z < z1-.3: FR.append(z); z += S['pitch']*rnd.uniform(.75, 1.25)
def reach(c, a, w=.12): # how wide the chart is at station a
    m = np.abs(c.a-a) < w; return (c.b[m].min(), c.b[m].max()) if m.sum() > 2 else None
def body(c):
    bs = [b for b in S.get('rows', [.17, .44, .74, 1.06, 1.42, 1.8, 2.25, 2.7, 3.2] if ST != 'liner' else list(np.arange(.9, 14, 1.35)))]; L = [f for f in FR if c.a0+.12 < f < c.a0+c.w-.08]; riv = {'std': .042, 'stealth': 0, 'liner': .05}[ST]*(1.6 if BIG else 1); cols = [c.a0]+L+[c.a0+c.w]
    if not c.sym: bs = sorted([-b for b in bs]+[0]+bs)
    if ST == 'liner': return liner(c, bs, cols)
    for f in L:
        r = reach(c, f)
        if not r: continue
        if ST == 'stealth': seam(c, saw(f, r[0], r[1], .34) if rnd.random() < .75 else [(f, r[0]), (f, r[1])], .8)
        else: seam(c, [(f, r[0]), (f, r[1])], 1, rivets=riv)
    for x0, x1 in zip(cols[:-1], cols[1:]):
        r = reach(c, (x0+x1)/2, (x1-x0)/2)
        if not r: continue
        R = [r[0]]+[b for b in bs if r[0]+.1 < b < r[1]-.08]+[r[1]]
        for j, (b0, b1) in enumerate(zip(R[:-1], R[1:])):
            fill(c, [(x0, b0), (x1, b0), (x1, b1), (x0, b1)], 128+rnd.normal(0, 7 if ST == 'std' else 4.5))
            if j and rnd.random() < (.72 if ST == 'std' else .28): seam(c, [(x0, b0), (x1, b0)], .9, rivets=riv)
            w, h = x1-x0, b1-b0
            if w > .25 and h > .15 and rnd.random() < (.36 if ST == 'std' else .2): m = rnd.uniform(.12, .3); q = rnd.uniform(.5, 1); s = rnd.uniform(0, 1-q); hatch(c, x0+w*(.1+s*.8), x0+w*(.1+(s+q)*.8), b0+h*m*.7, b1-h*m*.7)
            elif w > .25 and rnd.random() < .5: d = rnd.uniform(.05, .09); a, b = rnd.uniform(x0+.1, x1-.15), rnd.uniform(b0+.05, max(b0+.06, b1-.12)); hatch(c, a, a+d*1.3, b, b+d, 'round' if ST == 'std' else 'hex')
def liner(c, bs, cols):
    f = S.get('frame', .53); a = c.a0+f
    while a < c.a0+c.w: # rows of rivets on every frame
        r = reach(c, a, .3)
        if r: q = xy(c, [(a, r[0]), (a, r[1])]); [DD.ellipse((q[0][0]-1.2, y-1.2, q[0][0]+1.2, y+1.2), fill=120) for y in np.arange(q[0][1], q[1][1], .09*K)]
        a += f
    for b in bs: seam(c, [(c.a0, b), (c.a0+c.w, b)], .8, 200, rivets=.12)
    for x in cols[1:-1]: r = reach(c, x, .3); r and seam(c, [(x, r[0]), (x, r[1])], 1.1, 235, rivets=.1)
    for x0, x1 in zip(cols[:-1], cols[1:]):
        for b0, b1 in zip([c.b0]+bs, bs): fill(c, [(x0, b0), (x1, b0), (x1, b1), (x0, b1)], 128+rnd.normal(0, 4)); rnd.random() < .16 and hatch(c, x0+rnd.uniform(.3, 1), x0+rnd.uniform(1.2, 1.7), b0+.3, b0+rnd.uniform(.6, .9))
def edge(c, b): # front and rear edge of a wing at span b
    F = c.F; s, z = (F[:, 1], F[:, 0]) if c.fin else (F[:, 0], F[:, 1]); q = []
    for i in range(len(F)):
        j = (i+1) % len(F)
        if (s[i]-b)*(s[j]-b) <= 0 and abs(s[i]-s[j]) > 1e-6: q.append(z[i]+(z[j]-z[i])*(b-s[i])/(s[j]-s[i]))
    return (min(q), max(q)) if len(q) > 1 else None
def foil(c):
    F = c.F; s = F[:, 1 if c.fin else 0]; s0, s1 = s.min(), s.max(); e = (s1-s0)*1e-3; sp = np.linspace(s0+e, s1-e, 40); E = [edge(c, b) for b in sp]; lie = lambda q: q[0]+(q[1]-q[0])*.7; va = lie(edge(c, s0+e)); at = lambda f, b: (lambda q: q[0]+(q[1]-q[0])*f-lie(q)+va)(edge(c, b)); chord = max(q[1]-q[0] for q in E); riv = 0 if ST == 'stealth' else .05*(2 if BIG else 1)
    spars = S.get('spars', {'std': (.1, .24, .40, .56, .72), 'stealth': (.09, .80), 'liner': (.13, .34, .62, .76)}[ST])
    for f in spars: seam(c, [(at(f, b), b) for b in sp], .9 if ST != 'stealth' else .8, rivets=riv)
    n = max(2, round((s1-s0)/({'std': .62, 'stealth': 1.7, 'liner': 1.5}[ST]*(1.5 if BIG and ST != 'liner' else 1)))); ribs = [s0+(s1-s0)*(i+rnd.uniform(-.15, .15))/n for i in range(1, n)]; R = [s0+e]+ribs+[s1-e]; cs = (0.02,)+tuple(spars)+(.98,)
    for b in ribs:
        if ST == 'stealth': seam(c, saw(at(.09, b), 0, 0, 1)[:1]+[(at(f, b+(.06 if i % 2 else 0)), b+(.06 if i % 2 else 0)) for i, f in enumerate(np.linspace(.09, .80, 13))], .8)
        else: j = int(rnd.integers(0, 2)); k = len(spars)-int(rnd.integers(0, 2)); seam(c, [(at(cs[j+1], b), b), (at(cs[k], b), b)], .8, rivets=riv)
    for b0, b1 in zip(R[:-1], R[1:]):
        for f0, f1 in zip(cs[:-1], cs[1:]):
            fill(c, [(at(f0, b0), b0), (at(f1, b0), b0), (at(f1, b1), b1), (at(f0, b1), b1)], 128+rnd.normal(0, 6 if ST == 'std' else 3.5))
            if f1-f0 < .1 or (b1-b0) < .25 or rnd.random() > {'std': .34, 'stealth': .22, 'liner': .5}[ST]: continue
            m = (b0+b1)/2; w = (at(f1, m)-at(f0, m)); g = .32; h = min(b1-b0, w)*.3
            if ST == 'liner': cx = at((f0+f1)/2, m); hatch(c, cx-.16, cx+.16, m-.24, m+.24, 'round')
            else: q = [(at(f0+(f1-f0)*x, b0+(b1-b0)*y), b0+(b1-b0)*y) for x, y in ((g, g), (1-g, g), (1-g, 1-g), (g, 1-g), (g, g))]; fill(c, q, 128+rnd.normal(0, 11)); seam(c, q, .75, rivets=riv*.7)
for n, c in C.items():
    if c.kind == 'body' and c.w > .5: body(c)
    elif c.kind == 'foil': foil(c)
# what is particular to the type: [chart, what, ...]; stations and distances in metres on the airframe
for q in S.get('marks', ()):
    c = C[q[0]]; kind = q[1]
    if kind in ('hatch', 'grille', 'dark'):
        (za, zb), (xa, xb) = q[2], q[3]; o = q[4] if len(q) > 4 else {}; ax = o.get('by', 'x'); p, r = find(c, za, **{ax: xa}), find(c, zb, **{ax: xb}); a0, a1, b0, b1 = min(p[0], r[0]), max(p[0], r[0]), min(p[1], r[1]), max(p[1], r[1])
        if kind == 'grille': grille(c, a0, a1, b0, b1, o.get('n', 6))
        else: hatch(c, a0, a1, b0, b1, o.get('as'), o.get('t', -95 if kind == 'dark' else 8))
    elif kind == 'seam': seam(c, [find(c, z, **{q[3] if len(q) > 3 else 'x': x}) for z, x in q[2]], 1, rivets=0 if ST == 'stealth' else .04)
# ---------- together
half = lambda im: np.asarray(im.resize((TW, TH), Image.BOX), np.float32)/255
def noise(sx, sy, seed): r = np.random.default_rng(seed); a = r.random((max(2, int(TH/Q/sy))+2, max(2, int(TW/Q/sx))+2)).astype(np.float32); return np.asarray(Image.fromarray(a).resize((TW, TH), Image.BICUBIC))*2-1
L, B, T = half(lines), half(dots), half(tone)*255-128; g = 2.5 if BIG else 1; near = np.asarray(lines.resize((TW, TH), Image.BOX).filter(ImageFilter.GaussianBlur(max(2, .03*Q))), np.float32)/255
hgt = 158-L*88-B*26+noise(.3*g, .25*g, 3)*4; T = T+noise(.9*g, .5*g, 4)*7+noise(.16*g, .1*g, 5)*4
# dirt gathers behind joints and is drawn out along the airflow (to the right on the picture)
k = max(2, int(.28*Q*g)); cs = np.cumsum(np.pad(L, ((0, 0), (k, 0))), axis=1); trail = (cs[:, k:]-cs[:, :-k])/k; dirt = np.clip(near*1.1+trail*1.6*(.5+.5*noise(.5*g, .03*g, 6))+.10*noise(.8*g, .05*g, 7)+.08*noise(.05, .04, 8), 0, 1)*S.get('dirt', {'std': 1, 'stealth': .6, 'liner': .5}[ST])
ycc = np.stack([hgt, 128+np.clip(T, -100, 60)*.6, 128+np.clip(dirt, 0, 1)*70], -1); im = Image.fromarray(np.clip(ycc, 0, 255).astype(np.uint8), 'YCbCr').convert('RGB'); os.makedirs(O_, exist_ok=True); im.save(O_+'/'+ID+'.webp', quality=S.get('q', 80), method=6); print(ID, 'picture', os.path.getsize(O_+'/'+ID+'.webp')//1024, 'kB')
