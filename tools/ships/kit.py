"""Parts that a ship is put together from: hulls, superstructures, windows, masts, lettering.

Metres. f runs forward from midships, x to starboard, y up from the waterline. The game looks along -z, so a point leaves here as (x, y, -f).
A face has a colour, a surface (SURF) and a level: 0 is always drawn, 1 from a few kilometres, 2 only close by.
"""
import math, random
import numpy as np

SURF = dict(paint=0, glass=1, metal=2, lamp=3, tint=4, deck=5, box=6)


def C(h):
    return tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))


GREY, GREY2, DECK, DARK, WHITE, CREAM = C(0x868d92), C(0x757c82), C(0x4c5154), C(0x26292c), C(0xe9ebea), C(0xd9d3c0)
RED, BLACK, STEEL, YEL, ORANGE, GLASS, TAN = C(0x6e2a22), C(0x17181a), C(0x5d6367), C(0xd0a322), C(0xd8591c), C(0x10181e), C(0xb79f78)


def sm(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def mul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def ln(a): return math.sqrt(dot(a, a))
def unit(a):
    l = ln(a) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)
def mix(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b))


class Patch:
    """a flat four-sided face: p0 p1 p2 p3 = lower left, lower right, upper right, upper left, seen from outside"""
    def __init__(self, s, p):
        self.s, self.p = s, p
        self.w, self.h = ln(sub(p[1], p[0])), ln(sub(p[3], p[0]))
        self.n = mul(unit(cross(sub(p[1], p[0]), sub(p[3], p[0]))), -1)  # f points the other way in the game, so turns are mirrored here

    def at(self, u, v, off=0.0):  # u, v: 0 to 1
        q = mix(mix(self.p[0], self.p[1], u), mix(self.p[3], self.p[2], u), v)
        return add(q, mul(self.n, off))

    def mark(self, u0, u1, v0, v1, col, surf='paint', lv=0, off=0.05):
        self.s.poly([self.at(u0, v0, off), self.at(u1, v0, off), self.at(u1, v1, off), self.at(u0, v1, off)], col, surf, lv)

    # a row of windows: y0, h in metres above the foot, each w wide
    def windows(self, y0, h, w=0.9, gap=0.35, m=0.6, lv=1, col=GLASS, off=0.05, cut=None):
        W = self.w - 2 * m
        n = max(1, int((W + gap) / (w + gap)))
        st = W / n
        for i in range(n):
            a = (m + st * i + (st - (st * w / (w + gap))) / 2) / self.w
            b = a + st * w / (w + gap) / self.w
            if cut and cut((a + b) / 2):
                continue
            self.mark(a, b, y0 / self.h, (y0 + h) / self.h, col, 'glass', lv, off)

    def strip(self, y0, h, m=0.3, lv=0, col=GLASS, surf='glass', off=0.05):
        self.mark(m / self.w, 1 - m / self.w, y0 / self.h, (y0 + h) / self.h, col, surf, lv, off)


