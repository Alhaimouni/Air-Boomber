"""The buildings of the seven airports, each after the city it serves, and what they share: hangars, vehicles, masts.

Terminals are made of bays that stand side by side (m.tile is their width, so that corners get the shade of the neighbour too).
The front of everything, -y, looks at the aircraft; the back looks at the car park. n in the plain frame is -y.
"""
import math, os
import bpy
import shape
from shape import *

shape.MOST[0] = 4.0
BUILD = {}
GLASSY, STEEL, PALE, ASPH, YEL = hexc(0x3d4a4c), hexc(0x9aa1a6), hexc(0xe4e6e4), hexc(0x3a3c3f), hexc(0xe0a81c)
SAND, LIME, BRICK, STOCK, TEAK = hexc(0xd9bd8c), hexc(0xf1e9d8), hexc(0x8d4a38), hexc(0xa9835a), hexc(0x8a5a34)
RED, BLUE, RUBBER = hexc(0xb8322a), hexc(0x2b4f7c), hexc(0x1c1d1f)
FONTS = {}


def model(f):
    def g(m):
        m.__class__ = A
        m.tile = None
        f(m)
    BUILD[f.__name__] = g
    return g


class A(Model):
    size = 512

    # a straight member between two points (u, n, z), w across and h deep
    def bar(self, p, q, w, h=None, surf='metal', col=PALE, sides='nesw', paint=0):
        h = h or w
        d = [q[i] - p[i] for i in range(3)]
        L = math.sqrt(sum(c * c for c in d))
        d = [c / L for c in d]
        a = (0, 0, 1) if abs(d[2]) < 0.9 else (0, 1, 0)
        x = (a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0])
        l = math.sqrt(sum(c * c for c in x))
        x = [c / l * w / 2 for c in x]
        y = (d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0])
        l = math.sqrt(sum(c * c for c in y))
        y = [c / l * h / 2 for c in y]
        C = lambda o, i, j: tuple(o[k] + x[k] * i + y[k] * j for k in range(3))
        k = [(1, -1), (1, 1), (-1, 1), (-1, -1)]
        for i, s in enumerate('nsew'):
            if s in sides:
                a, b = k[i], k[(i + 1) % 4]
                # (u, n, z) is a left-handed frame, so the order runs the other way round
                self.poly([C(p, *b), C(p, *a), C(q, *a), C(q, *b)], surf, col, paint)
        if min(w, h) > 0.9:
            self.poly([C(p, *j) for j in k], surf, col, paint)
            self.poly([C(q, *j) for j in k[::-1]], surf, col, paint)

    # one sheet over a grid. f(s, t) -> (u, n, z), s to the right, t from the front to the back; thick: with an underside and an edge
    def sheet(self, f, ns, nt, surf, col, thick=0.0, under=None, paint=0, low=None, k=1.0):
        P = [[f(i / ns, j / nt) for i in range(ns + 1)] for j in range(nt + 1)]
        dn = lambda p: (p[0], p[1], p[2] - thick)
        for j in range(nt):
            for i in range(ns):
                q = [P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]]
                self.poly(q, surf, col, paint)
                if thick:
                    self.poly([dn(p) for p in q[::-1]], 'plain', under or col)
        if thick:
            E = [P[0], P[-1][::-1], [r[-1] for r in P], [r[0] for r in P][::-1]]
            for e in E:
                for a, b in zip(e, e[1:]):
                    self.poly([dn(a), dn(b), b, a], 'plain', col, paint)
        if low:
            ls, lt = low
            Q = [[f(i / ls, j / lt) for i in range(ls + 1)] for j in range(lt + 1)]
            for j in range(lt):
                for i in range(ls):
                    self.lowq([Q[j][i], Q[j][i + 1], Q[j + 1][i + 1], Q[j + 1][i]], k)

    # a glass wall of a hall: panes about pw wide between bars; lean: how far the top hangs out
    def glaze(self, w, z0, z1, u0=0.0, n=0.0, pw=3.0, ph=2.6, lean=0.0, col=PALE, f=0.09, deep=0.18, low=True, k=1.0, ends=True):
        nu, nz = max(1, round(w / pw)), max(1, round((z1 - z0) / ph))
        N = lambda z: n + lean * (z - z0) / (z1 - z0)
        self.win += 1
        U, Z = [u0 + w * i / nu for i in range(nu + 1)], [z0 + (z1 - z0) * j / nz for j in range(nz + 1)]
        for j in range(nz):
            for i in range(nu):
                self.poly([(U[i], N(Z[j]), Z[j]), (U[i + 1], N(Z[j]), Z[j]), (U[i + 1], N(Z[j + 1]), Z[j + 1]), (U[i], N(Z[j + 1]), Z[j + 1])], 'hall', (0, 0, 0), 0, None, self.win)
        for u in U if ends else U[1:-1]:
            a, b = (u - f, N(z0), z0), (u - f, N(z1), z1)
            c, d = (u - f, N(z0) + deep, z0), (u - f, N(z1) + deep, z1)
            r = lambda p: (p[0] + 2 * f, p[1], p[2])
            self.poly([c, r(c), r(d), d], 'metal', col)
            self.poly([a, c, d, b], 'metal', col)
            self.poly([r(c), r(a), r(b), r(d)], 'metal', col)
        for z in Z:
            y = N(z) + deep * 0.7
            self.poly([(u0, y, z - f), (u0 + w, y, z - f), (u0 + w, y, z + f), (u0, y, z + f)], 'metal', col)
            self.poly([(u0, y, z + f), (u0 + w, y, z + f), (u0 + w, N(z), z + f), (u0, N(z), z + f)], 'metal', col)
        if low:
            self.lowq([(u0, N(z0), z0), (u0 + w, N(z0), z0), (u0 + w, N(z1), z1), (u0, N(z1), z1)], k)

    # glass (or wall) round a tower: k sides from radius r0 at z0 to r1 at z1
    def ring(self, cx, cy, k, r0, z0, r1, z1, surf, col, paint=0, bars=0.0, ph=0.0, low=0.0, rows=1, bcol=PALE):
        self.at()
        P = lambda i, r, z: (cx + math.cos(ph + i / k * math.tau) * r, cy + math.sin(ph + i / k * math.tau) * r, z)
        self.win += surf == 'hall'
        for i in range(k):
            for j in range(rows):
                a, b = j / rows, (j + 1) / rows
                R, Z = lambda t: r0 + (r1 - r0) * t, lambda t: z0 + (z1 - z0) * t
                q = [P(i + 1, R(a), Z(a)), P(i, R(a), Z(a)), P(i, R(b), Z(b)), P(i + 1, R(b), Z(b))]
                q = [p for n, p in enumerate(q) if math.dist(p, q[n - 1]) > 1e-3]
                if len(q) > 2:
                    self.poly(q, surf, col, paint, None, self.win if surf == 'hall' else 0)
            if bars:
                self.bar(P(i, r0 + 0.04, z0), P(i, r1 + 0.04, z1), bars, bars, 'metal', bcol)
            if low and not (k > 12 and i % 2):
                s = 2 if k > 12 else 1
                q = [P(i + s, r0, z0), P(i, r0, z0), P(i, r1, z1), P(i + s, r1, z1)]
                q = [p for n, p in enumerate(q) if math.dist(p, q[n - 1]) > 1e-3]
                self.lowq(q, low)

    def disc(self, cx, cy, k, r, z, surf, col, ph=0.0, up=True, low=0.0):
        self.at()
        q = [(cx + math.cos(ph + i / k * math.tau) * r, cy + math.sin(ph + i / k * math.tau) * r, z) for i in range(k)]
        q = q[::-1] if up else q
        self.poly(q, surf, col)
        if low:
            self.lowq(q, low)

    # the glass room on top of a control tower, with its roof, rail, aerials
    def cab(self, cx, cy, k, r, z, h=4.6, out=1.5, ph=0.0, col=PALE, roof=CONC, base=CONC):
        self.ring(cx, cy, k, r * 0.94, z - 1.2, r, z, 'plain', base, 0, low=0.5, ph=ph)
        self.ring(cx, cy, k, r + 0.9, z - 0.35, r + 0.9, z, 'plain', base, 0, ph=ph)
        self.disc(cx, cy, k, r + 0.9, z, 'felt', FELT, ph, low=0.4)
        self.disc(cx, cy, k, r + 0.9, z - 0.35, 'plain', base, ph, False)
        for y in (0.55, 1.05):
            for i in range(k):
                a, b = ph + i / k * math.tau, ph + (i + 1) / k * math.tau
                self.bar((cx + math.cos(a) * (r + 0.8), cy + math.sin(a) * (r + 0.8), z + y), (cx + math.cos(b) * (r + 0.8), cy + math.sin(b) * (r + 0.8), z + y), 0.05, 0.05, 'metal', IRON)
        self.ring(cx, cy, k, r, z, r + 0.1, z + 0.9, 'plain', base, 0, low=0.7, ph=ph)
        self.ring(cx, cy, k, r + 0.1, z + 0.9, r + out, z + h, 'hall', (0, 0, 0), 0, 0.16, low=0.9, bcol=col, ph=ph)
        self.ring(cx, cy, k, r + out + 0.5, z + h, r + out + 0.6, z + h + 0.9, 'plain', col, 0, low=0.7, ph=ph)
        self.disc(cx, cy, k, r + out + 0.6, z + h + 0.9, 'felt', roof, ph, low=0.7)
        self.disc(cx, cy, k, r + out + 0.5, z + h, 'plain', col, ph, False)
        t = z + h + 0.9
        self.box(cx - 1.4, cx + 1.4, cy - 1.2, cy + 1.2, t, t + 1.5, 'plain', col, 0, 'd')
        for x, y, q in ((-r * 0.6, 0.5, 5.5), (r * 0.55, -r * 0.3, 4.2), (0.3, r * 0.6, 3.4), (r * 0.2, -r * 0.65, 6.4)):
            self.bar((cx + x, cy + y, t), (cx + x, cy + y, t + q), 0.09, 0.09, 'metal', IRON)
        self.cyl(cx + r * 0.3, cy + r * 0.3, 0.7, 0.55, t, t + 1.0, 'plain', PALE, 0, 10)
        return t

    # letters on a wall (they shine at night). s may be Arabic. h: height of a capital
    def text(self, s, u, z, h, n=0.12, col=WHITE, surf='sign', most=None, back=False):
        import arabic_reshaper
        from bidi.algorithm import get_display
        ar = any('\u0600' <= c <= '\u06ff' for c in s)
        c = bpy.data.curves.new('t', 'FONT')
        f = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
        c.font = bpy.data.fonts.load(f, check_existing=True)
        c.body, c.resolution_u, c.align_x = (get_display(arabic_reshaper.reshape(s)) if ar else s), 2, 'CENTER'
        o = bpy.data.objects.new('t', c)
        bpy.context.scene.collection.objects.link(o)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        xs = [v.co.x for v in me.vertices]
        k = h / 0.73
        if most and (max(xs) - min(xs)) * k > most:
            k = most / (max(xs) - min(xs))
        mx = (max(xs) + min(xs)) / 2
        for p in me.polygons:
            q = [me.vertices[i].co for i in p.vertices]
            a = sum(q[i].x * q[(i + 1) % len(q)].y - q[(i + 1) % len(q)].x * q[i].y for i in range(len(q)))
            q = q if a > 0 else q[::-1]
            self.poly([(u + (v.x - mx) * k, n, z + v.y * k) for v in q], surf, col)
        bpy.data.objects.remove(o)

    def wheel(self, u, n, r, side, w=0.3):  # stands on the ground, seen from the side the wheel looks to (n + is 1)
        k = 9
        q = [(u + math.cos(i / k * math.tau) * r, n, r + math.sin(i / k * math.tau) * r) for i in range(k)]
        self.poly(q if side > 0 else q[::-1], 'plain', RUBBER)
        q = [(u + math.cos(i / 6 * math.tau) * r * 0.5, n + 0.02 * side, r + math.sin(i / 6 * math.tau) * r * 0.5) for i in range(6)]
        self.poly(q if side > 0 else q[::-1], 'metal', STEEL)

    def glasspane(self, pts, dark=True):
        self.win += 1
        self.poly(pts, 'hall', (0, 0, 0), 0, None, self.win)

    def back(self, w, d):  # the wall on the side of the town, u from 0 to w
        return self.at(w / 2, d / 2, 0, 180)

    def left(self, w, d):
        return self.at(-w / 2, d / 2, 0, 270)

    def right(self, w, d):
        return self.at(w / 2, -d / 2, 0, 90)

    # roof plant: ducts and air handling units, here and there
    def plant(self, x0, x1, n0, n1, z, cnt, col=hexc(0xb9bcbb)):
        self.at()
        for i in range(cnt):
            w, d, h = self.r.uniform(2, 4.5), self.r.uniform(1.6, 2.6), self.r.uniform(1.2, 2.1)
            x, n = self.r.uniform(x0, x1 - w), self.r.uniform(n0, n1 - d)
            self.box(x, x + w, n, n + d, z, z + h, 'plain', col, 0, 'd')
            self.cyl(x + w * 0.3, n + d / 2, 0.55, 0.55, z + h, z + 0.15 + h, 'plain', DARK, 0, 9)
            self.lowbox(x, x + w, -n - d, -n, z, z + h, 0.6)


def ground_floor(m, w, z, surf, col, paint=0, n=0.0, u0=0.0, seed=3, dark=GLASSY):
    """the service level under the gates: roller doors, small windows, bumpers"""
    ops, u, r = [], u0 + 1.2, random.Random(seed)
    while u < u0 + w - 5:
        k = r.random()
        if k < 0.45:
            ops.append(dict(u=u, z=0, w=4.0, h=min(3.4, z - 0.9), kind='door', col=r.choice([hexc(0x8f979b), hexc(0x7c868c), hexc(0x9da3a4)]), paint=0, deep=0.35))
            u += 5.4
        elif k < 0.8:
            ops.append(dict(u=u, z=1.1, w=3.4, h=1.5, cols=3, rows=(), sill=0, frame=DARK))
            u += 4.6
        else:
            ops.append(dict(u=u, z=0, w=1.1, h=2.2, kind='door', col=hexc(0x4a5258), paint=0))
            u += 2.6
    m.wall(w, 0, z, ops, surf, col, paint, 0.3, u0, n)
    for o in ops:
        if o['w'] == 4.0:
            for x in (o['u'] - 0.35, o['u'] + 4.35):
                m.cyl(x, n + 0.5, 0.14, 0.14, 0, 1.1, 'plain', YEL, 0, 7)


def canopy_kerb(m, w, z, out=9.0, col=PALE, under=PALE, posts=4, n=0.0, slant=0.6):
    """the roof over the kerb where the cars stop; call it in the frame of the back wall"""
    m.sheet(lambda s, t: (w * s, n + out * (1 - t), z + slant * (1 - t)), max(4, round(w / 4)), 3, 'plain', col, 0.35, under, low=(1, 1), k=0.6)
    m.lowq([(0, n + out, z + slant - 0.35), (w, n + out, z + slant - 0.35), (w, n + out, z + slant), (0, n + out, z + slant)], 0.6)
    for i in range(posts):
        u = w * (i + 0.5) / posts
        m.cyl(u, n + out * 0.72, 0.22, 0.22, 0, z + slant * 0.7 - 0.3, 'metal', col, 0, 8, False)


def doors_kerb(m, w, z, surf, col, paint=0, n=0.0, frame=PALE):
    """the ground floor towards the town: glass with sliding doors"""
    m.wall(w, z - 0.7, z, [], surf, col, paint, n=n)
    m.glaze(w, 0.25, z - 0.7, 0, n - 0.05, 2.4, 2.4, 0, frame, 0.06, 0.12, False)
    m.box(0, w, n - 0.05, n + 0.06, 0, 0.25, 'concrete', CONC, 0, 'bdlr')
    for i in range(max(1, round(w / 18))):
        u = w * (i + 0.5) / max(1, round(w / 18))
        m.box(u - 2.6, u + 2.6, n, n + 1.4, 2.55, 2.95, 'plain', DARK, 0, 'b')


def end_walls(m, w, d, z, surf, col, paint=0):
    m.left(w, d).wall(d, 0, z, [], surf, col, paint)
    m.right(w, d).wall(d, 0, z, [], surf, col, paint)


