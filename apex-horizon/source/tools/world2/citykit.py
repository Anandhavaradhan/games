"""The harbour city's buildings, stands, boats and cranes, modelled once and placed many times: python citykit.py ; then pack.gd -- city kit"""
from solid import *
O = np.zeros(3); XA = np.array([1.0, 0, 0]); ZA = np.array([0, 0, 1.0])
def ring_poly(kind, w, d, r=2.0, n=6):
    """plan outline, anticlockwise seen in (x,z)"""
    if kind == 'ell': return arc(0, 0, w / 2, d / 2, 0, 2 * math.pi, 41)[:-1]
    if kind == 'lens': a = arc(0, -d * .55, w * .56, d * 1.05, math.radians(27), math.radians(153), 17); return np.concatenate([a, -a])
    q = []
    for (cx, cz, a0) in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)): q.append(arc(cx, cz, r, r, math.radians(a0), math.radians(a0 + 90), n) if r > .05 else np.array([[cx, cz]]))
    return np.concatenate(q)
class Kit(Solid):
    def wall(self, mat, P, y0, y1, closed=True, smooth=False, k=1.0, rows=1, **kw):
        """vertical skin on outline P (scaled k), UV in metres"""
        q = np.asarray(P) * k; q2 = np.concatenate([q, q[:1]]) if closed else q; e = q2[1:] - q2[:-1]; L = np.linalg.norm(e, axis=1); n = np.stack([e[:, 1], -e[:, 0]], 1) / (L[:, None] + 1e-9); c = q.mean(0); m = (q2[1:] + q2[:-1]) / 2 - c; n *= np.sign((n * m).sum(1, keepdims=True)); u = np.concatenate([[0], np.cumsum(L)]); na, nb = n, n
        if smooth: pv = np.roll(n, 1, 0); nx = np.roll(n, -1, 0); na = np.where((n * pv).sum(1, keepdims=True) > .7, nrm(n + pv), n); nb = np.where((n * nx).sum(1, keepdims=True) > .7, nrm(n + nx), n)
        z = 0 * n[:, 0]; V = lambda p, y: np.stack([p[:, 0], 0 * p[:, 0] + y, p[:, 1]], 1); NN = lambda a: np.stack([a[:, 0], z, a[:, 1]], 1); m = len(e); i = np.arange(m)
        self.add(mat, np.concatenate([V(q2[:-1], y0), V(q2[1:], y0), V(q2[1:], y1), V(q2[:-1], y1)]), np.concatenate([NN(na), NN(nb), NN(nb), NN(na)]), np.concatenate([np.stack([i, i + m, i + 2 * m], 1), np.stack([i, i + 2 * m, i + 3 * m], 1)]), uv=np.concatenate([np.stack([u[:-1], z + y0], 1), np.stack([u[1:], z + y0], 1), np.stack([u[1:], z + y1], 1), np.stack([u[:-1], z + y1], 1)]), **kw)
    def lid(self, mat, P, y, up=1, k=1.0, **kw): q = np.asarray(P) * k; t = earcut.triangulate_float64(q, np.array([len(q)], np.uint32)).reshape(-1, 3); self.add(mat, np.stack([q[:, 0], 0 * q[:, 0] + y, q[:, 1]], 1), np.repeat((UP * up)[None], len(q), 0), t, uv=q, **kw)
    def slab(self, mat, P, y0, y1, grow=0.0, smooth=False, **kw):
        """floor plate: outline pushed outwards by grow metres"""
        q = np.asarray(P, float); n = nrm(np.roll(q, -1, 0) - np.roll(q, 1, 0)); n = np.stack([n[:, 1], -n[:, 0]], 1); n *= np.sign((n * (q - q.mean(0))).sum(1).mean()); q = q + n * grow; self.wall(mat, q, y0, y1, smooth=smooth, **kw); self.lid(mat, q, y1, 1, **kw); self.lid(mat, q, y0, -1, **kw)
    def bx(self, mat, x, y, z, hx, hy, hz, bev=0.0, **k): self.box(mat, (x, y, z), XA, UP, ZA, (hx, hy, hz), bev, **k)
    def plant(self, w, d, y, rng, screen=True):
        """roof: gravel, parapet, plant room, chillers, ducts, mast"""
        if screen: self.bx('panel', 0, y + 2.2, 0, w * .28, 2.2, d * .26)
        for i in range(5): self.bx('panel', rng.uniform(-.36, .36) * w, y + .8, rng.uniform(-.36, .36) * d, rng.uniform(.8, 2.0), .8, rng.uniform(.8, 1.6), tone=rng.random())
        self.bx('panel', w * .2, y + 5.5, d * .15, .12, 3.5, .12)
def crown_fins(K, P, y0, y1, every=2.0, mat='metal'):
    q = np.concatenate([P, P[:1]]); e = np.linalg.norm(np.diff(q, axis=0), axis=1); u = np.concatenate([[0], np.cumsum(e)]); t = np.arange(0, u[-1], every); x = np.interp(t, u, q[:, 0]); z = np.interp(t, u, q[:, 1])
    for a, b in zip(x, z): K.bx(mat, a, (y0 + y1) / 2, b, .12, (y1 - y0) / 2, .12)

def glass_tower(K, w, d, floors, fh, r=2.0, kind='box', fins=0, setback=None, seed=1):
    rng = np.random.default_rng(seed); H = floors * fh; P = ring_poly(kind, w, d, r); sm = kind != 'box' or r > .5; K.wall('glass', P * .985, 6.0, H, smooth=sm); K.wall('lobby', P * .9, 0, 6.0, smooth=sm); K.slab('stone', P, 5.4, 6.4, .5, smooth=sm)
    for i in range(10): a = i / 10 * len(P); q = P[int(a)] * .97; K.bx('stone', q[0], 2.7, q[1], .45, 2.7, .45)
    for f in range(2, floors): K.wall('metal', P * 1.0, f * fh - .16, f * fh + .10, smooth=sm)
    if fins:
        q = np.concatenate([P, P[:1]]); e = np.linalg.norm(np.diff(q, axis=0), axis=1); u = np.concatenate([[0], np.cumsum(e)]); t = np.arange(0, u[-1], fins); x = np.interp(t, u, q[:, 0]); z = np.interp(t, u, q[:, 1]); k = np.clip(np.searchsorted(u, t, 'right') - 1, 0, len(P) - 1); D = np.diff(q, axis=0)[k]; D = D / (np.linalg.norm(D, axis=1, keepdims=True) + 1e-9)
        for a, b, dd in zip(x, z, D): K.box('metal', (a, (H + 6) / 2, b), (dd[0], 0, dd[1]), UP, (-dd[1], 0, dd[0]), (.07, (H - 6) / 2, .28), 0)
    K.slab('stone', P, H - .3, H + .2, .1, smooth=sm); K.wall('glass', P * .97, H + .2, H + 5.0, smooth=sm); crown_fins(K, P * .98, H, H + 5.4, 3.0); K.lid('roof', P * .96, H + .6); K.plant(w, d, H + .6, rng)
