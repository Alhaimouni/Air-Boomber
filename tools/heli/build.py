# python3 tools/heli/build.py apache [--look] [--size 2048] [--out img/heli] [--blend folder]
# Models one helicopter in Blender, unwraps it, bakes its shade, paints it and packs it for js/heli.js.
import sys, os, json, gzip, struct, math, time, importlib, argparse
import numpy as np
import warnings; warnings.filterwarnings('ignore')
import bpy
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import kit, paint
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument('id'); ap.add_argument('--look', action='store_true'); ap.add_argument('--size', type=int, default=2048); ap.add_argument('--out', default=os.path.join(HERE, '../../img/heli')); ap.add_argument('--blend'); ap.add_argument('--tmp', default='/tmp/heli'); ap.add_argument('--views', default='fl,br,side'); ap.add_argument('--ao', type=int, default=24)
A = ap.parse_args(); os.makedirs(A.tmp, exist_ok=True); os.makedirs(A.out, exist_ok=True); T0 = time.time()
def say(*a): print('%5.1fs' % (time.time() - T0), *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
mod = importlib.import_module('types_.' + A.id); META = mod.shape(); PARTS = kit.ALL; say('shape', len(PARTS), 'parts')
GH, S0 = META['gearH'], META['origin']  # the game's own zero: this high above the ground, this far back from the nose
rotors = META['rotors']
skin = [p for p in PARTS if p.mat == 'skin']

# ---------- unwrap, all painted parts on one sheet
def soften(p):
    me = p.ob.data; me.shade_smooth()
    if p.smooth < 180: me.set_sharp_from_angle(angle=math.radians(p.smooth))
for p in PARTS:
    if p.normals is None: soften(p)
    else: p.ob.data.shade_smooth(); p.ob.data.set_sharp_from_angle(angle=math.radians(38))
bpy.ops.object.select_all(action='DESELECT')
for p in skin: p.ob.data.uv_layers.new(name='uv'); p.ob.select_set(True)
bpy.context.view_layer.objects.active = skin[0].ob
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.0012, area_weight=0.6, correct_aspect=False, scale_to_bounds=False); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=0.0015, shape_method='CONCAVE')
bpy.ops.object.mode_set(mode='OBJECT'); say('unwrapped')

def corners(p, uv=True):
    me = p.ob.data; me.calc_loop_triangles(); n = len(me.loop_triangles); L = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', L); V = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', V)
    C = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', C); C = C.reshape(-1, 3)
    if p.normals:
        N = p.normals(C.astype(float)).astype(np.float32)[V]; t = C[V].reshape(-1, 3, 3); f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); f /= np.maximum(np.linalg.norm(f, axis=1), 1e-9)[:, None]; f = np.repeat(f, 3, 0).astype(np.float32)
        bad = (N * f).sum(1) < 0.72; N[bad] = f[bad]  # in a sharp corner the field points between the two faces
    else: Q = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', Q); N = Q.reshape(-1, 3)[L]
    U = None
    if uv: Q = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['uv'].uv.foreach_get('vector', Q); U = Q.reshape(-1, 2)[L]
    return C[V], N, U, V
for p in skin: p.C = corners(p)

# ---------- shade: Blender's own ambient occlusion, without the turning blades
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = A.ao; sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = 1.6
spin = [r['group'] for r in rotors]
for p in PARTS: p.ob.hide_render = p.group in spin
BS = A.size // 2; ao = bpy.data.images.new('ao', BS, BS, float_buffer=True); mt = bpy.data.materials.new('bake'); mt.use_nodes = True; nd = mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = ao; mt.node_tree.nodes.active = nd
for p in skin: p.ob.data.materials.append(mt)
bpy.ops.object.select_all(action='DESELECT')
for p in skin: p.ob.select_set(True)
bpy.context.view_layer.objects.active = skin[0].ob; bpy.ops.object.bake(type='AO', margin=6, use_clear=True)
q = np.empty(BS * BS * 4, np.float32); ao.pixels.foreach_get(q); AO = q.reshape(BS, BS, 4)[..., 0]; say('shade')
# the small parts: a few rays from every corner
from mathutils.bvhtree import BVHTree
VV, FF, o = [], [], 0
for p in PARTS:
    if p.group in spin: continue
    c, n, u, v = corners(p, False); VV.append(c); FF.append(np.arange(len(c)).reshape(-1, 3) + o); o += len(c)
