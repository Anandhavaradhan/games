"""Neo-Harbor's buildings: modelled floor plates, balconies, fins and crowns, dressed in pictures. All fronts lie on one sheet (assets/city/fronts.png), so a building is one draw.
python towers.py sheet | kit ; then pack.gd -- city kit3
COLOR = brightness of plain parts, layer of the sheet (x 8), paint of plain parts (x 16), occlusion."""
from photocity import *
from PIL import ImageDraw
W2 = os.environ.get('W2OUT', '/home/user/w2'); PLAIN, PANE = 31, 30; GRID = (4, 7)
# wall colour each front is brought to (what the stone or paint really looks like in flat light), and how much of the picture's own colour stays
PAINT = dict(glass1=(.34, .36, .38), glass2=(.40, .42, .43), glass3=(.50, .50, .49), lobby=(.36, .37, .38), condo1=(.74, .71, .65), stone1=(.60, .51, .40), ribbon1=(.72, .71, .68), brown1=None, hotel1=(.80, .78, .73), shops=None, roof=(.40, .39, .37),
             condo2=(.66, .55, .42), stone2=(.42, .42, .41), glass4=(.70, .71, .70), condo3=(.76, .73, .66), office1=(.78, .78, .77), med1=(.80, .72, .56), pod1=(.76, .75, .72), w_glass1=(.45, .47, .49), w_white1=(.80, .79, .76), w_teal1=(.62, .60, .54))
KEEP = dict(office1=.4, condo3=.6, w_teal1=1.0, glass4=.6)  # tinted glass keeps its colour
NAMES = [n for n in F if os.path.exists(FR + n + '_a.jpg')]
LAYER = {n: i for i, n in enumerate(NAMES)}
def sheet():
    from scipy.ndimage import gaussian_filter as G
    S = np.zeros((GRID[1] * 1024, GRID[0] * 1024, 4), np.uint8); S[..., :3] = 110
    for n, i in LAYER.items():
        a = np.asarray(Image.open(FR + n + '_a.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255; m = np.asarray(Image.open(FR + n + '_m.jpg').convert('L').resize((1024, 1024), Image.LANCZOS)).astype(np.float32)[..., None] / 255
        l = (a @ np.array([.3, .59, .11]))[..., None]; gl = m[..., 0] > .6; wl = m[..., 0] < .3
        # walls: the picture's light and dark on the material's own colour
        c = PAINT.get(n, None)
        if c is not None and wl.sum() > 2000: w = l / max(np.median(l[wl]), .05) * np.array(c); w = w * .72 + .28 * a * (np.array(c).mean() / max(np.median(l[wl]), .05))
        else: w = a * np.array([1.04, 1.0, .93])
        # glass: the sky the picture mirrored is taken out, what stands behind the pane stays; the game's own sky is mirrored later
        if gl.sum() > 2000: lo = np.percentile(l[gl], 30); up = np.clip((l - lo) / max(1 - lo, .1), 0, 1); dn = np.clip(l / max(lo, .04), 0, 1); g = (.035 + .075 * dn + .62 * up ** 1.15) * ((1 - KEEP.get(n, .2)) * np.array([.95, 1.0, 1.03]) + KEEP.get(n, .2) * a / np.maximum(l, .05))
        else: g = w
        o = np.clip(w * (1 - m) + g * m, 0, 1); y, x = divmod(i, GRID[0]); S[y * 1024:(y + 1) * 1024, x * 1024:(x + 1) * 1024] = (np.concatenate([o, m], 2) * 255).astype(np.uint8); print(i, n, 'glass', round(float(m.mean()), 2))
    Image.fromarray(S, 'RGBA').save(OUT + 'fronts.png', compress_level=3)
    imp = OUT + 'fronts.png.import'
    if not os.path.exists(imp): open(imp, 'w').write('[remap]\n\nimporter="2d_array_texture"\ntype="CompressedTexture2DArray"\n\n[params]\n\ncompress/mode=2\ncompress/high_quality=false\ncompress/lossy_quality=0.7\ncompress/hdr_compression=1\ncompress/channel_pack=0\nmipmaps/generate=true\nmipmaps/limit=-1\nslices/horizontal=%d\nslices/vertical=%d\n' % GRID)
def off(P, g):
    """outline pushed out by g metres, corners kept"""
    P = np.asarray(P, float); e = np.roll(P, -1, 0) - P; d = e / (np.linalg.norm(e, axis=1, keepdims=True) + 1e-9); n = np.stack([d[:, 1], -d[:, 0]], 1); s = np.sign((n * ((P + np.roll(P, -1, 0)) / 2 - P.mean(0))).sum()); n *= s; a = np.roll(n, 1, 0); m = (a + n) / (1 + (a * n).sum(1, keepdims=True)).clip(.25); return P + m * g
def rect(w, d, ch=0., r=0., k=5):
    x, z = w / 2, d / 2
    if r: return np.concatenate([arc(sx * (x - r), sz * (z - r), r, r, math.radians(t), math.radians(t + 90), k) for sx, sz, t in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270))])
    if ch: return np.array([[x, z - ch], [x - ch, z], [-x + ch, z], [-x, z - ch], [-x, -z + ch], [-x + ch, -z], [x - ch, -z], [x, -z + ch]], float)
    return np.array([[x, z], [-x, z], [-x, -z], [x, -z]], float)
def ell(w, d, k=28): return arc(0, 0, w / 2, d / 2, 0, 2 * math.pi, k + 1)[:-1]
def bow(w, d, b, k=9):
    """a slab whose long front swells out by b metres"""
    t = np.linspace(-1, 1, k); return np.concatenate([np.stack([-t * w / 2, d / 2 - b + b * (1 - t ** 2)], 1), [[-w / 2, -d / 2], [w / 2, -d / 2]]])