def condo(K, w, d, floors, fh=3.2, seed=2, round_=False):
    """white residential tower: recessed glass, balcony slabs with glass rails, fin walls between flats"""
    rng = np.random.default_rng(seed); H = floors * fh; P = ring_poly('ell' if round_ else 'box', w, d, 3.0); core = P * .90; K.wall('glasslow', core, 4.5, H, smooth=round_)
    for f in range(1, floors + 1):
        y = f * fh; K.slab('white', P, y - .14, y + .14, 0.0, smooth=True); K.wall('rail', P * .992, y + .14, y + 1.15, smooth=True); 
        if f % 1 == 0: K.wall('metal', P * .992, y + 1.12, y + 1.2, smooth=True)
    n = max(4, int(w / 7))
    for x in np.linspace(-w * .42, w * .42, n):
        for s in (-1, 1):
            zc = d / 2 * (math.sqrt(max(1 - (x / (w / 2)) ** 2, 0)) if round_ else 1); K.bx('white', x, H / 2, s * (zc - d * .05), .14, H / 2, d * .05)
    for z in np.linspace(-d * .3, d * .3, 3):
        for s in (-1, 1): xc = w / 2 * (math.sqrt(max(1 - (z / (d / 2)) ** 2, 0)) if round_ else 1); K.bx('white', s * (xc - w * .045), H / 2, z, w * .045, H / 2, .14)
    K.bx('white', 0, H / 2, 0, w * .10, H / 2 + 3.4, d * .47); K.wall('lobby', P * .92, 0, 4.5); K.slab('white', P, H + 3.0, H + 3.35, .4, smooth=True); K.bx('panel', 0, H + 1.6, 0, w * .33, 1.6, d * .33); K.plant(w * .8, d * .8, H + 3.35, rng, False)
def office(K, w, d, floors, fh=3.8, bay=4.5, pier=.9, span=1.2, mat='stone', depth=.45, seed=3, base='lobby'):
    """stone or concrete frame with windows set back in deep reveals"""
    rng = np.random.default_rng(seed); H = floors * fh; P = ring_poly('box', w - 2 * depth, d - 2 * depth, 0); K.wall('window', P, 5, H); K.wall(base, P, 0, 5)
    for (L, D, ax) in ((w, d, 0), (d, w, 1)):
        n = max(2, int(round(L / bay))); xs = np.linspace(-L / 2 + pier / 2, L / 2 - pier / 2, n + 1)
        for s in (-1, 1):
            for x in xs: c = (x, H / 2, s * (D / 2 - depth / 2)) if ax == 0 else (s * (D / 2 - depth / 2), H / 2, x); h = (pier / 2, H / 2, depth / 2) if ax == 0 else (depth / 2, H / 2, pier / 2); K.bx(mat, *c, *h, tone=rng.random() * .4 + .3)
            for f in range(1, floors + 1):
                y = f * fh + (.6 if f == 1 else 0); c = (0, y - span / 2 + .1, s * (D / 2 - depth * .62)) if ax == 0 else (s * (D / 2 - depth * .62), y - span / 2 + .1, 0); h = (L / 2 - .1, span / 2, depth * .38) if ax == 0 else (depth * .38, span / 2, L / 2 - .1); K.bx(mat, *c, *h, tone=.45 + .1 * rng.random())
    K.slab(mat, ring_poly('box', w, d, 0), H, H + 1.1, .25); K.lid('roof', ring_poly('box', w - 1, d - 1, 0), H + 1.12); K.plant(w, d, H + 1.1, rng)
def ribbon(K, w, d, floors, fh=3.4, seed=4, mat='white', r=1.5):
    """white hotel or clinic with continuous window bands"""
    rng = np.random.default_rng(seed); H = floors * fh; P = ring_poly('box', w, d, r); K.wall('window', P * .985, 0, H, smooth=True)
    for f in range(0, floors + 1): K.slab(mat, P, f * fh - .75 + (1.0 if f == 0 else 0), f * fh + .55, .12, smooth=True, tone=.5)
    K.lid('roof', P * .97, H + .57); K.plant(w, d, H + .5, rng); K.slab(mat, ring_poly('box', w * .3, d + 5, 0), 3.9, 4.3)
def lowrise(K, w, d, floors, mat, seed, roof=False):
    """plastered block with punched windows, cornice, shops below"""
    rng = np.random.default_rng(seed); fh = 3.3; H = floors * fh + 1; P = ring_poly('box', w, d, 0); K.wall('window', P * .985, .1, H - .4)
    for (L, D, ax) in ((w, d, 0), (d, w, 1)):
        n = max(2, int(L / 3.4)); hole = []; b = L / n
        for i in range(n):
            for f in range(floors):
                x = -L / 2 + b * (i + .5); y = f * fh + (.35 if f == 0 else 1.9); hw_, hh = (b * .36, 2.7) if f == 0 else (.62, 1.75); hole.append(rect(x - hw_, y, x + hw_, y + hh)[::-1])
        for s in (-1, 1): X = XA * s if ax == 0 else -ZA * s; K.plate(mat, rect(-L / 2, 0, L / 2, H), hole, (np.array([0, 0, s * D / 2]) if ax == 0 else np.array([s * D / 2, 0, 0])), X, UP, .34)
        for s in (-1, 1):
            for i in range(n):
                for f in range(1, floors):
                    x = -L / 2 + b * (i + .5); y = f * fh + 1.85; c = (x, y, s * (D / 2 + .1)) if ax == 0 else (s * (D / 2 + .1), y, x); h = (.8, .06, .18) if ax == 0 else (.18, .06, .8); K.bx('stone', *c, *h)
                    if f % 2 == i % 2 and f < floors: c = (x, y - .25, s * (D / 2 + .55)) if ax == 0 else (s * (D / 2 + .55), y - .25, x); h = (1.1, .08, .5) if ax == 0 else (.5, .08, 1.1); K.bx('stone', *c, *h); c2 = (x, y + .3, s * (D / 2 + 1.02)) if ax == 0 else (s * (D / 2 + 1.02), y + .3, x); h2 = (1.1, .5, .02) if ax == 0 else (.02, .5, 1.1); K.bx('metal', *c2, *h2)
    K.slab('stone', P, H - .1, H + .25, .45)
    if roof:
        q = np.array([[-w / 2 - .7, 0], [w / 2 + .7, 0], [0, w * .20]]); z = np.array([[0, H + .2, -d / 2 - .6], [0, H + .2, d / 2 + .6]]); K.sweep('rooftile', q, z, np.repeat(XA[None], 2, 0))
        K.bx('stone', w * .2, H + w * .15, d * .2, .5, 1.6, .8)
    else: K.lid('roof', P * .97, H + .26); K.wall(mat, P * .99, H + .2, H + 1.1); K.wall(mat, P[::-1] * .97, H + .2, H + 1.1); [K.bx('panel', rng.uniform(-.3, .3) * w, H + 1, rng.uniform(-.3, .3) * d, 1.4, .8, 1.0) for _ in range(3)]
