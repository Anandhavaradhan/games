"""How far up the city's own shadows reach: python sunbake.py dump.json (from CITY_DUMP=...) ; then godot -s tools/world2/sunpack.gd
For the sun of each weather: a map in the sun's own axes (along its bearing, across it); every point holds the height below which a wall there stands in the shadow of some building."""
import json, sys, math, os, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); W2 = os.environ.get('W2OUT', '/home/user/w2')
SUN = {'t01': {0: (215.0, 44.0), 1: (297.0, 8.5)}}
L = json.load(open(sys.argv[1])); B = json.load(open(f'{ROOT}/data/world/city_kit3.json'))['blocks']; out = {}; RA, RC = 2.5, 1.5
for w, (az, el) in SUN['t01'].items():
    az, el = math.radians(az), math.radians(el); u = np.array([math.sin(az), -math.cos(az)]); v = np.array([-u[1], u[0]]); k = 1 / math.tan(el); Q = []
    for nm, px, py, pz, xx, xz, zx, zz, sy in L:
        for y0, y1, cx, cz, hx, hz in B[nm]['mass']:
            c = np.array([px + xx * cx + zx * cz, pz + xz * cx + zz * cz]); X = np.array([xx, xz]) * hx; Z = np.array([zx, zz]) * hz; Q.append((c, X, Z, py + y0 * sy, py + y1 * sy))
    C = np.array([q[0] for q in Q]); a = C @ u; b = C @ v; b0, b1 = b.min() - 60, b.max() + 60; top = max(q[4] for q in Q); a0, a1 = a.min() - 60 - k * top, a.max() + 60; na, nb = min(2048, int((a1 - a0) / (RA * max(1, k * .4)))), min(2048, int((b1 - b0) / RC)); da, db = (a1 - a0) / na, (b1 - b0) / nb; S = np.full((nb, na), -50., np.float32); A = a0 + (np.arange(na) + .5) * da; Bc = b0 + (np.arange(nb) + .5) * db
    for c, X, Z, y0, y1 in Q:
        ca, cb = c @ u, c @ v; R = np.array([[X @ u, X @ v], [Z @ u, Z @ v]]); eb = np.abs(R[:, 1]).sum(); ea = np.abs(R[:, 0]).sum(); j0, j1 = np.searchsorted(Bc, [cb - eb, cb + eb]); i0, i1 = np.searchsorted(A, [ca - ea - k * y1, ca + ea - k * y0])
        if j1 <= j0 or i1 <= i0: continue
        # along one line across the sun the box is an interval [lo, hi] of 'along'; a ray from ground point g is at along g + k y at height y
        hx, hz = np.linalg.norm(X), np.linalg.norm(Z); ex, ez = X / hx, Z / hz; dx, dz = ex @ u, ez @ u; pb = Bc[j0:j1] - cb; ox, oz = pb * (ex @ v), pb * (ez @ v); lo = np.full(len(pb), -1e9); hi = np.full(len(pb), 1e9)
        for o, d, hh in ((ox, dx, hx), (oz, dz, hz)):
            if abs(d) < 1e-6: bad = np.abs(o) > hh; lo[bad] = 1; hi[bad] = 0; continue
            t0, t1 = (-hh - o) / d, (hh - o) / d; lo = np.maximum(lo, np.minimum(t0, t1)); hi = np.minimum(hi, np.maximum(t0, t1))
        g = A[i0:i1][None]; ye = (ca + hi[:, None] - g) / k; yi = (ca + lo[:, None] - g) / k; yt = np.minimum(ye, y1); ok = (hi > lo)[:, None] & (yt > np.maximum(yi, y0)); s = S[j0:j1, i0:i1]; s[ok] = np.maximum(s[ok], yt[ok])
    S.astype('<f4').tofile(f'{W2}/t01_sun{w}.raw'); out[str(w)] = dict(rect=[a0, b0, 1 / (a1 - a0), 1 / (b1 - b0)], axis=[u[0], u[1], k], size=[na, nb]); print(w, len(Q), S.shape, 'shaded', round(float((S > 0).mean()), 2))
json.dump(out, open(f'{ROOT}/data/world/t01_sun.json', 'w'))
