"""Closed-wheel body builder (hypercars, GT3, rally) on top of carlib."""
import math
import numpy as np
import carlib as L

def in_box(v, lo, hi):
    return lo <= v <= hi

def build_coupe(part, S):
    G = S['geo']
    body = L.Body(G['keys'], ns=G.get('ns', 170), per_seg=8, cap_bulge=G.get('cap_bulge', (0.04, 0.03)))
    S['_body'] = body
    wb = S['wb']; r = S['r']
    axles = [wb / 2, -wb / 2]
    arch_r = r + G.get('arch_gap', 0.055)
    track = {wb / 2: S['tf'] / 2, -wb / 2: S['tr'] / 2}
    tyre_w = {wb / 2: S['tw_f'], -wb / 2: S['tw_r']}

    extra_cuts = G.get('cuts', [])
    def cut(x, y, z, u):
        for fn in extra_cuts:
            if fn(S, x, y, z, u):
                return True
        for ay in axles:
            inner = track[ay] - tyre_w[ay] / 2 - 0.07
            if x > inner and (y - ay) ** 2 + (z - r) ** 2 < arch_r ** 2 and z < r + arch_r:
                return True
        return False

    mat = S['mat_fn']
    body.build(part, lambda x, y, z, u, s: mat(S, x, y, z, u), cut)

    # wheel wells: inner arc shell + inner wall, and a rolled arch lip
    for ay in axles:
        inner = track[ay] - tyre_w[ay] / 2 - 0.07
        for side in (1, -1):
            V = []; F = []
            angs = np.linspace(math.radians(-25), math.radians(205), 26)
            xs = [inner, body.half_width_at(ay, r + arch_r * 0.6) - 0.01]
            for a in angs:
                for xx in xs:
                    V.append((side * xx, ay + arch_r * math.cos(a), r + arch_r * math.sin(a)))
            for i in range(len(angs) - 1):
                a = i * 2
                F.append((a, a + 2, a + 3, a + 1) if side > 0 else (a, a + 1, a + 3, a + 2))
            part.add(V, F, 'well')
            # inner wall (half disc)
            V = [(side * inner, ay, r - arch_r * 0.42)] + [(side * inner, ay + arch_r * math.cos(a), r + arch_r * math.sin(a)) for a in angs]
            F = [(0, i + 1, i + 2) if side < 0 else (0, i + 2, i + 1) for i in range(len(angs) - 1)]
            part.add(V, F, 'well', smooth=False)
            # lip
            pts = []
            for a in np.linspace(math.radians(-8), math.radians(188), 40):
                yy = ay + arch_r * math.cos(a); zz = r + arch_r * math.sin(a)
                hw = body.half_width_at(yy, zz)
                if hw < 0.3:
                    continue
                pts.append((side * (hw - 0.012), yy, zz))
            if len(pts) > 3:
                Vt, Ft = L.tube(pts, G.get('lip', 0.018), sides=8)
                part.add(Vt, Ft, G.get('lip_mat', 'paint'))
    for fn in S.get('extras', []):
        fn(part, S, body)
    return body

# ---------------------------------------------------------------- common extras
def splitter(part, S, body, y, z, w, depth, mat='carbon'):
    # sits mostly under the nose: only a lip of about a quarter of its depth shows ahead of the bumper
    # the nose curls back toward the ground, so find where the body really starts at splitter height and let only a
    # short lip show ahead of it, no wider than the bumper there (a flat tray poking out reads as a bolted-on plank)
    import numpy as _np
    zq = z + 0.07
    yf = None
    for yy in _np.linspace(y + 0.5, y - 1.2, 120):
        if body.half_width_at(yy, zq) > 0.25:
            yf = yy
            break
    if yf is None:
        yf = y - depth * 0.12
    front = min(y + depth * 0.12, yf + 0.06)
    hw = max(body.half_width_at(yf - 0.15, zq), body.half_width_at(yf - 0.35, zq))
    ww = min(w * 0.96, max(2 * hw * 0.98, 0.4))
    V, F = L.box((0, front - depth / 2, z), (ww, depth, 0.022))
    part.add(V, F, mat, smooth=False)

def side_skirts(part, S, body, y0, y1, z, mat='carbon', out=0.0):
    for s in (1, -1):
        hw = max(body.half_width_at((y0 + y1) / 2, z + 0.06), 0.5) + out
        V, F = L.box((s * (hw - 0.03), (y0 + y1) / 2, z), (0.09, y0 - y1, 0.07))
        part.add(V, F, mat, smooth=False)

