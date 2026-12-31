"""Draws the skins of the aircraft: img/skin/{std,stealth,liner}.webp.

    pip install numpy scipy pillow
    python tools/skin/build.py [folder for check pictures]

Every file is four grey pictures, one above the other, 2048 px wide, that repeat without a seam. u runs across (round the body,
along the span), v runs down (from nose to tail, the way the air flows):
  1, 2  slope of the skin across and along: 0.5 + 0.5 * sign * sqrt(|slope| / 0.5), so that faint buckles keep their shape
  3     tone of the paint against its average (128 = as painted): joints, screws, panels painted at another time, repairs
  4     grime: what the air has drawn out behind joints, screws and drain holes
js/skin.js puts the four into one texture. Raise SKIN_V there after a new run.
"""
import os, sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageFont

S = 2048
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'img', 'skin')
# metres a tile covers, js/skin.js uses the same numbers
SIZE = {'std': 6.0, 'stealth': 8.0, 'liner': 10.0}


def noise(rng, cells_u, cells_v, octaves=4, fall=0.5):
    out = np.zeros((S, S), np.float32)
    a, tot = 1.0, 0
    for o in range(octaves):
        g = rng.random((max(1, cells_v) << o, max(1, cells_u) << o)).astype(np.float32)
        z = nd.zoom(np.pad(g, 2, mode='wrap'), (S / g.shape[0], S / g.shape[1]), order=3, mode='grid-wrap', grid_mode=True)
        pv, pu = round(2 * S / g.shape[0]), round(2 * S / g.shape[1])
        out += a * z[pv:pv + S, pu:pu + S]
        tot += a
        a *= fall
    out /= tot
    return (out - out.mean()) / (out.std() + 1e-6)


class Tile:
    """Drawing on a sheet that joins up with itself: each shape is drawn wherever it crosses an edge."""

    def __init__(self, kind, seed):
        self.kind, self.m, self.rng = kind, S / SIZE[kind], np.random.default_rng(seed)
        z = lambda: Image.new('L', (S * 2, S * 2), 0)
        self.im = {k: z() for k in ('gap', 'lap', 'screw', 'rivet', 'proud', 'ink', 'bare')}  # twice the size, for smooth edges
        self.d = {k: ImageDraw.Draw(v) for k, v in self.im.items()}
        self.tone = np.zeros((S, S), np.float32); self.taken = []
        self.lean = np.zeros((S, S), np.float32)  # panels stand a hair above or below their neighbours

    def each(self, x0, y0, x1, y1):
        for dx in (-S, 0, S):
            for dy in (-S, 0, S):
                if x1 + dx > -8 and x0 + dx < S + 8 and y1 + dy > -8 and y0 + dy < S + 8:
                    yield dx, dy

    def line(self, k, x0, y0, x1, y1, w, v):
        for dx, dy in self.each(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)):
            self.d[k].line([(2 * (x0 + dx), 2 * (y0 + dy)), (2 * (x1 + dx), 2 * (y1 + dy))], fill=int(v), width=max(1, round(2 * w)))

    def dot(self, k, x, y, r, v):
        for dx, dy in self.each(x - r, y - r, x + r, y + r):
            X, Y = 2 * (x + dx), 2 * (y + dy)
            self.d[k].ellipse([X - 2 * r, Y - 2 * r, X + 2 * r, Y + 2 * r], fill=int(v))

    def round(self, k, x, y, w, h, r, lw, v, fill=None):
        for dx, dy in self.each(x, y, x + w, y + h):
            self.d[k].rounded_rectangle([2 * (x + dx), 2 * (y + dy), 2 * (x + dx + w), 2 * (y + dy + h)], 2 * r, outline=int(v), width=max(1, round(2 * lw)), fill=fill)

    def poly(self, k, pts, lw, v):
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        for dx, dy in self.each(min(xs), min(ys), max(xs), max(ys)):
            self.d[k].line([(2 * (p[0] + dx), 2 * (p[1] + dy)) for p in pts + pts[:2]], fill=int(v), width=max(1, round(2 * lw)), joint='curve')

    def free(self, x, y, w, h, gap=10):
        if any(x < b[0] + b[2] + gap and b[0] < x + w + gap and y < b[1] + b[3] + gap and b[1] < y + h + gap for b in self.taken): return False
        self.taken.append((x, y, w, h)); return True

    def area(self, a, x, y, w, h, v):
        xi, yi, wi, hi = int(round(x)), int(round(y)), int(round(w)), int(round(h))
        a[np.ix_(np.arange(yi, yi + hi) % S, np.arange(xi, xi + wi) % S)] += v

    def row(self, k, x0, y0, x1, y1, step, r, v, miss=0.0):
        n = max(1, int(round(np.hypot(x1 - x0, y1 - y0) / step)))
        for i in range(n):
            if miss and self.rng.random() < miss:
                continue
            t = (i + 0.5) / n
            self.dot(k, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, v * (0.75 + 0.25 * self.rng.random()))

    def text(self, x, y, lines, h, v):
        """tiny servicing notes: grey rows that read as words from arm's length"""
        r = self.rng
        for j in range(lines):
            px, end = x, x + h * (4 + 7 * r.random())
            while px < end:
                w = h * (0.8 + 1.8 * r.random())
                q = px
                while q < px + w:
                    self.line('ink', q, y + j * h * 1.7, q, y + j * h * 1.7 + h, h * 0.16, v)
                    if r.random() < 0.6:
                        o = r.choice([0, 0.5, 1]) * h
                        self.line('ink', q, y + j * h * 1.7 + o, q + h * 0.38, y + j * h * 1.7 + o, h * 0.16, v)
                    q += h * 0.56
                px += w + h * 0.6

    def get(self, k):
        return np.asarray(self.im[k].resize((S, S), Image.BOX), np.float32) / 255