def terminal(K):
    """glass-fronted cruise terminal under a curved roof"""
    w, d = 90.0, 34.0; P = ring_poly('box', w, d, 0); K.wall('window', P, 0, 9); 
    for x in np.linspace(-w / 2, w / 2, 19): [K.bx('white', x, 4.5, s * (d / 2 + .3), .22, 4.5, .3) for s in (-1, 1)]
    K.slab('white', P, 4.3, 4.8, .7); zz = np.linspace(-d / 2 - 5, d / 2 + 5, 17); y = 9.6 + 4.2 * np.cos(zz / (d / 2 + 5) * 1.35); prof = np.concatenate([np.stack([zz, y], 1), np.stack([zz, y - .55], 1)[::-1]]); K.sweep('white', prof[::-1], np.array([[-w / 2 - 4, 0, 0], [w / 2 + 4, 0, 0]]), np.repeat(ZA[None], 2, 0), sub=9)
    for x in (-w * .28, 0, w * .28): K.bx('panel', x, 13.6, 0, 3, 1.0, 2)
def shed(K):
    w, d, h = 60.0, 28.0, 11.0; q = np.array([[-d / 2, 0], [d / 2, 0], [d / 2, h], [0, h + 3.4], [-d / 2, h]]); K.sweep('corrug', q, np.array([[-w / 2, 0, 0], [w / 2, 0, 0]]), np.repeat(ZA[None], 2, 0)); K.wall('stone', ring_poly('box', w + .1, d + .1, 0), 0, 1.1)
    for x in np.arange(-w / 2 + 7, w / 2, 11): [K.bx('panel', x, 2.9, s * (d / 2 + .04), 2.5, 2.9, .08) for s in (-1, 1)]
    for x in np.arange(-w / 2 + 6, w / 2, 12): K.bx('metal', x, h + 3.7, 0, .9, .7, .9)
    for s in (-1, 1):
        K.bx('crane', 0, h - .75, s * (d / 2 + .06), w / 2 + .1, .75, .06); K.bx('metal', 0, h + .06, s * (d / 2 + .18), w / 2 + .2, .13, .16); [K.bx('metal', x, h / 2, s * (d / 2 + .12), .07, h / 2, .07) for x in np.arange(-w / 2 + 1.5, w / 2, 11)]
        K.bx('window', 0, 8.2, s * (d / 2 + .05), w / 2 - 2, .7, .05)
        for x in np.arange(-w / 2 + 7, w / 2, 11): K.bx('dark', x, 6.0, s * (d / 2 + .7), 2.9, .07, .7)
def stand(K, L=30.0, rows=16):
    """grandstand bay: stepped concrete, seats, stairs, cantilevered steel roof, glass back"""
    tr, rs = .85, .42; y0 = 2.0; D = rows * tr
    for i in range(rows): K.bx('stone', 0, (y0 + i * rs) / 2 + .1, 1 + i * tr + tr / 2, L / 2, (y0 + i * rs) / 2 + .1, tr / 2, tone=.4)
    for i in range(rows): K.bx('seat', 0, y0 + i * rs + .42, 1 + i * tr + tr * .62, L / 2 - .9, .03, .20); K.bx('seat', 0, y0 + i * rs + .62, 1 + i * tr + tr * .85, L / 2 - .9, .2, .03)
    K.bx('stone', 0, 1.5, .7, L / 2, 1.5, .12); K.bx('metal', 0, 3.1, .7, L / 2, .03, .03); K.bx('metal', 0, y0 + rows * rs + 2.5, D + 1.2, L / 2, 3.0 + rows * rs * .0, .08)
    H = y0 + rows * rs + 5.4
    for x in np.linspace(-L / 2 + 1, L / 2 - 1, 5):
        K.beam('metal', (x, 0, D + 1.6), (x, H, D + 1.6), .35, .45); K.beam('metal', (x, H, D + 2.2), (x, H + 1.5, -1.5), .22, .55); K.beam('metal', (x, H + 3.2, D + 1.4), (x, H + 1.35, 4), .10, .10); K.beam('metal', (x, H, D + 1.6), (x, H + 3.3, D + 1.4), .25, .25)
        for z in np.linspace(0, D, 7): pass
    K.beam('white', (0, H + .62, D + 2.8), (0, H + 1.95, -2.2), L, .12, bev=.02)
    for z in np.linspace(0, 1, 7): K.bx('metal', 0, mix(H + .35, H + 1.65, z), mix(D + 2, -1.8, z), L / 2, .10, .05)
def pontoon(K):
    K.bx('planks', 0, .45, 0, 30, .08, 1.3, tone=.5); K.bx('white', 0, .28, 0, 30, .14, 1.35)
    for x in np.arange(-26, 30, 10.0): [K.tube('white', [[x, -4, z], [x, 2.4, z]], .18, 10) for z in (-1.5,)]
    for x in np.arange(-24, 30, 12.0): [K.bx('planks', x, .42, s * 6.0, .45, .06, 4.8) for s in (-1, 1)]
    for x in np.arange(-28, 30, 8.0): K.bx('white', x, .95, .95, .14, .45, .14)
