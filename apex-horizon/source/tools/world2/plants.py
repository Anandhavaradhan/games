"""Scanned plants -> game plants. Every tree and bush keeps its real leaves: groups of twigs are photographed onto cards
(colour + normal), trunks stay meshes, and eight side views make the far version. python plants.py name... (raw output for pack_plants.gd)"""
import sys, os, json
import numpy as np
from numba import njit
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gltf
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); PH = '/home/user/dl/ph/'; OUT = '/home/user/w2/'; TEX = ROOT + '/assets/flora/'

@njit(cache=True)
def raster(P, U, Nn, T, M, tex, W, H, col, nrm, dep):
    """z-buffered, alpha-tested; P in pixels with depth (larger = nearer). tex: list packed as (layer, h, w, 4)"""
    th, tw = tex.shape[1], tex.shape[2]
    for k in range(T.shape[0]):
        a, b, c = T[k, 0], T[k, 1], T[k, 2]
        ax, ay = P[a, 0], P[a, 1]; bx, by = P[b, 0], P[b, 1]; cx, cy = P[c, 0], P[c, 1]
        ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(ar) < 1e-9: continue
        x0 = max(int(np.floor(min(ax, bx, cx))), 0); x1 = min(int(np.ceil(max(ax, bx, cx))), W - 1); y0 = max(int(np.floor(min(ay, by, cy))), 0); y1 = min(int(np.ceil(max(ay, by, cy))), H - 1)
        ia = 1.0 / ar; L = M[k]
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px = x + .5; py = y + .5
                w1 = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) * ia; w2 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * ia; w0 = 1 - w1 - w2
                if w0 < -.001 or w1 < -.001 or w2 < -.001: continue
                z = w0 * P[a, 2] + w1 * P[b, 2] + w2 * P[c, 2]
                if z <= dep[y, x]: continue
                u = w0 * U[a, 0] + w1 * U[b, 0] + w2 * U[c, 0]; v = w0 * U[a, 1] + w1 * U[b, 1] + w2 * U[c, 1]
                tx = int((u - np.floor(u)) * tw) % tw; ty = int((v - np.floor(v)) * th) % th
                if tex[L, ty, tx, 3] < 110: continue
                dep[y, x] = z
                for q in range(3): col[y, x, q] = tex[L, ty, tx, q]
                n0 = w0 * Nn[a, 0] + w1 * Nn[b, 0] + w2 * Nn[c, 0]; n1 = w0 * Nn[a, 1] + w1 * Nn[b, 1] + w2 * Nn[c, 1]; n2 = w0 * Nn[a, 2] + w1 * Nn[b, 2] + w2 * Nn[c, 2]
                s = 1.0 if n2 >= 0 else -1.0; nrm[y, x, 0] = n0 * s; nrm[y, x, 1] = n1 * s; nrm[y, x, 2] = n2 * s

