# What cockpits have in common: the tub, hood, windscreen frames, seats, sticks, throttles, consoles full of sub-panels, and instruments by name.
import math, zlib, numpy as np
import kit, f16am as F
from kit import *
from f16am import tk, CLOCK, ASI, VVI, hole, BALLS, CARDS, HOLES, META, EDGE
X = V(1, 0, 0); K0 = (18, 18, 18); YEL = (226, 178, 40)
CFG = {}                                          # where the hands go and how the glass stands: read by js/pit.js
_asi, _alt, rnd = F.faces()
def finish(): r = F.finish(); r['cfg'] = CFG; r['caution'] = CAUTION; return r
CAUTION = {}
pictures = F.pictures

class Front:                                      # the plane of the instrument panel: millimetres from its middle and down from its top
    def __init__(s, y=-.243, z=-.735, tilt=.30, x=0): s.o = V(x, y, z); s.dn = V(0, -math.cos(tilt), math.sin(tilt)); s.n = np.cross(X, -s.dn); s.R = np.stack([X, -s.dn, s.n], 1)
    def at(s, x, y, z=0): return s.o + X * x * 1e-3 + s.dn * y * 1e-3 + s.n * z * 1e-3
    def panel(s, x, y, w, h, z=0, **k): return Panel(s.at(x, y, z), X, s.dn, w, h, **k)
    def cut(s, pts, z=0, d=3, bg='#1b1d1e', r=1, **k): # a plate of any outline, points in panel millimetres, anticlockwise as seen from the seat
        x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts); y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts); q = s.panel(x0, y0, x1 - x0, y1 - y0, z, bg=bg, **k); P = tuple(((x - x0) * 1e-3, -(y - y0) * 1e-3) for x, y in pts)
        a = sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))); q.put(prism(P if a > 0 else P[::-1], d * 1e-3, r * 1e-3), 0, 0, -d, col=1., rough=.6, big=True, uv=q.uv); return q

# ---------- instruments
def ball(s, x, y, r, id='adi', rim=3.2, bank=True, wings='#e8a81c', depth=None):
    s.gauge(x, y, r, lambda *a: None, rim=rim, high=4); hole(s, x, y, r); R = r * 1.07; BALLS.append(dict(at=s.at(x, y, -(depth or r * .39)), R=s.R, r=R * 1e-3, id=id)); q = r / 36
    if bank:
        NEEDLES.append(dict(at=s.at(x, y, 2), R=s.R, r=.030 * q, w=2.6e-3 * q, tail=-.0245 * q, id='bank', col='#f2f2ea'))
        for d in (-60, -30, -20, -10, 0, 10, 20, 30, 60): a = polar(x, y, 33.6 * q, 180 + d); s.put(box(1.1e-3 if d % 30 else 1.8e-3, 3e-3 if d % 30 else 4.4e-3, .3e-3), *a, 1.6, 180 + d, col='#f2f2ea')
    for a in ((-22, 0, 13, 1.3), (22, 0, 13, 1.3), (0, 0, 2.6, 2.6), (-15.5, -2, 1.3, 4), (15.5, -2, 1.3, 4)): s.put(box(a[2] * 1e-3 * q, a[3] * 1e-3 * max(q, .7), .5e-3), x + a[0] * q, y - a[1] * q, 2.6, col=wings, rough=.5)
def hsi(s, x, y, r, crs=True, rim=3):
    s.gauge(x, y, r, lambda *a: None, rim=rim, high=4); q = r / 36; CARDS.append(dict(at=s.at(x, y, .5), R=s.R, r=.0335 * q, id='hsi')); crs and NEEDLES.append(dict(at=s.at(x, y, 1.4), R=s.R, r=.029 * q, w=2.4e-3 * q, tail=.029 * q, id='crs', col='#f2f2ea'))
    for a in ((1, 12, 0), (11, 1.1, 1), (5, 1, 5)): s.put(box(a[0] * 1e-3 * q, a[1] * 1e-3 * q, .4e-3), x, y + a[2] * q, 2.4, col='#e8a81c')
    s.p.poly([(x - 2, y - r), (x + 2, y - r), (x, y - r + 4)], WHITE)
def num(s, x, y, w, h, key, digits, col='w', dec=0): # a counter or lit digits: N:value:digits:colour:decimals
    s.p.rect(x - w / 2 - .6, y - h / 2 - .6, w + 1.2, h + 1.2, '#050505', EDGE); s.screen(x - w / 2, y - h / 2, w, h, 'N:%s:%d:%s:%d' % (key, digits, col, dec), .3, False)
def dial(s, x, y, r, id, lab, sub, v0, v1, step, big, a0=-150, a1=150, div=1, nums=None, mm=.16, red=None, green=None, col='#f2f2ea', rim=1.8, bg='#0d0e0e', **k):
    s.gauge(x, y, r, rnd(lab, sub, v0, v1, step, big, a0, a1, div, nums, mm, red, green), [dict(id=id, col=col, **k)], rim, 3, bg=bg)
def airspeed(s, x, y, r): s.gauge(x, y, r, _asi, [dict(id='ias', r=r * .82, w=r * .065)], 2.2, 3.6)
def altimeter(s, x, y, r):
    s.gauge(x, y, r, _alt, [dict(id='alt', r=r * .9, w=r * .06)], 2.2, 3.6); q = r / 40; s.screen(x - 27.5 * q, y - 5.5 * q, 37 * q, 11 * q, 'drum', .4, False); s.p.rect(x, y + 13 * q, 27 * q, 9 * q, '#050505', EDGE); s.screen(x + q, y + 14 * q, 25 * q, 7 * q, 'baro', .4, False)
