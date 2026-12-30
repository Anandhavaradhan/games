"""Motor yachts drawn as smooth surfaces: hull with flare and raked stem, tumblehome deckhouse with a wrap-round window band, flybridge, hardtop on a raked arch, teak decks, rails.
x runs to the bow, y up from the waterline, z across. One material: tone, glass, teak in the vertex colour."""
from citykit import *
def se(c, e): return np.sign(c) * np.abs(c) ** e
class Boat(Kit):
    M = 'ph_boat'
    def grid(self, P, out, tone=.97, glass=0., teak=0., uv=None):
        """smooth sheet of points (n, m, 3); out = a point inside, the normals look away from it"""
        P = np.asarray(P, float); n, m = P.shape[:2]; du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1); N = nrm(np.cross(du, dv) + 1e-12); i = np.arange(n * m).reshape(n, m); a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(); T = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, c], 1)])
        s = ((P - np.asarray(out, float)) * N).sum(-1); N = N * (1 if s.sum() > 0 else -1); q = np.stack([P[..., 2], P[..., 0]], -1) if uv is None else uv
        self.add(self.M, P.reshape(-1, 3), N.reshape(-1, 3), T, tone=tone, soot=glass, grow=teak, uv=np.asarray(q).reshape(-1, 2))
    def slab(self, xa, xb, hw, y, t, nose=.35, e=.5, tone=.97, teak=0., cz=0., n=40, tail=.1):
        """rounded deck plate: plan like a rounded bow at xb, thickness t, top at y"""
        th = np.linspace(-np.pi, np.pi, n + 1); L = xb - xa; cx = xa + L * (1 - nose); f = lambda k: np.stack([np.where(np.cos(th) > 0, cx + se(np.cos(th), .85) * L * nose * k, cx + se(np.cos(th), tail) * L * (1 - nose) * k), np.full(n + 1, y), cz + se(np.sin(th), e) * hw * k], 1)
        o = f(1.0); r = min(t * .5, .1); ring = [np.stack([np.interp(1, [0, 1], [0, 1]) * (cx + (o[:, 0] - cx) * (1 - r * s1 / L)), o[:, 1] - dy, cz + (o[:, 2] - cz) * (1 - r * s1 / hw)], 1) for s1, dy in ((1, 0), (.3, r * .3), (0, r), (0, t - r), (.3, t - r * .3), (1, t))]
        self.grid(np.stack(ring), (cx, y - t / 2, cz), tone); top = ring[0]; c = np.array([[cx, y, cz]]); k = len(top); self.add(self.M, np.concatenate([c, top]), np.repeat(UP[None], k + 1, 0), [[0, i, i + 1] for i in range(1, k)], tone=tone, grow=teak, uv=np.concatenate([c, top])[:, [2, 0]]); b = ring[-1]; c = np.array([[cx, y - t, cz]]); self.add(self.M, np.concatenate([c, b]), np.repeat(-UP[None], k + 1, 0), [[0, i, i + 1] for i in range(1, k)], tone=tone * .85, uv=np.concatenate([c, b])[:, [2, 0]])
    def house(self, xa, xb, hw, y0, y1, rake=.55, aft=.12, tum=.10, band=(.30, .86), nose=.42, pillars=5, wrap=.80, tone=.97, e=.42):
        """deckhouse: rounded plan, sides leaning in, screen raked back, dark window band round the front and sides"""
        H = y1 - y0; L = xb - xa
        def S(th, t, off=0.):
            k = 1 - tum * t; a0, b0 = xa + aft * H * t, xb - rake * H * t * 1.15; l = b0 - a0; cx = a0 + l * (1 - nose); c = np.cos(th); x = np.where(c > 0, cx + se(c, .9) * (l * nose + off), cx + se(c, .10) * (l * (1 - nose) + off)); return np.stack([x, np.broadcast_to(y0 + H * t, x.shape), se(np.sin(th), e) * (hw * k + off)], -1)
        th = np.linspace(-np.pi, np.pi, 73); t = np.linspace(0, 1, 7); self.grid(S(th[None], t[:, None]), ((xa + xb) / 2, (y0 + y1) / 2, 0), tone)
        W = np.linspace(-np.pi * wrap, np.pi * wrap, pillars * 2 + 2); q = (xa + xb) / 2, (y0 + y1) / 2, 0
        for a, b in zip(W[:-1], W[1:]):
            g = .022; u = np.linspace(a + g, b - g, 9); lo, hi = band; e0 = np.abs(u) / (np.pi * wrap); up = lo + (hi - lo) * np.clip((1.0 - e0) * 9, .12, 1); v = np.linspace(0, 1, 5)[:, None]; P = S(u[None], lo + (up[None] - lo) * v, .03); self.grid(P, q, .1, 1.0, uv=np.stack([np.broadcast_to(u * 6 + 20, P.shape[:2]), P[..., 1]], -1))
    def rail(self, P, h=.85, every=1.6, r=.017):
        P = np.asarray(P, float); top = P + [0, h, 0]; self.tube(self.M, top, r, 5, tone=.72); self.tube(self.M, P + [0, h * .5, 0], r * .6, 4, tone=.72); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        for s in np.arange(.1, d[-1], every): q = np.array([np.interp(s, d, P[:, i]) for i in range(3)]); self.tube(self.M, [q, q + [0, h, 0]], r, 4, tone=.72)
