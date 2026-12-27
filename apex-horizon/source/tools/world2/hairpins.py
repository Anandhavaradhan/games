"""The pass roads that climb the mountainsides across from Stelvio's drop: two flanks of their own, each cut by a stack of hairpins. Shared by the land (alpine.py) and the road mesh (structs.py)."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
SLOPE = .56     # how steeply the flanks fall
#        summit (x, z)     top    towards the circuit    from   to    half width of the stack (degrees), lower and upper
FLANKS = [((-830.0, 30.0), 190.0, (.995, .10), -52.0, 128.0, 27, 24),
          ((-600.0, 800.0), 175.0, (.60, -.80), -72.0, 96.0, 19, 21)]
def _cone(F, x, z):
    r = np.hypot(x - F[0][0], z - F[0][1]); return F[1] - SLOPE * (np.sqrt(r * r + 90.0 ** 2) - 90.0)
def cone(x, z): return np.max([_cone(F, x, z) for F in FLANKS], 0)
def _path(F):
    (cx, cz), top, V, y, y_end, w0, w1 = F; P = []; grade = .085; a0 = np.arctan2(V[1], V[0]); s = 1
    while y < y_end:
        r = (top - y) / SLOPE + 40; w = np.radians(w0 if y < 60 else w1); L = 2 * w * r; n = max(int(L / 6), 8); y1 = y + L * grade
        for t in np.linspace(0, 1, n):
            yy = y + (y1 - y) * t; rr = np.sqrt(((top - yy) / SLOPE + 90) ** 2 - 90 ** 2); a = a0 + s * w * (2 * t - 1); P.append((cx + rr * np.cos(a), yy, cz + rr * np.sin(a)))
        y = y1 + 3.5; s = -s
    P = np.array(P); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, [0, 2]], axis=0), axis=1))]; t = np.arange(0, d[-1], 3.0); Q = np.stack([np.interp(t, d, P[:, k]) for k in range(3)], 1)
    return np.stack([gaussian_filter1d(Q[:, k], 3.2 if k != 1 else 4.0, mode='nearest') for k in range(3)], 1)
PATHS = [_path(F) for F in FLANKS]; ALL = np.concatenate(PATHS); TREE = cKDTree(ALL[:, [0, 2]])
def near(x, z):
    d, i = TREE.query(np.stack([np.asarray(x, float), np.asarray(z, float)], 1), workers=-1); return d, ALL[i, 1]
