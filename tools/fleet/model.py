"""Step 2, in Blender: takes the plain bodies, wings and tails of an aircraft and makes one airframe of them.
python model.py <work folder> <id>     reads <work>/<id>/plain.*, writes model.npz (geometry for paint.py and pack.py) and <id>.blend
- the skin runs over in soft fillets where parts meet (wing roots, intakes, spines, tail booms), and what is hidden inside is cut away
- parts that move (flaps, tails, swing wings) keep their shape, and the skin next to them stays level
- small fittings of the type (details.py) are modelled on top
- the shade in corners is baked into the model"""
import bpy, sys, os, json, math, time, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from types_ import TYPES, big
W, ID = sys.argv[1], sys.argv[2]; D = os.path.join(W, ID); H = json.load(open(D+'/plain.json')); B = np.fromfile(D+'/plain.bin', '<f4'); S = TYPES[ID]; T0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
say = lambda *a: print(ID, '%5.1fs' % (time.time()-T0), *a, flush=True)
sst = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))

# ---------- how far a point is from a part, and which way is out
def weld(v, f):
    q, inv = np.unique(np.round(v*2e4).astype(np.int64), axis=0, return_inverse=True); inv = inv.reshape(-1); first = np.zeros(len(q), int); first[inv[::-1]] = np.arange(len(v))[::-1]; g = inv[f]; g = g[(g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 0] != g[:, 2])]; return v[first], g, inv
def edges(f): e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1); return np.unique(e, axis=0, return_counts=True)
def close(v, f):
    """caps on the open ends, so that inside and outside are certain"""
    e, c = edges(f); e = e[c == 1]; nb = {}
    for a, b in e: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    seen = set(); add = []; ex = []
    for s in list(nb):
        if s in seen: continue
        st, L = [s], []
        while st:
            x = st.pop()
            if x in seen: continue
            seen.add(x); L.append(x); st += nb[x]
        c_ = len(v)+len(ex); ex.append(v[L].mean(0)); LS = set(L); add += [(a, b, c_) for a, b in e if a in LS]
    return (np.vstack([v, ex]), np.vstack([f, add])) if add else (v, f)
RAYS = [Vector(q).normalized() for q in ((.31, .87, .22), (-.83, .37, -.41), (.27, -.71, .65))]
def crossings(t, o, d):
    n = 0
    for _ in range(60):
        h = t.ray_cast(o, d)
        if h[0] is None: break
        n += 1; o = h[0]+d*1e-5
    return n
