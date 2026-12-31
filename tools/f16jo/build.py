"""Builds the Jordanian F-16AM in Blender (as a Python module), bakes its shade, writes the game's geometry and a .blend to look at.
python build.py <work folder>   -> parts.json, lay.npz, ao.png, f16jo.blend"""
import bpy, sys, json, math, numpy as np, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/f16jo'; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
PARTS = []; ISL = {}   # islands of the picture: name -> [u0, v0, metres across, metres down, scale]
# ---- the picture: 18.4 x 9.2 metres of skin at 222 px a metre
AT = (18.4, 9.2)
def isl(n, x, y, s=1, flip=False): ISL[n] = (x, y, s, flip); return lambda a, b: ((x + a*s) / AT[0], 1 - (y + b*s) / AT[1])

def mesh(name, V, F, UV=None, mat='skin', side='b', where='m', sharp=38, extra=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], F); 
    if UV is not None:
        l = me.uv_layers.new(name='UV'); idx = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', np.asarray(UV, np.float32)[idx].ravel())
    me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o['mat'] = mat; o['side'] = side; o['where'] = where; o['sharp'] = sharp
    for k, v in (extra or {}).items(): o[k] = v
    m = bpy.data.materials.get(mat) or bpy.data.materials.new(mat); me.materials.append(m); PARTS.append(o); return o
def grid(P, UV=None, flip=False):
    """P: rows x columns x 3"""
    P = np.asarray(P, float); r, c = P.shape[:2]; F = []
    for i in range(r-1):
        for j in range(c-1):
            a, b, d, e = i*c+j, i*c+j+1, (i+1)*c+j+1, (i+1)*c+j; q = (a, b, d, e) if not flip else (a, e, d, b); pts = [P.reshape(-1, 3)[k] for k in q]
            u = [q[0]]; 
            for k in range(1, 4):
                if np.linalg.norm(pts[k]-P.reshape(-1, 3)[u[-1]]) > 1e-6 and np.linalg.norm(pts[k]-pts[0]) > 1e-6: u.append(q[k])
            if len(u) >= 3: F.append(tuple(u))
    return P.reshape(-1, 3), F, (None if UV is None else np.asarray(UV, float).reshape(-1, 2))
def join(L):
    V, F, U, n = [], [], [], 0
    for v, f, u in L: V.append(v); F += [tuple(i+n for i in q) for q in f]; n += len(v); U.append(u if u is not None else np.zeros((len(v), 2)))
    return np.concatenate(V), F, np.concatenate(U)
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def boolean(o, cutter, op='DIFFERENCE'):
    act(o); m = o.modifiers.new('b', 'BOOLEAN'); m.object = cutter; m.operation = op; m.solver = 'EXACT'; bpy.ops.object.modifier_apply(modifier='b')
def box(name, x0, x1, y0, y1, z0, z1, mat='dark', **k):
    V = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]; F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; return mesh(name, V, F, None, mat, **k)
def drop(o): PARTS.remove(o) if o in PARTS else None; bpy.data.objects.remove(o)

# ================= body
UVU = isl('bodyU', 7.12, .05); UVL = isl('bodyL', 7.12, 1.85); BN = 30
def stations(a, b, n, more=()): return np.array(sorted(set(np.round(np.concatenate([np.linspace(a, b, n), more]), 4))))
CUT = [-4.26, -2.43]; zs = stations(Z0, Z1, 150, [-7.0, -6.98, -6.9, -5.07, -5.075, *CUT, -4.45, -4.41, -4.36]); zs = zs[zs <= Z1]
SEC = {z: body(z, BN) for z in zs}
def arc(p): return np.concatenate([[0], np.cumsum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 1])))])
def body_piece(name, za, zb):
    Z = zs[(zs >= za - 1e-6) & (zs <= zb + 1e-6)]; L = []
    for k, uvf, fl in ((0, UVU, False), (1, UVL, False)):
        P = [[(x, y, z) for x, y in SEC[z][k]] for z in Z]; U = []
        for z in Z: s = arc(SEC[z][k]); s = s if k == 0 else s[-1] - s; U.append([uvf(z, q) for q in s])
        L.append(grid(P, U, True))
    v, f, u = join(L); return mesh(name, v, f, u, 'skin', where='core')
nose = body_piece('nose', Z0, CUT[0]); mid = body_piece('mid', CUT[0], CUT[1]); aft = body_piece('aft', CUT[1], Z1)
# the edge of the shelf/wing root has a thickness: close it
edge = []
Zs = zs[zs > 2.9]; edge.append(grid([[(SEC[z][0][-1][0], SEC[z][0][-1][1], z), (SEC[z][1][0][0], SEC[z][1][0][1], z)] for z in Zs], [[UVU(z, 1.62), UVU(z, 1.70)] for z in Zs], True))
v, f, u = join(edge); mesh('edge', v, f, u, 'skin')
# shelf ends behind the body: beaver-tail with the split speed brakes, right side
BR = 1.17
def shelf(z, k): # section of the shelf behind z = 5.92: outer edge, inner edge, half thickness
    t = (z - 5.92) / .95; return BR - .02*t, .66 + .05*t, .115*(1-t) + .018*t, .02
sh = [];
for sgn, nm in ((1, 'brakeU'), (-1, 'brakeL')):
    Z = np.linspace(5.93, 6.87, 7); n = 6; P = []; U = []
    for z in Z:
        xo, xi, h, yc = shelf(z, 0); xx = np.linspace(xi, xo, n+1); P.append([(x, yc + sgn*h*(1 - .25*abs((x-xi)/(xo-xi)*2-1)**6), z) for x in xx] + [(xo, yc + sgn*.004, z), (xi, yc + sgn*.004, z), (xi, yc + sgn*h*.75, z)]); U.append([(UVU if sgn > 0 else UVL)(z, .6 + x - xi) for x in xx] + [(UVU if sgn > 0 else UVL)(z, 1.2)]*3)
    v, f, u = grid(P, U, sgn > 0); c = len(P[0]); f.append(tuple(range(c-1)) if sgn < 0 else tuple(range(c-2, -1, -1))); f.append(tuple((len(Z)-1)*c+i for i in (range(c-1) if sgn > 0 else range(c-2, -1, -1))))
    mesh(nm, v, f, u, 'skin', extra={'pivot': [0, .02, 5.93], 'axis': [1, 0, 0], 'kind': 'brake', 'max': .8, 'sgn': -1 if sgn > 0 else 1})
# end of the body between shelf and nozzle
E = SEC[zs[-1]]; ring = [tuple(p) for p in E[0]] + [tuple(p) for p in E[1][1:]]; mesh('bulk', [(x, y, Z1) for x, y in ring] + [(.55*math.sin(a), .55*math.cos(a), Z1) for a in np.linspace(0, math.pi, len(ring))], [(i, len(ring)+i, len(ring)+i+1, i+1) for i in range(len(ring)-1)], None, 'dark')

