"""The ships themselves. Shapes and sizes follow real classes; names, numbers and flags are invented."""
import math, random
from kit import *


def destroyer():  # 155 m, after the Arleigh Burke class
    s = Ship('destroyer', 3); L, B = 155, 20
    s.hull(L, B, 6.3, lambda t: 6.2 + 1.2 * sm(.3, .55, t) + 5.2 * max(0, (t - .5) / .5) ** 1.8, GREY, deck=DECK, bow=(1.35, 1.05), stern=(.8, .92), rake=11, flare=1.7, wall=[(.9, 1.01, 1.0)], N=44)
    d = lambda f: s.edge(f)[1]
    s.hulltext('81', 5.2, 62, 6.6, WHITE); anchor(s, 66, 8.6)
    gun(s, 0, d(51), 51, 1.15); cells(s, 0, d(39), 38.5, 4, 8, 1.0, 1.55)
    # forward deckhouse: eight-sided, with the big flat radar faces on its corners
    y = 7.2
    F = prism(s, octo(-2, 31, 9.2, 5.5, 2), y, y + 6.5, octo(-2, 30.3, 8.5, 5.4, 2), GREY)
    y += 6.5; F = prism(s, octo(4, 30, 8.4, 6.2, 5), y, y + 6.4, octo(4.6, 28.6, 7.0, 6.0, 5), GREY)
    for i in (1, 3, 5, 7): F[i].mark(.14, .86, .2, .88, C(0x9aa1a4), off=.1); F[i].mark(.2, .8, .27, .81, C(0x8a9194), off=.14)
    y += 6.4; F = prism(s, octo(10, 28.3, 6.6, 3.4, 2), y, y + 3.0, octo(10.3, 27.6, 6.1, 3.4, 2), GREY)
    for i in (2, 3, 4, 5, 6): F[i].windows(1.2, 1.05, 1.0, .25, .25, 1); F[i].strip(1.15, 1.15, .2, 0, off=.03)
    s.house(13, 25, 4, y + 3, y + 5, GREY, 1.5, 1, .6)
    for x in (-3.2, 3.2): s.rod((x, y + 3, 21), (x, y + 4.2, 21), .5, GREY2); dish(s, x, y + 5, 21.4, 1.3)
    ciws(s, 0, d(31) + .2 + 6.3, 30.2 - 1, 1, 1.05)
    # raked tripod mast
    top = (0, y + 21, 5)
    s.rod((0, y, 16), top, .75, GREY, lv=0, n=8, r2=.32)
    for x in (-3.6, 3.6): s.rod((x, y - 2, 8), (x * .1, y + 15, 7.6), .42, GREY, lv=0, n=6)
    for yy, w in ((6, 5.5), (10, 4.2), (14, 3.0)): f = 16 - 11 * yy / 21; s.rod((-w, y + yy, f), (w, y + yy, f), .17, GREY2, n=4); [s.rod((x * w, y + yy - .8, f), (x * w, y + yy + 1.2, f), .2, DARK, n=5) for x in (-1, -.55, .55, 1)]
    s.box(0, y + 11.5, 11.5, 2.6, .3, 3, GREY2); dish(s, 0, y + 12.8, 12.6, 1.9); s.rod(top, (0, y + 27, 4.8), .1, DARK, n=4)
    # funnels
    for f0, f1 in ((-9, 1.5), (-33, -22)):
        b = 13.7 if f0 > -20 else 12.2
        s.house(f0, f1, 5.2, 7.2, b, GREY, .5, .5, .4)
        for x in (-2.5, 2.5):
            s.house(f0 + 1, f1 - 1, 2.0, b, b + 6.2, GREY, 1.8, .2, .35, x=x, top=DARK)
            for i in range(2): s.rod((x, b + 6, f0 + 3.3 + i * 2.7), (x, b + 7.3, f0 + 2.9 + i * 2.7), .75, DARK, n=9)
        for sd in (1, -1):
            for i in range(3): s.box(sd * 5.05, b - 4.4, f0 + 2.5 + i * 2.6, .25, 2.4, 2, DARK, lv=1)
    for i in (-1, 1): [s.rod((i * .9 - 3.4 * i, 8.2 + k * .55, -12.2 - j * .7), (i * .9 + 2.6 * i, 10.2 + k * .55, -12.2 - j * .7), .33, GREY2, n=8) for k in (0, 1) for j in (0, 1)]  # anti-ship missiles in their tubes
    rhib(s, 7.6, 7.3, -16); rhib(s, -7.6, 7.3, -16)
    # after deckhouse, missile field and hangars
    F = s.house(-50, -21, 8.3, 7.2, 13.0, GREY, .3, .2, .5); cells(s, 0, 13.0, -39, 8, 6, .5, 1.5)
    F['back'].mark(.07, .45, .03, .86, C(0x6a7176), off=.08); F['back'].mark(.55, .93, .03, .86, C(0x6a7176), off=.08)
    for x in (-1, 1): [F['back'].mark(.5 + x * .24 - .19, .5 + x * .24 + .19, k, k + .012, DARK, lv=1, off=.1) for k in (.2, .37, .54, .71)]
    ciws(s, 0, 13, -30.5, -1, 1.05); s.ball(5.4, 13, -33, 1.5); s.ball(-5.4, 13, -33, 1.5); s.box(0, 13, -48.5, 3, 2.2, 2, GREY)
    rafts(s, 8.9, 7.6, -48, -36); rafts(s, -8.9, 7.6, -48, -36)
    yd = s.edge(-62)[1]; helipad(s, yd + .05, -62.5, 6.4)
    for x in (-1, 1): strip(s, (x * 7.9, -51.5), (x * 7.3, -76), yd + .08, .35)
    strip(s, (0, -52), (0, -76), yd + .08, .25); s.text('81', 3.4, (0, yd + .03, -73), (1, 0, 0), (0, 0, 1))
    s.edge_rail(-77, -50, 2.6); s.edge_rail(32, 74, 3)
    s.box(5.5, 6.9, 45, 1, 1, 1.4, GREY2, lv=1); s.box(-5.5, 6.9, 45, 1, 1, 1.4, GREY2, lv=1)
    for f in (60, 64): s.box(1.6, d(f), f, .8, .7, .8, GREY2, lv=1); s.box(-1.6, d(f), f, .8, .7, .8, GREY2, lv=1)
    s.naval_lamps((6, y + 20), L, B, 7); s.marks = dict(gun=[0, d(51) + 3.2, -59], vls=[0, 14, 39], stack=[0, 20, 28]); return s


