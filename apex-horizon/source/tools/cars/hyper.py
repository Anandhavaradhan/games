"""Mid-engine hypercar builder: low tub + teardrop canopy + front fender pods + rear haunches."""
import math
import numpy as np
import carlib as L
import coupe as C

def offset_build(part, body, xoff, mat_fn, cut_fn=None, mirror=True):
    tmp = L.Part()
    body.build(tmp, lambda x, y, z, u, s: mat_fn(x + xoff, y, z, u),
               (lambda x, y, z, u: cut_fn(x + xoff, y, z, u)) if cut_fn else None, signed=True)
    V = [(v[0] + xoff, v[1], v[2]) for v in tmp.verts]
    part.add(V, tmp.faces, tmp.mats)
    if mirror:
        tmp2 = L.Part()
        body.build(tmp2, lambda x, y, z, u, s: mat_fn(-(x + xoff), y, z, u),
                   (lambda x, y, z, u: cut_fn(-(x + xoff), y, z, u)) if cut_fn else None, signed=True)
        V = [(-(v[0] + xoff), v[1], v[2]) for v in tmp2.verts]
        F = [tuple(reversed(f)) for f in tmp2.faces]
        part.add(V, F, tmp2.mats)

def outer_x(body, xoff, y, z):
    return xoff + body.half_width_at(y, z)

def wells(part, S, ay, inner, outer_fn, arch_r, lip_mat='paint', lip=0.016):
    r = S['r']
    for side in (1, -1):
        V = []; F = []
        angs = np.linspace(math.radians(-25), math.radians(205), 26)
        for a in angs:
            for xx in (inner, outer_fn(ay + arch_r * math.cos(a), r + arch_r * max(math.sin(a), 0.3)) - 0.01):
                V.append((side * xx, ay + arch_r * math.cos(a), r + arch_r * math.sin(a)))
        for i in range(len(angs) - 1):
            a = i * 2
            F.append((a, a + 2, a + 3, a + 1) if side > 0 else (a, a + 1, a + 3, a + 2))
        part.add(V, F, 'well')
        V = [(side * inner, ay, r - arch_r * 0.42)] + [(side * inner, ay + arch_r * math.cos(a), r + arch_r * math.sin(a)) for a in angs]
        F = [(0, i + 1, i + 2) if side < 0 else (0, i + 2, i + 1) for i in range(len(angs) - 1)]
        part.add(V, F, 'well', smooth=False)
        pts = []
        for a in np.linspace(math.radians(-8), math.radians(188), 40):
            yy = ay + arch_r * math.cos(a); zz = r + arch_r * math.sin(a)
            hw = outer_fn(yy, zz)
            if hw < inner + 0.05:
                continue
            pts.append((side * (hw - 0.01), yy, zz))
        if len(pts) > 3:
            Vt, Ft = L.tube(pts, lip, sides=8)
            part.add(Vt, Ft, lip_mat)

def build_hyper(part, S):
    G = S['geo']
    wb = S['wb']; r = S['r']
    axles = [wb / 2, -wb / 2]
    arch_r = r + G.get('arch_gap', 0.035)
    track = {wb / 2: S['tf'] / 2, -wb / 2: S['tr'] / 2}
    tyre_w = {wb / 2: S['tw_f'], -wb / 2: S['tw_r']}
    def arch_cut(x, y, z, u):
        for ay in axles:
            inner = track[ay] - tyre_w[ay] / 2 - 0.06
            if abs(x) > inner and (y - ay) ** 2 + (z - r) ** 2 < arch_r ** 2:
                return True
        return False
    mat = S['mat_fn']
    bodies = {}
    tub = L.Body(G['tub'], ns=150, per_seg=8, cap_bulge=G.get('cap_bulge', (0.05, 0.03)))
    extra = G.get('cuts', [])
    tub.build(part, lambda x, y, z, u, s: mat(S, 'tub', x, y, z, u),
              lambda x, y, z, u: arch_cut(x, y, z, u) or any(fn(S, 'tub', x, y, z, u) for fn in extra))
    bodies['tub'] = tub
    can = L.Body(G['canopy'], ns=120, per_seg=8, cap_bulge=(0.02, 0.02))
    can.build(part, lambda x, y, z, u, s: mat(S, 'canopy', x, y, z, u))
    bodies['canopy'] = can
    for key in ('pod_f', 'pod_r'):
        if key in G:
            xoff, keys = G[key]
            b = L.Body(keys, ns=90, per_seg=6, cap_bulge=(0.03, 0.03))
            offset_build(part, b, xoff, lambda x, y, z, u, k=key: mat(S, k, x, y, z, u), arch_cut)
            bodies[key] = (xoff, b)
    S['_bodies'] = bodies
    S['_body'] = tub
    # wells use the widest of tub and pods at each point
    def outer(y, z):
        o = tub.half_width_at(y, z)
        for key in ('pod_f', 'pod_r'):
            if key in bodies:
                xoff, b = bodies[key]
                hw = b.half_width_at(y, z)
                if hw > 0.02:
                    o = max(o, xoff + hw)
        return o
    for ay in axles:
        wells(part, S, ay, track[ay] - tyre_w[ay] / 2 - 0.06, outer, arch_r, lip_mat=G.get('lip_mat', 'paint'))
    for fn in S.get('extras', []):
        fn(part, S, bodies)
    return tub
