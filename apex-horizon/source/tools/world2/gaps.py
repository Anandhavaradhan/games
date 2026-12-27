"""gaps.py t02 : looks along the seams between neighbouring pieces of land for places where the two sides do not meet; prints where, worst first"""
from lib import *
from scipy.spatial import cKDTree
import importlib
def seams(tid, tol=3.2):
    V = []
    for layer in ('near', 'mid'):
        J = json.load(open(f'{OUT}/{tid}_{layer}.json')); M = np.memmap(f'{OUT}/{tid}_{layer}.bin', np.uint8, 'r')
        for e in J:
            p = np.frombuffer(M[e['off']:e['off'] + e['nv'] * 12], '<f4').reshape(-1, 3) + np.array(e['o'], 'f4'); t = np.frombuffer(M[e['off'] + e['nv'] * 28:e['off'] + e['nv'] * 28 + e['nt'] * 12], '<i4').reshape(-1, 3)
            E = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); k = E[:, 0].astype(np.int64) * e['nv'] + E[:, 1]; u, c = np.unique(k, return_counts=True); u = u[c == 1]; v = np.unique(np.concatenate([u // e['nv'], u % e['nv']])); V.append((p[v], cKDTree(p), p.min(0), p.max(0), layer))
    lo = np.array([v[2] for v in V]); hi = np.array([v[3] for v in V]); G, D = [], []
    for i, (b, T, a0, a1, l) in enumerate(V):
        if not len(b): continue
        N = np.where(((lo[:, [0, 2]] < a1[[0, 2]] + 4) & (hi[:, [0, 2]] > a0[[0, 2]] - 4)).all(1))[0]; m = np.full(len(b), 99.0); inside = np.zeros(len(b), bool)
        for j in N:
            if j == i: continue
            near = ((b[:, [0, 2]] > lo[j][[0, 2]] - 3) & (b[:, [0, 2]] < hi[j][[0, 2]] + 3)).all(1); inside |= near
            if near.any(): m[near] = np.minimum(m[near], V[j][1].query(b[near], distance_upper_bound=60)[0])
        q = inside & (m > tol); G.append(b[q]); D.append(np.minimum(m[q], 60))
    return np.concatenate(G), np.concatenate(D)
if __name__ == '__main__':
    MOD = importlib.import_module('scatter').MOD
    for tid in sys.argv[1:]:
        m, c = MOD[tid]; B = getattr(importlib.import_module(m), c)(tid); P, d = seams(tid); r, i, lat, ry = B.C.near(P[:, 0].astype(float), P[:, 2].astype(float)); X = {}
        for p, g, a, b in zip(P, d, r, i): X.setdefault((int(b) // 12, int(p[0] // 25), int(p[2] // 25)), []).append((g, a, b, *p))
        L = sorted(X.values(), key=lambda v: -max(q[0] for q in v)); print(tid, 'open seam points', sum(map(len, L)), 'places', len(L))
        for v in L[:12]: v = np.array(v); print('  at', int(np.median(v[:, 2])), 'dist', round(float(np.median(v[:, 1]))), 'n', len(v), 'gap', round(float(v[:, 0].max()), 1), 'pos', np.round(np.median(v[:, 3:], 0)).tolist())