def frigate():  # 142 m, smooth-sided, after the FREMM and Gorshkov classes
    s = Ship('frigate', 4); L, B = 142, 19.6; G, G2 = C(0x7f8a90), C(0x6f797f)
    s.hull(L, B, 5.6, lambda t: 6.6 + .8 * sm(.4, .6, t) + 4 * max(0, (t - .6) / .4) ** 1.7, G, deck=C(0x59423a), bow=(1.3, 1.05), stern=(.86, .96), rake=11, flare=1.5, wall=[(.62, 1.01, 1.3)], N=40)
    d = lambda f: s.edge(f)[1]; s.hulltext('418', 4.2, 54, 6.4, WHITE); anchor(s, 60, 8)
    gun(s, 0, d(46), 46, 1.1, G); cells(s, 0, d(34), 33.5, 4, 8, .8, 1.55, G2)
    # one long house whose sides lean in, level with the hull
    s.house(-44, 27, 9.4, 7.0, 12.6, G, 2.2, .3, .9, top=C(0x4c5154))
    F = s.house(-4, 24, 8.3, 12.6, 18.2, G, 2.6, 1.0, 1.0, w2=7.2, top=DARK); F['front'].strip(3.6, 1.15, .4); F['front'].windows(3.65, 1.05, 1.1, .2, .4); [F[k].mark(.55 if k == 'right' else .03, .97 if k == 'right' else .45, .645, .85, GLASS, 'glass') for k in ('right', 'left')]
    # pyramid mast with radar faces, a round radar drum on top
    M = prism(s, octo(4, 16, 4.6, 1.8, 1.8), 18.2, 30, octo(8.2, 13.2, 1.9, .8, .8), G, DARK)
    for i in (0, 2, 4, 6): M[i].mark(.22, .78, .42, .75, G2, off=.1)
    s.rod((0, 30, 10.6), (0, 33, 10.6), 2.0, G, lv=0, n=14, r2=1.8); s.ball(0, 32.6, 10.6, 1.9, G, n=14, m=5, foot=.1, sy=.6); s.rod((0, 33, 10.6), (0, 43, 10.6), .22, DARK, lv=0, n=5); s.rod((-4.5, 27, 11), (4.5, 27, 11), .16, G2, n=4)
    for x in (-5.4, 5.4): s.ball(x, 18.2, 1, 1.35, WHITE)
    # funnel block and after mast
    s.house(-22, -9, 5.6, 12.6, 19.2, G, 1.6, 1.2, 1.4, top=DARK); [s.rod((x, 19, -16), (x, 20.3, -16.4), 1.1, DARK, n=10) for x in (-2, 2)]
    prism(s, octo(-31, -25, 2.8, .8, .8), 12.6, 24, octo(-29.5, -26.5, 1.1, .4, .4), G); dish(s, 0, 25.6, -28, 3.1, G); s.rod((0, 24, -28), (0, 25, -28), .5, DARK)
    F = s.house(-44, -33, 7.6, 12.6, 15.6, G, .5, .4, .8); gun(s, 0, 15.6, -39, .62, G, True)
    s.patch([(-6.6, 7.1, -44.2), (6.6, 7.1, -44.2), (6.4, 12.0, -43.95), (-6.4, 12.0, -43.95)], G2, 'paint', 0)
    for i in range(7): s.poly([(-6.5, 7.6 + i * .62, -44.3), (6.5, 7.6 + i * .62, -44.3), (6.5, 7.7 + i * .62, -44.3), (-6.5, 7.7 + i * .62, -44.3)], DARK, 'paint', 1)
    for i in (-1, 1): [s.rod((i * 1.2 - 3.6 * i, 13.4, -6.2 - j * 1.1 - (i > 0) * 3), (i * 1.2 + 3 * i, 15.3, -6.2 - j * 1.1 - (i > 0) * 3), .42, G2, n=8) for j in (0, 1)]
    for sd in (1, -1): s.box(sd * 9.0, 8.2, -26, .3, 3.2, 8, DARK, lv=0); rhib(s, sd * 8.2, 8.2, -26, .9)
    rafts(s, 8.3, 12.7, 2, 12); rafts(s, -8.3, 12.7, 2, 12)
    yd = d(-57); helipad(s, yd + .05, -57, 6.2, c=C(0xd8d6c8)); [strip(s, (x * 8.2, -45), (x * 8, -70), yd + .08, .35) for x in (-1, 1)]; s.edge_rail(-70.5, -45, 2.6)
    s.naval_lamps((10.6, 42), L, B, 7); s.marks = dict(gun=[0, d(46) + 3, -54], vls=[0, d(34) + 2, -33], stack=[0, 20.5, 16]); return s


def attack():  # 56 m missile boat, after the Tarantul and Houbei kind
    s = Ship('attack', 5); L, B = 56, 10.4; G = C(0x76838a); G2 = C(0x626d73)
    s.hull(L, B, 2.4, lambda t: 3.0 + 1.9 * sm(.45, 1, t), G, deck=C(0x5a463e), bow=(1.25, 1.0), stern=(.9, .96), rake=6, flare=1.5, boot_h=(-.3, .35), wall=[(.7, 1.01, .6)], N=30)
    d = lambda f: s.edge(f)[1]; s.hulltext('907', 2.0, 19.5, 2.9, WHITE)
    gun(s, 0, d(15), 15.5, .72, G)
    F = s.house(-9, 10.5, 4.1, 3.1, 6.4, G, 1.8, .4, .5); F = s.house(-3, 7.6, 3.3, 6.4, 9.0, G, 1.5, .8, .5, top=G2); F['front'].strip(.95, .85, .25); F['left'].strip(.95, .85, .3); F['right'].strip(.95, .85, .3); F['front'].windows(1, .75, .7, .2, .3)
    s.ball(0, 9, 3, 1.5, C(0xaab0b2)); s.lattice(0, -2.2, 9, 15, 1.1, .5, G2, 1, 3, .09); s.rod((-2, 13.4, -2.2), (2, 13.4, -2.2), .09, G2, n=4); dish(s, 0, 15.7, -2.2, 1.4); s.rod((0, 15, -2.2), (0, 19, -2.2), .07, DARK, lv=0, n=4)
    for sd in (1, -1):  # pairs of big launch tubes on each side
        for k in (0, 1): a = (sd * 4.0, 4.2 + k * 1.45, -13.5); b = (sd * 3.6, 5.7 + k * 1.45, -3.6); s.rod(a, b, .68, G2, lv=0, n=10); s.rod(b, add(b, (0, .03, .2)), .74, DARK, n=10)
        s.box(sd * 3.9, 3.0, -9, 1.0, 1.4, 5, G2)
    s.house(-20, -14.5, 2.5, 3.0, 5.0, G, .4, .4, .3); ciws(s, 0, 5, -17.4, -1, .72); ciws(s, 0, 3.0, -23, -1, .7)
    for i in range(3): s.box(0, 3, -25.6, 5, .5, .5, G2, lv=1)
    s.edge_rail(-27.5, -14, 2.4); s.edge_rail(11, 26, 2.4); s.naval_lamps((-2, 15.4), L, B, 3.4); s.marks = dict(gun=[0, 6.6, -20], stack=[0, 4, 27]); return s


