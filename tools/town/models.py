"""The buildings of the town. Each stands with its front at y = -d/2 and its middle at 0, 0."""
import math
from shape import *

BUILD = {}


def model(f):
    BUILD[f.__name__] = f
    return f


# the four walls of a box as frames: front, right, back, left (deg turns the wall's own axis)
def side(m, k, w, d):
    return m.at(*[(-w / 2, -d / 2, 0, 0), (w / 2, -d / 2, 0, 90), (w / 2, d / 2, 0, 180), (-w / 2, d / 2, 0, 270)][k])


@model
def casa(m):  # a narrow three-storey house with shutters, eaves to the street
    w, d, z = 9.0, 12.0, 9.6
    side(m, 0, w, d)
    up = m.row(0, w, 3, 1.05, 3.95, 1.75, shut=1, trim=1) + m.row(0, w, 3, 1.05, 7.05, 1.55, shut=1, trim=1)
    ground = [dict(u=0.75, z=1.0, w=1.2, h=1.6, shut=1, trim=1), dict(u=3.85, z=0, w=1.3, h=2.75, arch=0.65, kind='door', trim=1), dict(u=7.0, z=1.0, w=1.2, h=1.6, shut=1, trim=1)]
    m.wall(w, 0, z, ground + up)
    m.plinth(w, gaps=[(3.75, 5.25)])
    m.box(0, w, 0, 0.09, 3.2, 3.42, 'plaster', TRIM, 0, 'b')
    m.box(3.6, 5.4, 0, 0.7, 0, 0.16, 'stone', STONE, 0, 'bd')
    m.balcony(3.55, 5.45, 3.75, 0.8)
    for u in (2.6, 5.9):  # flower boxes
        m.box(u - 0.1 if u < 3 else u + 0.6, u + 0.6 if u < 3 else u + 1.3, 0.05, 0.3, 6.72, 6.95, 'plain', hexc(0x8c4a30), 0, 'b')
        m.box(u - 0.05 if u < 3 else u + 0.65, u + 0.55 if u < 3 else u + 1.25, 0.08, 0.34, 6.93, 7.2, 'plain', hexc(0x4d7136), 0, 'bd')
    m.cornice(w, z - 0.28, 0.25, 0.28, steps=2)
    side(m, 1, w, d).wall(d, 0, z, [dict(u=8, z=4.0, w=0.8, h=1.2)])
    side(m, 3, w, d).wall(d, 0, z, [dict(u=3, z=7.0, w=0.8, h=1.2)])
    side(m, 2, w, d).wall(w, 0, z, [dict(u=1, z=0, w=1.1, h=2.4, kind='door')] + m.row(3, 6, 2, 1.1, 1.0, 1.4) + m.row(0, w, 3, 1.1, 4.0, 1.5) + m.row(0, w, 3, 1.1, 7.1, 1.4))
    m.gable(-w / 2, w / 2, -d / 2, d / 2, z, 2.7)
    m.chimney(2.6, 1.6, z + 1, z + 3.9)
    m.downpipe(w / 2 - 0.2, -d / 2, z)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def palazzo(m):  # shops below, tall windows with balconies, mansard roof
    w, d, z = 13.0, 13.0, 13.6
    side(m, 0, w, d)
    ops = m.shop(0.6, 5.0) + m.shop(7.4, 5.0) + [dict(u=5.95, z=0, w=1.1, h=2.7, kind='door', trim=1)]
    ops += m.row(0, w, 4, 1.15, 4.2, 2.45, hood=1, sill=0, trim=1) + m.row(0, w, 4, 1.15, 7.7, 2.1, band=1, trim=1) + m.row(0, w, 4, 1.15, 10.9, 1.7, band=1, trim=1)
    m.wall(w, 0, z, ops)
    m.box(0, w, 0, 0.2, 3.45, 3.75, 'plaster', TRIM, 0, 'b')
    for i in range(4):
        m.balcony(w / 4 * (i + 0.5) - 0.95, w / 4 * (i + 0.5) + 0.95, 4.15, 0.75)
    m.box(0, w, 0, 0.1, 7.2, 7.36, 'plaster', TRIM, 0, 'b')
    for i in range(11):  # quoins
        for u in ((0, 0.55 - 0.18 * (i % 2)), (w - 0.55 + 0.18 * (i % 2), w)):
            m.box(u[0], u[1], 0, 0.05, 3.8 + i * 0.86, 3.8 + i * 0.86 + 0.8, 'stone', TRIM, 0, 'b')
    m.cornice(w, z - 0.55, 0.5, 0.6)
    for i in range(14):
        m.box(0.3 + i * 0.93, 0.5 + i * 0.93, 0, 0.3, z - 0.85, z - 0.55, 'plaster', TRIM, 0, 'bt')
    side(m, 1, w, d).wall(d, 0, z, m.row(3, 7, 2, 0.9, 11.0, 1.4))
    side(m, 3, w, d).wall(d, 0, z, m.row(3, 7, 2, 0.9, 11.0, 1.4))
    side(m, 2, w, d).wall(w, 0, z, sum([m.row(0, w, 4, 1.2, 1.0 + 3.3 * f, 1.6) for f in range(4)], []))
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 3.4, 0.25, 'tiles', SLATE, True, 0.62)
    for x in (-w / 4 - 0.8, 0, w / 4 + 0.8):
        m.dormer(x, -d / 2 + 0.55, z + 0.35, 1.15, 1.6)
    m.chimney(-w / 2 + 1.6, 2.5, z + 1.5, z + 5.0, 1.6)
    m.chimney(w / 2 - 1.6, 2.5, z + 1.5, z + 5.0, 1.6)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def loggia(m):  # stone ground floor with arches, open gallery under the roof
    w, d, z = 11.0, 12.0, 10.4
    side(m, 0, w, d)
    m.wall(w, 0, 3.6, [dict(u=0.7, z=0, w=2.5, h=2.95, arch=1.0, cols=3, rows=(0.62,), sill=0, frame=WOOD), dict(u=4.25, z=0, w=2.5, h=2.95, arch=1.0, kind='door'), dict(u=7.8, z=0, w=2.5, h=2.95, arch=1.0, cols=3, rows=(0.62,), sill=0, frame=WOOD)], 'stone', STONE, 0, 0.35)
    m.box(0, w, 0, 0.12, 3.55, 3.8, 'stone', TRIM, 0, 'b')
    m.wall(w, 3.6, 7.3, m.row(0, w, 3, 1.15, 4.6, 1.9, shut=1, trim=1, hood=1))
    m.box(0, w, 0, 0.12, 7.2, 7.4, 'stone', TRIM, 0, 'b')
    gal = m.row(0.3, w - 0.6, 5, 1.55, 8.3, 1.75, arch=0.75, kind='open', deep=0.4)
    m.wall(w, 7.3, z, gal)
    for i in range(6):
        m.cyl(0.3 + (w - 0.6) / 5 * i, 0.03, 0.13, 0.11, 8.3, 9.25, 'stone', TRIM, 0, 8)
    m.box(0, w, -0.02, 0.1, 8.16, 8.3, 'stone', TRIM, 0, '')
    m.poly([(0.2, -1.9, 7.4), (w - 0.2, -1.9, 7.4), (w - 0.2, -1.9, z), (0.2, -1.9, z)], 'plaster', WHITE, 1)  # the back of the gallery
    m.wall(w - 0.6, 7.4, z, m.row(0.3, w - 0.6, 5, 1.0, 7.5, 2.1, sill=0), n=-1.88, u0=0.3)
    for u, s in ((0.3, -1), (w - 0.3, 1)):
        m.poly([(u, 0, 7.4), (u, -1.9, 7.4), (u, -1.9, z), (u, 0, z)][::s], 'plaster', WHITE, 1)
    m.box(0, w, -1.9, -0.05, 7.3, 7.42, 'tiles', TILE, 0, 'bdlrf')
    side(m, 1, w, d).wall(d, 0, z, m.row(4, 7, 2, 0.9, 4.6, 1.5))
    side(m, 3, w, d).wall(d, 0, z, m.row(1, 7, 2, 0.9, 4.6, 1.5))
    side(m, 2, w, d).wall(w, 0, z, sum([m.row(0, w, 3, 1.2, 1.0 + 3.3 * f, 1.5) for f in range(3)], []))
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 2.6, 0.7)
    m.chimney(-3, 1.5, z + 0.9, z + 3.4)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def corner(m):  # a five-storey corner house: fronts to the street at -y and at +x, with a round turret between them
    w, d, z, c = 17.0, 17.0, 16.6, 3.0
    for k in (0, 1):
        side(m, k, w, d)
        L, u0 = (w - c, 0) if k == 0 else (d - c, c)
        ops = m.shop(u0 + 0.6, 5.6) + m.shop(u0 + 7.6, 5.6)
        for f, (zz, h) in enumerate(((4.4, 2.3), (7.6, 2.0), (10.7, 1.9), (13.7, 1.6))):
            ops += m.row(u0, L, 4, 1.15, zz, h, trim=1, **({'hood': 1, 'sill': 0} if f == 0 else {'shut': 1}))
        m.wall(L, 0, z, ops, u0=u0)
        m.box(u0, u0 + L, 0, 0.22, 3.55, 3.9, 'plaster', TRIM, 0, 'b')
        for f, zz in ((0, 4.35), (2, 10.65)):
            for i in (0, 2) if f == 0 else (1,):
                a = u0 + L / 4 * i + 0.55
                m.balcony(a, a + L / 4 * 2 - 1.1, zz, 0.85)
        m.box(u0, u0 + L, 0, 0.1, 13.0, 13.2, 'plaster', TRIM, 0, 'b')
        m.cornice(L, z - 0.6, 0.55, 0.65, u0=u0)
    R, cx, cy = c, w / 2 - c, -d / 2 + c  # the turret: an eighth-round bay in flat pieces
    n = 5
    for i in range(n):
        a0, a1 = -math.pi / 2 + i / n * math.pi / 2, -math.pi / 2 + (i + 1) / n * math.pi / 2
        p, q = (cx + math.cos(a0) * R, cy + math.sin(a0) * R), (cx + math.cos(a1) * R, cy + math.sin(a1) * R)
        L = math.dist(p, q)
        m.at(p[0], p[1], 0, math.degrees(math.atan2(q[1] - p[1], q[0] - p[0])))
        ops = [dict(u=0.12, z=0, w=L - 0.24, h=2.8, cols=1, sill=0, frame=DARK, rows=(0.8,))] if i in (1, 2, 3) else []
        for zz, h in ((4.4, 2.3), (7.6, 2.0), (10.7, 1.9), (13.7, 1.6), (17.3, 1.3)):
            ops += [dict(u=0.14, z=zz, w=L - 0.28, h=h, cols=1, trim=1)]
        m.wall(L, 0, 19.2, ops)
        for zz in (3.6, 7.1, 13.0, 16.4, 19.0):
            m.box(-0.05, L + 0.05, 0, 0.18, zz, zz + 0.28, 'plaster', TRIM, 0, 'b')
        m.lowq([(0, 0, 0), (L, 0, 0), (L, 0, 19.2), (0, 0, 19.2)])
    m.at()
    k = 20
    for i in range(k):  # the rest of the turret above the roof, and its hat
        a0, a1 = i / k * math.tau, (i + 1) / k * math.tau
        p = lambda a, r, zz: (cx + math.cos(a) * r, -(cy + math.sin(a) * r), zz)
        if not (0.75 <= i / k < 1.0):
            m.poly([p(a0, R, z), p(a1, R, z), p(a1, R, 19.2), p(a0, R, 19.2)], 'plaster', WHITE, 1)
            m.poly([p(a0, R + .15, 19.0), p(a1, R + .15, 19.0), p(a1, R + .15, 19.3), p(a0, R + .15, 19.3)], 'plaster', TRIM)
        for r0, z0, r1, z1 in ((3.4, 19.25, 2.3, 21.0), (2.3, 21.0, 1.0, 22.9), (1.0, 22.9, 0.0, 25.2)):
            q = [p(a0, r0, z0), p(a1, r0, z0), p(a1, r1, z1), p(a0, r1, z1)]
            m.poly(q[:3] if r1 == 0 else q, 'tiles', SLATE)
        m.poly([p(a1, 3.4, 19.25), p(a0, 3.4, 19.25), (cx, -cy, 19.25)], 'plain', TRIM)
    for i in range(10):
        a0, a1 = i / 10 * math.tau, (i + 1) / 10 * math.tau
        m.lowq([p(a0, 3.4, 19.25), p(a1, 3.4, 19.25), p(a1, 2.3, 21.0), p(a0, 2.3, 21.0)], 0.7)
        m.lowq([p(a0, 2.3, 21.0), p(a1, 2.3, 21.0), (cx, -cy, 25.0)], 0.7)
        if not (0.7 <= i / 10 < 1.0):
            m.lowq([p(a0, R, z), p(a1, R, z), p(a1, R, 19.2), p(a0, R, 19.2)], 0.7)
    m.box(cx - 0.05, cx + 0.05, -cy - 0.05, -cy + 0.05, 25.0, 26.8, 'metal', hexc(0xc9a94a), 0, 'd')
    side(m, 2, w, d).wall(w, 0, z, sum([m.row(0, w, 5, 1.2, 1.0 + 3.2 * f, 1.6) for f in range(5)], []))
    side(m, 3, w, d).wall(d, 0, z, sum([m.row(0, 6, 2, 1.0, 4.2 + 3.2 * f, 1.4) for f in range(4)], []))
    k0, l0 = len(m.faces), len(m.low)
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 3.2, 0.3, 'tiles', SLATE, True, 0.55)
    q = 2 ** -0.5  # the roof ends at the turret
    lim = (cx - cy) * q + R * 0.9
    m.faces[k0:] = [(clip(f[0], q, -q, lim), *f[1:]) for f in m.faces[k0:]]
    m.low[l0:] = [(clip(f[0], q, -q, lim), f[1]) for f in m.low[l0:]]
    m.faces, m.low = [f for f in m.faces if len(f[0]) > 2], [f for f in m.low if len(f[0]) > 2]
    for x in (-5.8, -2.2, 1.4):
        m.dormer(x, -d / 2 + 0.6, z + 0.35, 1.2, 1.5)
    m.chimney(-6.4, 4, z + 1.5, z + 5, 1.6)
    m.chimney(3, 5.5, z + 1.5, z + 5, 1.6)
    m.lowq([(-w / 2, d / 2, 0), (w / 2 - c, d / 2, 0), (w / 2 - c, d / 2, z), (-w / 2, d / 2, z)])
    side(m, 1, w, d).lowq([(c, 0, 0), (d, 0, 0), (d, 0, z), (c, 0, z)])
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False, 'bl')


