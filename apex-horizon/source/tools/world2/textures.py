"""Grades Poly Haven CC0 scans to each circuit's rock and soil colours: tools/world2/textures.py [biome]
Keeps the photo's detail, moves its mean colour to the target. Output: assets/world/<biome>_<layer>_{a,n}.jpg"""
import sys, os, numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); DL = '/home/user/dl/tex'
# layer: source, target mean sRGB, contrast, how much of the photo's own hue variation stays, size, how much of its shaded cracks are painted in
SET = {
 'canyon': {'rock': ('marble_cliff_03', (168, 112, 84), 1.05, 0.62, 2048, .7), 'rock2': ('cliff_side', (164, 104, 76), 1.1, 0.62, 2048, .8), 'g0': ('brown_mud_dry', (176, 122, 92), 0.95, 0.5, 1024, .6), 'g1': ('dry_ground_rocks', (172, 116, 86), 1.1, 0.5, 2048, .6), 'g2': ('rocks_ground_08', (158, 104, 78), 1.15, 0.55, 2048, .8)},
 'coast': {'rock': ('marble_cliff_06', (190, 176, 152), 0.95, 0.75, 2048, .8), 'rock2': ('marble_cliff_01', (194, 180, 156), 1.0, 0.7, 2048, .8), 'g0': ('forrest_sand_01', (150, 126, 92), 0.95, 0.7, 1024, .5), 'g1': ('grass_path_2', (112, 110, 66), 1.0, 0.7, 1024, .5), 'g2': ('rocks_ground_06', (166, 150, 124), 0.95, 0.6, 2048, .7)},
 'alpine': {'rock': ('marble_cliff_05', (104, 99, 94), 1.35, 0.4, 2048, .9), 'rock2': ('rock_face_04', (98, 91, 84), 1.05, 0.45, 2048, .8), 'g0': ('snow_02', (236, 240, 247), 0.5, 0.6, 2048), 'g1': ('withered_grass', (120, 98, 66), 1.0, 0.8, 1024), 'g2': ('rocks_ground_09', (116, 111, 104), 0.95, 0.5, 1024, .6)},
 'forest': {'rock': ('rock_face_04', (100, 98, 84), 0.95, 0.6, 2048, .8), 'rock2': ('mossy_rock', (88, 92, 68), 1.0, 0.9, 2048, .7), 'g0': ('forest_leaves_04', (74, 63, 50), 1.05, 0.35, 1024, .7), 'g1': ('leafy_grass', (58, 60, 38), 1.0, 0.45, 1024, .7), 'g2': ('forest_ground_04', (80, 71, 58), 1.0, 0.7, 1024, .6)},
 'city': {'rock': ('marble_cliff_03', (152, 130, 102), 0.95, 0.7, 2048, .7), 'rock2': ('cliff_side', (150, 124, 94), 1.0, 0.6, 2048, .8), 'g0': ('concrete_tiles_02', (150, 146, 138), 0.95, 0.35, 1024), 'g1': ('grass_path_2', (112, 108, 64), 1.0, 0.7, 1024, .5), 'g2': ('dry_ground_rocks', (144, 124, 96), 1.0, 0.6, 1024, .6)},
}
MEAN = {}
def lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
def src(s, k):
    for d, q in ((DL, '%s_%s.jpg'), (ROOT + '/assets/ph', '%s_%s.jpg')):
        p = d + '/' + q % (s, k)
        if os.path.exists(p): return p
    raise SystemExit('missing ' + s)
for b in (sys.argv[1:] or SET):
    for l, (s, tgt, con, hue, size, *cav) in SET[b].items():
        a = lin(np.asarray(Image.open(src(s, 'alb')).convert('RGB').resize((size, size), Image.LANCZOS), np.float32) / 255); a = a * (np.asarray(Image.open(src(s, 'ao')).convert('L').resize((size, size), Image.LANCZOS), np.float32)[..., None] / 255) ** (cav[0] * 1.5) if cav else a
        t = lin(np.array(tgt, np.float32) / 255); m = a.mean((0, 1)); L = np.array([.2126, .7152, .0722], np.float32); g = (a @ L) / (m @ L); own = a / m
        r = g[..., None] * (1 - hue) + own * hue; r = np.maximum(r, 1e-3) ** con; r /= r.mean((0, 1)); r = r * t; MEAN.setdefault(b, {})[l] = [round(float(v), 4) for v in t]
        Image.fromarray((srgb(r) * 255 + 0.5).astype(np.uint8)).save(f'{ROOT}/assets/world/{b}_{l}_a.jpg', quality=91, subsampling=0)
        Image.open(src(s, 'nrm')).convert('RGB').resize((size, size), Image.LANCZOS).save(f'{ROOT}/assets/world/{b}_{l}_n.jpg', quality=92, subsampling=0)
    print(b)
# relief at the size of whole walls, read from far away: bend of the normal in red and green, brightness in blue
BIG = {'canyon': 'marble_cliff_04', 'coast': 'marble_cliff_02', 'alpine': 'marble_cliff_02', 'forest': 'marble_cliff_06', 'city': 'marble_cliff_04'}
for b, s in BIG.items():
    n = np.asarray(Image.open(src(s, 'nrm')).convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32); a = lin(np.asarray(Image.open(src(s, 'alb')).convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255) @ np.array([.3, .55, .15], np.float32); a = a * (np.asarray(Image.open(src(s, 'ao')).convert('L').resize((1024, 1024), Image.LANCZOS), np.float32) / 255) ** 1.5
    Image.fromarray(np.stack([n[..., 0], n[..., 1], np.clip(a / a.mean() * 127.5, 0, 255)], 2).astype(np.uint8)).save(f'{ROOT}/assets/world/{b}_big.png')
# the piles of rock beds each country's land is cut from
from relief import Beds
import beds
for b, B in beds.ALL.items(): B.save(f'{ROOT}/assets/world/strata_{b}.png')