def patrol():  # 27 m coast guard cutter: white with an orange slash
    s = Ship('patrol', 6); L, B = 27, 6.2
    s.hull(L, B, 1.5, lambda t: 1.9 + 1.5 * sm(.4, 1, t), WHITE, deck=C(0x8c9396), bow=(1.25, 1.0), stern=(.92, .97), rake=3.6, flare=1.5, boot_h=(-.2, .2), N=24, wall=[(.72, 1.01, .35)], band=lambda t, j, c, z: (ORANGE, 'paint') if .705 < t < .77 else (C(0x1f3c78), 'paint') if .785 < t < .8 else (c, z))
    F = s.house(-5.5, 6.2, 2.4, 2.0, 4.1, WHITE, 1.0, .2, .25, top=C(0xb9bec0)); [F[k].windows(1, .6, .6, .8, .8, 1) for k in ('left', 'right')]
    F = s.house(-2.6, 4.6, 2.0, 4.1, 6.2, WHITE, .9, .5, .3, top=C(0xc9cdce)); [F[k].strip(.75, .85, .15) for k in F if k != 'top']
    s.rod((0, 6.2, 0), (0, 10.4, -.9), .16, WHITE, lv=0, n=6); s.rod((-1.3, 8.6, -.5), (1.3, 8.6, -.5), .06, WHITE, n=4); dish(s, 0, 9.2, -.2, .9, WHITE); s.ball(0, 6.2, 2, .55); s.box(0, 6.25, 3.3, 1.8, .25, .4, C(0x2a58c8), 'lamp', 1)
    s.box(0, s.edge(8.4)[1], 8.4, .7, .9, .9, GREY2); s.rod((0, 3.9, 8.6), (0, 4.1, 10.2), .06, DARK, n=5); rhib(s, 0, 1.9, -9.6, .78); s.edge_rail(-13, -6, 1.8); s.edge_rail(7, 12.6, 1.8)
    s.text('07', 1.5, (0, 6.24, -1.2), (1, 0, 0), (0, 0, 1), C(0x1f3c78)); s.naval_lamps((0, 10.3), L, B, 2.4); s.lamp(0, 6.8, 3.3, 'blue', 1.5); s.marks = dict(stack=[0, 2, 13]); return s


def person(s, x, y, f, top, leg=C(0x23282e), skin=C(0xb98a66), lv=2, hat=None, sit=False):
    h = .45 if sit else .85
    s.box(x, y, f, .34, h, .24 if not sit else .5, leg, lv=lv); s.box(x, y + h, f, .46, .62, .28, top, lv=lv); s.box(x, y + h + .64, f, .22, .26, .24, hat or skin, lv=lv)


def rib():  # 11 m navy rigid inflatable with its crew
    s = Ship('rhib', 7); K = C(0x35393b)
    s.hull(10.4, 2.5, .5, lambda t: .55 + .6 * sm(.4, 1, t), C(0x4b5357), deck=C(0x565d60), bow=(1.1, .9), stern=(.95, .98), rake=1.6, boot_h=(-.1, .05), under=K, boot=K, N=16)
    P = [(1.42, .85, -5.2), (1.45, .9, 0), (1.3, 1.1, 2.6), (.8, 1.35, 4.5), (0, 1.5, 5.5)]
    for a, b in zip(P, P[1:]):
        for d in (1, -1): s.rod((a[0] * d, a[1], a[2]), (b[0] * d, b[1], b[2]), .33, K, lv=0, n=8)
    s.box(0, .6, -.6, .95, 1.25, 1.3, C(0x6b7377)); s.poly([(.45, 1.85, 0), (-.45, 1.85, 0), (-.38, 2.35, -.3), (.38, 2.35, -.3)], GLASS, 'glass', 0); s.rod((-.9, .7, -3.2), (-.7, 2.9, -3.4), .05, STEEL); s.rod((.9, .7, -3.2), (.7, 2.9, -3.4), .05, STEEL); s.rod((-.7, 2.9, -3.4), (.7, 2.9, -3.4), .05, STEEL); s.ball(0, 2.9, -3.4, .25)
    [s.box(x, .6, -4.9, .55, 1.3, .8, DARK) for x in (-.5, .5)]; s.rod((0, .7, 2.6), (0, 1.9, 2.6), .07, STEEL); s.rod((0, 1.9, 2.4), (0, 2.0, 3.9), .05, DARK)
    for x, f in ((0, -1.6), (-.75, -1.7), (.75, -1.7), (-.8, -3), (.8, -3), (0, 1.9)): person(s, x, .65, f, C(0x3d4a3a), lv=1, hat=C(0x2c332b))
    s.lamp(0, 3.1, -3.4, 'white', .5); s.marks = dict(stack=[0, .6, 5]); return s


def gofast():  # a 14 m race boat, the kind smugglers use
    s = Ship('gofast', 8)
    s.hull(14, 2.9, .6, lambda t: 1.0 + .25 * sm(.3, .8, t), WHITE, deck=WHITE, bow=(1.0, .75), stern=(.95, .98), rake=2.6, boot_h=(-.12, .06), under=WHITE, boot=BLACK, N=20, surf='tint')
    for d in (1, -1): s.poly([(d * .12, 1.28, 6), (d * .5, 1.27, 1), (d * 1.0, 1.27, 1), (d * .22, 1.28, 6)][::-d], WHITE, 'tint', 0)
    s.house(-4.6, 1.2, 1.1, 1.2, 1.24, DARK, top=C(0x2b2d30)); s.poly([(.95, 1.25, .9), (-.95, 1.25, .9), (-.75, 1.85, -.1), (.75, 1.85, -.1)], GLASS, 'glass', 0); [s.box(x, 1.2, f, .7, .8, .5, CREAM, lv=1) for x in (-.5, .5) for f in (-1.2, -3)]
    [s.box(x, .9, -6.9, .5, 1.25, .8, DARK) for x in (-.9, -.3, .3, .9)]; person(s, .5, 1.3, -.9, C(0x22252a), lv=1); person(s, -.5, 1.3, -2.6, C(0x6a2420), lv=1); s.marks = dict(stack=[0, .6, 7]); return s


def cranes(s, x, y, f, h, reach, col=YEL, ahead=True, lv=0, r=.55):
    d = 1 if ahead else -1; s.rod((x, y, f), (x, y + h, f), r * 1.5, col, lv=0, n=8, r2=r * 1.2); s.box(x, y + h - 1, f + .6 * d, 2.6, 2.4, 3, col); e = (x, y + h + reach * .12, f + reach * d)
    for q in (-.7, .7): s.rod((x + q, y + h, f + 1.5 * d), (x + q * .5, e[1], e[2]), r * .4, col, lv=0, n=4)
    for i in range(1, 7): k = i / 7; s.rod((x - .6, y + h + reach * .12 * k, f + reach * d * k), (x + .6, y + h + reach * .12 * (k + .07), f + reach * d * (k + .07)), .12, col, n=3, cap=False)
    s.rod((x, y + h + 1, f), (e[0], e[1], e[2]), .07, DARK, n=3, cap=False)