# ================= intake and belly
UVT = isl('trunk', 3.30, 3.50); TN = 22; Zt = stations(TZ0, TZ1, 70, [-3.23, -3.2, -3.1])
def tr(z, off=0): p = trunk(z, TN, off); return np.array([(x, y, rake(z, y)) for x, y in p])
P = [tr(z) for z in Zt]; U = [[UVT(q[2], s) for q, s in zip(p, arc(p))] for p in P]; ou = grid(P, U, True)
v, f, u = ou; TR = mesh('trunk', v, f, u, 'skin')
inn = [tr(Zt[0])]; 
for z, o in ((TZ0+.004, .012), (TZ0+.02, .026), (TZ0+.06, .038), (TZ0+.15, .046), (TZ0+.5, .055), (TZ0+1.0, .07), (TZ0+1.7, .10), (TZ0+2.4, .14)):
    q = tr(z, o); t = min(1, max(0, z-TZ0)/.8); q[:, 1] = -.5 + (q[:, 1]+.5)*(1-.38*t); inn.append(q)
v, f, _ = grid(inn); mesh('duct', v, f, None, 'duct'); e = inn[-1]; mesh('fan', [(0, -.76, e[0][2])] + [tuple(q) for q in e], [(0, i+1, i+2) for i in range(len(e)-1)], None, 'hole')
c = TZ0; mesh('splitter', *join([grid([[(0, -.478, c-.16), (.42, -.478, c-.06), (.585, -.505, c+.01)], [(0, -.47, c+.6), (.45, -.47, c+.6), (.60, -.49, c+.6)]]), grid([[(0, -.492, c-.16), (.42, -.492, c-.06), (.585, -.515, c+.01)], [(0, -.52, c+.6), (.45, -.52, c+.6), (.60, -.53, c+.6)]], None, True)])[:2], None, 'grey')
diverter = mesh('diverter', *grid([[(0, -.36, -2.9), (.03, -.36, -2.9), (.03, -.52, -2.9)], [(0, -.36, -1.9), (.36, -.36, -1.9), (.36, -.52, -1.9)], [(0, -.36, -1.0), (.42, -.36, -1.0), (.42, -.52, -1.0)]], None, True)[:2], None, 'dark')

# ================= bays. The doors are cut out of the skin itself, so they close flush
def bay(name, x0, x1, z0, z1, depth, hinge, side, sd, phase):
    y0 = -1.6; C = box('cut', x0, x1, y0, -.99 if name != 'mbay' else -.86, z0, z1); door = TR.copy(); door.data = TR.data.copy(); bpy.context.scene.collection.objects.link(door); door.name = 'door_'+name
    return C, door
def make_bay(name, xa, xb, z0, z1, ytop, hinge_x, sd, side):
    """cut an opening, keep the skin as a door with thickness, line the hole"""
    full = TR.copy(); full.data = TR.data.copy(); bpy.context.scene.collection.objects.link(full); C = box('cut', xa, xb, -1.5, -.55, z0, z1); g = .006; C2 = box('cut2', xa+g, xb-g, -1.5, -.55, z0+g, z1-g)
    if xa < 0: # the nose bay spans the centre: cut the half skin only, the door is mirrored below
        pass
    # door = the skin inside the cutter: bmesh bisect by the four planes keeps the picture coordinates
    import bmesh
    bm = bmesh.new(); bm.from_mesh(full.data)
    for co, no in (((xa+g, 0, 0), (-1, 0, 0)), ((xb-g, 0, 0), (1, 0, 0)), ((0, 0, z0+g), (0, 0, -1)), ((0, 0, z1-g), (0, 0, 1)), ((0, -.62, 0), (0, 1, 0))):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    if xa < 0:
        geo = bmesh.ops.duplicate(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:])['geom']; vs = [q for q in geo if isinstance(q, bmesh.types.BMVert)]
        for q in vs: q.co.x *= -1
        bmesh.ops.reverse_faces(bm, faces=[q for q in geo if isinstance(q, bmesh.types.BMFace)]); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    bm.to_mesh(full.data); bm.free(); full.name = 'door_'+name; act(full); m = full.modifiers.new('s', 'SOLIDIFY'); m.thickness = .028; m.offset = -1; m.use_even_offset = True; m.material_offset = 1; m.material_offset_rim = 1
    full.data.materials.append(bpy.data.materials.get('bay') or bpy.data.materials.new('bay')); bpy.ops.object.modifier_apply(modifier='s')
    P = np.array([q.co for q in full.data.vertices]); hy = P[np.abs(P[:, 0]-hinge_x) < .03][:, 1].min(); full['mat'] = 'skin'; full['side'] = side; full['where'] = 'm'; full['sharp'] = 38; full['door'] = name; full['pivot'] = [hinge_x, float(hy), (z0+z1)/2]; full['sd'] = sd; PARTS.append(full)
    bm = bmesh.new(); bm.from_mesh(TR.data)
    def inside(q): return True
    # hole in the skin: split along the planes, then remove what lies inside
    for co, no in (((xa, 0, 0), (1, 0, 0)), ((xb, 0, 0), (1, 0, 0)), ((0, 0, z0), (0, 0, 1)), ((0, 0, z1), (0, 0, 1))): bmesh.ops.bisect_plane(bm, geom=[q for q in bm.verts[:]+bm.edges[:]+bm.faces[:]], plane_co=co, plane_no=no)
    gone = [q for q in bm.faces if xa < q.calc_center_median().x < xb and z0 < q.calc_center_median().z < z1 and q.calc_center_median().y < -.62]; bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(TR.data); bm.free()
    # lining
    x0 = max(0, xa); 
    def low(x, z): 
        p = tr(z); lo = p[p[:, 1] < -.6]; o = np.argsort(lo[:, 0]); return float(np.interp(x, lo[o, 0], lo[o, 1]))
    Z = np.linspace(z0, z1, 9); w = []
    for X in ([xa, xb] if xa >= 0 else [xb]): w.append(grid([[(X, low(X, z), z), (X, ytop, z)] for z in Z]))
    for z in (z0, z1): xx = np.linspace(x0, xb, 5); w.append(grid([[(x, low(x, z), z), (x, ytop, z)] for x in xx]))
    w.append(grid([[(x0, ytop, z), (xb, ytop, z)] for z in Z]))
    for i in range(1, 7): z = z0 + (z1-z0)*i/7; w.append(grid([[(x0, ytop-.002, z-.012), (xb, ytop-.002, z-.012)], [(x0, ytop-.05, z), (xb, ytop-.05, z)], [(x0, ytop-.002, z+.012), (xb, ytop-.002, z+.012)]])) # frames
    v, f, _ = join(w); mesh('lining_'+name, v, f, None, 'bay'); drop(C); drop(C2)
make_bay('nose', -.23, .23, -2.42, -1.05, -.965, .23, 1, 'r')
make_bay('main', .10, .60, .42, 1.98, -.80, .60, 1, 'b')