# ------------------------------------------------------------------ Rashadun: a roof of shallow concrete domes on columns, cream stone below
@model
def amm_bay(m):
    w, d, G2, W = 36.0, 54.0, 5.2, 18.0
    m.tile, m.size = w, 1024
    ROOF, CONCR = hexc(0x4d4a46), hexc(0xb5ab9b)
    base, rise = 11.6, 2.9
    top = lambda x, y: base + rise * (0.62 * abs(math.cos(math.pi * x / W)) ** 0.8 + 0.62 * abs(math.cos(math.pi * y / W)) ** 0.8)
    gd = 44.0  # the glass stands back under the edge of the roof
    m.at(-w / 2, -gd / 2)
    ground_floor(m, w, G2, 'ashlar', LIME, 0)
    m.box(0, w, 0, 0.5, G2 - 0.35, G2, 'stone', TRIM, 0, 'b')
    m.glaze(w, G2, 10.9, 0, -0.6, 3.0, 2.0, 0, CONCR, 0.07, 0.2, False)
    for z in (6.2, 7.0, 7.8, 8.6):  # stone louvres against the sun
        m.box(0, w, 0.05, 0.6, z, z + 0.12, 'plain', hexc(0xd8c9a8), 0, 'b')
    m.lowq([(0, 0.3, 0), (w, 0.3, 0), (w, 0.3, 11.4), (0, 0.3, 11.4)])
    m.back(w, gd)
    doors_kerb(m, w, 4.6, 'ashlar', LIME)
    m.wall(w, 4.6, G2 + 0.6, [], 'ashlar', LIME, 0)
    m.glaze(w, G2 + 0.6, 10.9, 0, -0.4, 3.0, 2.0, 0, CONCR, 0.07, 0.2, False)
    m.lowq([(0, 0.1, 0), (w, 0.1, 0), (w, 0.1, 11.4), (0, 0.1, 11.4)])
    for f in (m.left, m.right):
        f(w, gd).wall(gd, 0, G2, [], 'ashlar', LIME, 0)
        m.glaze(gd, G2, 10.9, 0, -0.05, 3.7, 2.0, 0, CONCR, 0.07, 0.12, False)
        m.lowq([(0, 0.1, 0), (gd, 0.1, 0), (gd, 0.1, 11.4), (0, 0.1, 11.4)])
    m.at()
    for i in range(2):
        for j in range(3):
            cx, cn = -w / 4 + i * W, W - j * W
            f = lambda s, t, cx=cx, cn=cn: (cx + (s - 0.5) * W, cn + (0.5 - t) * W, top((s - 0.5) * W, (0.5 - t) * W))
            m.sheet(f, 8, 8, 'concrete', ROOF, 0.45, CONCR, low=(4, 4))
            for a, b in ((0, 1), (1, 0)):  # the joint between two domes, a rib that stands up
                for k in range(8):
                    p = lambda q: f(q, 0.5) if a == 0 else f(0.5, q)
                    x, y = p(k / 8), p((k + 1) / 8)
                    m.bar((x[0], x[1], x[2] + 0.05), (y[0], y[1], y[2] + 0.05), 0.35, 0.22, 'plain', hexc(0x3f3c39), 'nse')
    for i in range(3):  # columns, with light between the four arms of their heads
        for j in range(4):
            x, n = -w / 2 + i * W, 27.0 - j * W
            if j in (0, 3) and i < 2:
                m.cyl(x, n, 0.75, 0.6, 0, base - 1.6, 'concrete', CONCR, 0, 12, False)
                m.cyl(x, n, 0.6, 2.4, base - 1.6, base - 0.35, 'concrete', CONCR, 0, 12)
                m.lowbox(x - 0.55, x + 0.55, -n - 0.55, -n + 0.55, 0, base, 0.6, False)
            if i < 2:
                m.poly([(x + a, n + b, base + 0.42) for a, b in ((0, 2.2), (1.1, 0), (0, -2.2), (-1.1, 0))], 'hall', (0, 0, 0), 0, None, 1)
    # glass between the straight head of the walls and the domes
    m.win += 1
    e = gd / 2
    for (x0, n0), (x1, n1) in (((-w / 2, e - 0.6), (w / 2, e - 0.6)), ((w / 2 - 0.05, e), (w / 2 - 0.05, -e)), ((w / 2, -e + 0.4), (-w / 2, -e + 0.4)), ((-w / 2 + 0.05, -e), (-w / 2 + 0.05, e))):
        k = 24
        Q = [(x0 + (x1 - x0) * i / k, n0 + (n1 - n0) * i / k) for i in range(k + 1)]
        for a, b in zip(Q, Q[1:]):
            q = [(a[0], a[1], 10.9), (b[0], b[1], 10.9), (b[0], b[1], top(b[0] + W / 2, b[1]) - 0.2), (a[0], a[1], top(a[0] + W / 2, a[1]) - 0.2)]
            m.poly(q, 'hall', (0, 0, 0), 0, None, m.win)
        for a in Q[::3]:
            m.bar((a[0], a[1], 10.9), (a[0], a[1], top(a[0] + W / 2, a[1]) - 0.2), 0.14, 0.14, 'metal', CONCR)
    m.back(w, d)
    m.lowq([(0, 0, base - 0.5), (w, 0, base - 0.5), (w, 0, base + 1), (0, 0, base + 1)], 0.6)


@model
def amm_tower(m):  # a slender shaft of cream concrete with four ribs, stone at its foot
    m.size = 512
    m.at()
    for k, (x, y, dg) in enumerate(((-9, -7, 0), (9, -7, 90), (9, 7, 180), (-9, 7, 270))):
        L = 18.0 if k % 2 == 0 else 14.0
        m.at(x, y, 0, dg).wall(L, 0, 5.2, m.row(0, L, 4, 1.6, 1.2, 2.2, arch=0.6 if k % 2 == 0 else 0), 'ashlar', LIME, 0)
        m.box(0, L, 0, 0.25, 4.7, 5.2, 'stone', TRIM, 0, 'b')
    m.flat(-9, 9, -7, 7, 5.2, 0.7, paint=0)
    m.lowbox(-9, 9, -7, 7, 0, 5.9, 1, False)
    H, r = 47.0, 3.5
    m.ring(0, 0, 16, r, 5.2, r - 0.3, H, 'concrete', LIME, 0, 0, rows=10, low=1)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        m.bar((math.cos(a) * (r + 0.2), math.sin(a) * (r + 0.2), 5), (math.cos(a) * r, math.sin(a) * r, H), 1.0, 1.2, 'concrete', hexc(0xd8cbb0))
    for i in range(9):  # slits for the stairs
        z = 9 + i * 4.2
        m.box(-0.35, 0.35, r - 0.1, r + 0.08, z, z + 1.9, 'plain', DARK, 0, 'b')
    m.ring(0, 0, 16, r, H, 7.2, H + 4.2, 'concrete', LIME, 0, low=0.9)
    for z in (H + 4.2, H + 5.4):
        m.ring(0, 0, 16, 7.4, z, 7.4, z + 0.5, 'plain', hexc(0x8d6f45), 0)
        m.disc(0, 0, 16, 7.4, z + 0.5, 'plain', hexc(0x8d6f45))
        m.disc(0, 0, 16, 7.4, z, 'plain', hexc(0x8d6f45), 0, False)
    m.disc(0, 0, 16, 7.0, H + 7.2, 'felt', FELT)
    m.ring(0, 0, 16, 7.0, H + 4.2, 7.0, H + 7.2, 'hall', (0, 0, 0), 0, 0.12, low=0.8)
    m.cab(0, 0, 16, 5.9, H + 8.2, 4.6, 1.5, 0, PALE, CONC, LIME)


@model
def amm_sign(m):  # name of the airport on a long low wall of stone, in the garden before the terminal
    sign_wall(m, 'RASHADUN INTERNATIONAL AIRPORT', 'مطار رشادون الدولي', 'ashlar', LIME, hexc(0x3a2c22))


def sign_wall(m, en, ar, surf, col, ink):
    m.size = 256
    w, h = 24.0, 4.4
    m.at(-w / 2, -0.5).wall(w, 0, h, [], surf, col, 0)
    m.text(ar, w / 2, 2.35, 1.35, 0.06, ink, most=20)
    m.text(en, w / 2, 0.85, 0.85, 0.06, ink, most=21)
    m.at(w / 2, 0.5, 0, 180).wall(w, 0, h, [], surf, col, 0)
    m.text(ar, w / 2, 2.35, 1.35, 0.06, ink, most=20)
    m.text(en, w / 2, 0.85, 0.85, 0.06, ink, most=21)
    m.at()
    m.box(-w / 2, w / 2, -0.5, 0.5, 0, h, surf, col, 0, 'fbdt')
    m.box(-w / 2 - 0.4, w / 2 + 0.4, -0.75, 0.75, h, h + 0.3, 'stone', TRIM, 0, '')
    m.box(-w / 2 - 0.6, w / 2 + 0.6, -1.4, 1.4, 0, 0.4, 'stone', STONE, 0, 'd')
    m.lowbox(-w / 2, w / 2, -0.6, 0.6, 0, h + 0.3)


# ------------------------------------------------------------------ Qasmira: battered sandstone walls, lotus columns, tall slots of glass
def batter(m, w, z0, z1, lean, surf='concrete', col=SAND, u0=0.0, n=0.0, ops=(), nu=None):
    """a wall that leans back by `lean` at the top, with upright slots cut out: (u, width, z0, z1)"""
    N = lambda z: n - lean * (z - z0) / (z1 - z0)
    us = {u0, u0 + w}
    zs = {z0, z1}
    for o in ops:
        us |= {o[0], o[0] + o[1]}
        zs |= {o[2], o[3]}
    us, zs = finer(us), finer(zs)
    for a, b in zip(us, us[1:]):
        for c, d in zip(zs, zs[1:]):
            if any(o[0] < (a + b) / 2 < o[0] + o[1] and o[2] < (c + d) / 2 < o[3] for o in ops):
                continue
            m.poly([(a, N(c), c), (b, N(c), c), (b, N(d), d), (a, N(d), d)], surf, col)
    for u, ow, a, b in ops:
        t = min(N(a), N(b)) - 0.7
        m.poly([(u, N(a), a), (u, t, a), (u, t, b), (u, N(b), b)], surf, col)
        m.poly([(u + ow, t, a), (u + ow, N(a), a), (u + ow, N(b), b), (u + ow, t, b)], surf, col)
        m.poly([(u, N(a), a), (u + ow, N(a), a), (u + ow, t, a), (u, t, a)], surf, col)
        m.poly([(u, t, b), (u + ow, t, b), (u + ow, N(b), b), (u, N(b), b)], surf, col)
        m.glaze(ow, a, b, u, t, 1.3, 1.5, 0, hexc(0x6b5232), 0.06, 0.12, False)


def cavetto(m, w, z, out=0.9, h=1.4, u0=0.0, n=0.0, col=SAND):  # the hollow cornice of an Egyptian temple
    m.box(u0, u0 + w, n, n + 0.22, z - 0.3, z, 'plain', hexc(0xb98a4c), 0, 'b')
    P = [(n + out * (i / 4) ** 2, z + h * i / 4) for i in range(5)]
    for a, b in zip(P, P[1:]):
        m.poly([(u0, a[0], a[1]), (u0 + w, a[0], a[1]), (u0 + w, b[0], b[1]), (u0, b[0], b[1])], 'concrete', col)
    m.box(u0, u0 + w, n - 0.5, n + out, z + h, z + h + 0.35, 'concrete', col, 0, 'd')


def lotus(m, u, n, h, r=0.9, col=SAND):  # a column that opens like a flower
    m.cyl(u, n, r * 1.35, r * 1.35, 0, 0.5, 'stone', col, 0, 12)
    m.cyl(u, n, r * 0.92, r * 0.8, 0.5, h - 3.2, 'stone', col, 0, 12, False)
    for z in (h - 4.4, h - 4.0, h - 3.6):
        m.cyl(u, n, r * 0.9, r * 0.9, z, z + 0.2, 'plain', hexc(0x3c6d78), 0, 12, False)
    m.cyl(u, n, r * 0.8, r * 1.15, h - 3.2, h - 1.8, 'stone', col, 0, 12, False)
    m.cyl(u, n, r * 1.15, r * 2.0, h - 1.8, h - 0.5, 'stone', hexc(0xcfa468), 0, 12)
    m.box(u - r * 1.1, u + r * 1.1, n - r * 1.1, n + r * 1.1, h - 0.5, h, 'stone', col, 0, 't')
    a, b, c, d = u - r * 0.8, u + r * 0.8, n - r * 0.8, n + r * 0.8
    for q in ([(a, d), (b, d)], [(b, d), (b, c)], [(a, c), (a, d)]):
        m.lowq([(*q[0], 0), (*q[1], 0), (*q[1], h), (*q[0], h)], 0.7)


@model
def cai_bay(m):
    w, d, H = 36.0, 40.0, 13.6
    m.tile, m.size = w, 1024
    m.at(-w / 2, -d / 2)
    ground_floor(m, w, 4.8, 'concrete', SAND, 0, n=0.6)
    m.box(0, w, 0, 0.75, 4.6, 4.95, 'stone', hexc(0xc9a66c), 0, 'b')
    batter(m, w, 4.9, H, 1.1, ops=[(1.2 + i * 3.6, 2.2, 5.9, 11.9) for i in range(10)], n=0.55)
    for i in range(10):  # slim shafts between the slots
        u = 0.6 + i * 3.6
        m.bar((u, 0.75, 4.95), (u, -0.35, H - 0.1), 0.5, 0.5, 'stone', hexc(0xe3c998))
    cavetto(m, w, H, n=-0.55)
    m.lowq([(0, 0.5, 0), (w, 0.5, 0), (w, 0.5, 4.9), (0, 0.5, 4.9)])
    m.lowq([(0, 0.5, 4.9), (w, 0.5, 4.9), (w, -0.5, H), (0, -0.5, H)])
    m.lowq([(0, -0.5, H), (w, -0.5, H), (w, 0.3, H + 1.7), (0, 0.3, H + 1.7)])
    m.back(w, d)
    doors_kerb(m, w, 4.9, 'concrete', SAND, n=0.55, frame=hexc(0x6b5232))
    batter(m, w, 4.9, H, 1.1, ops=[(1.8 + i * 7.2, 3.6, 5.9, 11.9) for i in range(5)], n=0.55)
    for i in range(5):  # wooden lattice before the glass
        for k in range(9):
            for a, b in ((0, 1), (1, 0)):
                u, s = 1.8 + i * 7.2, 3.6
                x = u + s * (k - 2) / 6
                p, q = (x, 6 if a == 0 else 11.8), (x + s * 2 / 3, 11.8 if a == 0 else 6)
                lo, hi = max(u, min(p[0], q[0])), min(u + s, max(p[0], q[0]))
                if hi - lo > 0.3:
                    y = lambda c: p[1] + (q[1] - p[1]) * (c - p[0]) / (q[0] - p[0])
                    m.bar((lo, -0.35, y(lo)), (hi, -0.35, y(hi)), 0.09, 0.09, 'plain', TEAK, 'nse')
    cavetto(m, w, H, n=-0.55)
    m.lowq([(0, 0.5, 0), (w, 0.5, 0), (w, 0.5, 4.9), (0, 0.5, 4.9)])
    m.lowq([(0, 0.5, 4.9), (w, 0.5, 4.9), (w, -0.5, H), (0, -0.5, H)])
    m.lowq([(0, -0.5, H), (w, -0.5, H), (w, 0.3, H + 1.7), (0, 0.3, H + 1.7)])
    for i in range(4):  # raking white tubes that carry blades of shade over the kerb
        u = w * (i + 0.5) / 4
        for s in (-1, 1):
            m.bar((u, 8.4, 0), (u + s * 2.6, 6.2, 8.4), 0.38, 0.38, 'metal', WHITE)
        m.bar((u, 0.2, 8.0), (u, 12.0, 9.0), 0.3, 0.5, 'metal', WHITE)
    for i in range(14):
        n = 0.8 + i * 0.8
        m.box(0, w, n, n + 0.42, 8.5 + n * 0.08, 8.6 + n * 0.08, 'metal', WHITE, 0, '')
    m.lowq([(0, 12, 9.5), (w, 12, 9.5), (w, 0.8, 8.6), (0, 0.8, 8.6)], 0.6)
    end_walls(m, w, d, H + 1.7, 'concrete', SAND)
    m.left(w, d).lowq([(0, 0, 0), (d, 0, 0), (d, 0, H + 1.7), (0, 0, H + 1.7)])
    m.right(w, d).lowq([(0, 0, 0), (d, 0, 0), (d, 0, H + 1.7), (0, 0, H + 1.7)])
    m.at()
    m.sheet(lambda s, t: (w * (s - 0.5), (0.5 - t) * (d - 0.4), H + 1.62), 6, 6, 'felt', hexc(0xb9a57e), low=(1, 1))
    for i in range(3):  # pyramids of glass over the hall
        x, k, z = -12 + i * 12, 3.4, H + 1.6
        m.box(x - k - 0.3, x + k + 0.3, -k - 0.3, k + 0.3, z, z + 0.5, 'concrete', SAND, 0, 'd')
        q = [(x - k, k), (x + k, k), (x + k, -k), (x - k, -k)]
        m.win += 1
        for a, b in zip(q, q[1:] + q[:1]):
            f = [(a[0], a[1], z + 0.5), (b[0], b[1], z + 0.5), (x, 0, z + 4.2)]
            m.poly(f, 'hall', (0, 0, 0), 0, None, m.win)
            m.lowq(f, 0.8)
            m.bar(f[0], f[2], 0.16, 0.16, 'metal', hexc(0xb98a4c))
    m.plant(-16, 16, 9, 17, H + 1.6, 4)
    m.plant(-16, 16, -17, -9, H + 1.6, 3)


