"""The buildings of Rashadun, after Amman: cut limestone, flat roofs crowded with water tanks, shops under flats downtown, villas in the west,
small unfinished houses on the hills of the east. Drawn after photographs of Khalda, King Talal and King Faisal streets, Jabal Amman and Al Ashrafiyah.
Each stands with its front at y = -d/2 and its middle at 0, 0."""
import math
import shape
from shape import *
from models import side

BUILD = {}
ASH, CREAM, GREYST = 'ashlar', hexc(0xf1e9d8), hexc(0xb9b2a4)
ALU, STEEL, CEMENT, TANK, TIN = hexc(0xd9dad6), hexc(0x55585a), hexc(0xbdb5a5), hexc(0xeeeee8), hexc(0x9fa4a5)
SIGNS = [hexc(c) for c in (0xb3261e, 0x1d5fa8, 0x1f7a4a, 0xe0a81c, 0xf0efe8, 0x7a1f3a, 0x23313d, 0xd9641e)]


def model(f):
    BUILD[f.__name__] = f
    return f


def solid(m, x0, x1, n0, n1, z0, z1, surf=ASH, col=WHITE, paint=1, skip='d', low=0.8, sides='frbl', top=True):
    """a block on the plan, n counted towards the street, with its copy for far off"""
    m.at()
    m.box(x0, x1, n0, n1, z0, z1, surf, col, paint, skip)
    if low:
        m.lowbox(x0, x1, -n1, -n0, z0, z1, low, top, sides)


def win(u, z, w, h, cols=2, **k):  # sliding aluminium window in a plain stone wall
    k = dict(dict(rows=(), bar=0.05, frame=ALU, deep=0.18, scol=TRIM), **k)
    return dict(u=u, z=z, w=w, h=h, cols=cols, **k)


def wins(u0, w, cnt, ow, z, h, **k):
    s = w / cnt
    return [win(u0 + s * (i + 0.5) - ow / 2, z, ow, h, **k) for i in range(cnt)]


def grille(m, o, n=0.0, col=STEEL):  # bars over a ground-floor window
    for i in range(1, 6):
        u = o['u'] + o['w'] * i / 6
        m.box(u - 0.012, u + 0.012, n + 0.02, n + 0.05, o['z'], o['z'] + o['h'], 'metal', col, 0, 'btd')
    for k in (0.3, 0.7):
        m.box(o['u'], o['u'] + o['w'], n + 0.02, n + 0.04, o['z'] + o['h'] * k, o['z'] + o['h'] * k + 0.03, 'metal', col, 0, 'bdlr')


def slab(m, u0, u1, z, out, n=0.0, rail='stone', h=0.95, col=WHITE, paint=1):
    """a balcony the way they are built there: a thick slab with a solid front, or stone below and a rail on top"""
    m.box(u0, u1, n, n + out, z - 0.22, z, 'plaster', TRIM, 0, 'b')
    k = h if rail == 'stone' else 0.45
    for p in ((u0, u1, n + out - 0.12, n + out, 'd'), (u0, u0 + 0.12, n, n + out - 0.12, 'dbf'), (u1 - 0.12, u1, n, n + out - 0.12, 'dbf')):
        if rail != 'bars':
            m.box(*p[:4], z, z + k, ASH, col, paint, p[4])
    if rail == 'stone':
        m.box(u0 - 0.02, u1 + 0.02, n + out - 0.15, n + out + 0.03, z + k, z + k + 0.07, 'plaster', TRIM, 0, 'd')
    else:
        N, b = n + out - 0.06, 0 if rail == 'bars' else k
        m.box(u0, u1, N - 0.02, N + 0.02, z + h, z + h + 0.05, 'metal', STEEL, 0, 'd')
        for u in (u0 + 0.04, u1 - 0.04):
            m.box(u - 0.02, u + 0.02, n, N, z + h, z + h + 0.05, 'metal', STEEL, 0, 'dbf')
        c = max(2, round((u1 - u0) / 0.3))
        for i in range(c + 1):
            u = u0 + 0.05 + (u1 - u0 - 0.1) * i / c
            m.box(u - 0.012, u + 0.012, N - 0.012, N + 0.012, z + b, z + h, 'metal', STEEL, 0, 'tdb')


def script(m, u, w, z, h, n, col):
    """a line of writing as the eye takes it in from the street: a joined base line, tall strokes and dots, right to left"""
    x, r = u + w, m.r
    while x > u + 0.3:
        l = min(x - u, r.uniform(0.5, 1.2))
        m.box(x - l, x, n, n + 0.02, z + h * 0.3, z + h * 0.44, 'plain', col, 0, 'btdlr')
        for _ in range(max(1, round(l / 0.4))):
            a = x - r.uniform(0.08, l - 0.05)
            m.box(a - 0.06, a, n, n + 0.02, z + h * 0.3, z + h * r.choice((0.7, 0.95, 0.95)), 'plain', col, 0, 'btdlr')
        if r.random() < 0.7:
            a = x - r.uniform(0.1, l)
            m.box(a - 0.09, a, n, n + 0.02, z + h * 0.1, z + h * 0.2, 'plain', col, 0, 'btdlr')
        x -= l + 0.16


def shops(m, u0, u1, cnt, h=3.5, n=0.0):
    """shop fronts under a row of painted signs, some with the shutter down. Gives the openings for the wall"""
    ops, s = [], (u1 - u0) / cnt
    for i in range(cnt):
        a, b, r = u0 + s * i + 0.22, u0 + s * (i + 1) - 0.22, m.r
        c = r.choice(SIGNS)
        m.box(a - 0.1, b + 0.1, n, n + 0.22, h - 0.75, h + 0.1, 'plain', c, r.choice((0, 0, 2)), 'b')
        script(m, a + (b - a) * 0.16, (b - a) * 0.68, h - 0.66, 0.66, n + 0.22, hexc(0x26292c) if sum(c) > 1.9 else hexc(0xf6f2e6))
        if r.random() < 0.3:  # closed
            ops.append(dict(u=a, z=0, w=b - a, h=h - 0.75, kind='open', deep=0.2))
            for k in range(7):
                z0, z1 = (h - 0.75) * k / 7, (h - 0.75) * (k + 1) / 7
                m.poly([(a, n - 0.2, z0), (b, n - 0.2, z0), (b, n - 0.14, z1), (a, n - 0.14, z1)], 'metal', TIN)
        else:
            d = 1.1
            ops += [dict(u=a, z=0.35, w=b - a - d - 0.12, h=h - 1.1, cols=2, rows=(), sill=0, frame=DARK, bar=0.05), dict(u=b - d, z=0, w=d, h=h - 0.75, cols=1, rows=(0.82,), sill=0, frame=DARK, bar=0.08, deep=0.5)]
        if r.random() < 0.6:  # awning
            z0, z1, e = h - 1.15, h - 0.75, 1.3
            q = [(a, n + e, z0), (b, n + e, z0), (b, n + 0.05, z1), (a, n + 0.05, z1)]
            m.poly(q, 'plain', WHITE, 2)
            m.poly([(p[0], p[1], p[2] - 0.03) for p in q[::-1]], 'plain', WHITE, 2)
            m.poly([(a, n + e, z0 - 0.22), (b, n + e, z0 - 0.22), (b, n + e, z0), (a, n + e, z0)], 'plain', WHITE, 2)
    return ops