def tower(s, f0, f1, w, y0, n, col=WHITE, dh=2.9, wing=0.0, cut=7.0, sidew=True):  # an accommodation block n decks high with a bridge on top
    y = y0
    for i in range(n):
        F = s.house(f0, f1, w, y, y + dh, col, top=C(0x7f8a84) if i == n - 1 else None, cut=cut)
        for k in ('front', 'back') + (('left', 'right') if sidew else ()): F[k].windows(1.1, .85, .75, 1.15, .9, 1)
        if i: s.house(f0 - .9, f0, w, y - .08, y + .08, col, top=C(0x7f8a84)); s.rail([(-w, y, f0 - .85), (w, y, f0 - .85)], step=3)
        y += dh
    F = s.house(f0 + 2, f1 + .8, w * .82, y, y + 3.0, col, -.5, .2, 0, top=C(0x7f8a84)); F['front'].strip(1.1, 1.2, .2); F['left'].strip(1.1, 1.2, .3); F['right'].strip(1.1, 1.2, .3); F['back'].windows(1.1, 1, 1, 1.5)
    if wing: [s.house(f1 - 3.4, f1 + .6, (wing - w * .82) / 2, y - .2, y + 1.1, col, x=d * (wing + w * .82) / 2, top=C(0x7f8a84)) for d in (1, -1)]
    y += 3; m = (f0 + f1) / 2 + 1; s.lattice(0, m, y, y + 7.5, .9, .5, WHITE, 1, 3, .13); s.rod((-3, y + 5, m), (3, y + 5, m), .12, WHITE, n=4); dish(s, 0, y + 8.1, m, 2.0, WHITE); dish(s, 0, y + 5.9, m + 1.2, 1.3, WHITE); s.ball(w * .5, y, m - 2, .9); s.ball(-w * .5, y, m - 2, .7); s.rod((0, y + 7, m), (0, y + 12, m), .08, DARK, n=4)
    return y, m


def funnel(s, f, y, w, l, h, band=C(0x1d4f9c), col=WHITE, x=0.0):
    F = s.house(f - l / 2, f + l / 2, w / 2, y, y + h, col, .8, .2, .15, x=x, top=DARK); [F[k].mark(0, 1, .5, .82, band, 'tint', off=.06) for k in ('left', 'right', 'front', 'back')]
    for i in range(3): s.rod((x + (i - 1) * w * .26, y + h, f - .3), (x + (i - 1) * w * .26, y + h + 1.6, f - .8), .42, DARK, n=7)


def merchant_bow(s, f, y):
    for d in (1, -1): s.box(d * 3.2, y, f, 2.2, 1.5, 2.6, C(0x6d8a78), lv=1); s.rod((d * 3.2, y + 1, f - 1), (d * 3.2, y + 1, f + 1), .9, DARK, n=8); [s.rod((d * 5.5, y, f + q), (d * 5.5, y + .9, f + q), .3, DARK, n=7) for q in (-4, -6, 3)]
    s.rod((0, y, f + 3), (0, y + 10, f + 3), .35, WHITE, lv=0, n=6, r2=.15)


BOXES = [C(h) for h in (0x8a2f24, 0x27508c, 0x2f6b4a, 0xb8692a, 0x8d9397, 0x3a4a5c, 0xc9c5b6, 0x6d2432, 0x1d7f92, 0xa98d2c, 0xd7d9d8, 0x5d2f22, 0x1c3a66, 0x7a7f82)]


def container():  # 300 m, 42 m wide box ship
    s = Ship('container', 9); L, B = 300, 42.8; d0 = 15.5; r = s.r
    s.hull(L, B, 11.5, lambda t: d0 + 5.5 * sm(.9, .96, t), WHITE, deck=C(0x6e3a2e), bow=(2.3, 1.75), stern=(.55, .95), rake=13, flare=2.2, sr=5, mid=.6, bulb=5, boot_h=(-.5, 1.6), boot=RED, N=46, surf='tint', wall=[(.93, 1.01, 1.4)], wallcol=WHITE)
    s.hulltext('SAHAB LINE', 7.5, -12, 8, WHITE); merchant_bow(s, 133, 21)
    by, bm = tower(s, -62, -48, 16.5, d0, 11, WHITE, 2.9, 21.3, 9.0); funnel(s, -108, d0, 9, 11, 27, col=WHITE); s.house(-115, -101, 11, d0, d0 + 11, WHITE)
    for d in (1, -1): s.boat(d * 18.5, d0 + 7, -55, 8.5)
    # bays of containers, 12.2 m long, with lashing bridges between them; only the sides one can see are drawn
    bays = [f for f in [125 - i * 14.4 for i in range(20)] if not (-69 < f - 6 < -42) and not (-122 < f - 6 < -95) and f > -142]
    nx = 17; cw = 2.46; g = .07
    for bi, f in enumerate(bays):
        we = s.edge(f - 2)[0] if f > 90 else B / 2; n = min(nx, int((min(we, s.edge(f - 12)[0]) * 2 - .4) / 2.5)); n -= 1 - n % 2
        base = d0 + 1.9 if f < 112 else 23; cap = min(8, 3 + int((120 - f) / 9)) if f > -40 else 7; low = r.randint(0, 2) if r.random() < .45 else 0
        H = [max(1, cap - low - (1 if r.random() < .22 else 0) - (r.randint(1, 3) if r.random() < .07 else 0)) for _ in range(n)]
        half = [r.random() < .3 for _ in range(n)]
        for i in range(n):
            x = (i - (n - 1) / 2) * 2.52; prev = None
            for t in range(H[i]):
                c = prev if prev and r.random() < .35 else r.choice(BOXES); prev = c; c = mix(c, (.5, .5, .5), r.random() * .16); y = base + t * 2.62; a, b, l0, l1, yt = x - cw / 2, x + cw / 2, f - 12.2, f, y + 2.6
                s.poly([(b, y, l1), (a, y, l1), (a, yt, l1), (b, yt, l1)], c, 'box'); s.poly([(a, y, l0), (b, y, l0), (b, yt, l0), (a, yt, l0)], c, 'box')
                if i == n - 1 or H[i + 1] <= t: s.poly([(b, y, l0), (b, y, l1), (b, yt, l1), (b, yt, l0)], c, 'box')
                if i == 0 or H[i - 1] <= t: s.poly([(a, y, l1), (a, y, l0), (a, yt, l0), (a, yt, l1)], c, 'box')
                if t == H[i] - 1: s.poly([(a, yt, l0), (b, yt, l0), (b, yt, l1), (a, yt, l1)], mix(c, (.62, .6, .57), .18), 'box')
        w = n * 1.26; s.house(f - 12.4, f + .2, w, d0 if f < 112 else 21, base - .1, C(0x6e3a2e), cut=14)
        for yy in range(1, 4): s.box(0, base + yy * 2.62, f - 13.3, w * 2, .25, .9, C(0x7c8488), lv=1)
        for q in range(0, n + 1, 4): s.rod((-w + q * 2.52, base, f - 13.3), (-w + q * 2.52, base + 8.4, f - 13.3), .2, C(0x7c8488), lv=1, n=4)
    s.edge_rail(-148, 112, 4, lv=1); s.lamp(0, by + 8, bm, 'white', 1.6); s.lamp(0, 31, 136, 'white', 1.3); s.lamp(21, by, bm, 'green'); s.lamp(-21, by, bm, 'red'); s.lamp(0, 18, -149, 'white'); [s.lamp(x, d0 + 9, f, 'warm', .8) for x in (-20, 20) for f in (-46, -118)]
    s.marks = dict(stack=[0, 44, 109]); return s