@model
def cai_hall(m):  # the gate of a temple: two battered towers and a row of lotus columns, on both sides
    w, d, H = 54.0, 46.0, 21.0
    m.tile, m.size = None, 1024
    for back in (0, 1):
        m.back(w, d) if back else m.at(-w / 2, -d / 2)
        for u in (0.0, w - 13.0):
            batter(m, 13.0, 0, H, 1.6, n=0.8, u0=u, ops=[(u + 3.0, 1.0, 6, 17), (u + 6.0, 1.0, 6, 17), (u + 9.0, 1.0, 6, 17)])
            cavetto(m, 13.0, H, 1.1, 1.8, u, -0.8)
            m.lowq([(u, 0.8, 0), (u + 13, 0.8, 0), (u + 13, -0.8, H), (u, -0.8, H)])
            m.lowq([(u, -0.8, H), (u + 13, -0.8, H), (u + 13, 0.3, H + 2.1), (u, 0.3, H + 2.1)], 0.7)
            m.poly([(u + 13, -6, 15), (u, -6, 15), (u, -6, H + 2), (u + 13, -6, H + 2)], 'concrete', SAND)
            m.lowq([(u + 13, -6, 15), (u, -6, 15), (u, -6, H + 2), (u + 13, -6, H + 2)], 0.5)
            for x, sgn in ((u, -1), (u + 13, 1)):
                q = [(x, 0.8, 0), (x, -6, 0), (x, -6, H + 2), (x, -0.8, H + 2)]
                m.poly(q if sgn > 0 else q[::-1], 'concrete', SAND)
                m.lowq(q if sgn > 0 else q[::-1], 0.6)
        for i in range(6):
            lotus(m, 15.4 + i * 4.64, 0.2, 13.2)
        m.box(13.0, w - 13.0, -1.6, 1.3, 13.2, 17.4, 'stone', SAND, 0, '')
        cavetto(m, w - 26.0, 16.0, 0.9, 1.4, 13.0, 1.3)
        m.lowq([(13, 1.4, 13.2), (w - 13, 1.4, 13.2), (w - 13, 1.8, 17.7), (13, 1.8, 17.7)])
        m.glaze(w - 26, 0.2, 13.4, 13, -3.2, 2.6, 2.6, 0, hexc(0x6b5232), 0.08, 0.16, True)
        m.text('مطار قصميرة الدولي', w / 2, 14.55, 0.95, 1.36, hexc(0x3a2a14), most=24)
        m.text('QASMIRA INTERNATIONAL', w / 2, 13.5, 0.62, 1.36, hexc(0x3a2a14), most=22)
        for s in range(-1, 2, 2):  # the winged sun over the gate
            for i in range(5):
                m.poly([(w / 2 + s * a, 1.72, 16.4 + b) for a, b in ((0.7, 0.12 + i * 0.14), (5.4 - i * 0.75, 0.55 + i * 0.1), (5.4 - i * 0.75, 0.64 + i * 0.1), (0.7, 0.22 + i * 0.14))][::s], 'plain', hexc(0x2f6f80) if i % 2 else hexc(0xb98a4c))
        m.poly([(w / 2 + math.cos(i / 12 * math.tau) * 0.7, 1.76, 16.75 + math.sin(i / 12 * math.tau) * 0.7) for i in range(12)], 'plain', RED)
    for f in (m.left, m.right):
        f(w, d).wall(d - 12, 0, 16, [], 'concrete', SAND, 0, u0=6)
        m.lowq([(6, 0, 0), (d - 6, 0, 0), (d - 6, 0, 16), (6, 0, 16)], 0.7)
    m.at()
    for x in (-w / 2 + 6.5, w / 2 - 6.5):
        for n in (1, -1):
            m.box(x - 6.5, x + 6.5, min(n * (d / 2 - 6), n * (d / 2 - 0.4)), max(n * (d / 2 - 6), n * (d / 2 - 0.4)), H + 1, H + 1.9, 'concrete', hexc(0xc9b183), 0, 'dfblr')
            m.lowq([(x - 6.5, max(n * (d / 2 - 6), n * (d / 2 - 0.4)), H + 1.8), (x + 6.5, max(n * (d / 2 - 6), n * (d / 2 - 0.4)), H + 1.8), (x + 6.5, min(n * (d / 2 - 6), n * (d / 2 - 0.4)), H + 1.8), (x - 6.5, min(n * (d / 2 - 6), n * (d / 2 - 0.4)), H + 1.8)], 0.6)
    m.sheet(lambda s, t: (w * (s - 0.5), (0.5 - t) * (d - 3), 16.0), 8, 8, 'felt', hexc(0xb9a57e), low=(1, 1))
    m.plant(-18, 18, -14, 14, 16, 8)


@model
def cai_tower(m):  # a round shaft inside a net of concrete that opens like a lotus
    m.size = 512
    H, R = 58.0, 4.4
    m.ring(0, 0, 16, 9.5, 0, 9.0, 4.2, 'stone', hexc(0xb88a6a), 0, low=0.8)
    m.disc(0, 0, 16, 9.0, 4.2, 'concrete', SAND, low=0.6)
    for i in range(8):
        a = i / 8 * math.tau + 0.2
        m.at(math.cos(a) * 9.3, math.sin(a) * 9.3, 0, math.degrees(a) + 90)
        m.box(-0.8, 0.8, -0.3, 0.12, 0.2, 3.0, 'plain', DARK, 0, 'b')
    m.ring(0, 0, 12, 3.1, 4.2, 3.1, H, 'concrete', hexc(0xe8dcc4), 0, rows=12)
    rad = lambda t: R * (1.12 - 0.3 * math.sin(math.pi * min(1, t * 1.15)) + 0.75 * max(0, t - 0.86) / 0.14 * 0.9)
    n, rows = 12, 13
    m.at()
    p = lambda i, j: (math.cos(i / n * math.tau) * rad(j / rows), math.sin(i / n * math.tau) * rad(j / rows), 4.2 + (H - 4.2) * j / rows)
    for j in range(rows):
        for i in range(n):
            o = 0.5 * (j % 2)
            for s in (-0.5, 0.5):
                m.bar(p(i + o, j), p(i + o + s, j + 1), 0.34, 0.34, 'concrete', hexc(0xf0e6d0), 'nsew')
    for a, b in ((0, 0.45), (0.45, 0.86), (0.86, 1)):
        for i in range(10):
            q = lambda i, t: (math.cos(i / 10 * math.tau) * rad(t), math.sin(i / 10 * math.tau) * rad(t), 4.2 + (H - 4.2) * t)
            m.lowq([q(i + 1, a), q(i, a), q(i, b), q(i + 1, b)], 0.9)
    m.ring(0, 0, 16, 6.8, H - 0.4, 7.6, H + 0.8, 'concrete', SAND, 0, low=0.6)
    m.disc(0, 0, 16, 7.6, H + 0.8, 'felt', FELT)
    m.disc(0, 0, 16, 6.8, H - 0.4, 'concrete', SAND, 0, False)
    m.cab(0, 0, 16, 6.2, H + 1.2, 4.6, 1.4, 0, hexc(0xf0e6d0), CONC, SAND)


# ------------------------------------------------------------------ Zahrium: a silver tube of glass, white sails, a tower like a blade
@model
def dxb_bay(m):
    w, d = 36.0, 42.0
    m.tile, m.size = w, 1024
    a, b, z0 = d / 2, 13.5, 4.6
    m.at(-w / 2, -d / 2)
    ground_floor(m, w, z0, 'stone', hexc(0xd8c4a0), 0)
    m.back(w, d)
    doors_kerb(m, w, z0, 'stone', hexc(0xd8c4a0))
    N = 24
    P = [(math.cos(math.pi * i / N) * a, z0 + math.sin(math.pi * i / N) ** 0.9 * b) for i in range(N + 1)]
    m.at()
    nu = 12
    for i in range(N):
        gl = i < 7 or i >= N - 7 or i in (11, 12)
        m.win += gl
        (n0, y0), (n1, y1) = P[i], P[i + 1]
        for k in range(nu):
            u0, u1 = w * (k / nu - 0.5), w * ((k + 1) / nu - 0.5)
            m.poly([(u0, n0, y0), (u1, n0, y0), (u1, n1, y1), (u0, n1, y1)], 'hall' if gl else 'metal', (0, 0, 0) if gl else hexc(0xc3cbd0), 0, None, m.win if gl else 0)
        if gl or i in (7, N - 7):
            m.bar((-w / 2, n0, y0), (w / 2, n0, y0), 0.14, 0.2, 'metal', PALE)
    for k in range(7):  # ribs, and a lattice over the glass
        u = w * (k / 6 - 0.5)
        for i in range(N):
            m.bar((u, P[i][0] * 1.012, z0 + (P[i][1] - z0) * 1.02), (u, P[i + 1][0] * 1.012, z0 + (P[i + 1][1] - z0) * 1.02), 0.35, 0.5, 'metal', WHITE, 'nsew' if i < 6 or i > 17 else 'nse')
        if k < 6:
            for s in (0, N - 6):
                for q in (0, 3):
                    c, e = P[s + q], P[s + q + 3]
                    for f in (0, 1):
                        m.bar((u + 6 * f, c[0] * 1.004, c[1]), (u + 6 * (1 - f), e[0] * 1.004, e[1]), 0.12, 0.12, 'metal', PALE)
    L = [0, 3, 6, 9, 12, 15, 18, 21, 24]
    for i, j in zip(L, L[1:]):
        m.lowq([(-w / 2, P[i][0], P[i][1]), (w / 2, P[i][0], P[i][1]), (w / 2, P[j][0], P[j][1]), (-w / 2, P[j][0], P[j][1])])
    m.lowq([(-w / 2, a, 0), (w / 2, a, 0), (w / 2, a, z0), (-w / 2, a, z0)])
    m.back(w, d).lowq([(0, 0, 0), (w, 0, 0), (w, 0, z0), (0, 0, z0)])
    for s, f in ((-1, m.left), (1, m.right)):  # the ends: a fan of glass
        f(w, d).wall(d, 0, z0, [], 'stone', hexc(0xd8c4a0), 0)
        m.lowq([(0, 0, 0), (d, 0, 0), (d, 0, z0), (0, 0, z0)], 0.6)
        m.at()
        m.win += 1
        for i in range(N):
            q = [(s * w / 2, P[i][0], P[i][1]), (s * w / 2, P[i + 1][0], P[i + 1][1]), (s * w / 2, 0, z0)]
            m.poly(q[::-1] if s > 0 else q, 'hall', (0, 0, 0), 0, None, m.win)
            if i % 2 == 0:
                m.bar(q[0], q[2], 0.14, 0.14, 'metal', PALE)
        q = [(s * w / 2, P[i][0], P[i][1]) for i in range(0, N + 1, 3)]
        m.lowq(q[::-1] if s > 0 else q, 0.5)
    m.back(w, d)
    for c in (9.0, 27.0):  # sails of white cloth over the kerb
        m.bar((c, 6.5, 0), (c, 6.5, 10.6), 0.32, 0.32, 'metal', WHITE)
        k = 12
        for j in range(3):
            for i in range(k):
                def q(i, j):
                    e, r = i / k * math.tau, j / 3
                    sq = max(abs(math.cos(e)), abs(math.sin(e)))
                    return (c + math.cos(e) / sq * 8.6 * r + 0.0, 6.5 + math.sin(e) / sq * 5.6 * r, 9.8 - 4.0 * r ** 0.6)
                f = [q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), q(i, j)][::-1]
                f = f if j else [q(i + 1, 1), q(i, 1), q(i, 0)][::-1]
                f = [p for h, p in enumerate(f) if math.dist(p, f[h - 1]) > 1e-3]
                m.poly(f, 'plain', WHITE)
                m.poly(f[::-1], 'plain', hexc(0xe9e4d8))
        for e in range(4):
            q = [(c - 8.6, 0.9), (c + 8.6, 0.9), (c + 8.6, 12.1), (c - 8.6, 12.1)]
            A1, B1 = q[e], q[(e + 1) % 4]
            f = [(A1[0], A1[1], 5.8), (B1[0], B1[1], 5.8), (c, 6.5, 9.8)]
            m.lowq(f[::-1], 0.6)


@model
def dxb_hall(m):  # white stems that flare into pointed arches, three by four, over a hall of glass
    w, d, W = 60.0, 46.0, 15.0
    m.size = 1024
    H, spring = 19.0, 6.0
    gw, gd = w - 4, d - 23
    for f, L in ((lambda: m.at(-gw / 2, -gd / 2), gw), (lambda: m.at(gw / 2, gd / 2, 0, 180), gw), (lambda: m.at(gw / 2, -gd / 2, 0, 90), gd), (lambda: m.at(-gw / 2, gd / 2, 0, 270), gd)):
        f()
        m.box(0, L, -0.3, 0.2, 0, 0.5, 'stone', hexc(0xd8c4a0), 0, 'bd')
        m.glaze(L, 0.5, H - 0.6, 0, 0, 3.0, 3.0, 0, PALE, 0.08, 0.2, True)
        m.box(0, L, 0, 0.9, 5.0, 5.6, 'plain', WHITE, 0, 'b')
    m.at()
    nx, ny = 4, 3
    D = d / ny
    for i in range(nx):
        for j in range(ny):
            cx, cn = -w / 2 + W * (i + 0.5), d / 2 - D * (j + 0.5)
            # an umbrella: its height falls from the straight rim to the stem in the middle; between two of them the rims make an arch
            def f(s, t, cx=cx, cn=cn):
                x, y = (s - 0.5) * 2, (0.5 - t) * 2
                r = max(abs(x), abs(y))
                e = r ** 0.55
                return (cx + x * W / 2, cn + y * D / 2, spring + (H - spring) * e)
            m.sheet(lambda s, t, f=f: (f(s, t)[0], f(s, t)[1], H + 0.55), 2, 2, 'plain', WHITE, low=(1, 1), k=0.8)
            n = 10
            for a in range(n):
                for b in range(n):
                    q = [f(a / n, b / n), f((a + 1) / n, b / n), f((a + 1) / n, (b + 1) / n), f(a / n, (b + 1) / n)]
                    m.poly(q[::-1], 'plain', WHITE)
            if i in (0, nx - 1) or j in (0, ny - 1):
                m.cyl(cx, cn, 1.25, 0.55, 0, spring + 0.4, 'plain', WHITE, 0, 12, False)
                m.lowbox(cx - 0.8, cx + 0.8, -cn - 0.8, -cn + 0.8, 0, spring + 1, 0.6, False)
                for a in range(4):
                    c = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
                    p, q = c[a], c[(a + 1) % 4]
                    m.lowq([(cx + p[0] * W / 2, cn + p[1] * D / 2, H), (cx + p[0] * 0.8, cn + p[1] * 0.8, spring + 1), (cx + q[0] * 0.8, cn + q[1] * 0.8, spring + 1), (cx + q[0] * W / 2, cn + q[1] * D / 2, H)], 0.5)
    for u0, L, fr in ((0, w, lambda: m.at(-w / 2, -d / 2)), (0, w, lambda: m.back(w, d)), (0, d, lambda: m.left(w, d)), (0, d, lambda: m.right(w, d))):
        fr()
        m.box(0, L, -0.3, 0.12, H - 0.25, H + 0.75, 'plain', WHITE, 0, 'b')
        m.lowq([(0, 0.1, H - 0.25), (L, 0.1, H - 0.25), (L, 0.1, H + 0.75), (0, 0.1, H + 0.75)], 0.7)
    for fr in (lambda: m.at(-w / 2, -d / 2), lambda: m.back(w, d)):
        fr()
        m.text('مطار زهريوم الدولي', w / 2, H + 3.0, 1.9, 0, hexc(0x1d6f8a), most=32)
        m.text('ZAHRIUM INTERNATIONAL', w / 2, H + 1.1, 1.35, 0, hexc(0x1d6f8a), most=32)
        for i in range(7):
            m.bar((w / 2 - 15 + i * 5, -0.1, H + 0.7), (w / 2 - 15 + i * 5, -0.1, H + 4.9), 0.1, 0.1, 'metal', STEEL)