class Part: pass
P = []
for i, h in enumerate(H['parts']):
    p = Part(); p.i = i; p.h = h; n, a = h['n'], h['at']; p.v0 = B[a[0]:a[0]+3*n].reshape(-1, 3).astype(float); p.n0 = B[a[1]:a[1]+3*n].reshape(-1, 3).astype(float); p.uv = B[a[2]:a[2]+2*n].reshape(-1, 2).astype(float); p.edg = B[a[3]:a[3]+3*n].reshape(-1, 3).astype(float) if a[3] >= 0 else None; p.f = B[a[4]:a[4]+h['i']].astype(int).reshape(-1, 3)
    p.M = [np.array(m).reshape(4, 4).T for m in h['mats']]; M = p.M[0]; p.v = p.v0 @ M[:3, :3].T + M[:3, 3]; nn = p.n0 @ np.linalg.inv(M[:3, :3]); p.n = nn/np.maximum(1e-9, np.linalg.norm(nn, axis=1))[:, None]
    p.f = p.f[np.linalg.norm(np.cross(p.v[p.f[:, 1]]-p.v[p.f[:, 0]], p.v[p.f[:, 2]]-p.v[p.f[:, 0]]), axis=1) > 1e-9]; p.moves = h['moves'] or i in S.get('moves', ()); p.f = p.f[:, ::1]
    if len(p.f) > 12: # some plain shapes face inwards
        cv, cf = close(*weld(p.v, p.f)[:2]); t = BVHTree.FromPolygons([tuple(q) for q in cv], [tuple(map(int, q)) for q in cf]); vote = 0
        for j in range(0, len(p.v), max(1, len(p.v)//150)): o = Vector(p.v[j]+p.n[j]*.004); vote += sum(crossings(t, o, d) & 1 for d in RAYS) >= 2; vote -= sum(crossings(t, Vector(p.v[j]-p.n[j]*.004), d) & 1 for d in RAYS) >= 2
        if vote > 0: p.n = -p.n; p.f = p.f[:, ::-1]
    p.fixed = p.moves or h['own'] or i in S.get('leave', ()); P.append(p)

class Solid:
    def __init__(s, part, M):
        R = np.linalg.inv(part.M[0]); X = M @ R; v = part.v @ X[:3, :3].T + X[:3, 3]; flip = np.linalg.det(X[:3, :3]) < 0; s.part = part; s.twin = M is not part.M[0]; vw, fw, inv = weld(v, part.f); nn = np.zeros_like(vw); np.add.at(nn, inv, part.n @ np.linalg.inv(X[:3, :3]))
        s.nf = len(fw); s.f = fw[:, ::-1] if flip else fw; s.nv = nn/np.maximum(1e-9, np.linalg.norm(nn, axis=1))[:, None]; s.v = vw
        q = np.cross(vw[s.f[:, 1]]-vw[s.f[:, 0]], vw[s.f[:, 2]]-vw[s.f[:, 0]]); t = (q*s.nv[s.f].sum(1)).sum(1) < 0; s.f = np.where(t[:, None], s.f[:, ::-1], s.f) # faces and corners look the same way
        cv, cf = close(vw, s.f); s.t = BVHTree.FromPolygons([tuple(q) for q in cv], [tuple(map(int, q)) for q in cf]); s.lo, s.hi = vw.min(0), vw.max(0); e, c = edges(fw); q = vw[np.unique(e[c == 1])] if (c == 1).any() else vw[:0]; q = q[q[:, 2] < s.lo[2]+.12*(s.hi[2]-s.lo[2])+.3]; s.mouth = q[:, 2].max()+S.get('depth', 2.7) if part.h['foil'] < 0 and len(q) > 8 and np.ptp(q[:, 0]) > .3 and np.ptp(q[:, 1]) > .3 else -1e9 # an intake: one can look into it
    def hides(s, p): return p[2] > s.mouth and all(s.lo[c] < p[c] < s.hi[c] for c in (0, 1, 2)) and s.inside(Vector(p))
    def inside(s, p):
        k = 0
        for d in RAYS:
            n, o = 0, p
            for _ in range(60):
                h = s.t.ray_cast(o, d)
                if h[0] is None: break
                n += 1; o = h[0] + d*1e-5
            k += n & 1
            if k == 2: return True
        return k >= 2
    def at(s, p, far):
        """signed distance, direction outwards; None when further than far"""
        if any(p[c] < s.lo[c]-far or p[c] > s.hi[c]+far for c in (0, 1, 2)): return None
        l, n, i, d = s.t.find_nearest(p, far if not all(s.lo[c] < p[c] < s.hi[c] for c in (0, 1, 2)) else 1e3)
        if l is None: return None
        ins = s.inside(p); g = np.array(p-l) if d > 1e-4 else np.array(n)
        if ins and d > 1e-4: g = -g
        if i < s.nf: # smooth normals of the plain shape
            a, b, c = s.f[i]; A, B_, C = s.v[a], s.v[b], s.v[c]; q = np.array(l); u, w, r = B_-A, C-A, q-A; uu, uw, ww, ru, rw = u@u, u@w, w@w, r@u, r@w; de = uu*ww-uw*uw
            if de > 1e-18: y = (ww*ru-uw*rw)/de; z = (uu*rw-uw*ru)/de; m = s.nv[a]*(1-y-z)+s.nv[b]*y+s.nv[c]*z; g0 = g/max(1e-12, np.linalg.norm(g)); g = m if m @ g0 > .3 else g0
        elif d > .02: return (-d if ins else d), g/np.linalg.norm(g), True
        return (-d if ins else d), g/max(1e-12, np.linalg.norm(g)), False
SOL = [Solid(p, M) for p in P for M in p.M if not p.fixed and len(p.f) > 12 and p.i not in S.get('sheet', ())]
kof = lambda p: S.get('ks', {}).get(p.i, S['k'])
# places where the skin has to stay as it is: hinge lines, open rims (cockpit, intakes, nozzles)
keep = []
for p in P:
    vw, fw, _ = weld(p.v, p.f); e, c = edges(fw); rim = vw[np.unique(e[c == 1])] if (c == 1).any() else np.zeros((0, 3))
    if p.moves: rim = p.v
    elif p.edg is not None: rim = p.v[(p.edg[:, 1] < .01) | (p.edg[:, 2] < .01)]
    for M in p.M: X = M @ np.linalg.inv(p.M[0]); keep.append(rim @ X[:3, :3].T + X[:3, 3])
from scipy.spatial import cKDTree
if S.get('nofil'): keep.append(np.array(S['nofil'], float)) # points the type names: no fillets near them
KT = cKDTree(np.vstack(keep+[np.array([[0, 99., 0]])]))
def others(p):
    return [s for s in SOL if not (s.part is p and not s.twin) and not (p.h['foil'] >= 0 and s.part.h['foil'] == p.h['foil'] and not s.twin)]
def near(q, L, far):
    best = None
    for s in L:
        r = s.at(q, far)
        if r is None: continue
        if best is None or r[0] < best[0]: best = (*r, s)
    return best
# Where two parts meet, a strip of its own runs along the seam: it leaves the smaller part (a wing, a fin, an intake) level, bends, and lies down level on the larger one
area = lambda p: np.linalg.norm(np.cross(p.v[p.f[:, 1]]-p.v[p.f[:, 0]], p.v[p.f[:, 2]]-p.v[p.f[:, 0]]), axis=1).sum()*len(p.M)
RANK = {p.i: (p.h['foil'] < 0, area(p)) for p in P if len(p.f)}; NB = 8
unit = lambda a: a/np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))
def soft(a, w, loop):
    """running mean along a seam, three times over"""
    w = int(max(1, w)); n = len(a)
    if n < 4: return a
    for _ in range(3):
        idx = np.arange(n)[:, None]+np.arange(-w, w+1); idx = idx % n if loop else np.clip(idx, 0, n-1); a = a[idx].mean(1)
    return a
