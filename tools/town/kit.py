"""Builds the houses of the Blender cities and writes, for the town, js/towndata.js and img/town/far.webp + mask.webp.

    pip install bpy pillow numpy        (Blender as a Python module, 5.x)
    python tools/town/kit.py            every model;  --only casa,hall for some (writes nothing; --quick leaves out the baking);  --look DIR draws pictures;  --blend FILE keeps the scene
    --kit levant                        the buildings of Rashadun: js/levantdata.js and img/levant
    --kit airport                       the seven airports: js/airportdata.js and img/airport

Each building comes out twice. Near by: every window, shutter and railing as geometry, with the shade of its corners worked
out per vertex. Far off: a few dozen triangles carrying a picture of the detailed one, baked by Cycles.
"""
import base64, json, math, os, random, sys
from multiprocessing import Pool
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shape
from shape import Model, SURF
KIT = sys.argv[sys.argv.index('--kit') + 1] if '--kit' in sys.argv else 'town'
if KIT == 'levant':
    from levant import BUILD
    shape.MOST[0] = 3.2
elif KIT == 'airport':
    from airport import BUILD
else:
    from models import BUILD

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
TILE, SS, COLS = 512, 2, 4       # size of one building's picture, how much larger it is baked, pictures in a row
POS = 800                        # steps to the metre, unless the model is too wide for that
VEHICLES = ('cars', 'cars2', 'cars3', 'fuel', 'tugs', 'stairs')
PANES = (SURF['glass'], SURF['hall'])
lin = lambda c: np.where(np.asarray(c) <= 0.04045, np.asarray(c) / 12.92, ((np.asarray(c) + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)


def rays(n):  # directions over a half ball, more of them straight up
    out = []
    for i in range(n):
        r, a = math.sqrt((i + 0.5) / n), i * 2.39996
        out.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r))))
    return out


def shade(faces, reach=5.0, n=40, tile=None):
    """how much of the sky each corner of each face sees, 0 to 1"""
    vs, ix = [], []
    for f in faces:
        k = len(vs)
        vs += [Vector(p) for p in f[0]]
        ix += [(k, k + i, k + i + 1) for i in range(1, len(f[0]) - 1)]
    k = len(vs)
    vs += [Vector(p) for p in ((-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0))]
    ix += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    for d in ((-tile, tile) if tile else ()):  # the bay next door, as far as it can throw shade on this one
        for f in faces:
            if min(abs(p[0] + d) for p in f[0]) < tile / 2 + reach:
                k = len(vs)
                vs += [Vector((p[0] + d, p[1], p[2])) for p in f[0]]
                ix += [(k, k + i, k + i + 1) for i in range(1, len(f[0]) - 1)]
    tree, R, out = BVHTree.FromPolygons(vs, ix), rays(n), []
    for f in faces:
        p = [Vector(q) for q in f[0]]
        m = sum(p, Vector()) / len(p)
        nor = (p[1] - p[0]).cross(p[2] - p[0])
        size = nor.length
        nor.normalize()
        t = nor.orthogonal().normalized()
        b = nor.cross(t)

        def see(q):
            s, hid, q = 0.0, 0, q + nor * 0.012
            for d in R:
                v = t * d.x + b * d.y + nor * d.z
                h = tree.ray_cast(q, v, reach)
                if h[0] is not None:
                    s += 1 - (h[3] / reach) ** 0.7
                    hid += h[1].dot(v) > 0
            return 1 - s / n, hid / n   # hid: looks at things from inside, so the point is buried in a ledge or a frame

        def corner(q):
            far = (q - m).length
            for w in (min(0.3, 0.07 / max(far, 1e-3)), 0.35, 0.7, 1):
                s, hid = see(q + (m - q) * w)
                if hid < 0.2:
                    break
            return s
        out.append([see(m)[0]] * len(p) if size < 0.12 else [corner(q) for q in p])
    return out


def prepare(name):
    m = Model(name, sum(map(ord, name)))
    BUILD[name](m)
    keep = []
    for f in m.faces:  # nothing without a surface
        p = [Vector(q) for q in f[0]]
        if len(p) > 2 and (p[1] - p[0]).cross(p[2] - p[0]).length > 1e-5:
            keep.append(f)
    m.faces = keep
    return name, m.faces, m.low, shade(m.faces, tile=getattr(m, 'tile', None)), getattr(m, 'size', TILE)