def dish(m, x, n, z, r=0.55):
    m.at()
    m.cyl(x, n, 0.04, 0.04, z, z + 0.7, 'metal', STEEL, 0, 4, False)
    k, t, c = 9, math.radians(50), (x, n, z + 0.95)
    ring = [(c[0] + math.cos(a) * r, c[1] + math.sin(a) * r * math.sin(t), c[2] + math.sin(a) * r * math.cos(t)) for a in (i / k * math.tau for i in range(k))]
    mid = (c[0], c[1] - 0.16, c[2] - 0.13)
    for i in range(k):
        a, b = ring[i], ring[(i + 1) % k]
        m.poly([mid, b, a], 'metal', ALU)
        m.poly([(q[0], q[1] - 0.02, q[2] - 0.02) for q in (mid, a, b)], 'metal', TIN)


def tanks(m, x, n, z, cnt, big=0.62, dark=0.15):
    """a row of water tanks on a steel stand"""
    s = big * 2 + 0.18
    m.at()
    m.box(x - 0.1, x + s * cnt, n - big, n + big, z + 0.55, z + 0.65, 'metal', STEEL, 0, '')
    for i in range(cnt + 1):
        u = min(x + s * i, x + s * cnt - 0.12)
        for v in (n - big + 0.05, n + big - 0.12):
            m.box(u, u + 0.07, v, v + 0.07, z, z + 0.55, 'metal', STEEL, 0, 'td')
    for i in range(cnt):
        c, cx = TANK if m.r.random() > dark else DARK, x + s * (i + 0.5) - 0.05
        m.cyl(cx, n, big, big, z + 0.65, z + 1.75, 'plain', c, 0, 9, False)
        m.cyl(cx, n, big, big * 0.35, z + 1.75, z + 1.98, 'plain', c, 0, 9)
    m.lowbox(x, x + s * cnt - 0.1, -n - big, -n + big, z + 0.6, z + 1.9, 0.6)


def solar(m, x, n, z):
    m.at()
    q = [(x, n + 0.7, z + 0.25), (x + 2, n + 0.7, z + 0.25), (x + 2, n - 0.6, z + 1.25), (x, n - 0.6, z + 1.25)]
    m.poly(q, 'plain', hexc(0x17233f))
    m.poly([(p[0], p[1], p[2] - 0.04) for p in q[::-1]], 'plain', TIN)
    for u in (x + 0.1, x + 1.85):
        m.box(u, u + 0.05, n - 0.65, n - 0.6, z, z + 1.3, 'metal', STEEL, 0, 'td')
    m.box(x, x + 2, n - 1.05, n - 0.62, z + 1.2, z + 1.65, 'plain', TANK, 0, '')


def roof(m, w, d, z, stair=(0.12, -0.22), cnt=3, h=0.95, second=0, sun=True):
    """parapet, stair room, tanks, solar heater, dishes. stair: where on the roof, as parts of its width and depth"""
    m.flat(-w / 2, w / 2, -d / 2, d / 2, z, h, hexc(0xb9b2a3), 1, False)
    x, n = stair[0] * w, stair[1] * d
    solid(m, x - 1.9, x + 1.9, n - 2.2, n + 2.2, z, z + 2.8)
    m.box(x - 2.05, x + 2.05, n - 2.35, n + 2.35, z + 2.8, z + 2.98, 'concrete', TRIM, 0, '')
    m.box(x - 0.45, x + 0.45, n + 2.2, n + 2.24, z, z + 2.0, 'metal', STEEL, 0, 'bd')
    tanks(m, -w / 2 + 1.2, d * 0.26, z, cnt)
    if second:
        tanks(m, x - 1.7, n, z + 2.98, second, 0.55)
    if sun:
        solar(m, w / 2 - 3.6, d * 0.22, z)
    for i in range(3):
        dish(m, -w * 0.32 + i * w * 0.2, -d * 0.36 + (i % 2) * 1.4, z)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + h, 1, True)


def rebar(m, pts, z, h=1.0):  # columns left standing for the floor that will come one day
    m.at()
    for x, n in pts:
        m.box(x - 0.17, x + 0.17, n - 0.17, n + 0.17, z, z + h, 'concrete', CEMENT, 0, 'd')
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            m.box(x + a * 0.11 - 0.012, x + a * 0.11 + 0.012, n + b * 0.11 - 0.012, n + b * 0.11 + 0.012, z + h, z + h + 0.75 + 0.2 * m.r.random(), 'metal', hexc(0x6b4a38), 0, 'td')


def plainside(m, k, w, d, z, floors, H, cols, surf=ASH, col=WHITE, paint=1, w1=1.2, z0=1.0, h=1.3):
    L = (w, d, w, d)[k]
    side(m, k, w, d).wall(L, 0, z, sum([wins(0.4, L - 0.8, cols, w1, z0 + f * H, h) for f in range(floors)], []), surf, col, paint)


# ---------- west: flats
@model
def arcs(m):  # five floors, loggias under wide arches, as in Khalda
    w, d, H = 21.0, 17.0, 3.2
    z = H * 5 + 0.4
    side(m, 0, w, d)
    ops = [dict(u=9.6, z=0.4, w=1.8, h=2.5, kind='door', col=DARK, paint=0, trim=1)]
    for f in range(5):
        a = f * H + 0.4
        ops += [dict(u=u, z=a + 0.95, w=4.4, h=1.95 if f else 1.9, arch=0.95 if f in (1, 2, 3, 4) else 0, kind='open', deep=1.5) for u in (1.6, 15.0)]
        ops += [win(u, a + 1.0, 1.2, 1.35) for u in (7.3, 12.5)] + ([win(9.9, a - 0.9, 1.2, 1.5, cols=1)] if f else [])
    m.wall(w, 0, z, ops, ASH)
    for f in range(5):
        a = f * H + 0.4
        for u in (1.6, 15.0):  # the room behind the loggia
            m.wall(4.4, a + 0.95, a + 2.9, [win(u + 0.7, a + 0.95, 3.0, 1.85, cols=3, sill=0, frame=DARK)], 'plaster', CREAM, 0, 0.1, u, -1.5)
        m.box(0, w, 0, 0.07, a + 3.05, a + 3.25, 'plaster', TRIM, 0, 'b')
        if f:
            m.aircon(6.35, a + 0.5)
    m.plinth(w, 0.4, gaps=[(9.4, 11.6)], col=GREYST)
    for u in (0, w - 0.7):
        m.box(u, u + 0.7, 0, 0.14, 0, z, 'stone', TRIM, 0, 'bd')
    m.box(9.0, 12.0, 0, 1.6, 3.0, 3.2, 'concrete', TRIM, 0, 'b')
    for k in (1, 3):
        plainside(m, k, w, d, z, 5, H, 3, z0=1.4)
        for f in range(1, 5, 2):
            m.aircon(4.9, f * H + 1.0)
    plainside(m, 2, w, d, z, 5, H, 5, z0=1.4)
    m.cornice(w, z - 0.2, 0.25, 0.3, steps=2)
    side(m, 0, w, d).cornice(w, z - 0.2, 0.25, 0.3, steps=2)
    roof(m, w, d, z, cnt=4, second=2)


