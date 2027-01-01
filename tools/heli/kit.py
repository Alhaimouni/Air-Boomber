# Shapes for the helicopters. Stations: x to the right, y up from the ground, s back from the nose, in metres.
# The body is one closed field (lofts that run into each other, flat panes cut from it), turned into a mesh and thinned out in Blender;
# everything that is bolted on is a Blender mesh of its own.
import math
import numpy as np
import bpy, bmesh
from concurrent.futures import ThreadPoolExecutor
from mathutils import Matrix, Vector
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes


# ---------- fields
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def loft(rows, k=0.02):
    """rows: station, bottom, top, half width, height of the widest point (0 bottom, 1 top), squareness above, squareness below[, sideways centre]"""
    R = np.array([list(r) + [0] * (8 - len(r)) for r in rows], float)
    f = PchipInterpolator(R[:, 0], R[:, 1:], axis=0)
    s0, s1 = R[0, 0], R[-1, 0]

    def d(x, y, s, mirror=True):
        q = f(np.clip(s, s0, s1))
        y0, y1, hw, m, nt, nb, cx = (q[..., i] for i in range(7))
        ym = y0 + (y1 - y0) * m
        up = y > ym
        h = np.maximum(np.where(up, y1 - ym, ym - y0), 1e-3)
        n = np.where(up, nt, nb)
        hw = np.maximum(hw, 1e-3)
        X = np.abs((np.abs(x) if mirror else x) - cx) / hw
        Y = np.abs(y - ym) / h
        X = np.maximum(X, 1e-6)
        Y = np.maximum(Y, 1e-6)
        F = (X ** n + Y ** n) ** (1 / n)
        gx = (X / F) ** (n - 1) / hw
        gy = (Y / F) ** (n - 1) / h
        e = (F - 1) / np.maximum(np.hypot(gx, gy), 0.7 / np.maximum(hw, h))
        return smax(e, np.maximum(s0 - s, s - s1), k)
    return d


def planes(L, k=0.03):
    """a convex body: list of (point, outward normal), both for the right side; x is mirrored"""
    N = [(np.array(p, float), np.array(n, float) / np.linalg.norm(n)) for p, n in L]

    def d(x, y, s):
        x = np.abs(x)
        o = None
        for p, n in N:
            e = (x - p[0]) * n[0] + (y - p[1]) * n[1] + (s - p[2]) * n[2]
            o = e if o is None else smax(o, e, k)
        return o
    return d


def capsule(a, b, ra, rb=None, mirror=True):
    a, b = np.array(a, float), np.array(b, float)
    rb = ra if rb is None else rb
    ab = b - a

    def d(x, y, s):
        x = np.abs(x) if mirror else x
        px, py, ps = x - a[0], y - a[1], s - a[2]
        t = np.clip((px * ab[0] + py * ab[1] + ps * ab[2]) / (ab @ ab), 0, 1)
        return np.sqrt((px - ab[0] * t) ** 2 + (py - ab[1] * t) ** 2 + (ps - ab[2] * t) ** 2) - (ra + (rb - ra) * t)
    return d


# ---------- meshes
ALL = []


class Part:
    """a mesh with what the game needs to know: mat 'skin' (painted from the picture) or 'part' (colour and sheen per corner), group: what it moves with"""

    def __init__(self, ob, mat, group, col=(0.1, 0.1, 0.1), sheen=0.0, smooth=35, origin=None):
        self.ob, self.mat, self.group, self.col, self.sheen, self.smooth, self.normals = ob, mat, group, col, sheen, smooth, None
        ALL.append(self)


