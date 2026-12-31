"""The shape of the Jordanian F-16AM as numbers: cross-sections, outlines and hinge lines.
Frame of the game: +x right, +y up, +z aft, metres; the engine axis is y = 0. Only the right half is described, the left is its mirror."""
import numpy as np

def pchip(xs, ys):
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); h = np.diff(xs); d = np.diff(ys) / h; m = np.zeros(len(xs)); m[0] = d[0]; m[-1] = d[-1]
    for i in range(1, len(xs) - 1):
        if d[i-1] * d[i] > 0: w1 = 2*h[i] + h[i-1]; w2 = h[i] + 2*h[i-1]; m[i] = (w1 + w2) / (w1 / d[i-1] + w2 / d[i])
    def f(x):
        x = np.clip(x, xs[0], xs[-1]); i = np.clip(np.searchsorted(xs, x, side='right') - 1, 0, len(h) - 1); t = (x - xs[i]) / h[i]
        return (1+2*t)*(1-t)**2*ys[i] + t*(1-t)**2*h[i]*m[i] + t*t*(3-2*t)*ys[i+1] + t*t*(t-1)*h[i]*m[i+1]
    return f
def table(rows): a = np.array(rows, float); return [pchip(a[:, 0], a[:, k]) for k in range(1, a.shape[1])]
def smax(a, b, k): h = np.clip(0.5 + 0.5*(a-b)/k, 0, 1); return b + (a-b)*h + k*h*(1-h)

# upper body: z, half width, top, bottom, waterline, roundness above, below
BODY = table([
 [-7.02, .012, -.088, -.112, -.10, 2, 2], [-6.95, .045, -.05, -.148, -.098, 2, 2], [-6.75, .105, .022, -.192, -.082, 2, 2], [-6.35, .205, .145, -.238, -.045, 2, 2], [-5.85, .305, .272, -.268, .005, 2, 2.05],
 [-5.40, .378, .366, -.282, .045, 2.05, 2.1], [-5.07, .42, .43, -.29, .075, 2.1, 2.15], [-4.70, .465, .52, -.31, .12, 2.15, 2.2], [-4.41, .50, .60, -.335, .165, 2.4, 2.25], [-4.0, .53, .685, -.38, .19, 2.9, 2.3],
 [-3.2, .56, .735, -.45, .18, 3.0, 2.4], [-2.19, .60, .80, -.50, .16, 2.8, 2.5], [-1.3, .66, .88, -.52, .13, 2.35, 2.5], [-.4, .72, .83, -.52, .11, 2.2, 2.5], [.6, .765, .745, -.52, .10, 2.15, 2.5],
 [1.6, .785, .695, -.53, .10, 2.12, 2.4], [2.8, .78, .675, -.56, .08, 2.1, 2.3], [4.0, .735, .66, -.595, .05, 2.05, 2.15], [5.0, .672, .635, -.61, .02, 2, 2], [5.6, .625, .612, -.61, 0, 2, 2], [5.92, .60, .60, -.60, 0, 2, 2]])
# the flat part round it: strake, wing root, shelf in front of the speed brakes. z, how far out, half thickness of its edge, height
# LEX: ogival outline from beside the windshield to the wing
SLAB = table([[-4.45, .30, .002, .17], [-4.15, .53, .002, .185], [-3.8, .64, .004, .19], [-3.2, .795, .007, .175], [-2.4, .955, .010, .15], [-1.6, 1.07, .012, .125], [-.95, 1.145, .014, .10], [-.6, 1.16, .042, .10], [0.1, 1.16, .072, .10], [1.0, 1.16, .082, .10], [2.0, 1.16, .062, .10], [2.9, 1.16, .062, .088],
 [3.5, 1.16, .105, .06], [4.4, 1.17, .125, .03], [5.92, 1.17, .115, .02]])
Z0, Z1 = -7.02, 5.92