def ang(P): e = np.roll(P, -1, 0) - P; return e / (np.linalg.norm(e, axis=1, keepdims=True) + 1e-9)
class TK(Kit):
    AO = 1.0
    def add(self, mat, P, N, T, tone=.5, paint=0, layer=None, **k):
        if layer is None: tone = np.clip(TONE[mat] + (np.asarray(tone, float) - .5) * .16, 0, 1) if mat in TONE else tone; layer = PLAIN
        for q in ('soot', 'grow'): k.pop(q, None)
        Solid.add(self, 'city', P, N, T, tone=tone, soot=layer * 8 / 255 + .001, grow=paint * 16 / 255 + .001, **k)
    def skin(self, nm, P, y0, y1, P1=None, shift=0., rows=None):
        """walls round outline P (P1 at the top), picture nm: whole panes on every side, storeys counted down from the top"""
        f = F[nm]; W, H = f['m']; P = np.asarray(P, float); P1 = P if P1 is None else np.asarray(P1, float); d = ang(P); L = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1); n = len(P); nr = np.stack([d[:, 1], -d[:, 0]], 1); sg = np.sign((nr * ((P + np.roll(P, -1, 0)) / 2 - P.mean(0))).sum()); nr *= sg
        r0, r1 = f.get('loop', [0, 1]); seg = []; y = y1; v = 0.0; nb = f['cells'][0]; bay = W / nb
        if f.get('base'): seg = [(y1, y0, 0.0, 1.0)]
        else:
            if rows: v = rows / f['cells'][1]
            while y > y0 + 1e-6: ve = 1.0 if v < r1 - 1e-6 and r1 >= 1 - 1e-6 else (r1 if v < r1 - 1e-6 else 1.0); yb = max(y0, y - (ve - v) * H); seg.append((y, yb, v, v + (y - yb) / H)); y = yb; v = r0
        sharp = [(d[i - 1] * d[i]).sum() < .88 for i in range(n)]; st = sharp.index(True) if any(sharp) else 0; order = [(st + i) % n for i in range(n)]; runs = []
        for i in order:
            if sharp[i] or not runs: runs.append([])
            runs[-1].append(i)
        for ri, R in enumerate(runs):
            tot = L[R].sum(); cnt = max(1, round(tot / bay)); sc = cnt / nb / tot; u0 = round((shift + .37 * ri) * nb) / nb; cu = 0.
            for j, i in enumerate(R):
                i2 = (i + 1) % n; na = nrm(nr[i] + nr[R[j - 1]]) if j else (nrm(nr[i] + nr[i - 1]) if len(runs) == 1 and not any(sharp) else nr[i]); nb2 = nrm(nr[i] + nr[R[j + 1]]) if j + 1 < len(R) else (nrm(nr[i] + nr[i2]) if len(runs) == 1 and not any(sharp) else nr[i])
                ua, ub = cu * sc, (cu + L[i]) * sc; cu += L[i]
                if -d[i][1] * nr[i][0] + d[i][0] * nr[i][1] < 0: ua, ub = cnt / nb - ua, cnt / nb - ub
                for (t, b, va, vb) in seg:
                    kt, kb = (t - y0) / (y1 - y0), (b - y0) / (y1 - y0); q = lambda a, k: P[a] * (1 - k) + P1[a] * k; A, B, C, D = q(i, kb), q(i2, kb), q(i2, kt), q(i, kt)
                    self.add('', [[A[0], b, A[1]], [B[0], b, B[1]], [C[0], t, C[1]], [D[0], t, D[1]]], [[na[0], 0, na[1]], [nb2[0], 0, nb2[1]], [nb2[0], 0, nb2[1]], [na[0], 0, na[1]]], [[0, 1, 2], [0, 2, 3]], layer=LAYER[nm], uv=np.array([[u0 + ua, vb], [u0 + ub, vb], [u0 + ub, va], [u0 + ua, va]]))
    def slope(self, nm, P, y0, top):
        """the end of a shaft cut by a sloping plane: top(x, z) = height there"""
        f = F[nm]; W, H = f['m']; P = np.asarray(P, float); n = len(P); c = P.mean(0); ys = [top(*p) for p in P]; ym = max(ys); r0 = f.get('loop', [0, 1])[0]
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; L = np.linalg.norm(b - a); d = (b - a) / L; o = np.array([d[1], -d[0]]); o *= np.sign((o * ((a + b) / 2 - c)).sum()); k = max(1, round(L / W * f['cells'][0])) / f['cells'][0]; u = [0, k] if -d[1] * o[0] + d[0] * o[1] > 0 else [k, 0]; v = lambda y: r0 + (ym - y) / H
            self.add('', [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], ys[(i + 1) % n], b[1]], [a[0], ys[i], a[1]]], [[o[0], 0, o[1]]] * 4, [[0, 1, 2], [0, 2, 3]], layer=LAYER[nm], uv=np.array([[u[0], v(y0)], [u[1], v(y0)], [u[1], v(ys[(i + 1) % n])], [u[0], v(ys[i])]]))
        t = earcut.triangulate_float64(P, np.array([n], np.uint32)).reshape(-1, 3); q = np.stack([P[:, 0], ys, P[:, 1]], 1); nn = nrm(np.cross(q[1] - q[0], q[2] - q[1])); nn = nn if nn[1] > 0 else -nn; self.add('panel', q, [nn] * n, t, tone=.5)
        for i in range(n): self.beam('white', q[i], q[(i + 1) % n], .5, .7, tone=.5, bev=0)
    def ledge(self, P, y0, y1, g0, g1, mat='white', **k):
        """a band round the building: from g0 to g1 metres outside the outline"""
        a, b = off(P, g0), off(P, g1); n = len(b); d = ang(b); o = np.stack([d[:, 1], -d[:, 0]], 1); o *= np.sign((o * ((b + np.roll(b, -1, 0)) / 2 - b.mean(0))).sum()); V = lambda p, y: np.stack([p[:, 0], np.full(n, y), p[:, 1]], 1); a2, b2 = np.roll(a, -1, 0), np.roll(b, -1, 0); O = np.stack([o[:, 0], 0 * o[:, 0], o[:, 1]], 1); i = np.arange(n); T = np.concatenate([np.stack([i, i + n, i + 2 * n], 1), np.stack([i, i + 2 * n, i + 3 * n], 1)])
        self.add(mat, np.concatenate([V(b, y0), V(b2, y0), V(b2, y1), V(b, y1)]), np.concatenate([O] * 4), T, **k)
        if g1 - g0 > .02: self.add(mat, np.concatenate([V(a, y1), V(a2, y1), V(b2, y1), V(b, y1)]), np.repeat(UP[None], 4 * n, 0), T, **k); self.add(mat, np.concatenate([V(a, y0), V(a2, y0), V(b2, y0), V(b, y0)]), np.repeat(-UP[None], 4 * n, 0), T, **k)
    def rail(self, P, y, g, h=1.05):
        """glass balustrade"""
        b = off(P, g); n = len(b); d = ang(b); o = np.stack([d[:, 1], -d[:, 0]], 1); o *= np.sign((o * ((b + np.roll(b, -1, 0)) / 2 - b.mean(0))).sum()); b2 = np.roll(b, -1, 0); V = lambda p, yy: np.stack([p[:, 0], np.full(n, yy), p[:, 1]], 1); O = np.stack([o[:, 0], 0 * o[:, 0], o[:, 1]], 1); i = np.arange(n)
        self.add('', np.concatenate([V(b, y), V(b2, y), V(b2, y + h), V(b, y + h)]), np.concatenate([O] * 4), np.concatenate([np.stack([i, i + n, i + 2 * n], 1), np.stack([i, i + 2 * n, i + 3 * n], 1)]), tone=.62, layer=PANE)
    def bal(self, a, b, o, y, dp=1.7, mat='white'):
        """one balcony along a..b, facing o"""
        a, b, o = (np.asarray(q, float) for q in (a, b, o)); A, B = a + o * dp, b + o * dp; d = (b - a) / np.linalg.norm(b - a); Q = lambda p, yy: [p[0], yy, p[1]]; t = .22; n3 = lambda q: [[q[0], 0, q[1]]] * 4; T = [[0, 1, 2], [0, 2, 3]]
        self.add(mat, [Q(A, y - t), Q(B, y - t), Q(B, y), Q(A, y)], n3(o), T); self.add(mat, [Q(a, y - t), Q(b, y - t), Q(B, y - t), Q(A, y - t)], [[0, -1, 0]] * 4, T, tone=.2); self.add(mat, [Q(a, y), Q(b, y), Q(B, y), Q(A, y)], [[0, 1, 0]] * 4, T, tone=.3)
        for p, q, s in ((a, A, -d), (b, B, d)): self.add(mat, [Q(p, y - t), Q(q, y - t), Q(q, y), Q(p, y)], n3(s), T); self.add('', [Q(p, y), Q(q, y), Q(q, y + 1.05), Q(p, y + 1.05)], n3(s), T, tone=.62, layer=PANE)
        self.add('', [Q(A, y), Q(B, y), Q(B, y + 1.05), Q(A, y + 1.05)], n3(o), T, tone=.62, layer=PANE)
    def fin(self, p, o, w, dp, y0, y1, mat='metal', **k):
        """upright blade on a front: three sides"""
        p, o = np.asarray(p, float), np.asarray(o, float); s = np.array([-o[1], o[0]]); Q = lambda q, y: [q[0], y, q[1]]; T = [[0, 1, 2], [0, 2, 3]]; a, b = p - s * w / 2, p + s * w / 2; A, B = a + o * dp, b + o * dp; n3 = lambda q: [[q[0], 0, q[1]]] * 4
        for u, v, m in ((A, B, o), (a, A, -s), (b, B, s)): self.add(mat, [Q(u, y0), Q(v, y0), Q(v, y1), Q(u, y1)], n3(m), T, **k)
    def fins(self, P, y0, y1, every, w=.18, dp=.45, mat='metal', ends=False, **k):
        P = np.asarray(P, float); c = P.mean(0)
        for i in range(len(P)):
            a, b = P[i], P[(i + 1) % len(P)]; L = np.linalg.norm(b - a); d = (b - a) / L; o = np.array([d[1], -d[0]]); o *= np.sign((o * ((a + b) / 2 - c)).sum()); n = max(1, round(L / every))
            for j in range(0 if ends else 1, n + (1 if ends else 0)): self.fin(a + d * L * j / n, o, w, dp, y0, y1, mat, **k)
    def deckroof(self, P, y, par=1.0, mat='white', seed=1, plant=True, tone=.5, green=False):
        """roof: gravel picture, parapet, plant room, chillers, ducts, masts"""
        P = np.asarray(P, float); r = np.random.default_rng(seed); t = earcut.triangulate_float64(P, np.array([len(P)], np.uint32)).reshape(-1, 3); self.add('', np.stack([P[:, 0], 0 * P[:, 0] + y, P[:, 1]], 1), np.repeat(UP[None], len(P), 0), t, layer=LAYER['roof'], uv=P / 30.0 + r.random(2))
        if par: self.ledge(P, y - .5, y + par, -.35, .10, mat, tone=tone); inn = off(P, -.35); n = len(inn); d = ang(inn); o = np.stack([d[:, 1], -d[:, 0]], 1); o *= -np.sign((o * ((inn + np.roll(inn, -1, 0)) / 2 - inn.mean(0))).sum()); i2 = np.roll(inn, -1, 0); V = lambda p, yy: np.stack([p[:, 0], np.full(n, yy), p[:, 1]], 1); O = np.stack([o[:, 0], 0 * o[:, 0], o[:, 1]], 1); i = np.arange(n); self.add(mat, np.concatenate([V(inn, y), V(i2, y), V(i2, y + par), V(inn, y + par)]), np.concatenate([O] * 4), np.concatenate([np.stack([i, i + n, i + 2 * n], 1), np.stack([i, i + 2 * n, i + 3 * n], 1)]), tone=tone * .8)
        w, d = np.ptp(P, 0) * .72; c = (P.max(0) + P.min(0)) / 2
        if green:
            for i in range(14): p = c + r.uniform(-.48, .48, 2) * [w, d]; s = r.uniform(.8, 1.9); self.bx('dark', p[0], y + s * .5, p[1], s, s * .5, s * .8, .3, tone=r.uniform(.3, 1), paint=5)
        if not plant: return
        self.bx('panel', c[0] + r.uniform(-.1, .1) * w, y + 1.8, c[1], w * r.uniform(.16, .26), 1.8, d * r.uniform(.18, .3), 0, tone=r.random())
        for i in range(int(3 + min(w, d) / 7)): p = c + r.uniform(-.46, .46, 2) * [w, d]; self.bx('panel' if r.random() < .6 else 'metal', p[0], y + .7, p[1], r.uniform(.6, 1.8), .7, r.uniform(.5, 1.3), 0, tone=r.random())
        for i in range(2): p = c + r.uniform(-.3, .3, 2) * [w, d]; self.beam('metal', (p[0], y + .5, p[1]), (p[0] + r.uniform(3, 8), y + .5, p[1]), .6, .5, bev=0)
        p = c + r.uniform(-.25, .25, 2) * [w, d]; self.tube('metal', [[p[0], y, p[1]], [p[0], y + r.uniform(6, 11), p[1]]], .07, 4)
    def base(self, P, h, nm='lobby', canopy=True, mat='white'):
        self.skin(nm, off(P, -.6), 0, h); self.ledge(P, h, h + .5, -.8, .9 if canopy else .1, mat, tone=.45)
    def hip(self, w, d, y, h, paint=0, mat='white', over=.8, ridge=.35, tone=.5):
        """hipped roof"""
        x, z = w / 2 + over, d / 2 + over; rx = max(0, x - z) if ridge == .35 else x * ridge; q = [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]]; a, b = [-rx, y + h, 0], [rx, y + h, 0]
        for pts in ([q[0], q[1], b, a], [q[2], q[3], a, b], [q[1], q[2], b, b], [q[3], q[0], a, a]): p = np.array(pts, float); n = nrm(np.cross(p[1] - p[0], p[2] - p[0])); n = n if n[1] > 0 else -n; self.add(mat, p, [n] * 4, [[0, 1, 2], [0, 2, 3]] if not np.allclose(p[2], p[3]) else [[0, 1, 2]], tone=tone, paint=paint)
        self.bx('white', 0, y - .2, 0, x, .25, z, 0, tone=.4)