@model
def flats(m):  # six floors of flats from the last twenty years: deep balconies, two colours, plant on the roof
    w, d, z, H = 25.0, 14.0, 19.6, 3.1
    GREY = hexc(0x8d8f90)
    for k in (0, 2):
        side(m, k, w, d)
        ops = [dict(u=11.4, z=0, w=2.2, h=2.6, cols=2, sill=0, frame=DARK, deep=0.9)] if k == 0 else []
        ops += [dict(u=u, z=0.6, w=2.4, h=2.0, cols=3, rows=(), sill=0, frame=DARK) for u in ((1.2, 5.2, 17.4, 21.4) if k == 0 else (1.2, 5.2, 11.3, 17.4, 21.4))]
        for f in range(1, 6):
            zz = f * H + 0.55
            ops += [dict(u=u, z=zz, w=3.2, h=2.3, cols=3, rows=(), sill=0, frame=DARK, deep=0.3) for u in (1.6, 6.4, 15.4, 20.2)] + [dict(u=11.75, z=zz + 0.5, w=1.5, h=1.5, cols=1, rows=(), sill=0, frame=DARK)]
        m.wall(w, 0, 3.3, [o for o in ops if o['z'] < 3], 'stone', GREY, 0)
        m.wall(w, 3.3, z, [o for o in ops if o['z'] > 3])
        for f in range(1, 6):
            zz = f * H + 0.5
            for u in (0.9, 14.7):
                m.box(u, u + 9.4, 0, 1.45, zz - 0.2, zz, 'plaster', WHITE, 0, 'b')
                for p in ((u, u + 9.4, 1.38, 1.42), (u + 0.02, u + 0.06, 0, 1.38), (u + 9.34, u + 9.38, 0, 1.38)):  # smoked glass and a steel rail
                    m.box(*p, zz + 0.06, zz + 0.95, 'plain', hexc(0x8ea3a6), 0, '')
                m.box(u, u + 9.4, 1.36, 1.45, zz + 0.95, zz + 1.02, 'metal', DARK, 0, '')
                m.box(u + 4.58, u + 4.82, 0, 1.42, zz, zz + 2.9, 'plaster', WHITE, 2, 'b')
        m.box(10.9, 14.1, 0, 0.35, 3.3, z + 0.9, 'plaster', WHITE, 2, 'bd') if k == 2 else None
        if k == 0:
            m.box(10.6, 14.4, 0, 2.0, 2.75, 3.0, 'concrete', CONC, 0, 'b')
        for i in range(4):
            m.aircon(3.0 + (i * 5.3) % 20, H * (1 + i) + 0.55, 0.05)
    for k in (1, 3):
        side(m, k, w, d).wall(d, 0, z, sum([m.row(1, d - 2, 3, 1.5, f * H + 1.0, 1.5, cols=2, rows=(), frame=DARK) for f in range(6)], []))
    m.flat(-w / 2, w / 2, -d / 2, d / 2, z)
    m.at()
    m.box(-3, 3, -3.4, 2, z, z + 3.0, 'plaster', WHITE, 1, 'd')
    m.box(-3.2, 3.2, -3.6, 2.2, z + 3, z + 3.2, 'concrete', CONC, 0, '')
    m.lowbox(-3, 3, -2, 3.4, z + 0.9, z + 3.2, 0.7)
    for i in range(5):
        x = 5 + i * 1.5
        m.box(x, x + 1.1, 2.5, 3.6, z + 0.2, z + 1.3, 'plain', hexc(0xc6c8c6), 0, 'd')
        m.cyl(x + 0.55, 3.05, 0.4, 0.4, z + 1.3, z + 1.36, 'plain', DARK, 0, 9)
    for i in range(3):  # solar panels
        x = -10.5 + i * 2.2
        m.poly([(x, -1, z + 0.4), (x + 2, -1, z + 0.4), (x + 2, -3.2, z + 1.6), (x, -3.2, z + 1.6)][::-1], 'plain', hexc(0x17233f))
        m.poly([(x + 2, -1, z + 0.4), (x, -1, z + 0.4), (x, -3.2, z + 1.6), (x + 2, -3.2, z + 1.6)][::-1], 'plain', CONC)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + 0.9, 1, False)


