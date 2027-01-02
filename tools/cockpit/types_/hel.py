# What the helicopter cockpits share, on top of the flight deck for two: a low sill, the cyclic stick, the collective lever beside the seat and the console between the seats.
import deck
from deck import *
BK = '#1b1e20'
def cyclic(kind='b8', base=(0, -1.0, -.40), gy=.44, k=.13): parts.stick(kind, at=base, gy=gy, k=k); D.update(stick=list(base), hand='stick', gy=gy, k=k, levers=[], flapX=.2, ly=PY, lh=.1)
def collective(p=(-.262, -.86, .10), g=(0, .235, -.40), head='box', col='#1b1d1e', arm='#8b9094', into=None): # in its own frame, the pivot at the origin; the hand closes round the bar at g
    d = unit(V(0, g[1] * .62, g[2])); G0 = V(*g); rx = -math.acos(d[1]); gr = 'coll'; R = eul(x=math.degrees(rx))
    add(tube([(0, 0, 0), (0, .03, -.08), G0 * .55 + V(0, -.02, 0), G0 - d * .075], .0135, 14, 6), (0, 0, 0), None, arm, .4, .4, group=gr); add(lathe(((.030, 0), (.030, .034), (.024, .040)), 24), (-.02, 0, 0), eul(y=90), '#2a2d2f', .5, group=gr)
    add(lathe([(.0185, 0), (.0195, .004)] + [(.0195 + .0009 * (i % 2), .006 + i * .0042) for i in range(28)] + [(.0195, .126), (.0185, .130)], 24, 30, 1, .0), G0 - d * .065, R @ eul(x=-90), col, .75, group=gr)
    if head == 'box':
        H = G0 + d * .092; add(blob((.056, .048, .060), .010, 1), H, R @ eul(x=-90), col, .5, group=gr); U = R @ eul(x=-90) # z along the bar, y up
        for x, y, c in ((-.016, .012, '#a9adaf'), (.014, .014, '#b3231c'), (0, -.004, '#3a3d3f'), (-.016, -.012, '#c9b24a'), (.016, -.010, '#a9adaf')): add(lathe(((.0055, 0), (.0055, .004), (.0042, .0055)), 14), H + U @ V(x, y, .030), U, c, .4, .1, group=gr)
        add(box(.010, .012, .022, 2e-3), H + U @ V(.010, .030, .0), U, '#a9adaf', .4, .3, group=gr)
    boot = lathe([(.050 - .018 * t + .003 * math.cos(t * 34), .05 * t) for t in np.linspace(0, 1, 12)], 22); both_ = [add(boot, (x, p[1] - .02, p[2] - .03), eul(x=-90), '#141516', .95) for x in (p[0], p[0] + 2 * D['cx'])] if 0 else None
    q = dict(p=list(p), g=list(map(float, G0)), rx=float(rx)); (into if into is not None else D)['coll'] = q
def console(w=300, z0=-.64, z1=.40, y=-.60, bg='#2b2f31', side_='#33383b', ppm=2.0): s = Panel((-w / 2e3, y, z0), X, V(0, 0, 1), w, (z1 - z0) * 1e3, bg=bg, ppm=ppm).base(5, rc=5); add(box(w * 1e-3 - .008, .44, z1 - z0 - .008, .01), (0, y - .226, (z0 + z1) / 2), None, side_, .75, big=True); D['ped'] = y + .48; return s
def pod(f, pts, d=.16, col='#2b2e30', lip=.030): # the box behind a small panel, with a hood round its edge; pts as for cut()
    P = np.array(pts, float); c = P.mean(0); n = len(P); O = P + np.array([[8 * np.sign(x - c[0]), 8 * np.sign(y - c[1])] for x, y in P]); rows = [[f.at(*(O[i % n] * (1 - k) + c * k), z) for k, z in ((.0, lip * 1e3), (.02, lip * 1e3 + 3), (.04, lip * 1e3), (.045, -3))] for i in range(n + 1)]; rows2 = [[f.at(*(O[i % n] * (1 - k) + c * k), z) for k, z in ((.0, lip * 1e3), (.0, -d * 500), (.12, -d * 1e3), (1, -d * 1e3))] for i in range(n + 1)]
    a = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)) > 0; add(sheet(rows, 50, flip=not a), (0, 0, 0), None, col, .85, big=True); add(sheet(rows2, 50, flip=a), (0, 0, 0), None, col, .85, big=True)
def crash_seat(x, col='#3b4038', fl='#54584a', wing='#2b2e30', z=0): chair(x, z, 'air', col, fl); [add(box(.022, .52, .26, 8e-3), (x + sd * .262, -.40, z + .33), eul(x=8), wing, .7, big=True) for sd in (-1, 1)]
def mfds(s, L, b=14, n=6, sides='tblr', key='#3a3f42', col='#15181a', ks=9, **k): [mfd(s, x, y, w, h, name, b=b, n=n, sides=sides, key=key, col=col, ks=ks, **k) for x, y, w, h, name in L]
def handles(s, x, y, n=2, gap=90, lab=('NO 1', 'NO 2')): # the T handles for an engine fire
    for i in range(n): u = x + (i - (n - 1) / 2) * gap; s.p.rect(u - 26, y - 11, 52, 22, '#111212', EDGE); s.put(blob((.044, .014, .020), .004, 1), u, y, 12, col='#8f2018', rough=.4); s.text(u, y - 15, lab[i], 2.4)
