"""Turns real motion capture (Carnegie Mellon, mocap.cs.cmu.edu, free to use) into the small loops in js/gait.js.

  python3 -I gait.py cmu_2020_dfe3e9e0.h5 humanoid_CMU_V2020.xml out.js

The two inputs: https://storage.googleapis.com/dm_control/cmu_2020_dfe3e9e0.h5 (477 MB) and
dm_control/locomotion/walkers/assets/humanoid_CMU_V2020.xml from the dm_control package. Needs numpy, scipy, h5py.
"""
import sys, json, base64
import xml.etree.ElementTree as ET
import h5py, numpy as np
from scipy.spatial.transform import Rotation as R

H5, XML, OUT = sys.argv[1:4]
N, HARM, DT, A0 = 32, 7, 0.03, 0.49
# one man (subject 16) at five speeds, several takes of each
GAITS = [['016_11', '016_12', '016_14', '016_15', '016_16'], ['016_47', '016_58'], ['016_22', '016_25', '016_26'], ['016_36'], ['016_45', '016_46']]
IDLE = ('077_28', 200, 12.0)
BONES = ['hips', 'spine', 'chest', 'neck', 'head'] + [n + s for s in 'LR' for n in ('arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe')]
PARENT = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}
SRC = {'hips': 'root', 'spine': 'upperback', 'chest': 'thorax', 'neck': 'lowerneck', 'head': 'head'}
for s in 'LR':
    c = s.lower()
    PARENT.update({'arm' + s: 'chest', 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s, 'toe' + s: 'foot' + s})
    SRC.update({'arm' + s: c + 'humerus', 'fore' + s: c + 'radius', 'hand' + s: c + 'hand', 'thigh' + s: c + 'femur', 'shin' + s: c + 'tibia', 'foot' + s: c + 'foot', 'toe' + s: c + 'toes'})

# ---------- the skeleton the data was fitted to: names in order, and how each part is turned at rest
names, rest, pos = [], {}, {}
def walk(b, q, p):
    n = b.get('name'); names.append(n)
    if n != 'root':
        w = [float(x) for x in (b.get('quat') or '1 0 0 0').split()]; p = p + q.apply([float(x) for x in (b.get('pos') or '0 0 0').split()]); q = q * R.from_quat(w[1:] + w[:1])
    rest[n], pos[n] = q, p
    for c in b.findall('body'): walk(c, q, p)
walk(next(b for b in ET.parse(XML).iter('body') if b.get('name') == 'root'), R.identity(), np.zeros(3))
unit = lambda v: v / np.linalg.norm(v)
def turn(a, b):  # the shortest turn from a to b
    a, b = unit(np.array(a, float)), unit(np.array(b, float)); x = np.cross(a, b); return R.from_rotvec(unit(x) * np.arctan2(np.linalg.norm(x), a @ b)) if np.linalg.norm(x) > 1e-9 else R.identity()
ALIGN = {}
for s, sd in (('L', 1), ('R', -1)):
    c = s.lower(); hang = [sd * np.sin(A0), -np.cos(A0), 0]
    for n, a, b in (('arm', 'humerus', 'radius'), ('fore', 'radius', 'wrist'), ('hand', 'radius', 'wrist')): ALIGN[n + s] = turn(hang, pos[c + b] - pos[c + a])
    for n, a, b in (('thigh', 'femur', 'tibia'), ('shin', 'tibia', 'foot')): ALIGN[n + s] = turn([0, -1, 0], pos[c + b] - pos[c + a])
    ALIGN['foot' + s] = ALIGN['toe' + s] = ALIGN['shin' + s]
# the order the parts have in the data file (it is not the order of the xml)
ORDER = ['root', 'lfemur', 'ltibia', 'lfoot', 'ltoes', 'lhipjoint', 'rfemur', 'rtibia', 'rfoot', 'rtoes', 'lowerback', 'upperback', 'thorax', 'lowerneck', 'upperneck', 'head', None] + names[17:]
LEG = 0.985  # thigh and shin in the data

def load(clip, a=0, n=None):
    w = f['CMU_' + clip]['walkers/walker_0']; T = w['position'].shape[1]; b = min(T, a + (n or T))
    p = w['body_positions'][:].reshape(31, 3, T)[:, :, a:b].transpose(0, 2, 1); q = w['body_quaternions'][:].reshape(31, 4, T)[:, :, a:b].transpose(0, 2, 1)
    return {k: p[i] for i, k in enumerate(ORDER) if k}, {k: R.from_quat(q[i][:, [1, 2, 3, 0]]) for i, k in enumerate(ORDER) if k}
def frame(z):  # heading z -> axes x left, y up, z ahead
    z = unit(np.array([z[0], z[1], 0])); y = np.array([0, 0, 1.]); return np.stack([np.cross(y, z), y, z])
