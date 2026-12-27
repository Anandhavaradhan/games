"""Swap a car's procedural body for a TRELLIS mesh made from the concept art, keeping the game's wheel rig.

Run: /home/user/bvenv/bin/python tools/cars/trellis_swap.py c08 path/to/cXX_raw.glb [--front -y|+y] [--preview out.png]

The TRELLIS body is turned so its nose points +Y, scaled so its wheelbase matches the car class,
set on the ground, and the baked-in tyres are cut out; the game's spinning, steering wheels sit in
their place with a dark wheel-well liner behind them so the cut never shows daylight.
"""
import sys, os, math
import numpy as np
import bpy, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B
import specs

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
cid, src = args[0], args[1]
front = args[args.index('--front') + 1] if '--front' in args else '-y'
spec = specs.CARS[cid]

root = B.build_car(cid)
proc_body = bpy.data.objects[cid + '_body']
bpy.data.objects.remove(proc_body, do_unlink=True)

before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=src)
new = [o for o in bpy.data.objects if o not in before]
meshes = [o for o in new if o.type == 'MESH']
body = meshes[0]
M = body.matrix_world.copy()
for v in body.data.vertices:
    v.co = M @ v.co
body.parent = None
from mathutils import Matrix
body.matrix_world = Matrix.Identity(4)
for o in new:
    if o is not body:
        bpy.data.objects.remove(o, do_unlink=True)

V = np.array([v.co[:] for v in body.data.vertices])
if front == '-y':
    V[:, 0] *= -1; V[:, 1] *= -1  # turn 180 degrees about Z

# tyre contact patches -> wheel centres
zmin = V[:, 2].min()
low = V[V[:, 2] < zmin + 0.012 * (np.ptp(V[:, 1]))]
cent = {}
for sx in (-1, 1):
    for sy in (-1, 1):
        s = low[(np.sign(low[:, 0]) == sx) & (np.sign(low[:, 1]) == sy)]
        cent[(sx, sy)] = s[:, :2].mean(0)
wb_raw = np.mean([cent[(sx, 1)][1] - cent[(sx, -1)][1] for sx in (-1, 1)])
wb = {'rally': 2.56, 'gt3': 2.70, 'hyper': 2.72, 'formula': 3.55}[spec['cls']]
sc = wb / wb_raw
ymid = np.mean([c[1] for c in cent.values()])
V[:, 0] *= sc; V[:, 1] = (V[:, 1] - ymid) * sc; V[:, 2] = (V[:, 2] - zmin) * sc
for k in cent:
    cent[k] = np.array([cent[k][0] * sc, (cent[k][1] - ymid) * sc])

# tyre radius from the side silhouette: where the outer face drops below the sill around each wheel
r_t = spec['r'] * 1.1
xs = np.abs(V[:, 0])
ax = np.mean([abs(c[0]) for c in cent.values()])
side = V[xs > ax - 0.05]
yc = np.mean([c[1] for c in cent.values() if c[1] > 0])
win = side[np.abs(side[:, 1] - yc) < 0.9]
# radius = half the length of the run of y where the silhouette bottom sits near the ground
ys = np.linspace(yc - 0.9, yc + 0.9, 73)
bot = []
for y in ys:
    s = win[np.abs(win[:, 1] - y) < 0.02]
    bot.append(s[:, 2].min() if len(s) else 9)
bot = np.array(bot)
sill = np.median(side[np.abs(side[:, 1]) < 0.5][:, 2].min()) if len(side[np.abs(side[:, 1]) < 0.5]) else 0.3
run = ys[bot < 0.6 * sill]
if len(run) > 2:
    r_t = max(spec['r'], min(0.48, (run.max() - run.min()) / 2 * 1.05))
print('TRELLIS scale %.3f  wheelbase %.3f  r_t %.3f  sill %.3f  len %.2f wid %.2f hgt %.2f' % (
    sc, wb, r_t, sill, np.ptp(V[:, 1]), np.ptp(V[:, 0]), np.ptp(V[:, 2])))

for v, p in zip(body.data.vertices, V):
    v.co = p
body.data.update()