@model
def dxb_tower(m):
    m.size = 512
    H = 72.0
    m.ring(0, 0, 20, 11, 0, 10, 4.5, 'stone', hexc(0xd8c4a0), 0, low=0.7)
    m.ring(0, 0, 20, 10.1, 1.0, 9.9, 3.6, 'plain', DARK, 0)
    m.disc(0, 0, 20, 10, 4.5, 'plain', WHITE, low=0.6)
    P = [(0, 4.6), (0.2, 3.7), (0.55, 3.1), (0.85, 3.3), (1, 4.6)]
    for (a, r), (b, q) in zip(P, P[1:]):
        m.ring(0, 0, 20, r, 4.5 + (H - 4.5) * a, q, 4.5 + (H - 4.5) * b, 'plain', WHITE, 0, low=0.9, rows=4)
    m.at()
    n = 22  # a sail of steel and glass on one side of the shaft
    e = lambda t: 3.0 + 10.5 * math.sin(math.pi * min(1, 0.06 + t * 0.9)) ** 0.8
    z = lambda t: 4.5 + (H + 14 - 4.5) * t
    for s in (-1, 1):
        for i in range(n):
            a, b = i / n, (i + 1) / n
            q = [(2.0, s * 0.45, z(a)), (e(a), s * 0.12, z(a)), (e(b), s * 0.12, z(b)), (2.0, s * 0.45, z(b))]
            m.poly(q if s > 0 else q[::-1], 'hall' if i % 2 else 'metal', (0, 0, 0) if i % 2 else hexc(0xb9c6cc), 0, None, 40 if i % 2 else 0)
    for i in range(n):
        a, b = i / n, (i + 1) / n
        m.bar((e(a), 0, z(a)), (e(b), 0, z(b)), 0.6, 0.6, 'metal', WHITE)
    for a, b in ((0, 0.3), (0.3, 0.65), (0.65, 1)):
        q = [(2, 0.4, z(a)), (e(a), 0.2, z(a)), (e(b), 0.2, z(b)), (2, 0.4, z(b))]
        m.lowq(q, 0.7)
        m.lowq([(p[0], -p[1], p[2]) for p in q][::-1], 0.7)
    m.ring(0, 0, 20, 4.6, H, 8.0, H + 3, 'plain', WHITE, 0, low=0.8)
    m.ring(0, 0, 20, 7.8, H + 3, 7.8, H + 6, 'hall', (0, 0, 0), 0, 0.12, low=0.8)
    m.disc(0, 0, 20, 8.0, H + 6, 'plain', WHITE)
    m.disc(0, 0, 20, 8.0, H + 3, 'plain', WHITE)
    m.cab(0, 0, 20, 6.4, H + 7.2, 4.8, 1.6, 0, WHITE, WHITE, WHITE)


# ------------------------------------------------------------------ Brackhollow: one long wave of a roof, green glass, brick below; and the old brick tower
@model
def lon_bay(m):
    w, d = 36.0, 48.0
    m.tile, m.size = w, 1024
    top = lambda n: 7.5 + 13.5 * (1 - (n / 34.0) ** 2) ** 0.75
    STEELW, BR = hexc(0xeef0ee), 'brick'
    for back in (0, 1):
        m.back(w, d) if back else m.at(-w / 2, -d / 2)
        if back:
            doors_kerb(m, w, 5.0, BR, STOCK)
        else:
            ground_floor(m, w, 5.0, BR, STOCK, 0)
        m.box(0, w, 0, 0.35, 4.75, 5.1, 'stone', TRIM, 0, 'b')
        zt = top(d / 2 + 0.6) - 0.6
        m.glaze(w, 5.1, zt, 0, 0.0, 3.0, 1.7, 1.6, STEELW, 0.07, 0.2, False)
        for i in range(1, 6):
            z = 5.1 + (zt - 5.1) * i / 6
            m.box(0, w, 1.6 * i / 6 + 0.35, 1.6 * i / 6 + 0.95, z, z + 0.07, 'metal', hexc(0xb9c9c4), 0, 'lr')
        m.lowq([(0, 0.1, 0), (w, 0.1, 0), (w, 0.1, 5), (0, 0.1, 5)])
        m.lowq([(0, 0.2, 5), (w, 0.2, 5), (w, 1.7, zt + 0.4), (0, 1.7, zt + 0.4)])
        for i in range(2):  # hands of steel that carry the roof
            u = 9 + 18 * i
            m.box(u - 0.9, u + 0.9, 2.2, 4.0, 0, 1.2, 'concrete', CONC, 0, 'd')
            m.cyl(u, 3.1, 0.5, 0.45, 1.2, 5.6, 'metal', STEELW, 0, 10)
            for s in (-1, 1):
                m.bar((u, 3.1, 5.4), (u + s * 6.5, 3.9, top(d / 2 + 3.9) - 0.7), 0.42, 0.42, 'metal', STEELW)
                m.bar((u, 3.1, 5.4), (u + s * 2.4, -0.2 + 1.2, zt - 1.0), 0.3, 0.3, 'metal', STEELW)
            m.lowbox(u - 18 - 0.5, u - 18 + 0.5, -d / 2 - 3.6, -d / 2 - 2.6, 0, 6, 0.4, False) if not back else None
        for u, s in ((0, -1), (w, 1)):  # the cheek below the overhang
            q = [(u, 0, 5.1), (u, -0.1, zt), (u, 1.8, zt)]
            m.poly(q if s > 0 else q[::-1], 'metal', STEELW)
    m.at()
    R = 29.2
    f = lambda s, t: (w * (s - 0.5), R * (1 - 2 * t), top(R * (1 - 2 * t)))
    m.sheet(f, 6, 26, 'metal', hexc(0xc9cdcc), 0.5, STEELW, low=(1, 10))
    for k in range(6):
        u = w * ((k + 0.5) / 6 - 0.5)
        for i in range(20):
            a, b = R * (1 - i / 10), R * (1 - (i + 1) / 10)
            m.bar((u, a, top(a) + 0.12), (u, b, top(b) + 0.12), 0.4, 0.3, 'metal', hexc(0xb4b9b8), 'nse')
        for n in (-9.0, 0.0, 9.0):  # rooflights
            z = top(n) + 0.25
            m.box(u + 1.4, u + 4.4, n - 1.2, n + 1.2, z - 0.7, z + 0.25, 'metal', WHITE, 0, 'd')
            m.win += 1
            m.poly([(u + 1.6, n + 1.0, z + 0.27), (u + 4.2, n + 1.0, z + 0.27), (u + 4.2, n - 1.0, z + 0.27), (u + 1.6, n - 1.0, z + 0.27)], 'hall', (0, 0, 0), 0, None, m.win)
    for s, fr in ((-1, m.left), (1, m.right)):
        fr(w, d).wall(d, 0, 5.0, [], BR, STOCK, 0)
        m.at()
        n = 16
        m.win += 1
        for i in range(n):
            a, b = d / 2 * (1 - 2 * i / n), d / 2 * (1 - 2 * (i + 1) / n)
            q = [(s * (w / 2 - 0.02), a, 5), (s * (w / 2 - 0.02), b, 5), (s * (w / 2 - 0.02), b, top(b) - 0.4), (s * (w / 2 - 0.02), a, top(a) - 0.4)]
            m.poly(q if s > 0 else q[::-1], 'hall', (0, 0, 0), 0, None, m.win)
            m.bar((s * w / 2, a, 5), (s * w / 2, a, top(a) - 0.4), 0.16, 0.2, 'metal', STEELW)
        for z in (8, 11, 14, 17):
            e = min(d / 2, 34 * math.sqrt(max(0, 1 - ((z + 0.4 - 7.5) / 13.5) ** (1 / 0.75))))
            m.bar((s * w / 2, e, z), (s * w / 2, -e, z), 0.14, 0.14, 'metal', STEELW)
        q = [(s * w / 2, n, z) for n, z in ((d / 2, 0), (-d / 2, 0), (-d / 2, top(d / 2)), (-d / 4, top(d / 4)), (0, top(0)), (d / 4, top(d / 4)), (d / 2, top(d / 2)))]
        m.lowq(q if s > 0 else q[::-1], 0.7)


@model
def lon_old(m):  # the first terminal of 1950: brick, bands of white stone, a stair hall of glass, the name on the roof
    w, d, z = 46.0, 16.0, 11.4
    m.size = 512
    for k in (0, 1):
        m.back(w, d) if k else m.at(-w / 2, -d / 2)
        ops = []
        for f in range(3):
            ops += m.row(0, 17, 6, 1.7, 1.0 + f * 3.6, 1.9, trim=1, frame=WHITE, cols=3, rows=(0.5,)) + m.row(29, 17, 6, 1.7, 1.0 + f * 3.6, 1.9, trim=1, frame=WHITE, cols=3, rows=(0.5,))
        m.wall(17, 0, z, [o for o in ops if o['u'] < 17], 'brick', BRICK, 0)
        m.wall(17, 0, z, [o for o in ops if o['u'] > 17], 'brick', BRICK, 0, u0=29)
        for f in range(3):
            for u in (0.4, 29.4):
                for y in (0.72, 2.95):
                    m.box(u, u + 16.2, 0, 0.12, f * 3.6 + y, f * 3.6 + y + 0.2, 'stone', TRIM, 0, 'b')
        m.box(17, 18.2, -0.5, 1.2, 0, z + 2.2, 'stone', TRIM, 0, 'd')
        m.box(27.8, 29, -0.5, 1.2, 0, z + 2.2, 'stone', TRIM, 0, 'd')
        m.glaze(9.6, 3.2, z + 1.6, 18.2, 0.5, 1.6, 1.7, 0, WHITE, 0.07, 0.16, False)
        m.box(18.2, 27.8, 0.3, 0.9, z + 1.6, z + 2.2, 'stone', TRIM, 0, 'd')
        m.box(18.2, 27.8, -0.4, 0.4, z, z + 1.8, 'brick', BRICK, 0, 'dflr')
        m.glaze(9.6, 0.1, 2.7, 18.2, 0.1, 1.6, 2.6, 0, WHITE, 0.07, 0.16, False)
        m.box(16.6, 29.4, 0, 3.6, 2.7, 3.2, 'stone', TRIM, 0, 'b')
        for u in (17.4, 28.6):
            m.cyl(u, 3.0, 0.2, 0.2, 0, 2.7, 'stone', TRIM, 0, 10, False)
        m.text('BRACKHOLLOW', w / 2, z + 3.0, 1.7, 0.3, hexc(0xf4efe0), most=17)
        for i in range(9):
            m.bar((w / 2 - 8 + i * 2, 0.2, z + 1.9), (w / 2 - 8 + i * 2, 0.2, z + 4.6), 0.07, 0.07, 'metal', IRON)
    for f in (m.left, m.right):
        f(w, d).wall(d, 0, z, sum([m.row(0, d, 3, 1.5, 1.0 + 3.6 * i, 1.9, trim=1, frame=WHITE) for i in range(3)], []), 'brick', BRICK, 0)
    m.flat(-w / 2, w / 2, -d / 2, d / 2, z, 0.8, paint=0)
    m.plant(-20, 20, -6, 6, z, 5)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + 0.8, 1, False)
    m.lowbox(-6, 6, -d / 2 - 0.9, d / 2 + 0.9, 0, z + 2.2, 0.8)


@model
def lon_tower(m):  # eight storeys of brick with a band of windows that hangs out below the roof
    w, d, z = 15.0, 13.0, 29.0
    m.size = 512
    for k, L in ((0, w), (1, d), (2, w), (3, d)):
        fr = lambda: m.at(*[(-w / 2, -d / 2, 0, 0), (w / 2, -d / 2, 0, 90), (w / 2, d / 2, 0, 180), (-w / 2, d / 2, 0, 270)][k])
        fr()
        ops = [dict(u=L / 2 - 1.1, z=0, w=2.2, h=2.7, cols=2, sill=0, frame=WHITE)] if k == 0 else []
        for f in range(8):
            if f == 0 and k == 0:
                continue
            ops += m.row(0.8, L - 1.6, 4, 1.7 if f != 5 else 2.4, 1.0 + f * 3.4, 1.6, trim=1, frame=WHITE, cols=2, rows=())
        m.wall(L, 0, z, ops, 'brick', BRICK, 0)
        m.box(0, L, 0, 0.14, 17.6, 17.85, 'stone', TRIM, 0, 'b')
        m.box(0, L, 0, 0.14, 19.8, 20.05, 'stone', TRIM, 0, 'b')
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)
    m.at()
    m.box(-w / 2 - 1.6, w / 2 + 1.6, -d / 2 - 1.6, d / 2 + 1.6, z - 0.4, z, 'stone', TRIM, 0, '')
    for k, L in ((0, w), (1, d), (2, w), (3, d)):
        m.at(*[(-w / 2 - 1.2, -d / 2 - 1.2, 0, 0), (w / 2 + 1.2, -d / 2 - 1.2, 0, 90), (w / 2 + 1.2, d / 2 + 1.2, 0, 180), (-w / 2 - 1.2, d / 2 + 1.2, 0, 270)][k])
        m.wall(L + 2.4, z, z + 0.9, [], 'plain', WHITE, 0)
        m.glaze(L + 2.4, z + 0.9, z + 3.6, 0, 0, 1.6, 2.7, 0, WHITE, 0.08, 0.14, False)
    m.at()
    m.box(-w / 2 - 1.7, w / 2 + 1.7, -d / 2 - 1.7, d / 2 + 1.7, z + 3.6, z + 4.2, 'plain', WHITE, 0, '')
    m.lowbox(-w / 2 - 1.2, w / 2 + 1.2, -d / 2 - 1.2, d / 2 + 1.2, z, z + 4.2, 0.9)
    m.cab(-1.5, 0, 8, 4.4, z + 5.35, 3.2, 0.9, math.pi / 8, WHITE)
    x = 5.2
    for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        m.bar((x + a * 1.1, 3 + b * 1.1, z + 4.2), (x + a * 0.9, 3 + b * 0.9, z + 12.5), 0.16, 0.16, 'metal', IRON)
    m.box(x - 1.8, x + 1.8, 1.2, 4.8, z + 12.5, z + 12.7, 'metal', STEEL, 0, '')
    for j in range(5):  # radome
        r = lambda t: 2.0 * math.sin(math.pi * t)
        h = lambda t: z + 14.6 - 2.0 * math.cos(math.pi * t)
        m.ring(x, 3, 14, r(j / 5 + 1e-3), h(j / 5), r((j + 1) / 5 - 1e-3), h((j + 1) / 5), 'plain', WHITE, 0, low=0.5 if 0 < j < 4 else 0)


# ------------------------------------------------------------------ Capital Intl: a bird of white concrete between long halls of glass; the flared tower
@model
def nyc_hall(m):
    w, d = 72.0, 44.0
    m.size = 1024
    CR = hexc(0xefebe1)
    for k in (0, 1):
        m.back(w, d - 6) if k else m.at(-w / 2, -(d - 6) / 2)
        if k:
            doors_kerb(m, w, 4.4, 'concrete', CR)
        else:
            m.wall(w, 0, 4.4, m.row(0, w, 16, 3.4, 0.9, 2.4, cols=3, rows=(), sill=0, frame=DARK), 'concrete', CR, 0)
        m.box(0, w, 0, 0.8, 4.4, 5.0, 'plain', CR, 0, 'b')
        m.lowq([(0, 0.1, 0), (w, 0.1, 0), (w, 0.8, 5), (0, 0.8, 5)])
    for f in (m.left, m.right):
        f(w, d - 6).wall(d - 6, 0, 5, [], 'concrete', CR, 0)
        m.lowq([(0, 0, 0), (d - 6, 0, 0), (d - 6, 0, 5), (0, 0, 5)], 0.5)
    m.at()
    m.sheet(lambda s, t: (w * (s - 0.5), (0.5 - t) * (d - 6), 5.0), 12, 6, 'felt', hexc(0xb0ada4), low=(1, 1))

    def wing(s, t, sg):
        e = 2 * t - 1
        dd = 7.5 + 13.5 * s
        ridge = 14.0 + 7.5 * s ** 1.4
        return (sg * (1.6 + 26.0 * s + 6.5 * s * (1 - e * e)), -e * dd, 6.6 + (ridge - 6.6) * (1 - abs(e) ** 2.3))

    def beak(s, t, sg):  # t runs outwards here, s across
        e = 2 * s - 1
        dd = 4.0 + 10.5 * t
        ridge = 14.0 - 1.2 * t + 2.6 * t * t
        return (e * dd * 1.05, sg * (1.8 + 19.0 * t + 5.0 * t * (1 - e * e)), 6.6 + (ridge - 6.6) * (1 - abs(e) ** 2.1))
    for sg in (1, -1):
        f = (lambda s, t: wing(s, t, 1)) if sg > 0 else (lambda s, t: wing(1 - s, t, -1))
        m.sheet(f, 9, 14, 'concrete', CR, 0.55, CR, low=(3, 6))
        g = (lambda s, t: beak(s, 1 - t, 1)) if sg > 0 else (lambda s, t: beak(s, t, -1))
        m.sheet(g, 12, 8, 'concrete', CR, 0.55, CR, low=(6, 3))
        n = 16  # the glass below the outer edges, leaning in towards its foot
        for wh in (0, 1):
            m.win += 1
            for i in range(n):
                P = [wing(1, k / n, sg) if wh == 0 else beak(k / n, 1, sg) for k in (i, i + 1)]
                a, b = [(p[0] * (0.95 if wh == 0 else 0.98), p[1] * (0.98 if wh == 0 else 0.95), p[2] - 0.4) for p in P]
                fo = lambda p: (p[0] * (0.9 if wh == 0 else 1), p[1] * (1 if wh == 0 else 0.88), 5.0)
                q = [fo(a), fo(b), b, a]
                q = q if sg > 0 else q[::-1]
                m.poly(q, 'hall', (0, 0, 0), 0, None, m.win)
                m.bar(fo(a), a, 0.14, 0.24, 'metal', hexc(0x5a564c))
                if i % 4 == 0:
                    c = [wing(1, k / n, sg) if wh == 0 else beak(k / n, 1, sg) for k in (i, i + 4)]
                    c = [(p[0] * (0.95 if wh == 0 else 0.98), p[1] * (0.98 if wh == 0 else 0.95), p[2] - 0.4) for p in c]
                    q = [fo(c[0]), fo(c[1]), c[1], c[0]]
                    m.lowq(q if sg > 0 else q[::-1], 0.8)
            for z in (8, 11, 14):
                for i in range(n):
                    P = [wing(1, k / n, sg) if wh == 0 else beak(k / n, 1, sg) for k in (i, i + 1)]
                    if min(P[0][2], P[1][2]) > z + 0.5:
                        o = [(p[0] * (0.92 if wh == 0 else 0.98), p[1] * (0.98 if wh == 0 else 0.915), z) for p in P]
                        m.bar(o[0], o[1], 0.12, 0.2, 'metal', hexc(0x5a564c))
        for sh, up in ((lambda k, e: wing(k, e, sg), 0), (lambda k, e: beak(e, k, sg), 0)):  # skirts below the low edges
            for e in (0, 1):
                for i in range(6):
                    a, b = sh(i / 6, e), sh((i + 1) / 6, e)
                    q = [(a[0], a[1], 5.0), (b[0], b[1], 5.0), (b[0], b[1], b[2] - 0.1), (a[0], a[1], a[2] - 0.1)]
                    m.poly(q, 'concrete', CR)
                    m.poly(q[::-1], 'concrete', CR)
        for sx in (-1, 1):  # the four feet, each a Y grown out of the ground
            x, n1 = sx * 15.5, sg * 17.0
            m.cyl(x, n1, 2.6, 1.3, 0, 3.4, 'concrete', CR, 0, 14, False)
            m.cyl(x, n1, 1.3, 1.6, 3.4, 5.6, 'concrete', CR, 0, 14, False)
            m.bar((x, n1, 5.0), (sx * 20.5, sg * 17.4, 6.3), 1.5, 1.3, 'concrete', CR)
            m.bar((x, n1, 5.0), (sx * 12.6, sg * 17.0, 6.3), 1.5, 1.3, 'concrete', CR)
            m.bar((x, n1, 5.0), (sx * 8.8, sg * 10.3, 6.3), 1.6, 1.3, 'concrete', CR)
            m.lowbox(x - 1.6, x + 1.6, -n1 - 1.6, -n1 + 1.6, 0, 7, 0.5, False)
    m.back(w, d - 6)
    m.text('CAPITAL INTERNATIONAL', w / 2, 5.25, 1.1, 0.85, hexc(0xb03a2c), most=26)
    m.at(-w / 2, -(d - 6) / 2)
    m.text('CAPITAL', 9, 5.25, 1.3, 0.85, hexc(0xb03a2c))
    m.text('INTL', w - 9, 5.25, 1.3, 0.85, hexc(0xb03a2c))