def split(p, bad):
    """halves the marked edges; both sides of every joint agree, as the choice depends on the edge alone"""
    e = np.sort(np.concatenate([p.f[:, [0, 1]], p.f[:, [1, 2]], p.f[:, [2, 0]]]), axis=1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(3, -1).T; mk = bad(u); idx = np.full(len(u), -1); idx[mk] = len(p.v)+np.arange(mk.sum()); m = u[mk]
    if not len(m): return
    for k in ('v', 'n', 'uv') + (('edg',) if p.edg is not None else ()): a = getattr(p, k); setattr(p, k, np.vstack([a, (a[m[:, 0]]+a[m[:, 1]])/2]))
    p.n = unit(p.n); F = []
    for t, q in zip(p.f, idx[inv]):
        a, b, c = t; x, y, z = q; n = (x >= 0)+(y >= 0)+(z >= 0)
        if n == 0: F.append((a, b, c))
        elif n == 3: F += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]
        else:
            while not (x >= 0 and (n == 1 or y >= 0)): a, b, c, x, y, z = b, c, a, y, z, x
            F += [(a, x, c), (x, b, c)] if n == 1 else [(x, b, y), (a, x, y), (a, y, c)]
    p.f = np.array(F)
def seams(p, U):
    vw, fw, _ = weld(p.v, p.f); ins = np.array([any(np.all(q > s.lo) and np.all(q < s.hi) and s.inside(Vector(q)) for s in U) for q in vw]); cut = {}; seg = {}
    def at(i, j):
        k = (min(i, j), max(i, j))
        if k not in cut:
            a, b = (vw[i], vw[j]) if ins[i] else (vw[j], vw[i])
            for _ in range(13):
                m = (a+b)/2
                if any(s.inside(Vector(m)) for s in U): a = m
                else: b = m
            cut[k] = (a+b)/2
        return k
    for f in fw:
        e = [at(f[i], f[(i+1) % 3]) for i in range(3) if ins[f[i]] != ins[f[(i+1) % 3]]]
        if len(e) == 2: seg.setdefault(e[0], []).append(e[1]); seg.setdefault(e[1], []).append(e[0])
    used = set(); R = []
    for s in sorted(seg, key=lambda k: len(seg[k])):
        if s in used: continue
        L = [s]; used.add(s)
        while True:
            n = [q for q in seg[L[-1]] if q not in used]
            if not n: break
            L.append(n[0]); used.add(n[0])
        R.append((np.array([cut[k] for k in L]), len(L) > 2 and L[0] in seg[L[-1]]))
    return R