class Occ:
    """how much open sky every place inside a plant sees, from a grid of its leaf area: baked into the pictures, so crowns keep dark hollows and bright outer sprays"""
    def __init__(self, parts, n=52, k=.55):
        c = []; w = []
        for V, T in parts: a, b, d = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; c.append((a + b + d) / 3); w.append(np.linalg.norm(np.cross(b - a, d - a), axis=1) / 2)
        c = np.concatenate(c); w = np.concatenate(w); lo = np.percentile(c, .3, 0); hi = np.percentile(c, 99.7, 0); self.h = h = max((hi - lo).max() / n, 1e-3); self.o = lo - 2 * h; m = np.ceil((hi - lo) / h).astype(int) + 5
        i = np.floor((c - self.o) / h).astype(int); ok = ((i >= 0) & (i < m)).all(1); D = np.zeros(m); np.add.at(D, tuple(i[ok].T), w[ok]); D = nd.gaussian_filter(D / h ** 2 * k, .7); g = np.stack(np.meshgrid(*[np.arange(q) for q in m], indexing='ij'))
        s = 0; S = 0
        for el, cnt, wt in ((90, 1, 1.0), (58, 5, .85), (28, 7, .5), (4, 6, .22)):
            for a in range(cnt):
                t = 2 * np.pi * (a + .3 * (el % 7)) / cnt; e = np.radians(el); d = np.array([np.cos(e) * np.cos(t), np.sin(e), np.cos(e) * np.sin(t)]); A = 0
                for st in range(1, int(n * .8), 2): A = A + 2 * nd.map_coordinates(D, g + (d * st).reshape(3, 1, 1, 1), order=1, mode='constant')
                S = S + wt * np.exp(-A); s += wt
        self.v = S / s; f = nd.map_coordinates(self.v, ((c[::max(1, len(c) // 50000)] - self.o) / h - .5).T, order=1); self.p = np.percentile(f, [8, 92])
    def __call__(self, P):
        v = nd.map_coordinates(self.v, ((P.reshape(-1, 3) - self.o) / self.h - .5).T, order=1, mode='nearest'); t = np.clip((v - self.p[0]) / (self.p[1] - self.p[0] + 1e-6), 0, 1.15); return (.24 + .76 * t ** .85).reshape(P.shape[:-1])
OCC = None

def shot(V, U, Nn, T, M, tex, frame, box, px, ss=4):
    """orthographic picture: frame rows = right, up, towards viewer; box = (u0, u1, v0, v1) in metres; px = (w, h)"""
    W, H = px[0] * ss, px[1] * ss; q = V @ frame.T; P = np.stack([(q[:, 0] - box[0]) / (box[1] - box[0]) * W, (box[3] - q[:, 1]) / (box[3] - box[2]) * H, q[:, 2]], 1)
    col = np.zeros((H, W, 3), np.float32); nm = np.zeros((H, W, 3), np.float32); dep = np.full((H, W), -1e9, np.float32)
    raster(P.astype(np.float32), U.astype(np.float32), (Nn @ frame.T).astype(np.float32), T, M, tex, W, H, col, nm, dep)
    c = (dep > -1e8).astype(np.float32)
    if OCC is not None and c.any():
        yy, xx = np.nonzero(c); u = box[0] + (xx + .5) / W * (box[1] - box[0]); v = box[3] - (yy + .5) / H * (box[3] - box[2]); o = OCC(np.stack([u, v, dep[yy, xx]], 1) @ frame)
        # leaf against leaf: what lies behind its neighbours is darker
        z = np.where(c > 0, dep, 0); sg = 5.0 * ss; zb = nd.gaussian_filter(z, sg) / (nd.gaussian_filter(c, sg) + 1e-6); gap = (zb - dep)[yy, xx] / (sg * (box[1] - box[0]) / W * 2.2); o = o * np.clip(1.06 - .5 * np.clip(gap, -.25, 1.3), .4, 1.18); col[yy, xx] *= (np.clip(o, 0, 1.2) ** (1 / 2.2))[:, None]
    R = lambda a: a.reshape(px[1], ss, px[0], ss, -1).mean((1, 3)); A = R(c[..., None]); C = R((col / 255.0) ** 2.2 * c[..., None]) / (A + 1e-6); Nm = R(nm); Nm /= np.linalg.norm(Nm, axis=-1, keepdims=True) + 1e-6
    A = A[..., 0]
    # bleed colour into the clear part so mipmaps stay green
    if A.any():
        i = nd.distance_transform_edt(A < .02, return_distances=False, return_indices=True); C = C[i[0], i[1]]; Nm = Nm[i[0], i[1]]
    return np.concatenate([np.clip(C, 0, 1) ** (1 / 2.2), np.clip(A * 1.7, 0, 1)[..., None]], -1), Nm * .5 + .5

class Src:
    """one plant out of a scan: leaf components, small wood and big wood, with their textures stacked"""
    def __init__(self, slug, node='', dry=False, wood_min=.35, trunk=None):
        d = PH + slug + '/'; parts = [p for p in gltf.load(d + slug + '.gltf') if node in p['node']]; tex = []; al = {}
        V, U, N, T, M, C, L = [], [], [], [], [], [], []; nv = 0; nc = 0; self.big = []
        for p in parts:
            a = p['tex']['alb']; key = os.path.basename(a).replace('_diff_1k.jpg', ''); im = np.asarray(Image.open(a).convert('RGB').resize((1024, 1024)))
            leaf = p['alpha'] != 'OPAQUE' or any(w in p['mat'] for w in ('leaves', 'twig')) or slug in ('didelta_spinosa', 'grass_bermuda_01')
            if dry and os.path.exists(d + 'dry_diff.jpg'): im = np.asarray(Image.open(d + 'dry_diff.jpg').convert('RGB').resize((1024, 1024)))
            elif dry and os.path.exists(d + 'dry_diff.png'): im = np.asarray(Image.open(d + 'dry_diff.png').convert('RGB').resize((1024, 1024)))
            A = np.full((1024, 1024), 255, np.uint8)
            for f in sorted(os.listdir(d)):
                if 'alpha' in f and (f.startswith('alpha') or f.split('_alpha')[0] in key): A = np.asarray(Image.open(d + f).convert('L').resize((1024, 1024)))
            t = p['t']; n = len(p['v'])
            k, l = connected_components(coo_matrix((np.ones(len(t) * 2, np.int8), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(n, n)), directed=False); ct = l[t[:, 0]]
            if not leaf:
                # thick or long pieces stay geometry, thin twigs go onto the cards
                lo = np.full((k, 3), 1e9); hi = np.full((k, 3), -1e9); np.minimum.at(lo, l, p['v']); np.maximum.at(hi, l, p['v']); size = np.linalg.norm(hi - lo, axis=1); H = max(q['v'][:, 1].max() for q in parts); keep = (size > wood_min * H) | (np.bincount(ct, minlength=k) > 15000)
                if 'dead' in p['mat']: keep[:] = False
                m = keep[ct]
                if m.any(): self.big.append(dict(v=p['v'], n=p['n'], uv=p['uv'], t=t[m], tex=p['tex'], mat=p['mat']))
                t = t[~m]; ct = ct[~m]
                if len(t) == 0: continue
            _, ct = np.unique(ct, return_inverse=True); tex.append(np.dstack([im, A])); V.append(p['v']); U.append(p['uv']); N.append(p['n']); T.append(t + nv); M.append(np.full(len(t), len(tex) - 1)); C.append(ct + nc); L.append(np.full(len(t), leaf)); nv += n; nc += ct.max() + 1
        cat = lambda a: np.concatenate(a); self.V, self.U, self.N, self.T, self.M, self.C, self.L = cat(V), cat(U), cat(N), cat(T), cat(M).astype(np.int64), cat(C), cat(L); self.tex = np.stack(tex); self.nc = nc
        y = min([self.V[self.T.ravel(), 1].min()] + [b['v'][b['t'].ravel(), 1].min() for b in self.big]); c = np.concatenate([b['v'][b['t'].ravel()] for b in self.big]) if self.big else self.V[self.T.ravel()]; y = c[:, 1].min() if self.big else y; c = c[c[:, 1] < c[:, 1].min() + .12 * np.ptp(c[:, 1]) + .05].mean(0); o = np.array([c[0], y, c[2]])
        self.V = self.V - o
        for b in self.big: b['v'] = b['v'] - o
        self.cen = np.stack([np.bincount(self.C, self.V[self.T[:, 0], a], nc) / np.maximum(np.bincount(self.C, minlength=nc), 1) for a in range(3)], 1); self.hgt = self.V[self.T.ravel(), 1].max()

def clusters(S, K, ay=1.6, it=10, seed=1):
    rng = np.random.default_rng(seed); X = S.cen * np.array([1, ay, 1]); w = X[rng.choice(len(X), min(len(X), 60000), replace=False)]; c = w[rng.choice(len(w), min(K, len(w)), replace=False)]
    for _ in range(it):
        l = cKDTree(c).query(w)[1]; n = np.bincount(l, minlength=len(c)); c = np.stack([np.bincount(l, w[:, a], len(c)) for a in range(3)], 1) / np.maximum(n, 1)[:, None]; e = n == 0; c[e] = w[rng.choice(len(w), e.sum())]
    return cKDTree(c).query(X)[1], len(c)

def cards(S, K, size=(2048, 2048), two=True, ay=1.6, minpx=14, seed=1):
    """returns atlas images and card frames"""
    lab, K = clusters(S, K, ay, seed=seed); tl = lab[S.C]; o = np.argsort(tl, kind='stable'); st = np.searchsorted(tl[o], np.arange(K + 1)); J = []
    for k in range(K):
        tri = S.T[o[st[k]:st[k + 1]]]; m = S.M[o[st[k]:st[k + 1]]]
        if len(tri) < 3: continue
        P = S.V[np.unique(tri)]; c = P.mean(0); s = P[:: max(1, len(P) // 4000)] - c; w, E = np.linalg.eigh(s.T @ s); e1, e2, e3 = E[:, 2], E[:, 1], E[:, 0]
        for a, b, n in ((e1, e2, e3), (e1, e3, e2))[: 2 if two else 1]:
            if b[1] < 0: b = -b
            n = np.cross(a, b); q = P @ np.stack([a, b], 1); lo = np.percentile(q, 0.4, 0); hi = np.percentile(q, 99.6, 0); J.append(dict(tri=tri, m=m, f=np.stack([a, b, n]), box=(lo[0], hi[0], lo[1], hi[1]), z=float(c @ n), area=len(tri)))
    # shelf packing: find the density that just fills the atlas
    def pack(rho):
        R = sorted(range(len(J)), key=lambda i: -(J[i]['box'][3] - J[i]['box'][2])); x = y = h = 0; pos = {}
        for i in R:
            b = J[i]['box']; w0 = max(minpx, int((b[1] - b[0]) * rho)); h0 = max(minpx, int((b[3] - b[2]) * rho))
            if w0 + 4 > size[0]: return None
            if x + w0 + 4 > size[0]: x = 0; y += h; h = 0
            if y + h0 + 4 > size[1]: return None
            pos[i] = (x + 2, y + 2, w0, h0); x += w0 + 4; h = max(h, h0 + 4)
        return pos
    lo, hi = 1.0, 4000.0
    for _ in range(26):
        mid = (lo * hi) ** .5
        if pack(mid): lo = mid
        else: hi = mid
    pos = pack(lo); A = np.zeros((size[1], size[0], 4), np.float32); Nm = np.full((size[1], size[0], 3), .5, np.float32); Nm[..., 2] = 1
    for i, (x, y, w, h) in pos.items():
        j = J[i]; u, inv = np.unique(j['tri'], return_inverse=True); a, n = shot(S.V[u], S.U[u], S.N[u], inv.reshape(-1, 3).astype(np.int64), j['m'], S.tex, j['f'], j['box'], (w, h)); A[y:y + h, x:x + w] = a; Nm[y:y + h, x:x + w] = n; j['uv'] = (x / size[0], y / size[1], (x + w) / size[0], (y + h) / size[1])
    print(f'  {len(J)} cards, {lo:.0f} px/m', flush=True); return A, Nm, J

def quads(J, crown, hgt, bend=.72):
    """cards -> mesh arrays. Normals lean outwards from the crown so the tree lights as one round body"""
    V, N, U, C, T = [], [], [], [], []
    for j in J:
        a, b, n = j['f']; u0, u1, v0, v1 = j['box']; k = len(V) * 4; q = np.array([a * u + b * v + n * j['z'] for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]); r = (q - crown[0]) / crown[1]; rl = np.linalg.norm(r, axis=1, keepdims=True); o = r / (rl + 1e-6) / crown[1]; o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9; o[:, 1] += .25
        nn = np.where((o @ n)[:, None] >= 0, n, -n); nn = o * bend + nn * (1 - bend); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        ao = np.clip(.72 + .28 * np.clip(rl[:, 0], 0, 1.05) ** 1.6, 0, 1); h = hash((round(j['z'] * 997), len(V))) % 1000 / 1000
        V.append(q); N.append(nn); x0, y0, x1, y1 = j['uv']; U.append(np.array([[x0, y1], [x1, y1], [x1, y0], [x0, y0]])); C.append(np.stack([ao, np.clip(q[:, 1] / hgt, 0, 1), np.full(4, h), np.ones(4)], 1)); T.append(np.array([[k, k + 1, k + 2], [k, k + 2, k + 3]]))
    return [np.concatenate(x) for x in (V, N, U, C, T)]

def impostor(parts, radius, hgt, px, name, views=8):
    """parts: list of (V, U, N, T, M, tex). Eight side views, colour and normals"""
    W, H = px; A = np.zeros((H, W * views, 4), np.float32); Nm = np.full((H, W * views, 3), .5, np.float32); Nm[..., 2] = 1
    V = np.concatenate([p[0] for p in parts]); U = np.concatenate([p[1] for p in parts]); N = np.concatenate([p[2] for p in parts]); o = np.cumsum([0] + [len(p[0]) for p in parts]); T = np.concatenate([p[3] + o[i] for i, p in enumerate(parts)]); l = np.cumsum([0] + [len(p[5]) for p in parts]); M = np.concatenate([p[4] + l[i] for i, p in enumerate(parts)]); tex = np.concatenate([p[5] for p in parts])
    for k in range(views):
        a = 2 * np.pi * k / views; z = np.array([np.sin(a), 0, np.cos(a)]); x = np.array([np.cos(a), 0, -np.sin(a)]); f = np.stack([x, [0, 1, 0], z]); c, n = shot(V, U, N, T, M, tex, f, (-radius, radius, -.02 * hgt, hgt * 1.01), (W - 4, H - 4), 3); A[2:-2, k * W + 2:(k + 1) * W - 2] = c; Nm[2:-2, k * W + 2:(k + 1) * W - 2] = n
    save(A, Nm, name + '_imp')
def save(A, Nm, name): Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(TEX + name + '_a.webp', quality=93, alpha_quality=100); Image.fromarray((np.clip(Nm, 0, 1) * 255 + .5).astype(np.uint8)).save(TEX + name + '_n.webp', quality=90)
class Raw:
    def __init__(self, name): self.f = open(OUT + 'plant_' + name + '.bin', 'wb'); self.d = dict(name=name, surf=[])
    def surf(self, V, N, U, C, T, mat, target=0):
        T = T[:, [0, 2, 1]]; u, inv = np.unique(T, return_inverse=True); self.d['surf'].append(dict(off=self.f.tell(), nv=len(u), nt=len(T), mat=mat, target=target))
        for a in (V[u].astype('<f4'), N[u].astype('<f4'), U[u].astype('<f4'), (np.clip(C[u], 0, 1) * 255).astype(np.uint8), inv.reshape(-1, 3).astype('<i4')): self.f.write(a.tobytes())
    def close(self, **k): self.f.close(); self.d.update(k); json.dump(self.d, open(OUT + 'plant_' + self.d['name'] + '.json', 'w'))
def wood_tex(b, name):
    for k, s in (('alb', 'a'), ('nrm', 'n')): Image.open(b['tex'][k]).convert('RGB').save(TEX + f'{name}_{s}.jpg', quality=90)
def big_parts(S): 
    out = []
    for b in S.big:
        im = np.asarray(Image.open(b['tex']['alb']).convert('RGBA').resize((1024, 1024))); u, inv = np.unique(b['t'], return_inverse=True); out.append((b['v'][u], b['uv'][u], b['n'][u], inv.reshape(-1, 3).astype(np.int64), np.zeros(len(b['t']), np.int64), im[None]))
    return out

def simple(name, slug='', node='', K=300, size=(2048, 2048), imp=(256, 384), two=True, ay=1.6, trunk=900, dry=False, wood_min=.35, bend=.72, make=None):
    global OCC
    S = make() if make else Src(slug, node, dry, wood_min); OCC = Occ([(S.V, S.T)]); A, Nm, J = cards(S, K, size, two, ay); save(A, Nm, name)
    P = S.V[S.T[::max(1, len(S.T) // 60000)].ravel()]; lo, hi = np.percentile(P, 1, 0), np.percentile(P, 99, 0); crown = ((lo + hi) / 2, np.maximum((hi - lo) / 2, .05)); crown[0][1] = lo[1] + (hi - lo)[1] * .4; crown[1][1] = (hi - lo)[1] * .6
    r = Raw(name); r.surf(*quads(J, crown, S.hgt, bend), 'leaf')
    for i, b in enumerate(S.big):
        c = np.stack([np.clip(.55 + .45 * (b['v'][:, 1] < crown[0][1] - crown[1][1] * .5), 0, 1), np.clip(b['v'][:, 1] / S.hgt, 0, 1) * .4, np.zeros(len(b['v'])), np.ones(len(b['v']))], 1); wood_tex(b, f'{name}_w{i}'); r.surf(b['v'], b['n'], b['uv'], c, b['t'], f'{name}_w{i}', trunk)
    hgt = max([S.hgt] + [b['v'][b['t'].ravel(), 1].max() for b in S.big]); rad = float(np.percentile(np.hypot(P[:, 0], P[:, 2]), 99.5)) * 1.04
    if imp: impostor([(S.V, S.U, S.N, S.T, S.M, S.tex)] + big_parts(S), rad, hgt, imp, name)
    r.close(hgt=float(hgt), rad=rad, views=8 if imp else 0); print(name, 'h %.1f r %.1f' % (hgt, rad), 'wood', [len(b['t']) for b in S.big], flush=True)

def tuft(name, slug, dry, n, spread, scale, seed, W=320, H=224, planes=4, pick=''):
    """a clump of grass: many scanned stems set in a patch, photographed from the side onto crossed planes"""
    d = PH + slug + '/'; parts = [p for p in gltf.load(d + slug + '.gltf') if any(q in p['node'] for q in pick.split('|'))]; rng = np.random.default_rng(seed); f = 'dry_diff' if dry else None
    a = parts[0]['tex']['alb']; f = next((d + 'dry_diff' + e for e in ('.png', '.jpg') if dry and os.path.exists(d + 'dry_diff' + e)), a); im = np.asarray(Image.open(f).convert('RGB').resize((1024, 1024))); al = np.asarray(Image.open(d + 'alpha.png').convert('L').resize((1024, 1024))); tex = np.dstack([im, al])[None]; V, U, N_, T = [], [], [], []; nv = 0
    for k in range(n):
        p = parts[rng.integers(len(parts))]; v = p['v'] - np.array([p['v'][:, 0].mean(), p['v'][:, 1].min(), p['v'][:, 2].mean()]); t = rng.uniform(0, 6.28); c, s = np.cos(t), np.sin(t); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); q = rng.uniform(.7, 1.3) * scale; r = spread * rng.random() ** .7; a = rng.uniform(0, 6.28); lean = np.array([np.cos(a), 0, np.sin(a)]) * r / spread * .25
        w = (v @ R.T) * q; w = w + np.outer(w[:, 1], lean) + np.array([np.cos(a) * r, 0, np.sin(a) * r]); V.append(w); U.append(p['uv']); N_.append(p['n'] @ R.T); T.append(p['t'] + nv); nv += len(v)
    V, U, N_, T = map(np.concatenate, (V, U, N_, T)); M = np.zeros(len(T), np.int64); hw = float(np.percentile(np.abs(V[:, [0, 2]]), 99.7)); hg = float(np.percentile(V[:, 1], 99.7)); A = np.zeros((H * planes, W, 4), np.float32); Nm = np.full((H * planes, W, 3), .5, np.float32); Q = []
    for k in range(planes):
        t = np.pi * k / planes; x = np.array([np.cos(t), 0, np.sin(t)]); z = np.cross(x, [0, 1, 0]); off = rng.uniform(-.18, .18) * spread; m = np.abs((V[T].mean(1) @ z) - off) < hw * .75; u, inv = np.unique(T[m], return_inverse=True); c, n = shot(V[u], U[u], N_[u], inv.reshape(-1, 3).astype(np.int64), M[m], tex, np.stack([x, [0, 1, 0], z]), (-hw, hw, -.01, hg), (W - 4, H - 4), 4); A[k * H + 2:(k + 1) * H - 2, 2:W - 2] = c; Nm[k * H + 2:(k + 1) * H - 2, 2:W - 2] = n
        o = z * off; q = np.array([o - x * hw - [0, .02, 0], o + x * hw - [0, .02, 0], o + x * hw + [0, hg, 0] + z * .06, o - x * hw + [0, hg, 0] + z * .06]); Q.append((q, z, k))
    save(A, Nm, name); VV = np.concatenate([q for q, _, _ in Q]); NN = np.concatenate([np.tile(np.array([0, .85, 0]) + z * .5 * s, (4, 1)) for _, z, s in [(0, z, 1) for _, z, _ in Q]]); NN /= np.linalg.norm(NN, axis=1, keepdims=True); UU = np.concatenate([np.array([[0.006, (k + 1) / planes - .004], [.994, (k + 1) / planes - .004], [.994, k / planes + .004], [.006, k / planes + .004]]) for k in range(planes)]); CC = np.tile(np.array([[.35, 0, .5, 1], [.35, 0, .5, 1], [1, 1, .5, 1], [1, 1, .5, 1]]), (planes, 1)); TT = np.concatenate([np.array([[0, 1, 2], [0, 2, 3]]) + 4 * k for k in range(planes)])
    r = Raw(name); r.surf(VV, NN, UU, CC, TT, 'leaf'); r.close(hgt=hg, rad=hw, views=0); print(name, 'w %.2f h %.2f' % (hw * 2, hg), flush=True)
TUFTS = {}
for i, c in enumerate('abc'):
    TUFTS['tuft_dry_' + c] = dict(slug=['grass_medium_01', 'grass_medium_02', 'grass_medium_01'][i], dry=True, n=[34, 26, 22][i], spread=[.26, .24, .34][i], scale=[1.5, 1.35, 1.7][i], seed=i, pick=['large|mid|tall', '', 'tall|mid'][i])
    TUFTS['tuft_green_' + c] = dict(slug=['grass_medium_01', 'grass_medium_02', 'grass_bermuda_01'][i], dry=False, n=[36, 26, 130][i], spread=[.28, .26, .3][i], scale=[1.4, 1.3, 2.6][i], seed=10 + i, pick=['large|mid|tall', '', 'medium|tall|small'][i])

class Synth:
    """a tree assembled from real branch pieces: every piece is a cluster of scanned twigs, copied to a new place"""
    def __init__(self, src, K, seed, ay=1.6):
        S = self.S = src; lab, K = clusters(S, K, ay, seed=seed); tl = lab[S.C]; o = np.argsort(tl, kind='stable'); st = np.searchsorted(tl[o], np.arange(K + 1)); self.P = []
        for k in range(K):
            t = S.T[o[st[k]:st[k + 1]]]
            if len(t) < 30: continue
            u, inv = np.unique(t, return_inverse=True); v = S.V[u]; c = v.mean(0); r = np.array([c[0], 0, c[2]]); r = r / (np.linalg.norm(r) + 1e-6); v = v - c; q = np.percentile(np.linalg.norm(v, axis=1), 90); R = np.stack([r, [0, 1, 0], np.cross(r, [0, 1, 0])]) # local x = outwards from the old trunk
            self.P.append((v @ R.T / q, S.U[u], S.N[u] @ R.T, inv.reshape(-1, 3), S.M[o[st[k]:st[k + 1]]], S.C[o[st[k]:st[k + 1]]]))
        self.out = []; self.big = []; self.rng = np.random.default_rng(seed)
    def put(self, pos, outw, up, size):
        """piece with its radius = size, its outward side along outw"""
        r = self.rng; v, u, n, t, m, c = self.P[r.integers(len(self.P))]; x = outw / np.linalg.norm(outw); y = up - x * (up @ x); y /= np.linalg.norm(y); z = np.cross(x, y); F = np.stack([x, y, z]); a = r.uniform(-.5, .5); ca, sa = np.cos(a), np.sin(a); Rx = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]); self.out.append(((v @ Rx.T @ F) * size + pos, u, n @ Rx.T @ F, t, m, c))
    def tube(self, pts, rad, tex, mat, uv=(1.0, 1.0), seg=14, flute=0.0, seed=0):
        pts = np.array(pts, float); n = len(pts); V, U, T = [], [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        for i in range(n):
            d = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]; d /= np.linalg.norm(d); x = np.cross(d, [0, 0, 1.0]); x /= np.linalg.norm(x); z = np.cross(d, x)
            for j in range(seg + 1):
                a = 2 * np.pi * j / seg; r = rad[i] * (1 + flute * (np.sin(a * 5 + seed) * .5 + np.sin(a * 9 + seed * 2 + L[i] * .08) * .5)); V.append(pts[i] + (x * np.cos(a) + z * np.sin(a)) * r); U.append([j / seg * uv[0], -L[i] / uv[1]])
        for i in range(n - 1):
            for j in range(seg): q = i * (seg + 1) + j; T += [[q, q + seg + 1, q + 1], [q + 1, q + seg + 1, q + seg + 2]]
        V, U, T = np.array(V), np.array(U), np.array(T); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
        for k in range(3): np.add.at(N, T[:, k], fn)
        a, b = np.arange(n) * (seg + 1), np.arange(n) * (seg + 1) + seg; s = N[a] + N[b]; N[a] = s; N[b] = s; N /= np.linalg.norm(N, axis=1, keepdims=True); c = pts[np.minimum(np.arange(len(V)) // (seg + 1), n - 1)]
        if ((V - c) * N).sum(1).mean() < 0: T = T[:, [0, 2, 1]]; N = -N
        self.big.append(dict(v=V, n=N, uv=U, t=T, tex=tex, mat=mat))
    def done(self):
        nv = nc = 0; V, U, N, T, M, C = [], [], [], [], [], []
        for v, u, n, t, m, c in self.out: V.append(v); U.append(u); N.append(n); T.append(t + nv); M.append(m); _, c = np.unique(c, return_inverse=True); C.append(c + nc); nv += len(v); nc += c.max() + 1
        self.V, self.U, self.N, self.T, self.M, self.C = map(np.concatenate, (V, U, N, T, M, C)); self.tex = self.S.tex; self.nc = nc; self.cen = np.stack([np.bincount(self.C, self.V[self.T[:, 0], a], nc) / np.maximum(np.bincount(self.C, minlength=nc), 1) for a in range(3)], 1); self.hgt = self.V[:, 1].max(); del self.S, self.P, self.out
        # one mesh per bark texture
        by = {}
        for b in self.big: by.setdefault(b['tex']['alb'], []).append(b)
        self.big = []
        for k, L in by.items(): o = np.cumsum([0] + [len(b['v']) for b in L]); self.big.append(dict(v=np.concatenate([b['v'] for b in L]), n=np.concatenate([b['n'] for b in L]), uv=np.concatenate([b['uv'] for b in L]), t=np.concatenate([b['t'] + o[i] for i, b in enumerate(L)]), tex=L[0]['tex'], mat=L[0]['mat']))
        return self
def ph_tex(slug, k): d = PH + slug + '/textures/'; return dict(alb=d + k + '_diff_1k.jpg', nrm=d + k + '_nor_gl_1k.jpg')
def stonepine(seed):
    r = np.random.default_rng(seed); Y = Synth(Src('pine_tree_01', '_b_'), 260, seed); bark = ph_tex('pine_tree_01', 'pine_tree_01_bark'); H = 7.4 + r.random(); lean = r.uniform(-.09, .09, 2); base = lambda t: np.array([lean[0] * t * H + .25 * np.sin(t * 3 + seed), t * H, lean[1] * t * H + .2 * np.sin(t * 4)]) - np.array([0.0, 0, 0])
    Y.tube([base(t) for t in np.linspace(-.03, .72, 9)], np.linspace(.27, .17, 9), bark, 'bark', (2, 1.6)); fork = base(.72); R = 4.3; top = H + 1.5
    for k in range(11):
        a = 2.4 * k + r.uniform(-.3, .3); q = R * (.35 + .5 * r.random()); e = np.array([fork[0] + np.cos(a) * q, top - .9 - .5 * (q / R) ** 2, fork[2] + np.sin(a) * q]); m = (fork + e) / 2 + np.array([0, -.35, 0]); P = [(1 - t) ** 2 * fork + 2 * t * (1 - t) * m + t * t * e for t in np.linspace(0, 1, 6)]; Y.tube(P, np.linspace(.12, .035, 6), bark, 'bark', (1, 1.2), 7)
    for k in range(250):
        a = r.uniform(0, 6.283); q = np.sqrt(r.random()); s = R * q * (1 + .12 * np.sin(3 * a + seed)); y = top - 1.15 * q ** 2.2 + r.normal(0, .16) - (.55 if r.random() < .25 else 0); o = np.array([np.cos(a) * (.3 + q), .8 - .55 * q, np.sin(a) * (.3 + q)]); Y.put(np.array([fork[0] + np.cos(a) * s, y, fork[2] + np.sin(a) * s]), o, np.array([0, 1.0, 0]), r.uniform(.5, .78))
    return Y.done()
def cypress(seed):
    r = np.random.default_rng(seed); Y = Synth(Src('fir_sapling_medium', '_a_'), 150, seed, 1.2); H = 12.0 + 2.5 * r.random(); W = 1.05 + .3 * r.random(); Y.tube([[.03 * np.sin(t * 5), t * H * .9 - .3, .02 * np.cos(t * 4)] for t in np.linspace(0, 1, 8)], np.linspace(.2, .04, 8), ph_tex('pine_tree_01', 'pine_tree_01_bark'), 'bark', (1, 1.5), 8)
    for k in range(560):
        t = r.random() ** .85; prof = (min(t / .13, 1) ** .6) * (1 - t) ** .62 * 1.12; a = r.uniform(0, 6.283); q = W * prof * np.sqrt(r.uniform(.45, 1.0)) * (1 + .13 * np.sin(4 * a + 9 * t)); o = np.array([np.cos(a) * .42, 1.0, np.sin(a) * .42]); Y.put(np.array([np.cos(a) * q, .35 + t * (H - .7), np.sin(a) * q]), o, np.array([np.cos(a), 0, np.sin(a)]), r.uniform(.34, .52) * (1.05 - .45 * t))
    return Y.done()
def redwood(seed):
    r = np.random.default_rng(seed); Y = Synth(Src('fir_tree_01', '_a_'), 260, seed, 2.0); d = ROOT + '/assets/scenery/tree_redwood_metasequoia_bark_'; bark = dict(alb=d + 'diff_2k.jpg', nrm=d + 'nor_gl_2k.jpg'); H = [58, 50, 44][seed % 3]; R0 = [1.45, 1.1, .85][seed % 3]; y = np.r_[-1.2, -.3, .3, 1, 2, 3.5, 6, 10, 16, 24, 33, 42, H]; y = y[y <= H]; rad = R0 * (.12 + .88 * (1 - np.clip(y / H, 0, 1)) ** .75) * (1 + .75 * np.exp(-np.maximum(y, 0) / 1.6)); Y.tube([[.25 * np.sin(q * .05 + seed), q, .25 * np.cos(q * .06)] for q in y], rad, bark, 'bark', (3, 5.0), 26, .045, seed)
    c0 = H * .36
    for k in range(230):
        t = r.random() ** .9; yy = c0 + t * (H - c0) * .985; a = 2.4 * k + r.uniform(-.4, .4); L = (1 - t) ** .75 * 5.2 * r.uniform(.55, 1.1) + .8; n = 1 + int(L > 2.2) + int(L > 4.2)
        for j in range(n): q = L * (j + .75) / n; Y.put(np.array([np.cos(a) * q, yy - .22 * q, np.sin(a) * q]), np.array([np.cos(a), -.25, np.sin(a)]), np.array([0, 1.0, 0]), r.uniform(1.0, 1.55) * (1 - .3 * t))
        if L > 2: Y.tube([[0, yy + .3, 0], [np.cos(a) * L * .5, yy + .1, np.sin(a) * L * .5], [np.cos(a) * L * .9, yy - .25 * L, np.sin(a) * L * .9]], [.13, .08, .03], bark, 'bark', (1, 2), 5)
    # thin epicormic sprays low on the trunk
    for k in range(16): a = r.uniform(0, 6.283); yy = r.uniform(7, c0); q = R0 * .9 + .7; Y.put(np.array([np.cos(a) * q, yy, np.sin(a) * q]), np.array([np.cos(a), -.3, np.sin(a)]), np.array([0, 1.0, 0]), r.uniform(.6, 1.0))
    return Y.done()

def frond_cards(pic, seed):
    """four fronds from one drawn picture on white: two greens, a yellowing one and a dead one"""
    from scipy.ndimage import gaussian_filter as G; r = np.random.default_rng(seed); a = np.asarray(Image.open(pic).convert('RGB')).astype(np.float32) / 255
    mx, mn = a.max(2), a.min(2); al = np.clip(np.maximum((.93 - mn) / .16, (mx - mn - .05) / .10), 0, 1); al[al < .15] = 0; lb, n = nd.label(al > .3); big = 1 + np.argmax(nd.sum(al > .3, lb, range(1, n + 1))); keep = nd.binary_dilation(lb == big, iterations=2); al *= keep
    ys, xs = np.where(al > .5); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max(); a, al = a[y0:y1 + 1, x0:x1 + 1], al[y0:y1 + 1, x0:x1 + 1]
    c = (a - (1 - al[..., None])) / np.maximum(al[..., None], .2); c = np.clip(c, 0, 1); w = G((al > .85).astype(np.float32), 5)[..., None]; fill = np.stack([G(c[..., i] * (al > .85), 5) for i in range(3)], -1) / (w + 1e-4); mean = c[al > .85].mean(0); c = np.where(al[..., None] > .85, c, np.where(w > .01, fill, mean))
    # the drawn leaf has wide gaps: two more copies slide in between its leaflets, narrower ones towards the stalk, as on a date palm
    h0, w0 = al.shape; ax = int(np.argmax(al[:, int(w0 * .06):int(w0 * .16)].sum(1))); src = np.dstack([c, al]); out = np.zeros_like(src)
    for dx, sy, sh in ((.028, .80, .72), (.014, .90, .86), (0, 1.0, 1.0)):
        yy = (np.arange(h0) - ax) / sy + ax; xx = np.arange(w0) - dx * w0; q = np.stack([nd.map_coordinates(src[..., i], np.meshgrid(yy, xx, indexing='ij'), order=1, cval=0) for i in range(4)], -1); q[..., :3] *= sh; k = q[..., 3:]; k = np.where(k > .02, k, 0); out[..., :3] = out[..., :3] * (1 - k) + q[..., :3] * k + 0 * k; out[..., 3:] = np.maximum(out[..., 3:], k)
    al = out[..., 3]; m9 = al > .85; w = G(m9.astype(np.float32), 5)[..., None]; fill = np.stack([G(out[..., i] * m9, 5) for i in range(3)], -1) / (w + 1e-4); c = np.where(m9[..., None], out[..., :3], np.where(w > .01, fill, mean)); c, al = c[:, int(w0 * .10):], al[:, int(w0 * .10):]
    A = np.zeros((1024, 1024, 4), np.float32); Nm = np.full((1024, 1024, 3), .5, np.float32); Nm[..., 2] = 1; lum = lambda q: q @ np.array([.3, .59, .11], np.float32)
    for v in range(4):
        q, m = c.copy(), al.copy()
        if v % 2: q, m = q[::-1], m[::-1]
        im = np.asarray(Image.fromarray((np.dstack([q, m]) * 255).astype(np.uint8), 'RGBA').resize((1016, 248), Image.LANCZOS)).astype(np.float32) / 255; q, m = im[..., :3].copy(), im[..., 3]; l = lum(q)[..., None]; g = l / l[m > .5].mean()
        tgt = np.array([[.27, .34, .16], [.31, .37, .19], [.42, .42, .20], [.47, .38, .24]][v]); q = q / q[m > .5].mean(0) * tgt * .45 + tgt * g * .55 if v < 3 else tgt * g ** .8
        if v == 3: m = m * (1 - .8 * (nd.zoom(r.random((6, 128)), (248 / 6, 1016 / 128), order=1)[:248, :1016] > .74))
        q = np.clip(q, 0, 1); h = G(l[..., 0] * m, 1.2); gy, gx = np.gradient(h); A[v * 256 + 4:v * 256 + 252, 4:1020] = np.dstack([q, m]); Nm[v * 256 + 4:v * 256 + 252, 4:1020] = np.dstack([.5 - gx * 3.0, .5 + gy * 3.0, np.ones_like(gx)]).clip(0, 1)
        A[v * 256:v * 256 + 4, :, :3] = tgt; A[v * 256 + 252:v * 256 + 256, :, :3] = tgt
    return A, Nm

def palm(name, seed, H, nf=34, L=3.3, droop=1.0, skirt=10):
    """feather palm: leaflets modelled one by one, photographed as four fronds, then hung round the crown on folded, arching strips"""
    r = np.random.default_rng(seed); V, U, N_, T = [], [], [], []; nv = 0; ramp = np.zeros((1, 64, 64, 4), np.uint8); ramp[..., 3] = 255
    for k in range(64): g = np.array([[74, 96, 40], [96, 116, 50], [58, 82, 36], [150, 128, 74]], float); w = k / 63; c = g[2] * (1 - w) + g[1] * w; ramp[0, :, k, :3] = c if k < 54 else g[3]
    A = np.zeros((1024, 1024, 4), np.float32); Nm = np.full((1024, 1024, 3), .5, np.float32); Nm[..., 2] = 1; W = .62
    for v in range(4):
        V, U, N_, T = [], [], [], []; nv = 0; dead = v == 3; m = 74
        for s in (-1, 1):
            for i in range(m):
                t = .14 + .86 * i / m; l = (.16 + .46 * np.sin(np.pi * min(t * .9 + .08, 1)) ** .7) * r.uniform(.85, 1.08) * (1 if t < .97 else .5); a = np.radians(62 - 38 * t + r.normal(0, 5 if not dead else 14)); d = np.array([np.cos(a), s * np.sin(a), 0]); o = np.array([t * L, 0, 0]); p = np.array([-d[1], d[0], 0]); w = .021 * r.uniform(.8, 1.2); b = r.uniform(-.12, .12) * (3 if dead else 1); sh = r.uniform(.1, .8) if not dead else .95; tilt = r.uniform(-.6, .6)
                pts = [o + d * l * L / 3.3 * q + np.array([.10 * b * q * q, -.0 * q, r.uniform(-.002, .002) - .05 * q * q]) for q in (0, .35, .75, 1)]; ws = (.5, 1, .8, .04)
                for j, (q, ww) in enumerate(zip(pts, ws)):
                    for e in (-1, 1): V.append(q + p * w * ww * e); U.append([np.clip(sh + .04 * e + (.12 if j == 3 else 0), 0, .99), .5]); n = np.array([p[0] * tilt * .5, p[1] * tilt * .5, 1]); N_.append(n / np.linalg.norm(n))
                for j in range(3): q = nv + j * 2; T += [[q, q + 2, q + 1], [q + 1, q + 2, q + 3]]
                nv += 8
        for j in range(20): # rachis
            t0, t1 = j / 20 * L, (j + 1) / 20 * L; w0 = .030 * (1 - j / 20) + .004; q = nv; V += [[t0, -w0, .02], [t0, w0, .02], [t1, w0, .02], [t1, -w0, .02]]; U += [[.7, .5]] * 4; N_ += [[0, 0, 1.0]] * 4; T += [[q, q + 1, q + 2], [q, q + 2, q + 3]]; nv += 4
        c, n = shot(np.array(V), np.array(U), np.array(N_), np.array(T, np.int64), np.zeros(len(T), np.int64), ramp, np.eye(3), (-.02, L * 1.02, -W, W), (1016, 248)); A[v * 256 + 4:v * 256 + 252, 4:1020] = c; Nm[v * 256 + 4:v * 256 + 252, 4:1020] = n
    pic = os.environ.get('PIC', '/home/user/img/out/') + 'l_frond.png'
    if os.path.exists(pic): A, Nm = frond_cards(pic, seed)
    save(A, Nm, name); VV, NN, UU, CC, TT = [], [], [], [], []; nv = 0; lean = r.uniform(-.06, .06, 2); base = lambda t: np.array([lean[0] * t * t * H + .12 * np.sin(t * 4 + seed), t * H, lean[1] * t * t * H]); top = base(1.0)
    for k in range(nf + skirt):
        dead = k >= nf; e0 = 1.35 - 1.75 * (k / nf) ** .9 if not dead else r.uniform(-1.25, -.8); az = k * 2.39996 + r.uniform(-.15, .15); S = 8; q = top + np.array([0, .15 - .25 * (k / (nf + skirt)), 0]); an = e0; LL = L * r.uniform(.88, 1.08) * (.82 if dead else 1) * (.75 + .25 * min(k / 6, 1)); card = 3 if dead else (2 if r.random() < .10 + .25 * (k / nf) ** 3 else r.integers(2)); h = np.array([np.cos(az), 0, np.sin(az)]); sd = np.array([-h[2], 0, h[0]]); fold = .55 if not dead else .2; tw = r.uniform(-.35, .35); hs = r.random()
        for j in range(S + 1):
            t = j / S; d = h * np.cos(an) + np.array([0, np.sin(an), 0]); up = -h * np.sin(an) + np.array([0, np.cos(an), 0]); s2 = sd * np.cos(tw * t) + up * np.sin(tw * t); u2 = np.cross(d, s2); u2 = u2 if u2 @ up > 0 else -u2; ww = W * LL / L
            for e, vv in ((-1, 0), (0, .5), (1, 1)): VV.append(q + s2 * e * ww * np.cos(fold) + u2 * abs(e) * ww * np.sin(fold) * (.9 - 1.3 * t)); n = u2 * .8 + np.array([0, .3, 0]) - s2 * e * .45; NN.append(n / np.linalg.norm(n)); UU.append([(4 + 1016 * t) / 1024, (card * 256 + 4 + 248 * vv) / 1024]); CC.append([np.clip(.45 + .6 * t - (.25 if dead else 0), 0, 1), np.clip(.55 + .45 * t, 0, 1), hs, 1])
            if j < S:
                for e in (0, 1): a = nv + j * 3 + e; TT += [[a, a + 3, a + 1], [a + 1, a + 3, a + 4]]
            q = q + d * LL / S; an -= (.16 + .10 * t) * droop * (1.2 if not dead else .3) * (1 + .3 * (k / nf))
        nv += (S + 1) * 3
    VV, NN, UU, CC, TT = map(np.array, (VV, NN, UU, CC, TT)); R = Raw(name); R.surf(VV, NN, UU, CC, TT, 'leaf')
    # trunk: ringed bark, swollen foot, a shock of old leaf bases under the crown
    class Q: pass
    Y = Synth.__new__(Synth); Y.big = []; tx = dict(alb='/home/user/dl/tex/palm_bark_alb.jpg', nrm='/home/user/dl/tex/palm_bark_nrm.jpg'); ts = np.linspace(-.02, 1.0, 26); rad = .19 + .10 * np.exp(-np.maximum(ts, 0) * H / .5) + .05 * np.exp(-((ts - .95) / .05) ** 2) + .006 * np.sin(ts * 60); Y.tube([base(t) for t in ts], rad, tx, 'bark', (2, 1.3), 12); b = Y.big[0]; Image.open(tx['alb']).convert('RGB').resize((1024, 1024)).save(TEX + name + '_w0_a.jpg', quality=90); Image.open(tx['nrm']).convert('RGB').resize((1024, 1024)).save(TEX + name + '_w0_n.jpg', quality=90)
    c = np.stack([np.where(b['v'][:, 1] > H * .93, .5, .95), np.clip(b['v'][:, 1] / H, 0, 1) * .3, np.zeros(len(b['v'])), np.ones(len(b['v']))], 1); R.surf(b['v'], b['n'], b['uv'], c, b['t'], name + '_w0')
    hgt = float(VV[:, 1].max()); rd = float(np.percentile(np.hypot(VV[:, 0], VV[:, 2]), 99.5)); cd = (A * 255).astype(np.uint8); bk = np.dstack([np.asarray(Image.open(tx['alb']).convert('RGB').resize((1024, 1024))), np.full((1024, 1024), 255, np.uint8)])
    impostor([(VV, UU, NN, TT[:, [0, 1, 2]].astype(np.int64), np.zeros(len(TT), np.int64), cd[None]), (b['v'], b['uv'], b['n'], b['t'].astype(np.int64), np.zeros(len(b['t']), np.int64), bk[None])], rd, hgt, (256, 512), name); R.close(hgt=hgt, rad=rd, views=8); print(name, 'h %.1f r %.1f' % (hgt, rd), len(TT), flush=True)
PALMS = {'palm_a': dict(seed=1, H=9.0, nf=52, skirt=16, droop=.62), 'palm_b': dict(seed=2, H=12.5, nf=48, L=3.0, skirt=24, droop=.72), 'palm_c': dict(seed=3, H=6.2, nf=56, L=3.8, skirt=8, droop=.55)}
B = lambda **k: k
LIST = {
 'fir_a': B(slug='fir_tree_01', node='_a_', K=330, imp=(256, 512), ay=2.2), 'fir_b': B(slug='fir_tree_01', node='_b_', K=280, imp=(256, 512), ay=2.2),
 'pine_a': B(slug='pine_tree_01', node='_a_', K=330, imp=(256, 512), ay=1.8), 'pine_b': B(slug='pine_tree_01', node='_b_', K=280, imp=(256, 512), ay=1.8),
 'firlet_a': B(slug='fir_sapling_medium', node='_a_', K=170, size=(2048, 1024), imp=(192, 256), ay=2.0, trunk=300), 'firlet_b': B(slug='fir_sapling_medium', node='_b_', K=150, size=(2048, 1024), imp=(192, 256), ay=2.0, trunk=300),
 'oak_a': B(slug='island_tree_01', K=230, imp=(256, 256), ay=1.2, trunk=700), 'oak_b': B(slug='island_tree_02', K=220, imp=(256, 192), ay=1.2, trunk=700), 'oak_c': B(slug='island_tree_03', K=200, size=(2048, 1024), imp=(192, 192), ay=1.2, trunk=500),
 'jacaranda': B(slug='jacaranda_tree', K=420, imp=(384, 320), ay=1.2, trunk=2200), 'juniper': B(slug='tree_small_02', K=200, size=(2048, 1024), imp=(192, 192), ay=1.0, trunk=600),
 'burch_a': B(slug='searsia_burchellii', node='large', K=170, size=(2048, 1024), imp=(192, 128), ay=1.0, wood_min=9), 'burch_b': B(slug='searsia_burchellii', node='medium', K=130, size=(2048, 1024), imp=(128, 128), ay=1.0, wood_min=9), 'burch_c': B(slug='searsia_burchellii', node='small', K=80, size=(1024, 1024), imp=(128, 128), ay=1.0, wood_min=9),
 'lucida_a': B(slug='searsia_lucida', node='_a_', K=110, size=(1024, 1024), imp=(128, 128), ay=1.0, wood_min=9), 'lucida_b': B(slug='searsia_lucida', node='_b_', K=90, size=(1024, 1024), imp=(128, 128), ay=1.0, wood_min=9),
 'didelta': B(slug='didelta_spinosa', node='medium', K=90, size=(1024, 1024), imp=(128, 128), ay=1.0, wood_min=9),
 'rooibos': B(slug='wild_rooibos_bush', node='_a', K=60, size=(1024, 1024), imp=(128, 128), ay=1.0, wood_min=9), 'fern_a': B(slug='fern_02', node='_b', K=30, size=(1024, 1024), imp=(128, 64), ay=1.0, wood_min=9),
 'fern_b': B(slug='fern_02', node='_c', K=28, size=(1024, 1024), imp=(128, 64), ay=1.0, wood_min=9),
}
for i, n in enumerate('abcd'): LIST[f'shrub2_{n}'] = B(slug='shrub_02', node='_' + n, K=60, size=(1024, 1024), imp=(128, 128), ay=1.0, wood_min=9)
for i, n in enumerate('ab'):
    LIST['stonepine_' + n] = B(make=lambda i=i: stonepine(i + 1), K=230, imp=(256, 256), ay=1.4, trunk=1500, bend=.7); LIST['cypress_' + n] = B(make=lambda i=i: cypress(i + 1), K=210, size=(2048, 1024), imp=(96, 384), ay=.7, trunk=300, bend=.8)
for i, n in enumerate('abc'): LIST['redwood_' + n] = B(make=lambda i=i: redwood(i), K=330, imp=(192, 768), ay=1.8, trunk=2600, bend=.65)
if __name__ == '__main__':
    for n in sys.argv[1:]:
        if n in PALMS: palm(n, **PALMS[n])
        elif n in TUFTS: tuft(n, **TUFTS[n])
        else: simple(n, **LIST[n])
