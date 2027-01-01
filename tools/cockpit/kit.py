# Parts for cockpits modelled in Blender: panels with their printing, knobs, switches, gauges, screens, sheet metal and cushions.
# Frame: the pilot's eye is the origin, +x right, +y up, +z aft, metres. Panels count in millimetres from their top left corner, y downwards.
import math, numpy as np, bpy, bmesh
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
PPM = 3.5            # pixels of the printed sheet for each millimetre
SS = 3               # drawn this much larger, then reduced
WHITE = (222, 226, 222)
def lin(c):          # '#rrggbb' or 0..1 grey to linear light
    if isinstance(c, (int, float)): c = (c, c, c)
    elif isinstance(c, str): c = tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return tuple(v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)
V = lambda *a: np.array(a, float)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

# ---------- shapes: (points, triangles, normals at the corners), made once in Blender and then placed as often as needed
CACHE = {}
def corner_normals(P, F, ang=40):
    t = P[F]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); a = np.linalg.norm(n, axis=1); u = n / np.maximum(a, 1e-15)[:, None]; c = math.cos(math.radians(ang))
    _, inv = np.unique(np.round(P, 6), axis=0, return_inverse=True); inv = inv.ravel(); W = inv[F]; by = {}
    for f in range(len(F)):
        for k in range(3): by.setdefault(W[f, k], []).append(f)
    N = np.empty((len(F), 3, 3))
    for w, fs in by.items():
        fs = np.array(fs); ok = u[fs] @ u[fs].T > c; s = ok @ n[fs]
        for i, f in enumerate(fs): N[f, W[f] == w] = s[i]
    return N / np.maximum(np.linalg.norm(N, axis=2), 1e-15)[..., None]
def from_bm(bm, ang=40, fix=True):
    if fix: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); P = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return P, F, corner_normals(P, F, ang)
def shape(fn):
    def g(*a, **k):
        key = (fn.__name__, repr(a), repr(k))
        if key not in CACHE: CACHE[key] = fn(*a, **k)
        return CACHE[key]
    return g
@shape
def box(w, h, d, r=0, seg=2):                     # centred
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * h, v.co.z * d))
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, w * .48, h * .48, d * .48), segments=seg, affect='EDGES', profile=.5)
    return from_bm(bm, 50)
@shape
def slab(w, h, d, rc, r=0, seg=5):                # a plate with round corners; the back at z = 0, the front at z = d
    pts = []; rc = min(rc, w * .49, h * .49)
    for cx, cy, a0 in ((w / 2 - rc, h / 2 - rc, 0), (-w / 2 + rc, h / 2 - rc, 90), (-w / 2 + rc, -h / 2 + rc, 180), (w / 2 - rc, -h / 2 + rc, 270)):
        for i in range(seg + 1): a = math.radians(a0 + 90 * i / seg); pts.append((cx + rc * math.cos(a), cy + rc * math.sin(a)))
    return prism(tuple(pts), d, r)
@shape
def prism(pts, d, r=0, seg=2, ang=35):            # an outline pulled out along +z, with its front edge rounded
    bm = bmesh.new(); lo = [bm.verts.new((x, y, 0)) for x, y in pts]; hi = [bm.verts.new((x, y, d)) for x, y in pts]; n = len(pts); top = bm.faces.new(hi); bm.faces.new(lo[::-1])
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    if r: bmesh.ops.bevel(bm, geom=list(top.edges), offset=r, segments=seg, affect='EDGES', profile=.5)
    return from_bm(bm, ang)
@shape
def frame(w, h, iw, ih, d, rc=4e-3, r=1e-3, rin=2e-3, seg=4):   # a plate with a window in it
    def ring(W, H, R): return [(sx * (W / 2 - R) + R * math.cos(math.radians(a0 + 90 * i / seg)), sy * (H / 2 - R) + R * math.sin(math.radians(a0 + 90 * i / seg))) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for i in range(seg + 1)]
    o, i = ring(w, h, rc), ring(iw, ih, rin); bm = bmesh.new(); n = len(o); q = [[bm.verts.new((x, y, z)) for x, y in l] for l, z in ((o, 0), (o, d), (i, d), (i, 0))]
    for a in range(4):
        for k in range(n): bm.faces.new((q[a][k], q[a][(k + 1) % n], q[(a + 1) % 4][(k + 1) % n], q[(a + 1) % 4][k]))
    if r:
        bm.edges.ensure_lookup_table(); e = [x for x in bm.edges if all(abs(v.co.z - d) < 1e-9 for v in x.verts) and any(x.verts[0] in q[a] and x.verts[1] in q[a] for a in (1, 2))]; bmesh.ops.bevel(bm, geom=e, offset=r, segments=2, affect='EDGES', profile=.5)
    return from_bm(bm, 35)
