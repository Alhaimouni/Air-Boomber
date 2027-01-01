# fittings several helicopters share
import math
import numpy as np
from kit import *
from paint import smooth

OLIVE, BLACK, WHITE, ORANGE = (0.062, 0.066, 0.045), (0.012, 0.012, 0.013), (0.7, 0.7, 0.68), (0.7, 0.16, 0.02)


def crew(x, y, s, suit=(0.07, 0.085, 0.05), helmet=(0.11, 0.12, 0.09), seat=(0.035, 0.037, 0.04), visor=True, panel=True, feet=-0.24):
    """someone at the controls; y: the seat cushion"""
    g = dict(group='crew')
    box((x, y - 0.06, s), (0.46, 0.12, 0.48), bevel=0.03, col=seat, **g); box((x, y + 0.36, s + 0.27), (0.46, 0.78, 0.1), (-8, 0, 0), bevel=0.03, col=seat, **g)
    ball((x, y + 0.34, s + 0.1), 0.2, scale=(1, 1.45, 0.72), col=suit, **g); ball((x, y + 0.55, s + 0.1), 0.15, scale=(1.5, 0.7, 0.8), col=suit, **g)
    ball((x, y + 0.79, s + 0.05), 0.135, n=18, scale=(0.95, 1.02, 1.1), col=helmet, sheen=0.4, **g); ball((x, y + 0.72, s), 0.1, scale=(0.9, 1, 1), col=(0.45, 0.27, 0.19), **g)
    if visor: ball((x, y + 0.785, s - 0.03), 0.112, n=16, scale=(1, 0.62, 1), col=(0.01, 0.01, 0.012), sheen=0.7, **g)
    for q in (-1, 1):
        tube([(x + q * 0.2, y + 0.53, s + 0.1), (x + q * 0.27, y + 0.3, s - 0.02), (x + q * 0.16, y + 0.2, s - 0.3)], [0.06, 0.052, 0.04], col=suit, **g); tube([(x + q * 0.1, y + 0.08, s), (x + q * 0.13, y + 0.16, s - 0.42), (x + q * 0.13, y + feet, s - 0.6)], [0.085, 0.07, 0.055], col=suit, **g)
    if panel: box((x, y + 0.25, s - 0.72), (0.62, 0.42, 0.1), (12, 0, 0), bevel=0.02, col=(0.02, 0.021, 0.023), **g)


def hydra(x, y, s, L=1.65, r=0.2, rings=((1, 0), (6, 0.072), (12, 0.14)), col=OLIVE):
    """a pod of rockets, nose at s"""
    lathe((x, y, s), (x, y, s + L), [(0.0, r * 0.99), (0.01, r), (L - 0.03, r), (L, r * 0.93)], n=24, col=col, sheen=0.15)
    cyl((x, y, s + 0.005), (x, y, s - 0.004), r * 0.97, n=24, col=(0.035, 0.037, 0.03))
    for k, R in rings:
        for i in range(k):
            a = 2 * math.pi * i / k + R * 3; c = (x + R * math.cos(a), y + R * math.sin(a))
            cyl((*c, s - 0.005), (*c, s - 0.012), 0.033, n=10, col=(0.004, 0.004, 0.004)); cyl((*c, s - 0.01), (*c, s - 0.06), 0.028, 0.004, n=8, col=(0.13, 0.14, 0.09))
    for q in (0.3, 0.6): torus((x, y, s + L * q), (0, 0, 1), r, 0.008, col=col)


