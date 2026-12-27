"""Bridges, tunnel linings, portals and galleries of the five circuits: python structs.py t01 ; then pack.gd -- t01 structs"""
from solid import *
W = {'t01': (14.0, 2.4), 't02': (13.0, 3.0), 't03': (10.0, .9), 't04': (11.0, 1.4), 't05': (11.0, 1.1)}

class Site:
    def __init__(self, tid):
        w, sh = W[tid]; self.C = C = Circuit(tid, w); self.id = tid; self.edge = C.hw + sh + .25; d = json.load(open(f'{ROOT}/data/world/{tid}.json')); self.G = Grid(d['x0'], d['z0'], d['cell'], np.fromfile(f'{ROOT}/data/world/{tid}_h.bin', '<f4').reshape(d['nz'], d['nx'])); self.S = Solid(); self.P = np.stack([C.x, C.y, C.z], 1); self.rng = np.random.default_rng(int(tid[1:]))
    def at(self, s):
        """position, forward and right (level) at lap samples s"""
        s = np.atleast_1d(np.asarray(s, float)); i = np.floor(s).astype(int); f = (s - i)[:, None]; n = self.C.n; a, b = i % n, (i + 1) % n; p = self.P[a] * (1 - f) + self.P[b] * f; r = nrm(self.C.r[a] * (1 - f) + self.C.r[b] * f); r = np.stack([r[:, 0], 0 * r[:, 0], r[:, 1]], 1); return p, np.stack([r[:, 2], 0 * r[:, 0], -r[:, 0]], 1), r
    def ground(self, p): return self.G(np.atleast_1d(p[..., 0]), np.atleast_1d(p[..., 2]))
    def pt(self, s, lat, y): p, f, r = self.at(s); return (p + r * lat + UP * y)[0]
    def run(self, mat, prof, s0, s1, step=1.0, **k): s = np.arange(s0, s1 + 1e-6, step); s = s if s[-1] > s1 - 1e-3 else np.append(s, s1); p, f, r = self.at(s); self.S.sweep(mat, prof, p, r, **k); return s
    def tube_along(self, mat, lat, y, r, s0, s1, sides=10, **k): s = np.arange(s0, s1 + .01, 1.0); p, f, rr = self.at(s); self.S.tube(mat, p + rr * lat + UP * y, r, sides, **k)
    def foot(self, p, r=5.0):
        o = np.array([[0, 0, 0], [r, 0, 0], [-r, 0, 0], [0, 0, r], [0, 0, -r]]); return float(self.ground(p + o).min())
    def save(self, chunk=48):
        t = self.C.rng('tunnel'); st = self.C.step
        def shade(P, A):
            d, i, lat, ry = self.C.near(P[:, 0], P[:, 2]); k = np.minimum(i - t[0], t[1] - i) * st; m = (k > -2) & (d < self.edge + 2) & (P[:, 1] - ry < 8.6); A = A.copy()
            if self.id != 't03': A[m] *= .07 + .93 * np.exp(-np.maximum(k[m], 0) / 11.0)
            return A
        self.S.occlude(); self.S.write(f'{OUT}/{self.id}_structs', lambda P: (self.C.near(P[:, 0], P[:, 2])[1] // chunk).astype(int), shade)

# -------------------------------------------------------------------- shared pieces
def rail_posts(T, mat, lat, y0, h, s0, s1, every=1.0, w=.07):
    for s in np.arange(s0, s1 + .01, every):
        p, f, r = T.at(s); T.S.box(mat, p[0] + r[0] * lat + UP * (y0 + h / 2), f[0], UP, r[0], (w * .5, h / 2, w * .8), .008); T.S.box(mat, p[0] + r[0] * lat + UP * (y0 + .012), f[0], UP, r[0], (.11, .012, .11), .004)
def pier(T, mat, s, lat, w, l, ytop, batter=.02, base=None, cap=True):
    """tapered shaft from ytop (relative to the road) down into the ground"""
    p, f, r = T.at(s); p, f, r = p[0], f[0], r[0]; c = p + r * lat; g = (T.foot(c) if base is None else base) - 3; H = p[1] + ytop - g
    if H < 1: return
    n = max(2, int(H / 3)); y = np.linspace(0, H, n + 1); q = np.array([[-w / 2 + .12, -l / 2], [w / 2 - .12, -l / 2], [w / 2, -l / 2 + .12], [w / 2, l / 2 - .12], [w / 2 - .12, l / 2], [-w / 2 + .12, l / 2], [-w / 2, l / 2 - .12], [-w / 2, -l / 2 + .12]]); P = c + UP * ytop - UP * y[:, None]; k = lambda s_, V: V * (1 + batter * y[s_] / min(w, l) * 2) if True else V
    T.S.sweep(mat, q[::-1] * [1, 1], P, np.repeat(r[None], n + 1, 0), np.repeat(f[None], n + 1, 0), vary=k, soot=np.clip(.55 - y / 14, 0, .5))
    if cap: T.S.box(mat, c + UP * (ytop - .35), r, UP, f, (w / 2 + .35, .35, l / 2 + .3), .06, soot=.3)
def deck(T, mat, s0, s1, half, depth, girders=()):
    T.run(mat, np.array([[-half, -.62], [half, -.62], [half, -.10], [-half, -.10]]), s0, s1, soot=.25)
    for g in girders: T.run(mat, rect(g - .28, -.62 - depth, g + .28, -.60), s0, s1, soot=.35)
    for e in (-1, 1): T.run(mat, (np.array([[half - .02, -.95], [half + .38, -.80], [half + .38, .02], [half - .02, .02]]) * [e, 1])[::e], s0, s1, soot=.12)
def lining(T, mats, s0, s1, prof, soot):
    """inside face of a tunnel; prof runs from the left foot over the crown to the right foot"""
    s = np.arange(s0, s1 + .01, 1.0); p, f, r = T.at(s); T.S.sweep(mats, prof, p, r, closed=False, smooth=False, sub=1.0, soot=soot)
def horseshoe(a, y0, ry, n=26): return arc(0, y0, a, ry, math.pi, 0, n)

def truss(T, s0, s1, mat, H, lat, panel=4, dark=.4, timber=None):
    """riveted through-truss: laced chords, posts and diagonals, floor beams, portal and sway bracing"""
    S = T.S; N_ = int((s1 - s0) // panel); s = s0 + (s1 - s0) * np.arange(N_ + 1) / N_; yb, yt = -.75, H
    for e in (-1, 1):
        B = [T.pt(q, e * lat, yb) for q in s]; U = [T.pt(q, e * lat, yt) for q in s]; p, f, r = T.at(s0 + 1); r = r[0]; f = f[0]
        for j in range(N_):
            S.laced(mat, B[j], B[j + 1], .46, .52, pitch=.6, soot=dark, sides=(1,));
            if 1 <= j < N_ - 1: S.laced(mat, U[j], U[j + 1], .50, .50, pitch=.55, soot=dark * .6, sides=(-1,)); S.beam(mat, U[j] + UP * .262, U[j + 1] + UP * .262, .56, .02, bev=0, soot=dark * .4)
            lo, hi = (B[j], U[j + 1]) if j % 2 == 0 else (B[j + 1], U[j])
            if j == 0: lo, hi = B[0], U[1]
            if j == N_ - 1: lo, hi = B[N_], U[N_ - 1]
            end = j in (0, N_ - 1); S.laced(mat, lo, hi, .42 if end else .36, .46 if end else .34, up=r, pitch=.46, soot=dark)
        for j in range(1, N_): S.laced(mat, B[j], U[j], .30, .30, up=r, pitch=.42, soot=dark)
        for j in range(N_ + 1):
            for (Q, top) in ((B[j], 0), (U[j], 1)):
                if top and j in (0, N_): continue
                g = np.array([[-.75, -.28], [.75, -.28], [.75, .25], [.42, .80], [-.42, .80], [-.75, .25]]) * ([1, -1] if top else [1, 1])
                for q in (-1, 1):
                    o = Q + r * q * .262; S.plate(mat, g if not top else g[::-1], [], o, f, UP, .02, soot=dark * .8); rv = [(x, y) for x in np.arange(-.65, .7, .13) for y in (-.2, .17)] + [(x, y) for x in (-.36, -.24, -.12, .12, .24, .36) for y in (.32, .46, .60, .72) if abs(x) + (y - .3) * .3 < .45]
                    rv = np.array(rv) * [1, -1 if top else 1]; S.rivets(mat, o + rv[:, :1] * f + rv[:, 1:] * UP + r * q * .010, np.repeat((r * q)[None], len(rv), 0), .020, soot=dark * .8)
    for j in range(N_ + 1):
        a, b = T.pt(s[j], -lat, -1.15), T.pt(s[j], lat, -1.15); d = nrm(b - a); f = T.at(s[j])[1][0]
        S.box(mat, (a + b) / 2, d, UP, f, (lat, .42, .012), 0, soot=dark); [S.box(mat, (a + b) / 2 + UP * y, d, UP, f, (lat, .014, .16), 0, soot=dark) for y in (-.42, .42)]
        if 1 <= j <= N_ - 1:
            a, b = T.pt(s[j], -lat, yt - .05), T.pt(s[j], lat, yt - .05); S.laced(mat, a, b, .30, .42, pitch=.55, soot=dark, sides=(1, -1), up=UP)
            # sway frame: a lighter strut below, joined by a zigzag, with knee braces down to the posts
            a2, b2 = a - UP * 1.05, b - UP * 1.05; S.beam(mat, a2, b2, .16, .10, soot=dark); m = 12
            for q in range(m): S.beam(mat, a + (b - a) * q / m - UP * (.22 if q % 2 else 1.0), a + (b - a) * (q + 1) / m - UP * (1.0 if q % 2 else .22), .07, .05, bev=0, soot=dark)
            for (u, e) in ((a2, 1), (b2, -1)): S.beam(mat, u - UP * 1.1, u + d * e * 1.35, .12, .10, soot=dark)
        if 1 <= j < N_ - 1:
            for (p0, p1) in ((-lat, lat), (lat, -lat)): S.beam(mat, T.pt(s[j], p0, yt + .12), T.pt(s[j + 1], p1, yt + .12), .13, .09, bev=0, soot=dark * .6)
        if j < N_:
            for (p0, p1) in ((-lat, lat), (lat, -lat)): S.beam(mat, T.pt(s[j], p0, yb - .3), T.pt(s[j + 1], p1, yb - .3), .13, .09, bev=0, soot=dark)
    for x in np.linspace(-lat + 1.4, lat - 1.4, 6): T.run(mat, rect(x - .012, -1.05, x + .012, -.55), s0, s1, 2.0, caps=False, soot=dark); T.run(mat, rect(x - .1, -1.08, x + .1, -1.05), s0, s1, 2.0, caps=False, soot=dark)
    T.run('concrete', rect(-lat + .3, -.55, lat - .3, -.12), s0, s1, 2.0, soot=.4)
    if timber:
        for e in (-1, 1):
            # planked walkway outside the steel rail, with a heavy timber kerb
            for q in np.arange(s0, s1, .14): c = T.pt(q, e * (T.edge + .62), .02 + .012 * T.rng.random()); p, f, r = T.at(q); S.box(timber, c, f[0], UP, r[0], (.13, .03, .40), .008, tone=T.rng.random())
            for q in np.arange(s0, s1 - .1, 2.0): S.beam(timber, T.pt(q, e * (T.edge + .98), .36), T.pt(q + 1.98, e * (T.edge + .98), .36), .24, .28, bev=.02, tone=T.rng.random()); S.beam(timber, T.pt(q + .5, e * (T.edge + .98), .0), T.pt(q + .5, e * (T.edge + .98), .30), .22, .22, up=T.at(q)[1][0], tone=T.rng.random())

def ribs(T, mat, sa, sb, crown, spring, lats, w, d0, d1, cols=4, arches=False, top=-1.25):
    """open-spandrel concrete arch between laps sa..sb: ribs, struts, spandrel columns with caps (or small arches)"""
    S = T.S; n = 48; t = np.linspace(-1, 1, n + 1); s = (sa + sb) / 2 + t * (sb - sa) / 2; y = crown - (crown - spring) * t ** 2 * (.86 + .14 * t ** 2); p, f, r = T.at(s); L = (sb - sa) * 2.0; dy = np.gradient(y, s * 2.0); th = np.arctan(dy)
    U = UP * np.cos(th)[:, None] - f * np.sin(th)[:, None]; D = mix(d0, d1, np.abs(t) ** 1.5)
    for l in lats:
        q = np.array([[-w / 2 + .1, -.5], [w / 2 - .1, -.5], [w / 2, -.42], [w / 2, .42], [w / 2 - .1, .5], [-w / 2 + .1, .5], [-w / 2, .42], [-w / 2, -.42]]); S.sweep(mat, q, p + r * l + UP * y[:, None], r, U, vary=lambda i, V: V * [1, D[i]], soot=np.clip(.25 + .3 * np.abs(t), 0, 1))
    for k in range(4, n - 3, 6): S.beam(mat, (p + r * lats[0] + UP * y[:, None])[k], (p + r * lats[-1] + UP * y[:, None])[k], .7, D[k] * .55, soot=.4)
    m = int(round((sb - sa) / cols)); sc = np.linspace(sa, sb, m + 1); Y = np.interp(sc, s, y); DD = np.interp(sc, s, D)
    for j in range(m + 1):
        a = Y[j] + DD[j] * .4; hgt = top - a
        if hgt > .5:
            for l in lats: pp, ff, rr = T.at(sc[j]); c = pp[0] + rr[0] * l; k = max(1, int(hgt / 4)); yy = np.linspace(a, top, k + 1); S.sweep(mat, np.array([[-w * .36, -.36], [w * .36, -.36], [w * .36, .36], [-w * .36, .36]]), c + UP * yy[:, None], np.repeat(ff, k + 1, 0) * -1, np.repeat(rr, k + 1, 0), soot=.25)
        if not arches: S.beam(mat, T.pt(sc[j], lats[0] - w * .5 - .5, top - .25), T.pt(sc[j], lats[-1] + w * .5 + .5, top - .25), .8, .6, bev=.05, soot=.3)
        if arches and j < m:
            for l in (lats[0], lats[-1]):
                pp, ff, rr = T.at((sc[j] + sc[j + 1]) / 2); wb = (sc[j + 1] - sc[j]) * 2.0; hr = wb / 2 - .36; o = pp[0] + rr[0] * l + UP * top; yl = -hr - .25; bot = min(yl, max(yl, Y[j] - top + DD[j], Y[j + 1] - top + DD[j + 1])) if False else yl
                hole = arc(0, yl, hr, hr, 0, math.pi, 17); S.plate(mat, np.concatenate([[[-wb / 2, 0]], [[-wb / 2, yl]], hole[::-1], [[wb / 2, yl]], [[wb / 2, 0]]])[::-1], [], o, ff[0], UP, w * .72, soot=.15)
    return Y

def gantry(T):
    """start line: two lattice towers, a triangulated beam, a light panel facing the grid"""
    S = T.S; s = json.load(open(f'{ROOT}/data/world/{T.id}.json'))['start']; p, f, r = T.at(s); p, f, r = p[0], f[0], r[0]; X = T.edge + 1.5; H = 8.3; w = .38
    def lattice(a, b, u, v, n):
        for i in (-1, 1):
            for j in (-1, 1): S.tube('galv', [a + u * i * w + v * j * w, b + u * i * w + v * j * w], .05, 8)
        for k in range(n):
            q0, q1 = a + (b - a) * k / n, a + (b - a) * (k + 1) / n
            for (m, o) in ((u, v), (v, u)):
                for e in (-1, 1): g = 1 if k % 2 else -1; S.tube('galv', [q0 + m * w * g + o * e * w, q1 - m * w * g + o * e * w], .022, 6); S.tube('galv', [q0 + m * w + o * e * w, q0 - m * w + o * e * w], .018, 6)
    for e in (-1, 1): a = p + r * e * X; lattice(a - UP * .2, a + UP * H, r, f, 11); S.box('concrete', a + UP * .1, r, UP, f, (1.0, .45, 1.0), .06, soot=.2)
    a = p - r * (X + w) + UP * (H - .5); lattice(a, a + r * 2 * (X + w), UP, f, 24)
    o = p + UP * (H - .5) - f * .62; S.box('dark', o, r, UP, f, (X - .9, .62, .10), .04); S.box('dark', o + UP * -1.02, r, UP, f, (2.6, .36, .14), .04); S.box('dark', p + UP * (H - .5) + f * .55, r, UP, f, (X - .9, .62, .06), .03)
    for k in range(5): S.tube('dark', [o + UP * -1.02 + r * (k - 2) * .9 - f * .12, o + UP * -1.02 + r * (k - 2) * .9 - f * .42], .27, 14)
# -------------------------------------------------------------------- the circuits
def t01(T):
    flyover(T); S, C = T.S, T.C; t0, t1 = C.rng('tunnel'); a, y0, ry = 10.45, 1.2, 6.6
    A = horseshoe(a, y0, ry, 40); lo = A[(A[:, 1] < 3.4)]; k = (A[:, 0] < 0) & (A[:, 1] < 3.3); kl = A[k]; kr = A[(A[:, 0] > 0) & (A[:, 1] < 3.3)]; top = A[~((A[:, 1] < 3.3))]; top = np.concatenate([kl[-1:], top, kr[:1]])
    e0, e1 = t0 - 5.5, t1 + 5.5; lining(T, 'lining', e0, e1, top, .35); lining(T, 'tiles', e0, e1, np.concatenate([[[-10.38, 1.0]], kl[kl[:, 1] > 1.0]]), .2); lining(T, 'tiles', e0, e1, np.concatenate([kr[kr[:, 1] > 1.0], [[10.38, 1.0]]]), .2)
    for e in (-1, 1): T.run('concrete', (np.array([[9.95, -.4], [10.7, -.4], [10.7, 1.02], [10.02, 1.02], [9.95, .95]]) * [e, 1])[::e], e0, e1, soot=.45)
    I = np.concatenate([[[-a, -.4]], A, [[a, -.4]]]); O = np.concatenate([[[a + 1.25, -.4]], arc(0, y0, a + 1.25, ry + 1.25, 0, math.pi, 40), [[-a - 1.25, -.4]]]); ring = np.concatenate([O, I])
    for (u, v, g) in ((e0, t0 + 0.0, -1), (t1 - 0.0, e1, 1)):
        T.run('concrete', ring, u, v, .5, soot=.1); s = t0 - 2.2 if g < 0 else t1 + 2.2; p, f, r = T.at(s); hy = 12.0
        out = np.array([[-26, -.6], [26, -.6], [26, 6.5], [17, 9.6], [12, hy], [-12, hy], [-17, 9.6], [-26, 6.5]]); hole = np.concatenate([[[-a - .5, -.6 + .01]], arc(0, y0, a + .5, ry + .5, math.pi, 0, 30), [[a + .5, -.6 + .01]]]); pol = np.concatenate([[[-26, -.6]], hole, [[26, -.6], [26, 6.5], [17, 9.6], [12, hy], [-12, hy], [-17, 9.6], [-26, 6.5]]]); S.plate('concrete', pol, [], p[0], r[0], UP, .7, soot=.2)
        q = np.array([[-26, 6.5], [-17, 9.6], [-12, hy], [12, hy], [17, 9.6], [26, 6.5]])
        for i in range(5): S.beam('concrete', p[0] + r[0] * q[i, 0] + UP * (q[i, 1] + .1), p[0] + r[0] * q[i + 1, 0] + UP * (q[i + 1, 1] + .1), 1.05, .35, bev=.04, ext=.1)
    # two rows of strip lights on brackets, a cable tray and signs
    for s in np.arange(t0 - 2.5, t1 + 2.5, 1.0):
        p, f, r = T.at(s)
        for e in (-1, 1):
            y = y0 + ry * math.sqrt(1 - (3.6 / a) ** 2) - .62; c = p[0] + r[0] * e * 3.6 + UP * y; S.box('dark', c + UP * .07, f[0], UP, r[0], (.82, .05, .17), .01); S.box('glow', c, f[0], UP, r[0], (.76, .035, .11), .01)
            if int(s) % 2 == 0: S.box('dark', c + UP * .33, f[0], UP, r[0], (.03, .28, .03), 0)
    for e in (-1, 1): T.run('dark', rect(e * 5.6 - .2, y0 + ry * math.sqrt(1 - (5.6 / a) ** 2) - .55, e * 5.6 + .2, y0 + ry * math.sqrt(1 - (5.6 / a) ** 2) - .45), e0 + 2, e1 - 2, 2.0)
    # ---- the harbour bridge
    b0, b1 = C.rng('bridge'); E = T.edge; h = 12.4
    T.run('concrete', np.array([[-5.5, -3.3], [5.5, -3.3], [h - 1.6, -1.25], [h, -1.05], [h, -.12], [-h, -.12], [-h, -1.05], [-h + 1.6, -1.25]]), b0 - 2, b1 + 2, soot=.2)
    for e in (-1, 1):
        T.run('concrete', (np.array([[E, -.12], [E + .52, -.12], [E + .46, .92], [E + .38, .98], [E + .16, .98], [E + .08, .92], [E + .06, .40], [E, .30]]) * [e, 1])[::e], b0 - 3, b1 + 3, soot=.15); T.tube_along('paint', e * (E + .27), 1.42, .07, b0 - 3, b1 + 3); T.tube_along('paint', e * (E + .27), 1.17, .04, b0 - 3, b1 + 3, 8); rail_posts(T, 'paint', e * (E + .27), .98, .42, b0 - 3, b1 + 3, 1.25)
        T.run('concrete', (np.array([[h - .25, -.2], [h + .05, -.2], [h + .05, .22], [h - .25, .22]]) * [e, 1])[::e], b0 - 2, b1 + 2, soot=.2)
    lc = h - .75; HP = 64.0
    for sp in (b0 + 41, b1 - 41):
        p, f, r = T.at(sp); p, f, r = p[0], f[0], r[0]; wl = -9.0 - p[1]; knee = 44.0
        X = lambda y: np.interp(y, [wl, -2.0, knee, HP], [16.5, 15.2, 4.4, 3.4])
        for e in (-1, 1):
            y = np.linspace(wl, HP, 30); k = np.interp(y, [wl, 0, knee, HP], [1.35, 1.15, .85, .72]); q = np.array([[-1.05, -1.6], [1.05, -1.6], [1.3, -1.35], [1.3, 1.35], [1.05, 1.6], [-1.05, 1.6], [-1.3, 1.35], [-1.3, -1.35]]); P = p + r * (e * X(y))[:, None] + UP * y[:, None]; S.sweep('white', q[::-1], P, np.repeat(r[None], 30, 0), np.repeat(f[None], 30, 0), vary=lambda i, V: V * k[i], soot=np.clip(.3 - (y - wl) / 60, 0, .3))
        for (y, hh, ww) in ((-4.6, 1.5, 2.6), (knee - 1, 1.6, 2.0), (HP - 6, 1.0, 1.6)): S.beam('white', p - r * X(y) + UP * y, p + r * X(y) + UP * y, ww, hh * 2, bev=.15)
        for e in (-1, 1): S.box('concrete', p + r * e * 16.6 + UP * (wl + 5.4), r, UP, f, (4.6, 2.2, 6.5), .5, soot=.35)
        S.box('concrete', p + UP * (wl + 5.4), r, UP, f, (14, 1.5, 3.2), .3, soot=.35)
        for e in (-1, 1):
            for g in (-1, 1):
                for j in range(9):
                    ds = g * (5.2 + 4.0 * j); q = T.pt(sp + ds, e * lc, .25); y = 40.0 + 2.35 * j; top = p + r * e * (X(y) + (.2 if y > knee else 0)) + UP * y + f * g * .7; d = nrm(top - q); L = np.linalg.norm(top - q); sag = np.linspace(0, 1, 9); line = q + (top - q) * sag[:, None] - UP * (.0016 * L * 4 * sag * (1 - sag))[:, None] * 4
                    S.tube('paint', line, .085, 10); S.tube('white', np.stack([q - d * .3, q + d * 3.0]), .15, 12); S.tube('white', np.stack([q + d * 2.95, q + d * 3.2]), .19, 12); S.tube('dark', np.stack([q + d * .5, q + d * .8]), .21, 12); S.tube('dark', np.stack([top - d * 1.6, top + d * .3]), .13, 10)
                    c = q - UP * .15; S.box('white', c, f, UP, r, (.42, .32, .13), .02); S.box('white', c - UP * .3, f, UP, r, (.6, .05, .24), .01)
    for s in np.arange(b0 + 6, b1 - 5, 18.0):
        if min(abs(s - b0 - 41), abs(s - b1 + 41)) > 16 and (s < b0 + 41 or s > b1 - 41):
            for l in (-5.2, 5.2): pier(T, 'concrete', s, l, 1.8, 1.8, -3.3, .01, -10.0)

def flyover(T):
    """the elevated road over the climb: concrete girders on hammerhead piers, parapets with a rail, lamps, a portal where it leaves the hill"""
    import flyover as F
    S = T.S; P = F.PATH; h = F.HALF; f = nrm(np.gradient(P, axis=0) * [1, 0, 1]); R = np.stack([-f[:, 2], 0 * f[:, 0], f[:, 0]], 1); n = len(P); at = lambda lat, y, k=slice(None): P[k] + R[k] * lat + UP * y
    end = int(np.argmax(P[:, 1] < 3.0)); g = T.ground(P); C = T.C; dr, ir, lr, ry = C.near(P[:, 0], P[:, 2]); dr = np.abs(dr)
    S.sweep('lane', np.array([[-h + .3, -.2], [h - .3, -.2], [h - .3, .0], [-h + .3, .0]]), P, R, sub=9)
    S.sweep('concrete', np.array([[-h, -.55], [h, -.55], [h, -.06], [-h, -.06]]), P, R, sub=2, soot=.25)
    for gx in (-4.6, -1.55, 1.55, 4.6): S.sweep('concrete', np.array([[gx - .42, -2.0], [gx + .42, -2.0], [gx + .42, -1.72], [gx + .16, -1.5], [gx + .16, -.85], [gx + .5, -.54], [gx - .5, -.54], [gx - .16, -.85], [gx - .16, -1.5], [gx - .42, -1.72]]), P[:end], R[:end], sub=9, soot=.2)
    for e in (-1, 1):
        S.sweep('concrete', (np.array([[h - .06, -.95], [h + .30, -.80], [h + .30, .86], [h + .04, .86], [h - .12, .30], [h - .12, -.10]]) * [e, 1])[::e], P, R, sub=1.2, soot=.15)
        S.tube('galv', at(e * (h + .16), 1.18), .05, 8); S.sweep('paint', rect(e * (h - 1.0) - .07, -.05, e * (h - 1.0) + .07, .012), P, R, sub=9)
        for k in range(1, n - 1): S.box('galv', P[k] + R[k] * e * (h + .16) + UP * 1.0, f[k], UP, R[k], (.04, .18, .03), 0)
    for k in range(0, n - 2, 5): S.beam('line', P[k] + UP * .01, P[k + 2] + UP * .01, .16, .02, bev=0)
    # piers every 26 m, moved along where one would stand in the road
    k = 16
    while k < end - 6:
        for o in (0, 1, -1, 2, -2, 3, -3, 4, -4, 5, 6, 7):
            q = k + o
            if dr[q] > T.edge + 4.5: break
        y = P[q, 1] - 2.0; gy = min(T.foot(P[q], 3.0), T.foot(P[q] + R[q] * 4, 2), T.foot(P[q] - R[q] * 4, 2)) - 2.5
        if y - gy > 4.5:
            S.sweep('concrete', np.array([[-h + .3, -.05], [h - .3, -.05], [h - .3, -.75], [2.6, -1.9], [-2.6, -1.9], [-h + .3, -.75]])[::-1], np.stack([P[q] * [1, 0, 1] + UP * y - f[q] * 1.0, P[q] * [1, 0, 1] + UP * y + f[q] * 1.0]), np.stack([R[q]] * 2), sub=1.5, soot=.2)
            for gx in (-4.6, -1.55, 1.55, 4.6): S.box('dark', P[q] * [1, 0, 1] + R[q] * gx + UP * (y - .01), R[q], UP, f[q], (.34, .06, .34), .01)
            yy = np.linspace(y - 1.85, gy, max(3, int((y - gy) / 2.5))); c = np.array([[-2.3, -.62], [-1.9, -.9], [1.9, -.9], [2.3, -.62], [2.3, .62], [1.9, .9], [-1.9, .9], [-2.3, .62]]); S.sweep('concrete', c[::-1], P[q] * [1, 0, 1] + UP * yy[:, None], np.repeat(R[q][None], len(yy), 0), np.repeat(f[q][None], len(yy), 0), soot=np.clip(.22 - (yy[0] - yy) / 30, .06, .22))
            if g[q] < -3: S.box('concrete', P[q] * [1, 0, 1] - UP * 2.6, R[q], UP, f[q], (4.2, .9, 2.4), .2, soot=.4)
        k += 13
    # solid ramp where the deck comes down to the port
    for k in range(end - 26, n - 1):
        y = P[k, 1] - .5; b = min(g[k], .9) - .6; S.box('concrete', P[k] * [1, 0, 1] + UP * (y + b) / 2, R[k], UP, f[k], (h - .1, max((y - b) / 2, .05), 1.02), 0, soot=.3)
    # portal in the hillside
    m = int(np.argmax(g < P[:, 1] + 3.0)); p, ff, r = P[m], f[m], R[m]; a = h + .5; O = np.concatenate([[[-a - 5.5, -4.0]], [[-a, -4.0]], arc(0, 1.6, a, 5.4, math.pi, 0, 26), [[a, -4.0], [a + 5.5, -4.0], [a + 5.5, 6.6], [a + 2, 9.4], [-a - 2, 9.4], [-a - 5.5, 6.6]]])
    S.plate('concrete', O, [], p, r, UP, 1.1, soot=.2); q = np.array([[-a - 5.5, 6.6], [-a - 2, 9.4], [a + 2, 9.4], [a + 5.5, 6.6]])
    for i in range(3): S.beam('concrete', p + r * q[i, 0] + UP * (q[i, 1] + .1), p + r * q[i + 1, 0] + UP * (q[i + 1, 1] + .1), 1.5, .4, bev=.05, ext=.1)
    B = np.concatenate([[[-a, -.3]], arc(0, 1.6, a, 5.4, math.pi, 0, 26), [[a, -.3]]]); w = P[max(m - 14, 0):m + 1]; S.sweep('lining', B, w, R[max(m - 14, 0):m + 1], closed=False, sub=2, soot=.75); S.box('dark', P[max(m - 14, 0)] + UP * 3, r, UP, ff, (a + .5, 4.6, .2), 0)
    # lamps on the outer parapet
    for k in range(8, end, 13):
        e = 1 if (k // 13) % 2 else -1; o = P[k] + R[k] * e * (h + .16) + UP * .86; i = -R[k] * e; S.tube('galv', np.stack([o, o + UP * 7.4, o + UP * 8.0 + i * .5, o + UP * 8.2 + i * 2.2]), .075, 8); S.box('dark', o + UP * 8.2 + i * 2.7, i, UP, f[k], (.5, .06, .14), .02); S.box('glow', o + UP * 8.13 + i * 2.7, i, UP, f[k], (.4, .015, .1), 0)
    print('flyover', n * 2, 'm; clearance over the road', round(float((P[:, 1] - 2.0 - ry)[dr < T.edge].min()), 1))

def t02(T):
    lane(T); S, C = T.S, T.C; b0, b1 = C.rng('bridge'); s = np.arange(b0, b1); gap = T.P[s, 1] - T.ground(T.P[s]); on = s[gap > 6]; sa, sb = on[0] - 2, on[-1] + 2; E = T.edge; h = E + .75
    deck(T, 'concrete', b0 - 1, b1 + 1, h, 1.0, (-7.5, -4.5, -1.5, 1.5, 4.5, 7.5)); deep = s[gap > 40]; a, b = deep[0] + 1, deep[-1] - 1
    ribs(T, 'concrete', a, b, -3.4, -46.0, (-6.6, 6.6), 1.9, 1.9, 3.4, 4.0)
    for q in np.concatenate([np.arange(a - .5, sa, -9.0), np.arange(b + .5, sb, 9.0)]):
        for l in (-6.6, 6.6): pier(T, 'concrete', q, l, 1.7, 1.5, -1.6, .012)
    for e in (-1, 1):
        T.run('concrete', (np.array([[E, -.1], [E + .5, -.1], [E + .5, .50], [E + .42, .56], [E + .08, .56], [E, .48]]) * [e, 1])[::e], b0 - 2, b1 + 2, soot=.25)
        for q in np.arange(b0 - 2, b1 + 2, 1.0):
            p, f, r = T.at(q); r = r[0] * e; f = f[0]; o = p[0] + r * (E + .30) + UP * .56; S.box('galv', o + UP * .33, f, UP, r, (.05, .33, .008), 0); [S.box('galv', o + UP * .33 + r * z, f, UP, r, (.008, .33, .06), 0) for z in (-.0,)]; S.box('galv', o + UP * .012, f, UP, r, (.12, .012, .12), 0)
        T.tube_along('galv', e * (E + .27), 1.24, .055, b0 - 2, b1 + 2); T.tube_along('galv', e * (E + .22), .92, .04, b0 - 2, b1 + 2, 8)

def lane(T):
    """the country road on the canyon floor: asphalt, edge lines, kerbs and a low wall on the outside of its bends"""
    import valley
    for L, h in zip(valley.LANES, valley.lane_heights()): _lane(T, L, h)
def _lane(T, L, h, uphill=None):
    from scipy.ndimage import gaussian_filter1d as gf
    P = np.stack([L[:, 0], h + .32, L[:, 1]], 1); f = nrm(np.gradient(P, axis=0) * [1, 0, 1]); R = np.stack([-f[:, 2], 0 * f[:, 0], f[:, 0]], 1); S = T.S
    ang = np.unwrap(np.arctan2(f[:, 2], f[:, 0])); cv = gf(np.gradient(ang) / 4.0, 2)
    S.sweep('lane', np.array([[-5, -1.2], [5, -1.2], [5, 0], [-5, 0]]), P, R, sub=9)
    for e in (-1, 1): S.sweep('paint', rect(e * 4.6 - .1, -.05, e * 4.6 + .1, .012), P, R, sub=9)
    S.sweep('line', rect(-.09, -.05, .09, .012), P, R, sub=9)
    if uphill is not None:  # a pass road: masonry wall on the valley side all the way, snow posts along it
        side = np.where(((P[:, [0, 2]] - uphill) * R[:, [0, 2]]).sum(1) > 0, 1, -1); cut = np.r_[0, np.where(np.diff(side) != 0)[0] + 1, len(P)]
        for a, b in zip(cut[:-1], cut[1:]):
            if b - a < 5: continue
            e = side[a]; S.sweep('stone', (np.array([[5.2, -4.0], [5.9, -4.0], [5.75, .75], [5.3, .75]]) * [e, 1])[::e], P[a:b], R[a:b], sub=3)
            for k in range(a, b, 8): S.beam('red', P[k] + R[k] * e * 5.5 + UP * .6, P[k] + R[k] * e * 5.5 + UP * 2.6, .09, .09, up=R[k], bev=0)
        return
    for e in (-1, 1):
        on = np.where(cv * e < -1 / 150.0)[0]; on = np.split(on, np.where(np.diff(on) > 3)[0] + 1) if len(on) else []
        for g in on:
            if len(g) < 5: continue
            a, b = max(g[0] - 3, 0), min(g[-1] + 4, len(P)); S.sweep('concrete', (np.array([[6.3, -1.4], [6.9, -1.4], [6.8, .9], [6.45, .9]]) * [e, 1])[::e], P[a:b], R[a:b], sub=9)
            for k in range(g[0], min(g[-1], len(P) - 1)):
                q = np.linspace(0, 1, 3)
                for j in range(2): u = P[k] + (P[k + 1] - P[k]) * j / 2; v = P[k] + (P[k + 1] - P[k]) * (j + 1) / 2; r = R[k] * e; S.beam('paint' if j else 'red', u + r * 5.5, v + r * 5.5, 1.0, .12, bev=.03)

def t03(T):
    import hairpins
    for F, P in zip(hairpins.FLANKS, hairpins.PATHS): _lane(T, P[:, [0, 2]], P[:, 1], np.array(F[0]))
    S, C = T.S, T.C; b0, b1 = C.rng('bridge'); truss(T, b0 - .5, b1 + .5, 'steel', 7.4, T.edge + .75)
    for q in np.arange(b0 + 1, b1 + 1, 20.0): pier(T, 'stone', q, 0, 2 * T.edge + 1.2, 2.6, -1.7, .03)
    # ---- avalanche gallery
    t0, t1 = C.rng('tunnel'); g = int(C.out); E = T.edge; up = E + .28; dn = E + .55; a0, a1 = t0 - 1.0, t1 + 1.0; Y = 6.15
    nb = int(round((a1 - a0) / 3.6)); sb = np.linspace(a0, a1, nb + 1); wob = lambda P_: .10 * N.fbm2(P_[:, 0], P_[:, 2], 6.0, 2, 5)
    # roof slab with a deep edge beam, haunched against the hill, cross ribs under it
    T.run('concrete', (np.array([[-(dn + 1.7), Y], [-(dn + 1.7), Y - .35], [-(dn + 1.3), Y - .35], [-(dn + 1.3), Y], [up - .9, Y], [up + .1, Y - .9], [up + 1.2, Y - .9], [up + 1.2, Y + .75], [-(dn + 1.7), Y + .62]]) * [g, 1])[::g], a0, a1, soot=.35)
    for q in np.arange(a0 + 1.8, a1, 3.6): T.S.beam('concrete', T.pt(q, -g * (dn + .2), Y - .16), T.pt(q, g * (up - .5), Y - .16), .5, .42, bev=.03, soot=.4)
    # hill side: panelled retaining wall that gives way to cut rock
    for j in range(nb):
        k = (j * 37) % 10
        if k < 7: T.run('concrete', (rect(up - .22, -.3, up + .5, 4.2 if k < 5 else Y - .5) * [g, 1])[::g], sb[j] + .02, sb[j + 1] - .02, .6, soot=.45, tone=(k % 5) / 4)
        for z in (0,): T.S.box('concrete', T.pt(sb[j], g * (up - .3), Y / 2), T.at(sb[j])[1][0], UP, T.at(sb[j])[2][0], (.34, Y / 2 + .2, .34), .03, soot=.4)
    # valley side: granite piers and round arches
    for j in range(nb + 1):
        c = T.pt(sb[j], -g * (dn + .62), 0); p, f, r = T.at(sb[j]); T.S.box('stone', c + UP * 1.75, f[0], UP, r[0], (.82, 2.35, .72), .05, soot=.15); T.S.box('concrete', c + UP * 4.16, f[0], UP, r[0], (.92, .10, .82), .03)
        if j < nb:
            c2 = T.pt(sb[j + 1], -g * (dn + .62), 0); mid = (c + c2) / 2; X = nrm(c2 - c); wb = np.linalg.norm(c2 - c); rx = wb / 2 - .82; ys = 4.26; hole = arc(0, ys, rx, Y - ys - .55, 0, math.pi, 21); pol = np.concatenate([[[wb / 2, ys], [wb / 2, Y + .02], [-wb / 2, Y + .02], [-wb / 2, ys]], hole[::-1]]); T.S.plate('concrete', pol, [], mid, X, UP, 1.2, soot=.2)
            m = 15
            for v in range(m): # voussoirs standing a little proud of the wall
                q0, q1 = math.pi * v / m, math.pi * (v + 1) / m; am = (q0 + q1) / 2; c0 = mid + X * (rx + .22) * math.cos(am) + UP * (ys + (Y - ys - .55 + .2) * math.sin(am)); nn = nrm(X * math.cos(am) + UP * math.sin(am)); tt = np.cross(np.cross(X, UP), nn); T.S.box('stone', c0, tt, nn, np.cross(X, UP), (math.pi * (rx + .1) / m / 2 * .82, .24, .66), .02, tone=T.rng.random())
            T.run('stone', (rect(dn + .1, -.4, dn + 1.15, .62) * [-g, 1])[::-g], sb[j], sb[j + 1], 1.2, caps=False, soot=.3)
            for v in range(9): # icicles
                x = T.rng.uniform(-.98, .98) * rx; y = ys + (Y - ys - .55) * math.sqrt(1 - (x / rx) ** 2); o = mid + X * x + UP * (y + .02) + np.cross(X, UP) * T.rng.uniform(-.5, .5); L = T.rng.uniform(.15, .75); yy = np.linspace(0, 1, 5); T.S.sweep('ice', arc(0, 0, .035 * (.5 + L), .035 * (.5 + L), 0, 2 * math.pi, 7)[:-1], o - UP * (yy * L)[:, None], np.repeat(X[None], 5, 0), np.repeat(np.cross(X, UP)[None], 5, 0), vary=lambda i, V: V * (1 - yy[i]) ** .8 + 1e-4, smooth=True, caps=False)
    # snow lying on the roof's edge
    ss_ = np.arange(a0, a1 + .01, .5); p, f, r = T.at(ss_); hgt = .42 + .28 * N.fbm2(ss_ * 2.0, ss_ * 0, 7.0, 3, 9); q = np.array([[-(dn + 1.78), Y + .55], [-(dn + 1.9), Y + .9], [-(dn + 1.6), Y + 1.25], [-(dn + .6), Y + 1.45], [3.0, Y + 1.5], [3.0, Y + .5]]) * [g, 1]; T.S.sweep('snow', q[::g], p, r, vary=lambda i, V: V + np.stack([0 * V[:, 0], (V[:, 1] > Y + .8) * (hgt[i] - .45)], 1), smooth=True, sub=.8)
    banks(T)

def banks(T, step=.36):
    """snow thrown up by the plough: a broken ridge between road and rail, piled higher behind it"""
    C, E = T.C, T.edge; n = int(C.n * C.step / step); s = np.arange(n + 1) * (C.n / n); p, f, r = T.at(s); t0, t1 = C.rng('tunnel'); b0, b1 = C.rng('bridge'); q = s % C.n; keep = ~(((q > t0 - 1.5) & (q < t1 + 1.5)) | ((q > b0 - .5) & (q < b1 + .5)))
    lat = np.array([-.86, -.76, -.62, -.46, -.28, -.08, .14, .40, .72, 1.08, 1.50, 2.0, 2.6, 3.3, 4.1]); prof = np.array([-.04, .10, .20, .27, .31, .30, .34, .46, .62, .76, .80, .72, .50, .20, -.35]); u = np.arange(n + 1) * step
    for e in (-1, 1):
        L, U = np.meshgrid(lat, u); sd = 40.0 if e > 0 else 0.0; big = N.fbm2(U.ravel(), 0 * U.ravel() + sd, 9.0, 3, 61).reshape(U.shape); edge = N.fbm2(U.ravel(), 0 * U.ravel() + sd, 2.6, 3, 62).reshape(U.shape); X = L + (1 - ss(-.5, .6, L)) * np.maximum(.55 * edge + .5 * big, -.12)
        P0 = (p[:, None] + r[:, None] * (e * (E + X))[..., None]); a, c = P0[..., 0].ravel(), P0[..., 2].ravel(); _, cr, cid = N.cell2(a, c, .62, 66); _, c2, cid2 = N.cell2(a, c, .34, 67); dm = lambda v, k: np.sqrt(np.clip(v / k, 0, 1)) ; clod = (.17 * np.maximum(cid - .45, 0) * dm(cr, .75) / .55 + .10 * np.maximum(cid2 - .4, 0) * dm(c2, .75) / .6); lump = (.16 * N.fbm2(a, c, 1.4, 2, 63) + .10 * N.fbm2(a, c, .5, 2, 64) + clod * (.5 + 1.0 * ss(-.1, .25, N.fbm2(a, c, 3.0, 2, 68)))).reshape(U.shape); Y = prof[None] * (1 + 1.1 * big) + lump * ss(-.86, -.70, L) * (1 - .8 * ss(2.6, 4.1, L)); Y = np.where(L < -.84, -.05, Y); P0[..., 1] = p[:, 1][:, None] + Y
        du = np.gradient(P0, axis=0); dv = np.gradient(P0, axis=1); nn = nrm(np.cross(du, dv)); nn = np.where(nn[..., 1:2] < 0, -nn, nn); K = len(lat); i = np.arange((n + 1) * K).reshape(n + 1, K); a, b, c, d = i[:-1, :-1], i[:-1, 1:], i[1:, :-1], i[1:, 1:]; ok = (keep[:-1] & keep[1:])[:, None] & np.ones((1, K - 1), bool); Tq = np.concatenate([np.stack([a[ok], b[ok], d[ok]], 1), np.stack([a[ok], d[ok], c[ok]], 1)])
        for j in range(0, n, 400): # a piece at a time, so each stretch of road carries its own
            m = (Tq.min(1) >= j * K) & (Tq.min(1) < (j + 400) * K)
            if m.any(): v, inv = np.unique(Tq[m], return_inverse=True); T.S.add('bank', P0.reshape(-1, 3)[v], nn.reshape(-1, 3)[v], inv.reshape(-1, 3), soot=(ss(.25, -.75, L) * .9).ravel()[v])
def portal_block(T, mat, s, g, a, y0, ry, half, H, wing=9.0, drop=3.2):
    """cast headwall round an arched mouth: moulded ring, pilasters, coping and raking wing walls; g = -1 at the entry"""
    S = T.S; p, f, r = T.at(s); p, f, r = p[0], f[0] * g, r[0]; X = r; hole = arc(0, y0, a, ry, math.pi, 0, 34); pol = np.concatenate([[[-half, -.5], [-a, -.5]], hole, [[a, -.5], [half, -.5], [half, H], [-half, H]]]); S.plate(mat, pol, [], p, X, UP, .9, soot=.3, grow=np.clip((pol[:, 1] - H + 3) / 3, .1, 1))
    O = np.concatenate([[[a + .75, -.5]], arc(0, y0, a + .75, ry + .75, 0, math.pi, 34), [[-a - .75, -.5]], [[-a, -.5]], hole, [[a, -.5]]]); S.plate(mat, O, [], p + f * .58, X, UP, .32, soot=.2, grow=.3)
    for e in (-1, 1): S.box(mat, p + X * e * (half - .55) + UP * (H / 2 - .2) + f * .5, X, UP, f, (.6, H / 2 + .35, .5), .05, soot=.25, grow=.4)
    S.box(mat, p + UP * (H + .22) + f * .2, X, UP, f, (half + .45, .26, .85), .05, soot=.1, grow=.9); S.box(mat, p + UP * (H - .35) + f * .52, X, UP, f, (half + .1, .10, .22), .03, soot=.2, grow=.6)
    for e in (-1, 1):
        d = nrm(f * .82 + X * e * .57); o = p + X * e * (half - .1) + f * .3; n = np.cross(d, UP); q = np.array([[0, -.8], [wing, -.8], [wing, H - .3 - wing * .52], [0, H - .3]]); S.plate(mat, q, [], o, d, UP, .55, soot=.3, grow=np.array([.2, .2, .8, .8])); S.beam(mat, o + UP * (H - .2), o + d * wing + UP * (H - .2 - wing * .52), .8, .22, bev=.03, grow=1.0)

def t04(T):
    import glen, importlib; B = importlib.import_module('forest').Forest('t04')
    for L, h in zip(glen.LANES, B.lanes()): _lane(T, L, h)
    S, C = T.S, T.C; b0, b1 = C.rng('bridge'); truss(T, b0 - .5, b1 + .5, 'rust', 7.4, T.edge + 1.35, timber='wood')
    for q in np.arange(b0 + 1, b1 + 1, 22.0):
        g = T.foot(T.pt(q, 0, 0)); 
        if T.at(q)[0][0][1] - g > 6: pier(T, 'concrete', q, 0, 2 * T.edge + 1.8, 2.4, -1.7, .03)
    t0, t1 = C.rng('tunnel'); a = T.edge + .32; y0, ry = 1.6, 5.4; A = horseshoe(a, y0, ry, 40); prof = np.concatenate([[[-a, -.4]], A, [[a, -.4]]]); lining(T, 'lining', t0 - 1.7, t1 + 1.7, prof, .55)
    for s, g in ((t0 - 1.8, -1), (t1 + 1.8, 1)): portal_block(T, 'mossy', s, g, a, y0, ry, a + 3.4, 9.7, 10.0)
    for s in np.arange(t0 + 1, t1, 3.0):
        for e in (-1, 1): p, f, r = T.at(s); y = y0 + ry * math.sqrt(1 - (3.0 / a) ** 2) - .28; c = p[0] + r[0] * e * 3.0 + UP * y; S.box('dark', c + UP * .08, f[0], UP, r[0], (.42, .07, .16), .02); S.box('glow', c, f[0], UP, r[0], (.36, .04, .11), .01)
    for e in (-1, 1): T.run('concrete', (np.array([[a - .55, -.3], [a + .1, -.3], [a + .1, .32], [a - .5, .32], [a - .55, .27]]) * [e, 1])[::e], t0 - .5, t1 + .5, soot=.7)

def t05(T):
    S, C = T.S, T.C; b0, b1 = C.rng('bridge'); E = T.edge; h = E + .95; s = np.arange(b0, b1); gap = T.P[s, 1] - T.ground(T.P[s]); on = s[gap > 8]; sa, sb = on[0] + 1, on[-1] - 1
    deck(T, 'lime', b0 - 1, b1 + 1, h, .9, (-6.4, -2.2, 2.2, 6.4))
    # corbelled cornice under the balustrade
    for q in np.arange(b0, b1, .9):
        p, f, r = T.at(q)
        for e in (-1, 1): S.box('lime', p[0] + r[0] * e * (h + .16) - UP * .98, f[0], UP, r[0], (.16, .22, .22), .03, soot=.3)
    n = 3; w = 5.0; ed = np.linspace(sa, sb, n + 1); lat = (-6.0, 6.0)
    for j in range(n + 1): pier(T, 'lime', ed[j], 0, 15.4, 5.6, -1.4, .012, -34.0)
    for j in range(n): ribs(T, 'lime', ed[j] + 1.3, ed[j + 1] - 1.3, -3.6, -36.0, lat, 2.0, 1.7, 2.7, 3.2, arches=True, top=-1.2)

if __name__ == '__main__':
    for k in sys.argv[1:]: T = Site(k); globals()[k](T); gantry(T); print(k, 'turned the right way out', T.S.outward()); print(k, 'raw tris', T.S.n, flush=True); T.save()