class Ship:
    def __init__(self, name, seed=1):
        self.name, self.faces, self.r = name, [], random.Random(seed)
        self.lamps = []  # x, y, f, r, g, b, strength

    def poly(self, pts, col, surf='paint', lv=0, nor=None):
        if ln(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))) < 1e-7 and (len(pts) < 4 or ln(cross(sub(pts[2], pts[0]), sub(pts[3], pts[0]))) < 1e-7):
            return
        self.faces.append((pts, col, SURF[surf], lv, nor))

    def patch(self, pts, col, surf='paint', lv=0, cut=7.0):  # cut so that baked shade can fall off across it
        P = Patch(self, pts)
        nu, nv = max(1, round(max(P.w, ln(sub(pts[2], pts[3]))) / cut)), max(1, round(max(P.h, ln(sub(pts[2], pts[1]))) / cut))
        for i in range(nu):
            for j in range(nv):
                self.poly([P.at(i / nu, j / nv), P.at((i + 1) / nu, j / nv), P.at((i + 1) / nu, (j + 1) / nv), P.at(i / nu, (j + 1) / nv)], col, surf, lv)
        return P

    # a house: foot from f0 to f1, half width w, from y0 to y1; the front leans back rf metres, the back rb, the sides rs. Gives its faces back by name
    def house(self, f0, f1, w, y0, y1, col=GREY, rf=0.0, rb=0.0, rs=0.0, x=0.0, top=DECK, lv=0, w2=None, cut=7.0, surf='paint', tsurf='deck'):
        w2 = w if w2 is None else w2  # half width at the front end
        a, b, t0, t1 = w - rs, w2 - rs, f0 + rb, f1 - rf
        O = {}
        O['front'] = self.patch([(x + w2, y0, f1), (x - w2, y0, f1), (x - b, y1, t1), (x + b, y1, t1)], col, surf, lv, cut)
        O['back'] = self.patch([(x - w, y0, f0), (x + w, y0, f0), (x + a, y1, t0), (x - a, y1, t0)], col, surf, lv, cut)
        O['right'] = self.patch([(x + w, y0, f0), (x + w2, y0, f1), (x + b, y1, t1), (x + a, y1, t0)], col, surf, lv, cut)
        O['left'] = self.patch([(x - w2, y0, f1), (x - w, y0, f0), (x - a, y1, t0), (x - b, y1, t1)], col, surf, lv, cut)
        if top:
            O['top'] = self.patch([(x - a, y1, t0), (x + a, y1, t0), (x + b, y1, t1), (x - b, y1, t1)], top, tsurf, lv, cut)
        return O

    def box(self, x, y, f, wx, h, lf, col=GREY, surf='paint', lv=0, turn=0.0, top=None):  # standing on y, centred on x, f
        c, s = math.cos(turn), math.sin(turn)
        P = lambda a, b, d: (x + a * c - d * s, b, f + a * s + d * c)
        a, l = wx / 2, lf / 2
        q = [P(-a, y, -l), P(a, y, -l), P(a, y, l), P(-a, y, l), P(-a, y + h, -l), P(a, y + h, -l), P(a, y + h, l), P(-a, y + h, l)]
        for k in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            self.poly([q[i] for i in k], col, surf, lv)
        self.poly([q[i] for i in (4, 5, 6, 7)], top or col, surf, lv)

    def rod(self, a, b, r, col=STEEL, surf='paint', lv=1, n=6, r2=None, cap=True):
        r2 = r if r2 is None else r2
        d = unit(sub(b, a))
        u = unit(cross(d, (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0)))
        v = cross(d, u)
        R = [(math.cos(i / n * math.tau), math.sin(i / n * math.tau)) for i in range(n)]
        D = [add(mul(u, c), mul(v, s)) for c, s in R]
        for i in range(n):
            j = (i + 1) % n
            p = [add(a, mul(D[i], r)), add(a, mul(D[j], r)), add(b, mul(D[j], r2)), add(b, mul(D[i], r2))]
            self.poly(p, col, surf, lv, [D[i], D[j], D[j], D[i]])
        if cap and r2 > 0.02:
            self.poly([add(b, mul(q, r2)) for q in D], col, surf, lv, [d] * n)
        if cap and r > 0.25:
            self.poly([add(a, mul(q, r)) for q in D[::-1]], col, surf, lv, [mul(d, -1)] * n)

    def ball(self, x, y, f, r, col=WHITE, lv=0, n=12, m=6, foot=0.35, sy=1.0):  # a radome: sits on y
        cy = y + r * foot * sy
        for i in range(m):
            a0, a1 = -0.6 + (math.pi / 2 + 0.6) * i / m, -0.6 + (math.pi / 2 + 0.6) * (i + 1) / m
            for j in range(n):
                b0, b1 = j / n * math.tau, (j + 1) / n * math.tau
                D = [(math.cos(a) * math.cos(b), math.sin(a), math.cos(a) * math.sin(b)) for a, b in ((a0, b1), (a0, b0), (a1, b0), (a1, b1))]
                P = [(x + d[0] * r, cy + d[1] * r * sy, f + d[2] * r) for d in D]
                if i == m - 1:
                    P, D = P[:3], D[:3]
                self.poly(P, col, 'paint', lv, D)

    # a lattice mast
    def lattice(self, x, f, y0, y1, w0, w1, col=STEEL, lv=1, n=4, r=0.12):
        q = lambda k, t: [(x + sx * (w0 + (w1 - w0) * t), y0 + (y1 - y0) * t, f + sf * (w0 + (w1 - w0) * t)) for sx, sf in ((-1, -1), (1, -1), (1, 1), (-1, 1))][k % 4]
        for k in range(4):
            self.rod(q(k, 0), q(k, 1), r, col, lv=0, n=4)
            for i in range(n):
                self.rod(q(k, i / n), q(k + 1, (i + 1) / n), r * 0.6, col, lv=lv, n=3, cap=False)
                self.rod(q(k, (i + 1) / n), q(k + 1, (i + 1) / n), r * 0.6, col, lv=lv, n=3, cap=False)

    def rail(self, pts, h=1.05, col=STEEL, lv=2, step=2.0):  # posts and two bars along a line of (x, y, f)
        for a, b in zip(pts, pts[1:]):
            l = ln(sub(b, a))
            if l < 0.2: continue
            n = max(1, round(l / step))
            d = unit(sub(b, a)); s = unit(cross(d, (0, 1, 0)))
            for i in range(n + 1):
                p = mix(a, b, i / n)
                self.rod(p, add(p, (0, h, 0)), 0.035, col, lv=lv, n=3, cap=False)
            for k in (0.55, 1.0):
                for sg in (1, -1):
                    q = [add(a, (0, h * k - 0.03, 0)), add(b, (0, h * k - 0.03, 0)), add(b, (0, h * k + 0.03, 0)), add(a, (0, h * k + 0.03, 0))]
                    self.poly(q if sg > 0 else q[::-1], col, 'paint', lv)

    # ---------- the hull
    # D(t): height of the deck, B: full width, full: how blunt the ends are at the waterline and at the deck (stern, bow); rake: how far the bow overhangs
    def hull(self, L, B, T, D, col=GREY, boot=BLACK, under=RED, deck=DECK, bow=(1.9, 1.15), stern=(0.72, 0.9), rake=8.0, flare=2.0, sr=0.0, mid=0.45, band=None, surf='paint', deckw=3, N=40, boot_h=(-0.4, 0.7), bulb=0.0, wall=None, wallcol=None, hole=None):
        bx, bd = bow
        def half(t, e, st):  # plan shape: stern half breadth, parallel body, bow
            a = st + (1 - st) * sm(0.0, 0.34, t)
            k = max(0.0, (t - mid) / (1 - mid))
            return B / 2 * a * (1 - k ** (1.55 * e)) ** (0.62 if e < 1.5 else 0.85)
        lv = [-T, -T * 0.55, boot_h[0], boot_h[1], None, None, None]
        ts = [0.5 - 0.5 * math.cos(math.pi * (i / N) ** 1.0) for i in range(N + 1)]
        ts = [0.5 * a + 0.5 * i / N for i, a in enumerate(ts)]
        G = []
        for t in ts:
            d = D(t); ys = lv[:4] + [boot_h[1] + (d - boot_h[1]) * k for k in (0.36, 0.7, 1.0)]
            row = []
            for y in ys:
                wl, dk = half(t, bx, stern[0]), half(t, bd, stern[1])
                if y <= 0:
                    k = -y / T; w = wl * (1 - 0.55 * k ** 5) * (1 - 0.5 * k * sm(0.35, 0, t))
                    f = -L / 2 + sr * (1 - 0) + t * (L - rake - sr) + bulb * k * sm(0.9, 1.0, t) * 1.6
                else:
                    k = y / d; w = wl + (dk - wl) * k ** flare
                    f = -L / 2 + sr * (1 - k) + t * (L - rake * (1 - k) - sr * (1 - k))
                row.append((w, y, f))
            G.append(row)
        self.G, self.half, self.L, self.D = G, half, L, D
        m = len(G[0]); zone = [under, under, boot, col, col, col]; zs = ['paint', 'paint', 'paint', surf, surf, surf]
        nor = [[None] * m for _ in G]
        for i in range(N + 1):
            for j in range(m):
                a, b = G[max(0, i - 1)][j], G[min(N, i + 1)][j]; c, e = G[i][max(0, j - 1)], G[i][min(m - 1, j + 1)]
                n = unit(cross(sub(e, c), sub(b, a)))
                nor[i][j] = n if n[0] > 0 or i == N else (abs(n[0]), n[1], n[2])
        for i in range(N):
            for j in range(m - 1):
                P = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]]; Q = [nor[i][j], nor[i + 1][j], nor[i + 1][j + 1], nor[i][j + 1]]
                fl = lambda p: (-p[0], p[1], p[2]); cc, ss = zone[j], zs[j]
                if band and j >= 3: cc, ss = band(ts[i], j, cc, ss)
                self.poly(P, cc, ss, 0, Q); self.poly([fl(p) for p in P][::-1], cc, ss, 0, [fl(q) for q in Q][::-1])
        for j in range(m - 1):  # transom
            a, b = G[0][j], G[0][j + 1]
            self.poly([(-a[0], a[1], a[2]), (a[0], a[1], a[2]), (b[0], b[1], b[2]), (-b[0], b[1], b[2])], zone[j], zs[j])
        if deck:
            for i in range(N):
                if hole and hole[0] < (ts[i] + ts[i + 1]) / 2 < hole[1]: continue
                a, b = G[i][-1], G[i + 1][-1]
                for k in range(deckw):
                    u, v = -1 + 2 * k / deckw, -1 + 2 * (k + 1) / deckw
                    self.poly([(a[0] * u, a[1], a[2]), (a[0] * v, a[1], a[2]), (b[0] * v, b[1], b[2]), (b[0] * u, b[1], b[2])], deck, 'deck')
        if wall:  # bulwark: a list of (t0, t1, height)
            for t0, t1, h in wall:
                for i in range(N):
                    if not (t0 <= ts[i] < t1): continue
                    a, b = G[i][-1], G[i + 1][-1]; c = wallcol or col
                    for s in (1, -1):
                        o = [(a[0] * s, a[1], a[2]), (b[0] * s, b[1], b[2]), (b[0] * s, b[1] + h, b[2] + 0.1), (a[0] * s, a[1] + h, a[2] + 0.1)]
                        self.poly(o if s > 0 else o[::-1], c, surf); self.poly(o[::-1] if s > 0 else o, WHITE if c == WHITE else GREY2, 'paint')

    def edge(self, f, inset=0.0):  # half width of the deck at f, and its height
        R = [r[-1] for r in self.G]
        for a, b in zip(R, R[1:]):
            if a[2] <= f <= b[2]:
                k = (f - a[2]) / (b[2] - a[2] or 1); return a[0] + (b[0] - a[0]) * k - inset, a[1] + (b[1] - a[1]) * k
        return 0.0, R[-1][1]

    def edge_rail(self, f0, f1, step=3.0, **k):
        n = max(1, round((f1 - f0) / 6))
        for s in (1, -1):
            P = []
            for i in range(n + 1):
                f = f0 + (f1 - f0) * i / n; w, y = self.edge(f, 0.15); P.append((w * s, y, f))
            self.rail(P, step=step, **k)

    # lettering laid on a plane: o = middle, r = unit vector to the right, u = up
    def text(self, s, size, o, r, u, col=WHITE, lv=0, off=0.06, surf='paint'):
        n = mul(unit(cross(r, u)), -1)
        for tri in glyphs(s):
            P = [add(add(o, mul(n, off)), add(mul(r, x * size), mul(u, y * size))) for x, y in tri]
            if dot(cross(sub(P[1], P[0]), sub(P[2], P[0])), n) > 0: P = P[::-1]
            self.poly(P, col, surf, lv)

    # lettering on the side of the hull, bent to its plates
    def hulltext(self, s, size, f, y, col=WHITE, lv=0):
        for sd in (1, -1):
            for tri in glyphs(s):
                P = []
                for a, b in tri:
                    ff, yy = f + a * size * sd, y + b * size; w = self.side(ff, yy); P.append(((w + 0.14) * sd, yy, ff))
                n = cross(sub(P[1], P[0]), sub(P[2], P[0]))
                if n[0] * sd > 0: P = P[::-1]
                self.poly(P, col, 'paint', lv)

    def side(self, f, y):  # half width of the hull at f and height y
        best = 0
        for A, Bb in zip(self.G, self.G[1:]):
            for j in range(3, len(A) - 1):
                a0, a1, b0, b1 = A[j], A[j + 1], Bb[j], Bb[j + 1]
                k = 0.5
                y0, y1 = a0[1], a1[1]
                if not (y0 <= y <= y1): continue
                v = (y - y0) / (y1 - y0 or 1); p, q = mix(a0, a1, v), mix(b0, b1, v)
                if p[2] <= f <= q[2]:
                    k = (f - p[2]) / (q[2] - p[2] or 1); best = max(best, p[0] + (q[0] - p[0]) * k)
        return best

    def boat(self, x, y, f, L=6.5, col=ORANGE, lv=1, cover=None):  # a ship's boat: a closed lifeboat
        W = L * 0.17
        for s in (1, -1):
            P = [(x + s * W * 0.5, y, f - L * 0.42), (x + s * W * 0.5, y, f + L * 0.36), (x + s * W, y + L * 0.17, f + L * 0.42), (x + s * W, y + L * 0.17, f - L * 0.48)]
            self.poly(P if s > 0 else P[::-1], col, 'paint', lv)
            Q = [(x + s * W, y + L * 0.17, f - L * 0.48), (x + s * W, y + L * 0.17, f + L * 0.42), (x + s * W * 0.45, y + L * 0.32, f + L * 0.3), (x + s * W * 0.45, y + L * 0.32, f - L * 0.42)]
            self.poly(Q if s > 0 else Q[::-1], cover or col, 'paint', lv)
        t = L * 0.32
        self.poly([(x - W * .45, y + t, f - L * .42), (x + W * .45, y + t, f - L * .42), (x + W * .45, y + t, f + L * .3), (x - W * .45, y + t, f + L * .3)], cover or col, 'paint', lv)
        self.poly([(x - W, y + L * .17, f + L * .42), (x - W * .5, y, f + L * .36), (x + W * .5, y, f + L * .36), (x + W, y + L * .17, f + L * .42)][::-1], col, 'paint', lv)
        self.poly([(x + W, y + L * .17, f + L * .42), (x + W * .45, y + t, f + L * .3), (x - W * .45, y + t, f + L * .3), (x - W, y + L * .17, f + L * .42)][::-1], cover or col, 'paint', lv)
        self.poly([(x - W, y + L * .17, f - L * .48), (x - W * .45, y + t, f - L * .42), (x + W * .45, y + t, f - L * .42), (x + W, y + L * .17, f - L * .48)][::-1], cover or col, 'paint', lv)
        self.poly([(x - W * .5, y, f - L * .42), (x - W, y + L * .17, f - L * .48), (x + W, y + L * .17, f - L * .48), (x + W * .5, y, f - L * .42)][::-1], col, 'paint', lv)

    def lamp(self, x, y, f, kind='white', k=1.0):
        c = dict(white=(1, .93, .8), red=(1, .06, .04), green=(.05, 1, .35), warm=(1, .72, .42), blue=(.25, .45, 1))[kind]
        self.lamps.append([x, y, -f, *c, k])

    def naval_lamps(self, mast, L, B, y):  # steaming lights
        self.lamp(0, mast[1], mast[0], 'white', 1.2); self.lamp(0, y + 2, -L / 2 + 1, 'white', .8); self.lamp(B / 2, mast[1] * .55, mast[0] + 3, 'green', .8); self.lamp(-B / 2, mast[1] * .55, mast[0] + 3, 'red', .8)