def fh(nm): return F[nm]['m'][1] / F[nm]['cells'][1]
B3 = {}
def b(name, pool, dim):
    def w(f): B3[name] = (f, pool, dim); return f
    return w
# ------------------------------------------------------------------ towers
@b('sail', 'tall', (44, 176, 32))
def _(K):
    P = bow(42, 30, 7, 11); K.base(P, 9); K.skin('glass1', P, 9.5, 150); K.slope('glass1', P, 150, lambda x, z: 160 + 15 * (x / 21))
    for y in np.arange(9.5 + 38, 150, 38.): K.ledge(P, y - .5, y + .5, 0, .25, 'metal')
    K.fin((21, -15), (1, 0), .6, 1.1, 9, 178); K.fin((-21, -15), (-1, 0), .6, 1.1, 9, 149)
@b('taper', 'tall', (40, 212, 40))
def _(K):
    P = rect(38, 38, r=5, k=4); K.base(P, 10); a = P; s = [1, .97, .91, .82]; y = [10.5, 80, 145, 198]
    for i in range(3): K.skin('glass2', P * s[i], y[i], y[i + 1], P * s[i + 1], shift=.1 * i); K.ledge(P * s[i + 1], y[i + 1] - .7, y[i + 1] + .3, -.2, .2, 'metal')
    T = P * .82; K.deckroof(T * .93, 198.2, 0, seed=3); K.fins(T, 194, 212, 1.6, .16, .35); K.ledge(T, 211, 211.6, -.1, .4, 'metal'); K.ledge(T, 204, 204.4, -.1, .4, 'metal'); K.tube('metal', [[0, 198, 0], [0, 236, 0]], .35, 6)
