"""Boulders and stones from Poly Haven scans (CC0), thinned out for the game: bvenv/bin/python tools/world2/scans.py -> $W2OUT/scans.npz
Only the shapes are used: the country's own rock is laid on them in the game, so every block matches the cliffs it fell from."""
import bpy, os, sys, numpy as np
OUT = os.environ.get('W2OUT', '/home/user/w2'); PH = '/home/user/dl/ph'
# name: (scan, which object by size, triangles, size in metres of its longest side)
SET = {'boulder8': ('namaqualand_boulder_03', 0, 2600, 1.3), 'boulder9': ('namaqualand_boulder_04', 0, 2600, 1.2), 'boulder10': ('namaqualand_boulder_06', 0, 2600, 1.2), 'boulder11': ('namaqualand_boulder_02', 0, 4200, 1.7), 'boulder12': ('boulder_01', 0, 3400, 1.3), 'boulder13': ('namaqualand_boulders_01', 0, 2200, 1.2), 'boulder14': ('namaqualand_boulders_01', 1, 2000, 1.2), 'boulder15': ('rock_09', 0, 1800, 1.3),
       'stone0': ('namaqualand_stones_01', 0, 150, 1.0), 'stone1': ('namaqualand_stones_01', 1, 150, 1.0), 'stone2': ('namaqualand_stones_01', 2, 150, 1.0), 'stone3': ('namaqualand_rocks_01', 0, 170, 1.0), 'stone4': ('namaqualand_rocks_01', 2, 170, 1.0),
       'slab0': ('rock_moss_set_01', 0, 1800, 1.6), 'slab1': ('rock_moss_set_01', 2, 1800, 1.5), 'slab2': ('rock_moss_set_02', 1, 1800, 1.4), 'slab3': ('rock_moss_set_02', 3, 1800, 1.4)}
R = {}; seen = {}
for nm, (slug, k, tris, size) in SET.items():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{PH}/{slug}/{slug}.gltf')
    ob = sorted([o for o in bpy.context.scene.objects if o.type == 'MESH'], key=lambda o: -max(o.dimensions)); o = ob[min(k, len(ob) - 1)]; bpy.context.view_layer.objects.active = o; [x.select_set(x is o) for x in bpy.context.scene.objects]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    m = o.modifiers.new('w', 'WELD'); m.merge_threshold = 1e-4; n = sum(len(p.vertices) - 2 for p in o.data.polygons); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1.0, tris / n); m = o.modifiers.new('t', 'TRIANGULATE')
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.array([v.co for v in me.vertices]); T = np.array([p.vertices[:] for p in me.polygons]); N = np.array([v.normal for v in me.vertices]); P = P[:, [0, 2, 1]] * [1, 1, -1]; N = N[:, [0, 2, 1]] * [1, 1, -1]
    s = size / (P.max(0) - P.min(0)).max(); P = P * s; c = (P.max(0) + P.min(0)) / 2; c[1] = P[:, 1].min() + .28 * (P[:, 1].max() - P[:, 1].min()); P -= c; R[nm + '_p'], R[nm + '_n'], R[nm + '_t'] = P, N, T; print('ROCK', nm, len(T), (P.max(0) - P.min(0)).round(2), flush=True)
np.savez(f'{OUT}/scans.npz', **R)