def climb(s, x, y, r):
    def f(p, x, y, r):
        for v in (-6, -5, -4, -3, -2, -1.5, -1, -.5, 0, .5, 1, 1.5, 2, 3, 4, 5, 6): a = VVI(v); p.line([polar(x, y, r * .95, a), polar(x, y, r * (.8 if v == int(v) else .86), a)], .45); v == int(v) and abs(v) in (0, 1, 2, 4, 6) and p.text(*polar(x, y, r * .64, a), str(abs(int(v))), r * .17)
        p.text(x + r * .25, y - r * .16, 'CLIMB', r * .11); p.text(x + r * .25, y + r * .14, '1000 FPM', r * .08)
    s.gauge(x, y, r, f, [dict(id='vvi', r=r * .8, w=r * .06, map=[list(range(-6, 7)), [VVI(v) for v in range(-6, 7)]])], 1.8, 3)
def clock(s, x, y, r): s.gauge(x, y, r, CLOCK, [dict(id='hour', r=r * .55, w=r * .1), dict(id='minute', r=r * .84, w=r * .075, up=1), dict(id='second', r=r * .86, w=.6, up=2, col='#d8a01c')], 1.6, 3)
def compass(s, x, y, r=24, case=True):
    if case: s.put(slab((r * 2 + 14) * 1e-3, (r * 2 + 14) * 1e-3, .012, .006, .003), x, y, 0, col='#1b1d1e', rough=.55); s.t += 12
    s.gauge(x, y, r, lambda *a: None, rim=2.4, high=2.4); hole(s, x, y, r); BALLS.append(dict(at=s.at(x, y, -r * .71), R=s.R, r=r * .98e-3, id='compass')); s.put(box(.7e-3, r * 1.25e-3, .5e-3), x, y, 1.4, col='#f0f0e8')
    if case: s.t -= 12
def tape(s, x, y, w, h, key, v0, v1, step, lab, flip=False, col='#7fd6e8'): # a vertical scale with a moving bar
    s.p.rect(x, y, w, h, '#0b0c0c', EDGE); n = round((v1 - v0) / step); ty = lambda v: y + h - 3 - (h - 6) * (v - v0) / (v1 - v0)
    for i in range(n + 1): v = v0 + i * step; s.line([(x + w * .55, ty(v)), (x + w * .72, ty(v))], .35); i % 2 == 0 and s.text(x + w * .28, ty(v), '%g' % v, 2)
    s.screen(x + w * .76, y + 3, w * .16, h - 6, 'B:%s:%g:%g' % (key, v0, v1), .3, False); s.text(x + w / 2, y - 3, lab, 2)
def lit(s, x, y, w, h, t, logic='', col='a', d=2.4): s.put(slab(w * 1e-3, h * 1e-3, d * 1e-3, .8e-3, .5e-3, 3), x, y, col='#141516', rough=.35); s.screen(x - w / 2 + .5, y - h / 2 + .5, w - 1, h - 1, 'L:%s|%s|%s' % (t, logic, col), d + .05, False)
def mfd(s, x, y, w, h, name, b=20, n=5, sides='tblr', key='#8d9aa2', col='#232628', ks=8.6, d=6.5, rc=5, rock=False, big=True, keyw=None):
    """a display of w x h millimetres with a bezel b wide and n keys on each side named in sides; x, y the middle"""
    W, H = w + 2 * b, h + 2 * b; s.p.rect(x - W / 2, y - H / 2, W, H, col, None, 0, 1); s.put(frame(W * 1e-3, H * 1e-3, w * 1e-3, h * 1e-3, d * 1e-3, rc * 1e-3, 1.1e-3, 3e-3), x, y, -.2, col=1., rough=.55, big=big, uv=s.uv); s.p.rect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2, '#050606'); t = s.t; s.t += d - .2; m = min(b * .5, 11)
    for sd in sides:
        L = w if sd in 'tb' else h; k = keyw or ks
        for i in range(n):
            e = (i - (n - 1) / 2) * L / (n + .35); q = (x + e, y - h / 2 - b + m) if sd == 't' else (x + e, y + h / 2 + b - m) if sd == 'b' else (x - w / 2 - b + m, y + e) if sd == 'l' else (x + w / 2 + b - m, y + e); a, c = (k, ks) if sd in 'tb' else (ks, k)
            s.p.rect(q[0] - a / 2 - 1.4, q[1] - c / 2 - 1.4, a + 2.8, c + 2.8, '#131415'); s.button(*q, a, c, None, 2.4, key, r=.9)
    if rock:
        for q, lab in (((-1, -1), 'BRT'), ((1, -1), 'CON'), ((1, 1), 'SYM'), ((-1, 1), 'GAIN')): s.knob(x + q[0] * (W / 2 - 8), y + q[1] * (H / 2 - 8), 4.6, 30, 'black' if rock == 'b' else 'round', h=7)
    else:
        for q in ((-1, -1), (1, -1), (1, 1), (-1, 1)): s.screw(x + q[0] * (W / 2 - 5), y + q[1] * (H / 2 - 5), 2)
    s.t = t; s.screen(x - w / 2, y - h / 2, w, h, name, .6)

