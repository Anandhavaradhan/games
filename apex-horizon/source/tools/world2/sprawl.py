"""The town on the far side of the bay and up the hills: python sprawl.py [dump.json of the near city] -> data/world/t01_sprawl.json : {piece: [x, y, z, turn, scale, ...]}"""
import sys, json, os, math
os.environ.setdefault('NUMBA_NUM_THREADS', '2')
from biome import *
from city import City
from scipy.spatial import cKDTree as KD
B = City('t01'); r = np.random.default_rng(12); out = {}; H = lambda x, z: B.height(np.asarray(x, np.float32), np.asarray(z, np.float32))
near = np.array([[q[1], q[3]] for q in json.load(open(sys.argv[1]))]) if len(sys.argv) > 1 else np.zeros((1, 2)); kd = KD(near); C = 260.0; X, Z, Y, S = [], [], [], []
for cx in np.arange(-4600, 5400, C):
    for cz in np.arange(-5000, 5000, C):
        R = math.hypot(cx - 350, cz + 20)
        if R > 5000: continue
        yaw = r.uniform(0, math.pi); ca, sa = math.cos(yaw), math.sin(yaw); g = np.stack(np.meshgrid(np.arange(-130, 131, 27.0 + R * .003), [q + s for q in np.arange(-120, 121, 62) for s in (-14, 14)]), -1).reshape(-1, 2); g += r.uniform(-3, 3, g.shape); x, z = cx + g[:, 0] * ca - g[:, 1] * sa, cz + g[:, 0] * sa + g[:, 1] * ca; X.append(x); Z.append(z); Y.append(np.full(len(x), yaw)); S.append(np.tile(np.arange(len(x)) % 2, 1))
X, Z, Y = (np.concatenate(q) for q in (X, Z, Y)); h = H(X, Z); sl = np.hypot(H(X + 12, Z) - h, H(X, Z + 12) - h) / 12; d = B.C.near(X.astype(np.float32), Z.astype(np.float32))[0]; R = np.hypot(X - 350, Z + 20)
town = ss(.30, .52, .5 + .5 * N.fbm2(X.astype(np.float64), Z.astype(np.float64), 1500.0, 3, 88) + .22 * ss(120, 10, h) - .20 * ss(60, 220, h) + .12 * ss(2600, 900, R)); ok = (h > 1.5) & (h < 260) & (sl < .42) & (d > 330) & (kd.query(np.stack([X, Z], 1))[0] > 38) & (r.random(len(X)) < town * (1 - .55 * ss(2500, 5000, R))); X, Z, Y, h, R = X[ok], Z[ok], Y[ok], h[ok], R[ok]; print('houses', len(X))
if len(X) > 5200: k = r.permutation(len(X))[:5200]; X, Z, Y, h, R = (q[k] for q in (X, Z, Y, h, R))
low = ss(40, 90, h) * .8 + .15 + .25 * ss(1500, 3500, R); u = r.random(len(X)); hub = N.fbm2(X.astype(np.float64), Z.astype(np.float64), 700.0, 2, 89)
for i in range(len(X)):
    p = ('far0', 'far3')[r.integers(2)] if u[i] < low[i] else ('far1', 'far2', 'far4', 'far5', 'far6', 'far7')[r.integers(6)]; s = r.uniform(.85, 1.25) * (1 + (.5 * max(hub[i], 0) if p in ('far4', 'far7') else 0)); out.setdefault(p, []).extend([round(float(X[i]), 1), round(float(h[i]) - .8, 1), round(float(Z[i]), 1), round(float(Y[i] + (math.pi / 2 if r.random() < .15 else 0) + r.uniform(-.05, .05)), 2), round(float(s), 2)])
# trees between the houses and in belts
n = 26000; x, z = r.uniform(-4400, 5100, n), r.uniform(-4700, 4700, n); hh = H(x, z); d = B.C.near(x.astype(np.float32), z.astype(np.float32))[0]; R = np.hypot(x - 350, z + 20); f = .5 + .5 * N.fbm2(x, z, 420.0, 3, 90); q = kd.query(np.stack([x, z], 1))[0]; ok = (hh > 1.5) & (hh < 420) & (d > 420) & (R < 4700) & (q > 20) & (r.random(n) < (.15 + .85 * ss(.35, .6, f)) * (1 - .5 * ss(1800, 4500, R))); x, z, hh = x[ok][:5600], z[ok][:5600], hh[ok][:5600]; print('trees', len(x))
for i in range(len(x)): out.setdefault('clump%d' % r.integers(2), []).extend([round(float(x[i]), 1), round(float(hh[i]) - .6, 1), round(float(z[i]), 1), round(r.uniform(0, 6.28), 2), round(float(r.uniform(.8, 1.7)), 2)])
json.dump(out, open(f'{ROOT}/data/world/t01_sprawl.json', 'w')); print({k: len(v) // 5 for k, v in out.items()})