def mirrors(part, S, body, y, z, mat='paint', size=(0.075, 0.12, 0.06)):
    for s in (1, -1):
        hw = body.half_width_at(y, z - 0.06)
        c = (s * (hw + 0.07), y, z)
        V, F = L.ellipsoid(c, size, 16, 10)
        part.add(V, F, mat)
        V, F = L.tube([(s * (hw - 0.05), y + 0.02, z - 0.07), (s * (hw + 0.03), y + 0.0, z - 0.02)], 0.012, 6)
        part.add(V, F, 'carbon')
        # mirror glass on the back face
        V, F = L.ellipsoid((c[0], y - size[1] * 0.78, z), (size[0] * 0.85, 0.01, size[2] * 0.8), 12, 6)
        part.add(V, F, 'chrome')

def gt_wing(part, S, body, y, z, span, chord, aoa=9, swan=True, mat='carbon', plate_mat='carbon', stalk_x=0.38, mount_y=None, mount_z=None, two_el=False):
    V, F = L.wing((0, y, z), span, chord, aoa, thick=0.9)
    part.add(V, F, mat)
    if two_el:
        V, F = L.wing((0, y - chord * 0.85, z + chord * 0.32), span, chord * 0.45, aoa + 22, thick=0.8)
        part.add(V, F, mat)
    ep = [(y + 0.05, z + 0.06), (y - chord - 0.06, z + 0.12), (y - chord - 0.07, z - 0.08), (y + 0.0, z - 0.10)]
    for s in (1, -1):
        V, F = L.plate(ep, s * (span / 2 + 0.006), 0.012)
        part.add(V, F, plate_mat, smooth=False)
    my = mount_y if mount_y is not None else y + 0.30
    mz = mount_z if mount_z is not None else body.top_z_at(my, stalk_x) - 0.01
    for s in (1, -1):
        if swan:
            pts = [(s * stalk_x, my, mz), (s * stalk_x, my - 0.05, mz + (z - mz) * 0.55), (s * stalk_x, y + 0.05, z + 0.12),
                   (s * stalk_x, y - chord * 0.35, z + 0.10), (s * stalk_x, y - chord * 0.5, z + 0.035)]
        else:
            pts = [(s * stalk_x, my, mz), (s * stalk_x, y - chord * 0.3, z - 0.01)]
        P = np.array(pts)
        # resample smooth
        t = np.linspace(0, len(P) - 1, 24)
        Q = np.array([np.interp(t, np.arange(len(P)), P[:, k]) for k in range(3)]).T
        V, F = L.tube(Q, 0.022, 8)
        V = [(v[0] + (v[0] - s * stalk_x) * -0.5, v[1], v[2]) for v in V]  # flatten sideways
        part.add(V, F, 'carbon_dark')

def diffuser(part, S, body, y_tail, z, width, fins=5, mat='carbon'):
    V, F = L.box((0, y_tail + 0.18, z + 0.02), (width, 0.42, 0.02), rot=(math.radians(-12), 0, 0))
    part.add(V, F, mat, smooth=False)
    for k in range(fins):
        x = -width / 2 + width * (k + 0.5) / fins
        V, F = L.plate([(y_tail + 0.40, z - 0.01), (y_tail - 0.03, z + 0.06), (y_tail - 0.03, z + 0.20), (y_tail + 0.40, z + 0.05)], x, 0.012)
        part.add(V, F, mat, smooth=False)

def exhausts(part, S, body, pts, rad=0.045, mat='chrome'):
    for (x, y, z) in pts:
        V, F = L.lathe([(rad, -0.08), (rad, 0.05), (rad - 0.006, 0.05), (rad - 0.006, -0.06), (0.0, -0.06)], n=20)
        # lathe is about X; rotate so its axis runs along Y
        V = [(x + v[1], y + v[0], z + v[2]) for v in V]
        part.add(V, F, mat)

def ribbon_on(part, body, pts_yu, side, width, mat, lift=0.006):
    P = []; N = []
    for (y, u) in pts_yu:
        p = body.surface_at(y, u, side); n = body.normal_at(y, u, side)
        P.append(p + n * lift); N.append(n)
    V, F = L.ribbon(P, N, width, 0.004)
    part.add(V, F, mat, smooth=False)