def hull(K, L, B, D, sheer=.55, rake=1.5, win=(), stripe=.10, plumb=.25):
    """returns the deck edge; D = height of the deck above water amidships"""
    x0 = -L / 2; n = 46; m = 15; s = np.linspace(0, 1, n) ** .92; bw = lambda s: B / 2 * np.where(s < .5, .93 + .07 * np.sin(np.pi * s), np.clip(1 - np.clip((s - .5) / .5, 0, 1) ** 2.5, 0, 1) ** .72); wl = lambda s: B / 2 * np.where(s < .4, .86, .86 * np.clip(1 - np.clip((s - .4) / .56, 0, 1) ** 1.9, 0, 1)); dk = lambda s: D * (1 + sheer * np.clip((s - .25) / .75, 0, 1) ** 1.7)
    def S(s, v, off=0.):
        s, v = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float)); y = -.9 + (dk(s) + .9) * v; vw = .9 / (dk(s) + .9); f = np.clip((v - vw) / (1 - vw), 0, 1); z = np.where(v < vw, wl(s) * np.clip(v / vw, 0, 1) ** .55, wl(s) + (bw(s) - wl(s)) * f ** (1.0 + 1.1 * np.clip((s - .5) * 2, 0, 1))); st = np.clip((s - .72) / .28, 0, 1) ** 2; x = x0 + L * s * (1 - rake / L) + rake * s * (1 - st) + st * rake * np.clip((y + .9) / (dk(s) + .9), 0, 1.1) ** (1 + plumb); return np.stack([x, y, z + off], -1)
    v = np.concatenate([np.linspace(0, .9 / (D + .9), 4)[:-1], np.linspace(.9 / (D + .9), 1, m)]); P = S(s[:, None], v[None]); c = (0, D * .3, 0)
    for sg in (1, -1): Q = P * [1, 1, sg]; col = np.where(P[..., 1] < stripe, .12, .97); K.grid(Q, c, tone=col.ravel()); 
    tr = P[0]; Q = np.stack([tr * [1, 1, -1], tr]); K.grid(Q, (0, D * .3, 0), .95)
    # rubbing strake, boot line and hull windows
    for sg in (1, -1):
        e = S(s, np.full(n, .985)) * [1, 1, sg]; K.tube(K.M, e + [0, 0, sg * .015], .045, 6, tone=.8)
        for (a, b, lo, hi, cut) in win:
            u = np.linspace(0, 1, 15); ss_ = a + (b - a) * u; h = np.clip(np.minimum(u / cut, (1 - u) / (cut * .5)), 0, 1) ** .6; mid = (lo + hi) / 2; vv = np.linspace(-1, 1, 4)[:, None]; Q = S(ss_[None], mid + vv * (hi - lo) / 2 * h[None], .022) * [1, 1, sg]; K.grid(Q, c, .1, 1.0, uv=np.stack([np.broadcast_to(ss_ * L * .5 + 3, Q.shape[:2]), Q[..., 1]], -1))
    # deck
    e = S(s, np.full(n, .955)); d = np.stack([e * [1, 1, -1], e * [1, 1, 0], e], 1); K.add(K.M, d.reshape(-1, 3), np.repeat(UP[None], n * 3, 0), np.concatenate([[[i * 3 + j, i * 3 + j + 1, i * 3 + j + 4], [i * 3 + j, i * 3 + j + 4, i * 3 + j + 3]] for i in range(n - 1) for j in range(2)]), tone=.9, grow=np.repeat((e[:, 0] < -L * .28) * 1.0, 3), uv=d.reshape(-1, 3)[:, [2, 0]])
    return s, S, dk