@model
def block(m):  # an older block of flats, five floors, tiled roof, long balconies with solid fronts
    w, d, z, H = 22.0, 13.0, 16.0, 3.05
    for k in (0, 2):
        side(m, k, w, d)
        ops = m.row(0, 9.6, 3, 1.3, 1.1, 1.5, shut=1) + m.row(12.4, 9.6, 3, 1.3, 1.1, 1.5, shut=1) + ([dict(u=10.1, z=0, w=1.8, h=2.5, kind='door')] if k == 0 else [])
        for f in range(1, 5):
            zz = f * H + 1.0
            ops += [dict(u=u, z=zz, w=1.3, h=1.55, shut=1) for u in (1.2, 19.5)] + [dict(u=u, z=f * H + 0.62, w=2.2, h=2.05, cols=2, sill=0, rows=()) for u in (4.8, 15.0)] + [dict(u=10.3, z=zz + (0 if k else -1.2), w=1.4, h=1.3)]
        m.wall(w, 0, z, ops)
        for f in range(1, 5):
            for u in (4.0, 14.2):
                m.balcony(u, u + 3.8, f * H + 0.6, 1.25, 'wall')
        m.plinth(w, 0.7, gaps=[(9.9, 12.1)] if k == 0 else [], col=CONC)
        m.box(0, w, 0, 0.08, z - 0.3, z, 'plaster', TRIM, 0, 'b')
        m.aircon(8.6, 6.4)
        m.aircon(12.5, 9.5)
        m.aircon(8.6, 12.5)
        if k == 0:
            m.box(9.6, 12.4, 0, 1.5, 2.7, 2.88, 'concrete', CONC, 0, 'b')
    for k in (1, 3):
        side(m, k, w, d).wall(d, 0, z, sum([[dict(u=5.9, z=f * H + 1.1, w=1.0, h=1.2)] for f in range(5)], []))
    m.gable(-w / 2, w / 2, -d / 2, d / 2, z, 3.0, 0.6)
    for x in (-7, 0.5, 7):
        m.chimney(x, 1.4, z + 1.2, z + 4.0, 1.4)
    m.at()
    for x in (-4.0, 4.2):  # aerials
        m.box(x, x + 0.05, 0, 0.05, z + 2.9, z + 5.6, 'metal', DARK, 0, '')
        for i in range(4):
            m.box(x - 0.5 + i * 0.06, x + 0.55 - i * 0.06, 0, 0.03, z + 4.6 + i * 0.25, z + 4.63 + i * 0.25, 'metal', DARK, 0, '')
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def villa(m):  # two storeys, hipped roof, a porch on columns and a garage
    w, d, z = 11.5, 10.0, 6.3
    side(m, 0, w, d)
    m.wall(w, 0, z, m.row(0, 4.2, 1, 2.0, 0.9, 1.6, shut=1, trim=1, cols=3) + [dict(u=5.2, z=0.15, w=1.2, h=2.3, kind='door', trim=1)] + m.row(7.3, 4.2, 1, 2.0, 0.9, 1.6, shut=1, trim=1, cols=3) + m.row(0, w, 3, 1.25, 3.9, 1.5, shut=1, trim=1))
    m.plinth(w, 0.5, gaps=[(3.8, 7.8)])
    m.box(3.7, 7.9, 0, 2.3, 0, 0.15, 'stone', STONE, 0, 'bd')
    for u in (4.0, 7.6):
        m.cyl(u, 2.0, 0.17, 0.14, 0.15, 2.75, 'plaster', TRIM, 0, 10)
    m.box(3.6, 8.0, 0, 2.4, 2.75, 3.0, 'plaster', TRIM, 0, 'b')
    m.balcony(3.7, 7.9, 3.05, 2.3)
    m.lowbox(-w / 2 + 3.6, -w / 2 + 8, -d / 2 - 2.4, -d / 2, 2.75, 3.05, 0.8)
    side(m, 1, w, d).wall(d, 0, z, m.row(0, d, 2, 1.2, 4.0, 1.4, shut=1))
    side(m, 3, w, d).wall(d, 0, z, m.row(0, d, 2, 1.2, 1.0, 1.4, shut=1) + m.row(0, d, 2, 1.2, 4.0, 1.4, shut=1))
    side(m, 2, w, d).wall(w, 0, z, [dict(u=4.3, z=0.1, w=2.9, h=2.3, cols=3, sill=0, rows=())] + m.row(0, w, 3, 1.25, 3.9, 1.5, shut=1))
    m.cornice(w, z - 0.2, 0.2, 0.2, steps=1)
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 2.4, 0.75)
    m.chimney(2.4, 1.8, z + 0.8, z + 3.4)
    gw, gd = 4.2, 6.5  # the garage, on the right
    m.at(w / 2, -d / 2 + 1.6, 0)
    m.wall(gw, 0, 2.92, [dict(u=0.6, z=0, w=3.0, h=2.3, kind='door', col=WHITE)])
    m.at(w / 2 + gw, -d / 2 + 1.6, 0, 90).wall(gd, 0, 2.92)
    m.at(w / 2 + gw, -d / 2 + 1.6 + gd, 0, 180).wall(gw, 0, 2.92)
    m.flat(w / 2, w / 2 + gw, -d / 2 + 1.6, -d / 2 + 1.6 + gd, 2.92, 0.35)
    m.lowbox(w / 2, w / 2 + gw, -d / 2 + 1.6, -d / 2 + 1.6 + gd, 0, 3.25, 0.9, False, 'frb')
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def cottage(m):  # a low house with a cross wing and a pergola
    w, d, z = 13.0, 8.0, 3.5
    side(m, 0, w, d)
    m.wall(w, 0, z, [dict(u=6.1, z=0.1, w=1.1, h=2.2, kind='door', trim=1), dict(u=8.0, z=0.95, w=1.4, h=1.35, shut=1, trim=1), dict(u=10.8, z=0.95, w=1.2, h=1.35, shut=1, trim=1)])
    side(m, 1, w, d).wall(d, 0, z, m.row(0, d, 2, 1.1, 1.0, 1.3, shut=1))
    side(m, 3, w, d).wall(d, 0, z, m.row(0, d, 2, 1.1, 1.0, 1.3, shut=1))
    side(m, 2, w, d).wall(w, 0, z, m.row(0, w, 4, 1.3, 0.95, 1.4, shut=1))
    m.gable(-w / 2, w / 2, -d / 2, d / 2, z, 2.4, 0.5)
    # the wing comes forward on the left, its gable to the street
    x0, x1, y0 = -w / 2 + 0.4, -w / 2 + 5.4, -d / 2 - 3.2
    m.at(x0, y0, 0).wall(5.0, 0, z, [dict(u=1.4, z=0.7, w=2.2, h=1.75, cols=3, shut=0, trim=1, hood=1)])
    m.poly([(0, 0, z), (5.0, 0, z), (2.5, 0, z + 1.9)], 'plaster', WHITE, 1)
    m.at(x1, y0, 0, 90).wall(3.2, 0, z)
    m.at(x0, y0 + 3.2, 0, 270).wall(3.2, 0, z, [dict(u=1.0, z=1.0, w=1.0, h=1.3, shut=1)])
    m.at()
    X, zt, e = (x0 + x1) / 2, z + 1.9, 0.45
    for s in (-1, 1):
        a, zl = X + s * (2.5 + e), z - e * 1.9 / 2.5
        q = [(a, -(y0 - 0.4), zl + 0.14), (a, 0.3, zl + 0.14), (X, 0.3, zt + 0.14), (X, -(y0 - 0.4), zt + 0.14)]
        q = q if s > 0 else q[::-1]
        m.poly(q, 'tiles', TILE)
        m.poly([(p[0], p[1], p[2] - 0.14) for p in q[::-1]], 'plain', WOOD)
        m.lowq(q)
        i, j = (0, 1) if s > 0 else (3, 2)
        g = [q[i], q[j], (*q[j][:2], q[j][2] - 0.14), (*q[i][:2], q[i][2] - 0.14)]
        m.poly(g[::-1] if s > 0 else g, 'plain', TRIM)
        f = [(X, -(y0 - 0.4), zt), (a, -(y0 - 0.4), zl), (a, -(y0 - 0.4), zl + 0.14), (X, -(y0 - 0.4), zt + 0.14)]
        m.poly(f if s < 0 and False else (f[::-1] if s > 0 else f)[::-1], 'plain', TRIM)
    m.lowq([(x0, -y0, z), (x1, -y0, z), (X, -y0, zt)], 0.8)
    m.lowbox(x0, x1, y0, y0 + 3.2, 0, z, 1, False, 'frl')
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)
    m.chimney(3.6, 0.9, z + 1.2, z + 3.6, 0.9)
    side(m, 0, w, d)
    for u in (6.0, 9.2, 12.4):  # pergola
        m.box(u, u + 0.16, 2.3, 2.46, 0, 2.5, 'plain', WOOD, 0, 'd')
    m.box(5.7, 12.9, 2.28, 2.48, 2.5, 2.66, 'plain', WOOD, 0, '')
    for i in range(12):
        m.box(5.9 + i * 0.6, 6.0 + i * 0.6, 0, 2.75, 2.66, 2.78, 'plain', WOOD, 0, 'b')
    for i in range(16):  # vine
        u, n = 6 + m.r.random() * 6.4, 0.3 + m.r.random() * 2.2
        s = 0.35 + m.r.random() * 0.5
        m.box(u, u + s, n, n + s, 2.76, 2.9 + s * 0.35, 'plain', hexc(0x4f7235) if i % 3 else hexc(0x6d8a3e), 0, '')