@shape
def lathe(prof, n=20, ang=35, flutes=0, deep=0, cap=True): # profile of (radius, z) from the bottom up, turned round +z
    m = len(prof); P = []; F = []
    for r, z in prof:
        for j in range(n): a = 2 * math.pi * j / n; q = r * (1 - deep * (j % 2)) if flutes and r > prof[-1][0] * .3 and z > prof[0][1] + 1e-9 else r; P.append((q * math.cos(a), q * math.sin(a), z))
    for i in range(m - 1):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; F += [(a, b, b + n), (a, b + n, a + n)]
    if cap and prof[-1][0] > 1e-9: P.append((0, 0, prof[-1][1])); c = len(P) - 1; F += [((m - 1) * n + j, (m - 1) * n + (j + 1) % n, c) for j in range(n)]
    P = np.array(P, float); F = np.array([f for f in F if len({tuple(np.round(P[i], 7)) for i in f}) == 3]); return P, F, corner_normals(P, F, ang)
def tube(path, r, n=10, smooth=6, flat=1):        # a bent pipe; r may be a list
    p = np.array(path, float)
    if smooth > 1 and len(p) > 2:
        q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
        for i in range(1, len(q) - 2):
            for t in np.arange(smooth) / smooth: a, b, c, d = q[i - 1:i + 3]; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        p = np.array(out + [p[-1]])
    R = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(r)), r) if hasattr(r, '__len__') else np.full(len(p), r); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T[0], (0, 1, 0) if abs(T[0][1]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); P = []; F = []
    for i in range(len(p)):
        u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u); P += [p[i] + R[i] * (u * math.cos(a) * flat + w * math.sin(a)) for a in 2 * np.pi * np.arange(n) / n]
    for i in range(len(p) - 1):
        for j in range(n): a, b = i * n + j, i * n + (j + 1) % n; F += [(a, b, b + n), (a, b + n, a + n)]
    for e, s in ((0, -1), (len(p) - 1, 1)): P.append(p[e] + T[e] * s * R[e] * .25); c = len(P) - 1; F += [((e * n + j, e * n + (j + 1) % n, c) if s > 0 else (e * n + (j + 1) % n, e * n + j, c)) for j in range(n)]
    P, F = np.array(P), np.array(F); return P, F, corner_normals(P, F, 50)
def sheet(rows, ang=40, thick=0, flip=False):     # a surface through rows of points; thick gives it a second side
    G = np.array(rows, float); m, n = G.shape[:2]; P = G.reshape(-1, 3); F = []
    for i in range(m - 1):
        for j in range(n - 1): a = i * n + j; F += [(a, a + 1, a + n + 1), (a, a + n + 1, a + n)]
    F = np.array(F); F = F[:, ::-1] if flip else F
    if thick:
        N = np.zeros_like(P); t = P[F]; f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        for k in range(3): np.add.at(N, F[:, k], f)
        N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]; k = len(P); Q = P - N * thick; E = []; ed = {}
        for a, b, c in F:
            for e in ((a, b), (b, c), (c, a)): ed[e] = 1
        for a, b in ed:
            if (b, a) not in ed: E += [(b, a, a + k), (b, a + k, b + k)]
        P = np.vstack([P, Q]); F = np.vstack([F, F[:, ::-1] + k, np.array(E)])
    keep = [len({tuple(np.round(P[i], 7)) for i in f}) == 3 for f in F]; F = F[keep]; return P, F, corner_normals(P, F, ang)