def canards(part, S, body, y, z, n=2, mat='carbon'):
    for s in (1, -1):
        for k in range(n):
            hw = body.half_width_at(y - k * 0.06, z + k * 0.09)
            V, F = L.box((s * (hw + 0.02), y - k * 0.05, z + k * 0.09), (0.12, 0.16, 0.012), rot=(math.radians(-10), 0, s * math.radians(-12)))
            part.add(V, F, mat, smooth=False)

# ---------------------------------------------------------------- conforming patches (decals, lamps, glass shapes)
def _ring_at(body, y):
    sy = body.sy
    i = int(np.clip(np.searchsorted(-sy, -y), 1, body.ns - 1))
    a = (sy[i - 1] - y) / (sy[i - 1] - sy[i] + 1e-9)
    a = min(max(a, 0.0), 1.0)
    return body.half[i - 1] * (1 - a) + body.half[i] * a

def surf_u(body, y, u, side=1):
    ring = _ring_at(body, y)
    k = np.clip(u * body.per_seg, 0, body.m - 1.001)
    k0 = int(k); f = k - k0
    x, z = ring[k0] * (1 - f) + ring[k0 + 1] * f
    return np.array([side * x, y, z])

def u_of_z(body, y, z, umin=1.0, umax=4.3):
    """Section parameter on the outer side where height equals z (searching u in [umin, umax])."""
    ring = _ring_at(body, y)
    us = np.linspace(umin, umax, 200)
    best = None
    for uu in us:
        k = min(uu * body.per_seg, body.m - 1.001); k0 = int(k); f = k - k0
        zz = ring[k0][1] * (1 - f) + ring[k0 + 1][1] * f
        if best is None or abs(zz - z) < best[0]:
            best = (abs(zz - z), uu)
    return best[1]

def u_of_x_top(body, y, x, umin=4.0):
    ring = _ring_at(body, y)
    us = np.linspace(umin, 7.0, 240)
    best = None
    for uu in us:
        k = min(uu * body.per_seg, body.m - 1.001); k0 = int(k); f = k - k0
        xx = ring[k0][0] * (1 - f) + ring[k0 + 1][0] * f
        if best is None or abs(xx - x) < best[0]:
            best = (abs(xx - x), uu)
    return best[1]

def _norm(body, y, u, side):
    a = surf_u(body, y + 0.01, u, side) - surf_u(body, y - 0.01, u, side)
    b = surf_u(body, y, min(u + 0.03, 7.0), side) - surf_u(body, y, max(u - 0.03, 0.0), side)
    n = np.cross(a, b) * side
    n = n / (np.linalg.norm(n) + 1e-9)
    p = surf_u(body, y, u, side)
    if np.dot(n, p - np.array([0, y, 0.55])) < 0:
        n = -n
    return n

def _orient(V, ny, nu, body, side):
    F = []
    for i in range(ny - 1):
        for k in range(nu - 1):
            q = (i * nu + k, i * nu + k + 1, (i + 1) * nu + k + 1, (i + 1) * nu + k)
            a, b, c2 = np.array(V[q[0]]), np.array(V[q[1]]), np.array(V[q[2]])
            n = np.cross(b - a, c2 - a)
            p = (a + c2) / 2
            out = p - np.array([0, 0, 0.45])
            F.append(q if np.dot(n, out) >= 0 else q[::-1])
    return F

def patch(part, body, side, y0, y1, u0f, u1f, mat, lift=0.004, ny=28, nu=10, thick=0.0):
    """Surface-hugging patch over y in [y0,y1], u in [u0f(y), u1f(y)] (functions or constants)."""
    f0 = u0f if callable(u0f) else (lambda y, c=u0f: c)
    f1 = u1f if callable(u1f) else (lambda y, c=u1f: c)
    V = []
    ys = np.linspace(y0, y1, ny)
    for y in ys:
        a, b = f0(y), f1(y)
        for t in np.linspace(0, 1, nu):
            u = a + (b - a) * t
            V.append(surf_u(body, y, u, side) + _norm(body, y, u, side) * lift)
    F = _orient(V, ny, nu, body, side)
    part.add(V, F, mat, fixed=True)
    return V

