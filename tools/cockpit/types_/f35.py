# Cockpit of the F-35A, after photographs of the cockpit mock-up on Wikimedia Commons: one 20 by 8 inch display in a deep cowl, and the standby display under it.
from parts import *
LINE = [(.0, -.196), (.10, -.196), (.235, -.198), (.276, -.210), (.290, -.245), (.298, -.33), (.322, -.43), (.352, -.465), (.372, -.50), (.360, -.52)]
def build():
    seat('us16'); stick('side'); throttle('block'); f = Front(-.222, -.716, .28)
    lip = hood(LINE, z=-.645, rake=.10, back=-1.18, band=.010, col='#232527', drop=.05, rough=.7)
    tub(line=LINE, col='#17191b', rail='#1b1d1f', inner='#1f2224', tunnel='#17191a', pipes=False, hooks=False, arch=None, placard=(('CANOPY\nJETTISON', '#b3261e'), ('EGRESS\nSYSTEM ARMED', '#141516')))
    bow(-.36, .462, .60, col='#1b1d1f', lean=.26, deep=.07, thick=.085, bolts=False); bow(.62, .45, .62, col='#1b1d1f', lean=.12)
    # ---------- the cowl, with the wide display lying in it
    s = f.panel(-292, -6, 584, 262, bg='#1e2022'); W, H, w, h = .584, .262, .508, .204; s.p.rect(0, 0, 584, 262, '#1e2022'); s.put(frame(W, H, w, h, .030, .02, 4e-3, 6e-3), 292, 126, 0, col=1., rough=.65, big=True, uv=s.uv); s.put(frame(w + .004, h + .004, w - .006, h - .006, .004, 4e-3, 1e-3, 4e-3), 292, 126, 8, col='#0a0b0b', rough=.35); s.screen(292 - 251, 126 - 99, 502, 198, 'pcd', 9.5); add(box(.50, .2, .05, .01), f.at(0, 126, -26), f.R, '#101112', .8)
    for x in (30, 554): [s.screw(x - 8 if x < 200 else x + 8, y, 2) for y in (26, 126, 236)] if 0 else None
    # lower edge of the cowl runs out into the consoles
    both(sheet([[(x0, y0, z0), (x1, y1, z1)] for (x0, y0, z0), (x1, y1, z1) in (((0, -.474, -.622), (0, -.49, -.70)), ((.20, -.474, -.622), (.20, -.49, -.70)), ((.30, -.478, -.620), (.27, -.50, -.70)), ((.345, -.52, -.60), (.28, -.60, -.66)), ((.385, -.585, -.50), (.30, -.66, -.55)))], 60), (0, 0, 0), col='#1e2022', rough=.65, big=True)
    both(sheet([[(x, y, z) for x, y, z in r] for r in (((.298, -.44, -.625), (.36, -.43, -.63), (.43, -.42, -.64)), ((.31, -.50, -.60), (.37, -.49, -.60), (.432, -.47, -.61)), ((.30, -.56, -.53), (.37, -.55, -.525), (.434, -.53, -.53)), ((.24, -.592, -.44), (.34, -.59, -.44), (.436, -.58, -.44)))], 60, flip=True), (0, 0, 0), col='#1e2022', rough=.65, big=True)
    # ---------- standby flight display and its keys on the pedestal
    b = .62; pd = V(0, -math.cos(b), math.sin(b)); s = Panel((-.096, -.505, -.640), X, pd, 192, 112, bg='#131415').base(5, rc=5); s.plate(2, 2, 188, 106, 2.4, '#17191a', rc=4, screws=4, inset=5); mfd(s, 133, 56, 80, 76, 'sfd', b=9, n=4, sides='tb', key='#5d6468', col='#131415', ks=6, d=4, rc=3)
    for i in range(6): s.button(18 + i * 11.5, 12, 9, 7, None, 2.2, '#5d6468', r=.8)
    for i, d in enumerate('123456789.0E'): x, y = 20 + i % 3 * 20, 32 + i // 3 * 19; s.button(x, y, 16, 14, None, 3, '#5d6468', r=1.2); s.text(x, y, 'ENT' if d == 'E' else d, 5 if d.isdigit() else 3)
    add(box(.190, .46, .16, 8e-3), (0, -.82, -.655), eul(x=-math.degrees(b) * .55), '#141516', .8, big=True); add(lathe(((.006, 0), (.004, .004), (.004, .012), (.011, .016), (.011, .020)), 18), (-.03, -.632, -.545), eul(x=-52), '#4a4e50', .4, .3)
    # ---------- sloping panels: few switches, and the gear handle on the left
    s = slope(-1, '#1a1c1e', 130); s.plate(3, 3, 124, 172, 2, '#17191a', rc=3, screws=6, inset=5); s.text(62, 11, 'LANDING GEAR', 2.4); gears(s, 34, 30); gear_lever(s, 96, 40, 110); s.text(112, 40, 'UP', 2.3); s.text(112, 110, 'DN', 2.3); s.p.hatch(14, 62, 40, 30); s.round_button(34, 77, 8, None, 5, '#c9a227'); s.text(34, 98, 'EMER JETT', 2.2); sub(s, 6, 122, 118, 50, '', ['t:HOOK/UP/DN', 't:PARK BRK//OFF', 't:LDG LT//OFF'], 3, '#17191a', 0)
    s = slope(1, '#1a1c1e', 130); s.plate(3, 3, 124, 172, 2, '#17191a', rc=3, screws=6, inset=5); s.text(64, 11, 'CANOPY / ICAWS', 2.4); lit(s, 38, 30, 44, 20, 'MASTER\nWARN', 'fire', 'r'); lit(s, 90, 30, 44, 20, 'MASTER\nCAUTION', 'master', 'a'); sub(s, 6, 50, 118, 60, '', ['t:ENGINE/START/OFF', 'g:FIRE//AGENT', 't:IPP/AUTO/OFF'], 3, '#17191a', 0); grille(s, 64, 142, 22)
    # ---------- consoles: smooth, with a slide for the throttle
    consoles([('ENGINE', 70, ['g:ENG//OFF', 't:IPP', 't:START']), ('', 130, []), ('COMM BACKUP', 90, ['o:VOL', 'k:CHAN', 't:GUARD']), ('', 90, [])], [('', 180, []), ('BACKUP', 90, ['t:BATT 1//OFF', 't:BATT 2//OFF', 'g:FTS//OFF', 'r:BIT']), ('', 140, []), ('OXYGEN', 90, ['t:OBOGS//OFF', 'g:BOS//ON', 'l:FLOW', 'n:oxy:3:g:PSI']), ('', 160, [])],
             [('', 200, []), ('CANOPY', 90, ['t:CANOPY/UP/DN', 't:SEAT/UP/DN', 'L:UNLOCKED|off|a', 't:DEFOG']), ('', 200, [])], [('', 80, [])], marks=((158, 'MAX'), (190, 'MIL'), (327, 'IDLE')), cap='#232628', bg='#1a1c1e', sub_bg='#1b1d1f', qb='#1a1c1e', name='THRUST')
    META['hud'] = [[x, -.228 + y * math.cos(.42), -.69 + y * math.sin(.42)] for x, y in ((-.1, 0), (.1, 0), (.1, .31), (-.1, .31))]; META['glass'] = []
