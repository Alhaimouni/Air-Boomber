# python3 tools/cockpit/build.py f16am [--fast] [--out img/cockpit] [--blend folder]
# Models one cockpit in Blender, bakes its shade and wear, prints its panels and packs it for js/pit.js.
import sys, os, json, gzip, struct, math, time, importlib, argparse, warnings; warnings.filterwarnings('ignore')
import numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'types_')]
import kit
ap = argparse.ArgumentParser(); ap.add_argument('id'); ap.add_argument('--fast', action='store_true', help='no baking, to check shapes'); ap.add_argument('--out', default=os.path.join(HERE, '../../img/cockpit')); ap.add_argument('--blend'); ap.add_argument('--samples', type=int, default=24); ap.add_argument('--size', type=int, default=2048); A = ap.parse_args()
T0 = time.time(); say = lambda *a: print('%5.1fs' % (time.time() - T0), *a, flush=True); os.makedirs(A.out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); mod = importlib.import_module(A.id); mod.build(); META = mod.finish(); PARTS = kit.ALL; say(len(PARTS), 'parts', sum(len(p.F) for p in PARTS), 'triangles')

def mesh(name, P, F):
    me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], F.tolist()); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
# ---------- windows cut through the plates, for the balls behind them
for o, n, r in META.pop('holes'):
    for p in PARTS:
        if p.group != 'hull': continue
        t = BVHTree.FromPolygons(p.P.tolist(), p.F.tolist(), all_triangles=True)
        if t.ray_cast(Vector(o + n * 2e-4), Vector(-n), .05)[0] is None: continue
        a = mesh('a', p.P, p.F); u = kit.unit(np.cross(n, (1, .3, 0))); w = np.cross(n, u); k = 48; ring = np.array([u * math.cos(q) * r + w * math.sin(q) * r for q in 2 * np.pi * np.arange(k) / k]); P = np.vstack([o + ring + n * .004, o + ring - n * .055, [o + n * .004], [o - n * .055]])
        F = [f for i in range(k) for j in ((i + 1) % k,) for f in ((i, i + k, j + k), (i, j + k, j), (i, j, 2 * k), (j + k, i + k, 2 * k + 1))]; c = mesh('c', P, np.array(F))
        for q in (a, c): bm = bmesh.new(); bm.from_mesh(q.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(q.data); bm.free()
        md = a.modifiers.new('b', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = c; md.solver = 'EXACT'; me = a.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); bm = bmesh.new(); bm.from_mesh(me); p.P, p.F, p.N = kit.from_bm(bm, 35, False); bpy.data.objects.remove(a); bpy.data.objects.remove(c)
say('windows cut')

# ---------- the printed sheet
BALLPICS = {}
for name, pr in mod.pictures().items(): BALLPICS[name] = pr
for s in kit.SHEETS: s.finish()
for high in (2048, 2560, 3072, 4096): # as high as it has to be: a flight deck for two needs more than a fighter
    try: at = kit.Atlas(4096, high); full = at.pack(kit.SHEETS); break
    except AssertionError: pass
else: raise SystemExit('the printed sheet is full')
at.im.save(f'{A.out}/{A.id}.webp', quality=88, method=6); say('sheet %.0f%% full' % (full * 100)); META['pics'] = {k: [s.at[0] / at.w, s.at[1] / at.h, s.pic.width / at.w, s.pic.height / at.h] for k, s in BALLPICS.items()}

# ---------- the canvas the game draws the lit displays on: every display gets its place there
def tiles(screens, W=1024):
    big = {}
    for q in screens: w, h = q[2] * 1e3, q[3] * 1e3; n = q[4]; k = 4.25 if max(w, h) < 190 else 3.6 if max(w, h) < 300 else 2.5; k = max(k, 26 / min(w, h)) if n[:2] != 'B:' else 3; e = (max(8, round(w * k)), max(8, round(h * k))); big[n] = max(big.get(n, (0, 0)), e)
    for f in (1, .9, .8, .7, .6): # the large ones shrink until all of them fit
        fit = {n: (round(w * f), round(h * f)) if w * h > 60000 else (w, h) for n, (w, h) in big.items()}
        for W in (512, 1024, 1536):
            if max(w for w, h in fit.values()) > W: continue
            sky = np.zeros(W, int); out = {}; top = 0
            for n, (w, h) in sorted(fit.items(), key=lambda q: (-q[1][1], q[0])):
                b = min(((int(sky[x:x + w + 2].max()), x) for x in range(0, W - w + 1, 2))); out[n] = [b[1], b[0], w, h]; sky[b[1]:b[1] + w + 2] = b[0] + h + 2; top = max(top, b[0] + h)
            if top <= W: return out, [W, math.ceil(top / 64) * 64]
    raise SystemExit('too much on the displays')
META['tiles'], META['canvas'] = tiles(META['screens']); say('displays', META['canvas'])

# ---------- faces that can never be seen from the seat are left out
heads = np.array([(x, y, z) for x in (-.1, .1) for y in (-.08, .06) for z in (-.1, .08)])
allP, allF, o = [], [], 0
for p in PARTS:
    if p.group == 'hull': allP.append(p.P); allF.append(p.F + o); o += len(p.P)
allP, allF = np.concatenate(allP), np.concatenate(allF); tree = BVHTree.FromPolygons(allP.tolist(), allF.tolist(), all_triangles=True); before = sum(len(p.F) for p in PARTS)
for p in PARTS:
    if p.group != 'hull': continue
    t = p.P[p.F]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); c = t.mean(1); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-15)[:, None]; face = (np.einsum('tk,htk->ht', n, heads[:, None] - c[None]) > 0).any(0)
    if not p.big:
        q = p.P.mean(0); near = np.linalg.norm(p.P - q, axis=1).max(); clear = False
        for h in list(heads) + [np.zeros(3)]:
            for i in np.linspace(0, len(c) - 1, 7).astype(int):
                d = h - c[i]; L = np.linalg.norm(d); hit = tree.ray_cast(Vector(c[i] + d / L * (near * 2 + .004)), Vector(d / L), L - near * 2 - .01)
                if hit[0] is None: clear = True; break
            if clear: break
        if not clear: face[:] = False
    p.F, p.N = p.F[face], p.N[face]
