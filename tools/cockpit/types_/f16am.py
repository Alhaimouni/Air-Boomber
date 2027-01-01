# Cockpit of the F-16AM after the Mid-Life Update, the type the Royal Jordanian Air Force flies.
# Laid out after photographs of the Dutch F-16AM J-269 and of an F-16C (Wikimedia Commons), and the names in the pilot's guide to the update.
import math, numpy as np
from kit import *
W = WHITE; YEL = (226, 178, 40)
BLK, EDGE = '#1c1e1f', '#34373a'

# the slope of the instrument panel, and a place on it: millimetres from the middle and down from its top edge
TILT = .30; IPO = V(0, -.243, -.735); IDN = V(0, -math.cos(TILT), math.sin(TILT)); X = V(1, 0, 0)
def ip(x, y): return IPO + X * x * 1e-3 + IDN * y * 1e-3
def panel(x, y, w, h, **k): return Panel(ip(x, y), X, IDN, w, h, **k)

def tk(v0, v1, step, big, a0, a1): # ticks of a round scale: every step, a long one at each big
    n = round((v1 - v0) / step); return [(a0 + (a1 - a0) * i / n, abs((v0 + i * step) / big - round((v0 + i * step) / big)) < 1e-6) for i in range(n + 1)]

def faces():
    def asi(p, x, y, r):   # airspeed in hundreds of knots, with the Mach window in the middle
        A = ASI; p.scale(x, y, r * .97, [(A(v), v % 100 == 0) for v in range(80, 851, 10) if v < 200 or v % 20 == 0 or v % 50 == 0], 3.4, 2, .3)
        for v in (100, 200, 300, 400, 500, 600, 700, 800): q = polar(x, y, r * .74, A(v)); p.text(*q, str(v // 100) if v > 100 else '1', r * .15)
        q = polar(x, y, r * .74, A(150)); p.text(*q, '1.5', r * .11); p.disc(x, y, r * .6, '#161818', '#2c2f30', .3)
        p.poly([(x, y)] + [polar(x, y, r * .57, a) for a in np.linspace(-38, 38, 20)], '#33383a')
        for i, m in enumerate(('.6', '.8', '1.0', '1.2', '1.4')): a = -32 + i * 16; p.line([polar(x, y, r * .57, a), polar(x, y, r * .5, a)], .3); p.text(*polar(x, y, r * .42, a), m, r * .07)
        p.text(x - r * .27, y + r * .12, 'MACH', r * .075); p.text(x + r * .27, y + r * .12, 'NO.', r * .075); p.text(x, y - r * .88 + 1.2, 'KNOTS X100', r * .055); p.poly([polar(x, y, r * .99, A(168)), polar(x, y, r * .84, A(163)), polar(x, y, r * .84, A(173))], '#38a04a')
    def alt(p, x, y, r):
        p.scale(x, y, r * .97, [(i * 7.2, i % 5 == 0) for i in range(50)], 3.4, 2, .3); p.nums(x, y, r * .74, [(i * 36, str(i)) for i in range(10)], r * .16); p.text(x + r * .32, y - r * .36, 'ALT', r * .13)
        p.text(x - r * .1, y + r * .27, '1000 FT   100 FT', r * .06); p.rect(x - r * .72, y - r * .16, r * .98, r * .32, '#050505', '#55595b', .3)
    def rnd(lab, sub, v0, v1, step, big, a0, a1, div=1, nums=None, mm=.17, red=None, green=None):
        def f(p, x, y, r):
            an = lambda v: a0 + (a1 - a0) * (v - v0) / (v1 - v0)
            if red: p.arc(x, y, r * .96, an(red[0]), an(red[1]), r * .09, '#c0281e')
            if green: p.arc(x, y, r * .96, an(green[0]), an(green[1]), r * .07, '#2f8f45')
            p.scale(x, y, r * .97, tk(v0, v1, step, big, a0, a1), r * .15, r * .09, .28); p.nums(x, y, r * .66, [(an(v), str(round(v / div) if v % div == 0 else v / div)) for v in (nums or np.arange(v0, v1 + .1, big))], r * mm); p.text(x, y + r * .3, lab, r * .13); sub and p.text(x, y + r * .48, sub, r * .1)
        f.map = [[v0, v1], [a0, a1]]; return f
    asi.map = [list(range(60, 851, 10)), [ASI(v) for v in range(60, 851, 10)]]; alt.map = [[0, 1000], [0, 360]]
    return asi, alt, rnd
def ASI(v): return float(np.interp(v, [80, 100, 150, 200, 300, 400, 500, 600, 700, 800, 850], [20, 36, 78, 118, 178, 222, 258, 288, 314, 340, 352]))

VAR = 'am'                                       # 'c': the American F-16C, without the drag chute and with the threat lights of its own
LAMP = dict(rwr0='HAND\nOFF||g', rwr1='MSL\nLAUNCH|msl|r', rwr2='PRIO\nMODE|sam|g', rwr3='SYS\nTEST||g', rwr4='UNKN||g', rwr5='TGT\nSEP||g', master='MASTER CAUTION|master|a', tf='TF\nFAIL||r', warn0='ENG FIRE|fire|r', warn1='ENGINE|engine|r', warn2='HYD/OIL\nPRESS|hyd|r', warn3='FLCS\nDBU ON|flcs|r', warn4='TO/LDG\nCONFIG|cfg|r',
            aoa0='\u2228|aoahi|Gr', aoa1='O|aoaok|Gg', aoa2='\u2227|aoalo|Gy', aar0='RDY||Gc', aar1='AR\nNWS|nws|Gg', aar2='DISC||Ga')
def lit(s, x, y, w, h, name): # a warning light: the game writes on it
    s.put(slab(w * 1e-3, h * 1e-3, 2.4e-3, .8e-3, .5e-3, 3), x, y, col='#141516', rough=.35); s.screen(x - w / 2 + .5, y - h / 2 + .5, w - 1, h - 1, 'L:' + LAMP[name], 2.45, False)

def bezel(s, x, y, which): # 4 x 4 inch colour display with its twenty keys and four rockers
    s.p.rect(x, y, 157, 157, '#232628'); s.put(frame(.157, .157, .104, .104, 6.5e-3, 5e-3, 1.2e-3, 4e-3), x + 78.5, y + 78.5, -.2, col=1., rough=.55, big=True, uv=s.uv); s.p.rect(x + 25, y + 25, 107, 107, '#050606'); t = s.t; s.t += 6.3
    for i in range(5):
        d = 78.5 + (i - 2) * 18.6
        for q in ((x + d, y + 12.5), (x + d, y + 144.5), (x + 12.5, y + d), (x + 144.5, y + d)): s.p.rect(q[0] - 6, q[1] - 6, 12, 12, '#151617', '#3a3e40', .3, 1); s.button(*q, 8.6, 8.6, None, 2.4, '#8d9aa2', r=.9); s.p.rect(q[0] - 2.3, q[1] - 2.3, 4.6, 4.6, '#a9b6bd')
    for i, n in enumerate(('GAIN', 'SYM', 'CON', 'BRT')): q = ((x + 12.5, y + 22), (x + 144.5, y + 22), (x + 144.5, y + 135), (x + 12.5, y + 135))[i]; s.button(*q, 8, 15, None, 2.6, '#6f7c84', r=1); s.text(q[0], q[1], n, 1.5, (20, 22, 24)); s.text(q[0], q[1] - 5, '+', 2, (20, 22, 24)); s.text(q[0], q[1] + 5, '-', 2, (20, 22, 24))
    for q in ((6, 6), (151, 6), (6, 151), (151, 151)): s.screw(x + q[0], y + q[1], 2.2)
    s.t = t; s.screen(x + 26.5, y + 26.5, 104, 104, which, .6)

def build():
    asi, alt, rnd = faces()
    both(box(.17, .30, .05, 4e-3), ip(-190, 120) - np.array([0, TILTN(-.032)[1], 0]) * 0 + NIP * -.032, RIP, col='#141516', rough=.8) # the box behind the panel
    # ---------- left: threat display, multifunction display, switches
    s = panel(-268, 0, 160, 95, bg='#18191a').base()
    s.plate(2, 4, 70, 88, bg='#1d1f20')
    if VAR == 'am': s.text(37, 9, 'CMDS', 2); s.p.rect(8, 14, 58, 14, '#050505', EDGE); s.screen(9, 15, 56, 12, 'cmds'); s.text(22, 32, 'FLARE', 1.8); s.text(52, 32, 'CHAFF', 1.8); s.line([(8, 36), (66, 36)], .3)
    else: s.text(37, 9, 'THREAT WARNING AUX', 1.9); [(s.p.rect(8 + i * 20, 14, 18, 15, '#0d0e0e', EDGE), s.text(17 + i * 20, 21.5, n, 1.8, (90, 150, 100))) for i, n in enumerate(('SEARCH', 'ACT/PWR', 'LOW\nALT'))]; s.line([(8, 36), (66, 36)], .3)
    for i, n in enumerate(('HANDOFF', 'LAUNCH', 'MODE', 'SYS TEST', 'UNKNOWN', 'T-SEP')): x, y = 16 + i % 3 * 21, 46 + i // 3 * 21; lit(s, x, y, 15, 12, 'rwr%d' % i)
    s.text(37, 84, 'RWR', 2); s.back(); s.p.disc(116, 47, 43, '#232627'); s.put(lathe(((.0425, 0), (.0425, 4e-3), (.0405, 5.5e-3), (.037, 5.5e-3), (.0355, 1e-3)), 48, cap=False), 116, 47, col='#26292a', rough=.5); s.screen(116 - 36, 47 - 36, 72, 72, 'rwr', .5)
    for q in ((78, 10), (154, 10), (78, 86), (154, 86)): s.screw(*q)
    s = panel(-268, 96, 160, 160, bg='#18191a').base(); bezel(s, 1.5, 1, 'fcr')
    s = panel(-341, 96, 71, 246, bg=BLK).base(); s.t = .2
    for q in ((5, 5), (66, 5), (5, 241), (66, 241), (5, 120), (66, 120)): s.screw(*q)
    if VAR == 'am': s.text(44, 9, 'DRAG CHUTE', 2); s.text(44, 13, 'DEPLOY', 2); s.guard(44, 27, 11, 21); s.text(44, 43, 'NORM/REL', 2); s.line([(20, 47.5), (62, 47.5)])
    else: s.text(22, 9, 'RF', 2.1); s.toggle(22, 24, 1); s.text(40, 17, 'NORM', 1.9, an='r') if 0 else s.text(22, 39, 'SILENT', 1.9); s.text(50, 9, 'ECM', 2.1); s.p.rect(41, 14, 18, 18, '#0c0d0d', EDGE); s.button(50, 23, 14, 14, 'ENBL', 2, '#2c3130', 2, (90, 150, 100)); s.line([(10, 47.5), (62, 47.5)])
    s.text(22, 53, 'LASER ARM', 2.1); s.toggle(22, 65, -1); s.text(28, 76, 'OFF', 1.9); s.text(50, 70, 'ALT REL', 2.1); s.p.disc(50, 80, 7, '#101111'); s.round_button(50, 80, 5, None, 4, '#b3231c')
    s.text(40, 95, 'MASTER ARM', 2.1); s.toggle(40, 108, 1); s.text(53, 104, 'ARM', 1.9); s.text(53, 109, 'OFF', 1.9); s.text(44, 120, 'SIMULATE', 1.9); s.line([(10, 125), (62, 125)])
    s.text(28, 131, 'HUD', 2.1); s.toggle(28, 145, 1); s.text(42, 142, 'DSPL', 1.9); s.text(34, 156, 'OFF', 1.9); s.toggle(54, 150, 0, .8); s.line([(10, 162), (62, 162)])
    for x, n, u, d in ((20, 'PITCH', 'ALT HOLD', 'ATT HOLD'), (50, 'ROLL', 'HDG SEL', 'STRG SEL')): s.text(x, 170, n, 2.1); s.text(x, 175, u, 1.9); s.toggle(x, 190, 0); s.text(x, 204, d, 1.9)
    s.text(35, 190, 'A/P\nOFF', 1.9); s.text(6, 190, 'M\nI\nS\nC', 2.6); s.p.rect(16, 216, 38, 12, '#101111', W, .3, 1); s.text(35, 222, '247' if VAR == 'am' else '90-813', 5 if VAR == 'am' else 3.6)
    # ---------- right: data entry display, standby horizon, fuel flow, multifunction display, engine instruments
    s = panel(108, 0, 160, 95, bg='#18191a').base(); s.plate(26, 1, 130, 46, 3.5, '#202324', rc=3); s.p.rect(38, 6, 106, 36, '#0a0b0a', '#3b3f41', .5, 1); s.screen(40, 7.5, 102, 33, 'ded'); s.back()
    s.text(139, 56, 'FUEL FLOW', 2.3); s.plate(119, 61, 38, 24, 2, '#151617', screws=0); s.p.rect(123, 65, 30, 10, '#050505', EDGE); s.screen(124, 66, 28, 8, 'flow'); s.text(138, 81, 'PPH', 2); s.back()
    def sai(p, x, y, r): pass
    s.gauge(72, 70, 22, sai, rim=3); BALLS.append(dict(at=s.at(72, 70, -6), R=s.R, r=.0235, id='sai')); s.put(lathe(((.004, 0), (.004, .012), (.006, .013), (.006, .017)), 16), 98, 88, col='#2a2c2e', rough=.5); hole(s, 72, 70, 22)
    for q in ((6, 6), (6, 88), (154, 89), (46, 90)): s.screw(*q)
    s = panel(108, 96, 160, 160, bg='#18191a').base(); bezel(s, 1.5, 1, 'hsd')
    s = panel(270, 96, 66, 246, bg=BLK).base(); s.t = .2
    s.gauge(35, 27, 13.5, rnd('OIL', 'PSI', 0, 100, 5, 20, -150, 150), [dict(id='oil')]); s.gauge(36, 71, 18, rnd('NOZ POS', '% OPEN', 0, 100, 5, 20, 60, 330), [dict(id='noz')])
    s.gauge(36, 127, 23, rnd('RPM', 'PERCENT', 0, 110, 2, 10, -60, 290, nums=(20, 40, 60, 70, 80, 90, 100), red=(103, 110), mm=.15), [dict(id='rpm')]); s.gauge(36, 189, 23, rnd('FTIT', '°C X100', 200, 1200, 20, 100, -110, 200, 100, mm=.14, red=(1000, 1200)), [dict(id='ftit')])
    for q in ((5, 5), (61, 5), (5, 241), (61, 241), (5, 158), (61, 158), (8, 50), (61, 50)): s.screw(*q)
    s.text(35, 228, 'ENGINE', 2)
    # ---------- up-front controls under the head-up display
    a = .44; dn = V(0, -math.cos(a), math.sin(a)); O = V(-.092, -.213, -.668); s = Panel(O, X, dn, 184, 142, bg='#1a1c1d').base(4, rc=5)
    both(prism(((0, 0), (.15, 0), (.155, -.175), (.06, -.185)), 3e-3, 1e-3), (-.101, -.208, -.655), np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float), col='#1a1b1c', rough=.7, big=True) # cheeks
    s.plate(6, 3, 172, 132, 3, '#25282a', rc=3, screws=0)
    for q in ((12, 9), (172, 9), (12, 129), (172, 129)): s.screw(*q, 2.4)
    for i, n in enumerate(('COM\n1', 'COM\n2', 'IFF', 'LIST', 'A-A', 'A-G')): s.p.disc(36 + i * 22.4, 14, 9, '#101112'); s.round_button(36 + i * 22.4, 14, 7.6, n, 3.2, '#c7c6ba', 2.3, (18, 18, 18))
    for i, (d, n) in enumerate((('1', 'T-ILS'), ('2', 'ALOW'), ('3', ''), ('', 'RCL'), ('4', 'STPT'), ('5', 'CRUS'), ('6', 'TIME'), ('', 'ENTR'), ('7', 'MARK'), ('8', 'FIX'), ('9', 'A-CAL'), ('0', 'M-SEL'))):
        x, y = 42 + i % 4 * 24, 38 + i // 4 * 23.5; s.p.rect(x - 9.6, y - 9.6, 19.2, 19.2, '#0f1011', None, 0, 1.5); s.button(x, y, 16.6, 16.6, None, 4, '#c7c6ba', r=1.2); K = (16, 16, 16); d and s.text(x - 2.5, y - 3, d, 5.4, K); n and s.text(x, y + 5 if d else y, n, 2.5, K)
    for x, y, n in ((15, 35, 'SYM'), (15, 96, 'BRT'), (169, 35, 'DEPR\nRET'), (169, 96, 'CONT')): s.p.rect(x - 5, y - 15, 10, 30, '#0c0d0d', EDGE); s.put(lathe(((.011, 0), (.013, 1e-3), (.013, 6e-3), (.011, 7e-3)), 32, 20, 1, .06), x - 3.5, y, -6, tilt=np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]], float), col='#b9b8ac', rough=.6); s.text(x, y + 20, n, 1.9)
    s.text(140, 33, 'GAIN', 1.9); s.knob(140, 42, 5, 30); s.p.rect(134, 56, 12, 26, '#0c0d0d'); s.button(140, 69, 9.5, 23, None, 4, '#b9b8ac', r=1.2); s.text(140, 61.5, '▲', 3, (18, 18, 18)) if 0 else s.p.poly([(140, 59.5), (137, 64), (143, 64)], '#1a1a1a'); s.p.poly([(140, 78.5), (137, 74), (143, 74)], '#1a1a1a'); s.text(140, 86, 'FLIR', 1.9)
    s.p.rect(25, 104, 12, 24, '#0c0d0d'); s.button(31, 116, 9.5, 21, None, 4, '#b9b8ac', r=1.2); s.p.poly([(31, 107.5), (28, 112), (34, 112)], '#1a1a1a'); s.p.poly([(31, 124.5), (28, 120), (34, 120)], '#1a1a1a')
    s.text(66, 104, 'RTN', 1.9); s.text(66, 131, 'DN', 1.9); s.text(54, 117, 'SEQ', 1.9, an='r'); s.put(lathe(((.0045, 0), (.0035, 3e-3), (.0035, 6e-3), (.006, 8e-3), (.006, 10e-3)), 8), 66, 117, col='#2b2d2f', rough=.5)
    s.toggle(100, 117, 1, 1.05); s.text(100, 104, 'DRIFT C/O', 1.9); s.text(108, 117, 'NORM', 1.9, an='l'); s.text(100, 131, 'WARN RESET', 1.9); s.toggle(140, 112, 0, 1.05); s.text(140, 100, 'AUTO', 1.9); s.text(148, 112, 'BRT', 1.9, an='l'); s.text(140, 124, 'OFF', 1.9)
    # ---------- centre pedestal
    b = .50; pd = V(0, -math.cos(b), math.sin(b)); PO = V(-.097, -.350, -.603); s = Panel(PO, X, pd, 194, 345, bg='#17191a'); pts = ((-.097, 0), (-.097, -.30), (-.088, -.312), (-.088, -.345), (.088, -.345), (.097, -.33), (.097, 0)); s.put(prism(pts[::-1], .003, 1e-3), 97, 0, -3, col=1., rough=.6, big=True, uv=s.uv)
    s.put(prism(tuple((x * .97, y) for x, y in pts[::-1]), .15, 0), 97, 0, -153, col='#191b1c', rough=.7, big=True)
    for i in range(2): s.back(); s.plate(1.5 + i * 96, 2, 95, 95, 2.4, '#272a2b', rc=2, inset=5); s.t = 2
    s.t = 2; s.gauge(49, 48, 40, asi, [dict(id='ias', r=33, w=2.6)], 2.4, 4); s.p.disc(80, 84, 6, '#101111'); s.knob(85, 87, 5, 0, 'black', h=8, mark=False); s.text(68, 92, 'SET INDEX', 1.6)
    s.gauge(145, 48, 40, alt, [dict(id='alt', r=36, w=2.4)], 2.4, 4, bg='#25282a'); s.screen(117.5, 42.5, 37, 11, 'drum', .4, False); s.p.rect(145, 61, 27, 9, '#050505', EDGE); s.screen(146, 62, 25, 7, 'baro', .4, False); s.knob(108, 87, 5.5, 0, 'black', h=8, mark=False); s.text(180, 92, 'ELECT', 1.6)
    s.t = 0; y0 = 100
    s.plate(1.5, y0, 46, 94); s.p.rect(14, y0 + 18, 20, 58, '#0a0b0b', EDGE); s.text(8, y0 + 46, 'A\nO\nA', 2.6); s.text(24, y0 + 84, 'DEG', 2.1); s.screen(14.5, y0 + 18.5, 19, 57, 'aoa'); s.p.poly([(10, y0 + 45), (10, y0 + 49), (13.6, y0 + 47)], W); s.p.poly([(38, y0 + 45), (38, y0 + 49), (34.4, y0 + 47)], W); s.back()
    s.plate(49.5, y0, 94, 94, 3, '#1b1d1e', rc=3, inset=5)
    def adi(p, x, y, r): pass
    s.gauge(96.5, y0 + 46, 36, adi, rim=3.2, high=4); hole(s, 96.5, y0 + 46, 36); BALLS.append(dict(at=s.at(96.5, y0 + 46, -14), R=s.R, r=.0385, id='adi')); NEEDLES.append(dict(at=s.at(96.5, y0 + 46, 2), R=s.R, r=.030, w=2.6e-3, tail=-.0245, id='bank', col='#f2f2ea'))
    for q in ((-22, 0, 13, 1.3), (22, 0, 13, 1.3), (0, 0, 2.6, 2.6), (-15.5, -2, 1.3, 4), (15.5, -2, 1.3, 4)): s.put(box(q[2] * 1e-3, q[3] * 1e-3, .5e-3), 96.5 + q[0], y0 + 46 - q[1], 2.6, col='#e8a81c', rough=.5)
    for d in (-60, -30, -20, -10, 0, 10, 20, 30, 60): r0 = 35 if d % 30 else 35.3; q = polar(96.5, y0 + 46, 33.6, 180 + d); s.put(box(1.1e-3 if d % 30 else 1.8e-3, 3e-3 if d % 30 else 4.4e-3, .3e-3), *q, 1.6, 180 + d, col='#f2f2ea')
    s.knob(133, y0 + 84, 5, 0, 'black', h=8, mark=False); s.text(60, y0 + 88, 'PITCH TRIM', 1.6, an='l'); s.back()
    s.plate(145.5, y0, 47, 94); s.p.rect(151, y0 + 10, 36, 74, '#0d0e0e', EDGE, .3, 3); VX, VY = 183, y0 + 47
    for v in (-6, -4, -2, -1, -.5, 0, .5, 1, 2, 4, 6): a_ = VVI(v); q0, q1 = polar(VX, VY, 30, a_), polar(VX, VY, 26.5, a_); s.line([q0, q1], .5); v == int(v) and s.text(*polar(VX, VY, 22, a_), str(abs(int(v))), 3)
    s.text(171, y0 + 32, 'CLIMB', 2); s.text(171, y0 + 36, '1000 FPM', 1.5); s.text(158, y0 + 14, 'UP', 2); s.text(160, y0 + 80, 'DOWN', 2); NEEDLES.append(dict(at=s.at(VX, VY, .8), R=s.R, r=.029, w=1.8e-3, tail=.0, id='vvi', col='#f2f2ea', map=[list(range(-6, 7)), [VVI(v) for v in range(-6, 7)]])); LENSES.append((s.at(169, y0 + 47, 1.6), s.R, 'rect', .036, .074)); s.back()
    y1 = 197; s.plate(1.5, y1, 46, 100); s.text(24, y1 + 9, 'INSTR', 2.1); s.text(24, y1 + 13, 'MODE', 2.1); s.text(14, y1 + 20, 'TCN', 2); s.text(34, y1 + 20, 'NAV', 2); s.text(8, y1 + 29, 'ILS/\nTCN', 1.9); s.text(41, y1 + 29, 'ILS/\nNAV', 1.9); s.knob(24, y1 + 35, 8.5, 28, 'bar'); s.text(24, y1 + 58, 'HDG', 2.1); s.knob(24, y1 + 74, 8, 0, 'black', h=14); s.text(24, y1 + 89, 'PUSH TO SYNC', 1.7); s.back()
    s.plate(49.5, y1, 94, 100, 3, '#1b1d1e', rc=3, inset=5); HX, HY = 96.5, y1 + 54
    def hsi(p, x, y, r): pass
    s.gauge(HX, HY, 36, hsi, rim=3, high=4); CARDS.append(dict(at=s.at(HX, HY, .5), R=s.R, r=.0335, id='hsi')); NEEDLES.append(dict(at=s.at(HX, HY, 1.4), R=s.R, r=.029, w=2.4e-3, tail=.029, id='crs', col='#f2f2ea')); s.put(box(1e-3, .012, .4e-3), HX, HY, 2.4, col='#e8a81c'); s.put(box(.011, 1.1e-3, .4e-3), HX, HY + 1, 2.4, col='#e8a81c'); s.put(box(.005, 1e-3, .4e-3), HX, HY - -5, 2.4, col='#e8a81c'); s.p.poly([(HX - 2, HY - 36), (HX + 2, HY - 36), (HX, HY - 32)], W)
    s.p.rect(54, y1 + 7, 24, 8, '#050505', EDGE); s.screen(54.5, y1 + 7.5, 23, 7, 'dme', .3, False); s.text(66, y1 + 18, 'MILES', 1.8); s.p.rect(115, y1 + 7, 24, 8, '#050505', EDGE); s.screen(115.5, y1 + 7.5, 23, 7, 'crs', .3, False); s.text(127, y1 + 18, 'COURSE', 1.8)
    s.knob(59, y1 + 91, 6, 0, h=8, mark=False); s.knob(134, y1 + 91, 6, 0, h=8, mark=False); s.text(69, y1 + 96, 'HDG', 1.6); s.text(123, y1 + 96, 'CRS', 1.6); s.back()
    s.plate(145.5, y1, 47, 132); s.t += 0; s.p.disc(158, y1 + 14, 7, '#101111'); s.round_button(158, y1 + 14, 5.5, None, 2, '#2b2e30'); s.text(178, y1 + 14, 'MRK BCN', 1.8); s.text(150.5, y1 + 66, 'F\nU\nE\nL\n\nQ\nT\nY\n\nS\nE\nL', 2.3)
    for x, y, n in ((157, 30, 'TEST'), (173, 27, 'NORM'), (186, 34, 'RSVR'), (187, 46, 'INT\nWING'), (179, 60, 'EXT\nWING'), (161, 60, 'EXT\nCTR')): s.text(x, y1 + y, n, 1.8)
    s.knob(171, y1 + 43, 8, 20, 'bar'); s.text(171, y1 + 78, 'EXT', 2); s.text(171, y1 + 82, 'FUEL TRANS', 2); s.toggle(171, y1 + 97, 1); s.text(171, y1 + 112, 'NORM', 2); s.text(171, y1 + 117, 'WING FIRST', 2); s.back()
    s.plate(64, 299, 64, 44, 3, '#1e2021', rc=4, screws=4); s.put(lathe(((.018, 0), (.018, 3e-3), (.0155, 4e-3), (.013, 0), (.006, -2e-3)), 32), 96, 321, col='#151617', rough=.5); [s.put(lathe(((r * 1e-3, 0), (r * 1e-3 + 6e-4, 1e-3), (r * 1e-3 - 6e-4, 1e-3)), 28, cap=False), 96, 321, .5, col='#4a4e50', metal=.6, rough=.4) for r in (5, 8.5, 12)]; s.back() # the air outlet
    s.put(blob((.044, .018, .010), .004, 1), 32, 322, 4, col='#54595c', rough=.5); s.text(32, 308, 'PEDAL ADJ', 2.2)
    # ---------- glareshield: a hood with a deep lip round each half of the panel
    hood()
    # ---------- consoles
    left(rnd); right(rnd); walls(); hud(); seat(); stick(); throttle()

