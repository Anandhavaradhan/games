"""Fit a TRELLIS image-to-3D body (made from the concept art) to a game car.

The raw model's own wheels sit where the tyres touch the ground. This script turns the model
to face +Y, stretches it so those baked wheels land on the car's real wheel positions, cuts the
baked wheels out and puts the game's rotating wheels and headlamp markers in their place.

Run: /home/user/bvenv/bin/python tools/cars/build_trellis.py c07 raw.glb [--yaw 90] [--preview out.png --view front34,rear]
"""
import sys, os, math
import numpy as np
import bpy, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B
import carlib as L
import specs


def _verts(ob):
    m = ob.matrix_world
    return np.array([tuple(m @ v.co) for v in ob.data.vertices])


def _apply(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def load_body(raw):
    bpy.ops.import_scene.gltf(filepath=raw)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    for o in list(bpy.context.scene.objects):
        if o != ob and o.type != 'MESH':
            bpy.data.objects.remove(o)
    _apply(ob)
    ob.rotation_mode = 'XYZ'  # glTF imports use quaternions, which ignore rotation_euler
    return ob


def wheel_contacts(V):
    """Centre (x, y) of the four tyre contact patches: the vertices nearest the ground."""
    z0 = V[:, 2].min()
    H = V[:, 2].max() - z0
    low = V[V[:, 2] < z0 + 0.03 * H]
    out = {}
    for fx in (1, -1):
        for fy in (1, -1):
            g = low[(np.sign(low[:, 0]) == fx) & (np.sign(low[:, 1]) == fy)]
            if len(g) < 3:
                return None
            out[(fx, fy)] = g[:, :2].mean(axis=0)
    return out


def open_wheels(V):
    """Open-wheel cars: the tyres are the outermost parts of the body, so find them by width, not by height."""
    xm = np.abs(V[:, 0]).max()
    out = {}
    for fx in (1, -1):
        zr = V[:, 2] - V[:, 2].min(); H = zr.max()
        g = V[(V[:, 0] * fx > 0.80 * xm) & (zr > 0.22 * H) & (zr < 0.48 * H)]  # tyre shoulders, clear of the low front wing and the high rear wing
        if len(g) < 20:
            return None
        ys = np.sort(g[:, 1])
        k = int(np.argmax(np.diff(ys)))  # the biggest gap along the car splits front tyre from rear tyre
        cut = (ys[k] + ys[k + 1]) / 2
        for fy, sel in ((1, g[:, 1] > cut), (-1, g[:, 1] <= cut)):
            h = g[sel]
            out[(fx, fy)] = np.array([h[:, 0].mean(), (h[:, 1].min() + h[:, 1].max()) / 2])
    return out


def profile_wheels(V):
    """Closed-wheel cars: walk along the car's outer quarter; the tyres are the two stretches that touch the ground."""
    z0 = V[:, 2].min(); H = V[:, 2].max() - z0
    xm = np.abs(V[:, 0]).max()
    out = {}
    for fx in (1, -1):
        g = V[(V[:, 0] * fx > 0.45 * xm)]
        y0, y1 = g[:, 1].min(), g[:, 1].max()
        nb = int((y1 - y0) / 0.02) + 1
        idx = ((g[:, 1] - y0) / 0.02).astype(int)
        mz = np.full(nb, 9.0)
        np.minimum.at(mz, idx, g[:, 2] - z0)
        low = mz < 0.035 * H
        runs, k = [], 0
        while k < nb:
            if low[k]:
                j = k
                while j + 1 < nb and low[j + 1]:
                    j += 1
                runs.append((j - k + 1, k, j)); k = j + 1
            else:
                k += 1
        runs = sorted(runs, reverse=True)[:2]
        if len(runs) < 2:
            return None
        for n_, a, b in runs:
            yc = y0 + (a + b + 1) * 0.01
            sel = (np.abs(g[:, 1] - yc) < 0.02 * (b - a + 1) / 2 + 0.02) & (g[:, 2] - z0 < 0.035 * H)
            out[(fx, 1 if yc > 0 else -1)] = np.array([g[sel, 0].mean(), yc])
    return out if len(out) == 4 else None


def fit(cid, raw, yaw=0.0):
    B.reset()
    spec = specs.CARS[cid]
    mats = B.make_materials(spec['materials'])
    ob = load_body(raw)
    ob.rotation_euler = (0, 0, math.radians(yaw))
    _apply(ob)
    V = _verts(ob)
    ext = V.max(axis=0) - V.min(axis=0)
    if ext[0] > ext[1]:
        # the long axis must run along Y (forward)
        ob.rotation_euler = (0, 0, math.radians(90))
        _apply(ob)
        V = _verts(ob)
    # centre on the origin with the tyres on the ground, then size to the car's length
    c = (V.max(axis=0) + V.min(axis=0)) / 2
    ob.location = (-c[0], -c[1], -V[:, 2].min())
    _apply(ob)
    s = spec['len'] / (V[:, 1].max() - V[:, 1].min())
    ob.scale = (s, s, s)
    _apply(ob)
    V = _verts(ob)
    # stretch so the baked wheels sit on the real wheel positions
    pos = {name: (x, y) for name, (x, y), outward, front in spec['wheel_pos']()}
    want_wb = abs(pos['wheel_FL'][1] - pos['wheel_RL'][1])
    want_tr = abs(pos['wheel_FL'][0] - pos['wheel_FR'][0])
    wc = open_wheels(V) if spec['cls'] == 'formula' else (profile_wheels(V) if os.environ.get('PROFW') else wheel_contacts(V))
    if wc:
        fy = (wc[(1, 1)][1] + wc[(-1, 1)][1]) / 2
        ry = (wc[(1, -1)][1] + wc[(-1, -1)][1]) / 2
        tr = (wc[(1, 1)][0] - wc[(-1, 1)][0] + wc[(1, -1)][0] - wc[(-1, -1)][0]) / 2
        lo, hi = (0.6, 1.4) if spec['cls'] == 'formula' else (0.85, 1.18)
        if os.environ.get('FITCLIP'):  # a wider stretch for a model whose proportions came out off
            lo, hi = (float(v) for v in os.environ['FITCLIP'].split(','))
        sy = float(np.clip(want_wb / max(fy - ry, 0.5), lo, hi))
        sx = float(np.clip(want_tr / max(tr, 0.5), lo, hi))
        mid = (fy + ry) / 2
        ob.location = (0, -mid * sy + (pos['wheel_FL'][1] + pos['wheel_RL'][1]) / 2, 0)
        ob.scale = (sx, sy, (sx + sy) / 2)
        _apply(ob)
        print("FIT", cid, "stretch", round(sx, 3), round(sy, 3), "wc", {k: [round(float(a), 2) for a in v] for k, v in wc.items()})
    else:
        print('FIT', cid, 'no wheel contacts found; uniform scale only')
    # cut out the baked wheels
    r = spec['r']
    bm = bmesh.new(); bm.from_mesh(ob.data)
    kill = []
    targets = list(spec['wheel_pos']())
    if spec['cls'] == 'formula':
        # also cut the baked tyres where they actually ended up, in case the stretch could not line them up exactly
        baked = open_wheels(_verts(ob))
        if baked:
            for (fx, fy), (bx, by) in baked.items():
                targets.append(("baked", (bx, by), 0, fy > 0)); print("BAKED", fx, fy, round(float(bx), 2), round(float(by), 2))
    if os.environ.get('EXTRACUT'):
        # extra tyre cuts at the given positions along the car, for a baked tyre the stretch could not reach
        for yy in (float(v) for v in os.environ['EXTRACUT'].split(',')):
            for (nm, (x, y), outward, front) in list(spec['wheel_pos']()):
                if (y > 0) == (yy > 0):
                    targets.append(("extra", (x, yy), outward, front))
    for name, (x, y), outward, front in targets:
        tw = spec['tw_f'] if front else spec['tw_r']
        for f in bm.faces:
            p = f.calc_center_median()
            if np.sign(p.x) != np.sign(x):
                continue
            if spec['cls'] == 'formula':
                # open wheels: everything outboard of the tyre's inner face, around the hub, is baked tyre
                if abs(p.x) > abs(x) - tw / 2 - 0.12 and abs(p.y - y) < 1.4 * r and 0.08 < p.z < 2.3 * r:
                    kill.append(f)
                continue
            if abs(abs(p.x) - abs(x)) > tw / 2 + 0.06:
                continue
            if (p.y - y) ** 2 + (p.z - r) ** 2 < (r * 1.04) ** 2:
                kill.append(f)
    bmesh.ops.delete(bm, geom=list(set(kill)), context='FACES')
    bm.to_mesh(ob.data); bm.free()
    for poly in ob.data.polygons:
        poly.use_smooth = True
    # glossy clear coat on the body's own materials
    for m in ob.data.materials:
        if m and m.use_nodes and 'Principled BSDF' in m.node_tree.nodes:
            bsdf = m.node_tree.nodes['Principled BSDF']
            bsdf.inputs['Coat Weight'].default_value = 0.35
            bsdf.inputs['Coat Roughness'].default_value = 0.12
    root = bpy.data.objects.new(cid, None)
    bpy.context.scene.collection.objects.link(root)
    ob.name = cid + '_body'
    ob.parent = root
    for name, (x, y), outward, front in spec['wheel_pos']():
        emp = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(emp)
        emp.parent = root
        emp.location = (x, y, r)
        wp = L.Part()
        L.build_wheel(wp, r * (0.97 if (front and spec['cls'] == 'formula') else 1.0),
                      spec['tw_f'] if front else spec['tw_r'], spec['rim_style'], spec['spokes'], outward=outward,
                      sidewall=0.105 if spec['cls'] == 'formula' else 0.078)
        wp.to_object(name + '_mesh', mats, parent=emp, smooth_angle=40)
    # headlamp markers sit on the front face, at the spec's lamp height and spread
    V = _verts(ob)
    for k, (x, y, z) in enumerate(spec.get('headlamps', [])):
        near = V[(np.abs(V[:, 0] - x) < 0.12) & (np.abs(V[:, 2] - z) < 0.12)]
        yy = near[:, 1].max() if len(near) else y
        e = bpy.data.objects.new('headlamp_%d' % k, None)
        bpy.context.scene.collection.objects.link(e)
        e.parent = root
        e.location = (x, yy + 0.02, z)
    return root


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    cid, raw = args[0], args[1]
    yaw = float(args[args.index('--yaw') + 1]) if '--yaw' in args else 0.0
    fit(cid, raw, yaw)
    B.export(cid)
    if '--preview' in args:
        p = args[args.index('--preview') + 1]
        views = args[args.index('--view') + 1].split(',') if '--view' in args else ['front34']
        for v in views:
            B.preview(p.replace('.png', '_%s.png' % v), v, specs.CARS[cid])
