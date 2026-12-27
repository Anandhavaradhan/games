"""puff.py : four soft puffs of smoke or dust in one picture (red/green = which way the surface faces, blue = shade, alpha = how thick) -> assets/fx/puff.png"""
import numpy as np, os
from scipy import ndimage
from PIL import Image
S = 512; W = S * 2  # drawn at twice the size, then reduced
def fbm(rng, n, base, octv, gain=.55):
    out = np.zeros((n, n)); a = 1.0
    for o in range(octv):
        k = base * 2 ** o; g = rng.normal(size=(k + 3, k + 3)); y, x = np.mgrid[0:n, 0:n] / n * k + 1; out += a * ndimage.map_coordinates(g, [y, x], order=3, mode='nearest'); a *= gain
    return out / out.std()
def puff(seed):
    r = np.random.default_rng(seed); y, x = np.mgrid[0:W, 0:W] / W * 2 - 1; wx, wy = fbm(r, W, 3, 6), fbm(r, W, 3, 6); X, Y = x + .055 * wx, y + .055 * wy; H = np.zeros((W, W)); T = np.zeros((W, W))
    for k in range(70):  # billows: many overlapping balls, smaller towards the rim
        a, q = r.uniform(0, 2 * np.pi), .62 * np.sqrt(r.uniform()); s = r.uniform(.14, .34) * (1.12 - q); cx, cy = q * np.cos(a), q * np.sin(a) * .92; d2 = ((X - cx) ** 2 + (Y - cy) ** 2) / s ** 2; h = np.sqrt(np.maximum(1 - d2, 0)) * s; z = r.uniform(-.12, .12) + .30 * (1 - q / .62)
        H = np.maximum(H, np.where(h > 0, h + z, 0)); T += h
    H = ndimage.gaussian_filter(H, 7) + .005 * fbm(r, W, 9, 4) * (T > .02); T = ndimage.gaussian_filter(T, 5); den = 1 - np.exp(-T * 1.15); er = .5 + .5 * np.tanh(.9 * fbm(r, W, 6, 6)); den = np.clip(den * (1.25 - .75 * er * (1 - den) - .25 * er), 0, 1); rim = np.clip((1 - np.hypot(x, y)) / .22, 0, 1); den *= rim * rim * (3 - 2 * rim)
    G = ndimage.gaussian_filter(H, 5); gy, gx = np.gradient(G, 2.0 / W); n = np.stack([-gx, gy, np.full_like(gx, 1.5)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); shade = np.clip(.72 + .9 * (H - ndimage.gaussian_filter(H, 40)) * 3.0, .25, 1)
    return np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, shade, den]).reshape(S, 2, S, 2, 4).mean((1, 3))
A = np.zeros((S * 2, S * 2, 4))
for k in range(4): A[(k // 2) * S:(k // 2 + 1) * S, (k % 2) * S:(k % 2 + 1) * S] = puff(40 + k)
o = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/fx/puff.png'); Image.fromarray(np.uint8(np.clip(A, 0, 1) * 255 + .5)).save(o)
if os.environ.get('SEE'):
    n = A[..., :2] * 2 - 1; l = np.clip(.45 + .5 * (n[..., 0] * -.5 + n[..., 1] * .7), 0, 1.2) * A[..., 2]; bg = np.array([.25, .3, .36]); I = bg * (1 - A[..., 3:]) + A[..., 3:] * l[..., None] * np.array([.95, .8, .66]); Image.fromarray(np.uint8(np.clip(I, 0, 1) ** (1 / 1.6) * 255)).save(os.environ['SEE'])