_g = {}
def glyphs(s):  # triangles of a word, 1 high, centred
    if s in _g: return _g[s]
    import bpy
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 2; c.offset = 0.02
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); v = m.vertices
    _g[s] = [[(v[i].co.x * 1.35, v[i].co.y * 1.35) for i in t.vertices] for t in m.loop_triangles]
    return _g[s]


# a block with any outline: P runs anticlockwise as seen from above (x right, f up); Q is the outline at the top
def prism(s, P, y0, y1, Q=None, col=GREY, top=DECK, lv=0, surf='paint', cut=7.0, tsurf='deck'):
    Q = Q or P; F = []
    for i in range(len(P)):
        j = (i + 1) % len(P); a, b, c, d = P[i], P[j], Q[j], Q[i]
        F.append(s.patch([(a[0], y0, a[1]), (b[0], y0, b[1]), (c[0], y1, c[1]), (d[0], y1, d[1])], col, surf, lv, cut))
    if top: s.poly([(x, y1, f) for x, f in Q], top, tsurf, lv)
    return F


def octo(f0, f1, w, cf, cb=0.0, ins=0.0):  # a box with its corners cut: cf at the front, cb at the back
    a, b, w = f0 + ins, f1 - ins, w - ins; cf, cb = max(cf, .01), max(cb, .01)
    return [(-w + cb, a), (w - cb, a), (w, a + cb), (w, b - cf), (w - cf, b), (-w + cf, b), (-w, b - cf), (-w, a + cb)]