def cuts(rng, lo, hi):
    """cut the whole tile into strips between lo and hi pixels wide"""
    while True:
        c = [0.0]
        while c[-1] < S - hi:
            c.append(c[-1] + lo + (hi - lo) * rng.random())
        if S - c[-1] >= lo * 0.8:
            return np.array(c + [S])


def std(seed=21):
    t = Tile('std', seed); r, m = t.rng, t.m
    frames = cuts(r, 0.8 * m, 1.6 * m)  # the production joints that run right round the body
    spars = cuts(r, 0.36 * m, 0.62 * m)[:-1]  # the long members under the skin: joints lie on them, so they line up from bay to bay
    for i in range(len(frames) - 1):
        y0, y1 = frames[i], frames[i + 1]
        t.line('gap', 0, y0, S, y0, 2.2, 235)
        for o in (-1, 1):
            t.row('screw', 0, y0 + o * 0.022 * m, S, y0 + o * 0.022 * m, 0.036 * m, 1.55, 200)
        keep = [spars[0]]
        for q in spars[1:]:
            if q - keep[-1] > 1.25 * m or r.random() < 0.5: keep.append(q)
        joints = np.array(keep + [spars[0] + S])
        for j in range(len(joints) - 1):
            x0, x1 = joints[j], joints[j + 1]
            sub = [(y0, y1)]
            if y1 - y0 > 1.1 * m and r.random() < 0.55:
                c = y0 + (y1 - y0) * (0.35 + 0.3 * r.random()); sub = [(y0, c), (c, y1)]
                t.line('gap' if r.random() < 0.6 else 'lap', x0, c, x1, c, 1.9, 200)
                for o in (-1, 1): t.row('rivet', x0, c + o * 0.02 * m, x1, c + o * 0.02 * m, 0.032 * m, 1.3, 190)
            t.line('gap', x0, y0, x0, y1, 1.9, 205)
            for o in (-1, 1): t.row('rivet', x0 + o * 0.02 * m, y0, x0 + o * 0.02 * m, y1, 0.032 * m, 1.3, 190)
            for a, b in sub:
                t.area(t.tone, x0, a, x1 - x0, b - a, r.normal(0, 0.021)); t.area(t.lean, x0, a, x1 - x0, b - a, r.normal(0, 1))
                # ribs and stringers under the skin show as faint rows of rivets
                n = max(1, int(round((b - a) / (0.30 * m))))
                for k in range(1, n): t.row('rivet', x0 + 8, a + (b - a) * k / n, x1 - 8, a + (b - a) * k / n, 0.03 * m, 1.1, 120, 0.02)
                n = max(1, int(round((x1 - x0) / (0.21 * m))))
                if r.random() < 0.7:
                    for k in range(1, n): t.row('rivet', x0 + (x1 - x0) * k / n, a + 8, x0 + (x1 - x0) * k / n, b - 8, 0.03 * m, 1.05, 95, 0.02)
                # doors for the ground crew
                for _ in range(r.choice([0, 1, 1, 2])):
                    w, h = (0.16 + 0.34 * r.random()) * m, (0.13 + 0.3 * r.random()) * m
                    if w > x1 - x0 - 0.2 * m or h > b - a - 0.2 * m: continue
                    px, py = x0 + 0.09 * m + r.random() * (x1 - x0 - w - 0.18 * m), a + 0.09 * m + r.random() * (b - a - h - 0.18 * m)
                    if not t.free(px, py, w, h, 24): continue
                    q = r.random()
                    t.area(t.tone, px, py, w, h, r.normal(0, 0.022))
                    if q < 0.62:  # screwed down all round
                        t.round('gap', px, py, w, h, 0.03 * m, 1.7, 230)
                        i_ = 0.02 * m
                        for e in ((px + i_, py + i_, px + w - i_, py + i_), (px + i_, py + h - i_, px + w - i_, py + h - i_), (px + i_, py + i_, px + i_, py + h - i_), (px + w - i_, py + i_, px + w - i_, py + h - i_)):
                            t.row('screw', *e, 0.05 * m, 1.75, 235)
                    elif q < 0.85:  # quick latches and a hinge
                        t.round('gap', px, py, w, h, 0.02 * m, 1.8, 245)
                        for k in range(2): t.round('gap', px + w * (0.22 + 0.45 * k), py + h - 0.045 * m, 0.045 * m, 0.022 * m, 2, 1.2, 230)
                        t.line('proud', px + 0.02 * m, py + 1, px + w - 0.02 * m, py + 1, 3.2, 150)
                    else:  # round cap
                        rr = 0.055 * m; t.round('gap', px, py, 2 * rr, 2 * rr, rr, 1.7, 235)
                        for k in range(6): t.dot('screw', px + rr + np.cos(k * 1.047) * rr * 0.72, py + rr + np.sin(k * 1.047) * rr * 0.72, 1.7, 230)
                    if r.random() < 0.55: t.text(px, py + h + 0.02 * m, r.integers(1, 4), 0.012 * m, 150)
                if r.random() < 0.16:  # louvres
                    px, py = x0 + (x1 - x0) * (0.2 + 0.3 * r.random()), a + (b - a) * (0.2 + 0.4 * r.random())
                    if t.free(px, py, 0.13 * m, 0.13 * m, 20):
                      for k in range(6): t.round('gap', px, py + k * 0.022 * m, 0.13 * m, 0.008 * m, 1, 3, 255, 255)
                if r.random() < 0.5: t.dot('gap', x0 + (x1 - x0) * r.random(), a + (b - a) * r.random(), 2.2, 255)  # a drain hole
    return t, dict(slope=1.0, bulge=0.011, cell=(20, 14), dirt=1.0)