PARTS = [p for p in PARTS if len(p.F)]; say('seen from the seat: %d of %d triangles' % (sum(len(p.F) for p in PARTS), before))

# ---------- shade and wear of the large parts, baked by Cycles; the small ones take a few rays from every corner
big = [p for p in PARTS if p.big]; o = 0; BP, BF = [], []
for p in big: p.o = o; BP.append(p.P); BF.append(p.F + o); o += len(p.P)
ob = mesh('large', np.concatenate(BP), np.concatenate(BF)); me = ob.data; me.uv_layers.new(name='lm'); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6); ok = len(bm.faces) == len(me.polygons); bm.to_mesh(me) if ok else None; bm.free(); say('welded' if ok else 'weld skipped')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0016, area_weight=.3, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
L = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['lm'].uv.foreach_get('vector', L); L = L.reshape(-1, 3, 2); k = 0
for p in big: p.lm = L[k:k + len(p.F)]; k += len(p.F)
say('unwrapped')
if not A.fast:
    sm = [p for p in PARTS if not p.big and p.group == 'hull']; o = 0; SP, SF = [], []
    for p in sm: SP.append(p.P); SF.append(p.F + o); o += len(p.P)
    mesh('small', np.concatenate(SP), np.concatenate(SF)); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = A.samples; sc.cycles.use_denoising = False
    im = bpy.data.images.new('lm', A.size, A.size, float_buffer=True); mt = bpy.data.materials.new('bake'); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear();
    def mk(nt, t, k):
        n = nt.nodes.new('ShaderNode' + t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    link = nt.links.new; out, em, co = mk(nt, 'OutputMaterial', {}), mk(nt, 'Emission', {}), mk(nt, 'CombineColor', {}); link(em.outputs[0], out.inputs[0]); link(co.outputs[0], em.inputs[0])
    ao = mk(nt, 'AmbientOcclusion', dict(samples=6)); ao.inputs['Distance'].default_value = .16; link(ao.outputs['AO'], co.inputs[0])
    bv, geo, dot = mk(nt, 'Bevel', dict(samples=6)), mk(nt, 'NewGeometry', {}), mk(nt, 'VectorMath', dict(operation='DOT_PRODUCT')); bv.inputs['Radius'].default_value = .0022; link(bv.outputs[0], dot.inputs[0]); link(geo.outputs['Normal'], dot.inputs[1]); inv = mk(nt, 'Math', dict(operation='SUBTRACT')); inv.inputs[0].default_value = 1; link(dot.outputs['Value'], inv.inputs[1]); mul = mk(nt, 'Math', dict(operation='MULTIPLY', use_clamp=True)); link(inv.outputs[0], mul.inputs[0]); mul.inputs[1].default_value = 5; link(mul.outputs[0], co.inputs[1])
    tc = mk(nt, 'TexCoord', {}); n1 = mk(nt, 'TexNoise', {}); n1.inputs['Scale'].default_value = 26; n1.inputs['Detail'].default_value = 9; n1.inputs['Roughness'].default_value = .68; link(tc.outputs['Object'], n1.inputs['Vector']); link(n1.outputs[0], co.inputs[2])
    nd = mk(nt, 'TexImage', dict(image=im)); nt.nodes.active = nd; me.materials.append(mt); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; sc.render.bake.margin = 5; bpy.ops.object.bake(type='EMIT', use_clear=True)
    q = np.empty(A.size ** 2 * 4, np.float32); im.pixels.foreach_get(q); q = q.reshape(A.size, A.size, 4)[::-1, :, :3]; Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{A.out}/{A.id}-shade.webp', quality=84, method=6); say('baked')
elif not os.path.exists(f'{A.out}/{A.id}-shade.webp'): Image.new('RGB', (64, 64), (255, 0, 128)).save(f'{A.out}/{A.id}-shade.webp')
DIR = np.array([(math.sqrt(1 - z * z) * math.cos(i * 2.4), math.sqrt(1 - z * z) * math.sin(i * 2.4), z) for i in range(14) for z in (1 - (i + .5) / 14,)])
def rays(C, N):
    out = np.ones(len(C)); key = {}
    for i, (c, n) in enumerate(zip(C, N)):
        k = (*np.round(c, 4), *np.round(n, 1)); e = key.get(k)
        if e is None:
            t = np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t) + 1e-9; D = DIR @ np.stack([t, np.cross(n, t), n]); e = key[k] = sum(z * (tree.ray_cast(Vector(c + n * 6e-4), Vector(d), .08)[0] is None) for d, z in zip(D, DIR[:, 2])) / DIR[:, 2].sum()
        out[i] = e
    return out

