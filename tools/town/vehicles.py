"""Cars in the car parks and the vehicles that serve the aircraft.

Local frame: u forward, n to the left or right, z up; out-facing order is worked out here, so points may come in any order.
Surface `paint` is glossy bodywork (its corners are rounded off by smooth normals in kit.py), `pane` a dark car window, `lens` a lamp.
"""
import math, random
from shape import *

STEEL, PALE, YEL = hexc(0x9aa1a6), hexc(0xe4e6e4), hexc(0xe0a81c)
RED, BLUE, RUBBER, BLACK = hexc(0xb8322a), hexc(0x2b4f7c), hexc(0x1c1d1f), hexc(0x111214)
PANE, LAMP, TAIL, AMBER, PLATE = hexc(0x15191c), hexc(0xdfe6ea), hexc(0x8e1512), hexc(0xd98a1c), hexc(0xd9dad2)
RIM, SEAM = hexc(0xa9adb1), hexc(0x17181a)
CAR = [hexc(c) for c in (0xe8e9e8, 0x1d1f22, 0x7d8388, 0xb4b9bd, 0x7c1f1f, 0x22375a, 0xd3cfc2, 0x44484c, 0x4d5b4c, 0xe8e9e8, 0x9aa0a5)]


def put(m, pts, out, surf, col, paint=0):
    """a face that looks towards `out`"""
    a, b, c = pts[0], pts[1], pts[2]
    e, f = [b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)]
    k = (e[1] * f[2] - e[2] * f[1]) * out[0] + (e[2] * f[0] - e[0] * f[2]) * out[1] + (e[0] * f[1] - e[1] * f[0]) * out[2]
    m.poly(pts if k < 0 else pts[::-1], surf, col, paint)


def sheet(m, pts, out, surf, col, paint=0, t=0.006, back=None):
    """a thin sheet seen from both sides"""
    l = math.sqrt(sum(v * v for v in out))
    for k in (1, -1):
        o = [v * k / l for v in out]
        put(m, [tuple(p[i] + o[i] * t for i in range(3)) for p in pts], o, surf, col if k > 0 or back is None else back, paint)


def rbox(m, u0, u1, n0, n1, z0, z1, r, surf, col, paint=0, under=False):
    """a block with rounded edges"""
    S = (-1, 1)
    lo, hi = (u0, n0, z0), (u1, n1, z1)
    c = lambda s, k: tuple((lo[i] if s[i] < 0 else hi[i]) - (0 if i == k else s[i] * r) for i in range(3))
    for k in range(3):
        i, j = (k + 1) % 3, (k + 2) % 3
        for s in S:
            if k == 2 and s < 0 and not under:
                continue
            q = []
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                t = [0, 0, 0]
                t[k], t[i], t[j] = s, a, b
                q.append(c(t, k))
            o = [0, 0, 0]
            o[k] = s
            put(m, q, o, surf, col, paint)
        for a in S:
            for b in S:  # the edge that runs along k
                p, q = [0, 0, 0], [0, 0, 0]
                p[k], p[i], p[j] = -1, a, b
                q[k], q[i], q[j] = 1, a, b
                o = [0, 0, 0]
                o[i], o[j] = a, b
                put(m, [c(p, i), c(q, i), c(q, j), c(p, j)], o, surf, col, paint)
    for a in S:
        for b in S:
            for d in S:
                t = (a, b, d)
                put(m, [c(t, 0), c(t, 1), c(t, 2)], t, surf, col, paint)


def wheel(m, u, n, s, r=0.32, w=0.22, k=14, spokes=5, rim=RIM, heavy=False):
    """n: its outer side; s: which side it is on"""
    P = [(math.cos(i / k * math.tau), math.sin(i / k * math.tau)) for i in range(k)]
    a, b = r * (0.6 if heavy else 0.66), n - s * 0.02
    for i in range(k):
        p, q = P[i], P[(i + 1) % k]
        mid = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        if mid[1] < 0.75 or not heavy:
            put(m, [(u + p[0] * r, n - s * w, r + p[1] * r), (u + q[0] * r, n - s * w, r + q[1] * r), (u + q[0] * r, b, r + q[1] * r), (u + p[0] * r, b, r + p[1] * r)], (mid[0], 0, mid[1]), 'plain', RUBBER)
        put(m, [(u + p[0] * r, b, r + p[1] * r), (u + q[0] * r, b, r + q[1] * r), (u + q[0] * a, n, r + q[1] * a), (u + p[0] * a, n, r + p[1] * a)], (0, s, 0), 'plain', RUBBER)
    d = n - s * (0.09 if heavy else 0.002)
    put(m, [(u + p[0] * a, d, r + p[1] * a) for p in P], (0, s, 0), 'metal' if heavy else 'plain', rim if heavy else hexc(0x2a2c2e))
    if heavy:
        for i in range(k):  # the dish of a lorry's wheel
            p, q = P[i], P[(i + 1) % k]
            put(m, [(u + p[0] * a, n, r + p[1] * a), (u + q[0] * a, n, r + q[1] * a), (u + q[0] * a, d, r + q[1] * a), (u + p[0] * a, d, r + p[1] * a)], (-(p[0] + q[0]), 0, -(p[1] + q[1])), 'metal', rim)
        put(m, [(u + p[0] * r * 0.24, d + s * 0.08, r + p[1] * r * 0.24) for p in P[::2]], (0, s, 0), 'metal', hexc(0x55595c))
    else:
        for i in range(spokes):
            t = i / spokes * math.tau + 0.3
            c, e = (math.cos(t), math.sin(t)), (-math.sin(t), math.cos(t))
            f = lambda x, y: (u + c[0] * x + e[0] * y, n + s * 0.008, r + c[1] * x + e[1] * y)
            put(m, [f(0.03, -0.045), f(a * 0.98, -0.03), f(a * 0.98, 0.03), f(0.03, 0.045)], (0, s, 0), 'metal', rim)
        put(m, [(u + math.cos(i * math.tau / 6) * 0.06, n + s * 0.014, r + math.sin(i * math.tau / 6) * 0.06) for i in range(6)], (0, s, 0), 'metal', rim)


