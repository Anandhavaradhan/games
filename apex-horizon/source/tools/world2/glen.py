"""The wooded valley beside Blackwood's falling road, and the country road that winds up its far side. Shared by the land (forest.py) and the road mesh (structs.py)."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d
from valley import curve
# the valley's course: x, z, height of its floor
AX = curve([(-9000, -5200, 160), (-5200, -3500, 110), (-3200, -2350, 70), (-1900, -1420, 30), (-1300, -930, 2), (-980, -650, -14), (-770, -430, -28), (-645, -265, -38), (-545, -100, -42), (-455, 60, -42), (-420, 240, -36), (-460, 460, -28), (-560, 720, -16), (-640, 1020, -4), (-560, 1600, 20), (-420, 2700, 60), (-300, 5000, 110), (-200, 9000, 160)], 8)
TA = cKDTree(AX[:, :2]); TG = np.gradient(AX[:, :2], axis=0); TG /= np.linalg.norm(TG, axis=1)[:, None]
def side(x, z):
    """metres from the valley's line, positive on the far side, and the height of its floor there"""
    d, i = TA.query(np.stack([x, z], 1), workers=-1); s = np.sign((x - AX[i, 0]) * TG[i, 1] - (z - AX[i, 1]) * TG[i, 0]); return -d * s, AX[i, 2]
LANES = [curve([(-600, 1010), (-650, 860), (-560, 740), (-640, 620), (-590, 500), (-690, 420), (-640, 310), (-750, 240), (-690, 140), (-590, 90), (-640, -10), (-770, 0), (-830, -90), (-740, -170), (-820, -260), (-950, -230), (-1010, -340), (-920, -420), (-1020, -520), (-1160, -540), (-1230, -680), (-1400, -740), (-1500, -900)], 4)]
TL = cKDTree(np.concatenate(LANES))
def lane(x, z): return TL.query(np.stack([np.asarray(x, float), np.asarray(z, float)], 1), workers=-1)
_H = None
def heights(land=None):
    """heights of the lanes: the ground under them, evened out"""
    global _H
    if _H is None: _H = [gaussian_filter1d(land(L[:, 0], L[:, 1]), 14, mode='nearest') + 1.0 for L in LANES]
    return _H
