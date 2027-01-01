# Cockpit of the F-22A, after photographs of its cockpit demonstrator on Wikimedia Commons and published descriptions of its six displays.
from parts import *
LINE = [(.100, -.190), (.18, -.188), (.262, -.190), (.302, -.206), (.332, -.262), (.352, -.36), (.358, -.43), (.352, -.478), (.336, -.500)]
WK = '#c9ccc8'
def build():
    low(); f = Front(-.236, -.728, .26); seat('aces'); stick('side'); throttle('twin'); hood(LINE, z=-.632, rake=.24, back=-1.18, band=.012, col='#1d1f21', edge='#22365c', drop=.05); hud(w=.100, H=.30, a=.50, y=-.208, z=-.662, arch=.040, col='#141516')
    tub(line=LINE, col='#131516', rail='#1d1f21', inner='#2c3033', tunnel='#1d2022', pipes=False, arch=None, placard=(('CANOPY\nJETTISON', '#b3261e'), ('CANOPY SWITCH\nUP   HOLD   DOWN', '#141516'))); bow(.60, .45, .62, col='#141617', lean=.12)
    both(box(.27, .36, .05, 4e-3), f.at(-178, 200, -36), f.R, col='#0f1011', rough=.85); add(box(.2, .1, .08, 4e-3), f.at(0, 62, -40), f.R, col='#0f1011', rough=.85)
    # ---------- the large display in the middle, one on each side, the two small ones above them
    s = f.panel(-124, 126, 248, 250, bg='#101112'); s.base(4, rc=4); mfd(s, 124, 125, 203, 203, 'f22tsd', b=21, sides='lrb', key=WK, col='#141617', ks=9.5, rock=1)
    for sd, nm in ((-1, 'f22def'), (1, 'f22atk')): s = f.panel(-124 - 196 if sd < 0 else 126, 128, 194, 198, 3, bg='#101112'); s.base(3, rc=4); mfd(s, 97, 99, 158, 158, nm, b=18, key=WK, col='#141617', ks=9, rock=1)
    for sd, nm in ((-1, 'f22ufdl'), (1, 'f22ufdr')): s = f.panel(-206 if sd < 0 else 106, 2, 100, 122, 2, bg='#121314'); s.base(3, rc=3); mfd(s, 50, 58, 76, 92, nm, b=10, n=3, sides='b', key=WK, col='#141617', ks=6, rock=1, d=5); s2 = f.panel(-320 if sd < 0 else 208, -32, 112, 156, 0, bg='#121314'); s2.base(3, rc=3)
    # ---------- integrated control panel: keys, function keys and five lines of text
    a = .36; dn = V(0, -math.cos(a), math.sin(a)); s = Panel((-.101, -.210, -.642), X, dn, 202, 112, bg='#101112').base(4, rc=5); both(prism(((0, 0), (.10, 0), (.10, -.110), (.01, -.122)), 3e-3, 1e-3), (-.103, -.208, -.642), np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float), col='#131415', rough=.7, big=True)
    s.plate(3, 2, 196, 107, 2.6, '#151718', rc=4, screws=4, inset=5)
    for i, n in enumerate(('COM1', 'COM2', 'NAV', 'STPT', 'ALT', 'HUD', 'OTHR', 'A/P', 'MARK')): s.p.disc(20 + i * 20, 14, 8, '#0b0c0c'); s.button(20 + i * 20, 14, 14.5, 12, n, 3, WK, 2.2, K0, r=1)
    for i, d in enumerate('123456789C0E'): x, y = 20 + i % 3 * 19, 35 + i // 3 * 18; s.button(x, y, 15, 13.5, None, 3, WK, r=1); s.text(x, y, {'C': 'CLR', 'E': 'ENT'}.get(d, d), 5.2 if d.isdigit() else 2.6, K0)
    for i in range(5): y = 31 + i * 15.6; s.put(lathe(((.0052, 0), (.0052, .0025), (.0042, .0034)), 18), 78, y, col=WK, rough=.5); s.p.rect(87, y - 6, 84, 12, '#04130a', EDGE); s.screen(88, y - 5.5, 82, 11, 'icpl%d' % i, .3)
    for y, n in ((34, 'UP'), (58, 'DN'), (84, 'BRT')): s.button(184, y, 9, 17, None, 3, WK, r=1); s.text(184, y + 12, n, 1.8)
    for sd in (-1, 1): # red covers for the fire agent buttons under the edge of the hood
        q = Panel((sd * .140 - .030, -.198, -.632), X, unit(V(0, -1, .15)), 60, 22, bg='#6d7174'); q.put(slab(.058, .020, .012, 3e-3, 1.5e-3), 30, 11, -6, col='#6d7174', rough=.5, metal=.3); q.t = 6
        for i in range(2): q.put(slab(.023, .015, .009, 2e-3, 2e-3), 17 + i * 26, 11, 0, col='#b3231c', rough=.3); q.screen(17 + i * 26 - 8, 6.5, 16, 9, 'L:%s|%s|r' % ((('FIRE\nL', 'fire'), ('FIRE\nR', 'off'), ('FIRE\nAPU', 'off'), ('MASTER\nCAUT', 'master'))[i + (0 if sd < 0 else 2)]), 9.1, False)
    # ---------- the fourth large display, lying between the knees
    b = .62; pd = V(0, -math.cos(b), math.sin(b)); s = Panel((-.103, -.600, -.626), X, pd, 206, 214, bg='#121314').base(4, rc=5); mfd(s, 103, 103, 158, 158, 'f22sms', b=20, key=WK, col='#141617', ks=9, rock=1)
    add(box(.200, .40, .18, 6e-3), (0, -.83, -.66), eul(x=-math.degrees(b) * .4), '#131415', .8, big=True)
    # ---------- sloping panels
    s = slope(-1, '#1a1c1d'); s.plate(3, 3, 192, 172, 2, '#151718', rc=3, screws=6, inset=5); s.text(99, 10, 'LANDING GEAR / STORES', 2.4); gears(s, 92, 28); gear_lever(s, 166, 40, 108); s.text(150, 26, 'GEAR', 2.4); s.text(182, 40, 'UP', 2.2); s.text(182, 108, 'DN', 2.2)
    s.p.hatch(10, 18, 42, 42); s.p.rect(15, 23, 32, 32, '#151718'); s.round_button(31, 39, 10, None, 5, '#c9a227'); s.text(31, 39, 'EMER\nJETT', 2.4, K0); s.p.hatch(60, 62, 30, 24); s.knob(75, 74, 7, 0, col='#c9a227', h=14, mark=False); s.text(112, 74, 'ALT GEAR', 2)
    sub(s, 8, 92, 128, 78, '', ['t:ARREST HOOK/UP/DN', 't:BRAKE/NORM/EMER', 't:PARK BRK//OFF', 't:LDG LT/LAND/TAXI', 't:MASTER ARM/ARM/SAFE', 'g:BATT//OFF', 'r:LAMP TEST', 'L:ANTI SKID|brake|a'], 4, '#151718', 0)
    s = slope(1, '#1a1c1d'); sub(s, 3, 3, 192, 84, 'ENVIRONMENT / OXYGEN', ['k:TEMP/COLD/HOT', 'k:CABIN AIR/OFF/NORM', 't:OBOGS/ON/OFF', 'g:EMER O2//PULL', 'l:FLOW', 'r:PBG'], 6, '#151718'); sub(s, 3, 90, 192, 86, 'EXTERIOR LIGHTS', ['t:ANTI-COLL/ON/OFF', 'o:POSITION', 'o:FORMATION', 't:AR LIGHT/BRT/DIM', 't:LANDING', 'o:DISPLAYS'], 6, '#151718')
    consoles([('ENGINE', 88, ['g:L FUEL//OFF', 'g:R FUEL//OFF', 't:APU/RUN/OFF', 't:L ENG/START/NORM', 't:R ENG/START/NORM', 'l:JFS']), ('FLIGHT CONTROL', 74, ['t:FCS/RESET/NORM', 'o:RUDDER TRIM', 't:OVRD//NORM']), ('AIR REFUEL', 56, ['t:DOOR/OPEN/CLOSE', 't:SLIPWAY', 'l:READY']), ('FUEL', 90, ['k:FEED/AUTO/MAN', 't:DUMP//OFF', 't:TANK INERT'])],
             [('COMM', 100, ['o:VHF', 'o:UHF', 'o:IFDL', 'o:MSL', 'o:TONE', 'o:ICS']), ('CIPHER / IFF', 84, ['t:ZEROIZE//OFF', 't:MODE 4/A/B', 'k:IFF/STBY/NORM', 'r:IDENT', 't:MIC', 'l:REPLY']), ('ELEC', 90, ['T:GEN L//OFF', 'T:GEN R//OFF', 'T:BATT//OFF', 'r:RESET', 'l:EXT PWR', 't:INERTER']), ('STORES', 80, ['t:BAY DOOR/AUTO/OPEN', 't:GUN/NORM/SAFE', 't:SIM']), ('DATA', 100, ['b:LOAD', 'b:1', 'b:2', 'b:DTC', 'b:REC', 'b:CLR']), ('TEST', 76, ['r:BIT', 'r:LAMPS', 't:OXY', 't:FIRE', 't:PROBE', 'r:TONE'])],
             [('INTERIOR LIGHTING', 100, ['o:CONSOLE', 'o:PANEL', 'o:FLOOD', 'o:DISPLAY', 'o:HUD', 't:NVIS/ON/OFF', 't:WARN/BRT/DIM', 'o:CHART']), ('AVIONICS', 110, ['t:CIP 1', 't:CIP 2', 't:RADAR/NORM/STBY', 't:EW', 't:CNI', 't:INS', 'k:NAV/GPS/INS', 't:MSN DATA']), ('ANTI-ICE', 70, ['t:PITOT', 't:INLET L', 't:INLET R', 't:CANOPY/DEFOG/OFF']), ('OXYGEN', 90, ['n:oxy:3:g:PSI', 't:SUPPLY/ON/OFF', 't:100%/MAX/NORM', 't:TEST'])],
             [('SEAT / CANOPY', 86, ['t:SEAT/UP/DN', 't:CANOPY/UP/DN', 'g:CANOPY//JETT', 'L:CANOPY\nUNLOCKED|off|a', 'L:SEAT\nSAFE|off|a', 'l:LOCK'])], marks=((150, 'MAX'), (190, 'MIL'), (327, 'IDLE'), (341, 'CUTOFF')), slots=2, bg='#131516', sub_bg='#17191a', lop=('ENGINE SHUTDOWN', ['g:L//OFF', 'g:R//OFF', 'l:AGENT']))
    CFG['glass'] = dict(s=[.475, .72, 1.75], p=[0, -.355, -.3])