# ---------- a sub-panel laid out from a list. An item is 'kind:label/above/below': t toggle, T locked toggle, g guarded, k pointer knob, o round knob, b key, r round button, l light, L lamp (L:text|logic|colour), n counter (n:value:digits), - nothing
def sub(s, x, y, w, h, title, items, cols=None, bg='#1f2122', screws=4, size=1., tcol=WHITE, key='#3a3d3f'):
    s.plate(x, y, w, h, 2.2, bg, screws=screws); top = 9 if title else 3; title and s.text(x + w / 2, y + 5.5, title, 2.3, tcol); n = len(items); cols = cols or max(1, min(n, round(w / 27))); rows = math.ceil(n / cols) if n else 1; cw, ch = (w - 8) / cols, (h - top - 3) / max(rows, 1); sd = zlib.crc32((title or '').encode()); q = min(1.1, cw / 24, ch / 26) * size
    for i, it in enumerate(items):
        cx, cy = x + 4 + cw * (i % cols + .5), y + top + ch * (i // cols + .5); kd, _, rest = it.partition(':'); L = (rest.split('/') + ['', '', ''])[:3]; rnd_ = (sd >> (i % 24)) % 7
        if kd == '-': continue
        if kd in 'tTg':
            L[0] and s.text(cx, cy - ch * .5 + 2.6, L[0], 1.9); L[1] and s.text(cx, cy - ch * .5 + 6.2, L[1], 1.7); L[2] and s.text(cx, cy + ch * .5 - 2, L[2], 1.7); cy += 1.5
            s.guard(cx, cy, 10 * q, 18 * q) if kd == 'g' else s.toggle(cx, cy, (1, 1, -1, 0, 1, -1, 1)[rnd_], max(.7, .95 * q), kd == 'T')
        elif kd in 'ko':
            L[0] and s.text(cx, cy - ch * .5 + 2.4, L[0], 1.9); R = max(4.5, 7.4 * q); cy += 1.5; L[1] and s.text(cx - R - 2, cy - R * .9, L[1], 1.6); L[2] and s.text(cx + R + 2, cy - R * .9, L[2], 1.6); s.p.arc(cx, cy, R + 2.4, -130, 130, .3)
            s.knob(cx, cy, R, (rnd_ - 3) * 38, 'bar' if kd == 'k' else 'round')
        elif kd == 'b': s.button(cx, cy, min(cw - 3, 20 * max(q, .8)), min(ch - 3, 14), rest, 2.4, key, 1.9, K0 if key[1] in '9abcdef' else WHITE)
        elif kd == 'r': L[0] and s.text(cx, cy - 8, L[0], 1.8); s.round_button(cx, cy + 1, 4.6 * max(q, .8), None, 3, '#3b3f41')
        elif kd == 'l': s.light(cx, cy + 1, 2.4, ('#1f5a2c', '#6a4a10', '#5a1712')[rnd_ % 3]); s.text(cx, cy - 6.5, L[0], 1.7)
        elif kd == 'L': a = rest.split('|'); lit(s, cx, cy, min(cw - 2, 26), min(ch - 2, 13), *a)
        elif kd == 'n': a = rest.split(':'); num(s, cx, cy, min(cw - 4, int(a[1]) * 6 + 4), min(9, ch - 4), a[0], int(a[1]), *a[2:3]); len(a) > 3 and s.text(cx, cy - 8, a[3], 1.8)
    s.back(); return s
def cons(x, w, z0, z1, y=-.588, bg='#17191a', roll=0): s = Panel((x, y, z0), unit(V(1, roll, 0)), V(0, 0, 1), w, (z1 - z0) * 1e3, bg=bg, ppm=2.5); s.base(3); return s
def stack(s, x, w, y, h, subs, bg='#1f2122', gap=2): # sub-panels below one another: (title, weight, items[, cols])
    tot = sum(q[1] for q in subs); H = h - gap * (len(subs) - 1)
    for q in subs: sh = H * q[1] / tot; sub(s, x, y, w, sh, q[0], q[2], q[3] if len(q) > 3 else None, q[4] if len(q) > 4 else bg); y += sh + gap

# ---------- the tub
def tub(line=None, col='#17191a', floor='#141516', rail='#232627', inner='#3c4145', dx=0, top=-.372, front=-1.14, pipes=True, hooks=True, deck=True, hose=True, arch='rear', cw=.196, ycon=-.588, zcon=-.447, pedals=True, tun=.234, tunnel='#2b2e30', placard=None):
    add(box(1.0 + 2 * dx, .02, 1.9), (0, -1.06, -.25), col=floor, rough=.9, big=True); W = .440 + dx
    px = lambda z: 1 if z > -.62 else 1 - .17 * ((-.62 - z) / .5) ** 1.5; lo = lambda z: .05 * max(0, (-.72 - z) / .4) ** 1.6
    if line: # the wall in front, behind the hood: it follows the edge of the hood, then meets the rails at their front end
        r0 = (.418 + dx) * .83; rt = top + .372 - .052; P = [(0, line[0][1] - .055)] + [(x * .97 + .004, y - .055 - .03 * (x - .098) / .28) for x, y in line if x * .97 < r0 - .05 and y > rt - .28] + [(x * r0 / .347, rt + .052 + y) for x, y in ((.335, -.374), (.380, -.392), (.415, -.408), (.432, -.425))] + [(W + .012, rt - .42)]; both(sheet([[(x, y, front) for y in (q, -1.06)] for x, q in P]), (0, 0, 0), col=floor, rough=.9, big=True)
    zs = [front, -1.0, -.86, -.74, -.62, -.4, 0, .3, .66]; both(sheet([[(W, -1.07, z), (W - .012, -.60, z), (W - .004, -.54, z), (W * px(z), -.46 - lo(z), z), ((W - .006) * px(z), top - .028 - lo(z), z), ((W - .016) * px(z), top - lo(z), z)] for z in zs], 60, flip=True), (0, 0, 0), col=col, rough=.8, big=True)
    both(box(.006, .012, 1.66, 2e-3), (W - .009, -.452, -.24), col='#26292b', rough=.6, big=True)
    for z in (-.52, -.30, -.02, .24): both(box(.007, .17, .022, 2e-3), (W - .0055, -.475, z), eul(z=-1), col=rail, rough=.65)
    if pipes:
        for k, c in ((0, '#0f1011'), (.011, '#16181a'), (.020, '#0f1011')): both(tube([((W - .010) * px(z) - .002 * (z < -.62), -.415 - k - lo(z), z) for z in (-.95, -.86, -.74, -.62, -.5, 0, .55)], .0042, 8, 1), (0, 0, 0), col=c, rough=.7)
        for z in np.arange(-.9, .5, .17): both(box(.010, .036, .010, 1e-3), ((W - .010) * px(z), -.425 - lo(z), z), col='#5d6265', rough=.4, metal=.6)
    xi = W - .204 if cw == .196 else W - .008 - cw; both(sheet([[(xi, ycon - .002, z), (xi - .004, ycon - .13, z), (xi - .004, -1.05, z)] for z in (zcon - .008, 0, .6)]), (0, 0, 0), col=inner, rough=.6, big=True)
    if tun: both(sheet([[(tun, y, z) for z in (z1, -.9, -1.12)] for y, z1 in ((S1[0][1] + .003, S1[0][2]), (S1[0][1] * .45 + ycon * .55, S1[0][2] * .45 + zcon * .55) if S1 is not F.S1 else (-.49, -.600), (ycon, zcon), (-1.05, zcon))]), (0, 0, 0), col=tunnel, rough=.7, big=True)
    if pedals: both(box(.098, .135, .016, 4e-3), (.166, -.90, -.93), eul(x=-28), col='#3a3e41', rough=.5, metal=.4); [both(box(.098, .004, .005, 1e-3), (.166, -.85 - i * .022, -.915 + i * -.0115), eul(x=-28), col='#15171a', rough=.8) for i in range(5)]; both(tube([(.166, -.84, -.96), (.166, -.70, -1.05)], .010, 10, 1), (0, 0, 0), col='#777c80', rough=.4, metal=.6)
    dy = top + .372; prof = [(.418, -.392), (.416, -.372), (.419, -.362), (.430, -.358), (.446, -.3575), (.450, -.350), (.462, -.349), (.474, -.353), (.492, -.366), (.520, -.400), (.535, -.47)]
    both(sheet([[((x + dx) * px(z), y + dy - lo(z), z) for x, y in prof] for z in np.linspace(-1.12, .78, 24)], 30, flip=True), (0, 0, 0), col=rail, rough=.55, big=True)
    both(tube([((.4475 + dx) * px(z), dy - .354 - lo(z), z) for z in np.linspace(-1.1, .74, 20)], .0045, 8, 1), (0, 0, 0), col='#0c0d0d', rough=.85)
    for z in np.linspace(-.6, .6, 13): both(lathe(((.0035, 0), (.0035, .0008), (.0025, .0014)), 10), (.482 + dx, dy - .3585, z), rot((0, 0, 1), (1, -.72, 0)), col='#63686b', rough=.4, metal=.7)
    if hooks:
        for z in (-.50, -.06, .36): both(box(.018, .016, .05, 4e-3), (.428 + dx, dy - .384, z), col='#7f8588', rough=.4, metal=.6); both(tube([(.428 + dx, dy - .384, z), (.416 + dx, dy - .398, z), (.414 + dx, dy - .414, z + .006)], .0045, 8), (0, 0, 0), col='#8b9094', rough=.35, metal=.7)
    if arch: bow(.47, .455 + dx, .60, dy - .355, rail, lean=.10); both(tube([(.40, -.32, .46), (.27, .0, .60), (.10, .17, .62)], .016, 12), (0, 0, 0), col=rail, rough=.55, big=True)
    if deck: add(box(.94 + 2 * dx, .03, .42, 6e-3), (0, -.36, .80), col='#1e2021', rough=.8, big=True); add(box(.94 + 2 * dx, .75, .03), (0, -.72, .66), col='#2a2d2f', rough=.8, big=True); add(box(.44, .12, .26, .03), (0, -.30, .86), col='#1b1d1e', rough=.75, big=True)
    if hose: h = [(.25, -.60, .22), (.24, -.55, .12), (.20, -.50, .05), (.13, -.46, .03), (.07, -.40, .055)]; ribbed(h)
    for sd, (t, bg) in zip((-1, 1), placard or ()): L = t.split('\n'); s = Panel((sd * (W - .0105), -.49, .24 * -sd - (.0 if sd < 0 else .12)), V(0, 0, sd), V(-sd * .02, -1, 0), 74, 12 + 7.5 * len(L), bg=bg); s.p.rect(1, 1, 72, s.h - 2, None, WHITE, .45); [s.text(37, 9.5 + 7.5 * i, q, 3.4) for i, q in enumerate(L)]; s.put(slab(.074, s.h * 1e-3, .0012, .002), 37, s.h / 2, col=1., rough=.5, uv=s.uv)
def ribbed(path, r=.0155, col='#56634f', dark='#4f5b4a'):
    add(tube(path, r, 12, 8), col=dark, rough=.85); P = np.array(path); c = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    for i in range(1, len(c) - 2):
        for t in np.arange(7) / 7: a, b, e, f = c[i - 1:i + 3]; pos = .5 * ((2 * b) + (e - a) * t + (2 * a - 5 * b + 4 * e - f) * t * t + (3 * b - a - 3 * e + f) * t ** 3); d = unit(.5 * ((e - a) + 2 * (2 * a - 5 * b + 4 * e - f) * t + 3 * (3 * b - a - 3 * e + f) * t * t)); add(lathe(((r, -.0016), (r * 1.15, 0), (r, .0016)), 14, cap=False), pos, rot(np.cross(d, (0, 1, .1)), np.cross(d, np.cross(d, (0, 1, .1)))), col, .85)
def bow(z, half, high, y0=-.355, col='#1a1c1d', lean=0, deep=.046, thick=.075, bolts=True, pw=1.): # a frame of the canopy from rail to rail, seen from behind
    A = np.linspace(0, math.pi, 41); arch = [(half * math.copysign(abs(math.cos(a)) ** pw, math.cos(a)), y0 + high * math.sin(a) ** pw, z + lean * math.sin(a)) for a in A]; t = thick; d0 = -deep / 2; d1 = deep / 2; f = z > 0
    rows = [[(x * k, y0 + (y - y0) * k, q + d) for k, d in ((1, d0), (1 - t * .8, d0), (1 - t, d0 + .008), (1 - t, d1 - .008), (1 - t * .8, d1), (1, d1))] for x, y, q in arch]; add(sheet(rows, 35), col=col, rough=.6, big=True)
    if bolts:
        for i in range(3, 40, 3): x, y, q = arch[i]; add(lathe(((.004, 0), (.004, .001), (.003, .0018)), 10), (x * (1 - t * .45), y0 + (y - y0) * (1 - t * .45), q + (d0 - .0003 if f else d1 + .0003)), eul(y=180 if f else 0), '#63686b', .4, .7)
    return arch
def post(a, b, r=.014, col='#1a1c1d', flat=1.6): both(tube([a, (V(*a) + V(*b)) / 2, b], r, 12, 1, flat), (0, 0, 0), col=col, rough=.55, big=True)
def mirror(x, y, z, a, w=.10, h=.042, col='#151617'): R = eul(x=8, z=a); add(box(w, h, .018, 6e-3), (x, y, z), R, col, .5); add(box(w * .86, h * .76, .002, 1e-3), V(x, y, z) + R @ V(0, 0, .0095), R, '#aebac4', .04, 1)

# ---------- the hood over the panel. line: one half from the middle outwards (x, y); lip(y) gives how far aft its edge stands
def hood(line, z=-.648, rake=.20, back=-1.16, band=.027, col='#2b2e30', edge=None, mid=True, drop=.06, rough=.88, y_end=None):
    O = line; lip = lambda y: z + (O[0][1] - y) * rake; n = len(O); nor = []
    for i in range(n): a = V(*O[max(0, i - 1)], 0); b = V(*O[min(n - 1, i + 1)], 0); t = unit(b - a); nor.append((t[1], -t[0]))
    w = O[-1][0]; x0 = O[0][0]; rows, er = [], []
    for (x, y), (nx, ny) in zip(O, nor):
        q = lip(y); f = lambda d, zz: (x + nx * d, y + ny * d, zz); k = (x - x0) / max(.05, max(p[0] for p in O) - x0)
        rows.append([(x * .97, y - drop - .03 * k, back), (x * 1.005, y - drop / 2 * (1 - k * .5), back + .16), (x * 1.01, y - .008, back + .30), f(0, q - .03), f(0, q - .005), f(.0025, q - .0008), f(.005, q), f(band, q + .001), f(band + .0025, q - .001), f(band + .004, q - .006), f(band + .004, q - .05), f(band + .003, q - .085)]); er.append([f(-.0004, q - .018), f(-.0004, q - .004), f(.002, q + .0006), f(.006, q + .0008)])
    both(sheet(rows, 32), (0, 0, 0), col=col, rough=rough, big=True); edge and both(sheet(er, 50), (0, 0, 0), col=edge, rough=.95)
    if mid and x0 > .001: add(sheet([[(x, y, q) for x in (-x0, -x0 / 2, x0 / 2, x0)] for y, q in ((O[0][1] + .002, z + .003), (O[0][1] + .006, z - .008), (O[0][1] + .006, z - .03), (O[0][1] + .002, back + .26), (O[0][1] - drop, back))], 40, flip=False), col='#1c1e1f', rough=.85, big=True)
    return lip
def hud(w=.0885, H=.296, a=.52, y=-.212, z=-.672, post_h=.262, col='#1b1d1e', double=True, arch=.034, lens=True, square=False, tr=.0026):
    R = eul(x=math.degrees(a)); B = V(0, y, z); at = lambda x, y, q=0: B + R @ V(x, y, q); pw = .2 if square else .55
    for sd in (-1, 1):
        add(box(.0055, post_h, .016, 1.5e-3), at(sd * (w + .003), post_h / 2, -.006), R, col, .55); add(prism(((0, 0), (.075, 0), (.018, .12), (0, .16)), .0045, .8e-3), at(sd * (w + .003) - .00225, 0, -.012), R @ np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float), col, .6)
        for q in (.05, .11, .17, .225): add(lathe(((.0022, 0), (.0022, .001)), 10), at(sd * (w + .0058), q, -.004), R @ eul(y=sd * 90), '#6a6e70', .4, .7)
    cap = [((w + .003) * math.sin(q), post_h + arch * max(0, math.cos(q)) ** pw) for q in np.linspace(-1.5, 1.5, 25)]; pts = [(-w - .003, post_h)] + cap + [(w + .003, post_h)]; add(tube([at(*q, -.003) for q in pts], tr, 8, 1), col='#4a4e51', rough=.45, metal=.3)
    out = [(-w, 0)] + [(q[0] * w / (w + .003), q[1]) for q in cap] + [(w, 0)]; META['hud'] = [list(at(q, r)) for q, r in ((-w, 0), (w, 0), (w, H), (-w, H))]; META['glass'] = [[list(at(*q)) for q in out]] + ([[list(at(q, r * .62, -.05)) for q, r in out]] if double else [])
    add(box(w * 1.95, .02, .17, 4e-3), (0, y - .004, z - .093), col='#161718', rough=.6)
    if lens: add(lathe(((.064, 0), (.064, .008), (.058, .010), (.055, .004), (.03, .0065), (0, .008)), 40), (0, y + .005, z - .083), eul(x=-90), '#08140e', .08, .2)