@model
def nyc_bay(m):
    w, d = 36.0, 38.0
    m.tile, m.size = w, 1024
    top = lambda n: 11.2 + 5.6 * math.cos(max(-1, min(1, n / 25.0)) * math.pi / 2)
    PAN = hexc(0xc7ccce)
    for back in (0, 1):
        m.back(w, d) if back else m.at(-w / 2, -d / 2)
        doors_kerb(m, w, 4.6, 'concrete', CONC) if back else ground_floor(m, w, 4.6, 'concrete', hexc(0xb7b5ae), 0)
        m.wall(w, 4.6, 5.8, [], 'metal', PAN, 0)
        zt = top(d / 2) - 0.5
        m.glaze(w, 5.8, zt, 0, -0.15, 3.0, 2.2, 0, hexc(0x9fb2b4), 0.08, 0.22, False)
        m.box(0, w, 0, 0.7, zt - 2.0, zt - 1.85, 'metal', PAN, 0, 'b')
        for i in range(4):
            u = 4.5 + 9 * i
            m.bar((u, 0.35, 0), (u, 0.35, zt), 0.5, 0.6, 'metal', PALE)
            m.bar((u, 0.35, zt - 2.2), (u, 4.2, top(d / 2 + 4) - 0.6), 0.26, 0.3, 'metal', PALE)
        m.lowq([(0, 0.15, 0), (w, 0.15, 0), (w, 0.15, zt + 0.4), (0, 0.15, zt + 0.4)])
        if not back:  # gate numbers, black on yellow
            m.box(26.0, 28.4, 0.6, 0.9, 8.6, 11.0, 'plain', DARK, 0, 'b')
            m.poly([(26.1, 0.92, 8.7), (28.3, 0.92, 8.7), (28.3, 0.92, 10.9), (26.1, 0.92, 10.9)], 'sign', YEL)
            m.text('20', 27.2, 9.15, 1.3, 0.95, DARK, 'plain')
        else:
            canopy_kerb(m, w, 5.2, 8, PALE, PALE, 4)
    m.at()
    R = 24.0
    m.sheet(lambda s, t: (w * (s - 0.5), R * (1 - 2 * t), top(R * (1 - 2 * t))), 6, 18, 'metal', hexc(0xb7c0c2), 0.4, PALE, low=(1, 8))
    for i in range(13):  # standing seams
        u = w * (i / 12 - 0.5)
        for j in range(12):
            a, b = R * (1 - j / 6), R * (1 - (j + 1) / 6)
            m.bar((u, a, top(a) + 0.06), (u, b, top(b) + 0.06), 0.12, 0.16, 'metal', hexc(0xa4adb0), 'nse')
    for i in range(3):
        x = -12 + 12 * i
        m.box(x - 3.5, x + 3.5, -1.6, 1.6, top(0) - 0.4, top(0) + 1.0, 'metal', PALE, 0, 'd')
        m.win += 1
        m.poly([(x - 3.3, 1.4, top(0) + 1.03), (x + 3.3, 1.4, top(0) + 1.03), (x + 3.3, -1.4, top(0) + 1.03), (x - 3.3, -1.4, top(0) + 1.03)], 'hall', (0, 0, 0), 0, None, m.win)
        m.lowbox(x - 3.5, x + 3.5, -1.6, 1.6, top(0) - 0.5, top(0) + 1.03, 0.6)
    for s, fr in ((-1, m.left), (1, m.right)):
        fr(w, d).wall(d, 0, 5.8, [], 'metal', PAN, 0)
        m.at()
        m.win += 1
        n = 12
        for i in range(n):
            a, b = d / 2 * (1 - 2 * i / n), d / 2 * (1 - 2 * (i + 1) / n)
            q = [(s * w / 2, a, 5.8), (s * w / 2, b, 5.8), (s * w / 2, b, top(b) - 0.3), (s * w / 2, a, top(a) - 0.3)]
            m.poly(q if s > 0 else q[::-1], 'hall', (0, 0, 0), 0, None, m.win)
            m.bar((s * w / 2, a, 5.8), (s * w / 2, a, top(a) - 0.3), 0.18, 0.2, 'metal', PALE)
        q = [(s * w / 2, n, z) for n, z in ((d / 2, 0), (-d / 2, 0), (-d / 2, top(d / 2)), (0, top(0)), (d / 2, top(d / 2)))]
        m.lowq(q if s > 0 else q[::-1], 0.6)


@model
def nyc_tower(m):  # a tall flat shaft that swells into two decks, after the tower of Kennedy airport
    m.size = 512
    H, CR = 62.0, hexc(0xc9c4b8)
    m.at()
    for a, b, h in ((9, 7, 9), ):
        for k, L in ((0, 18), (1, 14), (2, 18), (3, 14)):
            m.at(*[(-9, -7, 0, 0), (9, -7, 0, 90), (9, 7, 0, 180), (-9, 7, 0, 270)][k]).wall(L, 0, h, m.row(0, L, 5, 1.8, 1.0, 1.8, cols=2, rows=(), frame=DARK) + m.row(0, L, 5, 1.8, 5.2, 1.8, cols=2, rows=(), frame=DARK), 'concrete', CR, 0)
    m.flat(-9, 9, -7, 7, 9, 0.8, paint=0)
    m.lowbox(-9, 9, -7, 7, 0, 9.8, 1, False)
    S = [(9, 4.6, 3.4), (H * 0.7, 4.2, 3.0), (H, 4.4, 3.2), (H + 4, 8.0, 6.4)]
    for (z0, a0, b0), (z1, a1, b1) in zip(S, S[1:]):  # rounded ends
        def P(i, a, b, z, k=20):
            e = i / k * math.tau
            c, s = math.cos(e), math.sin(e)
            return (math.copysign(abs(c) ** 0.6, c) * a, math.copysign(abs(s) ** 0.6, s) * b, z)
        rows = max(1, round((z1 - z0) / 5))
        for j in range(rows):
            f = lambda t: (a0 + (a1 - a0) * t, b0 + (b1 - b0) * t, z0 + (z1 - z0) * t)
            p, q = f(j / rows), f((j + 1) / rows)
            for i in range(20):
                m.poly([P(i + 1, *p), P(i, *p), P(i, *q), P(i + 1, *q)], 'concrete', CR)
        for i in range(0, 20, 2):
            m.lowq([P(i + 2, a0, b0, z0), P(i, a0, b0, z0), P(i, a1, b1, z1), P(i + 2, a1, b1, z1)], 0.9)
    for s in (-1, 1):  # the dark groove of the lift shaft
        m.box(-0.7, 0.7, min(s * 3.0, s * 3.55), max(s * 3.0, s * 3.55), 10, H - 2, 'plain', hexc(0x55575a), 0, 'td')
    m.ring(0, 0, 16, 8.2, H + 4, 8.2, H + 5, 'plain', CR, 0, low=0.7)
    m.disc(0, 0, 16, 8.2, H + 5, 'plain', CR)
    m.ring(0, 0, 16, 7.8, H + 5, 8.4, H + 8, 'hall', (0, 0, 0), 0, 0.14, low=0.9)
    m.ring(0, 0, 16, 9.0, H + 8, 9.0, H + 9, 'plain', CR, 0, low=0.7)
    m.disc(0, 0, 16, 9.0, H + 9, 'felt', FELT, low=0.6)
    m.disc(0, 0, 16, 9.0, H + 8, 'plain', CR, 0, False)
    m.ring(0, 0, 16, 5.0, H + 9, 5.6, H + 11.5, 'concrete', CR, 0, low=0.7)
    m.cab(0, 0, 16, 6.0, H + 12.4, 4.4, 1.5, 0, hexc(0x4a5054), CONC, CR)


# ------------------------------------------------------------------ Dunmarrow: an air base in New England: brick, arched hangars, shelters, a water tower
@model
def bar_hangar(m):
    w, d, z, H = 58.0, 48.0, 10.5, 16.8
    m.size = 512
    top = lambda x: z + (H - z) * math.cos(x / (w / 2) * math.pi / 2 * 0.96) ** 0.85
    PAN = hexc(0xd9d6cc)
    m.at(-w / 2, -d / 2)
    m.wall(4, 0, z, [], 'brick', BRICK, 0)
    m.wall(4, 0, z, [], 'brick', BRICK, 0, u0=w - 4)
    n = 8
    for i in range(n):  # sliding leaves, two of them pushed back
        u = 4 + (w - 8) * i / n
        if i in (3, ):
            continue
        k = -0.5 if i % 2 else -0.15
        m.wall((w - 8) / n, 0, 9.4, m.row(u, (w - 8) / n, 3, 1.5, 6.4, 1.7, cols=2, rows=(0.5,), sill=0, frame=DARK, deep=0.08), 'metal', hexc(0xb3b7ae), 0, u0=u, n=k)
        m.box(u, u + (w - 8) / n, k - 0.2, k, 0, 9.4, 'metal', hexc(0x9fa39a), 0, 'fbdt')
        for x in range(4):
            m.box(u + 0.2 + x * 1.9, u + 0.32 + x * 1.9, k, k + 0.09, 0, 6.2, 'metal', hexc(0x9fa39a), 0, 'bdt')
    u = 4 + (w - 8) * 3 / n
    m.poly([(u, -9, 0.05), (u + 6.3, -9, 0.05), (u + 6.3, -9, 9.4), (u, -9, 9.4)], 'plain', hexc(0x1b1c1c))
    m.poly([(u, -0.6, 0.04), (u + 6.3, -0.6, 0.04), (u + 6.3, -9, 0.04), (u, -9, 0.04)], 'plain', hexc(0x3f3f3c))
    m.poly([(u, -9, 9.3), (u + 6.3, -9, 9.3), (u + 6.3, -0.6, 9.3), (u, -0.6, 9.3)], 'plain', hexc(0x2b2c2c))
    for x, s in ((u, 1), (u + 6.25, -1)):
        q = [(x, -0.6, 0), (x, -9, 0), (x, -9, 9.4), (x, -0.6, 9.4)]
        m.poly(q if s > 0 else q[::-1], 'metal', hexc(0x4a4c4a))
    m.box(4, w - 4, -0.7, 0.25, 9.4, z, 'metal', hexc(0x8e938c), 0, 'b')
    N = 24
    for s in (0, 1):
        m.at() if s == 0 else m.at(0, 0, 0, 180)
        for i in range(N):
            a, b = w * (i / N - 0.5), w * ((i + 1) / N - 0.5)
            m.poly([(a, d / 2, z), (b, d / 2, z), (b, d / 2, top(b)), (a, d / 2, top(a))], 'metal' if s == 0 else 'brick', PAN if s == 0 else BRICK)
    m.at(-w / 2, -d / 2)
    m.text('DUNMARROW', w / 2, 13.3, 1.7, 0.1, hexc(0x23272b), 'plain')
    m.text('AIR BASE', w / 2, 11.1, 1.7, 0.1, hexc(0x23272b), 'plain')
    m.back(w, d).wall(w, 0, z, m.row(0, w, 9, 3.0, 4.0, 4.5, cols=4, rows=(0.25, 0.5, 0.75), frame=DARK), 'brick', BRICK, 0)
    for f in (m.left, m.right):
        f(w, d).wall(d, 0, z, m.row(0, d, 8, 3.2, 4.0, 4.5, cols=4, rows=(0.25, 0.5, 0.75), frame=DARK), 'brick', BRICK, 0)
        for i in range(9):
            m.box(max(0, d / 8 * i - 0.45), min(d, d / 8 * i + 0.45), 0, 0.35, 0, z - 0.5, 'brick', BRICK, 0, 'bd')
        m.box(0, d, 0, 0.4, z - 0.5, z, 'stone', TRIM, 0, 'b')
    m.at()
    f = lambda s, t: ((w + 1) * (s - 0.5), (d + 1) * (0.5 - t), top(min(w / 2, max(-w / 2, (w + 1) * (s - 0.5)))) + 0.3)
    m.sheet(f, 20, 6, 'metal', hexc(0x7e8784), 0.35, low=(8, 1))
    for i in range(3):
        for j in range(3):
            x, y = -12 + 12 * i, -15 + 15 * j
            m.cyl(x, y, 0.9, 0.9, top(x) + 0.2, top(x) + 1.5, 'metal', STEEL, 0, 10)
    q = [(-w / 2, d / 2 + 0.05, 0), (w / 2, d / 2 + 0.05, 0), (w / 2, d / 2 + 0.05, z)] + [(w * (0.5 - i / 8), d / 2 + 0.05, top(w * (0.5 - i / 8))) for i in range(1, 8)] + [(-w / 2, d / 2 + 0.05, z)]
    m.lowq(q)
    m.at(0, 0, 0, 180).lowq(q)
    m.at()
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False, 'lr')


@model
def bar_shelter(m):  # a hardened shelter: a vault of concrete under earth-brown paint, ribbed steel doors
    w, d, H = 24.0, 36.0, 9.6
    m.size = 256
    COL = hexc(0x6e6b57)
    N = 18
    P = [(math.cos(math.pi * i / N) * w / 2, H * math.sin(math.pi * i / N) ** 0.75) for i in range(N + 1)]
    m.at()
    for j in range(9):
        a, b = d / 2 - j * 4, d / 2 - (j + 1) * 4
        for i in range(N):
            m.poly([(P[i + 1][0], a, P[i + 1][1]), (P[i][0], a, P[i][1]), (P[i][0], b, P[i][1]), (P[i + 1][0], b, P[i + 1][1])], 'concrete', COL)
        if j:
            for i in range(N):
                m.bar((P[i][0], a, P[i][1]), (P[i + 1][0], a, P[i + 1][1]), 0.3, 0.3, 'concrete', hexc(0x5f5d4c), 'nsew')
    for i in range(0, N, 3):
        m.lowq([(P[i + 3][0], d / 2, P[i + 3][1]), (P[i][0], d / 2, P[i][1]), (P[i][0], -d / 2, P[i][1]), (P[i + 3][0], -d / 2, P[i + 3][1])])
    for s in (1, -1):
        q = [(x * 0.985, d / 2 - 0.3 if s > 0 else -d / 2, z * 0.985) for x, z in P]
        m.poly(q if s > 0 else q[::-1], 'metal', hexc(0x565f55))
        q = [(x, s * d / 2, z) for x, z in P[::3]]
        m.lowq(q if s > 0 else q[::-1])
    for i in range(-5, 6):
        x = i * 1.95
        z = H * (1 - (x / (w / 2)) ** 2) ** 0.375
        m.bar((x, d / 2 - 0.1, 0), (x, d / 2 - 0.1, z * 0.97), 0.3, 0.4, 'metal', hexc(0x727a68))
    for z in (2.4, 5.2, 7.6):
        x = w / 2 * math.sqrt(1 - (z / H) ** (1 / 0.375))
        m.bar((-x, d / 2 - 0.15, z), (x, d / 2 - 0.15, z), 0.26, 0.3, 'metal', hexc(0x727a68))
    m.box(-4.5, 4.5, -d / 2 - 5, -d / 2, 0, 5, 'concrete', COL, 0, 'd')
    m.lowbox(-4.5, 4.5, d / 2, d / 2 + 5, 0, 5)