dirs = lambda a, b: unit(a+b)
def strip(p, U, c, loop, k0):
    if loop: c = np.vstack([c, c[:1]])
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
    if l[-1] < k0*.8: return
    st = max(.025, k0*.16); n = max(6, int(l[-1]/st)); t = np.linspace(0, l[-1], n+1)[:(-1 if loop else None)]; c = np.column_stack([np.interp(t, l, c[:, j]) for j in range(3)]); me = [s for s in SOL if s.part is p and not s.twin][0]; ta = BVHTree.FromPolygons([tuple(q) for q in p.v], [tuple(map(int, q)) for q in p.f]); m = len(c); nA = np.zeros((m, 3)); gB = np.zeros((m, 3)); K = np.zeros(m); ok = np.ones(m, bool)
    def onB(q):
        g = None
        for _ in range(4):
            z = near(Vector(q), U, k0*3)
            if z is None: return q, g
            g = z[1]; q = q-g*z[0]
            if abs(z[0]) < 3e-4: break
        return q, g
    def attr(q, a, fi):
        i, j, k = p.f[fi]; A, B_, C = p.v[i], p.v[j], p.v[k]; u, w_, r = B_-A, C-A, q-A; uu, uw, ww, ru, rw = u@u, u@w_, w_@w_, r@u, r@w_; de = uu*ww-uw*uw+1e-20; y = (ww*ru-uw*rw)/de; z = (uu*rw-uw*ru)/de; return a[i]*(1-y-z)+a[j]*y+a[k]*z
    def onA(q): h = ta.find_nearest(Vector(q)); x = np.array(h[0]); return x, h[2], unit(attr(x, p.n, h[2]))
    def walk(q, d, far, on): # along a surface, a little at a time
        for _ in range(4):
            r = on(q+d*far/4); nn = r[-1]
            if nn is None: break
            q = r[0]; d = unit(d-nn*(d @ nn))
        return r if r[-1] is not None else (q, None, None)
    for i in range(m):
        for _ in range(3): c[i], g = onB(c[i]); c[i], _, na = onA(c[i])
        if g is None: ok[i] = False; continue
        nA[i], gB[i] = na, g; z = near(Vector(c[i]), U, 9.); K[i] = min(k0, kof(z[3].part))
    if not ok.all(): return
    w = k0*.35/st; nA, gB = unit(soft(nA, w, loop)), unit(soft(gB, w, loop)); d = (nA*gB).sum(1); K *= sst(.06, .5, 1-d)*sst(-.99, -.7, d)*np.minimum(1, np.maximum(0, KT.query(c)[0]-.02)/(k0*1.25)); w2 = k0*.9/st; K = np.minimum(K, soft(K, w2, loop)); K = soft(K, w, loop); K = np.minimum(K, np.maximum(0, KT.query(c)[0]-.012))
    REST = [s for s in others(p) if s not in U]; bur = np.array([any(s.hides(q) for s in REST) for q in c+dirs(nA, gB)*.03]); K = np.where(bur, 0, K); K = np.minimum(K, soft(K, w2, loop))
    if not loop: K *= sst(0, k0, np.minimum(t, t[-1]-t))
    if K.max() < .012: return
    dA, dB = unit(gB-nA*d[:, None]), unit(nA-gB*d[:, None]); pA, pB, mA, mB = (np.zeros((m, 3)) for _ in range(4)); uA, uC = np.zeros((m, 2)), np.zeros((m, 2)); E_ = np.zeros((m, 3))
    for i in range(m):
        pA[i], fi, mA[i] = walk(c[i], dA[i], K[i], onA); uA[i] = attr(pA[i], p.uv, fi); q, fc, _ = walk(c[i], dA[i], K[i]*.5, onA); uC[i] = attr(q, p.uv, fc)
        if p.edg is not None: E_[i] = attr(pA[i], p.edg, fi)
        pB[i], g = (lambda r: (r[0], r[-1]))(walk(c[i], dB[i], K[i], onB)); mB[i] = gB[i] if g is None else g
    pA, pB, mA, mB = soft(pA, 1, loop), soft(pB, w*.5, loop), unit(soft(mA, 1, loop)), unit(soft(mB, w*.5, loop))
    for i in range(m): pB[i] = onB(pB[i])[0]
    pA -= mA*np.minimum(.0015, K*.012)[:, None]; pB -= mB*.003; far_ = np.linalg.norm(uA-uC, axis=1) > K*1.5+.02; duv = (uC-uA)*2; duv[far_] = 0; col = []; rows = np.linspace(0, 1, NB+1)
    def column(i, u): # a row of corners across the strip
        for t_ in rows: a = 1-t_; P_ = pA[i]*a*a+c[i]*2*a*t_+pB[i]*t_*t_; N_ = mA[i]*a+mB[i]*t_; V.append(P_); N.append(N_/max(1e-9, np.linalg.norm(N_))); UV.append(u+duv[i]*t_*1.6); ED.append(E_[i])
        return len(V)-NB-1
    V, N, UV, ED, F = [], [], [], [], []; last = column(0, uA[0]); first = last; lu = uA[0]
    for i in list(range(1, m))+([0] if loop else []):
        q = uA[i]; j = i-1 if i else m-1; gap = np.linalg.norm(pA[i]-pA[j])
        jump = np.linalg.norm(q-lu) > gap*2.5+.02; b_ = column(i, lu+np.array([gap, 0]) if jump else q)
        if max(K[i], K[j]) > .008:
            for r in range(NB): F += [(last+r, last+r+1, b_+r), (last+r+1, b_+r+1, b_+r)]
        last = column(i, q) if jump else b_; lu = q
    if not F: return
    V, N, UV, ED, F = np.array(V), np.array(N), np.array(UV), np.array(ED), np.array(F); return V, N, UV, ED, F