@b('roundcondo', 'tall', (36, 128, 30))
def _(K):
    P = ell(33, 27, 26); f = fh('condo1'); K.base(P, 8, 'lobby'); K.skin('ribbon1', P, 8.5, 118, shift=.2)
    for i, y in enumerate(np.arange(8.6 + f, 118, 3.4)): K.ledge(P, y - .2, y + .12, -.1, 1.5, 'white', tone=.55); K.rail(P, y + .12, 1.42)
    K.deckroof(P, 118.2, 1.0, seed=4); Q = P * .62; K.skin('glass3', Q, 118.2, 125); K.deckroof(Q, 125, .6, seed=5, plant=False); K.ledge(Q, 124.6, 125.2, 0, 1.6)
def stacked(K, nm, w, d, h, bays, pen=2, foot='lobby', seed=1, dp=1.7, paint=0, mat='white', deep=True):
    """flats: every flat has its own balcony, side walls between them, a setback top"""
    f = fh(nm) if nm != 'condo1' else 3.1; P = rect(w, d); K.base(P, 8, foot); n = int((h - 8.5) / f); y1 = 8.5 + n * f; K.skin(nm, P, 8.5, y1); r = np.random.default_rng(seed)
    for s in (-1, 1):
        for j in range(bays):
            a = -w / 2 + w * (j + .12) / bays; c = -w / 2 + w * (j + .88) / bays
            for i in range(n): K.bal((a, s * d / 2), (c, s * d / 2), (0, s), 8.5 + i * f + .15, dp * (1 if (i + j) % 7 else .6), mat) if r.random() < .94 else None
            K.fin((a - .1 * w / bays, s * d / 2), (0, s), .28, dp * .92, 8.5, y1 + 1.2, mat, tone=.5) if deep else None
    for s in (-1, 1):
        for i in range(0, n): K.bal((s * w / 2, -d * .22), (s * w / 2, d * .22), (s, 0), 8.5 + i * f + .15, dp * .8, mat)
    K.deckroof(P, y1, 1.1, mat, seed); w2, d2 = w * .74, d * .7
    for i in range(pen): Q = rect(w2 - 3 * i, d2 - 2 * i); K.skin('glass3', Q, y1 + 3.6 * i, y1 + 3.6 * i + 3.4); K.ledge(Q, y1 + 3.6 * i + 3.3, y1 + 3.6 * i + 3.7, -.2, 1.3, mat)
    K.deckroof(rect(w2 - 3 * pen, d2 - 2 * pen), y1 + 3.6 * pen + .1, .5, mat, seed + 3)
@b('flats1', 'tall', (36, 118, 24))
def _(K): stacked(K, 'condo1', 32, 20, 108, 4, 2, seed=6)
@b('flats2', 'tall', (30, 96, 26))
def _(K): stacked(K, 'condo2' if 'condo2' in LAYER else 'stone1', 27, 23, 88, 3, 2, seed=7, foot='shops')
def ribs(K, nm, P, y0, y1, every, w, dp, mat='white', floors=0, **k):
    K.skin(nm, P, y0, y1); K.fins(P, y0, y1 + 1.4, every, w, dp, mat, ends=True, **k)
    if floors:
        for y in np.arange(y0 + floors, y1, floors): K.ledge(P, y - .55, y + .55, 0, dp * .55, mat, **k)
@b('ribs1', 'tall', (36, 122, 30))
def _(K):
    P = rect(33, 27); K.base(P, 9, canopy=False); K.fins(P, 0, 9.5, 5.5, 1.1, 1.0, 'stone', ends=True, paint=3); ribs(K, 'ribbon1', P, 9.5, 112, 2.75, .7, .85, 'stone', 3.85, paint=3); K.ledge(P, 112, 117, -.1, .95, 'stone', paint=3); K.deckroof(P, 116.2, .8, 'stone', 8)
@b('precast', 'tall', (38, 100, 32))
def _(K):
    P = rect(35, 29); K.base(P, 8, 'shops'); f = F['stone1']['m'][1] / 4; K.skin('stone1', P, 8.5, 92); K.ledge(P, 92, 94, -.1, .35, 'tan', paint=3)
    for y in np.arange(8.5 + f, 92, f): K.ledge(P, y - .32, y + .1, 0, .35, 'tan', paint=3)
    K.fins(P, 8.5, 92, 4.1, .5, .35, 'tan', ends=True, paint=3); K.deckroof(P, 93.2, .8, 'tan', 9)