# ---------- pack
blob, head = bytearray(), []; R = max(1.4, max(float(np.abs(p.P).max()) for p in PARTS) * 1.001)
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for g in sorted({p.group for p in PARTS}):
    rows = [[], [], [], [], []]
    for p in PARTS:
        if p.group != g: continue
        C = p.P[p.F].reshape(-1, 3); N = p.N.reshape(-1, 3); n = len(C)
        if p.uvf: pr, x, y = p.uvf(C); U = pr.uv(x, y, at)
        else: U = np.tile(at.white, (n, 1))
        ao = np.ones(n) if A.fast or p.big or g != 'hull' else rays(C, N); Lm = p.lm.reshape(-1, 2) * [1, -1] + [0, 1] if p.big else np.zeros((n, 2)); K = np.tile((*[math.sqrt(v) for v in p.col], 1 if p.big else 0), (n, 1)); M = np.stack([np.full(n, p.rough), np.full(n, p.metal), .25 + .75 * ao, np.full(n, p.wear)], 1)
        for r, a in zip(rows, (np.round(C / R * 32767).astype(np.int16), np.round(np.clip(N, -1, 1) * 127).astype(np.int8), np.round(np.clip(np.concatenate([U, Lm], 1), 0, 1) * 65535).astype(np.uint16), np.round(np.clip(K, 0, 1) * 255).astype(np.uint8), np.round(np.clip(M, 0, 1) * 255).astype(np.uint8))): r.append(a)
    rows = [np.concatenate(r) for r in rows]; key = np.concatenate([r.astype(np.int32) for r in rows], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(first); rank = np.empty(len(order), int); rank[order] = np.arange(len(order)); I = rank[inv]; first = first[order]; assert np.allclose(rows[0][first][I], rows[0]); wide = len(first) > 65535
    head.append(dict(g=g, n=len(first), i=len(I), p=put(rows[0][first]), a=put(rows[1][first]), u=put(rows[2][first]), k=put(rows[3][first]), m=put(rows[4][first]), x=put(I.astype(np.uint32 if wide else np.uint16)), big=int(wide))); print('   ', g, len(first), 'corners', len(I) // 3, 'triangles')
def plain(v): return [plain(q) for q in v] if isinstance(v, (list, tuple)) else {k: plain(q) for k, q in v.items()} if isinstance(v, dict) else plain(v.tolist()) if isinstance(v, np.ndarray) else round(float(v), 5) if isinstance(v, (float, np.floating)) else v
js = json.dumps(dict(r=R, meshes=head, **plain(META)), separators=(',', ':')).encode(); js += b' ' * (-(len(js) + 4) % 4); raw = struct.pack('<I', len(js)) + js + bytes(blob); open(f'{A.out}/{A.id}.bin', 'wb').write(gzip.compress(raw, 9, mtime=0)); say('packed', {f: os.path.getsize(f'{A.out}/{f}') // 1024 for f in sorted(os.listdir(A.out)) if f.startswith(A.id)}, 'kB')

if A.blend: # the cockpit as a Blender file, standing upright, with its printing
    for q in list(bpy.data.objects): bpy.data.objects.remove(q)
    im = bpy.data.images.load(os.path.abspath(f'{A.out}/{A.id}.webp')); im.pack(); up = bpy.data.objects.new('cockpit ' + A.id, None); up.rotation_euler = (math.pi / 2, 0, 0); bpy.context.scene.collection.objects.link(up)
    mt = bpy.data.materials.new('painted'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; nt.links.new(t.outputs[0], mx.inputs[6]); nt.links.new(vc.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .6
    for g in sorted({p.group for p in PARTS}):
        L = [p for p in PARTS if p.group == g]; o = 0; P, F = [], []
        for p in L: P.append(p.P); F.append(p.F + o); o += len(p.P)
        q = mesh(g, np.concatenate(P), np.concatenate(F)); q.parent = up; q.data.materials.append(mt); uv = q.data.uv_layers.new(name='uv'); ca = q.data.color_attributes.new('col', 'FLOAT_COLOR', 'CORNER'); U, K = [], []
        for p in L:
            C = p.P[p.F].reshape(-1, 3); K.append(np.tile((*p.col, 1), (len(C), 1)))
            if p.uvf: pr, x, y = p.uvf(C); U.append(pr.uv(x, y, at) * [1, -1] + [0, 1])
            else: U.append(np.tile((at.white[0], 1 - at.white[1]), (len(C), 1)))
        uv.uv.foreach_set('vector', np.concatenate(U).astype(np.float32).ravel()); ca.data.foreach_set('color', np.concatenate(K).astype(np.float32).ravel()); q.data.normals_split_custom_set(np.concatenate([p.N.reshape(-1, 3) for p in L]).tolist())
        dk = META['cfg'].get('deck')
        if g != 'hull': q.location = {'stick': META['stick'], 'thr': (-.385, -.478, -.12), 'gear': META.get('gear', dict(dn=(0, 0, 0)))['dn'], 'coll': (META.get('cfg', {}).get('coll') or (dk or {}).get('coll') or dict(p=(0, 0, 0)))['p'], **({'wheel': np.add(dk['stick'], dk.get('wheel', (0, 0, 0))), 'lever': (dk['cx'] + (dk['levers'] or [0])[0], dk['ly'], -.2), 'flap': (dk['cx'] + dk['flapX'], dk['ly'], -.2), 'brk': (dk['cx'] - dk['flapX'], dk['ly'], -.2)} if dk else {})}[g]
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'{A.blend}/cockpit-{A.id}.blend'), compress=True); say('saved the Blender file')