NIP = np.cross(X, -IDN); RIP = np.stack([X, -IDN, NIP], 1)
def TILTN(d): return NIP * d
def VVI(v): return 270 + math.copysign(float(np.interp(abs(v), [0, 1, 2, 4, 6], [0, 24, 42, 58, 72])), v)
BALLS, CARDS, HOLES = [], [], []
def hole(s, x, y, r): HOLES.append((s.at(x, y), s.n, r * 1e-3)) # the plates are cut open here, so that the ball behind shows

HOODLINE = [(.098, -.194), (.17, -.193), (.238, -.196), (.265, -.214), (.318, -.292), (.362, -.352), (.374, -.385), (.374, -.455), (.366, -.49), (.350, -.508)]
def hood():
    # outline of one half from the middle outwards, seen from the seat: x, y
    O = HOODLINE
    lip = lambda y: -.648 + (-.194 - y) * .20; n = len(O); nor = []
    for i in range(n): a = V(*O[max(0, i - 1)], 0); b = V(*O[min(n - 1, i + 1)], 0); t = unit(b - a); nor.append((t[1], -t[0]))   # towards the inside
    rows = []
    for (x, y), (nx, ny) in zip(O, nor):
        z = lip(y); f = lambda d, zz: (x + nx * d, y + ny * d, zz); k = (x - .098) / .28
        rows.append([(x * .97, y - .06 - .03 * k, -1.16), (x * 1.005, y - .030 * (1 - k * .5), -1.0), (x * 1.01, y - .008, -.86), f(0, z - .03), f(0, z - .005), f(.0025, z - .0008), f(.005, z), f(.027, z + .001), f(.0295, z - .001), f(.031, z - .006), f(.031, z - .05), f(.030, z - .085)])
    both(sheet(rows, 32), (0, 0, 0), col='#2b2e30', rough=.88, big=True)
    both(sheet([[(.374 * k + (1 - k) * .36, y, lip(y)) for k in (0, 1)] for y in (-.505, -.54)], flip=True), (0, 0, 0), col='#202223', rough=.8, big=True)
    both(sheet([[(.35, -.508, lip(-.508)), (.395, -.52, lip(-.508) + .01)], [(.36, -.47, -.76), (.42, -.47, -.76)]]), (0, 0, 0), col='#3a3e41', rough=.6, big=True)
    # the middle, under the head-up display
    add(sheet([[(x, y, z) for x in (-.101, -.05, .05, .101)] for y, z in ((-.205, -.645), (-.200, -.655), (-.198, -.67), (-.203, -.9), (-.265, -1.16))], 40, flip=True), col='#1c1e1f', rough=.85, big=True)
    both(box(.006, .05, .26, 2e-3), (.101, -.222, -.775), col='#1a1b1c', rough=.8)
    # lights on the sloping lip: warnings on the right, master caution and the small keys on the left
    for sd in (-1, 1):
        a, b = V(.265, -.214), V(.362, -.352); t = (b - a) / np.linalg.norm(b - a); nn = V(t[1], -t[0]); L = np.linalg.norm(b - a) * 1e3
        c = lambda d, e: (lambda q: V(sd * q[0], q[1], lip(q[1]) + .0012))(a + t * d * 1e-3 + nn * e * 1e-3)
        ux = V(sd * t[0], t[1], -t[1] * .20) * sd; s = Panel(c(0, 3) if sd > 0 else c(L, 3), ux, V(nn[0] * sd, nn[1], -nn[1] * .2), L, 25, bg='#202223')
        if sd > 0:
            for i in range(5): lit(s, 20 + i * 26, 12, 24, 17, 'warn%d' % i)
        else: lit(s, L - 26, 12, 36, 18, 'master'); lit(s, L - 62, 12, 24, 17, 'tf')
    for i, n in enumerate(('F-ACK', '', 'IFF\nIDENT')):
        q = V(-.3605, -.385 - i * .036); s = Panel((q[0] - .010, q[1] + .010, lip(q[1]) + .0012), X, V(0, -1, .2), 20, 20, bg='#202223'); s.put(slab(.019, .019, 2e-3, 2e-3, .5e-3), 10, 10, col='#4a4f52', rough=.5); s.t = 2; s.button(10, 10, 15, 15, n, 2, '#17191a', 2.6)
    # floodlights under the hood, angle of attack indexer on the left, refuelling lights on the right
    both(lathe(((.006, 0), (.009, .004), (.009, .016), (.006, .02)), 18), (.256, -.243, -.668), eul(y=70, x=20), col='#6d7174', rough=.4, metal=.5)
    for sd in (-1, 1):
        s = Panel((sd * .142 - .0125, -.128, -.700), X, V(0, -1, .1), 25, 62, bg='#131415'); s.put(slab(.025, .062, .020, 2e-3, 1e-3), 12.5, 31, -20, col='#151617', rough=.6); s.put(slab(.036, .010, .05, 2e-3, 1e-3), 12.5, 66, -30, col='#202223', rough=.6)
        for i in range(3): s.screen(5, 6 + i * 17, 15, 14, 'L:' + LAMP[('aoa%d' if sd < 0 else 'aar%d') % i], .2, False)
        s.put(lathe(((.003, 0), (.003, .008), (.0045, .0085), (.0045, .011)), 14), 21 if sd < 0 else 4, 58, 0, tilt=eul(y=sd * -90), col='#55595c', rough=.5)