# ================= wing. pieces: box, leading-edge flap, flaperon
UVW = isl('wingU', 2.05, 5.75-1.1); UVX = isl('wingL', 7.35, 5.75-1.1)
YW = .10
def wing_piece(name, xa, xb, ca, cb, extra=None, n=12, m=8, nose_=False, tail=False):
    """ca, cb: chord fractions as functions of x"""
    X = np.linspace(xa, xb, m+1); up, lo, uu, ul = [], [], [], []
    for x in X:
        a, b = ca(x), cb(x); t = np.linspace(0, 1, n+1); t = t**1.7 if nose_ else t; c = a + (b-a)*t; ch = wte(x)-wle(x); z = wle(x) + c*ch; h = TC*ch*foil(c)/2*1.0*2*.5
        h = TC*ch*np.interp(c, FC, FY)
        up.append([(x, YW+q, w) for q, w in zip(h, z)]); lo.append([(x, YW-q, w) for q, w in zip(h, z)]); uu.append([UVW(w, x) for w in z]); ul.append([UVX(w, x) for w in z])
    L = [grid(up, uu, True), grid(lo, ul)]; up = np.array(up); lo = np.array(lo); uu = np.array(uu); ul = np.array(ul)
    for j in (0, -1): # front and back walls
        if j == 0 and nose_: continue
        L.append(grid(np.stack([up[:, j], lo[:, j]], 1), np.stack([uu[:, j], uu[:, j]], 1), j == -1))
    for i in (0, -1): L.append(grid(np.stack([up[i], lo[i]], 1), np.stack([uu[i], uu[i]], 1), i == 0))
    v, f, u = join(L); return mesh(name, v, f, u, 'skin', extra=extra)
LEc = lambda x: .115 + .075*(x-1.16)/(TIPX-1.16); TEc = lambda x: 1 - .205 - .02*(x-1.16)/3; one = lambda x: 1.0; zero = lambda x: 0.0
XR, XF, XA, XB, XT = 1.12, 1.42, 1.24, 3.42, TIPX
def pv(x, c): return [x, YW, float(wle(x) + c*(wte(x)-wle(x)))]
def ax(p, q): d = np.array(q)-np.array(p); return list(map(float, d/np.linalg.norm(d)))
# fixed box in three spans so that the cut-outs for flap and flaperon are real
g = .004
wing_piece('box0', XR, XA, zero, one, nose_=True, m=1); wing_piece('box1', XA, XF, zero, TEc, nose_=True, m=2); wing_piece('box2', XF, XB, LEc, TEc, m=10); wing_piece('box3', XB, XT-.02, LEc, one, m=5)
gl = lambda x: LEc(x) - .002; gt = lambda x: TEc(x) + .002
wing_piece('lef', XF+g, XT-.03, zero, gl, nose_=True, m=14, n=9, extra={'pivot': pv(XF, LEc(XF)), 'axis': ax(pv(XF, LEc(XF)), pv(XT, LEc(XT))), 'kind': 'lef', 'max': .4, 'sgn': -1})
wing_piece('flaperon', XA+g, XB-g, gt, one, m=8, n=7, extra={'pivot': pv(XA, TEc(XA)), 'axis': ax(pv(XA, TEc(XA)), pv(XB, TEc(XB))), 'kind': 'flaperon', 'max': .45, 'sgn': 1})

# ================= tailplane, fin, ventral fins: thin double-wedge like sections
def panel(outline, tc, place, uvs, name, si=0, n=10, m=10, c0=zero, c1=one, s0=0, s1=1, extra=None, both=True, mat='skin'):
    """outline: function s -> (le, te, span position)"""
    A, B, ua, ub = [], [], [], []
    for s in np.linspace(s0, s1, m+1):
        le, te, sp = outline(s); ch = te-le; c = c0(s) + (c1(s)-c0(s))*np.linspace(0, 1, n+1)**(1.5 if c0(s) == 0 else 1); z = le + c*ch; h = tc*ch*np.interp(c, FC, FY)
        A.append([place(sp, q, w) for q, w in zip(h, z)]); B.append([place(sp, -q, w) for q, w in zip(h, z)]); ua.append([uvs[0](w, sp) for w in z]); ub.append([uvs[1](w, sp) for w in z])
    A = np.array(A); B = np.array(B); ua = np.array(ua); ub = np.array(ub); fl = si == 0; L = [grid(A, ua, fl)]
    if both: L.append(grid(B, ub, not fl))
    M = B if both else np.array([[place(outline(s)[2], 0, w[2]) if False else (0*w[0], w[1], w[2]) for w in r] for s, r in zip(np.linspace(s0, s1, m+1), A)])
    L.append(grid(np.stack([A[:, -1], M[:, -1]], 1), np.stack([ua[:, -1]]*2, 1), fl)); 
    if c0(s0) > 0: L.append(grid(np.stack([A[:, 0], M[:, 0]], 1), np.stack([ua[:, 0]]*2, 1), not fl))
    for i in (0, -1): L.append(grid(np.stack([A[i], M[i]], 1), np.stack([ua[i]]*2, 1), (i == 0) == fl))
    v, f, u = join(L); return mesh(name, v, f, u, mat, extra=extra)
