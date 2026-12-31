"""Small builder for the houses of the town: walls with real openings, windows, balconies, roofs.

Everything is in metres. Blender's axes: x along the front, -y towards the street, z up. A part has a surface (SURF), a colour,
and a paint number: 0 keeps its colour, 1 takes the wall colour of the copy in the game, 2 its accent (shutters, awnings).
"""
import math, random

SURF = dict(plaster=0, brick=1, concrete=2, stone=3, tiles=4, felt=5, plain=6, glass=7, metal=8, ashlar=9, hall=10, sign=11, pane=12, paint=13, lens=14)


def hexc(h):
    return tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))


WHITE, TRIM, STONE, DARK, WOOD = hexc(0xf4f0e8), hexc(0xe9e2d2), hexc(0xcdbf9f), hexc(0x2b2d30), hexc(0x5d4330)
TILE, SLATE, IRON, FELT, CONC = hexc(0xa9573a), hexc(0x565d66), hexc(0x24272a), hexc(0x6d6a64), hexc(0xa3a19b)


MOST = [1.7]  # how long a stretch of wall may be before it is cut


def finer(s):  # cuts long stretches of wall, so that shade falls off near an edge and not over the whole wall
    s, most = sorted(s), MOST[0]
    out = [s[0]]
    for a, b in zip(s, s[1:]):
        k = max(1, math.ceil((b - a) / most))
        out += [a + (b - a) * i / k for i in range(1, k + 1)]
    return out


def clip(pts, nx, ny, lim):  # the part of a polygon where nx * x + ny * y <= lim
    out = []
    for p, q in zip(pts, pts[1:] + pts[:1]):
        a, b = nx * p[0] + ny * p[1] - lim, nx * q[0] + ny * q[1] - lim
        if a <= 0:
            out.append(p)
        if (a < 0) != (b < 0) and a != b:
            t = a / (a - b)
            out.append(tuple(p[i] + (q[i] - p[i]) * t for i in range(3)))
    return out


