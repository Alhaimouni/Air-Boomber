# Paints the skin of a helicopter. Every pixel of the picture knows where on the airframe it lies (x, y up, s back from the nose) and which way it
# faces; the painter works in those, so lines, lettering and dirt run over the seams of the unwrapping as if there were none.
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt

FONTS = {'bold': '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 'cond': '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lin(c):
    """#rrggbb as it is stored"""
    if isinstance(c, str): c = tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))
    return np.array(c, np.float32)


def sdpoly(u, v, pts):
    """signed distance to a polygon, negative inside"""
    P = np.array(pts, float); d = np.full(u.shape, 1e9); ins = np.zeros(u.shape, bool)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]; e = b - a; wx, wy = u - a[0], v - a[1]
        t = np.clip((wx * e[0] + wy * e[1]) / max(e @ e, 1e-9), 0, 1); d = np.minimum(d, (wx - e[0] * t) ** 2 + (wy - e[1] * t) ** 2)
        c = (a[1] <= v) != (b[1] <= v)
        with np.errstate(divide='ignore', invalid='ignore'):
            ins ^= c & (u < a[0] + (v - a[1]) * e[0] / (e[1] if e[1] else 1e-9))
    d = np.sqrt(d)
    return np.where(ins, -d, d)


def sdline(u, v, pts):
    P = np.array(pts, float); d = np.full(u.shape, 1e9); along = np.zeros(u.shape); acc = 0
    for a, b in zip(P[:-1], P[1:]):
        e = b - a; l = math.sqrt(e @ e); wx, wy = u - a[0], v - a[1]; t = np.clip((wx * e[0] + wy * e[1]) / max(l * l, 1e-9), 0, 1)
        q = np.hypot(wx - e[0] * t, wy - e[1] * t); m = q < d; along[m] = acc + t[m] * l; d = np.minimum(d, q); acc += l
    return d, along


_rng = np.random.default_rng(7)
_N = [gaussian_filter(_rng.random((48, 48, 48)).astype(np.float32), 0.7, mode='wrap') for _ in range(3)]
_N = [(n - n.mean()) / n.std() for n in _N]


def noise(x, y, s, k, oct=3, seed=0):
    """soft cloudy pattern, about -1 to 1; k: patches in a metre"""
    o = 0; a = 1; w = 0
    for i in range(oct):
        f = k * 2 ** i
        o = o + a * map_coordinates(_N[(seed + i) % 3], [x * f + 11.3 * i + seed * 5.1, y * f + 3.7 * i, s * f + 7.9 * i], order=1, mode='grid-wrap'); w += a * a; a *= 0.5
    return np.clip(o / math.sqrt(w) * 0.5, -1.2, 1.2)


