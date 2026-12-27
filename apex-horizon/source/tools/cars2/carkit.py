"""Car modeller: bodies as smooth implicit shapes (lofted pods, smooth joins, cut openings) meshed at 11 mm, crisp added parts,
and paint, glass and panel lines drawn as flat plans that the game projects on the body. python <car>.py -> raw mesh + mask atlas; pack.gd makes the scene."""
import sys, os, json, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'world2'))
import numpy as np
from solid import Solid, nrm, arc, rect, UP
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cad as CAD, dc
from scipy.interpolate import PchipInterpolator
from skimage.measure import marching_cubes
from PIL import Image, ImageDraw
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.environ.get('CAROUT', '/home/user/cars'); os.makedirs(OUT, exist_ok=True)
X_, Z_ = np.array([1.0, 0, 0]), np.array([0, 0, 1.0]); F = np.float32
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * h * k / 6
def smax(a, b, k): return -smin(-a, -b, k)
class Spl:
    """smooth curve through (z, value) points, flat beyond the ends"""
    def __init__(self, *p): p = np.array(sorted(p), float); self.a, self.b = p[0, 0], p[-1, 0]; self.f = PchipInterpolator(p[:, 0], p[:, 1]) if len(p) > 1 else None; self.c = p[0, 1]; self.t = np.linspace(self.a, self.b, 1024); self.v = self.f(self.t) if self.f else None
    def __call__(self, z): return np.interp(z, self.t, self.v).astype(F) if self.f else np.full(np.shape(z), self.c, F)
def S(v): return v if isinstance(v, Spl) else (Spl((0, v)) if np.isscalar(v) else Spl(*v))
class Pod:
    """lofted body along z: half width W, top T, bottom B, side S (height of the widest line), centre X, corner exponents nu (above) and nl (below), rounded ends"""
    def __init__(self, W, T, B, side, x=0.0, nu=2.6, nl=4.0, z0=-9, z1=9, r=.10, inner=None): self.W, self.T, self.B, self.S, self.X, self.nu, self.nl = map(S, (W, T, B, side, x, nu, nl)); self.z0, self.z1, self.r = z0, z1, r; self.inner = None if inner is None else S(inner)
    def __call__(self, x, y, z):
        W, T, B, Sd, X = self.W(z), self.T(z), self.B(z), self.S(z), self.X(z); dx = x - X; W = np.where(dx < 0, self.inner(z), W) if self.inner is not None else W; dy = y - Sd; up = dy > 0; H = np.maximum(np.where(up, T - Sd, Sd - B), .015); n = np.where(up, self.nu(z), self.nl(z)); W = np.maximum(W, .015)
        a, b = np.abs(dx), np.abs(dy); q = ((a / W) ** n + (b / H) ** n + 1e-9) ** (1 / n); L = np.sqrt(a * a + b * b) + 1e-6; d = L * (1 - 1 / np.maximum(q, 1e-3)); d = np.maximum(d, -np.minimum(W, H)); return smax(d, np.maximum(self.z0 - z, z - self.z1), self.r) if self.z0 > -8 or self.z1 < 8 else d
def cyl(x, y, z, cy, cz, r, x0, x1=9, k=.03): return smax(np.sqrt((y - cy) ** 2 + (z - cz) ** 2) - r, np.maximum(x0 - x, x - x1), k)
def box(x, y, z, c, h, r=.02):
    q = [np.abs(a - b) - (e - r) for a, b, e in zip((x, y, z), c, h)]; return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def plane(x, y, z, p, n): n = nrm(n); return (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2]
def poly2(u, v, P):
    """signed distance to a 2-D polygon"""
    P = np.asarray(P, F); d = np.full(np.shape(u), 1e9, F); s = np.ones(np.shape(u), F)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; ex, ey = b[0] - a[0], b[1] - a[1]; wx, wy = u - a[0], v - a[1]; t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1); d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); c1 = v >= a[1]; c2 = v < b[1]; c3 = ex * wy > ey * wx; s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)
def smooth(P, closed=True, n=10):
    """Catmull-Rom through the points; a point given as (u, v, 0) stays a sharp corner"""
    P = [tuple(p) for p in P]; m = len(P); Q = []
    for i in range(m if closed else m - 1):
        p0, p1, p2, p3 = P[(i - 1) % m] if closed or i > 0 else P[i], P[i], P[(i + 1) % m], P[(i + 2) % m] if closed or i < m - 2 else P[i + 1]; a, b = np.array(p1[:2], float), np.array(p2[:2], float); ta = np.zeros(2) if len(p1) > 2 else (b - np.array(p0[:2])) / 2; tb = np.zeros(2) if len(p2) > 2 else (np.array(p3[:2]) - a) / 2
        for t in np.arange(n) / n: h = t * t * (3 - 2 * t); Q.append(a * (1 - h) + b * h + ta * (t ** 3 - 2 * t * t + t) + tb * (t ** 3 - t * t))
    if not closed: Q.append(np.array(P[-1][:2], float))
    return np.array(Q)