@b('black1', 'tall', (40, 142, 34))
def _(K):
    P = rect(37, 31, ch=4.5); K.base(P, 10, mat='metal'); K.skin('glass3', P, 10.5, 134); K.fins(P, 10.5, 140, 1.85, .10, .38, 'dark', tone=.9)
    for y in (10.5 + 41, 10.5 + 82): K.ledge(P, y - 1.8, y + 1.8, -.1, .12, 'metal')
    K.ledge(P, 134, 140.2, -.1, .15, 'metal', tone=.2); K.deckroof(P, 137, .5, 'metal', 10)
@b('deco', 'tall', (36, 132, 34))
def _(K):
    y = 0; K.base(rect(35, 33), 9, 'shops', False); s = [(34, 32, 9.5, 58), (28, 26, 58, 88), (21, 20, 88, 108)]
    for i, (w, d, a, c) in enumerate(s):
        P = rect(w, d, ch=1.2); K.skin('brown1', P, a, c); K.ledge(P, c - .8, c + .9, -.2, .7, 'tan', paint=3); K.fins(P, a, c + 1.6, w / 5, .8, .45, 'tan', paint=3); K.deckroof(P, c + .5, 0, seed=11 + i, plant=False)
    K.hip(18, 17, 109, 13, paint=1, ridge=0., tone=.6); K.tube('metal', [[0, 121, 0], [0, 134, 0]], .16, 5)
@b('teal', 'tall', (32, 134, 32))
def _(K):
    P = rect(28, 28, r=9, k=6); K.base(P, 8); K.skin('glass4' if 'glass4' in LAYER else 'glass2', P, 8.5, 122, shift=.3); f = 3.3
    for i, y in enumerate(np.arange(8.5 + f, 122, f)): K.ledge(P, y - .15, y + .15, -.1, .9 if i % 9 != 8 else .2, 'white', tone=.6); K.rail(P, y + .15, .85, .95) if i % 9 != 8 else None
    K.deckroof(P, 122.2, 0, seed=12)
    for q in off(P, -.3)[::2]: K.bx('white', q[0], 126, q[1], .22, 4, .22, 0)
    K.ledge(P, 129.6, 130.4, -1.6, .5, 'white')
@b('notch', 'tall', (38, 164, 38))
def _(K):
    a, c = 18, 11.5; P = np.array([[a, c], [c, c], [c, a], [-c, a], [-c, c], [-a, c], [-a, -c], [-c, -c], [-c, -a], [c, -a], [c, -c], [a, -c]], float); K.base(rect(36, 36, ch=6), 10); K.skin('glass1', P, 10.5, 128); K.skin('glass1', P * .8, 128, 148, shift=.3); K.ledge(P, 127.4, 128.8, -.2, .25, 'metal'); K.deckroof(P, 128, 0, seed=13, plant=False); K.ledge(P * .8, 147.4, 152, -.2, .1, 'metal'); K.deckroof(P * .8, 148.4, 0, seed=14); K.fins(P, 10.5, 131, 2.9, .12, .3, 'metal')
@b('twins', 'tall', (54, 150, 30))
def _(K):
    A = rect(24, 24) + [-13, 0]; C = rect(23, 21) + [13.5, 1]; K.base(rect(52, 27), 12, 'lobby'); K.deckroof(rect(52, 27), 12.4, .8, seed=15, green=True, plant=False)
    K.skin('glass2', A, 12.5, 140); K.skin('stone2' if 'stone2' in LAYER else 'stone1', C, 12.5, 112); K.fins(A, 12.5, 145, 2.4, .12, .4, 'metal'); K.ledge(A, 140, 145, -.1, .1, 'metal'); K.deckroof(A, 141, .4, 'metal', 16); K.deckroof(C, 112.2, 1.2, 'panel', 17)
    for y in np.arange(12.5 + 4.1, 112, 4.1): K.ledge(C, y - .35, y + .15, 0, .3, 'panel')
@b('drum', 'tall', (30, 104, 30))
def _(K):
    P = ell(28, 28, 24); K.base(P, 8); f = 3.6; K.skin('ribbon1', P, 8.5, 96)
    for y in np.arange(8.5, 96, f): K.ledge(P, y - .75, y + .55, -.1, .45, 'tan', paint=3, tone=.4)
    K.deckroof(P, 96.4, 1.4, 'tan', 18); Q = ell(17, 17, 18); K.skin('glass3', Q, 96.4, 101.5); K.ledge(Q, 101.3, 102, -.2, 1.0, 'tan', paint=3); K.deckroof(Q, 101.6, 0, seed=19)
def whole(K, nm):
    """a building drawn as one picture from pavement to crown, on all four sides; its strips step back where the picture shows it"""
    f = F[nm]; w, h = f['m']; H = w / 2; st = f.get('whole') or [[0, 1, 0, 0]]; T = [[0, 1, 2], [0, 2, 3]]; top = min(q[3] for q in st)
    for k in range(4):
        o = np.array([(0, 1), (1, 0), (0, -1), (-1, 0)][k], float); t = np.array([o[1], -o[0]]); Q = lambda x, g, y: [t[0] * x + o[0] * (H - g), y, t[1] * x + o[1] * (H - g)]; sh = f.get('turn', 0) * (k % 2)
        for i, (u0, u1, g, v0) in enumerate(st):
            gs = max(st[0][2], 0); a, c = (max(-H + gs, (u - .5) * w) if u < .5 else min(H - gs, (u - .5) * w) for u in (u0, u1)); y = h * (1 - v0)
            K.add('', [Q(a, g, 0), Q(c, g, 0), Q(c, g, y), Q(a, g, y)], [[o[0], 0, o[1]]] * 4, T, layer=LAYER[nm], uv=np.array([[u0, 1], [u1, 1], [u1, v0], [u0, v0]]))
            if i + 1 < len(st) and abs(st[i + 1][2] - g) > .01: g2 = st[i + 1][2]; s = 1 if g2 > g else -1; yy = h * (1 - (v0 if g < g2 else st[i + 1][3])); K.add('dark', [Q(c, g, 0), Q(c, g2, 0), Q(c, g2, yy), Q(c, g, yy)], [[t[0] * s, 0, t[1] * s]] * 4, T, tone=.8)
        rb = f.get('ribs')
        for x in (rb['u'] if rb else []): g = next(q[2] for q in st if q[0] <= x <= q[1]); K.fin(t * (x - .5) * w + o * (H - g), o, rb['w'], rb['d'], h * (1 - rb['v'][1]), h * (1 - rb['v'][0]), rb.get('mat', 'white'), tone=rb.get('tone', .5), paint=rb.get('paint', 0))
    for v, hh, g in f.get('ledges', []): K.ledge(rect(w, w), h * (1 - v) - hh / 2, h * (1 - v) + hh / 2, -.6, g, f.get('trim', 'white'), tone=f.get('tone', .5), paint=f.get('paint', 0))
    P = rect(w - 2 * max(q[2] for q in st), w - 2 * max(q[2] for q in st)); K.deckroof(P, h * (1 - max(q[3] for q in st)) - f.get('sink', 2.5), 0, seed=len(nm) + int(h))
    if f.get('crown'): # open steel crown
        c, k = f['crown']; Q = rect(w * k, w * k, ch=w * k * .22); y = h * (1 - top) - .5; K.fins(Q, y, y + c, 2.4, .22, .22, 'metal', ends=True); [K.ledge(Q, y + c * v, y + c * v + .3, -.12, .16, 'metal') for v in (.33, .66, 1.0)]