def hud():
    a = .52; R = eul(x=math.degrees(a)); B = V(0, -.212, -.672); at = lambda x, y, z=0: B + R @ V(x, y, z); H, w = .296, .0885
    for sd in (-1, 1):
        add(box(.0055, .262, .016, 1.5e-3), at(sd * (w + .003), .131, -.006), R, '#1b1d1e', .55); add(prism(((0, 0), (.075, 0), (.018, .12), (0, .16)), .0045, .8e-3), at(sd * (w + .003) - .00225, 0, -.012), R @ np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float), '#1d1f20', .6)
        for y in (.05, .11, .17, .225): add(lathe(((.0022, 0), (.0022, .001)), 10), at(sd * (w + .0058), y, -.004), R @ eul(y=sd * 90), '#6a6e70', .4, .7)
    arch = [(-w - .003, .262, -.003)] + [((w + .003) * math.sin(q) * 1.0, .262 + .034 * max(0, math.cos(q)) ** .55, -.003) for q in np.linspace(-1.5, 1.5, 25)] + [(w + .003, .262, -.003)]; add(tube([at(*q) for q in arch], .0026, 8, 1), col='#4a4e51', rough=.45, metal=.3)
    out = [(-w, 0)] + [(w * math.sin(q), .262 + .034 * max(0, math.cos(q)) ** .55) for q in np.linspace(-1.5, 1.5, 25)] + [(w, 0)]; META['hud'] = [list(at(x, y)) for x, y in ((-w, .0), (w, .0), (w, H), (-w, H))]; META['glass'] = [[list(at(x, y)) for x, y in out], [list(at(x, y * .62, -.05)) for x, y in out]]
    add(box(.172, .02, .17, 4e-3), (0, -.216, -.765), col='#161718', rough=.6); add(lathe(((.064, 0), (.064, .008), (.058, .010), (.055, .004), (.03, .0065), (0, .008)), 40), (0, -.207, -.755), eul(x=-90), '#08140e', .08, .2)
    add(lathe(((.0095, 0), (.0095, .016), (.0075, .018), (.0065, .012), (0, .0135)), 20), (0, -.196, -.660), eul(x=-8), '#2c5f80', .15, .3)                       # the camera that films the display

