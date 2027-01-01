# Cockpit of the Su-27, after photographs on Wikimedia Commons (Su27 kabina; Cockpit of Sukhoi Su-27).
from ru import *
GP, SB, BK = '#7d9796', '#647d7c', '#181a1b'
LINE = [(.100, -.226), (.20, -.229), (.262, -.246), (.305, -.288), (.332, -.346), (.348, -.405), (.350, -.448), (.342, -.472)]
def build():
    parts.low(-.545, -.640); f = Front(-.244, -.738, .22); stick('ru', at=(0, -1.01, -.35), gy=.46); throttle('twin'); hood(LINE, z=-.690, rake=.12, back=-1.17, band=.006, col='#33352f', drop=.05, rough=.95); sight(f); shell(LINE, '#627b7a', '#5e7776', '#86a3ab', rail='#6d8a92')
    duct([(-.07, -.20, -.70), (-.13, -.165, -.74), (-.19, -.20, -.75), (-.22, -.235, -.77)]); add(box(.48, .22, .05, 4e-3), f.at(0, 125, -34), f.R, col='#3d5453', rough=.85); add(box(.58, .13, .05, 4e-3), f.at(0, 190, -34), f.R, col='#3d5453', rough=.85)
    s = f.cut([(-98, 0), (-200, 4), (-262, 30), (-300, 78), (-318, 150), (-322, 262), (-118, 262), (-104, 318), (104, 318), (118, 262), (322, 262), (318, 150), (300, 78), (262, 30), (200, 4), (98, 0)], bg=GP); q = lambda x, y: (x + 322, y)
    [s.screw(*q(x, y), 2.2) for x, y in ((-300, 100), (-306, 250), (-190, 20), (-124, 250), (-95, 305), (95, 305), (124, 250), (306, 250), (300, 100), (190, 20), (-198, 250), (200, 250), (-112, 60), (112, 60))]; [s.line([q(x, 52), q(x, 258)], .5, (70, 96, 94)) for x in (-122, 122)]
    # the row of switches at the top left, then the instruments as they stand in the photograph
    for i, n in enumerate(('АВТ', 'ЧАСТЬ', 'НЕПР', 'ОТСЕЧ', 'НАВЕД')): s.text(*q(-232 + i * 25, 27), n, 2.1); s.toggle(*q(-232 + i * 25, 41), (1, 1, -1, 1, -1)[i], 1.15)
    alfa(s, *q(-252, 92), 27); speed(s, *q(-188, 94), 29); ball(s, *q(-108, 98), 37, 'adi', wings='#e8a81c'); vario(s, *q(-24, 84), 27); rdial(s, *q(40, 84), 27, 'rpm0', 'ОБОРОТЫ', '%', 0, 110, 5, 20, red=(103, 110)); 
    ralt_m(s, *q(-260, 156), 26); alt_m(s, *q(-196, 161), 29); hsi(s, *q(-112, 186), 42); tape(s, *q(-44, 128), 20, 62, 'aoa', -10, 30, 5, 'КЛИН')
    for x in (12, 64): rdial(s, *q(x, 148), 21, 'egt', 'T ГАЗ', 'X100 C', 200, 1000, 50, 200, -140, 140, 100, red=(900, 1000))
    s.plate(*q(-292, 200), 50, 52, 2.5, BK, rc=5, inset=4); x, y = q(-267, 224); s.p.poly([(x + a, y + b) for a, b in ((0, -14), (2, -5), (18, 7), (18, 10), (3, 8), (7, 15), (-7, 15), (-3, 8), (-18, 10), (-18, 7), (-2, -5))], '#8a9694'); [s.screen(x + a - 3, y + b - 3, 6, 6, 'L:|gear%d|dot' % i, .4, False) for i, (a, b) in enumerate(((0, -7), (-9, 9), (9, 9)))]; s.text(x, y + 21, 'ШАССИ ЩИТКИ', 2); s.back(); clock(s, *q(-212, 224), 22)
    bars(s, *q(36, 198), 76, 38, 'ГИДРОСИСТЕМА', [('hydA', 0, 4, '#2f8f45'), ('hydB', 0, 4, '#2f8f45'), ('oil', 0, 100, '#c9a227')]); s.text(*q(-20, 226), 'МРП-56', 2); [s.light(*q(-30 + i * 10, 234), 2.4, c) for i, c in enumerate(('#1f5a2c', '#6a4a10', '#5a1712'))]; [s.toggle(*q(30 + i * 18, 236), (1, -1, 1)[i], .9) for i in range(3)]
    s.plate(*q(96, 92), 26, 108, 3, BK, rc=5, inset=4, screws=4); s.text(*q(109, 98), 'ТОПЛИВО', 2.3); tape(s, *q(98, 106), 22, 88, 'fuelton', 0, 9, 1, ''); s.back()
    # right end: the direct display in its own box, lights, threat warning, doors and flaps
    b = f.panel(136, 6, 118, 92, 26, bg=BK); b.base(20, rc=4); mfd(b, 59, 46, 88, 66, 'rusit', b=12, n=5, sides='b', key='#4a4e50', col=BK, ks=6, rc=4); add(box(.112, .010, .050, 2e-3), f.at(195, 6, 46), f.R, '#101112', .9)
    lamps(s, *q(206, 104), 52, 60, 3, ['ПОЖАР|fire|r', 'ПОМП|off|r', 'ОТКАЗ|hurt|y', 'ТОПЛ|off|r', 'МАСЛО|engine|y', 'ГИДРО|hyd|r', 'ШАССИ|cfg|r', 'ЗАКРЫЛ|flap|g', 'ФОРС|ab|g', 'ЩИТОК|brk|y', 'НР|nws|g', 'ИСПР|on|g']); s.plate(*q(132, 106), 66, 74, 3, BK, rc=5, inset=4, screws=4); s.p.rect(*q(134, 108), 62, 70, '#0a0b0b'); s.screen(*q(135, 109), 60, 68, 'spo', .5); s.back(); s.plate(*q(206, 172), 56, 62, 2.5, BK, rc=5, inset=4); rdial(s, *q(234, 203), 24, 'cabinkm', 'КАБИНА', 'КМ', 0, 15, 1, 5); s.back(); [s.button(*q(146 + i * 20, 200), 15, 11, t, 3, '#26292a', 2) for i, t in enumerate(('ЗАП', 'ОБЗ', 'ОТКЛ'))]; s.round_button(*q(278, 215), 6, None, 5, '#b3231c'); s.text(*q(278, 228), 'ЗВУК', 2.1)
    for i, n in enumerate(('ОСВ', 'КРАСН', 'БЕЛ')): s.knob(*q(-292 + i * 26, 254 - 12), 5, 40 * i, 'bar') if 0 else None
    # the middle below: hydraulics and trim switches over the stick
    for i, n in enumerate(('ТРИМ', 'ВОЗДУХ', 'АРК', 'МРК', 'СБРОС')): s.text(*q(-64 + i * 32, 258), n, 2.1); s.toggle(*q(-64 + i * 32, 272), (1, -1, 1, 1, -1)[i], 1)
    s.round_button(*q(-40, 300), 5, None, 3, '#c9ccc8'); s.round_button(*q(40, 300), 5, None, 3, '#c9a227'); s.text(*q(0, 300), 'БАЛАНСИРОВКА', 2.3)
    ru_slopes(GP, SB); ru_consoles(SB, GP)