UE, UF = isl('tailU', 9.04, 2.60), isl('tailL', 11.34, 2.60); AN = math.radians(-10)
def tail_o(s): x = 1.19 + (2.79-1.19)*s; le = 4.86 + (x-1.19)*.8391; te = 6.98 if x < 2.52 else 6.98 - (x-2.52)*.62; return le, te, x
def tplace(sp, h, z): r = sp-1.17; return (1.17 + r*math.cos(AN) - h*math.sin(AN), .0 + r*math.sin(AN) + h*math.cos(AN), z)
panel(tail_o, .034, tplace, (UE, UF), 'elev', m=14, extra={'pivot': [1.17, 0, 6.02], 'axis': [math.cos(AN), math.sin(AN), 0], 'kind': 'elev', 'max': .36, 'sgn': 1})
FS = 1.5; UVf = isl('fin', 7.45, 5.90+3.16*FS, FS); ISL['fin'] = (7.45, 5.90+3.16*FS, FS, True); UVf = lambda z, y: ((7.45 + z*FS)/AT[0], 1 - (5.90 + (3.16-y)*FS)/AT[1])
FB, FT = .98, 3.10
def fin_o(s): y = FB + (FT-FB)*s; return 3.60 + (y-FB)*1.245, 6.28 + (y-FB)*.505, y
Fc = lambda s: .735; YR0, YR1 = .06, .80
fp = lambda sp, h, z: (h, sp, z)
panel(fin_o, .036, fp, (UVf, UVf), 'fin0', si=1, s0=0, s1=YR0, m=1, both=False); panel(fin_o, .036, fp, (UVf, UVf), 'fin1', si=1, s0=YR0, s1=YR1, c1=Fc, m=10, both=False); panel(fin_o, .036, fp, (UVf, UVf), 'fin2', si=1, s0=YR1, s1=1, m=4, both=False)
def fpv(s): a, b, y = fin_o(s); return [0, y, a+(b-a)*.735]
panel(fin_o, .036, fp, (UVf, UVf), 'rudder', si=1, s0=YR0+.003, s1=YR1-.003, c0=lambda s: .738, m=8, n=6, both=False, extra={'pivot': fpv(YR0), 'axis': ax(fpv(YR0), fpv(YR1)), 'kind': 'rud', 'max': .45, 'sgn': 1})
def loft(name, rows, uv, mat='skin', n=12, sub=6, both=False, **k):
    """rows: z, half width, top, bottom, x centre; superellipse 2.4; half body (x >= 0) unless both"""
    f = table(rows); Z = np.concatenate([np.linspace(a[0], b[0], sub, endpoint=False) for a, b in zip(rows[:-1], rows[1:])] + [[rows[-1][0]]]); P, U = [], []
    a = np.linspace(math.pi/2, -math.pi/2 if not both else -1.5*math.pi, (2 if not both else 4)*n//2+1)
    for z in Z:
        w, t, b = [float(q(z)) for q in f[:3]]; xc = float(f[3](z)) if len(f) > 3 else 0; e = 2/k.get('ne', 2.3); r = [(xc + np.sign(np.cos(q))*abs(np.cos(q))**e*w if abs(np.cos(q)) > 1e-9 else xc, (t+b)/2 + np.sign(np.sin(q))*abs(np.sin(q))**e*(t-b)/2, z) for q in a]; P.append(r); s = arc(np.array(r)[:, :2]); U.append([uv(z, q) if uv else (0, 0) for q in s])
    v, fc, u = grid(P, U, True); c = len(P[0]); nr = len(P); fc.append(tuple(range(c))); fc.append(tuple((nr-1)*c + i for i in range(c-1, -1, -1))); k.pop('ne', None); return mesh(name, v, fc, u if uv else None, mat, **k)
UFB = isl('spine', 6.85, 3.55)
loft('spine', [[2.30, .02, .69, .55], [2.75, .075, .79, .52], [3.4, .12, .925, .5], [4.2, .15, 1.02, .5], [5.4, .165, 1.045, .52], [6.2, .17, 1.045, .50], [6.8, .165, 1.03, .53], [6.95, .15, 1.01, .56]], UFB, ne=2.8)
loft('chute', [[6.952, .13, .98, .59], [6.99, .125, .97, .60], [7.03, .10, .93, .64]], None, 'dark', n=10, sub=2)
loft('fincap', [[6.35, .012, 3.135, 3.085], [6.6, .035, 3.15, 3.07], [7.2, .045, 3.15, 3.055], [7.52, .045, 3.145, 3.055], [7.56, .03, 3.13, 3.07]], None, 'light', n=8, sub=3)
UV2 = isl('ventral', 8.72, 5.90)
def ven_o(s): y = .30 + .72*s; return 2.78 + s*.36, 4.42 - s*.10, y
VA = math.radians(15); panel(ven_o, .03, lambda sp, h, z: (.36 + (sp-.3)*math.sin(VA) + h*math.cos(VA), -.55 - (sp-.3)*math.cos(VA) + h*math.sin(VA), z), (UV2, UV2), 'ventral', si=0, m=3, n=8)

# ================= canopy, cockpit
CN = 16
def can(z, off=0): w, h, s = [float(q(z)) for q in CANOPY]; a = np.linspace(math.pi/2, 0, CN+1); return [((w+off)*math.sin(math.pi/2-q) if q < math.pi/2 else 0, s + (h+off)*math.sin(q)**.94, z) for q in a] + [((w+off), s-.09, z)]
Zc = np.concatenate([[-4.46, -4.43, -4.38], np.linspace(-4.3, -2.25, 26)]); v, f, _ = grid([can(z) for z in Zc], None, True); mesh('glass', v, f, None, 'glass', where='core', extra={'hide': 1})
Za = np.linspace(-2.16, -1.22, 12); v, f, _ = grid([can(z) for z in Za], None, True); mesh('glassAft', v, f, None, 'smoke', where='core', extra={'hide': 1})
def strip(name, Z, off): v, f, _ = join([grid([can(z, off) for z in Z], None, True), grid([[can(Z[0], off)[i], can(Z[0], -.02)[i]] for i in range(CN+2)]), grid([[can(Z[-1], off)[i], can(Z[-1], -.02)[i]] for i in range(CN+2)], None, True)]); mesh(name, v, f, None, 'frame', where='core', extra={'hide': 1})
strip('bow', np.linspace(-2.255, -2.15, 3), .010); 
def sill(name, Za, a0, a1, off, mat): # a rail along the foot of the glass
    P = []
    for z in Za: w, h, s = [float(q(z)) for q in CANOPY]; P.append([((w+off)*math.cos(q), s + (h+off)*max(0, math.sin(q))**.94, z) for q in np.linspace(a1, a0, 4)] + [(w+off, s-.07, z)])
    v, f, _ = grid(P, None, True); mesh(name, v, f, None, mat, where='core', extra={'hide': 1})
sill('sill', np.concatenate([[-4.45, -4.42, -4.37], np.linspace(-4.3, -1.24, 34)]), 0, .10, .006, 'frame')
# spine rib that divides the two rear windows
P = []; 
for z in np.linspace(-2.16, -1.2, 10): q = can(z, .006); P.append([q[0], q[1], q[2], q[3]])
v, f, _ = grid(P, None, True); mesh('rib', v, f, None, 'frame', where='core', extra={'hide': 1})
# the opening for the pilot
bm_cut = None
import bmesh
for o in (nose, mid, aft):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for co, no in (((.34, 0, 0), (1, 0, 0)), ((0, 0, -4.02), (0, 0, 1)), ((0, 0, -2.32), (0, 0, 1))): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=co, plane_no=no)
    bmesh.ops.delete(bm, geom=[q for q in bm.faces if q.calc_center_median().x < .34 and -4.02 < q.calc_center_median().z < -2.32 and q.calc_center_median().y > .3], context='FACES'); bm.to_mesh(o.data); bm.free()
def topat(x, z): p = body(z, 60)[0]; return float(np.interp(x, p[:, 0], p[:, 1]))
Z = np.linspace(-4.02, -2.32, 12); T = [grid([[(.34, topat(.34, z)+.004, z), (.34, .12, z)] for z in Z], None, True), grid([[(.34, .12, z), (0, .12, z)] for z in Z], None, True)]
for z in (-4.02, -2.32): T.append(grid([[(x, topat(x, z)+.004, z), (x, .12, z)] for x in np.linspace(0, .34, 5)]))
v, f, _ = join(T); mesh('tub', v, f, None, 'cabin', where='core', extra={'hide': 1})
mesh('coam', *grid([[(0, .70, -4.05), (.2, .69, -4.05), (.33, .62, -4.05)], [(0, .80, -3.85), (.2, .79, -3.85), (.335, .66, -3.85)], [(0, .83, -3.62), (.19, .82, -3.62), (.335, .67, -3.62)], [(0, .80, -3.60), (.18, .79, -3.60), (.33, .64, -3.60)], [(0, .45, -3.66), (.2, .45, -3.66), (.33, .45, -3.66)]], None, True)[:2], None, 'cabin', where='core', extra={'hide': 1})
box('hudA', 0, .10, .80, .87, -3.76, -3.66, 'dark', where='core', extra={'hide': 1}); mesh('hudG', [(0, .86, -3.68), (.09, .86, -3.68), (.075, .985, -3.72), (0, .985, -3.72)], [(0, 1, 2, 3)], None, 'smoke', where='core', extra={'hide': 1})
for x0, x1 in ((.22, .335),): box('console', x0, x1, .40, .52, -3.55, -2.5, 'dark', where='core', extra={'hide': 1})