@model
def bar_ops(m):  # base operations: red brick, white trim, the tower at its end
    w, d, z = 44.0, 15.0, 8.2
    m.size = 512
    for k in (0, 1):
        m.back(w, d) if k else m.at(-w / 2, -d / 2)
        ops = [dict(u=w / 2 - 1.3, z=0.2, w=2.6, h=2.9, cols=2, sill=0, trim=1, frame=WHITE)] + [o for o in m.row(0, w, 13, 1.35, 1.0, 1.9, trim=1, frame=WHITE, rows=(0.5,)) if abs(o['u'] + 0.7 - w / 2) > 2.4] + m.row(0, w, 13, 1.35, 4.7, 1.8, trim=1, frame=WHITE, rows=(0.5,))
        m.wall(w, 0, z, ops, 'brick', BRICK, 0)
        m.plinth(w, 0.6, col=CONC, gaps=[(w / 2 - 1.5, w / 2 + 1.5)])
        m.cornice(w, z - 0.5, 0.4, 0.5, col=WHITE)
        for i in (-3, -1.6, 1.6, 3):
            m.cyl(w / 2 + i, 2.4, 0.22, 0.18, 0.2, 3.8, 'plaster', WHITE, 0, 10, False)
        m.box(w / 2 - 3.6, w / 2 + 3.6, 0, 3.0, 0, 0.2, 'stone', STONE, 0, 'bd')
        m.box(w / 2 - 3.6, w / 2 + 3.6, 0, 2.9, 3.8, 4.4, 'plaster', WHITE, 0, 'b')
        m.text('BASE OPERATIONS', w / 2, 3.93, 0.34, 2.93, DARK, 'plain', 6)
    for f in (m.left, m.right):
        f(w, d).wall(d, 0, z, m.row(0, d, 4, 1.35, 1.0, 1.9, trim=1, frame=WHITE) + m.row(0, d, 4, 1.35, 4.7, 1.8, trim=1, frame=WHITE), 'brick', BRICK, 0)
    m.gable(-w / 2, w / 2, -d / 2, d / 2, z, 4.0, 0.5, 'felt', hexc(0x4c4f52), (BRICK, 0))
    for x in (-14, 14):
        m.chimney(x, 1.8, z + 2.0, z + 6.2, 1.5)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def bar_tower(m):  # brick shaft, white band, eight-sided cab
    m.size = 256
    s, H = 3.9, 24.0
    for k in range(4):
        m.at(*[(-s, -s, 0, 0), (s, -s, 0, 90), (s, s, 0, 180), (-s, s, 0, 270)][k])
        m.wall(2 * s, 0, H, [dict(u=s - 0.6, z=1.0 + 3.6 * f, w=1.2, h=1.6, trim=1, frame=WHITE) for f in range(1, 6)] + ([dict(u=s - 0.6, z=0, w=1.2, h=2.3, kind='door')] if k == 0 else []), 'brick', BRICK, 0)
        m.box(0, 2 * s, 0, 0.18, H - 1.2, H, 'stone', TRIM, 0, 'b')
    m.lowbox(-s, s, -s, s, 0, H)
    m.at()
    m.box(-s - 0.3, s + 0.3, -s - 0.3, s + 0.3, H, H + 0.25, 'stone', TRIM, 0, '')
    m.cab(0, 0, 8, 4.9, H + 1.0, 4.0, 1.2, math.pi / 8, WHITE, CONC, WHITE)