def world(q, H):  # how each of our bones is turned, in the walker's own axes
    H = R.from_matrix(H); return {b: H * q[SRC[b]] * rest[SRC[b]].inv() * ALIGN.get(b, R.identity()) for b in BONES}
def flip(r): v = r.as_rotvec(); return R.from_rotvec(v * [1, -1, -1])
other = lambda b: b[:-1] + ('R' if b[-1] == 'L' else 'L') if b[-1] in 'LR' else b

f = h5py.File(H5, 'r')
def basis(p): return np.stack([np.ones_like(p)] + [g(2 * np.pi * k * p) for k in range(1, HARM + 1) for g in (np.cos, np.sin)], 1)
out = []
for clips in GAITS:
    ph, rot, tr, sp, cyc = [], {b: [] for b in BONES}, [], [], []
    for c in clips:
        p, q = load(c); r = p['root']; H = frame(r[-3] - r[2]); T = len(r); loc = {k: (v - r) @ H.T for k, v in p.items()}; t = np.arange(T) * DT
        sep = loc['lfoot'][:, 2] - loc['rfoot'][:, 2]
        best = None  # the stride time that fits the swing of the feet best
        for P in np.arange(0.55, 1.45 if np.ptp(r[:, :2], 0).max() / (T * DT) < 2 else 0.95, 0.004):
            A = np.stack([np.ones(T)] + [g(2 * np.pi * k * t / P) for k in (1, 2, 3) for g in (np.cos, np.sin)], 1); x, *_ = np.linalg.lstsq(A, sep, rcond=None); e = ((A @ x - sep) ** 2).mean()
            if best is None or e < best[0]: best = (e, P, np.arctan2(x[2], x[1]) / (2 * np.pi))
        _, P, o = best; w = world(q, H); g = r @ H.T; lin = np.polyfit(t, g, 1); v = lin[0, 2]; sway = g - (np.outer(t, lin[0]) + lin[1]); sway[:, 1] = g[:, 1]
        ph += [t / P - o, t / P - o + 0.5]  # left foot furthest ahead at 0; then the same mirrored
        for b in BONES: rot[b] += [w[b].as_quat(), flip(w[other(b)]).as_quat()]
        tr += [sway, sway * [-1, 1, 1]]; sp.append(v); cyc.append(P); print(c, 'v', round(v, 2), 'cycle', round(P, 2), 'fit', round(best[0] ** .5, 3))
    ph = np.concatenate(ph); at = basis(np.arange(N) / N); B = basis(ph)
    fit = lambda y: at @ np.linalg.lstsq(B, y, rcond=None)[0]
    W = {}
    for b in BONES:
        q = np.concatenate(rot[b]); m = R.from_quat(q).mean(); W[b] = m * R.from_rotvec(fit((m.inv() * R.from_quat(q)).as_rotvec()))
    out.append({'v': float(np.mean(sp)) / LEG, 'T': float(np.mean(cyc)), 'W': W, 'tr': fit(np.concatenate(tr)) / LEG})

# ---------- what belongs to the man and his markers, not to the gait: feet flat on the ground, head level, trunk upright
eul = lambda r: r.as_euler('XYZ')
g1 = out[1]['W']; st = slice(int(.14 * N), int(.3 * N))
foot = R.from_rotvec([-np.median(eul(g1['footL'])[st, 0]), 0, 0])
def level(b, x): m = eul(g1[b].mean())[0]; return R.from_rotvec([x - m, 0, 0])
FIX = {'hips': level('hips', 0.05), 'spine': level('spine', 0.05), 'chest': level('chest', 0.045), 'neck': level('neck', 0.1), 'head': level('head', 0.03)}
toe0 = R.from_rotvec([-np.median(eul(g1['footL'].inv() * g1['toeL'])[st, 0]), 0, 0])
def local(W, fix=FIX, ft=foot, twist=22, tuck=2):
    W = dict(W)
    for s, sd in (('L', 1), ('R', -1)):  # his arms read turned outward: the elbows should bend forward, and the hands hang by the thighs
        down = W['arm' + s].apply([sd * np.sin(A0), -np.cos(A0), 0]); q = R.from_rotvec(np.outer(np.ones(len(down)), [0, 0, -sd * np.radians(tuck)])) * R.from_rotvec(down * np.radians(twist) * sd)
        f0, h0 = W['fore' + s], W['hand' + s]
        for n in ('arm', 'fore', 'hand'): W[n + s] = q * W[n + s]
        raw = f0.inv() * h0; W['hand' + s] = W['fore' + s] * raw.mean().inv() * raw  # the wrist straight on average
        ax = np.array([sd * np.sin(A0), -np.cos(A0), 0]); W['fore' + s] = W['fore' + s] * R.from_rotvec(ax * -sd * np.radians(18)); W['hand' + s] = W['hand' + s] * R.from_rotvec(ax * -sd * np.radians(50))  # palms to the thighs
    for b in fix: W[b] = W[b] * fix[b]
    for s in 'LR':  # his knees never read straight: take the constant bend out
        W['thigh' + s] = W['thigh' + s] * R.from_euler('x', 4, True); W['shin' + s] = W['shin' + s] * R.from_euler('x', -5, True)
    raw = {s: W['foot' + s].inv() * W['toe' + s] for s in 'LR'}
    for s in 'LR': W['foot' + s] = W['foot' + s] * ft; W['toe' + s] = W['foot' + s] * raw[s] * toe0
    return {b: eul(W[PARENT[b]].inv() * W[b]) if PARENT[b] else eul(W[b]) for b in BONES}