def hull(K, L, B, D, sheer=.6, mat='white', rake=.16, n=22):
    """boat hull lofted from stem to transom; bow at +x"""
    t = np.linspace(0, 1, n); x = L * (t - .5); b = B / 2 * np.minimum(1, (1 - np.clip((t - .45) / .55, 0, 1) ** 2.1)) * (.86 + .14 * np.clip(t / .3, 0, 1)); top = D + sheer * t ** 2.2; prof = np.array([[0, -.45], [.55, -.35], [.86, .05], [.95, .35], [1.0, .72], [1.0, 1.0]]); V = []; M = len(prof)
    for s in (1, -1):
        P = np.zeros((n, M, 3))
        for j, (k, h) in enumerate(prof): P[:, j, 0] = x + L * rake * np.maximum(t - .62, 0) * h * 1.2; P[:, j, 1] = h * top; P[:, j, 2] = s * b * k * (1 - .35 * (1 - h) * np.maximum(t - .5, 0) * 2)
        du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N_ = nrm(np.cross(du, dv)); N_ *= np.sign((N_[..., 2] * s).mean()); i = np.arange(n * M).reshape(n, M); a, b_, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); K.add(mat, P.reshape(-1, 3), N_.reshape(-1, 3), np.concatenate([np.stack([a, b_, d], 1), np.stack([a, d, c], 1)])); V.append(P)
    e = np.stack([V[0][:, -1], V[1][:, -1]], 1); i = np.arange(n * 2).reshape(n, 2); dk = e.reshape(-1, 3) - UP * .12; K.add('deck', dk, np.repeat(UP[None], n * 2, 0), np.concatenate([np.stack([i[:-1, 0], i[:-1, 1], i[1:, 1]], 1), np.stack([i[:-1, 0], i[1:, 1], i[1:, 0]], 1)]), uv=dk[:, [0, 2]])
    tr = np.concatenate([V[0][0], V[1][0][::-1]]); t3 = earcut.triangulate_float64(tr[:, [2, 1]], np.array([len(tr)], np.uint32)).reshape(-1, 3); K.add(mat, tr, np.repeat(-XA[None], len(tr), 0), t3); K.tube('metal', V[0][:, -1] + UP * .75, .025, 6); K.tube('metal', V[1][:, -1] + UP * .75, .025, 6)
    for j in range(2, n, 2): [K.beam('metal', V[s][j, -1], V[s][j, -1] + UP * .75, .03, .03, bev=0) for s in (0, 1)]
    return lambda q: (np.interp(q, t, x), np.interp(q, t, b), np.interp(q, t, top))
def cabin(K, x0, x1, w, y, h, rake0=.3, rake1=1.4, mat='white', glass=True, lip=.35):
    """superstructure tier with a dark glass band and an overhanging roof"""
    q = lambda k, dy: np.array([[x0 + rake0 * dy, -w / 2 * k], [x1 - rake1 * dy, -w / 2 * k * .8], [x1 - rake1 * dy + .4 * (1 - dy), 0], [x1 - rake1 * dy, w / 2 * k * .8], [x0 + rake0 * dy, w / 2 * k]])
    def band(m, a, b, k):
        A, B = q(k, a), q(k, b); n = len(A)
        for i in range(n): j = (i + 1) % n; p = np.array([[A[i, 0], y + a * h, A[i, 1]], [A[j, 0], y + a * h, A[j, 1]], [B[j, 0], y + b * h, B[j, 1]], [B[i, 0], y + b * h, B[i, 1]]]); c = np.cross(p[1] - p[0], p[3] - p[0]); c = nrm(c); mid = p.mean(0) - np.array([(x0 + x1) / 2, y + h / 2, 0]); c = c if c @ mid > 0 else -c; K.add(m, p, np.repeat(c[None], 4, 0), [[0, 1, 2], [0, 2, 3]])
    band(mat, 0, .32, 1); band('tint', .32, .80, .985); band(mat, .80, 1, 1); r = q(1.0, 1.0); r[:, 0] += np.sign(r[:, 0] - r[:, 0].mean()) * lip; K.wall(mat, r, y + h, y + h + .14); K.lid(mat, r, y + h + .14); K.lid(mat, r, y + h, -1)
def yacht(K, L=26.0):
    B = L * .235; f = hull(K, L, B, L * .085, L * .035); y = L * .085; cabin(K, -L * .30, L * .20, B * .80, y - .05, L * .085); cabin(K, -L * .24, L * .08, B * .66, y + L * .085 + .1, L * .07)
    y2 = y + L * .155 + .3; K.beam('white', (-L * .12, y2, B * .28), (-L * .16, y2 + L * .07, B * .22), .5, .2); K.beam('white', (-L * .12, y2, -B * .28), (-L * .16, y2 + L * .07, -B * .22), .5, .2); K.beam('white', (-L * .16, y2 + L * .07, B * .3), (-L * .16, y2 + L * .07, -B * .3), .6, .16); K.tube('white', [[-L * .16, y2 + L * .07, 0], [-L * .16, y2 + L * .07 + 2.4, 0]], .03, 6); K.box('white', (-L * .16, y2 + L * .07 + .35, B * .15), XA, UP, ZA, (.4, .25, .4), .15)
    K.bx('deck', -L * .52, .35, 0, L * .035, .08, B * .38); K.bx('seat2', -L * .38, y + .35, 0, .5, .35, B * .25, .1); None
