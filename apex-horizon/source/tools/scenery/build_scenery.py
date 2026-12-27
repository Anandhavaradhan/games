"""Generates the trackside trees, plants and rocks as glTF (LOD0 cards + LOD1 crossed impostor).
Run: /home/user/bvenv/bin/python tools/scenery/build_scenery.py [types...]
Bark textures and the boulder are CC0 from Poly Haven; foliage cards are painted by cards.py."""
import math, os, random, sys
import numpy as np
import bpy, bmesh

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(ROOT, 'assets', 'scenery', 'tex')
OUT = os.path.join(ROOT, 'assets', 'scenery')
DL = '/home/user/dl/ph'


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def img(name):
    p = os.path.join(TEX, name)
    i = bpy.data.images.load(p, check_existing=True)
    return i


def mat_bark(name, diff, nor, tint=(1, 1, 1), scale=(1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage'); t.image = img(diff)
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
    Lk.new(t.outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = (*tint, 1)
    Lk.new(mix.outputs[2], b.inputs['Base Color'])
    n = N.new('ShaderNodeTexImage'); n.image = img(nor); n.image.colorspace_settings.name = 'Non-Color'
    nm = N.new('ShaderNodeNormalMap'); Lk.new(n.outputs['Color'], nm.inputs['Color']); Lk.new(nm.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Specular IOR Level'].default_value = 0.2
    m['emit_src'] = mix.name
    return m


def mat_card(name, tex, tint=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage'); t.image = img(tex)
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1.0
    Lk.new(t.outputs['Color'], mix.inputs[6]); mix.inputs[7].default_value = (*tint, 1)
    Lk.new(mix.outputs[2], b.inputs['Base Color'])
    gt = N.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.5
    Lk.new(t.outputs['Alpha'], gt.inputs[0]); Lk.new(gt.outputs[0], b.inputs['Alpha'])
    b.inputs['Roughness'].default_value = 0.85
    b.inputs['Specular IOR Level'].default_value = 0.25
    m['emit_src'] = mix.name; m['alpha_src'] = gt.name
    return m


def to_impostor_shading(m, on):
    """Swap a material to flat albedo emission (for baking the LOD1 impostor) and back."""
    nt = m.node_tree; N = nt.nodes; Lk = nt.links
    out = N['Material Output']
    if on:
        em = N.new('ShaderNodeEmission'); em.name = 'imp_em'
        Lk.new(N[m['emit_src']].outputs[2], em.inputs['Color'])
        sh = em
        if 'alpha_src' in m:
            tr = N.new('ShaderNodeBsdfTransparent'); tr.name = 'imp_tr'
            mx = N.new('ShaderNodeMixShader'); mx.name = 'imp_mx'
            Lk.new(N[m['alpha_src']].outputs[0], mx.inputs[0])
            Lk.new(tr.outputs[0], mx.inputs[1]); Lk.new(em.outputs[0], mx.inputs[2])
            sh = mx
        Lk.new(sh.outputs[0], out.inputs['Surface'])
    else:
        for nm in ('imp_em', 'imp_tr', 'imp_mx'):
            if nm in N:
                N.remove(N[nm])
        Lk.new(N['Principled BSDF'].outputs[0], out.inputs['Surface'])


class Mesh:
    def __init__(self):
        self.V = []; self.F = []; self.UV = []; self.M = []; self.mats = []

    def mat(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def quad(self, p0, p1, p2, p3, m, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        i = len(self.V)
        self.V += [tuple(p0), tuple(p1), tuple(p2), tuple(p3)]
        self.F.append((i, i + 1, i + 2, i + 3)); self.UV.append(uv); self.M.append(self.mat(m))

    def strip(self, rows, m, vscale=1.0, urep=1.0):
        """rows: list of lists of points (rings or ribbons); builds quads between consecutive rows."""
        cen = [np.mean(np.array(r[:-1]), axis=0) for r in rows]
        acc = [0.0]
        for a in range(len(rows) - 1):
            acc.append(acc[-1] + float(np.linalg.norm(cen[a + 1] - cen[a])))
        tot = max(acc[-1], 1e-6)
        for a in range(len(rows) - 1):
            r0, r1 = rows[a], rows[a + 1]
            n = len(r0)
            for k in range(n - 1):
                u0, u1 = k / (n - 1) * urep, (k + 1) / (n - 1) * urep
                v0, v1 = acc[a] / tot * vscale, acc[a + 1] / tot * vscale
                self.quad(r0[k], r0[k + 1], r1[k + 1], r1[k], m, ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))

    def obj(self, name):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        vs = [bm.verts.new(v) for v in self.V]
        uvl = bm.loops.layers.uv.new()
        for f, uv, mi in zip(self.F, self.UV, self.M):
            try:
                face = bm.faces.new([vs[i] for i in f])
            except ValueError:
                continue
            face.material_index = mi
            face.smooth = True
            for lp, (u, v) in zip(face.loops, uv):
                lp[uvl].uv = (u, v)
        bm.to_mesh(me); bm.free()
        for m in self.mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


def trunk(M, mat, pts, radii, sides=10, vrep=0.5):
    rows = []
    P = np.array(pts)
    for i, (p, r) in enumerate(zip(P, radii)):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d = d / np.linalg.norm(d)
        a = np.cross(d, [0, 1, 0]) if abs(d[1]) < 0.9 else np.cross(d, [1, 0, 0]); a /= np.linalg.norm(a)
        b = np.cross(d, a)
        rows.append([p + r * (math.cos(t) * a + math.sin(t) * b) for t in np.linspace(0, 2 * math.pi, sides + 1)])
    length = sum(np.linalg.norm(P[i + 1] - P[i]) for i in range(len(P) - 1))
    M.strip(rows, mat, vscale=length * vrep, urep=max(1.0, round(radii[0] * 3.0)))


def card(M, mat, base, direction, length, width, roll=0.0, droop=0.0, segs=3):
    """A bent foliage card from base along direction (horizontal unit vector), u along length."""
    d = np.array(direction, float); d /= np.linalg.norm(d)
    side = np.cross([0, 0, 1], d); side /= np.linalg.norm(side)
    up = np.cross(d, side)
    s2 = side * math.cos(roll) + up * math.sin(roll)
    rows = []
    for i in range(segs + 1):
        t = i / segs
        c = np.array(base) + d * length * t + np.array([0, 0, -droop * length * t * t])
        rows.append([c - s2 * width / 2, c + s2 * width / 2])
    # strip expects rows along v; we want u along length -> build quads manually
    for i in range(segs):
        a0, a1 = rows[i], rows[i + 1]
        u0, u1 = i / segs, (i + 1) / segs
        M.quad(a0[0], a1[0], a1[1], a0[1], mat, ((u0, 0), (u1, 0), (u1, 1), (u0, 1)))


def radius_of(z, H, r0, r1):
    return r0 + (r1 - r0) * (z / H)


def conifer(M, bark, fol, H, r0, crown0, step, maxlen, droop, n_rng=(5, 7), seed=1, flare=1.0, r_top=0.04):
    random.seed(seed)
    zs = [0.0, 0.4, 1.0, 1.8, 3.0] + list(np.linspace(4.6, H, 11))
    trunk(M, bark, [(0, 0, z) for z in zs], [radius_of(z, H, r0, r_top) * (1 + flare * 0.32 * math.exp(-z / 1.6)) for z in zs])
    z = crown0
    while z < H - 0.3:
        n = random.randint(*n_rng)
        a0 = random.uniform(0, 2 * math.pi)
        f = (H - z) / (H - crown0)
        for k in range(n):
            a = a0 + 2 * math.pi * k / n + random.uniform(-0.2, 0.2)
            L = (0.45 + maxlen * f ** 1.05) * random.uniform(0.85, 1.12)
            r = radius_of(z, H, r0, r_top)
            base = (math.cos(a) * r * 0.6, math.sin(a) * r * 0.6, z)
            dvec = (math.cos(a), math.sin(a), 0.0)
            card(M, fol, base, dvec, L, L * 0.5, roll=random.uniform(-0.15, 0.15), droop=droop)
            card(M, fol, (base[0], base[1], base[2] + 0.05), dvec, L * 0.92, L * 0.42, roll=1.25 * random.choice((1, -1)), droop=droop)
            # fuller crowns, as in the photographic forest: a third card crossed the other way, and side sprays
            card(M, fol, (base[0], base[1], base[2] + 0.1), dvec, L * 0.85, L * 0.5, roll=-0.65 * random.choice((1, -1)), droop=droop * 1.2)
            for sgn in (1, -1):
                a2 = a + sgn * random.uniform(0.35, 0.6)
                b2 = (base[0] + math.cos(a) * L * 0.35, base[1] + math.sin(a) * L * 0.35, z - 0.1)
                card(M, fol, b2, (math.cos(a2), math.sin(a2), 0.0), L * 0.55, L * 0.38, roll=random.uniform(-0.5, 0.5), droop=droop * 1.4)
        z += step * random.uniform(0.85, 1.15)
    # leader
    for k in range(3):
        a = k * 2 * math.pi / 3
        card(M, fol, (0, 0, H - 1.2), (math.cos(a) * 0.25, math.sin(a) * 0.25, 0), 0.8, 0.5, roll=1.5, droop=-1.0)


def build_tree_pine(): 
    bark = mat_bark('bark_pine', 'pine_bark_diff_1k.jpg', 'pine_bark_nor_gl_1k.jpg')
    fol = mat_card('fol_pine', 'pine_branch.png', (0.95, 1.0, 0.95))
    M = Mesh(); conifer(M, bark, fol, 24.0, 0.40, 2.4, 0.50, 4.4, 0.30, n_rng=(6, 8), seed=11)
    return M, 24.0, 9.5


def build_tree_redwood():
    bark = mat_bark('bark_redwood', 'metasequoia_bark_diff_2k.jpg', 'metasequoia_bark_nor_gl_2k.jpg', tint=(1.0, 0.92, 0.88))  # Poly Haven dawn-redwood scan, CC0
    fol = mat_card('fol_redwood', 'redwood_branch.png', (0.85, 0.95, 0.85))
    M = Mesh(); conifer(M, bark, fol, 60.0, 1.7, 27.0, 0.95, 5.2, 0.5, n_rng=(6, 8), seed=12, flare=3.0, r_top=0.35)
    return M, 60.0, 11.0


def build_tree_pine_med():
    random.seed(13)
    bark = mat_bark('bark_stone', 'pine_bark_diff_1k.jpg', 'pine_bark_nor_gl_1k.jpg', tint=(1.05, 0.95, 0.85))
    fol = mat_card('fol_stone', 'stonepine_branch.png')
    M = Mesh()
    pts = [(0.3 * math.sin(z * 0.3), 0, z) for z in np.linspace(0, 8.0, 10)]
    trunk(M, bark, pts, [0.36 - 0.03 * z for z in np.linspace(0, 8.0, 10)])
    # limbs
    for k in range(5):
        a = k * 2 * math.pi / 5 + 0.4
        p0 = np.array(pts[-3]); p1 = p0 + np.array([math.cos(a) * 2.6, math.sin(a) * 2.6, 2.2])
        trunk(M, bark, [p0, (p0 + p1) / 2 + [0, 0, 0.3], p1], [0.16, 0.11, 0.06], sides=6)
    # umbrella canopy: layers of near-horizontal cards on a dome
    for i in range(300):
        a = random.uniform(0, 2 * math.pi); r = 5.2 * math.sqrt(random.random())
        z = 9.2 + 2.0 * (1 - (r / 5.2) ** 2) + random.uniform(-0.9, 0.6)
        base = (math.cos(a) * r * 0.75, math.sin(a) * r * 0.75, z)
        card(M, fol, base, (math.cos(a + random.uniform(-0.6, 0.6)), math.sin(a + random.uniform(-0.6, 0.6)), 0), random.uniform(1.6, 2.4), 1.0, roll=random.uniform(-0.9, 0.9), droop=0.15)
    return M, 12.5, 11.0


def build_tree_cypress():
    # Italian cypress: a dense green spindle (solid core with clumpy relief) wrapped in packed foliage cards,
    # so it reads as one dark flame from far away and stays leafy close up
    random.seed(14)
    bark = mat_bark('bark_cyp', 'bark_brown_02_diff_1k.jpg', 'bark_brown_02_nor_gl_1k.jpg')
    core = mat_bark('core_cyp', 'cypress_core.jpg', 'cypress_core_nor.jpg')
    fol = mat_card('fol_cyp', 'cypress_dense.png')
    M = Mesh()
    trunk(M, bark, [(0, 0, z) for z in np.linspace(0, 2.0, 3)], [0.24, 0.2, 0.16], sides=8)
    H = 16.0; R0 = 1.3
    def R(z):
        t = min(max(z / H, 0.0), 1.0)
        return R0 * max(0.0, math.sin(math.pi * min(1.0, 0.12 + 0.88 * t ** 0.9))) ** 0.7
    # clumpy displacement: a few random lobes around and along the spindle
    lobes = [(random.uniform(0, 2 * math.pi), random.uniform(0.9, H), random.uniform(0.6, 1.4), random.uniform(0.08, 0.2)) for _ in range(70)]
    def disp(a, z):
        v = 0.0
        for la, lz, lh, amp in lobes:
            da = math.atan2(math.sin(a - la), math.cos(a - la))
            v += amp * math.exp(-(da / 0.55) ** 2 - ((z - lz) / lh) ** 2)
        return v
    zs = np.linspace(0.7, H, 44); nseg = 24
    rows = []
    for z in zs:
        r = R(z) * 0.8
        rows.append([np.array([math.cos(a) * r * (1 + disp(a % (2 * math.pi), z)), math.sin(a) * r * (1 + disp(a % (2 * math.pi), z)), z]) for a in np.linspace(0, 2 * math.pi, nseg + 1)])
    rows[-1] = [np.array([0, 0, H + 0.15])] * (nseg + 1)
    M.strip(rows, core, vscale=H / 2.6, urep=3.0)
    # bottom cap
    for k in range(nseg):
        M.quad(rows[0][k], rows[0][k], rows[0][k + 1], np.array([0, 0, 0.7]), core)
    # foliage cards hugging the surface, tilted slightly outward at the top
    for i in range(260):
        z = 0.9 + (H - 1.6) * random.random() ** 0.85
        a = random.uniform(0, 2 * math.pi)
        r = R(z) * (0.78 + 0.12 * random.random())
        n = np.array([math.cos(a), math.sin(a), 0.0])
        yaw = random.uniform(-0.6, 0.6)
        t = np.array([-math.sin(a + yaw), math.cos(a + yaw), 0.0])
        w = max(0.5, 1.15 * R(z) / R0 + 0.35) * random.uniform(0.85, 1.15)
        h = w * random.uniform(1.3, 1.7)
        c = n * r
        c[2] = z
        lean = n * h * 0.22
        p0 = c - t * w / 2 - [0, 0, h * 0.45]; p1 = c + t * w / 2 - [0, 0, h * 0.45]
        p2 = c + t * w / 2 + [0, 0, h * 0.55] + lean; p3 = c - t * w / 2 + [0, 0, h * 0.55] + lean
        M.quad(p0, p1, p2, p3, fol)
    return M, H + 0.2, 3.4


def build_tree_palm():
    random.seed(15)
    bark = mat_bark('bark_palm', 'palm_tree_bark_diff_1k.jpg', 'palm_tree_bark_nor_gl_1k.jpg')
    fol = mat_card('fol_palm', 'palm_frond.png')
    M = Mesh()
    H = 13.5
    pts = [(0.9 * (z / H) ** 2, 0, z) for z in np.linspace(0, H, 14)]
    trunk(M, bark, pts, [0.30 - 0.08 * (z / H) for z in np.linspace(0, H, 14)], sides=10, vrep=0.35)
    top = np.array(pts[-1])
    for k in range(15):
        a = k * 2 * math.pi / 15 + random.uniform(-0.15, 0.15)
        d = np.array([math.cos(a), math.sin(a), 0])
        rise = random.uniform(0.3, 1.0)
        L = random.uniform(4.2, 5.4)
        side = np.cross([0, 0, 1], d)
        segs = 8
        rows = []
        for i in range(segs + 1):
            t = i / segs
            c = top + d * L * t + np.array([0, 0, rise * 2.2 * t - 3.4 * t * t])
            w = 1.3 * math.sin(math.pi * min(1, t * 1.05 + 0.05)) ** 0.5 + 0.15
            sv = side * math.cos(0.35) + np.array([0, 0, 1]) * math.sin(0.35)
            rows.append((c - sv * w / 2, c + sv * w / 2))
        for i in range(segs):
            u0, u1 = i / segs, (i + 1) / segs
            M.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1], fol, ((u0, 0), (u1, 0), (u1, 1), (u0, 1)))
    return M, H + 1.5, 10.0


def build_fern():
    random.seed(16)
    fol = mat_card('fol_fern', 'fern_frond.png')
    M = Mesh()
    for k in range(14):
        a = k * 2 * math.pi / 14 + random.uniform(-0.2, 0.2)
        d = np.array([math.cos(a), math.sin(a), 0]); side = np.cross([0, 0, 1], d)
        L = random.uniform(1.2, 1.6); segs = 5; rows = []
        for i in range(segs + 1):
            t = i / segs
            c = d * L * t * 0.9 + np.array([0, 0, 1.5 * t - 1.0 * t * t])
            rows.append((c - side * 0.3, c + side * 0.3))
        for i in range(segs):
            u0, u1 = i / segs, (i + 1) / segs
            M.quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1], fol, ((u0, 0), (u1, 0), (u1, 1), (u0, 1)))
    return M, 0.8, 2.0


def build_bush_dry():
    random.seed(17)
    fol = mat_card('fol_bush', 'bush_dry.png')
    M = Mesh()
    for k in range(9):
        a = k * math.pi / 9 + random.uniform(-0.1, 0.1)
        t = np.array([math.cos(a), math.sin(a), 0]) * 1.0
        h = 1.2 * random.uniform(0.85, 1.1)
        o = np.array([random.uniform(-0.15, 0.15), random.uniform(-0.15, 0.15), -0.05])
        M.quad(o - t, o + t, o + t + [0, 0, h], o - t + [0, 0, h], fol)
    return M, 1.2, 2.0


def build_rock():
    """Poly Haven boulder_01, decimated, centred, unit-ish radius."""
    bpy.ops.import_scene.gltf(filepath=os.path.join(DL, 'boulder_01', 'boulder_01.gltf'))
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    mod = ob.modifiers.new('dec', 'DECIMATE'); mod.ratio = min(1.0, 1400 / max(1, tris))
    bpy.ops.object.modifier_apply(modifier='dec')
    co = np.array([v.co[:] for v in ob.data.vertices])
    c = (co.max(0) + co.min(0)) / 2; ext = (co.max(0) - co.min(0)).max() / 2
    for v in ob.data.vertices:
        v.co = (np.array(v.co[:]) - c) / ext * 1.15
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.name = 'LOD0'
    return ob


def impostor(ob, H, W, name, res=512):
    """Bake a flat-albedo side view of the LOD0 and build two crossed quads (LOD1)."""
    sc = bpy.context.scene
    for m in ob.data.materials:
        to_impostor_shading(m, True)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.device = 'CPU'
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = res; sc.render.resolution_y = res
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    size = max(H, W) * 1.04
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = size
    co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
    co.location = (0, -100, size / 2); co.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = co
    if sc.world is None:
        sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
    path = os.path.join(TEX, f'{name}_imp.png')
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for m in ob.data.materials:
        to_impostor_shading(m, False)
    bpy.data.objects.remove(co)
    m = mat_card(f'{name}_imp', f'{name}_imp.png')
    M = Mesh()
    for a in (0.0, math.pi / 2):
        t = np.array([math.cos(a), math.sin(a), 0]) * size / 2
        M.quad(-t, t, t + [0, 0, size], -t + [0, 0, size], m, ((0, 0), (1, 0), (1, 1), (0, 1)))
    return M.obj('LOD1')


TREES = {'tree_pine': build_tree_pine, 'tree_redwood': build_tree_redwood, 'tree_pine_med': build_tree_pine_med,
         'tree_cypress': build_tree_cypress, 'tree_palm': build_tree_palm, 'fern': build_fern, 'bush_dry': build_bush_dry}


def export(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{name}.glb'), export_format='GLB', export_yup=True,
                              export_apply=True, use_selection=False, export_image_format='AUTO')


def main(types):
    for name in types:
        reset()
        if name == 'rock':
            build_rock()
        else:
            M, H, W = TREES[name]()
            ob = M.obj('LOD0')
            if name.startswith('tree_'):
                impostor(ob, H, W, name)
        export(name)
        print('built', name)


if __name__ == '__main__':
    main(sys.argv[1:] or ['rock'] + list(TREES))