# ---------- fittings that several ships share
def gun(s, x, y, f, k=1.0, col=GREY, back=False):  # a 127 mm mount in its faceted shield
    d = -1 if back else 1; s.rod((x, y, f), (x, y + .5 * k, f), 2.1 * k, GREY2, lv=0, n=12)
    P = [(x - 1.7 * k, f - 2.6 * k), (x + 1.7 * k, f - 2.6 * k), (x + 1.7 * k, f + 1.3 * k), (x + .8 * k, f + 2.7 * k), (x - .8 * k, f + 2.7 * k), (x - 1.7 * k, f + 1.3 * k)]
    Q = [(x - 1.1 * k, f - 2.2 * k), (x + 1.1 * k, f - 2.2 * k), (x + 1.1 * k, f + .5 * k), (x + .5 * k, f + 1.2 * k), (x - .5 * k, f + 1.2 * k), (x - 1.1 * k, f + .5 * k)]
    if back: P, Q = [[(2 * x - a, 2 * f - b) for a, b in R] for R in (P, Q)]
    prism(s, P, y + .5 * k, y + 3.2 * k, Q, col, col, tsurf='paint'); s.rod((x, y + 1.9 * k, f + 1.6 * k * d), (x, y + 2.9 * k, f + 7.6 * k * d), .16 * k, GREY2, lv=0, n=6); s.rod((x, y + 1.8 * k, f + 1.5 * k * d), (x, y + 2.15 * k, f + 3.4 * k * d), .3 * k, GREY2, n=6)