def blob(bx, r, sub=3, puff=0, ang=60):           # a cushion: a box that is rounded and swollen
    w, h, d = bx; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * h, v.co.z * d))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=4, affect='EDGES', profile=.5); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > min(w, h, d) * .5], cuts=sub, use_grid_fill=True)
    for v in bm.verts:
        x, y, z = 2 * v.co.x / w, 2 * v.co.y / h, 2 * v.co.z / d; k = (1 - min(1, x * x)) * (1 - min(1, y * y)); v.co.z += math.copysign(puff * k, v.co.z)
    return from_bm(bm, ang)

# ---------- everything that has been placed
class Part: pass
ALL = []
def rot(ux, up): ux = unit(ux); up = unit(up); return np.stack([ux, up, np.cross(ux, up)], 1)   # columns: where x, y and z go
def eul(x=0, y=0, z=0): return np.array(Matrix.Rotation(math.radians(z), 3, 'Z') @ Matrix.Rotation(math.radians(y), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X'))
def add(sh, at=(0, 0, 0), R=None, col='#202224', rough=.6, metal=0, group='hull', big=False, uv=None, wear=1, mirror=False, scale=None):
    """uv(points) gives places on the printed sheet; without it the part is one plain colour. big parts get their own space on the sheet of baked shade"""
    P, F, N = sh; p = Part(); P = P * scale if scale is not None else P; Nn = N / np.asarray(scale) if scale is not None else N
    if R is not None: P = P @ R.T; Nn = Nn @ np.asarray(R).T
    P = P + np.asarray(at, float)
    if mirror: P = P * V(-1, 1, 1); Nn = (Nn * V(-1, 1, 1))[:, ::-1]; F = F[:, ::-1]
    p.P, p.F, p.N = P, F, Nn / np.maximum(np.linalg.norm(Nn, axis=2), 1e-12)[..., None]; p.col, p.rough, p.metal, p.group, p.big, p.wear = lin(col) if not isinstance(col, np.ndarray) else col, rough, metal, group, big, wear; p.uvf = uv; ALL.append(p); return p
def both(sh, at, R=None, **k): add(sh, at, R, **k); add(sh, at, R, mirror=True, **k)

# ---------- the printed sheet
class Atlas:
    def __init__(s, w, h): s.w, s.h = w, h; s.im = Image.new('RGB', (w, h), (28, 29, 30)); s.boxes = []; s.used = []; s.im.paste((255, 255, 255), (0, 0, 12, 12)); s.white = (6 / w, 6 / h); s.cards = []
    def pack(s, items):                            # the lowest place where each fits, tallest first
        sky = np.zeros(s.w, int); sky[:16] = 16; top = 0
        for it in sorted(items, key=lambda i: -i.pic.height):
            w, h = it.pic.size; W = w + 3; best = None
            for x in range(1, s.w - W, 4):
                y = sky[x:x + W].max()
                if best is None or y < best[0]: best = (y, x)
            y, x = best; assert y + h + 2 <= s.h, 'the printed sheet is full'
            it.at = (x + 1, int(y) + 1); s.im.paste(it.pic, it.at); sky[x:x + W] = y + h + 3; top = max(top, y + h)
        return top / s.h
SHEETS = []
class Print:                                      # one printed area, drawn in millimetres
    def __init__(s, w, h, bg='#1d1f20', ppm=None):
        s.w, s.h = w, h; s.k = (ppm or PPM) * SS; s.S = ppm or PPM; s.hi = Image.new('RGB', (max(1, round(w * s.k)), max(1, round(h * s.k))), bg); s.d = ImageDraw.Draw(s.hi); SHEETS.append(s)
    def finish(s): s.pic = s.hi.resize((max(1, round(s.w * s.S)), max(1, round(s.h * s.S))), Image.LANCZOS); del s.hi, s.d
    def uv(s, x, y, atlas): px = .6 / s.S; x = np.clip(x, px, s.w - px); y = np.clip(y, px, s.h - px); return np.stack([(s.at[0] + x / s.w * s.pic.width) / atlas.w, (s.at[1] + y / s.h * s.pic.height) / atlas.h], -1)
    def font(s, mm): return ImageFont.truetype(FONT, max(4, round(mm * s.k / .716)))
    def text(s, x, y, t, mm=2.1, col=WHITE, an='m', rot=0, sq=.82, gap=1.45):
        """an: l, m or r; mm is the height of a capital"""
        if mm < 2.5: mm = min(2.6, mm * 1.2)
        for i, ln in enumerate(str(t).split('\n')):
            f = s.font(mm); b = f.getbbox(ln); w, h = f.getlength(ln), round(mm * s.k); pad = 4; im = Image.new('L', (int(w) + 2 * pad, int(h * 1.5) + 2 * pad)); ImageDraw.Draw(im).text((pad, pad + h), ln, 255, f, 'ls'); im = im.resize((max(1, round(im.width * sq)), im.height), Image.LANCZOS)
            n = len(str(t).split('\n')); yy = y + (i - (n - 1) / 2) * mm * gap; cx = {'l': im.width / 2 - pad * sq, 'm': 0, 'r': -im.width / 2 + pad * sq}[an]; cy = im.height / 2 - pad - h / 2
            if rot: im = im.rotate(rot, expand=True, resample=Image.BICUBIC); r = math.radians(rot); cx, cy = cx * math.cos(r) + cy * math.sin(r), -cx * math.sin(r) + cy * math.cos(r); dx, dy = (i - (n - 1) / 2) * mm * gap * math.sin(r), (i - (n - 1) / 2) * mm * gap * math.cos(r); X, Y = x + dx, y + dy
            else: X, Y = x, yy
            s.hi.paste(Image.new('RGB', im.size, col), (round(X * s.k + cx - im.width / 2), round(Y * s.k + cy - im.height / 2)), im)
    def line(s, pts, w=.35, col=WHITE): s.d.line([(x * s.k, y * s.k) for x, y in pts], col, max(1, round(w * s.k)), joint='curve')
    def rect(s, x, y, w, h, fill=None, out=None, lw=.35, r=0): s.d.rounded_rectangle([x * s.k, y * s.k, (x + w) * s.k, (y + h) * s.k], r * s.k, fill, out, max(1, round(lw * s.k)))
    def disc(s, x, y, r, fill=None, out=None, lw=.35): s.d.ellipse([(x - r) * s.k, (y - r) * s.k, (x + r) * s.k, (y + r) * s.k], fill, out, max(1, round(lw * s.k)))
    def arc(s, x, y, r, a0, a1, w=.35, col=WHITE): s.d.arc([(x - r) * s.k, (y - r) * s.k, (x + r) * s.k, (y + r) * s.k], a0 - 90, a1 - 90, col, max(1, round(w * s.k)))   # degrees clockwise from the top
    def poly(s, pts, fill): s.d.polygon([(x * s.k, y * s.k) for x, y in pts], fill)
    def hatch(s, x, y, w, h, a='#d9a51c', b='#101010', step=4):
        im = Image.new('RGB', (round(w * s.k), round(h * s.k)), a); d = ImageDraw.Draw(im); q = step * s.k; i = -im.height
        while i < im.width + im.height: d.polygon([(i, im.height), (i + q / 2, im.height), (i + q / 2 + im.height, 0), (i + im.height, 0)], b); i += q
        s.hi.paste(im, (round(x * s.k), round(y * s.k)))
    # a round scale: values at angles (degrees clockwise from the top)
    def scale(s, x, y, r, ticks, long=2.6, short=1.5, w=.35, col=WHITE):
        for a, big in ticks: q = math.radians(a); l = long if big else short; s.line([(x + math.sin(q) * (r - l), y - math.cos(q) * (r - l)), (x + math.sin(q) * r, y - math.cos(q) * r)], w * (1.5 if big else 1), col)
    def nums(s, x, y, r, items, mm=2.6, col=WHITE):
        for a, t in items: q = math.radians(a); s.text(x + math.sin(q) * r, y - math.cos(q) * r, t, mm, col)
def polar(x, y, r, a): a = math.radians(a); return x + math.sin(a) * r, y - math.cos(a) * r

NEEDLES, SCREENS, LENSES, LAMPS = [], [], [], []   # what the game moves or draws itself
GREY, LGREY = '#8b9094', '#a4a9ab'
class Panel:
    def __init__(s, o, ux, dn, w, h, bg='#1b1d1e', ppm=None, group='hull', flat=False):
        s.o = V(*o); s.ux = unit(ux); s.up = -unit(dn); s.n = np.cross(s.ux, s.up); s.R = np.stack([s.ux, s.up, s.n], 1); s.w, s.h = w, h; s.p = Print(w, h, bg, ppm); s.t = 0; s.group = group
    def at(s, x, y, z=0): return s.o + (s.ux * x - s.up * y + s.n * (z + s.t)) * 1e-3
    def uv(s, P): q = (P - s.o) * 1e3; return (s.p, q @ s.ux, -(q @ s.up))
    def turn(s, a): return s.R @ eul(z=-a)
    def put(s, sh, x, y, z=0, a=0, tilt=None, **k): R = s.turn(a); R = R @ tilt if tilt is not None else R; k.setdefault('group', s.group); return add(sh, s.at(x, y, z), R, **k)
    def base(s, d=3, bg=None, rough=.62, r=.6, rc=2, col=None): s.put(slab(s.w * 1e-3, s.h * 1e-3, d * 1e-3, rc * 1e-3, r * 1e-3), s.w / 2, s.h / 2, -d, col=1., rough=rough, big=True, uv=s.uv); return s
    def plate(s, x, y, w, h, d=2.2, bg='#1f2122', rough=.58, rc=1.6, r=.5, screws=4, edge='#34373a', inset=3.2):  # a sub-panel, held by quarter-turn fasteners
        t = s.t; s.p.rect(x, y, w, h, bg); s.p.rect(x + .1, y + .1, w - .2, h - .2, None, edge, .3, rc); s.put(slab(w * 1e-3, h * 1e-3, d * 1e-3, rc * 1e-3, r * 1e-3), x + w / 2, y + h / 2, -.4, col=1., rough=rough, big=True, uv=s.uv); s.t = t + d - .4
        if screws:
            i = inset; n = 2 if screws < 6 else screws // 2
            for xx in ((x + i, x + w - i) if w > 14 else (x + w / 2,)):
                for k in range(n): s.screw(xx, y + i + (h - 2 * i) * k / (n - 1))
        return s
    def back(s): s.t = 0
    def screw(s, x, y, r=1.9, a=None): a = (x * 37 + y * 53) % 180 if a is None else a; s.put(lathe(((r * 1e-3, 0), (r * 1e-3, .5e-3), (r * .8e-3, .9e-3)), 12), x, y, 0, col='#5b5f62', rough=.45, metal=.7); s.put(box(r * 1.5e-3, .45e-3, .3e-3), x, y, .86, a, col='#0c0d0d', rough=.9)
    def text(s, *a, **k): s.p.text(*a, **k)
    def line(s, *a, **k): s.p.line(*a, **k)
    # knobs: 'bar' a skirt with a raised pointer, 'round' a fluted cylinder with a line, 'small', 'black'
    def knob(s, x, y, r=5.5, a=0, kind='round', col=GREY, h=None, mark=True):
        R = r * 1e-3; h = (h or r * 1.7) * 1e-3; s.p.disc(x, y, r + .8, '#121314')
        if kind == 'bar':
            s.put(lathe(((R, 0), (R, h * .28), (R * .86, h * .38)), 24), x, y, col=col, rough=.5); s.put(box(R * .72, R * 1.9, h * .8, R * .22), x, y, h * .62e3, a, col=col, rough=.5)
            if mark: m = s.turn(a); add(box(R * .12, R * .85, .25e-3), s.at(x, y, h * 1.02e3) + m[:, 1] * R * .45, m, '#f4f4ee', .6, group=s.group)
        else:
            s.put(lathe(((R, 0), (R, h * .14), (R * .88, h * .2), (R * .86, h * .92), (R * .74, h)), 28, 35, 1, .07), x, y, 0, a, col='#17181a' if kind == 'black' else col, rough=.52)
            if mark: m = s.turn(a); add(box(R * .11, R * .62, .25e-3), s.at(x, y, h * 1e3) + m[:, 1] * R * .4, m, '#f4f4ee', .6, group=s.group)
        return s
    def toggle(s, x, y, pos=1, big=1., lock=False, a=0, tip=None): # bat-handle switch in its nut
        q = big * 1e-3; s.put(lathe(((3.3 * q, 0), (3.3 * q, .9 * q), (2.9 * q, 1.3 * q), (2.2 * q, 1.35 * q), (2.1 * q, 2.3 * q), (1.3 * q, 2.35 * q)), 12), x, y, col='#85898c', rough=.35, metal=.85)
        s.put(lathe(((1.05 * q, 0), (1.15 * q, 4 * q), (1.75 * q, 8.3 * q), (1.7 * q, 9.4 * q), (1.0 * q, 10 * q)) if not lock else ((1.1 * q, 0), (1.2 * q, 4 * q), (2.5 * q, 4.6 * q), (2.5 * q, 8.6 * q), (1.9 * q, 9.4 * q)), 12), x, y, 1.2, a, eul(x=-pos * 21), col=tip or '#a9adaf', rough=.32, metal=0 if tip else .8); return s
    def guard(s, x, y, w=10, h=17, col='#a3201a', open=False): # red cover over a switch
        q = 1e-3; s.put(prism(((-h / 2 * q, 0), (h / 2 * q, 0), (h / 2 * q, 5.5 * q), (h * .3 * q, 9.5 * q), (-h * .36 * q, 9.5 * q), (-h / 2 * q, 7 * q)), w * q, .6e-3), x - w / 2, y, 0, 0, np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]], float), col=col, rough=.42); return s
    def button(s, x, y, w, h, t=None, d=2.2, col='#3a3d3f', mm=1.7, ink=WHITE, r=.5, rough=.5): # a push-button with its printing
        b = s.t; s.p.rect(x - w / 2, y - h / 2, w, h, col); t and s.text(x, y, t, mm, ink); s.put(slab(w * 1e-3, h * 1e-3, d * 1e-3, min(w, h) * .12e-3, r * 1e-3, 2), x, y, col=1., rough=rough, uv=s.uv); return s
    def round_button(s, x, y, r, t=None, d=2.5, col='#3a3d3f', mm=1.7, ink=WHITE): s.p.disc(x, y, r, col); t and s.text(x, y, t, mm, ink); R = r * 1e-3; s.put(lathe(((R, 0), (R, d * .8e-3), (R * .85, d * 1e-3)), 20), x, y, col=1., rough=.5, uv=s.uv); return s
    def light(s, x, y, r=1.6, col='#3a0f0c'): R = r * 1e-3; s.put(lathe(((R * 1.35, 0), (R * 1.35, .8e-3), (R, .9e-3)), 14), x, y, col='#6a6e70', rough=.4, metal=.7); s.put(lathe(((R, 0), (R, 1.2e-3), (R * .6, 1.9e-3), (0, 2.1e-3)), 12), x, y, col=col, rough=.2); return s
    # a round instrument: case rim, face, glass, and needles for the game to turn
    def gauge(s, x, y, r, face, needles=(), rim=2.2, high=3.2, bg='#0d0e0e', cols='#1a1b1c'):
        s.p.disc(x, y, r + .3, bg); face(s.p, x, y, r); R = r * 1e-3; q = rim * 1e-3; h = high * 1e-3
        s.put(lathe(((R + q, 0), (R + q, h * .7), (R + q * .6, h), (R + q * .2, h), (R, h * .6), (R, .05e-3)), 40, 40, cap=False), x, y, col=cols, rough=.45)
        for nd in needles: NEEDLES.append(dict(at=s.at(x, y, .9 + .5 * nd.get('up', 0)), R=s.R, r=nd.get('r', r * .82) * 1e-3, w=nd.get('w', r * .075) * 1e-3, tail=nd.get('tail', r * .22) * 1e-3, id=nd['id'], col=nd.get('col', '#f2f2ea'), map=nd.get('map', getattr(face, 'map', None))))
        nhub = [n for n in needles if not n.get('nohub')]
        if nhub: s.put(lathe(((r * .12e-3, 0), (r * .12e-3, 1.6e-3), (r * .08e-3, 2e-3)), 14), x, y, col='#141515', rough=.5)
        LENSES.append((s.at(x, y, high * .62), s.R, 'disc', R)); return s
    def screen(s, x, y, w, h, tile, z=.25, glass=True): SCREENS.append((s.at(x + w / 2, y + h / 2, z), s.R, w * 1e-3, h * 1e-3, tile)); glass and LENSES.append((s.at(x + w / 2, y + h / 2, z + .6), s.R, 'rect', w * 1e-3, h * 1e-3)); return s
