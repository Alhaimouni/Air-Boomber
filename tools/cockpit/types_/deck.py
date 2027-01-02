# A flight deck with two seats side by side, for the bombers and the airliners. Everything is placed from the middle of the aircraft (x = 0 between the
# seats) and moved over at the end, so that the left pilot's eye is the origin. Call open_(cx, ...) first and close_() last.
import contextlib, parts
from parts import *
import f16am as F
D = {}; PY = -.62                                 # what the game needs to know; the top of the pedestal
def _lists(): return dict(n=NEEDLES, b=BALLS, c=CARDS, s=SCREENS, l=LENSES, h=HOLES, a=kit.ALL)
@contextlib.contextmanager
def shifted(dx, dz=0): # whatever is made inside is moved over
    L = _lists(); k = {q: len(v) for q, v in L.items()}; had = {m: META.get(m) for m in ('gear', 'hud', 'glass')}; yield; d = V(dx, 0, dz)
    for q, v in L.items():
        for i in range(k[q], len(v)):
            e = v[i]
            if q == 'a':
                if e.group == 'hull':
                    e.P = e.P + d
                    if e.uvf: u = e.uvf; e.uvf = (lambda P, u=u, d=d: u(P - d))
            elif q in 'nbc': e['at'] = V(*e['at']) + d
            else: v[i] = (V(*e[0]) + d, *e[1:])
    if META.get('gear') is not had['gear']: g = META['gear']; g['up'] = list(V(*g['up']) + d); g['dn'] = list(V(*g['dn']) + d)
    for m in ('hud',):
        if META.get(m) is not had[m]: META[m] = [list(V(*p) + d) for p in META[m]]
    if META.get('glass') is not had['glass']: META['glass'] = [[list(V(*p) + d) for p in l] for l in META['glass']]
_ctx = None
def open_(cx): global _ctx; D.clear(); D['cx'] = cx; D['ped'] = PY + .48; _ctx = shifted(cx); _ctx.__enter__(); return Front(-.300, -.70, .10)
def close_():
    _ctx.__exit__(None, None, None); D['panes'] = [[list(V(*p) + V(D['cx'], 0, 0)) for p in l] for l in D['panes']]; CFG['deck'] = dict(D); parts.META['stick'] = D['stick']; CFG['stick'] = dict(k=D.pop('k', .12), out=.5)
    CFG['sill'] = D.pop('sill')