def cruiser(K, L=11.0): B = L * .30; hull(K, L, B, L * .11, L * .045); y = L * .11; cabin(K, -L * .06, L * .24, B * .72, y - .05, L * .10, .2, 2.0); K.bx('seat2', -L * .22, y + .2, 0, .45, .35, B * .3, .1); K.beam('white', (-L * .1, y, B * .34), (-L * .16, y + 1.9, B * .3), .1, .1); K.beam('white', (-L * .1, y, -B * .34), (-L * .16, y + 1.9, -B * .3), .1, .1); K.bx('white', -L * .06, y + 1.95, 0, L * .13, .05, B * .34)
def sailboat(K, L=13.0):
    B = L * .28; hull(K, L, B, L * .085, L * .02, rake=.1); y = L * .085; cabin(K, -L * .10, L * .20, B * .5, y - .08, .62, .6, 3.0, lip=.02); m = L * 1.32; K.tube('metal', [[L * .08, y, 0], [L * .08, y + m, 0]], .075, 8); K.tube('metal', [[L * .08, y + 1.5, 0], [-L * .36, y + 1.4, 0]], .06, 8); K.tube('sailcover', [[L * .06, y + 1.75, 0], [-L * .15, y + 1.68, 0], [-L * .34, y + 1.55, 0]], .17, 8)
    for (a, b, c) in ((L * .52, y + .3, 0), (-L * .48, y, 0), (L * .04, y, B * .48), (L * .04, y, -B * .48)): K.tube('metal', [[L * .08, y + m * .98, 0], [a, b, c]], .012, 4)
    for h in (.45, .72): K.beam('metal', (L * .08, y + m * h, -B * .32), (L * .08, y + m * h, B * .32), .04, .05, bev=0)
    K.tube('sailcover', [[L * .50, y + .5, 0], [L * .13, y + m * .9, 0]], .05, 6)
def sts(K):
    """ship-to-shore container crane"""
    m = 'crane'; g, s = 9.0, 13.0; H = 38.0
    for x in (-g, g):
        for z in (-s, s): K.beam(m, (x, 1.5, z), (x, H, z * .82), 1.2, 1.5, up=XA, bev=.08); K.bx('dark', x, .9, z, 2.6, .6, .5)
        K.beam(m, (x, 13, -s * .95), (x, 13, s * .95), 1.0, 1.5); K.beam(m, (x, H, -s * .84), (x, H, s * .84), 1.1, 1.6)
    for z in (-1, 1): zz = z * s; K.beam(m, (-g, 13, zz * .95), (g, 13, zz * .95), .9, 1.3); K.beam(m, (-g, 14, zz * .94), (g, H - 1, zz * .83), .6, .6); K.beam(m, (-g, 4, zz), (g, 4, zz), .9, 1.2)
    for z in (-2.6, 2.6): K.beam(m, (-28, H + 1.8, z), (52, H + 1.8, z), .9, 2.0)
    for x in np.arange(-26, 52, 6.0): K.beam(m, (x, H + 2.4, -2.6), (x, H + 2.4, 2.6), .35, .45); K.beam(m, (x, H + 2.4, -2.6), (x + 6, H + 2.4, 2.6), .2, .2, bev=0)
    T_ = H + 22
    for z in (-1, 1): K.beam(m, (g, H, z * s * .8), (g - 3, T_, z * 2.2), .8, 1.0); K.beam(m, (-g, H, z * s * .8), (g - 3, T_, z * 2.2), .55, .7); K.beam(m, (g - 3, T_, z * 2.2), (30, H + 2.8, z * 2.6), .22, .3, bev=0); K.beam(m, (g - 3, T_, z * 2.2), (50, H + 2.8, z * 2.6), .22, .3, bev=0); K.beam(m, (g - 3, T_, z * 2.2), (-26, H + 2.8, z * 2.6), .22, .3, bev=0)
    K.beam(m, (g - 3, T_, -3), (g - 3, T_, 3), .8, .8); K.bx('white', -19, H + 5.4, 0, 6.5, 2.4, 3.6, .1); K.bx('tint', 22, H - 1.8, 3.0, 1.2, 1.2, 1.1, .1); [K.beam('dark', (24 + a, H + .8, b), (24 + a, 24, b), .05, .05, bev=0) for a in (-1, 1) for b in (-1.5, 1.5)]; K.bx('crane', 24, 23.6, 0, 1.2, .3, 3.2)
def ship(K):
    """container ship: hull, hatch coamings, bridge castle; the boxes on deck are placed by the game"""
    L, B, D = 190.0, 29.0, 13.0; hull(K, L, B, D, 3.0, 'hullred', rake=.05, n=30); K.bx('deck2', 0, D - .1, 0, L * .47, .2, B * .47); K.bx('white', -L * .36, D + 11, 0, 6, 11, B * .42, .2)
    for y in np.arange(D + 3, D + 21, 3.0): [K.bx('tint', -L * .36 + s * 6.02, y, 0, .03, .55, B * .37) for s in (1,)]
    K.bx('white', -L * .36 + 1, D + 23.2, 0, 4.5, 1.6, B * .52, .1); K.bx('tint', -L * .36 + 5.52, D + 23.4, 0, .03, .8, B * .5); K.bx('crane', -L * .43, D + 12, 0, 3, 12, 3.4, .2); K.tube('white', [[-L * .36, D + 24, 0], [-L * .36, D + 33, 0]], .25, 8)
    for x in np.arange(-L * .28, L * .40, 14.5): K.bx('deck2', x, D + 1.0, 0, 6.3, 1.0, B * .44)
def person(K, pose=0):
    """a seated spectator: jeans, shoes, shirt with sleeves, neck, face and hair; pose 0 hands in the lap, 1 clapping, 2 cheering"""
    ell = lambda m, c, r, n=8, k=5: K.add(m, *_ell(c, r, n, k)); V = lambda *a: np.array(a, float)
    P = np.array([[0, .10, -.02], [0, .22, -.02], [0, .36, -.01], [0, .50, 0], [0, .60, 0], [0, .655, 0]]); w = np.array([.150, .150, .165, .185, .165, .06]); d = np.array([.115, .110, .115, .115, .09, .06]); a = np.arange(10) / 10 * 2 * np.pi; q = np.stack([np.cos(a), np.sin(a)], 1); K.sweep('crowd', q, P, np.repeat(XA[None], 6, 0), np.repeat(-ZA[None], 6, 0), smooth=True, sub=9, vary=lambda i, v: v * [w[i], d[i]])
    K.tube('skin', [[0, .62, 0], [0, .74, .01]], .045, 6); ell('skin', (0, .815, .018), (.073, .105, .088)); ell('hair', (0, .850, -.012), (.083, .095, .092)); ell('skin', (0, .805, .108), (.013, .02, .014), 4, 3)
    for s in (-1, 1):
        sh = V(s * .185, .575, 0); el, hd = [(V(s * .235, .34, .05), V(s * .09, .20, .27)), (V(s * .235, .40, .15), V(s * .035, .50, .33)), (V(s * .30, .76, .06), V(s * .21, 1.02, .08))][pose]
        K.tube('crowd', [sh, (sh + el) / 2, el], .046, 6); K.tube('skin', [el, hd], .031, 6); ell('skin', hd + nrm(hd - el) * .04, (.034, .045, .034), 5, 3)
        K.tube('jeans', [[s * .09, .09, -.04], [s * .11, .12, .20], [s * .115, .10, .42], [s * .115, .02, .47], [s * .115, -.30, .47]], .068, 7); K.bx('hair', s * .115, -.36, .52, .045, .04, .12)
