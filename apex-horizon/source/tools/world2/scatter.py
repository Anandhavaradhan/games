"""Places plants and boulders on the meshed land: python scatter.py t02. Reads the raw layers of build.py, writes data/world/<id>_flora.bin/json.
Points fall on the triangles themselves, so everything sits exactly on the ground it grows from."""
from lib import *
import zlib, importlib
from build_map import MOD
def tris(tid, layer):
    J = json.load(open(f'{OUT}/{tid}_{layer}.json')); B = np.memmap(f'{OUT}/{tid}_{layer}.bin', np.uint8, 'r'); P, N, A, W = [], [], [], []
    for e in J:
        o, nv, nt = e['off'], e['nv'], e['nt']; p = np.frombuffer(B[o:o + nv * 12], '<f4').reshape(-1, 3) + np.array(e['o'], 'f4'); n = np.frombuffer(B[o + nv * 12:o + nv * 24], '<f4').reshape(-1, 3); c = np.frombuffer(B[o + nv * 24:o + nv * 28], np.uint8).reshape(-1, 4); t = np.frombuffer(B[o + nv * 28:o + nv * 28 + nt * 12], '<i4').reshape(-1, 3)
        P.append(p[t]); N.append(n[t].mean(1)); A.append(c[t].mean(1) / 255.0)
    P = np.concatenate(P); N = np.concatenate(N); A = np.concatenate(A); ar = 0.5 * np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); return P, N, A, ar