# L length, W half width, H height, belt; hood: heights at the nose and at the windscreen; deck: height at the tail; cab: foot and top of the
# rear window, top and foot of the windscreen; wb: axles; doors: where the seams run; posts: solid parts between the side windows
KINDS = dict(
    sedan=dict(L=4.62, W=0.9, H=1.45, nose=0.74, cowl=0.96, belt=0.95, tail=0.98, cab=(-1.72, -0.98, 0.32, 1.12), axles=(-1.38, 1.40), r=0.325, doors=(-0.98, 0.0, 0.98), posts=(-0.02,)),
    hatch=dict(L=4.05, W=0.87, H=1.49, nose=0.78, cowl=0.99, belt=0.97, tail=1.0, cab=(-1.96, -1.52, 0.35, 1.16), axles=(-1.28, 1.28), r=0.315, doors=(-0.92, 0.05, 1.0), posts=(0.03, -0.95)),
    suv=dict(L=4.62, W=0.94, H=1.70, nose=0.93, cowl=1.12, belt=1.10, tail=1.12, cab=(-2.22, -1.86, 0.30, 1.05), axles=(-1.36, 1.38), r=0.37, doors=(-0.98, 0.0, 0.98), posts=(-0.02, -1.04)),
    pickup=dict(L=5.0, W=0.94, H=1.76, nose=0.98, cowl=1.14, belt=1.12, tail=1.12, cab=(-0.80, -0.68, 0.55, 1.22), axles=(-1.5, 1.6), r=0.38, doors=(-0.72, 0.2, 1.12), posts=(0.18,)),
    van=dict(L=4.9, W=0.97, H=1.93, nose=0.98, cowl=1.18, belt=1.14, tail=1.14, cab=(-2.40, -2.24, 0.75, 1.55), axles=(-1.45, 1.55), r=0.34, doors=(-0.85, 0.35, 1.35), posts=(0.33, -0.88)),
)