def stealth(seed=77):
    t = Tile('stealth', seed); r, m = t.rng, t.m
    def saw(x, y, w, h, n, d, lw, v):  # doors with toothed edges front and back
        p, q = [], []
        for i in range(n * 2 + 1):
            o = d if i % 2 else 0
            p.append((x + w * i / (2 * n), y - o)); q.append((x + w * (1 - i / (2 * n)), y + h + (d - o)))
        t.poly('gap', p + q, lw, v)
    frames = cuts(r, 1.7 * m, 2.5 * m)
    for i in range(len(frames) - 1):
        y0, y1 = frames[i], frames[i + 1]
        t.line('proud', 0, y0, S, y0, 0.055 * m, 60); t.line('gap', 0, y0, S, y0, 1.4, 150)
        joints = cuts(r, 1.2 * m, 2.3 * m) + r.random() * S
        for j in range(len(joints) - 1):
            x0, x1 = joints[j], joints[j + 1]
            t.line('proud', x0, y0, x0, y1, 0.055 * m, 60); t.line('gap', x0, y0, x0, y1, 1.4, 140)
            t.area(t.tone, x0, y0, x1 - x0, y1 - y0, r.normal(0, 0.02)); t.area(t.lean, x0, y0, x1 - x0, y1 - y0, r.normal(0, 0.6))
            for _ in range(r.choice([1, 2, 3])):
                w, h = (0.3 + 0.6 * r.random()) * m, (0.25 + 0.5 * r.random()) * m
                if w > x1 - x0 - 0.4 * m or h > y1 - y0 - 0.5 * m: continue
                px, py = x0 + 0.2 * m + r.random() * (x1 - x0 - w - 0.4 * m), y0 + 0.25 * m + r.random() * (y1 - y0 - h - 0.5 * m)
                if not t.free(px, py, w, h, 40): continue
                t.area(t.tone, px, py, w, h, r.normal(0, 0.026)); saw(px, py, w, h, max(1, int(w / (0.22 * m))), 0.07 * m, 1.7, 215)
                for e in ((px, py + 0.03 * m, px, py + h), (px + w, py + 0.03 * m, px + w, py + h)): t.row('screw', e[0] + (0.025 if e[0] == px else -0.025) * m, e[1], e[2] + (0.025 if e[0] == px else -0.025) * m, e[3], 0.07 * m, 1.3, 120)
                if r.random() < 0.4: t.text(px + 0.04 * m, py + h + 0.1 * m, 2, 0.013 * m, 70)
            for _ in range(2):  # filled and sanded screw rows leave paler bands
                a = y0 + (y1 - y0) * r.random(); t.line('proud', x0, a, x1, a, 0.04 * m, 34)
            for _ in range(3): t.dot('gap', x0 + (x1 - x0) * r.random(), y0 + (y1 - y0) * r.random(), 1.6, 170)
    return t, dict(slope=0.7, bulge=0.005, cell=(7, 6), dirt=0.75)