def pack(low, size, gut=3):
    """a place for each far face in a square picture, as large as will fit"""
    R = []
    for pts, k in low:
        p = [Vector(q) for q in pts]
        ax = (p[1] - p[0]).normalized()
        nor = ax.cross(p[2] - p[0]).normalized()
        ay = nor.cross(ax)
        uv = [((q - p[0]).dot(ax), (q - p[0]).dot(ay)) for q in p]
        x0, y0 = min(u[0] for u in uv), min(u[1] for u in uv)
        uv = [((u[0] - x0) * k, (u[1] - y0) * k) for u in uv]
        R.append((max(u[0] for u in uv), max(u[1] for u in uv), uv))
    order = sorted(range(len(R)), key=lambda i: -R[i][1])

    def fit(s):
        x = y = gut
        row, at = 0, {}
        for i in order:
            w, h = R[i][0] * s, R[i][1] * s
            if x + w + gut > size:
                x, y, row = gut, y + row + 2 * gut, 0
            if w + 2 * gut > size or y + h + gut > size:
                return None
            at[i] = (x, y)
            x, row = x + w + 2 * gut, max(row, h)
        return at
    lo, hi = 0.1, 200.0
    for _ in range(40):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if fit(mid) else (lo, mid)
    at = fit(lo)
    return [[((at[i][0] + u * lo) / size, (at[i][1] + v * lo) / size) for u, v in R[i][2]] for i in range(len(R))], lo


