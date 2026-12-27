"""Open-wheel single seater builder: lofted chassis with sidepods, wings, halo, suspension."""
import math
import numpy as np
import carlib as L
import coupe as C


def _tube(part, a, b, rad, mat, flat=1.0):
    P = np.array([a, b], dtype=float)
    t = np.linspace(0, 1, 6)
    Q = np.array([P[0] + (P[1] - P[0]) * k for k in t])
    V, F = L.tube(Q, rad, 8)
    if flat != 1.0:
        c = (P[0] + P[1]) / 2
        V = [(v[0], v[1], c[2] + (v[2] - c[2]) * flat) if False else (v[0], v[1], v[2]) for v in V]
    part.add(V, F, mat)


def build_formula(part, S):
    G = S['geo']
    body = L.Body(G['keys'], ns=G.get('ns', 160), per_seg=8, cap_bulge=G.get('cap_bulge', (0.03, 0.02)))
    S['_body'] = body
    mat = S['mat_fn']
    body.build(part, lambda x, y, z, u, s: mat(S, x, y, z, u), None)
    wb, r = S['wb'], S['r']
    fy, ry = wb / 2, -wb / 2
    acc = S.get('accent_mat', 'stripe')

    # floor / plank
    V, F = L.plate([(1.25, 0.0), (-2.35, 0.0), (-2.35, 0.022), (1.25, 0.022)], 0.0, 1.48)
    V = [(v[0], v[1], v[2] + 0.045) for v in V]
    part.add(V, F, 'carbon', smooth=False)
    for s in (1, -1):
        V, F = L.plate([(1.2, 0.045), (-1.45, 0.045), (-1.45, 0.20), (0.9, 0.16)], s * 0.745, 0.012)
        part.add(V, F, 'carbon', smooth=False)

    # front wing: main plane, three flaps, endplates
    yw = S.get('fw_y', 2.62)
    V, F = L.wing((0, yw, 0.085), 1.86, 0.26, 3, thick=0.9); part.add(V, F, 'carbon')
    for k in range(3):
        V, F = L.wing((0, yw - 0.18 - k * 0.07, 0.115 + k * 0.045), 1.84, 0.13, 14 + k * 9, thick=0.7)
        part.add(V, F, acc if k == 2 else 'paint')
    for s in (1, -1):
        V, F = L.plate([(yw + 0.04, 0.05), (yw - 0.46, 0.05), (yw - 0.46, 0.30), (yw - 0.10, 0.26)], s * 0.935, 0.012)
        part.add(V, F, acc, smooth=False)
    # nose pylons
    for s in (1, -1):
        V, F = L.plate([(yw - 0.02, 0.10), (yw - 0.32, 0.10), (yw - 0.40, 0.26), (yw - 0.15, 0.24)], s * 0.10, 0.01)
        part.add(V, F, 'carbon', smooth=False)

    # rear wing: main plane + flap, big endplates, beam wing, central pylon
    yr = S.get('rw_y', -2.36)
    V, F = L.wing((0, yr, 0.84), 1.00, 0.30, 6, thick=0.9); part.add(V, F, 'carbon')
    V, F = L.wing((0, yr - 0.24, 0.94), 1.00, 0.16, 32, thick=0.8); part.add(V, F, 'paint')
    for s in (1, -1):
        V, F = L.plate([(yr + 0.10, 0.36), (yr - 0.48, 0.36), (yr - 0.48, 1.06), (yr + 0.02, 1.02)], s * 0.505, 0.014)
        part.add(V, F, acc, smooth=False)
        V, F = L.plate([(yr - 0.30, 0.98), (yr - 0.48, 0.98), (yr - 0.48, 1.06), (yr - 0.30, 1.05)], s * 0.513, 0.004)
        part.add(V, F, acc, smooth=False)
    V, F = L.wing((0, yr - 0.06, 0.44), 0.90, 0.18, 4, thick=0.8); part.add(V, F, 'carbon')
    V, F = L.plate([(yr + 0.30, 0.48), (yr - 0.10, 0.48), (yr - 0.18, 0.86), (yr + 0.06, 0.86)], 0.0, 0.02)
    part.add(V, F, 'carbon', smooth=False)
    # rain light
    V, F = L.box((0, yr - 0.36, 0.40), (0.10, 0.02, 0.05)); part.add(V, F, 'tail', smooth=False)
    S['rain_light'] = (0, yr - 0.38, 0.40)

    # halo
    hp = []
    for a in np.linspace(-math.pi * 0.95, math.pi * 0.95, 26):
        hp.append((0.26 * math.sin(a), 0.48 + 0.30 * math.cos(a) * -1, 0.86 + 0.02 * math.cos(a)))
    hp = [(0.0, 0.98, 0.64), (0.0, 0.90, 0.82)] + [p for p in hp if p[1] < 0.80]
    V, F = L.tube(np.array(hp), 0.024, 8)
    part.add(V, F, acc)
    for s in (1, -1):
        V, F = L.tube(np.array([(s * 0.255, 0.30, 0.84), (s * 0.29, 0.22, 0.66)]), 0.02, 8); part.add(V, F, acc)

    # driver: helmet and shoulders
    V, F = L.ellipsoid((0, 0.42, 0.80), (0.12, 0.14, 0.13), 20, 12); part.add(V, F, S.get('helmet_mat', 'stripe'))
    V, F = L.ellipsoid((0, 0.49, 0.82), (0.105, 0.07, 0.04), 16, 8); part.add(V, F, 'glass')
    # airbox and shark fin
    V, F = L.ellipsoid((0, 0.08, 0.98), (0.11, 0.05, 0.08), 16, 8); part.add(V, F, 'vent')
    V, F = L.plate([(0.02, 1.02), (-1.85, 0.76), (-1.95, 0.64), (-0.20, 0.86)], 0.0, 0.012)
    part.add(V, F, 'paint', smooth=False)

    # mirrors on stalks at the sidepod front
    for s in (1, -1):
        V, F = L.ellipsoid((s * 0.52, 0.66, 0.74), (0.07, 0.035, 0.035), 12, 6); part.add(V, F, 'paint')
        V, F = L.tube(np.array([(s * 0.30, 0.66, 0.62), (s * 0.46, 0.66, 0.72)]), 0.008, 6); part.add(V, F, 'carbon')

    # suspension: wishbones + push rods + track rods
    for ay, tr in ((fy, S['tf'] / 2), (ry, S['tr'] / 2)):
        hub_x = tr - (S['tw_f'] if ay > 0 else S['tw_r']) / 2 - 0.02
        chx = body.half_width_at(ay if ay > 0 else ay + 0.4, 0.40) * 0.9 if ay > 0 else 0.22
        chx = max(chx, 0.12)
        for s in (1, -1):
            for zc, zh in ((0.30, r - 0.10), (0.48, r + 0.10)):
                for dy in (0.18, -0.18):
                    _tube(part, (s * chx, ay + dy, zc), (s * hub_x, ay, zh), 0.016, 'carbon')
            _tube(part, (s * chx, ay + 0.05, zc + 0.02), (s * hub_x, ay + 0.06, r), 0.012, 'carbon')

    # cockpit opening
    C.patch_top(part, body, 0.92, 0.18, 0.0, lambda y: 0.21 - (0.92 - y) * 0.02, 'vent', lift=0.004, ny=12, nx=4)
    for ex in S.get('extras', []):
        ex(part, S, body)