def tanker():  # 250 m crude carrier
    s = Ship('tanker', 10); L, B = 250, 43; d0 = 9.5; P = C(0x8b3b2c)
    s.hull(L, B, 12, lambda t: d0 + 3.2 * sm(.92, .955, t), WHITE, deck=P, bow=(3.4, 2.7), stern=(.6, .9), rake=6, flare=2, sr=4, mid=.66, bulb=5, boot_h=(-.5, 1.2), boot=RED, N=40, surf='tint', wall=[(.945, 1.01, 1.2)])
    s.hulltext('NO SMOKING', 3.0, -84, 6.0, WHITE); merchant_bow(s, 113, 12.7); y = d0
    by, bm = tower(s, -112, -97, 14, y, 5, WHITE, 2.9, 21.3); s.house(-121, -113, 9, y, y + 9, WHITE); funnel(s, -117, y + 9, 8, 7, 13); [s.boat(d * 16.3, y + 5, -106, 8) for d in (1, -1)]
    F = s.patch([(13, y + 11.9, -96.9), (-13, y + 11.9, -96.9), (-13, y + 14.1, -96.9), (13, y + 14.1, -96.9)], WHITE, cut=30); s.text('SAFETY FIRST', 1.9, (0, y + 13, -96.9), (-1, 0, 0), (0, 1, 0), C(0xb02018))
    for x in [-4.5 + i * 1.5 for i in range(7)]: s.rod((x, y + 2.1, -92), (x, y + 2.1, 104), .33 if abs(x) < 3.5 else .24, C(0x9a9f9c) if int(x * 2) % 2 else C(0xa84a36), lv=0, n=6)
    for i in range(24): f = -90 + i * 8.4; s.box(0, y, f, 11.4, 1.7, .45, P, lv=1)
    s.box(0, y + 3.2, 5, 1.7, .25, 196, C(0x9aa19c), lv=0); s.rail([(.9, y + 3.4, -92), (.9, y + 3.4, 102)], step=6, lv=1); s.rail([(-.9, y + 3.4, 102), (-.9, y + 3.4, -92)], step=6, lv=1)
    for k in (-3, -1, 1, 3): s.rod((-19, y + 2.6, 6 + k * 1.6), (19, y + 2.6, 6 + k * 1.6), .42, C(0xa84a36), lv=0, n=6)
    for d in (1, -1): s.box(d * 17, y, 6, 5, 1.2, 15, C(0x59615f)); cranes(s, d * 9.5, y, 14, 9, 17, WHITE, False)
    for i in range(6):
        f = -78 + i * 30
        for d in (1, -1): s.rod((d * 11, y, f), (d * 11, y + 1.3, f), 1.1, C(0xa84a36), lv=0, n=10); s.rod((d * 14.5, y, f + 9), (d * 14.5, y + 2.6, f + 9), .35, C(0xc9ccc9), n=6); s.box(d * 8.5, y, f + 15, 1.4, 1.1, 1.4, WHITE, lv=1)
    for i in range(1, 7): strip(s, (-21, -95 + i * 28), (21, -95 + i * 28), y + .12, .5, C(0x70291d)); 
    s.rod((0, y, 52), (0, y + 14, 52), .4, WHITE, lv=0, n=6); s.edge_rail(-122, 104, 4, lv=1)
    s.lamp(0, by + 8, bm, 'white', 1.6); s.lamp(0, 23, 116, 'white', 1.3); s.lamp(21, by, bm, 'green'); s.lamp(-21, by, bm, 'red'); s.lamp(0, 12, -124, 'white'); s.marks = dict(stack=[0, 32, 118]); return s


def bulk():  # 190 m dry cargo ship with deck cranes
    s = Ship('bulk', 11); L, B = 190, 32.2; y = 9.8; P = C(0x7c3a2d)
    s.hull(L, B, 9.5, lambda t: y + 3 * sm(.9, .935, t), WHITE, deck=P, bow=(3.2, 2.5), stern=(.6, .92), rake=5, flare=2, sr=4, mid=.66, bulb=4, boot_h=(-.5, 2.4), boot=RED, N=36, surf='tint', wall=[(.93, 1.01, 1.1)])
    s.hulltext('ORYX BULK', 4.2, -8, 6.4, WHITE); merchant_bow(s, 86, 12.8); by, bm = tower(s, -84, -72, 11.5, y, 5, WHITE, 2.8, 15.9); funnel(s, -88, y, 7, 6, 20); [s.boat(d * 13, y + 5, -78, 7.5) for d in (1, -1)]
    for i in range(5):  # holds
        f = -54 + i * 29; w = 9.2; s.house(f - 9.5, f + 9.5, w, y, y + 1.9, C(0x6a3329), cut=10, top=C(0x8f4636)); s.house(f - 9.2, f - .15, w + .3, y + 1.9, y + 2.9, C(0x9a5242), top=C(0x9a5242), cut=10); s.house(f + .15, f + 9.2, w + .3, y + 1.9, y + 2.9, C(0x9a5242), top=C(0x9a5242), cut=10)
        for q in range(-8, 9, 2): s.box(0, y + 2.9, f + q, 18, .16, .25, C(0x84402f), lv=1)
        if i < 4: cranes(s, 0, y, f + 14.5, 13, 21, C(0xd9d6c6), i % 2 == 0, r=.8)
    s.edge_rail(-93, 76, 4, lv=1); s.lamp(0, by + 8, bm, 'white', 1.5); s.lamp(0, 22, 89, 'white', 1.2); s.lamp(16, by, bm, 'green'); s.lamp(-16, by, bm, 'red'); s.lamp(0, 12, -94, 'white'); s.marks = dict(stack=[0, 31, 88]); return s