@model
def tower(m):  # six floors of new flats over a parking floor: glass-fronted balconies, a dark stone strip, a pergola on the roof
    w, d, H = 24.0, 18.0, 3.25
    z, DK = H * 6 + 3.0, hexc(0x8a7d6b)
    for k in (0, 2):
        side(m, k, w, d)
        park = [dict(u=u, z=0, w=4.6, h=2.6, kind='open', deep=0.4) for u in (0.6, 5.8, 13.6, 18.8)]
        m.wall(w, 0, 3.0, park + [dict(u=10.9, z=0, w=2.2, h=2.5, cols=2, sill=0, frame=DARK, rows=())], 'stone', DK, 0)
        ops = []
        for f in range(6):
            a = 3.0 + f * H
            ops += [win(u, a + 0.1, 3.2, 2.35, cols=3, sill=0, frame=DARK, deep=0.25) for u in (1.2, 19.6)] + [win(u, a + 0.95, 1.5, 1.45, frame=DARK) for u in (6.0, 16.5)]
        m.wall(w, 3.0, z, ops, ASH)
        m.box(9.2, 14.8, 0, 0.5, 3.0, z + 1.6, 'stone', DK, 0, 'bd')
        for f in range(6):
            a = 3.0 + f * H
            for i in range(2):
                u = 9.9 + i * 2.4
                m.poly([(u, 0.52, a + 0.5), (u + 1.8, 0.52, a + 0.5), (u + 1.8, 0.52, a + 2.7), (u, 0.52, a + 2.7)], 'glass', (0, 0, 0), 0, [(0, 0), (1, 0), (1, 1), (0, 1)], 900 + k * 20 + f * 2 + i)
                m.box(u - 0.05, u + 1.85, 0.5, 0.56, a + 1.7, a + 1.76, 'plain', DARK, 0, 'b')
            for u0, u1 in ((0.5, 5.2), (18.8, 23.5)):
                m.box(u0, u1, 0, 1.5, a - 0.2, a + 0.02, 'plaster', TRIM, 0, 'b')
                for p in ((u0, u1, 1.42, 1.46), (u0, u0 + 0.04, 0, 1.42), (u1 - 0.04, u1, 0, 1.42)):
                    m.box(*p, a + 0.05, a + 0.95, 'plain', hexc(0x7f979a), 0, 'd' if p[3] - p[2] < 0.1 else 'tdfb')
                m.box(u0, u1, 1.39, 1.49, a + 0.95, a + 1.01, 'metal', ALU, 0, 'd')
        m.at()
    for k in (1, 3):
        side(m, k, w, d)
        m.wall(d, 0, 3.0, [dict(u=u, z=0, w=4.6, h=2.6, kind='open', deep=0.4) for u in (1.0, 6.7, 12.4)], 'stone', DK, 0)
        m.wall(d, 3.0, z, sum([wins(1, d - 2, 4, 1.4, 4.0 + f * H, 1.4, frame=DARK) for f in range(6)], []), ASH)
    m.at()  # the dark behind the pillars
    m.box(-w / 2 + 0.4, w / 2 - 0.4, -d / 2 + 0.4, d / 2 - 0.4, 0, 2.95, 'concrete', hexc(0x4d4a45), 0, 'td')
    roof(m, w, d, z, (0.0, -0.05), 4, 1.1, 2)
    m.at()
    for x in (-w / 2 + 1.0, -w / 2 + 6.0):  # pergola
        for n in (-d / 2 + 1.0, -d / 2 + 5.0):
            m.box(x, x + 0.18, n, n + 0.18, z, z + 2.6, 'plain', WOOD, 0, 'd')
    for i in range(9):
        m.box(-w / 2 + 0.7, -w / 2 + 6.5, -d / 2 + 0.8 + i * 0.55, -d / 2 + 0.92 + i * 0.55, z + 2.6, z + 2.78, 'plain', WOOD, 0, 'lr')


@model
def older(m):  # four floors from the eighties, deep corner balconies with solid fronts
    w, d, H = 17.0, 15.0, 3.15
    z = H * 4 + 0.5
    side(m, 0, w, d)
    ops, G = [dict(u=7.6, z=0.3, w=1.8, h=2.4, kind='door', col=STEEL, paint=0)], []
    for f in range(4):
        a = f * H + 0.5
        ops += [win(u, a + 0.05, 2.0, 2.2, sill=0) for u in (1.2, 13.8)] + [win(u, a + 0.9, 1.4, 1.35, band=1) for u in (4.4, 11.2)] + ([win(8.0, a - 0.6, 1.0, 1.2, cols=1)] if f else [])
        if not f:
            G = [o for o in ops if o['z'] > 1.3]
    m.wall(w, 0, z, ops, ASH)
    for o in G:
        grille(m, o)
    for f in range(4):
        a = f * H + 0.5
        for u0, u1 in ((0.0, 3.9), (13.1, 17.0)):
            slab(m, u0, u1, a, 1.4, rail='stone' if f % 2 == 0 else 'half')
        if f:
            m.aircon(6.4, a + 0.2)
            m.aircon(9.9, a + 0.2) if f == 2 else None
    m.box(6.9, 10.1, 0, 1.3, 2.85, 3.0, 'concrete', TRIM, 0, 'b')
    for k in (1, 3):
        plainside(m, k, w, d, z, 4, H, 3, z0=1.45)
    plainside(m, 2, w, d, z, 4, H, 4, z0=1.45)
    for f in range(1, 4):
        slab(m, 1.0, 4.4, f * H + 0.5, 1.1, rail='half')
    roof(m, w, d, z, (-0.14, -0.2), 4)