def car(m, x, n, flip, kind, col):
    K = KINDS[kind]
    m.at(x, -n, 0, 90 if flip else -90)
    h, W, zb = K['L'] / 2, K['W'], 0.2
    ub0, ur0, ur1, ub1 = K['cab']
    ra = K['r'] + 0.055
    # stations along the car, closer together over the wheels and at the rounded ends
    U = {-h, h}
    for a in K['axles']:
        U |= {a + ra * math.cos(math.radians(t)) for t in (0, 25, 60, 90, 120, 155, 180)}
    U |= {ub0, ub1}
    for a in (-h + 0.05, -h + 0.18, -h + 0.42, h - 0.42, h - 0.18, h - 0.05, *K['doors']):
        if min(abs(a - b) for b in U) > 0.03:
            U.add(a)
    U = sorted(U)

    def width(u):
        e = max(0.0, (abs(u) - (h - 0.46)) / 0.46)
        return W * (1 - 0.17 * e ** 2.6)

    def top(u):
        if u > ub1:
            t = (u - ub1) / (h - ub1)
            return K['cowl'] + (K['nose'] - K['cowl']) * (0.35 * t + 0.65 * t ** 2.4)
        if u < ub0:
            t = (ub0 - u) / (h + ub0) if h + ub0 > 0.1 else 0
            return K['tail'] - 0.05 * t * t
        return K['belt'] + (K['cowl'] - K['belt']) * max(0, (u - ub0) / (ub1 - ub0)) if K['cowl'] > K['belt'] else K['belt']

    def foot(u):
        z = zb + 0.05 * max(0, (abs(u) - h + 0.4) / 0.4)
        for a in K['axles']:
            if abs(u - a) < ra - 1e-6:
                z = max(z, K['r'] + math.sqrt(ra * ra - (u - a) ** 2))
        return z

    def rows(u):  # one side of a cross-section, from the sill up to the shoulder
        f, t, w = foot(u), top(u), width(u)
        z = [f, max(0.42, f + 0.012), max(0.62 if t > 0.86 else t - 0.2, f + 0.03), t - 0.05, t]
        g = lambda q: 0.955 + 0.045 * math.sin(math.pi * min(1, max(0, (q - 0.1) / (t - 0.02)))) - (0.05 * max(0, (q - 0.62) / (t - 0.62)) ** 2 if q > 0.62 else 0)
        return [(w * g(q), q) for q in z[:4]] + [(w * g(z[3]) - 0.055, t)]
    R = [rows(u) for u in U]
    trim = kind in ('suv', 'pickup')
    for (a, p), (b, q) in zip(zip(U, R), zip(U[1:], R[1:])):
        for s in (-1, 1):
            for i in range(4):
                c, f = col, 'paint'
                end = (a + b) / 2
                if i == 2 and end > h - 0.42:
                    c, f = LAMP, 'lens'
                elif i == 2 and end < -h + 0.42:
                    c, f = TAIL, 'lens'
                elif i == 0 and (trim or abs(end) < h - 0.42):
                    c, f = hexc(0x2a2c2e) if trim else tuple(v * 0.55 for v in col), 'plain'
                put(m, [(a, s * p[i][0], p[i][1]), (b, s * q[i][0], q[i][1]), (b, s * q[i + 1][0], q[i + 1][1]), (a, s * p[i + 1][0], p[i + 1][1])], (0, s, 0.4 if i == 3 else 0), f, c)
        if b <= ub0 + 0.01 or a >= ub1 - 0.01:  # bonnet and boot, a little higher in the middle
            bed = kind == 'pickup' and b <= ub0 + 0.01 and a > -h + 0.03
            for s in (-1, 1):
                w0, w1, t0, t1 = p[4][0], q[4][0], p[4][1], q[4][1]
                if bed:
                    i0, i1 = w0 - 0.08, w1 - 0.08
                    put(m, [(a, s * w0, t0), (b, s * w1, t1), (b, s * i1, t1), (a, s * i0, t0)], (0, 0, 1), 'paint', col)
                    put(m, [(a, s * i0, t0), (b, s * i1, t1), (b, s * i1, 0.83), (a, s * i0, 0.83)], (0, -s, 0), 'plain', BLACK)
                    put(m, [(a, s * i0, 0.83), (b, s * i1, 0.83), (b, 0, 0.83), (a, 0, 0.83)], (0, 0, 1), 'plain', hexc(0x2a2c2e))
                    continue
                put(m, [(a, s * w0, t0), (b, s * w1, t1), (b, s * w1 * 0.55, t1 + 0.03), (a, s * w0 * 0.55, t0 + 0.03)], (0, 0, 1), 'paint', col)
                put(m, [(a, s * w0 * 0.55, t0 + 0.03), (b, s * w1 * 0.55, t1 + 0.03), (b, 0, t1 + 0.038), (a, 0, t0 + 0.038)], (0, 0, 1), 'paint', col)
    if kind == 'pickup':
        put(m, [(ub0, -W * 0.9, 0.7), (ub0, W * 0.9, 0.7), (ub0, W * 0.9, top(ub0) + 0.03), (ub0, -W * 0.9, top(ub0) + 0.03)], (-1, 0, 0), 'paint', col)
        put(m, [(-h + 0.05, -0.7, 0.83), (-h + 0.05, 0.7, 0.83), (-h + 0.05, 0.7, 1.08), (-h + 0.05, -0.7, 1.08)], (1, 0, 0), 'plain', BLACK)
    # nose and tail
    for s, r, u in ((-1, R[0], -h), (1, R[-1], h)):
        for i in range(3):
            a, b = r[i], r[i + 1]
            lit = i == 2
            for v0, v1, c, f in ((-1, -0.58, (LAMP if s > 0 else TAIL) if lit else col, 'lens' if lit else 'paint'), (-0.58, 0.58, (BLACK if lit and s > 0 else col), 'plain' if lit and s > 0 else 'paint'), (0.58, 1, (LAMP if s > 0 else TAIL) if lit else col, 'lens' if lit else 'paint')):
                if i == 0:
                    c, f = hexc(0x232527), 'plain'
                put(m, [(u, a[0] * v0, a[1]), (u, a[0] * v1, a[1]), (u, b[0] * v1, b[1]), (u, b[0] * v0, b[1])], (s, 0, 0), f, c)
        a, b = r[3], r[4]
        put(m, [(u, -a[0], a[1]), (u, a[0], a[1]), (u, b[0], b[1]), (u, b[0] * 0.55, b[1] + 0.03), (u, 0, b[1] + 0.038), (u, -b[0] * 0.55, b[1] + 0.03), (u, -b[0], b[1])], (s, 0, 0.3), 'paint', col)
        z = 0.44 if s > 0 else 0.66 if top(-h) > 0.95 else 0.5
        put(m, [(u + s * 0.012, -0.26, z), (u + s * 0.012, 0.26, z), (u + s * 0.012, 0.26, z + 0.11), (u + s * 0.012, -0.26, z + 0.11)], (s, 0, 0), 'plain', PLATE)
    # the wells of the wheels
    for a in K['axles']:
        A = [a + ra * math.cos(math.radians(t)) for t in (0, 25, 60, 90, 120, 155, 180)]
        for s in (-1, 1):
            for p, q in zip(A, A[1:]):
                zp, zq = (zb if abs(abs(v - a) - ra) < 1e-6 else K['r'] + math.sqrt(ra * ra - (v - a) ** 2) for v in (p, q))
                put(m, [(p, s * W * 0.985, zp), (q, s * W * 0.985, zq), (q, s * 0.5, zq), (p, s * 0.5, zp)], (0, 0, -1), 'plain', BLACK)
            put(m, [(a - ra, s * 0.62, zb), (a + ra, s * 0.62, zb), (a + ra * 0.7, s * 0.62, K['r'] + ra * 0.72), (a - ra * 0.7, s * 0.62, K['r'] + ra * 0.72)], (0, s, 0), 'plain', BLACK)
            wheel(m, a, s * (W - 0.015), s, K['r'], spokes=6 if trim else 5)
    # the cabin
    H, wb, wr = K['H'], W * 0.90, W * (0.80 if kind in ('van', 'suv', 'pickup') else 0.72)
    zf, zr = top(ub1) + 0.036, top(ub0) + 0.036
    zs = K['belt'] - 0.01
    side = lambda s, u, t: (u, s * (wb + (wr - wb) * t), zs + (H - 0.05 - zs) * t)
    edge = lambda t, front: (ub1 + (ur1 - ub1) * t) if front else (ub0 + (ur0 - ub0) * t)
    for s in (-1, 1):
        put(m, [side(s, ub0, 0), side(s, ub1, 0), side(s, ur1, 1), side(s, ur0, 1)], (0, s, 0.2), 'paint', col)
        cuts = [None] + sorted(K['posts'], reverse=True) + [None]
        for f, b in zip(cuts, cuts[1:]):
            if kind == 'van' and b is None:
                continue  # sheet metal behind the second window
            t0, t1, o = 0.10, 0.90, 0.007
            g = lambda t, c, front: c if c is not None else edge(t, front) + (-0.09 if front else 0.09)
            q = []
            for t, c, fr, d in ((t0, b, False, 0.04), (t0, f, True, -0.04), (t1, f, True, -0.04), (t1, b, False, 0.04)):
                p = side(s, g(t, c, fr) + (d if c is not None else 0), t)
                q.append((p[0], p[1] + s * o, p[2] + o * 0.4))
            if q[1][0] - q[0][0] > 0.1:
                put(m, q, (0, s, 0.2), 'pane', PANE)
        # mirrors
        u = ub1 - 0.18
        rbox(m, u - 0.07, u + 0.08, *sorted((s * (wb + 0.02), s * (W + 0.14))), zs + 0.05, zs + 0.2, 0.03, 'paint', col if not trim else BLACK, under=True)
    # roof with rounded sides; its ends bow out with the glass
    wm, mid = wr * 0.9, (ur0 + ur1) / 2
    line = lambda u, z, bow: [(u, wr, H - 0.05), (u + bow * 0.3, wm, z + 0.008), (u + bow, 0, z + 0.022)]
    T0, TM, T1 = line(ur0, H - 0.05, -0.028), line(mid, H - 0.012, 0), line(ur1, H - 0.04, 0.028)
    for A, B in ((T0, TM), (TM, T1)):
        for s in (-1, 1):
            f = lambda p: (p[0], p[1] * s, p[2])
            put(m, [f(A[0]), f(B[0]), f(B[1]), f(A[1])], (0, s * 0.6, 1), 'paint', col)
            put(m, [f(A[1]), f(B[1]), f(B[2]), f(A[2])], (0, 0, 1), 'paint', col)
    for u, z, T, s, out in ((ub1, zf, T1, 1, (1, 0, 0.7)), (ub0, zr, T0, -1, (-1, 0, 0.5))):
        for k in (-1, 1):
            e = [(u, k * wb, zs), (u + 0.07 * s, 0, z), T[2], (T[0][0], k * wr, T[0][2])]
            put(m, e, out, 'paint', col)
            put(m, [e[2], (T[1][0], k * wm, T[1][2]), e[3]], out, 'paint', col)
            L = lambda a, b, t_: tuple(a[i] + (b[i] - a[i]) * t_ for i in range(3))
            lo0, hi0 = (0.10, 0.93) if s > 0 else (0.16 if kind != 'sedan' else 0.08, 0.90)
            p, q = L(L(e[0], e[3], lo0), L(e[1], e[2], lo0), 0.09), L(e[1], e[2], lo0)
            r_, w_ = L(e[1], e[2], hi0), L(L(e[0], e[3], hi0), L(e[1], e[2], hi0), 0.09)
            g = [(v[0] + s * 0.009, v[1], v[2] + 0.007) for v in (p, q, r_, w_)]
            put(m, g, out, 'pane', PANE)
    # seams of the doors and their handles
    at = {round(u, 3): r for u, r in zip(U, R)}
    for u in K['doors']:
        r = at.get(round(u, 3))
        if not r or foot(u) > 0.5:
            continue
        for s in (-1, 1):
            for a, b in zip(r[:3], r[1:4]):
                put(m, [(u - 0.006, s * (a[0] + 0.003), a[1]), (u + 0.006, s * (a[0] + 0.003), a[1]), (u + 0.006, s * (b[0] + 0.003), b[1]), (u - 0.006, s * (b[0] + 0.003), b[1])], (0, s, 0), 'plain', SEAM)
    for u in K['doors'][:2]:
        for s in (-1, 1):
            z = K['belt'] - 0.14
            m.box(u + 0.08, u + 0.26, *sorted((s * (W * 0.955), s * (W * 0.99 + 0.02))), z, z + 0.03, 'metal', STEEL if not trim else BLACK, 0, 'bd' if s > 0 else 'fd')
    # far off: a body and a cabin that narrows
    c, sn = 0.0, 0.0
    P = lambda u, v, z: (u, v, z)
    q0, q1 = K['nose'], K['tail']
    lq = lambda pts, out: lowput(m, pts, out)
    B = [(-h, 0.22), (h, 0.22), (h, q0), (ub1, K['cowl']), (ub0, q1), (-h, q1 - 0.04)]
    for s in (-1, 1):
        lq([(a, s * W * 0.97, z) for a, z in B], (0, s, 0))
        lq([(ub0, s * W * 0.93, zs), (ub1, s * W * 0.93, zs), (ur1, s * wr, H - 0.02), (ur0, s * wr, H - 0.02)], (0, s, 0))
    for a, b, o in ((B[1], B[2], (1, 0, 0)), (B[2], B[3], (0, 0, 1)), (B[4], B[5], (0, 0, 1)), (B[5], B[0], (-1, 0, 0))):
        lq([(a[0], -W * 0.97, a[1]), (a[0], W * 0.97, a[1]), (b[0], W * 0.97, b[1]), (b[0], -W * 0.97, b[1])], o)
    lq([(ub1, -W * 0.93, zs), (ub1, W * 0.93, zs), (ur1, wr, H - 0.02), (ur1, -wr, H - 0.02)], (1, 0, 0.5))
    lq([(ub0, -W * 0.93, zs), (ub0, W * 0.93, zs), (ur0, wr, H - 0.02), (ur0, -wr, H - 0.02)], (-1, 0, 0.5))
    lq([(ur0, -wr, H - 0.02), (ur1, -wr, H - 0.02), (ur1, wr, H - 0.02), (ur0, wr, H - 0.02)], (0, 0, 1))
    m.at()