@model
def hotel(m):  # seven floors over an arcade, a sign on the roof
    w, d, z, H = 26.0, 16.0, 23.4, 3.15
    side(m, 0, w, d)
    m.wall(w, 0, 4.6, m.row(0.5, w - 1, 6, 2.9, 0, 3.9, arch=1.45, kind='open', deep=0.5), 'stone', STONE, 0)
    m.poly([(0.3, -2.8, 0), (w - 0.3, -2.8, 0), (w - 0.3, -2.8, 4.6), (0.3, -2.8, 4.6)], 'plaster', WHITE, 1)
    m.wall(w - 0.6, 0, 4.6, m.row(0.5, w - 1, 6, 2.6, 0.1, 3.2, cols=3, rows=(0.75,), sill=0, frame=WOOD), n=-2.78, u0=0.3)
    m.box(0, w, -2.8, -0.5, 0, 0.1, 'stone', TRIM, 0, 'bdlrf')
    for u, s in ((0.3, -1), (w - 0.3, 1)):
        m.poly([(u, 0, 0), (u, -2.8, 0), (u, -2.8, 4.6), (u, 0, 4.6)][::s], 'plaster', WHITE, 1)
    m.poly([(0, 0 - 0.5, 4.5), (w, -0.5, 4.5), (w, -2.8, 4.5), (0, -2.8, 4.5)][::-1], 'plaster', TRIM)
    m.box(0, w, 0, 0.3, 4.5, 4.9, 'stone', TRIM, 0, 'b')
    ops = []
    for f in range(6):
        ops += m.row(0, w, 7, 1.7, 4.95 + f * H, 2.3, cols=2, rows=(0.75,), sill=0, trim=1)
    m.wall(w, 4.6, z, ops)
    for f in range(6):
        for i in range(7):
            u = w / 7 * (i + 0.5)
            m.balcony(u - 1.3, u + 1.3, 4.9 + f * H, 0.95 if i % 2 else 0.6)
    m.cornice(w, z - 0.45, 0.6, 0.5)
    for k in (1, 3):
        side(m, k, w, d).wall(d, 0, z, sum([m.row(1, d - 2, 4, 1.3, 1.2 + (3.6 if f else 0) + max(0, f - 1) * H + (0.4 if f else 0), 1.6, trim=1) for f in range(7)], []))
        m.cornice(d, z - 0.45, 0.6, 0.5)
    side(m, 2, w, d).wall(w, 0, z, sum([m.row(0, w, 8, 1.3, 1.2 + (3.6 if f else 0) + max(0, f - 1) * H + (0.4 if f else 0), 1.6) for f in range(7)], []))
    m.flat(-w / 2, w / 2, -d / 2, d / 2, z, 1.0)
    m.at()
    m.box(-9, 9, -4, 4, z, z + 3.2, 'plaster', WHITE, 1, 'd')
    m.lowbox(-9, 9, -4, 4, z + 1, z + 3.4, 0.7)
    m.box(-9.4, 9.4, -4.4, 4.4, z + 3.2, z + 3.42, 'concrete', CONC, 0, '')
    G = {'H': [(0, 0, 0.3, 2), (0.9, 0, 1.2, 2), (0.3, 0.85, 0.9, 1.15)], 'O': [(0, 0, 0.3, 2), (0.9, 0, 1.2, 2), (0.3, 0, 0.9, 0.3), (0.3, 1.7, 0.9, 2)], 'T': [(0.45, 0, 0.75, 1.7), (0, 1.7, 1.2, 2)], 'E': [(0, 0, 0.3, 2), (0.3, 0, 1.2, 0.3), (0.3, 0.85, 1.0, 1.15), (0.3, 1.7, 1.2, 2)], 'L': [(0, 0, 0.3, 2), (0.3, 0, 1.2, 0.3)]}
    for i, ch in enumerate('HOTEL'):
        for q in G[ch]:
            x = -4.3 + i * 1.8
            m.box(x + q[0], x + q[2], 4.0, 4.25, z + 3.7 + q[1], z + 3.7 + q[3], 'plain', hexc(0xc03a28), 0, '')
    m.lowbox(-4.4, 4.2, -4.25, -4.0, z + 3.6, z + 5.75, 0.8)
    for x in (-10.5, 10.5):
        for y in (-4, 0, 4):  # parasols of the terrace
            m.cyl(x, y, 0.04, 0.04, z, z + 2.3, 'metal', DARK, 0, 5, False)
            m.cyl(x, y, 1.5, 0.05, z + 2.1, z + 2.7, 'plain', WHITE, 2, 8, False)
            m.cyl(x, y, 0.45, 0.45, z + 0.7, z + 0.76, 'plain', WHITE, 0, 8)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z + 1, 1, False)