@model
def villa(m):  # stepped cornices, tall windows, a porch: the white villas of Khalda and Abdoun
    w, d, z = 18.0, 14.0, 7.6
    side(m, 0, w, d)
    ops = [dict(u=8.1, z=0.6, w=1.8, h=2.7, kind='door', col=WOOD, paint=0, trim=1)] + [win(u, 1.3, 1.5, 2.0, band=1, cols=2) for u in (1.4, 4.6, 12.0, 15.1)] + [win(u, 4.9, 1.5, 1.7, band=1) for u in (1.4, 4.6, 12.0, 15.1)] + [win(7.6, 4.5, 2.8, 2.3, cols=3, sill=0, trim=1)]
    m.wall(w, 0, z, ops, ASH)
    m.plinth(w, 0.6, gaps=[(6.0, 12.0)], col=GREYST)
    for i in range(4):
        m.box(6.0 + i * 0.1, 12.0 - i * 0.1, 0, 3.4 - i * 0.35, i * 0.15, i * 0.15 + 0.15, 'stone', TRIM, 0, 'bd')
    for u in (6.6, 8.0, 10.0, 11.4):
        m.cyl(u, 2.0, 0.2, 0.17, 0.6, 3.7, 'stone', TRIM, 0, 9, False)
    m.box(6.1, 11.9, 0, 2.4, 3.7, 4.1, 'plaster', TRIM, 0, 'b')
    m.balcony(6.05, 11.95, 4.12, 2.46)
    m.lowbox(-w / 2 + 6.1, -w / 2 + 11.9, -d / 2 - 2.4, -d / 2, 3.6, 4.6, 0.8, True, 'frl')
    for k in (0, 1, 2, 3):
        L = (w, d, w, d)[k]
        if k:
            side(m, k, w, d).wall(L, 0, z, wins(0.5, L - 1, 3 if k % 2 else 4, 1.4, 1.4, 1.7, band=1) + wins(0.5, L - 1, 3 if k % 2 else 4, 1.4, 4.9, 1.6, band=1), ASH)
        side(m, k, w, d)
        m.box(0, L, 0, 0.1, 4.0, 4.25, 'plaster', TRIM, 0, 'b')
        for i, e in enumerate((0.12, 0.3, 0.5)):
            m.box(-e, L + e, 0, e, z - 0.75 + i * 0.25, z - 0.5 + i * 0.25, 'plaster', TRIM, 0, '')
        m.box(-0.06, L + 0.06, 0, 0.06, z + 0.75, z + 0.95, 'plaster', TRIM, 0, 'b')
    roof(m, w, d, z, (0.0, -0.1), 3, 0.95, 0)
    m.at()
    solid(m, -6.5, 6.5, -5.5, -1.5, z, z + 3.0, low=0.7)
    m.box(-6.8, 6.8, -5.8, -1.2, z + 3.0, z + 3.22, 'plaster', TRIM, 0, '')


@model
def tiled(m):  # a villa with a red roof and an arched veranda
    w, d, z = 16.0, 13.0, 6.9
    side(m, 0, w, d)
    ar = [dict(u=0.7 + i * 2.75, z=0.5, w=2.25, h=2.6, arch=1.1, kind='open', deep=0.35) for i in range(3)]
    m.wall(w, 0, z, ar + [win(10.4, 1.3, 1.9, 1.6, band=1, cols=3), win(13.3, 1.3, 1.3, 1.6, band=1)] + wins(0.5, w - 1, 5, 1.35, 4.4, 1.6, band=1), ASH)
    m.wall(8.6, 0.5, 3.4, [dict(u=4.0, z=0.5, w=1.2, h=2.3, kind='door', trim=1), win(1.0, 0.9, 1.6, 1.8), win(6.3, 0.9, 1.6, 1.8)], 'plaster', CREAM, 0, 0.12, 0.3, -2.2)
    m.box(0.3, 8.9, -2.2, -0.35, 0.4, 0.52, 'stone', TRIM, 0, 'bdlrf')
    m.poly([(0.3, -2.2, 3.35), (8.9, -2.2, 3.35), (8.9, -0.35, 3.35), (0.3, -0.35, 3.35)], 'plaster', TRIM)
    for u, s in ((0.3, 1), (8.9, -1)):
        m.poly([(u, -0.35, 0.4), (u, -2.2, 0.4), (u, -2.2, 3.4), (u, -0.35, 3.4)][::s], 'plaster', CREAM)
    m.plinth(w, 0.5, col=GREYST)
    for i in range(3):
        m.box(3.4, 6.0, 0, 1.2 - i * 0.35, i * 0.16, i * 0.16 + 0.16, 'stone', TRIM, 0, 'bd')
    m.box(0, w, 0, 0.09, 3.75, 3.95, 'plaster', TRIM, 0, 'b')
    for k in (1, 2, 3):
        L = (w, d, w, d)[k]
        side(m, k, w, d).wall(L, 0, z, wins(0.4, L - 0.8, 3 if k % 2 else 4, 1.3, 1.3, 1.5) + wins(0.4, L - 0.8, 3 if k % 2 else 4, 1.3, 4.4, 1.5), ASH)
        m.box(0, L, 0, 0.09, 3.75, 3.95, 'plaster', TRIM, 0, 'b')
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 2.7, 0.7, 'tiles', hexc(0xa8472f))
    m.chimney(3.4, 2.2, z + 1.0, z + 3.6, 0.9, 0.7, 'stone', TRIM)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def dar(m):  # the old houses of Jabal Amman: hammered stone, three tall arches over the door, iron rail, red pyramid roof
    w, d, z, S = 14.0, 12.0, 8.4, hexc(0xe3d2ae)
    side(m, 0, w, d)
    trio = [dict(u=5.0 + i * 1.4, z=4.75, w=1.2, h=2.75, arch=0.6, cols=2, rows=(0.6,), sill=0, frame=hexc(0x4f6f5c), trim=1) for i in range(3)]
    sides_ = [dict(u=u, z=zz, w=1.15, h=2.1, arch=0.35, cols=2, rows=(0.62,), frame=hexc(0x4f6f5c), trim=1, shut=1 if zz > 4 else 0) for u in (1.5, 11.35) for zz in (1.2, 5.1)]
    m.wall(w, 0, z, trio + sides_ + [dict(u=6.1, z=0.3, w=1.8, h=2.9, arch=0.9, kind='door', trim=1)], ASH, S, 0, 0.32)
    m.balcony(4.6, 9.4, 4.55, 1.3)
    m.plinth(w, 0.5, gaps=[(5.8, 8.2)], col=GREYST)
    m.box(5.7, 8.3, 0, 0.9, 0, 0.16, 'stone', TRIM, 0, 'bd')
    m.box(5.9, 8.1, 0, 0.5, 0.16, 0.32, 'stone', TRIM, 0, 'bd')
    for k in range(4):
        L = (w, d, w, d)[k]
        side(m, k, w, d)
        if k:
            m.wall(L, 0, z, [dict(o, arch=0.35, rows=(0.62,), frame=hexc(0x4f6f5c), trim=1) for zz in (1.2, 5.1) for o in m.row(0.5, L - 1, 3, 1.15, zz, 2.1)], ASH, S, 0, 0.3)
        m.box(0, L, 0, 0.1, 4.2, 4.42, 'stone', TRIM, 0, 'b')
        for i in range(10):
            for u in ((0, 0.6 - 0.2 * (i % 2)), (L - 0.6 + 0.2 * (i % 2), L)):
                m.box(u[0], u[1], 0, 0.05, 0.1 + i * 0.83, 0.86 + i * 0.83, 'stone', TRIM, 0, 'b')
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 2.9, 0.55, 'tiles', hexc(0xb0563a))
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