def _ell(c, r, n=6, m=4):
    a = np.arange(n) / n * 2 * np.pi; P = [np.array([0, 1.0, 0])]; 
    for j in range(1, m): t = math.pi * j / m; P += [np.array([math.sin(t) * math.cos(q), math.cos(t), math.sin(t) * math.sin(q)]) for q in a]
    P.append(np.array([0, -1.0, 0])); P = np.array(P); T = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)]
    for j in range(m - 2): b = 1 + j * n; T += [[b + i, b + n + i, b + n + (i + 1) % n] for i in range(n)] + [[b + i, b + n + (i + 1) % n, b + (i + 1) % n] for i in range(n)]
    b = 1 + (m - 2) * n; T += [[b + i, len(P) - 1, b + (i + 1) % n] for i in range(n)]; return P * r + c, nrm(P / r), T
def lamp(K): K.tube('dark', [[0, 0, 0], [0, 8.6, 0], [0, 9.6, .5], [0, 9.9, 1.6], [0, 9.95, 2.4]], .085, 10); K.bx('dark', 0, 9.9, 2.8, .16, .06, .5, .03); K.bx('dark', 0, .5, 0, .16, .5, .16, .03)

def hiproof(K, x0, z0, w, d, y, over=.55, pitch=.34, mat='rooftile', gable=False):
    """clay roof on a w x d block centred at (x0, z0): boarded eaves, tiled slopes, ridge tiles"""
    W, D = w / 2 + over, d / 2 + over; flip = D > W
    if flip: W, D = D, W
    h = D * pitch; r = W if gable else max(W - D, .01); M = (lambda a, b: (x0 + b, z0 - a)) if flip else (lambda a, b: (x0 + a, z0 + b)); P = lambda a, yy, b: np.array([M(a, b)[0], y + yy, M(a, b)[1]])
    L = math.hypot(D, h); K.bx('white', x0, y - .06, z0, (D if flip else W) - .04, .07, (W if flip else D) - .04)
    for s in (1, -1):
        q = np.array([P(-W * s, .03, D * s), P(W * s, .03, D * s), P(r * s, h, 0), P(-r * s, h, 0)]); n = nrm(np.cross(q[1] - q[0], q[2] - q[0])); n = n if n[1] > 0 else -n; K.add(mat, q, np.repeat(n[None], 4, 0), [[0, 1, 2], [0, 2, 3]], uv=np.array([[0, 0], [2 * W, 0], [W + r, L], [W - r, L]]), tone=.5)
        if not gable: q = np.array([P(W * s, .03, D * s), P(W * s, .03, -D * s), P(r * s, h, 0)]); n = nrm(np.cross(q[1] - q[0], q[2] - q[0])); n = n if n[1] > 0 else -n; K.add(mat, q, np.repeat(n[None], 3, 0), [[0, 1, 2]], uv=np.array([[0, 0], [2 * D, 0], [D, L]]), tone=.45)
    a, b = P(-r, h + .02, 0), P(r, h + .02, 0); K.tube('ridge', [a, b], .13, 8)
    if not gable: [K.tube('ridge', [P(s * r, h, 0), P(s * W, .06, t * D)], .11, 6) for s in (1, -1) for t in (1, -1)]
    else: [K.add('plaster0', np.array([P(s * (W - over), 0, D - over), P(s * (W - over), h * (D - over) / D, 0), P(s * (W - over), 0, -D + over)]), np.repeat((nrm(P(s, 0, 0) - P(0, 0, 0)))[None], 3, 0), [[0, 1, 2]]) for s in (1, -1)]