def cruise():  # 290 m cruise ship
    s = Ship('cruise', 12); L, B = 290, 36; d0 = 13.5; W = WHITE
    s.hull(L, B, 8.3, lambda t: d0 + 4.5 * sm(.8, .95, t), W, deck=C(0x9a7e5c), bow=(1.9, 1.35), stern=(.66, .95), rake=14, flare=2, sr=3, mid=.55, bulb=5, boot_h=(-.5, .9), boot=C(0x1c3a66), under=C(0x1c3a66), N=46, band=lambda t, j, c, z: (C(0x1c3a66), 'tint') if j == 3 else (c, z), wall=[(.86, 1.01, 1.2)])
    for d in (1, -1):  # portholes
        for yy in (7.8, 10.6):
            for i in range(66): f = -112 + i * 3.1; w = s.side(f, yy) + .07; Q = [(w * d, yy, f), (w * d, yy, f + 1), (w * d, yy + .9, f + 1), (w * d, yy + .9, f)]; s.poly(Q if d > 0 else Q[::-1], GLASS, 'glass', 1)
    y = d0; F = s.house(-132, 92, 16.2, y, y + 5.2, W, 3, 0, 0, cut=12); [F[k].strip(.4, 2.2, 1.5) for k in ('left', 'right')]
    for d in (1, -1):
        for i in range(13): s.boat(d * 17.2, y + 2.6, -88 + i * 13, 10.5, W, 0, ORANGE)
    y += 5.2
    for i in range(7):  # decks of balconies
        f0, f1 = -130 + i * 3.4, 92 - i * 3.8; F = s.house(f0, f1, 17.6, y, y + 2.85, W, .8, 0, 0, cut=14, top=C(0xb39a74), w2=14.5)
        for k in ('left', 'right'): F[k].mark(.02, .93 if k == 'right' else .98, .30, .9, C(0x2c3740), 'glass', 0, .06) if k == 'right' else F[k].mark(.07, .98, .30, .9, C(0x2c3740), 'glass', 0, .06)
        n = int((f1 - f0) / 3.3)
        for d in (1, -1):
            for q in range(2, n - 4): f = f0 + 3 + q * 3.3; s.box(d * 17.9, y + .1, f, .75, 2.7, .22, W, lv=1)
            s.box(d * 18.0, y - .1, (f0 + f1) / 2 - 8, .95, .22, f1 - f0 - 30, W); s.box(d * 18.42, y + .1, (f0 + f1) / 2 - 8, .08, .95, f1 - f0 - 30, C(0x7d9aa6), 'glass', 0)
        F['back'].strip(.9, 1.5, 1, 0); F['front'].windows(1, 1.2, 2.2, 1.2, 1, 1); y += 2.85
    F = s.house(50, 70, 15, y - 2.85 * 2, y - 2.85 + .2, W, 1.5); B2 = s.house(52, 68.5, 19.2, y - 5.6, y - 2.6, W, .5, .3, w2=17); [B2[k].strip(1, 1.3, .2) for k in ('front', 'left', 'right')]
    # the top: pool, glass roof, sports court, funnel in the shape of a wing, slide
    f0 = -102; s.house(-104, 62, 15, y, y + 3.1, W, 1.5, 0, 0, cut=12, top=C(0xb89c72)); y1 = y + 3.1; [s.box(d * 14.9, y1, -20, .1, 1.2, 160, C(0x7d9aa6), 'glass', 0) for d in (1, -1)]
    for f, l, w in ((14, 20, 8), (-26, 12, 7)): s.box(0, y1, f, w + 3, .7, l + 3, W); s.poly([(-w / 2, y1 + .75, f - l / 2), (w / 2, y1 + .75, f - l / 2), (w / 2, y1 + .75, f + l / 2), (-w / 2, y1 + .75, f + l / 2)], C(0x2aa5c0), 'paint', 0)
    r = s.r
    for i in range(170): x = r.choice((-1, 1)) * r.uniform(7, 13.6); f = r.uniform(-38, 28); s.box(x, y1, f, .7, .35, 1.8, r.choice((WHITE, C(0x2a6fb0), C(0xe3c25a))), lv=1)
    s.house(34, 54, 10, y1, y1 + 3.4, W, 2, 1, 1, top=C(0x9ab4bd)); F = s.house(-66, -44, 6.5, y1, y1 + 5, W, 1, 1, .5); F = s.house(-64, -47, 5.2, y1 + 5, y1 + 15, C(0x1c3a66), 5, -4, 1.2, top=DARK, surf='tint'); [s.rod((x, y1 + 14, -62), (x, y1 + 17.5, -65), .9, DARK, lv=0, n=8) for x in (-2.4, 0, 2.4)]
    s.box(0, y1 + .05, -84, 15, .2, 26, C(0x3d7a52)); strip(s, (-7, -84), (7, -84), y1 + .3, .3); [s.ball(x, y1, f, 2.3) for x, f in ((-10, -58), (10, -58), (-9.5, 58), (9.5, 58))]; s.lattice(0, 47, y1 + 3.4, y1 + 15, 1.4, .6, WHITE, 1, 4, .16); dish(s, 0, y1 + 15.5, 47, 2, WHITE)
    yd = s.edge(112)[1]; helipad(s, yd, 110, 7, c=C(0xe8d23a)); s.edge_rail(95, 140, 3)
    s.lamp(0, y1 + 15, 47, 'white', 1.6); s.lamp(18, y - 3, 60, 'green'); s.lamp(-18, y - 3, 60, 'red'); s.lamp(0, 16, -144, 'white'); [s.lamp(d * 14, y1 + 2, f, 'warm', .9) for d in (1, -1) for f in range(-96, 60, 22)]; s.marks = dict(stack=[0, y1 + 18, 64]); return s


def oiler():  # 205 m naval replenishment ship: cargo rigs with hoses either side
    s = Ship('oiler', 13); L, B = 205, 29.6; y = 9; P = C(0x555b5e)
    s.hull(L, B, 9, lambda t: y + 5.5 * sm(.74, .8, t), GREY, deck=P, bow=(2.0, 1.5), stern=(.66, .93), rake=10, flare=2, sr=3, mid=.55, N=40, wall=[(.86, 1.01, 1.2)], boot_h=(-.5, .8)); s.hulltext('205', 5.5, 78, 9, WHITE)
    F = s.house(56, 74, 12, 14.5, 20, GREY, 1, .5, .3); F = s.house(58, 73, 10.5, 20, 25.5, GREY, 1.2, .5, .3); [F[k].windows(1, .9, .8, 1.3) for k in ('front', 'back')]; F = s.house(60, 72.5, 12.5, 25.5, 28.6, GREY, .8, .5, .2); [F[k].strip(1.1, 1.1, .3) for k in ('front', 'left', 'right')]; s.lattice(0, 64, 28.6, 42, 1.4, .6, GREY2, 1, 4, .16); dish(s, 0, 42.6, 64, 2.4)
    F = s.house(-76, -48, 13, y, y + 6, GREY, .3, .3, .3); F = s.house(-74, -52, 10, y + 6, y + 11.5, GREY, .5, .3, .5); [F[k].windows(1, .9, .8, 1.3) for k in ('front', 'left', 'right')]; funnel(s, -62, y + 11.5, 9, 9, 10, GREY2, GREY); ciws(s, 6, y + 11.5, -54, 1); ciws(s, -6, y + 11.5, -72, -1); helipad(s, s.edge(-89)[1], -89, 7.5)
    for i, f in enumerate((-36, -14, 8, 30)):  # kingposts
        for d in (1, -1): s.rod((d * 8, y, f), (d * 8, y + 21, f), .75, GREY, lv=0, n=8); s.rod((d * 8, y + 19, f), (d * 14.6, y + 21.5, f), .35, GREY2, lv=0, n=5); s.rod((d * 14.4, y + 21, f), (d * 12.5, y + 2, f), .3, BLACK, lv=0, n=6); s.box(d * 11.8, y, f, 3.4, 2.6, 4, GREY2)
        s.rod((-8.4, y + 20.4, f), (8.4, y + 20.4, f), .6, GREY, lv=0, n=6); s.box(0, y, f, 9, 3.2, 8, GREY2, top=P)
    for x in (-3, -1, 1, 3): s.rod((x, y + 3.9, -46), (x, y + 3.9, 54), .28, C(0x8c9295), lv=0, n=5)
    s.edge_rail(-101, 50, 3.5, lv=1); s.naval_lamps((64, 42), L, B, y); s.marks = dict(stack=[0, 32, 62], hose=[14.5, y + 20, -8]); return s