# ---------- east: small houses that grow a floor at a time
@model
def hill(m):  # three floors, stone in front and bare cement at the sides, columns waiting on the roof
    w, d, H = 11.0, 12.0, 3.05
    z = H * 3 + 0.2
    side(m, 0, w, d)
    ops = [dict(u=0.9, z=0.1, w=1.2, h=2.2, kind='door', col=hexc(0x3f6f62), paint=0)] + [win(u, 1.0, 1.4, 1.25) for u in (3.2, 7.6)]
    for f in (1, 2):
        ops += [win(1.0, f * H + 1.1, 1.4, 1.25), win(4.6, f * H + 0.25, 1.9, 2.1, sill=0), win(8.2, f * H + 1.1, 1.5, 1.25)]
    m.wall(w, 0, z, ops, ASH)
    for o in ops[1:3]:
        grille(m, o)
    slab(m, 3.4, 7.8, H + 0.2, 1.2, rail='stone')
    slab(m, 3.4, 7.8, 2 * H + 0.2, 1.2, rail='bars')
    m.aircon(6.9, 2 * H + 1.5)
    for k in (1, 2, 3):
        plainside(m, k, w, d, z, 3, H, 2, 'concrete', CEMENT, 0, 1.0, 1.2, 1.1)
    roof(m, w, d, z, (0.2, -0.24), 3, 0.7, 0, False)
    rebar(m, [(-4.9, 5.3), (0, 5.3), (4.9, 5.3), (-4.9, 0.4), (-4.9, -5.3)], z, 1.3)


@model
def small(m):  # two floors and a room on the roof, with a stair up the outside
    w, d, H = 10.0, 10.0, 3.0
    z = H * 2 + 0.2
    side(m, 0, w, d)
    ops = [dict(u=4.2, z=0.1, w=1.1, h=2.15, kind='door', col=hexc(0x5a6f86), paint=0), win(1.4, 1.0, 1.4, 1.2), win(6.9, 1.0, 1.4, 1.2), win(1.4, 4.2, 1.4, 1.2), win(4.0, 3.35, 1.6, 2.05, sill=0), win(7.2, 4.2, 1.4, 1.2)]
    m.wall(w, 0, z, ops, ASH)
    for o in ops[1:3]:
        grille(m, o)
    slab(m, 3.2, 6.6, H + 0.2, 1.0, rail='bars')
    for k in (2, 3):
        plainside(m, k, w, d, z, 2, H, 2, 'plaster', WHITE, 1, 1.0, 1.2, 1.1)
    side(m, 1, w, d).wall(d, 0, z, [dict(u=8.1, z=3.2, w=1.0, h=2.1, kind='door', col=STEEL, paint=0), win(3.0, 4.1, 1.0, 1.1)], 'plaster', WHITE, 1)
    for i in range(16):  # the stair
        m.box(1.2 + i * 0.4, 1.62 + i * 0.4, 0, 1.0, max(0, i * 0.19 - 0.25), i * 0.19 + 0.19, 'concrete', CEMENT, 0, 'b')
    m.box(7.6, 9.4, 0, 1.0, 2.98, 3.2, 'concrete', CEMENT, 0, 'b')
    m.flat(-w / 2, w / 2, -d / 2, d / 2, z, 0.75, hexc(0xb9b2a3), 1, False)
    solid(m, -0.4, w / 2 + 0.07, -d / 2 - 0.07, 0.6, z, z + 2.8, 'plaster')
    m.box(-0.6, w / 2 + 0.15, -d / 2 - 0.15, 0.8, z + 2.8, z + 2.95, 'concrete', CEMENT, 0, '')
    m.box(1.2, 2.2, 0.6, 0.64, z, z + 2.0, 'metal', STEEL, 0, 'bd')
    tanks(m, -w / 2 + 0.9, -d * 0.3, z, 2)
    tanks(m, 1.0, -2.6, z + 2.95, 2, 0.55)
    dish(m, -3.2, 2.6, z)
    dish(m, 3.9, -0.6, z + 2.95)
    rebar(m, [(-4.6, 4.6), (4.6, 4.6)], z, 1.0)
    m.at()  # washing on a line
    for i in range(6):
        c = m.r.choice([WHITE, hexc(0x7f9fc0), hexc(0xb05a4a), hexc(0xd8c070), hexc(0x4a5a6a)])
        q = [(-4.2 + i * 0.62, 3.4, z + 0.95), (-3.7 + i * 0.62, 3.4, z + 0.95), (-3.7 + i * 0.62, 3.4, z + 1.7), (-4.2 + i * 0.62, 3.4, z + 1.7)]
        m.poly(q, 'plain', c)
        m.poly([(p[0], p[1] - 0.04, p[2]) for p in q[::-1]], 'plain', c)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + 0.75)


@model
def stack(m):  # four floors, each a little different, half of the balconies closed in with metal and glass
    w, d, H = 13.0, 12.0, 3.05
    z = H * 4 + 0.2
    side(m, 0, w, d)
    ops = [dict(u=5.9, z=0.1, w=1.2, h=2.2, kind='door', col=STEEL, paint=0), win(1.6, 1.0, 1.6, 1.2), win(9.6, 1.0, 1.6, 1.2)]
    for f in (1, 2, 3):
        a = f * H + 0.2
        ops += [win(1.9, a + 0.05, 1.8, 2.1, sill=0), win(5.9, a + 0.95, 1.1, 1.2), win(9.0, a + 0.05, 1.8, 2.1, sill=0)]
    m.wall(w, 0, z, ops, ASH)
    for o in ops[1:3]:
        grille(m, o)
    for f in (1, 2, 3):
        a = f * H + 0.2
        slab(m, 0.4, 5.2, a, 1.25, rail='stone' if f != 2 else 'half')
        slab(m, 7.8, 12.6, a, 1.25, rail='stone' if f != 3 else 'bars')
    for u0, a in ((0.4, H + 0.2), (7.8, 2 * H + 0.2)):  # the closed ones
        m.box(u0 + 0.02, u0 + 4.78, 1.13, 1.2, a + 2.3, a + 2.6, 'metal', TIN, 0, 'b')
        for i in range(4):
            u = u0 + 0.1 + i * 1.17
            m.poly([(u, 1.16, a + 1.02), (u + 1.05, 1.16, a + 1.02), (u + 1.05, 1.16, a + 2.3), (u, 1.16, a + 2.3)], 'glass', (0, 0, 0), 0, [(0, 0), (1, 0), (1, 1), (0, 1)], 900 + i + int(a))
            m.box(u - 0.1, u, 1.12, 1.2, a + 1.0, a + 2.3, 'metal', ALU, 0, 'btd')
        for u in (u0 + 0.02, u0 + 4.7):
            m.box(u, u + 0.08, 0, 1.13, a + 1.0, a + 2.6, 'metal', ALU, 0, 'bdf')
        m.box(u0, u0 + 4.8, 0, 1.22, a + 2.6, a + 2.66, 'metal', TIN, 0, 'b')
    m.aircon(5.9, 2 * H + 0.4)
    m.aircon(5.9, 3 * H + 0.4)
    for k in (1, 2, 3):
        plainside(m, k, w, d, z, 4, H, 2 if k % 2 else 3, 'plaster', WHITE, 1, 1.0, 1.2, 1.15)
    roof(m, w, d, z, (0.18, -0.22), 4, 0.8, 2, False)
    rebar(m, [(-5.9, 5.3), (-5.9, -5.3)], z, 1.1)