# ---------- seats
def seat(kind='aces'):
    if kind == 'aces': F.seat(); return
    G, CU, BK = {'mb': ('#5d646a', '#20231f', '#151617'), 'us16': ('#2a2d30', '#1b1d1e', '#121314'), 'gru7': ('#767d80', '#3b4434', '#1a1b1c'), 'sr': ('#6d7376', '#3e4438', '#1a1b1c'), 'k36': ('#56696a', '#2b2f2c', '#17191a')}[kind]; R = eul(x=16)
    both(box(.016, .24, .50, 5e-3), (.222, -.735, -.01), col=G, rough=.5, metal=.25, big=True); add(blob((.40, .44, .085), .03, 3, .012), (0, -.79, .03), eul(x=-90), CU, 1, big=True); add(box(.42, .10, .47, .01), (0, -.90, .03), col=G, rough=.5, metal=.2); both(blob((.155, .10, .07), .025, 2, .008), (.118, -.77, -.215), eul(x=-62), col=CU, rough=1)
    add(blob((.40, .62, .09), .028, 3, .014), (0, -.44, .365), R, CU, .95, big=True); add(box(.46, .78, .05, .012), (0, -.40, .425), R, G, .5, .2, big=True); both(box(.05, .80, .11, .01), (.235, -.36, .47), R, col=G, rough=.5, metal=.25, big=True)
    add(box(.34, .26, .13, .03), (0, .10, .53), R, BK if kind != 'gru7' else '#8a8f86', .6, .1, big=True); add(blob((.26, .20, .05), .02, 3, .008), (0, .07, .455), R, '#1c1e1f' if kind != 'k36' else '#4a3a2a', .9)
    if kind == 'k36': both(box(.07, .20, .16, .02), (.17, .09, .47), R, col=G, rough=.5, metal=.2)
    for sd in (-1, 1): add(sheet([[(sd * (.205 - t * .12), -.735 + .05 * math.sin(t * 3), .06 - t * .06 + w) for w in (-.022, .022)] for t in np.linspace(0, 1, 8)], 60, .002, flip=sd < 0), col='#6b7268', rough=.95)
    if kind == 'k36': both(tube([(.035, -.765, -.205), (.050, -.68, -.235), (.040, -.645, -.246), (.022, -.645, -.246), (.014, -.68, -.235), (.024, -.765, -.205)], .0075, 10, 6), (0, 0, 0), col='#b3231c', rough=.42)
    else: # a loop wound in black and yellow
        L = np.array([(.0 + .045 * math.sin(a), -.70 - .058 * math.cos(a), -.235 + .012 * math.cos(a)) for a in np.linspace(.35, 2 * math.pi - .35, 29)]); [add(tube(L[i * 2:i * 2 + 3], .0078, 10, 1), col='#d9a51c' if i % 2 else '#141414', rough=.5) for i in range(14)]; add(box(.06, .03, .04, 6e-3), (0, -.765, -.215), col='#d9a51c', rough=.5)
