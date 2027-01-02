# The inside of a 1998 Renault Laguna (the car at the devhouse), after a photograph on Wikimedia Commons ("Laguna1p1w"): the round hood over the dials,
# the display pod, vents, climate panel, radio and pocket down the middle, the scooped passenger side and the blue and sand cloth.
# Frame as for the aircraft: the driver's eye is the origin, +x right, +z backwards. js/laguna.js counts from the middle of the car: at() turns one into the other.
from parts import *
import f16am as F
CX = .36; at = lambda x, y, z: V(CX - x, y - 1.17, -.2 - z); lerp = lambda a, b, t: a + (b - a) * t
TRIM, SOFT, DARK, BLACK, LINER, POST = '#646b6d', '#555c5e', '#26292b', '#141617', '#bcc3d2', '#8d96a6'; O = (0, 0, 0)
def face(rows, ang=40, to=(.36, .0, .0), **k): # a surface that looks at the seats, whichever way its points were given
    s = sheet(rows, ang); t = s[0][s[1]]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); c = t.mean(1); f = (np.einsum('ij,ij->i', n, V(*to) - c)).sum() < 0; k.setdefault('big', True); k.setdefault('rough', .8); k.setdefault('col', SOFT); return add(sheet(rows, ang, flip=bool(f)) if f else s, O, **k)
def two(fn): # the same on both sides of the car
    n = len(kit.ALL); fn()
    for p in kit.ALL[n:]:
        q = kit.Part(); q.__dict__.update(p.__dict__); q.P = p.P * V(-1, 1, 1) + V(2 * CX, 0, 0); q.N = (p.N * V(-1, 1, 1))[:, ::-1]; q.F = p.F[:, ::-1]; u = p.uvf; q.uvf = (lambda P, u=u: u((P - V(2 * CX, 0, 0)) * V(-1, 1, 1))) if u else None; kit.ALL.append(q)

# ---------- the body of the car, the same sums as in js/laguna.js
def curve(q):
    x = [p[0] for p in q]; y = [p[1] for p in q]; return lambda v: float(np.interp(v, x, y))
spine = curve([[-2.2, .995], [-2.08, 1.018], [-1.9, 1.02], [-1.3, .985], [0, .958], [.9, .955], [1.1, .945], [1.4, .905]]); roofline = curve([[-1.4, 1.32], [-1.2, 1.366], [-.9, 1.405], [-.4, 1.428], [-.1, 1.428], [.15, 1.412], [.32, 1.385], [.5, 1.34]])
body = lambda x, z: spine(z) - (.035 if z < -1.6 else .05) * x * x / .64; roof = lambda x, z: roofline(z) - .045 * x * x / .34
def plan(g, q):
    X_ = .778 - .15 * q - .045 * q * q; zf = 1.13 - .83 * q + .025 * math.sin(math.pi * q); zr = -1.985 + .81 * q - .05 * math.sin(math.pi * q); Xf, Xr = X_ - .012, X_ - .075; a, b = Xf - .055, Xr - .12; bz = lambda p, r, s, t: [(1 - t) ** 2 * p[i] + 2 * (1 - t) * t * r[i] + t * t * s[i] for i in (0, 1)]
    F0 = [a, zf - .16]; F1 = [Xf, zf - .16 - .32 / a * .055]; F2 = [Xf, F1[1] - .08]; R0 = [b, zr + .10]; R1 = [Xr, zr + .10 + .2 / b * .12]; R2 = [Xr, R1[1] + .12]
    if g <= 1: return [a * g, zf - .16 * g * g]
    if g < 2: return bz(F0, F1, F2, g - 1)
    if g <= 3: v = g - 2; return [Xf + .022 * math.sin(math.pi * min(1, v * 1.25)) * (1 - v) - (Xf - Xr) * v * v, lerp(F2[1], R2[1], v)]
    if g < 4: return bz(R2, R1, R0, g - 3)
    return [b * (5 - g), zr + .10 * (5 - g) ** 2]
def pane(g, q, into=0): # a place on the glass, moved `into` the car
    a, b, p = plan(g, 0), plan(g, 1), plan(g, q); P = V(p[0], lerp(body(*a) - .014, roof(*b) - .03, q), p[1]); c = V(0, 1.1, -.35); d = (c - P) * V(1, .5, .45); return at(*(P + d / np.linalg.norm(d) * into))
def side(z): # where on the side windows a place along the car lies
    a, b = 2., 3.
    for _ in range(24): m = (a + b) / 2; a, b = (m, b) if plan(m, 0)[1] > z else (a, m)
    return a