# ---------- downtown
@model
def souq(m):  # King Talal street: shops, stone gone grey, balconies one over the other, units in the windows
    w, d, z, H = 16.0, 14.0, 16.2, 3.1
    side(m, 0, w, d)
    g = shops(m, 0, w, 4)
    ops = []
    for f in range(4):
        a = 4.0 + f * H
        ops += [win(1.0, a + 0.75, 1.5, 1.6, band=1), win(4.6, a + 0.1, 1.5, 2.3, sill=0), win(9.9, a + 0.1, 1.5, 2.3, sill=0), win(13.4, a + 0.75, 1.5, 1.6, band=1), win(7.4, a + 0.9, 1.2, 1.4)]
    m.wall(w, 0, 4.0, g, 'stone', GREYST, 0)
    m.wall(w, 4.0, z, ops, ASH)
    m.box(0, w, 0, 0.35, 3.75, 4.0, 'concrete', TRIM, 0, 'b')
    for f in range(4):
        a = 4.0 + f * H
        slab(m, 3.6, 6.9, a, 1.15, rail='stone' if f % 2 == 0 else 'bars')
        slab(m, 9.1, 12.4, a, 1.15, rail='stone' if f % 2 else 'half')
        for u in (2.6, 12.55) if f % 2 else (7.5, 14.95):
            m.aircon(u, a + 0.35 if u != 7.5 else a + 0.25)
    m.box(0.2, 2.7, 0, 0.12, 6.75, 7.05, 'plain', SIGNS[1], 0, 'b')
    m.box(13.1, 15.4, 0, 0.12, 9.8, 10.15, 'plain', SIGNS[2], 0, 'b')
    m.cornice(w, z - 0.2, 0.3, 0.3, steps=2)
    for k in (1, 3):
        plainside(m, k, w, d, z, 5, H, 1, 'concrete', CEMENT, 0)
    plainside(m, 2, w, d, z, 5, H, 4, 'concrete', CEMENT, 0)
    roof(m, w, d, z, (0.1, -0.2), 4, 0.9, 2, False)


@model
def khan(m):  # three floors from the thirties: shops, tall arched windows with shutters, one long iron balcony
    w, d, z = 13.0, 13.0, 12.4
    side(m, 0, w, d)
    m.wall(w, 0, 4.1, shops(m, 0, w, 3, 3.6), ASH)
    ops = [dict(o, trim=1, arch=0.55, rows=(0.55,), frame=hexc(0x6b5138), sill=0, shut=1) for o in m.row(0.3, w - 0.6, 4, 1.15, 4.45, 2.7)] + [dict(o, trim=1, arch=0.3, rows=(0.6,), frame=hexc(0x6b5138), shut=1) for o in m.row(0.3, w - 0.6, 4, 1.15, 8.9, 2.1)]
    m.wall(w, 4.1, z, ops, ASH, WHITE, 1, 0.28)
    m.box(0, w, 0, 0.18, 3.85, 4.1, 'stone', TRIM, 0, 'b')
    m.balcony(3.0, 10.0, 4.35, 1.1)
    m.box(0, w, 0, 0.12, 8.0, 8.22, 'stone', TRIM, 0, 'b')
    m.cornice(w, z - 0.35, 0.4, 0.45)
    for k in (1, 3):
        plainside(m, k, w, d, z, 3, 4.1, 2, z0=1.4, h=1.5)
    plainside(m, 2, w, d, z, 3, 4.1, 3, z0=1.4, h=1.5)
    roof(m, w, d, z, (0.15, -0.2), 3, 0.8, 0, False)


@model
def qaws(m):  # the round corners of King Faisal square: fronts to the street at -y and at +x
    w, d, z, c, H = 20.0, 20.0, 20.0, 7.0, 3.2
    lv = [4.0 + f * H for f in range(5)]
    for k in (0, 1):
        side(m, k, w, d)
        L, u0 = (w - c, 0) if k == 0 else (d - c, c)
        m.wall(L, 0, 4.0, shops(m, u0, u0 + L, 3), 'stone', GREYST, 0, u0=u0)
        ops = []
        for f, a in enumerate(lv):
            ops += [win(o['u'], a + 0.7, 1.4, 1.65, band=1) for o in m.row(u0, L, 4, 1.4, 0, 1)]
        m.wall(L, 4.0, z, ops, ASH, u0=u0)
        for a in lv:
            m.box(u0, u0 + L, 0, 0.12, a - 0.12, a + 0.1, 'plaster', TRIM, 0, 'b')
        for f in (1, 2, 3):
            slab(m, u0 + L * 0.27, u0 + L * 0.73, lv[f], 0.9, rail='bars')
            m.aircon(u0 + 0.2 + (f * 3.4) % 9, lv[f] + 2.4)
        m.box(u0, u0 + L, 0, 0.4, z - 0.25, z + 0.05, 'plaster', TRIM, 0, 'b')
        m.box(u0, u0 + L, -0.28, 0, z, z + 0.95, ASH, WHITE, 1, 'dl' if k == 0 else 'dr')
    cx, cy, n = w / 2 - c, -d / 2 + c, 8
    p = lambda a, r, zz: (cx + math.cos(a) * r, -(cy + math.sin(a) * r), zz)
    rim = [(-w / 2, d / 2), (-w / 2, -d / 2), ]
    for i in range(n):
        a0, a1 = -math.pi / 2 + i / n * math.pi / 2, -math.pi / 2 + (i + 1) / n * math.pi / 2
        q, r = (cx + math.cos(a0) * c, cy + math.sin(a0) * c), (cx + math.cos(a1) * c, cy + math.sin(a1) * c)
        L = math.dist(q, r)
        rim.append(q)
        m.at(q[0], q[1], 0, math.degrees(math.atan2(r[1] - q[1], r[0] - q[0])))
        m.wall(L, 0, 4.0, [dict(u=0.08, z=0.3, w=L - 0.16, h=2.4, cols=1, sill=0, rows=(), frame=DARK, bar=0.05)], 'stone', GREYST, 0)
        m.box(0, L, 0, 0.22, 2.8, 3.6, 'plain', SIGNS[0], 0, 'blr')
        m.wall(L, 4.0, z, [win(0.14, a + 0.7, L - 0.28, 1.65, cols=1) for a in lv], ASH)
        for a in lv:
            m.box(-0.02, L + 0.02, 0, 0.12, a - 0.12, a + 0.1, 'plaster', TRIM, 0, 'b')
        m.box(-0.06, L + 0.06, 0, 0.4, z - 0.25, z + 0.05, 'plaster', TRIM, 0, 'b')
        m.box(0, L, -0.28, 0, z, z + 0.95, ASH, WHITE, 1, 'dlr')
    rim += [(w / 2, -d / 2 + c), (w / 2, d / 2)]
    m.at()
    m.poly([(x, -y, z) for x, y in rim], 'felt', hexc(0xb9b2a3))
    for k in (2, 3):
        plainside(m, k, w, d, z, 6, H, 4, 'concrete', CEMENT, 0)
        m.box(0, w, -0.28, 0, z, z + 0.95, ASH, WHITE, 1, 'd')
    solid(m, -7, -2.5, -8, -3.5, z, z + 2.9)
    tanks(m, -6.5, 3.0, z, 5)
    tanks(m, -1.0, -6.0, z, 4)
    for i in range(3):
        dish(m, 1.5 + i * 1.9, -2.5, z)
    ZT = z + 0.95
    side(m, 0, w, d).lowq([(0, 0, 0), (w - c, 0, 0), (w - c, 0, ZT), (0, 0, ZT)])
    side(m, 1, w, d).lowq([(c, 0, 0), (d, 0, 0), (d, 0, ZT), (c, 0, ZT)])
    m.at()
    for i in range(3):
        a0, a1 = -math.pi / 2 + i / 3 * math.pi / 2, -math.pi / 2 + (i + 1) / 3 * math.pi / 2
        m.lowq([p(a0, c, 0), p(a1, c, 0), p(a1, c, ZT), p(a0, c, ZT)])
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, ZT, 1, False, 'bl')
    m.at()
    m.lowq([(-w / 2, d / 2, ZT), (cx, d / 2, ZT)] + [p(-math.pi / 2 + i / 3 * math.pi / 2, c, ZT) for i in (1, 2, 3)] + [(w / 2, -d / 2, ZT), (-w / 2, -d / 2, ZT)])