for p in P:
    p.strips = []
    if p.fixed or len(p.f) <= 12 or p.i in S.get('sheet', ()): continue
    k0 = kof(p); L = others(p); U = [s for s in L if s.part is not p and not (p.h['foil'] >= 0 and s.part.h['foil'] >= 0) and RANK[s.part.i] > RANK[p.i]]
    if U and k0: p.strips = [s for s in (strip(p, U, c, loop, k0) for c, loop in seams(p, U)) if s]
for p in P:
    if p.fixed or len(p.f) <= 12: continue
    # what is well inside another part is never seen
    L = others(p); deep = lambda q: any(s_.hides(q) and s_.t.find_nearest(Vector(q))[3] > .05 for s_ in L)
    hid = np.array([deep(q) for q in p.v]); gone = hid[p.f].all(1)
    for i in np.nonzero(gone)[0]: # a wide flat face may come out between its corners
        A = p.v[p.f[i]]; gone[i] = all(deep(q) for q in (A.mean(0), *((A[j]*(1-t)+A[(j+1) % 3]*t) for j in range(3) for t in (.25, .5, .75))))
    n0 = len(p.f); p.f = p.f[~gone]; n1 = len(p.f)
    for _ in range(3): # long faces that dive into another part: the shade needs corners near the place where they do
        ins = np.array([any(s_.hides(q) for s_ in L) for q in p.v]); split(p, lambda u: (ins[u[:, 0]] | ins[u[:, 1]]) & (np.linalg.norm(p.v[u[:, 0]]-p.v[u[:, 1]], axis=1) > (1.2 if big(S) else .4)))
    for V, N, UV, ED, F in p.strips:
        p.f = np.vstack([p.f, F+len(p.v)]); p.v = np.vstack([p.v, V]); p.n = np.vstack([p.n, N]); p.uv = np.vstack([p.uv, UV]); p.edg = None if p.edg is None else np.vstack([p.edg, ED])
    say('part', p.i, 'mouth' if any(s.part is p and s.mouth > -99 for s in SOL) else '', 'faces', n0, '->', n1, 'strips', [len(q[4]) for q in p.strips])

