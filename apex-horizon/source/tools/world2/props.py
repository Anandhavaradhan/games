"""Trackside solids modelled as distance fields, so edges chip and stones bulge: python tools/world2/props.py ; then pack.gd props"""
from lib import *
rgba = lambda p, n, ao: np.stack([np.ones(len(p)), np.zeros(len(p)), np.zeros(len(p)), ao], 1) * 255
def poly_sdf(px, py, P):
    """signed distance to a closed convex-ish polygon, positive inside"""
    d = np.full(px.shape, 1e9); ins = np.zeros(px.shape, bool); m = len(P)
    for i in range(m):
        ax, ay = P[i]; bx, by = P[(i + 1) % m]; ex, ey = bx - ax, by - ay; wx, wy = px - ax, py - ay; t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1); d = np.minimum(d, np.hypot(wx - ex * t, wy - ey * t))
        c = ((ay > py) != (by > py)) & (px < (bx - ax) * (py - ay) / (by - ay + 1e-12) + ax); ins ^= c
    return np.where(ins, d, -d)
def jersey(seed):
    P = [(-.30, 0), (-.30, .08), (-.13, .33), (-.085, .81), (.085, .81), (.13, .33), (.30, .08), (.30, 0)]; L = 1.485
    def f(x, y, z):
        a = poly_sdf(z, y, P); b = L - np.abs(x); r = .022; q = np.minimum(np.minimum(a, b), 0) if False else smin(a, b, .05)
        # lifting pockets underneath and a groove at each end
        for c in (-.75, .75): q = np.minimum(q, -np.minimum(.26 - np.abs(x - c), .085 - y))
        q = np.minimum(q, -(.022 - np.hypot(np.abs(x) - L, np.minimum(np.abs(z), 0) + z * .6)) if False else q)
        edge = np.abs(a - b) < .5; n = N.fbm3(x, y, z, .5, .4, .5, 3, 500 + seed); chip = np.maximum(N.fbm3(x, y, z, .16, .13, .16, 3, 520 + seed) - .16, 0)
        near = 1 - ss(.0, .09, np.maximum(a, b) - 0.0); top = ss(.70, .82, y) * 1.0 + ss(.16, .0, y) * .8
        return q + .006 * n - chip * (.05 + .16 * near + .06 * top) + .0025 * N.fbm3(x, y, z, .06, .06, .06, 2, 540 + seed)
    return f, 3.12, .025, 0, .84
def boulder(seed):
    rng = np.random.default_rng(900 + seed); k = 13; v = rng.normal(size=(k, 3)); v /= np.linalg.norm(v, axis=1, keepdims=True); v[:3] = [[0, 1, 0.05], [0.05, -1, 0], [1, .1, .1]]; h = rng.uniform(.36, .62, k); s = np.array([1.0, rng.uniform(.6, .85), rng.uniform(.7, 1.0)])
    def f(x, y, z):
        q = np.full(x.shape, 1e9)
        for a, b in zip(v, h): q = smin(q, b - (x / s[0] * a[0] + (y - .3) / s[1] * a[1] + z / s[2] * a[2]), .05)
        _, cr, idn = N.cell3(x, y, z, .55, .34, .55, 930 + seed); lay = np.floor((y + .06 * x) / .13)
        return q + .06 * (idn - .5) - .05 * (1 - ss(0, .1, cr)) + .035 * (N.hash1(lay, 31 + seed) - .5) + .05 * N.fbm3(x, y, z, .4, .3, .4, 4, 950 + seed)
    return f, 1.7, .034, -.45, 1.15
def snowlump(seed):
    rng = np.random.default_rng(40 + seed); s = np.array([1.0, rng.uniform(.5, .75), rng.uniform(.7, 1.0)])
    def f(x, y, z): return .5 - np.sqrt((x / s[0]) ** 2 + ((y - .12) / s[1]) ** 2 + (z / s[2]) ** 2) + .16 * N.fbm3(x, y, z, .5, .4, .5, 3, 970 + seed) + .05 * N.fbm3(x, y, z, .14, .12, .14, 2, 980 + seed)
    return f, 1.5, .04, -.45, .8
