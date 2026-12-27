"""The elevated road that leaves Neo-Harbor's hill, crosses above the climbing circuit and runs down through the port. x, z, height of the deck."""
import numpy as np
from scipy.interpolate import splprep, splev
from scipy.spatial import cKDTree
_P = [(-84, 372, 21.2), (-112, 392, 20.8), (-150, 413, 20.3), (-184, 430, 19.9), (-222, 446, 19.5), (-256, 474, 19.2), (-268, 514, 18.8), (-252, 560, 17.8), (-224, 606, 15.8), (-190, 652, 12.4), (-160, 700, 7.8), (-138, 756, 2.4), (-130, 790, 1.4)]
def _make():
    P = np.array(_P, float); tck, u = splprep(P[:, :2].T, s=0, k=3); t = np.linspace(0, 1, 3000); q = np.stack(splev(t, tck), 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; s = np.arange(0, l[-1], 2.0); x, z = np.interp(s, l, q[:, 0]), np.interp(s, l, q[:, 1]); lu = np.interp(u, t, l)
    from scipy.interpolate import PchipInterpolator
    return np.stack([x, PchipInterpolator(lu, P[:, 2])(s), z], 1)
PATH = _make(); TREE = cKDTree(PATH[:, [0, 2]])
HALF = 6.4
def clear(x, z):
    """0 under and just beside the deck, 1 away from it"""
    d, i = TREE.query(np.stack([np.asarray(x, float), np.asarray(z, float)], 1), workers=-1); return np.clip((d - HALF - 2.5) / 4.0, 0, 1)
