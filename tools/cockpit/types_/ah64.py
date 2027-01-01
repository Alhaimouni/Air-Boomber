# Rear cockpit of the AH-64E Apache, after photographs on Wikimedia Commons (instrument panel of a British WAH-64 and others): two square displays ringed by keys, the up-front display above them, flat glass all round.
import parts
from parts import *
import hel
GP, BK, SB = '#1d1f20', '#121314', '#232628'
LINE = [(.0, -.214), (.10, -.214), (.20, -.222), (.28, -.244), (.335, -.290), (.352, -.345)]
def build():
    parts.low(-.560, -.632); f = Front(-.236, -.715, .16); stick('b8', at=(0, -1.0, -.36), gy=.45); hel.D.clear(); hel.D['cx'] = 0; hood(LINE, z=-.655, rake=.10, back=-1.02, band=.018, col='#1b1d1e', drop=.06, rough=.95)
    tub(line=LINE, col='#26292a', rail='#2b2f30', inner='#1b1d1e', floor='#151617', arch=None, top=-.400, placard=(('CANOPY\nJETTISON', '#b3261e'), ('ARMOR\nSEAT', '#141516')))
    chairs = hel.crash_seat(0, '#33382f', '#4a4f42', '#26292a')
    s = f.cut([(-318, 4), (-318, 300), (318, 300), (318, 4)], bg=GP); q = lambda x, y: (x + 318, y - 4); add(box(.62, .29, .05, 4e-3), f.at(0, 150, -36), f.R, col='#0f1010', rough=.9)
    # the two displays, six keys on each side of each
    for x, n in ((-172, 'apeng'), (172, 'aptsd')): mfd(s, *q(x, 182), 152, 152, n, b=23, n=6, sides='tblr', key='#3a3f42', col='#15181a', ks=10.5, d=9, rc=6, rock='b')
    s.plate(*q(-78, 10), 156, 62, 5, BK, rc=5, screws=4, inset=5); s.p.rect(*q(-62, 17), 124, 48, '#0a0802', EDGE); s.screen(*q(-61, 18), 122, 46, 'eufd', .5); [s.button(*q(sd * 70, 24 + i * 11), 9, 8, None, 2.4, '#3a3f42') for sd in (-1, 1) for i in range(4)]; s.back()
    for sd in (-1, 1): lit(s, *q(sd * 116, 24), 50, 20, 'MASTER\nWARNING' if sd < 0 else 'MASTER\nCAUTION', 'fire' if sd < 0 else 'master', 'r' if sd < 0 else 'a')
    sub(s, *q(-308, 12), 160, 58, 'FIRE DETECT / EXTG', ['L:ENG 1|off|r', 'L:APU|off|r', 'L:ENG 2|fire|r', 'g:PRI', 'g:RES', 'r:TEST'], 6, BK); sub(s, *q(148, 12), 160, 58, 'ARMAMENT', ['L:SAFE|off|g', 'L:ARM|on|a', 'k:SELECT', 'n:wpn:2:g:LEFT', 'n:flr:2:g:FLARE'], 5, BK)
    # between them: standby attitude, airspeed, altitude
    s.plate(*q(-42, 84), 84, 212, 3, BK, rc=5, screws=6, inset=5); ball(s, *q(0, 120), 31, 'sai'); airspeed(s, *q(0, 184), 27); altimeter(s, *q(0, 242), 27); s.text(*q(0, 284), 'AIRCRAFT  5-247', 2.6); s.back()
    p = Panel((-.095, -.566, -.640), X, unit(V(0, -1, .25)), 190, 120, bg=BK).base(5, rc=4); [p.button(14 + i % 9 * 20, 14 + i // 9 * 17, 15, 12, c, 2.6, '#33383b', 4) for i, c in enumerate('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789')]; p.p.rect(20, 84, 150, 22, '#050606', EDGE); p.text(95, 95, 'KEYBOARD UNIT   READY', 6, '#58f07a'); add(box(.18, .30, .12, 5e-3), (0, -.86, -.68), col='#1b1d1e', rough=.7, big=True)
    s = slope(-1, GP); sub(s, 4, 4, 190, 84, 'EMERGENCY', ['g:GUARD', 'g:XPNDR', 'g:ZEROIZE', 'g:HYD'], 4, SB); sub(s, 4, 91, 190, 82, 'STORES JETTISON', ['b:L OUT', 'b:L IN', 'b:R IN', 'b:R OUT', 'g:JETT', 't:ARM'], 6, SB)
    s = slope(1, GP); sub(s, 4, 4, 190, 84, 'VIDEO / HELMET SIGHT', ['o:BRT', 'o:CON', 'k:ACM', 't:NVS', 'k:SIGHT', 'o:GAIN'], 6, SB); sub(s, 4, 91, 190, 82, 'PROCESSOR SELECT', ['k:SP1/AUTO/SP2', 't:STBY', 'l:SP1', 'l:SP2'], 4, SB)
    L = (.345 + .447) * 1e3; s = cons(-.432, 196, -.447, .345, bg=GP); stack(s, 104 - 60, 150, 3, 380, [('POWER LEVERS  OFF / IDLE / FLY / LOCKOUT', 200, ['-'], 1), ('RUDDER TRIM / BRAKE', 90, ['t:TAILWHEEL', 't:NOE', 'g:PARK', 'r:RESET'], 4), ('NVS MODE', 70, ['k:OFF/NORM/FIXED', 't:ANTI ICE'], 2)], SB); stack(s, 3, 190, 388, L - 391, [('EXTERIOR / INTERIOR LIGHTS', 100, ['t:NAV', 't:ANTI COL', 'o:FORM', 'o:PRIMARY', 'o:FLOOD', 'r:TEST'], 3), ('WINDSHIELD', 70, ['k:WIPER', 't:DEFOG'], 2), ('BREAKERS', 100, ['r:%d' % i for i in range(1, 13)], 6)], SB)
    for i in (0, 1): s.p.rect(70 + i * 46, 30, 16, 168, '#050505', EDGE); add(box(.010, .07, .014, 2e-3), s.at(78 + i * 46, 62, 34), None, '#8b9094', .4, .5); add(blob((.028, .030, .034), .007, 1), s.at(78 + i * 46, 62, 74), None, '#1b1d1e', .5)
    s = cons(.236, 196, -.447, .345, bg=GP); stack(s, 3, 190, 3, L - 7, [('COMMUNICATIONS', 150, ['o:VHF', 'o:UHF', 'o:FM1', 'o:FM2', 'o:HF', 'k:ICS', 'o:IFF', 'o:RLWR', 'o:ATA', 'o:VCR', 'o:ADF', 'k:MASTER'], 4), ('CHEMICAL / OXYGEN', 90, ['t:BLOWER', 'k:FLOW', 'l:ON'], 3), ('ENGINE START', 100, ['k:ENG 1', 'k:ENG 2', 'k:MSTR IGN', 'g:APU', 't:RTR BRK', 'l:ON'], 3), ('COUNTERMEASURES', 100, ['k:CHAFF', 't:ARM', 'n:flr:2:g:FLARE', 'n:chaff:2:g:CHAFF'], 4), ('PARKING BRAKE', 70, ['g:SET', 'l:ON'], 2)], SB)
    for sd in (-1, 1): add(tube([(sd * .40, -.34, -.60), (sd * .42, -.28, -.50), (sd * .42, -.28, -.36), (sd * .41, -.34, -.26)], .009, 10, 4), (0, 0, 0), None, '#2b2f30', .5)
    C = {}; hel.collective(p=(-.235, -.84, .10), g=(0, .25, -.36), into=C); CFG.update(coll=C['coll'], noGlass=1); CFG['stick'] = dict(k=.13, out=.8)
    META['hud'] = [[x, -.228 + y * math.cos(.42), -.69 + y * math.sin(.42)] for x, y in ((-.1, 0), (.1, 0), (.1, .31), (-.1, .31))]; META['glass'] = [] # the helmet sight draws the symbols before the eye