def wall(seed, H=.86, T=.27, sx=.46, sy=.21, cap=True, L=2.0):
    """rubble wall: stones of mixed size in lime mortar under rough coping stones; runs straight through at both ends"""
    def f(x, y, z):
        xs = x + seed * 17.0; w = np.where(y > H, .03, 0); base = np.minimum(T + .02 * (1 - y / H) + w - np.abs(z), H + (.13 if cap else 0) - y)
        _, cr, idn = N.cell3(xs, y + .05 * N.fbm2(xs, z * 0, .8, 2, 7), z, sx, sy, .5, 610); d = (idn - .5) * .075 - .055 * (1 - ss(0, .16, cr))
        if cap:
            k = np.floor((xs + .06 * N.fbm2(z, xs * 0, .5, 1, 8)) / .52); fr = (xs / .52) % 1; j = np.minimum(fr, 1 - fr) * .52; dc = (N.hash1(k, 71) - .5) * .05 - .05 * (1 - ss(0, .03, j)); d = np.where(y > H, dc, np.where(np.abs(y - H) < .02, -.05, d))
        return np.minimum(base + d + .018 * N.fbm3(xs, y, z, .22, .16, .22, 3, 620), L + .02 - np.abs(x) + 10 * (np.abs(x) < L))
    return f, 2 * L + .12, .034, -.5, H + .2
def parapet(seed):
    """dressed limestone: two courses of big blocks and a moulded coping"""
    H = .86; T = .25; L = 2.0
    def f(x, y, z):
        xs = x + seed * 17.0; c = np.floor(y / .43); X = xs / .82 + .5 * (c % 2); k = np.floor(X); fr = X - k; j = np.minimum(np.minimum(fr, 1 - fr) * .82, np.minimum((y / .43) % 1, 1 - (y / .43) % 1) * .43)
        d = (N.hash1(k + 57 * c, 81) - .5) * .02 - .022 * (1 - ss(0, .03, j)); body = np.minimum(T - np.abs(z), H - y) + np.where(y < H, d, 0)
        cx = xs / 1.02; jc = np.minimum(cx % 1, 1 - cx % 1) * 1.02; cap = np.minimum(T + .07 - np.abs(z), np.minimum(H + .17 - y, y - H)) - .02 * (1 - ss(0, .02, jc)); cap = smin(cap, (T + .07 + .11 - np.abs(z) - (y - H - .06)) * .7, .02)
        q = np.maximum(body, cap); chip = np.maximum(N.fbm3(xs, y, z, .2, .16, .2, 3, 640) - .2, 0)
        return np.minimum(q + .008 * N.fbm3(xs, y, z, .25, .2, .25, 4, 641) - .1 * chip, L + .02 - np.abs(x) + 10 * (np.abs(x) < L))
    return f, 2 * L + .12, .034, -.5, 1.1
def kwall(seed):
    """street-circuit wall unit: 4 m of battered precast concrete with forklift slots"""
    L = 1.985; H = 1.06; P = [(-.21, 0), (-.21, .10), (-.15, .18), (-.125, H - .03), (-.10, H), (.10, H), (.125, H - .03), (.15, .18), (.21, .10), (.21, 0)]
    def f(x, y, z):
        q = smin(poly_sdf(z, y, P), L - np.abs(x), .035)
        for c in (-1.1, 1.1): q = np.minimum(q, -np.minimum(.22 - np.abs(x - c), .10 - y))
        a = np.minimum(L - np.abs(x), H - y); chip = np.maximum(N.fbm3(x, y, z, .17, .13, .17, 3, 660 + seed) - .2, 0); near = 1 - ss(0, .07, a); foot = ss(.16, .0, y)
        return q + .004 * N.fbm3(x, y, z, .7, .5, .7, 3, 661 + seed) - chip * (.02 + .16 * near + .10 * foot) + .0015 * N.fbm3(x, y, z, .05, .05, .05, 2, 662 + seed)
    return f, 4.1, .027, 0, 1.1