def mesh(name, polys, attrs=None, uvs=None):
    me = bpy.data.meshes.new(name)
    vs, fs = [], []
    for p in polys:
        fs.append(list(range(len(vs), len(vs) + len(p))))
        vs += [tuple(q) for q in p]
    me.from_pydata(vs, [], fs)
    for k, v in (attrs or {}).items():
        a = me.color_attributes.new(k, 'FLOAT_COLOR', 'CORNER')
        a.data.foreach_set('color', np.asarray(v, dtype=np.float32).ravel())
    if uvs:
        me.uv_layers.new(name='uv').data.foreach_set('uv', np.asarray([c for q in uvs for c in q], dtype=np.float32).ravel())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def emit(name, attr):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    a, e, o = t.nodes.new('ShaderNodeVertexColor'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial')
    a.layer_name = attr
    t.links.new(a.outputs[0], e.inputs[0])
    t.links.new(e.outputs[0], o.inputs[0])
    return m


def bake(hi, lo, mat, size):
    im = bpy.data.images.new('b', size, size, alpha=True, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.new('t')
    m.use_nodes = True
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = im
    m.node_tree.nodes.active = n
    lo.data.materials.clear()
    lo.data.materials.append(m)
    hi.data.materials.clear()
    hi.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    hi.select_set(True)
    lo.select_set(True)
    bpy.context.view_layer.objects.active = lo
    b = bpy.context.scene.render.bake
    b.use_selected_to_active, b.cage_extrusion, b.max_ray_distance, b.margin, b.margin_type = True, 1.7, 0.0, 0, 'EXTEND'
    bpy.ops.object.bake(type='EMIT')
    px = np.empty(size * size * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    return px.reshape(size, size, 4)[::-1]


def spread(a, w, steps):  # let the colours run out over the empty ground between the faces
    a, w = a.copy(), w.copy()
    for _ in range(steps):
        s, n = np.zeros_like(a), np.zeros_like(w)
        for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            q = np.roll(w, d, ax)
            s += np.roll(a, d, ax) * q[..., None]
            n += q
        new = (w == 0) & (n > 0)
        a[new] = s[new] / n[new][..., None]
        w[new] = 1
    a[w == 0] = a[w > 0].mean(0)
    return a


def main():
    arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
    names = [n for n in BUILD if n in arg('--only', ','.join(BUILD)).split(',')]
    with Pool(os.cpu_count()) as pool:
        done = pool.map(prepare, names, 1)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.samples, sc.cycles.device = 'CYCLES', 6, 'CPU'
    mc, mm = emit('col', 'col'), emit('mask', 'mask')
    W, at, x, y, row = COLS * TILE if KIT != 'airport' else 4096, {}, 0, 0, 0
    for d in sorted(done, key=lambda d: -d[4]):  # the largest pictures first, in rows
        if x + d[4] > W:
            x, y, row = 0, y + row, 0
        at[d[0]], x, row = (x, y), x + d[4], max(row, d[4])
    H = y + row
    col, msk = np.zeros((H, W, 3)), np.zeros((H, W, 3))
    out, blob, show = [], bytearray(), []

    def put(a):
        while len(blob) % 4:
            blob.append(0)
        o = len(blob)
        blob.extend(a.tobytes())
        return [o, int(a.size)]
    for name, faces, low, ao, size in done:
        steps = min(POS, math.floor(32000 / max(abs(c) for f in faces for q in f[0] for c in q)))
        ran = random.Random(7)
        if KIT == 'airport':  # corners that meet in one place on one wall get one shade
            meet, key = {}, lambda f, q: (round(q[0], 2), round(q[1], 2), round(q[2], 2), *(round(v, 1) for v in (Vector(f[0][1]) - Vector(f[0][0])).cross(Vector(f[0][2]) - Vector(f[0][0])).normalized()))
            for f, sh in zip(faces, ao):
                for q, v in zip(f[0], sh):
                    meet.setdefault(key(f, q), []).append(v)
            ao = [[sum(meet[key(f, q)]) / len(meet[key(f, q)]) for q in f[0]] for f in faces]
        soft = {}  # bodywork: one normal, and one shade, for faces that meet at less than 50 degrees
        for i, f in enumerate(faces):
            if f[1] == SURF['paint']:
                p = [Vector(q) for q in f[0]]
                big = (p[1] - p[0]).cross(p[2] - p[0]) + ((p[2] - p[0]).cross(p[3] - p[0]) if len(p) > 3 else Vector())
                for q, v in zip(f[0], ao[i]):
                    soft.setdefault(tuple(round(c, 3) for c in q), []).append((big, v))
        ids = {}
        C, M, V, N, K, X = [], [], [], [], [], []
        for f, sh in zip(faces, ao):
            pts, surf, c, paint, uv, win = f
            p = [Vector(q) for q in pts]
            nor = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
            glass = surf in PANES
            wid = 0.9 if name in VEHICLES else ids.setdefault(win, ran.random() * (0.12 if surf == SURF['hall'] else 1)) if win else 0  # which windows are lit: halls all night, vehicles never
            k0 = len(V)
            for j, q in enumerate(p):
                nv, s = nor, sh[j]
                if surf == SURF['paint']:
                    near = [(b, v) for b, v in soft[tuple(round(c, 3) for c in pts[j])] if b.length > 1e-9 and b.normalized().dot(nor) > 0.64]
                    if near:
                        nv, s = sum((b for b, v in near), Vector()).normalized(), sum(v for b, v in near) / len(near)
                s = s ** 0.9
                if KIT == 'airport':  # wide bare walls: thin ribs must not draw triangles of shade on them
                    e = min(1, max(0, (s - 0.35) / 0.3))
                    s += (1 - s) * 0.85 * e * e * (3 - 2 * e)
                l = lin(c) * s
                C.append((*([0.02 * s] * 3 if glass else l), 1))
                M.append((1 if glass else 0, 1 if paint == 1 else 0, wid if glass else 1 if paint == 2 else 0, 1))
                e = uv[j] if uv else (0, 0)
                V.append((round(q.x * steps), round(q.z * steps), round(-q.y * steps), int(e[0] + 2 * e[1])))  # to the axes of the game
                N.append((round(nv.x * 127), round(nv.z * 127), round(-nv.y * 127), surf))
                K.append((round(wid * 255), round(s * 255), 0, 0) if glass else (*[int(v) for v in np.round(srgb(l) * 255)], paint))
            X += [k0 + t for j in range(1, len(p) - 1) for t in (0, j, j + 1)]
        uvs, dens = pack(low, size)
        hi, lo = mesh(name, [f[0] for f in faces], {'col': C, 'mask': M}), mesh(name + ' far', [q[0] for q in low], None, uvs)
        S = size * SS
        a, b = (bake(hi, lo, mc, S), bake(hi, lo, mm, S)) if '--quick' not in sys.argv else (np.ones((S, S, 4), np.float32),) * 2
        ox, oy = at[name]
        for src, dst in ((a, col), (b, msk)):
            w = src[..., 3].reshape(size, SS, size, SS).sum((1, 3))
            v = (src[..., :3] * src[..., 3:]).reshape(size, SS, size, SS, 3).sum((1, 3)) / np.maximum(w, 1e-6)[..., None]
            dst[oy:oy + size, ox:ox + size] = spread(v, (w > 0) * 1.0, 24)
        L, LN, U, LX = [], [], [], []
        for (pts, wt), uv in zip(low, uvs):
            p = [Vector(q) for q in pts]
            nor = (p[1] - p[0]).cross(p[2] - p[0]).normalized()
            if KIT == 'airport' and abs(nor.z) < 0.3 and (p[1] - p[0]).cross(p[2] - p[0]).length > 30:
                p = [q - nor * 0.35 for q in p]  # big plain walls stand a little behind the real ones, or their shadow falls on them in triangles
            k0 = len(L)
            for q, e in zip(p, uv):
                L.append((round(q.x * steps), round(q.z * steps), round(-q.y * steps), 0))
                LN.append((round(nor.x * 127), round(nor.z * 127), round(-nor.y * 127), 9 if wt > 0.99 else 8))  # 8: small things on the roof, left out from very far
                U.append((round((ox + e[0] * size) / W * 65535), round((oy + (1 - e[1]) * size) / H * 65535)))
            LX += [k0 + t for j in range(1, len(p) - 1) for t in (0, j, j + 1)]
        P = np.array([q for f in low for q in f[0]])
        body = P[P[:, 2] < max(0.1, P[:, 2].min() + 0.02)]  # what stands on the ground
        it = np.uint16 if len(V) < 65536 else np.uint32
        out.append(dict(name=name, **(dict(pos=steps) if steps < POS else {}), box=[round(float(v), 2) for v in (body[:, 0].min(), body[:, 0].max(), -body[:, 1].max(), -body[:, 1].min(), P[:, 2].max())],
                        big=int(it == np.uint32), hi=[put(np.array(V, np.int16)), put(np.array(N, np.int8)), put(np.array(K, np.uint8)), put(np.array(X, it))],
                        lo=[put(np.array(L, np.int16)), put(np.array(LN, np.int8)), put(np.array(U, np.uint16)), put(np.array(LX, np.uint16))]))
        print(name, 'near', len(X) // 3, 'far', len(LX) // 3, 'texels/m %.1f' % dens, 'missed %.4f' % float(((a[..., 3] > 0) & (b[..., 1:3].sum(-1) + b[..., 0] + a[..., :3].sum(-1) <= 0)).mean()), flush=True)
        show.append((hi, lo))
    if '--look' in sys.argv:
        import look
        look.draw(show, arg('--look'), col, srgb)
    if '--blend' in sys.argv:
        x = 0
        for (hi, lo), m in zip(show, out):
            w = m['box'][1] - m['box'][0] + 8
            hi.location.x = lo.location.x = x + w / 2
            lo.location.y = 45
            x += w
        for a in bpy.data.screens and bpy.data.images[:]:
            bpy.data.images.remove(a)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(arg('--blend')), compress=True)
    if '--only' in sys.argv:
        return
    from PIL import Image
    os.makedirs(ROOT + '/img/' + KIT, exist_ok=True)
    im = lambda a: Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + 0.5))
    im(srgb(col)).save(ROOT + '/img/' + KIT + '/far.webp', quality=88, method=6)
    im(msk).save(ROOT + '/img/' + KIT + '/mask.webp', quality=90, method=6)
    with open(ROOT + '/js/' + KIT + 'data.js', 'w') as f:
        f.write('// Made by tools/town/kit.py from models built in Blender. Do not edit.\nG.' + KIT.upper() + 'DATA = ' + json.dumps(dict(pos=POS, models=out), separators=(',', ':'))[:-1] + ',"bin":"' + base64.b64encode(bytes(blob)).decode() + '"};\n')


if __name__ == '__main__':
    main()