# ---------- the main streets of the west
@model
def maktab(m):  # offices on Mecca street: shops, a bay of blue glass between wings of stone, a pierced crown
    w, d, z, H = 30.0, 20.0, 25.0, 3.4
    for k in (0, 2):
        side(m, k, w, d)
        m.wall(w, 0, 4.6, shops(m, 0, w, 6, 4.0) if k == 0 else wins(0.5, w - 1, 6, 1.6, 1.4, 1.6), 'stone', GREYST if k == 0 else CREAM, 0)
        ops = []
        for f in range(6):
            a = 4.6 + f * H
            ops += [win(u, a + 0.8, 1.5, 1.7, frame=DARK) for u in (1.2, 4.2, 24.3, 27.3)]
        ops += [dict(u=7.5, z=5.2, w=15, h=z - 6.6, kind='open', deep=0.3)]
        m.wall(w, 4.6, z, ops, ASH)
        for f in range(6):  # the glass
            for i in range(10):
                u, a = 7.5 + i * 1.5, 5.2 + f * (z - 6.6) / 6
                b = a + (z - 6.6) / 6
                m.poly([(u, -0.3, a), (u + 1.5, -0.3, a), (u + 1.5, -0.3, b), (u, -0.3, b)], 'glass', (0, 0, 0), 0, [(0, 0), (1, 0), (1, 1), (0, 1)], 1000 + k * 100 + f * 10 + i)
            m.box(7.5, 22.5, -0.3, -0.2, a - 0.06, a + 0.06, 'metal', TIN, 0, 'blr')
        for i in range(1, 10):
            m.box(7.5 + i * 1.5 - 0.04, 7.5 + i * 1.5 + 0.04, -0.3, -0.18, 5.2, z - 1.4, 'metal', TIN, 0, 'btd')
        m.box(0, w, 0, 0.5, 4.35, 4.7, 'plaster', TRIM, 0, 'b')
        m.wall(w, z, z + 1.7, [dict(u=0.8 + i * 1.2, z=z + 0.4, w=0.6, h=0.8, kind='open', deep=0.3) for i in range(24)], ASH)
        m.box(-0.1, w + 0.1, -0.35, 0.2, z + 1.7, z + 1.9, 'plaster', TRIM, 0, '')
        m.at(*[(w / 2, -d / 2, 0, 180), None, (-w / 2, d / 2, 0, 0)][k])
        m.wall(w, z, z + 1.7, [dict(u=w - 1.4 - i * 1.2, z=z + 0.4, w=0.6, h=0.8, kind='open', deep=0) for i in range(24)], ASH, n=-0.3)
    for k in (1, 3):
        plainside(m, k, w, d, z, 7, H, 5, w1=1.5, z0=1.6, h=1.6)
        m.box(0, d, -0.3, 0, z, z + 1.7, ASH, WHITE, 1, 'd')
    m.at()
    m.poly([(-w / 2, -d / 2, z), (-w / 2, d / 2, z), (w / 2, d / 2, z), (w / 2, -d / 2, z)], 'felt', hexc(0xb0aa9d))
    solid(m, -4, 4, -5, 1, z, z + 3.4)
    solid(m, 7, 11.5, -4, 0, z, z + 2.2, 'metal', TIN, 0)
    for x in (8.1, 10.4):
        m.cyl(x, -2, 0.8, 0.8, z + 2.2, z + 2.35, 'plain', DARK, 0, 10)
    tanks(m, -11.5, -2, z, 4, 0.75)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + 1.7)


@model
def bank(m):  # nine floors with ribbons of glass between bands of stone, units hanging under the windows
    w, d, z, H = 22.0, 17.0, 32.4, 3.4
    for k in range(4):
        L = (w, d, w, d)[k]
        side(m, k, w, d)
        m.wall(L, 0, 5.2, m.row(0.3, L - 0.6, 5 if k % 2 == 0 else 4, 3.3 if k % 2 == 0 else 3.2, 0.3, 4.0, cols=2, rows=(0.7,), sill=0, frame=DARK) if k != 2 else [], 'stone', hexc(0x9b8f7d), 0)
        ops = []
        for f in range(8):
            ops += m.row(0.5, L - 1, 5 if k % 2 == 0 else 4, 3.7 if k % 2 == 0 else 3.5, 5.2 + f * H + 1.1, 1.55, cols=3, rows=(), sill=0, frame=DARK, bar=0.06, deep=0.35)
        m.wall(L, 5.2, z, ops, ASH)
        m.box(0, L, 0, 0.6, 4.85, 5.25, 'plaster', TRIM, 0, 'b')
        for f in range(8):
            a = 5.2 + f * H
            m.box(0, L, 0, 0.14, a + 0.85, a + 1.02, 'plaster', TRIM, 0, 'b')
            for i in range(3):
                if m.r.random() < 0.55 and k != 0:
                    m.aircon(1.2 + i * 4.6 + m.r.random(), a + 0.15)
        for i in range(6 if k % 2 == 0 else 5):  # fins
            u = 0.5 + (L - 1) / (5 if k % 2 == 0 else 4) * i
            m.box(max(0, u - 0.3), min(L, u + 0.3), 0, 0.4, 5.25, z, 'plaster', TRIM, 0, 'bd')
    side(m, 0, w, d)
    m.box(5, 17, 0.4, 0.6, z - 1.5, z + 0.4, 'plain', SIGNS[1], 2, '')
    script(m, 6.5, 9, z - 1.3, 1.5, 0.6, WHITE)
    roof(m, w, d, z, (0.0, -0.05), 5, 1.1, 2, False)
    m.at()
    m.box(5.0, 5.1, -4, -3.9, z, z + 7, 'metal', hexc(0xb03a2e), 0, 'd')