class Skin:
    def __init__(self, P, N, kind, px):
        self.x, self.y, self.s = P.T; self.nx, self.ny, self.ns = N.T; self.kind, self.px = kind, px  # px: metres a pixel covers
        n = len(P); self.c = np.zeros((n, 3), np.float32); self.r = np.full(n, 0.55, np.float32); self.m = np.zeros(n, np.float32); self.h = np.zeros(n, np.float32); self.a = np.ones(n, np.float32); self.nodirt = np.zeros(n, np.float32)

    # the directions one can paint from: gives two coordinates and which pixels are seen
    def view(self, v):
        if v == 'side': return self.s, self.y, np.abs(self.nx) > 0.3
        if v == 'flank': return self.s, self.y, np.abs(self.nx) > 0.1
        if v == 'right': return self.s, self.y, self.nx > 0.3
        if v == 'left': return self.s, self.y, self.nx < -0.3
        if v == 'top': return self.s, self.x, self.ny > 0.35
        if v == 'bottom': return self.s, self.x, self.ny < -0.35
        if v == 'front': return np.abs(self.x), self.y, self.ns < -0.12
        if v == 'plan': return self.s, np.abs(self.x), self.ny > 0.25
        if v == 'back': return np.abs(self.x), self.y, self.ns > 0.3

    def pick(self, v, near, where):
        u, w, m = self.view(v)
        if where is not None: m = m & where
        lo, hi = near[0], near[1]
        return np.nonzero(m & (u > lo[0]) & (u < hi[0]) & (w > lo[1]) & (w < hi[1]))[0], u, w

    def _box(self, pts, g): p = np.array(pts, float); return p.min(0) - g, p.max(0) + g

    def edge(self, d): return np.clip(0.5 - d / self.px, 0, 1)  # one pixel soft

    def blend(self, i, k, col, rough=None, metal=None):
        k = k[:, None]; self.c[i] = self.c[i] * (1 - k) + lin(col) * k
        if rough is not None: self.r[i] = self.r[i] * (1 - k[:, 0]) + rough * k[:, 0]
        if metal is not None: self.m[i] = self.m[i] * (1 - k[:, 0]) + metal * k[:, 0]

    def area(self, v, pts, col, r=0.0, soft=0, where=None, rough=None, metal=None, k=1):
        i, u, w = self.pick(v, self._box(pts, 0.1 + soft), where); d = sdpoly(u[i], w[i], self._in(pts, r)) - r
        self.blend(i, (self.edge(d) if not soft else 1 - smooth(-soft, soft, d)) * k, col, rough, metal)

    def _in(self, pts, r):
        """shrinks an outline so that growing it again by r rounds its corners"""
        if not r: return pts
        P = np.array(pts, float); A = 0.5 * sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P))); s = 1 if A > 0 else -1; o = []
        for i in range(len(P)):
            a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; e, f = (b - a) / np.linalg.norm(b - a), (c - b) / np.linalg.norm(c - b); n1, n2 = np.array([-e[1], e[0]]) * s, np.array([-f[1], f[0]]) * s
            q = n1 + n2; o.append(b + q * r / max(1 + n1 @ n2, 0.25))
        return o

    def window(self, v, pts, r=0.06, frame=0.03, where=None, col=(0.02, 0.021, 0.023), clear=True):
        i, u, w = self.pick(v, self._box(pts, 0.15), where); d = sdpoly(u[i], w[i], self._in(pts, r)) - r
        k = self.edge(d - frame); self.blend(i, k, col, 0.7, 0); self.h[i] -= 0.3 * k; self.nodirt[i] = np.maximum(self.nodirt[i], k)
        k2 = self.edge(np.abs(d - frame - 0.006) - 0.004); self.blend(i, k2 * 0.5, (0.5, 0.5, 0.5))
        if clear: self.a[i] = np.minimum(self.a[i], 1 - self.edge(d))
        else: self.blend(i, self.edge(d), (0.015, 0.018, 0.022), 0.06, 0.0)

    def line(self, v, pts, w=0.006, where=None, k=0.55, closed=False, r=None):
        """a gap between two plates"""
        if r is not None or closed:
            i, u, q = self.pick(v, self._box(pts, 0.05), where); d = np.abs(sdpoly(u[i], q[i], self._in(pts, r or 0)) - (r or 0))
        else: i, u, q = self.pick(v, self._box(pts, 0.05), where); d, _ = sdline(u[i], q[i], pts)
        e = self.edge(d - w / 2) * min(1, w / self.px); self.c[i] *= (1 - k * e)[:, None]; self.h[i] -= 0.8 * e; self.r[i] += 0.15 * e
        e2 = self.edge(np.abs(d - w / 2 - self.px) - self.px * 0.5); self.c[i] *= (1 + 0.07 * e2)[:, None]

    def rivets(self, v, pts, gap=0.05, off=0.0, r=0.005, where=None):
        i, u, q = self.pick(v, self._box(pts, 0.05), where); d, a = sdline(u[i], q[i], pts)
        t = (a / gap) % 1 - 0.5; e = np.hypot(t * gap, d - off); k = np.clip(1.2 - e / max(r, self.px * 0.8), 0, 1); self.c[i] *= (1 - 0.16 * k)[:, None]; self.h[i] += 0.5 * k

    def panel(self, v, pts, r=0.03, gap=0.05, tone=0.0, where=None):
        """a hatch: its gap, a row of fasteners inside it, and a tone of its own"""
        if tone:
            i, u, w = self.pick(v, self._box(pts, 0.1), where); d = sdpoly(u[i], w[i], self._in(pts, r)) - r; self.c[i] *= (1 + tone * self.edge(d))[:, None]
        self.line(v, pts, closed=True, r=r, where=where)
        if gap: q = self._in(pts, 0.022); self.rivets(v, list(q) + [q[0]], gap, where=where)

    def seam(self, axis, at, where=None, w=0.005, k=0.45, riv=0.045):
        """a joint all the way round at station `at` (axis 's'), or along the body at height `at` (axis 'y') or off the middle (axis 'x')"""
        q = {'s': self.s, 'y': self.y, 'x': np.abs(self.x)}[axis]; n = {'s': self.ns, 'y': self.ny, 'x': self.nx}[axis]
        m = np.abs(q - at) < 0.06
        if where is not None: m &= where
        m &= np.abs(n) < 0.8; i = np.nonzero(m)[0]; d = (q[i] - at) / np.sqrt(np.maximum(1 - n[i] ** 2, 0.2)); e = self.edge(np.abs(d) - w / 2) * min(1, w / self.px)
        self.c[i] *= (1 - k * e)[:, None]; self.h[i] -= 0.8 * e
        if riv:
            along = (self.y[i] + np.abs(self.x[i])) if axis == 's' else self.s[i]; t = (along / riv) % 1 - 0.5; e = np.minimum(np.hypot(t * riv, d - 0.022), np.hypot(t * riv, d + 0.022)); k2 = np.clip(1.2 - e / max(0.005, self.px * 0.8), 0, 1); self.c[i] *= (1 - 0.14 * k2)[:, None]; self.h[i] += 0.45 * k2

    def text(self, v, s, at, size, col, where=None, font='bold', rough=None, k=1, slant=0, spread=0, img=None):
        """lettering, at: its middle; size: height of the letters. On the left side of the aircraft s runs the other way"""
        im = img or self.letters(s, font, spread); H = np.asarray(im, np.float32) / 255; hh, ww = H.shape[:2]; sc = size / (120 if img is None else hh); W2, H2 = ww * sc / 2, hh * sc / 2
        i, u, w = self.pick(v, ((at[0] - W2 - 0.1, at[1] - H2 - 0.1), (at[0] + W2 + 0.1, at[1] + H2 + 0.1)), where)
        if not len(i): return
        fl = np.where(self.nx[i] > 0, -1, 1) if v in ('side', 'flank', 'left', 'right') else np.ones(len(i)); du = (u[i] - at[0]) * fl; dv = w[i] - at[1]  # the nose is on the right when one looks at the right side
        px, py = (du - slant * dv) / sc + ww / 2, (60 if img is None else hh / 2) - dv / sc
        g = lambda ch: map_coordinates(ch, [py, px], order=1, cval=0)
        if H.ndim == 2: self.blend(i, g(H) * k, col, rough)
        else:
            a = g(H[..., 3]) * k; c = np.stack([g(H[..., j] * H[..., 3]) for j in range(3)], 1) / np.maximum(a, 1e-3)[:, None]; self.c[i] = self.c[i] * (1 - a[:, None]) + c * a[:, None]

    def letters(self, s, font='bold', spread=0):
        f = ImageFont.truetype(FONTS[font], 160); w = int(f.getlength(s)) + 28 + spread * len(s); im = Image.new('L', (w, 160), 0); d = ImageDraw.Draw(im); x = 14
        for ch in s: d.text((x, 118), ch, font=f, fill=255, anchor='ls'); x += f.getlength(ch) + spread
        return im

    def dirt(self, k=1.0, soot=(), streak=True, chips=0.0, warm=(0.62, 0.55, 0.45)):
        """what weather and use leave: blotches, streaks that run back and down, grime below, soot behind the exhausts [x, y, s, length, width, strength]"""
        x, y, s = self.x, self.y, self.s; free = 1 - self.nodirt
        self.c *= (1 + 0.06 * k * noise(x, y, s, 0.7, 4) * free)[:, None]; self.r += 0.07 * noise(x, y, s, 1.3, 3, 1)
        if streak:
            g = noise(x * 1.0, y * 2.2, s * 0.10, 2.2, 3, 2); v = noise(x * 2.2, y * 0.16, s * 2.2, 2.0, 3, 1); q = smooth(0.25, 0.95, np.where(np.abs(self.nx) > 0.5, np.maximum(v * 0.9, g * 0.7), g)) * 0.34 * k * free; self._stain(q, warm)
        self._stain(smooth(0.1, -0.9, self.ny) * (0.5 + 0.5 * smooth(-0.3, 0.6, noise(x, y, s, 1.1, 3))) * 0.3 * k * free, warm)
        for (ex, ey, es, L, w, a) in soot:
            d = np.hypot(np.abs(x) - ex if ex >= 0 else x + ex, y - ey); t = (s - es) / L; q = smooth(-0.04, 0.08, t) * (1 - smooth(0.2, 1, t)) * np.exp(-(d / (w * (1 + 1.2 * np.clip(t, 0, 1)))) ** 2) * (0.7 + 0.3 * noise(x, y, s * 0.2, 2, 2)); self.blend(np.arange(len(x)), np.clip(q * a, 0, 0.92), (0.03, 0.028, 0.026), 0.85)
        if chips: self.blend(np.arange(len(x)), smooth(0.75, 0.95, noise(x, y, s, 9, 2, 2)) * chips * free, (0.42, 0.42, 0.42), 0.4, 0.6)

    def _stain(self, q, warm): q = np.clip(q, 0, 1)[:, None]; self.c *= 1 - q * (1 - np.array(warm, np.float32))


