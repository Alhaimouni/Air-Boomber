"""Builds every ship, bakes the shade into its corners and writes img/ships/ships.bin.gz.

    python tools/ships/build.py [name ...]   # names: only rebuild these, the others stay as they are (kept in /tmp)
"""
import sys, os, json, gzip, struct, pickle, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import kit, ships, carrier

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'img', 'ships')
TMP = os.environ.get('SHIPS_TMP', '/tmp/ships'); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)


def rays(n):
    R = []
    for i in range(n):
        z = math.sqrt((i + 0.5) / n); a = i * 2.399963; s = math.sqrt(1 - z * z); R.append((math.cos(a) * s, math.sin(a) * s, z))
    return R
RAYS = rays(44)


def bake(s):
    t0 = time.time(); V, N, K, tris = [], [], [], ([], [], [])
    idx = {}; BV, BF = [], []
    for pts, col, surf, lv, nor in s.faces:
        c = kit.cross(kit.sub(pts[1], pts[0]), kit.sub(pts[2], pts[0]))
        if kit.ln(c) < 1e-9 and len(pts) > 3: c = kit.cross(kit.sub(pts[2], pts[0]), kit.sub(pts[3], pts[0]))
        if nor:
            m = [sum(q[i] for q in nor) for i in range(3)]
            if kit.dot(c, m) > 0: pts, nor = pts[::-1], nor[::-1]
        else:
            nor = [kit.mul(kit.unit(c), -1)] * len(pts)
        ids = []
        for p, n in zip(pts, nor):
            k = (round(p[0], 2), round(p[1], 2), round(p[2], 2), round(n[0], 1), round(n[1], 1), round(n[2], 1), col, surf)
            if k not in idx:
                idx[k] = len(V); V.append(p); N.append(n); K.append((col, surf))
            ids.append(idx[k])
        for i in range(1, len(ids) - 1):
            if len({ids[0], ids[i], ids[i + 1]}) == 3: tris[lv].append((ids[0], ids[i], ids[i + 1]))
        if surf != 3:
            b = len(BV); BV += [Vector(p) for p in pts]; BF.append(list(range(b, b + len(pts))))
    tree = BVHTree.FromPolygons(BV, BF)
    far = min(30.0, 6 + s.size * 0.12); ao = np.ones(len(V)); memo = {}
    for i, (p, n) in enumerate(zip(V, N)):
        k = (round(p[0], 1), round(p[1], 1), round(p[2], 1), round(n[0], 1), round(n[1], 1), round(n[2], 1))
        if k in memo: ao[i] = memo[k]; continue
        nn = Vector(n).normalized(); a = Vector((0, 0, 1)) if abs(nn.z) < 0.9 else Vector((1, 0, 0)); u = nn.cross(a).normalized(); v = nn.cross(u)
        o = Vector(p) + nn * 0.09; sh = 0.0
        for r in RAYS:
            d = u * r[0] + v * r[1] + nn * r[2]; h = tree.ray_cast(o, d, far)
            if h[0] is not None: sh += (1 - h[3] / far) ** 0.7
            elif d.y < -0.05 and p[1] >= 0: sh += 0.25 * -d.y  # dark water below
        ao[i] = memo[k] = 1 - sh / len(RAYS)
    V, N = np.array(V), np.array(N); V[:, 2] *= -1; N[:, 2] *= -1
    step = 32000 / max(np.abs(V).max(), 1)
    step = min(step, 1000.0)
    P = np.zeros((len(V), 4), '<i2'); P[:, :3] = np.round(V * step)
    Q = np.zeros((len(V), 4), 'i1'); Q[:, :3] = np.round(N / np.linalg.norm(N, axis=1)[:, None] * 127); Q[:, 3] = [k[1] for k in K]
    A = np.zeros((len(V), 4), 'u1'); A[:, :3] = np.round(np.array([k[0] for k in K]) * 255); A[:, 3] = np.round(np.clip(ao, 0, 1) * 255)
    X = np.array(tris[0] + tris[1] + tris[2], '<u4').ravel()
    c = [len(tris[0]) * 3, (len(tris[0]) + len(tris[1])) * 3, len(X)]
    b = [V.min(0).tolist(), V.max(0).tolist()]
    print('%-10s %6d corners %6d %6d %6d triangles  %.0f s' % (s.name, len(V), c[0] // 3, (c[1] - c[0]) // 3, (c[2] - c[1]) // 3, time.time() - t0), flush=True)
    return dict(name=s.name, step=step, n=len(V), cut=c, box=[[round(q, 2) for q in r] for r in b], lamps=[[round(q, 2) for q in l] for l in s.lamps], marks=getattr(s, 'marks', {})), P.tobytes(), Q.tobytes(), A.tobytes(), X


def main():
    only = [a for a in sys.argv[1:] if not a.startswith('-')]; L = []
    for name, fn in list(ships.ALL.items()) + [('carrier', carrier.carrier)]:
        f = os.path.join(TMP, name + '.pkl')
        if only and name not in only and os.path.exists(f): L.append(pickle.load(open(f, 'rb'))); continue
        s = fn(); s.size = max(abs(q) for p in s.faces for v in p[0] for q in v) * 2; r = bake(s); pickle.dump(r, open(f, 'wb')); L.append(r)
    head, blob = [], b''
    def put(b):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += b; return o
    for h, P, Q, A, X in L:
        x = X.astype('<u2') if h['n'] < 65536 else X
        h = dict(h, pos=put(P), nor=put(Q), col=put(A), idx=put(x.tobytes()), big=int(h['n'] >= 65536)); head.append(h)
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    data = gzip.compress(struct.pack('<I', len(j)) + j + blob, 9, mtime=0); open(os.path.join(OUT, 'ships.bin'), 'wb').write(data); print('ships.bin %.2f MB' % (len(data) / 1e6))


main()