def liner(seed=45):
    t = Tile('liner', seed); r, m = t.rng, t.m
    frames = cuts(r, 2.4 * m, 3.6 * m)
    for i in range(len(frames) - 1):
        y0, y1 = frames[i], frames[i + 1]
        t.line('gap', 0, y0, S, y0, 1.3, 170)
        for o in (-0.035, -0.018, 0.018, 0.035): t.row('rivet', 0, y0 + o * m, S, y0 + o * m, 0.03 * m, 0.95, 150)
        n = int(round((y1 - y0) / (0.53 * m)))
        for k in range(1, n): t.row('rivet', 0, y0 + (y1 - y0) * k / n, S, y0 + (y1 - y0) * k / n, 0.032 * m, 0.85, 75)
        joints = cuts(r, 1.5 * m, 2.4 * m) + r.random() * 300
        for j in range(len(joints) - 1):
            x0, x1 = joints[j], joints[j + 1]
            t.line('lap', x0, y0, x0, y1, 1.5, 220)
            for o in (0.012, 0.03, 0.048): t.row('rivet', x0 + o * m, y0, x0 + o * m, y1, 0.03 * m, 0.95, 140)
            t.area(t.tone, x0, y0, x1 - x0, y1 - y0, r.normal(0, 0.007)); t.area(t.lean, x0, y0, x1 - x0, y1 - y0, r.normal(0, 0.5))
            n = int(round((x1 - x0) / (0.2 * m)))
            for k in range(1, n): t.row('rivet', x0 + (x1 - x0) * k / n, y0, x0 + (x1 - x0) * k / n, y1, 0.032 * m, 0.8, 45)
            for _ in range(r.choice([0, 1, 1])):
                w, h = (0.2 + 0.4 * r.random()) * m, (0.2 + 0.45 * r.random()) * m
                px, py = x0 + 0.2 * m + r.random() * (x1 - x0 - w - 0.4 * m), y0 + 0.2 * m + r.random() * (y1 - y0 - h - 0.4 * m)
                t.round('gap', px, py, w, h, 0.03 * m, 1.3, 200)
                for e in ((px, py, px + w, py), (px, py + h, px + w, py + h)): t.row('screw', e[0] + 6, e[1] + (0.018 if e is not None and e[1] == py else -0.018) * m, e[2] - 6, e[3] + (0.018 if e[1] == py else -0.018) * m, 0.05 * m, 1.1, 150)
                if r.random() < 0.6: t.text(px, py + h + 0.02 * m, 2, 0.013 * m, 130)
    return t, dict(slope=0.6, bulge=0.009, cell=(50, 19), dirt=0.55)


