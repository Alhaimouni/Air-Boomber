# Cockpit of the Su-57, after published pictures and descriptions of the Su-57 and Su-35S: two 15 inch displays side by side, a wide head-up display, a third display low on the right.
from ru import *
GP, SB, BK = '#4b5458', '#3c4447', '#16181a'
LINE = [(.0, -.202), (.12, -.202), (.24, -.206), (.290, -.224), (.322, -.268), (.345, -.35), (.356, -.42), (.354, -.462), (.344, -.486)]
def build():
    parts.low(-.545, -.640); f = Front(-.222, -.732, .24); stick('ru', at=(0, -1.01, -.35), gy=.46); throttle('twin'); hood(LINE, z=-.660, rake=.14, back=-1.18, band=.008, col='#202325', drop=.05); hud(w=.118, H=.29, a=.46, y=-.204, z=-.680, arch=.012, square=True, post_h=.262, tr=.0026); shell(LINE, '#43494d', '#434c50', '#6f7c82', mir=False)
    add(box(.60, .30, .05, 4e-3), f.at(0, 165, -34), f.R, col='#101112', rough=.85)
    for sd, n in ((-1, 'ru57l'), (1, 'ru57r')): s = f.panel(-312 if sd < 0 else 4, 42, 308, 242, 2, bg=BK); s.base(4, rc=5); mfd(s, 154, 121, 268, 202, n, b=19, n=8, sides='tb', key='#6d787c', col=BK, ks=8, rc=6)
    s = f.panel(-312, 4, 624, 36, 0, bg=GP).base(3); [s.screw(x, y) for x in (6, 210, 414, 618) for y in (6, 30)]; lit(s, 62, 20, 40, 18, 'ПОЖАР', 'fire', 'r'); lit(s, 108, 20, 40, 18, 'СМОТРИ\nЭКРАН', 'master', 'y'); lit(s, 516, 20, 40, 18, 'РАКЕТА', 'msl', 'r'); lit(s, 562, 20, 40, 18, 'ШАССИ', 'cfg', 'r'); num(s, 170, 18, 56, 14, 'hhmm', 4, 'g'); num(s, 454, 18, 56, 14, 'dmekm', 3, 'g', 1)
    s = Panel((-.105, -.222, -.668), X, unit(V(0, -1, .3)), 210, 34, bg=BK).base(8, rc=4); [s.button(16 + i * 16.2, 17, 13, 12, t, 3, '#59646a', 2.4) for i, t in enumerate(('НАВ', 'ВВ', 'ВП', '1', '2', '3', '4', '5', '6', '7', '8', '9'))]
    # the strip under the displays: standby instrument in the middle
    s = f.panel(-112, 290, 224, 60, 0, bg=GP).base(4); mfd(s, 112, 30, 50, 46, 'sfd', b=6, n=3, sides='b', key='#6d787c', col=BK, ks=4, d=4, rc=3); [s.toggle(20 + i * 18, 32, (1, -1, 1)[i], 1) for i in range(3)]; s.text(38, 12, 'ТОПЛ  ГИДРО  ЭЛ', 2.2); clock(s, 190, 30, 21)
    def right(s): s.plate(3, 3, 192, 172, 2, BK, rc=4, screws=4, inset=5); mfd(s, 99, 88, 148, 116, 'ru57s', b=18, n=5, key='#6d787c', col=BK, ks=8)
    ru_slopes(GP, SB, right=right); ru_consoles(SB, '#2b3134')
