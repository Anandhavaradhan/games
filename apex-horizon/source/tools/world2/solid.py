"""Hard-surface modelling for bridges, tunnels, galleries and buildings: sweeps, bevelled boxes, plates with holes, laced steel members.
Every vertex carries tone, soot, growth and ray-cast occlusion; pack.gd turns the result into one mesh per material and stretch of road."""
from lib import *
import mapbox_earcut as earcut
from scipy.spatial import cKDTree as KD
UP = np.array([0, 1.0, 0])
def nrm(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

class Solid:
    def __init__(self): self.g = {}; self.n = 0
    def add(self, mat, P, N, T, tone=.5, soot=0., grow=0., uv=None):
        P = np.asarray(P, float).reshape(-1, 3); N = np.asarray(N, float).reshape(-1, 3); T = np.asarray(T, int).reshape(-1, 3); k = len(P); f = lambda a: np.broadcast_to(np.asarray(a, float), (k,)).copy()
        self.g.setdefault(mat, []).append([P, N, T, np.stack([f(tone), f(soot), f(grow)], 1), np.zeros((k, 2)) if uv is None else np.asarray(uv, float)]); self.n += len(T)
    def outward(self, fix=True, skip=('lining', 'lens', 'soot')):
        """turn pieces whose faces look inwards the right way out (flux of the normals through each piece); returns what was turned"""
        out = {}
        for m, L in self.g.items():
            for q in L if m not in skip else ():
                P, N, T = q[0], q[1], q[2]
                if len(T) < 8: continue
                a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2; mid = P[T].mean(1); n = N[T].mean(1); ce = (mid * ar[:, None]).sum(0) / max(ar.sum(), 1e-12); fl = (((mid - ce) * n).sum(1) * ar).sum(); th = 2 * (ar[:, None] * np.abs((mid - ce) * n)).sum()
                if fl < -.12 * th and th > 3e-4 * ar.sum() * np.linalg.norm(P.max(0) - P.min(0)):  # flat faces have no inside
                    out[m] = out.get(m, 0) + 1
                    if fix: q[1] = -N
        return out
    # ---------------------------------------------------------------- pieces
    def box(self, mat, c, X, Y, Z, h, bev=.03, **k):
        """bevelled box: centre, three unit axes, half sizes"""
        A = np.stack([nrm(X), nrm(Y), nrm(Z)]); h = np.asarray(h, float); b = min(bev, h.min() * .45); P, N, T = [], [], []; V = {}
        for a in range(3):
            for s in (-1, 1):
                for u in (-1, 1):
                    for v in (-1, 1):
                        q = np.zeros(3); q[a] = s * h[a]; q[(a + 1) % 3] = u * (h[(a + 1) % 3] - b); q[(a + 2) % 3] = v * (h[(a + 2) % 3] - b); sg = [0, 0, 0]; sg[a] = s; sg[(a + 1) % 3] = u; sg[(a + 2) % 3] = v
                        V[(a, tuple(sg))] = len(P); P.append(np.asarray(c) + q @ A); N.append(s * A[a])
                T += [[V[(a, self._s(a, s, -1, -1))], V[(a, self._s(a, s, 1, -1))], V[(a, self._s(a, s, 1, 1))]], [V[(a, self._s(a, s, -1, -1))], V[(a, self._s(a, s, 1, 1))], V[(a, self._s(a, s, -1, 1))]]]
        if b > .004:
            for a in range(3):
                b1, b2 = (a + 1) % 3, (a + 2) % 3
                for u in (-1, 1):
                    for v in (-1, 1):
                        g = lambda s: tuple({a: s, b1: u, b2: v}[i] for i in range(3)); q = [V[(b1, g(-1))], V[(b1, g(1))], V[(b2, g(1))], V[(b2, g(-1))]]; T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1): T.append([V[(a, (sx, sy, sz))] for a in range(3)])
        self.add(mat, P, N, T, **k)
    @staticmethod
    def _s(a, s, u, v): r = [0, 0, 0]; r[a] = s; r[(a + 1) % 3] = u; r[(a + 2) % 3] = v; return tuple(r)
    def beam(self, mat, a, b, w, h, up=UP, bev=.02, ext=0., **k):
        """solid bar from a to b, w across, h along up"""
        a, b = np.asarray(a, float), np.asarray(b, float); d = nrm(b - a); L = np.linalg.norm(b - a); x = nrm(np.cross(d, up)); y = np.cross(x, d); self.box(mat, (a + b) / 2, d, y, x, (L / 2 + ext, h / 2, w / 2), bev, **k)
    def sweep(self, mat, prof, P, R, U=None, closed=True, smooth=False, sub=1.4, caps=True, vary=None, **k):
        """profile (K,2) lateral/up, anticlockwise = solid inside, carried along the frames P,R,U; vary(s)->scale/offset of the profile"""
        P = np.asarray(P, float); R = np.asarray(R, float); U = np.broadcast_to(UP, P.shape) if U is None else U; q = np.asarray(prof, float); S = len(P); pts = [q]
        if closed: q = np.concatenate([q, q[:1]])
        VX, NX, SG = [], [], []; tot = 0
        seg = q[1:] - q[:-1]; ln = np.linalg.norm(seg, axis=1); no = np.stack([seg[:, 1], -seg[:, 0]], 1) / (ln[:, None] + 1e-9)
        if smooth:
            pn = nrm(np.vstack([no[:1] + (no[-1:] if closed else 0), no[1:] + no[:-1], no[-1:] + (no[:1] if closed else 0)]))
        for s in range(len(seg)):
            m = max(1, int(math.ceil(ln[s] / sub)));
            for j in range(m):
                a, b = j / m, (j + 1) / m; VX += [q[s] + seg[s] * a, q[s] + seg[s] * b]; NX += [mix(pn[s], pn[s + 1], a), mix(pn[s], pn[s + 1], b)] if smooth else [no[s], no[s]]; SG += [tot + ln[s] * a, tot + ln[s] * b]
            tot += ln[s]
        VX, NX, SG = np.array(VX), np.array(NX), np.array(SG); K = len(VX); along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        W = VX[None].repeat(S, 0)
        if vary is not None: W = np.stack([vary(s, VX) for s in range(S)])
        V = P[:, None] + R[:, None] * W[..., :1] + U[:, None] * W[..., 1:]; NN = nrm(R[:, None] * NX[None, :, :1] + U[:, None] * NX[None, :, 1:]); i = np.arange(S * K).reshape(S, K); a, b, c, d = i[:-1, 0::2].ravel(), i[:-1, 1::2].ravel(), i[1:, 0::2].ravel(), i[1:, 1::2].ravel()
        T = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, c], 1)]); uv = np.stack([np.repeat(along, K), np.tile(SG, S)], 1); kk = {}
        for n_, v_ in k.items(): v_ = np.asarray(v_, float); kk[n_] = np.repeat(v_, K) if v_.shape == (S,) else v_
        self.add(mat, V, NN, T, uv=uv, **kk)
        if closed and caps:
            for e in (0, S - 1):
                W0 = pts[0] if vary is None else vary(e, pts[0]); t = earcut.triangulate_float64(W0, np.array([len(W0)], np.uint32)).reshape(-1, 3); d = nrm(P[1] - P[0]) * -1 if e == 0 else nrm(P[-1] - P[-2]); v = P[e] + R[e] * W0[:, :1] + U[e] * W0[:, 1:]; self.add(mat, v, np.repeat(d[None], len(v), 0), t, uv=W0, **{a_: (b_ if np.ndim(b_) == 0 else np.asarray(b_)[e]) for a_, b_ in k.items()})
    def tube(self, mat, pts, r, sides=10, **k):
        pts = np.asarray(pts, float); t = nrm(np.gradient(pts, axis=0)); ref = np.where(np.abs(t[:, 1:2]) > .95, np.array([[1.0, 0, 0]]), UP[None]); x = nrm(np.cross(t, ref)); y = np.cross(x, t); a = np.arange(sides) / sides * 2 * np.pi; self.sweep(mat, np.stack([np.cos(a), np.sin(a)], 1) * r, pts, x, y, smooth=True, sub=99, **k)
    def plate(self, mat, outer, holes, o, X, Y, thick, edge=True, sub=1.3, **k):
        """flat plate with holes: 2-D outlines in the X,Y plane at o, thickness along X x Y"""
        o, X, Y = np.asarray(o, float), nrm(X), nrm(Y); Z = np.cross(X, Y); rings = [np.asarray(outer, float)] + [np.asarray(h, float) for h in holes]; q = np.concatenate(rings); ends = np.cumsum([len(r) for r in rings]).astype(np.uint32); t = earcut.triangulate_float64(q, ends).reshape(-1, 3); v = o + q[:, :1] * X + q[:, 1:] * Y
        ka = {a_: np.asarray(b_, float) for a_, b_ in k.items() if np.ndim(b_) == 1}; k = {a_: b_ for a_, b_ in k.items() if a_ not in ka}; st = np.concatenate([[0], ends]).astype(int)
        kn = list(ka); fv, ft, fq, *fk = refine(v, t, sub, q, *[ka[a_] for a_ in kn])
        for s in (-.5, .5): self.add(mat, fv + Z * thick * s, np.repeat((Z * np.sign(s))[None], len(fv), 0), ft, uv=fq, **k, **dict(zip(kn, fk)))
        if edge:
            for j, r in enumerate(rings):
                n = np.roll(r, -1, 0) - r; n = np.stack([n[:, 1], -n[:, 0]], 1); area = np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1]); n = nrm(n * np.sign(area) * (1 if j == 0 else -1)); m = len(r); a = o + r[:, :1] * X + r[:, 1:] * Y; b = np.roll(a, -1, 0); nn = n[:, :1] * X + n[:, 1:] * Y
                if m > 10:  # curved edge: smooth across the facets that nearly line up
                    pv = nrm(np.roll(nn, 1, 0)); nx = nrm(np.roll(nn, -1, 0)); na = np.where((nn * pv).sum(1, keepdims=True) > .8, nrm(nn + pv), nn); nb = np.where((nn * nx).sum(1, keepdims=True) > .8, nrm(nn + nx), nn)
                else: na = nb = nn
                V = np.concatenate([a - Z * thick / 2, b - Z * thick / 2, b + Z * thick / 2, a + Z * thick / 2]); NN = np.concatenate([na, nb, nb, na]); i = np.arange(m); self.add(mat, V, NN, np.concatenate([np.stack([i, i + m, i + 2 * m], 1), np.stack([i, i + 2 * m, i + 3 * m], 1)]), uv=np.concatenate([r, np.roll(r, -1, 0), np.roll(r, -1, 0), r]), **k, **{a_: np.concatenate([g, np.roll(g, -1), np.roll(g, -1), g]) for a_, g in ((x_, y_[st[j]:st[j + 1]]) for x_, y_ in ka.items())})
    def rivets(self, mat, P, N, r=.022, **k):
        P, N = np.asarray(P, float).reshape(-1, 3), np.asarray(N, float).reshape(-1, 3); m = len(P); x = nrm(np.cross(N, np.where(np.abs(N[:, 1:2]) > .9, np.array([[1.0, 0, 0]]), UP[None]))); y = np.cross(N, x); a = np.arange(5) / 5 * 2 * np.pi; V = [P + N * r * .8] + [P + (x * np.cos(t) + y * np.sin(t)) * r for t in a]; NN = [N] + [nrm(N * .4 + x * np.cos(t) + y * np.sin(t)) for t in a]; i = np.arange(m); T = [np.stack([i, i + m * (1 + j), i + m * (1 + (j + 1) % 5)], 1) for j in range(5)]; self.add(mat, np.concatenate(V), np.concatenate(NN), np.concatenate(T), **k)
    def laced(self, mat, a, b, w, h, up=UP, pitch=.5, lace=True, sides=(1, -1), **k):
        """built-up truss member: two channels held apart by a zigzag of flat bars; w across (up x d), h along up"""
        a, b, up = np.asarray(a, float), np.asarray(b, float), nrm(up); d = nrm(b - a); L = np.linalg.norm(b - a); x = nrm(np.cross(d, up)); y = np.cross(x, d); t = .022; fl = min(.11, w * .32)
        for s in (-1, 1):
            C = np.array([[0, -h / 2], [fl, -h / 2], [fl, -h / 2 + t], [t, -h / 2 + t], [t, h / 2 - t], [fl, h / 2 - t], [fl, h / 2], [0, h / 2]]); C[:, 0] = -w / 2 + C[:, 0]; C = C if s < 0 else (C * [-1, 1])[::-1]; self.sweep(mat, C, np.stack([a, b]), np.stack([x, x]), np.stack([y, y]), sub=9, **k)
        if not lace: return
        m = max(2, int(L / pitch)); e = np.linspace(.06, .94, m + 1)
        for s in sides:
            for j in range(m):
                p = a + d * L * e[j] + x * (w / 2 - .05) * (1 if j % 2 else -1) + y * s * (h / 2 + .006); q = a + d * L * e[j + 1] - x * (w / 2 - .05) * (1 if j % 2 else -1) + y * s * (h / 2 + .006); self.beam(mat, p, q, .065, .012, y, 0, .03, **k)
        for g in (.03, .97):
            for s in (-1, 1): self.box(mat, a + d * L * g + y * s * (h / 2 + .008), d, y, x, (min(.3, L * .05), .008, w / 2 - .01), 0, **k)
    # ---------------------------------------------------------------- finish
    def occlude(self, rays=40, reach=7.0, extra=None):
        import trimesh
        VV, TT, o = [], [], 0
        for L in self.g.values():
            for P, N, T, C, uv in L: VV.append(P); TT.append(T + o); o += len(P)
        if extra is not None: VV.append(extra[0]); TT.append(extra[1] + o)
        V = np.concatenate(VV); T = np.concatenate(TT); base = V.mean(0); from trimesh.ray.ray_pyembree import RayMeshIntersector as RI; R = RI(trimesh.Trimesh(V - base, T, process=False)); rng = np.random.default_rng(1); u = (np.arange(rays) + .5) / rays; ph = np.arange(rays) * 2.39996; z = np.sqrt(1 - u); r = np.sqrt(u); D = np.stack([r * np.cos(ph), z, r * np.sin(ph)], 1)
        for L in self.g.values():
            for part in L:
                P, N = part[0], part[1]; key = np.round(np.concatenate([P * 50, N * 8], 1)).astype(np.int64); _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); p, n = P[ix], N[ix]; m = len(p); t = nrm(np.cross(n, np.where(np.abs(n[:, 1:2]) > .9, np.array([[1.0, 0, 0]]), UP[None]))); b = np.cross(n, t); hit = np.zeros(m)
                for lo in range(0, m, 20000):
                    s = slice(lo, lo + 20000); k = len(p[s]); a = rng.uniform(0, 2 * np.pi, k); ca, sa = np.cos(a)[:, None, None], np.sin(a)[:, None, None]; dx, dy, dz = D[None, :, 0:1], D[None, :, 1:2], D[None, :, 2:3]; di = (t[s][:, None] * (dx * ca - dz * sa) + b[s][:, None] * (dx * sa + dz * ca) + n[s][:, None] * dy).reshape(-1, 3); og = np.repeat(p[s] + n[s] * .025 - base, rays, 0); loc, ri, _ = R.intersects_location(og, di, multiple_hits=False); w = np.zeros(k * rays); w[ri] = 1 - np.clip(np.linalg.norm(loc - og[ri], axis=1) / reach, 0, 1) ** 1.2; hit[s] = w.reshape(k, rays).mean(1)
                part.append(np.clip(1 - hit, .04, 1)[inv])
    def write(self, path, chunk=None, shade=None):
        """chunk(P)->int splits long structures; shade(P,ao)->ao dims the insides of tunnels"""
        os.makedirs(os.path.dirname(path), exist_ok=True); f = open(path + '.bin', 'wb'); idx = []; tot = 0
        for mat, L in self.g.items():
            o = 0; Ps, Ns, Ts, Cs, Us, As = [], [], [], [], [], []
            for part in L: P, N, T, C, uv = part[:5]; Ps.append(P); Ns.append(N); Ts.append(T + o); Cs.append(C); Us.append(uv); As.append(part[5] if len(part) > 5 else np.ones(len(P))); o += len(P)
            P, N, T, C, U, A = [np.concatenate(a) for a in (Ps, Ns, Ts, Cs, Us, As)]
            if shade is not None: A = shade(P, A)
            fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); fl = (fn * (N[T].sum(1))).sum(1) > 0; T[fl] = T[fl][:, [0, 2, 1]]; T = T[np.linalg.norm(fn, axis=1) > 1e-9]; key = np.zeros(len(T), int) if chunk is None else chunk(P[T].mean(1))
            for c in np.unique(key):
                t = T[key == c]; us, t2 = np.unique(t, return_inverse=True); t2 = t2.reshape(-1, 3); p = P[us]; org = np.round(p.mean(0)); col = np.clip(np.concatenate([C[us], A[us, None]], 1) * 255, 0, 255).astype(np.uint8); idx.append(dict(name=f'{mat}__{c}', o=org.tolist(), nv=len(us), nt=len(t2), off=f.tell(), uv=1)); f.write((p - org).astype('<f4').tobytes()); f.write(N[us].astype('<f4').tobytes()); f.write(col.tobytes()); f.write(U[us].astype('<f4').tobytes()); f.write(t2.astype('<i4').tobytes()); tot += len(t2)
        f.close(); json.dump(idx, open(path + '.json', 'w')); print(os.path.basename(path), 'parts', len(idx), 'tris', tot)