def dome(K, x, y, z, r):
    a, b = np.linspace(0, 2 * np.pi, 13), np.linspace(-.5, 1.5708, 6); K.grid(np.stack([x + r * np.cos(b)[:, None] * np.cos(a), y + r * np.sin(b)[:, None] * np.ones_like(a), z + r * np.cos(b)[:, None] * np.sin(a)], -1), (x, y, z), .95)
def cushion(K, x, y, z, hx, hy, hz, tone=.8): K.bx(K.M, x, y, z, hx, hy, hz, min(hx, hy, hz) * .5, tone=tone)
def yacht_big(K, L=27.0, B=6.4):
    D = 1.75; s, S, dk = hull(K, L, B, D, win=((.22, .36, .60, .80, .12), (.44, .74, .60, .80, .45))); h = L / 2; y0 = D * .97
    K.slab(-h - 1.5, -h + .4, B * .40, .42, .22, .5, .4, teak=1.0)  # bathing platform
    K.house(-h + 5.2, h - 7.2, B * .40, y0 - .1, y0 + 2.25, rake=1.15, aft=.1, tum=.13, band=(.34, .84), nose=.5, wrap=.84)
    K.slab(-h + 2.0, h - 10.4, B * .47, y0 + 2.42, .24, .42, .45); fy = y0 + 2.42
    # raised foredeck with sun pads, aft deck sofa and table
    K.house(h - 9.5, h - 3.4, B * .27, y0 + .15, y0 + .62, rake=2.4, tum=.25, band=(.2, .201), nose=.6, pillars=1); cushion(K, h - 6.6, y0 + .74, 0, 1.2, .10, 1.0, .74); cushion(K, -h + 1.3, y0 + .42, 0, .42, .32, B * .3, .74); K.bx(K.M, -h + 2.6, y0 + .55, 0, .45, .04, .8, .02, tone=.9, grow=1.0)
    # flybridge: coaming, wind deflector, seats, hardtop on a raked arch
    a = np.linspace(-np.pi * .80, np.pi * .80, 41); xa, xb, hw = -h + 5.0, h - 11.2, B * .43; cx = xa + (xb - xa) * .6; ed = np.stack([np.where(np.cos(a) > 0, cx + se(np.cos(a), .85) * (xb - cx), cx + se(np.cos(a), .12) * (cx - xa)), np.zeros(41), se(np.sin(a), .45) * hw], 1)
    K.grid(np.stack([ed + [0, fy - .05, 0], ed * [1, 1, .97] + [-.05, fy + .55, 0]]), (cx, fy, 0), .97); K.grid(np.stack([ed * [1, 1, .93] + [-.12, fy + .55, 0], ed + [0, fy - .05, 0]]) * [1, 1, .95], (cx, fy + 40, 0), .85); f = np.abs(a) < np.pi * .56; K.grid(np.stack([ed[f] * [1, 1, .97] + [-.05, fy + .55, 0], ed[f] * [1, 1, .92] + [-.35, fy + 1.0, 0]]), (cx, fy, 0), .1, 1.0)
    for z in (-1, 1): cushion(K, cx - 1.6, fy + .3, z * hw * .62, 1.5, .28, .42, .72)
    cushion(K, xb - 1.6, fy + .45, 0, .3, .42, 1.2, .3); ty = fy + 2.25; K.slab(xa - .2, xb - .5, hw * .92, ty + .16, .2, .4, .45)
    for z in (-1, 1):
        K.beam(K.M, (xa + 1.0, fy, z * hw * .9), (xa + 2.6, ty, z * hw * .78), .16, 1.15, tone=.96); K.tube(K.M, [[xb - 1.6, fy + .9, z * hw * .80], [xb - 2.1, ty, z * hw * .74]], .04, 6, tone=.3)
    dome(K, xa + 2.6, ty + .62, .9, .34); dome(K, xa + 2.6, ty + .52, -.95, .26); K.beam(K.M, (xa + 1.7, ty + .1, 0), (xa + 1.3, ty + 1.7, 0), .22, .5, tone=.95); K.bx(K.M, xa + 1.5, ty + 1.3, 0, .12, .07, 1.05, .03, tone=.95); K.tube(K.M, [[xa + 1.3, ty + 1.7, 0], [xa + 1.2, ty + 3.4, 0]], .03, 5, tone=.6)
    for z in (-1.3, 1.3): K.tube(K.M, [[xa + 1.0, ty + .1, z], [xa + .2, ty + 3.6, z * 1.05]], .012, 4, tone=.9)
    q = np.linspace(.36, .985, 26); 
    for sg in (1, -1): K.rail(S(q, np.full(26, .97)) * [1, 1, sg * .965])
    q = np.linspace(.0, .16, 5)
    for sg in (1, -1): K.rail(S(q, np.full(5, .97)) * [1, 1, sg * .96], .75, 1.0)