def ciws(s, x, y, f, d=1, k=1.0):  # a close-in gun under its white dome
    s.box(x, y, f, 2.2 * k, 1.1 * k, 2.4 * k, GREY2); s.rod((x, y + 1.1 * k, f), (x, y + 3.2 * k, f), .8 * k, WHITE, lv=0, n=10); s.ball(x, y + 2.9 * k, f, .8 * k, WHITE, n=10, m=4)
    s.rod((x, y + 1.6 * k, f), (x, y + 1.7 * k, f + 2.5 * d * k), .2 * k, DARK, n=6)


def cells(s, x, y, f, nx, nf, h=.6, c=1.5, col=GREY2):  # a field of missile hatches
    w, l = nx * c + .6, nf * c + .6; s.box(x, y, f, w, h, l, col)
    for i in range(nx):
        for j in range(nf):
            a, b = x + (i - (nx - 1) / 2) * c, f + (j - (nf - 1) / 2) * c; q = c * .41
            s.poly([(a - q, y + h + .06, b - q), (a + q, y + h + .06, b - q), (a + q, y + h + .06, b + q), (a - q, y + h + .06, b + q)], GREY if (i + j) % 2 else C(0x7b8388), 'paint', 1)


def rafts(s, x, y, f0, f1, step=1.7):  # the white drums of inflatable life rafts
    n = int((f1 - f0) / step)
    for i in range(n): f = f0 + (i + .5) * step; s.rod((x, y + .5, f - .62), (x, y + .5, f + .62), .42, WHITE, n=8)


