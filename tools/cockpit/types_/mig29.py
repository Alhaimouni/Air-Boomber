# Cockpit of the MiG-29, after photographs of Polish MiG-29s on Wikimedia Commons (Polski mig 29 kokpit; MiG-29 cockpit 1 to 4).
from ru import *
GP, SB, BK = '#8b9a9f', '#6f7e83', '#181a1b'
LINE = [(.100, -.226), (.20, -.230), (.265, -.244), (.310, -.280), (.336, -.335), (.350, -.400), (.352, -.445), (.344, -.470)]
def build():
    parts.low(-.552, -.640); f = Front(-.244, -.738, .22); stick('ru', at=(0, -1.01, -.35), gy=.46); throttle('twin'); hood(LINE, z=-.690, rake=.14, back=-1.17, band=.006, col='#242627', drop=.05, rough=.9); sight(f, .090); shell(LINE, '#7c8b90', '#73828a', '#8b999d', rail='#747f83')
    add(box(.48, .22, .05, 4e-3), f.at(0, 125, -34), f.R, col='#454f53', rough=.85); add(box(.60, .16, .05, 4e-3), f.at(0, 190, -34), f.R, col='#454f53', rough=.85)
    s = f.cut([(-98, 0), (-200, 4), (-266, 26), (-306, 70), (-324, 150), (-326, 290), (-112, 290), (-100, 330), (100, 330), (112, 290), (326, 290), (324, 150), (306, 70), (266, 26), (200, 4), (98, 0)], bg=GP); q = lambda x, y: (x + 326, y)
    [s.screw(*q(x, y), 2.4) for x, y in ((-304, 110), (-312, 278), (-118, 278), (-92, 318), (92, 318), (118, 278), (312, 278), (304, 110), (-206, 60), (-206, 200), (118, 60), (176, 130))]; [s.line([q(x, 56), q(x, 286)], .6, (88, 100, 106)) for x in (-122, 118)]
    # the weapon and radio box at the top left
    b = f.panel(-268, 20, 96, 58, 16, bg=BK); b.base(16, rc=4); b.p.rect(6, 6, 40, 11, '#050505', EDGE); b.screen(7, 7, 38, 9, 'N:hhmm:4:r:0', .4, False); b.text(66, 8, 'СВЯЗЬ', 2.4); [b.knob(64 + i * 18, 18, 5, 30 * i, 'bar') for i in range(2)]; [b.toggle(14 + i * 15, 42, (1, -1, 1)[i], 1) for i in range(3)]; b.knob(64, 42, 6.5, -40, 'bar'); b.knob(84, 42, 6.5, 50, 'bar'); b.text(74, 54, 'РЕЖИМ      ЗОНА', 2.1)
    alfa(s, *q(-150, 50), 23); s.put(lathe(((.009, 0), (.009, .006), (.006, .010)), 20), *q(-116, 24), col='#a3201a', rough=.25)
    ralt_m(s, *q(-262, 128), 27); speed(s, *q(-262, 192), 29); alt_m(s, *q(-194, 158), 29); s.plate(*q(-226, 204), 64, 50, 2.5, BK, rc=5, inset=4); x, y = q(-194, 226); s.p.poly([(x + a, y + b) for a, b in ((0, -14), (2, -5), (18, 7), (18, 10), (3, 8), (7, 15), (-7, 15), (-3, 8), (-18, 10), (-18, 7), (-2, -5))], '#8a9694'); [s.screen(x + a - 3, y + b - 3, 6, 6, 'L:|gear%d|dot' % i, .4, False) for i, (a, b) in enumerate(((0, -7), (-9, 9), (9, 9)))]; s.text(x, y + 21, 'ШАССИ  ЗАКРЫЛКИ', 2); s.back()
    ball(s, *q(-108, 116), 38, 'adi', wings='#e8a81c'); hsi(s, *q(-108, 208), 43); vario(s, *q(-34, 96), 27); rdial(s, *q(-34, 158), 25, 'mach', 'ЧИСЛО М', '', 0, 3, .1, .5, -150, 150, mm=.2); clock(s, *q(-34, 216), 24)
    rdial(s, *q(24, 92), 26, 'rpm0', 'ОБОРОТЫ', '%', 0, 110, 5, 20, red=(103, 110)); [rdial(s, *q(18 + i * 50, 150), 22, 'egt', 'X100 C', '', 200, 1000, 20, 200, -130, 110, 100, mm=.24, red=(900, 950)) for i in range(2)]
    bars(s, *q(16, 200), 46, 40, 'Hкаб  O2  P', [('cabin', 0, 30, '#c9a227'), ('oxyl', 0, 10, '#3d8fc4'), ('oxyl', 0, 12, '#3d8fc4')]); bars(s, *q(66, 200), 46, 40, 'ГИДРО  ГАЗ', [('hydA', 0, 4, '#2f8f45'), ('hydB', 0, 4, '#2f8f45'), ('oil', 0, 100, '#b3231c')])
    s.plate(*q(68, 64), 42, 64, 3, BK, rc=5, inset=4, screws=4); s.text(*q(89, 69), 'ТОПЛИВО', 2.3); tape(s, *q(76, 75), 26, 50, 'fuelton', 0, 5, .5, ''); s.back(); tape(s, *q(-4, 232), 32, 40, 'aoa', -10, 30, 10, 'КЛИН ВП'); s.plate(*q(36, 228), 60, 46, 2.5, BK, rc=4, inset=4); [s.toggle(*q(48 + i * 18, 252), (1, -1, 1)[i], 1) for i in range(3)]; s.text(*q(66, 236), 'ПОМПАЖ   КОНТР', 2.1); s.back()
    # right end: the display in its box, the threat warning with its ring of lights, the block of warnings
    b = f.panel(132, 6, 120, 96, 24, bg=BK); b.base(20, rc=4); mfd(b, 60, 48, 92, 70, 'rusit', b=12, n=5, sides='b', key='#4a4e50', col=BK, ks=6, rc=4); add(box(.114, .010, .050, 2e-3), f.at(192, 6, 46), f.R, '#101112', .9)
    s.plate(*q(126, 112), 78, 92, 3, BK, rc=7, inset=5, screws=4); s.screen(*q(131, 117), 68, 78, 'spo', .5); s.text(*q(165, 199), 'КОНТР  ДЕНЬ  НОЧЬ', 2.1); s.back()
    lamps(s, *q(214, 112), 78, 92, 3, ['ПОЖАР|fire|r', 'ПОЖАР П|off|r', 'СМОТРИ|master|r', 'ОСТАТОК|off|r', 'МАСЛО|engine|y', 'ГИДРО 1|hyd|r', 'ГИДРО 2|off|r', 'ГЕНЕР|elec|y', 'ШАССИ|cfg|r', 'ФОРС Л|ab|g', 'ФОРС П|ab|g', 'ЩИТОК|brk|y', 'ЗАКРЫЛ|flap|g', 'САУ|flcs|y', 'НОС КОЛ|nws|g', 'ПЕРЕГР|hot|r', 'СТАРТ|off|g', 'ИСПР|on|g'])
    sub(s, *q(126, 210), 186, 72, 'ПРИЦЕЛ', ['k:РЛС/ИЗЛ/ОТКЛ', 't:ТП', 't:ШЛЕМ', 'k:БАЗА', 'b:ЗАХВ', 'b:СБРОС', 't:РЭБ', 'l:ГОТОВ'], 4, BK)
    for i, n in enumerate(('АРК', 'РСБН', 'СВЕТ', 'ТРИМ')): s.text(*q(-60 + i * 40, 290), n, 2.3); s.toggle(*q(-60 + i * 40, 306), (1, -1, 1, 1)[i], 1.05)
    sub(s, *q(-318, 212), 88, 74, 'АСП', ['t:ГЛАВН', 't:ПУСК', 'b:ПМ', 'b:ВВ'], 2, BK)
    ru_slopes(GP, SB); ru_consoles(SB, GP)
