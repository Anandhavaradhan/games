"""Relief that belongs to the pictures: the land is pushed in and out by the height maps of the same rock scans the shader
lays on it, at the same place and scale, so every crack in the picture is a crack in the mesh. Also the beds of layered rock."""
import os, numpy as np
from numba import njit, prange
from scipy import ndimage
from PIL import Image
DL = '/home/user/dl/tex'; ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
@njit(parallel=True, cache=True)
def _tri(D, x, y, z, wx, wz, s):
    n = D.shape[0]; o = np.empty(x.size, np.float32)
    for i in prange(x.size):
        t = 0.0
        for ax in range(2):
            w = wx[i] if ax == 0 else wz[i]
            if w < .02: continue
            u = ((z[i] if ax == 0 else x[i]) / s % 1.0) * n; v = (y[i] / s % 1.0) * n; a = int(u); b = int(v); fu = u - a; fv = v - b; a %= n; b %= n; a1 = (a + 1) % n; b1 = (b + 1) % n
            t += w * ((D[b, a] * (1 - fu) + D[b, a1] * fu) * (1 - fv) + (D[b1, a] * (1 - fu) + D[b1, a1] * fu) * fv)
        o[i] = t
    return o
class Relief:
    """height map of one scan, sampled from the sides exactly like terrain2.gdshader does; values run about -1..1"""
    def __init__(self, slug, metres):
        a = np.asarray(Image.open(f'{DL}/{slug}_dsp.jpg').convert('L').resize((512, 512), Image.BOX), np.float32) / 255; a -= ndimage.gaussian_filter(a, 90, mode='wrap') * .5 + a.mean() * .5; lo, hi = np.percentile(a, (2, 98)); self.a = np.clip((a - (lo + hi) / 2) / ((hi - lo) / 2), -1.4, 1.3); self.m = metres; self.c = {}
    def __call__(self, x, y, z, wx, wz, cell, scale=1.0):
        m = self.m / scale; k = round(float(cell) * .45 / (m / 512), 2)
        if k not in self.c: self.c[k] = ndimage.gaussian_filter(self.a, k, mode='wrap').astype(np.float32) if k > .3 else self.a.astype(np.float32)
        q = .4 if scale != 1.0 else 0.0  # the shader's second, larger reading is shifted a little
        return _tri(self.c[k], x + q * m, y + q * m, z + q * m, wx, wz, m)
def side_weights(sx, sz):
    """share of the two upright projections for ground of slope sx, sz"""
    a, b = np.abs(sx) ** 5 + 1e-9, np.abs(sz) ** 5 + 1e-9; return a / (a + b), b / (a + b)
class Beds:
    """a column of layered rock 128 m high: how far each bed stands out, whether it is massive or thin-bedded, and its colour"""
    H = 128.0; N = 1024
    def __init__(self, seed, massive=(9, 20), ledgy=(4, 9), shale=(.8, 2.2), col=None, out=(.9, 1.5)):
        r = np.random.default_rng(seed); n = self.N; s = self.H / n; self.p = np.zeros(n, np.float32); self.k = np.zeros(n, np.float32); self.c = np.ones((n, 3), np.float32); y = 0.0; kind = 0
        col = col or dict(m=[(1.06, 1.02, .98), (1.0, .95, .92), (1.14, 1.12, 1.1), (.93, .86, .82)], l=[(1.18, 1.16, 1.12), (.86, .78, .74), (1.02, .98, .95), (.76, .66, .62)], s=[(.70, .56, .50), (.62, .50, .46)])
        while y < self.H:
            if kind == 0:
                h = r.uniform(*massive); a, b = int(y / s), min(int((y + h) / s), n); self.c[a:b] = np.array(col['m'][r.integers(len(col['m']))]) * r.uniform(.95, 1.05); self.p[a:b] = r.uniform(-.1, .25)
                for _ in range(int(h / 5)): q = r.integers(a, max(b, a + 1)); self.p[q:q + 2] = -.55  # bedding planes
            elif kind == 1:
                h = r.uniform(*ledgy); a, b = int(y / s), min(int((y + h) / s), n); self.k[a:b] = 1; q = y
                while q < y + h: t = r.choice([.35, .55, .8, 1.2, 1.8], p=[.2, .25, .25, .2, .1]); i, j = int(q / s), min(int((q + t) / s), n); self.p[i:j] = r.uniform(-out[0], out[0]); self.c[i:j] = np.array(col['l'][r.integers(len(col['l']))]) * r.uniform(.92, 1.08); q += t
            else: h = r.uniform(*shale); a, b = int(y / s), min(int((y + h) / s), n); self.k[a:b] = 1; self.p[a:b] = -out[1]; self.c[a:b] = col['s'][r.integers(len(col['s']))]
            y += h; kind = [1, 2 if r.random() < .5 else 0, 0][kind]
        self.b = {}
    def at(self, yw, cell):
        k = round(cell * .28 / (self.H / self.N), 1)
        if k not in self.b: self.b[k] = np.stack([ndimage.gaussian_filter1d(a, k, mode='wrap') for a in (self.p, self.k)])
        u = np.mod(yw / self.H, 1) * self.N; i = u.astype(int) % self.N; f = u - np.floor(u); j = (i + 1) % self.N; P, K = self.b[k]; return P[i] * (1 - f) + P[j] * f, K[i] * (1 - f) + K[j] * f
    def save(self, path):
        c = ndimage.gaussian_filter1d(self.c, .8, axis=0, mode='wrap'); sh = 1 - .30 * np.clip(-(self.p + .3), 0, 1); im = np.concatenate([np.clip(c * sh[:, None] * .6, 0, 1), self.k[:, None]], 1); Image.fromarray(np.repeat((im * 255).astype(np.uint8)[:, None], 4, 1), 'RGBA').save(path)