# ---------- cloth: blue and grey with blots of sand and rust, in a fine weave
def cloth(w=700, h=700, seed=3, dark=1.):
    p = Print(w, h, '#3c4654', .9); W, H = p.hi.size; r = np.random.default_rng(seed); out = np.zeros((H, W, 3)); n = lambda k: np.asarray(Image.fromarray((r.random((h // k + 2, w // k + 2)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float) / 255
    a = n(46) * .65 + n(17) * .25 + n(6) * .10; b = n(58) * .6 + n(20) * .28 + n(6) * .12; base = np.array((97, 98, 100.)); blue = np.array((82, 89, 101.)); sand = np.array((112, 102, 93.)); ramp = lambda v, lo, hi: np.clip((v - lo) / (hi - lo), 0, 1)[..., None]
    out = base + (blue - base) * ramp(a, .46, .60); out = out + (sand - out) * ramp(b, .55, .66) * .85; out *= (.86 + .24 * n(2))[..., None] * dark; p.hi = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)); p.d = ImageDraw.Draw(p.hi); return p
def lay(pr, a, b, o=(350, 350)): a, b = V(*a), V(*b); return lambda P: (pr, (P @ a) * 1e3 % 1e9 + o[0], (P @ b) * 1e3 + o[1])

def vent(s, x, y, w, h, n=6): # louvres in a frame, with vanes behind them and a tab to turn them
    s.p.rect(x - w / 2, y - h / 2, w, h, '#050606'); q = 1e-3; s.put(frame((w + 7) * q, (h + 7) * q, w * q, h * q, 9e-3, 10e-3, 2.5e-3, 7e-3), x, y, col='#2b3033', rough=.5)
    for i in range(n): s.put(box(w * q, 1.9e-3, 11e-3, .6e-3), x, y - h / 2 + h * (i + .5) / n, 4, tilt=eul(x=24), col='#4a5154', rough=.45)
    for i in range(5): s.put(box(1.2e-3, h * q, 5e-3), x - w / 2 + w * (i + .5) / 5, y, 0, col='#0d0e0f', rough=.6)
    s.put(box(15e-3, 5e-3, 9e-3, 1.5e-3), x, y, 9, col='#5a6265', rough=.5); [s.put(box(1e-3, 5.6e-3, 9.6e-3), x + e * 3, y, 9, col='#101112', rough=.6) for e in (-2, -1, 0, 1, 2)]
def symbol(p, x, y, k, c='#d8dcda', z=1.): # small signs on the buttons
    if k == 'fan': [p.line([(x, y), polar(x, y, 2.4 * z, a)], .8 * z, c) for a in (0, 90, 180, 270)]
    elif k in ('front', 'rear'): (p.arc(x, y + 2.4 * z, 3.6 * z, -48, 48, .5, c) if k == 'front' else p.rect(x - 2.6 * z, y - 1.6 * z, 5.2 * z, 3.4 * z, None, c, .5)); [p.line([(x + e * 1.5 * z, y - 1.2 * z), (x + e * 1.5 * z + .5 * z, y + 1.2 * z)], .4, c) for e in (-1, 0, 1)]
    elif k == 'loop': p.arc(x, y, 2 * z, 30, 330, .55, c); p.line([(x - 3 * z, y + 2.4 * z), (x + 3 * z, y + 2.4 * z)], .4, c)
    elif k == 'man': p.disc(x + .8 * z, y - 1.9 * z, .8 * z, c); p.line([(x + .8 * z, y - .8 * z), (x + .4 * z, y + 1.2 * z), (x - 1.8 * z, y + 1.3 * z)], .8 * z, c); p.line([(x - 3.2 * z, y - 1.2 * z), (x - 1.2 * z, y - .8 * z)], .5 * z, c)
    elif k == 'car': p.poly([(x - 3.4 * z, y + 1.2 * z), (x - 3.2 * z, y), (x - 1.8 * z, y - .2 * z), (x - 1 * z, y - 1.5 * z), (x + 1.2 * z, y - 1.5 * z), (x + 2.2 * z, y), (x + 3.4 * z, y + .2 * z), (x + 3.4 * z, y + 1.2 * z)], c)

def dash():
    u = lambda x: (x - CX) / .71; zf = lambda x: -1.322 + .158 * min(1.1, abs(u(x))) ** 2; ye = lambda x: -.248 - .016 * u(x) ** 2; xs = np.sort(np.concatenate([np.linspace(-.415, 1.135, 46), [-.229, -.2285, .2285, .229]])); far = lambda q: V(q[0], q[1], -1.06) if abs(q[0]) < .2287 and -.47 < q[1] < -.27 else q # open behind the dials
    face([[far(q) for q in (V(x, -.240 - .030 * u(x) ** 2, zf(x)), V(x, -.238 - .026 * u(x) ** 2, lerp(zf(x), -.94, .5)), V(x, ye(x) + .004, -.955), V(x, ye(x) - .002, -.925), V(x, ye(x) - .016, -.908), V(x, ye(x) - .040, -.900), V(x, -.36, -.890), V(x, -.46, -.872), V(x, -.535, -.866), V(x, -.575, -.880), V(x, -.600, -.925), V(x, -.605, -1.10))] for x in xs], 50, col=TRIM)
    face([[V(x, -.2375 - .028 * u(x) ** 2, zf(x) + a) for a in (.030, .052)] for x in xs[2:-2]], col='#0c0d0e', rough=.9) # the slot that blows at the windscreen
    for sd in (-1, 1): [add(box(.10, .002, .004), (CX + sd * .60, -.2535, -1.03 + i * .011), eul(z=sd * -3.5), '#15181a', .8) for i in range(9)]
    # the hood over the dials: an arch that grows out of the top of the dashboard
    A = [(-.236, -.455), (-.243, -.40), (-.243, -.33), (-.232, -.275), (-.205, -.236), (-.16, -.213), (-.09, -.202), (0, -.199), (.09, -.202), (.16, -.213), (.205, -.236), (.232, -.275), (.243, -.33), (.243, -.40), (.236, -.455)]
    A = tube([(x, y, 0) for x, y in A], .001, 3, 4)[0]; A = A[:-2].reshape(-1, 3, 3).mean(1)[:, :2]; n = np.gradient(A, axis=0); n = np.stack([-n[:, 1], n[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None]; g = lambda p, m, k, z: V(p[0] + m[0] * k, p[1] + m[1] * k, z)
    back = lambda p: V(p[0] * 1.12, min(p[1], ye(p[0]) - .004), -1.17 if p[1] > -.30 else -.92)
    face([[back(p), lerp(back(p), g(p, m, .010, -.93), .55) + V(0, .006 * (p[1] > -.3), 0), g(p, m, .011, -.90), g(p, m, .010, -.835), g(p, m, .006, -.822), g(p, m, 0, -.818), g(p, m, -.006, -.823)] for p, m in zip(A, n)], 50, col=TRIM)
    face([[g(p, m, -.006, -.823), g(p, m, -.009, -.835), g(p, m, -.020, -.955)] for p, m in zip(A, n)], 50, col='#1a1d1f', rough=.85, to=(0, -.33, -.85))
    add(box(.50, .020, .13, .008), (0, -.455, -.870), eul(x=12), '#1f2325', .8, big=True)
    # the dials: one dark plate, without rims
    s = Panel((-.215, -.236, -.968), X, unit(V(0, -1, .24)), 430, 215, bg='#0a0b0c', ppm=6).base(3); p = s.p; c = '#e6e9e6'; ox = 52
    for i, (t, r0, x, y, r) in enumerate((('rev', 0, 58 + ox, 88, 45), ('kmh', 0, 176 + ox, 84, 54))):
        if t == 'kmh': M = lambda v: -103 + v * 1.02; p.scale(x, y, r, [(M(v), v % 20 == 0) for v in range(0, 221, 5)], 5.5, 3.2, .7, c); p.nums(x, y, r - 11.5, [(M(v), str(v)) for v in range(0, 221, 20)], 4.4, c); p.text(x, y - 25, 'km/h', 2.8, c); p.line([(x - 9, y + 22), (x + 9, y + 22)], .2, '#1c2022'); s.screen(x - 17, y - 19, 34, 7.5, 'codo', glass=False)
        else: M = lambda v: -112 + v * 2.24; p.scale(x, y, r, [(M(v), v % 10 == 0) for v in range(0, 71, 2)], 5, 3, .7, c); p.arc(x, y, r - 1.6, M(60), M(70), 3.2, '#b3231c'); p.nums(x, y, r - 11, [(M(v), str(v)) for v in range(0, 71, 10)], 4.2, c); p.text(x, y - 20, 'x100', 2.6, c); p.text(x, y - 15, 'tr/min', 2.4, c)
        NEEDLES.append(dict(at=s.at(x, y, 3), R=s.R, r=(r - 3) * 1e-3, w=2.6e-3, tail=.010, id=t, col='#ffb38a', map=[[0, 220], [M(0), M(220)]] if t == 'kmh' else [[0, 70], [M(0), M(70)]])); s.put(lathe(((.0085, 0), (.0085, .005), (.0065, .007)), 28), x, y, col='#151718', rough=.45)
    for t, y, lab, m in (('fuelc', 112, 'F', (('0', -90), ('1/2', -45), ('1', 0))), ('tempc', 62, 'T', (('60', -90), ('90', -45), ('130', 0)))):
        x = 272 + ox; p.scale(x, y, 29, [(a, a % 45 == 0) for a in np.arange(-90, 1, 11.25)], 4, 2.4, .7, c); p.arc(x, y, 27, -90 if t == 'fuelc' else -11, -79 if t == 'fuelc' else 0, 3.4, '#b3231c'); p.nums(x, y, 19.5, [(a, k) for k, a in m][1:2], 3, c)
        if t == 'fuelc': p.rect(x + 7, y - 9, 5, 7, None, c, .6); p.line([(x + 13, y - 8), (x + 14.5, y - 6), (x + 14.5, y - 2.5)], .5, c)
        else: p.line([(x + 9, y - 10), (x + 9, y - 4)], 1, c); p.disc(x + 9, y - 3, 1.5, c); p.line([(x + 5, y - 1), (x + 13, y - 1)], .5, c)
        NEEDLES.append(dict(at=s.at(x, y, 3), R=s.R, r=.025, w=2.2e-3, tail=.006, id=t, col='#ffb38a', map=[[0, 1], [-90, 0]])); s.put(lathe(((.006, 0), (.006, .004), (.0045, .0055)), 22), x, y, col='#151718', rough=.45)
    s.screen(104 + ox, 15, 104, 10, 'ctrip', glass=False); [s.screen(18 + ox + i * 19, 15, 13, 9, 'cl' + str(i), glass=False) for i in range(4)]; [s.screen(222 + ox + i * 17, 15, 12, 9, 'cl' + str(4 + i), glass=False) for i in range(5)]; LENSES.append((s.at(215, 90, 14), s.R @ eul(x=-8), 'rect', .40, .17))
    # left of the wheel: a small vent and two rows of switches
    q = Panel((-.318, -.285, -.884), X, unit(V(0, -1, .10)), 62, 150, bg=BLACK, ppm=4).base(8, rc=8); vent(q, 31, 30, 46, 40, 4)
    for i, y in enumerate((68, 92)): q.plate(5, y - 9, 52, 19, 2, '#1b1e20', rc=4, screws=0); [q.button(18 + k * 26, y, 21, 12, None, 3, '#2b2f31') for k in (0, 1)]; [symbol(q.p, 18 + k * 26, y, t) for k, t in enumerate((('car', 'rear'), ('front', 'loop'))[i])]; q.back()
    q.put(lathe(((.009, 0), (.009, .004), (.0075, .005)), 24, 30, 1, .08), 31, 122, col='#2b2f31', rough=.5); q.text(31, 138, '0 1 2 3', 3, c)
    # under the wheel: the lower cover with its seams, and the fuse lid
    face([[V(x, y, z) for y, z in ((-.470, -.835), (-.50, -.826), (-.56, -.832), (-.600, -.862), (-.608, -.93))] for x in np.linspace(-.27, .225, 14)], 50, col=SOFT); add(slab(.15, .075, .004, .01, .002), (-.17, -.533, -.834), None, '#454d50', .8); [add(box(.060, .0015, .003), (.10, -.520 - i * .007, -.826), None, '#23282a', .8) for i in range(5)]

def passenger():
    L, R, T = .505, 1.105, -.258; r = lambda k, rc=.07: [(L + k, -.60)] + [(L + k, -.45)] + [(L + k + rc - rc * math.cos(a), T - k * .6 - rc + rc * math.sin(a)) for a in np.linspace(0, math.pi / 2, 9)] + [(R - k - rc + rc * math.sin(a), T - k * .6 - rc + rc * math.cos(a)) for a in np.linspace(0, math.pi / 2, 9)] + [(R - k, -.45), (R - k, -.60)]
    a, b, c_, d = r(-.012), r(-.002), r(.012), r(.05, .09); lean = lambda y: -.892 + (T - y) * -.07
    face([[V(*p, lean(p[1]) - .006), V(*p, lean(p[1]) + .012), V(*q, lean(q[1]) + .022), V(*t, lean(t[1]) + .020), V(*w, lean(w[1]) - .006)] for p, q, t, w in zip(a, b, c_, d)], 50, col=TRIM)
    for y0, y1, z, w, col in ((-.325, -.440, .024, .50, TRIM), (-.4435, -.470, .020, .508, SOFT), (-.4735, -.560, .022, .508, TRIM)): add(slab(w, y0 - y1, .030, .016 if y0 > -.4 else .006, .005), (.80, (y0 + y1) / 2, -.895 + z + (-.33 - y0) * -.16), eul(x=-4), col, .78, big=True)
    face([[V(x, -.300 - .012 * math.cos((x - .80) / .25 * 1.5), -.868), V(x, -.318, -.852), V(x, -.329, -.846)] for x in np.linspace(.555, 1.045, 12)], 50, col=TRIM)
    s = Panel((.93, -.447, -.839), X, unit(V(0, -1, .06)), 60, 18, bg=SOFT, ppm=4); s.put(slab(.060, .018, .0015, .004, .0004), 30, 9, 0, col=1., uv=s.uv, rough=.8); s.text(30, 9, 'air bag', 6, '#2c3335')
    q = Panel((1.062, -.440, -.846), X, unit(V(0, -1, .05)), 44, 24, bg=BLACK, ppm=4).base(6, rc=5); [q.put(box(.032, .0015, .006), 22, 6 + i * 4, 2, col='#2c3032') for i in range(4)]

def middle():
    s = Panel((CX - .110, -.252, -.893), X, unit(V(0, -.365, .082)), 220, 374, bg='#454c50', ppm=5).base(26, rc=10); p = s.p; c = '#dfe3e1'
    both_ = [face([[V(CX + sd * (.112 + e), y, z + f) for e, f in ((0, -.02), (.002, .014), (.008, .021), (.017, .016), (.026, -.02))] for y, z in ((-.256, -.885), (-.34, -.874), (-.45, -.846), (-.54, -.822), (-.60, -.795), (-.635, -.74), (-.645, -.66), (-.648, -.52))], 50, col=TRIM) for sd in (-1, 1)]
    # the pod with the clock
    p.rect(4, 4, 212, 72, '#15181a', r=18); s.put(frame(.210, .070, .172, .040, .014, .018, .004, .019, 8), 110, 40, col=TRIM, rough=.75, big=True); s.put(box(.15, .004, .016, .001), 110, 56, 2, tilt=eul(x=-28), col='#1c1f21', rough=.8); s.screen(70, 29, 80, 17, 'cclock', z=.8); [s.put(box(.014, .004, .004, .001), 110 + e * 9, 64.5, 13.5, col='#33383a') for e in (-1, 1)]
    vent(s, 54, 117, 82, 64, 7); vent(s, 166, 117, 82, 64, 7); s.put(lathe([(.009 + .0006 * (i % 2), i * .0016) for i in range(6)] + [(.008, .010)], 26), 110, 117, 1, col='#1d2022', rough=.5); [s.p.text(110, 117 + e * 15, t, 3, c) for e, t in ((-1, 'I'), (1, 'O'))]
    # the climate panel
    s.plate(5, 158, 210, 82, 5, '#1a1d1f', rc=5, screws=0, edge='#34393b')
    for i, (x, y, t) in enumerate(((19, 169, 'b'), (43, 169, 'r'), (19, 184, 'fan'), (43, 184, 'fan'), (19, 199, 'AUTO'), (43, 199, 'loop'), (177, 169, 'loop'), (201, 169, 'rear'), (201, 184, 'front'), (201, 199, 'loop'))):
        s.button(x, y, 22, 12.5, 'AUTO' if t == 'AUTO' else None, 2.5, '#262a2c', 2.6, c)
        if t in 'br': p.disc(x, y, 2.4, None, '#5a9ae0' if t == 'b' else '#d8584a', .9); p.disc(x, y, .7, '#5a9ae0' if t == 'b' else '#d8584a')
        elif t != 'AUTO': symbol(p, x, y, t, c, .6 if i == 2 else 1)
    s.put(frame(.092, .046, .080, .036, .005, .005, .0012, .003), 110, 184, col='#3d4346', rough=.45); p.rect(69, 165, 82, 38, '#050505'); s.screen(84, 168, 52, 32, 'cclim', z=.4); [s.p.disc(168 + i * 4, 182 + k * 4, .8, '#08090a') for i in range(5) for k in range(6)]
    for i, t in enumerate(('front', 'man', 'man', 'man', 'man', 'AC', 'STOP')): x = 24 + i * 28.6; s.button(x, 222, 26, 13, t if t.isupper() else None, 3, '#202426', 3, c); t.isupper() or symbol(p, x, 222, t, c)
    s.back(); s.put(box(.196, .004, .010, .0015), 110, 210, 6, col='#3b4144', rough=.5); s.put(box(.196, .004, .010, .0015), 110, 234, 6, col='#3b4144', rough=.5)
    # the lid that lifts over the radio, the radio, and the pocket with discs in it
    p.rect(6, 244, 208, 126, '#0b0c0d'); s.put(frame(.216, .128, .196, .116, .012, .008, .003, .006), 110, 306, col='#1f2325', rough=.55, big=True); add(tube([s.at(12, 254, 8), s.at(28, 249, 22), s.at(60, 247, 26), s.at(160, 247, 26), s.at(192, 249, 22), s.at(208, 254, 8)], .0055, 12, 5), O, None, '#17191b', .35, big=True)
    s.plate(18, 260, 184, 50, 9, '#121416', rc=3, screws=0); p.rect(56, 268, 92, 19, '#050505'); s.screen(57, 269, 90, 17, 'cradio', z=.4); s.knob(36, 278, 10, 20, 'black', h=10); [s.button(58 + i * 15, 299, 13, 7, str(i + 1), 2, '#1f2325', 2.6, c) for i in range(6)]; s.round_button(174, 284, 15, None, 2.5, '#1c2022'); [symbol(p, *polar(174, 284, 9.5, a), 'dot') or p.poly([polar(174, 284, 12, a), polar(174, 284, 8.5, a - 14), polar(174, 284, 8.5, a + 14)], '#c9443a') for a in (0, 90, 180, 270)]; s.text(174, 284, 'CD', 3.2, c); s.text(36, 264, 'RDS', 2.6, c); s.back()
    for i, (w, col) in enumerate(((.140, '#8f9698'), (.146, '#3b4144'), (.138, '#8b9294'), (.150, '#2f6fb0'))): s.put(box(w, .0075, .05, .001), 104 + (i * 7) % 5, 359 - i * 8.4, -12, i * .8 - 1, col=col, rough=.3)
    # the tunnel: tray, gear lever in its boot, hand brake, arm rest
    face([[V(CX + x, y, z) for x, y in ((-.118, -.765), (-.116, -.70), (-.110, -.655), (-.098, -.642), (0, -.640), (.098, -.642), (.110, -.655), (.116, -.70), (.118, -.765))] for z in np.linspace(-.90, .50, 8)], 50, col=SOFT)
    t = Panel((CX - .090, -.637, -.795), X, V(0, 0, 1), 180, 420, bg='#1a1d1f', ppm=3).base(6, rc=14); t.put(frame(.17, .085, .150, .066, .010, .012, .002, .010), 90, 52, col='#2a2e30', rough=.6); t.put(frame(.150, .175, .126, .150, .008, .022, .003, .018), 90, 205, col='#24282a', rough=.55); p2 = t.p; p2.rect(20, 320, 140, 70, '#101213', '#2b3033', .6, 8)
    G = at(0, .535, .235); add(lathe([(.060 * (1 - k) ** .8 + .011 + .0035 * math.sin(k * 30), k * .085) for k in np.linspace(0, 1, 24)], 32, 50), G, eul(x=-90 + 6), '#17191a', .6, big=True, scale=V(1, 1.15, 1)); d = unit(V(0, .985, .16)); add(tube([G + d * .07, G + d * .115], .0075, 12, 1), O, None, '#1b1d1f', .4)
    add(lathe([(.012, .0), (.0165, .018), (.0195, .045), (.0215, .062), (.0215, .070), (.0185, .079), (.011, .0845), (0, .086)], 28), G + d * .098, rot(X, d) @ eul(x=-90), '#121415', .22); k = G + d * .1845; add(lathe(((.0125, 0), (.012, .0012)), 24), k, rot(X, d) @ eul(x=-90), '#9aa0a3', .25, .6)
    add(tube([(CX - .03, -.628, .10), (CX - .03, -.605, -.02), (CX - .03, -.575, -.13)], [.011, .012, .0155], 14, 5), O, None, '#17191b', .5); add(lathe(((.006, 0), (.006, .010), (.004, .012)), 14), (CX - .03, -.571, -.146), eul(x=196), '#8b9194', .3, .7); add(box(.055, .05, .12, .016), (CX - .03, -.640, .08), None, '#17191b', .7)
    add(blob((.165, .085, .30), .028, 2, .0), (CX, -.585, .330), None, SOFT, .9, big=True); add(box(.150, .006, .26, .002), (CX, -.541, .330), None, '#3a4144', .9)

def doors():
    PR = [(0, -.243), (.028, -.236), (.052, -.246), (.064, -.272), (.060, -.298), (.046, -.318), (.044, -.37), (.044, -.442), (.060, -.462), (.094, -.476), (.104, -.494), (.098, -.520), (.064, -.545), (.040, -.570), (.046, -.62), (.050, -.70), (.030, -.765)]
    def line(z): g = side(min(.80, max(-1.75, -.2 - z))); x, _ = plan(g, 0); return CX - x + .006
    def card(z0, z1, arm0, arm1):
        rows = []
        for z in np.linspace(z0, z1, 26):
            k = np.clip(min((z - arm0) / .10, (arm1 - z) / .08), 0, 1); k = k * k * (3 - 2 * k); e = .010 * min(1, max(0, 1 - min(z - z0, z1 - z) / .012)); up = .030 * np.clip((.1 - z) / .7, 0, 1)
            rows.append([V(line(z) + (d if not 7 < i < 13 else lerp(.045, d, k)) - e, y + (up if 7 < i < 13 else 0), z) for i, (d, y) in enumerate(PR)])
        face(rows, 50, col=TRIM)
    def one():
        for z0, z1, a0, a1, c0, c1 in ((-.88, -.006, -.70, -.02, -.60, -.04), (.006, .86, .08, .72, .10, .66)):
            card(z0, z1, a0, a1); w = c1 - c0; zc = (c0 + c1) / 2; x = line(zc) + .0425; add(slab(w, .118, .007, .035, .003, 8), (x, -.380, zc), rot(V(0, 0, -1) if 0 else V(0, 0, 1), V(0, 1, 0)) @ eul(y=180) if 0 else np.stack([V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)], 1), col=1., rough=1, big=True, uv=lambda P: (CL, P[:, 2] * 500 + 330, P[:, 1] * 1e3 + 600))
            R = np.stack([V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)], 1); h = V(x + .006, -.372, c0 + .085) # the handle in its bowl
            add(lathe([(.040, .0), (.040, .006), (.036, .0085), (.032, .006), (.026, -.004), (0, -.006)], 36, 40), h, R, '#15181a', .5, big=True, scale=V(1.25, .92, 1)); add(tube([h + V(.004, .004, .030), h + V(.014, .002, .004), h + V(.015, -.006, -.022)], [.006, .0075, .006], 12, 5, .6), O, None, '#4c5356', .3, .5)
            for a in np.linspace(0, 2 * math.pi, 1, endpoint=False): add(lathe([(.082, 0), (.082, .006), (.076, .009), (.070, .006), (0, .008)], 40, 30), (line(c0) + .046, -.665, c0 + .07), R, SOFT, .8, big=True) # loudspeaker
            add(box(.030, .010, w * .75, .004), (line(zc) + .050, -.615, zc + .10), None, '#353c3f', .8, big=True)
    two(one); two(lambda: add(box(.02, .52, .03), (line(0) + .016, -.50, 0), None, '#17191a', .9))
    # window switches on the driver's arm rest, and the vents at the ends of the dashboard
    def pod(sd, n): x0 = line(-.45) + .078; x = x0 if sd < 0 else 2 * CX - x0; q = Panel((x - .024, -.447, -.66), X, unit(V(0, -.07, 1)), 48, 330, bg='#16191a', ppm=4).base(8, rc=18); q.p.rect(8, 200, 32, 110, '#0a0b0c', r=14); [(q.button(13 + 22 * (i % 2), 80 + 30 * (i // 2), 17, 21, None, 4, '#2d3234'), q.p.line([(8 + 22 * (i % 2), 80 + 30 * (i // 2)), (18 + 22 * (i % 2), 80 + 30 * (i // 2))], .8, '#c9cdca')) for i in range(n)]; n > 1 and q.put(lathe(((.009, 0), (.009, .004), (.0065, .006), (.006, .011), (.0045, .012)), 22), 24, 34, col='#2a2e30', rough=.45); n > 1 and q.button(24, 145, 22, 11, None, 4, '#2d3234')
    pod(-1, 4); pod(1, 1)
    for sd in (-1, 1): a = V(.80 * -sd, 0, .60); x = -.355 if sd < 0 else 2 * CX + .355; q = Panel(V(x, -.345, -.80) - unit(V(.85, 0, -.45 * -sd)) * .043, unit(V(.85, 0, -.45 * -sd)), unit(V(0, -1, .06)), 86, 98, bg=BLACK, ppm=3).base(30, rc=16); vent(q, 43, 49, 62, 72, 8)

def cabin():
    hdr = side(.835); gB, gR = side(-.17), side(-1.40)
    def liner():
        rows = []
        for g in np.concatenate([np.linspace(0, 1, 9), np.linspace(1.15, 2, 6), np.linspace(2.05, 2.95, 24), np.linspace(3, 4, 15), np.linspace(4.1, 5, 10)]):
            b = plan(g, 1); e0, e1 = pane(g, .885, .002), pane(g, .925, .016); a = V(b[0], 0, b[1]); tz = lerp(plan(0, 1)[1] - .012, plan(2, 1)[1], g / 2) if g <= 2 else lerp(plan(5, 1)[1] + .012, plan(3, 1)[1], (5 - g) / 2) if g >= 3 else b[1]; E = lambda k, dn: at(a[0] * (1 - k), roof(a[0] * (1 - k), lerp(a[2], tz, k)) - dn, lerp(a[2], tz, k)); rows.append([e0, e1, E(.06, .050), E(.14, .034), E(.30, .026), E(.55, .024), E(.8, .024), E(1, .024)])
        face(rows, 50, to=(CX + .0, -.2, .15) if 0 else (-.02, -.3, .15), col=LINER, rough=1)
    two(liner)
    def post(g0, g1, q0, q1, col, n=7, deep=.020, k=7): face([[pane(lerp(g0, g1, j / (k - 1)), lerp(q0, q1, i / (n - 1)), .003 + deep * math.sin(math.pi * j / (k - 1)) ** .6) for j in range(k)] for i in range(n)], 50, to=(CX if 0 else .1, -.1, .1), col=col, rough=.85)
    def posts(): post(.90, hdr + .02, -.02, .94, POST, 9, .026, 11); post(gB - .055, gB + .050, -.02, .94, POST, 9, .030, 9); post(gR - .05, 4.13, -.02, .94, POST, 9, .024, 15)
    two(posts)
    def belt(): a, b = pane(gB, .80, .038), at(.63, .47, -.34); [add(box(.048, np.linalg.norm(b - a), .0022, .0008), (a + b) / 2, rot(np.cross(unit(a - b), V(1, 0, .15)), unit(a - b)), '#1b1e20', .8)]; add(slab(.040, .060, .014, .010, .003), a + V(.0, .0, -.0), rot(np.cross(unit(a - b), V(1, 0, .15)), unit(a - b)), '#23272a', .5); add(slab(.030, .050, .012, .008, .003), b + V(.33 * 0 + .07, .03, 0), np.stack([V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)], 1), '#23272a', .5)
    two(belt)
    def top():
        v = at(.33, roof(.33, .24) - .045, .225); add(slab(.36, .135, .014, .030, .005, 6), v, rot(X, unit(V(0, .22, -1))) , '#9a9a92', .95, big=True); q = at(.56, 1.305, .02) # sun visor, and the handle over the door
        add(slab(.36, .135, .014, .030, .005, 6), v + V(0, -.004, 0), rot(-X, unit(V(0, .22, -1))), '#9a9a92', .95, big=True)
        for z in (-.62, .30) if 0 else (-.55,): h = at(.535, 1.335, z); add(tube([h + V(.0, .012, -.085), h + V(.022, -.008, -.065), h + V(.026, -.012, 0), h + V(.022, -.008, .065), h + V(0, .012, .085)], .008, 10, 5), O, None, '#85857e', .7)
    two(top)
    m = at(0, 1.285, .30); R = eul(y=-26) @ eul(x=6); add(blob((.245, .068, .034), .016, 1, .0), m, R, '#15181a', .5); add(slab(.226, .052, .002, .014, .0008, 6), m + R @ V(0, .001, .0165), R, '#dfe6ea', .03, 1); add(tube([m + R @ V(0, .01, -.012), m + V(0, .05, -.03), at(0, 1.368, .33)], .008, 10, 4), O, None, '#15181a', .5); add(box(.012, .008, .012, .002), m + R @ V(0, -.037, .004), R, '#202426', .5)
    l = Panel(at(.075, roof(0, .10) - .028, .16), X, V(0, 0, 1), 150, 90, bg='#8f8f88', ppm=3); l.R = np.stack([X, V(0, 0, -1), V(0, -1, 0)], 1); l.up = V(0, 0, -1); l.n = V(0, -1, 0); l.put(slab(.150, .090, .016, .016, .004, 6), 75, 45, 0, col='#8b8b84', rough=.8, big=True); l.put(slab(.085, .050, .004, .008, .0015), 75, 45, 15, col='#d8d8cc', rough=.25); [l.put(box(.014, .020, .006, .002), 75 + e * 56, 45, 15, col='#33383a') for e in (-1, 1)]
    def sail(): a, b, c_ = pane(hdr - .01, .0, .012), pane(hdr + .10, .0, .012), pane(hdr - .005, .26, .012); face([[a, b], [c_, c_ + V(0, 0, .004)]], col='#1a1d1f', rough=.6)
    two(sail)
    # floor, mats, the wall ahead of the feet, and three pedals
    face([[V(x, y, z) for y, z in ((-.58, -1.16), (-.68, -1.10), (-.755, -.98), (-.765, -.80), (-.765, .2), (-.765, 1.05))] for x in np.linspace(-.39, 1.11, 9)], 50, col='#1b1d1f', rough=1); [add(slab(.42, .60, .008, .04, .003), (x, -.764, -.56), rot(X, V(0, 0, -1)), '#131516', 1, big=True) for x in (0, .72)]
    for x, w, h in ((-.105, .062, .060), (.0, .062, .060), (.115, .050, .105)): R = eul(x=-32); c_ = V(x, -.665, -.985); add(box(w, h, .012, .004), c_, R, '#17191a', .7); [add(box(w * .86, .004, .004, .001), c_ + R @ V(0, e * h * .26, .007), R, '#35393b', .6) for e in (-1.4, -.5, .5, 1.4)]; add(tube([c_ + V(0, .0, -.01), c_ + V(0, .09, -.07), c_ + V(0, .16, -.08)], .006, 8, 3), O, None, '#2a2e30', .5, .5)
    # parcel shelf and what can be seen of the boot lid
    face([[V(x, y, z) for y, z in ((-.222, 1.17), (-.206, 1.19), (-.200, 1.45), (-.190, 1.72))] for x in np.linspace(-.27, .99, 7)], 50, col='#303639', rough=1); two(lambda: add(slab(.16, .11, .006, .05, .002, 8), (.02, -.203, 1.44), rot(X, V(0, 0, -1)), '#1b1e20', .9))

def seats():
    half = [(.262, -.735), (.270, -.64), (.268, -.585), (.250, -.560), (.222, -.555), (.190, -.570), (.168, -.592), (.120, -.600), (.060, -.604), (0, -.605)]; sec = [(-x, y) for x, y in half] + [(x, y) for x, y in half[::-1][1:]]
    def one(x0, z0=0):
        uv = lambda P: (CL, (P[:, 0] - x0) * 850 + 350 + P[:, 1] * 200 + 120, P[:, 2] * 900 + 300 - P[:, 1] * 300 - 180); zs = list(np.linspace(-.235, -.13, 7)) + list(np.linspace(-.09, .34, 8)); dip = lambda z: .085 * max(0, (-.13 - z) / .105) ** 2.2
        face([[V(x0 + x * (1 - .05 * max(0, (-.13 - z) / .105)), y - dip(z) + .035 * max(0, -z) * (y > -.62), z + z0) for x, y in sec] for z in zs], 50, to=(x0, .3, -.4), col=1., rough=1, uv=uv); face([[V(x0 + x, lerp(-.690, -.74, k), -.235 + z0 + .03 * k) for x in np.linspace(-.25, .25, 5)] for k in (0, 1)], to=(x0, -.7, -1), col='#2b3138', rough=1)
        both2 = [add(tube([(x0 + e * .168, -.590 - dip(z) + .035 * max(0, -z), z + z0) for z in zs[2:]], .0032, 6, 2), O, None, '#252b33', .9) for e in (-1, 1)]
        # the back: from the hips to the shoulders, leaning
        rows = []; rb = []
        for k in np.linspace(0, 1, 15):
            y = lerp(-.60, .005, k); w = lerp(1, .80, max(0, (k - .55) / .45) ** 1.6) * (1 - .30 * max(0, (k - .93) / .07) ** 2); zb = .290 + z0 + .125 * k + .030 * math.sin(k * 3.0) * -1 + .045 * max(0, (k - .90) / .10) ** 2; wing = .060 * (1 - .75 * k) ; f = [(.262, .13), (.272, .055), (.262, -.35 * wing), (.235, -wing), (.200, -.8 * wing), (.165, -.12 * wing), (.10, .004), (0, .008)]; r_ = [(-x, d) for x, d in f] + [(x, d) for x, d in f[::-1][1:]]; rows.append([V(x0 + x * w, y, zb + d) for x, d in r_]); rb.append([V(x0 + x * w, y, zb + .13 + .012 * math.cos(x / .262 * 1.5)) for x in np.linspace(-.262, .262, 7)])
        e = rows[-1]; rows.append([lerp(p, V(x0, .018, p[2] + .05), .30) + V(0, .014, .018) for p in e]); rows.append([V(lerp(p[0], x0, .35), .018, .29 + z0 + .125 + .13 + .045) for p in e])
        face(rows, 60, to=(x0, -.1, -.6), col=1., rough=1, uv=lambda P: (CL, (P[:, 0] - x0) * 700 + 350 + (P[:, 2] - z0 - .35) * 700 * np.sign(P[:, 0] - x0), -P[:, 1] * 900 + 60)); face(rb, 50, to=(x0, -.2, 2), col='#333a43', rough=1)
        for e in (-1, 1): add(lathe(((.006, -.07), (.006, .06)), 12), (x0 + e * .055, .045, .448 + z0), eul(x=-90 + 10), '#a4a9ab', .25, .9)
        add(box(.255, .165, .100, .042, 6), (x0, .128, .478 + z0), eul(x=10), 1., 1, big=True, uv=lambda P: (CL, (P[:, 0] - x0) * 900 + 350, -P[:, 1] * 900 + 300))
    one(0); one(.72)
    uv = lambda P: (CL, np.abs(P[:, 0] - CX) * 800 + 30, P[:, 2] * 700 - 250); xs = np.linspace(-.335, 1.055, 21); b = lambda x: .020 * math.cos((x - CX) / .695 * math.pi * 2)
    face([[V(x, y + (b(x) * -1 if i > 1 else 0), z) for i, (y, z) in enumerate(((-.76, .60), (-.66, .59), (-.615, .62), (-.600, .70), (-.612, .85), (-.625, 1.06)))] for x in xs], 50, col=1., rough=1, uv=uv)
    face([[V(x, y, z + b(x) * .8) for y, z in ((-.64, 1.03), (-.45, 1.045), (-.25, 1.10), (-.19, 1.125), (-.172, 1.16), (-.20, 1.20))] for x in xs], 50, col=1., rough=1, uv=lambda P: (CL, np.abs(P[:, 0] - CX) * 800 + 30, -P[:, 1] * 900 + 60))
    for x in (0, .72): add(box(.26, .11, .085, .036, 6), (x, -.118, 1.175), eul(x=12), 1., 1, big=True, uv=lambda P, x=x: (CL, (P[:, 0] - x) * 900 + 350, -P[:, 1] * 900 + 300))

def wheel(): # turned by the game about its middle; +z looks at the driver
    k = dict(group='stick'); r, R = .0165, .185; add(lathe([(R + r * math.cos(a) * (1.0), r * math.sin(a)) for a in np.linspace(-math.pi, math.pi, 21)], 96, 60, cap=False), O, None, '#212527', .42, **k)
    for a in range(0, 360, 10): pass
    out = [(-.103, .012), (-.101, .036), (-.085, .047), (-.055, .057), (0, .063), (.055, .057), (.085, .047), (.101, .036), (.103, .012), (.098, -.022), (.084, -.050), (.072, -.076), (.060, -.086), (-.060, -.086), (-.072, -.076), (-.084, -.050), (-.098, -.022)]
    s = Panel((-.110, .070, 0), X, V(0, -1, 0), 220, 165, bg='#33393b', ppm=5, group='stick'); q = lambda x, y: (x * 1e3 + 110, 70 - y * 1e3); s.put(prism(tuple(out[::-1]), .030, .009, 4, 40), *q(0, 0), -26, col=1., rough=.62, uv=s.uv)
    for p_ in (s.p,): r_ = np.random.default_rng(5); [p_.disc(r_.random() * 220, r_.random() * 165, .5 + r_.random() * .8, '#30363a' if r_.random() < .5 else '#373e40') for _ in range(2600)]
    for sd in (-1, 1): [s.line([q(sd * .083 - .007, .020 - i * .0062 + .004), q(sd * .083 + .007, .020 - i * .0062 + .004 - sd * .002)], 1.7, '#121415') for i in range(4)]
    s.p.rect(*q(-.046, -.043), 92, 13, '#2a2f31', '#1a1d1f', .7, 6.5); s.text(*q(0, -.0495), 'air bag', 4.8, '#14181a'); [s.line([q(sd * .018, -.0495), q(sd * .040, -.0495)], .6, '#15181a') for sd in (-1, 1)]
    D_ = [(0, .0175), (.0115, 0), (0, -.0175), (-.0115, 0)] # the badge: a ribbon round a diamond
    for a, b in zip(D_, D_[1:] + D_[:1]): a, b = V(a[0], a[1] + .030, .0035), V(b[0], b[1] + .030, .0035); add(tube([a * 1, b * 1], .0021, 8, 1, .9), O, None, '#4d5558', .3, .5, **k)
    for sd in (-1, 1):
        add(sheet([[V(sd * x, y + h * w, z + .009 * (1 - w * w)) for w in (-1, -.6, 0, .6, 1)] for x, y, h, z in ((.094, .006, .030, -.012), (.120, .002, .023, -.008), (.150, .0, .021, -.003), (.172, .0, .026, .004))], 50, flip=sd > 0) if 1 else 0, O, None, '#282d2f', .5, **k)
        a, b = V(.066, -.072), V(.108, -.150); d = (b - a) / np.linalg.norm(b - a); m = V(-d[1], d[0]); add(sheet([[V(sd * (p[0] + m[0] * h * w), p[1] + m[1] * h * w, z + .008 * (1 - w * w)) for w in (-1, -.6, 0, .6, 1)] for p, h, z in ((a, .026, -.012), (lerp(a, b, .4), .019, -.008), (lerp(a, b, .75), .019, -.002), (b, .028, .004))], 50, flip=sd < 0), O, None, '#282d2f', .5, **k)
    add(lathe(((.060, -.075), (.066, -.030), (.05, -.024)), 30), O, None, '#17191b', .7, **k)

def column():
    H = at(.36, .8, .25); ax = V(0, math.sin(.42), math.cos(.42)); R = np.stack([X, np.cross(ax, X), ax], 1); META['stick'] = H.tolist(); add(box(.108, .094, .30, .024, 4), H - ax * .215 + V(0, -.012, 0), R, '#1f2325', .7, big=True); add(box(.110, .0014, .29), H - ax * .215 + V(0, -.012, 0), R, '#0a0b0c', .8)
    for sd in (-1, 1): a = H - ax * .105; p = [a + V(sd * .05, .008, 0), a + V(sd * .10, .016, .0), a + V(sd * .165, .026, .006)]; add(tube(p, [.0085, .0075, .0085], 12, 4), O, None, '#1b1e20', .5); add(lathe(((.0125, 0), (.0135, .004), (.0135, .030), (.011, .034)), 24, 30, 1, .05), p[2], rot(np.cross(V(0, 1, 0), unit(V(sd, .12, 0))), V(0, 1, 0)) if 1 else None, '#24282a', .45)
    k = H - ax * .17 + V(.060, -.030, 0); add(lathe(((.016, 0), (.016, .010), (.011, .012)), 22), k, eul(y=70), '#2a2e30', .4, .4); add(box(.020, .024, .004, .002), k + V(.022, 0, .006), eul(y=-20), '#15181a', .5); add(tube([k + V(.022, -.014, .006), k + V(.022, -.040, .008)], .0012, 6, 1), O, None, '#b9bec0', .2, .9); add(slab(.016, .030, .003, .007, .001), k + V(.022, -.055, .008), None, '#9aa0a3', .25, .8)

def build():
    global CL; CL = cloth(); dash(); passenger(); middle(); doors(); cabin(); seats(); wheel(); column()