def finish(t, o):
    r, m = t.rng, t.m
    gap, lap, screw, rivet, proud, ink = (t.get(k) for k in ('gap', 'lap', 'screw', 'rivet', 'proud', 'ink'))
    g = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')
    n1, n2, fine = noise(r, 5, 5, 5, 0.6), noise(r, 22, 9, 4), noise(r, 180, 180, 2)
    # joints fill with dirt unevenly: strong here, almost gone there
    fill = np.clip(0.62 + 0.34 * n1, 0.18, 1.15)
    # ---- height, in pixels
    h = -1.25 * g(gap, 0.6) - 0.5 * g(screw, 0.6) - 0.24 * g(rivet, 0.7) + 0.5 * g(proud, 1.6) * (1 if t.kind != 'stealth' else 0.7) - 0.35 * g(lap, 0.7) + g(t.lean, 1.2) * 0.12 + fine * 0.012
    su = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * o['slope']; sv = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * o['slope']
    # thin sheet between the ribs is never quite flat: each bay is a shallow dish or cushion
    cu, cv = o['cell']; U, V = np.meshgrid(np.arange(S) / S, np.arange(S) / S)
    amp = r.normal(0.6, 0.55, (cv, cu)); ci, cj = np.minimum((V * cv).astype(int), cv - 1), np.minimum((U * cu).astype(int), cu - 1); A = g(amp[ci, cj].astype(np.float32), 5)
    su += o['bulge'] * A * np.sin(2 * np.pi * U * cu); sv += o['bulge'] * 0.8 * A * np.sin(2 * np.pi * V * cv)
    w = noise(r, 4, 4, 3); su += np.gradient(w, axis=1) * 0.55 * o['slope']; sv += np.gradient(w, axis=0) * 0.55 * o['slope']
    # ---- grime: carried aft from every joint, screw and hole
    src = (0.5 * gap + 0.55 * screw * (r.random((S, S)) ** 2 * 2) + 0.16 * rivet + 0.3 * lap) * np.clip(0.5 + 0.55 * n2, 0, 2) * np.clip(0.75 + 0.5 * n1, 0, 2)
    lines = np.zeros((S, S), np.float32); a = np.zeros(S, np.float32); dec = np.clip(0.988 + 0.006 * nd.gaussian_filter1d(r.normal(0, 3, S), 3, mode='wrap'), 0.965, 0.9955).astype(np.float32)
    for k in range(2 * S):
        a = a * dec + src[k % S] * 0.05; a = 0.985 * a + 0.0075 * (np.roll(a, 1) + np.roll(a, -1))
        a = np.minimum(a, 0.42)
        if k >= S: lines[k - S] = a
    halo = g(gap * fill, 5) * 1.7 + g(gap * fill, 16) * 1.6 + g(screw, 3) * 0.5
    grime = np.clip(lines * 0.95 + halo * 0.55 + np.clip(n2 * 0.09 + n1 * 0.06, 0, 1), 0, 1.4) * o['dirt']
    # ---- tone
    tone = g(t.tone, 0.8) + n1 * 0.011 + n2 * 0.007 + fine * 0.006
    tone -= 0.40 * gap * fill + 0.20 * lap * fill + (0.17 * screw + 0.085 * rivet) * np.clip(0.8 + 0.4 * n2, 0.2, 1.6) + 0.24 * ink * (0.7 + 0.3 * np.clip(n2, -1, 1))
    tone += 0.05 * proud * (1 if t.kind == 'stealth' else 0.3)
    # repairs: rolled-on patches, a shade off
    for _ in range({'std': 13, 'stealth': 16, 'liner': 4}[t.kind]):
        p = Image.new('L', (S, S), 0); w_, h_ = (0.12 + 0.4 * r.random()) * m, (0.1 + 0.35 * r.random()) * m; x, y = r.random() * (S - w_), r.random() * (S - h_)
        ImageDraw.Draw(p).rounded_rectangle([x, y, x + w_, y + h_], 0.03 * m, fill=255); tone += g(np.asarray(p, np.float32) / 255, 3) * r.normal(0, 0.026) * np.clip(1 + 0.3 * n2, 0, 2)
    # scratches from boots and tools
    p = Image.new('L', (S, S), 0); d = ImageDraw.Draw(p)
    for _ in range({'std': 260, 'stealth': 120, 'liner': 70}[t.kind]):
        x, y, a_, l = r.random() * S, r.random() * S, r.random() * 6.28, (8 + 60 * r.random() ** 2); d.line([x, y, x + np.cos(a_) * l, y + np.sin(a_) * l], fill=int(60 + 140 * r.random()), width=1)
    tone += g(np.asarray(p, np.float32) / 255, 0.5) * 0.06 * np.sign(n2)
    return su, sv, tone, grime


