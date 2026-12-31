"""Step 4: writes img/fleet/<id>.bin (gzipped) for js/blend.js.   python pack.py <work folder> <id> <img/fleet>"""
import sys, json, gzip, os, numpy as np
W, ID, O = sys.argv[1:4]; D = W+'/'+ID; H = json.load(open(D+'/plain.json')); M = np.load(D+'/model.npz'); L = np.load(D+'/lay.npz'); FIT = json.load(open(D+'/fit.json')); blob = bytearray(); head = []
def put(a, t):
    while len(blob) % 4: blob.extend(b'\0')
    o = len(blob); blob.extend(np.ascontiguousarray(a).astype(t).tobytes()); return o
R = max([1]+[float(np.abs(M[k]).max()) for k in M.files if k.endswith('_v') and M[k].size]+[float(np.abs(M[k]).max()) for k in M.files if k.endswith('_uv') and M[k].size])*1.001; q16 = lambda a: np.round(a/R*32767)
for i, h in enumerate(H['parts']):
    g = lambda k: M['%d_%s' % (i, k)]; v, f = g('v'), g('f'); n = len(v)
    if h['own']: head.append(None); continue # radomes and the like keep their plain shape
    if not n: head.append(0); continue
    e = dict(n=n, i=int(f.size), big=int(n > 65535), p=put(q16(v), '<i2'), a=put(np.round(g('n')*127), 'i1'), u=put(q16(g('uv')), '<i2'), t=put(np.round(np.clip(L[str(i)], 0, 1)*65535), '<u2'), s=put(np.round(np.clip(g('ao'), 0, 1)*255), 'u1'), x=put(f, '<u4' if n > 65535 else '<u2'))
    if '%d_edg' % i in M.files: e['e'] = put(np.round(np.clip(g('edg'), 0, 9)/9*65535), '<u2')
    head.append(e)
fit = []
for j, m in enumerate(FIT):
    v, f = M['x%d_v' % j], M['x%d_f' % j]; s = M['x%d_ao' % j]; a = v[f]; fn = np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0]); ln = np.linalg.norm(fn, axis=1); ok = ln > 1e-10; f, fn = f[ok], fn[ok]; un = fn/ln[ok][:, None]; N = np.zeros((len(f), 3, 3)); inc = [[] for _ in range(len(v))] # soft where the bend is slight, crisp elsewhere
    for t, q in enumerate(f): [inc[c].append(t) for c in q]
    for t, q in enumerate(f):
        for c in range(3): k = np.array(inc[q[c]]); k = k[un[k] @ un[t] > np.cos(np.radians(m.get('sharp', 35)))]; w = fn[k].sum(0); N[t, c] = w/max(1e-12, np.linalg.norm(w))
    V = np.concatenate([np.round(v[f].reshape(-1, 3)/R*32767), np.round(N.reshape(-1, 3)*127), s[f].reshape(-1, 1)*255], 1).astype(np.int64); u, inv = np.unique(V, axis=0, return_inverse=True)
    fit.append(dict(n=len(u), i=int(f.size), p=put(u[:, :3], '<i2'), a=put(u[:, 3:6], 'i1'), s=put(np.clip(u[:, 6], 0, 255), 'u1'), x=put(inv.reshape(-1), '<u4' if len(u) > 65535 else '<u2'), big=int(len(u) > 65535), col=m.get('col', 0x3a3f44), mat=m.get('mat', 'paint'), twin=int(bool(m.get('twin'))), core=int(bool(m.get('core'))), hide=int(bool(m.get('hide')))))
J = json.dumps(dict(id=ID, r=R, parts=head, fit=fit), separators=(',', ':')).encode(); J += b' '*(-len(J) % 4); os.makedirs(O, exist_ok=True); z = gzip.compress(np.array([len(J)], '<u4').tobytes()+J+bytes(blob), 9, mtime=0); open(O+'/'+ID+'.bin', 'wb').write(z); print(ID, 'model', len(z)//1024, 'kB')
