# What the Russian cockpits share: metric instruments with Cyrillic printing, the sight on the hood, the layout of the consoles.
import parts
from parts import *
ORG = '#d8641c'
def rdial(s, x, y, r, id, lab, sub, v0, v1, step, big, a0=-150, a1=150, div=1, **k): k.setdefault('mm', .17); dial(s, x, y, r, id, lab, sub, v0, v1, step, big, a0, a1, div, **k)
def speed(s, x, y, r, top=1600): rdial(s, x, y, r, 'kmh', 'КМ/Ч', 'X100', 0, top, 50, 200, -160, 160, 100, mm=.15)
def alt_m(s, x, y, r): # hundreds of metres by the needle, kilometres in the window
    def f(p, x, y, r): p.scale(x, y, r * .97, [(i * 7.2, i % 5 == 0) for i in range(50)], r * .14, r * .08, .28); p.nums(x, y, r * .70, [(i * 36, str(i)) for i in range(10)], r * .2); p.text(x, y - r * .32, 'ВЫСОТА', r * .11); p.text(x, y + r * .42, 'М X100', r * .1)
    s.gauge(x, y, r, f, [dict(id='mV', r=r * .86, w=r * .07)], 2, 3.2); q = r / 30; s.screen(x - 13 * q, y + 3.4 * q, 26 * q, 6.6 * q, 'drumm', .4, False)
def ralt_m(s, x, y, r):
    M = [[0, 50, 100, 200, 300, 400, 600, 800, 1000, 1500], [-150, -95, -50, 0, 30, 52, 84, 108, 127, 155]]; an = lambda v: float(np.interp(v, *M))
    def f(p, x, y, r): p.scale(x, y, r * .97, [(an(v), True) for v in M[0]] + [(an(v), False) for v in list(range(10, 100, 10)) + [125, 150, 175, 250, 350, 500, 700, 900]], r * .15, r * .09, .28); p.nums(x, y, r * .64, [(an(v), str(v)) for v in (0, 50, 100, 200, 400, 600, 1000, 1500)], r * .14); p.text(x, y + r * .34, 'РВ  М', r * .13)
    s.gauge(x, y, r, f, [dict(id='raltm', map=M)], 1.8, 3)
def vario(s, x, y, r):
    M = [[-200, -100, -50, -30, -10, 0, 10, 30, 50, 100, 200], [102, 130, 165, 195, 240, 270, 300, 345, 375, 410, 438]]; an = lambda v: float(np.interp(v, *M))
    def f(p, x, y, r): p.scale(x, y, r * .97, [(an(v), True) for v in M[0]] + [(an(v), False) for v in (-150, -75, -40, -20, -5, 5, 20, 40, 75, 150)], r * .15, r * .09, .28); p.nums(x, y, r * .66, [(an(v), str(abs(v))) for v in M[0]], r * .14); p.text(x + r * .2, y, 'М/С', r * .14)
    s.gauge(x, y, r, f, [dict(id='vvim', map=M)], 1.8, 3)
def alfa(s, x, y, r): # angle of attack on the left, load on the right
    def f(p, x, y, r):
        p.arc(x, y, r * .95, 302, 330, r * .08, '#c0281e'); p.scale(x, y, r * .97, [(200 + v * 4.3, v % 10 == 0) for v in range(0, 31, 2)] + [(120 - v * 9, v % 2 == 0) for v in range(-2, 10)], r * .15, r * .09, .28); p.nums(x, y, r * .66, [(200 + v * 4.3, str(v)) for v in (0, 10, 20, 30)] + [(120 - v * 9, str(v)) for v in (-2, 0, 2, 4, 6, 8)], r * .16); p.text(x - r * .2, y + r * .36, 'α', r * .28); p.text(x + r * .25, y + r * .36, 'ny', r * .2)
    s.gauge(x, y, r, f, [dict(id='aoa', r=r * .8, map=[[0, 30], [200, 329]]), dict(id='g', r=r * .8, up=1, col='#e8a81c', map=[[-2, 9], [138, 39]])], 1.8, 3)
def bars(s, x, y, w, h, lab, keys, bg='#111212'): # a little window with moving white bars
    s.plate(x - w / 2, y - h / 2, w, h, 2.5, bg, rc=4, inset=3, screws=4); s.text(x, y - h / 2 + 3, lab, 2.1); n = len(keys); cw = (w - 8) / n
    for i, (k, a, b, c) in enumerate(keys): q = x - w / 2 + 4 + cw * i; s.p.rect(q + 1, y - h / 2 + 7, cw - 2, h - 12, '#050505', EDGE); s.p.rect(q + 2, y - h / 2 + 8, cw * .25, h - 14, c); s.screen(q + cw * .5, y - h / 2 + 8, cw * .22, h - 14, 'B:%s:%g:%g' % (k, a, b), .3, False); [s.line([(q + cw * .3, y - h / 2 + 8 + (h - 14) * j / 5), (q + cw * .45, y - h / 2 + 8 + (h - 14) * j / 5)], .3) for j in range(6)]
    s.back()
