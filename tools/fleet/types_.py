"""What the Blender step needs to know about each type.
k: radius of the fillets in metres; ks: other radii for single parts (by their number in plain.json); style: how the skin is panelled; tex: size of the picture"""
# sheet: thin covers that already run into their neighbours; no fillets on them or against them
TYPES = {
    'f16': dict(k=.30, style='std', tex=(4096, 2048), pitch=.62),
    'f22': dict(k=.35, style='stealth', tex=(4096, 2048), pitch=1.15),
    'f35': dict(k=.30, style='stealth', tex=(4096, 2048), pitch=1.0),
    'f14': dict(k=.30, style='std', tex=(4096, 2048), pitch=.8),
    'x29': dict(k=.24, style='std', tex=(4096, 2048), pitch=.6),
    'su27': dict(sheet=[9, 10], k=.45, style='std', tex=(4096, 2048), pitch=.85),
    'mig29': dict(sheet=[9, 10], k=.38, style='std', tex=(4096, 2048), pitch=.7),
    'su57': dict(sheet=[8, 9], k=.45, style='stealth', tex=(4096, 2048), pitch=1.2),
    'su47': dict(k=.45, style='std', tex=(4096, 2048), pitch=.95),
    'rafale': dict(k=.32, style='std', tex=(4096, 2048), pitch=.68),
    'typhoon': dict(k=.28, style='std', tex=(4096, 2048), pitch=.68),
    'j20': dict(k=.35, style='stealth', tex=(4096, 2048), pitch=1.2),
    'a10': dict(k=.25, style='std', tex=(4096, 2048), pitch=.62),
    'b52': dict(k=.6, style='liner', tex=(4096, 4096), pitch=1.6, big=True),
    'b1': dict(k=.9, style='std', tex=(4096, 4096), pitch=1.5, big=True),
    'tu160': dict(dirt=.5, k=1.0, style='std', tex=(4096, 4096), pitch=1.6, big=True),
    'xb70': dict(dirt=.3, k=.6, style='liner', tex=(4096, 4096), pitch=1.9, big=True),
    'b2': dict(k=.8, nofil=[(x, 0, 7.4+.2*j) for j in range(11) for x in (-1.6, -1.2, -.8, -.4, 0, .4, .8, 1.2, 1.6)], style='stealth', tex=(4096, 4096), pitch=2.2, big=True),
    'f117': dict(k=0, style='stealth', tex=(4096, 2048), pitch=1.3),
    'sr71': dict(nofil=[(q*x, -.05, z) for q in (1, -1) for x in (5.3, 5.4, 5.5) for z in (3.3, 3.45, 3.6, 3.75)], k=.35, style='std', tex=(4096, 2048), pitch=1.0),
    'x15': dict(k=.16, ks={7: .1, 8: .1}, moves=[9], dirt=.6, style='std', tex=(4096, 2048), pitch=.85),
    'a320': dict(k=.7, style='liner', tex=(4096, 4096), pitch=2.6, big=True),
    'a380': dict(k=1.2, style='liner', tex=(4096, 4096), pitch=3.4, big=True),
    'b747': dict(k=1.1, style='liner', tex=(4096, 4096), pitch=3.2, big=True),
    'concorde': dict(k=.5, style='liner', tex=(4096, 4096), pitch=2.4, big=True),
    'an225': dict(k=1.2, style='liner', tex=(4096, 4096), pitch=3.2, big=True),
    'beluga': dict(k=1.1, style='liner', tex=(4096, 4096), pitch=3.0, big=True),
}
def big(S): return S.get('big', False)