def trawler():  # 32 m fishing boat with its booms out
    s = Ship('trawler', 14); L, B = 32, 8.4; W = C(0xe4e2da)
    s.hull(L, B, 2.8, lambda t: 1.9 + 3.0 * sm(.45, 1, t) + .5 * sm(.3, 0, t), WHITE, deck=C(0x8a6a48), bow=(2.2, 1.6), stern=(.7, .92), rake=3.2, flare=1.8, boot_h=(-.3, .3), N=24, surf='tint', wall=[(0, 1.01, 1.0)]); s.hulltext('OV 214', .95, 9.0, 2.5, WHITE, 1)
    y = 2.0; F = s.house(2, 9, 3.1, y, y + 2.9, W, .2, .2); [F[k].windows(1.2, .7, .6, .9) for k in ('left', 'right')]; F = s.house(3.2, 8.8, 2.6, y + 2.9, y + 5.3, W, -.3, .3, .1, top=C(0x3c6f78)); [F[k].strip(1, .9, .2) for k in F if k != 'top']
    funnel(s, 2.6, y + 2.9, 1.3, 1.2, 3.4, x=1.6); s.rod((0, y + 5, 5), (0, y + 13, 4.4), .16, C(0xd8b23a), lv=0, n=6); dish(s, 0, y + 8.4, 5.4, .8, WHITE)
    for d in (1, -1): s.rod((d * 1.4, y, -3), (0, y + 9, -3.4), .2, C(0xd8b23a), lv=0, n=6); s.rod((d * .5, y + 1, -2.6), (d * 9.5, y + 7.5, -3), .13, C(0xd8b23a), lv=0, n=5); s.rod((0, y + 9, -3.4), (d * 9.5, y + 7.5, -3), .04, DARK, n=3); s.rod((d * 9.5, y + 7.5, -3), (d * 9.8, -.3, -14), .05, DARK, n=3); s.rod((d * 2.4, y, -15.3), (d * 2.4, y + 4.6, -15.3), .18, C(0xd8b23a), lv=0, n=6)
    s.rod((-2.4, y + 4.5, -15.3), (2.4, y + 4.5, -15.3), .16, C(0xd8b23a), lv=0, n=6); s.rod((-1.7, y + .9, -.2), (1.7, y + .9, -.2), .7, C(0x356a54), lv=0, n=10)
    for i in range(3): s.box(-1.5 + i * 1.5, y, -8, 1.2, .8, 1.6, [C(0x2a6fb0), C(0xd8591c), C(0x2a6fb0)][i], lv=1)
    s.box(0, y, -12.4, 3.6, .9, 2.4, C(0x2e5c4c), lv=0); person(s, 1.6, y, -5.4, C(0xe3a21c), lv=1); person(s, -1.8, y, -10.2, C(0xe3a21c), lv=1); s.lamp(0, y + 12, 4.5, 'white', .9); s.lamp(0, y + 9, -3.4, 'warm', 1.2); s.lamp(2.6, y + 5, 6, 'green', .5); s.lamp(-2.6, y + 5, 6, 'red', .5); s.marks = dict(stack=[1.6, y + 7, -2.6]); return s


def yacht():  # 15 m sloop under full sail
    s = Ship('yacht', 15); L, B = 15, 4.3
    s.hull(L, B, .8, lambda t: 1.25 + .35 * sm(.3, 1, t), WHITE, deck=C(0xb08c5e), bow=(1.15, .95), stern=(.72, .9), rake=1.4, boot_h=(-.1, .12), boot=C(0x1f3c78), N=20, surf='tint')
    F = s.house(-1.4, 3.4, 1.15, 1.3, 1.95, WHITE, 1.3, .2, .2, top=WHITE, tsurf='paint'); [F[k].strip(.18, .3, .4) for k in ('left', 'right')]; s.house(-5.6, -1.8, .95, 1.3, 1.36, DARK, top=C(0x8a6a48)); mh = 20.5
    s.rod((0, 1.4, 1.5), (0, mh, 1.2), .1, WHITE, lv=0, n=6); s.rod((0, 2.7, 1.3), (1.5, 2.7, -4.6), .09, WHITE, lv=0, n=5)
    S = C(0xf2efe6)
    def sail(A, Bp, Cp, belly, n=7):  # a curved three-sided cloth, drawn from both sides
        P = lambda u, v: add(mix(mix(A, Bp, u), Cp, v), (belly * math.sin(math.pi * u) * math.sin(math.pi * min(1, v * 1.15)) * (1 - v) * 1.6, 0, 0))
        for i in range(n):
            for j in range(n):
                q = [P(i / n, j / n), P((i + 1) / n, j / n), P((i + 1) / n, (j + 1) / n), P(i / n, (j + 1) / n)]; s.poly(q, S); s.poly(q[::-1], S)
    sail((0, 2.9, 1.2), (1.5, 2.95, -4.6), (0, mh - .3, 1.15), .75); sail((0, 1.8, 7.0), (1.1, 2.2, .6), (0, mh * .86, 1.4), .8)
    s.rod((0, 1.6, 7.2), (0, mh * .87, 1.35), .03, DARK, n=3); s.rod((0, 1.4, -7.1), (0, mh, 1.2), .03, DARK, n=3); person(s, .7, 1.4, -4.6, C(0x2a58a8), lv=1, sit=True); person(s, -.6, 1.4, -3.4, C(0xc23a2c), lv=1, sit=True); s.lamp(0, mh + .2, 1.2, 'white', .5); s.marks = {}; return s