# ================= small fittings
def tube(name, pts, r, mat, n=10, side='b', where='m', caps=True, **k):
    """pts: points along the axis, r: radius at each"""
    P = []; pts = [Vector(p) for p in pts]; r = r if hasattr(r, '__len__') else [r]*len(pts)
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]).normalized(); a = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); b = d.cross(a); P.append([tuple(p + a*math.cos(t)*r[i] + b*math.sin(t)*r[i]) for t in np.linspace(0, 2*math.pi, n+1)])
    v, f, _ = grid(P); 
    if caps: c = n+1; f += [tuple(range(n)), tuple((len(P)-1)*c + i for i in range(n-1, -1, -1))]
    return mesh(name, v, f, None, mat, side=side, where=where, **k)
def turned(name, prof, mat, cx=0, cy=0, n=20, side='b', where='m', axis='z', **k):
    """prof: (along, radius)"""
    P = [[(cx + r*math.cos(t), cy + r*math.sin(t), z) if axis == 'z' else (z, cy + r*math.cos(t), cx + r*math.sin(t)) for t in np.linspace(0, 2*math.pi, n+1)] for z, r in prof]; v, f, _ = grid(P, None, axis == 'z'); return mesh(name, v, f, None, mat, side=side, where=where, **k)
tube('pitot', [(0, -.10, -7.03), (0, -.10, -7.12), (0, -.10, -7.18), (0, -.10, -7.58), (0, -.10, -7.6)], [.03, .024, .013, .011, .004], 'steel', side='r', where='core')
tube('aoa', [(.375, .03, -5.32), (.45, .03, -5.32)], [.014, .008], 'steel', where='core'); tube('aoaV', [(.44, .03, -5.36), (.445, .03, -5.24)], [.006, .003], 'steel', where='core')
loft('rwr', [[-4.98, .006, .235, .215, .45], [-4.9, .035, .255, .19, .452], [-4.75, .055, .265, .18, .468], [-4.6, .045, .255, .19, .485], [-4.48, .006, .235, .21, .495]], None, 'light', n=8, sub=3, both=True, where='core')
loft('iff', [[-5.0, .05, .47, .38], [-4.9, .16, .505, .38], [-4.7, .19, .555, .45], [-4.52, .16, .585, .5], [-4.46, .1, .575, .5]], None, 'grey', n=8, sub=3, where='core')
for i, z in enumerate((-4.86, -4.74, -4.62, -4.50)): pass
def bladeP(name, z, y, c, h, sw, side='r', mat='grey', where='m', x=0): # aerial
    v = [(x+s*t*c, y+q*h, z+w*c+sw*q) for q in (0, 1) for s, t, w in ((0, 0, 0), (1, .05, .4), (0, 0, 1), (-1, .05, .4))]; mesh(name, v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], None, mat, side=side, where=where)
bladeP('uhf', -.55, .82, .24, .20, .16); bladeP('tacan', -2.05, -1.17, .20, -.16, .10)
# gun port on the left strake: a trough with a dark mouth and slotted vents
loft('gun', [[-2.95, .005, .33, .30, .60], [-2.8, .03, .355, .27, .605], [-2.55, .045, .365, .255, .625], [-2.3, .03, .35, .27, .645], [-2.15, .004, .32, .30, .655]], None, 'grey', n=8, sub=3, both=True, side='l', where='core')
tube('gunM', [(.64, .318, -2.82), (.655, .315, -2.52)], [.024, .03], 'hole', side='l', where='core')
# static wicks
for x in (3.7, 3.95, 4.2, 4.42): tube('wick', [(x, YW, 3.14), (x, YW, 3.27)], [.005, .002], 'dark', n=5)
for y in (2.75, 2.9): z = 6.28+(y-FB)*.505; tube('wickF', [(0, y, z-.01), (0, y, z+.12)], [.005, .002], 'dark', n=5, side='r')

# ================= stores that stay on: tip rails with AIM-120, AIM-9 under the wing, 370-gallon tanks
RAILX = TIPX + .05
loft('rail', [[1.62, .010, .13, .07, RAILX], [1.8, .045, .155, .045, RAILX], [2.2, .055, .16, .04, RAILX], [3.7, .055, .16, .04, RAILX], [3.95, .045, .15, .05, RAILX], [4.0, .02, .12, .08, RAILX]], None, 'grey', n=8, sub=2, both=True, ne=4)
def fins4(name, cx, cy, z, sh, mat, a0=math.pi/4): # sh: outline (z, r)
    L = []
    for i in range(4):
        a = a0 + i*math.pi/2; c, s = math.cos(a), math.sin(a); th = .006; k = len(sh); v = [(cx + r*c - e*th*s, cy + r*s + e*th*c, z+q) for e in (-1, 1) for q, r in sh]; f = [tuple(range(k)), tuple(range(2*k-1, k-1, -1))] + [(i2, i2+k, (i2+1) % k + k, (i2+1) % k) for i2 in range(k)]; L.append((np.array(v), f, None))
    v, f, _ = join(L); mesh(name, v, f, None, mat)
AX, AY = RAILX + .15, .10
turned('amraam', [(.62, 0), (.68, .026), (.8, .052), (1.0, .079), (1.12, .089), (4.22, .089), (4.28, .075), (4.28, 0)], 'missile', AX, AY, 18); turned('amBand', [(1.16, .0905), (1.20, .0905)], 'yellow', AX, AY, 18); turned('amBand2', [(2.95, .0905), (2.99, .0905)], 'brown', AX, AY, 18)
fins4('amWing', AX, AY, 2.25, [(0, .088), (.28, .26), (.36, .26), (.36, .088)], 'missile'); fins4('amFin', AX, AY, 3.86, [(0, .088), (.16, .30), (.30, .30), (.36, .088)], 'missile')
SX, SY = 3.96, -.36
turned('aim9', [(1.0, 0), (1.03, .035), (1.1, .058), (1.2, .0635), (3.88, .0635), (3.9, .05), (3.9, 0)], 'missile', SX, SY, 14); turned('aim9h', [(.985, 0), (1.0, .03), (1.05, .05)], 'dark', SX, SY, 14); fins4('a9c', SX, SY, 1.33, [(0, .062), (.17, .22), (.2, .22), (.2, .062)], 'dark'); fins4('a9f', SX, SY, 3.36, [(0, .062), (.3, .30), (.52, .30), (.52, .062)], 'light'); turned('a9b', [(2.0, .0648), (2.05, .0648)], 'yellow', SX, SY, 14)
loft('a9rail', [[1.45, .01, -.24, -.29, SX], [1.6, .035, -.17, -.295, SX], [3.6, .035, -.17, -.295, SX], [3.7, .02, -.2, -.29, SX]], None, 'grey', n=6, sub=2, both=True, ne=4)
def pylon(name, x, za, zb, ya, yb, th, cut=.4): # from the wing (ya) down to the store (yb)
    n = 8; t = np.linspace(0, 1, n+1); h = th*np.sin(math.pi*np.clip(t*1.02, 0, 1))**.45; P = []
    for y, a, b in ((ya, za, zb), ((ya+yb)/2, za+cut*.5, zb), (yb, za+cut, zb-.05)): z = a+(b-a)*t; P.append([(x+q, y, w) for q, w in zip(h, z)] + [(x-q, y, w) for q, w in zip(h[::-1], z[::-1])])
    v, f, _ = grid(P); mesh(name, v, f, None, 'grey')