def refine(v, t, L, *at):
    """split every edge longer than L at its middle until none is left; attributes follow"""
    v = np.asarray(v, float); t = np.asarray(t, int); at = [np.asarray(a, float) for a in at]
    for _ in range(8):
        e = np.stack([t, np.roll(t, -1, 1)], 2).reshape(-1, 2); e.sort(1); ln = np.linalg.norm(v[e[:, 0]] - v[e[:, 1]], axis=1); big = ln > L
        if not big.any(): break
        u, inv = np.unique(e[big], axis=0, return_inverse=True); mid = np.full(len(e), -1); mid[big] = len(v) + inv.ravel(); v = np.concatenate([v, (v[u[:, 0]] + v[u[:, 1]]) / 2]); at = [np.concatenate([a, (a[u[:, 0]] + a[u[:, 1]]) / 2]) for a in at]; mid = mid.reshape(-1, 3); k = (mid >= 0).sum(1); out = [t[k == 0]]
        m3 = mid[k == 3]; q = t[k == 3]; out += [np.stack([q[:, 0], m3[:, 0], m3[:, 2]], 1), np.stack([m3[:, 0], q[:, 1], m3[:, 1]], 1), np.stack([m3[:, 2], m3[:, 1], q[:, 2]], 1), m3]
        for r in range(3):
            s = (k == 1) & (mid[:, r] >= 0); q, m = np.roll(t[s], -r, 1), mid[s, r]; out += [np.stack([q[:, 0], m, q[:, 2]], 1), np.stack([m, q[:, 1], q[:, 2]], 1)]
            s = (k == 2) & (mid[:, r] < 0); q, m = np.roll(t[s], -r, 1), np.roll(mid[s], -r, 1); out += [np.stack([q[:, 2], m[:, 2], m[:, 1]], 1), np.stack([q[:, 0], q[:, 1], m[:, 2]], 1), np.stack([q[:, 1], m[:, 1], m[:, 2]], 1)]
        t = np.concatenate(out)
    return (v, t, *at)
def rect(x0, y0, x1, y1): return np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], float)
def arc(cx, cy, rx, ry, a0, a1, n): a = np.linspace(a0, a1, n); return np.stack([cx + rx * np.cos(a), cy + ry * np.sin(a)], 1)