tree = BVHTree.FromPolygons([tuple(map(float, v)) for v in np.concatenate(VV)], [tuple(map(int, f)) for f in np.concatenate(FF)], all_triangles=True)
DIR = []
for i in range(14): z = 1 - (i + 0.5) / 14; r = math.sqrt(1 - z * z); DIR.append((r * math.cos(i * 2.4), r * math.sin(i * 2.4), z))
DIR = np.array(DIR)
def rays(C, N):
    out = np.ones(len(C)); key = {}
    for i, (c, n) in enumerate(zip(C, N)):
        k = (*np.round(c, 3), *np.round(n, 1)); e = key.get(k)
        if e is None:
            t = np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0)); t /= np.linalg.norm(t) + 1e-9; b = np.cross(n, t); D = DIR @ np.stack([t, b, n]); w = 0; h = 0
            for d, z in zip(D, DIR[:, 2]): w += z; h += z * (tree.ray_cast(Vector(c + n * 0.008), Vector(d), 1.2)[0] is None)
            e = key[k] = h / w
        out[i] = e
    return out

# ---------- paint
GR = [p.group for p in skin]; names = sorted(set(GR)); UV = np.concatenate([p.C[2] for p in skin]).reshape(-1, 3, 2); PP = np.concatenate([p.C[0] for p in skin]).reshape(-1, 3, 3); NN = np.concatenate([p.C[1] for p in skin]).reshape(-1, 3, 3)
KK = np.concatenate([np.full(len(p.C[0]) // 3, i) for i, p in enumerate(skin)]); pos, nor, kind = paint.rasterise((UV, PP, NN, KK), A.size); M = kind >= 0
area3 = np.linalg.norm(np.cross(PP[:, 1] - PP[:, 0], PP[:, 2] - PP[:, 0]), axis=1).sum() / 2; px = math.sqrt(area3 / M.sum()); say('texels %.1f%%, %.1f mm each, %d triangles' % (100 * M.mean(), px * 1000, len(UV)))
n = nor[M]; n /= np.maximum(np.linalg.norm(n, axis=1), 1e-6)[:, None]; sk = paint.Skin(pos[M].astype(np.float64), n.astype(np.float64), np.array([names.index(g) for g in GR] + [0])[kind[M]], px); sk.names = names
sk.ao = np.asarray(Image.fromarray(AO).resize((A.size, A.size), Image.BILINEAR))[M]; mod.paint(sk); say('painted')
rgb = np.zeros((A.size, A.size, 3), np.float32); orm = np.zeros((A.size, A.size, 4), np.float32); al = np.zeros((A.size, A.size), np.float32)
rgb[M] = np.clip(sk.c, 0, 1); al[M] = sk.a; orm[M] = np.stack([np.clip(sk.ao, 0, 1), np.clip(sk.r, 0.04, 1), np.clip(sk.m, 0, 1), np.clip(0.5 + sk.h * 0.25, 0.05, 1)], 1)
rgb, orm, al = paint.spread(rgb, M), paint.spread(orm, M), paint.spread(al, M)
def pic(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)[::-1])
skinpic, datapic = pic(np.dstack([rgb, al])), pic(orm)
skinpic.save(f'{A.out}/{A.id}.webp', quality=86, method=6, exact=True, alpha_quality=100); datapic.resize((A.size // 2,) * 2, Image.BOX).save(f'{A.out}/{A.id}-data.webp', quality=82, method=6, exact=True)

# ---------- panes: the same faces, a little inside the skin
GL = []
S = A.size; bar = np.array([[a / 6, b / 6, (6 - a - b) / 6] for a in range(7) for b in range(7 - a)])
for p in skin:
    c, n, u, v = p.C; t = u.reshape(-1, 3, 2); q = np.einsum('kb,tbc->tkc', bar, t); ix = np.clip((q * S).astype(int), 0, S - 1); hit = (al[ix[..., 1], ix[..., 0]] < 0.5).any(1)
    if hit.any(): cc, nn = c.reshape(-1, 3, 3)[hit], n.reshape(-1, 3, 3)[hit]; fn = np.cross(cc[:, 1] - cc[:, 0], cc[:, 2] - cc[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-9)[:, None]; GL.append((p.group, (cc - fn[:, None] * 0.008).reshape(-1, 3), nn.reshape(-1, 3)))

# ---------- pack
PIV = dict(META.get('pivots', {})); local = set(spin); groups = {}
def add(group, mat, C, N, U=None, K=None): groups.setdefault((group, mat), []).append((C, N, U, K))
for p in PARTS:
    if p.mat == 'skin': add(p.group, 'skin', p.C[0], p.C[1], p.C[2])
    else: c, n, _, _ = corners(p, False); o = rays(c, n) if p.group not in spin else np.ones(len(c)); K = np.empty((len(c), 4)); K[:, :3] = np.array(p.col) * (0.25 + 0.75 * o)[:, None]; K[:, 3] = p.sheen; add(p.group, 'part', c, n, None, K)
for g, c, n in GL: add(g, 'glass', c, n)
blob, head, R, tot = bytearray(), [], 32.0, 0
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for (g, m), L in sorted(groups.items()):
    C, N = np.concatenate([l[0] for l in L]).astype(float), np.concatenate([l[1] for l in L]); U = np.concatenate([l[2] for l in L]) if m == 'skin' else None; K = np.concatenate([l[3] for l in L]) if m == 'part' else None
    if g not in local: C = C - (np.array([PIV[g][0], PIV[g][1], PIV[g][2]]) if g in PIV else np.array([0, GH, S0]))
    cols = [np.round(C / R * 32767).astype(np.int16), np.round(np.clip(N, -1, 1) * 127).astype(np.int8)]
    if U is not None: cols.append(np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16))
    if K is not None: cols.append(np.round(np.clip(np.concatenate([np.sqrt(np.clip(K[:, :3], 0, 1)), K[:, 3:]], 1), 0, 1) * 255).astype(np.uint8))
    key = np.concatenate([c.astype(np.int32) for c in cols], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(first); rank = np.empty(len(order), int); rank[order] = np.arange(len(order)); first = first[order]; I = rank[inv].reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    e = dict(g=g, m=m, n=len(first), i=I.size, p=put(cols[0][first]), a=put(cols[1][first])); big = len(first) > 65535
    if U is not None: e['u'] = put(cols[2][first])
    if K is not None: e['k'] = put(cols[2][first])
    e['x'] = put(I.astype(np.uint32 if big else np.uint16)); e['big'] = int(big); head.append(e); tot += len(I); print('   ', g, m, len(first), 'corners', len(I), 'triangles')
fix3 = lambda c: [round(float(c[0]), 4), round(float(c[1]) - GH, 4), round(float(c[2]) - S0, 4)]
out = {k: v for k, v in META.items() if k not in ('pivots', 'rotors', 'points')}; out.update(r=R, parts=head, pivots={k: fix3(v) for k, v in PIV.items()}, points={k: [fix3(q) for q in v] if isinstance(v[0], (tuple, list)) else fix3(v) for k, v in META.get('points', {}).items()}, rotors=[dict(r, at=fix3(r['at'])) for r in rotors])
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); data = struct.pack('<I', len(js)) + js + bytes(blob)
with open(f'{A.out}/{A.id}.bin', 'wb') as f: f.write(gzip.compress(data, 9, mtime=0))
say(tot, 'triangles,', sum(os.path.getsize(f'{A.out}/{A.id}{e}') for e in ('.bin', '.webp', '-data.webp')) // 1024, 'KB')

# ---------- the Blender file and pictures to look at
if A.blend or A.look:
    for r in rotors:
        q = Vector((0, 1, 0)).rotation_difference(Vector(r.get('axis', (0, 1, 0))).normalized()); Mx = Matrix.Translation(Vector(r['at'])) @ q.to_matrix().to_4x4()
        for p in PARTS:
            if p.group == r['group']: p.ob.matrix_world = Mx
    skinpic.save(f'{A.tmp}/{A.id}.png'); datapic.save(f'{A.tmp}/{A.id}-data.png'); mt = bpy.data.materials.new('skin'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{A.tmp}/{A.id}.png'); im2 = nt.nodes.new('ShaderNodeTexImage'); im2.image = bpy.data.images.load(f'{A.tmp}/{A.id}-data.png'); im2.image.colorspace_settings.name = 'Non-Color'; sp = nt.nodes.new('ShaderNodeSeparateColor')
    for im_ in (im, im2): im_.image.pack()
    nt.links.new(im.outputs[0], bs.inputs['Base Color']); nt.links.new(im.outputs[1], bs.inputs['Alpha']); nt.links.new(im2.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], bs.inputs['Roughness']); nt.links.new(sp.outputs[2], bs.inputs['Metallic'])
    M_ = {}
    for p in PARTS:
        p.ob.data.materials.clear(); p.ob.hide_render = False
        if p.mat == 'skin': p.ob.data.materials.append(mt); continue
        k = (*p.col, p.sheen); q = M_.get(k)
        if not q: q = M_[k] = bpy.data.materials.new('part'); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*p.col, 1); b.inputs['Metallic'].default_value = 1 if p.sheen > 0.75 else 0; b.inputs['Roughness'].default_value = 0.75 - 0.45 * p.sheen
        p.ob.data.materials.append(q)
    glm = bpy.data.materials.new('glass'); glm.use_nodes = True; b = glm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.01, 0.012, 0.014, 1); b.inputs['Roughness'].default_value = 0.03; b.inputs['Alpha'].default_value = 0.6
    for g, c, n in GL: o = kit.mesh('glass', c, np.arange(len(c), dtype=np.int32).reshape(-1, 3)); o.data.materials.append(glm)
    if A.blend:
        e = bpy.data.objects.new(A.id, None); sc.collection.objects.link(e)
        for o in list(sc.collection.objects):
            if o.type == 'MESH': o.parent = e
        e.rotation_euler = (math.pi / 2, 0, 0)  # stands upright in Blender
        os.makedirs(A.blend, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=f'{os.path.abspath(A.blend)}/{A.id}.blend', compress=True); e.rotation_euler = (0, 0, 0)
if A.look:
    w = sc.world; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); xy = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], xy.inputs[0]); nt.links.new(xy.outputs[1], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0])
    e = rp.color_ramp.elements; e[0].position = 0.0; e[0].color = (0.17, 0.15, 0.12, 1); e[1].position = 0.12; e[1].color = (0.75, 0.85, 1, 1); x = e.new(0.001); x.color = (0.5, 0.47, 0.42, 1); x = e.new(0.6); x.color = (0.16, 0.32, 0.7, 1); bg.inputs[1].default_value = 1.5
    li = bpy.data.lights.new('sun', 'SUN'); li.energy = 4.5; li.angle = 0.01; lo = bpy.data.objects.new('sun', li); sc.collection.objects.link(lo); lo.rotation_mode = 'QUATERNION'; lo.rotation_quaternion = Vector((-0.55, -0.9, 0.5)).to_track_quat('-Z', 'Y')
    sc.render.resolution_x, sc.render.resolution_y = 1100, 620; sc.cycles.samples = 14; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; sc.render.image_settings.file_format = 'PNG'
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; L = META['length']; c = np.array([0, META['height'] * 0.5, L * 0.5]); D = {'fl': (-0.75, 0.25, -0.9), 'br': (0.8, 0.35, 0.95), 'side': (1, 0.0, 0), 'left': (-1, 0, 0), 'top': (0.001, 1, 0), 'front': (0, 0.05, -1), 'nose': (0.7, 0.2, -0.9), 'low': (0.6, -0.35, -0.8), 'mid': (0.9, 0.25, -0.25), 'tail': (0.7, 0.2, 0.6)}
    for v in A.views.split(','):
        d = np.array(D[v], float); d /= np.linalg.norm(d); near = v in ('nose', 'mid', 'tail', 'low'); at = np.array([0, META['height'] * 0.45, {'nose': 0.17, 'low': 0.3, 'mid': 0.38, 'tail': 0.88}[v] * L]) if near else c; cam.lens = 60; cam.type = 'ORTHO' if v in ('side', 'left', 'top', 'front') else 'PERSP'; cam.ortho_scale = L * 1.15 if v != 'front' else L * 0.62
        co.location = Vector(at + d * L * (0.62 if near else 1.75)); bk = Vector(d); rt = (Vector((0, 1, 0)) if v != 'top' else Vector((0, 0, -1))).cross(bk).normalized(); q = Matrix((rt, bk.cross(rt), bk)).transposed().to_quaternion(); co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = q; cam.clip_end = 400; sc.render.filepath = f'{A.tmp}/{A.id}_{v}.png'; bpy.ops.render.render(write_still=True)
    say('pictures')
