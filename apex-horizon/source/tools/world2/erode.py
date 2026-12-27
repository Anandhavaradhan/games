"""Mountains by erosion: rivers cut where water gathers (stream-power law, solved implicitly down the drainage tree)."""
import numpy as np
from numba import njit
@njit(cache=True)
def _flow(h, fix, nx, nz, cell, seed):
    np.random.seed(seed); n = nx * nz; rec = np.empty(n, np.int32); dist = np.empty(n, np.float32)
    for j in range(nz):
        for i in range(nx):
            k = j * nx + i; rec[k] = k; dist[k] = cell; best = 0.0
            if fix[k]: continue
            for dj in range(-1, 2):
                for di in range(-1, 2):
                    if di == 0 and dj == 0: continue
                    a, b = i + di, j + dj
                    if a < 0 or b < 0 or a >= nx or b >= nz: continue
                    d = cell * (1.41421356 if di != 0 and dj != 0 else 1.0); s = (h[k] - h[b * nx + a]) / d * (1.0 + .55 * np.random.random())
                    if s > best: best = s; rec[k] = b * nx + a; dist[k] = d
    return rec, dist
@njit(cache=True)
def _stack(rec):
    n = rec.size; nd = np.zeros(n + 1, np.int32)
    for k in range(n):
        if rec[k] != k: nd[rec[k] + 1] += 1
    for k in range(n): nd[k + 1] += nd[k]
    c = nd[:-1].copy(); don = np.empty(max(nd[n], 1), np.int32)
    for k in range(n):
        if rec[k] != k: don[c[rec[k]]] = k; c[rec[k]] += 1
    st = np.empty(n, np.int32); q = 0; tmp = np.empty(n, np.int32)
    for r in range(n):
        if rec[r] != r: continue
        t = 0; tmp[0] = r; t = 1
        while t > 0:
            t -= 1; k = tmp[t]; st[q] = k; q += 1
            for m in range(nd[k], nd[k + 1]): tmp[t] = don[m]; t += 1
    return st
@njit(cache=True)
def _fill(h, fix, nx, nz, m):
    """raises pits a little at a time so water finds a way out"""
    for _ in range(m):
        ch = False
        for it in range(2):
            rng = range(1, nz - 1) if it == 0 else range(nz - 2, 0, -1)
            for j in rng:
                for i in range(1, nx - 1):
                    k = j * nx + i
                    if fix[k]: continue
                    lo = 1e9
                    for dj in range(-1, 2):
                        for di in range(-1, 2):
                            if di or dj: lo = min(lo, h[(j + dj) * nx + i + di])
                    if h[k] <= lo: h[k] = lo + .02; ch = True
        if not ch: break
@njit(cache=True)
def _step(h, U, K, fix, nx, nz, cell, dt, m, smax, seed):
    rec, dist = _flow(h, fix, nx, nz, cell, seed); st = _stack(rec); n = h.size; A = np.full(n, cell * cell, np.float64)
    for q in range(n - 1, -1, -1):
        k = st[q]
        if rec[k] != k: A[rec[k]] += A[k]
    for q in range(n):
        k = st[q]; r = rec[k]
        if fix[k]: continue
        b = h[k] + U[k] * dt
        if r == k: continue
        f = K[k] * dt * A[k] ** m / dist[k]; v = (b + f * h[r]) / (1 + f); h[k] = min(v, h[r] + smax[k] * dist[k])
    return A
def erode(h, U, K, fix, cell, steps=60, dt=1.0, m=.45, smax=1.25):
    nz, nx = h.shape; H = h.astype(np.float64).ravel().copy(); f = fix.ravel().copy(); u = np.broadcast_to(U, h.shape).astype(np.float64).ravel().copy(); k = np.broadcast_to(K, h.shape).astype(np.float64).ravel().copy(); s = np.broadcast_to(smax, h.shape).astype(np.float64).ravel().copy()
    for q in range(steps):
        _fill(H, f, nx, nz, 40 if q < 4 else 4)
        A = _step(H, u, k, f, nx, nz, cell, dt, m, s, q)
    return H.reshape(nz, nx).astype(np.float32), A.reshape(nz, nx)