def balustrade(seed):
    """3 m of corniche balustrade: plinth, arched openings, moulded coping, a square post at one end"""
    L = 1.5
    def f(x, y, z):
        az = np.abs(z); pan = np.minimum(.09 - az, np.minimum(y - .14, .86 - y)); px = (x + .18) / .40; fr = (px - np.floor(px) - .5) * .40; hx = np.abs(x + .18) < 1.21; hole = np.where(y > .60, .135 - np.hypot(fr, y - .60), .135 - np.abs(fr)); hole = np.minimum(hole, y - .27); pan = np.where(hx, np.minimum(pan, -hole), pan)
        q = smax(pan, np.minimum(.17 - az, .21 - y), .02); cap = np.minimum(np.minimum(.21 - az, 1.0 - y), y - .85); cap = np.maximum(cap, np.minimum(np.minimum(.15 - az, .9 - y), y - .78)); q = np.maximum(q, smin(cap, .30 - az - np.maximum(y - .93, 0) * 1.2, .02)); post = np.minimum(np.minimum(.20 - az, .19 - np.abs(x - 1.29)), 1.05 - y); q = np.maximum(q, post); q = np.minimum(q, L + .02 - np.abs(x) + 10 * (np.abs(x) < L))
        chip = np.maximum(N.fbm3(x, y, z, .15, .12, .15, 3, 680 + seed) - .2, 0); return q + .004 * N.fbm3(x, y, z, .2, .2, .2, 3, 681 + seed) - .09 * chip
    return f, 3.12, .027, -.3, 1.1
if __name__ == '__main__':
    w = Writer(f'{OUT}/props_all'); J = [(f'jersey{i}', jersey(i)) for i in range(3)] + [(f'boulder{i}', boulder(i)) for i in range(8)] + [(f'rubble{i}', wall(i)) for i in range(3)] + [(f'drystone{i}', wall(i + 5, .72, .33, .6, .26, False)) for i in range(2)] + [(f'parapet{i}', parapet(i)) for i in range(2)] + [(f'snow{i}', snowlump(i)) for i in range(4)] + [(f'kwall{i}', kwall(i)) for i in range(3)] + [(f'balus{i}', balustrade(i)) for i in range(2)]
    for nm, (f, size, cell, lo, hi) in J: m = voxel_chunk(f, -size / 2, -size / 2, size, cell, lo, hi, (lambda p, n, ao: np.stack([0 * ao, 0 * ao, 0 * ao, ao], 1) * 255) if nm.startswith('snow') else rgba, (lambda p, n: np.repeat(np.array([[0., -1.]]), len(p), 0)) if nm[0] == 'b' and nm[1] == 'o' else None); w.add(m, nm, (0, 0, 0), {'j': 5000, 'b': 3600, 's': 700, 'k': 2600}.get(nm[0], 9000) if not nm.startswith('balus') else 6500); print(nm, len(m[3]))
    # scanned blocks and stones (scans.py): shapes only, shaded where they fold
    from solid import Solid
    Z = np.load(f'{OUT}/scans.npz')
    for nm in sorted({k[:-2] for k in Z.files}):
        S = Solid(); S.add('r', Z[nm + '_p'], Z[nm + '_n'], Z[nm + '_t']); S.outward(); S.occlude(32, 1.0); q = S.g['r'][0]; P, N_, T = q[0], q[1], q[2]; ao = q[5] if len(q) > 5 else np.ones(len(P)); ao = np.clip(ao * ss(-.35, .05, P[:, 1]) * .5 + ao * .5, .2, 1)
        m = (P.astype('<f4'), N_.astype('<f4'), (rgba(P, N_, ao)).astype(np.uint8), T[:, [0, 2, 1]].astype('<i4'), np.repeat(np.array([[0, -1]], '<f4'), len(P), 0)); w.add(m, nm, (0, 0, 0), 0); print(nm, len(T))
    w.close()