def hellfire(x, y, s, col=OLIVE, group='body'):
    L = 1.63; r = 0.089
    lathe((x, y, s), (x, y, s + L), [(0, 0.012), (0.02, 0.045), (0.06, 0.068), (0.11, 0.08)], n=14, col=(0.02, 0.02, 0.022), sheen=0.7, closed=False, group=group); lathe((x, y, s), (x, y, s + L), [(0.11, 0.081), (0.2, r), (L - 0.01, r), (L, r * 0.8)], n=14, col=col, sheen=0.2, closed=False, group=group); cyl((x, y, s + L - 0.01), (x, y, s + L), 0.07, n=14, col=BLACK, group=group)
    torus((x, y, s + 0.5), (0, 0, 1), r, 0.005, n=14, m=6, col=(0.55, 0.42, 0.05), group=group)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2; c, e = math.cos(a), math.sin(a)
        box((x + c * 0.13, y + e * 0.13, s + 1.48), (0.11, 0.008, 0.2), (0, 0, math.degrees(a)), col=col, group=group); box((x + c * 0.115, y + e * 0.115, s + 0.36), (0.07, 0.007, 0.1), (0, 0, math.degrees(a)), col=col, group=group)


def quad(x, y, s, n=4, col=OLIVE, group='body'):
    """a launcher with its missiles; y: where it hangs from"""
    box((x, y - 0.1, s + 0.85), (0.12, 0.14, 1.2), bevel=0.03, col=col, group=group); box((x, y - 0.26, s + 0.9), (0.2, 0.3, 0.9), bevel=0.02, col=(0.05, 0.052, 0.04), group=group)
    for i in range(n): hellfire(x + (0.165 if i % 2 else -0.165), y - (0.2 if i < 2 else 0.46), s, col, group)


def whip(a, b, r=0.007): cyl(a, b, r, r * 0.4, n=6, col=DARK)


def fin_antenna(x, y, s, h=0.22, c=0.16, up=1, col=DARK, lean=0.1):
    bm = wing('ant', [((x, y, s), c, (1, 0, 0)), ((x, y + up * h, s + lean), c * 0.55, (1, 0, 0))], t=0.14, both=False, mat='part', col=col, n=6)


def hub(group, n, R, r=0.2, col=(0.06, 0.062, 0.065), arm=0.05, h=0.2, off=0.0, dampers=True, metal=(0.3, 0.3, 0.31), cap=True, links=0.55):
    """an articulated rotor head, flat round the zero point: n arms of length R"""
    lathe((0, -h * 0.6, 0), (0, h * 0.7, 0), [(0, r * 0.7), (h * 0.3, r), (h * 0.8, r), (h * 1.05, r * 0.65), (h * 1.3, r * 0.5)], n=28, group=group, col=col, sheen=0.35)
    if cap: lathe((0, h * 0.6, 0), (0, h * 1.5, 0), [(0, r * 0.55), (h * 0.25, r * 0.5), (h * 0.6, r * 0.25), (h * 0.7, 0.01)], n=20, group=group, col=metal, sheen=0.6, closed=False)
    lathe((0, -h * 0.6 - links, 0), (0, -h * 0.4, 0), [(0, r * 0.42), (links * 0.25, r * 0.42), (links, r * 0.45)], n=18, group=group, col=metal, sheen=0.7)
    if links > 0.25: lathe((0, -h * 0.6 - links * 0.95, 0), (0, -h * 0.5 - links * 0.6, 0), [(0, r * 1.0), (0.05, r * 1.15), (0.09, r * 1.1), (0.12, r * 0.6)], n=24, group=group, col=metal, sheen=0.5)
    for i in range(n):
        a = 2 * math.pi * i / n + off; c, e = math.cos(a), math.sin(a); P = lambda q, y=0.0, z=0.0: (q * c + z * e, y, z * c - q * e)
        tube([P(r * 0.6), P(R * 0.45), P(R)], [arm * 1.5, arm * 1.15, arm], n=10, group=group, col=col, sheen=0.3, steps=3); ball(P(R * 0.5), arm * 1.8, n=12, scale=(1, 0.9, 1), group=group, col=metal, sheen=0.5)
        if dampers: cyl(P(r * 0.9, 0.02, arm * 2.6), P(R * 0.8, 0.02, arm * 2.2), arm * 0.55, n=10, group=group, col=metal, sheen=0.7)
        if links > 0.25: cyl(P(r * 1.0, -h * 0.6 - links * 0.6, -arm * 2.5), P(R * 0.5, -0.02, -arm * 2.4), arm * 0.28, n=8, group=group, col=metal, sheen=0.7); box(P(R * 0.5, 0, -arm * 1.6), (arm * 1.2, arm, arm * 2.4), (0, math.degrees(a), 0), bevel=0.01, group=group, col=metal, sheen=0.5)


