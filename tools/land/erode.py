"""Wears the game's smooth mountains down the way water does, and saves only the difference.

in:  heights.f32, roadDist.f32 (1537 x 1537 floats, from World.heights / World.roadDist) and pts.json, see README.md
out: img/land/relief.gz  (3073 x 3073 signed bytes, the change of height; then 1537 x 1537 bytes, the water that passes)
"""
import sys, json, numpy as np, heapq
from numba import njit
from scipy import ndimage as nd
D, OUT = sys.argv[1], sys.argv[2]; N0, SIZE = 1536, 192000.0; N = N0 * 2; W = N + 1; C = SIZE / N
h0 = np.fromfile(D + '/heights.f32', np.float32).reshape(N0 + 1, N0 + 1); road = np.fromfile(D + '/roadDist.f32', np.float32).reshape(N0 + 1, N0 + 1); P = json.load(open(D + '/pts.json'))
rng = np.random.default_rng(7)

def tri(h):  # twice as fine on the very triangles the game draws
    o = np.empty((W, W), np.float32); o[::2, ::2] = h; o[::2, 1::2] = (h[:, 1:] + h[:, :-1]) / 2; o[1::2, ::2] = (h[1:] + h[:-1]) / 2; o[1::2, 1::2] = (h[1:, :-1] + h[:-1, 1:]) / 2; return o
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(cells, seed):
    r = np.random.default_rng(seed).random((cells + 3, cells + 3)).astype(np.float32); return nd.map_coordinates(r, np.meshgrid(*[np.linspace(1, cells + 1, W)] * 2, indexing='ij'), order=3, mode='nearest').astype(np.float32)

base = tri(h0); smooth = nd.zoom(h0, 1, order=1); smooth = nd.map_coordinates(nd.gaussian_filter(h0, 0.7), np.meshgrid(*[np.arange(W) / 2] * 2, indexing='ij'), order=3, mode='nearest').astype(np.float32)
# where the land may change: not by roads, buildings, water or on the plains
near = np.ones((W, W), bool); idx = lambda v: np.clip(np.round((np.asarray(v) + SIZE / 2) / C).astype(int), 0, N)
b = np.array(P['b'] + [P['dh']], float); near[idx(b[:, 1]), idx(b[:, 0])] = False
for x, z in P['air']: near[idx(z - 3400):idx(z + 3400), idx(x - 1600):idx(x + 1600)] = False
bd = nd.distance_transform_edt(near) * C; wd = nd.distance_transform_edt(base > 0.5) * C
free = ss(12, 120, smooth) * ss(420, 1100, tri(road)) * ss(250, 900, bd) * ss(120, 700, wd)
print('free', (free > 0.5).mean(), flush=True)

@njit(cache=True)
def order(z, fixed, W):  # flood from the outlets inwards: every point gets a way out, lowest first
    n = W * W; rec = np.full(n, -1, np.int32); L = np.ones(n, np.float32); o = np.empty(n, np.int32); seen = np.zeros(n, np.uint8); f = z.copy(); heap = [(np.float32(0), np.int32(0))]; heap.pop(); c = 0
    for i in range(n):
        if fixed[i]:
            seen[i] = 1; x = i % W; y = i // W
            if 0 < x < W - 1 and 0 < y < W - 1 and not (fixed[i - 1] and fixed[i + 1] and fixed[i - W] and fixed[i + W] and fixed[i - W - 1] and fixed[i - W + 1] and fixed[i + W - 1] and fixed[i + W + 1]): heapq.heappush(heap, (z[i], np.int32(i)))
    while heap:
        e, i = heapq.heappop(heap); o[c] = i; c += 1; x = i % W; y = i // W
        if x == 0 or y == 0 or x == W - 1 or y == W - 1: continue
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                j = i + dy * W + dx
                if seen[j]: continue
                seen[j] = 1; rec[j] = i; L[j] = 1.4142 if dx and dy else 1.0; f[j] = max(z[j], e + 0.01); heapq.heappush(heap, (f[j], np.int32(j)))
    o = o[:c]
    for q in range(c):  # steepest way down where there is one
        i = o[q]
        if rec[i] < 0: continue
        best = (f[i] - f[rec[i]]) / L[i]
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                j = i + dy * W + dx; l = 1.4142 if dx and dy else 1.0; s = (f[i] - f[j]) / l
                if s > best * 1.0001: best = s; rec[i] = j; L[i] = l
    return rec, L, o, f
