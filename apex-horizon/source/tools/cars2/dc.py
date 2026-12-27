"""Dual contouring: meshes a distance field with its creases in place, so cut openings, lips and panel folds come out as clean lines instead of steps."""
import numpy as np
from numba import njit
F = np.float32
def crossings(V, ax, func, grad):
    """where the surface crosses the edges of the grid: axis, cell index of the edge's start, point, normal, sign"""
    out = []
    for a in range(3):
        s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[a] = slice(0, -1); s1[a] = slice(1, None); A, B = V[tuple(s0)], V[tuple(s1)]; i = np.argwhere((A < 0) != (B < 0)); va = A[tuple(i.T)]; vb = B[tuple(i.T)]
        P0 = np.stack([ax[k][i[:, k]] for k in range(3)], 1).astype(np.float64); h = ax[a][1] - ax[a][0]; lo = np.zeros(len(i)); hi = np.ones(len(i)); fl, fh = va.astype(np.float64), vb.astype(np.float64); t = fl / (fl - fh)
        for _ in range(5): # false position with halving: the field is bent close to a crease
            q = P0.copy(); q[:, a] += t * h; f = func(q).astype(np.float64); m = (f < 0) == (va < 0); lo = np.where(m, t, lo); fl = np.where(m, f, fl); hi = np.where(m, hi, t); fh = np.where(m, fh, f); t = np.clip(lo + (hi - lo) * fl / np.where(np.abs(fl - fh) < 1e-12, 1e-12, fl - fh), lo + .02 * (hi - lo), hi - .02 * (hi - lo))
        q = P0.copy(); q[:, a] += t * h; g = grad(q); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-12; out.append((np.full(len(i), a), i, q, g, va < 0))
    return [np.concatenate([o[k] for o in out]) for k in range(5)]
@njit(cache=True)
def gather(a, i, q, n, dim, cid):
    """sums per cell: the crossings on its twelve edges"""
    m = cid.max() + 1; C = np.zeros((m, 16)); ny, nz = dim[1], dim[2]
    for e in range(len(a)):
        b, c = (a[e] + 1) % 3, (a[e] + 2) % 3
        for u in range(2):
            for v in range(2):
                k = i[e].copy(); k[b] -= u; k[c] -= v
                if k[b] < 0 or k[c] < 0 or k[b] >= dim[b] or k[c] >= dim[c]: continue
                j = cid[k[0], k[1], k[2]]; r = C[j]; x, y, z = n[e]; d = x * q[e, 0] + y * q[e, 1] + z * q[e, 2]
                r[0] += x * x; r[1] += x * y; r[2] += x * z; r[3] += y * y; r[4] += y * z; r[5] += z * z; r[6] += x * d; r[7] += y * d; r[8] += z * d; r[9] += q[e, 0]; r[10] += q[e, 1]; r[11] += q[e, 2]; r[12] += 1
    return C
@njit(cache=True)
def quads(a, i, neg, dim, cid):
    T = np.empty((2 * len(a), 3), np.int64); m = 0
    for e in range(len(a)):
        b, c = (a[e] + 1) % 3, (a[e] + 2) % 3; k = i[e]
        if k[b] < 1 or k[c] < 1 or k[b] >= dim[b] or k[c] >= dim[c]: continue
        w = np.zeros(4, np.int64); s = 0
        for (u, v) in ((0, 0), (1, 0), (1, 1), (0, 1)): p = k.copy(); p[b] -= u; p[c] -= v; w[s] = cid[p[0], p[1], p[2]]; s += 1
        if not neg[e]: w = w[::-1].copy()
        T[m] = [w[0], w[1], w[2]]; T[m + 1] = [w[0], w[2], w[3]]; m += 2
    return T[:m]
def contour(V, ax, func, grad, keep=.08):
    a, i, q, n, neg = crossings(V, ax, func, grad); dim = np.array([s - 1 for s in V.shape]); cid = np.full(tuple(dim), -1, np.int64)
    for u in range(2):
        for v in range(2):
            k = i.copy(); b, c = (a + 1) % 3, (a + 2) % 3; r = np.arange(len(a)); k[r, b] -= u; k[r, c] -= v; ok = ((k >= 0) & (k < dim)).all(1); cid[tuple(k[ok].T)] = 0
    on = np.argwhere(cid == 0); cid[tuple(on.T)] = np.arange(len(on)); C = gather(a, i, q, n, dim, cid); w = np.maximum(C[:, 12], 1)[:, None]; m = C[:, 9:12] / w
    A = np.stack([C[:, [0, 1, 2]], C[:, [1, 3, 4]], C[:, [2, 4, 5]]], 1); b = C[:, 6:9] - np.einsum('nij,nj->ni', A, m); A = A + np.eye(3) * keep * .5; d = np.linalg.solve(A, b[..., None])[..., 0]; h = ax[0][1] - ax[0][0]; P = m + d
    lo = np.stack([ax[k][on[:, k]] for k in range(3)], 1); P = np.clip(P, lo - .05 * h, lo + 1.05 * h); T = quads(a, i, neg, dim, cid)
    return P, T, on
@njit(cache=True)
def corner_normals(P, T, fn, start, faces, cosa):
    """normal of every corner: the faces round the vertex that lie within the crease angle of this one"""
    N = np.zeros((len(T), 3, 3))
    for t in range(len(T)):
        for k in range(3):
            v = T[t, k]; s = np.zeros(3)
            for j in range(start[v], start[v + 1]):
                g = faces[j]; d = fn[g, 0] * fn[t, 0] + fn[g, 1] * fn[t, 1] + fn[g, 2] * fn[t, 2]
                if d > cosa * np.sqrt((fn[g] ** 2).sum() * (fn[t] ** 2).sum()): s += fn[g]
            N[t, k] = s / (np.sqrt((s ** 2).sum()) + 1e-20)
    return N
def split(P, T, grad, angle=15.0):
    """separate vertices along creases -> positions, normals, triangles"""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ok = np.linalg.norm(fn, axis=1) > 1e-12; T, fn = T[ok], fn[ok]; g = grad(P[T].mean(1)); g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-12; s = np.sign((fn * g).sum(1)); 
    if s.mean() < 0: T = T[:, [0, 2, 1]]; fn = -fn
    ar = np.linalg.norm(fn, axis=1, keepdims=True); u = fn / ar; g = np.where((u * g).sum(1, keepdims=True) > .8, g, u) * ar
    o = np.argsort(T.ravel(), kind='stable'); start = np.searchsorted(T.ravel()[o], np.arange(len(P) + 1)); N = corner_normals(P, T, g, start, o // 3, np.cos(np.radians(angle))); v = T.ravel(); n = N.reshape(-1, 3); vg = grad(P); vg /= np.linalg.norm(vg, axis=1, keepdims=True) + 1e-12; sm = (vg[v] * n).sum(1) > .9975; n = np.where(sm[:, None], vg[v], n)
    key = np.concatenate([v[:, None], np.round(n * 24).astype(np.int64)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return P[v[first]], n[first], inv.ravel().reshape(-1, 3)
