"""Turns Poly Haven CC0 photo-scanned models into game-ready trackside props (LOD0 + LOD1 in one .glb).
Run: /home/user/bvenv/bin/python tools/scenery/build_props.py [names...]
Sources are downloaded to /home/user/dl/ph2/<slug>/<slug>_1k.gltf (see LICENSES.md)."""
import os, sys
import numpy as np
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'scenery', 'props')
DL = '/home/user/dl/ph2'

# name: (slug, node-name filter or None, LOD0 tris, LOD1 tris, origin: 'base' sits on y=0, 'centre' is centred)
PROPS = {
    'barrier_jersey': ('concrete_road_barrier', None, 2400, 500, 'base'),
    'barrier_jersey2': ('concrete_road_barrier_02', None, 2000, 400, 'base'),
    'boulder_a': ('namaqualand_boulder_02', None, 2600, 500, 'centre'),
    'boulder_b': ('namaqualand_boulder_03', None, 2600, 500, 'centre'),
    'boulder_c': ('namaqualand_boulder_04', None, 2600, 500, 'centre'),
    'boulder_d': ('namaqualand_boulder_05', None, 1800, 400, 'centre'),
    'rock_s_a': ('namaqualand_rocks_01', '_a', 700, 160, 'centre'),
    'rock_s_b': ('namaqualand_rocks_01', '_b', 700, 160, 'centre'),
    'rock_s_c': ('namaqualand_rocks_01', '_c', 700, 160, 'centre'),
    'rock_s_d': ('namaqualand_rocks_01', '_d', 700, 160, 'centre'),
    'stones': ('namaqualand_stones_01', None, 1500, 300, 'centre'),
    'rubble': ('sand_rocks_small_01', None, 5000, 900, 'base'),
    'rock_face': ('rock_face_01', None, 5000, 1000, 'base'),
    'rock_face2': ('rock_face_02', None, 5000, 1000, 'base'),
    'cliff_block': ('namaqualand_cliff_01', None, 7000, 1400, 'base'),
    'scrub_a': ('wild_rooibos_bush', '_a', 7000, 1400, 'base'),
    'scrub_b': ('wild_rooibos_bush', '_b', 7000, 1400, 'base'),
    'scrub_c': ('wild_rooibos_bush', '_c', 7000, 1400, 'base'),
    'fern2_a': ('fern_02', '_a', 4000, 800, 'base'),
    'fern2_b': ('fern_02', '_b', 4000, 800, 'base'),
    'rock_moss': ('rock_moss_set_01', None, 3000, 600, 'centre'),
    'stump': ('tree_stump_01', None, 2400, 500, 'base'),
    'roots': ('root_cluster_01', None, 3000, 600, 'base'),
    'log': ('dead_tree_trunk', None, 3000, 600, 'base'),
    'coast_rocks': ('coast_rocks_01', None, 4000, 800, 'base'),
    'coast_cliff': ('coastal_cliff_01', None, 8000, 1600, 'base'),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def decimated_copy(ob, target, name):
    c = ob.copy(); c.data = ob.data.copy(); bpy.context.scene.collection.objects.link(c)
    bpy.ops.object.select_all(action='DESELECT'); c.select_set(True); bpy.context.view_layer.objects.active = c
    t = tris(c)
    if t > target:
        mod = c.modifiers.new('dec', 'DECIMATE'); mod.ratio = target / t
        bpy.ops.object.modifier_apply(modifier='dec')
    for p in c.data.polygons:
        p.use_smooth = True
    c.name = name
    return c


def build(name):
    slug, filt, t0, t1, origin = PROPS[name]
    reset()
    bpy.ops.import_scene.gltf(filepath=os.path.join(DL, slug, f'{slug}_1k.gltf'))
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and (filt is None or o.name.endswith(filt))]
    # some sets ship extra LODs: keep only the most detailed
    lod0 = [o for o in obs if 'LOD0' in o.name]
    if lod0:
        obs = lod0
    for o in list(bpy.context.scene.objects):
        if o not in obs:
            bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.parent = None
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    co = np.array([v.co[:] for v in ob.data.vertices])
    lo, hi = co.min(0), co.max(0)
    c = (lo + hi) / 2
    if origin == 'base':
        c[2] = lo[2]
    for v in ob.data.vertices:
        v.co = np.array(v.co[:]) - c
    a = decimated_copy(ob, t0, 'LOD0')
    b = decimated_copy(ob, t1, 'LOD1')
    bpy.data.objects.remove(ob)
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{name}.glb'), export_format='GLB', export_yup=True,
                              export_apply=True, use_selection=False, export_image_format='AUTO')
    print('built', name, slug, tris(a), tris(b), 'size', np.round(hi - lo, 2))


if __name__ == '__main__':
    names = sys.argv[1:] or list(PROPS)
    for n in names:
        if os.path.exists(os.path.join(DL, PROPS[n][0], f'{PROPS[n][0]}_1k.gltf')):
            build(n)
        else:
            print('missing source', n)