# ---------- fittings of the type
EX = []
import details
details.build(ID, S, P, EX)

# ---------- shade: from every corner of the finished airframe rays go out to the sky
sc = bpy.context.scene; mt = bpy.data.materials.new('skin'); mt2 = bpy.data.materials.new('fitting'); col = sc.collection
def obj(name, v, f, m): me = bpy.data.meshes.new(name); me.from_pydata([tuple(q) for q in v], [], [tuple(map(int, q)) for q in f]); me.materials.append(m); o = bpy.data.objects.new(name, me); col.objects.link(o); return o
O = []; TW = []
def use(p):
    k, inv = np.unique(p.f, return_inverse=True); p.v, p.n, p.uv = p.v[k], p.n[k], p.uv[k]; p.edg = None if p.edg is None else p.edg[k]; p.f = inv.reshape(-1, 3)
    c = np.cross(p.v[p.f[:, 1]]-p.v[p.f[:, 0]], p.v[p.f[:, 2]]-p.v[p.f[:, 0]]); p.turn = (c*p.n[p.f].sum(1)).sum(1) < 0; p.g = np.where(p.turn[:, None], p.f[:, ::-1], p.f) # g: all faces look outwards
ALL = []
for p in P:
    use(p); O.append(obj('part%02d' % p.i, p.v, p.g, mt)); ALL.append((p.v, p.g))
    for M in p.M[1:]: X = M @ np.linalg.inv(p.M[0]); v = p.v @ X[:3, :3].T+X[:3, 3]; ALL.append((v, p.g[:, ::-1])); TW.append(obj('part%02d.twin' % p.i, *ALL[-1], mt))
for e in EX:
    O.append(obj('fit.'+e['name'], e['v'], e['f'], mt2)); ALL.append((e['v'], e['f']))
    if e.get('twin'): ALL.append((e['v']*[-1, 1, 1], e['f'][:, ::-1])); TW.append(obj('fit.'+e['name']+'.twin', *ALL[-1], mt2))
nv = 0; av, af = [], []
for v, f in ALL: av += [tuple(q) for q in v]; af += [tuple(map(int, q)) for q in np.asarray(f)+nv]; nv += len(v)
SKY = BVHTree.FromPolygons(av, af); FAR = 7. if big(S) else 2.4; OFF = .035 if big(S) else .016; NR = 20; gold = 2.399963
def shade(v, n):
    # corners that share a place and a direction are worked out once
    q, first, inv = np.unique(np.concatenate([np.round(v*1e3), np.round(n*4)], 1).astype(int), axis=0, return_index=True, return_inverse=True); r = np.zeros(len(q)); cast = SKY.ray_cast
    ph = np.arange(NR)*gold; rr = np.sqrt((np.arange(NR)+.5)/NR); loc = np.column_stack([rr*np.cos(ph), rr*np.sin(ph), np.sqrt(1-rr*rr)])
    for k, i in enumerate(first):
        nn = n[i]; nn = nn if nn @ nn > .5 else np.array([0, 1., 0]); t = np.cross(nn, (0, 1, 0) if abs(nn[1]) < .8 else (1, 0, 0)); t /= np.linalg.norm(t); b = np.cross(nn, t); o = Vector(v[i]+nn*OFF); s_ = 0
        for d in loc[:, :1]*t+loc[:, 1:2]*b+loc[:, 2:]*nn:
            h = cast(o, Vector(d), FAR)[3]; s_ += 1 if h is None else (h/FAR)**.7*.8
        r[k] = s_/NR
    return r[inv.reshape(-1)]
