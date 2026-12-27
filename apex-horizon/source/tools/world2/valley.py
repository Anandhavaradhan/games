"""The wide canyon below Red Mesa's plunging road, and the lane that winds along its floor. Shared by the land (canyon.py) and the road mesh (structs.py)."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import splprep, splev
def curve(P, step=4.0):
    P = np.asarray(P, float); tck, u = splprep(P.T, s=0, k=3); q = np.stack(splev(np.linspace(0, 1, 4000), tck), 1); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, l[-1], int(l[-1] / step) + 1); return np.stack([np.interp(t, l, q[:, k]) for k in range(q.shape[1])], 1)
# axis of the canyon: x, z, half width
A = curve([(-560, -40, 190), (-720, 90, 235), (-960, 250, 250), (-1240, 430, 260), (-1600, 760, 300), (-2300, 1500, 420)], 12)
B = curve([(-560, -40, 190), (-440, 130, 175), (-330, 330, 165), (-300, 560, 175), (-200, 900, 210), (150, 1500, 320)], 12)
D = curve([(-560, -40, 190), (-690, -190, 165), (-880, -330, 165), (-1130, -560, 190), (-1500, -1000, 270), (-2100, -1800, 400)], 12)
ARMS = [(a, cKDTree(a[:, :2])) for a in (A, B, D)]
# the lanes on its floor: x, z
LANES = [curve([(-1500, 700), (-1330, 520), (-1180, 500), (-1090, 390), (-960, 330), (-930, 210), (-820, 180), (-800, 60), (-700, 40), (-640, 130), (-560, 150), (-520, 60), (-440, 60), (-420, 170), (-340, 230), (-370, 340), (-290, 430), (-320, 570), (-230, 700), (-220, 900)], 4),
 curve([(-1480, -960), (-1320, -800), (-1290, -690), (-1150, -640), (-1130, -520), (-1000, -500), (-960, -390), (-850, -400), (-790, -300), (-840, -210), (-740, -150), (-650, -190), (-600, -110), (-680, -40), (-700, 40)], 4)]
_all = np.concatenate(LANES); TL = cKDTree(_all)
def _near(x, z):
    q = np.stack([x, z], 1); r = [(a, *t.query(q, workers=-1)) for a, t in ARMS]; return r
def inside(x, z):
    """metres in from the canyon's rim, before noise"""
    return np.max([a[i, 2] - d for a, d, i in _near(x, z)], 0)
def floor(x, z):
    """height of the canyon floor: lowest along the axes, rising away from the road"""
    N = _near(x, z); k = np.array([d / a[i, 2] for a, d, i in N]); e = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1))
    up = np.array([lo * e(40, 420, i * 12.0) + hi * e(420, 1100, i * 12.0) for (a, d, i), (lo, hi) in zip(N, ((34, 10), (20, 8), (30, 12)))]); w = 1 / (k + .05) ** 4  # deep below the road, climbing away from it so the lanes show
    return -44.0 + (up * w).sum(0) / w.sum(0) + 9.0 * np.clip(k.min(0), 0, 1) ** 2
def lane(x, z): return TL.query(np.stack([x, z], 1), workers=-1)
def _lh(L):
    from scipy.ndimage import gaussian_filter1d
    return gaussian_filter1d(floor(L[:, 0], L[:, 1]) + 6.0 + 3.0 * np.sin(L[:, 0] / 70.0) + 2.5 * np.sin(L[:, 1] / 48.0 + 1), 5, mode='nearest')
_h = None
def lane_heights():
    global _h
    if _h is None: _h = [_lh(L) for L in LANES]; k = np.argmin(np.hypot(*(LANES[0] - LANES[1][-1]).T)); w = np.clip(1 - np.arange(len(_h[1]))[::-1] / 25.0, 0, 1); _h[1] = _h[1] + (_h[0][k] - _h[1][-1]) * w
    return _h
def lane_height(): return np.concatenate(lane_heights())