def rasterise(tris, size):
    """tris: list of (uv 3x2, positions 3x3, normals 3x3, kind) as arrays -> index of the covered pixels and what lies there"""
    UV, P, N, K = tris; pos = np.zeros((size, size, 3), np.float32); nor = np.zeros((size, size, 3), np.float32); kind = np.full((size, size), -1, np.int16); U = UV * size - 0.5
    for t in range(len(U)):
        a, b, c = U[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(det) < 1e-9 or x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); qx, qy = gx - a[0], gy - a[1]
        w1 = (qx * (c[1] - a[1]) - (c[0] - a[0]) * qy) / det; w2 = ((b[0] - a[0]) * qy - qx * (b[1] - a[1])) / det; w0 = 1 - w1 - w2; m = (w0 > -1e-4) & (w1 > -1e-4) & (w2 > -1e-4)
        if not m.any(): continue
        w = np.stack([w0[m], w1[m], w2[m]], 1); gy, gx = gy[m], gx[m]; pos[gy, gx] = w @ P[t]; nor[gy, gx] = w @ N[t]; kind[gy, gx] = K[t]
    return pos, nor, kind


def spread(img, mask, far=10):
    """lets the colour of every patch run a little over its edge, so nothing foreign shows at the seams"""
    d, idx = distance_transform_edt(~mask, return_indices=True); o = img.copy(); g = ~mask; o[g] = img[idx[0][g], idx[1][g]]
    return o