# ---------- the room: w is the line of the windows from the middle outwards, (x, z) at the bottom and (x, z) at the top of every post
WIN = [((0, -1.15), (0, -.84)), ((.70, -1.02), (.64, -.74)), ((1.10, -.52), (.98, -.34)), ((1.17, .06), (1.04, .08)), ((1.17, .46), (1.04, .46))]
def room(w=WIN, yb=-.33, yt=.40, top=.60, col='#5d6467', ceil='#6d7376', frame='#3d4347', floor='#232628', post=.030, rear=1.05, pw=(1, 1, 1, 1, 1), mid=True, door='#555b5e', blank=(), visor=True, chin=None, nose=-.66, keel=.16, wall=True, gear=None, rearwall=True):
    """chin: the nose below the sill is left open ahead of this z, for looking down past the pedals. wall: the fittings of the side walls. blank: panes that are wall instead of glass"""
    B = [V(x, yb, z) for (x, z), _ in w]; T = [V(x, yt, z) for _, (x, z) in w]; D['panes'] = []
    for i in range(len(w)):
        if i == 0 and not mid: continue
        r = post * pw[i]; t = tube([B[i] + (B[i] - T[i]) * .06, (B[i] + T[i]) / 2, T[i] + (T[i] - B[i]) * .06], r, 14, 1, .62)
        if w[i][0][0] < .001: add(t, (0, 0, 0), None, frame, .55, big=True)
        else: both(t, (0, 0, 0), col=frame, rough=.55, big=True)
        for k in np.linspace(.08, .92, 9): p = T[i] + (B[i] - T[i]) * k; n = unit(V(-p[0], 0, .25 - p[2])); q = lathe(((.0045, 0), (.0045, .0012), (.0032, .002)), 10); (add if w[i][0][0] < .001 else both)(q, p + n * (r * .98), rot(np.cross((0, 1, 0), n), (0, 1, 0)), col='#82878a', rough=.4, metal=.7)
    for i in range(len(w) - 1):
        a, b, c, d = B[i], B[i + 1], T[i + 1], T[i]
        if i in blank: both(sheet([[a + (d - a) * k + ((b + (c - b) * k) - (a + (d - a) * k)) * j for j in (0, .5, 1)] for k in (0, .33, .67, 1)]), (0, 0, 0), col=col, rough=.75, big=True); continue
        D['panes'] += [[p.tolist() for p in (a, b, c, d)], [(p * V(-1, 1, 1)).tolist() for p in (b, a, d, c)]]
        for p, q in ((a, b), (d, c)): both(tube([p, (p + q) / 2, q], .011, 8, 1), (0, 0, 0), col='#16181a', rough=.9, big=True) # the seal round each pane
    global SIDE; SIDE = ((T[-1][0], yt), (B[-1][0], yb)); fine = lambda L, n=5: [L[i] + (L[i + 1] - L[i]) * k / n for i in range(len(L) - 1) for k in range(n)] + [L[-1]]; b, t = fine(B), fine(T); s = V(0, 0, 0)
    inw = lambda p, k: V(p[0] * (1 - k), p[1], p[2] + (k * .8 if p[2] < -.3 else 0))
    both(sheet([[p, inw(p, .012) + V(0, -.004, 0), inw(p, .050) + V(0, -.010, 0), inw(p, .055) + V(0, -.028, 0), inw(p, .035) + V(0, -.06, 0), V(p[0] * .98, -.60, p[2]), V(p[0] * .94, -1.07, p[2])] for p in b if chin is None or p[2] > chin - .02], 40), (0, 0, 0), col=col, rough=.75, big=True)
    chin is not None and both(sheet([[p, inw(p, .012) + V(0, -.004, 0), inw(p, .050) + V(0, -.010, 0), inw(p, .055) + V(0, -.028, 0), inw(p, .035) + V(0, -.06, 0), inw(p, .0) + V(0, -.075, 0)] for p in b if p[2] <= chin + .1], 40), (0, 0, 0), col=col, rough=.75, big=True)
    if chin is not None and nose: # the nose round the chin windows: solid down to y=nose, a beam in the middle, and a frame along the bottom
        q = [p for p in b if p[2] <= chin + .1]; low = lambda p: V(p[0] * .90, -1.0, p[2] + .07 * (1 if p[2] < chin else 0)); cut_ = lambda p: inw(p, .02) * 0 + V(p[0] * .97, nose, p[2] + .03)
        both(sheet([[inw(p, .0) + V(0, -.07, 0), cut_(p), cut_(p) + V(0, -.012, .018), cut_(p) + V(0, 0, .034)] for p in q], 40), (0, 0, 0), col=col, rough=.75, big=True); both(tube([low(p) for p in q], .022, 10, 1, .62), (0, 0, 0), col=frame, rough=.6)
        for p in q[::max(1, len(q) // 2)][1:]: both(tube([cut_(p), (cut_(p) + low(p)) / 2 + V(0, 0, -.02), low(p)], .016, 10, 1, .62), (0, 0, 0), col=frame, rough=.6)
        z0 = min(p[2] for p in q); add(box(keel, .44, chin - z0 - .04, .02), (0, -.86, (z0 + chin) / 2 + .04), None, col, .75, big=True)
    both(sheet([[V(0, top, max(p[2] + .42, -.34)), V(p[0] * .45, top, max(p[2] + .36, -.38)), V(p[0] * .78, top - .018, p[2] + .18), V(p[0] * .90, top - .065, p[2] + .08), inw(p, .045) + V(0, .020, 0), inw(p, .012) + V(0, .004, 0), p] for p in t], 40), (0, 0, 0), col=ceil, rough=.85, big=True)
    zb, zt = B[-1], T[-1]; both(sheet([[V(0, top, z), V(zt[0] * .5, top, z), V(zt[0] * .80, top - .018, z), V(zt[0] * .93, top - .07, z), V(zt[0], yt, z), V((zb[0] + zt[0]) / 2, (yb + yt) / 2, z), V(zb[0], yb, z), V(zb[0] * .98, -.60, z), V(zb[0] * .94, -1.07, z)] for z in np.linspace(zb[2], rear, 5)], 40), (0, 0, 0), col=col, rough=.8, big=True)
    both(sheet([[V(x, y, rear) for x in (zb[0], zb[0] * .5, 0)] for y in (-1.07, -.3, top)]), (0, 0, 0), col=col, rough=.8, big=True); zf = -1.2 if chin is None else chin; add(box(2 * zb[0], .02, rear - zf), (0, -1.06, (rear + zf) / 2), col=floor, rough=.95, big=True)
    both(box(.008, .30, .05, 3e-3), (zb[0] * .965, -.80, .2), col=frame, rough=.7)
    # the door behind, with its frame, handle and window; a bottle; breakers left and right of it
    add(box(.72, 1.50, .03, .02), (0, -.32, rear - .02), None, door, .6, big=True); both(box(.05, 1.58, .06, .01), (.385, -.30, rear - .03), col=frame, rough=.55); add(box(.82, .05, .06, .01), (0, .47, rear - .03), None, frame, .55); add(box(.10, .03, .04, 6e-3), (.27, -.28, rear - .055), None, '#a4a9ab', .35, .8); add(lathe(((.055, 0), (.055, .006), (.045, .007)), 28), (0, .18, rear - .036), eul(y=180), '#a4a9ab', .35, .7)
    add(lathe(((.050, 0), (.055, .02), (.055, .27), (.03, .31), (.016, .32), (.016, .36)), 24), (-.52, -.80, rear - .09), eul(x=-90), '#b3231c', .35)
    for sd in (-1, 1): q = Panel((sd * .74 + .25, .36, rear - .012), V(-1, 0, 0), V(0, -1, 0), 500, 620, bg='#232628', ppm=.9).base(4); [q.put(lathe(((.005, 0), (.005, .008), (.0035, .010)), 8), 24 + i % 17 * 28, 30 + i // 17 * 50, 0, col='#0f1011', rough=.5) for i in range(17 * 12)]; [q.text(250, 12 + i * 50, 'CIRCUIT BREAKERS  %s' % 'ABCDEFGHIJKL'[i], 4) for i in range(12)]
    if visor: both(box(.30, .11, .006, 3e-3), ((T[0][0] + T[1][0]) * .55 + .02, yt - .035, (T[0][2] + T[1][2]) / 2 + .09), eul(x=-34, y=-10), col='#20302a', rough=.25); both(tube([T[0] + V(.05, .02, .05), T[1] + V(-.04, .02, .05)], .005, 8, 1), (0, 0, 0), col='#9a9fa1', rough=.35, metal=.7)
    if wall:
        # the wall under the side windows: frames with rivets, a cable run, a pocket with papers, a lamp on a bent arm, an air vent and a mask box
        dy = min(0, yb + .33) # lower where the windows reach lower
        bx = [p[0] for p in B]; bz = [p[2] for p in B]; i0 = next(i for i in range(1, len(B)) if B[i][0] > .8 * B[-1][0]); wx = lambda z, y: float(np.interp(z, bz[i0:], bx[i0:])) * (.965 - .005) - .004; z0 = bz[i0] + .06
        for z in np.arange(z0, rear - .1, .24):
            both(box(.014, .26, .030, 3e-3), (wx(z, 0), dy - .475, z), col=frame, rough=.6, big=True); [both(lathe(((.004, 0), (.004, .001), (.003, .0016)), 8), (wx(z, 0) - .0075, dy - .37 - k * .042, z), rot((0, 0, 1), (0, 1, 0)), col='#82878a', rough=.4, metal=.7) for k in range(6)]
        zs = np.linspace(z0, rear - .05, 7)
        for k, (c, r) in enumerate((('#17191a', .007), ('#8a8f86', .005), ('#17191a', .006), ('#7a3a22', .0035))): both(tube([(wx(z, 0) - .014, dy - .420 - k * .014, z) for z in zs], r, 8, 2), (0, 0, 0), col=c, rough=.7)
        both(box(.022, .17, .24, 5e-3), (wx(.24, 0) - .018, dy - .53, .24), col='#2a2d2f', rough=.8, big=True); both(box(.006, .16, .20, 1e-3), (wx(.24, 0) - .020, dy - .475, .235), eul(z=2), col='#d9d5c4', rough=.9); both(box(.10, .09, .13, .012), (wx(.56, 0) - .045, dy - .44, .56), col='#3a3f42', rough=.6); both(box(.003, .05, .09, 1e-3), (wx(.56, 0) - .096, dy - .44, .56), col='#b3231c', rough=.5)
        zl = z0 + .10; X1 = wx(zl, 0); both(tube([(X1 + .01, yb - .045, zl), (X1 - .03, yb + .0, zl - .01), (X1 - .035, yb + .07, zl - .05), (X1 - .07, yb + .09, zl - .09)], .0045, 8, 5), (0, 0, 0), col='#1b1d1e', rough=.6); both(lathe(((.010, 0), (.016, .012), (.017, .040), (.014, .046)), 18), (X1 - .066, yb + .092, zl - .086), rot((0, 1, 0), (-.6, -.55, -.5)), col='#1b1d1e', rough=.5); both(lathe(((.030, 0), (.030, .008), (.022, .014), (.012, .008)), 24), (wx(z0 + .12, 0) - .002, dy - .50, z0 + .12), rot((0, 1, 0), (-1, 0, 0)), col='#1b1d1e', rough=.5)
    for z, x in ((.62, .32),): both(lathe(((.06, 0), (.06, .008), (.045, .016), (0, .018)), 28), (x, top - .002, z), eul(x=90), col='#e6e6de', rough=.4)
    D['sill'] = dict(x0=min(0, 2 * D['cx']) - .6, x1=max(0, 2 * D['cx']) + .6, z=-1.13, y=yb - .02); D['top'] = top; D['win'] = None; return B, T

def shield(line, zl=-.60, band=.045, col='#1d1f21', yb=-.35, w=WIN, rough=.92, edge=None, seam=True, cheek=True, h2=.0): # the glareshield; line: its edge from the middle outwards (x, y)
    X0 = [p[0] for p in line]; Y0 = [p[1] for p in line]; bx = [p[0][0] for p in w]; bz = [p[0][1] for p in w]; L = []; n = 30
    for i in range(len(line) - 1): L += [(line[i][0] + (line[i + 1][0] - line[i][0]) * k / 4, line[i][1] + (line[i + 1][1] - line[i][1]) * k / 4) for k in range(4)]
    L.append(line[-1]); rows = []
    for x, y in L:
        z0 = min(float(np.interp(x, bx, bz)) + .015, zl - .05); e = min(y, yb + .12); zz = zl - (Y0[0] - y) * .05; m = (z0 + zz) / 2
        rows.append([(x, min(yb, e - .01), z0), (x, (min(yb, e - .01) + y) / 2 + .025, m), (x, y + .002, zz - .06), (x, y + .003, zz - .012), (x, y, zz - .002), (x, y - .008, zz + .002), (x, y - band, zz), (x, y - band - .003, zz - .006), (x, y - band - .002, zz - .14)])
    both(sheet(rows, 34, flip=True), (0, 0, 0), col=col, rough=rough, big=True)
    if cheek: x, y = L[-1]; r = rows[-1]; both(sheet([[V(x + .001, q[1], q[2]), V(x + .001, -.66, q[2])] for q in r[:5]], flip=True), (0, 0, 0), col=col, rough=rough, big=True)
    if edge: both(tube([(x, y - .004, zl - (Y0[0] - y) * .05 + .002) for x, y in L], .0055, 8, 1), (0, 0, 0), col=edge, rough=.8)
    D['zl'] = zl
def bank(x, y, w, h, bg, d=40, z=None, ppm=2.6): return Panel((x - w / 2e3, y, (z or D['zl']) + .006), X, unit(V(0, -1, .05)), w, h, bg=bg, ppm=ppm).base(d, rc=4) # a control panel let into the edge of the glareshield

def three(f, out, xm, h, bg, ppm=(2.7, 2.7, 1.5), d=5, mbg=None, y0=0): # the main panel in three pieces. out: the right-hand outline from the top inner corner outwards and down; each piece has q(x, y) in millimetres from the middle
    R = []
    for k, sd in ((0, -1), (1, 0), (2, 1)):
        pts = [(sd * x, y) for x, y in out] if sd else [(-xm + 2, y0), (-xm + 2, h), (xm - 2, h), (xm - 2, y0)]; s = f.cut(pts, bg=bg if sd else mbg or bg, ppm=ppm[k], d=d); x0, yy = min(p[0] for p in pts), min(p[1] for p in pts); s.q = (lambda x, y, x0=x0, yy=yy: (x - x0, y - yy)); R.append(s)
    return R
def backing(f, x0, x1, h=330, col='#24282a'): add(box((x1 - x0) * 1e-3, h * 1e-3, .05, 4e-3), f.at((x0 + x1) / 2, h / 2, -36), f.R, col=col, rough=.85, big=True)

# ---------- pedestal: flat from the panel to behind the thrust levers. Returns its panel: x from its left edge, y from the front
LZ = -.20
def pedestal(w=430, z0=-.66, z1=.42, bg='#3c4245', side='#4c5356', levers=4, gap=None, drum='#2a2d2f', knob='#d8d6cc', arm='#9a9fa2', flap='#d8d6cc', brake='#2a2d2f', kind='round', marks=True, ppm=1.9, fx=None, R=.092, lh=.150, names=('FLAP', 'SPEED BRAKE'), band_bg=None):
    Z = (z1 - z0) * 1e3; s = Panel((-w / 2e3, PY, z0), X, V(0, 0, 1), w, Z, bg=bg, ppm=ppm).base(6, rc=6); add(box(w * 1e-3 - .01, .44, z1 - z0 - .01, .012), (0, PY - .226, (z0 + z1) / 2), None, side, .7, big=True)
    gap = gap or min(.055, .24 / levers); qw = levers * gap + .05; P0 = V(0, PY - .03, LZ); D['ly'] = PY - .03; A = np.linspace(-1.55, 1.55, 25); ring = lambda x0, x1, r, a=A: sheet([[(x, P0[1] + r * math.cos(q), LZ + r * math.sin(q)) for x in (x0, x1)] for q in a], 60)
    add(ring(-qw / 2, qw / 2, R), (0, 0, 0), None, drum, .55, .1, big=True); both(prism(tuple((R * math.cos(q), R * math.sin(q)) for q in np.linspace(0, math.pi, 20)), .004, 1e-3), (qw / 2 - .001, P0[1], LZ), rot((0, 0, -1), (0, 1, 0)), col=drum, rough=.5); xs = [(i - (levers - 1) / 2) * gap for i in range(levers)]
    for x in xs: add(ring(x - .0065, x + .0065, R + .0006, np.linspace(-1.0, 1.0, 19)), (0, 0, 0), None, '#050505', .95)
    if marks:
        for sd in (-1, 1):
            for i, q in enumerate(np.linspace(-.9, .9, 13)): x = sd * (qw / 2 - .010); add(ring(x - (.006 if i % 3 == 0 else .0035), x + (.006 if i % 3 == 0 else .0035), R + .0008, np.array([q - .011, q + .011])), (0, 0, 0), None, '#e8e8e0', .6)
    # the levers: one shape for all of them, in its own frame, its pivot at the origin
    g = 'lever'; add(box(.008 if levers > 4 else .010, lh - .01, .018, 2e-3), (0, (lh - .01) / 2, 0), None, arm, .4, .5, group=g); k = gap * .88
    if kind == 'round': add(lathe(((.021, 0), (.0235, .002), (.0235, k - .002), (.021, k)), 28), (-k / 2, lh, 0), eul(y=90), knob, .45, group=g)
    elif kind == 'bus': add(blob((k, .030, .056), .010, 1), (0, lh + .002, .002), None, knob, .42, group=g); add(lathe(((.006, 0), (.006, .003), (.004, .004)), 14), (k / 2, lh + .004, 0), eul(y=90), '#b3231c', .35, group=g)
    elif kind == 'tall': add(blob((k, .045, .026), .006, 1), (0, lh, 0), None, knob, .45, group=g)
    fx = fx or max(.16, qw / 2 + .045); D.update(levers=xs, flapX=fx, lh=lh)
    for nm, c, sd, lab in (('flap', flap, 1, names[0]), ('brk', brake, -1, names[1])):
        add(box(.011, .10, .016, 2e-3), (0, .05, 0), None, arm, .4, .5, group=nm); add(blob((.044, .026, .030), .007, 1), (0, .108, 0), None, c, .45, group=nm); x = w / 2 + sd * fx * 1e3; y = (LZ - z0) * 1e3; s.p.rect(x - 7, y - 75, 14, 150, '#050505', EDGE); s.text(x, y - 84, lab, 2.6)
        for i in range(5): s.line([(x - sd * 12, y - 62 + i * 31), (x - sd * 18, y - 62 + i * 31)], .6); s.text(x - sd * 23, y - 62 + i * 31, ('UP', '1', '2', '3', 'FULL')[i] if nm == 'flap' else ('DN', 'ARM', '', '', 'UP')[i], 2.3)
    if z0 < -.6: # a band of controls between the forward panels and the levers
        ru = 'А' <= names[0][0] <= 'Я'; rows(s, 4, 226, w - 8, [(134, [(1, 'САУ', ['k:КРЕН', 'k:ТАНГАЖ', 'b:КУРС', 'b:ВЫС', 't:АТ', 'l:ВКЛ'], 3), (1, 'КУРС / ГЛИССАДА', ['o:КУРС', 'n:brg:3:g', 't:РСБН', 'o:ЯРК', 't:КОНТР', 'l:НОРМА'], 3)] if ru else [(1, 'FLIGHT GUIDANCE', ['k:TURN', 'k:PITCH', 'b:HDG', 'b:ALT', 't:FD', 'l:ON'], 3), (1, 'COURSE / NAV', ['o:CRS', 'n:brg:3:g', 't:NAV', 'o:DIM', 't:TEST', 'l:OK'], 3)])], band_bg or ('#1b1d1e'))
    D['pw'] = w; D['pz'] = z0; return s
def fill(items, w, h): # a box with room to spare gets a few more switches
    it = list(items); ru = any('А' <= c <= 'я' for c in ''.join(it)); P = ('t:КОНТР', 'o:ЯРК', 'l:ВКЛ', 't:РЕЗЕРВ', 'k:РЕЖИМ', 'r:СБРОС', 't:ДЕЖ', 'l:НОРМА') if ru else ('t:TEST', 'o:DIM', 'l:ON', 't:STBY', 'k:MODE', 'r:RESET', 't:ALTN', 'l:NORM'); n = len(it); want = min(int(w * (h - 10) / 1750), n + 8)
    if n >= want: return it, None
    it += [P[(n + i) % 8] for i in range(want - n)]; c = max(2, round(math.sqrt(want * w / (h - 10) * .9))); return it + ['-'] * ((-want) % c), c
def rows(s, x, y, w, lst, bg='#25292b', gap=3, **k): # boxes across a panel: each row (height, [(width, title, items, cols)])
    for h, L in lst:
        t = sum(q[0] for q in L); xx = x
        for q in L: ww = (w - gap * (len(L) - 1)) * q[0] / t; I, c = fill(q[2], ww, h); q[1] is None or sub(s, xx, y, ww, h, q[1], I, c or (q[3] if len(q) > 3 else None), bg, **k); xx += ww + gap
        y += h + gap
    return y
def overhead(w=640, z0=-.66, z1=.22, y=.535, drop=.05, bg='#3c4245', ppm=1.5, col=None, d=45): # hangs under the ceiling; its first row is the furthest back
    L = math.hypot(z1 - z0, drop) * 1e3; s = Panel((-w / 2e3, y, z1), X, V(0, -drop, z0 - z1), w, L, bg=bg, ppm=ppm).base(8, rc=6); s.put(slab((w + 14) * 1e-3, (L + 14) * 1e-3, d * 1e-3, 8e-3, 3e-3), w / 2, L / 2, -d - 6, col=col or '#2c3033', rough=.7, big=True); D['over'] = y - drop * .6; return s
def side(sd, x1=1.06, w=250, z0=-.70, z1=.42, y=-.60, bg='#3c4245', col='#4c5356', ppm=1.6): # the console by the window
    a = (sd * x1 - (w * 1e-3 if sd > 0 else 0)); s = Panel((a, y, z0), X, V(0, 0, 1), w, (z1 - z0) * 1e3, bg=bg, ppm=ppm).base(5); add(box(w * 1e-3 - .006, .46, z1 - z0 - .006, .01), (a + w / 2e3, y - .236, (z0 + z1) / 2), None, col, .75, big=True); return s
def tiller(x, y, z): add(lathe(((.026, 0), (.022, .03), (.014, .05)), 20), (x, y, z), eul(x=-90), '#1c1e1f', .5); add(tube([(x + .045 * math.cos(a), y + .052, z + .045 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 25)], .0075, 10, 1), (0, 0, 0), None, '#17191a', .6); add(box(.085, .008, .016, 2e-3), (x, y + .052, z), None, '#8b9094', .4, .4); add(lathe(((.008, 0), (.008, .025), (.006, .03)), 12), (x + .045, y + .055, z), eul(x=-90), '#17191a', .5)
def chair(x, z=0, kind='air', col='#3a4a63', fl='#8f8b80', frame='#85898c'):
    with shifted(x, z):
        if kind != 'air': parts.seat(kind); return
        R = eul(x=8); add(blob((.47, .48, .11), .035, 3, .012), (0, -.84, .05), eul(x=-90), fl, 1, big=True); add(blob((.47, .76, .10), .035, 3, .012), (0, -.42, .40), R, col, .95, big=True); both(blob((.08, .70, .09), .025, 2), (.21, -.42, .355), R @ eul(y=-16), col=col, rough=.95); add(blob((.35, .66, .05), .02, 3, .008), (0, -.42, .355), R, fl, 1, big=True); add(blob((.28, .18, .09), .03, 2, .01), (0, .10, .43), None, fl, 1, big=True)
        both(blob((.060, .045, .34), .016, 1), (.285, -.62, .20), col='#1c1e1f', rough=.6); both(box(.030, .26, .05, 4e-3), (.285, -.77, .33), col=frame, rough=.4, metal=.6); add(box(.44, .16, .42, .01), (0, -.96, .10), None, '#1c1e1f', .7); add(box(.47, .80, .03, .01), (0, -.42, .46), R, '#33383c', .7, big=True)
        both(sheet([[(.075 + w, y, .315 - (y + .1) * .13) for w in (-.022, .022)] for y in np.linspace(.0, -.6, 7)], flip=True), (0, 0, 0), col='#2b3036', rough=.9)
def pedals(x, col='#3a3e41'):
    with shifted(x): both(box(.10, .15, .018, 5e-3), (.13, -.93, -.84), eul(x=-28), col=col, rough=.5, metal=.4); [both(box(.10, .004, .006, 1e-3), (.13, -.875 - i * .022, -.822 + i * -.0115), eul(x=-28), col='#15171a', rough=.8) for i in range(6)]; both(tube([(.13, -.88, -.87), (.13, -.70, -.98)], .011, 10, 1), (0, 0, 0), col='#777c80', rough=.4, metal=.6)

# ---------- what the pilot flies with. The hand holds the left horn at x = -.168, or the grip of a stick
def yoke(kind='horns', col='#1b1d1e', hub='#26292b', name=None, column=True, base=(0, -.98, -.50), hh=.50):
    D.update(wheel=[0, hh, .06], stick=list(base), hand='wheel', k=.10); g = 'stick'; w = 'wheel'
    if column: add(tube([(0, -.06, 0), (0, hh * .5, .01), (0, hh, .045)], [.034, .030, .026], 20, 4), col=col, rough=.5, metal=.2, group=g); add(lathe(((.075, 0), (.070, .02), (.045, .05), (.040, .09)), 28), (0, -.07, 0), eul(x=-90), '#17191a', .9, group=g)
    horn = lambda sd: [(sd * .168, .112, 0), (sd * .1685, .05, 0), (sd * .168, -.012, 0), (sd * .150, -.045, .002), (sd * .105, -.048, .003), (sd * .05, -.030, .002), (sd * .02, -.012, 0)]
    for sd in (-1, 1):
        if kind == 'rams': L = [(sd * .172, .118, -.004), (sd * .1685, .05, 0), (sd * .168, -.010, 0), (sd * .158, -.060, .004), (sd * .120, -.092, .006), (sd * .070, -.085, .004), (sd * .030, -.045, 0), (sd * .008, -.008, 0)]
        elif kind == 'half': L = [(sd * .160, .118, 0), (sd * .168, .05, 0), (sd * .168, -.012, 0), (sd * .158, -.062, 0), (sd * .120, -.098, 0), (sd * .060, -.108, 0), (0, -.109, 0)]
        else: L = horn(sd)
        add(tube(L, [.0165, .0172, .0168, .0155, .0145, .0145, .0150][:7], 16, 6), (0, 0, 0), None, col, .5, group=w); add(blob((.030, .036, .040), .010, 1), (L[0][0], L[0][1] + .004, 0), None, col, .5, group=w); add(lathe(((.006, 0), (.006, .004), (.004, .0055)), 14), (L[0][0] - sd * .004, L[0][1] + .022, .004), eul(x=-90), '#b3231c' if sd < 0 else '#a9adaf', .35, group=w); add(lathe(((.007, 0), (.007, .003), (.005, .008)), 14, 30, 1, .08), (L[0][0] - sd * .010, L[0][1] + .006, .018), None, '#3a3d3f', .5, group=w)
    add(blob((.100 if kind != 'half' else .090, .070 if kind != 'half' else .09, .050), .014, 1), (0, 0 if kind != 'half' else -.035, 0), None, hub, .5, group=w); kind == 'half' and both_g(box(.06, .020, .016, 4e-3), (.030, -.085, 0), w, hub); add(lathe(((.020, 0), (.020, .003), (.014, .004)), 26), (0, 0, .0245), None, '#8b9094' if kind != 'rams' else '#26292b', .35, .6, group=w)
    add(box(.090, .006, .012, 1e-3), (0, .038, .016), None, '#8b9094', .4, .6, group=w); add(box(.078, .052, .0015), (0, .068, .010), eul(x=-14), '#d9d5c4', .9, group=w)
def both_g(sh, at, g, col, **k): add(sh, at, None, col, .5, group=g, **k); add(sh, at, None, col, .5, group=g, mirror=True, **k)
def joystick(kind='b8', base=(0, -.98, -.50), gy=.50): parts.stick(kind, at=base, gy=gy, k=.12); D.update(stick=list(base), hand='stick', gy=gy, k=.12)
def sidestick(base=(-.46, -.585, -.30)): # the small grip of an Airbus by the window
    D.update(stick=list(base), hand='side', gy=.115, k=.16); g = 'stick'; add(lathe([(.046 - .018 * t + .003 * math.cos(t * 30), .05 * t) for t in np.linspace(0, 1, 12)], 26), (0, 0, 0), eul(x=-90), '#17191a', .95, group=g); R = []
    for h, rx, rz, dz in ((-.072, .016, .019, 0), (-.045, .0165, .020, 0), (-.01, .0175, .0195, 0), (.020, .0178, .0200, 0), (.045, .0190, .0225, -.002), (.068, .0225, .0250, -.005), (.088, .0225, .0245, -.008), (.100, .0170, .0190, -.009), (.104, 0, 0, -.009)): R.append([(rx * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) - .15 * max(0, h) ** 1.2, .115 + h, dz + rz * math.copysign(abs(math.sin(a)) ** .8, math.sin(a))) for a in np.linspace(0, 2 * np.pi, 33)])
    add(sheet(R, 50, flip=True), (0, 0, 0), None, '#17191a', .42, group=g); add(lathe(((.0075, 0), (.0075, .003), (.006, .005)), 18), (-.014, .215, .002), eul(x=-65), '#b3231c', .35, group=g); add(box(.010, .026, .010, 3e-3), (-.004, .165, -.027), eul(x=12), '#26292b', .45, group=g); add(box(.036, .007, .046, 3e-3), (0, .052, 0), None, '#17191a', .5, group=g)

# ---------- airliners
def trimwheels(x, r=.105, col='#15171a'): # the two pitch trim wheels beside the thrust levers
    for sd in (-1, 1):
        add(lathe(((r - .012, 0), (r, .002), (r, .014), (r - .012, .016)), 44, 30, 1, .012), (sd * x - .008, PY - .035, LZ), eul(y=90), col, .55); add(lathe(((r - .013, 0), (.02, .001), (0, .001)), 30), (sd * x + sd * .0075, PY - .035, LZ), eul(y=sd * 90), '#2b2f31', .5)
        for a in np.linspace(-1.3, 1.3, 9): add(box(.017, .0015, .004), (sd * x, PY - .035 + (r + .0004) * math.cos(a), LZ + (r + .0004) * math.sin(a)), eul(x=math.degrees(a)), '#e8e8e0', .6)
def table(x, y=-.545, z=-.50, w=.40, d=.20, col='#3d454b', keys=False): # the folding table before the pilot, or the keyboard of the A380
    R = eul(x=12); add(box(w, .014, d, 5e-3), (x, y, z), R, col, .5, big=True); add(box(w - .03, .003, .012, 1e-3), (x, y + .0085 - (d / 2 - .02) * .2, z + d / 2 - .02), R, '#1b1d1e', .6); add(box(.16, .05, .05, .01), (x, y - .035, z - .05), None, '#2a2e31', .6)
    if keys: s = Panel(V(x, y, z) + R @ V(-w / 2 + .01, .0085, -d / 2 + .01), X, R @ V(0, 0, 1), w * 1e3 - 20, d * 1e3 - 20, bg=col, ppm=2); K = ('1234567890-=', 'QWERTYUIOP[]', 'ASDFGHJKL;', 'ZXCVBNM,./'); [[s.button(30 + j * 27 + i * 7, 18 + i * 24, 22, 19, c, 3, '#23282b', 4) for j, c in enumerate(r)] for i, r in enumerate(K)]; s.button(w * 500 - 10, 118, 130, 19, '', 3, '#23282b'); [s.button(w * 1e3 - 42, 28 + i * 30, 26, 22, t, 3, '#3a4247', 3) for i, t in enumerate(('ENT', 'ESC', 'PGE'))]
def fcu(w=330, y=-.232, bg='#5b666d', blk='#191c1e', x=0, h=50): # autopilot panel on the glareshield, with what the pilots choose beside it
    s = bank(x, y, w, h, bg, d=34, ppm=3.2); n = 5
    for i, (k, d, t) in enumerate((('ias', 3, 'SPD'), ('hdg', 3, 'HDG'), ('ft', 5, 'ALT'), ('fpm', 5, 'V/S'))):
        cx = w * (i + .5) / 4; num(s, cx, 13, 44, 10, k, d, 'a'); s.text(cx, 5, t, 3); s.knob(cx, 34, 8, 0, 'round', h=13); s.button(cx - 26, 34, 15, 11, ('SPD', 'LOC', 'EXPED', 'APPR')[i], 2.4, blk, 2.1); s.button(cx + 26, 34, 15, 11, ('A/THR', 'AP1', 'AP2', 'V/S')[i], 2.4, '#2f8f45' if i in (0, 1) else blk, 2.1)
    for sd in (-1, 1):
        e = bank(x + sd * (w / 2e3 + .068), y, 126, h, bg, d=34, ppm=3.2); num(e, 24, 12, 32, 9, 'mb', 4, 'a') if 0 else num(e, 24, 12, 32, 9, 'hhmm', 4, 'a'); e.knob(24, 34, 8, 20, 'round', h=12); e.text(24, 4.5, 'QNH', 2.6); e.knob(66, 34, 7.5, -40, 'bar'); e.knob(98, 34, 7.5, 30, 'bar'); e.text(66, 23, 'MODE', 2.2); e.text(98, 23, 'RANGE', 2.2); [e.button(54 + i * 14, 11, 12, 9, t, 2, blk, 1.9) for i, t in enumerate(('CSTR', 'WPT', 'VOR', 'NDB', 'ARPT'))]
    for sd in (-1, 1): e = bank(x + sd * (w / 2e3 + .180), y - .002, 92, h - 6, bg, d=30, ppm=2.6); lit(e, 24, 15, 36, 18, 'MASTER\nWARN', 'fire', 'r'); lit(e, 24, 34, 36, 16, 'MASTER\nCAUT', 'master', 'a'); e.button(66, 15, 34, 16, 'AUTO\nLAND', 2.4, blk, 2.3); e.button(66, 34, 34, 14, 'CHRONO', 2.4, blk, 2.3)
def mcdu(s, x, y, w=136, h=216, col='#5b666d'): # the keyboard with the small screen for the route
    s.plate(x, y, w, h, 7, '#2a2f32', rc=5, screws=4, inset=5); s.p.rect(x + 22, y + 9, w - 44, 76, '#050606', EDGE); s.screen(x + 23, y + 10, w - 46, 74, 'mcdu', .5, False); [(s.button(x + 11, y + 20 + i * 11, 11, 7, None, 2, '#8d969a'), s.button(x + w - 11, y + 20 + i * 11, 11, 7, None, 2, '#8d969a')) for i in range(6)]
    T = 'DIR PROG PERF INIT DATA F-PLN RAD FUEL SEC ATC MENU AIR'.split(); [s.button(x + 15 + i % 6 * (w - 30) / 5, y + 95 + i // 6 * 11, 18, 8.5, t, 2, '#1b1e20', 2.1) for i, t in enumerate(T)]
    [s.button(x + 15 + i % 3 * 14, y + 124 + i // 3 * 16, 10, 10, t, 2.2, '#1b1e20', 4) for i, t in enumerate('123456789.0-')]; [s.button(x + 60 + i % 5 * 14.5, y + 122 + i // 5 * 14.5, 11, 11, t, 2.2, '#1b1e20', 4) for i, t in enumerate('ABCDEFGHIJKLMNOPQRSTUVWXYZ/_CV')]; s.back()
def engineer(sd, x=1.08, z0=.36, z1=1.50, top=.34, h=800, bg='#565c5c', blk='#1c1f20', n=4, ru=False, lean=.10, desk='#4a4e4e', ppm=1.15): # the flight engineer's wall: gauges in rows with switches below them
    xt, xb = SIDE; yb = top - h * 1e-3; x1, x0 = float(np.interp(top, (xb[1], xt[1]), (xb[0], xt[0]))) - .034, xb[0] * .965 - .045; lean = (x0 - x1) / (top - yb); x = (x0 + x1) / 2; w = (z1 - z0) * 1e3; o = V(sd * x1, top, z0 if sd > 0 else z1); s = Panel(o, V(0, 0, sd), unit(V(sd * lean, -1, 0)), w, h, bg=bg, ppm=ppm).base(5)
    G = [('rpm0', 'ОБОР' if ru else 'N2', 0, 110, 10, 20, 1), ('egt', 'ТЕМП' if ru else 'EGT', 0, 1000, 100, 200, 100), ('ffk', 'РАСХ' if ru else 'FUEL', 0, 50, 5, 10, 1), ('oil', 'МАСЛО' if ru else 'OIL', 0, 100, 10, 20, 1), ('volts', 'ВОЛЬТ' if ru else 'VOLTS', 0, 40, 5, 10, 1), ('cabin', 'КАБИНА' if ru else 'CABIN', 0, 50, 5, 10, 1), ('hydA', 'ГИДРО' if ru else 'HYD', 0, 4, .5, 1, 1), ('fuelk', 'БАК' if ru else 'TANK', 0, 20, 2, 5, 1)]
    c = int((w - 30) // 62); yy = 40
    for r in range(4):
        [dial(s, 46 + i * (w - 92) / (c - 1), yy, 23, g[0], g[1], '', g[2], g[3], g[4], g[5], div=g[6], mm=.24, rim=1.6) for i in range(c) for g in (G[(i // (c // 2) + r * 2) % 8],)]; yy += 58
        r % 2 == 1 and (rows(s, 8, yy - 24, w - 16, [(74, [(1, q, ['t:%d' % (j + 1) for j in range(n)], n) for q in ((('ТОПЛИВО', 'ГЕНЕРАТОРЫ', 'ГИДРО') if r == 1 else ('НАДДУВ', 'МАСЛО', 'ПРОТИВООБЛ')) if ru else (('FUEL PUMPS', 'GENERATORS', 'HYDRAULICS') if r == 1 else ('AIR BLEED', 'OIL COOLING', 'ANTI ICE')))])], blk)); yy += 78 if r % 2 else 0
    for i in range(n): s.round_button(60 + i * 34, yy + 10, 9, None, 6, '#a3261c')
    rows(s, 220, yy - 18, w - 232, [(h - yy, [(1, 'ЗАПУСК' if ru else 'ENGINE START', ['g:%d' % (j + 1) for j in range(n)], n), (1, 'ПОЖАР' if ru else 'FIRE TEST', ['r:A', 'r:B', 'k:SEL' if not ru else 'k:КОНТР'], 3)])], blk)
    add(box(.26, .025, z1 - z0, 6e-3), (sd * (x - .17), top - h * 1e-3 - .02, (z0 + z1) / 2), None, desk, .6, big=True); add(box(.20, .004, .28, 1e-3), (sd * (x - .17), top - h * 1e-3 - .004, (z0 + z1) / 2 + .1), None, '#dcd8c8', .9)