def block(K, x0, z0, w, d, floors, mat, rng, shut='shutg', arches=False, fh=3.05, base=9.0, roof='hip', blind=()):
    """one plastered house block: deep windows with shutters, stone sills, plinth running into the hillside"""
    H = floors * fh + .35; K.bx('rubble', x0, .28 - base / 2, z0, w / 2 + .12, base / 2 + .28, d / 2 + .12); q = ring_poly('box', w - .5, d - .5, 0) + np.array([x0, z0]); K.wall('tint', q, .1, H - .1)
    for (L, D, ax) in ((w, d, 0), (d, w, 1)):
        for s in (-1, 1):
            face = (ax, s); n = max(1, int(round(L / 3.1))); b = L / n; hole = []; wins = []
            for i in range(n):
                for f in range(floors):
                    x = -L / 2 + b * (i + .5); y = f * fh
                    if face in blind or (rng.random() < .16 and n > 2): continue
                    door = f == 0 and rng.random() < .45 or (f > 0 and rng.random() < .22); hw_, y0, hh = (.62, y + .32, 2.25) if door else (.5, y + 1.15, 1.35)
                    if arches and f == 0 and face == (0, 1): hw_, y0, hh = min(b * .38, 1.35), y + .3, 1.55; o = np.concatenate([[[x - hw_, y0], [x + hw_, y0]], arc(x, y0 + hh, hw_, hw_, 0, math.pi, 11)])[::-1]; hole.append(o); wins.append((x, y0, hw_, hh, 2, f)); continue
                    hole.append(rect(x - hw_, y0, x + hw_, y0 + hh)[::-1]); wins.append((x, y0, hw_, hh, int(door), f))
            X = XA * s if ax == 0 else -ZA * s; nrmv = ZA * s if ax == 0 else XA * s; o = np.array([x0, 0, z0]) + nrmv * (D / 2); K.plate(mat, rect(-L / 2, 0, L / 2, H), hole, o, X, UP, .30, sub=2.2)
            for (x, y0, hw_, hh, kind, f) in wins:
                c = o + X * x
                if kind == 2: continue
                K.box('white', c - nrmv * .19 + UP * (y0 + hh / 2), X, UP, nrmv, (.035, hh / 2, .03), 0); K.box('white', c - nrmv * .19 + UP * (y0 + hh * .62), X, UP, nrmv, (hw_, .03, .03), 0); [K.box('white', c - nrmv * .19 + X * e * (hw_ - .04) + UP * (y0 + hh / 2), X, UP, nrmv, (.045, hh / 2, .035), 0) for e in (-1, 1)]; K.box('white', c - nrmv * .19 + UP * (y0 + hh - .04), X, UP, nrmv, (hw_, .045, .035), 0)
                if not kind: K.box('sill', c + nrmv * .05 + UP * (y0 - .05), X, UP, nrmv, (hw_ + .12, .05, .12), .01)
                if rng.random() < .86:
                    for e in (-1, 1):
                        cc = c + X * e * (hw_ * 1.5 + .04) + nrmv * .045 + UP * (y0 + hh / 2); K.box(shut, cc, X, UP, nrmv, (hw_ / 2, hh / 2, .025), .008, tone=rng.random()); [K.box(shut, cc + nrmv * .02 + UP * u, X, UP, nrmv, (hw_ / 2 - .05, .012, .018), 0, tone=.1) for u in np.linspace(-hh / 2 + .12, hh / 2 - .12, 7)]
                if kind and f > 0:
                    K.box('sill', c + nrmv * .5 + UP * (y0 - .1), X, UP, nrmv, (hw_ + .75, .08, .55), .02); [K.box('iron', c + nrmv * 1.0 + X * u + UP * (y0 + .48), X, UP, nrmv, (.012, .48, .012), 0) for u in np.linspace(-hw_ - .7, hw_ + .7, 15)]; K.box('iron', c + nrmv * 1.0 + UP * (y0 + .96), X, UP, nrmv, (hw_ + .72, .02, .025), 0)
                    for e in (-1, 1): [K.box('iron', c + nrmv * u + X * e * (hw_ + .7) + UP * (y0 + .48), X, UP, nrmv, (.012, .48, .012), 0) for u in np.linspace(.1, .9, 6)]; K.box('iron', c + nrmv * .5 + X * e * (hw_ + .7) + UP * (y0 + .96), X, UP, nrmv, (.02, .02, .5), 0)
    if roof == 'flat': P = ring_poly('box', w, d, 0) + np.array([x0, z0]); K.slab('sill', P, H - .05, H + .08, .12); K.lid('tilefloor', ring_poly('box', w - .5, d - .5, 0) + np.array([x0, z0]), H + .1); K.wall(mat, P, H, H + .95); K.wall(mat, (P - [x0, z0])[::-1] * .97 + [x0, z0], H, H + .95); K.slab('sill', P, H + .95, H + 1.02, .06)
    else: hiproof(K, x0, z0, w, d, H + .06, gable=roof == 'gable')
    if roof != 'flat': cx, cz = x0 + rng.uniform(-.28, .28) * w, z0 + rng.uniform(-.2, .2) * d; K.bx(mat, cx, H + 1.0, cz, .35, 1.1, .3); K.bx('ridge', cx, H + 2.2, cz, .45, .06, .4); [K.bx('ridge', cx + e * .2, H + 2.34, cz, .1, .1, .22) for e in (-1, 1)]
    return H
def terrace(K, x0, x1, z0, z1, y=.3, base=9.0, pergola=False, rng=None):
    """garden terrace: rubble wall, tiled floor, parapet or pergola"""
    cx, cz, a, b = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2; K.bx('rubble', cx, y - base / 2, cz, a, base / 2, b); K.bx('tilefloor', cx, y + .02, cz, a - .2, .03, b - .2)
    for (px, pz, hx, hz) in ((cx, z1 - .17, a, .17), (x0 + .17, cz, .17, b), (x1 - .17, cz, .17, b)): K.bx('rubble', px, y + .42, pz, hx, .42, hz); K.bx('sill', px, y + .87, pz, hx + .05, .05, hz + .05)
    if pergola:
        for x in np.linspace(x0 + .6, x1 - .6, max(2, int((x1 - x0) / 3) + 1)): [K.bx('plaster0', x, y + 1.2, z, .17, 1.25, .17) for z in (z1 - .6,)]; K.bx('planks', x, y + 2.52, cz, .07, .09, b)
        K.bx('planks', cx, y + 2.42, z1 - .6, a, .09, .08); [K.bx('planks', cx, y + 2.66, z, a, .035, .035) for z in np.linspace(z0 + .3, z1 - .3, 7)]
def villa0(K): r = np.random.default_rng(21); block(K, 0, 0, 13, 9, 2, 'plaster2', r); block(K, 5.2, 5.6, 6.2, 5.4, 1, 'plaster2', r, roof='flat', arches=True); terrace(K, -7.2, 2.0, 4.6, 9.5, pergola=True)
def villa1(K): r = np.random.default_rng(22); block(K, 0, 0, 9, 9, 3, 'plaster1', r, 'shutb'); block(K, -7.4, .8, 6.2, 7.4, 2, 'plaster1', r, 'shutb', blind=((1, 1),)); terrace(K, -10.6, 5.4, 4.7, 8.6)
def villa2(K): r = np.random.default_rng(23); block(K, 0, 0, 15, 8.4, 2, 'plaster0', r, arches=True, roof='gable'); terrace(K, -8.6, 8.6, 4.3, 9.0)
def villa3(K): r = np.random.default_rng(24); block(K, 0, 0, 8.4, 8.0, 3, 'plaster3', r, roof='flat'); block(K, 6.6, -.7, 5.2, 6.4, 2, 'plaster0', r, 'shutb'); terrace(K, -4.6, 9.6, 4.1, 7.6)
def villa4(K): r = np.random.default_rng(25); block(K, 0, 0, 10.5, 8.2, 2, 'plaster3', r, 'shutb', roof='gable'); terrace(K, -5.6, 5.6, 4.2, 8.4, pergola=True)
def campanile(K):
    r = np.random.default_rng(26); block(K, 0, 0, 10, 17, 2, 'plaster0', r, roof='gable', blind=((1, 1), (1, -1), (0, 1))); K.bx('rubble', -7.2, 4.0, 5.2, 2.0, 13, 2.0); K.bx('sill', -7.2, 17.0, 5.2, 2.2, .14, 2.2); [K.bx('rubble', -7.2 + a * 1.55, 18.7, 5.2 + b * 1.55, .42, 1.6, .42) for a in (-1, 1) for b in (-1, 1)]; K.bx('sill', -7.2, 20.4, 5.2, 2.25, .16, 2.25); hiproof(K, -7.2, 5.2, 4, 4, 20.7, .3, .55); K.tube('iron', [[-7.2, 21.6, 5.2], [-7.2, 23.4, 5.2]], .04, 6); K.bx('iron', -7.2, 22.9, 5.2, .35, .035, .035)
