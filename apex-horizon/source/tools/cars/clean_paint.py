"""Cleans the smeared livery textures baked by the image-to-3D step: groups the texture into its few paint
colours, smooths the boundaries between them with a majority filter so blotches and specks vanish, and
keeps a little of the original shading. Run: python3 tools/cars/clean_paint.py src.png out.png [k] [size]"""
import sys
import numpy as np
from PIL import Image
from scipy.cluster.vq import kmeans2
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
k = int(sys.argv[3]) if len(sys.argv) > 3 else 5
win = int(sys.argv[4]) if len(sys.argv) > 4 else 17
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255.0
h, w, _ = im.shape
lab = im.reshape(-1, 3)
rng = np.random.default_rng(1)
samp = lab[rng.choice(len(lab), 200000, replace=False)]
cent, _ = kmeans2(samp, k, minit='++', seed=1)
# nearest centre for every pixel
d = ((lab[:, None, :] - cent[None, :, :]) ** 2).sum(-1)
L = d.argmin(1).reshape(h, w)
# majority filter: each pixel takes the paint colour most common around it
for size in (win // 2 | 1, win):
    score = np.stack([ndimage.uniform_filter((L == c).astype(np.float32), size) for c in range(k)], 0)
    L = score.argmax(0)
# the paint: pull the most colourful cluster to the livery colour of the concept art, if one is given
if len(sys.argv) > 5 and sys.argv[5] != '-':
    tgt = np.array([int(sys.argv[5][i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0
    mx = cent.max(1); mn = cent.min(1); sat = (mx - mn) / (mx + 1e-3)
    pi = int(np.argmax(sat * mx))
    if sat[pi] > 0.3:
        cent[pi] = tgt
flat = cent[L]
# keep some of the original shading (soft panel gradients), none of its blotches
med = ndimage.median_filter(im, size=(9, 9, 1))
lum_o = med.mean(-1, keepdims=True); lum_f = flat.mean(-1, keepdims=True) + 1e-3
shade = np.clip(lum_o / lum_f, 0.75, 1.25)
res = np.clip(flat * (0.8 + 0.2 * shade), 0, 1)
Image.fromarray((res * 255).astype(np.uint8)).save(out)
print('centres', np.round(cent * 255).astype(int).tolist())
