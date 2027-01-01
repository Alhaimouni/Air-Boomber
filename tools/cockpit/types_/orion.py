# The crew cabin of the Moon rocket: an Orion-like capsule with three large displays side by side, two crew strapped in below small windows, and a hand control
# on each arm rest. From general knowledge of the published design; no photograph of it was within reach.
from hel import *
GP, WALL, PAD = '#7f868a', '#b9bcb8', '#cfcfc8'
WO = [((0, -1.10), (0, -.86)), ((.46, -1.04), (.42, -.80)), ((.86, -.70), (.72, -.52)), ((1.08, .02), (.90, .06)), ((1.08, .52), (.90, .52))]
def build():
    open_(.36); room(WO, yb=-.15, yt=.33, top=.50, col=WALL, ceil=WALL, frame='#8a9094', floor='#4a4f52', post=.050, pw=(1.3, 1.2, 1.3, .5, .5), door=WALL, blank=(2, 3), visor=False, wall=False, rear=1.0)
    f = Front(-.222, -.72, .24); H = [(-470, 0), (-500, 30), (-500, 300), (-440, 372), (440, 372), (500, 300), (500, 30), (470, 0)]; s = f.cut(H, bg=GP, ppm=2.5, d=5); q = lambda x, y: (x + 500, y); pod(f, H, .22, '#5d6468', .026)
    for x, n in ((-312, 'orfly'), (0, 'ornav'), (312, 'orsys')): mfd(s, *q(x, 138), 270, 212, n, b=17, n=7, sides='tb', key='#9aa3a8', col='#17191b', ks=11, d=7, rc=6)
    for sd in (-1, 1): lit(s, *q(sd * 156, 20), 24, 16, 'MASTER', 'master', 'r' if sd < 0 else 'a'); s.guard(*q(sd * 156, 60), 15, 26); s.text(*q(sd * 156, 84), 'ABORT' if sd < 0 else 'FIRE', 3); [s.knob(*q(sd * 156, 118 + i * 36), 9, i * 40, 'round') for i in range(4)]; [s.text(*q(sd * 156, 103 + i * 36), t, 2.5) for i, t in enumerate(('BRT', 'VOL', 'CAM', 'LIGHT'))]
    L = (('CREW MODULE PROPULSION', ['T:RCS A', 'T:RCS B', 't:HEATERS', 'g:ARM', 'l:ON']), ('LIFE SUPPORT', ['t:FAN 1', 't:FAN 2', 'k:O2 FLOW', 't:CO2', 'n:cabin:2:g:KPA']), ('POWER', ['T:BUS A', 'T:BUS B', 'T:BUS C', 't:ARRAYS', 'l:CHG']), ('COMMUNICATIONS', ['k:S BAND', 'o:VOL', 't:LOOP 1', 't:LOOP 2', 'l:LOCK']), ('PYROTECHNICS', ['g:PARA', 'g:COVER', 'g:SEP', 't:ARM', 'l:SAFE']))
    for i, (t, it) in enumerate(L): sub(s, *q(-438 + i * 176, 266), 172, 62, t, it, 5, '#2b2f31', 2)
    s.text(*q(0, 350), 'CAUTION: KEEP HANDS CLEAR OF DISPLAYS DURING ASCENT', 4, '#14181a'); [s.p.hatch(*q(sd * 300 - 60, 342), 120, 12) for sd in (-1, 1)]
    both(tube([(.30, -.196, -.650), (.30, -.176, -.628), (.12, -.176, -.628), (.12, -.196, -.650)], .009, 12, 6), (0, 0, 0), col='#d9b01c', rough=.5) # rails to hold on to
    for sd in (-1, 1):
        for a, b in (((sd * .60, .36, -.60), (sd * .80, .32, -.20)), ((sd * .95, -.28, -.35), (sd * .98, -.28, .20))): a, b = V(*a), V(*b); o = V(-sd * .04, -.02, 0); add(tube([a, a + o, b + o, b], .010, 12, 6), (0, 0, 0), None, '#2f62a8', .6)
    # soft white bags and boxes along the walls, cables, and the circuit breakers overhead
    both(blob((.10, .34, .42), .04, 3, .012), (.99, -.50, -.05), col=PAD, rough=1, big=True); both(blob((.10, .30, .34), .04, 3, .012), (.97, -.50, .40), col='#8e9aa0', rough=1, big=True); both(blob((.12, .26, .26), .03, 3, .01), (.86, -.52, -.50), eul(y=-38), col=PAD, rough=1, big=True)
    for k in range(3): both(box(.006, .36, .022, 2e-3), (.935, -.50, -.20 + k * .15), col='#2f62a8', rough=.9)
    both(tube([(1.02, .05, -.10), (1.0, -.10, .0), (1.02, -.26, .12), (1.0, -.30, .40)], .010, 10), (0, 0, 0), col='#c8742a', rough=.7); both(tube([(1.03, .04, -.05), (1.01, -.14, .06), (1.03, -.25, .18), (1.0, -.29, .44)], .007, 10), (0, 0, 0), col='#e6e6e0', rough=.7)
    o = overhead(460, -.44, .30, .455, .03, '#6f767a', 1.8, col=WALL, d=40); rows(o, 4, 4, 452, [(200, [(1, 'CIRCUIT BREAKERS A', ['r:%d' % i for i in range(1, 25)], 8), (1, 'CIRCUIT BREAKERS B', ['r:%d' % i for i in range(1, 25)], 8)]), (170, [(1, 'CABIN PRESSURE', ['k:RELIEF', 't:VENT', 'g:DUMP', 'n:cabin:2:g:KPA'], 4), (1, 'SUIT LOOP', ['k:FLOW', 'k:TEMP', 't:FAN', 'l:OK'], 4)]), (170, [(1, 'LIGHTS', ['o:PANEL', 'o:FLOOD', 't:DOCKING', 't:CAMERA'], 4), (1, 'GUIDANCE', ['k:IMU', 't:STAR TRK', 't:GPS', 'r:ALIGN'], 4)]), (180, [(1, 'HATCH', ['g:LOCK', 'l:SEALED', 't:EQUALIZE'], 3), (1, 'WATER', ['t:PUMP', 'k:TEMP', 'l:OK'], 3)])], BK)
    add(box(1.3, .05, .09, .012), (0, -.98, -.80), None, '#8b9094', .5, .3, big=True); add(box(.34, .34, .34, .02), (0, -.90, -.42), None, PAD, .9, big=True); add(box(.30, .012, .012, 2e-3), (0, -.726, -.36), None, '#2f62a8', .9)
    for sd in (-1, 1):
        c = sd * .36; chair(c, 0 if sd < 0 else -.13, 'air', '#3c4246', '#4a5054', '#a3a9ac'); z = 0 if sd < 0 else -.13
        for e in (-1, 1): add(blob((.085, .040, .34), .016, 1), (c + e * .30, -.600, z - .02), None, '#33383b', .7, big=True); add(box(.05, .36, .05, 8e-3), (c + e * .30, -.80, z + .06), None, '#8b9094', .5, .3)
    parts.stick('side', at=(.302, -.590, -.235)); D.update(stick=[.302, -.590, -.235], hand='stick', gy=.115, k=.07, levers=[], flapX=.2, ly=PY, lh=.1)
    collective(p=(-.300, -.62, -.02), g=(0, .085, -.215), head='twist', col='#26292b', arm='#8b9094'); D['tint'] = [2.3, .62, .16]; close_(); CFG['stick']['out'] = .35