pylon('pylS', SX, 1.75, 3.0, .08, -.2, .035, .25)
TX, TY = 1.85, -.66
turned('tank', [(-1.50, 0), (-1.45, .035), (-1.3, .095), (-1.0, .19), (-.6, .272), (-.1, .322), (.4, .335), (2.0, .335), (2.7, .31), (3.3, .245), (3.75, .165), (3.98, .10), (4.02, .05), (4.02, 0)], 'light', TX, TY, 28); turned('tankT', [(-1.51, 0), (-1.45, .037), (-1.40, .055)], 'dark', TX, TY, 16); pylon('pylT', TX, .1, 3.0, .07, -.38, .06, .75)
for z in (.38, 2.05): turned('tankB', [(z, .337), (z+.012, .3385), (z+.024, .337)], 'grey', TX, TY, 28)
loft('cpyl', [[-.7, .01, -1.1, -1.2], [-.4, .06, -1.1, -1.275], [1.0, .065, -1.05, -1.28], [2.6, .06, -.98, -1.18], [2.9, .01, -.95, -1.05]], None, 'grey', n=8, sub=3, ne=4) if False else None

# ================= landing gear, drawn wheels down; it hangs on pivots in the game
GH = 2.0; RM, RN = .352, .228
def wheel(name, x, z, r, w, leg, side, dx):
    # tyre with grooves, dished hub with holes
    y = -GH + r; c = lambda L: [(x + a*w, b*r) for a, b in L]
    turned(name+'T', c([(-.42, .62), (-.5, .80), (-.46, .93), (-.36, .985), (-.27, 1.0), (-.2, 1.0), (-.19, .975), (-.15, .975), (-.14, 1.0), (.14, 1.0), (.15, .975), (.19, .975), (.2, 1.0), (.27, 1.0), (.36, .985), (.46, .93), (.5, .80), (.42, .62)]), 'tire', z, y, 34, axis='x', side=side, extra={'leg': leg, 'part': 'wheel', 'hub': [x, y, z]})
    turned(name+'H', c([(-.42, .63), (-.40, .60), (-.12, .56), (-.10, .20), (-.3, .18), (-.3, 0)]) , 'hub', z, y, 28, axis='x', side=side, extra={'leg': leg, 'part': 'wheel', 'hub': [x, y, z]}); turned(name+'I', c([(.42, .63), (.40, .60), (.16, .56), (.14, .22), (.38, .17), (.38, 0)]), 'hub', z, y, 28, axis='x', side=side, extra={'leg': leg, 'part': 'wheel', 'hub': [x, y, z]})
    for ring, k, rr in ((.44, 10, .055), (.31, 10, .035)):
        for i in range(k):
            a = i/k*2*math.pi + (.3 if ring < .4 else 0); xx = x + (.158 if dx > 0 else -.118)*w; P = [(xx + .002*dx, y + r*(ring*math.cos(a) + rr*math.cos(t)), z + r*(ring*math.sin(a) + rr*math.sin(t))) for t in np.linspace(0, 2*math.pi, 8, endpoint=False)]; mesh(name+'O', P, [tuple(range(8))], None, 'hole', side=side, extra={'leg': leg, 'part': 'wheel', 'hub': [x, y, z]})
wheel('mw', 1.18, 1.57, RM, .21, 'main', 'b', 1); wheel('nw', 0, -2.36, RN, .15, 'nose', 'r', 1)
S = lambda leg, part='steer', side='b': dict(side=side, extra={'leg': leg, 'part': part}); AM = Vector((1.02, -GH+RM, 1.57)); RT = Vector((.40, -.92, 1.30))
K = RT.lerp(AM, .55)
tube('mleg', [RT, RT.lerp(AM, .3), K], [.075, .066, .062], 'white', 14, **S('main')); tube('mcol', [RT.lerp(AM, .50), RT.lerp(AM, .57)], .075, 'white', 14, **S('main')); tube('mrod', [RT.lerp(AM, .45), AM], .042, 'chrome', 12, **S('main', 'low')); tube('maxle', [AM+Vector((-.05, 0, 0)), AM+Vector((.24, 0, 0))], .045, 'white', 12, **S('main', 'low')); tube('mknuckle', [AM+Vector((0, .09, 0)), AM+Vector((0, -.05, 0))], .062, 'white', 12, **S('main', 'low'))
tube('mdrag', [(.50, -.90, .52), K.lerp(RT, .1)+Vector((0, 0, -.05))], .036, 'white', 10, **S('main')); tube('mdrag2', [(.30, -.88, .62), RT.lerp(AM, .72)+Vector((0, .03, -.05))], .028, 'white', 10, **S('main')); tube('mside', [(.14, -.86, 1.72), RT.lerp(AM, .42)], .030, 'white', 10, **S('main'))
tube('mtq1', [RT.lerp(AM, .55)+Vector((0, 0, .06)), RT.lerp(AM, .74)+Vector((.02, .02, .19))], .018, 'white', 8, **S('main')); tube('mtq2', [RT.lerp(AM, .74)+Vector((.02, .02, .19)), AM+Vector((0, .03, .05))], .018, 'white', 8, **S('main', 'low')); tube('mhose', [RT.lerp(AM, .2)+Vector((.03, .06, .07)), RT.lerp(AM, .5)+Vector((.05, .06, .09)), RT.lerp(AM, .8)+Vector((.03, .07, .08)), AM+Vector((.05, .08, .04))], .009, 'dark', 6, **S('main', 'low'))
turned('mbrake', [(1.055, .0), (1.055, .195), (1.15, .195), (1.15, 0)], 'brake', 1.57, -GH+RM, 24, axis='x', side='b', extra={'leg': 'main', 'part': 'low'})
AN_ = Vector((0, -GH+RN, -2.36)); NT = Vector((0, -.90, -2.28)); nk = NT.lerp(AN_, .5)
tube('nleg', [NT, nk], [.062, .052], 'white', 14, **S('nose', side='r')); tube('ncol', [NT.lerp(AN_, .46), NT.lerp(AN_, .54)], .064, 'white', 14, **S('nose', side='r')); tube('nrod', [NT.lerp(AN_, .4), NT.lerp(AN_, .74)], .034, 'chrome', 12, **S('nose', 'low', 'r')); tube('nyoke', [NT.lerp(AN_, .72), AN_+Vector((.105, .10, 0)), AN_+Vector((.105, -.02, 0))], .026, 'white', 10, **S('nose', 'low', 'b')); tube('naxle', [AN_+Vector((-.12, 0, 0)), AN_+Vector((.12, 0, 0))], .022, 'chrome', 10, **S('nose', 'low', 'r'))
tube('ndrag', [(.10, -.90, -1.45), NT.lerp(AN_, .5)+Vector((.02, 0, .05))], .024, 'white', 10, **S('nose')); tube('ntq', [NT.lerp(AN_, .5)+Vector((0, 0, .05)), NT.lerp(AN_, .66)+Vector((0, 0, .15))], .015, 'white', 8, **S('nose', side='r')); tube('ntq2', [NT.lerp(AN_, .66)+Vector((0, 0, .15)), NT.lerp(AN_, .85)+Vector((0, .02, .06))], .015, 'white', 8, **S('nose', 'low', 'r'))
# landing and taxi lights hang on the nose door leg
for y in (-1.16, -1.28): turned('lampC', [(-2.30, .035), (-2.38, .058), (-2.405, .06), (-2.405, .052)], 'white', .10, y, 16, side='r', extra={'leg': 'nose', 'part': 'steer'}); turned('lamp', [(-2.40, 0), (-2.40, .052)], 'lamp', .10, y, 16, side='r', extra={'leg': 'nose', 'part': 'steer'}); tube('lampA', [(.02, y, -2.30), (.10, y, -2.32)], .012, 'white', 8, **S('nose', side='r'))