@model
def bar_water(m):  # the water tower, red and white squares
    m.size = 256
    H = 26.0
    m.at()
    for i in range(6):
        a = i / 6 * math.tau
        p, q = (math.cos(a) * 6.2, math.sin(a) * 6.2, 0), (math.cos(a) * 5.0, math.sin(a) * 5.0, H + 1.5)
        m.bar(p, q, 0.45, 0.45, 'metal', PALE)
        b = (i + 1) / 6 * math.tau
        for z0, z1 in ((0, 8.8), (8.8, 17.6), (17.6, 26.0)):
            r = lambda z: 6.2 - 1.2 * z / H
            m.bar((math.cos(a) * r(z0), math.sin(a) * r(z0), z0), (math.cos(b) * r(z1), math.sin(b) * r(z1), z1), 0.09, 0.09, 'metal', PALE)
            m.bar((math.cos(a) * r(z1), math.sin(a) * r(z1), z1), (math.cos(b) * r(z1), math.sin(b) * r(z1), z1), 0.2, 0.2, 'metal', PALE)
        m.lowbox(p[0] - 0.25, p[0] + 0.25, -p[1] - 0.25, -p[1] + 0.25, 0, H, 0.3, False)
    m.cyl(0, 0, 0.7, 0.7, 0, H, 'metal', PALE, 0, 8, False)
    P = [(0.7, H - 1.5), (4.2, H), (5.6, H + 2)]
    for (a, b), (c, e) in zip(P, P[1:]):
        m.ring(0, 0, 16, a, b, c, e, 'metal', PALE, 0, low=0.6)
    for j in range(3):
        for i in range(16):
            a, b = i / 16 * math.tau, (i + 1) / 16 * math.tau
            z0, z1 = H + 2 + j * 2.2, H + 4.2 + j * 2.2
            m.poly([(math.cos(b) * 5.6, math.sin(b) * 5.6, z0), (math.cos(a) * 5.6, math.sin(a) * 5.6, z0), (math.cos(a) * 5.6, math.sin(a) * 5.6, z1), (math.cos(b) * 5.6, math.sin(b) * 5.6, z1)], 'metal', RED if (i // 2 + j) % 2 else WHITE)
    for i in range(0, 16, 2):
        a, b = i / 16 * math.tau, (i + 2) / 16 * math.tau
        m.lowq([(math.cos(b) * 5.6, math.sin(b) * 5.6, H + 2), (math.cos(a) * 5.6, math.sin(a) * 5.6, H + 2), (math.cos(a) * 5.6, math.sin(a) * 5.6, H + 8.6), (math.cos(b) * 5.6, math.sin(b) * 5.6, H + 8.6)])
    m.ring(0, 0, 16, 5.8, H + 8.6, 0.0, H + 11.4, 'metal', RED, 0, low=0.8)


@model
def bar_block(m):  # barracks
    w, d, z = 34.0, 12.0, 9.8
    m.size = 256
    for k in (0, 1):
        m.back(w, d) if k else m.at(-w / 2, -d / 2)
        m.wall(w, 0, z, sum([m.row(0, w, 10, 1.25, 1.0 + 3.2 * f, 1.7, trim=1, frame=WHITE, rows=(0.5,)) for f in range(3)], []), 'brick', BRICK, 0)
        m.plinth(w, 0.5, col=CONC)
        m.cornice(w, z - 0.4, 0.3, 0.4, col=WHITE, steps=2)
    for f in (m.left, m.right):
        f(w, d).wall(d, 0, z, [dict(u=d / 2 - 0.65, z=0, w=1.3, h=2.4, kind='door')] + [dict(u=d / 2 - 0.65, z=1.0 + 3.2 * i, w=1.3, h=1.7, trim=1, frame=WHITE) for i in (1, 2)], 'brick', BRICK, 0)
    m.gable(-w / 2, w / 2, -d / 2, d / 2, z, 3.4, 0.5, 'felt', hexc(0x4c4f52), (BRICK, 0))
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


# ------------------------------------------------------------------ Northpoint: a mountain lodge: timber, stone, steep roofs
@model
def npt_term(m):
    w, d, z = 84.0, 24.0, 5.6
    m.size = 1024
    LOG, ROOF = hexc(0x9a6a3e), hexc(0x5a4a40)
    c = 12.0  # half the width of the hall in the middle
    for k in (0, 1):
        for x0 in (-w / 2, c):
            m.at(x0, -d / 2) if k == 0 else m.at(-x0, d / 2, 0, 180)
            L = w / 2 - c
            m.wall(L, 0, 1.4, [], 'stone', STONE, 0, n=0.15)
            m.box(0, L, 0, 0.3, 1.4, 1.55, 'stone', TRIM, 0, 'b')
            m.wall(L, 1.55, z, m.row(0, L, 7, 2.9, 2.0, 2.4, cols=3, rows=(), frame=hexc(0x3f2c1c), sill=0), 'plain', LOG, 0)
            for i in range(8):
                u = L * i / 7
                m.box(u - 0.2, u + 0.2, 0, 0.32, 1.55, z, 'plain', hexc(0x6e4726), 0, 'bd')
                m.bar((u, 0.3, z - 1.7), (u, 1.7, z - 0.2), 0.22, 0.22, 'plain', hexc(0x6e4726))
            for i in range(9):
                m.box(0, L, 0, 0.035, 4.55 + i * 0.12, 4.62 + i * 0.12, 'plain', hexc(0x7d5330), 0, 'bdlr')
            m.lowq([(0, 0.1, 0), (L, 0.1, 0), (L, 0.1, z), (0, 0.1, z)])
    for x0, x1 in ((-w / 2, -c + 1), (c - 1, w / 2)):
        m.gable(x0, x1, -d / 2, d / 2, z, 5.4, 1.9, 'tiles', ROOF, (LOG, 0), ridge=False)
        for i in range(3):
            x = x0 + (x1 - x0) * (i + 0.5) / 3
            m.dormer(x, -d / 2 + 2.2, z + 1.0, 2.2, 1.3, 3.4, surf='tiles', col=ROOF)
    for s, f in ((-1, m.left), (1, m.right)):
        f(w, d).wall(d, 0, z, m.row(2, d - 4, 4, 2.4, 1.8, 2.6, cols=2, rows=(), frame=hexc(0x3f2c1c)), 'stone', STONE, 0)
        m.lowq([(0, 0, 0), (d, 0, 0), (d, 0, z), (0, 0, z)], 0.8)
    # the hall: its gable of glass and timber looks at the runway, another at the road
    D, H, zz = d + 9, 17.5, 6.0
    for k in (0, 1):
        m.at(-c, -D / 2) if k == 0 else m.at(c, D / 2, 0, 180)
        m.win += 1
        n = 12
        hh = lambda u: zz + (H - zz) * (1 - abs(u - c) / c) - 0.5
        for i in range(n):
            a, b = 2 * c * i / n, 2 * c * (i + 1) / n
            m.poly([(a, -0.3, 0.3), (b, -0.3, 0.3), (b, -0.3, hh(b)), (a, -0.3, hh(a))], 'hall', (0, 0, 0), 0, None, m.win)
            m.bar((a, -0.1, 0), (a, -0.1, hh(a)), 0.3 if i % 3 == 0 else 0.13, 0.4, 'plain', LOG)
        m.bar((2 * c, -0.1, 0), (2 * c, -0.1, hh(2 * c)), 0.3, 0.4, 'plain', LOG)
        for z1 in (3.2, 6.4, 9.6, 12.8):
            e = c * (1 - max(0, z1 + 0.5 - zz) / (H - zz))
            m.bar((c - e, -0.05, z1), (c + e, -0.05, z1), 0.34 if z1 == 3.2 or z1 == 9.6 else 0.16, 0.4, 'plain', LOG)
        for s in (-1, 1):  # stone piers and the great rafters
            u = c + s * (c - 0.9)
            m.box(u - 1.3, u + 1.3, -0.6, 1.2, 0, 4.6, 'stone', STONE, 0, 'd')
            m.bar((c + s * (c + 1.6), 1.6, zz - 1.7), (c, 1.6, H - 0.35), 0.45, 0.8, 'plain', hexc(0x7a4f2a))
            m.bar((u, 0.6, 4.6), (u - s * 5.0, 1.5, hh(u - s * 5.0) - 0.2), 0.4, 0.4, 'plain', LOG)
        m.text('NORTHPOINT', c, 7.1, 1.3, 0.2, hexc(0xf3ead6), most=11)
        m.lowq([(0, 0, 0), (2 * c, 0, 0), (2 * c, 0, zz), (c, 0, H), (0, 0, zz)])
    m.at()
    k = (H - zz) / c
    for s in (-1, 1):
        o = 2.4
        f = lambda a, t, s=s: (s * (c + o) * (1 - a), (D / 2 + 2.6) * (1 - 2 * t), zz - o * k + (H - zz + o * k) * a)
        m.sheet(f if s < 0 else (lambda a, t, f=f: f(1 - a, t)), 7, 9, 'tiles', ROOF, 0.4, hexc(0x8a6239), low=(1, 1))
    for f in (0, 1):
        m.at(c, -D / 2, 0, 90) if f else m.at(-c, D / 2, 0, 270)
        m.wall(D, 0, zz, [], 'stone', STONE, 0)
        m.lowq([(0, 0, 0), (D, 0, 0), (D, 0, zz), (0, 0, zz)], 0.5)
    m.chimney(-w / 2 + 6, 3.5, z + 1, z + 8, 2.0, 1.4, 'stone', STONE)
    m.chimney(w / 2 - 9, 3.5, z + 1, z + 8, 2.0, 1.4, 'stone', STONE)


@model
def npt_tower(m):
    m.size = 256
    s, LOG = 3.8, hexc(0x9a6a3e)
    for k in range(4):
        m.at(*[(-s, -s, 0, 0), (s, -s, 0, 90), (s, s, 0, 180), (-s, s, 0, 270)][k])
        m.wall(2 * s + 0.6, 0, 7, [dict(u=s - 0.6, z=0, w=1.2, h=2.3, kind='door')] if k == 0 else [dict(u=s - 0.5, z=3, w=1.0, h=1.5)], 'stone', STONE, 0, n=0.3, u0=-0.3)
        m.box(-0.3, 2 * s + 0.3, 0, 0.45, 7, 7.3, 'stone', TRIM, 0, 'b')
        m.wall(2 * s, 7, 19, [dict(u=s - 0.5, z=9 + 3.4 * i, w=1.0, h=1.6, frame=hexc(0x3f2c1c)) for i in range(3)], 'plain', LOG, 0)
        for u in (0.15, 2 * s - 0.15):
            m.box(u - 0.2, u + 0.2, 0, 0.16, 7.3, 19, 'plain', hexc(0x6e4726), 0, 'bd')
        for i in range(26):
            m.box(0, 2 * s, 0, 0.03, 7.4 + i * 0.45, 7.45 + i * 0.45, 'plain', hexc(0x7d5330), 0, 'bdlr')
        for u in (0.6, s, 2 * s - 0.6):
            m.bar((u, 0.1, 16.6), (u, 1.9, 18.9), 0.24, 0.24, 'plain', hexc(0x6e4726))
    m.lowbox(-s, s, -s, s, 0, 19, 1, False)
    m.at()
    m.box(-s - 2, s + 2, -s - 2, s + 2, 19, 19.35, 'plain', hexc(0x7a4f2a), 0, '')
    e = s + 0.6
    for k in range(4):
        m.at(*[(-e, -e, 0, 0), (e, -e, 0, 90), (e, e, 0, 180), (-e, e, 0, 270)][k])
        m.wall(2 * e, 19.35, 20.2, [], 'plain', LOG, 0)
        m.glaze(2 * e, 20.2, 23, 0, 0, 1.5, 2.8, 0, hexc(0x6e4726), 0.1, 0.16, False)
        m.at(*[(-e - 1.3, -e - 1.3, 0, 0), (e + 1.3, -e - 1.3, 0, 90), (e + 1.3, e + 1.3, 0, 180), (-e - 1.3, e + 1.3, 0, 270)][k])
        for y in (20.0, 20.4):
            m.bar((0, 0, y), (2 * e + 2.6, 0, y), 0.09, 0.09, 'plain', hexc(0x6e4726))
    m.lowbox(-e, e, -e, e, 19, 23, 0.9, False)
    m.hip(-e, e, -e, e, 23, 4.2, 1.5, 'tiles', hexc(0x5a4a40))
    m.at()
    m.bar((0, 0, 27), (0, 0, 32), 0.1, 0.1, 'metal', IRON)


# ------------------------------------------------------------------ what every airport has. paint 1 is the wall colour of the airport, 2 its accent
@model
def hangar(m):
    w, d, H = 72.0, 58.0, 19.0
    m.size = 512
    P = hexc(0xf2f3f1)
    m.at(-w / 2, -d / 2)
    m.wall(5, 0, H, [], 'metal', P, 1)
    m.wall(5, 0, H, [], 'metal', P, 1, u0=w - 5)
    n, L = 8, (w - 10) / 8
    for i in range(n):
        u, k = 5 + L * i, -0.6 if i % 2 else -0.2
        if i in (2, 3):
            continue
        m.wall(L, 0, 14.6, m.row(u, L, 2, 2.6, 9.6, 2.2, cols=2, rows=(), sill=0, frame=DARK, deep=0.08), 'metal', hexc(0xdfe2e1), 0, n=k, u0=u)
        m.box(u, u + L, k - 0.2, k, 0, 14.6, 'metal', hexc(0xc2c7c7), 0, 'fbdt')
        for x in range(5):
            m.box(u + 0.3 + x * 1.75, u + 0.45 + x * 1.75, k, k + 0.12, 0.3, 9.2, 'metal', hexc(0xc2c7c7), 0, 'bdt')
        m.box(u, u + L, k, k + 0.05, 12.6, 13.6, 'metal', WHITE, 2, 'b')
    u = 5 + L * 2  # two leaves stand open: a look inside
    m.poly([(u, -14, 0.05), (u + 2 * L, -14, 0.05), (u + 2 * L, -14, 14.6), (u, -14, 14.6)], 'metal', hexc(0x55595b))
    m.poly([(u, -0.7, 0.05), (u + 2 * L, -0.7, 0.05), (u + 2 * L, -14, 0.05), (u, -14, 0.05)], 'concrete', hexc(0x9b9d9a))
    m.poly([(u, -14, 14.5), (u + 2 * L, -14, 14.5), (u + 2 * L, -0.7, 14.5), (u, -0.7, 14.5)], 'plain', hexc(0x4a4d4f))
    for i in range(5):
        m.box(u + 1.5 + i * 3.2, u + 2.0 + i * 3.2, -11, -3, 14.2, 14.45, 'sign', WHITE, 0, 't')
    for x, s in ((u, 1), (u + 2 * L, -1)):
        q = [(x, -0.7, 0), (x, -14, 0), (x, -14, 14.6), (x, -0.7, 14.6)]
        m.poly(q if s > 0 else q[::-1], 'metal', hexc(0x6a6f71))
    for i, (x, h) in enumerate(((2, 2.2), (5, 1.4), (9.5, 3.0), (13, 1.8))):
        m.box(u + x, u + x + 1.8, -12, -10.5, 0, h, 'plain', [RED, BLUE, YEL, STEEL][i], 0, 'bd')
    m.box(5, w - 5, -0.8, 0.35, 14.6, 15.4, 'metal', DARK, 0, 'b')
    m.wall(w - 10, 15.4, H, [], 'metal', P, 1, u0=5)
    m.box(0, w, 0, 0.08, H - 2.6, H - 1.4, 'metal', WHITE, 2, 'b')
    m.lowq([(0, 0.05, 0), (w, 0.05, 0), (w, 0.05, H), (0, 0.05, H)])
    top = lambda x: H + 3.2 * (1 - (x / (w / 2)) ** 2)
    for s in (0, 1):
        m.at() if s == 0 else m.at(0, 0, 0, 180)
        q = [(w * (i / 12 - 0.5), d / 2, H) for i in (0, 12)] + [(w * (0.5 - i / 12), d / 2, top(w * (0.5 - i / 12))) for i in range(1, 12)]
        m.poly(q, 'metal', P, 1)
        m.lowq(q[:2] + q[4::3], 0.6)
    for f, L2 in ((m.back, w), (m.left, d), (m.right, d)):
        f(w, d).wall(L2, 0, H, m.row(0, L2, round(L2 / 6), 3.4, 13.4, 1.7, cols=3, rows=(), sill=0, frame=DARK) + [dict(u=4, z=0, w=1.2, h=2.3, kind='door'), dict(u=9, z=0, w=4.5, h=4.4, kind='door', col=hexc(0x9aa2a5), paint=0)], 'metal', P, 1)
        k = round(L2 / 3)
        for i in range(k + 1):
            u = min(L2 - 0.2, max(0.2, L2 * i / k))
            m.box(u - 0.12, u + 0.12, 0, 0.18, 0, H, 'metal', P, 1, 'bdt')
        m.box(0, L2, 0, 0.2, H - 2.6, H - 1.4, 'metal', WHITE, 2, 'b')
        m.lowq([(0, 0.05, 0), (L2, 0.05, 0), (L2, 0.05, H), (0, 0.05, H)])
    m.at()
    m.sheet(lambda s, t: ((w + 1.2) * (s - 0.5), (d + 1.2) * (0.5 - t), top(max(-w / 2, min(w / 2, (w + 1.2) * (s - 0.5)))) + 0.25), 12, 6, 'metal', hexc(0xb4b9ba), 0.3, low=(6, 1))
    for i in range(4):
        for j in range(2):
            x, y = -24 + 16 * i, -12 + 24 * j
            m.box(x - 1.2, x + 1.2, y - 6, y + 6, top(x) - 0.3, top(x) + 0.5, 'plain', hexc(0xdfe8ea), 0, 'd')


@model
def cargo(m):
    w, d, z = 72.0, 34.0, 10.5
    m.size = 512
    P = hexc(0xf2f3f1)
    for k in (0, 1):
        m.back(w, d) if k else m.at(-w / 2, -d / 2)
        ops = [dict(u=2.2 + 7 * i, z=0 if k == 0 else 1.1, w=4.4, h=4.2 if k == 0 else 3.2, kind='door', col=hexc(0xaab2b5), paint=0, deep=0.3) for i in range(10)]
        m.wall(w, 0, z, ops, 'metal', P, 1)
        for i in range(25):
            u = min(w - 0.1, 3 * i + 0.1)
            m.box(u - 0.08, u + 0.08, 0, 0.12, 5.2, z, 'metal', P, 1, 'bdt')
        m.box(0, w, 0, 0.14, 8.2, 9.4, 'metal', WHITE, 2, 'b')
        m.box(0, w, 0, 4.2, 5.4, 5.75, 'metal', PALE, 0, 'b')
        m.lowq([(0, 4.2, 5.75), (w, 4.2, 5.75), (w, 0, 5.75), (0, 0, 5.75)], 0.5)
        for i in range(10):
            m.poly([(3.6 + 7 * i + a, 0.16, 6.3 + b) for a, b in ((0, 0), (1.6, 0), (1.6, 1.4), (0, 1.4))], 'plain', DARK)
            m.text(str(i + 1), 4.4 + 7 * i, 6.55, 0.9, 0.2, WHITE, 'plain')
            if k and i % 3 != 1:  # lorries backed up to the docks
                u = 2.9 + 7 * i
                m.box(u, u + 2.5, 0.3, 11.5, 1.1, 3.9, 'plain', [PALE, RED, WHITE, BLUE][i % 4], 0, 'b')
                m.box(u + 0.1, u + 2.4, 12.0, 14.2, 0.6, 3.3, 'plain', [BLUE, WHITE, RED, PALE][i % 4], 0, 'd')
                m.box(u + 0.3, u + 2.2, 0.8, 13.6, 0.55, 1.1, 'plain', RUBBER, 0, 'd')
                m.glasspane([(u + 0.25, 14.23, 1.9), (u + 2.25, 14.23, 1.9), (u + 2.25, 14.23, 3.0), (u + 0.25, 14.23, 3.0)])
                m.lowbox(-u + w / 2 - 2.5, -u + w / 2, d / 2 + 0.3, d / 2 + 14, 0.4, 3.8, 0.5)
        m.lowq([(0, 0.05, 0), (w, 0.05, 0), (w, 0.05, z), (0, 0.05, z)])
    for f in (m.left, m.right):
        f(w, d).wall(d, 0, z, [dict(u=3, z=0, w=1.2, h=2.3, kind='door')], 'metal', P, 1)
        m.lowq([(0, 0.05, 0), (d, 0.05, 0), (d, 0.05, z), (0, 0.05, z)])
    m.gable(-w / 2, w / 2, -d / 2, d / 2, z, 2.2, 0.4, 'metal', hexc(0xb4b9ba), (P, 1), ridge=False)
    for i in range(8):
        for s in (-1, 1):
            x = -31 + i * 8.8
            m.box(x - 0.9, x + 0.9, s * 8.5 - 4, s * 8.5 + 4, z + 0.6, z + 1.35, 'plain', hexc(0xdfe8ea), 0, 'd')


@model
def fire(m):  # the fire station, with two of its engines before the doors
    w, d, z = 30.0, 16.0, 7.4
    m.size = 256
    m.at(-w / 2, -d / 2)
    m.wall(w, 0, z, [dict(u=1.6 + 5.6 * i, z=0, w=4.4, h=5.0, kind='door', col=RED, paint=0, deep=0.3) for i in range(4)] + [dict(u=24.6, z=1, w=4, h=1.6, cols=3, rows=(), frame=DARK), dict(u=24.6, z=4.4, w=4, h=1.6, cols=3, rows=(), frame=DARK)], 'plaster', WHITE, 1)
    m.box(0, w, 0, 0.3, 5.5, 5.9, 'plain', RED, 0, 'b')
    m.text('FIRE & RESCUE', 12, 6.25, 0.75, 0.08, RED, 'sign')
    m.back(w, d).wall(w, 0, z, m.row(0, w, 6, 2.2, 1.2, 1.5, frame=DARK) + m.row(0, w, 6, 2.2, 4.5, 1.5, frame=DARK), 'plaster', WHITE, 1)
    for f in (m.left, m.right):
        f(w, d).wall(d, 0, z, m.row(0, d, 3, 2.2, 1.2, 1.5, frame=DARK), 'plaster', WHITE, 1)
    m.flat(-w / 2, w / 2, -d / 2, d / 2, z, 0.7)
    m.plant(-12, 12, -5, 5, z, 3)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + 0.7, 1, False)
    for x in (-9.8, 1.4):
        truck(m, x, d / 2 + 8, 90, RED, 9.5, 2.9, 3.3, True)
        m.lowbox(x - 1.5, x + 1.5, -d / 2 - 12.7, -d / 2 - 3.2, 0.4, 3.3, 0.6)


def truck(m, x, n, deg, col, L, W, H, six=False, cabcol=None, tank=False):
    """a lorry with its nose along the frame's u"""
    m.at(x, -n, 0, -deg)
    c = 2.6
    m.box(-L / 2, L / 2, -W / 2 + 0.15, W / 2 - 0.15, 0.55, 1.0, 'plain', RUBBER, 0, '')
    m.box(L / 2 - c, L / 2, -W / 2, W / 2, 0.75, H * 0.92, 'plain', cabcol or col, 0, 'd')
    for s in (-1, 1):
        q = [(L / 2 - c + 0.5, s * (W / 2 + 0.02), H * 0.5), (L / 2 - 0.3, s * (W / 2 + 0.02), H * 0.5), (L / 2 - 0.3, s * (W / 2 + 0.02), H * 0.84), (L / 2 - c + 0.5, s * (W / 2 + 0.02), H * 0.84)]
        m.glasspane(q if s > 0 else q[::-1])
        for u in [L / 2 - 1.3, -L / 2 + 1.4] + ([-L / 2 + 2.9] if six else []):
            m.wheel(u, s * (W / 2 + 0.03), 0.62, s)
    m.glasspane([(L / 2 + 0.02, W / 2 - 0.15, H * 0.48), (L / 2 + 0.02, -W / 2 + 0.15, H * 0.48), (L / 2 + 0.02, -W / 2 + 0.15, H * 0.86), (L / 2 + 0.02, W / 2 - 0.15, H * 0.86)])
    if tank:
        k = 12
        P = [(math.cos(i / k * math.tau) * W / 2, 2.05 + math.sin(i / k * math.tau) * 1.05) for i in range(k)]
        a, b = -L / 2 + 0.1, L / 2 - c - 0.3
        for i in range(k):
            p, q = P[i], P[(i + 1) % k]
            m.poly([(a, q[0], q[1]), (a, p[0], p[1]), (b, p[0], p[1]), (b, q[0], q[1])], 'metal', col)
        m.poly([(b, p[0], p[1]) for p in P][::-1], 'metal', col)
        m.poly([(a, p[0], p[1]) for p in P], 'metal', col)
        for s in (-1, 1):
            q = [(a + 0.3, s * (W / 2 + 0.02), 1.9), (b - 0.3, s * (W / 2 + 0.02), 1.9), (b - 0.3, s * (W / 2 + 0.02), 2.25), (a + 0.3, s * (W / 2 + 0.02), 2.25)]
            m.poly(q if s > 0 else q[::-1], 'plain', BLUE)
    else:
        m.box(-L / 2, L / 2 - c - 0.15, -W / 2, W / 2, 1.0, H, 'plain', col, 0, 'd')
        for s in (-1, 1):
            m.box(-L / 2 + 0.3, L / 2 - c - 0.4, min(s * W / 2, s * (W / 2 + 0.04)), max(s * W / 2, s * (W / 2 + 0.04)), 1.5, 1.85, 'plain', YEL, 0, '')
    m.box(L / 2 - 1.6, L / 2 - 1.2, -W / 2 + 0.2, W / 2 - 0.2, H * 0.92, H * 0.92 + 0.25, 'sign', hexc(0xf0a020), 0, 'd')
    m.at()


@model
def fuel(m):
    m.size = 128
    truck(m, 0, 0, 0, hexc(0xe9ebea), 10.5, 2.5, 3.0, True, YEL, True)
    m.lowbox(-5.2, 5.2, -1.25, 1.25, 0, 3.0)


@model
def bus(m):  # the low wide bus that takes people to the aircraft
    m.size = 128
    L, W, H = 13.6, 3.0, 3.0
    m.at()
    m.box(-L / 2, L / 2, -W / 2, W / 2, 0.3, 1.15, 'plain', WHITE, 2, 'd')
    m.box(-L / 2, L / 2, -W / 2, W / 2, 2.6, H, 'plain', WHITE, 0, 'd')
    for s in (-1, 1):
        q = [(-L / 2, s * W / 2, 1.15), (L / 2, s * W / 2, 1.15), (L / 2, s * W / 2, 2.6), (-L / 2, s * W / 2, 2.6)]
        m.glasspane(q if s > 0 else q[::-1])
        for i in range(8):
            u = -L / 2 + L * i / 7
            m.box(max(-L / 2, u - 0.09), min(L / 2, u + 0.09), min(s * W / 2, s * (W / 2 + 0.03)), max(s * W / 2, s * (W / 2 + 0.03)), 1.15, 2.6, 'plain', WHITE, 0, 'td')
        for u in (-4.6, 4.6):
            m.wheel(u, s * (W / 2 + 0.03), 0.5, s)
        q = [(s * L / 2, s * W / 2, 1.0), (s * L / 2, -s * W / 2, 1.0), (s * L / 2, -s * W / 2, 2.6), (s * L / 2, s * W / 2, 2.6)]
        m.glasspane(q)
    m.box(-2, 1, -1, 1, H, H + 0.3, 'plain', PALE, 0, 'd')
    m.lowbox(-L / 2, L / 2, -W / 2, W / 2, 0, H)


@model
def tugs(m):  # an electric tug with three carts of luggage
    m.size = 128
    m.at()
    m.box(4.3, 7.2, -0.8, 0.8, 0.3, 1.0, 'plain', WHITE, 0, 'd')
    m.box(4.3, 5.4, -0.8, 0.8, 1.0, 1.25, 'plain', DARK, 0, 'd')
    for a, b in ((4.5, -0.7), (4.5, 0.7), (6.3, -0.7), (6.3, 0.7)):
        m.bar((a, b, 1.0), (a, b, 2.0), 0.07, 0.07, 'metal', DARK)
    m.box(4.3, 6.5, -0.8, 0.8, 2.0, 2.1, 'plain', WHITE, 2, '')
    r = random.Random(4)
    for k in range(3):
        x = 1.0 - k * 3.4
        m.box(x, x + 2.8, -0.75, 0.75, 0.45, 0.6, 'metal', STEEL, 0, '')
        m.box(x, x + 2.8, -0.8, 0.8, 1.9, 1.98, 'plain', WHITE, 2, '')
        for a in (x + 0.05, x + 2.75):
            for b in (-0.7, 0.7):
                m.bar((a, b, 0.6), (a, b, 1.9), 0.06, 0.06, 'metal', STEEL)
        m.bar((x + 2.8, 0, 0.45), (x + 3.4, 0, 0.45), 0.08, 0.08, 'metal', DARK)
        for i in range(4):
            for j in range(2):
                a, h = x + 0.12 + i * 0.66, 0.6 + j * 0.42
                m.box(a, a + 0.58, -0.5 - r.random() * 0.15, 0.5 + r.random() * 0.15, h, h + 0.36 + r.random() * 0.05, 'plain', r.choice([RED, BLUE, DARK, hexc(0x5a4632), hexc(0x47604a), hexc(0x8a8d90)]), 0, 'd')
        for s in (-1, 1):
            for u in (x + 0.5, x + 2.3):
                m.wheel(u, s * 0.78, 0.24, s)
    for s in (-1, 1):
        for u in (4.8, 6.7):
            m.wheel(u, s * 0.83, 0.33, s)
    m.lowbox(-5.8, 3.8, -0.8, 0.8, 0.2, 1.98)
    m.lowbox(4.3, 7.2, -0.8, 0.8, 0.2, 1.8)


@model
def stairs(m):  # passenger stairs on a lorry chassis
    m.size = 128
    m.at()
    m.box(-4.2, 3.8, -1.1, 1.1, 0.5, 0.95, 'plain', WHITE, 0, '')
    m.box(-4.2, -2.6, -1.1, 1.1, 0.95, 2.2, 'plain', WHITE, 2, 'd')
    m.glasspane([(-4.22, -1.0, 1.4), (-4.22, 1.0, 1.4), (-4.22, 1.0, 2.1), (-4.22, -1.0, 2.1)])
    n = 14
    for i in range(n):
        u, z = -3.6 + 6.2 * i / n, 0.95 + 2.6 * (i + 1) / n
        m.box(u, u + 6.2 / n + 0.03, -0.8, 0.8, z - 0.08, z, 'metal', STEEL, 0, '')
        if i % 3 == 0:
            for s in (-0.85, 0.85):
                m.bar((u, s, z), (u, s, z + 1.05), 0.05, 0.05, 'metal', WHITE)
    m.box(2.6, 4.6, -0.9, 0.9, 3.45, 3.6, 'metal', STEEL, 0, '')
    for s in (-0.88, 0.88):
        m.bar((-3.6, s, 2.0), (2.6, s, 4.6), 0.08, 0.08, 'metal', WHITE)
        m.bar((2.6, s, 4.6), (4.6, s, 4.6), 0.08, 0.08, 'metal', WHITE)
        q = [(-3.6, s, 1.05), (2.6, s, 3.6), (2.6, s, 4.5), (-3.6, s, 1.9)]
        m.poly(q if s > 0 else q[::-1], 'plain', WHITE, 2)
        m.poly(q[::-1] if s > 0 else q, 'plain', WHITE, 2)
        for a in (1.5, 3.4):
            m.bar((a, s, 0.9), (a, s, 0.95 + 2.6 * (a + 3.6) / 6.2), 0.12, 0.12, 'metal', STEEL)
        for u in (-3.2, 2.8):
            m.wheel(u, s * 1.28, 0.45, 1 if s > 0 else -1)
    m.lowbox(-4.2, 4.0, -1.0, 1.0, 0, 1.0)
    for s in (-1, 1):
        q = [(-3.6, s, 0.9), (2.6, s, 0.9), (2.6, s, 4.5), (-3.6, s, 1.9)]
        m.lowq(q if s > 0 else q[::-1])
    m.lowq([(4.6, 0.9, 3.6), (4.6, -0.9, 3.6), (2.6, -0.9, 3.6), (2.6, 0.9, 3.6)][::-1])


@model
def bridge(m):  # a passenger bridge: it starts at the wall (y = 0) and ends 21 m out, beside the door of an A320
    m.size = 256
    m.at()
    G0 = hexc(0xd7dcdd)
    m.cyl(0, 2.2, 0.5, 0.5, 0, 4.0, 'metal', STEEL, 0, 10)
    m.ring(0, 2.2, 12, 2.1, 4.0, 2.1, 7.2, 'metal', G0, 0)
    m.at()
    m.cyl(0, 2.2, 2.2, 2.2, 7.2, 7.35, 'metal', STEEL, 0, 12)
    m.box(-1.4, 1.4, 0, 2.2, 4.4, 7.0, 'metal', G0, 0, 'bf')
    S = [((0, 3.6), (0, 11.5), 1.55, 4.5, 4.1, 2.75), ((0, 11.0), (0, 19.0), 1.35, 4.15, 3.55, 2.45)]
    for (x0, n0), (x1, n1), h, z0, z1, H in S:
        C = [(-h, n0, z0), (h, n0, z0), (h, n1, z1), (-h, n1, z1)]
        T = [(p[0], p[1], p[2] + H) for p in C]
        m.poly([T[3], T[2], T[1], T[0]], 'metal', G0)
        m.poly([C[0], C[1], C[2], C[3]], 'metal', STEEL)
        m.poly([C[3], C[2], T[2], T[3]], 'metal', STEEL)
        m.poly([C[1], C[0], T[0], T[1]], 'metal', STEEL)
        for a, b in ((1, 2), (3, 0)):
            q = [C[b], C[a], T[a], T[b]]
            m.poly(q, 'metal', G0)
            f = lambda s, t: tuple(q[0][k] + (q[1][k] - q[0][k]) * s + (q[3][k] - q[0][k]) * t + (0.03 * (1 if q[0][0] > 0 else -1) if k == 0 else 0) for k in range(3))
            for i in range(4):
                m.glasspane([f(i / 4 + 0.03, 0.42), f(i / 4 + 0.22, 0.42), f(i / 4 + 0.22, 0.8), f(i / 4 + 0.03, 0.8)])
            m.poly([f(0, 0.08), f(1, 0.08), f(1, 0.24), f(0, 0.24)], 'plain', WHITE, 2)
        for n in (0, 0.25, 0.5, 0.75, 1):
            y, z = n0 + (n1 - n0) * n, z0 + (z1 - z0) * n
            for s in (-1, 1):
                m.bar((s * (h + 0.05), y, z - 0.1), (s * (h + 0.05), y, z + H + 0.1), 0.14, 0.14, 'metal', STEEL)
            m.bar((-h, y, z + H + 0.06), (h, y, z + H + 0.06), 0.14, 0.14, 'metal', STEEL)
        m.lowq([(-h, n1, z1 + H), (h, n1, z1 + H), (h, n0, z0 + H), (-h, n0, z0 + H)])
        m.lowq([(h, n1, z1), (h, n0, z0), (h, n0, z0 + H), (h, n1, z1 + H)])
        m.lowq([(-h, n0, z0), (-h, n1, z1), (-h, n1, z1 + H), (-h, n0, z0 + H)])
        m.lowq([(-h, n1, z1), (h, n1, z1), (h, n1, z1 + H), (-h, n1, z1 + H)])
    for s in (-1, 1):  # the legs on wheels
        m.bar((s * 1.8, 16.2, 0.7), (s * 1.8, 16.2, 4.2), 0.3, 0.3, 'metal', STEEL)
        m.wheel(s * 1.2, 16.45, 0.5, 1)
        m.wheel(s * 1.2, 15.95, 0.5, -1)
    m.box(-2.0, 2.0, 15.9, 16.5, 0.7, 1.05, 'plain', YEL, 0, '')
    m.lowbox(-1.9, 1.9, -16.5, -15.9, 0, 3.8, 0.5, False)
    # the head turns to the aircraft
    m.box(-1.9, 1.9, 19.0, 22.0, 3.3, 6.2, 'metal', G0, 0, '')
    m.glasspane([(-1.6, 22.03, 4.6), (1.6, 22.03, 4.6), (1.6, 22.03, 5.8), (-1.6, 22.03, 5.8)])
    for i in range(6):  # the folding hood on its right side
        k = 0.22 * i
        m.box(1.9 + k, 2.1 + k, 19.3 - 0.0 + 0.03 * i, 21.7 - 0.03 * i, 3.2 + 0.04 * i, 6.1 - 0.04 * i, 'plain', RUBBER if i % 2 else DARK, 0, '')
    m.lowbox(-1.9, 3.2, -22.0, -19.0, 3.3, 6.2)
    m.lowbox(-0.5, 0.5, -2.7, -1.7, 0, 4.0, 0.4, False)


@model
def mast(m):  # floodlights for the stands
    m.size = 128
    m.at()
    m.box(-0.9, 0.9, -0.9, 0.9, 0, 0.6, 'concrete', CONC, 0, 'd')
    m.cyl(0, 0, 0.32, 0.16, 0.6, 25, 'metal', STEEL, 0, 8)
    m.cyl(0, 0, 1.7, 1.7, 24.2, 24.35, 'metal', DARK, 0, 10)
    for i in range(6):
        a = i / 6 * math.tau
        x, y = math.cos(a) * 1.8, math.sin(a) * 1.8
        m.at(x, -y, 0, 90 - math.degrees(a))
        m.box(-0.45, 0.45, -0.1, 0.15, 24.0, 24.7, 'metal', DARK, 0, '')
        m.box(-0.38, 0.38, 0.15, 0.17, 24.05, 24.6, 'sign', hexc(0xfff3dc), 0, 'b')
    m.lowbox(-0.3, 0.3, -0.3, 0.3, 0, 24, 1, False)
    m.lowbox(-1.9, 1.9, -1.9, 1.9, 24, 24.7)


@model
def radar(m):  # the legs of the turning aerial, which the game adds on top (17.2 m)
    m.size = 128
    m.at()
    s0, s1, H = 3.0, 1.9, 16.0
    C = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    r = lambda z: s0 + (s1 - s0) * z / H
    for i in range(4):
        a, b = C[i], C[(i + 1) % 4]
        m.bar((a[0] * s0, a[1] * s0, 0), (a[0] * s1, a[1] * s1, H), 0.28, 0.28, 'metal', RED)
        for j in range(4):
            z0, z1 = H * j / 4, H * (j + 1) / 4
            m.bar((a[0] * r(z0), a[1] * r(z0), z0), (b[0] * r(z1), b[1] * r(z1), z1), 0.13, 0.13, 'metal', WHITE if j % 2 else RED)
            m.bar((b[0] * r(z0), b[1] * r(z0), z0), (a[0] * r(z1), a[1] * r(z1), z1), 0.13, 0.13, 'metal', WHITE if j % 2 else RED)
            m.bar((a[0] * r(z1), a[1] * r(z1), z1), (b[0] * r(z1), b[1] * r(z1), z1), 0.16, 0.16, 'metal', WHITE)
        m.lowbox(a[0] * 2.6 - 0.2, a[0] * 2.6 + 0.2, a[1] * 2.6 - 0.2, a[1] * 2.6 + 0.2, 0, H, 0.4, False)
    m.box(-2.6, 2.6, -2.6, 2.6, H, H + 0.25, 'metal', STEEL, 0, '')
    m.lowbox(-2.6, 2.6, -2.6, 2.6, H, H + 0.25)
    m.cyl(0, 0, 0.6, 0.5, H + 0.25, H + 1.2, 'metal', DARK, 0, 10)
    m.box(3.4, 7.4, -1.5, 1.5, 0, 2.8, 'plain', PALE, 0, 'd')
    m.lowbox(3.4, 7.4, -1.5, 1.5, 0, 2.8)


@model
def tanks(m):  # the fuel farm: three tanks in a basin
    m.size = 256
    m.at()
    for p in ((-24, 24, 9.4, 9.8), (-24, 24, -9.8, -9.4), (-24, -23.6, -9.4, 9.4), (23.6, 24, -9.4, 9.4)):
        m.box(*p, 0, 1.3, 'concrete', CONC, 0, 'd')
    m.lowbox(-24, 24, -9.8, 9.8, 0, 1.3, 0.3, False)
    for x in (-15.5, 0, 15.5):
        m.ring(x, 0, 20, 6.4, 0, 6.4, 9.5, 'metal', WHITE, 1, low=0.8, rows=3)
        m.ring(x, 0, 20, 6.4, 9.5, 0.0, 10.8, 'metal', PALE, 0, low=0.8)
        m.ring(x, 0, 20, 6.47, 7.6, 6.47, 8.4, 'metal', WHITE, 2)
        m.at()
        for i in range(13):  # stairs that wind up the side
            a, b = 0.3 + i * 0.13, 0.3 + (i + 1) * 0.13
            m.bar((x + math.cos(a) * 6.9, math.sin(a) * 6.9, i * 0.75), (x + math.cos(b) * 6.9, math.sin(b) * 6.9, (i + 1) * 0.75), 0.8, 0.1, 'metal', STEEL)
            m.bar((x + math.cos(a) * 7.3, math.sin(a) * 7.3, i * 0.75 + 1), (x + math.cos(b) * 7.3, math.sin(b) * 7.3, (i + 1) * 0.75 + 1), 0.06, 0.06, 'metal', YEL)
        m.bar((x, 6.4, 0.6), (x, 8.8, 0.6), 0.3, 0.3, 'metal', STEEL)
    m.bar((-20, 8.6, 0.6), (20, 8.6, 0.6), 0.35, 0.35, 'metal', STEEL)


CARS = [hexc(c) for c in (0xe8e9e8, 0x24262a, 0x8c9196, 0xb9bdc0, 0x7c1f1f, 0x243a5c, 0xd9d6cc, 0x4a4d50, 0x5b6a58)]


def car(m, x, n, flip, col):
    m.at(x, -n, 0, 90 if flip else -90)
    W = 0.88
    prof = [(-2.2, 0.35), (-2.2, 0.82), (-1.95, 0.95), (1.05, 0.98), (2.15, 0.75), (2.2, 0.35)]
    for a, b in zip(prof, prof[1:]):
        m.poly([(a[0], W, a[1]), (a[0], -W, a[1]), (b[0], -W, b[1]), (b[0], W, b[1])][::-1], 'metal', col)
    roof = [(-1.95, 0.95), (-1.35, 1.42), (0.05, 1.44), (0.95, 0.98)]
    for i, (a, b) in enumerate(zip(roof, roof[1:])):
        e = lambda p: W * (0.96 if p[1] < 1.1 else 0.78)
        q = [(a[0], e(a), a[1]), (a[0], -e(a), a[1]), (b[0], -e(b), b[1]), (b[0], e(b), b[1])][::-1]
        m.poly(q, 'metal', col) if i == 1 else m.glasspane(q)
    for s in (-1, 1):
        q = [(p[0], s * W, p[1]) for p in prof][::-1]
        m.poly(q if s > 0 else q[::-1], 'metal', col)
        q = [(-1.95, s * W * 0.96, 0.95), (0.95, s * W * 0.96, 0.97), (0.05, s * W * 0.78, 1.44), (-1.35, s * W * 0.78, 1.42)]
        m.glasspane(q if s > 0 else q[::-1])
        for u in (-1.35, 1.35):
            m.wheel(u, s * (W + 0.01), 0.32, s)
    m.at()


@model
def cars(m):  # eight places in a car park, six or seven of them taken
    m.size = 128
    m.at()
    w = 8 * 2.6
    m.poly([(-w / 2, 2.6, 0.04), (w / 2, 2.6, 0.04), (w / 2, -2.6, 0.04), (-w / 2, -2.6, 0.04)], 'concrete', hexc(0x4b4d50))
    m.lowq([(-w / 2, 2.6, 0.04), (w / 2, 2.6, 0.04), (w / 2, -2.6, 0.04), (-w / 2, -2.6, 0.04)])
    for i in range(9):
        x = -w / 2 + 2.6 * i
        m.box(max(-w / 2, x - 0.06), min(w / 2, x + 0.06), -2.6, 2.6, 0.04, 0.06, 'plain', WHITE, 0, 'dlrfb')
    r = random.Random(11)
    for i in range(8):
        if i in (2, ):
            continue
        x = -w / 2 + 2.6 * (i + 0.5)
        car(m, x, r.uniform(-0.2, 0.2), r.random() < 0.4, r.choice(CARS))
        m.lowbox(x - 0.85, x + 0.85, -2.1, 2.1, 0.25, 0.95, 1)
        m.lowbox(x - 0.72, x + 0.72, -1.2, 1.2, 0.95, 1.42, 1)


@model
def palm(m):
    m.size = 128
    m.at()
    T, r = hexc(0x8a7355), random.Random(5)
    P = [(0.25 * math.sin(i * 0.35), 0, 9.0 * i / 7) for i in range(8)]
    for i, (a, b) in enumerate(zip(P, P[1:])):
        m.bar((a[0], a[1], a[2]), b, 0.52 - 0.025 * i, 0.52 - 0.025 * i, 'plain', T if i % 2 else hexc(0x7a6448))
    x0 = P[-1][0]
    for i in range(18):
        a, up = i * 2.399, 0.9 - 1.5 * (i / 18)
        L = r.uniform(2.9, 3.6)
        for s0, s1 in ((0, 0.35), (0.35, 0.7), (0.7, 1)):
            f = lambda s: (x0 + math.cos(a) * L * s, math.sin(a) * L * s, 9.0 + up * L * s * 0.8 - 2.1 * s * s)
            wd = lambda s: 0.5 * math.sin(math.pi * min(0.97, s * 0.85 + 0.12))
            p, q = f(s0), f(s1)
            sx, sy = -math.sin(a), math.cos(a)
            for sg in (-1, 1):
                e = lambda c, s: (c[0] + sx * wd(s) * sg, c[1] + sy * wd(s) * sg, c[2] - wd(s) * 0.5)
                f4 = [p, q, e(q, s1), e(p, s0)]
                g = hexc(0x55702f) if i % 3 else hexc(0x6d8038)
                m.poly(f4, 'plain', g)
                m.poly(f4[::-1], 'plain', g)
    m.lowbox(-0.2, 0.25, -0.2, 0.2, 0, 9, 0.5, False)
    for i in range(8):
        a, b = i / 8 * math.tau, (i + 1) / 8 * math.tau
        q = [(x0 + math.cos(a) * 3, math.sin(a) * 3, 8.3), (x0 + math.cos(b) * 3, math.sin(b) * 3, 8.3), (x0, 0, 9.9)]
        if i % 2 == 0:
            m.lowq(q[::-1])
            m.lowq(q)
