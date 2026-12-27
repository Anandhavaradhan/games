"""Fast point-sampled noise (numba). All functions take flat float arrays and return flat arrays."""
import numpy as np
from numba import njit, prange

@njit(inline='always')
def _h(x, y, z, s):
    h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    h = ((h ^ (h >> 16)) * 2246822519) & 0xffffffff
    return (h ^ (h >> 13)) & 0xffffffff

@njit(inline='always')
def _f(h):
    return h / 4294967295.0

@njit(inline='always')
def _g2(h, dx, dy):
    a = (h & 1023) * 0.006135923151542565
    return np.cos(a) * dx + np.sin(a) * dy

@njit(inline='always')
def _n2(x, y, s):
    xi = int(np.floor(x)); yi = int(np.floor(y)); fx = x - xi; fy = y - yi
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    a = _g2(_h(xi, yi, 0, s), fx, fy); b = _g2(_h(xi + 1, yi, 0, s), fx - 1, fy)
    c = _g2(_h(xi, yi + 1, 0, s), fx, fy - 1); d = _g2(_h(xi + 1, yi + 1, 0, s), fx - 1, fy - 1)
    return 1.45 * ((a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v)

@njit(inline='always')
def _g3(h, x, y, z):
    h = h & 15
    u = x if h < 8 else y
    v = y if h < 4 else (x if h == 12 or h == 14 else z)
    return (u if h & 1 == 0 else -u) + (v if h & 2 == 0 else -v)

@njit(inline='always')
def _n3(x, y, z, s):
    xi = int(np.floor(x)); yi = int(np.floor(y)); zi = int(np.floor(z)); fx = x - xi; fy = y - yi; fz = z - zi
    u = fx * fx * (3 - 2 * fx); v = fy * fy * (3 - 2 * fy); w = fz * fz * (3 - 2 * fz)
    r = 0.0
    c000 = _g3(_h(xi, yi, zi, s), fx, fy, fz); c100 = _g3(_h(xi + 1, yi, zi, s), fx - 1, fy, fz)
    c010 = _g3(_h(xi, yi + 1, zi, s), fx, fy - 1, fz); c110 = _g3(_h(xi + 1, yi + 1, zi, s), fx - 1, fy - 1, fz)
    c001 = _g3(_h(xi, yi, zi + 1, s), fx, fy, fz - 1); c101 = _g3(_h(xi + 1, yi, zi + 1, s), fx - 1, fy, fz - 1)
    c011 = _g3(_h(xi, yi + 1, zi + 1, s), fx, fy - 1, fz - 1); c111 = _g3(_h(xi + 1, yi + 1, zi + 1, s), fx - 1, fy - 1, fz - 1)
    x00 = c000 + (c100 - c000) * u; x10 = c010 + (c110 - c010) * u; x01 = c001 + (c101 - c001) * u; x11 = c011 + (c111 - c011) * u
    y0 = x00 + (x10 - x00) * v; y1 = x01 + (x11 - x01) * v
    return y0 + (y1 - y0) * w

@njit(parallel=True, cache=True)
def fbm2(x, y, scale, octaves, seed, gain=0.5, lac=2.03):
    o = np.empty(x.size, np.float32)
    for i in prange(x.size):
        a = 1.0; t = 0.0; f = 1.0 / scale; tot = 0.0
        for k in range(octaves):
            t += a * _n2(x[i] * f + 17.3 * k, y[i] * f - 9.1 * k, seed + k * 101); tot += a; a *= gain; f *= lac
        o[i] = t / tot * 1.6
    return o

@njit(parallel=True, cache=True)
def ridge2(x, y, scale, octaves, seed, gain=0.5, lac=2.07):
    """0..1, sharp crests at 1"""
    o = np.empty(x.size, np.float32)
    for i in prange(x.size):
        a = 1.0; t = 0.0; f = 1.0 / scale; tot = 0.0; w = 1.0
        for k in range(octaves):
            n = 1.0 - abs(_n2(x[i] * f + 7.7 * k, y[i] * f + 3.1 * k, seed + k * 71)) * 1.3
            n = max(n, 0.0); n *= n
            t += a * n * w; tot += a; w = min(1.0, max(0.0, n * 1.6)); a *= gain; f *= lac
        o[i] = t / tot
    return o

@njit(parallel=True, cache=True)
def fbm3(x, y, z, sx, sy, sz, octaves, seed, gain=0.5):
    o = np.empty(x.size, np.float32)
    for i in prange(x.size):
        a = 1.0; t = 0.0; f = 1.0; tot = 0.0
        for k in range(octaves):
            t += a * _n3(x[i] / sx * f + 11.7 * k, y[i] / sy * f + 5.3 * k, z[i] / sz * f - 3.9 * k, seed + k * 53); tot += a; a *= gain; f *= 2.03
        o[i] = t / tot * 1.3
    return o

@njit(parallel=True, cache=True)
def cell2(x, y, scale, seed):
    """F1, F2-F1, id(0..1) of a jittered cell pattern"""
    n = x.size; a = np.empty(n, np.float32); b = np.empty(n, np.float32); c = np.empty(n, np.float32)
    for i in prange(n):
        px = x[i] / scale; py = y[i] / scale; xi = int(np.floor(px)); yi = int(np.floor(py)); d1 = 9.0; d2 = 9.0; idd = 0.0
        for j in range(-1, 2):
            for k in range(-1, 2):
                h = _h(xi + j, yi + k, 3, seed); qx = xi + j + 0.1 + 0.8 * ((h & 65535) / 65535.0); qy = yi + k + 0.1 + 0.8 * ((h >> 16) / 65535.0)
                d = np.sqrt((qx - px) ** 2 + (qy - py) ** 2)
                if d < d1: d2 = d1; d1 = d; idd = _f(_h(xi + j, yi + k, 9, seed))
                elif d < d2: d2 = d
        a[i] = d1; b[i] = d2 - d1; c[i] = idd
    return a, b, c

@njit(parallel=True, cache=True)
def cell3(x, y, z, sx, sy, sz, seed):
    n = x.size; a = np.empty(n, np.float32); b = np.empty(n, np.float32); c = np.empty(n, np.float32)
    for i in prange(n):
        px = x[i] / sx; py = y[i] / sy; pz = z[i] / sz
        xi = int(np.floor(px)); yi = int(np.floor(py)); zi = int(np.floor(pz)); d1 = 9.0; d2 = 9.0; idd = 0.0
        for j in range(-1, 2):
            for k in range(-1, 2):
                for l in range(-1, 2):
                    h = _h(xi + j, yi + k, zi + l, seed)
                    qx = xi + j + 0.12 + 0.76 * ((h & 1023) / 1023.0); qy = yi + k + 0.12 + 0.76 * (((h >> 10) & 1023) / 1023.0); qz = zi + l + 0.12 + 0.76 * (((h >> 20) & 1023) / 1023.0)
                    d = (qx - px) ** 2 + (qy - py) ** 2 + (qz - pz) ** 2
                    if d < d1: d2 = d1; d1 = d; idd = _f(_h(xi + j, yi + k, zi + l, seed + 77))
                    elif d < d2: d2 = d
        a[i] = np.sqrt(d1); b[i] = np.sqrt(d2) - np.sqrt(d1); c[i] = idd
    return a, b, c

@njit(parallel=True, cache=True)
def hash1(x, seed):
    """random 0..1 per integer value"""
    o = np.empty(x.size, np.float32)
    for i in prange(x.size): o[i] = _f(_h(int(np.floor(x[i])), 0, 0, seed))
    return o