def lamps(s, x, y, w, h, cols, items): # red and yellow lights in a block
    r = math.ceil(len(items) / cols); cw, ch = w / cols, h / r; s.p.rect(x - 1, y - 1, w + 2, h + 2, '#0c0d0d')
    for i, it in enumerate(items): t, k, c = it.split('|'); lit(s, x + cw * (i % cols + .5), y + ch * (i // cols + .5), cw - 1.5, ch - 1.5, t, k or 'off', c)
def sight(f, wide=.096, H=.29, y=-.226, z=-.690, ctl='#1a1b1c', box_=True): # the head-up display: flat glass in a tall frame over a big lens, the padded roll and the control box ahead of it
    hud(w=wide, H=H, a=.42, y=y, z=z, arch=.004, square=True, post_h=H - .02, tr=.003, col='#191a1b'); R0 = eul(y=90)
    add(lathe(((0, 0), (.021, 0), (.023, .004), (.023, wide * 1.75 - .004), (.021, wide * 1.75), (0, wide * 1.75)), 26), (-wide * .875, y - .006, z + .020), R0, '#2b2c2a', .75, big=True)
    if box_: both(box(.050, .060, .090, 4e-3), (wide + .030, y - .002, z - .004), col='#17181a', rough=.5, big=True); both(box(.030, .034, .003, 1e-3), (wide + .030, y, z + .043), col='#060707', rough=.15); both(tube([(wide + .015, y + .03, z - .01), (wide + .018, y + .055, z - .03), (wide + .006, y + .085, z - .035)], .004, 8), (0, 0, 0), col='#0e0f0f', rough=.8)
    s = Panel((-wide * .78, y - .026, z + .030), X, unit(V(0, -1, .12)), wide * 1560, 31, bg=ctl); s.base(12, rc=4); s.text(wide * 300, 7, 'ЯРК', 2.6); s.knob(wide * 300, 19, 7, 40, 'round'); s.text(wide * 780, 7, 'ТЕСТ', 2.6); s.round_button(wide * 780, 17, 4, None, 3, '#c9ccc8'); s.text(wide * 1240, 7, 'СЕТКА', 2.6); s.knob(wide * 1240, 19, 7, -50, 'bar'); s.text(wide * 780, 27, 'НОЧЬ  ДЕНЬ', 2.1)
def ru_consoles(bg, sb, blk='#1b1d1e', side=False, slots=1):
    T = WHITE; lo = [('ЗАПУСК', 80, ['g:ЛЕВ', 'g:ПРАВ', 't:АПУ//ОТКЛ', 'l:РАБОТА'], 4), ('АВАР СЛИВ', 70, ['g:ШАССИ', 'g:ТОПЛ', 'r:КОНТР'], 3), ('СВЯЗЬ', 90, ['o:ГРОМК', 'k:УКВ/1/2', 't:АРК', 'o:ВЫЗОВ'], 4)]
    li = [('САУ', 100, ['b:СТАБ', 'b:ВЫС', 'b:ВОЗВР', 'b:СБРОС', 'b:ГОРИЗ', 'b:УВОД'], 3, blk), ('СДУ', 76, ['t:ТАНГАЖ', 't:КРЕН', 'g:ЖЕСТ/СВЯЗЬ'], 3), ('ТОПЛИВО', 96, ['t:НАСОС 1', 't:НАСОС 2', 'k:РАСХОД', 't:КРАН Л', 't:КРАН П', 'l:ОСТ'], 3), ('ОБОГРЕВ', 80, ['t:ПВД', 't:СТЕКЛО', 't:ЗАБРАЛО']), ('СВЕТ', 110, ['o:ПРИБ', 'o:ПУЛЬТ', 'o:ЗАЛИВ', 't:АНО', 't:ФАРЫ', 't:МАЯК'], 3)]
    ri = [('НАВИГАЦИЯ', 130, ['b:1', 'b:2', 'b:3', 'b:4', 'b:5', 'b:6', 'b:7', 'b:8', 'b:9', 'b:0', 'b:ППМ', 'b:АЭР'], 4, blk), ('РЕЖИМ', 92, ['b:КУРС', 'b:ВОЗВ', 'b:ПОСАД', 'b:МАРШ', 'b:КОРР', 'b:ОБН'], 3, blk), ('ОТВЕТЧИК', 80, ['k:КОД/1/12', 'r:ОПОЗН', 't:АВАР']), ('РСБН', 76, ['k:КАНАЛ', 'k:АЗИМ', 'n:dme:3:g']), ('РАДИО', 110, ['k:КАНАЛ', 'o:ГРОМ', 'b:ПШ', 't:КОМП', 'n:hhmm:4:r:МГЦ'])]
    ro = [('ЭЛЕКТРО', 120, ['T:ГЕН Л', 'T:ГЕН П', 'T:АККУМ', 'T:ПРЕОБР', 't:БОРТ', 'r:КОНТР'], 3), ('КИСЛОРОД', 90, ['t:100%/СМЕСЬ', 'g:АВАР', 'l:ПОТОК', 'n:oxy:3:w:КГС']), ('КОНДИЦ', 84, ['k:ТЕМП/ХОЛ/ТЕПЛ', 't:КАБИНА', 't:ОБДУВ']), ('РЭБ', 90, ['k:ПРОГР', 'b:ПУСК', 'n:flr:2:g:ЛТЦ', 't:АВТ']), ('ФОНАРЬ', 76, ['t:ФОНАРЬ/ОТКР/ЗАКР', 'l:ЗАМОК', 'g:СБРОС'])]
    if side: ri, ro = ri[:1], ri[1:] + ro[:3]
    return consoles(lo, li, ro, ri, side=side, bg=bg, sub_bg=sb, qb=blk, slots=slots, name='РУД', marks=((150, 'ФОРСАЖ'), (190, 'МАКС'), (327, 'МГ'), (341, 'СТОП')), cap=blk)
def ru_slopes(bg, sb, blk='#1b1d1e', right=None):
    s = slope(-1, bg); s.plate(3, 3, 192, 172, 2, sb, rc=3, screws=6, inset=5); s.text(120, 10, 'ШАССИ', 2.8); gears(s, 110, 26, 14); gear_lever(s, 166, 40, 110, 'knob'); s.text(182, 40, 'УБР', 2.4); s.text(182, 110, 'ВЫП', 2.4); s.p.hatch(66, 52, 34, 26); s.knob(83, 65, 7, 0, col='#b3231c', h=14, mark=False); s.text(83, 82, 'АВАР ВЫПУСК', 2)
    sub(s, 8, 12, 50, 72, '', ['b:ВЗЛЕТ', 'b:ПОС', 'b:УБР', 'L:ЗАКРЫЛ|flap|g'], 2, blk, 0); sub(s, 8, 88, 130, 84, 'ОРУЖИЕ', ['k:РЕЖИМ/ВОЗД/ЗЕМЛЯ', 't:ГЛАВН', 't:СЕРИЯ', 'g:АВАР/ПУСК', 'k:ПОДВ', 'L:ТОРМ\nЩИТОК|brk|y', 'n:wpn:2:g', 't:АСП'], 4, blk, 2)
    s = slope(1, bg)
    if right: right(s)
    else: s.plate(3, 3, 192, 172, 2, sb, rc=3, screws=4, inset=5); s.text(99, 10, 'СИГНАЛИЗАЦИЯ', 2.4); caution(s, 12, 16, 174, 110, 4, CAUT); sub(s, 8, 130, 182, 42, '', ['r:КОНТР', 'o:ЯРК', 't:ДЕНЬ', 'r:СБРОС', 't:РЕЗЕРВ'], 5, sb, 0)
    return s
CAUT = ['ГЕНЕР Л|elec', 'ГЕНЕР П|', 'МАСЛО Л|hurt', 'МАСЛО П|', 'ОБОРОТЫ Л|engine', 'ОБОРОТЫ П|', 'ГИДРО 1|hyd', 'ГИДРО 2|', 'ФОНАРЬ|', 'ТОПЛИВО|', 'ШАССИ|cfg', 'ТОРМОЗА|brake', 'СДУ|flcs', 'САУ|', 'ПЕРЕГРЕВ|hot', 'ОБЛЕДЕН|']
def shell(line, col, inner, arch='#7c9a9e', post_=False, mir=True, tun=None, rail='#2a3032', seat_='k36'):
    seat(seat_); tub(line=line, col=col, rail=rail, inner=inner, floor='#2c3637', tunnel=tun or inner, placard=(('СБРОС\nФОНАРЯ', '#b3261e'), ('КИСЛОРОД\nОТКР ДО ЗАПУСКА', '#141516')))
    bow(-.70, .46, .57, col=arch, deep=.055, thick=.075)
    if mir: [mirror(x, y, -.67, a, .10, .042) for x, y, a in ((-.235, .125, 27), (0, .165, 0), (.235, .125, -27))]
    CFG['glass'] = dict(s=[.475, .64, 1.7], p=[0, -.355, -.3])
def duct(pts, r=.012): ribbed(pts, r, '#3c3f3a', '#33362f')