def sailing(K, L=12.0):
    """sloop under sail, heeling a little"""
    B = L * .28; hull(K, L, B, L * .085, L * .02, rake=.1); y = L * .085; cabin(K, -L * .10, L * .20, B * .5, y - .08, .62, .6, 3.0, lip=.02); m = L * 1.32; K.tube('metal', [[L * .08, y, 0], [L * .08, y + m, 0]], .075, 8); K.tube('metal', [[L * .08, y + 1.5, 0], [-L * .36, y + 1.4, .5]], .06, 8)
    for (T0, A0, C0, bel) in (((L * .06, y + m * .97, 0), (L * .06, y + 1.7, 0), (-L * .36, y + 1.6, .5), .75), ((L * .12, y + m * .88, 0), (L * .49, y + .6, 0), (L * .05, y + 1.2, .9), .9)):
        T0, A0, C0 = map(np.array, (T0, A0, C0)); n = 9; G = []
        for i in range(n):
            u = i / (n - 1); a, b = A0 + (T0 - A0) * u, C0 + (T0 - C0) * u
            for j in range(n): v = j / (n - 1); G.append(a + (b - a) * v + ZA * bel * math.sin(math.pi * v) * (1 - u) ** .7)
        G = np.array(G).reshape(n, n, 3); N_ = nrm(np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)) + 1e-9); ii = np.arange(n * n).reshape(n, n); a, b, c, d = ii[:-1, :-1].ravel(), ii[:-1, 1:].ravel(), ii[1:, :-1].ravel(), ii[1:, 1:].ravel(); t = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, c], 1)]); sg = np.sign(N_[..., 2].mean() + 1e-9)
        K.add('sail', G.reshape(-1, 3), N_.reshape(-1, 3) * sg, t); K.add('sail', G.reshape(-1, 3), -N_.reshape(-1, 3) * sg, t)

J = {  # name: (builder, natural size w,h,d)
    'glass0': (lambda K: glass_tower(K, 40, 40, 44, 4.0, 3.0, fins=1.6, seed=1), (40, 176, 40)), 'glass1': (lambda K: glass_tower(K, 46, 32, 36, 4.0, 0, 'lens', seed=2), (46, 144, 32)), 'glass2': (lambda K: glass_tower(K, 38, 38, 52, 4.0, 0, 'ell', fins=3.2, seed=3), (38, 208, 38)), 'glass3': (lambda K: glass_tower(K, 34, 44, 28, 4.0, .02, fins=3.0, seed=4), (34, 112, 44)),
    'condo0': (lambda K: condo(K, 36, 24, 36), (36, 115, 24)), 'condo1': (lambda K: condo(K, 32, 28, 28, seed=6, round_=True), (32, 90, 28)), 'condo2': (lambda K: condo(K, 44, 22, 18, seed=7), (44, 58, 22)),
    'office0': (lambda K: office(K, 38, 32, 26), (38, 99, 32)), 'office1': (lambda K: office(K, 34, 34, 16, 3.8, 3.4, 1.3, 1.5, 'tan', .55, 8), (34, 61, 34)), 'office2': (lambda K: office(K, 48, 30, 10, 4.0, 6.0, .8, 1.0, 'white', .7, 9), (48, 40, 30)),
    'ribbon0': (lambda K: ribbon(K, 54, 22, 8), (54, 27, 22)), 'ribbon1': (lambda K: ribbon(K, 36, 28, 14, seed=11, mat='tan'), (36, 48, 28)), 'low0': (lambda K: lowrise(K, 26, 16, 5, 'plaster', 12, True), (26, 20, 16)), 'low1': (lambda K: lowrise(K, 22, 18, 6, 'plasterw', 13), (22, 21, 18)), 'low2': (lambda K: lowrise(K, 34, 15, 4, 'plasterw', 14, True), (34, 16, 15)),
    'terminal': (terminal, (98, 14, 44)), 'shed': (shed, (60, 14, 28)), 'stand': (stand, (30, 14, 18)), 'pontoon': (pontoon, (60, 1, 12)), 'yacht0': (yacht, (26, 8, 6)), 'yacht1': (lambda K: yacht(K, 17.0), (17, 6, 4)), 'cruiser': (cruiser, (11, 3, 3)), 'sail0': (sailboat, (13, 18, 4)), 'crane': (sts, (80, 60, 26)), 'ship': (ship, (190, 46, 29)), 'lamp': (lamp, (3, 10, 1)), **{f'person{i}': ((lambda K, i=i: person(K, i)), (.4, 1, .5)) for i in range(3)},
    'villa0': (villa0, (15, 9, 17)), 'villa1': (villa1, (17, 12, 14)), 'villa2': (villa2, (17, 9, 14)), 'villa3': (villa3, (15, 11, 12)), 'villa4': (villa4, (12, 9, 13)), 'church': (campanile, (17, 23, 18)), 'sail1': (sailing, (13, 18, 4))}
if __name__ == '__main__':
    # Neo-Harbor's buildings, stand, people and lamps now come from towers.py and photocity.py
    for q in ('glass0', 'glass1', 'glass2', 'glass3', 'condo0', 'condo1', 'condo2', 'office0', 'office1', 'office2', 'ribbon0', 'ribbon1', 'low0', 'low1', 'low2', 'stand', 'yacht1', 'lamp', 'person0', 'person1', 'person2'): J.pop(q)
    from concurrent.futures import ProcessPoolExecutor
    A = Solid(); meta = {}
    for nm, (f, dim) in J.items():
        K = Kit(); f(K); K.occlude(24, 9.0) if not nm.startswith('person') else None; meta[nm] = dict(dim=dim, tris=K.n); print(nm, K.n, flush=True)
        for mat, L in K.g.items(): A.g[f'{nm}__{mat}'] = L
    A.write(f'{OUT}/city_kit'); json.dump(meta, open(f'{ROOT}/data/world/city_kit.json', 'w'))
    i = json.load(open(f'{OUT}/city_kit.json')); assert all(e['nv'] for e in i)