def body(z, n=30):
    """right half of a section: points from the crown to the outer edge (n+1) and from the edge to the keel (n+1)"""
    w, top, bot, wl, nt, nb = [float(f(z)) for f in BODY]; xs, te, yc = [float(f(z)) for f in SLAB]
    out = xs > w * 1.0 and z > -4.45; k = min(1, max(0, (z + 4.45) / .9)) if out else 0; X = max(xs, w) if out else w
    t = np.linspace(0, np.pi/2, 500); x = np.concatenate([w*np.sin(t), np.linspace(w, X, 200)[1:]]) if X > w + 1e-5 else w*np.sin(t); x = np.unique(x)
    r = np.clip(1 - np.minimum(1, x/w)**nt, 0, 1)**(1/nt); up = wl + (top-wl)*r - np.maximum(0, x-w)*8; r = np.clip(1 - np.minimum(1, x/w)**nb, 0, 1)**(1/nb); lo = wl - (wl-bot)*r + np.maximum(0, x-w)*8
    if k > 0:
        rise = np.clip(1 - x/X, 0, 1); th = te + rise**1.25*.10*k; K = .015 + .15*k*np.clip((X - x)/.12, 0, 1); K = np.maximum(K, .003); up = smax(up, yc+th, K); lo = -smax(-lo, -(yc-th), K); e = np.clip((x-(X-.03))/.03, 0, 1) if te < .02 else 0*x; up = up*(1-e)+(yc+te)*e; lo = lo*(1-e)+(yc-te)*e
    def cut(a, b, rev=False):
        s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(a), np.diff(b)))]); q = np.linspace(0, 1, n+1); q = s[-1]*((1-(1-q)**(1+.45*k)) if not rev else q**(1+.45*k)); return np.interp(q, s, a), np.interp(q, s, b)
    ux, uy = cut(x, up); lx, ly = cut(x[::-1], lo[::-1], True); return np.stack([ux, uy], 1), np.stack([lx, ly], 1)

# intake and belly: z, half width, top, bottom, waterline, roundness above, below
TRUNK = table([[-3.24, .60, -.50, -1.10, -.76, 6, 2.3], [-3.0, .625, -.485, -1.135, -.77, 6, 2.3], [-2.4, .665, -.44, -1.17, -.76, 5.5, 2.4], [-1.2, .73, -.33, -1.185, -.72, 5, 2.7], [.2, .80, -.22, -1.17, -.66, 4, 3.0], [1.6, .82, -.18, -1.12, -.60, 3.4, 3.0], [2.8, .78, -.14, -1.02, -.52, 3, 2.7], [4.0, .69, -.1, -.865, -.44, 2.6, 2.4], [5.0, .57, -.1, -.72, -.36, 2.3, 2.2], [5.75, .47, -.12, -.615, -.32, 2.2, 2.1]])
RAKE = (.42, .0, 1.3) # the lower lip sits further back than the upper one
def trunk(z, n=22, off=0.0, z_=None):
    w, top, bot, wl, nt, nb = [float(f(z)) for f in TRUNK]; w -= off; top -= off; bot += off; a = np.linspace(np.pi/2, -np.pi/2, 2*n+1); a = np.linspace(np.pi/2, -np.pi/2, 1201); c = np.cos(a); s = np.sin(a); up = s >= 0; e = np.where(up, 2/nt, 2/nb)
    x = np.abs(c)**e*w; y = np.where(up, wl + np.abs(s)**e*(top-wl), wl - np.abs(s)**e*(wl-bot)); L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))]); q = np.linspace(0, L[-1], 2*n+1); return np.stack([np.interp(q, L, x), np.interp(q, L, y)], 1)
def rake(z, y): f = np.clip(1 - (z - TZ0)/RAKE[2], 0, 1); return z + RAKE[0]*np.clip((-.50 - y)/.6, 0, 1.1)*f
TZ0, TZ1 = -3.24, 5.75

# wing: straight tapered, 40 degrees, NACA 64A204
TIPX = 4.57
def wle(x): return -1.82 + x*.8391
def wte(x): return 3.15 + 0*x
def foil(c): # half thickness of a thin aerofoil for unit thickness, c along the chord
    c = np.clip(c, 0, 1); return 5*(.2969*np.sqrt(c)*.82 - .0735*c - .3516*c*c*.9 + .2843*c**3*.78 - .1015*.52*c**4 + .0)  if False else np.interp(c, FC, FY)
FC = np.array([0, .0025, .0075, .0125, .025, .05, .10, .15, .20, .30, .40, .50, .60, .70, .80, .90, 1.0]); FY = np.array([0, .085, .14, .172, .232, .317, .430, .510, .572, .656, .697, .690, .620, .495, .340, .180, .022]) / 1.394 * 1.0
TC = .041

CANOPY = table([[-4.46, .06, .015, .555], [-4.33, .20, .10, .575], [-4.1, .305, .245, .60], [-3.8, .375, .39, .63], [-3.4, .425, .505, .65], [-3.0, .44, .572, .66], [-2.6, .437, .565, .672], [-2.19, .42, .485, .69], [-1.9, .37, .385, .70], [-1.55, .25, .225, .72], [-1.22, .06, .06, .82]])