def lowput(m, pts, out, k=1.0):
    a, b, c = pts[0], pts[1], pts[2]
    e, f = [b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)]
    d = (e[1] * f[2] - e[2] * f[1]) * out[0] + (e[2] * f[0] - e[0] * f[2]) * out[1] + (e[0] * f[1] - e[1] * f[0]) * out[2]
    m.lowq(pts if d < 0 else pts[::-1], k)


def cars(m, seed):  # eight places in a car park, six or seven of them taken
    m.size = 256
    m.at()
    w = 8 * 2.6
    m.poly([(-w / 2, 2.6, 0.04), (w / 2, 2.6, 0.04), (w / 2, -2.6, 0.04), (-w / 2, -2.6, 0.04)], 'concrete', hexc(0x4b4d50))
    m.lowq([(-w / 2, 2.6, 0.04), (w / 2, 2.6, 0.04), (w / 2, -2.6, 0.04), (-w / 2, -2.6, 0.04)], 0.4)
    for i in range(9):
        x = -w / 2 + 2.6 * i
        m.box(max(-w / 2, x - 0.06), min(w / 2, x + 0.06), -2.6, 2.6, 0.04, 0.06, 'plain', WHITE, 0, 'dlrfb')
    r = random.Random(seed)
    free = r.sample(range(1, 7), 1 if seed % 2 else 2)
    bag = (['sedan', 'suv', 'hatch', 'van', 'sedan', 'suv', 'hatch', 'pickup'] * 2)[seed % 5:][:8]
    r.shuffle(bag)
    cols = r.sample(CAR, 8)
    for i in range(8):
        if i not in free:
            k = bag[i]
            car(m, -w / 2 + 2.6 * (i + 0.5) + r.uniform(-0.1, 0.1), r.uniform(-0.12, 0.12), r.random() < 0.35, k, hexc(0xe8e9e8) if k == 'van' else cols[i])


# ---------- lorries
def cab(m, u0, u1, W, z0, z1, col, paint=0):
    """a lorry's cab with its nose at u1"""
    rbox(m, u0, u1, -W, W, z0, z1, 0.1, 'paint', col, paint)
    zw0, zw1 = z0 + (z1 - z0) * 0.50, z1 - 0.16
    e = u1 + 0.012
    put(m, [(e, -W + 0.14, zw0), (e, W - 0.14, zw0), (e, W - 0.2, zw1), (e, -W + 0.2, zw1)], (1, 0, 0), 'pane', PANE)
    for a in (-0.45, 0.35):  # wipers
        m.bar((e + 0.02, a, zw0 + 0.02), (e + 0.02, a + 0.5, zw0 + 0.3), 0.025, 0.025, 'plain', BLACK)
    put(m, [(e, -W + 0.35, z0 + 0.42), (e, W - 0.35, z0 + 0.42), (e, W - 0.35, zw0 - 0.1), (e, -W + 0.35, zw0 - 0.1)], (1, 0, 0), 'plain', hexc(0x26282a))
    for i in range(3):
        z = z0 + 0.48 + i * (zw0 - z0 - 0.6) / 3
        m.box(e, e + 0.02, -W + 0.38, W - 0.38, z, z + 0.05, 'metal', STEEL, 0, 'bd')
    rbox(m, u1 - 0.12, u1 + 0.1, -W - 0.01, W + 0.01, z0 - 0.12, z0 + 0.24, 0.05, 'plain', hexc(0x34373a), under=True)
    for s in (-1, 1):
        a, b = sorted((s * (W - 0.12), s * (W - 0.45)))
        put(m, [(u1 + 0.108, a, z0 - 0.02), (u1 + 0.108, b, z0 - 0.02), (u1 + 0.108, b, z0 + 0.16), (u1 + 0.108, a, z0 + 0.16)], (1, 0, 0), 'lens', LAMP)
        o = s * (W + 0.008)
        put(m, [(u0 + 0.35, o, zw0 + 0.02), (u1 - 0.22, o, zw0 + 0.02), (u1 - 0.34, o, zw1), (u0 + 0.35, o, zw1)], (0, s, 0), 'pane', PANE)
        for u in (u0 + 0.26, u1 - 0.14):
            put(m, [(u - 0.01, o, z0 + 0.1), (u + 0.01, o, z0 + 0.1), (u + 0.01, o, z1 - 0.12), (u - 0.01, o, z1 - 0.12)], (0, s, 0), 'plain', SEAM)
        m.box(u0 + 0.36, u0 + 0.56, *sorted((o, o + s * 0.03)), zw0 - 0.16, zw0 - 0.11, 'plain', BLACK, 0, 'bd' if s > 0 else 'fd')
        m.bar((u1 - 0.1, s * W, zw1 - 0.05), (u1 + 0.08, s * (W + 0.2), zw1 - 0.05), 0.03, 0.03, 'plain', BLACK)
        rbox(m, u1 + 0.02, u1 + 0.12, *sorted((s * (W + 0.1), s * (W + 0.3))), zw0 + 0.12, zw1 - 0.02, 0.02, 'plain', BLACK, under=True)
        m.box(u0 + 0.4, u1 - 0.4, *sorted((s * W, s * (W + 0.05))), z0 - 0.22, z0 - 0.16, 'metal', STEEL, 0, '')  # a step


