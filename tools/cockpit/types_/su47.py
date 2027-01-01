# Cockpit of the Su-47. Hardly any pictures of it are public: this follows its time and family (the MiG-29M panel on Wikimedia Commons, the Su-27M and Su-37): two displays, instruments between them, a stick at the side.
from ru import *
GP, SB, BK = '#7f9094', '#66767b', '#16181a'
LINE = [(.100, -.220), (.20, -.222), (.268, -.236), (.312, -.276), (.338, -.335), (.352, -.400), (.354, -.445), (.345, -.470)]
def build():
    parts.low(-.548, -.640); f = Front(-.238, -.736, .22); stick('side'); throttle('twin'); hood(LINE, z=-.685, rake=.14, back=-1.17, band=.006, col='#2b2e30', drop=.05); sight(f, .094, y=-.220, box_=False); shell(LINE, '#6e7f84', '#66777c', '#8fa0a5')
    add(box(.50, .26, .05, 4e-3), f.at(0, 140, -34), f.R, col='#3c464a', rough=.85); add(box(.60, .16, .05, 4e-3), f.at(0, 200, -34), f.R, col='#3c464a', rough=.85)
    s = f.cut([(-98, 0), (-200, 2), (-268, 20), (-306, 62), (-324, 140), (-326, 284), (-100, 284), (-86, 330), (86, 330), (100, 284), (326, 284), (324, 140), (306, 62), (268, 20), (200, 2), (98, 0)], bg=GP); q = lambda x, y: (x + 326, y)
    [s.screw(*q(x, y), 2.4) for x, y in ((-312, 150), (-314, 274), (-94, 274), (94, 274), (314, 274), (312, 150), (-78, 318), (78, 318), (-94, 60), (94, 60))]
    mfd(s, *q(-190, 146), 158, 158, 'ru47l', b=20, key='#c3c9c8', col=BK, ks=9); mfd(s, *q(190, 146), 158, 158, 'ru47r', b=20, key='#c3c9c8', col=BK, ks=9); sub(s, *q(-280, 248), 180, 32, '', ['t:ГЛАВН', 'k:РЕЖИМ', 't:СЕРИЯ', 'g:АВАР', 'r:КОНТР', 't:АСП'], 6, BK, 0); sub(s, *q(100, 248), 180, 32, '', ['t:РЭБ', 'k:ПРОГР', 'b:ЛТЦ', 'n:flr:2:g', 't:ТП', 'l:ИСПР'], 6, BK, 0)
    ball(s, *q(0, 94), 32, 'adi', wings=ORG); hsi(s, *q(0, 167), 35); speed(s, *q(-60, 72), 21); alt_m(s, *q(-60, 122), 21); vario(s, *q(-60, 172), 21); rdial(s, *q(60, 72), 21, 'rpm0', 'N', '%', 0, 110, 5, 20); tape(s, *q(48, 102), 24, 66, 'fuelton', 0, 9, 1, 'ТОПЛИВО'); rdial(s, *q(60, 196), 21, 'egt', 'T', 'X100 C', 200, 1000, 50, 200, -140, 140, 100); alfa(s, *q(0, 234), 24); clock(s, *q(-60, 228), 21); rdial(s, *q(60, 246), 21, 'cabinkm', 'КАБИНА', 'КМ', 0, 15, 1, 5)
    for i, n in enumerate(('ТРИМ', 'АРК', 'СБРОС', 'СВЕТ')): s.text(*q(-54 + i * 36, 288), n, 2.3); s.toggle(*q(-54 + i * 36, 304), (1, -1, 1, 1)[i], 1.05)
    ru_slopes(GP, SB); ru_consoles(SB, GP, side=True)