def mesh(name, V, F):
    me = bpy.data.meshes.new(name)
    V = np.asarray(V, np.float32)
    if isinstance(F, np.ndarray) and F.shape[1] == 3:
        me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel())
        me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32))
        me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
        me.update(calc_edges=True); me.validate()
    else:
        me.from_pydata([tuple(map(float, v)) for v in V], [], [tuple(int(i) for i in f) for f in F]); me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def active(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def body(name, field, box, step, tris, group='body'):
    """field(x, y, s) -> mesh. box: half width, y0, y1, s0, s1"""
    hw, y0, y1, s0, s1 = box
    nx = int(math.ceil(hw / step)) + 1
    X = np.arange(nx) * step
    Y = np.arange(y0, y1 + step, step)
    S = np.arange(s0, s1 + step, step)
    V = np.empty((nx, len(Y), len(S)), np.float32)

    def slab(i):
        ss = S[i:i + 16]
        gx, gy, gs = np.meshgrid(X, Y, ss, indexing='ij')
        V[:, :, i:i + 16] = field(gx, gy, gs)
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(slab, range(0, len(S), 16)))
    W = np.concatenate([V[:0:-1], V], 0)
    P, F, _, _ = marching_cubes(W, 0.0, spacing=(step,) * 3)
    P += np.array([-X[-1], y0, s0])
    F = F.astype(np.int32)
    a = P[F]
    if np.einsum('ij,ij->i', np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), grad(field, a.mean(1))).mean() < 0:
        F = F[:, ::-1]
    ob = mesh(name, P, F)
    active(ob)
    m = ob.modifiers.new('d', 'DECIMATE')
    m.ratio = min(1, tris / len(F)); m.use_symmetry = True; m.symmetry_axis = 'X'
    bpy.ops.object.modifier_apply(modifier='d')
    me = ob.data
    Q = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3).astype(float)
    g = grad(field, Q); l = np.maximum((g ** 2).sum(1), 0.5)  # back onto the true surface
    Q -= np.clip(field(Q[:, 0], Q[:, 1], Q[:, 2]) / l, -step * 0.25, step * 0.25)[:, None] * g
    me.vertices.foreach_set('co', Q.astype(np.float32).ravel()); me.update()
    p = Part(ob, 'skin', group)
    p.normals = lambda q: (lambda g: g / np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None])(grad(field, q, 0.012))
    return p


def grad(f, P, e=0.004):
    o = np.empty((len(P), 3))
    for i in range(3):
        a, b = P.copy().astype(float), P.copy().astype(float)
        a[:, i] += e; b[:, i] -= e
        o[:, i] = (f(a[:, 0], a[:, 1], a[:, 2]) - f(b[:, 0], b[:, 1], b[:, 2])) / (2 * e)
    return o


def naca(t, n=11, camber=0.0):
    """closed outline of a wing section, chord 0..1 along the first axis: upper side back to front, then the lower side"""
    x = (1 - np.cos(np.linspace(0, math.pi, n))) / 2
    h = 5 * t * (0.2969 * np.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4)
    c = camber * 4 * x * (1 - x)
    return np.concatenate([np.stack([x[::-1], (c + h)[::-1]], 1), np.stack([x[1:-1], (c - h)[1:-1]], 1)])


def wing(name, sections, t=0.12, camber=0.0, both=True, group='body', mat='skin', n=11, caps=True, **kw):
    """sections: (leading edge point, chord, thickness direction (unit vector), [twist in degrees, nose up], [thickness])"""
    out = []
    for sd in ([1, -1] if both else [1]):
        V, F, prev = [], [], None
        for sec in sections:
            le, ch, up = np.array(sec[0], float), sec[1], np.array(sec[2], float)
            tw = math.radians(sec[3]) if len(sec) > 3 else 0
            o = naca(sec[4] if len(sec) > 4 else t, n, camber)
            u, v = (o[:, 0] - 0.25) * ch, o[:, 1] * ch
            a, b = u * math.cos(tw) + v * math.sin(tw), v * math.cos(tw) - u * math.sin(tw)
            P = le + np.outer(a + 0.25 * ch, [0, 0, 1]) + np.outer(b, up)
            P[:, 0] *= sd
            V.append(P)
        k = len(V[0]); V = np.concatenate(V)
        for i in range(len(sections) - 1):
            for j in range(k):
                q = [i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j]
                F.append(q)
        if caps:
            F.append(list(range(k))[::-1]); F.append([(len(sections) - 1) * k + j for j in range(k)])
        ob = mesh(name, V, F)
        fix(ob)
        out.append(Part(ob, mat, group, smooth=45, **kw))
    return out