def cushion_sides(): both(blob((.08, .05, .22), .015, 1), (.36, -.56, .12), eul(), col='#1a1b1c', rough=.9)

# ---------- sticks: the frame of the part that moves; the hand closes round the grip at gy
def stick(kind='side', at=(.325, -.580, -.285), gy=.115, k=None, boot='#1b1c1d'):
    if kind == 'side': F.stick(); META['stick'] = list(at); CFG['stick'] = dict(k=k or .06, out=.35); return
    g = 'stick'; c = V(0, gy - .115, 0); n = 36; BK = '#131415'; META['stick'] = list(at); META['gy'] = gy; CFG['stick'] = dict(k=k or .12, out=.8)
    # boot and column
    add(lathe([(.070 - .034 * t + .004 * math.cos(t * 40), gy * .30 * t) for t in np.linspace(0, 1, 16)] + [(.020, gy * .32)], 28), (0, 0, 0), eul(x=-90), boot, .95, group=g); col = {'b8': '#8b9094', 'ru': '#3a4a4c', 'fw': '#55595c'}.get(kind, '#8b9094')
    add(tube([(0, gy * .25, 0), (0, gy * .55, -.006), (0, gy - .075, 0)], [.020, .0165, .0175], 18, 6), col=col, rough=.45, metal=.35, group=g); add(lathe(((.0225, 0), (.0235, .002), (.0235, .020), (.0215, .024)), 24, 30, 1, .05), (0, gy - .092, 0), eul(x=-90), '#6d7174', .35, .6, group=g)
    lean = {'b8': .012, 'ru': .016, 'fw': .01}.get(kind, .01); rows = []
    for h, rx, rz, dz in ((-.072, .0195, .0215, 0), (-.045, .0182, .0205, 0), (-.015, .0178, .0198, 0), (.015, .0178, .0198, 0), (.040, .0184, .0210, -.001), (.056, .0205, .0235, -.003), (.070, .0245, .0262, -.005), (.086, .0262, .0270, -.007), (.097, .0240, .0245, -.007), (.102, .0185, .0185, -.007), (.1028, 0, 0, -.007)):
        rows.append([(rx * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) + lean * max(0, h) * 3, gy + h, dz + rz * math.copysign(abs(math.sin(a)) ** .8, math.sin(a))) for a in np.linspace(0, 2 * np.pi, n + 1)])
    add(sheet(rows, 50, flip=True), col=BK, rough=.45, group=g); R = eul(x=-50); q = lambda x, y, z=0: V(.004, gy + .096, .004) + R @ V(x, y, z)
    add(lathe(((.0095, 0), (.0095, .003), (.008, .004), (.0095, .010), (.007, .0125)), 24, 30, 1, .08), q(0, .004, .006), R, '#2f3335' if kind == 'ru' else '#3a3d3f', .5, group=g); add(lathe(((.0060, 0), (.0060, .004), (.0045, .0055)), 18), q(-.016, .002, .004), R, '#b3231c', .35, group=g); add(lathe(((.0045, 0), (.0045, .004), (.0035, .005)), 14), q(.016, .006, .003), R, '#a9adaf', .4, group=g); add(lathe(((.005, 0), (.0035, .003), (.005, .007)), 8), q(.004, -.014, .005), R, '#26292b', .5, group=g)
    add(box(.011, .030, .011, 3e-3), (0, gy + .050, -.0275), eul(x=12), '#1d1f20' if kind != 'ru' else '#8a1f18', .45, group=g); add(box(.030, .007, .040, 3e-3), (-.004, gy - .060, .004), None, '#131415', .5, group=g); add(box(.008, .045, .010, 3e-3), (-.022, gy - .045, -.004), eul(z=8), '#6d7174' if kind != 'ru' else '#b9b9b0', .4, .3, group=g)   # trigger, ledge, paddle
    add(tube([(.012, gy - .09, .012), (.03, gy * .6, .02), (.02, gy * .3, .01)], .005, 8), col='#101112', rough=.8, group=g)