def beacon(m, u, n, z):
    m.cyl(u, n, 0.11, 0.11, z, z + 0.05, 'plain', BLACK, 0, 8)
    m.cyl(u, n, 0.09, 0.07, z + 0.05, z + 0.2, 'sign', hexc(0xf0a020), 0, 8)


def chassis(m, a, b, W, axles, r=0.5, twin=()):
    for s in (-1, 1):
        m.box(a, b, *sorted((s * 0.36, s * 0.46)), r + 0.12, r + 0.36, 'plain', BLACK, 0, '')
        for u in axles:
            wheel(m, u, s * (W + 0.0), s, r, 0.56 if u in twin else 0.3, 16, heavy=True)
            m.box(u - r - 0.12, u + r + 0.12, *sorted((s * (W - 0.55), s * (W + 0.01))), 2 * r + 0.08, 2 * r + 0.12, 'plain', BLACK, 0, '')
    for u in axles:
        m.bar((u, -W + 0.2, r), (u, W - 0.2, r), 0.14, 0.14, 'plain', BLACK)


def rear(m, u, W, z):
    m.box(u - 0.06, u + 0.02, -W, W, z - 0.12, z + 0.12, 'plain', hexc(0x34373a), 0, '')
    for s in (-1, 1):
        a, b = sorted((s * (W - 0.05), s * (W - 0.38)))
        put(m, [(u - 0.068, a, z - 0.07), (u - 0.068, b, z - 0.07), (u - 0.068, b, z + 0.07), (u - 0.068, a, z + 0.07)], (-1, 0, 0), 'lens', TAIL)


def fuel(m):
    m.size = 256
    m.at()
    W, L = 1.25, 10.5
    chassis(m, -5.1, 4.6, W, (-3.9, -2.75, 3.75), 0.5, (-3.9, -2.75))
    cab(m, 2.95, 5.15, W, 0.75, 2.75, YEL)
    beacon(m, 4.0, 0, 2.75)
    # the tank: an oval with bulged ends, hoops, a walkway with a rail and hatches on top
    k, c, a, b = 20, 1.98, -5.0, 2.7
    P = [(math.cos(i / k * math.tau) * 1.22, math.sin(i / k * math.tau) * 0.98) for i in range(k)]
    col = hexc(0xe9ebea)
    for i in range(k):
        p, q = P[i], P[(i + 1) % k]
        o = (0, p[0] + q[0], p[1] + q[1])
        put(m, [(a, p[0], c + p[1]), (b, p[0], c + p[1]), (b, q[0], c + q[1]), (a, q[0], c + q[1])], o, 'paint', col)
        for u, s in ((a, -1), (b, 1)):
            put(m, [(u, p[0], c + p[1]), (u, q[0], c + q[1]), (u + s * 0.14, q[0] * 0.75, c + q[1] * 0.75), (u + s * 0.14, p[0] * 0.75, c + p[1] * 0.75)], (s, o[1] * 0.3, o[2] * 0.3), 'paint', col)
        for u in (-3.1, -1.2, 0.7):
            f = 1.012
            put(m, [(u, p[0] * f, c + p[1] * f), (u + 0.07, p[0] * f, c + p[1] * f), (u + 0.07, q[0] * f, c + q[1] * f), (u, q[0] * f, c + q[1] * f)], o, 'metal', STEEL)
        if abs(p[1] + q[1]) < 0.45:
            f = 1.006
            put(m, [(a + 0.2, p[0] * f, c + p[1] * f), (b - 0.2, p[0] * f, c + p[1] * f), (b - 0.2, q[0] * f, c + q[1] * f), (a + 0.2, q[0] * f, c + q[1] * f)], o, 'plain', BLUE)
    for u, s in ((a - 0.14, -1), (b + 0.14, 1)):
        put(m, [(u, p[0] * 0.75, c + p[1] * 0.75) for p in P], (s, 0, 0), 'paint', col)
    m.box(-4.6, 2.3, -0.35, 0.35, c + 0.97, c + 1.02, 'metal', STEEL, 0, 'd')
    for u in (-3.6, -1.6, 0.4):
        m.cyl(u, 0, 0.24, 0.24, c + 1.02, c + 1.12, 'metal', STEEL, 0, 10)
    for s in (-1, 1):
        for u in (-4.5, -2.8, -1.1, 0.6, 2.2):
            m.bar((u, s * 0.42, c + 0.92), (u, s * 0.42, c + 1.45), 0.035, 0.035, 'metal', YEL)
        m.bar((-4.5, s * 0.42, c + 1.45), (2.2, s * 0.42, c + 1.45), 0.035, 0.035, 'metal', YEL)
    for s in (-0.22, 0.22):  # the ladder
        m.bar((-5.25, s, 0.8), (-5.2, s, c + 1.45), 0.04, 0.04, 'metal', STEEL)
    for i in range(7):
        m.bar((-5.24, -0.22, 0.95 + i * 0.33), (-5.24, 0.22, 0.95 + i * 0.33), 0.03, 0.03, 'metal', STEEL)
    for s in (-1, 1):  # pump cabinet, hose reel, signs
        rbox(m, 0.2, 2.5, *sorted((s * 0.7, s * 1.22)), 0.5, 1.15, 0.04, 'plain', PALE, under=True)
        put(m, [(0.35, s * 1.228, 0.6), (1.3, s * 1.228, 0.6), (1.3, s * 1.228, 1.06), (0.35, s * 1.228, 1.06)], (0, s, 0), 'metal', STEEL)
        put(m, [(1.7 + math.cos(t * 0.5236) * 0.24, s * 1.23, 0.83 + math.sin(t * 0.5236) * 0.24) for t in range(12)], (0, s, 0), 'plain', BLACK)
        put(m, [(1.7 + math.cos(t * 0.5236) * 0.12, s * 1.234, 0.83 + math.sin(t * 0.5236) * 0.12) for t in range(12)], (0, s, 0), 'plain', RED)
        put(m, [(-4.6, s * 1.255, c - 0.13), (-4.3, s * 1.255, c - 0.13), (-4.3, s * 1.255, c + 0.17), (-4.6, s * 1.255, c + 0.17)], (0, s, 0), 'plain', AMBER)
    rear(m, -5.15, W, 0.7)
    m.lowbox(-5.2, 2.8, -1.22, 1.22, 0.9, 3.0, 1, True)
    m.lowbox(2.95, 5.2, -1.25, 1.25, 0.4, 2.75)
    m.lowbox(-5.1, 2.9, -1.1, 1.1, 0, 0.9, 1, False)


