"""Per-car shapes for Apex Horizon 170. Original designs drawn from KP's concept art (no real brands)."""
import math
import numpy as np
import carlib as L
import coupe as C

CLS = {
    'hyper': dict(wb=2.72, tf=1.70, tr=1.66, r=0.355, tw_f=0.29, tw_r=0.34),
    'gt3': dict(wb=2.70, tf=1.68, tr=1.64, r=0.345, tw_f=0.30, tw_r=0.32),
    'rally': dict(wb=2.56, tf=1.60, tr=1.58, r=0.335, tw_f=0.24, tw_r=0.24),
    'formula': dict(wb=3.55, tf=1.62, tr=1.56, r=0.33, tw_f=0.31, tw_r=0.40),
}

def lin(c):
    return tuple(((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c)

def base_mats(paint, accent=(0.85, 0.85, 0.87), second=(0.03, 0.03, 0.033), wheel=(0.06, 0.06, 0.065), head=(1, 0.97, 0.9), tail=(1, 0.04, 0.03), wheel_metal=0.6):
    return {
        'paint': dict(color=lin(paint), metal=0.5, rough=0.25, coat=1.0),
        'stripe': dict(color=lin(accent), metal=0.1, rough=0.3, coat=1.0),
        'second': dict(color=lin(second), metal=0.1, rough=0.45),
        'carbon': dict(color=(0.018, 0.018, 0.02), metal=0.2, rough=0.3, coat=0.8),
        'carbon_dark': dict(color=(0.012, 0.012, 0.014), metal=0.1, rough=0.45),
        'glass': dict(color=(0.01, 0.012, 0.015), metal=0.0, rough=0.03, coat=1.0),
        'grille': dict(color=(0.006, 0.006, 0.006), metal=0.0, rough=0.9, spec=0.1),
        'vent': dict(color=(0.004, 0.004, 0.005), metal=0.0, rough=0.95, spec=0.0),
        'lamp': dict(color=(0.32, 0.33, 0.35), metal=0.9, rough=0.1),
        'head': dict(color=lin(head), metal=0.0, rough=0.2, emit=lin(head), emit_strength=6.0),
        'tail': dict(color=lin(tail), metal=0.0, rough=0.3, emit=lin(tail), emit_strength=4.0),
        'well': dict(color=(0.008, 0.008, 0.008), metal=0.0, rough=0.95, spec=0.1),
        'chrome': dict(color=(0.6, 0.6, 0.62), metal=1.0, rough=0.12),
        'tyre': dict(color=(0.018, 0.018, 0.018), metal=0.0, rough=0.82),
        'rim': dict(color=lin(wheel), metal=wheel_metal, rough=0.42),
        'rim_dark': dict(color=(0.02, 0.02, 0.022), metal=0.5, rough=0.4),
        'disc': dict(color=(0.25, 0.24, 0.23), metal=0.9, rough=0.45),
        'caliper': dict(color=lin(accent), metal=0.2, rough=0.35),
    }

def wheel_pos(S):
    def f():
        wb, tf, tr = S['wb'], S['tf'], S['tr']
        return [('wheel_FL', (-tf / 2, wb / 2), -1, True), ('wheel_FR', (tf / 2, wb / 2), 1, True),
                ('wheel_RL', (-tr / 2, -wb / 2), -1, False), ('wheel_RR', (tr / 2, -wb / 2), 1, False)]
    return f

def K(y, w, zb, zs, zh, wt, zt, **kw):
    d = dict(w=w, zb=zb, zs=zs, zh=zh, wt=wt, zt=zt); d.update(kw); return (y, d)

# ============================================================ C04 Corsa V8 GT3 (front-engine GT coupe)
def c04_mat(S, x, y, z, u):
    # greenhouse: windscreen, side windows, fastback glass
    if u > 4.35 and -1.6 < y < 0.98:
        if y > 0.45:
            return 'glass' if (u > 5.0 and y < 0.93) else 'paint'
        if y < -0.66:
            return 'glass' if (u > 5.45 and y > -1.55) else 'paint'
        if 5.04 < u < 5.86 and (-0.66 < y < -0.30 or -0.24 < y < 0.42):
            return 'glass'
        return 'paint'
    if u == -1.0:
        return 'second' if z < 0.17 else 'paint'
    if u == -2.0:
        return 'second' if z < 0.55 else 'paint'
    if y < -2.12 and z < 0.52:
        return 'second'
    if z < 0.25 or u < 1.2:
        return 'second'
    return 'paint'

def c04_cuts(S, x, y, z, u):
    # main grille opening in the nose
    if y > 2.15 and 0.13 < z < 0.52 and x < 0.50 + (0.52 - z) * 0.35:
        return True
    return False

def c04_extras(part, S, body):
    b = body
    C.splitter(part, S, b, 2.30, 0.085, 1.98, 0.40)
    C.arch_flares(part, S, b, out=0.05, band=0.14)
    C.canards(part, S, b, 2.10, 0.22)
    C.side_skirts(part, S, b, 0.98, -0.98, 0.14)
    C.mirrors(part, S, b, 0.55, 1.01, size=(0.055, 0.10, 0.045))
    C.gt_wing(part, S, b, -1.90, 1.34, 1.86, 0.32, aoa=8, swan=True, mount_y=-1.62)
    C.diffuser(part, S, b, -2.24, 0.10, 1.40)
    C.exhausts(part, S, b, [(0.10, -2.26, 0.24), (-0.10, -2.26, 0.24)])
    # grille: wide trapezoid with slats, side intakes and a number board
    C.cap_plate(part, b, 'front', [(0.0, 0.15), (0.58, 0.15), (0.64, 0.47), (0.0, 0.50)], 'grille', lift=0.004)
    C.cap_plate(part, b, 'front', [(0.70, 0.14), (0.86, 0.14), (0.84, 0.36), (0.72, 0.30)], 'grille', lift=0.004)
    # twin centre stripes (accent) on painted surfaces only, red pin line between
    for (y0, y1) in ((2.38, 0.77), (0.29, -0.63), (-1.56, -2.22)):
        C.patch_top(part, b, y0, y1, 0.035, 0.16, 'stripe', lift=0.004, ny=max(8, int(abs(y1 - y0) * 30)))
    # rear: light bar, diffuser surround, plate recess
    C.cap_plate(part, b, 'rear', [(0.0, 0.80), (0.78, 0.81), (0.84, 0.85), (0.0, 0.83)], 'tail', lift=0.012)
    C.cap_plate(part, b, 'rear', [(0.0, 0.58), (0.16, 0.58), (0.16, 0.70), (0.0, 0.70)], 'second', lift=0.004)
    for s in (1, -1):
        # headlamp: wedge shaped lens on the front corner, with projectors and LED brow
        C.patch(part, b, s, 2.29, 1.92, lambda y: 3.75 + (2.29 - y) * 1.3, lambda y: 4.45 + (2.29 - y) * 1.5, 'lamp', lift=0.012, ny=14, nu=6)
        # slim lens on the nose corner with an LED strip, as in the art
        C.cap_plate(part, b, 'front', [(s * 0.42, 0.47), (s * 0.78, 0.50), (s * 0.82, 0.58), (s * 0.48, 0.57)], 'carbon_dark', lift=0.008, mirror=False)
        C.cap_plate(part, b, 'front', [(s * 0.46, 0.505), (s * 0.77, 0.525), (s * 0.79, 0.565), (s * 0.50, 0.555)], 'head', lift=0.012, mirror=False)
        C.ribbon_on(part, b, [(2.29 - t * 0.37, 4.43 + t * 0.55) for t in np.linspace(0, 1, 14)], s, 0.014, 'head', lift=0.012)
        # tail lights: thin wrap-around bar
        C.patch(part, b, s, -2.06, -2.22, lambda y: 3.95, lambda y: 4.15, 'tail', lift=0.012, ny=10, nu=4)
        # side gill behind the front wheel and door vent
        C.patch_side(part, b, s, 0.98, 0.80, lambda y: 0.28 + (0.98 - y) * 0.5, lambda y: 0.74, 'vent', lift=0.003, ny=8, nz=6)
        # door shut lines and sill
        for yy in (0.92, -0.62):
            C.patch_side(part, b, s, yy + 0.004, yy - 0.004, 0.25, 0.80, 'vent', lift=0.002, ny=2, nz=10)
        # bonnet louvres
        for k in range(6):
            x0 = 0.30 + k * 0.045
            C.patch_top(part, b, 1.78, 1.45, x0, x0 + 0.022, 'vent', lift=0.003, ny=6, nx=2, sides=(s,))
    # central bonnet vent
    C.patch_top(part, b, 1.92, 1.62, 0.0, 0.22, 'vent', lift=0.003, ny=8, nx=4)
    S['headlamps'] = [(0.70, 2.22, 0.62), (-0.70, 2.22, 0.62)]

def c04():
    S = dict(CLS['gt3'])
    S.update(cls='gt3', len=4.60, rim_style='split', spokes=10)
    S['materials'] = base_mats((0.42, 0.015, 0.03), accent=(0.82, 0.82, 0.85), wheel=(0.07, 0.07, 0.075))
    S['geo'] = dict(cap_bulge=(0.09, 0.05), arch_gap=0.04, keys=[
        K(2.30, 0.88, 0.12, 0.34, 0.56, 0.70, 0.60, tuck=0.06, crown=0.0),
        K(2.22, 0.95, 0.10, 0.38, 0.65, 0.79, 0.68, tuck=0.06, crown=-0.03),
        K(2.05, 0.995, 0.09, 0.42, 0.72, 0.82, 0.73, tuck=0.06, crown=-0.08),
        K(1.75, 1.020, 0.09, 0.45, 0.78, 0.81, 0.76, tuck=0.05, crown=-0.11),
        K(1.35, 1.035, 0.10, 0.46, 0.82, 0.80, 0.81, tuck=0.05, crown=-0.11),
        K(0.95, 0.990, 0.10, 0.45, 0.81, 0.78, 0.87, tuck=0.05, crown=-0.05, gh=0.25),
        K(0.60, 0.97, 0.10, 0.44, 0.78, 0.800, 1.030, tuck=0.05, crown=0.02, cab=0.83, rw=0.560),
        K(0.15, 0.955, 0.10, 0.44, 0.78, 0.785, 1.235, tuck=0.05, crown=0.05, cab=1.00, rw=0.555),
        K(-0.40, 0.97, 0.11, 0.46, 0.80, 0.800, 1.220, tuck=0.05, crown=0.05, cab=1.00, rw=0.565),
        K(-0.85, 1.030, 0.12, 0.50, 0.86, 0.845, 1.135, tuck=0.05, crown=0.05, cab=0.53, rw=0.595),
        K(-1.35, 1.050, 0.14, 0.56, 0.92, 0.72, 1.06, tuck=0.05, crown=0.0),
        K(-1.80, 1.000, 0.18, 0.61, 0.93, 0.78, 0.99, tuck=0.05, crown=0.01),
        K(-2.08, 0.950, 0.24, 0.66, 0.95, 0.78, 0.98, tuck=0.05, crown=0.0),
        K(-2.22, 0.860, 0.30, 0.69, 0.91, 0.70, 0.94, tuck=0.05, crown=0.0),
    ])
    S['mat_fn'] = c04_mat
    S['extras'] = [c04_extras]
    return S

def finish(S):
    S['build'] = C.build_coupe if S.get('cls') != 'formula' else S['builder']
    S['wheel_pos'] = wheel_pos(S)
    return S

CARS = {
    'c04': finish(c04()),
}

# ============================================================ hypercars (mid-engine, canopy cabin)
import hyper as H

def pod_pt(S, key, y, u, side=1, lift=0.0):
    xoff, b = S['_bodies'][key]
    p = C.surf_u(b, y, u, 1)
    n = C._norm(b, y, u, 1)
    q = p + n * lift + np.array([xoff, 0, 0])
    return np.array([side * q[0], q[1], q[2]])

def led_line(part, pts, rad=0.009, mat='glow'):
    P = np.array(pts)
    if len(P) < 2:
        return
    t = np.linspace(0, len(P) - 1, max(len(P) * 3, 8))
    Q = np.array([np.interp(t, np.arange(len(P)), P[:, k]) for k in range(3)]).T
    V, F = L.tube(Q, rad, 6)
    part.add(V, F, mat)

def tub_pt(S, y, u, side=1, lift=0.004):
    b = S['_bodies']['tub']
    return C.surf_u(b, y, u, side) + C._norm(b, y, u, side) * lift

HYPER_TUB = [
    K(2.12, 0.60, 0.13, 0.19, 0.26, 0.48, 0.30, tuck=0.05, crown=0.0),
    K(2.04, 0.86, 0.10, 0.20, 0.32, 0.70, 0.37, tuck=0.05, crown=0.0),
    K(1.86, 0.96, 0.09, 0.22, 0.38, 0.76, 0.44, tuck=0.05, crown=0.01),
    K(1.36, 0.96, 0.10, 0.24, 0.47, 0.68, 0.55, tuck=0.05, crown=0.03),
    K(0.80, 0.90, 0.10, 0.27, 0.57, 0.64, 0.65, tuck=0.05, crown=0.03),
    K(0.00, 0.92, 0.10, 0.30, 0.62, 0.62, 0.70, tuck=0.05, crown=0.03),
    K(-0.80, 0.97, 0.11, 0.34, 0.72, 0.70, 0.83, tuck=0.05, crown=0.03),
    K(-1.36, 1.00, 0.13, 0.38, 0.80, 0.80, 0.88, tuck=0.05, crown=0.02),
    K(-1.96, 0.98, 0.20, 0.45, 0.84, 0.80, 0.89, tuck=0.05, crown=0.01),
    K(-2.22, 0.90, 0.28, 0.50, 0.82, 0.75, 0.86, tuck=0.05, crown=0.01),
]
# big forward dome, as in the hypercar art
HYPER_CANOPY = [
    K(1.20, 0.32, 0.50, 0.53, 0.56, 0.28, 0.58, tuck=0.02, crown=0.0),
    K(0.90, 0.60, 0.52, 0.62, 0.70, 0.45, 0.88, tuck=0.02, crown=0.03, gh=0.42),
    K(0.40, 0.68, 0.55, 0.70, 0.79, 0.50, 1.09, tuck=0.02, crown=0.05, gh=0.52),
    K(-0.05, 0.69, 0.58, 0.72, 0.81, 0.51, 1.15, tuck=0.02, crown=0.05, gh=0.52),
    K(-0.55, 0.66, 0.61, 0.75, 0.83, 0.48, 1.10, tuck=0.02, crown=0.05, gh=0.46),
    K(-1.15, 0.55, 0.65, 0.79, 0.86, 0.41, 1.01, tuck=0.02, crown=0.03, gh=0.35),
    K(-1.85, 0.28, 0.76, 0.84, 0.88, 0.24, 0.92, tuck=0.02, crown=0.02),
]
# rounded wheel pods that run right to the front corners
POD_F = [
    K(2.08, 0.14, 0.22, 0.32, 0.40, 0.10, 0.44, tuck=0.02, crown=0.0),
    K(1.96, 0.26, 0.19, 0.40, 0.56, 0.19, 0.64, tuck=0.03, crown=0.02),
    K(1.70, 0.31, 0.18, 0.46, 0.70, 0.22, 0.80, tuck=0.03, crown=0.03),
    K(1.36, 0.32, 0.18, 0.50, 0.75, 0.22, 0.87, tuck=0.03, crown=0.04),
    K(0.92, 0.29, 0.20, 0.50, 0.71, 0.20, 0.81, tuck=0.03, crown=0.03),
    K(0.48, 0.11, 0.30, 0.50, 0.62, 0.08, 0.66, tuck=0.02, crown=0.01),
]
POD_R = [
    K(-0.30, 0.10, 0.36, 0.55, 0.72, 0.08, 0.74, tuck=0.02, crown=0.0),
    K(-0.80, 0.27, 0.25, 0.56, 0.84, 0.20, 0.92, tuck=0.03, crown=0.02),
    K(-1.36, 0.33, 0.20, 0.57, 0.88, 0.24, 0.98, tuck=0.03, crown=0.03),
    K(-1.90, 0.30, 0.24, 0.57, 0.88, 0.22, 0.96, tuck=0.03, crown=0.03),
    K(-2.20, 0.22, 0.32, 0.57, 0.84, 0.18, 0.90, tuck=0.03, crown=0.02),
]

# c01 has its own shape: a narrow shark nose standing apart from the front wheel pods, short overhangs,
# a big forward dome canopy (as in the c01 art)
C01_TUB = [
    K(2.14, 0.30, 0.12, 0.17, 0.22, 0.24, 0.26, tuck=0.04, crown=0.0),
    K(2.04, 0.40, 0.10, 0.19, 0.30, 0.32, 0.36, tuck=0.04, crown=0.01),
    K(1.70, 0.44, 0.10, 0.22, 0.44, 0.36, 0.54, tuck=0.04, crown=0.02),
    K(1.25, 0.47, 0.10, 0.24, 0.52, 0.38, 0.62, tuck=0.04, crown=0.03),
    K(0.85, 0.74, 0.10, 0.27, 0.56, 0.56, 0.64, tuck=0.05, crown=0.03),
    K(0.30, 0.92, 0.10, 0.30, 0.61, 0.62, 0.69, tuck=0.05, crown=0.03),
    K(-0.50, 0.97, 0.11, 0.33, 0.70, 0.70, 0.80, tuck=0.05, crown=0.03),
    K(-1.36, 1.00, 0.13, 0.38, 0.80, 0.80, 0.88, tuck=0.05, crown=0.02),
    K(-1.95, 0.98, 0.20, 0.45, 0.84, 0.80, 0.89, tuck=0.05, crown=0.01),
    K(-2.22, 0.90, 0.28, 0.50, 0.82, 0.75, 0.86, tuck=0.05, crown=0.01),
]
C01_CANOPY = [
    K(1.26, 0.30, 0.50, 0.53, 0.56, 0.26, 0.58, tuck=0.02, crown=0.0),
    K(0.95, 0.58, 0.52, 0.62, 0.70, 0.44, 0.88, tuck=0.02, crown=0.03, gh=0.42),
    K(0.45, 0.68, 0.55, 0.70, 0.79, 0.50, 1.10, tuck=0.02, crown=0.05, gh=0.52),
    K(0.00, 0.69, 0.58, 0.72, 0.81, 0.51, 1.17, tuck=0.02, crown=0.05, gh=0.52),
    K(-0.50, 0.66, 0.61, 0.75, 0.83, 0.48, 1.12, tuck=0.02, crown=0.05, gh=0.46),
    K(-1.10, 0.55, 0.65, 0.79, 0.86, 0.41, 1.02, tuck=0.02, crown=0.03, gh=0.35),
    K(-1.85, 0.28, 0.76, 0.84, 0.88, 0.24, 0.92, tuck=0.02, crown=0.02),
]
C01_POD_F = [
    K(2.10, 0.12, 0.20, 0.30, 0.36, 0.09, 0.40, tuck=0.02, crown=0.0),
    K(2.00, 0.22, 0.18, 0.34, 0.44, 0.17, 0.50, tuck=0.03, crown=0.02),
    K(1.82, 0.28, 0.18, 0.40, 0.58, 0.21, 0.66, tuck=0.03, crown=0.03),
    K(1.36, 0.30, 0.18, 0.50, 0.75, 0.21, 0.87, tuck=0.03, crown=0.04),
    K(0.90, 0.27, 0.20, 0.50, 0.71, 0.19, 0.81, tuck=0.03, crown=0.03),
    K(0.45, 0.10, 0.30, 0.50, 0.62, 0.08, 0.66, tuck=0.02, crown=0.01),
]

def hyper_base(paint, accent, head, tail, wheel, wheel_metal=0.6, second=(0.03, 0.03, 0.033)):
    S = dict(CLS['hyper'])
    S.update(cls='hyper', len=4.4, rim_style='split', spokes=10)
    S['materials'] = base_mats(paint, accent=accent, second=second, wheel=wheel, head=head, tail=tail, wheel_metal=wheel_metal)
    S['materials']['glow'] = dict(color=lin(accent), emit=lin(accent), emit_strength=6.0)
    S['geo'] = dict(tub=HYPER_TUB, canopy=HYPER_CANOPY, pod_f=(0.70, POD_F), pod_r=(0.70, POD_R), cap_bulge=(0.05, 0.03))
    S['build'] = H.build_hyper
    return S

def c02_mat(S, part, x, y, z, u):
    ax = abs(x)
    if part == 'canopy':
        if u > 6.0 and -1.1 < y < 0.55:
            return 'second'                         # black roof
        if u > 4.3 and -1.3 < y < 0.95:
            return 'glass'
        return 'second' if y < -1.3 else 'paint'
    if part == 'tub':
        if u in (-1.0,):
            return 'second' if z < 0.2 else 'paint'
        if u == -2.0:
            return 'second' if z < 0.62 else 'paint'
        if z < 0.20 or u < 1.2:
            return 'carbon'
        if y < -2.05 and z < 0.60:
            return 'second'
        return 'paint'
    if part == 'pod_f':
        if y < 0.80 and z < 0.66:
            return 'vent'
        return 'paint'
    if part == 'pod_r':
        if y > -0.75 and z < 0.70:
            return 'vent'
        if z < 0.28:
            return 'carbon'
        return 'paint'
    return 'paint'

def hyper_intake(part, S, tub, mat='vent'):
    for s in (1, -1):
        C.patch_side(part, tub, s, 0.55, -0.80, lambda y: 0.22 + 0.05 * ((y + 0.1) / 0.7) ** 2,
                     lambda y: 0.56 - 0.20 * ((y + 0.1) / 0.75) ** 2, mat, lift=0.003, ny=26, nz=8)

def hyper_extras_common(part, S, bodies, wing_y=-1.95, wing_z=1.20, wing_span=1.92, wing_chord=0.34, endplate='stripe', swan=True, split_y=2.08, tail_y=-2.22):
    tub = bodies['tub']
    C.splitter(part, S, tub, split_y, 0.08, 1.96, 0.42)
    C.diffuser(part, S, tub, tail_y, 0.10, 1.50, fins=6)
    C.side_skirts(part, S, tub, 0.95, -0.95, 0.14)
    C.gt_wing(part, S, tub, wing_y, wing_z, wing_span, wing_chord, aoa=9, swan=swan, plate_mat=endplate, stalk_x=0.32, mount_y=wing_y + 0.28, mount_z=0.84)

def c02_extras(part, S, bodies):
    hyper_extras_common(part, S, bodies, endplate='stripe')
    can = bodies['canopy']
    C.mirrors(part, S, can, 0.62, 0.86, mat='second', size=(0.05, 0.09, 0.04))
    for s in (1, -1):
        # slim LED headlights along the front of each pod and a DRL hook into the nose
        led_line(part, [pod_pt(S, 'pod_f', y, 3.4, s, 0.006) for y in np.linspace(2.12, 1.86, 6)], 0.010, 'head')
        led_line(part, [tub_pt(S, y, 4.1, s, 0.006) for y in np.linspace(2.11, 1.90, 6)], 0.007, 'head')
        # tail light blade
        led_line(part, [(s * x, -2.24, 0.77) for x in np.linspace(0.05, 0.86, 8)], 0.012, 'tail')
    # front grille / lower intakes
    tub = bodies['tub']
    hyper_intake(part, S, tub)
    C.cap_plate(part, tub, 'front', [(0.0, 0.13), (0.70, 0.13), (0.62, 0.25), (0.0, 0.27)], 'grille', lift=0.004)
    C.cap_plate(part, tub, 'rear', [(0.0, 0.46), (0.62, 0.46), (0.58, 0.70), (0.0, 0.72)], 'grille', lift=0.006)
    S['headlamps'] = [(0.75, 2.05, 0.45), (-0.75, 2.05, 0.45)]

def c02():
    S = hyper_base((0.86, 0.87, 0.88), accent=(0.78, 0.02, 0.05), head=(1.0, 0.97, 0.92), tail=(1.0, 0.05, 0.05), wheel=(0.04, 0.04, 0.045))
    S['mat_fn'] = c02_mat
    S['extras'] = [c02_extras]
    return S

CARS['c02'] = c02()
for _k, _v in CARS.items():
    _v['wheel_pos'] = wheel_pos(_v)

def hyper_mat_factory(roof='second', hood_strip=None, lower='carbon', deck=None):
    def f(S, part, x, y, z, u):
        ax = abs(x)
        if part == 'canopy':
            if u > 6.0 and -1.1 < y < 0.55:
                return roof
            if u > 4.3 and -1.3 < y < 0.95:
                return 'glass'
            if y < -1.3:
                return deck or 'second'
            return 'paint'
        if part == 'tub':
            if u == -1.0:
                return 'second' if z < 0.2 else 'paint'
            if u == -2.0:
                return 'second' if z < 0.66 else 'paint'
            if z < 0.20 or u < 1.2:
                return lower
            if hood_strip and y > 1.0 and u > 6.2:
                return hood_strip
            if deck and y < -1.2 and u > 5.6:
                return deck
            if y < -2.05 and z < 0.60:
                return 'second'
            return 'paint'
        if part == 'pod_f':
            if u == -1.0:
                return 'second'
            if y < 0.80 and z < 0.66:
                return 'vent'
            return 'paint'
        if part == 'pod_r':
            if u == -2.0:
                return 'second' if z < 0.78 else 'paint'
            if y > -0.75 and z < 0.70:
                return 'vent'
            if z < 0.28:
                return lower
            return 'paint'
        return 'paint'
    return f

def dorsal_fin(part, y0, y1, z0, h, mat):
    V, F = L.plate([(y0, z0), (y1, z0 + h), (y1 - 0.25, z0 + h * 0.9), (y1 - 0.3, z0 - 0.02)], 0.0, 0.012)
    part.add(V, F, mat, smooth=False)

def c01_extras(part, S, bodies):
    hyper_extras_common(part, S, bodies, endplate='glow', wing_z=1.22, wing_y=-1.95, split_y=2.06, tail_y=-2.22)
    tub = bodies['tub']; can = bodies['canopy']
    hyper_intake(part, S, tub)
    dorsal_fin(part, -0.9, -1.7, 0.90, 0.16, 'paint')
    # twin hood vents on the raised nose ahead of the screen
    C.patch_top(part, tub, 1.60, 1.28, 0.09, 0.25, 'vent', lift=0.003, ny=8, nx=3)
    for s in (1, -1):
        # cyan LED "V": down the front of each pod, then in along the lower nose to the centre
        pts = [pod_pt(S, 'pod_f', y, 4.6 - (2.08 - y) * 4.0, s, 0.006) for y in np.linspace(2.0, 2.09, 5)]
        led_line(part, pts, 0.010, 'glow')
        led_line(part, [tub_pt(S, y, 1.6 + (2.13 - y) * 1.6, s, 0.006) for y in np.linspace(2.13, 1.62, 8)], 0.009, 'glow')
        led_line(part, [pod_pt(S, 'pod_f', y, 3.4, s, 0.006) for y in np.linspace(2.08, 1.80, 6)], 0.011, 'head')
        # LED arc along the top of each front pod, as in the art
        led_line(part, [pod_pt(S, 'pod_f', y, 5.2, s, 0.006) for y in np.linspace(1.98, 1.30, 7)], 0.007, 'glow')
        led_line(part, [(s * 0.995, y, 0.13) for y in np.linspace(0.95, -0.95, 6)], 0.007, 'glow')
        led_line(part, [(s * x, -2.25, 0.30) for x in np.linspace(0.2, 0.78, 6)], 0.008, 'glow')
        led_line(part, [(s * x, -2.23, 0.80) for x in np.linspace(0.30, 0.82, 6)], 0.011, 'tail')
        # vertical fins in the dark intakes between nose and pods
        for k, fx in enumerate((0.50, 0.58)):
            V, F = L.box((s * fx, 1.98 - k * 0.03, 0.27), (0.012, 0.22, 0.24)); part.add(V, F, 'carbon', smooth=False)
        # pod mounted mirror
        p = pod_pt(S, 'pod_f', 1.05, 6.0, s, 0.0)
        V, F = L.ellipsoid((p[0], p[1], p[2] + 0.10), (0.05, 0.09, 0.04), 12, 8); part.add(V, F, 'paint')
        V, F = L.tube([(p[0], p[1], p[2]), (p[0], p[1] - 0.02, p[2] + 0.08)], 0.012, 6); part.add(V, F, 'carbon')
    C.exhausts(part, S, tub, [(0.07, -2.24, 0.40), (-0.07, -2.24, 0.40)], rad=0.05)
    C.cap_plate(part, tub, 'front', [(0.0, 0.13), (0.28, 0.13), (0.24, 0.22), (0.0, 0.24)], 'grille', lift=0.004)
    C.cap_plate(part, tub, 'rear', [(0.0, 0.46), (0.62, 0.46), (0.58, 0.70), (0.0, 0.72)], 'grille', lift=0.006)
    S['headlamps'] = [(0.75, 2.0, 0.45), (-0.75, 2.0, 0.45)]

def c01():
    S = hyper_base((0.10, 0.10, 0.11), accent=(0.05, 0.75, 1.0), head=(0.85, 0.95, 1.0), tail=(1.0, 0.05, 0.05), wheel=(0.04, 0.04, 0.045))
    S['materials']['paint'].update(metal=0.3, rough=0.38, coat=0.6)
    S['geo'].update(tub=C01_TUB, canopy=C01_CANOPY, pod_f=(0.74, C01_POD_F))
    base = hyper_mat_factory(roof='paint', lower='carbon', deck='carbon')
    def mf(S_, part, x, y, z, u):
        # the deep dark intakes between the nose and the wheel pods
        if part == 'tub' and y > 1.0 and abs(x) > 0.30 and z < 0.46 and u >= 1.2:
            return 'vent'
        return base(S_, part, x, y, z, u)
    S['mat_fn'] = mf
    S['extras'] = [c01_extras]
    return S

def c03_extras(part, S, bodies):
    hyper_extras_common(part, S, bodies, endplate='carbon', wing_z=1.12, wing_chord=0.30, swan=False)
    tub = bodies['tub']; can = bodies['canopy']
    hyper_intake(part, S, tub)
    dorsal_fin(part, -0.95, -1.75, 0.90, 0.12, 'carbon')
    C.patch_top(part, tub, 1.90, 1.50, 0.0, 0.14, 'vent', lift=0.006, ny=10, nx=4)
    # roof snorkel scoop
    V, F = L.ellipsoid((0, -0.35, 1.11), (0.13, 0.22, 0.07), 14, 8); part.add(V, F, 'carbon')
    V, F = L.ellipsoid((0, -0.17, 1.12), (0.10, 0.02, 0.045), 10, 6); part.add(V, F, 'vent')
    C.mirrors(part, S, can, 0.62, 0.86, mat='carbon', size=(0.05, 0.09, 0.04))
    for s in (1, -1):
        # orange C-shaped LED signature on each corner and the thin tail bar
        pts = [pod_pt(S, 'pod_f', y, 3.0, s, 0.006) for y in np.linspace(2.12, 1.92, 4)]
        pts += [tub_pt(S, y, 3.0 + (2.0 - y) * 2.0, s, 0.006) for y in np.linspace(2.09, 1.93, 4)]
        led_line(part, pts, 0.011, 'glow')
        led_line(part, [pod_pt(S, 'pod_f', y, 4.0, s, 0.006) for y in np.linspace(2.08, 1.80, 6)], 0.010, 'head')
        led_line(part, [(s * x, -2.23, 0.79 + 0.03 * (x / 0.85) ** 2) for x in np.linspace(0.04, 0.85, 9)], 0.012, 'tail')
    C.exhausts(part, S, tub, [(0.16, -2.24, 0.42), (-0.16, -2.24, 0.42), (0.30, -2.24, 0.42), (-0.30, -2.24, 0.42)], rad=0.042)
    C.cap_plate(part, tub, 'front', [(0.0, 0.13), (0.70, 0.13), (0.62, 0.25), (0.0, 0.27)], 'grille', lift=0.004)
    C.cap_plate(part, tub, 'rear', [(0.0, 0.46), (0.62, 0.46), (0.58, 0.70), (0.0, 0.72)], 'grille', lift=0.006)
    S['headlamps'] = [(0.75, 2.05, 0.45), (-0.75, 2.05, 0.45)]

def c03():
    S = hyper_base((0.46, 0.41, 0.33), accent=(1.0, 0.55, 0.1), head=(1.0, 0.75, 0.4), tail=(1.0, 0.25, 0.02), wheel=(0.28, 0.19, 0.11), wheel_metal=0.85)
    S['materials']['paint'].update(metal=0.8, rough=0.38, coat=0.4)
    S['mat_fn'] = hyper_mat_factory(roof='carbon', hood_strip='carbon', lower='carbon', deck='carbon')
    S['extras'] = [c03_extras]
    return S

CARS['c01'] = c01()
CARS['c03'] = c03()
for _k, _v in CARS.items():
    _v['wheel_pos'] = wheel_pos(_v)

# ============================================================ C05 Bavaria M-Spec GT3 (long front-engine coupe)
def c05_mat(S, x, y, z, u):
    if u > 4.35 and -1.75 < y < 1.04:
        if y > 0.52:
            return 'glass' if (u > 5.0 and y < 0.99) else 'paint'
        if y < -0.80:
            return 'glass' if (u > 5.20 and y > -1.70) else 'paint'
        if 5.04 < u < 5.86 and (-0.80 < y < -0.20 or -0.14 < y < 0.50):
            return 'glass'
        return 'paint'
    if u == -1.0:
        return 'second' if z < 0.20 else 'paint'
    if u == -2.0:
        return 'second' if z < 0.50 else 'paint'
    if z < 0.24 or u < 1.2:
        return 'second'
    return 'paint'

def c05_extras(part, S, body):
    b = body
    C.splitter(part, S, b, 2.44, 0.085, 2.00, 0.42)
    C.arch_flares(part, S, b, out=0.05, band=0.14)
    C.canards(part, S, b, 2.20, 0.24)
    C.side_skirts(part, S, b, 1.00, -1.00, 0.15)
    C.mirrors(part, S, b, 0.62, 1.05, size=(0.06, 0.11, 0.05))
    C.gt_wing(part, S, b, -2.05, 1.42, 1.92, 0.34, aoa=9, swan=True, mount_y=-1.80)
    C.diffuser(part, S, b, -2.40, 0.10, 1.45)
    C.exhausts(part, S, b, [(0.55, -2.42, 0.24), (-0.55, -2.42, 0.24)], rad=0.05)
    # tall hexagonal centre grille with bars, flanked by deep corner intakes
    # one wide, low mesh grille across the whole nose (the race car's big cooling mouth)
    C.cap_plate(part, b, 'front', [(0.0, 0.149), (0.66, 0.149), (0.76, 0.253), (0.70, 0.414), (0.34, 0.471), (0.0, 0.483)], 'grille', lift=0.004)
    for zz in (0.23, 0.32, 0.40):
        V, F = L.box((0, b.cap_y('front', 0, zz) + 0.010, zz), (1.20, 0.012, 0.012)); part.add(V, F, 'carbon_dark', smooth=False)
    # power dome vents on the bonnet
    C.patch_top(part, b, 1.95, 1.45, 0.0, 0.12, 'vent', lift=0.004, ny=10, nx=4)
    # rear light clusters and plate recess
    C.cap_plate(part, b, 'rear', [(0.0, 0.58), (0.18, 0.58), (0.18, 0.70), (0.0, 0.70)], 'second', lift=0.004)
    V, F = L.box((0, b.cap_y('rear', 0, 0.40) - 0.01, 0.40), (0.06, 0.02, 0.05)); part.add(V, F, 'tail', smooth=False)
    for s in (1, -1):
        # narrow angled headlamp with yellow LED brows
        C.patch(part, b, s, 2.40, 2.02, lambda y: 4.05 + (2.40 - y) * 1.2, lambda y: 4.50 + (2.40 - y) * 1.0, 'carbon_dark', lift=0.010, ny=12, nu=5)
        C.patch(part, b, s, 2.38, 2.06, lambda y: 4.10 + (2.38 - y) * 1.2, lambda y: 4.32 + (2.38 - y) * 1.05, 'head', lift=0.013, ny=12, nu=4)
        # big angled headlamp clusters on the upper corners of the nose
        C.cap_plate(part, b, 'front', [(s * 0.30, 0.517), (s * 0.80, 0.494), (s * 0.86, 0.575), (s * 0.84, 0.667), (s * 0.40, 0.644)], 'carbon_dark', lift=0.008, mirror=False)
        C.cap_plate(part, b, 'front', [(s * 0.36, 0.540), (s * 0.78, 0.523), (s * 0.82, 0.575), (s * 0.80, 0.638), (s * 0.44, 0.621)], 'head', lift=0.012, mirror=False)
        C.ribbon_on(part, b, [(2.40 - t * 0.36, 4.12 + t * 0.62) for t in np.linspace(0, 1, 12)], s, 0.013, 'head', lift=0.012)
        C.ribbon_on(part, b, [(2.36 - t * 0.20, 4.30 + t * 0.35) for t in np.linspace(0, 1, 8)], s, 0.011, 'head', lift=0.012)
        # L-shaped tail lamps that wrap onto the quarter
        C.patch(part, b, s, -2.20, -2.38, lambda y: 3.90, lambda y: 4.30, 'tail', lift=0.012, ny=10, nu=5)
        C.cap_plate(part, b, 'rear', [(s * 0.62, 0.74), (s * 0.90, 0.74), (s * 0.90, 0.82), (s * 0.62, 0.80)], 'tail', lift=0.012, mirror=False)
        # white diagonal livery swoosh from the front wing down across the door
        C.patch_side(part, b, s, 0.95, -1.05, lambda y: 0.26 + (0.95 - y) * 0.27, lambda y: 0.50 + (0.95 - y) * 0.20, 'stripe', lift=0.004, ny=40, nz=6)
        # vent behind the front wheel and door shut lines
        C.patch_side(part, b, s, 1.00, 0.84, lambda y: 0.30, lambda y: 0.70, 'vent', lift=0.003, ny=6, nz=6)
        for yy in (0.99, -0.78):
            C.patch_side(part, b, s, yy + 0.004, yy - 0.004, 0.26, 0.86, 'vent', lift=0.002, ny=2, nz=10)
    S['headlamps'] = [(0.72, 2.34, 0.69), (-0.72, 2.34, 0.69)]

def c05():
    S = dict(CLS['gt3'])
    S.update(cls='gt3', len=4.85, rim_style='split', spokes=10)
    S['materials'] = base_mats((0.035, 0.07, 0.27), accent=(0.92, 0.92, 0.94), wheel=(0.04, 0.04, 0.045), head=(1.0, 0.82, 0.18))
    S['geo'] = dict(cap_bulge=(0.07, 0.05), arch_gap=0.04, keys=[
        K(2.44, 0.86, 0.13, 0.36, 0.64, 0.74, 0.69, tuck=0.06, crown=0.0),
        K(2.36, 0.94, 0.10, 0.40, 0.73, 0.83, 0.75, tuck=0.06, crown=-0.05),
        K(2.15, 0.99, 0.09, 0.45, 0.80, 0.85, 0.79, tuck=0.06, crown=-0.09),
        K(1.75, 1.04, 0.09, 0.47, 0.84, 0.86, 0.82, tuck=0.05, crown=-0.11),
        K(1.30, 1.05, 0.10, 0.47, 0.84, 0.86, 0.83, tuck=0.05, crown=-0.09),
        K(0.98, 1.00, 0.10, 0.46, 0.84, 0.82, 0.88, tuck=0.05, crown=-0.03),
        K(0.58, 0.98, 0.10, 0.45, 0.83, 0.80, 1.10, tuck=0.05, crown=0.03, cab=0.9, rw=0.54),
        K(0.05, 0.975, 0.10, 0.45, 0.84, 0.80, 1.23, tuck=0.05, crown=0.05, cab=1.0, rw=0.58),
        K(-0.55, 0.985, 0.11, 0.47, 0.86, 0.79, 1.21, tuck=0.05, crown=0.05, cab=1.0, rw=0.56),
        K(-1.05, 1.03, 0.12, 0.51, 0.90, 0.78, 1.10, tuck=0.05, crown=0.04, cab=0.85, rw=0.50),
        K(-1.50, 1.06, 0.14, 0.57, 0.93, 0.78, 1.01, tuck=0.05, crown=-0.04, cab=0.25),
        K(-1.95, 1.03, 0.18, 0.62, 0.94, 0.80, 0.98, tuck=0.05, crown=-0.03),
        K(-2.25, 0.97, 0.24, 0.66, 0.94, 0.80, 0.97, tuck=0.05, crown=0.0),
        K(-2.42, 0.88, 0.30, 0.68, 0.92, 0.72, 0.95, tuck=0.05, crown=0.0),
    ])
    S['mat_fn'] = c05_mat
    S['extras'] = [c05_extras]
    return S

# ============================================================ C06 Vipera RGT3 (mid-engine wedge)
def c06_mat(S, x, y, z, u):
    if u > 4.35 and -0.95 < y < 1.05:
        if y > 0.55:
            return 'glass' if (u > 5.0 and y < 1.00) else 'carbon'
        if 5.04 < u < 5.86 and -0.66 < y < 0.50:
            return 'glass'
        return 'paint'
    if u == -1.0:
        return 'carbon' if z < 0.30 else 'paint'
    if u == -2.0:
        return 'second' if z < 0.62 else 'paint'
    if y > 1.0 and u > 4.25:
        return 'carbon'
    if u < 1.2:
        return 'carbon'
    return 'paint'

def c06_extras(part, S, body):
    b = body
    C.splitter(part, S, b, 2.22, 0.10, 1.98, 0.44)
    C.arch_flares(part, S, b, out=0.05, band=0.14)
    C.canards(part, S, b, 2.02, 0.24)
    C.side_skirts(part, S, b, 0.98, -0.98, 0.15)
    C.mirrors(part, S, b, 0.66, 0.86, size=(0.055, 0.10, 0.045))
    C.gt_wing(part, S, b, -1.98, 1.30, 1.90, 0.33, aoa=8, swan=True, mount_y=-1.75)
    C.diffuser(part, S, b, -2.26, 0.10, 1.50)
    C.exhausts(part, S, b, [(0.12, -2.28, 0.52), (-0.12, -2.28, 0.52)], rad=0.05)
    # front: wide lower mouth, corner intakes, carbon bonnet vents
    C.cap_plate(part, b, 'front', [(0.0, 0.10), (0.62, 0.10), (0.56, 0.24), (0.0, 0.26)], 'grille', lift=0.004)
    C.cap_plate(part, b, 'front', [(0.66, 0.10), (0.88, 0.12), (0.84, 0.30), (0.70, 0.26)], 'grille', lift=0.004)
    for k in range(3):
        C.patch_top(part, b, 1.76 - k * 0.20, 1.62 - k * 0.20, 0.10, 0.44, 'vent', lift=0.006, ny=4, nx=4)
    # rear: louvred engine cover, light bar, mesh tail
    for k in range(6):
        y0 = -1.05 - k * 0.14
        C.patch_top(part, b, y0, y0 - 0.06, 0.05, 0.40, 'vent', lift=0.004, ny=3, nx=4)
    C.cap_plate(part, b, 'rear', [(0.0, 0.30), (0.70, 0.30), (0.72, 0.58), (0.0, 0.60)], 'grille', lift=0.005)
    for s in (1, -1):
        # thin Y-shaped LED headlamp in a dark wedge
        C.patch(part, b, s, 2.19, 1.87, lambda y: 3.85 + (2.19 - y) * 1.6, lambda y: 4.30 + (2.19 - y) * 1.3, 'lamp', lift=0.012, ny=12, nu=5)
        C.ribbon_on(part, b, [(2.19 - t * 0.32, 4.20 + t * 0.48) for t in np.linspace(0, 1, 10)], s, 0.012, 'head', lift=0.012)
        C.ribbon_on(part, b, [(2.08 - t * 0.14, 4.05 + t * 0.15) for t in np.linspace(0, 1, 6)], s, 0.010, 'head', lift=0.012)
        # rear: thin light blade across the tail
        C.cap_plate(part, b, 'rear', [(s * 0.10, 0.76), (s * 0.84, 0.78), (s * 0.80, 0.82), (s * 0.10, 0.80)], 'tail', lift=0.012, mirror=False)
        # big side intake ahead of the rear wheel
        C.patch_side(part, b, s, -0.50, -0.95, lambda y: 0.40 + (-0.50 - y) * 0.2, lambda y: 0.78, 'vent', lift=0.003, ny=10, nz=6)
        C.patch_side(part, b, s, 0.92, -0.92, 0.12, 0.34, 'carbon', lift=0.003, ny=24, nz=4)
        C.patch_side(part, b, s, 2.18, 1.74, 0.14, lambda y: 0.34 - (2.18 - y) * 0.1, 'carbon', lift=0.003, ny=10, nz=4)
    S['headlamps'] = [(0.70, 2.08, 0.58), (-0.70, 2.08, 0.58)]

def c06():
    S = dict(CLS['gt3'])
    S.update(cls='gt3', len=4.55, rim_style='split', spokes=10)
    S['materials'] = base_mats((0.56, 0.80, 0.08), accent=(0.1, 0.1, 0.1), wheel=(0.03, 0.03, 0.035), head=(1.0, 0.86, 0.35))
    S['materials']['paint'].update(metal=0.35, rough=0.22)
    S['geo'] = dict(cap_bulge=(0.06, 0.04), arch_gap=0.04, keys=[
        K(2.22, 0.86, 0.14, 0.32, 0.52, 0.70, 0.57, tuck=0.07, crown=0.0),
        K(2.12, 0.95, 0.12, 0.35, 0.63, 0.78, 0.67, tuck=0.06, crown=-0.01),
        K(1.90, 1.00, 0.10, 0.37, 0.72, 0.80, 0.74, tuck=0.06, crown=-0.03),
        K(1.40, 1.02, 0.10, 0.38, 0.78, 0.80, 0.75, tuck=0.05, crown=-0.04),
        K(1.02, 0.97, 0.10, 0.38, 0.76, 0.76, 0.78, tuck=0.05, crown=-0.01, gh=0.25),
        K(0.55, 0.94, 0.10, 0.38, 0.75, 0.770, 1.030, tuck=0.05, crown=0.03, cab=0.93, rw=0.539),
        K(0.00, 0.94, 0.10, 0.40, 0.76, 0.770, 1.180, tuck=0.05, crown=0.05, cab=1.00, rw=0.539),
        K(-0.45, 0.98, 0.11, 0.44, 0.78, 0.810, 1.150, tuck=0.05, crown=0.04, cab=0.87, rw=0.567),
        K(-0.95, 1.04, 0.12, 0.50, 0.84, 0.72, 1.06, tuck=0.05, crown=0.02, gh=0.28),
        K(-1.40, 1.06, 0.14, 0.56, 0.90, 0.80, 0.96, tuck=0.05, crown=0.01),
        K(-1.90, 1.04, 0.18, 0.62, 0.92, 0.84, 0.94, tuck=0.05, crown=0.0),
        K(-2.18, 0.98, 0.24, 0.66, 0.92, 0.82, 0.92, tuck=0.05, crown=0.0),
        K(-2.28, 0.90, 0.30, 0.68, 0.90, 0.76, 0.90, tuck=0.05, crown=0.0),
    ])
    S['mat_fn'] = c06_mat
    S['extras'] = [c06_extras]
    return S

CARS['c05'] = finish(c05())
CARS['c06'] = finish(c06())

# ============================================================ rally cars (tall greenhouse, long travel)
def rally_common(part, S, b, front_y, rear_y, roof_z, spoiler_y, spoiler_z):
    C.splitter(part, S, b, front_y + 0.02, 0.16, 1.70, 0.20, mat='second')
    C.side_skirts(part, S, b, 0.88, -0.88, 0.22, mat='second')
    # mud flaps behind each wheel
    for s in (1, -1):
        for yy in (S['wb'] / 2 - S['r'] - 0.12, -S['wb'] / 2 - S['r'] - 0.12):
            V, F = L.box((s * (S['tf'] / 2 - 0.02), yy, 0.16), (0.24, 0.012, 0.24)); part.add(V, F, 'second', smooth=False)
    # roof scoop
    V, F = L.ellipsoid((0, 0.15, roof_z + 0.02), (0.14, 0.24, 0.06), 14, 8); part.add(V, F, 'paint')
    V, F = L.ellipsoid((0, 0.36, roof_z + 0.03), (0.11, 0.02, 0.04), 10, 6); part.add(V, F, 'vent')
    # aerial
    V, F = L.tube([(0.25, -0.6, roof_z), (0.25, -0.75, roof_z + 0.32)], 0.004, 5); part.add(V, F, 'second')

def c07_mat(S, x, y, z, u):
    if u > 4.35 and -1.95 < y < 1.46:
        if y > 0.45:
            return 'glass' if (u > 4.95 and y < 1.38) else 'second'
        if u > 5.88 and y > -1.40:
            return 'stripe'
        if y < -1.40:
            return 'glass' if (u > 5.0 and y > -1.90) else 'second'
        # side glass runs up to the roof with thin black pillars, as in the art
        if 4.98 < u < 5.90 and (-1.30 < y < -0.58 or -0.52 < y < 0.44):
            return 'glass'
        return 'second'
    if u == -1.0:
        return 'second' if z < 0.30 else ('stripe' if z < 0.54 else 'paint')
    if u == -2.0:
        return 'second' if z < 0.40 else 'paint'
    if u < 1.2:
        return 'second'
    return 'paint'

def tail_corners(part, b, pts, mat='tail'):
    for s in (1, -1):
        C.cap_plate(part, b, 'rear', [(s * x, z) for x, z in pts], mat, lift=0.006, mirror=False)

def c07_extras(part, S, b):
    rally_common(part, S, b, 1.96, -1.93, 1.46, -1.88, 1.42)
    C.arch_flares(part, S, b, out=0.055, band=0.12)
    C.mirrors(part, S, b, 1.16, 1.03, mat='stripe', size=(0.06, 0.11, 0.06))
    # hatch roof spoiler
    V, F = L.wing((0, -1.82, 1.36), 1.34, 0.30, -4, thick=0.9); part.add(V, F, 'second')
    for s in (1, -1):
        V, F = L.plate([(-1.79, 1.29), (-2.13, 1.33), (-2.13, 1.43), (-1.84, 1.39)], s * 0.67, 0.012); part.add(V, F, 'second', smooth=False)
    C.diffuser(part, S, b, -1.92, 0.22, 1.20, fins=4, mat='second')
    C.exhausts(part, S, b, [(0.55, -1.95, 0.30)], rad=0.05)
    # white front bumper as in the art, then the grille and lower mouth
    C.cap_plate(part, b, 'front', [(0.0, 0.22), (0.72, 0.22), (0.72, 0.60), (0.0, 0.60)], 'stripe', lift=0.002)
    C.cap_plate(part, b, 'front', [(0.0, 0.42), (0.52, 0.42), (0.48, 0.56), (0.0, 0.57)], 'grille', lift=0.004)
    C.cap_plate(part, b, 'front', [(0.0, 0.24), (0.64, 0.24), (0.60, 0.38), (0.0, 0.38)], 'grille', lift=0.004)
    # four-lamp pod on the bonnet nose
    for k in range(4):
        xk = -0.36 + k * 0.24
        y0 = 2.01
        V, F = L.box((xk, y0 - 0.02, 0.68), (0.20, 0.03, 0.03)); part.add(V, F, 'second', smooth=False)
        V, F = L.lathe([(0.0, 0.0), (0.0, 0.085), (0.05, 0.09), (0.07, 0.08), (0.07, 0.0)], 20)
        V = [(xk + v[1] * math.cos(math.atan2(v[2], v[1])) * 0 + v[1] if False else xk + v[1], y0 + v[0], 0.76 + v[2]) for v in V]
        part.add(V, F, 'lamp')
        V, F = L.ellipsoid((xk, y0 + 0.075, 0.76), (0.075, 0.012, 0.075), 16, 6); part.add(V, F, 'head')
    for s in (1, -1):
        # angular headlamps in the upper corners of the nose, as in the art
        C.cap_plate(part, b, 'front', [(s * 0.44, 0.575), (s * 0.72, 0.595), (s * 0.72, 0.705), (s * 0.50, 0.675)], 'carbon_dark', lift=0.008, mirror=False)
        C.cap_plate(part, b, 'front', [(s * 0.48, 0.60), (s * 0.70, 0.615), (s * 0.70, 0.675), (s * 0.52, 0.655)], 'head', lift=0.012, mirror=False)
        # livery on the red body: white door block with a red wedge, white wedge low on the rear quarter,
        # white lower front corner
        C.patch_side(part, b, s, 0.92, -0.88, 0.30, 0.97, 'stripe', lift=0.004, ny=30, nz=8)
        C.patch_side(part, b, s, 0.40, -0.88, 0.30, lambda y: min(0.97, 0.30 + (0.40 - y) * 0.52), 'paint', lift=0.007, ny=24, nz=8)
        C.patch_side(part, b, s, 0.92, 0.55, lambda y: 0.30 + (0.92 - y) * 1.2, 0.97, 'paint', lift=0.007, ny=8, nz=6)
        C.patch_side(part, b, s, -0.88, -1.70, 0.78, lambda y: 0.98 - (-0.88 - y) * 0.12, 'stripe', lift=0.004, ny=16, nz=4)
        C.patch_side(part, b, s, 1.96, 1.56, 0.30, lambda y: 0.50 + (1.96 - y) * 0.3, 'stripe', lift=0.004, ny=10, nz=5)
        # tail lamps on the hatch corners
        C.patch(part, b, s, -1.79, -1.92, lambda y: 4.05, lambda y: 4.45, 'tail', lift=0.012, ny=8, nu=5)
        for yy in (0.95, -0.58):
            C.patch_side(part, b, s, yy + 0.004, yy - 0.004, 0.32, 0.88, 'vent', lift=0.002, ny=2, nz=10)
    C.cap_plate(part, b, 'rear', [(0.0, 0.58), (0.18, 0.58), (0.18, 0.70), (0.0, 0.70)], 'second', lift=0.004)
    tail_corners(part, b, [(0.56, 0.74), (0.80, 0.76), (0.80, 0.90), (0.62, 0.88)])
    S['headlamps'] = [(0.61, 1.96, 0.66), (-0.61, 1.96, 0.66), (0.24, 2.09, 0.80), (-0.24, 2.09, 0.80)]

def c07():
    S = dict(CLS['rally'])
    S.update(cls='rally', len=4.0, rim_style='concave', spokes=8)
    S['materials'] = base_mats((0.72, 0.0, 0.03), accent=(0.92, 0.92, 0.93), second=(0.03, 0.03, 0.033), wheel=(0.85, 0.85, 0.86), wheel_metal=0.3)
    S['geo'] = dict(cap_bulge=(0.05, 0.03), arch_gap=0.05, keys=[
        K(1.98, 0.76, 0.24, 0.44, 0.78, 0.68, 0.84, tuck=0.06, crown=0.0),
        K(1.92, 0.86, 0.22, 0.45, 0.84, 0.77, 0.90, tuck=0.05, crown=0.01),
        K(1.68, 1.00, 0.20, 0.47, 0.91, 0.84, 0.96, tuck=0.04, crown=0.0),
        K(1.42, 1.03, 0.20, 0.48, 0.95, 0.83, 1.00, tuck=0.04, crown=0.0, gh=0.25),
        K(1.08, 0.99, 0.20, 0.49, 0.98, 0.840, 1.205, tuck=0.05, crown=0.02, cab=0.55, rw=0.600),
        K(0.74, 0.94, 0.20, 0.50, 0.99, 0.845, 1.385, tuck=0.05, crown=0.035, cab=0.85, rw=0.630),
        K(0.38, 0.93, 0.20, 0.50, 1.00, 0.845, 1.455, tuck=0.05, crown=0.04, cab=1.00, rw=0.645),
        K(-0.40, 0.94, 0.21, 0.51, 1.02, 0.850, 1.465, tuck=0.05, crown=0.04, cab=1.00, rw=0.650),
        K(-1.02, 1.00, 0.22, 0.52, 1.04, 0.840, 1.425, tuck=0.05, crown=0.04, cab=0.90, rw=0.645),
        K(-1.36, 1.02, 0.24, 0.53, 1.05, 0.830, 1.365, tuck=0.05, crown=0.03, cab=0.60, rw=0.635),
        K(-1.72, 0.96, 0.28, 0.56, 1.02, 0.72, 1.26, tuck=0.05, crown=0.02, gh=0.28),
        K(-1.93, 0.88, 0.31, 0.58, 0.97, 0.66, 1.10, tuck=0.05, crown=0.0, gh=0.25),
    ])
    S['mat_fn'] = c07_mat
    S['extras'] = [c07_extras]
    return S

def c08_mat(S, x, y, z, u):
    if u > 4.35 and -1.45 < y < 1.15:
        if y > 0.62:
            return 'glass' if (u > 5.0 and y < 1.10) else 'paint'
        if y < -0.92:
            return 'glass' if (u > 4.70 and y > -1.40) else 'paint'
        if u < 5.85 and (-0.86 < y < -0.10 or -0.04 < y < 0.58):
            return 'glass'
        return 'paint'
    if u == -1.0:
        return 'second' if z < 0.34 else 'paint'
    if u == -2.0:
        return 'second' if z < 0.40 else 'paint'
    if u < 1.2:
        return 'second'
    return 'paint'

def c08_extras(part, S, b):
    rally_common(part, S, b, 2.25, -2.25, 1.42, -2.0, 1.2)
    C.mirrors(part, S, b, 0.98, 0.98, mat='second', size=(0.06, 0.11, 0.06))
    # tall boot wing on stalks
    C.gt_wing(part, S, b, -1.98, 1.24, 1.60, 0.30, aoa=6, swan=False, mat='second', plate_mat='second', stalk_x=0.45, mount_y=-1.95)
    C.diffuser(part, S, b, -2.24, 0.22, 1.30, fins=4, mat='second')
    C.exhausts(part, S, b, [(0.50, -2.27, 0.30), (0.62, -2.27, 0.30)], rad=0.042)
    # hexagon grille, LED bar in the lower bumper, bonnet scoop
    C.cap_plate(part, b, 'front', [(0.0, 0.42), (0.46, 0.42), (0.52, 0.52), (0.44, 0.60), (0.0, 0.61)], 'grille', lift=0.004)
    C.cap_plate(part, b, 'front', [(0.0, 0.24), (0.60, 0.24), (0.58, 0.36), (0.0, 0.36)], 'grille', lift=0.004)
    V, F = L.box((0, b.cap_y('front', 0, 0.30) + 0.03, 0.30), (0.80, 0.05, 0.05)); part.add(V, F, 'second', smooth=False)
    V, F = L.box((0, b.cap_y('front', 0, 0.30) + 0.056, 0.30), (0.76, 0.006, 0.03)); part.add(V, F, 'head', smooth=False)
    V, F = L.ellipsoid((0, 1.52, 0.90), (0.24, 0.34, 0.06), 16, 8); part.add(V, F, 'paint')
    V, F = L.ellipsoid((0, 1.84, 0.91), (0.17, 0.02, 0.035), 10, 6); part.add(V, F, 'vent')
    for s in (1, -1):
        C.patch(part, b, s, 2.24, 1.92, lambda y: 4.00 + (2.24 - y) * 1.3, lambda y: 4.40 + (2.24 - y) * 1.0, 'lamp', lift=0.012, ny=10, nu=5)
        C.ribbon_on(part, b, [(2.24 - t * 0.30, 4.30 + t * 0.35) for t in np.linspace(0, 1, 8)], s, 0.012, 'head', lift=0.012)
        # black and grey zig-zag camo bands
        C.patch_side(part, b, s, 2.10, 1.70, 0.30, lambda y: 0.50 + (2.10 - y) * 0.5, 'second', lift=0.004, ny=10, nz=5)
        for y0 in (0.88, 0.38, -0.12, -0.56):
            y1 = max(y0 - 0.36, -0.88)
            C.patch_side(part, b, s, y0, y1, lambda y, a=y0: 0.30 + (a - y) * 0.6, lambda y, a=y0: min(0.92, 0.62 + (a - y) * 0.6), 'second', lift=0.004, ny=14, nz=6)
        C.patch_side(part, b, s, -0.85, -1.95, lambda y: max(0.74, 0.92 - (-0.85 - y) * 0.15), lambda y: 0.94, 'second', lift=0.004, ny=14, nz=4)
        C.patch(part, b, s, -2.10, -2.25, lambda y: 4.00, lambda y: 4.40, 'tail', lift=0.012, ny=8, nu=5)
        for yy in (0.90, -0.90):
            C.patch_side(part, b, s, yy + 0.004, yy - 0.004, 0.32, 0.88, 'vent', lift=0.002, ny=2, nz=10)
    C.patch_top(part, b, 2.12, 1.15, 0.10, 0.26, 'second', lift=0.004, ny=24, nx=3)
    C.cap_plate(part, b, 'rear', [(0.0, 0.56), (0.20, 0.56), (0.20, 0.68), (0.0, 0.68)], 'second', lift=0.004)
    tail_corners(part, b, [(0.42, 0.74), (0.82, 0.74), (0.84, 0.86), (0.48, 0.84)])
    C.cap_plate(part, b, 'rear', [(0.0, 0.40), (0.86, 0.40), (0.86, 0.46), (0.0, 0.46)], 'second', lift=0.005)
    S['headlamps'] = [(0.68, 2.16, 0.66), (-0.68, 2.16, 0.66)]

def c08():
    S = dict(CLS['rally'])
    S.update(cls='rally', len=4.5, rim_style='concave', spokes=10)
    S['materials'] = base_mats((0.80, 0.50, 0.05), accent=(0.30, 0.30, 0.31), second=(0.03, 0.03, 0.033), wheel=(0.36, 0.25, 0.12), wheel_metal=0.7)
    S['materials']['paint'].update(metal=0.08, rough=0.34, coat=0.6)
    S['geo'] = dict(cap_bulge=(0.06, 0.04), arch_gap=0.05, keys=[
        K(2.25, 0.82, 0.22, 0.38, 0.62, 0.68, 0.66, tuck=0.05, crown=0.0),
        K(2.16, 0.90, 0.20, 0.42, 0.70, 0.76, 0.76, tuck=0.05, crown=0.0),
        K(1.90, 0.95, 0.19, 0.46, 0.78, 0.80, 0.84, tuck=0.05, crown=0.0),
        K(1.40, 0.97, 0.20, 0.48, 0.84, 0.80, 0.90, tuck=0.05, crown=0.01),
        K(1.15, 0.96, 0.20, 0.48, 0.88, 0.78, 0.96, tuck=0.05, crown=0.02, gh=0.25),
        K(0.85, 0.95, 0.20, 0.48, 0.90, 0.75, 1.28, tuck=0.05, crown=0.04, gh=0.38),
        K(0.45, 0.95, 0.20, 0.48, 0.91, 0.72, 1.45, tuck=0.05, crown=0.05, gh=0.40),
        K(-0.70, 0.96, 0.21, 0.49, 0.92, 0.72, 1.44, tuck=0.05, crown=0.05, gh=0.40),
        K(-1.15, 0.97, 0.22, 0.50, 0.93, 0.72, 1.24, tuck=0.05, crown=0.04, gh=0.30),
        K(-1.50, 0.97, 0.23, 0.51, 0.94, 0.76, 1.02, tuck=0.05, crown=0.02, gh=0.20),
        K(-1.95, 0.95, 0.25, 0.53, 0.95, 0.80, 0.99, tuck=0.05, crown=0.01),
        K(-2.25, 0.86, 0.30, 0.56, 0.92, 0.72, 0.96, tuck=0.05, crown=0.0),
    ])
    S['mat_fn'] = c08_mat
    S['extras'] = [c08_extras]
    return S

CARS['c07'] = finish(c07())
CARS['c08'] = finish(c08())

# ============================================================ formula cars
import formula as FM

FORMULA_KEYS = [
    K(2.56, 0.10, 0.10, 0.12, 0.20, 0.08, 0.24, tuck=0.02, crown=0.0),
    K(2.20, 0.13, 0.12, 0.15, 0.27, 0.11, 0.33, tuck=0.02, crown=0.01),
    K(1.60, 0.19, 0.13, 0.20, 0.40, 0.16, 0.48, tuck=0.02, crown=0.02),
    K(1.10, 0.25, 0.10, 0.24, 0.50, 0.22, 0.60, tuck=0.03, crown=0.02),
    K(0.70, 0.30, 0.08, 0.24, 0.54, 0.24, 0.66, tuck=0.03, crown=0.02),
    K(0.50, 0.66, 0.08, 0.30, 0.52, 0.25, 0.66, tuck=0.04, crown=0.02, gh=0.55),
    K(0.10, 0.72, 0.08, 0.30, 0.54, 0.24, 0.92, tuck=0.04, crown=0.03, gh=0.40),
    K(-0.40, 0.66, 0.08, 0.30, 0.52, 0.22, 0.88, tuck=0.04, crown=0.03, gh=0.40),
    K(-1.00, 0.46, 0.08, 0.28, 0.46, 0.18, 0.76, tuck=0.04, crown=0.02, gh=0.45),
    K(-1.60, 0.26, 0.08, 0.24, 0.40, 0.14, 0.60, tuck=0.03, crown=0.01, gh=0.45),
    K(-2.10, 0.16, 0.10, 0.22, 0.36, 0.10, 0.48, tuck=0.02, crown=0.0),
    K(-2.30, 0.12, 0.14, 0.22, 0.32, 0.08, 0.40, tuck=0.02, crown=0.0),
]

def formula_mat_factory(lower='carbon', accent_band=None):
    def f(S, x, y, z, u):
        if u == -1.0 or u == -2.0:
            return 'carbon'
        if u < 1.4:
            return lower
        if accent_band and accent_band(x, y, z, u):
            return 'stripe'
        return 'paint'
    return f

def c09_extras(part, S, b):
    # gold pin-stripe along the nose and engine cover, gold number panel on the nose
    C.patch_top(part, b, 2.40, 1.10, 0.0, 0.025, 'stripe', lift=0.004, ny=20, nx=2)
    C.patch_top(part, b, -0.10, -1.90, 0.0, 0.03, 'stripe', lift=0.004, ny=20, nx=2)
    for s in (1, -1):
        C.patch_side(part, b, s, 0.35, -0.70, 0.40, 0.44, 'stripe', lift=0.004, ny=12, nz=2)

def c10_extras(part, S, b):
    C.patch_top(part, b, 2.45, 1.70, 0.0, 0.10, 'stripe', lift=0.004, ny=14, nx=3)
    for s in (1, -1):
        C.patch_side(part, b, s, 2.30, 0.80, lambda y: 0.16 + (2.30 - y) * 0.10, lambda y: 0.24 + (2.30 - y) * 0.16, 'stripe', lift=0.004, ny=20, nz=3)
    for s in (1, -1):
        C.patch_side(part, b, s, 0.45, -0.95, lambda y: 0.30 + (0.45 - y) * 0.08, lambda y: 0.42 + (0.45 - y) * 0.08, 'stripe', lift=0.004, ny=16, nz=3)
        C.patch_side(part, b, s, -0.30, -1.70, lambda y: 0.62 - (-0.30 - y) * 0.06, lambda y: 0.70 - (-0.30 - y) * 0.06, 'stripe', lift=0.004, ny=14, nz=2)

def formula_car(paint, accent, wheel, extras, helmet):
    S = dict(CLS['formula'])
    S.update(cls='formula', len=5.4, rim_style='concave', spokes=10)
    S['materials'] = base_mats(paint, accent=accent, wheel=wheel, wheel_metal=0.4)
    S['materials']['helmet'] = dict(color=lin(helmet), metal=0.3, rough=0.2, coat=1.0)
    S['helmet_mat'] = 'helmet'
    S['geo'] = dict(cap_bulge=(0.03, 0.02), keys=FORMULA_KEYS)
    S['mat_fn'] = formula_mat_factory()
    S['extras'] = [extras]
    S['builder'] = FM.build_formula
    S['headlamps'] = [(0.12, 2.50, 0.20), (-0.12, 2.50, 0.20)]
    return S

def c09():
    return formula_car((0.03, 0.20, 0.10), (0.85, 0.66, 0.25), (0.05, 0.05, 0.055), c09_extras, (0.85, 0.66, 0.25))

def c10():
    return formula_car((0.92, 0.92, 0.93), (1.0, 0.42, 0.02), (0.05, 0.05, 0.055), c10_extras, (1.0, 0.42, 0.02))

CARS['c09'] = finish(c09())
CARS['c10'] = finish(c10())