class Atlas:
    """flat plans of the car: side (z, y), top (z, |x|), front and rear (|x|, y). Channels: glass, black, accent, line"""
    PX = 640; R = {'side': (0, 0), 'top': (0, 960), 'front': (3240, 0), 'rear': (3240, 970)}; Z0 = -2.5; AA = 2
    def __init__(self): self.im = [Image.new('L', (4096 * self.AA, 2048 * self.AA), 0) for _ in range(4)]; self.d = [ImageDraw.Draw(i) for i in self.im]
    def uv(self, p, P):
        P = np.asarray(P, float)[:, :2]; ox, oy = self.R[p]; k = self.PX * self.AA; a = P[:, 0] - (self.Z0 if p in ('side', 'top') else 0); b = P[:, 1]; b = 1.5 - b if p != 'top' else b; return [(ox * self.AA + u * k, oy * self.AA + v * k) for u, v in zip(a, b)]
    def poly(self, p, ch, P, v=255, sm=True, n=10): Q = smooth(P, True, n) if sm else np.asarray([p[:2] for p in P], float); self.d['gbal'.index(ch)].polygon(self.uv(p, Q), fill=v)
    def line(self, p, ch, P, w=.006, v=255, sm=True, closed=False, n=10):
        Q = smooth(P, closed, n) if sm else np.asarray([p[:2] for p in P], float); Q = np.concatenate([Q, Q[:1]]) if closed else Q; q = self.uv(p, Q); W = max(1, int(round(w * self.PX * self.AA))); d = self.d['gbal'.index(ch)]; d.line(q, fill=v, width=W, joint='curve'); [d.ellipse((a - W / 2, b - W / 2, a + W / 2, b + W / 2), fill=v) for a, b in (q[0], q[-1])]
    def dots(self, p, ch, P, r=.006, v=255): [self.d['gbal'.index(ch)].ellipse((a - r * self.PX * self.AA, b - r * self.PX * self.AA, a + r * self.PX * self.AA, b + r * self.PX * self.AA), fill=v) for a, b in self.uv(p, P)]
    def save(self, path): Image.merge('RGBA', [i.resize((4096, 2048), Image.BOX) for i in self.im]).save(path, compress_level=6)