def sub():  # 110 m attack submarine. Its own zero is the middle of the hull, as the game expects
    s = Ship('sub', 16); K, K2 = C(0x24282b), C(0x1b1e20); n = 24; Z = [(-55, .3), (-52, 1.5), (-46, 2.9), (-38, 4.2), (-28, 5.15), (-16, 5.5), (0, 5.5), (16, 5.5), (30, 5.5), (40, 5.3), (46, 4.7), (50, 3.7), (53, 2.3), (54.6, 1), (55, .05)]
    for a, b in zip(Z, Z[1:]):
        for i in range(n):
            q = []; N = []
            for (f, r), k in ((a, i), (a, i + 1), (b, i + 1), (b, i)): t = k / n * math.tau; q.append((math.cos(t) * r, math.sin(t) * r, f)); N.append(unit((math.cos(t), math.sin(t), (a[1] - b[1]) / (b[0] - a[0]))))
            s.poly(q, K if math.sin((i + .5) / n * math.tau) > -.35 else C(0x4a2420), 'paint', 0, N)
    def fin(P0, P1, th, nose=2.0):  # from outline P0 (root) to P1: each (x, y, f0, f1)
        side = lambda p, u: p[3] + (p[2] - p[3]) * u
        prof = [(0, 0), (.06, .55), (.2, .95), (.4, 1), (.7, .6), (1, .03)]; up = unit(sub_((P1[0], P1[1], 0), (P0[0], P0[1], 0))); nn = (-up[1], up[0], 0)
        for sg in (1, -1):
            for (u0, w0), (u1, w1) in zip(prof, prof[1:]):
                q = [add((p[0], p[1], side(p, u)), mul(nn, sg * w * th * (1 if p is P0 else .8))) for p, u, w in ((P0, u0, w0), (P0, u1, w1), (P1, u1, w1), (P1, u0, w0))]; N = unit(add(mul(nn, sg), (0, 0, .25 if u0 < .3 else -.1))); s.poly(q, K2, 'paint', 0, [N] * 4)
        T0 = [add((P1[0], P1[1], side(P1, u)), mul(nn, w * th * .8)) for u, w in prof]; T1 = [add((P1[0], P1[1], side(P1, u)), mul(nn, -w * th * .8)) for u, w in prof]
        for i in range(len(prof) - 1): s.poly([T0[i], T1[i], T1[i + 1], T0[i + 1]], K2, 'paint', 0, [up] * 4)
    fin((0, 4.9, 14, 30), (0, 12.6, 15.5, 29), 1.45); fin((0, 3, -50, -43), (0, 9, -50, -45.5), .35); fin((0, -3, -50, -43), (0, -7.5, -50, -45.5), .35); [fin((d * 3, 0, -50, -42.5), (d * 9, 0, -50, -46), .35) for d in (1, -1)]; [fin((d * 4.6, 2, 40, 45), (d * 8.6, 2.2, 40.5, 43.8), .3) for d in (1, -1)]
    for f, h in ((26, 3.6), (24.2, 5.4), (22.4, 2.6), (20.4, 4.4)): s.rod((0, 12.4, f), (0, 12.6 + h, f), .2, C(0x3a4043), lv=0, n=6); s.box(0, 12.6 + h, f, .4, .5, .5, K2)
    s.box(0, 12.7, 27.6, 1.5, .1, 1.6, K2); person(s, .3, 12.4, 27.6, C(0x2b3a4a), lv=1); person(s, -.4, 12.4, 27.2, C(0x2b3a4a), lv=1)
    for d in (1, -1): strip(s, (d * .9, -30), (d * .9, 12), 5.52, .1, C(0x3a4043), 1); [s.rod((d * 1.9, 5.05, f), (d * 1.9, 5.3, f), .3, K2, n=7) for f in (-36, -20, 38)]
    for i in range(12): f = -14 - (i // 2) * 3.4; d = 1 if i % 2 else -1; s.rod((d * 1.7, 5.15, f), (d * 1.7, 5.32, f), 1.05, K2, lv=1, n=12)
    for i in range(7): t = i / 7 * math.tau; c, e = math.cos(t), math.sin(t); [s.poly(q, C(0x8a7440), 'metal', 0) for q in ([(c * .5, e * .5, -55), (c * 2.7 - e * .9, e * 2.7 + c * .9, -55.7), (c * 2.5 + e * .1, e * 2.5 - c * .1, -54.6)], [(c * .5, e * .5, -55), (c * 2.5 + e * .1, e * 2.5 - c * .1, -54.6), (c * 2.7 - e * .9, e * 2.7 + c * .9, -55.7)])]
    s.lamp(0, 13.4, 28, 'white', .7); s.marks = {}; return s


sub_ = lambda a, b: (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def rig():  # gas platform on a lattice jacket, with a flare boom
    s = Ship('rig', 17); Y = C(0xc99a24); G = C(0x7d8488); r = s.r
    for x in (-1, 1):
        for f in (-1, 1):
            s.rod((x * 30, -22, f * 26), (x * 24, 20, f * 20), 1.5, Y, lv=0, n=10)
    q = lambda x, f, y: (x * (27 - y * .15), y, f * (23 - y * .15))
    for a, b in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): s.rod(q(*a, 4), q(*b, 4), .6, Y, lv=0, n=7); s.rod(q(*a, 4), q(*b, 19), .55, Y, lv=0, n=7); s.rod(q(*b, 4), q(*a, 19), .55, Y, lv=0, n=7)
    for y, w, l in ((20, 30, 27), (28, 30, 27), (36, 27, 24)): s.house(-l, l, w, y, y + .9, G, top=C(0x5b6164)); s.rail([(w, y + .9, -l), (w, y + .9, l), (-w, y + .9, l), (-w, y + .9, -l), (w, y + .9, -l)], 1.2, Y, lv=1, step=4)
    for x in (-28, 0, 28):
        for f in (-25, 0, 25): s.box(x, 20.9, f, .9, 7.1, .9, Y); s.box(x * .9, 28.9, f * .9, .9, 7.1, .9, Y)
    for i in range(34):  # tanks, modules and pipes on the decks
        y = r.choice((20.9, 28.9)); x, f = r.uniform(-24, 24), r.uniform(-21, 21)
        if r.random() < .45: s.rod((x, y + 1.6, f - 4), (x, y + 1.6, f + 4), 1.4, r.choice((WHITE, C(0xb9bdb9), Y)), lv=0, n=10)
        else: s.box(x, y, f, r.uniform(3, 7), r.uniform(2.5, 6), r.uniform(3, 7), r.choice((G, C(0x9a5a30), C(0xb9bdb9), C(0x4a5f6c))))
    for i in range(8): x = -26 + i * 7; s.rod((x, 27, -27.6), (x, 27, 27.6), .35, r.choice((C(0xb9bdb9), Y, C(0x8a3b2c))), lv=0, n=6)
    F = s.house(8, 23, 24, 36.9, 48, WHITE, x=0); [[F[k].windows(1.2 + j * 2.8, 1, .9, 1.4) for j in range(4)] for k in ('front', 'back', 'left', 'right')]; pad = (0, 51.5, 30)
    O = [(math.cos(i / 8 * math.tau + .39) * 13, 30 + math.sin(i / 8 * math.tau + .39) * 13) for i in range(8)]; prism(s, O, 51, 51.8, None, G, C(0x2f6b4a)); helipad(s, 51.8, 30, 8, c=C(0xe8d23a)); s.text('H', 7, (0, 51.9, 30), (1, 0, 0), (0, 0, 1)); [s.rod((x, 48, 22), (x, 51, 30), .5, G, n=6) for x in (-8, 0, 8)]
    s.lattice(-8, -8, 36.9, 84, 6.5, 1.6, C(0xb8412c), 1, 8, .3); s.box(-8, 84, -8, 4, 2, 4, Y); cranes(s, 24, 36.9, 2, 12, 34, Y, False, r=1); cranes(s, -24, 36.9, 16, 10, 30, Y, True, r=1)
    a, b = (24, 36, -20), (62, 74, -58)  # flare boom
    for dx, dy in ((-1.6, -1.6), (1.6, -1.6), (0, 1.8)): s.rod((a[0] + dx, a[1] + dy, a[2] - dx), (b[0] + dx * .3, b[1] + dy * .3, b[2]), .3, Y, lv=0, n=5)
    for i in range(13): p, t = mix(a, b, i / 13), mix(a, b, (i + .5) / 13); s.rod((p[0] - 1.4, p[1] - 1.4, p[2]), (t[0], t[1] + 1.5, t[2]), .14, Y, n=3); s.rod((t[0], t[1] + 1.5, t[2]), (p[0] + 1.4, p[1] - 1.4, p[2]), .14, Y, n=3)
    s.rod(b, (b[0] + 2, b[1] + 4, b[2] - 2), .7, DARK, lv=0, n=8); s.boat(-29, 30, 10, 8, ORANGE, 0); s.boat(-29, 30, -4, 8, ORANGE, 0)
    for y in (26, 34, 46): [s.lamp(x, y, f, 'warm', 1.1) for x in (-28, 0, 28) for f in (-25, 25)]
    s.lamp(-8, 87, -8, 'red', 1.6); s.marks = dict(flare=[65, 79, 61]); return s


ALL = dict(destroyer=destroyer, frigate=frigate, attack=attack, patrol=patrol, rhib=rib, gofast=gofast, container=container, tanker=tanker, bulk=bulk, cruise=cruise, oiler=oiler, trawler=trawler, yacht=yacht, sub=sub, rig=rig)