class Model:
    def __init__(self, name, seed=1):
        self.name, self.r = name, random.Random(seed)
        self.faces = []   # (points, surface, colour, paint, uv or None, window number)
        self.low = []     # (points, weight of its picture)
        self.o, self.a, self.win = (0.0, 0.0, 0.0), 0.0, 0

    # a frame of reference: where the wall starts and which way it runs. n points out of the wall
    def at(self, x=0, y=0, z=0, deg=0):
        self.o, self.a = (x, y, z), math.radians(deg)
        return self

    def P(self, u, n, z):
        c, s = math.cos(self.a), math.sin(self.a)
        return (self.o[0] + u * c + n * s, self.o[1] + u * s - n * c, self.o[2] + z)

    def poly(self, pts, surf, col, paint=0, uv=None, win=0):
        self.faces.append(([self.P(*p) for p in pts], SURF[surf], col, paint, uv, win))

    def lowq(self, pts, k=1.0):
        self.low.append(([self.P(*p) for p in pts], k))

    # a block; leave out faces nobody sees: b(ack) t(op) d(own) l(eft) r(ight) f(ront)
    def box(self, u0, u1, n0, n1, z0, z1, surf, col, paint=0, skip='bd'):
        F = {'f': [(u0, n1, z0), (u1, n1, z0), (u1, n1, z1), (u0, n1, z1)], 'b': [(u1, n0, z0), (u0, n0, z0), (u0, n0, z1), (u1, n0, z1)],
             'r': [(u1, n1, z0), (u1, n0, z0), (u1, n0, z1), (u1, n1, z1)], 'l': [(u0, n0, z0), (u0, n1, z0), (u0, n1, z1), (u0, n0, z1)],
             't': [(u0, n1, z1), (u1, n1, z1), (u1, n0, z1), (u0, n0, z1)], 'd': [(u0, n0, z0), (u1, n0, z0), (u1, n1, z0), (u0, n1, z0)]}
        for k, p in F.items():
            if k not in skip:
                self.poly(p, surf, col, paint)

    def cyl(self, u, n, r0, r1, z0, z1, surf, col, paint=0, k=10, cap=True):
        q = [(math.cos(i / k * math.tau), math.sin(i / k * math.tau)) for i in range(k)]
        for i in range(k):
            a, b = q[i], q[(i + 1) % k]
            p = [(u + b[0] * r0, n + b[1] * r0, z0), (u + a[0] * r0, n + a[1] * r0, z0), (u + a[0] * r1, n + a[1] * r1, z1), (u + b[0] * r1, n + b[1] * r1, z1)]
            self.poly(p[:3] if r1 < 0.01 else p, surf, col, paint)
        if cap and r1 > 0.01:
            self.poly([(u + a[0] * r1, n + a[1] * r1, z1) for a in q[::-1]], surf, col, paint)

    # ---------- a wall of width w from z0 to z1 with openings cut into it: dicts with u, z (lower left), w, h, kind and extras
    def wall(self, w, z0, z1, ops=(), surf='plaster', col=WHITE, paint=1, deep=0.22, u0=0.0, n=0.0):
        us, zs = {u0, u0 + w}, {z0, z1}
        for o in ops:
            us |= {o['u'], o['u'] + o['w']}
            zs |= {o['z'], o['z'] + o['h']}
        us, zs = finer(us), finer(zs)
        for j in range(len(zs) - 1):
            for i in range(len(us) - 1):
                mu, mz = (us[i] + us[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
                if any(o['u'] < mu < o['u'] + o['w'] and o['z'] < mz < o['z'] + o['h'] for o in ops) or us[i + 1] - us[i] < 1e-4 or zs[j + 1] - zs[j] < 1e-4:
                    continue
                self.poly([(us[i], n, zs[j]), (us[i + 1], n, zs[j]), (us[i + 1], n, zs[j + 1]), (us[i], n, zs[j + 1])], surf, col, paint)
        for o in ops:
            self.opening(o, surf, col, paint, o.get('deep', deep), n)

    def opening(self, o, surf, col, paint, d, n):
        u, z, w, h, kind, arch = o['u'], o['z'], o['w'], o['h'], o.get('kind', 'win'), o.get('arch', 0)
        a, b, t = u + w, z + h, n - d
        rc, rp = (col, paint) if not o.get('trim') else (TRIM, 0)
        top = [(u, b), (a, b)]
        if arch:  # the head of the opening is an arc; the corners above it are wall
            k, sp = 8, b - arch
            top = [(u + w / 2 - math.cos(i / k * math.pi) * w / 2, sp + math.sin(i / k * math.pi) * arch) for i in range(k + 1)]
            for i in range(k):
                p, q, c = top[i], top[i + 1], (u, b) if i < k / 2 else (a, b)
                self.poly([(p[0], n, p[1]), (q[0], n, q[1]), (c[0], n, c[1])], surf, col, paint)
        sp = b - arch
        self.poly([(u, n, z), (u, t, z), (u, t, sp), (u, n, sp)], surf, rc, rp)
        self.poly([(a, t, z), (a, n, z), (a, n, sp), (a, t, sp)], surf, rc, rp)
        if z > 0.02:
            self.poly([(u, n, z), (a, n, z), (a, t, z), (u, t, z)], surf, rc, rp)
        for i in range(len(top) - 1):
            p, q = top[i], top[i + 1]
            self.poly([(p[0], t, p[1]), (q[0], t, q[1]), (q[0], n, q[1]), (p[0], n, p[1])], surf, rc, rp)
        if kind == 'open':
            return
        self.win += 1
        if kind == 'door':
            c = o.get('col', WOOD)
            self.poly([(u, t, z), (a, t, z), (a, t, b), (u, t, b)], 'plain', c, o.get('paint', 2))
            for s in (0, 1):
                x0 = u + w * (0.08 + 0.46 * s)
                for k0, k1 in ((0.06, 0.42), (0.48, 0.92)):
                    self.box(x0, x0 + w * 0.38, t, t + 0.035, z + h * k0, z + h * k1, 'plain', c, o.get('paint', 2))
            return
        fc = o.get('frame', WHITE)
        f, g = o.get('bar', 0.065), t + 0.055
        self.poly([(u, t, z), (a, t, z), (a, t, b), (u, t, b)], 'glass', (0, 0, 0), 0, [(0, 0), (1, 0), (1, 1), (0, 1)], self.win)
        for p in ((u, u + f, z, b), (a - f, a, z, b)):
            self.box(p[0], p[1], t, g, p[2], p[3], 'plain', fc, 0, 'bdt')
        for p in ((z, z + f * 1.3), (b - f, b)):
            self.box(u + f, a - f, t, g, p[0], p[1], 'plain', fc, 0, 'blr')
        nu = o.get('cols', 2)
        for i in range(1, nu):
            x = u + w * i / nu
            self.box(x - f * 0.45, x + f * 0.45, t, g, z, b, 'plain', fc, 0, 'bdt')
        for k in o.get('rows', (0.68,)):
            y = z + h * k
            self.box(u, a, t, g - 0.01, y - f * 0.35, y + f * 0.35, 'plain', fc, 0, 'blr')
        if o.get('sill', 1):
            self.box(u - 0.12, a + 0.12, n, n + 0.13, z - 0.1, z, 'stone' if o.get('stone') else 'plaster', o.get('scol', TRIM), 0, 'b')
        if o.get('hood'):
            self.box(u - 0.2, a + 0.2, n, n + 0.2, b + 0.18, b + 0.32, 'plaster', TRIM, 0, 'b')
            self.box(u - 0.1, a + 0.1, n, n + 0.08, b, b + 0.18, 'plaster', TRIM, 0, 'bt')
        if o.get('band'):
            for p in ((u - 0.16, u, z, b), (a, a + 0.16, z, b)):
                self.box(p[0], p[1], n, n + 0.05, p[2], p[3], 'plaster', TRIM, 0, 'bd')
            self.box(u - 0.16, a + 0.16, n, n + 0.05, b, b + 0.17, 'plaster', TRIM, 0, 'b')
        if o.get('shut'):
            sw, shut = w * 0.5, self.r.random()
            for s in (-1, 1):
                x0 = u - sw - 0.03 if s < 0 else a + 0.03
                if shut < 0.16:  # closed over the glass
                    x0 = u if s < 0 else u + sw
                y0, y1, m0 = z + 0.02, b - 0.02, n + 0.01
                self.box(x0, x0 + sw, m0, m0 + 0.05, y0, y1, 'plain', WHITE, 2, 'b')
                k = 7
                for i in range(k):  # slats, each leaning out at its foot
                    q0, q1 = y0 + 0.1 + (y1 - y0 - 0.2) * i / k, y0 + 0.1 + (y1 - y0 - 0.2) * (i + 0.85) / k
                    self.poly([(x0 + 0.07, m0 + 0.09, q0), (x0 + sw - 0.07, m0 + 0.09, q0), (x0 + sw - 0.07, m0 + 0.052, q1), (x0 + 0.07, m0 + 0.052, q1)], 'plain', WHITE, 2)

    # a row of the same opening: cnt of them spread over width w from u0
    @staticmethod
    def row(u0, w, cnt, ow, z, h, **k):
        s = w / cnt
        return [dict(u=u0 + s * (i + 0.5) - ow / 2, z=z, w=ow, h=h, **k) for i in range(cnt)]

    # a balcony with an iron railing or a solid front
    def balcony(self, u0, u1, z, out=0.95, rail='iron', col=TRIM, n=0.0, paint=0):
        self.box(u0, u1, n, n + out, z - 0.18, z, 'plaster', col, paint, 'b')
        if rail == 'iron':
            for x in (u0 + 0.25, u1 - 0.45):
                self.box(x, x + 0.2, n, n + out * 0.7, z - 0.5, z - 0.18, 'plaster', col, paint, 'bt')
            t, N = 0.03, n + out - 0.06
            for y in (0.08, 0.98):
                self.box(u0 + 0.04, u1 - 0.04, N - t, N + t, z + y, z + y + 0.05, 'metal', IRON, 0, '')
                for x in (u0 + 0.05, u1 - 0.11):
                    self.box(x, x + 0.05, n, N, z + y, z + y + 0.05, 'metal', IRON, 0, 'bf')
            k = max(2, round((u1 - u0) / 0.17))
            for i in range(k + 1):
                x = u0 + 0.06 + (u1 - u0 - 0.12) * i / k
                self.box(x - 0.011, x + 0.011, N - 0.011, N + 0.011, z, z + 1.0, 'metal', IRON, 0, 'td')
            for x in (u0 + 0.06, u1 - 0.06):
                for i in range(1, 5):
                    y = n + out * i / 5
                    self.box(x - 0.011, x + 0.011, y - 0.011, y + 0.011, z, z + 1.0, 'metal', IRON, 0, 'td')
        else:
            for p in ((u0, u1, n + out - 0.12, n + out), (u0, u0 + 0.12, n, n + out - 0.12), (u1 - 0.12, u1, n, n + out - 0.12)):
                self.box(p[0], p[1], p[2], p[3], z, z + 0.95, 'plaster', WHITE, 1 if rail == 'wall' else 2, 'd')
            self.box(u0 - 0.03, u1 + 0.03, n + out - 0.16, n + out + 0.04, z + 0.95, z + 1.03, 'plaster', TRIM, 0, '')

    def cornice(self, w, z, out=0.45, h=0.5, u0=0.0, col=TRIM, steps=3, n=0.0):
        for i in range(steps):
            e = out * (i + 1) / steps
            self.box(u0 - e, u0 + w + e, n, n + e, z + h * i / steps, z + h * (i + 1) / steps, 'plaster', col, 0, '')

    # shop front with stall riser, glazing bars, sign board and awning
    def shop(self, u, w, h=3.1, n=0.0, awning=True, sign=hexc(0x3a2c22)):
        d = 1.0
        o = [dict(u=u, z=0.45, w=(w - d) / 2 - 0.1, h=h - 0.95, cols=2, rows=(0.8,), sill=0, frame=DARK, bar=0.06), dict(u=u + (w - d) / 2, z=0.0, w=d, h=h - 0.5, cols=1, rows=(0.82, 0.12), sill=0, frame=DARK, bar=0.09, deep=0.6),
             dict(u=u + (w + d) / 2 + 0.1, z=0.45, w=(w - d) / 2 - 0.1, h=h - 0.95, cols=2, rows=(0.8,), sill=0, frame=DARK, bar=0.06)]
        self.box(u - 0.1, u + w + 0.1, n, n + 0.12, h - 0.42, h + 0.18, 'plain', sign, 0, 'b')
        for i in range(self.r.randint(4, 7)):  # letters, as far as anyone can read them from the street
            x = u + w * (0.24 + 0.075 * i)
            self.box(x, x + w * 0.05, n + 0.12, n + 0.14, h - 0.25, h + 0.02 + 0.03 * (i % 2), 'plain', hexc(0xe6d6a8), 0, 'b')
        if awning:
            k, z0, z1, e = 8, h - 0.75, h - 0.36, 1.25
            for i in range(k):
                x0, x1, c = u + w * i / k, u + w * (i + 1) / k, i % 2
                q = [(x0, n + e, z0), (x1, n + e, z0), (x1, n + 0.13, z1), (x0, n + 0.13, z1)]
                self.poly(q, 'plain', WHITE, 0 if c else 2)
                self.poly([(x1, n + e, z0 - 0.02), (x0, n + e, z0 - 0.02), (x0, n + 0.13, z1 - 0.02), (x1, n + 0.13, z1 - 0.02)], 'plain', WHITE, 0 if c else 2)
                self.poly([(x0, n + e, z0 - 0.2), (x1, n + e, z0 - 0.2), (x1, n + e, z0), (x0, n + e, z0)], 'plain', WHITE, 0 if c else 2)
        return o

    # ---------- roofs, in the plain frame of the house: a rectangle x0..x1, y0..y1
    def slope(self, pts, surf, col, thick=0.16):
        self.poly(pts, surf, col)

    def gable(self, x0, x1, y0, y1, z, h, over=0.45, surf='tiles', col=TILE, wall=(WHITE, 1), low=True, ridge=True):
        """ridge along x"""
        self.at()
        m, k = (y0 + y1) / 2, h / ((y1 - y0) / 2)
        e, X0, X1 = z - over * k, x0 - over * 0.6, x1 + over * 0.6
        t = 0.14
        L = [(X0, -(y0 - over), e), (X1, -(y0 - over), e), (X1, -m, z + h), (X0, -m, z + h)]
        B = [(X1, -(y1 + over), e), (X0, -(y1 + over), e), (X0, -m, z + h), (X1, -m, z + h)]
        up = lambda q: [(p[0], p[1], p[2] + t) for p in q]
        for q in (L, B):
            n = 5  # in courses, so that shade under chimneys and dormers has somewhere to fall
            for i in range(n):
                a, b = i / n, (i + 1) / n
                f = lambda p, r, s: tuple(p[c] + (r[c] - p[c]) * s for c in range(3))
                self.poly(up([f(q[0], q[3], a), f(q[1], q[2], a), f(q[1], q[2], b), f(q[0], q[3], b)]), surf, col)
            self.poly([q[0], q[1], up(q)[1], up(q)[0]], 'plain', TRIM)
            self.poly([q[3], q[2], q[1], q[0]], 'plain', WOOD)
            if low:
                self.lowq(up(q))
        for s, X in ((-1, X0), (1, X1)):  # the edge along the gable
            for q in (L, B):
                i, j = (0, 3) if q[0][0] == X else (1, 2)
                a, b = q[i], q[j]
                f = [a, b, up([b])[0], up([a])[0]]
                self.poly(f if (s > 0) == (q is L) else f[::-1], 'plain', TRIM)
        for X, s in ((x0, -1), (x1, 1)):
            q = [(X, -y0, z), (X, -y1, z), (X, -m, z + h)]
            q = q if s > 0 else q[::-1]
            self.poly(q, 'plaster', wall[0], wall[1])
            if low:
                self.lowq(q, 0.6)
        if ridge:
            for i in range(int((X1 - X0) / 0.45)):
                x = X0 + 0.45 * i
                self.box(x, x + 0.42, -m - 0.13, -m + 0.13, z + h + t - 0.06, z + h + t + 0.09, surf, col, 0, 'd')
        for y in (y0 - over, y1 + over):  # gutters
            self.box(X0, X1, -y - 0.07, -y + 0.07, e - 0.04, e + 0.08, 'metal', hexc(0x7b7d7c), 0, '')

    def hip(self, x0, x1, y0, y1, z, h, over=0.5, surf='tiles', col=TILE, low=True, flat=0.0):
        """flat: the part of the depth that stays level at the top (a mansard)"""
        self.at()
        X0, X1, Y0, Y1, t = x0 - over, x1 + over, y0 - over, y1 + over, 0.14
        d = (Y1 - Y0) / 2 * (1 - flat)
        d = min(d, (X1 - X0) / 2 * (1 - flat * 0.6))
        a, b, c, e = X0 + d, X1 - d, Y0 + d, Y1 - d
        T, Z = z + h, z
        S = [[(X0, -Y0, Z), (X1, -Y0, Z), (b, -c, T), (a, -c, T)], [(X1, -Y0, Z), (X1, -Y1, Z), (b, -e, T), (b, -c, T)],
             [(X1, -Y1, Z), (X0, -Y1, Z), (a, -e, T), (b, -e, T)], [(X0, -Y1, Z), (X0, -Y0, Z), (a, -c, T), (a, -e, T)]]
        for q in S:
            n = 5
            for i in range(n):
                f = lambda p, r, s: tuple(p[k] + (r[k] - p[k]) * s + (t if k == 2 else 0) for k in range(3))
                p = [f(q[0], q[3], i / n), f(q[1], q[2], i / n), f(q[1], q[2], (i + 1) / n), f(q[0], q[3], (i + 1) / n)]
                if math.dist(p[2], p[3]) < 0.01:
                    p = p[:3]
                self.poly(p, surf, col)
            u = [(p[0], p[1], p[2] + t) for p in q]
            self.poly([q[0], q[1], u[1], u[0]], 'plain', TRIM)
            if low:
                self.lowq(u if math.dist(u[2], u[3]) > 0.01 else u[:3])
        self.poly([(X0, -Y1, Z), (X1, -Y1, Z), (X1, -Y0, Z), (X0, -Y0, Z)], 'plain', TRIM)
        if e - c > 0.05 and b - a > 0.05:
            q = [(a, -c, T + t), (b, -c, T + t), (b, -e, T + t), (a, -e, T + t)]
            self.poly(q, 'felt', FELT)
            if low:
                self.lowq(q)
        return a, b, c, e

    def flat(self, x0, x1, y0, y1, z, par=0.9, col=FELT, paint=1, low=True):
        self.at()
        self.poly([(x0, -y0, z), (x1, -y0, z), (x1, -y1, z), (x0, -y1, z)], 'felt', col)
        w = 0.28
        for p in ((x0, x1, -y0 - w, -y0), (x0, x1, -y1, -y1 + w), (x0, x0 + w, -y1 + w, -y0 - w), (x1 - w, x1, -y1 + w, -y0 - w)):
            self.box(*p, z, z + par, 'plaster', WHITE, paint, 'dt')
            self.box(p[0] - 0.05, p[1] + 0.05, p[2] - 0.05, p[3] + 0.05, z + par, z + par + 0.09, 'plaster', TRIM, 0, '')
        if low:
            self.lowq([(x0, -y0, z + par), (x1, -y0, z + par), (x1, -y1, z + par), (x0, -y1, z + par)])

    def chimney(self, x, y, z0, z1, w=0.9, d=0.6, surf='brick', col=hexc(0xa05a42), low=True):
        self.at()
        self.box(x - w / 2, x + w / 2, -y - d / 2, -y + d / 2, z0, z1, surf, col, 0, 'd')
        self.box(x - w / 2 - 0.08, x + w / 2 + 0.08, -y - d / 2 - 0.08, -y + d / 2 + 0.08, z1 - 0.22, z1 - 0.06, 'concrete', CONC, 0, '')
        for i in range(max(1, round(w / 0.45))):
            self.cyl(x - w / 2 + 0.24 + i * 0.42, -y, 0.12, 0.1, z1, z1 + 0.42, 'tiles', TILE, 0, 7)
        if low:
            self.lowbox(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z0, z1 + 0.15, 0.7)

    def lowbox(self, x0, x1, y0, y1, z0, z1, k=1.0, top=True, sides='frbl'):
        o, a = self.o, self.a
        self.at()
        F = {'f': [(x0, -y0, z0), (x1, -y0, z0), (x1, -y0, z1), (x0, -y0, z1)], 'r': [(x1, -y0, z0), (x1, -y1, z0), (x1, -y1, z1), (x1, -y0, z1)],
             'b': [(x1, -y1, z0), (x0, -y1, z0), (x0, -y1, z1), (x1, -y1, z1)], 'l': [(x0, -y1, z0), (x0, -y0, z0), (x0, -y0, z1), (x0, -y1, z1)]}
        for s in sides:
            self.lowq(F[s], k)
        if top:
            self.lowq([(x0, -y0, z1), (x1, -y0, z1), (x1, -y1, z1), (x0, -y1, z1)], k)
        self.o, self.a = o, a

    def dormer(self, x, y, z, w=1.3, h=1.5, back=2.2, arch=0, surf='felt', col=SLATE):
        """a window standing in the roof, its front at y"""
        self.at(x - w / 2 - 0.2, y, z)
        W = w + 0.4
        self.wall(W, 0, h + 0.3, [dict(u=0.2, z=0.12, w=w, h=h, arch=arch, deep=0.12)], 'plaster', TRIM, 0)
        for s, u in ((-1, 0), (1, W)):
            q = [(u, 0, 0), (u, -back, 0), (u, -back, h + 0.3), (u, 0, h + 0.3)]
            self.poly(q if s > 0 else q[::-1], 'plain', col)
        m, r = W / 2, 0.42
        for q in ([(-0.15, 0.15, h + 0.25), (m, 0.15, h + 0.3 + r), (m, -back, h + 0.3 + r), (-0.15, -back, h + 0.25)], [(m, 0.15, h + 0.3 + r), (W + 0.15, 0.15, h + 0.25), (W + 0.15, -back, h + 0.25), (m, -back, h + 0.3 + r)]):
            self.poly(q, surf, col)
            self.poly(q[::-1], 'plain', TRIM)
        self.poly([(0, 0, h + 0.3), (W, 0, h + 0.3), (m, 0, h + 0.3 + r)], 'plaster', TRIM)
        self.lowbox(x - W / 2, x + W / 2, y, y + back, z, z + h + 0.45, 0.9, True, 'frl')
        self.at()

    def downpipe(self, x, y, z, deg=0):
        self.at(x, y, 0, deg)
        self.box(-0.05, 0.05, 0.02, 0.12, 0, z, 'metal', hexc(0x7b7d7c), 0, 'bdt')
        self.at()

    def plinth(self, w, h=0.55, out=0.06, u0=0.0, col=STONE, gaps=()):
        x = u0 - out
        for g in sorted(gaps) + [(u0 + w + out, None)]:
            if g[0] - x > 0.05:
                self.box(x, g[0], 0, out, 0, h, 'stone', col, 0, 'd')
            x = g[1]

    def aircon(self, u, z, n=0.0):
        self.box(u, u + 0.85, n + 0.05, n + 0.4, z, z + 0.6, 'plain', hexc(0xd9d9d4), 0, '')
        self.cyl2(u + 0.32, n + 0.405, z + 0.3, 0.23)

    def cyl2(self, u, n, z, r, col=DARK, k=9):  # a flat disc on a wall
        self.poly([(u + math.cos(i / k * math.tau) * r, n, z + math.sin(i / k * math.tau) * r) for i in range(k)], 'plain', col)