class Scatter:
    def __init__(self, tid):
        self.id = tid; m, c = MOD[tid]; self.B = getattr(importlib.import_module(m), c)(tid); self.C = self.B.C; self.L = {k: tris(tid, k) for k in ('near', 'mid', 'outer')}; self.items = {}; self.K = {k: (lambda c: (c, self.C.near(c[:, 0].astype(float), c[:, 2].astype(float))))(v[0].mean(1)) for k, v in self.L.items()}; self.rng = np.random.default_rng(int(tid[1:]) * 7 + 1); self.houses = self.B.village() if hasattr(self.B, 'village') else []; self.HT = cKDTree(np.array([[h[1], h[3]] for h in self.houses])) if self.houses else None
    def verge(self, names, per_m, span, size, dry=(0, .3), stretch=0.0, chunk=32.0, where=None, sink=0.0, side=None):
        """plants on the strip between kerb and barrier; span = how far across it (0 tarmac edge, 1 barrier)"""
        r = self.rng; C = self.C; n = r.poisson(per_m * C.n * C.step * 2); i = r.uniform(0, C.n, n); sd = r.choice([-1.0, 1.0], n) if side is None else np.full(n, side); j = (i * C.k).astype(int) % len(C.fx); bad = self.B.tunnel_mask(i) | self.B.bridge_mask(i)
        if where is not None: bad |= r.random(n) > where(i, sd)
        u = r.uniform(*span, n) ** .7; L = C.hw + 1.05 + u * (self.B.shoulder - 1.05); x = C.fx[j] + C.fr[j, 0] * L * sd; z = C.fz[j] + C.fr[j, 1] * L * sd; Q = np.stack([x, C.fy[j] - .02, z, np.zeros(n), np.ones(n), np.zeros(n)], 1)[~bad]; self.put(names, Q, size, dry, 0, sink, chunk, stretch=stretch); print('verge', names, len(Q))
    def put(self, names, Q, size, dry, tilt, sink, chunk, group=None, stretch=0.0):
        r = self.rng; n = len(Q); nm = [a if isinstance(a, str) else a[0] for a in names]; w = np.array([1.0 if isinstance(a, str) else a[1] for a in names]); pick = r.choice(len(nm), n, p=w / w.sum()); s = r.uniform(*size, n) if stretch == 0 else size[0] + (size[1] - size[0]) * r.random(n) ** (1 + stretch); yaw = r.uniform(0, 2 * np.pi, n)
        up = np.array([0, 1, 0]) * (1 - tilt) + Q[:, 3:] * tilt; up /= np.linalg.norm(up, axis=1, keepdims=True); f = np.stack([np.sin(yaw), np.zeros(n), np.cos(yaw)], 1); X = np.cross(up, f); X /= np.linalg.norm(X, axis=1, keepdims=True); Z = np.cross(X, up); p = Q[:, :3] - up * (sink * s)[:, None]
        M = np.zeros((n, 16), np.float32)
        for k, a in enumerate((X, up, Z)): M[:, k] = a[:, 0] * s; M[:, 4 + k] = a[:, 1] * s; M[:, 8 + k] = a[:, 2] * s
        M[:, 3], M[:, 7], M[:, 11] = p.T; M[:, 12] = r.random(n); M[:, 13] = r.uniform(*dry, n); M[:, 14] = r.random(n) ** 2; M[:, 15] = s
        for k, a in enumerate(nm): self.items.setdefault((group or a, a, chunk), []).append(M[pick == k])
    def throw(self, names, density, layers=('near', 'mid'), size=(.8, 1.2), dry=(0, .3), tilt=0.0, sink=0.0, chunk=64.0, mind=0.0, group=None, dmax=1e9, stretch=0.0, off=1.0, lie=0.0):
        """density(x, z, y, n, a, d, i, lat) -> plants per square metre; names picked at random (or [(name, weight)])"""
        r = self.rng; Q = []
        for l in layers:
            P, N_, A, ar = self.L[l]; c, (d, i, lat, ry) = self.K[l]; m = np.where(d < dmax)[0]; q = np.zeros(len(P)); q[m] = np.maximum(density(c[m, 0].astype(float), c[m, 2].astype(float), c[m, 1], N_[m], A[m], d[m], i[m], lat[m], ry[m]) * ar[m], 0); k = r.poisson(q); t = np.repeat(np.arange(len(k)), k)
            if len(t) == 0: continue
            u, v = r.random(len(t)), r.random(len(t)); s = u + v > 1; u[s], v[s] = 1 - u[s], 1 - v[s]; T = P[t]; p = T[:, 0] + (T[:, 1] - T[:, 0]) * u[:, None] + (T[:, 2] - T[:, 0]) * v[:, None]; Q.append(np.concatenate([p, N_[t]], 1))
        if not Q: print(names, 0); return
        Q = np.concatenate(Q); x, z = Q[:, 0].astype(float), Q[:, 2].astype(float); d, i, lat, ry = self.C.near(x, z); ok = d > self.B.edge + off; ok &= (self.HT.query(np.stack([x, z], 1))[0] > 8.6) if self.HT is not None else True; Q = Q[ok]
        if mind > 0 and len(Q):
            # thin out neighbours closer than mind (greedy on a random order)
            T = cKDTree(Q[:, [0, 2]]); pr = T.query_pairs(mind, output_type='ndarray'); kill = np.zeros(len(Q), bool); kill[np.maximum(pr[:, 0], pr[:, 1])] = True; Q = Q[~kill]
        if lie > 0 and len(Q): a, b = self.B.slope_at(Q[:, 0].astype(np.float32), Q[:, 2].astype(np.float32), lie); Q[:, 3:] = np.stack([-a, np.ones(len(Q)), -b], 1) / np.sqrt(1 + a * a + b * b)[:, None]; Q = Q[Q[:, 4] > .72]  # long things rest on the slope as a whole
        self.put(names, Q, size, dry, tilt, sink, chunk, group, stretch); n = len(Q)
        print(f'{names} {n}', flush=True)
    def save(self):
        idx = []; off = 0; d = f'{ROOT}/data/world/{self.id}_flora'
        with open(d + '.bin', 'wb') as f:
            for (g, a, ch), L in self.items.items():
                M = np.concatenate(L)
                if len(M) == 0: continue
                kx = np.floor(M[:, 3] / ch).astype(int); kz = np.floor(M[:, 11] / ch).astype(int); key = kx * 100003 + kz; o = np.argsort(key, kind='stable'); M = M[o]; u, st = np.unique(key[o], return_index=True); st = np.append(st, len(M))
                for j in range(len(u)):
                    q = M[st[j]:st[j + 1]].copy(); c = np.array([q[:, 3].mean(), q[:, 7].mean(), q[:, 11].mean()]).round(1); q[:, 3] -= c[0]; q[:, 7] -= c[1]; q[:, 11] -= c[2]; q[:, [3, 7, 11]] = np.round(q[:, [3, 7, 11]] * 64) / 64; q[:, [0, 1, 2, 4, 5, 6, 8, 9, 10]] = np.round(q[:, [0, 1, 2, 4, 5, 6, 8, 9, 10]] * 256) / 256; q[:, 12:] = np.round(q[:, 12:] * 32) / 32
                    # floats stored byte-plane by byte-plane would shrink more, but this unpacks straight into a MultiMesh
                    b = zlib.compress(q.astype('<f4').tobytes(), 9); f.write(b); idx.append([g, a, len(q), off, len(b)] + [float(v) for v in c]); off += len(b)
        json.dump(idx, open(d + '.json', 'w')); print(self.id, len(idx), 'chunks', sum(e[2] for e in idx), 'plants', round(off / 1e6, 1), 'MB', flush=True)
if __name__ == '__main__': S = Scatter(sys.argv[1]); S.B.flora(S); S.save()