# ================= every closed part must face outwards: count what a ray from each face crosses
def outward(o):
    me = o.data; V = [tuple(v.co) for v in me.vertices]; F = [tuple(p.vertices) for p in me.polygons]; n = len(V); half = o['side'] == 'b' and min(abs(v[0]) for v in V) < 1e-3
    T = BVHTree.FromPolygons(V + ([(-x, y, z) for x, y, z in V] if half else []), F + ([tuple(i+n for i in f[::-1]) for f in F] if half else [])); up = list(range(n))
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for f in F:
        for i in f[1:]: up[root(i)] = root(f[0])
    vote = {}
    for p in me.polygons:
        nr = p.normal; pt = p.center + nr*2e-4; k = 0
        for _ in range(40):
            h = T.ray_cast(pt, nr)
            if h[0] is None: break
            k += 1; pt = h[0] + nr*2e-4
        r = root(p.vertices[0]); vote[r] = vote.get(r, 0) + p.area*(-1 if k % 2 else 1)
    bad = [p.index for p in me.polygons if vote[root(p.vertices[0])] < 0]
    if bad:
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.reverse_faces(bm, faces=[bm.faces[i] for i in bad]); bm.to_mesh(me); bm.free()
    return len(bad)
SHEET = ('nose', 'mid', 'aft', 'trunk', 'edge', 'bulk', 'duct', 'fan', 'glass', 'glassAft', 'hudG', 'hudA', 'mwO', 'nwO')
turned_over = {o.name: outward(o) for o in PARTS if o.name.split('.')[0] not in SHEET and not o.name.startswith('lining') and 'door' not in o}; print('turned over', {k: v for k, v in turned_over.items() if v})

# ================= markings that must read the right way round on both sides: flat pictures laid on the skin
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
def tree(names): 
    V, F = [], []
    for o in PARTS:
        if any(o.name.split('.')[0] == n for n in names): b = len(V); V += [tuple(q.co) for q in o.data.vertices]; F += [tuple(b+i for i in p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(V, F)
BT = tree(['nose', 'mid', 'aft', 'trunk', 'spine', 'door_main']); FTr = tree(['fin0', 'fin1', 'fin2', 'rudder']); WT = tree(['box0', 'box1', 'box2', 'box3', 'lef', 'flaperon']); AT2 = [2048, 600]
DEC = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decals.json')))
def decal(name, d):
    """d: at [z, y] centre, size [length, height] in metres, px [x, y, w, h] in the decal picture, on: body | fin | wing, side r | l | b, up"""
    x, y, w, h = d['px']; L, H = d['size']; cz, cy = d['at']; n = max(2, int(L/.09)); m = max(3, int(H/.03)); T = {'body': BT, 'fin': FTr, 'wing': WT}[d['on']]; sides = {'b': (1, -1), 'r': (1,), 'l': (-1,)}[d.get('side', 'b')]
    for sd in sides:
        P, U = [], []
        for i in range(n+1):
            r, uu = [], []
            for j in range(m+1):
                a, b = i/n, j/m # a along the picture, b down it
                if d['on'] == 'wing': # centre [z, x]; read from behind, looking at it from above (up 1) or below (up -1)
                    up = d.get('up', 1); px = cy*sd + (a-.5)*L*up; pz = cz + (b-.5)*H; o, dr = Vector((abs(px), 3*up, pz)), Vector((0, -up, 0)); hit = next(h for h in (T.ray_cast(o + Vector((0, 0, j)), dr) for j in (0, .012, -.012, .03, -.03, .06, -.06)) if h[0]); q = hit[0] + hit[1]*(.004 if hit[1].dot(dr) < 0 else -.004); q = (q.x*sd, q.y, q.z)
                else: # nose is on the left as seen on the left side, on the right on the right side
                    z = cz + (a-.5)*L*(-sd); yy = cy + (.5-b)*H + d.get('slope', 0)*(z-cz); hit = T.ray_cast(Vector((3, yy, z)), Vector((-1, 0, 0)))
                    if hit[0] is None: print('decal misses', name, yy, z); hit = (Vector((0, yy, z)), Vector((1, 0, 0)))
                    nr = hit[1] if hit[1].x > 0 else -hit[1]; q = hit[0] + nr*.004; q = (q.x*sd, q.y, q.z)
                r.append(q); uu.append(((x+a*w)/AT2[0], 1-(y+b*h)/AT2[1]))
            P.append(r); U.append(uu)
        v, f, u = grid(P, U); o = mesh('dec_'+name, v, f, u, 'decal', side='r', where='core' if d['on'] == 'body' and cz < 2 else 'm', sharp=180, extra={'hide': 1} if d['on'] == 'body' and -4.6 < cz < -2 else None)
        nn = o.data.polygons[len(f)//2].normal; want = Vector((sd, 0, 0)) if d['on'] != 'wing' else Vector((0, d.get('up', 1), 0))
        if nn.dot(want) < 0: o.data.flip_normals()
for k, d in DEC.items(): decal(k, d)

# ================= shade baked in Blender: how open each spot of the skin is
bpy.context.view_layer.update()
if 'noao' not in sys.argv:
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.render.bake.margin = 6; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 1.1
    im = bpy.data.images.new('ao', 2048, 1024); im.generated_color = (1, 1, 1, 1); m = bpy.data.materials['skin']; m.use_nodes = True; nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; m.node_tree.nodes.active = nd
    # mirror images of everything, so the right half sees the left one. Gear, doors, stores and brakes do not take part
    skip = lambda o: 'leg' in o or 'door' in o or o['mat'] in ('decal', 'glass', 'smoke') or o.name.split('.')[0] in ('duct', 'hudA', 'brakeU', 'brakeL', 'tank', 'aim9', 'amraam', 'pylT') ; tw = []
    for o in PARTS:
        if skip(o): o.hide_render = True; continue
        if o['side'] == 'b': c = o.copy(); c.scale.x = -1; sc.collection.objects.link(c); c.data = o.data.copy(); tw.append(c)
    # moving parts in their closed position shade the seams too darkly: that is what a seam looks like
    todo = [o for o in PARTS if o['mat'] == 'skin' and not skip(o)] + [o for o in PARTS if o.name.startswith('brake')]
    for o in todo:
        o.hide_render = False
        for i, s in enumerate(o.material_slots):
            if s.material.name != 'skin' and not s.material.use_nodes: s.material.use_nodes = True
    sc.render.bake.use_clear = False; bpy.ops.object.select_all(action='DESELECT')
    for o in todo: o.select_set(True)
    bpy.context.view_layer.objects.active = todo[0]; bpy.ops.object.bake(type='AO', use_clear=False); im.filepath_raw = os.path.join(OUT, 'ao.png'); im.file_format = 'PNG'; im.save()
    for c in tw: bpy.data.objects.remove(c)
    for o in PARTS: o.hide_render = False

# ================= out: triangles with normals, once full and once light
def pull(o, ratio):
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); act(c)
    if ratio < 1 and len(c.data.polygons) > 24: m = c.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    me = c.data; me.shade_smooth(); 
    if o['sharp'] < 180: me.set_sharp_from_angle(angle=math.radians(o['sharp']))
    me.calc_loop_triangles(); nl = len(me.loops); vi = np.zeros(nl, int); me.loops.foreach_get('vertex_index', vi); co = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); N = np.array([tuple(q.vector) for q in me.corner_normals]); uv = np.zeros(nl*2)
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2); P = co[vi]; mi = np.array([t.material_index for t in me.loop_triangles]); tri = np.array([tuple(t.loops) for t in me.loop_triangles]); names = [m.name for m in me.materials]
    if o['side'] == 'b' and o.name.split('.')[0] in ('nose', 'mid', 'aft', 'trunk', 'spine', 'iff', 'fincap', 'glass', 'glassAft', 'bow', 'rib'): s = np.abs(P[:, 0]) < 1e-4; s &= np.abs(N[:, 0]) < .75; N[s, 0] = 0; N[s] /= np.linalg.norm(N[s], axis=1)[:, None]
    out = []
    for k, nm in enumerate(names):
        t = tri[mi == k] if len(tri) else tri
        if not len(t): continue
        used = t.ravel(); K_ = np.round(np.concatenate([P[used]*2000, N[used]*127, uv[used]*65535], 1)).astype(np.int64); u, inv = np.unique(K_, axis=0, return_inverse=True); out.append((nm if k else o['mat'], u, inv.reshape(-1)))
    bpy.data.objects.remove(c); return out
