"""Builds the conifer branch cards (assets/scenery/tex/*_branch.png) from Poly Haven's photo-scanned
fir twigs (fir_tree_01, CC0), laid along a stem so the trees read like the photographic forest in the art.
Run: python3 tools/scenery/photo_branches.py /path/to/fir_tree_01_twig_diff_rgba_1k.png"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
from scipy import ndimage
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'assets', 'scenery', 'tex')
atlas = Image.open(SRC).convert('RGBA')
A = np.array(atlas)[..., 3]
lab, n = ndimage.label(A > 40)
twigs = []
for k, o in enumerate(ndimage.find_objects(lab)):
    h = o[0].stop - o[0].start; w = o[1].stop - o[1].start
    if 6000 < h * w < 200000 and o[1].start > 200 and h < 450:
        m = (lab[o] == k + 1)
        crop = np.array(atlas)[o].copy(); crop[..., 3] = crop[..., 3] * m
        twigs.append(Image.fromarray(crop))
print('twigs', len(twigs))

def branch(name, tint, dens, seed, twig_col):
    random.seed(seed)
    W, H = 1024, 512
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.line([(0, H / 2), (W * 0.96, H / 2)], fill=twig_col + (255,), width=7)
    for i in range(int(46 * dens)):
        t = 0.05 + random.random() * 0.92
        x = W * t; y = H / 2 + random.uniform(-14, 14)
        tw = random.choice(twigs)
        s = (0.55 + 0.5 * (1 - t)) * random.uniform(0.8, 1.15)
        tw = tw.resize((max(8, int(tw.width * s)), max(8, int(tw.height * s))), Image.LANCZOS)
        # twig tips point outward and toward the branch tip
        ang = random.uniform(-70, 70) - 90 * random.choice((-1, 1)) * random.uniform(0.2, 0.7)
        tw = tw.rotate(ang, expand=True, resample=Image.BICUBIC)
        sh = random.uniform(0.75, 1.1)
        tw = ImageEnhance.Brightness(tw).enhance(sh)
        im.alpha_composite(tw, (int(x - tw.width / 2), int(y - tw.height / 2)))
    arr = np.array(im).astype(np.float32)
    arr[..., :3] *= np.array(tint)[None, None, :]
    im = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    im = im.resize((512, 256), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.png'))
    print('saved', name)

branch('pine_branch', (0.85, 0.95, 0.85), 1.0, 1, (92, 70, 50))
branch('redwood_branch', (0.9, 1.0, 0.88), 1.25, 2, (96, 60, 40))
branch('stonepine_branch', (1.0, 1.05, 0.9), 0.9, 3, (100, 76, 52))