def rhib(s, x, y, f, k=1.0):
    s.box(x, y + .2, f, 1.4 * k, .7, 5.6 * k, DARK, lv=1)
    for d in (-1, 1): s.rod((x + d * .95 * k, y + .9, f - 3 * k), (x + d * .85 * k, y + .95, f + 2.2 * k), .32 * k, C(0x3c4143), n=7); s.rod((x + d * .85 * k, y + .95, f + 2.2 * k), (x, y + 1.2, f + 3.5 * k), .3 * k, C(0x3c4143), n=7)
    s.box(x, y + .9, f - .8 * k, .8 * k, 1.1, 1.3 * k, GREY, lv=1)


def dish(s, x, y, f, r, col=GREY, turn=0.0):  # a radar aerial: a slightly bowed lattice plate
    c, d = math.cos(turn), math.sin(turn); n = 6
    for sg in (1, -1):
        for i in range(n):
            a, b = -r + 2 * r * i / n, -r + 2 * r * (i + 1) / n; h = r * .32; g = lambda v: .12 * r * (v / r) ** 2
            P = [(x + a * c + g(a) * d, y - h, f - a * d + g(a) * c), (x + b * c + g(b) * d, y - h, f - b * d + g(b) * c), (x + b * c + g(b) * d, y + h, f - b * d + g(b) * c), (x + a * c + g(a) * d, y + h, f - a * d + g(a) * c)]
            s.poly(P if sg > 0 else P[::-1], col, 'paint', 1)