def bus(m):  # the low wide bus that takes people to the aircraft
    m.size = 256
    m.at()
    h, W, H = 6.8, 1.5, 2.95
    body = WHITE
    for s in (-1, 1):  # sides with room for the wheels
        for a, b in ((-h + 0.1, -5.2), (-4.0, 4.0), (5.2, h - 0.1)):
            put(m, [(a, s * W, 0.22), (b, s * W, 0.22), (b, s * W, 1.02), (a, s * W, 1.02)], (0, s, 0), 'plain', body, 2)
        for a in (-4.6, 4.6):
            put(m, [(a - 0.6, s * W, 0.82), (a + 0.6, s * W, 0.82), (a + 0.6, s * W, 1.02), (a - 0.6, s * W, 1.02)], (0, s, 0), 'plain', body, 2)
            m.box(a - 0.6, a + 0.6, *sorted((s * 0.9, s * (W - 0.01))), 0.2, 0.83, 'plain', BLACK, 0, 'dfblr' if s > 0 else 'dfblr')
            put(m, [(a - 0.6, s * 0.95, 0.2), (a + 0.6, s * 0.95, 0.2), (a + 0.6, s * 0.95, 0.82), (a - 0.6, s * 0.95, 0.82)], (0, s, 0), 'plain', BLACK)
            wheel(m, a, s * (W - 0.03), s, 0.42, 0.3, 16, heavy=True)
        put(m, [(-h + 0.1, s * (W - 0.004), 1.02), (h - 0.1, s * (W - 0.004), 1.02), (h - 0.1, s * (W - 0.004), 2.6), (-h + 0.1, s * (W - 0.004), 2.6)], (0, s, 0), 'pane', PANE)
        put(m, [(-h + 0.1, s * W, 1.0), (h - 0.1, s * W, 1.0), (h - 0.1, s * W, 1.1), (-h + 0.1, s * W, 1.1)], (0, s, 0), 'plain', body)
        for u in (-6.0, -5.0, -2.4, -0.8, 0.8, 2.4, 5.0, 6.0):
            m.box(u - 0.025, u + 0.025, *sorted((s * (W - 0.01), s * (W + 0.004))), 1.1, 2.6, 'plain', BLACK, 0, 'tdbr' if s > 0 else 'tdfr')
        for u in (-3.4, 0.0, 3.4):  # wide doors
            for a, b in ((u - 0.75, u - 0.02), (u + 0.02, u + 0.75)):
                o = s * (W + 0.012)
                put(m, [(a, o, 0.3), (b, o, 0.3), (b, o, 2.5), (a, o, 2.5)], (0, s, 0), 'plain', hexc(0x2f3235))
                put(m, [(a + 0.08, o + s * 0.004, 0.55), (b - 0.08, o + s * 0.004, 0.55), (b - 0.08, o + s * 0.004, 2.4), (a + 0.08, o + s * 0.004, 2.4)], (0, s, 0), 'pane', hexc(0x222a2e))
        m.bar((s * 0 + h - 0.05, s * (W - 0.1), 2.45), (h + 0.2, s * (W + 0.1), 2.3), 0.04, 0.04, 'plain', BLACK)
        rbox(m, h + 0.12, h + 0.22, *sorted((s * (W + 0.0), s * (W + 0.22))), 1.75, 2.25, 0.02, 'plain', BLACK, under=True)
    for s in (-1, 1):  # both ends alike: it is driven from either
        u0, u1 = s * (h - 0.1), s * (h + 0.06)
        for k in (-1, 1):
            put(m, [(u0, k * W, 0.22), (u0, k * W, 2.6), (u1, k * (W - 0.18), 2.6), (u1, k * (W - 0.18), 0.22)], (s * 0.6, k, 0), 'paint', body, 2)
        put(m, [(u1, -W + 0.18, 0.22), (u1, W - 0.18, 0.22), (u1, W - 0.18, 1.02), (u1, -W + 0.18, 1.02)], (s, 0, 0), 'plain', body, 2)
        put(m, [(u1, -W + 0.18, 1.02), (u1, W - 0.18, 1.02), (u1, W - 0.18, 2.6), (u1, -W + 0.18, 2.6)], (s, 0, 0), 'pane', PANE)
        rbox(m, *sorted((s * (h - 0.05), s * (h + 0.14))), -W + 0.1, W - 0.1, 0.22, 0.5, 0.05, 'plain', hexc(0x34373a), under=True)
        for k in (-1, 1):
            a, b = sorted((k * (W - 0.3), k * (W - 0.65)))
            put(m, [(u1 + s * 0.012, a, 0.66), (u1 + s * 0.012, b, 0.66), (u1 + s * 0.012, b, 0.84), (u1 + s * 0.012, a, 0.84)], (s, 0, 0), 'lens', LAMP if s > 0 else TAIL)
        put(m, [(u1 + s * 0.012, -0.8, 2.3), (u1 + s * 0.012, 0.8, 2.3), (u1 + s * 0.012, 0.8, 2.52), (u1 + s * 0.012, -0.8, 2.52)], (s, 0, 0), 'plain', AMBER)
    rbox(m, -h - 0.06, h + 0.06, -W, W, 2.55, H, 0.12, 'paint', body, under=True)
    for u in (-3.5, 2.0):
        rbox(m, u, u + 2.2, -0.85, 0.85, H - 0.02, H + 0.22, 0.06, 'plain', PALE)
    beacon(m, 5.8, 0, H)
    m.lowbox(-h, h, -W, W, 0.15, H)