# ---------- throttles: the frame the hand expects, the grip along +y leaning inboard
def throttle(kind='single', at=(-.385, -.478, -.12), rng=.17, rot_=None):
    F.throttle(); CFG['thr'] = dict(pos=list(at), range=rng); g = 'thr'
    if kind == 'twin': # a second grip inboard, both on their own arms
        U = eul(z=math.degrees(1.02)); add(lathe(((.0235, 0), (.0238, .0016), (.0235, .0032)), 28, cap=False), (0, -.006, 0), eul(x=-90), '#000000', .9, group=g); add(box(.012, .088, .030, 3e-3), U @ V(.026, -.060, 0), U, '#8b9094', .4, .4, group=g); add(lathe(((.0205, 0), (.0215, .003), (.0215, .026), (.0185, .030)), 28, 30, 1, .03), (0, .060, 0), eul(x=-90), '#1b1d1e', .5, group=g); add(lathe(((.006, 0), (.006, .004), (.0045, .0055)), 14), (.0, .090, .004), eul(x=-90), '#a9adaf', .4, group=g)
    if kind == 'block': # the large moulded handle of the F-35
        add(blob((.052, .088, .078), .018, 2, .004), (-.002, -.012, .006), None, '#1b1c1e', .5, group=g); [add(lathe(((.0055, 0), (.0055, .005), (.004, .0065)), 12), (x, y, z), eul(x=-90) if y > .03 else eul(y=90), c, .4, .2, group=g) for x, y, z, c in ((-.010, .030, .02, '#a9adaf'), (.010, .030, -.01, '#a9adaf'), (.022, -.02, .02, '#a9adaf'), (.0, .030, .0, '#2c2f31'))]