@model
def hall(m):  # the town hall: arcade, tall windows, a clock tower over the door
    w, d, z = 38.0, 17.0, 12.2
    side(m, 0, w, d)
    T0, T1 = 15.5, 22.5
    for a, b in ((0, T0), (T1, w)):
        L = b - a
        m.wall(L, 0, 5.2, m.row(a + 0.3, L - 0.6, 4, 2.7, 0, 4.4, arch=1.35, kind='open', deep=0.6), 'stone', STONE, 0, u0=a)
        m.wall(L, 0, 5.2, m.row(a + 0.3, L - 0.6, 4, 1.8, 0.8, 3.0, cols=3, rows=(0.7,), frame=WOOD), 'plaster', WHITE, 1, n=-3.2, u0=a)
        m.poly([(a, -0.6, 5.0), (b, -0.6, 5.0), (b, -3.2, 5.0), (a, -3.2, 5.0)][::-1], 'plaster', TRIM)
        m.box(a, b, -3.2, -0.6, 0, 0.1, 'stone', TRIM, 0, 'bdlrf')
        for u, s in ((a + 0.3, -1), (b - 0.3, 1)):
            m.poly([(u, 0, 0), (u, -3.2, 0), (u, -3.2, 5.1), (u, 0, 5.1)][::s], 'plaster', WHITE, 1)
        m.box(a, b, 0, 0.25, 5.1, 5.5, 'stone', TRIM, 0, 'b')
        m.wall(L, 5.2, z, m.row(a + 0.3, L - 0.6, 4, 1.7, 6.6, 3.6, arch=0.85, cols=2, rows=(0.4, 0.75), band=0, trim=1), u0=a)
        for i in range(4):
            u = a + 0.3 + (L - 0.6) / 4 * (i + 0.5)
            m.balcony(u - 1.35, u + 1.35, 6.35, 0.7)
        for i in range(5):  # flat columns between the windows
            u = a + 0.3 + (L - 0.6) / 4 * i
            m.box(max(a, u - 0.3), min(b, u + 0.3), 0, 0.16, 5.5, z - 0.6, 'stone', TRIM, 0, 'bd')
        m.cornice(L, z - 0.6, 0.6, 0.7, u0=a)
    # the tower stands forward of the front
    tw, td, tz, y0 = 7.0, 7.0, 25.5, -d / 2 - 1.2
    for k in range(4):
        m.at(*[(-tw / 2, y0, 0, 0), (tw / 2, y0, 0, 90), (tw / 2, y0 + td, 0, 180), (-tw / 2, y0 + td, 0, 270)][k])
        lo = 0 if k == 0 else (0 if k in (1, 3) else z)
        ops = [dict(u=2.1, z=0.3, w=2.8, h=4.4, arch=1.4, kind='door', trim=1), dict(u=2.4, z=7.0, w=2.2, h=3.8, arch=1.1, cols=2, rows=(0.4, 0.75), trim=1)] if k == 0 else []
        ops += [dict(u=1.3, z=20.2, w=1.8, h=3.9, arch=0.9, kind='open', deep=0.5), dict(u=3.9, z=20.2, w=1.8, h=3.9, arch=0.9, kind='open', deep=0.5)]
        m.wall(7.0, lo, tz, ops, 'stone', hexc(0xd9ccb0), 0)
        k0 = len(m.faces)  # the belfry seen from inside
        m.wall(6.0, 20.0, tz, [dict(o, deep=0) for o in ops if o['z'] > 20], 'stone', hexc(0xd9ccb0), 0, u0=0.5, n=-0.5)
        m.faces[k0:] = [(f[0][::-1], *f[1:]) for f in m.faces[k0:]]
        for u in (0, 6.45):
            m.box(u, u + 0.55, 0, 0.12, lo, tz - 0.6, 'stone', TRIM, 0, 'bd')
        for zz in (5.2, 13.2, 19.3):
            if zz > lo:
                m.box(-0.12, 7.12, 0, 0.3, zz, zz + 0.4, 'stone', TRIM, 0, 'b')
        kk, cz = 20, 16.4  # the clock
        for r, n, c in ((1.95, 0.05, hexc(0x3b3a38)), (1.75, 0.08, hexc(0xf6f1e2))):
            m.poly([(3.5 + math.cos(i / kk * math.tau) * r, n, cz + math.sin(i / kk * math.tau) * r) for i in range(kk)], 'plain', c)
        for i in range(12):
            a = i / 12 * math.tau
            u, zz = 3.5 + math.cos(a) * 1.5, cz + math.sin(a) * 1.5
            m.box(u - 0.07, u + 0.07, 0.08, 0.11, zz - 0.07, zz + 0.07, 'plain', DARK, 0, 'b')
        for a, L, t in ((math.radians(-55), 0.95, 0.09), (math.radians(80), 1.4, 0.06)):
            c, s = math.cos(a), math.sin(a)
            m.poly([(3.5 - s * t * -1, 0.12, cz - c * t), (3.5 + c * L + s * t * 0.4, 0.12, cz + s * L - c * t * 0.4), (3.5 + c * L - s * t * 0.4, 0.12, cz + s * L + c * t * 0.4), (3.5 - s * t, 0.12, cz + c * t)], 'plain', DARK)
        m.cornice(7.0, tz - 0.6, 0.5, 0.7)
    m.at()
    m.box(-3.4, 3.4, -y0 - td + 0.1, -y0 - 0.1, 20.0, 20.1, 'stone', STONE, 0, 'bdlrf')
    m.cyl(0, -y0 - td / 2, 0.85, 0.35, 21.2, 22.6, 'metal', hexc(0x8a6a35), 0, 12)  # the bell
    a, b, c, e = m.hip(-tw / 2, tw / 2, y0, y0 + td, tz, 5.6, 0.35, 'tiles', SLATE)
    m.at()
    m.box(-0.05, 0.05, -y0 - td / 2 - 0.05, -y0 - td / 2 + 0.05, tz + 5.5, tz + 8.6, 'metal', hexc(0xc9a94a), 0, 'd')
    m.box(0.05, 1.7, -y0 - td / 2 - 0.02, -y0 - td / 2 + 0.02, tz + 7.3, tz + 8.4, 'plain', WHITE, 2, '')
    m.lowbox(-tw / 2, tw / 2, y0, y0 + td, 0, tz, 1, False)
    m.at(-w / 2, -d / 2)
    m.box(16.8, 21.2, 1.2, 3.0, 0, 0.15, 'stone', STONE, 0, 'bd')
    m.box(17.2, 20.8, 1.2, 2.5, 0.15, 0.3, 'stone', STONE, 0, 'bd')
    for k in (1, 3):
        side(m, k, w, d).wall(d, 0, z, m.row(0, d, 4, 1.6, 1.3, 2.7, trim=1) + m.row(0, d, 4, 1.6, 6.6, 3.2, trim=1, arch=0.8))
        m.cornice(d, z - 0.6, 0.6, 0.7)
    side(m, 2, w, d).wall(w, 0, z, m.row(0, w, 9, 1.6, 1.3, 2.7, trim=1) + m.row(0, w, 9, 1.6, 6.6, 3.2, trim=1))
    m.cornice(w, z - 0.6, 0.6, 0.7)
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 4.0, 0.5)
    for x in (-13, 13):
        m.chimney(x, 3.5, z + 1.6, z + 5.2, 1.6, 0.8)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def market(m):  # a covered market: long glazed arches, raised lantern along the ridge
    w, d, z = 40.0, 18.0, 6.8
    BR = hexc(0xa65f45)
    for k in range(4):
        L = (w, d, w, d)[k]
        side(m, k, w, d)
        n = 9 if k % 2 == 0 else 4
        mid = (n // 2) if k % 2 == 0 else None
        ops = m.row(0.4, L - 0.8, n, 3.2, 0.0, 5.2, arch=1.6, cols=4, rows=(0.3, 0.55), sill=0, frame=hexc(0x2f4a40), bar=0.09, deep=0.35)
        m.wall(L, 0, z, ops, 'brick', BR, 0)
        for i in range(n + 1):
            u = 0.4 + (L - 0.8) / n * i
            m.box(max(0, u - 0.35), min(L, u + 0.35), 0, 0.18, 0, z - 0.4, 'stone', TRIM, 0, 'bd')
        m.cornice(L, z - 0.4, 0.4, 0.5, steps=2)
        for i in range(n):
            if (i + k) % 3 == 0:
                c = 0.4 + (L - 0.8) / n * (i + 0.5)
                for j in range(6):
                    x0, x1 = c - 1.7 + 3.4 * j / 6, c - 1.7 + 3.4 * (j + 1) / 6
                    for q in ([(x0, 2.0, 2.5), (x1, 2.0, 2.5), (x1, 0.05, 3.3), (x0, 0.05, 3.3)],):
                        m.poly(q, 'plain', WHITE, 2 if j % 2 else 0)
                        m.poly([(p[0], p[1], p[2] - 0.02) for p in q[::-1]], 'plain', WHITE, 2 if j % 2 else 0)
    m.hip(-w / 2, w / 2, -d / 2, d / 2, z, 3.6, 0.5, 'tiles', SLATE, True, 0.35)
    lz, lw, ld = z + 3.4, 24.0, 5.0
    for k in range(4):
        L = (lw, ld, lw, ld)[k]
        side(m, k, lw, ld)
        m.at(m.o[0], m.o[1], lz, math.degrees(m.a))
        m.wall(L, 0, 2.0, m.row(0.2, L - 0.4, 12 if k % 2 == 0 else 2, 1.6, 0.45, 1.2, cols=2, rows=(), sill=0, frame=hexc(0x2f4a40)), 'plain', hexc(0x2f4a40), 0, 0.08)
    m.gable(-lw / 2, lw / 2, -ld / 2, ld / 2, lz + 2.0, 1.2, 0.5, 'tiles', SLATE, (hexc(0x2f4a40), 0))
    m.lowbox(-lw / 2, lw / 2, -ld / 2, ld / 2, lz, lz + 2, 0.8, False)
    m.lowbox(-w / 2, w / 2, -d / 2, d / 2, 0, z, 1, False)


@model
def fountain(m):  # the middle of the square
    st = hexc(0xd6cbb2)
    WATER = hexc(0x4f7f88)
    m.at()
    for r0, r1, z0, z1 in ((6.2, 6.2, 0, 0.2), (5.4, 5.3, 0.2, 0.95)):
        m.cyl(0, 0, r0, r1, z0, z1, 'stone', st, 0, 24)
    m.cyl(0, 0, 4.9, 4.9, 0.95, 0.97, 'plain', WATER, 0, 24)
    m.cyl(0, 0, 0.8, 0.5, 0.95, 2.4, 'stone', st, 0, 12)
    m.cyl(0, 0, 0.6, 2.3, 2.4, 2.9, 'stone', st, 0, 16)
    m.cyl(0, 0, 2.1, 2.1, 2.9, 2.92, 'plain', WATER, 0, 16)
    m.cyl(0, 0, 0.4, 0.3, 2.9, 4.0, 'stone', st, 0, 10)
    m.cyl(0, 0, 0.35, 1.1, 4.0, 4.3, 'stone', st, 0, 12)
    m.cyl(0, 0, 0.25, 0.0, 4.3, 5.4, 'stone', st, 0, 8)
    for i in range(8):
        a = i / 8 * math.tau
        x, y = math.cos(a) * 7.8, math.sin(a) * 7.8
        m.cyl(x, y, 0.22, 0.16, 0, 0.9, 'stone', st, 0, 8)
    k = 12
    p = lambda i, r, zz: (math.cos(i / k * math.tau) * r, math.sin(i / k * math.tau) * r, zz)
    for i in range(k):
        for r0, z0, r1, z1 in ((5.4, 0, 5.3, 0.95), (0.7, 0.95, 0.5, 2.4), (0.6, 2.4, 2.3, 2.9)):
            m.lowq([p(i + 1, r0, z0), p(i, r0, z0), p(i, r1, z1), p(i + 1, r1, z1)], 0.7)
        m.lowq([p(i + 1, 5.3, 0.96), p(i, 5.3, 0.96), (0, 0, 0.97)], 0.9)
        m.lowq([p(i + 1, 2.3, 2.92), p(i, 2.3, 2.92), (0, 0, 5.2)], 0.9)