def patch_top(part, body, y0, y1, x0f, x1f, mat, lift=0.004, ny=60, nx=4, sides=(1, -1)):
    """Patch on the top surface between |x| = x0(y) and x1(y) (stripes)."""
    f0 = x0f if callable(x0f) else (lambda y, c=x0f: c)
    f1 = x1f if callable(x1f) else (lambda y, c=x1f: c)
    for side in sides:
        V = []
        ys = np.linspace(y0, y1, ny)
        for y in ys:
            for t in np.linspace(0, 1, nx):
                x = f0(y) + (f1(y) - f0(y)) * t
                u = u_of_x_top(body, y, x)
                V.append(surf_u(body, y, u, side) + _norm(body, y, u, side) * lift)
        F = _orient(V, ny, nx, body, side)
        part.add(V, F, mat, fixed=True)

def patch_side(part, body, side, y0, y1, z0f, z1f, mat, lift=0.004, ny=30, nz=8):
    """Patch on the side between heights z0(y) and z1(y) (side stripes, vents, sills)."""
    f0 = z0f if callable(z0f) else (lambda y, c=z0f: c)
    f1 = z1f if callable(z1f) else (lambda y, c=z1f: c)
    return patch(part, body, side, y0, y1, lambda y: u_of_z(body, y, f0(y)), lambda y: u_of_z(body, y, f1(y)), mat, lift, ny, nz)

def cap_plate(part, body, which, poly_xz, mat, lift=0.006, mirror=True, depth=0.0):
    """Flat-ish plate following the nose/tail cap, outline poly in (x, z)."""
    sgn = 1.0 if which == 'front' else -1.0
    sides = (1, -1) if mirror else (1,)
    for s in sides:
        pts = [(s * x, z) for x, z in poly_xz]
        # fan triangulate from centroid, sampled finely so it follows the bulge
        cx = np.mean([p[0] for p in pts]); cz = np.mean([p[1] for p in pts])
        V = [(cx, body.cap_y(which, cx, cz) + sgn * (lift + depth), cz)]
        n = len(pts)
        sub = 6
        ring = []
        for k in range(n):
            (x0, z0), (x1, z1) = pts[k], pts[(k + 1) % n]
            for t in np.linspace(0, 1, sub, endpoint=False):
                x = x0 + (x1 - x0) * t; z = z0 + (z1 - z0) * t
                ring.append((x, body.cap_y(which, x, z) + sgn * lift, z))
        V += ring
        F = []
        L_ = len(ring)
        for k in range(L_):
            f = (0, 1 + k, 1 + (k + 1) % L_)
            # make the face point outward (+y at the front, -y at the rear)
            a, b, c2 = np.array(V[f[0]]), np.array(V[f[1]]), np.array(V[f[2]])
            if np.cross(b - a, c2 - a)[1] * sgn < 0:
                f = f[::-1]
            F.append(f)
        part.add(V, F, mat, smooth=False, fixed=True)

def arch_flares(part, S, body, out=0.05, band=0.13, mat='paint', axles=None):
    """Bolted-on wheel-arch flares (rally, GT3): a ramp that rises out of the body side to a lip around each arch."""
    wb = S['wb']; r = S['r']
    arch_r = r + S['geo'].get('arch_gap', 0.055)
    for ay in (axles or [wb / 2, -wb / 2]):
        for side in (1, -1):
            angs = [a for a in np.linspace(math.radians(-6), math.radians(186), 34)]
            rows = []
            for a in angs:
                ca, sa = math.cos(a), math.sin(a)
                ring = []
                for t, o in ((0.0, out), (0.45, out * 0.75), (1.0, 0.0)):
                    rr = arch_r + band * t
                    yy = ay + rr * ca; zz = r + rr * sa
                    hw = body.half_width_at(yy, zz)
                    if hw < 0.3:
                        hw = body.half_width_at(ay + arch_r * ca, r + arch_r * sa)
                    ring.append((side * (hw + o), yy, zz))
                # the lip face, from the flare edge back in to the body at the arch
                hw0 = body.half_width_at(ay + arch_r * ca, r + arch_r * sa)
                ring.insert(0, (side * max(hw0 - 0.02, 0.3), ay + arch_r * ca, r + arch_r * sa))
                rows.append(ring)
            V = [p for row in rows for p in row]; F = []
            m = len(rows[0])
            for i in range(len(rows) - 1):
                for k in range(m - 1):
                    a0 = i * m + k; a1 = a0 + 1; b0 = a0 + m; b1 = b0 + 1
                    F.append((a0, b0, b1, a1) if side > 0 else (a0, a1, b1, b0))
            part.add(V, F, mat)