def yacht_mid(K, L=17.5, B=4.7):
    D = 1.35; s, S, dk = hull(K, L, B, D, rake=1.3, win=((.40, .70, .58, .78, .4),)); h = L / 2; y0 = D * .97; K.slab(-h - 1.1, -h + .3, B * .40, .36, .18, .5, .4, teak=1.0)
    K.house(-h + 4.0, h - 4.6, B * .39, y0 - .1, y0 + 1.95, rake=1.5, tum=.15, band=(.36, .84), nose=.6, wrap=.80, pillars=4); K.slab(-h + 2.0, h - 7.4, B * .44, y0 + 2.08, .2, .5, .45); cushion(K, -h + 1.2, y0 + .4, 0, .35, .3, B * .3, .72); cushion(K, h - 3.6, y0 + .35, 0, 1.1, .1, .8, .74); K.beam(K.M, (-h + 3.4, y0 + 2.0, 0), (-h + 2.9, y0 + 3.4, 0), .16, .4, tone=.95); dome(K, -h + 3.5, y0 + 2.45, .5, .25); K.tube(K.M, [[-h + 2.9, y0 + 3.4, 0], [-h + 2.8, y0 + 4.6, 0]], .02, 4, tone=.6)
    q = np.linspace(.42, .985, 18)
    for sg in (1, -1): K.rail(S(q, np.full(18, .97)) * [1, 1, sg * .96], .7, 1.4)
def cruiser_open(K, L=9.6, B=3.1):
    D = 1.0; s, S, dk = hull(K, L, B, D, sheer=.4, rake=1.0, win=((.50, .74, .60, .76, .4),), stripe=.16); h = L / 2; y0 = D; K.slab(-h - .7, -h + .2, B * .40, .32, .14, .5, .4, teak=1.0)
    a = np.linspace(-np.pi * .5, np.pi * .5, 25); w = np.stack([1.0 + np.cos(a) * 1.2, np.zeros(25), np.sin(a) * B * .40], 1); K.grid(np.stack([w + [0, y0 + .1, 0], w * [1, 1, .9] + [-.75, y0 + .85, 0]]), (0, y0, 0), .1, 1.0); K.grid(np.stack([w * [1, 1, .895] + [-.76, y0 + .85, 0], w * [1, 1, .995] + [-.02, y0 + .1, 0]]), (0, y0 + 90, 0), .1, 1.0)
    for z in (-.7, .7): cushion(K, -.2, y0 + .45, z, .3, .4, .3, .74)
    cushion(K, -h + .8, y0 + .3, 0, .4, .28, B * .33, .74); K.bx(K.M, .7, y0 + .5, 0, .2, .3, .6, .05, tone=.25); K.beam(K.M, (-1.8, y0, 1.25), (-2.4, y0 + 1.75, 1.05), .08, .3, tone=.95); K.beam(K.M, (-1.8, y0, -1.25), (-2.4, y0 + 1.75, -1.05), .08, .3, tone=.95); K.beam(K.M, (-2.4, y0 + 1.75, -1.1), (-2.4, y0 + 1.75, 1.1), .3, .08, tone=.95)
    q = np.linspace(.58, .98, 10)
    for sg in (1, -1): K.rail(S(q, np.full(10, .97)) * [1, 1, sg * .95], .5, 1.2)
ALL = {'motoryacht': (yacht_big, (30, 9, 6.4)), 'midyacht': (yacht_mid, (19, 7, 4.7)), 'sportboat': (cruiser_open, (10.4, 3, 3.1))}
def boats(A, dims):
    for n, (f, d) in ALL.items(): K = Boat(); f(K); K.occlude(20, 3.0); dims[n] = dict(dim=list(d), pool='', tris=K.n); print(n, K.n, flush=True); A.g[f'{n}__ph_boat'] = K.g['ph_boat']
