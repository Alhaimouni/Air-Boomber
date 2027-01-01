"""The aircraft carrier: 332 m, after the Nimitz class. The outline of the deck is the one the game lands on (G.CARRIER.deck in
js/world.js): change both together. The deck is 22 m above the water, and nothing that stands on it may block the landing area or the
catapult at x = -4."""
from kit import *

DECK_Y = 22.0
EDGE = [(-19, 166), (19, 166), (30, 120), (37, 60), (37, -150), (30, -166), (-30, -166), (-39, -120), (-39, 20), (-28, 110)][::-1]  # anticlockwise from above: x, f
ANG, AC, AF = .14, -9.0, -60.0  # the landing area: how far it is turned, and a point on its middle line
ISL = 30.0                      # the island stands at x = 30, from f = -64 to -26


def clip(P, a, b):  # the part of an outline left of the line a to b
    out = []; side = lambda p: (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    for p, q in zip(P, P[1:] + P[:1]):
        s, t = side(p), side(q)
        if s >= 0: out.append(p)
        if (s > 0) != (t > 0) and abs(s - t) > 1e-9: k = s / (s - t); out.append((p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k))
    return out


def width(f, sd):  # where the edge of the deck is at f, on side sd
    best = 0
    for p, q in zip(EDGE, EDGE[1:] + EDGE[:1]):
        if min(p[1], q[1]) <= f <= max(p[1], q[1]) and abs(p[1] - q[1]) > 1e-6:
            x = p[0] + (q[0] - p[0]) * (f - p[1]) / (q[1] - p[1])
            if x * sd > best: best = x * sd
    return best


def lane(u, v):  # a point of the landing area: u to starboard of its middle line, v along it from AF
    c, s = math.cos(ANG), math.sin(ANG)
    return (AC + u * c - v * s, AF + u * s + v * c)


def carrier():
    s = Ship('carrier', 20); r = s.r; Y = DECK_Y; G, G2, ND = C(0x757e84), C(0x646c72), C(0x3c4043); W = C(0xd9dad4); YL = C(0xcf9f22)
    s.hull(322, 41, 11.5, lambda t: 14.0, G, deck=None, bow=(1.7, 1.05), stern=(.74, .94), rake=15, flare=2.0, sr=2, mid=.5, bulb=6, boot_h=(-.6, 1.2), N=46)
    # the sides open out from the hull to the edge of the flight deck
    fs = [-163 + i * 326 / 60 for i in range(61)]; low = 17.6
    for sd in (1, -1):
        for a, b in zip(fs, fs[1:]):
            ia, ib = min(max(s.edge(a)[0], 6), width(a, sd)), min(max(s.edge(b)[0], 6), width(b, sd)); oa, ob = width(a, sd), width(b, sd)
            q = [(sd * ia, 13.9, a), (sd * ib, 13.9, b), (sd * ob, low, b), (sd * oa, low, a)]; s.poly(q if sd > 0 else q[::-1], G)
    for p, q in zip(EDGE, EDGE[1:] + EDGE[:1]): s.patch([(p[0], low, p[1]), (q[0], low, q[1]), (q[0], Y, q[1]), (p[0], Y, p[1])], G, cut=8)
    s.patch([(15, 13.9, 163), (-15, 13.9, 163), (-19, low, 166), (19, low, 166)], G); s.patch([(-19, 13.9, -163), (19, 13.9, -163), (30, low, -166), (-30, low, -166)], G)
    s.poly([(-14, 2, -161.3), (14, 2, -161.3), (17, 13.8, -163), (-17, 13.8, -163)], G2); s.poly([(-13, 7.5, -162.5), (13, 7.5, -162.5), (14, 13, -163.3), (-14, 13, -163.3)], C(0x17191b), 'paint'); [s.box(x, 7.5, -163, .5, 5.6, .5, G) for x in (-7, 0, 7)]
    # ---- the flight deck
    st = 6.2; x0 = -40
    for i in range(14):
        for j in range(55):
            a, b = x0 + i * st, -168 + j * st; P = [(a, b), (a + st, b), (a + st, b + st), (a, b + st)]
            for p, q in zip(EDGE, EDGE[1:] + EDGE[:1]):
                P = clip(P, p, q)
                if len(P) < 3: break
            if len(P) >= 3: s.poly([(x, Y, f) for x, f in P], mix(ND, C(0x44484a), r.random() * .35), 'deck')
    h = Y + .05; ln_ = lambda a, b, w, c, y=h, **k: strip(s, a, b, y, w, c, **k)
    # rubber and grease on the landing area, rust-brown steam marks along the catapults
    for u, k in ((-3.4, 1), (3.3, 1), (-2.6, .6), (2.5, .6), (0, .8), (-4.4, .5), (4.6, .4)):
        for n in range(4): v = r.uniform(-75, 20); l = r.uniform(30, 75); e = u + r.uniform(-.9, .9); ln_(lane(e, v), lane(e * .8, v + l), r.uniform(.5, 1.5) * k, C(0x26282a), Y + .025)
    for a, b in (((-4, 33), (-4, 160)), ((13, 33), (10.5, 160)), ((-20, -28), (-33.6, 62)), ((-28.5, -40), (-37, 18))):
        ln_(a, b, 2.6, C(0x57503f), Y + .03); ln_(a, b, .55, C(0x1b1d1f), Y + .06)
        d = math.hypot(b[0] - a[0], b[1] - a[1]); ux, uf = (b[0] - a[0]) / d, (b[1] - a[1]) / d; c = (a[0] - ux * 17, a[1] - uf * 17)
        for w in (-6, -2, 2, 6): ln_((c[0] + uf * w - ux * 2.4, c[1] - ux * w - uf * 2.4), (c[0] + uf * w + ux * 2.4, c[1] - ux * w + uf * 2.4), 3.7, C(0x6a6d6c), Y + .04)
        ln_((c[0] - uf * 9, c[1] + ux * 9), (c[0] + uf * 9, c[1] - ux * 9), .35, C(0xb02a22))
    # lines
    for u in (-13, 13): ln_(lane(u, -98), lane(u, 112), .9, W)
    for v in range(-96, 110, 12): ln_(lane(0, v), lane(0, v + 7), .7, YL)
    ln_(lane(-13, -98), lane(13, -98), .9, W); [ln_(lane(u, -98), lane(u, -90), 1.5, W) for u in (-10, -7, -4, 4, 7, 10)]
    ln_(lane(16.5, -92), lane(16.5, 60), .3, C(0xb02a22)); ln_((-20, 70), (-15, 162), .35, W); ln_((27, 112), (17, 162), .35, W); [ln_((x, 161.5), (x, 165), .8, W) for x in (-12, -4, 4, 10.5)]
    for p, q in zip(EDGE, EDGE[1:] + EDGE[:1]): ln_((p[0] * .985, p[1] * .995), (q[0] * .985, q[1] * .995), .3, W)
    for f in (-86, -99, -112, -125): v = f - AF; a, b = lane(-15, v), lane(15, v); s.rod((a[0], Y + .12, a[1]), (b[0], Y + .12, b[1]), .07, C(0xa7adb0), lv=0, n=4); [s.box(q[0], Y, q[1], 1.5, .3, 1.5, C(0x8f9698)) for q in (a, b)]
    s.text('19', 17, (4.5, Y + .02, 138), (-1, 0, 0), (0, 0, -1), C(0x8f9698), surf='deck')
    # ---- elevators: outlines on the deck, openings into the hangar under them
    for x, f in ((29.5, 46), (29.5, 8), (29.5, -104), (-31.5, -132)):
        sd = 1 if x > 0 else -1; w = min(width(f - 11, sd), width(f + 11, sd)); a, b = sd * (w - 16), sd * (w - .2)
        ln_((a, f - 11), (a, f + 11), .35, YL); ln_((a, f - 11), (b, f - 11), .35, YL); ln_((a, f + 11), (b, f + 11), .35, YL)
        for yy, q0, c in ((6.4, 0, C(0x121416)), (6.1, .5, G2)):
            e = s.side(f, 9) + (.25 if q0 == 0 else .12); q = [(sd * e, yy, f - 12 - q0), (sd * e, yy, f + 12 + q0), (sd * (e + 1.6), 13.9, f + 12 + q0), (sd * (e + 1.6), 13.9, f - 12 - q0)]; s.poly(q if sd > 0 else q[::-1], c)
        s.house(f - 11.2, f + 11.2, 2.4, 18, 21.9, G, x=sd * (w - 2.3), top=None)
    # boats, doors and galleries along the sides
    for sd in (1, -1):
        for f in (100, 82, 64, -22, -44, -66, -82):
            e = s.side(f, 10) + .15; q = [(sd * e, 8.2, f - 5), (sd * e, 8.2, f + 5), (sd * (e + .6), 12.2, f + 5), (sd * (e + .6), 12.2, f - 5)]; s.poly(q if sd > 0 else q[::-1], C(0x1d2022), 'paint')
            if f in (64, -44, -66): s.boat(sd * (e + .5), 8.4, f, 9, G, 0)
        n = 0
        for i in range(74):
            f = -150 + i * 3.8; w = width(f, sd); near = min(abs(f - q) for q in ((46, 8, -104) if sd > 0 else (-132,)))
            if near < 13: continue
            s.box(sd * (w + .55), 19.6, f, 1.2, .2, 3.9, G2, lv=0)
            if i % 9 < 6: [s.rod((sd * (w + .7), 20.35, f + q - .75), (sd * (w + .7), 20.35, f + q + .75), .5, WHITE, n=8) for q in (-1, .9)]
            q = [(sd * (w + .05), Y - .15, f - 1.9), (sd * (w + .05), Y - .15, f + 1.9), (sd * (w + 1.5), Y + .1, f + 1.9), (sd * (w + 1.5), Y + .1, f - 1.9)]
            [s.poly(k, C(0x555b5f), 'paint', 1) for k in (q, q[::-1])]
        for f in (126, -140): w = width(f, sd); s.house(f - 7, f + 7, 3.2, 16, 18.4, G, .5, .5, x=sd * (w + 1.2), top=ND); ciws(s, sd * (w + 2), 18.4, f + 3, 1, 1.0); s.box(sd * (w + 2), 18.4, f - 3, 2.6, 2.4, 3, GREY2)
    w = width(-52, -1); s.house(-58, -46, 2.2, 19.6, 20.6, G, x=-(w + 2), top=ND); s.box(-(w + 2.6), 20.6, -52, .5, 3.4, 1.4, DARK); [s.box(-(w + 2.6), 22.2, -52 + d * 2.8, .4, .5, 3.6, DARK) for d in (1, -1)]
    [s.lamp(-(w + 2.6), 22.4, -52 + q * .9, 'green', 1.1) for q in (-4, -3, -2, 2, 3, 4)]; s.lamp(-(w + 2.6), 22.9, -52, 'warm', 2)
    # ---- the island
    x = ISL; y = Y; IG = C(0x7d868b)
    F = s.house(-64, -26, 5.3, y, y + 10.5, IG, .2, .2, .15, x=x, top=ND); [F[k].windows(6.6, .9, .8, 2.4) for k in ('left', 'front')]
    for k, t in (('left', 1), ('right', -1)): m = F[k].at(.5, .5); s.text('19', 5.2, (m[0] - t * .06, y + 5.4, -45), (0, 0, -t), (0, 1, 0), WHITE, off=.08)
    F['left'].mark(.12, .2, .02, .24, DARK); F['left'].mark(.8, .88, .02, .24, DARK); F['back'].mark(.3, .7, .02, .3, DARK); [s.box(x - 5.5, y + q, -45, .5, .18, 37, G2, lv=1) for q in (3.3, 6.4)]
    y += 10.5; F = s.house(-58, -27.5, 5.9, y, y + 3.4, IG, .3, .3, 0, x=x, top=ND); [F[k].strip(1.2, 1.1, .4) for k in ('front', 'left', 'right')]; [s.house(a, b, 1.5, y - .3, y + 1, IG, x=x - 6.6, top=ND) for a, b in ((-40, -28),)]
    y += 3.4; F = s.house(-50, -28.3, 5.4, y, y + 3.6, IG, -.5, .3, -.25, x=x, top=ND); [F[k].strip(1.2, 1.4, .25) for k in ('front', 'left', 'right', 'back')]; [F[k].windows(1.25, 1.3, 1.2, .2, .3) for k in ('front', 'left', 'right')]
    F = s.house(-60, -52, 4.2, y, y + 3.4, IG, .2, .2, -.4, x=x - 2.6, top=ND); [F[k].strip(1.1, 1.5, .2) for k in ('front', 'left', 'back')]  # flight control, looking down on the deck
    y += 3.6; s.house(-48, -31, 4.2, y, y + 3.2, IG, .6, .4, .3, x=x, top=ND); F = s.house(-62, -52, 3.1, y - .4, y + 9, IG, 1.2, .6, .6, x=x + 1.8, top=DARK); [s.rod((x + 1.8 + q, y + 8.8, -57 + e), (x + 1.8 + q, y + 10.6, -57.4 + e), .6, DARK, n=8) for q in (-1, 1) for e in (-2, 0, 2)]
    y += 3.2; m = (x, -41); prism(s, [(p + x, f - 41) for p, f in octo(-3, 3, 2.6, 1, 1)], y, y + 13, [(p + x, f - 41) for p, f in octo(-1.7, 1.7, 1.5, .6, .6)], IG, ND)
    for yy, wd in ((y + 4, 6.5), (y + 8, 5.2), (y + 12.9, 4.6)): s.box(x, yy, -41, wd * 2, .35, 1.0, G2); s.box(x, yy, -41, 1.0, .35, wd * 1.5, G2); [s.rod((x + q * wd, yy, -41), (x + q * wd, yy + 2.6, -41), .13, DARK, n=4) for q in (-1, -.6, .6, 1)]
    s.rod((x, y + 13, -41), (x, y + 24, -41), .5, IG, lv=0, n=8, r2=.16); s.ball(x, y + 18.5, -41, 1.1); s.rod((x - 2.6, y + 21, -41), (x + 2.6, y + 21, -41), .1, DARK, n=4)
    for p, f, q, R in ((x + 3, -33, y, 1.5), (x - 3, -33.5, y, 1.1), (x + 3.4, -47, y - 3.2, 1.3)): s.ball(p, q, f, R)
    dish(s, x - 3.6, y + 6.2, -38, 2.2, G2, .5); s.top = y
    s.marks = dict(radar=[x, y + 14.4, 41], radar2=[x, y + 4.9, 37.8], stack=[x + 1.8, y + 5, 57])
    # ---- vehicles and people on deck: tractors, the crash crane, fire truck, bomb carts, crews in the colours of their jobs
    def tractor(a, f, t, c=C(0xd6c24a)): s.box(a, Y + .35, f, 2.1, .75, 3.6, c, lv=0, turn=t); s.box(a - math.sin(t) * .6, Y + 1.1, f - math.cos(t) * .6, 1.5, .7, 1.1, C(0x2a2c30), lv=1, turn=t); [s.rod((a + p * math.cos(t) - q * math.sin(t), Y + .4, f + p * math.sin(t) + q * math.cos(t)), (a + p * 1.25 * math.cos(t) - q * math.sin(t), Y + .4, f + p * 1.25 * math.sin(t) + q * math.cos(t)), .4, BLACK, n=7) for p in (-1, 1) for q in (-1.2, 1.2)]
    for a, f, t in ((21.5, -22, .3), (23.5, -12, 1.2), (19.8, 24, 0), (33.5, 28, 1.5), (22, -72, 0), (-34, -60, .1), (25, 88, .5), (-24, 104, -.3), (33, -84, 0), (20.5, -50, 0), (20.5, -56, 0)): tractor(a, f, t)
    tractor(20.8, -36, 0, C(0xb02a22)); s.box(33, Y, -76, 4, 2.2, 6, C(0xd6a42a)); s.rod((33, Y + 2, -76), (33, Y + 9, -72), .7, C(0xd6a42a), lv=0, n=6); s.rod((33, Y + 9, -72), (31, Y + 11, -62.5), .4, C(0xd6a42a), lv=0, n=6); [s.box(33 + p, Y, -76 + q, 1, 1.8, 2, BLACK) for p in (-2.3, 2.3) for q in (-2.4, 2.4)]
    for i in range(7): s.box(36.3, Y + .4, -30 - i * 4.6, 1.2, .5, 3.4, C(0x8f9698), lv=1); [s.rod((36.3 + p, Y + 1.05, -31.6 - i * 4.6), (36.3 + p, Y + 1.05, -28.6 - i * 4.6), .2, C(0x5a6144), n=6) for p in (-.35, .35)]
    for i in range(3): s.box(-36.2, Y, -84 - i * 5, 1.7, 1.6, 3, [G2, C(0xd6c24a), G2][i], lv=0)
    JOBS = [C(h) for h in (0xe0c22e, 0x2f8f46, 0xb9302a, 0x6a3f96, 0xe9e9e4, 0x2b57a6, 0x7a4a24)]
    spots = [(-8.5, 38), (-9, 30), (.8, 41), (1.6, 27), (-7, 50), (1.5, 62), (9, 30), (18, 33), (17.5, 45), (-25, -22), (-15, -30), (-33, -46), (22, -28), (23, -19), (23, -66), (22.5, -44), (21.7, -40), (21.8, -58), (-37, -74), (-37.2, -71), (-36.8, -68), (-41.3, -50), (-41.2, -54)]
    for i in range(44): spots.append((r.uniform(19.5, 35) if i % 3 else r.uniform(-36, -30), r.choice((r.uniform(-28, 100), r.uniform(-150, -66))) if i % 3 else r.uniform(-112, -42)))
    for a, f in spots:
        if abs(a) > width(f, 1 if a > 0 else -1) + 3: continue
        c = r.choice(JOBS); person(s, a, Y if abs(a) < 40 else 20.6, f, c, c if c == JOBS[4] else C(0x2c3138), hat=c, lv=1)
    # ---- lights
    for v in range(-96, 112, 16): [s.lamp(*(lambda p: (p[0], Y + .3, p[1]))(lane(u, v)), 'white', .55) for u in (-13, 13)]
    for v in range(-96, 100, 24): s.lamp(*(lambda p: (p[0], Y + .3, p[1]))(lane(0, v)), 'green', .5)
    for p, q in zip(EDGE, EDGE[1:] + EDGE[:1]):
        k = max(1, round(math.hypot(q[0] - p[0], q[1] - p[1]) / 22)); [s.lamp(p[0] + (q[0] - p[0]) * i / k, Y + .3, p[1] + (q[1] - p[1]) * i / k, 'blue', .7) for i in range(k)]
    for i in range(5): s.lamp(lane(0, -107)[0], Y - 2 - i * 3, -166.5, 'red', .6)
    [s.lamp(x - 6.2, 33.5, f, 'warm', 1.3) for f in (-30, -44, -58)]; s.lamp(x, y + 24, -41, 'red', 1.3); s.lamp(x, y + 13.5, -41, 'white', 1.2); return s


from ships import person