@model
def masjid(m):  # the mosque of the quarter: a square hall, a dome on a drum, a slim minaret
    w, d, z = 20.0, 20.0, 7.6
    for k in range(4):
        side(m, k, w, d)
        arch = [dict(u=u, z=1.4, w=1.7, h=4.2, arch=0.85, cols=2, rows=(0.35, 0.7), frame=hexc(0x4a5f58), trim=1, bar=0.06) for u in (1.6, 4.9, 13.4, 16.7)]
        if k == 0:
            arch += [dict(u=8.6, z=0.3, w=2.8, h=4.4, arch=1.4, kind='door', trim=1)]
        else:
            arch += [dict(u=9.15, z=1.4, w=1.7, h=4.2, arch=0.85, cols=2, rows=(0.35, 0.7), frame=hexc(0x4a5f58), trim=1, bar=0.06)]
        m.wall(w, 0, z, arch, ASH, WHITE, 1, 0.35)
        m.plinth(w, 0.5, gaps=[(8.2, 11.8)] if k == 0 else [], col=GREYST)
        m.cornice(w, z - 0.45, 0.3, 0.45, steps=2)
        for i in range(17):  # merlons
            m.box(0.25 + i * 1.18, 0.85 + i * 1.18, -0.3, 0, z + 0.4, z + 1.1, 'stone', TRIM, 0, 'd')
        m.box(0, w, -0.3, 0, z, z + 0.4, ASH, WHITE, 1, 'd')
    side(m, 0, w, d)
    for i in range(2):
        m.box(7.9, 12.1, 0, 1.2 - i * 0.5, i * 0.15, i * 0.15 + 0.15, 'stone', TRIM, 0, 'bd')
    m.at()
    m.poly([(-w / 2, -d / 2, z), (-w / 2, d / 2, z), (w / 2, d / 2, z), (w / 2, -d / 2, z)], 'felt', hexc(0xc2bbab))
    m.cyl(0, 0, 5.6, 5.6, z, z + 1.0, 'stone', TRIM, 0, 8, False)
    for i in range(16):  # the drum with its windows
        a0, a1 = i / 16 * math.tau, (i + 1) / 16 * math.tau
        p, q = (math.cos(a0) * 5, math.sin(a0) * 5), (math.cos(a1) * 5, math.sin(a1) * 5)
        L = math.dist(p, q)
        m.at(p[0], p[1], 0, math.degrees(math.atan2(q[1] - p[1], q[0] - p[0])))
        m.wall(L, z, z + 3.2, [dict(u=0.55, z=z + 1.3, w=L - 1.1, h=1.5, arch=0.4, cols=1, rows=(), sill=0, trim=1)], ASH, WHITE, 1, 0.2)
        m.box(-0.05, L + 0.05, 0, 0.25, z + 3.0, z + 3.25, 'stone', TRIM, 0, 'b')
    m.at()
    N, Z0, R = 7, z + 3.2, 5.0
    pr = [(R * math.cos(i / N * math.pi / 2) ** 0.85 if i < N else 0.0, Z0 + 5.6 * math.sin(i / N * math.pi / 2)) for i in range(N + 1)]
    for (r0, z0), (r1, z1) in zip(pr, pr[1:]):
        m.cyl(0, 0, r0, r1, z0, z1, 'plain', WHITE, 2, 18, False)
    m.cyl(0, 0, 0.1, 0.03, Z0 + 5.5, Z0 + 7.4, 'metal', hexc(0xc9a94a), 0, 6)
    m.cyl(0, 0, 0.32, 0.32, Z0 + 6.1, Z0 + 6.4, 'metal', hexc(0xc9a94a), 0, 8)
    x, n = w / 2 - 1.8, d / 2 - 1.8 - 0.0  # the minaret stands on the corner by the street
    m.box(x - 1.7, x + 1.7, n - 1.7, n + 1.7, z, z + 5, ASH, WHITE, 1, 'd')
    m.box(x - 1.95, x + 1.95, n - 1.95, n + 1.95, z + 5, z + 5.35, 'stone', TRIM, 0, '')
    for r0, r1, z0, z1, s, c, t in ((1.35, 1.25, 5.3, 17, ASH, WHITE, 1), (1.3, 2.1, 17, 17.8, 'stone', TRIM, 0), (2.1, 2.1, 17.8, 18.8, 'stone', TRIM, 0), (1.05, 1.0, 17.8, 22.4, ASH, WHITE, 1), (1.0, 1.5, 22.4, 22.9, 'stone', TRIM, 0), (1.15, 0.0, 22.9, 26.4, 'plain', WHITE, 2)):
        m.cyl(x, n, r0, r1, z + z0, z + z1, s, c, t, 10, r1 > 0.01)
    m.cyl(x, n, 0.05, 0.03, z + 26.2, z + 28, 'metal', hexc(0xc9a94a), 0, 5)
    ring = lambda cx, cn, r, zz, i, k: (cx + math.cos(i / k * math.tau) * r, cn + math.sin(i / k * math.tau) * r, zz)

    def lathe(cx, cn, prof, k, s=0.8):
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            for i in range(k):
                q = [ring(cx, cn, r0, z0, i + 1, k), ring(cx, cn, r0, z0, i, k), ring(cx, cn, r1, z1, i, k), ring(cx, cn, r1, z1, i + 1, k)]
                m.lowq(q if r1 > 0.05 else q[:3], s)
    lathe(0, 0, [(5.2, z), (5.2, Z0), (4.5, Z0 + 2.6), (2.6, Z0 + 4.7), (0.0, Z0 + 5.8)], 10, 1.0)
    lathe(x, n, [(1.3, z + 5.3), (1.25, z + 17), (2.0, z + 17.8), (2.0, z + 18.8), (1.05, z + 18.9), (1.05, z + 22.8), (0.0, z + 26.6)], 6, 1.0)
    m.lowbox(x - 1.7, x + 1.7, -n - 1.7, -n + 1.7, z, z + 5.3, 0.6, True)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + 0.6)


@model
def sur(m):  # a garden wall with its gate, one house wide
    w, G = 24.0, hexc(0x2f6f5c)
    m.at(-w / 2, 0, 0)
    for a, b in ((0, 9.6), (11.6, w)):
        n = max(1, round((b - a) / 2.4))
        m.box(a, b, -0.15, 0.15, 0, 1.25, ASH, WHITE, 1, 'd')
        m.box(a, b, -0.2, 0.2, 1.25, 1.36, 'plaster', TRIM, 0, '')
        for i in range(n + 1):
            u = a + (b - a) * i / n
            m.box(max(a, u - 0.22), min(b, u + 0.22), -0.22, 0.22, 0, 2.2, ASH, WHITE, 1, 'd')
        for zz in (1.55, 2.0):
            m.box(a, b, -0.02, 0.02, zz, zz + 0.05, 'metal', G, 0, '')
        for i in range(int((b - a) / 0.32)):
            u = a + 0.16 + i * 0.32
            m.box(u - 0.02, u + 0.02, -0.015, 0.015, 1.36, 2.1, 'metal', G, 0, 'td')
    m.box(9.6, 11.6, -0.05, 0.05, 0.05, 2.3, 'metal', G, 0, '')
    for u in (9.75, 10.75):
        m.box(u, u + 0.75, 0.05, 0.08, 0.3, 2.05, 'metal', G, 0, 'b')
    for s in (0, 1):
        q = [(0, 0.1, 0), (w, 0.1, 0), (w, 0.1, 1.9), (0, 0.1, 1.9)]
        m.lowq(q if not s else [(p[0], -0.1, p[2]) for p in q[::-1]])