def save(kind, planes, look):
    su, sv, tone, grime = planes
    enc = lambda s: 127.5 + 127.5 * np.sign(s) * np.sqrt(np.clip(np.abs(s) / 0.5, 0, 1))
    P = np.concatenate([enc(su), enc(sv), 128 + tone * 255, grime * 230]).clip(0, 255).astype(np.uint8)
    os.makedirs(OUT, exist_ok=True); f = os.path.join(OUT, kind + '.webp'); Image.fromarray(P).convert('RGB').save(f, quality=80, method=6); print(kind, os.path.getsize(f) // 1024, 'KB', 'grime', grime.mean().round(3), 'tone', tone.mean().round(3))
    if look:
        n = np.dstack([-su, -sv, np.ones_like(su)]); n /= np.linalg.norm(n, axis=2, keepdims=True); l = np.array([-0.5, -0.6, 0.62]); lit = (n @ l / l[2]).clip(0, 2)
        c = np.array([0.5, 0.53, 0.56]); a = c * (1 + tone[..., None] * 1.0) * (1 - grime[..., None] * np.array([0.4, 0.43, 0.48])) * lit[..., None]
        im = Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8)); im.save(os.path.join(look, kind + '.jpg'), quality=92); im.crop((300, 300, 1100, 1100)).save(os.path.join(look, kind + '-close.jpg'), quality=92)


if __name__ == '__main__':
    look = sys.argv[1] if len(sys.argv) > 1 else None
    if look: os.makedirs(look, exist_ok=True)
    from multiprocessing import Process
    jobs = [Process(target=lambda k=k, f=f: save(k, finish(*f()), look)) for k, f in (('std', std), ('stealth', stealth), ('liner', liner))]
    for j in jobs: j.start()
    for j in jobs: j.join()