def fix(ob):
    b = bmesh.new(); b.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(ob.data); b.free()


def rot(a, b):
    """turns the z axis onto b - a"""
    return Vector(b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()


def bm_part(name, bm, **kw):
    me = bpy.data.meshes.new(name); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    kw.setdefault('mat', 'part'); kw.setdefault('group', 'body')
    return Part(ob, **kw)


def both(f, *pts, **kw):
    """the same fitting on both sides"""
    for sd in (1, -1):
        f(*[(p[0] * sd, *p[1:]) if isinstance(p, tuple) else p for p in pts], **kw)


def cyl(a, b, r, r2=None, n=16, caps=True, **kw):
    a, b = np.array(a, float), np.array(b, float)
    bm = bmesh.new()
    L = float(np.linalg.norm(b - a))
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=L, matrix=Matrix.Translation(Vector((a + b) / 2)) @ rot(a, b))
    return bm_part('cyl', bm, **kw)


def box(c, size, turn=(0, 0, 0), bevel=0.0, seg=1, **kw):
    bm = bmesh.new()
    M = Matrix.Translation(Vector(c)) @ Matrix.Rotation(math.radians(turn[1]), 4, 'Y') @ Matrix.Rotation(math.radians(turn[0]), 4, 'X') @ Matrix.Rotation(math.radians(turn[2]), 4, 'Z')
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((*size, 1)))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=0.5)
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm_part('box', bm, **kw)


