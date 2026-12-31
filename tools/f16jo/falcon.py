"""The tail of the 1st Fighter Squadron's display aircraft, redrawn by hand after photographs: grey facets, the seven-pointed star, a falcon stooping."""
import math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
S = 3 # pixels for one unit of the drawing (1024 x 560 units: the fin seen from the left)
def smooth(p, closed=True, n=8):
    p = [np.array(q, float) for q in p]; N = len(p); out = []
    for i in range(N if closed else N-1):
        a, b, c, d = (p[(i+k) % N] if closed else p[min(max(i+k, 0), N-1)] for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, n, endpoint=False): out.append(tuple(.5*((2*b) + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3)))
    if not closed: out.append(tuple(p[-1]))
    return out
def B(*q): return [(475.4 + x*.4464, 27.4 + y*.4464) for x, y in q] # points read off a closer look at the bird
BLACK, WHITE = (19, 19, 22), (240, 241, 242)
def draw():
    W, H = 1024*S, 560*S; im = Image.new('RGB', (W, H), (64, 66, 75)); d = ImageDraw.Draw(im); sc = lambda p: [(x*S, y*S) for x, y in p]; rnd = np.random.default_rng(4)
    poly = lambda p, c, D=None: (D or d).polygon(sc(p), fill=c)
    def dab(D, x, y, a, l, w, c): # a feather: a drop, round at its lower end
        t = np.linspace(0, 2*math.pi, 18, endpoint=False); px = -np.cos(t)*l/2; py = np.sin(t)*w/2*(1-.55*np.clip(np.cos(t), -1, 1)*1.0)**.8; ca, sa = math.cos(a), math.sin(a); D.polygon(sc([(x - q*ca - r*sa, y - q*sa + r*ca) for q, r in zip(px, py)]), fill=c)
    # facets of the paint
    poly([(395, 262), (600, 262), (612, 330), (425, 462), (100, 500), (150, 430)], (78, 80, 90)); poly([(425, 462), (610, 362), (720, 330), (690, 520), (400, 520)], (103, 106, 117))
    poly([(430, 268), (512, 243), (640, 232), (760, 118), (838, 62), (960, 62), (900, 180), (650, 330), (530, 272)], (172, 175, 184)); poly([(527, 391), (606, 328), (640, 330), (612, 366)], (172, 175, 184))
    # the star of the flag
    tips = [(316, 316), (384, 343), (434, 387), (415, 426), (318, 427), (237, 381), (262, 349)]; c = np.array([338, 379]); st = []
    for i in range(7): a, b = np.array(tips[i]), np.array(tips[(i+1) % 7]); st += [tuple(a), tuple(c + ((a+b)/2-c)*(.62 if i != 3 else .72))]
    poly(st, (182, 185, 193))
    # far wing
    poly(B((345, 98), (298, 128), (240, 180), (224, 214), (240, 255), (268, 300), (285, 350), (292, 412), (420, 440), (486, 392), (468, 372), (474, 350), (455, 340), (464, 312), (440, 303), (443, 278), (424, 275), (432, 238), (404, 236), (412, 196), (378, 226), (390, 158), (374, 146), (346, 216), (355, 120)), BLACK)
    # body and near wing: a black shape first, the white one just inside it
    out = smooth(B((66, 520), (72, 470), (100, 420), (150, 393), (210, 393), (290, 402), (350, 425), (405, 438), (468, 412), (530, 360), (565, 300), (600, 262), (680, 212), (760, 170), (830, 158), (925, 170), (905, 215), (850, 310), (790, 410), (720, 530), (660, 640), (590, 740)), False, 6) + [(713, 420), (690, 452), (662, 470), (640, 470)] + smooth([(640, 470), (618, 448), (611, 428), (625, 398), (634, 362), (628, 338), (606, 330), (588, 312), (572, 292), (561, 277), (550, 268)], False, 6)
    poly(out, BLACK); m = Image.new('L', im.size); ImageDraw.Draw(m).polygon(sc(out), fill=255); m2 = m.filter(ImageFilter.MinFilter(9)); im.paste(WHITE, mask=m2); d = ImageDraw.Draw(im)
    # leading edge of the near wing: a black line inside the white rim
    d.line(sc(smooth(B((300, 412), (355, 440), (410, 450), (470, 427), (540, 375), (575, 315), (610, 275), (690, 225), (765, 188), (830, 172)), False)), fill=BLACK, width=int(2.4*S))
    # near wing: black ground, feathers in rows that hang from the leading edge and grow towards the tip
    wing = B((400, 505), (440, 480), (500, 455), (560, 415), (600, 360), (640, 300), (700, 245), (770, 215), (815, 190), (850, 180), (925, 170), (880, 262), (790, 410), (700, 575), (600, 748), (548, 752), (520, 690), (490, 620), (450, 560), (410, 530))
    L = Image.new('RGBA', im.size); D = ImageDraw.Draw(L); D.polygon(sc(wing), fill=BLACK+(255,)); lead = np.array(smooth(B((408, 505), (450, 478), (505, 452), (565, 410), (605, 350), (650, 292), (715, 240), (800, 200), (850, 185)), False, 10))
    for k in range(13):
        n = 24; 
        for i in range(n):
            t = (i + .5*(k % 2))/n; q = lead[min(len(lead)-1, int(t*(len(lead)-1)))]; hang = np.array([.30 + .10*t, .95]); hang /= np.linalg.norm(hang); step = 5.6 + 1.0*k; off = 5 + k*(6.0 + .45*k); p = q + hang*off; l = 7.5 + 1.15*k; w = 6.4 + .22*k
            dab(D, p[0], p[1], math.atan2(hang[1], hang[0]), l*1.15, w, WHITE+(255,))
            if k > 4: D.line(sc([(p[0], p[1]), tuple(p + hang*l*.55)]), fill=BLACK+(255,), width=S//2+1)
    wm = Image.new('L', im.size); ImageDraw.Draw(wm).polygon(sc(wing), fill=255); wm = Image.fromarray(np.minimum(np.array(wm), np.array(m2))); im.paste(L.convert('RGB'), mask=wm); d = ImageDraw.Draw(im)
    # small speckles where the wing meets the back
    for _ in range(170):
        t = rnd.random(); q = lead[int(t*(len(lead)-1)*.72)]; p = q + np.array([rnd.normal(0, 2), -1 - rnd.random()*11]); 
        if m2.getpixel((min(W-1, int(p[0]*S)), min(H-1, int(p[1]*S)))): d.ellipse((p[0]*S-S*.7, p[1]*S-S*1.1, p[0]*S+S*.7, p[1]*S+S*1.1), fill=BLACK)
    # breast: dots; flank: scallops
    fl = Image.new('L', im.size); ImageDraw.Draw(fl).polygon(sc(B((390, 500), (440, 570), (490, 640), (520, 700), (560, 770)) + [(735, 400), (690, 452), (662, 470), (640, 468), (616, 440), (628, 398), (640, 340), (632, 300)]), fill=255); fl = np.minimum(np.array(fl), np.array(m2))
    L = Image.new('RGB', im.size, WHITE); D = ImageDraw.Draw(L)
    for r in range(24):
        for i in range(22): x = 610 + i*7.6 + (r % 2)*3.8 - r*.4; y = 262 + r*8.6; D.arc(sc([(x-4.4, y-6), (x+4.4, y+3.2)])[0] + sc([(x-4.4, y-6), (x+4.4, y+3.2)])[1], 10, 150, fill=(60, 60, 66), width=int(.8*S)+1)
    im.paste(L, mask=Image.fromarray(fl)); d = ImageDraw.Draw(im)
    for r in range(10):
        for i in range(11):
            x, y = 575 + i*6.6 + (r % 2)*3.3 + r*1.6, 250 + r*8.4; px = (int(x*S), int(y*S))
            if x < 645 and m2.getpixel(px) and not fl[px[1], px[0]]: d.ellipse((x*S-S*.8, y*S-S*(.7+.09*r), x*S+S*.8, y*S+S*(.7+.09*r)), fill=BLACK)
    # head: black hood and moustache, white cheek, ringed eye, hooked beak
    poly(smooth(B((84, 512), (78, 478), (98, 438), (140, 410), (200, 407), (290, 420), (350, 448), (395, 462), (320, 470), (270, 476), (240, 516), (226, 470), (196, 446), (160, 444), (146, 462), (165, 500), (188, 530), (204, 566), (178, 550), (152, 536), (118, 536)), True, 5), BLACK)
    x, y = B((109, 494))[0]; e = lambda r, c, dx=0, dy=0: d.ellipse(((x+dx-r)*S, (y+dy-r)*S, (x+dx+r)*S, (y+dy+r)*S), fill=c); e(10.6, WHITE); e(8.2, BLACK); e(6.6, (214, 215, 210)); e(4.7, BLACK); e(1.4, WHITE, -1.4, -1.8)
    d.line(sc(B((82, 476), (104, 468), (130, 480))), fill=BLACK, width=int(2.6*S))
    poly(smooth(B((72, 524), (95, 517), (122, 528), (150, 540), (126, 546), (100, 552), (90, 566), (78, 566), (68, 548)), True, 5), WHITE); poly(smooth(B((70, 552), (80, 566), (97, 556), (104, 566), (98, 594), (86, 582), (74, 568)), True, 5), BLACK); d.line(sc(B((92, 544), (118, 541), (146, 541))), fill=BLACK, width=S)
    # thigh and foot
    poly(smooth([(606, 330), (638, 332), (637, 372), (630, 408), (612, 432), (598, 428), (596, 410), (607, 380)]), BLACK)
    for i in range(7): t = i/6; dab(d, 624 - 12*t, 346 + 66*t, .35, 15, 4.4, WHITE)
    toes = [[(612, 426), (580, 414), (552, 410), (536, 412)], [(610, 432), (580, 432), (556, 438), (547, 444)], [(612, 436), (592, 446), (576, 456), (572, 460)], [(616, 438), (606, 452), (600, 460), (602, 466)]]; claw = [[(538, 412), (528, 412), (523, 422)], [(549, 442), (541, 446), (541, 456)], [(574, 457), (566, 463), (568, 472)], [(601, 463), (601, 471), (607, 478)]]
    for t in toes: d.line(sc(smooth(t, False)), fill=BLACK, width=11*S, joint='curve')
    for t in claw: d.line(sc(smooth(t, False)), fill=BLACK, width=int(5.5*S), joint='curve')
    for t in toes:
        d.line(sc(smooth(t, False)), fill=WHITE, width=7*S, joint='curve'); q = smooth(t, False)
        for p in q[6::5]: d.arc((p[0]*S-3*S, p[1]*S-3*S, p[0]*S+3*S, p[1]*S+3*S), 200, 330, fill=(90, 90, 96), width=S//2+1)
    return im
if __name__ == '__main__': import sys; draw().resize((1024, 560), Image.LANCZOS).save(sys.argv[1])