data = []; meta = []
for o in out:
    L = local(o['W'], twist=22 if o['v'] < 2 else 12); a = np.stack([L[b] for b in BONES], 1); data.append(a); meta.append({'v': round(o['v'], 4), 's': round(o['v'] * o['T'], 4)}); o['L'] = L
    print('v/leg %.2f stride/leg %.2f' % (o['v'], o['v'] * o['T'])); 
    for b in BONES[:5] + BONES[5:12]: d = np.degrees(L[b]); print('  %-7s' % b, ' '.join('%5.0f..%-4.0f' % (d[:, i].min(), d[:, i].max()) for i in range(3)), ' mean', d.mean(0).round())
# ---------- when each foot is on the ground, and how far a run leaves it
LT, LS, ANK, BALL, HW, HH = 0.4319, 0.443, 0.075, 0.1446, 0.11, 0.035
if len(sys.argv) > 4: LT, LS, ANK, BALL, HW, HH = json.loads(sys.argv[4])
leg = LT + LS; full = []
for o, m in zip(out, meta):
    L = o['L']; h = R.from_euler('XYZ', L['hips']); E, Z = {}, {}
    for s, sd in (('L', 1), ('R', -1)):
        th = h * R.from_euler('XYZ', L['thigh' + s]); sh = th * R.from_euler('XYZ', L['shin' + s]); ft = sh * R.from_euler('XYZ', L['foot' + s]); to = ft * R.from_euler('XYZ', L['toe' + s])
        an = h.apply([sd * HW, -HH, 0]) + th.apply([0, -LT, 0]) + sh.apply([0, -LS, 0]); ball = an + ft.apply([0, .01 - ANK, BALL]); heel = an + ft.apply([0, -ANK, -.055]); tip = ball + to.apply([0, 0, .06])
        E[s] = -np.minimum(np.minimum(ball[:, 1], heel[:, 1]), tip[:, 1]); Z[s] = ball[:, 2]
    y = o['tr'][:, 1] * leg; need = np.maximum(E['L'], E['R']); d = y - need; run = m['v'] > 2.2; c = -np.sort(d)[2] if run else -d.mean(); lift = np.maximum(0, d + c)
    V = m['v'] * leg; vz = -(np.roll(Z['L'], -1) - np.roll(Z['L'], 1)) / 2 * N / (m['s'] / m['v']); ok = ((y + c - E['L']) < 0.03) & (vz > 0.7 * V)
    k = max(((n, i) for i in range(N) for n in range(1, N + 1) if all(ok[(i + j) % N] for j in range(n)))); i = k[1] - N if k[1] > N / 2 else k[1]; m['on'], m['off'] = i / N, (i + k[0]) / N
    pull = float(np.mean([vz[(i + j) % N] for j in range(1, k[0] - 1)])) / V; m['s'] = round(m['s'] * pull, 4); m['v'] = round(m['v'] * pull, 4)  # the stride that this leg really carries the body
    print('v', round(V, 2), 'foot down', m['on'], m['off'], 'stride m', round(m['s'] * leg, 2), 'of measured', round(pull, 3), 'hips fit cm', round(float(100 * d.std()), 2), 'flight cm', round(float(100 * lift.max()), 1))
    full.append(lift if run else 0 * lift)
# ---------- write
D16 = np.concatenate([np.round(np.clip(np.concatenate([d.reshape(N, -1), o['tr'][:, [0]], (l / leg)[:, None]], 1), -3.2, 3.2) * 10000).astype('<i2').ravel() for d, o, l in zip(data, out, full)])
js = 'G.GAIT = ' + json.dumps({'n': N, 'bones': BONES, 'clips': meta, 'bin': base64.b64encode(D16.tobytes()).decode()}, separators=(',', ':')) + ';'
open(OUT, 'w').write("// How a person walks and runs: joint angles through one stride at five speeds, from real motion capture. Generated by tools/people/gait.py; do not edit by hand.\n// The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.\n" + js + '\n'); print(len(js))