def ball(c, r, n=14, scale=(1, 1, 1), **kw):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(6, n * 2 // 3), radius=r, matrix=Matrix.Translation(Vector(c)) @ Matrix.Diagonal((*scale, 1)))
    return bm_part('ball', bm, smooth=180, **kw)


def lathe(a, b, prof, n=20, **kw):
    """prof: (distance from a along a-b, radius)"""
    a, b = np.array(a, float), np.array(b, float)
    M = np.array((Matrix.Translation(Vector(a)) @ rot(a, b)))
    V, F = [], []
    for (d, r) in prof:
        for j in range(n):
            t = 2 * math.pi * j / n
            V.append((M @ np.array([r * math.cos(t), r * math.sin(t), d, 1]))[:3])
    for i in range(len(prof) - 1):
        for j in range(n):
            F.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
    kw.setdefault('mat', 'part'); kw.setdefault('group', 'body')
    closed = kw.pop('closed', True)
    if closed:
        F.append(list(range(n))[::-1]); F.append([(len(prof) - 1) * n + j for j in range(n)])
    ob = mesh('lathe', V, F)
    if closed: fix(ob)
    return Part(ob, **kw)


def tube(pts, r, n=8, steps=6, **kw):
    """a bent pipe through points; r: one radius or one for each point"""
    P = np.array(pts, float); t = np.arange(len(P)); u = np.linspace(0, len(P) - 1, (len(P) - 1) * steps + 1)
    C = PchipInterpolator(t, P, axis=0)(u); R = np.interp(u, t, np.full(len(P), r) if np.isscalar(r) else r)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    up = np.array([0.0, 1, 0]) if abs(T[0][1]) < 0.9 else np.array([1.0, 0, 0])
    V, F = [], []
    for i in range(len(C)):
        a = np.cross(T[i], up); a /= np.linalg.norm(a); up = np.cross(a, T[i])
        for j in range(n):
            q = 2 * math.pi * j / n; V.append(C[i] + R[i] * (math.cos(q) * a + math.sin(q) * up))
    for i in range(len(C) - 1):
        for j in range(n):
            F.append([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j])
    F.append(list(range(n))[::-1]); F.append([(len(C) - 1) * n + j for j in range(n)])
    ob = mesh('tube', V, F); fix(ob)
    kw.setdefault('mat', 'part'); kw.setdefault('group', 'body')
    return Part(ob, **kw)


def torus(c, axis, R, r, n=24, m=10, **kw):
    a = np.array(c, float); M = np.array(rot(a, a + np.array(axis, float)))[:3, :3]
    V, F = [], []
    for i in range(n):
        for j in range(m):
            t, q = 2 * math.pi * i / n, 2 * math.pi * j / m
            V.append(a + M @ np.array([(R + r * math.cos(q)) * math.cos(t), (R + r * math.cos(q)) * math.sin(t), r * math.sin(q)]))
            F.append([i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m])
    ob = mesh('torus', V, F); fix(ob)
    kw.setdefault('mat', 'part'); kw.setdefault('group', 'body')
    return Part(ob, smooth=180, **kw)


# ---------- things every helicopter has
RUBBER, STEEL, DARK, GREY = (0.022, 0.022, 0.024), (0.42, 0.42, 0.43), (0.035, 0.037, 0.04), (0.13, 0.135, 0.14)


def wheel(c, r, w, group='gear', hub=(0.5, 0.5, 0.5), n=28):
    """a tyre with its rim, axle along x"""
    x, y, s = c; h = w / 2
    lathe((x - h, y, s), (x + h, y, s), [(0, r * 0.56), (0, r * 0.84), (w * 0.12, r * 0.95), (w * 0.3, r), (w * 0.7, r), (w * 0.88, r * 0.95), (w, r * 0.84), (w, r * 0.56)], n=n, group=group, col=RUBBER, smooth=50)
    for e in (-1, 1):
        lathe((x + e * h * 0.45, y, s), (x + e * h * 1.02, y, s), [(0, r * 0.57), (h * 0.5, r * 0.55), (h * 0.3, r * 0.3), (h * 0.57, r * 0.2), (h * 0.57, 0.001)], n=18, group=group, col=hub, sheen=0.5, closed=False)


def blade(R0, R1, chord, t=0.11, twist=9, tip='square', col=(0.03, 0.032, 0.035), band=None, flat=False, group='rotor', az=0, sections=None, root=None, pitch=6, n=8, hub=(0, 0), down=0.0):
    """one rotor blade lying along +x at azimuth az, leading edge towards -s (turns anticlockwise seen from above)"""
    rs = sections or ([(R0, 0.55), (R0 + 0.35, 1), (R1 * 0.5, 1), (R1 * 0.9, 1), (R1 * 0.955, 1)] + {'square': [(R1, 1)], 'sweep': [(R1 * 0.956, 1, 0.0), (R1, 0.72, 0.30)], 'para': [(R1 * 0.975, 0.86, 0.10), (R1 * 0.992, 0.6, 0.24), (R1, 0.35, 0.36)], 'bmr': [(R1 * 0.97, 0.9, 0.12), (R1 * 0.99, 0.62, 0.32), (R1, 0.4, 0.45)]}[tip])
    V, F, C = [], [], []
    o = naca(t, n, 0.012); k = len(o)
    ca, sa = math.cos(az), math.sin(az)
    for sec in rs:
        r, c = sec[0], sec[1] * chord; sw = (sec[2] if len(sec) > 2 else 0) * chord
        a = math.radians(pitch + twist * (0.5 - (r - R0) / (R1 - R0)))
        if root and r <= R0 + 0.01: a = math.radians(root)
        u, v = (o[:, 0] - 0.25) * c, o[:, 1] * c * (1.5 if r <= R0 + 0.01 else 1)
        z, y = u * math.cos(a) + v * math.sin(a) + sw, v * math.cos(a) - u * math.sin(a) - down * (r / R1) ** 2
        for zz, yy in zip(z, y): V.append((r * ca + zz * sa, yy, zz * ca - r * sa))
    for i in range(len(rs) - 1):
        for j in range(k): F.append([i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j])
    F.append(list(range(k))[::-1]); F.append([(len(rs) - 1) * k + j for j in range(k)])
    ob = mesh('blade', V, F); fix(ob)
    return Part(ob, 'part', group, col=col, sheen=0.25, smooth=40)


def move(parts, M):
    for p in parts: p.ob.data.transform(M); p.ob.data.update()


def since(n):
    return ALL[n:]


def disc_group(parts, centre, axis):
    """parts built flat round the origin (axis up) are set on their mast: axis is where up goes"""
    up = Vector((0, 1, 0)); q = up.rotation_difference(Vector(axis).normalized())
    move(parts, Matrix.Translation(Vector(centre)) @ q.to_matrix().to_4x4())