for n in NAMES:
    if n.startswith('w_'): B3[n] = ((lambda K, n=n: whole(K, n)), 'tall' if F[n]['m'][1] > 85 else ('mid' if F[n]['m'][1] > 26 else 'low'), (F[n]['m'][0], F[n]['m'][1], F[n]['m'][0]))
if 'condo3' in LAYER:
    @b('gonflats', 'tall', (28, 124, 28))
    def _(K):
        P = ell(24.4, 24.4, 13)[:13]; f = 3.2; n = 34; y = 8.6 + n * f; K.base(P, 8.2); K.skin('condo3', P, 8.6, y); K.fins(P, 8.2, y + 1.0, 50, .5, .85, 'white', ends=True, tone=.5)
        for i in range(1, n + 1): K.ledge(P, 8.6 + i * f - .32, 8.6 + i * f + .05, 0, .8, 'white', tone=.55)
        K.deckroof(P, y + .1, 0, seed=44, plant=False); Q = P * .82; K.skin('condo3', Q, y, y + 6.4); K.ledge(Q, y + 6.2, y + 7.6, -.3, .5, 'white'); K.deckroof(Q, y + 6.8, 0, seed=45)
if 'stone2' in LAYER:
    def granite(K, w, d, h, seed):
        W = 23.5 / 11; P = rect(round(w / W) * W, round(d / W) * W); n = round((h - 9) / 3.9); y = 9 + n * 3.9; K.base(P, 8.6, 'lobby', False, 'stone'); K.skin('stone2', P, 9, y); K.fins(P, 0, y + 1.6, W, .72, .42, 'stone', ends=True, tone=.62); K.ledge(P, y, y + 2.6, -.2, .5, 'stone', tone=.62); K.deckroof(P, y + 1.2, .3, 'stone', seed); Q = rect(w * .5, d * .5); K.skin('glass3', Q, y + 1.2, y + 5.4); K.deckroof(Q, y + 5.4, .4, 'stone', seed + 1)
    B3['granite'] = (lambda K: granite(K, 36, 30, 118, 40), 'tall', (36, 118, 30)); B3['granite2'] = (lambda K: granite(K, 42, 26, 56, 41), 'mid', (42, 56, 26))
# ------------------------------------------------------------------ middle heights
if 'office1' in LAYER:
    def terrace(K, w, d, n, pw, pd, seed):
        f = 3.8; P = rect(w, d); Q = rect(pw, pd); y0 = 9.8; y = y0 + .4 + n * f; K.skin('pod1', Q, 0, y0); K.ledge(Q, y0 - .5, y0 + .5, -.3, .7, 'white'); K.rail(Q, y0 + .5, .3, 1.0); K.deckroof(Q, y0 + .1, 0, seed=seed, green=True, plant=False); r = np.random.default_rng(seed)
        for i in range(9): a = r.uniform(-.47, .47) * pw; s = r.choice((-1, 1)); h = r.uniform(1.4, 2.4); blob(K, (a, y0 + h * 1.5, s * (pd / 2 - 1.8)), (h, h * 1.1, h), seed + i, r.uniform(.4, .7))
        K.skin('office1', P, y0 + .4, y); [K.ledge(P, y - (i + .22) * f - .38, y - (i + .22) * f + .38, 0, .62, 'white', tone=.62) for i in range(n)]
        T = rect(w - 3, d - 3); K.skin('glass3', T, y, y + 4.2); K.ledge(P, y + 4.0, y + 4.9, -.4, .9, 'white', tone=.62); K.deckroof(P, y + 4.6, 0, seed=seed + 1)
    B3['terrace1'] = (lambda K: terrace(K, 44, 26, 11, 56, 34, 60), 'mid', (56, 56, 34)); B3['terrace2'] = (lambda K: terrace(K, 34, 22, 7, 44, 28, 61), 'mid', (44, 41, 28))
@b('officeL', 'mid', (46, 44, 34))
def _(K):
    P = np.array([[23, 17], [-23, 17], [-23, -17], [2, -17], [2, -1], [23, -1]], float); K.base(P, 7); f = 3.85; K.skin('ribbon1', P, 7.5, 40)
    for y in np.arange(7.5 + f, 40.5, f): K.ledge(P, y - .5, y + .35, 0, .5, 'white', tone=.6)
    K.deckroof(P, 40.4, 1.0, seed=20)
@b('stonemid', 'mid', (38, 52, 30))
def _(K):
    P = rect(35, 27); K.base(P, 7.5, 'shops'); f = F['stone1']['m'][1] / 4; K.skin('stone1', P, 8, 46)
    for y in np.arange(8 + f, 46, f): K.ledge(P, y - .3, y + .05, 0, .3, 'tan', paint=3)
    K.ledge(P, 46, 47.6, -.2, .8, 'tan', paint=3); K.deckroof(P, 46.8, .4, 'tan', 21); Q = rect(22, 15); K.skin('glass3', Q, 46.8, 51); K.deckroof(Q, 51, .5, seed=22)
@b('flatsmid', 'mid', (36, 48, 22))
def _(K): stacked(K, 'condo1', 33, 18, 40, 5, 1, 'shops', 23, 1.8)
@b('flatsmid2', 'mid', (30, 58, 24))
def _(K): stacked(K, 'condo2' if 'condo2' in LAYER else 'stone1', 28, 20, 50, 3, 2, 'shops', 24, 1.6)
@b('brickmid', 'mid', (34, 38, 28))
def _(K):
    P = rect(33, 26); K.base(P, 7, 'shops', True); K.skin('brown1', P, 7.5, 34); K.ledge(P, 33.6, 35.4, -.2, .9, 'tan', paint=3); K.ledge(P, 11, 11.6, 0, .4, 'tan', paint=3); K.deckroof(P, 34.6, .3, 'tan', 25)
    K.tube('panel', [[9, 38.2, -6], [9, 43, -6]], 2.1, 10, paint=4); [K.tube('metal', [[9 + 1.5 * a, 34.6, -6 + 1.5 * c], [9 + 1.5 * a, 38.2, -6 + 1.5 * c]], .12, 4) for a in (-1, 1) for c in (-1, 1)]
