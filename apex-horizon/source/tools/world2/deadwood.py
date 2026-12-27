"""Fallen trunks, stumps, roots and sticks from Poly Haven scans (CC0) -> raw plants for pack_plants.gd: bvenv/bin/python tools/world2/deadwood.py"""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plants import Raw, wood_tex, PH, TEX
from PIL import Image
import gltf
# name: (scan, node filter, triangles, longest side in metres (0: as scanned), how much of its height sits in the ground)
SET = {'log_a': ('dead_tree_trunk', '', 3200, 0, .08), 'log_b': ('dead_tree_trunk_02', '', 3200, 0, .10), 'stump_a': ('tree_stump_01', '', 2600, 0, .04), 'stump_b': ('tree_stump_02', '', 2600, 0, .04), 'roots_a': ('root_cluster_01', '', 3000, 0, .10), 'roots_b': ('pine_roots', '_a', 2600, 0, .10), 'sticks_a': ('dry_branches_medium_01', '', 1500, 0, .05)}
def grey(im):
    """old wood on a damp floor: greyer and darker than the sunlit scans"""
    a = np.asarray(im).astype(np.float32); l = a.mean(2, keepdims=True); a = l + (a - l) * .42; a = a * np.array([1.03, 1.0, .95]); return Image.fromarray(np.clip(a * 84.0 / max(a.mean(), 1), 0, 255).astype(np.uint8))
def main(names):
    for nm in names:
        slug, node, tris, size, sink = SET[nm]; P = gltf.load(f'{PH}{slug}/{slug}.gltf'); print(nm, [(p['node'], len(p['t']), os.path.basename(p['tex']['alb'])) for p in P][:8])
        Q = [p for p in P if node in p['node']] or P; Q = [max(Q, key=lambda p: len(p['t']))] if nm != 'sticks_a' else Q[:1]; r = Raw(nm); V = np.concatenate([p['v'] for p in Q]); lo, hi = V.min(0), V.max(0); s = 1.0 if not size else size / (hi - lo).max(); c = np.array([(lo[0] + hi[0]) / 2, lo[1] + sink * (hi[1] - lo[1]), (lo[2] + hi[2]) / 2]); H = (hi[1] - lo[1]) * s
        for i, p in enumerate(Q):
            v = (p['v'] - c) * s; ao = np.clip(.45 + .55 * (v[:, 1] / max(H, .01) + sink) * 2.2, .35, 1); up = np.clip(p['n'][:, 1], 0, 1) * np.clip(.75 + .5 * np.sin(v[:, 0] * 5.1 + v[:, 2] * 3.7) + .4 * np.sin(v[:, 2] * 9.3 - v[:, 0] * 4.1), 0, 1); m = (.75 * up ** 1.5)[:, None]; col = np.concatenate([(np.array([[.95, .95, .95]]) * (1 - m) + np.array([[.50, .62, .28]]) * m) * ao[:, None], np.ones((len(v), 1))], 1); mat = f'{nm}_w{i}'  # moss on what faces the sky
            for k, e in (('alb', 'a'), ('nrm', 'n')): im = Image.open(p['tex'][k]).convert('RGB').resize((1024, 1024), Image.LANCZOS); im = grey(im) if k == 'alb' else im; im.save(f'{TEX}{mat}_{e}.jpg', quality=90)
            r.surf(v, p['n'], p['uv'], col, p['t'], mat, tris)
        r.close(hgt=float(H), rad=float((hi - lo).max() * s / 2), views=0); print(nm, 'size', ((hi - lo) * s).round(2))
if __name__ == '__main__': main(sys.argv[1:] or list(SET))