def helipad(s, y, f, r, yd=None, w=None, c=WHITE):  # circle, cross and edge lines on the flight deck
    n = 28; t = r * .045 + .1; yy = y + .07
    for i in range(n):
        a, b = i / n * math.tau, (i + 1) / n * math.tau; P = [(math.cos(q) * k, yy, f + math.sin(q) * k) for q, k in ((a, r - t), (a, r + t), (b, r + t), (b, r - t))]; s.poly(P, c, 'deck', 0)
    for a in (0, math.pi / 2): strip(s, (-math.cos(a) * r * .5, f - math.sin(a) * r * .5), (math.cos(a) * r * .5, f + math.sin(a) * r * .5), yy, t * 2, c)


def strip(s, a, b, y, w, col=WHITE, lv=0, surf='deck', cut=18.0):  # a painted line on a deck from (x, f) to (x, f)
    dx, df = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, df); ux, uf = df / l * w / 2, -dx / l * w / 2; n = max(1, round(l / cut))
    for i in range(n):
        p, q = (a[0] + dx * i / n, a[1] + df * i / n), (a[0] + dx * (i + 1) / n, a[1] + df * (i + 1) / n)
        s.poly([(p[0] - ux, y, p[1] - uf), (p[0] + ux, y, p[1] + uf), (q[0] + ux, y, q[1] + uf), (q[0] - ux, y, q[1] - uf)], col, surf, lv)


def anchor(s, f, y):
    for d in (1, -1): w = s.side(f, y); s.box(d * (w + .1), y - 1, f, .5, 2.0, 1.2, DARK, lv=1)