def tugs(m):  # a tractor with three carts of luggage
    m.size = 256
    m.at()
    # tractor: bonnet in front, seat behind, a canopy on four posts
    rbox(m, 5.75, 7.2, -0.72, 0.72, 0.32, 1.02, 0.08, 'paint', WHITE)
    rbox(m, 4.25, 5.75, -0.75, 0.75, 0.32, 0.62, 0.05, 'paint', WHITE)
    m.box(7.2, 7.3, -0.78, 0.78, 0.3, 0.5, 'plain', BLACK, 0, '')
    put(m, [(7.212, -0.4, 0.58), (7.212, 0.4, 0.58), (7.212, 0.4, 0.86), (7.212, -0.4, 0.86)], (1, 0, 0), 'plain', BLACK)
    for s in (-1, 1):
        a, b = sorted((s * 0.44, s * 0.64))
        put(m, [(7.214, a, 0.66), (7.214, b, 0.66), (7.214, b, 0.84), (7.214, a, 0.84)], (1, 0, 0), 'lens', LAMP)
        put(m, [(4.24, a, 0.46), (4.24, b, 0.46), (4.24, b, 0.58), (4.24, a, 0.58)], (-1, 0, 0), 'lens', TAIL)
        rbox(m, 4.55, 5.0, *sorted((s * 0.12, s * 0.62)), 0.62, 0.8, 0.04, 'plain', BLACK)
        rbox(m, 4.45, 4.58, *sorted((s * 0.12, s * 0.62)), 0.7, 1.3, 0.04, 'plain', BLACK)
        m.bar((5.8, s * 0.68, 1.0), (5.62, s * 0.68, 2.0), 0.05, 0.05, 'metal', BLACK)
        m.bar((4.35, s * 0.68, 0.6), (4.4, s * 0.68, 2.0), 0.05, 0.05, 'metal', BLACK)
        for u, r in ((4.8, 0.34), (6.65, 0.3)):
            wheel(m, u, s * 0.82, s, r, 0.2, 12, heavy=True)
    sheet(m, [(5.80, -0.64, 1.04), (5.80, 0.64, 1.04), (5.64, 0.64, 1.94), (5.64, -0.64, 1.94)], (1, 0, 0.2), 'pane', hexc(0x3a4850))
    m.bar((5.75, 0.36, 0.95), (5.45, 0.36, 1.12), 0.04, 0.04, 'plain', BLACK)
    m.cyl(5.42, 0.36, 0.17, 0.17, 1.1, 1.13, 'plain', BLACK, 0, 10)
    rbox(m, 4.2, 5.8, -0.76, 0.76, 1.99, 2.09, 0.04, 'plain', WHITE, 2, under=True)
    beacon(m, 4.6, 0, 2.09)
    r = random.Random(4)
    BAG = [RED, BLUE, hexc(0x2b2d30), hexc(0x5a4632), hexc(0x47604a), hexc(0x8a8d90), hexc(0x1d2a3d), hexc(0x6b2a45), hexc(0xb58a3c)]
    for k in range(3):
        x = 1.0 - k * 3.4
        m.box(x, x + 2.8, -0.75, 0.75, 0.5, 0.6, 'metal', STEEL, 0, '')
        m.box(x + 0.1, x + 2.7, -0.3, 0.3, 0.36, 0.5, 'plain', BLACK, 0, 't')
        for s in (-1, 1):  # a roof with a fall to both sides, and curtains drawn back
            put(m, [(x - 0.05, 0, 2.02), (x + 2.85, 0, 2.02), (x + 2.85, s * 0.82, 1.88), (x - 0.05, s * 0.82, 1.88)], (0, s * 0.2, 1), 'plain', WHITE, 2)
            put(m, [(x - 0.05, 0, 2.0), (x + 2.85, 0, 2.0), (x + 2.85, s * 0.82, 1.86), (x - 0.05, s * 0.82, 1.86)], (0, 0, -1), 'plain', hexc(0x55585a))
            put(m, [(x - 0.05, s * 0.82, 1.76), (x + 2.85, s * 0.82, 1.76), (x + 2.85, s * 0.82, 1.88), (x - 0.05, s * 0.82, 1.88)], (0, s, 0), 'plain', WHITE, 2)
            for a, b in ((x + 0.02, x + 0.24), (x + 2.56, x + 2.78)):
                sheet(m, [(a, s * 0.76, 0.62), (b, s * 0.76, 0.62), (b, s * 0.8, 1.86), (a, s * 0.8, 1.86)], (0, s, 0), 'plain', hexc(0x3c4f68))
            m.bar((x, s * 0.76, 1.2), (x + 2.8, s * 0.76, 1.2), 0.025, 0.025, 'metal', STEEL)
        for u, s in ((x - 0.02, -1), (x + 2.82, 1)):
            sheet(m, [(u, -0.76, 0.6), (u, 0.76, 0.6), (u, 0.76, 1.86), (u, 0, 2.0), (u, -0.76, 1.86)], (s, 0, 0), 'plain', hexc(0x8d9396) if s < 0 else hexc(0x3c4f68))
        for a in (x + 0.02, x + 2.78):
            for b in (-0.74, 0.74):
                m.bar((a, b, 0.6), (a, b, 1.88), 0.05, 0.05, 'metal', STEEL)
        m.bar((x + 2.8, 0, 0.45), (x + 3.42, 0, 0.45), 0.07, 0.07, 'metal', BLACK)
        for j in range(3):  # cases of all sizes, some on edge
            a = x + 0.28
            while a < x + 2.3:
                w = r.uniform(0.3, 0.62)
                if a + w > x + 2.52 or (j == 2 and r.random() < 0.55):
                    a += w
                    if j == 2:
                        continue
                    break
                z, c = 0.61 + j * 0.37, r.choice(BAG)
                for s in (-1, 1):
                    rbox(m, a, a + w - 0.03, *sorted((s * 0.03, s * r.uniform(0.6, 0.7))), z, z + r.uniform(0.3, 0.36), 0.04, 'plain', c if s > 0 else r.choice(BAG))
                a += w
        for s in (-1, 1):
            for u in (x + 0.5, x + 2.3):
                wheel(m, u, s * 0.78, s, 0.2, 0.12, 10, heavy=True)
        m.lowbox(x, x + 2.8, -0.8, 0.8, 0.2, 1.98)
    m.lowbox(4.25, 7.2, -0.76, 0.76, 0.2, 1.0)
    for s in (-1, 1):
        lowput(m, [(4.3, s * 0.72, 1.0), (5.8, s * 0.72, 1.0), (5.62, s * 0.72, 2.05), (4.3, s * 0.72, 2.05)], (0, s, 0))
    lowput(m, [(4.2, -0.76, 2.06), (5.75, -0.76, 2.06), (5.75, 0.76, 2.06), (4.2, 0.76, 2.06)], (0, 0, 1))