head = []; blob = bytearray(); tris = [0, 0]
LOWSKIP = ('wick', 'wickF', 'wickT', 'aoa', 'aoaV', 'mwO', 'nwO', 'mhose', 'hudG', 'hudA', 'tankB', 'lampA', 'mtq1', 'mtq2', 'ntq', 'ntq2', 'strakeT', 'amBand', 'amBand2', 'a9b', 'rwr', 'lampC', 'uhf', 'tacan', 'console')
groups = {}
for o in PARTS:
    base = o.name.split('.')[0]; ex = {k: (list(o[k]) if hasattr(o[k], 'to_list') else o[k]) for k in ('pivot', 'axis', 'kind', 'max', 'sgn', 'door', 'sd', 'leg', 'part', 'hub', 'hide') if k in o}
    for lod in (0, 1):
        if lod and (base in LOWSKIP or base.startswith('lining') or base.startswith('dec_') and not base.startswith('dec_fin')): continue
        big = len(o.data.polygons); r = 1 if not lod else min(1, max(.10, 60/big)) if base not in ('box2', 'fin1', 'rudder', 'lef', 'flaperon') else .3
        if base.startswith('dec_') and lod: r = 1
        for mat, u, ix in pull(o, r):
            fixed = 'kind' in ex or 'door' in ex or base in ('nose', 'mid', 'aft'); key = (lod, o['side'], o['where'], mat, json.dumps(ex, sort_keys=True), base if fixed else ''); groups.setdefault(key, []).append((u, ix)); tris[lod] += len(ix)//3*(2 if o['side'] == 'b' else 1)
for (lod, side, where, mat, ex, base), L in groups.items():
    n = 0; U = []; I = []
    for u, ix in L: U.append(u); I.append(ix+n); n += len(u)
    U = np.concatenate(U); I = np.concatenate(I); off = len(blob); blob += U[:, :3].astype('<i2').tobytes(); 
    while len(blob) % 4: blob += b'\0'
    o1 = len(blob); blob += U[:, 3:6].astype('i1').tobytes()
    while len(blob) % 4: blob += b'\0'
    o2 = len(blob); 
    if mat in ('skin', 'decal'): blob += np.clip(U[:, 6:8], 0, 65535).astype('<u2').tobytes()
    o3 = len(blob); blob += I.astype('<u4' if n > 65535 else '<u2').tobytes()
    while len(blob) % 4: blob += b'\0'
    head.append(dict(lod=lod, side=side, where=where, mat=mat, n=n, i=len(I), at=[off, o1, o2 if mat in ('skin', 'decal') else -1, o3], big=int(n > 65535), **json.loads(ex), **({'name': base} if base else {})))
import base64
json.dump({'pos': 2000, 'parts': head, 'bin': base64.b64encode(bytes(blob)).decode()}, open(os.path.join(OUT, 'parts.json'), 'w'), separators=(',', ':')); json.dump({'islands': ISL, 'at': AT}, open(os.path.join(OUT, 'lay.json'), 'w'))
np.savez(os.path.join(OUT, 'sec.npz'), z=zs, u=np.array([np.column_stack([SEC[z][0], arc(SEC[z][0])]) for z in zs]), l=np.array([np.column_stack([SEC[z][1], arc(SEC[z][1])[-1]-arc(SEC[z][1])]) for z in zs]))
np.savez(os.path.join(OUT, 'trunk.npz'), z=Zt, p=np.array([np.column_stack([tr(z), arc(tr(z))]) for z in Zt]))
print('triangles', tris, 'meshes', len(head), 'kB', len(blob)//1024)
for o in PARTS: o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(min(180, o['sharp'])))
for o in PARTS:
    if o['side'] == 'l': o.data.transform(__import__('mathutils').Matrix.Scale(-1, 4, (1, 0, 0))); o.data.flip_normals()
    if o['side'] == 'b': act(o); m = o.modifiers.new('mirror', 'MIRROR'); m.use_clip = False
root = bpy.data.objects.new('F-16AM RJAF', None); bpy.context.scene.collection.objects.link(root); root.rotation_euler = (math.pi/2, 0, 0)
for o in PARTS: o.parent = root
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'f16jo.blend'))