class Car(Solid):
    """body field + added parts; subclasses give f(x, y, z) for x >= 0 (mirrored)"""
    vox = .009; lo = (-1.15, .03, -2.75); hi = (1.15, 1.35, 2.75); target = 150000; ends = (-1.45, 1.75); lamps = (.62, .58, -2.30); wheels = dict(f=(.84, .355, -1.36, .355, .30), r=(.83, .355, 1.36, .355, .33))
    def __init__(self): super().__init__(); self.A = Atlas(); self.meta = {}
    def f(self, x, y, z): raise NotImplementedError
    def F(self, P): P = np.asarray(P, F); return self.f(np.abs(P[:, 0]), P[:, 1], P[:, 2])
    def grad(self, P, e=.0025):
        G = np.stack([self.F(P + np.eye(3, dtype=F)[k] * e) - self.F(P - np.eye(3, dtype=F)[k] * e) for k in range(3)], 1) / (2 * e); return G
    def hit(self, o, d, tmax=3.0):
        """first point of the body along rays from o"""
        o = np.asarray(o, float).reshape(-1, 3); d = np.broadcast_to(nrm(d), o.shape); t = np.zeros(len(o))
        for _ in range(160): s = self.F(o + d * t[:, None]); t = np.minimum(t + np.clip(s, -.02, .05) * .7, tmax)
        return o + d * t[:, None]
    def body(self, mat='skin'):
        v = self.vox; ax = [np.arange(a, b + v, v, F) for a, b in zip((-2.5 * v, *self.lo[1:]), self.hi)]; V = np.empty([len(a) for a in ax], F); Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
        for lo in range(0, len(ax[0]), 16): x = ax[0][lo:lo + 16]; X = np.broadcast_to(x[:, None, None], (len(x), *Y.shape)); V[lo:lo + 16] = self.f(np.abs(X), np.broadcast_to(Y, X.shape), np.broadcast_to(Z, X.shape))
        P, T, on = dc.contour(V, ax, self.F, lambda p: self.grad(p, .0009)); del V
        # keep the right half (cells from the middle one outwards), close it on the centre plane, mirror it
        mid = on[:, 0] == 2; P[mid, 0] = 0; T = T[(on[T][:, :, 0] >= 2).all(1)]; T = T[~mid[T].all(1)]; P, n, T = dc.split(P, T, lambda p: self.grad(p, .0012)); c = P[:, 0] == 0; n[c, 0] = 0; n = nrm(n)
        ins = np.clip((-.008 - self.shape(np.abs(P[:, 0]).astype(F), P[:, 1].astype(F), P[:, 2].astype(F))) / .006, 0, 1) if hasattr(self, 'shape') else np.zeros(len(P))  # surfaces of cut openings are black
        m = len(P); mir = np.where(P[:, 0] == 0, np.arange(m), np.arange(m) + m); P2 = np.concatenate([P, P * [-1, 1, 1]]); N2 = np.concatenate([n, n * [-1, 1, 1]]); self.add(mat, P2, N2, np.concatenate([T, mir[T][:, [0, 2, 1]]]), soot=np.concatenate([ins, ins])); print('body', len(T) * 2, 'verts', len(P2), flush=True)
    # ---- parts laid on the body
    def on(self, view, P, off=.004):
        """2-D plan points -> points on the body and its normals (right side)"""
        P = np.asarray(P, float); o = {'side': np.stack([0 * P[:, 0] + 1.3, P[:, 1], P[:, 0]], 1), 'top': np.stack([P[:, 1], 0 * P[:, 0] + 1.7, P[:, 0]], 1), 'front': np.stack([P[:, 0], P[:, 1], 0 * P[:, 0] - 2.9], 1), 'rear': np.stack([P[:, 0], P[:, 1], 0 * P[:, 0] + 2.9], 1)}[view]; d = {'side': (-1, 0, 0), 'top': (0, -1, 0), 'front': (0, 0, 1), 'rear': (0, 0, -1)}[view]; q = self.hit(o, d)
        if view in ('front', 'rear'):  # points past the outline slide inwards until they meet the end of the car
            for _ in range(24):
                bad = (q[:, 2] > self.ends[0]) if view == 'front' else (q[:, 2] < self.ends[1])
                if not bad.any(): break
                o[bad, 0] *= .975; q[bad] = self.hit(o[bad], d)
        n = nrm(self.grad(q)); return q + n * off, n
    def spot(self, c, r):
        """a round driving lamp looking forwards: black drum, chrome ring, bright dish, bulb and a wire guard"""
        self.tube('dark', [c + Z_ * .20, c + Z_ * .12, c + Z_ * .062], r * .97, 28); self.tube('dark', [c + Z_ * .26, c + Z_ * .19], r * .55, 20)
        a = np.arange(32) / 32 * 2 * np.pi; ca = np.cos(a)[:, None] * X_ + np.sin(a)[:, None] * UP; F = -Z_
        R = [(1.03, .02), (1.03, -.018), (.99, -.024), (.90, -.020), (.88, .0)]; self.rings('metal', c, ca, [(p * r, z) for p, z in R], F)
        t = np.linspace(0, 1, 7); self.rings('dark', c, ca, [(1.0 * r, .064), (1.0 * r, .015)], F); self.rings('lens', c, ca, [((.88 - .70 * q) * r, .0 + .052 * math.sin(q * math.pi / 2)) for q in t], F, inward=True)
        self.rings('head', c, ca, [(.30 * r, .030), (.22 * r, .016), (.0005, .012)], F)
        for k in (-.34, .34): self.tube('metal', [c - Z_ * .022 + UP * k * r - X_ * r * .93, c - Z_ * .026 + UP * k * r + X_ * r * .93], .0035, 6)
    def rings(self, mat, c, ca, prof, F, inward=False, side=0):
        """a turned shape about the lamp's axis: (radius, depth) pairs"""
        P = np.array([[c + v * p + Z_ * z for v in ca] for p, z in prof]); S, K = P.shape[:2]; q = np.array(prof, float); d = np.gradient(q, axis=0); n2 = np.stack([-d[:, 1], d[:, 0]], 1); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-9
        N_ = n2[:, None, :1] * ca[None] + n2[:, None, 1:] * Z_; i = np.arange(S * K).reshape(S, K); j = np.roll(i, -1, 1); T = np.concatenate([np.stack([i[:-1], j[:-1], j[1:]], -1).reshape(-1, 3), np.stack([i[:-1], j[1:], i[1:]], -1).reshape(-1, 3)]); V = P.reshape(-1, 3); N_ = N_.reshape(-1, 3)
        g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N_ = N_ * np.where((N_ @ F).mean() < 0, -1, 1) if side == 0 else N_ * (1 if (N_.reshape(S, K, 3) * ca[None]).sum(2)[0].mean() * side > 0 else -1); f = (g * N_[T].mean(1)).sum(1) < 0; T[f] = T[f][:, ::-1]; self.add(mat, V, N_, T)
    def strip(self, mat, view, P, w=.02, h=.012, sm=True, both=True, n=8, off=.002):
        """a raised band following the surface: light strips, trim, seals"""
        Q = smooth(P, False, n) if sm else self._dense(P); q, nn = self.on(view, Q, off); t = nrm(np.gradient(q, axis=0)); r = nrm(np.cross(t, nn)); prof = np.array([[-w / 2, 0], [-w / 2 * .8, h], [w / 2 * .8, h], [w / 2, 0]]); self.sweep(mat, prof, q, r, nn, sub=9); self.mir(mat) if both else None
    def _dense(self, P, step=.03): P = np.asarray([p[:2] for p in P], float); return np.concatenate([P[i] + (P[i + 1] - P[i]) * np.linspace(0, 1, max(2, int(np.linalg.norm(P[i + 1] - P[i]) / step)), endpoint=False)[:, None] for i in range(len(P) - 1)] + [P[-1:]])
    def mir(self, mat, k=None):
        """mirror the parts of this material added since the last call"""
        L = self.g.get(mat, []); a = self._mk.get(mat, 0) if hasattr(self, '_mk') else 0
        for q in L[a:]: P, N, T, C, uv = q[:5]; L2 = [P * [-1, 1, 1], N * [-1, 1, 1], T[:, [0, 2, 1]], C, uv]; self._pend = getattr(self, '_pend', []) + [(mat, L2)]
        for m, l in self._pend: self.g[m].append(l); self.n += len(l[2])
        self._pend = []; self.mark()
    def mark(self): self._mk = {m: len(L) for m, L in self.g.items()}
    def both(self, fn):
        """run fn (adds parts on the right side), then mirror everything it added"""
        a = {m: len(L) for m, L in self.g.items()}; fn(); 
        for m in list(self.g):
            for q in self.g[m][a.get(m, 0):]: P, N, T, C, uv = q[:5]; self.g[m].append([P * [-1, 1, 1], N * [-1, 1, 1], T[:, [0, 2, 1]], C, uv]); self.n += len(T)
        self.mark()
    def wing(self, mat, X, Y, Z, chord, thick=.11, camber=.05, aoa=8, n=17):
        """aerofoil swept across the car: Y and Z along the span X; upside-down section, trailing edge up"""
        X = np.asarray(X, float); t = np.linspace(0, 1, n); u = (1 - np.cos(np.pi * t)) / 2; th = 5 * thick * (.2969 * np.sqrt(u) - .126 * u - .3516 * u ** 2 + .2843 * u ** 3 - .1036 * u ** 4); cm = -4 * camber * u * (1 - u); pr = np.concatenate([np.stack([u, cm + th], 1), np.stack([u, cm - th], 1)[::-1][1:-1]]) - [.3, 0]; a = math.radians(aoa); pr = pr @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]); P = np.stack([X, np.broadcast_to(Y, X.shape), np.broadcast_to(Z, X.shape)], 1); ch = np.broadcast_to(chord, X.shape); m = len(X); self.sweep(mat, pr, P, np.repeat(Z_[None], m, 0), np.repeat(UP[None], m, 0), smooth=True, sub=9, vary=lambda i, V: V * ch[i])
    def bar(self, mat, P, zf, w=.02, h=.02, sm=True, n=8):
        """light bar or trim across the car's end: points (x, y) at depth zf(x), w tall, h proud"""
        Q = smooth(P, False, n) if sm else self._dense(P); q = np.stack([Q[:, 0], Q[:, 1], zf(Q[:, 0])], 1); t = nrm(np.gradient(q, axis=0)); s = 1 if q[:, 2].mean() > 0 else -1; nn = np.repeat(Z_[None] * s, len(q), 0); nn = nrm(nn - t * (nn * t).sum(1, keepdims=True)); r = np.cross(t, nn); self.sweep(mat, np.array([[-w / 2, -h], [-w / 2, h * .6], [-w / 2 * .7, h], [w / 2 * .7, h], [w / 2, h * .6], [w / 2, -h]]), q, r, nn, sub=9)
    def slab(self, mat, view, P, at, thick, sm=False, **k):
        """flat plate cut to an outline: side plates at x = at, floor plates at y = at, bulkheads at z = at"""
        P = smooth(P) if sm else np.asarray(P, float); o, X, Y = {'side': ((at, 0, 0), Z_, UP), 'top': ((0, at, 0), Z_, X_), 'front': ((0, 0, at), X_, UP)}[view]; self.plate(mat, P, [], o, X, Y, thick, sub=.4, **k)
    # ---- what shows through the glass
    def rim_at(self, z, ang, yc, inset=.055, hw=1.4):
        """points just inside the shell round the cabin at one place along the car; angle from the right side over the roof"""
        ang = np.radians(np.atleast_1d(np.asarray(ang, float))); z = np.broadcast_to(np.asarray(z, float), ang.shape); d = np.stack([np.cos(ang), np.sin(ang), 0 * ang], 1); c = np.stack([0 * ang, 0 * ang + yc, z], 1); q = c + d * hw; t = np.zeros(len(q))
        for _ in range(220): t += np.clip(self.F(q - d * t[:, None]), -.02, .05) * .6
        q = q - d * t[:, None]; return q - nrm(self.grad(q)) * inset
    def ell(self, mat, c, r, n=24):
        u = np.linspace(0, np.pi, n // 2 + 1); v = np.linspace(0, 2 * np.pi, n + 1)[:-1]; m, k = len(v), len(u); d = np.stack([np.sin(u)[None] * np.cos(v)[:, None], np.repeat(np.cos(u)[None], m, 0), np.sin(u)[None] * np.sin(v)[:, None]], 2).reshape(-1, 3); i = np.arange(m)[:, None]; j = np.arange(k - 1)[None]; q = lambda i, j: (i % m) * k + j
        T = np.concatenate([np.stack([q(i, j), q(i, j + 1), q(i + 1, j + 1)], 2).reshape(-1, 3), np.stack([q(i, j), q(i + 1, j + 1), q(i + 1, j)], 2).reshape(-1, 3)]); self.add(mat, np.asarray(c) + d * r, nrm(d / np.asarray(r)), T)
    def crew(self, h, helmet='helmet', wheel=True):
        """a seated figure in a bucket seat; h = middle of the helmet"""
        x, y, z = h; self.ell(helmet, h, (.120, .132, .145)); self.ell('visor', (x, y + .008, z - .020), (.114, .055, .136)); self.ell('suit', (x, y - .17, z + .03), (.07, .07, .07), 14); self.ell('suit', (x, y - .37, z + .06), (.205, .235, .125), 18)
        for s in (-1, 1):
            sh = np.array([x + s * .19, y - .235, z + .04]); hd = np.array([x + s * .13, y - .25, z - .43]) if wheel else np.array([x + s * .07, y - .46, z - .28]); el = (sh + hd) / 2 + [s * .05, -.10, .02]; t = np.linspace(0, 1, 9)[:, None]; self.tube('suit', sh * (1 - t) ** 2 + 2 * el * t * (1 - t) + hd * t ** 2, .043, 10); self.ell('dark', hd, (.042, .045, .05), 12)
            self.box('seat', (x + s * .175, y + .005, z + .055), X_, UP, Z_, (.018, .115, .115), .016); self.box('seat', (x + s * .235, y - .33, z + .06), X_, nrm([0, 1, .18]), nrm([0, -.18, 1]), (.018, .22, .115), .016); self.box('belt', (x + s * .075, y - .33, z - .062), X_, nrm([0, 1, .12]), nrm([0, -.12, 1]), (.022, .17, .008), .003)
        b = nrm([0, 1, .20]); f = nrm([0, -.20, 1]); self.box('seat', (x, y - .26, z + .185), X_, b, f, (.225, .42, .024), .02); self.box('seat', (x, y - .68, z - .12), X_, UP, Z_, (.22, .07, .24), .03)
        if wheel:
            c = np.array([x, y - .245, z - .455]); u = nrm([0, .93, .36]); a = np.linspace(0, 2 * np.pi, 25); self.tube('dark', c + np.cos(a)[:, None] * X_ * .150 + np.sin(a)[:, None] * u * .115, .014, 8); self.box('dark', c, X_, u, nrm(np.cross(X_, u)), (.085, .055, .016), .010); self.box('screen', c + u * .012 + nrm(np.cross(X_, u)) * .018, X_, u, nrm(np.cross(X_, u)), (.045, .026, .002), .001); self.tube('dark', [c, c + [0, -.10, -.26]], .020, 8)
    def cabin(self, head, yc, hoop, front, dash, belt, rear=None, codriver=False, helmet='helmet', cage='cage', hw=.60):
        """crew, dashboard and roll cage. hoop = z of the main hoop, front = z where the cage meets the dash, dash = (z, y, half width), belt = height of the shelf under the glass"""
        self.crew(head, helmet)
        if codriver: self.crew((-head[0], head[1] - .02, head[2] + .06), helmet, False); self.box('dark', (-head[0], head[1] - .46, head[2] - .30), X_, nrm([0, 1, -.4]), nrm([0, .4, 1]), (.12, .08, .008), .003)
        z, y, w = dash; pr = np.array([[-.20, -.12], [.16, -.12], [.20, -.02], [.15, .030], [-.20, .012]]); X = np.linspace(-w, w, 9); n = len(X); self.sweep('dark', pr, np.stack([X, y - .05 * (X / w) ** 2, z + .05 * (X / w) ** 2], 1), np.repeat(Z_[None], n, 0), np.repeat(UP[None], n, 0), sub=9)
        self.box('screen', (head[0], y + .03, z + .150), X_, nrm([0, 1, -.3]), nrm([0, .3, 1]), (.085, .035, .003), .001); self.box('dark', (0, y - .10, z + .33), X_, nrm([0, 1, .5]), nrm([0, -.5, 1]), (.10, .02, .16), .01); [self.box('mirror', (.03 * i - .045, y - .078, z + .28), X_, nrm([0, 1, .5]), nrm([0, -.5, 1]), (.007, .004, .007), .002) for i in range(4)]
        H = self.rim_at(hoop, np.linspace(-12, 192, 35), yc); self.tube(cage, H, .021, 10)
        def side():
            zz = np.linspace(hoop, front, 12); up = np.interp(zz, [front, front + .25, hoop], [24, 44, 60]); A = self.rim_at(zz, up, yc); self.tube(cage, A, .019, 10); lo = self.rim_at(hoop, [-8], yc)[0]; ft = np.array([A[-1][0] - .02, belt - .30, front + .10]); self.tube(cage, [A[-1], ft], .019, 8); self.tube(cage, [lo, ft + [0, .02, 0]], .017, 8); self.tube(cage, [lo - [0, .20, 0], ft + [0, .10, 0]], .017, 8)
            if rear is not None: a = self.rim_at(hoop, [58], yc)[0]; self.tube(cage, [a, [.42, belt - .02, rear]], .019, 8); self.tube(cage, [self.rim_at(hoop, [52], yc)[0], [-.42, belt - .02, rear]], .016, 8)
        self.both(side); a = self.rim_at(hoop, [24, 156], yc); self.tube(cage, a, .017, 8); b = self.rim_at([hoop, hoop, front + .30, front + .30], [66, 114, 48, 132], yc); self.tube(cage, [b[0], b[3]], .016, 8); self.tube(cage, [b[1], b[2]], .016, 8); self.tube(cage, [b[2], b[3]], .017, 8)
        self.box('black', (0, belt - .10, (hoop + (rear or hoop + .3)) / 2 + .06), X_, UP, Z_, (hw, .015, ((rear or hoop + .3) - hoop) / 2 + .04), .008); self.box('black', (0, .24, (front + hoop) / 2), X_, UP, Z_, (hw, .015, (hoop - front) / 2 + .1), .008)
    # ---- wheels: built once in the hub's own frame, outside towards +x
    def part(self, s, mat, name, k=1.0, kx=1.0, dx=0.0, turn=0.0, pick=None):
        """a machined part drawn in 3D Builds (parts/*.part.txt): its axis becomes the axle; k scales it across the axle, kx along it"""
        P, N, T = CAD.load(name); c, q = math.cos(turn), math.sin(turn); P = np.stack([P[:, 2] * kx + dx, (P[:, 1] * c + P[:, 0] * q) * k, (P[:, 1] * q - P[:, 0] * c) * k], 1); N = nrm(np.stack([N[:, 2] / kx, (N[:, 1] * c + N[:, 0] * q) / k, (N[:, 1] * q - N[:, 0] * c) / k], 1))
        for m, f in ([(mat, None)] if pick is None else pick(P, T)):
            t = T if f is None else T[f]
            if len(t): u, i = np.unique(t, return_inverse=True); s.add(m, P[u], N[u], i.reshape(-1, 3))
    def fit(self, mat, name, at, scale=(1, 1, 1), tilt=0.0, pick=None):
        """bodywork drawn in 3D Builds (x across, y forwards, z up), put on the car with its origin at a point"""
        P, N, T = CAD.load(name); sc = np.array([scale[0], scale[2], scale[1]], float); c, q = math.cos(tilt), math.sin(tilt); P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1) * sc; N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1) / sc; R = np.array([[1, 0, 0], [0, c, -q], [0, q, c]]); self.add(mat, P @ R.T + np.asarray(at, float), nrm(N @ R.T), T)
    def grille(self, P, zf, mat='mesh', back=.07):
        """wire mesh across an opening: outline (x, y) at depth zf(x, y), with a black wall behind it"""
        import mapbox_earcut as ec
        from solid import refine
        P = np.asarray([p[:2] for p in P], float); t = ec.triangulate_float64(P, np.array([len(P)], np.uint32)).reshape(-1, 3); v = np.column_stack([P, np.zeros(len(P))]); v, t = refine(v, t, .06)[:2]
        for m, dz in ((mat, 0.0), ('black', back)): q = np.stack([v[:, 0], v[:, 1], zf(v[:, 0], v[:, 1]) + dz], 1); gx = (zf(v[:, 0] + .01, v[:, 1]) - zf(v[:, 0] - .01, v[:, 1])) / .02; n = nrm(np.stack([gx, 0 * gx, -np.ones(len(v))], 1)); self.add(m, q, n, t)
    def pipe(self, c, r, back=.32, flat=1.0, n=32, twist=None):
        """a hollow exhaust: c = middle of the open end (points backwards), burnt metal outside, sooty inside"""
        a = np.arange(n) / n * 2 * np.pi; X = X_ if twist is None else np.array([math.cos(twist), math.sin(twist), 0]); U = np.cross(Z_, X); ca = np.cos(a)[:, None] * X + np.sin(a)[:, None] * U * flat; c = np.asarray(c, float)
        self.rings('metal', c, ca, [(r * .97, -back), (r * .97, -.05), (r, -.030), (r, -.004), (r - .003, 0), (r - .008, -.004), (r - .010, -.03)], Z_, side=1); self.rings('soot', c, ca, [(r - .010, -.02), (r - .012, -.12), (r - .014, -.22), (.0005, -.23)], Z_, side=-1)
    def leds(self, c, nx=3, ny=2, s=.016, gap=.004, n=(0, .15, -1), x=(1, 0, 0)):
        """a block of square light cells in a dark tray"""
        n = nrm(n); x = nrm(np.asarray(x, float) - n * np.dot(x, n)); y = np.cross(n, x); y = y if y[1] > 0 else -y; c = np.asarray(c, float); self.box('black', c - n * .006, x, y, n, ((nx * (s + gap)) / 2 + .003, (ny * (s + gap)) / 2 + .003, .005), .002)
        for i in range(nx):
            for j in range(ny): self.box('head', c + x * (i - (nx - 1) / 2) * (s + gap) + y * (j - (ny - 1) / 2) * (s + gap), x, y, n, (s / 2, s / 2, .003), .001)
    def caliper(self, R, w, rim, front):
        """stands still while the wheel turns: behind the front axle, ahead of the rear one"""
        s = Solid(); k = (rim - .036) / .200; self.part(s, 'caliper', 'caliper', k, min(1.0, w / .30), w * .02, 0.0 if front else math.pi); return s
    def wheel(self, R, w, rim, spokes=10, twin=True, style='race', tag='wf', cad=None, lip=True):
        s = Solid(); a = np.linspace(0, 2 * np.pi, (97 if cad else 61))[:-1]; h = w / 2
        def rev(mat, prof, tone=.5):
            pr = np.asarray(prof, float); d = np.gradient(pr, axis=0); nn = nrm(np.stack([-d[:, 1], d[:, 0]], 1)); m, k = len(a), len(pr); ca, sa = np.cos(a), np.sin(a); P = np.stack([np.repeat(pr[:, 0][None], m, 0), pr[:, 1] * ca[:, None], pr[:, 1] * sa[:, None]], 2).reshape(-1, 3); NN = np.stack([np.repeat(nn[:, 0][None], m, 0), nn[:, 1] * ca[:, None], nn[:, 1] * sa[:, None]], 2).reshape(-1, 3); i = np.arange(m)[:, None]; j = np.arange(k - 1)[None]; q = lambda i, j: (i % m) * k + j; T = np.concatenate([np.stack([q(i, j), q(i + 1, j + 1), q(i, j + 1)], 2).reshape(-1, 3), np.stack([q(i, j), q(i + 1, j), q(i + 1, j + 1)], 2).reshape(-1, 3)]); s.add(mat, P, NN, T, tone=tone, uv=np.stack([np.repeat(a, k) * R, np.tile(np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]), m)], 1))
        sw = R - rim; rev('tyre', [[-h * .80, rim - .004], [-h * .96, rim + sw * .25], [-h, rim + sw * .55], [-h * .95, R - .028], [-h * .86, R - .010], [-h * .70, R - .002], [-h * .4, R], [h * .4, R], [h * .70, R - .002], [h * .86, R - .010], [h * .95, R - .028], [h, rim + sw * .55], [h * .96, rim + sw * .25], [h * .80, rim - .004]])
        if cad:
            k, kx = (rim + .010) / .257, h * .93 / .135
            def edge(P, T): r = np.hypot(P[:, 1], P[:, 2]); f = (P[T][:, :, 0].min(1) > h * .84) & (r[T].min(1) > (.246 - .010) * k); return [('rim', ~f), ('lip' if lip else 'rim', f)]
            self.part(s, 'rim', cad, k, kx, pick=edge); zh = float(max(P0[:, 2].max() for P0 in [(lambda q: q[np.hypot(q[:, 0], q[:, 1]) < .034])(CAD.load(cad)[0])])); self.part(s, 'nut', 'lock_nut', 1.0, 1.0, zh * kx - .001); self.part(s, 'disc', 'brake_disc', (rim - .052) / .190, min(1.0, w / .30), w * .02); return s
        rev('rim', [[h * .80, rim + .008], [h * .88, rim + .010], [h * .90, rim + .001], [h * .84, rim - .014], [h * .66, rim - .022], [h * .30, rim - .032], [-h * .7, rim - .026], [-h * .80, rim + .008]])
        rev('disc', [[-.012, .055], [-.012, rim * .80], [.012, rim * .80], [.012, .055]]); rev('rim', [[-.03, .001], [-.03, .062], [h * .40, .060], [h * .56, .050], [h * .60, .030], [h * .60, .001]]); rev('dark', [[h * .60, .001], [h * .60, .024], [h * .80, .020], [h * .82, .001]])
        for i in range(spokes):
            for e in ((-1, 1) if twin else (0,)):
                th = 2 * np.pi * i / spokes; b = th + e * (.36 / spokes * 2); a0 = th + e * .10; p0 = np.array([h * .46, .052 * math.cos(a0), .052 * math.sin(a0)]); p1 = np.array([h * .74, (rim - .018) * math.cos(b), (rim - .018) * math.sin(b)]); t = np.linspace(0, 1, 7); C = p0 + (p1 - p0) * t[:, None]; C[:, 0] += h * .16 * np.sin(np.pi * t) * (1 if style == 'race' else .4); d = nrm(np.gradient(C, axis=0)); R_ = nrm(np.cross(d, X_)); U_ = np.cross(R_, d); wd = (.020 if twin else .034) * (1 - .25 * t) * (rim / .24); pr = np.array([[-1, -1], [-.75, .55], [-.3, 1], [.3, 1], [.75, .55], [1, -1]]); s.sweep('rim', pr[::-1], C, R_, U_, sub=9, vary=lambda k, V: V * [wd[k] * .62, .016])
        for i in range(5): th = 2 * np.pi * i / 5; s.box('nut', (h * .61, .036 * math.cos(th), .036 * math.sin(th)), X_, UP, Z_, (.008, .007, .007), .002)
        return s
    def finish(self, id):
        extra = [(np.concatenate([q[0] for L in self.g.values() for q in L]), None)]
        print(id, 'turned the right way out', self.outward()); self.occlude(40, .9); W = {}
        for k, (x, y, z, R, w) in self.wheels.items(): W[k] = self.wheel(R, w, **{**dict(rim=R * .71), **self.meta.get('wheel', {}), **self.meta.get('wheel_' + k, {})}); q = dict(dict(rim=R * .71), **self.meta.get('wheel', {})); W[k].occlude(24, .25)
        for k, (x, y, z, R, w) in list(self.wheels.items()) if self.meta.get('wheel', {}).get('cad') and self.meta.get('caliper', True) else (): q = {**dict(rim=R * .71), **self.meta.get('wheel', {}), **self.meta.get('wheel_' + k, {})}; W['c' + k] = self.caliper(R, w, q['rim'], k == 'f'); W['c' + k].occlude(16, .2)
        A = Solid()
        for m, L in self.g.items(): A.g[f'{m}'] = L
        a, b, c = self.lamps; c = float(self.on('front', [(a, b)])[0][0, 2]) - .03; print('lamp z', round(c, 2)); self.meta.setdefault('lamps', [[a, b, c], [-a, b, c]])
        self._write(A, f'{OUT}/{id}'); [self._write(W[k], f'{OUT}/{id}_' + (k if k[0] == 'c' else 'w' + k)) for k in W]; [os.remove(q) for k in ('cf', 'cr') if k not in W for q in (f'{OUT}/{id}_{k}.json', f'{OUT}/{id}_{k}.bin') if os.path.exists(q)]; self.A.save(f'{ROOT}/assets/cars/{id}_plan.png')
        json.dump(dict(self.meta, wheels={k: v[:3] for k, v in self.wheels.items()}, target=self.target), open(f'{OUT}/{id}_meta.json', 'w'), default=float); print(id, 'parts', {m: sum(len(q[2]) for q in L) for m, L in self.g.items()}, flush=True)
    def _write(self, A, p): A.write(p)