@njit(cache=True)
def wear(z, rec, L, o, K, tan, C):
    A = np.ones(z.size, np.float32)
    for q in range(o.size - 1, -1, -1):
        i = o[q]
        if rec[i] >= 0: A[rec[i]] += A[i]
    for q in range(o.size):
        i = o[q]; r = rec[i]
        if r < 0: continue
        f = K[i] * A[i] ** 0.45 / L[i]; z[i] = (z[i] + f * z[r]) / (1 + f); m = z[r] + tan[i] * L[i] * C
        if z[i] > m: z[i] = m
    return A

z = smooth + (noise(1400, 1) - 0.5) * np.minimum(smooth * 0.10, 60) + (noise(620, 2) - 0.5) * np.minimum(smooth * 0.18, 150) + (rng.random((W, W), np.float32) - 0.5) * 3
z = np.where(free > 0.02, base + (z - base) * free, base).astype(np.float32); fixed = free <= 0.02; big = nd.gaussian_filter(smooth, 14)
K = (0.10 * (0.55 + 0.9 * noise(180, 3))).astype(np.float32).ravel(); tan = (0.62 + 0.62 * noise(240, 4) + 0.25 * noise(900, 5)).astype(np.float32).ravel()
# hollows with no way out keep their own floor; cutting a gorge out of each would tear the mountains open
_, _, _, f = order(z.ravel().copy(), fixed.ravel(), W); deep, n = nd.label((f.reshape(W, W) - z) > 18); lows = nd.minimum_position(z, deep, np.arange(1, n + 1)); print('hollows', n)
for a, b in lows: fixed[a, b] = True
free = np.where(fixed, 0, free); fixed = fixed.ravel(); wide = ss(12, 120, smooth) * ss(420, 1100, tri(road)) * ss(250, 900, bd) * ss(120, 700, wd)
T = 26
for t in range(T):
    v = z.ravel().copy(); rec, L, o, f = order(v, fixed, W); A = wear(v, rec, L, o, K, tan, C); z = v.reshape(W, W)
    if t < T - 3: z += (big - nd.gaussian_filter(z, 14)) * 0.55 * free + (rng.random((W, W), np.float32) - 0.5) * 1.5 * free  # the ranges rise again as fast as they are worn, so each mountain stays where it was
    if t % 5 == 0: print(t, float(np.abs(z - base).max()), flush=True)
mz = nd.median_filter(z, 3)
for a, b in lows: z[a, b] = mz[a, b]  # the held floors are single points: level them with what has gathered round them
soft = nd.gaussian_filter(z, 0.55); d = (soft - base) * ss(0.02, 0.6, wide); d[base < 1] = 0
A = nd.gaussian_filter(np.log2(np.maximum(A.reshape(W, W), 1)), 0.6)

# Each point is written as the difference from what its three neighbours suggest, in whole metres: small numbers, which pack well
@njit(cache=True)
def pack(d, W):
    q = np.zeros((W, W), np.int32); o = np.zeros((W, W), np.int8)
    for j in range(W):
        for i in range(W):
            g = (q[j, i - 1] if i else 0) + (q[j - 1, i] if j else 0) - (q[j - 1, i - 1] if i and j else 0)
            e = min(127, max(-127, int(round(d[j, i])) - g)); o[j, i] = e; q[j, i] = g + e
    return o, q
o, q = pack(d.astype(np.float64), W); (base + q).astype(np.float32).tofile(D + '/new.f32'); print('d', q.min(), q.max(), 'worst', np.abs(q - d).max(), 'moved', (q != 0).mean())
flow = np.where(np.abs(d) > 0, np.clip(A * 13, 0, 255), 0)[::2, ::2].astype(np.uint8) // 16 * 16
import gzip; open(OUT, 'wb').write(gzip.compress(o.tobytes() + flow.tobytes(), 9, mtime=0))