def rotor(group, n, R0, R, chord, off=0.0, flip=False, **kw):
    for i in range(n): blade(R0, R, chord, group=group, az=2 * math.pi * i / n + off, **kw)
    if flip:  # turns the other way: the same blades seen in a mirror
        pass


def handle(s, y, x, L=0.16):
    for sd in (1, -1): box((x * sd, y, s), (0.015, 0.025, L), bevel=0.006, col=DARK, sheen=0.4)


def lamp(c, r=0.05, col=(0.75, 0.75, 0.72), group='body'): ball(c, r, n=12, col=col, sheen=0.9, group=group)


def grid(pts, k): return [(p[0], p[1]) for p in pts][:k]


def mirror(parts):
    """for a rotor that turns clockwise"""
    import bmesh
    for p in parts:
        b = bmesh.new(); b.from_mesh(p.ob.data); bmesh.ops.transform(b, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=b.verts); bmesh.ops.reverse_faces(b, faces=b.faces); b.to_mesh(p.ob.data); b.free()


def prop(group, n, R, chord, spin=0.16, L=0.42, pitch=32, twist=34, col=(0.03, 0.03, 0.033), tip=(0.6, 0.45, 0.04), cone=(0.1, 0.1, 0.11), t=0.1, shape=None, ring=None):
    """a propeller flat round the zero point; it pulls upwards"""
    lathe((0, -L * 0.3, 0), (0, L * 0.7, 0), [(0, spin), (L * 0.3, spin), (L * 0.55, spin * 0.9), (L * 0.78, spin * 0.62), (L * 0.93, spin * 0.3), (L, 0.004)], n=24, group=group, col=cone, sheen=0.5, closed=False)
    for i in range(n): blade(spin * 0.85, R, chord, t=t, group=group, az=2 * math.pi * i / n, twist=twist, pitch=pitch, col=col, sections=shape and [(r * R, c) for r, c in shape]); tip and blade(R * 0.93, R * 1.001, chord * 1.01, t=t * 1.05, group=group, az=2 * math.pi * i / n, twist=twist * 0.07, pitch=pitch - twist * 0.465, col=tip, sections=[(R * 0.93, 1.0 if not shape else shape[-1][1] * 1.15), (R * 1.001, 1.0 if not shape else shape[-1][1])])


def skids(x, s0, s1, legs, y1, r=0.045, x1=0.45, col=(0.06, 0.062, 0.065), step=True, sheen=0.3):
    for q in (1, -1):
        tube([(x * q, 0.22, s0 - 0.32), (x * q, 0.085, s0 - 0.12), (x * q, r, s0 + 0.12), (x * q, r, s1)], r, n=12, col=col, sheen=sheen, group='gear')
        for s in legs: tube([(x1 * q, y1, s), (x * 0.78 * q, y1 * 0.82, s), (x * 0.97 * q, 0.2, s), (x * q, r, s)], [0.05, 0.05, 0.045, 0.045], n=12, col=col, sheen=sheen, group='gear')
        if step: box((x * 0.92 * q, 0.25, (legs[0] + legs[1]) / 2 - 0.3), (0.16, 0.03, 0.9), bevel=0.01, col=(0.03, 0.03, 0.03), group='gear'); [cyl((x * q, 0.06, (legs[0] + legs[1]) / 2 - 0.3 + d), (x * 0.92 * q, 0.25, (legs[0] + legs[1]) / 2 - 0.3 + d), 0.014, n=8, col=col, group='gear') for d in (-0.35, 0.35)]