# cut the baked tyres out
tw = spec['tw_f'] * (r_t / spec['r'])
bm = bmesh.new(); bm.from_mesh(body.data)
kill = set()
for (sx, sy), c in cent.items():
    zc = r_t
    for f in bm.faces:
        p = f.calc_center_median()
        if np.sign(p.x) != sx or np.sign(p.y) != sy:
            continue
        if abs(p.x) < abs(c[0]) - tw * 0.5 - 0.03:
            continue
        if math.hypot(p.y - c[1], p.z - zc) < r_t * 1.02:
            kill.add(f)
bmesh.ops.delete(bm, geom=list(kill), context='FACES')
bm.to_mesh(body.data); bm.free()
print('cut faces', len(kill))

for mat in body.data.materials:
    mat.name = 'trellis_body'
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Roughness'].default_value = 0.42
        bsdf.inputs['Metallic'].default_value = 0.05
        bsdf.inputs['Coat Weight'].default_value = 0.5
        bsdf.inputs['Coat Roughness'].default_value = 0.05
        if '--tint' in args:
            # warm the generated texture toward the concept's paint (exported as the glTF base colour factor)
            tint = [float(v) for v in args[args.index('--tint') + 1].split(',')] + [1.0]
            link = bsdf.inputs['Base Color'].links[0] if bsdf.inputs['Base Color'].links else None
            if link:
                mix = mat.node_tree.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
                mix.inputs['Factor'].default_value = 1.0
                mat.node_tree.links.new(link.from_socket, mix.inputs[6])
                mix.inputs[7].default_value = tint
                mat.node_tree.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
body.name = cid + '_body'
body.parent = root
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.shade_smooth()

# wheel wells and wheels at the TRELLIS wheel centres
liner = bpy.data.materials.new('carbon_dark')
liner.use_nodes = True
liner.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.012, 0.012, 0.013, 1)
liner.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
liner.use_backface_culling = False
names = {(-1, 1): 'wheel_FL', (1, 1): 'wheel_FR', (-1, -1): 'wheel_RL', (1, -1): 'wheel_RR'}
for k, nm in names.items():
    c = cent[k]
    emp = bpy.data.objects[nm]
    xw = c[0] - k[0] * 0.0
    emp.location = (xw, c[1], r_t)
    for ch in emp.children:
        ch.scale = (r_t / spec['r'],) * 3
    # liner: an open drum from the car's middle out to the tyre's outer face
    x_in, x_out = 0.30, abs(xw) + tw * 0.5
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r_t * 1.06, depth=x_out - x_in,
                                        location=(k[0] * (x_in + x_out) / 2, c[1], r_t), rotation=(0, math.pi / 2, 0))
    cyl = bpy.context.active_object
    bm = bmesh.new(); bm.from_mesh(cyl.data)
    bm.faces.ensure_lookup_table()
    outer = [f for f in bm.faces if len(f.verts) > 4 and (f.calc_center_median().z * k[0]) > 0]
    # the cylinder is rotated, its local +Z is world -X (k=-1 side) or +X; drop the cap facing out
    caps = [f for f in bm.faces if len(f.verts) > 4]
    caps.sort(key=lambda f: (cyl.matrix_world @ f.calc_center_median()).x * k[0])
    bmesh.ops.delete(bm, geom=[caps[-1]], context='FACES')
    # keep only the upper part of the drum (the arch); the floor stays open
    low_f = [f for f in bm.faces if (cyl.matrix_world @ f.calc_center_median()).z < r_t * 0.55 and len(f.verts) == 4]
    bmesh.ops.delete(bm, geom=low_f, context='FACES')
    bm.to_mesh(cyl.data); bm.free()
    cyl.data.materials.append(liner)
    cyl.name = nm + '_well'
    mw = cyl.matrix_world.copy()
    cyl.parent = root
    cyl.matrix_world = mw

if '--out' in args:
    bpy.ops.export_scene.gltf(filepath=args[args.index('--out') + 1], export_format='GLB', export_apply=True, export_yup=True,
                              export_lights=False, export_cameras=False, export_materials='EXPORT')
else:
    B.export(cid)
if '--preview' in args:
    p = args[args.index('--preview') + 1]
    for v in ('front34', 'side'):
        B.preview(p.replace('.png', '_%s.png' % v), v, spec)