def gear_lever(s, x, up, dn, kind='wheel'): # +z out of the panel; the slot is drawn here
    s.p.rect(x - 7, up - 9, 14, dn - up + 18, '#050505', EDGE); META['gear'] = dict(up=list(s.at(x, up, 0)), dn=list(s.at(x, dn, 0)), R=s.R.tolist()); g = 'gear'; add(box(.007, .012, .050, 1.5e-3), (0, 0, .024), col='#8b9094', rough=.4, metal=.4, group=g)
    if kind == 'wheel': add(lathe(((.016, 0), (.019, .0015), (.019, .0125), (.016, .014)), 28, 30, 1, .05), (-.007, 0, .056), eul(y=90), '#151617', .7, group=g); add(lathe(((.0045, 0), (.0045, .004), (.002, .006)), 12), (.007, 0, .056), eul(y=90), '#9a2a20', .3, group=g)
    elif kind == 'clear': add(blob((.036, .036, .016), .006, 2), (0, 0, .056), None, '#c9b9a8', .15, group=g); add(lathe(((.008, 0), (.008, .004)), 14), (0, 0, .062), None, '#c0392b', .3, group=g)
    else: add(blob((.030, .018, .022), .006, 2), (0, 0, .054), None, '#b9bcb8', .4, group=g)