def stairs(m):  # passenger stairs on a lorry; the cab looks towards -u, the steps climb towards +u
    m.size = 256
    m.at(0, 0, 0, 180)
    chassis(m, -3.6, 3.7, 1.05, (-2.8, 3.1), 0.42)
    cab(m, 2.55, 4.2, 1.1, 0.62, 2.15, WHITE, 2)
    m.at()
    n, a, b, z0, z1 = 16, -3.2, 2.7, 1.0, 3.55
    # over the cab the flight starts from a short ladder of its own at the side of the chassis
    f = lambda u: z0 + (z1 - z0) * (u - a) / (b - a)
    m.box(-2.4, 3.9, -1.0, 1.0, 0.8, 0.92, 'metal', hexc(0x6e7478), 0, '')
    for i in range(n):
        u, w = a + (b - a) * i / n, (b - a) / n
        z = f(u + w)
        m.box(u, u + w + 0.04, -0.78, 0.78, z - 0.05, z, 'metal', STEEL, 0, '')
        put(m, [(u, -0.78, z - 0.035), (u, 0.78, z - 0.035), (u, 0.78, z + 0.002), (u, -0.78, z + 0.002)], (-1, 0, 0), 'plain', YEL)
    m.box(b, 4.7, -0.95, 0.95, z1 - 0.12, z1, 'metal', STEEL, 0, '')
    m.box(4.7, 4.86, -0.95, 0.95, z1 - 0.16, z1 + 0.04, 'plain', BLACK, 0, '')
    for s in (-1, 1):
        o = s * 0.82
        # the stringer, and panes of milky plastic under the handrail
        sheet(m, [(a, o, f(a) - 0.22), (b, o, z1 - 0.22), (b, o, z1 + 0.06), (a, o, f(a) + 0.06)], (0, s, 0), 'plain', WHITE, 2, 0.02)
        for i in range(5):
            u0, u1 = a + 0.1 + (b - a) * i / 5, a + (b - a) * (i + 1) / 5 - 0.06
            sheet(m, [(u0, o, f(u0) + 0.14), (u1, o, f(u1) + 0.14), (u1, o, f(u1) + 0.86), (u0, o, f(u0) + 0.86)], (0, s, 0), 'plain', hexc(0xc9d2d6))
        for u0, u1 in ((b + 0.08, 3.65), (3.75, 4.6)):
            sheet(m, [(u0, s * 0.92, z1 + 0.12), (u1, s * 0.92, z1 + 0.12), (u1, s * 0.92, z1 + 0.95), (u0, s * 0.92, z1 + 0.95)], (0, s, 0), 'plain', hexc(0xc9d2d6))
        for i in range(6):
            u = a + 0.04 + (b - a - 0.04) * i / 5
            m.bar((u, o, f(u)), (u, o, f(u) + 1.0), 0.045, 0.045, 'metal', STEEL)
        m.bar((a, o, f(a) + 1.0), (b, o, z1 + 1.0), 0.06, 0.06, 'metal', STEEL)
        m.bar((b, s * 0.92, z1 + 1.05), (4.68, s * 0.92, z1 + 1.05), 0.06, 0.06, 'metal', STEEL)
        for u in (b, 3.7, 4.66):
            m.bar((u, s * 0.92, z1), (u, s * 0.92, z1 + 1.05), 0.05, 0.05, 'metal', STEEL)
        for p, q in (((-0.9, 0.9), (3.6, z1 - 0.12)), ((3.6, 0.9), (-0.4, f(-0.4) - 0.2))):  # scissor arms that lift it
            m.bar((p[0], s * 0.62, p[1]), (q[0], s * 0.62, q[1]), 0.1, 0.1, 'metal', hexc(0x7b8186))
        for u in (-1.9, 3.5):  # feet
            m.bar((u, s * 1.12, 0.05), (u, s * 1.12, 0.85), 0.1, 0.1, 'metal', YEL)
            m.box(u - 0.16, u + 0.16, *sorted((s * 0.98, s * 1.28)), 0, 0.05, 'plain', BLACK, 0, 'd')
    rear(m, 3.95, 1.0, 0.72)
    m.lowbox(-2.5, 4.0, -1.0, 1.0, 0.1, 0.95)
    m.lowbox(-4.2, -2.55, -1.1, 1.1, 0.1, 2.15)
    for s in (-1, 1):
        lowput(m, [(-2.5, s * 0.85, 0.95), (2.7, s * 0.85, 0.95), (4.7, s * 0.85, 3.4), (4.7, s * 0.85, 4.6), (2.7, s * 0.85, 4.6), (-3.2, s * 0.85, 2.0), (-3.2, s * 0.85, 0.95)], (0, s, 0))
    lowput(m, [(-3.2, -0.8, 1.05), (2.7, -0.8, 3.55), (2.7, 0.8, 3.55), (-3.2, 0.8, 1.05)], (-0.3, 0, 1))
    lowput(m, [(2.7, -0.9, 3.55), (4.7, -0.9, 3.55), (4.7, 0.9, 3.55), (2.7, 0.9, 3.55)], (0, 0, 1))


def engine(m, x, n, deg):  # a fire engine
    m.at(x, -n, 0, -deg)
    W = 1.4
    chassis(m, -4.6, 4.4, W, (-3.2, -1.9, 3.1), 0.62, (-3.2, -1.9))
    cab(m, 1.7, 4.7, W, 0.85, 3.0, RED)
    rbox(m, -4.75, 1.55, -W, W, 1.35, 3.2, 0.08, 'paint', RED, under=True)
    m.box(-0.9, 1.5, -W, W, 0.7, 1.4, 'plain', RED, 0, 'd')
    for s in (-1, 1):
        o = s * (W + 0.01)
        for i in range(4):  # roller shutters
            a = -4.5 + i * 1.5
            put(m, [(a, o, 1.65), (a + 1.35, o, 1.65), (a + 1.35, o, 2.85), (a, o, 2.85)], (0, s, 0), 'metal', hexc(0xb9bec2))
            for j in range(5):
                z = 1.85 + j * 0.2
                put(m, [(a, o + s * 0.004, z), (a + 1.35, o + s * 0.004, z), (a + 1.35, o + s * 0.004, z + 0.02), (a, o + s * 0.004, z + 0.02)], (0, s, 0), 'plain', hexc(0x74797d))
        put(m, [(-4.7, o, 1.42), (1.5, o, 1.42), (1.5, o, 1.6), (-4.7, o, 1.6)], (0, s, 0), 'plain', YEL)
        put(m, [(1.75, o + s * 0.002, 1.3), (4.5, o + s * 0.002, 1.3), (4.5, o + s * 0.002, 1.5), (1.75, o + s * 0.002, 1.5)], (0, s, 0), 'plain', YEL)
        for i in range(8):
            u = -4.2 + i * 0.7
            if s > 0:
                m.bar((u, -0.95, 3.32), (u, -0.45, 3.32), 0.04, 0.04, 'metal', STEEL)
        m.bar((-4.6, -0.7 + s * 0.25, 3.32), (1.4, -0.7 + s * 0.25, 3.32), 0.06, 0.06, 'metal', STEEL)
    rbox(m, 2.3, 2.7, -0.95, 0.95, 3.0, 3.18, 0.04, 'lens', hexc(0x2146b0))
    m.cyl(3.7, 0, 0.16, 0.12, 3.0, 3.3, 'metal', STEEL, 0, 10)
    m.bar((3.7, 0, 3.3), (4.7, 0, 3.45), 0.13, 0.13, 'metal', STEEL)
    rear(m, -4.75, W, 1.0)
    m.at()