@b('glassmid', 'mid', (48, 62, 28))
def _(K):
    P = bow(46, 26, 4, 9); K.base(P, 8); K.skin('glass2', P, 8.5, 56); K.fins(P, 8.5, 59, 3.0, .14, .5, 'metal'); K.ledge(P, 56, 57.4, -.2, .2, 'metal'); K.deckroof(P, 56.6, 0, seed=26)
@b('steps', 'mid', (44, 56, 34))
def _(K):
    for i, (w, d, a, c) in enumerate(((42, 32, 0, 22), (36, 26, 22, 38), (28, 20, 38, 52))): P = rect(w, d) + [0, (32 - d) / -2 * .6]; K.base(P, 7) if i == 0 else None; K.skin('glass3', P, 7.5 if i == 0 else a, c); K.ledge(P, c - .4, c + .5, -.3, 1.0); K.deckroof(P, c + .1, .0, seed=27 + i, plant=i == 2, green=True); K.rail(P, c + .5, .9)
# ------------------------------------------------------------------ low
@b('hotel', 'low', (40, 27, 19))
def _(K):
    P = rect(39, 17); K.skin('hotel1', P, 0, 23.4); f = 3.9
    for y in np.arange(5.2, 23, f): K.ledge(P, y - .15, y + .12, 0, .5)
    K.deckroof(P, 23.4, 1.0, seed=30, green=True)
@b('shopsA', 'low', (40, 18, 24))
def _(K): P = rect(38, 22); K.base(P, 7, 'shops'); K.skin('ribbon1', P, 7.5, 15.2); K.ledge(P, 11.2, 11.9, 0, .5); K.ledge(P, 15, 16, -.2, .6); K.deckroof(P, 15.6, .4, seed=31, green=True)
@b('shopsB', 'low', (30, 24, 22))
def _(K): P = rect(29, 21); K.base(P, 7, 'shops'); K.skin('brown1', P, 7.5, 21); K.ledge(P, 20.6, 22, -.2, .8, 'tan', paint=3); K.deckroof(P, 21.4, .3, 'tan', 32)
@b('shopsC', 'low', (34, 25, 20))
def _(K):
    P = rect(32, 17); K.base(P, 6.5, 'shops'); K.skin('stone1', P, 7, 19.4); r = np.random.default_rng(3)
    for y in (7.3, 11.4, 15.5):
        for j in range(5):
            for s in (-1, 1): K.bal((-14.6 + 6 * j, s * 8.5), (-10.6 + 6 * j, s * 8.5), (0, s), y, 1.3)
    K.hip(32, 17, 19.4, 4.2, paint=2, mat='tan', tone=.5)
if 'med1' in LAYER:
    def med(K, x1, seed):
        '''flats with tiled roofs from one picture of the whole street front; x1 = where the picture is cut'''
        px = lambda x: (x - 110) / 987; py = lambda y: (y - 102) / 512; m = 18.5; w = (x1 - 110) / m; d = 15.4; T = [[0, 1, 2], [0, 2, 3]]; L = LAYER['med1']; h = (614 - 166) / m
        def wall(s, xa, xb, ya, yb, out, base=0.):
            a, c = ((xa - 110) / m - w / 2) * s, ((xb - 110) / m - w / 2) * s; z = s * (d / 2 + out); K.add('', [[a, yb, z], [c, yb, z], [c, ya, z], [a, ya, z]], [[0, 0, s]] * 4, T, layer=L, uv=np.array([[px(xa), 1 - yb * m / 512], [px(xb), 1 - yb * m / 512], [px(xb), 1 - ya * m / 512], [px(xa), 1 - ya * m / 512]]))
        for s in (-1, 1):
            wall(s, 110, x1, h, 0, 0)
            if x1 > 1000: wall(s, 527.6, 677, 27.7, 0, .35); c = ((527.6 + 677) / 2 - 110) / m - w / 2; [K.add('tan', [[(c + e * 4.04) * s, 0, s * (d / 2)], [(c + e * 4.04) * s, 0, s * (d / 2 + .35)], [(c + e * 4.04) * s, 27.7, s * (d / 2 + .35)], [(c + e * 4.04) * s, 27.7, s * (d / 2)]], [[e * s, 0, 0]] * 4, T, tone=.6) for e in (-1, 1)]
            for a, c in ((176, 282), (359, 527), (679, 847), (924, 1029)):
                if c <= x1 + 2:
                    for y in (219.5, 275, 331, 387, 442.5, 498, 551): K.bal((((a - 110) / m - w / 2) * s, s * d / 2), (((c - 110) / m - w / 2) * s, s * d / 2), (0, s), (614 - y) / m + .1, 1.15, 'tan')
            for k in range(2): # gable ends: the plain bays of the picture, twice
                z0, z1 = (-d / 2 + k * d / 2), (k * d / 2); u0, u1 = (px(527.6), px(677)) if k else (px(677), px(527.6)); X = s * w / 2; K.add('', [[X, 0, z0], [X, 0, z1], [X, h, z1], [X, h, z0]], [[s, 0, 0]] * 4, T, layer=L, uv=np.array([[u0, 1], [u1, 1], [u1, 1 - h * m / 512], [u0, 1 - h * m / 512]]))
        K.hip(w, d, h, 2.9, paint=2, mat='tan', over=.7, tone=.42)
        if x1 > 1000: K.bx('tan', 0, h + 1.8, 0, 4.04, 1.75, d / 2 - .05, 0, tone=.6); q = [[-4.6, 27.7, -d / 2 - .8], [4.6, 27.7, -d / 2 - .8], [4.6, 27.7, d / 2 + .8], [-4.6, 27.7, d / 2 + .8]]; e, g = [0, 29.3, -d / 2 + 3], [0, 29.3, d / 2 - 3]; [K.add('tan', p, [nrm(np.array(n, float))] * len(p), [[0, 1, 2], [0, 2, 3]][:len(p) - 2], tone=.42, paint=2) for p, n in (([q[3], q[0], e, g], (-1.6, 4.6, 0)), ([q[1], q[2], g, e], (1.6, 4.6, 0)), ([q[2], q[3], g], (0, 3.8, 1.6)), ([q[0], q[1], e], (0, 3.8, -1.6)))]
        r = np.random.default_rng(seed); [K.bx('tan', r.uniform(-.4, .4) * w, h + 2.2, r.uniform(-.15, .15) * d, .4, 1.6, .3, 0, tone=.5) for i in range(3)]
    B3['med1'] = (lambda K: med(K, 1097, 70), 'low', (53.4, 27, 17.7)); B3['med2'] = (lambda K: med(K, 527, 71), 'low', (22.6, 27, 17.7))