out = {}; meta = []
for p, o in zip(P, O):
    s = shade(p.v, p.n) if len(p.v) else np.zeros(0)
    if len(p.v):
        vw, fw, inv = weld(p.v, p.f); q = np.zeros(len(vw)); np.maximum.at(q, inv, s); L = [] if p.moves else others(p); inn = lambda x: any(s_.hides(x) for s_ in L); wn = np.zeros_like(vw); np.add.at(wn, inv, p.n); wn = unit(wn)
        sunk = np.array([inn(x) for x in vw]); dark = (q < .16) | sunk; e, _ = edges(fw); sp, sn, so = [], [], []
        for i, j in np.vstack([e, e[:, ::-1]]): # looks for the place on the edge where it comes out
            if sunk[i] and not sunk[j]:
                a, b = 0., 1.
                for _ in range(8):
                    m_ = (a+b)/2
                    if inn(vw[i]*(1-m_)+vw[j]*m_): a = m_
                    else: b = m_
                m_ = min(1, b+.05/max(.05, np.linalg.norm(vw[i]-vw[j]))); sp.append(vw[i]*(1-m_)+vw[j]*m_); sn.append(wn[i]*(1-m_)+wn[j]*m_); so.append(i)
        if sp: a, c = np.zeros(len(vw)), np.zeros(len(vw)); np.add.at(a, so, shade(np.array(sp), unit(np.array(sn)))); np.add.at(c, so, 1); g = c > 0; q[g] = a[g]/c[g]; dark &= ~g
        for _ in range(4):
            a, c = np.zeros(len(vw)), np.zeros(len(vw))
            for i, j in ((e[:, 0], e[:, 1]), (e[:, 1], e[:, 0])): g = ~dark[j]; np.add.at(a, i[g], q[j[g]]); np.add.at(c, i[g], 1)
            g = dark & (c > 0); q[g] = a[g]/c[g]*.9; dark[g] = False
        fl_ = sunk | dark
        for _ in range(12): # evens out what was filled in
            a, c = q.copy(), np.ones(len(vw)); np.add.at(a, e[:, 0], q[e[:, 1]]); np.add.at(c, e[:, 0], 1); np.add.at(a, e[:, 1], q[e[:, 0]]); np.add.at(c, e[:, 1], 1); q = np.where(fl_, a/c, q)
        s = np.where((s < .16) | sunk[inv], q[inv], s)
    R = np.linalg.inv(p.M[0]); v = p.v @ R[:3, :3].T+R[:3, 3]; n = p.n @ p.M[0][:3, :3]; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
    for k, a in dict(v=v, w=p.v, n=n, uv=p.uv, f=p.g[:, ::-1] if np.linalg.det(p.M[0][:3, :3]) < 0 else p.g, ao=s).items(): out['%d_%s' % (p.i, k)] = a
    if p.edg is not None: out['%d_edg' % p.i] = p.edg
for j, (e, o) in enumerate(zip(EX, O[len(P):])): out['x%d_v' % j] = e['v']; out['x%d_f' % j] = e['f']; out['x%d_ao' % j] = shade(e['v'], np.array([tuple(q.normal) for q in o.data.vertices])); meta.append({k: q for k, q in e.items() if k not in ('v', 'f')})
np.savez(D+'/model.npz', **out); json.dump(meta, open(D+'/fit.json', 'w')); say('triangles', sum(len(p.f)*len(p.M) for p in P), 'fittings', sum(len(e['f'])*(2 if e.get('twin') else 1) for e in EX))
r = bpy.data.objects.new(ID, None); col.objects.link(r); r.rotation_euler = (math.pi/2, 0, 0)
for o in O+TW: o.parent = r; o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(40))
bpy.ops.wm.save_as_mainfile(filepath=D+'/'+ID+'.blend', compress=True); say('done')