def gears(s, x, y, d=14): # three greens in a triangle
    for i, (a, b) in enumerate(((0, 0), (-d, d * .9), (d, d * .9))): s.p.disc(x + a, y + b, 6, '#101111'); s.put(lathe(((.006, 0), (.006, .0032), (.004, .0045), (0, .005)), 16), x + a, y + b, col='#1d3a24', rough=.25); s.screen(x + a - 4, y + b - 4, 8, 8, 'L:|gear%d|dot' % i, 5.1, False)
def caution(s, x, y, w, h, cols, items): # the panel of warning lights, each 'text|logic'
    rows = math.ceil(len(items) / cols); CAUTION.update(cols=cols, rows=rows, list=items); s.p.rect(x, y, w, h, '#0a0b0b', EDGE); s.screen(x + 1, y + 1, w - 2, h - 2, 'caution', .25, False)
def grille(s, x, y, r=18): s.put(lathe(((r * 1e-3, 0), (r * 1e-3, 3e-3), (r * .86e-3, 4e-3), (r * .72e-3, 0), (r * .33e-3, -2e-3)), 32), x, y, col='#151617', rough=.5); [s.put(lathe(((q * r * 1e-3, 0), (q * r * 1e-3 + 6e-4, 1e-3), (q * r * 1e-3 - 6e-4, 1e-3)), 28, cap=False), x, y, .5, col='#4a4e50', metal=.6, rough=.4) for q in (.28, .47, .67)]

# ---------- the two consoles and the sloping panels ahead of them
S1 = F.S1
def low(y=-.553, z=-.636): # sloping panels that start under the main panel; call it before tub()
    global S1; d = V(0, -.588 - y, -.447 - z); S1 = ((-.432, y, z), unit(d), np.linalg.norm(d) * 1e3)
def slope(sd, bg='#2b2e30', w=198, plate=True, h=None): s = Panel((-.432 if sd < 0 else .432 - w * 1e-3, *S1[0][1:]), X, S1[1], w, h or S1[2], bg=bg); s.base(3, rc=3); return s
def quadrant(s, marks=((158, 'MAX AB'), (190, 'MIL'), (327, 'IDLE'), (340, 'OFF')), x=3, w=98, bg='#26292a', name='THROTTLE', slots=1, col=WHITE):
    s.p.rect(x, 62, w, 292, bg); s.put(slab(w * 1e-3, .292, .010, .006, .0025), x + w / 2, 208, -.5, col=1., rough=.55, big=True, uv=s.uv); s.t = 9.5
    for i in range(slots): s.p.rect(x + 35 + i * 24, 140, 17, 205, '#060606', EDGE, .4, 2); s.p.rect(x + 41 + i * 24, 142, 5, 201, '#000000')
    q = x + 55 + (slots - 1) * 24; [(s.line([(q, y), (q + 7, y)], .5, col), s.text(q + 9, y, n, 2.2, col, an='l')) for y, n in marks]; s.text(x + 20, 250, name, 2.4, col, rot=90); [s.screw(*p) for p in ((x + 5, 68), (x + w - 5, 68), (x + 5, 348), (x + w - 5, 348))]; s.back()
def consoles(lo, li, ro, ri, side=True, bg='#17191a', sub_bg='#1f2122', marks=None, cap=None, slots=1, z1=.345, qb='#26292a', lop=None, name='THROTTLE'):
    """lists of (title, weight, items): left outboard behind the throttle, left inboard, right outboard, right inboard"""
    L = (z1 + .447) * 1e3; s = cons(-.432, 196, -.447, z1, bg=bg); quadrant(s, *([marks] if marks else []), bg=qb, slots=slots, name=name); stack(s, 3, 98, 356, L - 360, lo, sub_bg); stack(s, 104, 90, 3, L - 7, li, sub_bg); lop and sub(s, 3, 3, 98, 57, *lop)
    s = cons(.236, 196, -.447, z1, bg=bg)
    if side:
        cap = cap or '#4c5154'; add(box(.066, .03, .09, 8e-3), (.325, -.600, -.285), col=cap, rough=.55); stack(s, 3, 190, 242, L - 246, ro, sub_bg); stack(s, 3, 190, 3, 86, ri, sub_bg)
    else: stack(s, 99, 94, 3, L - 7, ro, sub_bg); stack(s, 3, 94, 3, L - 7, ri, sub_bg)
    return s