@b('sheds', 'low', (46, 13, 28))
def _(K):
    P = rect(44, 26); K.skin('ware1' if 'ware1' in LAYER else 'shops', P, 0, 8); K.ledge(P, 8, 9.4, -.2, 1.4, 'white'); K.deckroof(P, 9, .2, seed=34)
if 'ware1' in LAYER:
    @b('ware', 'port', (60, 15, 28))
    def _(K):
        x, z, h, r = 30., 14., 11., 14.6; K.skin('ware1', rect(2 * x, 2 * z), 0, h); q = lambda a, y, c: [a, y, c]; n = nrm(np.array([0, z, r - h]))
        for s in (-1, 1):
            K.add('metal', [q(-x - .4, h - .1, s * (z + .5)), q(x + .4, h - .1, s * (z + .5)), q(x + .4, r, 0), q(-x - .4, r, 0)], [[0, n[1], s * n[2]]] * 4, [[0, 1, 2], [0, 2, 3]], tone=.75); K.add('panel', [q(s * x, h, -z), q(s * x, h, z), q(s * x, r, 0)], [[s, 0, 0]] * 3, [[0, 1, 2]], tone=.6)
            K.bx('metal', 0, h - .05, s * (z + .55), x + .4, .16, .14, 0, tone=.4)
            for a in np.arange(-x + 5, x, 10.): K.add('', [q(a - 1.1, h + .9, s * (z - 2.6)), q(a + 1.1, h + .9, s * (z - 2.6)), q(a + 1.1, r - .5, s * 1.6), q(a - 1.1, r - .5, s * 1.6)], [[0, n[1], s * n[2]]] * 4, [[0, 1, 2], [0, 2, 3]], tone=.6, layer=PANE)
        for a in np.arange(-x + 6, x, 12.): K.bx('metal', a, r + .3, 0, .9, .6, .9, 0)
# ------------------------------------------------------------------ far town: a few faces each
def house(K, nm, w, d, h, roof, seed): P = rect(w, d); K.skin(nm, P, 0, h, shift=seed * .17); (K.hip(w, d, h, h * .22 + 1.5, paint=2, mat='tan', over=.5) if roof == 'hip' else K.lid2(P, h, seed))
def lid2(self, P, y, seed): self.add('panel', np.stack([P[:, 0], 0 * P[:, 0] + y, P[:, 1]], 1), np.repeat(UP[None], 4, 0), [[0, 1, 2], [0, 2, 3]], tone=.6 + .1 * (seed % 5)); self.ledge(P, y - .2, y + .7, -.3, .05, 'white', tone=.5); self.bx('panel', 0, y + 1, 0, np.ptp(P[:, 0]) * .14, 1.2, np.ptp(P[:, 1]) * .16, 0)
TK.lid2 = lid2
for i, (nm, w, d, h, ro) in enumerate((('stone1', 16, 12, 8.2, 'hip'), ('condo1', 22, 13, 15.5, ''), ('ribbon1', 30, 16, 12, ''), ('stone1', 20, 14, 12.4, 'hip'), ('condo1', 18, 16, 24.8, ''), ('brown1', 24, 16, 19, ''), ('hotel1', 26, 14, 23.4, ''), ('stone1', 26, 18, 28.8, ''))): B3[f'far{i}'] = ((lambda K, a=(nm, w, d, h, ro, i): house(K, *a)), 'far', (w, h, d))
def blob(K, c, r3, seed, tone):
    """a tree crown seen from far away"""
    import trimesh; m = trimesh.creation.icosphere(subdivisions=0); r = np.random.default_rng(seed); v = m.vertices * r.uniform(.8, 1.15, (len(m.vertices), 1)); n = nrm(m.vertices * [1, 1.3, 1]); K.add('', v * r3 + np.array(c), n, m.faces, tone=np.clip(tone * (.62 + .38 * (m.vertices[:, 1] * .5 + .5) * 2 * .5 + .2 * r.random()), 0, 1), paint=5)
def clump(K, seed):
    r = np.random.default_rng(seed)
    for i in range(3): a = r.uniform(3.4, 5.8); blob(K, (r.uniform(-7, 7), a * .72, r.uniform(-7, 7)), (a, a * r.uniform(.8, 1.1), a), seed * 10 + i, r.uniform(.45, .8))
B3['clump0'] = (lambda K: clump(K, 3), 'tree', (14, 8, 14)); B3['clump1'] = (lambda K: clump(K, 7), 'tree', (14, 8, 14))
def mass(K):
    """the building as a few plain boxes that fit inside it, for its shadow"""
    S = [(q[0], q[3][0, 1]) for q in K.g['city']]; S = [p for p, l in S if round(l * 255 / 8) < 30 and np.ptp(p[:, 1]) > 1.5]; ys = sorted({round(float(v), 1) for p in S for v in (p[:, 1].min(), p[:, 1].max())}); out = []
    for a, c in zip(ys[:-1], ys[1:]):
        m = (a + c) / 2; v = np.concatenate([p for p in S if p[:, 1].min() < m < p[:, 1].max()] or [np.zeros((1, 3))]); x0, x1, z0, z1 = v[:, 0].min(), v[:, 0].max(), v[:, 2].min(), v[:, 2].max(); b = [round(float(t), 1) for t in ((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) * .43, (z1 - z0) * .43)]
        if out and np.abs(np.array(out[-1][2:]) - b).max() < 1.2: out[-1][1] = c
        else: out.append([a, c, *b])
    return [o for o in out if o[1] - o[0] > 2]
def kit():
    A = Solid(); A.cap = {}; dims = {}; only = sys.argv[2:]
    for n, (f, pool, dim) in B3.items():
        if only and n not in only: continue
        K = TK(); f(K); K.occlude(14, 7.0) if pool not in ('far', 'tree') else None; P = np.concatenate([q[0] for q in K.g['city']]); dims[n] = dict(dim=[round(float(v), 1) for v in (np.ptp(P[:, 0]), dim[1], np.ptp(P[:, 2]))], pool=pool, tris=K.n, mass=mass(K) if pool not in ('tree', 'far') else []); print(n, pool, K.n, dims[n]['dim'], len(dims[n]['mass']), flush=True); A.g[f'{n}__city'] = K.g['city']
    A.write(W2 + '/city_kit3')
    json.dump(dict(blocks=dims, layers=[dict(name=n, cells=F[n]['cells'], m=F[n]['m'], lit=F[n].get('lit', .26), depth=F[n].get('depth', .25)) for n in NAMES], grid=GRID), open(f'{ROOT}/data/world/city_kit3.json', 'w'))
if __name__ == '__main__': {'sheet': sheet, 'kit': kit}[sys.argv[1]]()
