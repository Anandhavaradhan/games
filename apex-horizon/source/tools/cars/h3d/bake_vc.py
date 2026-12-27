"""Turn a vertex-coloured PLY into a textured GLB (UV unwrap + bake vertex colours to a 2K texture).
usage: bvenv/bin/python bake_vc.py in.ply out.glb [texsize]
"""
import sys, bpy
inp, out = sys.argv[1], sys.argv[2]
size = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.ply_import(filepath=inp)
ob = bpy.context.selected_objects[0]
bpy.context.view_layer.objects.active = ob
import math
ob.rotation_euler = (math.radians(90), 0, 0)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
col_name = me.color_attributes[0].name
tf = int(sys.argv[5]) if len(sys.argv) > 5 else 110000
if len(me.polygons) > tf:
    md = ob.modifiers.new('dec', 'DECIMATE'); md.ratio = tf / len(me.polygons)
    bpy.ops.object.modifier_apply(modifier='dec')
    me = ob.data
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.002)
bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new(ob.name + '_col', size, size)
mat = bpy.data.materials.new('body'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = col_name
em = nt.nodes.new('ShaderNodeEmission')
outn = nt.nodes['Material Output']
nt.links.new(ca.outputs['Color'], em.inputs['Color'])
nt.links.new(em.outputs['Emission'], outn.inputs['Surface'])
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
nt.nodes.active = tex
me.materials.append(mat)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
sc.render.bake.margin = 8
bpy.ops.object.bake(type='EMIT')
# final material: the baked texture drives the base colour
for l in list(outn.inputs['Surface'].links):
    nt.links.remove(l)
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
nt.links.new(bsdf.outputs['BSDF'], outn.inputs['Surface'])
bsdf.inputs['Roughness'].default_value = 0.42
bsdf.inputs['Metallic'].default_value = 0.0
glow = sys.argv[4] if len(sys.argv) > 4 else ''
if glow:
    import numpy as np, colorsys
    hc, hw = [float(x) for x in glow.split(',')]
    px = np.array(img.pixels[:]).reshape(-1, 4)
    r, g, b = px[:, 0], px[:, 1], px[:, 2]
    mx = px[:, :3].max(1); mn = px[:, :3].min(1); sat = (mx - mn) / np.maximum(mx, 1e-4)
    # hue in degrees
    d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    dh = np.minimum(np.abs(h - hc), 360 - np.abs(h - hc))
    k = np.clip((sat - 0.45) / 0.25, 0, 1) * np.clip((mx - 0.25) / 0.25, 0, 1) * (dh < hw)
    e = np.zeros_like(px); e[:, :3] = px[:, :3] * k[:, None]; e[:, 3] = 1
    eimg = bpy.data.images.new(ob.name + '_glow', size, size); eimg.pixels[:] = e.ravel()
    eimg.filepath_raw = out.replace('.glb', '_glow.png'); eimg.file_format = 'PNG'; eimg.save()
    et = nt.nodes.new('ShaderNodeTexImage'); et.image = eimg
    nt.links.new(et.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = 4.0
    print('glow texels', int((k > 0.5).sum()))
img.filepath_raw = out.replace('.glb', '_tex.png'); img.file_format = 'PNG'; img.save()
me.color_attributes.remove(me.color_attributes[col_name])
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=False, export_image_format='AUTO')
print('baked', out)
