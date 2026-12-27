"""Build Apex Horizon 170 cars in Blender and export GLB to assets/cars/.
Run: /home/user/bvenv/bin/python tools/cars/build.py c04 [--preview out.png --view front34|side|rear]
"""
import sys, os, math, importlib
import numpy as np
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carlib as L
import specs
importlib.reload(L); importlib.reload(specs)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

def srgb_to_lin(c):
    return tuple(((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c)

def make_materials(d):
    """d: material name -> dict(color, metal, rough, emit, emit_strength, alpha)"""
    mats = {}
    for name, p in d.items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        col = p.get('color', (0.5, 0.5, 0.5))
        bsdf.inputs['Base Color'].default_value = (*col, 1.0)
        bsdf.inputs['Metallic'].default_value = p.get('metal', 0.0)
        bsdf.inputs['Roughness'].default_value = p.get('rough', 0.5)
        if 'spec' in p:
            bsdf.inputs['Specular IOR Level'].default_value = p['spec']
        if 'coat' in p:
            bsdf.inputs['Coat Weight'].default_value = p['coat']
            bsdf.inputs['Coat Roughness'].default_value = 0.04
        if 'emit' in p:
            bsdf.inputs['Emission Color'].default_value = (*p['emit'], 1.0)
            bsdf.inputs['Emission Strength'].default_value = p.get('emit_strength', 4.0)
        mats[name] = m
    return mats

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def build_car(cid):
    reset()
    spec = specs.CARS[cid]
    mats = make_materials(spec['materials'])
    root = bpy.data.objects.new(cid, None)
    bpy.context.scene.collection.objects.link(root)
    body = L.Part()
    spec['build'](body, spec)
    ob = body.to_object(cid + '_body', mats, parent=root)
    # wheels
    for name, (x, y), outward, front in spec['wheel_pos']():
        emp = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(emp)
        emp.parent = root
        emp.location = (x, y, spec['r'])
        wp = L.Part()
        L.build_wheel(wp, spec['r'] * (0.97 if (front and spec['cls'] == 'formula') else 1.0),
                      spec['tw_f'] if front else spec['tw_r'], spec['rim_style'], spec['spokes'], outward=outward,
                      sidewall=0.105 if spec['cls'] == 'formula' else 0.078)
        wo = wp.to_object(name + '_mesh', mats, parent=emp, smooth_angle=40)
    # headlamp markers (Godot adds spot lights here)
    for k, (x, y, z) in enumerate(spec.get('headlamps', [])):
        e = bpy.data.objects.new('headlamp_%d' % k, None)
        bpy.context.scene.collection.objects.link(e)
        e.parent = root
        e.location = (x, y, z)
    return root

def export(cid):
    out = os.path.join(ROOT, 'assets', 'cars', cid + '.glb')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True,
                              export_lights=False, export_cameras=False, export_materials='EXPORT')
    print('EXPORTED', out, os.path.getsize(out))

def preview(path, view, spec):
    scn = bpy.context.scene
    scn.render.engine = 'CYCLES'
    scn.cycles.samples = 24
    scn.cycles.use_denoising = True
    scn.render.resolution_x, scn.render.resolution_y = 960, 540
    scn.view_settings.view_transform = 'AgX'
    world = bpy.data.worlds.new('w'); scn.world = world; world.use_nodes = True
    nt = world.node_tree
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(os.path.join(ROOT, 'assets/sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr'))
    nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color'])
    nt.nodes['Background'].inputs['Strength'].default_value = 1.0
    # ground
    bpy.ops.mesh.primitive_plane_add(size=600)
    g = bpy.context.active_object
    gm = bpy.data.materials.new('ground'); gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.22, 0.22, 0.23, 1)
    gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7
    g.data.materials.append(gm)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), 0, math.radians(140))
    scn.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scn.collection.objects.link(cam); scn.camera = cam
    Lc = spec['len']
    views = {
        'front34': ((3.7, 4.7, 1.0), (0.0, 0.35, 0.5), 40),
        'side': ((9.5, 0.0, 0.8), (0.0, 0.0, 0.6), 34),
        'rear': ((-1.2, -7.0, 2.1), (0.0, -0.2, 0.55), 36),
        'top': ((0.01, 0.0, 9.0), (0.0, 0.0, 0.0), 40),
        'front': ((0.0, 7.0, 0.7), (0.0, 0.0, 0.55), 24),
    }
    loc, tgt, fov = views[view]
    cam.location = loc
    d = np.array(tgt) - np.array(loc)
    cam.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(d[0], -d[1]) + math.pi)
    cam.rotation_euler[2] = math.atan2(-d[0], d[1])
    cam.data.angle = math.radians(fov)
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('PREVIEW', path)

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    cid = args[0]
    build_car(cid)
    if '--preview' in args:
        p = args[args.index('--preview') + 1]
        views = args[args.index('--view') + 1].split(',') if '--view' in args else ['front34']
        export(cid)
        for v in views:
            preview(p.replace('.png', '_%s.png' % v), v, specs.CARS[cid])
    else:
        export(cid)