def cons(x, w, z0, z1, y=-.588): return Panel((x, y, z0), X, V(0, 0, 1), w, (z1 - z0) * 1e3, bg='#17191a', ppm=2.5) # flat console: y of the panel runs aft
S1 = (V(0, -.49, -.600), unit(V(0, -.097, .151)), 180) # the sloping panels ahead of the consoles

def left(rnd):
    s = Panel((-.432, *S1[0][1:]), X, S1[1], 198, S1[2], bg='#2b2e30'); s.base(3, rc=3)
    s.plate(3, 2, 192, 122, 2, '#26292a', rc=3, screws=6, inset=5); s.p.hatch(8, 8, 34, 42); s.p.rect(12, 12, 26, 34, '#26292a'); s.p.disc(25, 29, 10, '#101111'); s.round_button(25, 29, 9, None, 5, '#c9a227'); s.text(25, 29, 'PUSH\nTO\nJETT', 2, (20, 20, 20)); s.text(25, 55, 'EMER STORES\nJETTISON', 2)
    s.line([(96, 14), (88, 24), (88, 32), (66, 42), (66, 50), (88, 47), (88, 56), (80, 62), (80, 66), (112, 66), (112, 62), (104, 56), (104, 47), (126, 50), (126, 42), (104, 32), (104, 24), (96, 14)], .6)
    for i, (x, y) in enumerate(((96, 24), (76, 44), (116, 44))): s.p.disc(x, y, 7.5, '#101111'); s.put(lathe(((.0074, 0), (.0074, .002), (.0062, .003)), 20), x, y, col='#3b3e40', rough=.5); s.put(lathe(((.006, 0), (.006, .0032), (.004, .0045), (0, .005)), 16), x, y, col='#1d3a24', rough=.25); s.screen(x - 4.2, y - 4.2, 8.4, 8.4, 'L:|gear%d|dot' % i, 5.1, False)
    s.text(96, 51, 'W\nH\nE\nE\nL\nS', 2.0)
    s.text(152, 10, 'HOOK', 2.3); s.p.hatch(140, 14, 26, 12); s.put(box(.011, .014, .022, 3e-3), 153, 30, 12, tilt=eul(x=-18), col='#7c6a1e', rough=.5); s.toggle(153, 32, 1, 1.1); s.text(166, 20, 'UP', 1.9); s.text(166, 42, 'DN', 1.9)
    for x, n, u, d in ((20, 'BRAKES', 'CHAN 1', 'CHAN 2'), (54, 'ANTI-SKID', 'PARKING\nBRAKE', 'OFF'), (20, 'LIGHTS', 'LANDING', 'TAXI')): y = 78 if n != 'LIGHTS' else 106; s.text(x, y - 12, u, 1.8); s.toggle(x, y, 1 if n != 'BRAKES' else -1); s.text(x + 15, y, n if n != 'LIGHTS' else 'OFF', 1.8); s.text(x, y + 11, d, 1.8) if n != 'LIGHTS' else s.text(x, y + 11, d, 1.8)
    s.text(104, 76, 'DN LOCK', 1.9); s.text(104, 80, 'REL', 1.9); s.round_button(104, 88, 4, None, 5, '#8b9094'); s.text(76, 76, 'HORN\nSILENCER', 1.8); s.round_button(76, 88, 4.5, None, 3, '#3b3f41'); s.p.hatch(92, 98, 26, 20); s.knob(105, 108, 6.5, 0, col='#c9a227', h=14, mark=False); s.text(66, 106, 'ALT GEAR', 1.8)
    s.p.rect(150, 46, 16, 72, '#050505', EDGE); s.text(144, 70, 'L\nG', 3); s.text(174, 52, 'UP', 2.2); s.text(174, 112, 'DN', 2.2); META['gear'] = dict(up=list(s.at(158, 56, 0)), dn=list(s.at(158, 106, 0)), R=s.R.tolist()); s.back()
    # the landing gear lever, in a frame of its own: +z out of the panel
    add(box(.007, .012, .050, 1.5e-3), (0, 0, .024), col='#8b9094', rough=.4, metal=.4, group='gear'); add(lathe(((.016, 0), (.019, .0015), (.019, .0125), (.016, .014)), 28, 30, 1, .05), (-.007, 0, .056), eul(y=90), '#151617', .7, group='gear'); add(lathe(((.0045, 0), (.0045, .004), (.002, .006)), 12), (.007, 0, .056), eul(y=90), '#9a2a20', .3, group='gear')
    s.plate(3, 126, 192, 52, 2, '#1d2021', rc=3, screws=4, inset=5); s.p.rect(14, 132, 92, 14, '#0a130c', EDGE); s.screen(15, 133, 90, 12, 'ews'); s.text(60, 149.5, 'EWMS', 1.9)
    for i, n in enumerate(('RWR', 'JMR', 'MWS', 'CH', 'FL')): s.text(20 + i * 19, 155, n, 1.8); s.toggle(20 + i * 19, 165, 1, .85); s.text(20 + i * 19, 174, 'OFF', 1.5)
    s.text(140, 133, 'PRGM', 1.9); s.knob(128, 146, 6.5, -40, 'bar'); s.text(168, 133, 'MODE', 1.9); s.knob(168, 148, 7, 60, 'bar'); [s.text(168 + 14 * math.sin(a_), 148 - 13 * math.cos(a_), n, 1.6) for a_, n in ((-1.9, 'OFF'), (-1.1, 'STBY'), (-.35, 'MAN'), (.4, 'SEMI'), (1.15, 'AUTO'))]; s.text(168, 167, 'JETT', 1.9); s.toggle(184, 167, 0, .8); s.back()
    # console
    s = cons(-.432, 196, -.447, .345); s.base(3); x = 104; n = 90
    s.plate(x, 2, n, 104); s.text(x + 45, 8, 'UHF', 2.3); s.p.rect(x + 12, 12, 44, 12, '#0a130c', EDGE); s.screen(x + 13, 13, 42, 10, 'uhf'); s.p.rect(x + 62, 12, 18, 12, '#050505', EDGE); s.text(x + 71, 18, '20', 5); s.text(x + 71, 28, 'CHAN', 1.8); [s.knob(x + 17 + i * 18.5, 40, 5.8, (i * 83) % 300 - 150, 'bar') for i in range(4)]; s.text(x + 24, 56, 'MANUAL PRESET\nGUARD', 1.8); s.knob(x + 24, 70, 7.5, 20, 'bar'); s.text(x + 66, 56, 'OFF  MAIN\nBOTH  ADF', 1.8); s.knob(x + 66, 70, 7.5, -30, 'bar'); s.text(x + 20, 86, 'VOL', 1.8); s.knob(x + 20, 95, 5, 60); s.text(x + 48, 86, 'SQUELCH', 1.8); s.toggle(x + 48, 96, 1, .8); s.text(x + 74, 86, 'TONE', 1.8); s.round_button(x + 74, 95, 4); s.back()
    s.plate(x, 108, n, 86); s.text(x + 45, 113, 'AUDIO 1', 2.2)
    for i, (nm, k) in enumerate((('COMM 1', 'round'), ('COMM 2', 'round'), ('SECURE\nVOICE', 'round'), ('MSL', 'round'), ('TF', 'round'), ('THREAT', 'round'))): a_, b_ = x + 18 + i % 3 * 27, 131 + i // 3 * 34; s.text(a_, b_ - 11, nm, 1.8); s.knob(a_, b_, 6, -100 + i * 47, k); s.p.arc(a_, b_, 9, 40, 140, .4); s.text(a_ + 11, b_ + 7, 'INC', 1.4)
    s.back(); s.plate(x, 196, n, 62); s.text(x + 45, 201, 'AUDIO 2', 2.2); [(s.text(x + 18 + i * 27, 210, nm, 1.8), s.knob(x + 18 + i * 27, 222, 6, 30 + i * 60)) for i, nm in enumerate(('INTERCOM', 'TACAN', 'ILS'))]; s.text(x + 24, 238, 'HOT MIC', 1.8); s.toggle(x + 24, 248, 0, .9); s.text(x + 60, 248, 'CIPHER', 1.8); s.back()
    s.plate(x, 260, n, 76); s.text(x + 45, 266, 'ENG & JET START', 2.2); s.text(x + 20, 275, 'JFS\nSTART 1', 1.8); s.toggle(x + 20, 290, 0); s.text(x + 20, 303, 'START 2', 1.8); s.text(x + 48, 275, 'ENG CONT\nPRI', 1.8); s.guard(x + 48, 291, 9, 17, '#1b1c1d'); s.text(x + 48, 306, 'SEC', 1.8); s.text(x + 74, 275, 'AB RESET', 1.8); s.toggle(x + 74, 290, 0); s.text(x + 74, 303, 'ENG DATA', 1.8); s.light(x + 20, 320, 2.2, '#2c5f35'); s.text(x + 38, 320, 'RUN', 1.8); s.toggle(x + 62, 320, 1, .9); s.text(x + 78, 320, 'MAX\nPOWER', 1.8); s.back()
    s.plate(x, 338, n, 92); s.text(x + 45, 344, 'ELEC', 2.3); [(s.p.rect(x + 8 + i % 3 * 26, 350 + i // 3 * 12, 22, 9, '#0d0e0e', EDGE), s.text(x + 19 + i % 3 * 26, 354.5 + i // 3 * 12, nm, 1.7, (140, 130, 80))) for i, nm in enumerate(('FLCS PMG', 'MAIN GEN', 'STBY GEN', 'EPU GEN', 'EPU PMG', 'TO FLCS', 'ACFT BATT', 'FAIL', 'TO BATT'))]; s.text(x + 28, 394, 'MAIN PWR', 1.9); s.toggle(x + 28, 408, 1, 1, True); s.text(x + 28, 422, 'BATT  OFF', 1.8); s.text(x + 64, 394, 'CAUTION\nRESET', 1.8); s.round_button(x + 64, 410, 5); s.back()
    s.plate(x, 432, n, 84); s.text(x + 45, 438, 'AVTR / ECM', 2.2); [s.button(x + 14 + i % 4 * 20.5, 454 + i // 4 * 15, 17, 11, nm, 2, '#2b2f30', 1.9) for i, nm in enumerate(('1', '2', '3', 'FRM', '4', '5', 'SPL', 'RESET'))]; s.text(x + 22, 484, 'OPR\nSTBY', 1.7); s.toggle(x + 22, 498, 1, .9); s.text(x + 62, 484, 'XMIT', 1.8); s.knob(x + 62, 499, 7, 10, 'bar'); s.back()
    # outboard: throttle quadrant, trim, fuel, flight controls, test
    s.p.rect(3, 62, 98, 292, '#26292a'); s.put(slab(.098, .292, .010, .006, .0025), 52, 208, -.5, col=1., rough=.55, big=True, uv=s.uv); s.t = 9.5; s.p.rect(38, 140, 17, 205, '#060606', EDGE, .4, 2); s.p.rect(44, 142, 5, 201, '#000000'); [(s.line([(58, y), (66, y)], .5), s.text(68, y, nm, 2.3, an='l')) for y, nm in ((158, 'MAX AB'), (190, 'MIL'), (327, 'IDLE'), (340, 'OFF'))]
    s.text(24, 250, 'THROTTLE', 2.4, rot=90); s.text(84, 255, 'I\nN\nC\n\nF\nR\nI\nC\nT\nI\nO\nN', 1.9); [s.screw(*q) for q in ((8, 68), (96, 68), (8, 348), (96, 348))]; s.back()
    s.plate(3, 3, 98, 57); s.text(52, 9, 'EPU', 2.3); s.text(22, 18, 'HYDRAZN', 1.7); s.light(22, 25, 2.4, '#6a4a10'); s.text(22, 34, 'AIR', 1.7); s.light(22, 41, 2.4, '#6a4a10'); s.text(56, 17, 'ON', 1.9); s.guard(56, 32, 10, 20); s.text(56, 48, 'OFF', 1.9); s.text(82, 20, 'RUN', 1.8); s.light(82, 28, 2.6, '#1f5a2c'); s.back()
    y = 356; s.plate(3, y, 98, 62); s.text(52, y + 6, 'FUEL', 2.3); s.text(20, y + 15, 'MASTER', 1.8); s.guard(20, y + 32, 10, 18); s.text(20, y + 48, 'OFF', 1.8); s.text(50, y + 15, 'ENG FEED', 1.8); s.knob(50, y + 32, 7.5, 0, 'bar'); [s.text(50 + 13 * math.sin(a_), y + 32 - 12 * math.cos(a_), q, 1.6) for a_, q in ((-.9, 'OFF'), (0.05, 'NORM'), (.95, 'AFT'), (1.9, 'FWD'))]; s.text(82, y + 15, 'AIR REFUEL', 1.8); s.toggle(82, y + 32, -1); s.text(82, y + 46, 'CLOSE', 1.8); s.back()
    y = 420; s.plate(3, y, 98, 66); s.text(52, y + 6, 'MANUAL TRIM', 2.2); s.text(26, y + 15, 'ROLL', 1.8); s.knob(26, y + 28, 7, 0, h=8); s.text(74, y + 15, 'PITCH', 1.8); s.knob(74, y + 28, 7, 0, h=8); s.text(50, y + 42, 'YAW TRIM', 1.8); s.knob(50, y + 53, 6, 0); s.text(22, y + 48, 'TRIM/AP\nDISC', 1.7); s.toggle(22, y + 58, 1, .8); s.back()
    y = 488; s.plate(3, y, 98, 100); s.text(52, y + 6, 'FLT CONTROL', 2.2); [(s.text(18 + i % 4 * 21.5, y + 17 + i // 4 * 42, nm, 1.7), s.toggle(18 + i % 4 * 21.5, y + 32 + i // 4 * 42, 1 - i % 3 if i % 3 < 2 else 0, .95)) for i, nm in enumerate(('DIGITAL\nBACKUP', 'ALT\nFLAPS', 'MANUAL TF\nFLYUP', 'LE\nFLAPS', 'FLCS\nRESET', 'BIT', 'SEAT', 'SERVO'))]; s.back()
    y = 590; s.plate(3, y, 191, 104); s.text(97, y + 6, 'TEST', 2.3); [(s.text(20 + i % 6 * 30, y + 17 + i // 6 * 42, nm, 1.8), (s.toggle if i % 4 else s.round_button)(20 + i % 6 * 30, y + 32 + i // 6 * 42, *((0,) if i % 4 else (4.5,)))) for i, nm in enumerate(('FIRE & OHEAT\nDETECT', 'OXY QTY', 'MAL & IND\nLTS', 'PROBE HEAT', 'EPU/GEN', 'FLCS PWR', 'A', 'B', 'C', 'D', 'PITOT', 'FUEL'))]; s.back()
    s.plate(x, 518, n, 70); s.text(x + 45, 524, 'EXT LIGHTING', 2.2); [(s.text(x + 16 + i * 19.5, 534, nm, 1.7), s.toggle(x + 16 + i * 19.5, 546, 1 - i % 2, .9)) for i, nm in enumerate(('ANTI-\nCOLL', 'WING/\nTAIL', 'FUSE-\nLAGE', 'FLASH'))]; s.text(x + 28, 562, 'FORM', 1.8); s.knob(x + 28, 574, 6, 50); s.text(x + 62, 562, 'AERIAL RFL', 1.8); s.knob(x + 62, 574, 6, -80); s.back()

def right(rnd):
    s = Panel((.234, *S1[0][1:]), X, S1[1], 198, S1[2], bg='#2b2e30'); s.base(3, rc=3)
    s.put(slab(.062, .062, .012, .006, .003), 42, 36, 0, col='#1b1d1e', rough=.55); s.t = 12; s.gauge(42, 36, 24, lambda *a: None, rim=2.4, high=2.4); hole(s, 42, 36, 24); BALLS.append(dict(at=s.at(42, 36, -17), R=s.R, r=.0235, id='compass')); s.put(box(.7e-3, .030, .5e-3), 42, 36, 1.4, col='#f0f0e8'); s.t = 0
    s.gauge(116, 36, 28, FUELQ, [dict(id='fuel', r=23), dict(id='fuel2', r=15, w=2.6, up=1)], 2.6); s.p.rect(104, 46, 24, 8, '#050505', EDGE); s.screen(104.5, 46.5, 23, 7, 'fuel', .4, False); s.text(116, 58, 'TOTAL LBS', 1.7)
    for i, y in enumerate((36, 92)): s.gauge(172, y, 19, rnd('HYD ' + 'AB'[i], 'PSI X1000', 0, 4, .2, 1, 210, 510, mm=.2, green=(2.85, 3.25)), [dict(id='hyd' + 'AB'[i])])
    s.p.rect(150, 60, 42, 6, '#101111', EDGE); s.text(171, 63, 'HYD PRESS', 1.9)
    s.plate(4, 74, 142, 100, 3, '#1c1e1f', rc=3, screws=4, inset=5); s.p.rect(10, 80, 130, 88, '#0a0b0b'); s.screen(11, 81, 128, 86, 'caution', .25, False); s.back(); [s.screw(*q) for q in ((8, 6), (78, 6), (190, 6), (190, 174), (152, 124))]
    s = cons(.236, 196, -.447, .345); s.base(3)
    # instruments outboard of the stick
    s.gauge(164, 28, 20, rnd('EPU FUEL', '% REMAIN', 0, 100, 5, 20, -140, 140, mm=.15), [dict(id='epu')]); s.gauge(164, 76, 20, rnd('CABIN PRESS', 'ALT X1000', 0, 50, 2, 10, -150, 150, 1, mm=.16), [dict(id='cabin')])
    s.plate(140, 101, 50, 50, 3, '#1c1e1f', rc=4, inset=4); s.gauge(165, 126, 18.5, CLOCK, [dict(id='hour', r=10, w=1.9), dict(id='minute', r=15.5, w=1.4, up=1), dict(id='second', r=16, w=.6, up=2, col='#d8a01c')], 1.6, 3); s.put(lathe(((.003, 0), (.0042, .002), (.0042, .006)), 14), 147, 146, col='#8a7a4a', rough=.35, metal=.7); s.back()
    s.p.rect(4, 2, 128, 62, '#1d1f20'); s.plate(4, 2, 128, 60, 2, screws=4); s.text(68, 9, 'SNSR PWR', 2.3); [(s.text(20 + i * 30, 20, nm, 1.9), s.toggle(20 + i * 30, 34, 1), s.text(20 + i * 30, 48, 'OFF', 1.8)) for i, nm in enumerate(('LEFT\nHDPT', 'RIGHT\nHDPT', 'FCR', 'RDR\nALT'))]; s.back()
    # the stick stands on a grey housing between the two rows
    y = 242; s.plate(60, y, 133, 92); s.text(65, y + 46, 'H\nU\nD', 3); [(s.text(84 + i % 4 * 28, y + 12 + i // 4 * 42, nm, 1.8), s.toggle(84 + i % 4 * 28, y + 27 + i // 4 * 42, (1, 1, 0, -1, 1, 0, 0, 0)[i]), s.text(84 + i % 4 * 28, y + 40 + i // 4 * 42, ('OFF', 'OFF', 'OFF', 'OFF', 'GND SPD', 'AUTO', 'NIGHT', 'OFF')[i], 1.6)) for i, nm in enumerate(('VV/VAH', 'ATT/FPM', 'DED DATA', 'DEPR RET', 'CAS  TAS', 'ALT RADAR', 'DAY', 'TEST STEP'))]; s.back()
    y = 336; s.plate(60, y, 133, 122); s.text(65, y + 61, 'L\nI\nG\nH\nT\nI\nN\nG', 2.4); s.line([(74, y + 12), (74, y + 9), (104, y + 9)]); s.text(124, y + 9, 'PRIMARY', 2); s.line([(142, y + 9), (186, y + 9), (186, y + 12)]); [(s.text(88 + i * 38, y + 17, nm, 1.8), s.knob(88 + i * 38, y + 31, 7.5, (-60, -45, 40)[i]), s.text(88 + i * 38 + 12, y + 40, 'BRT', 1.5)) for i, nm in enumerate(('CONSOLES', 'INST PNL', 'DATA ENTRY\nDISPLAY'))]
    s.line([(74, y + 55), (74, y + 52), (94, y + 52)]); s.text(108, y + 52, 'FLOOD', 2); s.line([(122, y + 52), (142, y + 52), (142, y + 55)]); s.text(88, y + 60, 'CONSOLES', 1.8); s.knob(88, y + 77, 9.5, 190, h=15); s.text(128, y + 60, 'INST PNL', 1.8); s.knob(128, y + 75, 7.5, -60); s.text(168, y + 58, 'MAL & IND\nLTS  BRT', 1.8); s.toggle(168, y + 75, 0); s.text(168, y + 88, 'DIM', 1.8); s.text(128, y + 98, 'INDV LTG CONT', 1.8); s.toggle(128, y + 110, 0); s.back()
    y = 460; s.plate(60, y, 133, 72); s.text(65, y + 36, 'A\nI\nR\n\nC\nO\nN\nD', 1.9); s.text(100, y + 9, 'TEMP', 2); s.knob(100, y + 32, 9, -90, 'bar'); [s.text(100 + 16 * math.sin(a_), y + 32 - 15 * math.cos(a_), q, 1.6) for a_, q in ((-1.2, 'OFF'), (0, 'AUTO'), (1.2, 'WARM'), (2.2, 'MAN'), (-2.2, 'COOL'))]; s.text(160, y + 9, 'AIR SOURCE', 2); s.knob(160, y + 32, 9, 0, 'bar'); [s.text(160 + 16 * math.sin(a_), y + 32 - 15 * math.cos(a_), q, 1.6) for a_, q in ((-.9, 'OFF'), (.05, 'NORM'), (.95, 'DUMP'), (1.8, 'RAM'))]; s.back()
    y = 242; s.plate(3, y, 55, 62); s.text(30, y + 9, 'ZEROIZE', 2); s.text(30, y + 14, 'OFP', 1.8); s.guard(30, y + 31, 11, 20); s.text(48, y + 31, 'OFF', 1.7); s.text(30, y + 50, 'DATA', 1.8); s.back(); s.plate(3, y + 64, 55, 50); s.text(30, y + 73, 'NVIS', 2); s.p.rect(21, y + 80, 18, 18, '#0c0d0d', EDGE); s.button(30, y + 89, 14, 14, 'LTG', 2, '#2c3130', 2); s.back()
    s.plate(3, y + 116, 55, 66); s.text(30, y + 126, 'VOICE', 2); s.text(30, y + 131, 'MESSAGE', 2); s.guard(30, y + 149, 11, 20); s.text(30, y + 168, 'INHIBIT', 1.8); s.back(); s.plate(3, y + 184, 55, 106); s.text(30, y + 191, 'ENG ANTI ICE', 1.9); [s.text(46, y + 200 + i * 7, q, 1.7) for i, q in enumerate(('ON', 'AUTO', 'OFF'))]; s.toggle(28, y + 208, 0); s.text(30, y + 232, 'IFF ANT SEL', 1.8); s.toggle(28, y + 244, 0); s.text(30, y + 262, 'UHF ANT SEL', 1.8); s.toggle(28, y + 274, 0); s.back()
    y = 534; s.plate(3, y, 190, 86); s.text(97, y + 6, 'AVIONICS POWER', 2.2); [(s.text(20 + i % 6 * 30, y + 17 + i // 6 * 36, nm, 1.8), s.toggle(20 + i % 6 * 30, y + 29 + i // 6 * 36, 1)) for i, nm in enumerate(('MMC', 'ST STA', 'MFD', 'UFC', 'MAP', 'GPS', 'DL', 'MIDS LVT'))]; s.text(132, y + 46, 'INS', 2); s.knob(132, y + 66, 9, 0, 'bar'); [s.text(132 + 17 * math.sin(a_), y + 66 - 14 * math.cos(a_), q, 1.5) for a_, q in ((-1.3, 'OFF'), (-.6, 'STOR HDG'), (.1, 'NORM'), (.8, 'NAV'), (1.5, 'ATT'))]; s.back()
    y = 622; s.plate(3, y, 190, 90); s.text(97, y + 6, 'OXYGEN', 2.3); s.p.rect(8, y + 12, 50, 50, '#26292a'); s.gauge(33, y + 38, 18, rnd('OXY', 'PSI', 0, 500, 20, 100, -150, 150, 100, mm=.18), [dict(id='oxy')]); [(s.text(80 + i * 36, y + 20, a_, 1.8), s.toggle(80 + i * 36, y + 36, 1 - i, 1.2, tip=c), s.text(80 + i * 36, y + 52, b_, 1.8)) for i, (a_, b_, c) in enumerate((('EMERGENCY', 'NORMAL', '#b3231c'), ('100%', 'NORMAL', '#e8e8e0'), ('ON', 'OFF', '#3b9a4a')))]; s.light(97, y + 72, 3, '#1f5a2c'); s.text(112, y + 72, 'FLOW', 1.8); s.back()
    s.plate(3, 196, 55, 44); s.text(30, 203, 'NUCLEAR\nCONSENT', 1.7) if 0 else s.text(30, 203, 'PLAIN\nCIPHER', 1.7); s.toggle(30, 220, 0); s.back()
def FUELQ(p, x, y, r):
    an = lambda v: -130 + v / 42 * 250; p.scale(x, y, r * .97, [(an(v), v % 5 == 0) for v in range(43)], 3, 1.8, .3); p.nums(x, y, r * .7, [(an(v), str(v)) for v in range(0, 41, 10)], 2.9); p.text(x, y - r * .32, 'FUEL', 2.4); p.text(x, y + r * .17, 'AFT  FWD\nX100 LBS', 1.6)
FUELQ.map = [[0, 42], [-130, 120]]
def CLOCK(p, x, y, r): p.scale(x, y, r * .97, [(i * 6, i % 5 == 0) for i in range(60)], 2, 1.1, .25); p.nums(x, y, r * .72, [(i * 30, str(i)) for i in range(1, 13)], 2.5)

def walls():
    DK, MD = '#141516', '#1c1e1f'
    add(box(1.0, .02, 1.9), (0, -1.06, -.25), col=DK, rough=.9, big=True)
    F = [(x * .97 + .004, y - .055 - .03 * (x - .098) / .28) for x, y in HOODLINE[:7]]; F = [(0, F[0][1])] + F[:-1] + [(.366, -.425), (.45, -.43)]; both(sheet([[(x, y, -1.14) for y in (q, -1.06)] for x, q in F]), (0, 0, 0), col=DK, rough=.9, big=True)
    # sidewall from the console up to the rail, with its frames and runs of wire
    both(sheet([[(.440, -1.07, z), (.428, -.60, z), (.436, -.54, z), (.440, -.46, z), (.434, -.40, z), (.424, -.372, z)] for z in np.linspace(-1.14, .66, 9)], 60, flip=True), (0, 0, 0), col='#17191a', rough=.8, big=True)
    both(box(.006, .012, 1.66, 2e-3), (.431, -.452, -.24), col='#26292b', rough=.6, big=True)
    for z in (-.52, -.30, -.02, .24): both(box(.007, .17, .022, 2e-3), (.4345, -.475, z), eul(z=-1), col='#212425', rough=.65)
    for k, c in ((0, '#0f1011'), (.011, '#16181a'), (.020, '#0f1011')): both(tube([(.431, -.415 - k, z) for z in (-.95, -.5, 0, .55)], .0042, 8, 1), (0, 0, 0), col=c, rough=.7)
    for z in np.arange(-.9, .5, .17): both(box(.010, .036, .010, 1e-3), (.431, -.425, z), col='#5d6265', rough=.4, metal=.6)
    # inner sides of the consoles and the tunnels for the legs
    for x0 in (.236,): both(sheet([[(x0, -.590, z), (x0 - .004, -.72, z), (x0 - .004, -1.05, z)] for z in (-.455, 0, .6)]), (0, 0, 0), col='#3c4145', rough=.6, big=True)
    both(sheet([[(.234, y, z) for z in (z1, -.9, -1.12)] for y, z1 in ((-.40, -.70), (-.49, -.600), (-.588, -.447), (-1.05, -.447))]), (0, 0, 0), col='#2b2e30', rough=.7, big=True)
    both(sheet([[(.093, y, z) for z in (z0, -.9, -1.12)] for y, z0 in ((-.36, -.62), (-.64, -.49), (-1.05, -.60))], flip=True), (0, 0, 0), col='#33373a', rough=.7, big=True)
    both(box(.098, .135, .016, 4e-3), (.166, -.90, -.93), eul(x=-28), col='#3a3e41', rough=.5, metal=.4); [both(box(.098, .004, .005, 1e-3), (.166, -.85 - i * .022, -.915 + i * -.0115 + .0), eul(x=-28), col='#15171a', rough=.8) for i in range(5)]; both(tube([(.166, -.84, -.96), (.166, -.70, -1.05)], .010, 10, 1), (0, 0, 0), col='#777c80', rough=.4, metal=.6)
    # canopy rail and its seal; the frame of the canopy closes down on it
    prof = [(.418, -.392), (.416, -.372), (.419, -.362), (.430, -.358), (.446, -.3575), (.450, -.350), (.462, -.349), (.474, -.353), (.492, -.366), (.520, -.400), (.535, -.47)]
    def px(z): return 1 if z > -.62 else 1 - .17 * ((-.62 - z) / .5) ** 1.5
    both(sheet([[(x * px(z), y - .05 * max(0, (-.72 - z) / .4) ** 1.6, z) for x, y in prof] for z in np.linspace(-1.12, .78, 24)], 30, flip=True), (0, 0, 0), col='#232627', rough=.55, big=True)
    both(tube([(.4475 * px(z), -.354 - .05 * max(0, (-.72 - z) / .4) ** 1.6, z) for z in np.linspace(-1.1, .74, 20)], .0045, 8, 1), (0, 0, 0), col='#0c0d0d', rough=.85)
    for z in np.linspace(-.6, .6, 13): both(lathe(((.0035, 0), (.0035, .0008), (.0025, .0014)), 10), (.482, -.3585, z), rot((0, 0, 1), (1, -.72, 0)) @ eul(x=0), col='#63686b', rough=.4, metal=.7)
    for z in (-.50, -.06, .36): both(box(.018, .016, .05, 4e-3), (.428, -.384, z), col='#7f8588', rough=.4, metal=.6); both(tube([(.428, -.384, z), (.416, -.398, z), (.414, -.414, z + .006)], .0045, 8), (0, 0, 0), col='#8b9094', rough=.35, metal=.7)  # canopy hooks
    # the bow behind the seat with its two struts
    arch = [(.455 * math.cos(a), -.355 + .60 * math.sin(a), .47 + .10 * math.sin(a)) for a in np.linspace(0, math.pi, 41)]
    rows = [[(x * k, -.355 + (y + .355) * k, z + d) for k, d in ((1.0, -.02), (.94, -.02), (.925, -.012), (.925, .018), (.94, .026), (1.0, .026))] for x, y, z in arch]; add(sheet(rows, 35, flip=False), col='#1a1c1d', rough=.6, big=True)
    for i in range(3, 40, 3): x, y, z = arch[i]; add(lathe(((.004, 0), (.004, .001), (.003, .0018)), 10), (x * .968, -.355 + (y + .355) * .968, z - .0205), eul(y=180), '#63686b', .4, .7)
    both(tube([(.40, -.32, .46), (.27, .0, .60), (.10, .17, .62)], .016, 12), (0, 0, 0), col='#1f2122', rough=.55, big=True)
    # rear deck and bulkhead
    add(box(.94, .03, .42, 6e-3), (0, -.36, .80), col='#1e2021', rough=.8, big=True); add(box(.94, .75, .03), (0, -.72, .66), col='#2a2d2f', rough=.8, big=True); add(box(.44, .12, .26, .03), (0, -.30, .86), col='#1b1d1e', rough=.75, big=True)
    # right wall: handle of the canopy, the arm rest and its swivel
    add(tube([(.428, -.47, -.10), (.405, -.47, -.095), (.398, -.47, -.06), (.398, -.47, .02)], .0065, 10), col='#8b9094', rough=.35, metal=.7); add(box(.016, .05, .05, 4e-3), (.43, -.47, -.11), col='#7b8084', rough=.4, metal=.6)
    add(blob((.075, .05, .17), .015, 1), (.40, -.545, .09), eul(), '#1a1b1c', .9); add(box(.03, .05, .03, 4e-3), (.415, -.575, .09), col='#8b9094', rough=.4, metal=.6)
    # left wall: canopy handle with its yellow lock, the emergency jettison T-handle
    add(box(.014, .030, .14, 4e-3), (-.432, -.505, .06), col='#1f2122', rough=.6); add(box(.012, .016, .12, 5e-3), (-.424, -.495, .05), col='#c9a227', rough=.45); add(box(.016, .06, .026, 4e-3), (-.428, -.50, -.10), col='#7b8084', rough=.4, metal=.6)
    s = Panel((-.4295, -.49, .24), V(0, 0, -1), V(.02, -1, 0), 74, 34, bg='#b3261e'); s.text(37, 11, 'CANOPY', 5); s.text(37, 22, 'JETTISON', 5); s.p.rect(1, 1, 72, 32, None, W, .5); s.put(slab(.074, .034, .0012, .002), 37, 17, col=1., rough=.5, uv=s.uv)
    s = Panel((.4295, -.49, -.36), V(0, 0, 1), V(-.02, -1, 0), 74, 40, bg='#1a1c1d'); s.p.rect(1, 1, 72, 38, None, W, .4); s.text(37, 9, 'OPERATING LIMITS', 3.2); s.text(37, 18, 'MACH 2.05   800 KCAS', 2.9); s.text(37, 25, '+9.0 G   -3.0 G', 2.9); s.text(37, 33, 'F-16AM  247' if VAR == 'am' else 'F-16C  90-813', 2.9); s.put(slab(.074, .040, .0012, .002), 37, 20, col=1., rough=.5, uv=s.uv)
    # oxygen hose and the lead of the headset, from the right console to the pilot
    hose = [(.25, -.60, .22), (.24, -.55, .12), (.20, -.50, .05), (.13, -.46, .03), (.07, -.40, .055)]; add(tube(hose, .0155, 12, 8), col='#4f5b4a', rough=.85); q = tube(hose, .0155, 12, 8)
    P = np.array(hose); c = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    for i in range(1, len(c) - 2):
        for t in np.arange(7) / 7: a, b, e, f = c[i - 1:i + 3]; pos = .5 * ((2 * b) + (e - a) * t + (2 * a - 5 * b + 4 * e - f) * t * t + (3 * b - a - 3 * e + f) * t ** 3); d = unit(.5 * ((e - a) + 2 * (2 * a - 5 * b + 4 * e - f) * t + 3 * (3 * b - a - 3 * e + f) * t * t)); add(lathe(((.0155, -.0016), (.0178, 0), (.0155, .0016)), 14, cap=False), pos, rot(np.cross(d, (0, 1, .1)), np.cross(d, np.cross(d, (0, 1, .1)))) if 1 else None, '#56634f', .85)

def seat(): # ACES II
    G, CU, BK = '#7d8488', '#14201c', '#1a1b1c'
    both(box(.016, .24, .50, 5e-3), (.222, -.735, -.01), col=G, rough=.5, metal=.25, big=True); both(prism(((-.24, 0), (.22, 0), (.22, .05), (.12, .065), (-.16, .035)), .014, 2e-3), (.215, -.62, 0), np.array([[0, 0, 1], [0, 1, 0], [1, 0, 0]], float), col=G, rough=.5, metal=.25) if 0 else None
    add(blob((.40, .44, .085), .03, 3, .012), (0, -.79, .03), eul(x=-90), CU, 1, big=True); add(box(.42, .10, .47, .01), (0, -.90, .03), col=G, rough=.5, metal=.2)
    both(blob((.155, .10, .07), .025, 2, .008), (.118, -.77, -.215), eul(x=-62), col=CU, rough=1)
    R = eul(x=16); add(blob((.40, .62, .09), .028, 3, .014), (0, -.44, .365), R, '#4a5142', .95, big=True); add(box(.46, .78, .05, .012), (0, -.40, .425), R, G, .5, .2, big=True)
    both(box(.05, .80, .11, .01), (.235, -.36, .47), R, col=G, rough=.5, metal=.25, big=True); add(box(.30, .30, .07, .012), (0, .09, .545), R, G, .5, .2, big=True); both(blob((.095, .25, .05), .016, 2, .006), (.088, .09, .495), R @ eul(y=-14), col='#565e66', rough=.9); add(blob((.10, .25, .04), .014, 2, .004), (0, .09, .508), R, '#4c545b', .9)
    # the yellow firing handle between the knees
    add(tube([(-.035, -.765, -.205), (-.043, -.70, -.235), (-.040, -.662, -.25), (0, -.650, -.256), (.040, -.662, -.25), (.043, -.70, -.235), (.035, -.765, -.205)], .0085, 12, 8), col='#d9a51c', rough=.42); add(box(.05, .03, .03, 6e-3), (0, -.775, -.20), col=G, rough=.5, metal=.4)
    s = Panel((-.032, -.645, -.2455), X, unit(V(0, -.05, 1)), 64, 15, bg='#d9a51c'); s.text(32, 7.5, 'PULL TO EJECT', 5.4, (18, 18, 18)); s.put(slab(.064, .015, .0015, .005, .0005), 32, 7.5, 7.4, col=1., rough=.45, uv=s.uv)
    # left: the safety lever; right: the handle for the chute
    s = Panel((-.250, -.598, -.30), X, unit(V(0, -.06, 1)), 26, 84, bg='#d9a51c'); [s.p.poly([(x, y), (x + 3, y + 3), (x, y + 6), (x - 3, y + 3)], '#111111') for x in (4, 22) for y in range(2, 80, 7)]; s.p.rect(8, 1, 10, 82, '#111111'); s.text(13, 42, 'EJECTION CONTROLS LOCKED', 3.5, YEL, rot=90); s.put(slab(.030, .088, .010, .004, .002), 13, 42, -10, col=G, rough=.45, metal=.4); s.put(slab(.026, .084, .002, .002, .0005), 13, 42, -.2, col=1., rough=.5, uv=s.uv); add(tube([(-.237, -.606, -.215), (-.237, -.612, -.16), (-.236, -.64, -.12)], .005, 10), col='#9aa0a3', rough=.3, metal=.8)
    s = Panel((.222, -.597, -.10), X, unit(V(0, -.02, 1)), 24, 100, bg='#d9a51c'); s.p.hatch(0, 0, 24, 100, step=9); s.p.rect(7, 2, 10, 96, '#141414'); s.text(12, 50, 'EMERGENCY MANUAL CHUTE', 3.6, YEL, rot=-90); s.put(slab(.028, .106, .016, .006, .003), 12, 50, -15.5, col='#a97a1a', rough=.45, metal=.3); s.put(slab(.024, .100, .002, .003, .0005), 12, 50, .2, col=1., rough=.5, uv=s.uv)
    # lap belts over the cushion
    for sd in (-1, 1): add(sheet([[(sd * (.205 - t * .12), -.735 + .05 * math.sin(t * 3) , .06 - t * .06 + w) for w in (-.022, .022)] for t in np.linspace(0, 1, 8)], 60, .002, flip=sd < 0), col='#6b7268', rough=.95)
    add(tube([(-.215, -.63, .12), (-.225, -.55, .22), (-.235, -.5, .33)], .03, 16, 6), col='#2f9a48', rough=.35); add(tube([(-.235, -.50, .33), (-.24, -.46, .36)], .012, 10, 1), col='#9aa0a3', rough=.3, metal=.8) # the bottle of oxygen

def stick(): # its own frame: the origin is where it stands on the console, the grip runs along +y; the game puts the hand round it at GY
    GY = .115; g = 'stick'
    add(lathe(((.042, -.010), (.042, .004), (.036, .010), (.030, .014), (.030, .019), (.0275, .021), (.0275, .025), (.0255, .027), (.0255, .031), (.022, .034)), 32), (0, 0, 0), eul(x=-90), '#5c6164', .6, group=g)
    F, n = [], 36
    for h, r0, rx, rz, dx, dz in ((.030, 0, .020, .020, 0, 0), (.036, 0, .028, .030, .004, .002), (.040, 0, .037, .038, .008, .004), (.043, 0, .038, .039, .008, .004), (.046, 0, .030, .031, .006, .003), (.052, 0, .0195, .0215, .001, .001)): F.append([(dx + rx * math.cos(a), h, dz + rz * math.sin(a)) for a in np.linspace(0, 2 * np.pi, n + 1)])
    add(sheet(F, 60, flip=True), col='#121314', rough=.45, group=g)                                                     # the rest under the hand
    rows = []
    for h, rx, rz, dx, dz in ((.048, .0195, .0215, 0, 0), (.07, .0182, .0205, 0, 0), (.10, .0178, .0198, 0, 0), (.13, .0178, .0198, 0, 0), (.155, .0182, .0205, 0, -.001), (.170, .0195, .0225, 0, -.003), (.184, .0225, .0245, -.001, -.005), (.198, .0245, .0262, -.002, -.0065), (.212, .0245, .0258, -.003, -.007), (.220, .0225, .0236, -.003, -.007), (.2235, .0185, .0195, -.003, -.007), (.2242, 0, 0, -.003, -.007)):
        rows.append([(dx + rx * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), h, dz + rz * math.copysign(abs(math.sin(a)) ** .8, math.sin(a))) for a in np.linspace(0, 2 * np.pi, n + 1)])
    add(sheet(rows, 50, flip=True), col='#131415', rough=.48, group=g)
    # face of the head, looking back at the pilot: trim, weapon release, target and display switches
    R = eul(x=-32); at = lambda x, y, z=.0: V(-.003, .214, .010) + R @ V(x, y, z)
    add(slab(.046, .044, .006, .010, .0025), at(0, -.006, -.001), R, '#16181a', .45, group=g)
    add(lathe(((.0085, 0), (.0085, .002), (.0075, .003), (.0075, .008), (.0055, .0095), (.0035, .0095), (.0028, .0085), (0, .0085)), 24, 30), at(.011, .006, .005), R, '#a9adaf', .5, group=g); add(lathe(((.0065, 0), (.0065, .003), (.005, .0035), (.005, .0065), (.0042, .0072)), 20), at(-.011, .007, .005), R, '#b3231c', .35, group=g)
    for x, y in ((-.011, -.013), (.011, -.014)): add(lathe(((.0062, 0), (.0062, .002), (.0038, .003), (.0052, .0062), (.0045, .0078)), 8), at(x, y, .005), R, '#26292b', .55, group=g)
    add(box(.011, .026, .010, 3e-3), (-.001, .168, -.0255), eul(x=14), '#1d1f20', .45, group=g); add(lathe(((.0055, 0), (.0055, .004), (.0035, .006), (.0045, .010), (.0035, .011)), 10), (-.021, .172, .002), eul(y=-90), '#9aa0a3', .5, group=g); add(box(.008, .030, .012, 3e-3), (.004, .066, -.0235), eul(x=-8), '#1d1f20', .45, group=g)
    add(tube([(.030, -.012, .01), (.045, -.02, .05), (.05, -.03, .08)], .005, 8), col='#101112', rough=.8, group=g)
    add(box(.066, .03, .09, 8e-3), (.325, -.600, -.285), col='#4c5154', rough=.55); META['stick'] = [.325, -.580, -.285]; META['gy'] = GY

def throttle(): # its own frame as the game's hand expects it: the grip along +y, leaning inboard
    g = 'thr'; n = 32; U = eul(z=math.degrees(1.02)); add(box(.012, .088, .034, 3e-3), U @ V(0, -.062, 0), U, '#8b9094', .4, .4, group=g); add(box(.020, .02, .05, 4e-3), U @ V(0, -.098, 0), U, '#17191a', .5, group=g)
    rows = [[(dx + rx * math.copysign(abs(math.cos(a)) ** .75, math.cos(a)), h, dz + rz * math.copysign(abs(math.sin(a)) ** .75, math.sin(a))) for a in np.linspace(0, 2 * np.pi, n + 1)] for h, rx, rz, dx, dz in ((-.068, 0, 0, 0, 0), (-.0675, .016, .019, 0, 0), (-.063, .021, .025, 0, 0), (-.04, .0222, .0255, 0, 0), (0, .0218, .0245, 0, 0), (.03, .0222, .0250, 0, 0), (.048, .0235, .0275, 0, .001), (.056, .022, .026, 0, .001), (.0585, .018, .021, 0, .001), (.059, 0, 0, 0, .001))]
    add(sheet(rows, 50, flip=True), col='#17191a', rough=.5, group=g)
    add(lathe(((.0085, 0), (.0085, .004), (.0075, .0052)), 22, 30, 1, .08), (.002, .058, .012), eul(x=-90), '#8b9094', .5, group=g); add(lathe(((.0045, 0), (.0045, .003), (.0028, .0042), (.004, .0075), (.003, .0085)), 10), (.003, .058, -.010), eul(x=-90), '#2a2d2f', .5, group=g); add(box(.010, .006, .014, 2e-3), (-.014, .060, .002), None, '#a3201a', .4, group=g)
    add(lathe(((.0075, 0), (.0085, .002), (.0085, .010), (.0075, .012)), 24, 30, 1, .08), (.012, .036, .025), eul(x=0), '#8b9094', .5, group=g); add(lathe(((.004, 0), (.004, .003), (.0025, .004)), 12), (-.008, .038, .026), None, '#9aa0a3', .4, .5, group=g)

META = {}
CAUTION = dict(cols=4, rows=8, list=['FLCS\nFAULT|elec', 'ENGINE\nFAULT|hurt', 'AVIONICS\nFAULT|', 'SEAT NOT\nARMED|', 'ELEC\nSYS|elec', 'SEC|', 'EQUIP\nHOT|', 'NWS\nFAIL|', 'PROBE\nHEAT|', 'FUEL/OIL\nHOT|hot', 'RADAR\nALT|', 'ANTI\nSKID|brake', 'C ADC|', 'INLET\nICING|', 'IFF|', 'HOOK|', 'STORES\nCONFIG|', 'OVERHEAT|fire', 'NUCLEAR|', 'OXY LOW|', 'ATF NOT\nENGAGED|', 'EEC|', '|', 'CABIN\nPRESS|', 'FWD FUEL\nLOW|', 'BUC|', '|', '|', 'AFT FUEL\nLOW|', '|', '|', '|'])
def finish(): return dict(cfg={}, caution=CAUTION, needles=NEEDLES, screens=SCREENS, balls=BALLS, cards=CARDS, lenses=LENSES, holes=HOLES, **META)

def pictures(): # the printing of the balls and cards that turn behind the glass
    b = Print(190, 95, '#9db4bd'); b.rect(0, 47.5, 190, 48, '#5a3a24'); b.rect(0, 47, 190, 1, '#f4f4f0')   # longitude across, latitude down; the ball shows the middle of it to the pilot
    P = lambda lat: 47.5 - lat * 95 / 180
    for lat in range(-80, 81, 5):
        if lat == 0: continue
        for k in range(4): c = 23.75 + k * 47.5; w = (7 if lat % 30 == 0 else 5 if lat % 10 == 0 else 2.6) / max(.3, math.cos(math.radians(lat))); col = '#1a1c1e' if lat > 0 else '#f0f0ea'; b.line([(c - w, P(lat)), (c + w, P(lat))], .5, col)
    for k in range(4):
        c = 23.75 + k * 47.5
        for lat in (30, 60, -30, -60): [b.text(c + sd * 11 / math.cos(math.radians(lat)), P(lat), str(abs(lat)), 2.4, (26, 28, 30) if lat > 0 else W, sq=.82 / math.cos(math.radians(lat))) for sd in (-1, 1)]
        b.text(c, P(14.5), 'CLIMB', 2.6, (26, 28, 30)); b.text(c, P(-14.5), 'DIVE', 2.6, W)
    h = Print(67, 67, '#101112'); h.scale(33.5, 33.5, 32.5, [(a, a % 10 == 0) for a in range(0, 360, 5)], 3.6, 2, .35)
    for a in range(0, 360, 30): q = polar(33.5, 33.5, 25.5, a); h.text(*q, 'NESW'[a // 90] if a % 90 == 0 else str(a // 10), 4.4, rot=-a)
    c = Print(150, 75, '#0d0e0e'); c.line([(0, 40), (150, 40)], .3)
    for a in range(0, 360, 5): x = (75 - a / 360 * 150) % 150; c.line([(x, 40), (x, 45 if a % 10 else 48)], .5); a % 30 == 0 and c.text(x, 33.5, {0: 'N', 90: 'E', 180: 'S', 270: 'W'}.get(a, str(a // 10)), 5.6)
    return dict(adi=b, hsi=h, compass=c)
