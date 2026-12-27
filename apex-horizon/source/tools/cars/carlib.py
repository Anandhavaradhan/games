"""Geometry helpers for building the Apex Horizon 170 cars in Blender (bpy).
Blender frame: +Y forward, +X right, +Z up, ground at z = 0. glTF export turns this into Godot's -Z forward.
"""
import math
import numpy as np
import bmesh, bpy
import bpy
import bmesh

# ------------------------------------------------------------------ interpolation
def pchip(xk, yk, x):
    """Monotone cubic interpolation (PCHIP) of yk(xk) at x. yk may be (n,) or (n,m)."""
    xk = np.asarray(xk, float); yk = np.asarray(yk, float); x = np.asarray(x, float)
    if yk.ndim == 1:
        yk = yk[:, None]; squeeze = True
    else:
        squeeze = False
    n = len(xk)
    h = np.diff(xk)
    d = np.diff(yk, axis=0) / h[:, None]
    m = np.zeros_like(yk)
    for i in range(1, n - 1):
        w1 = 2 * h[i] + h[i - 1]; w2 = h[i] + 2 * h[i - 1]
        a, b = d[i - 1], d[i]
        same = (a * b) > 0
        m[i] = np.where(same, (w1 + w2) / (w1 / np.where(a == 0, 1, a) + w2 / np.where(b == 0, 1, b)), 0.0)
    m[0] = d[0]; m[-1] = d[-1]
    idx = np.clip(np.searchsorted(xk, x) - 1, 0, n - 2)
    t = (x - xk[idx]) / h[idx]
    t = t[:, None]
    h00 = 2 * t**3 - 3 * t**2 + 1; h10 = t**3 - 2 * t**2 + t
    h01 = -2 * t**3 + 3 * t**2; h11 = t**3 - t**2
    out = h00 * yk[idx] + h10 * h[idx][:, None] * m[idx] + h01 * yk[idx + 1] + h11 * h[idx][:, None] * m[idx + 1]
    return out[:, 0] if squeeze else out

def catmull(pts, per_seg):
    """Centripetal-ish Catmull-Rom through pts (k,2); returns samples and u (segment index + t)."""
    P = np.asarray(pts, float)
    k = len(P)
    ext = np.vstack([P[0] + (P[0] - P[1]) * 0.0 + (P[0] - P[1]) * 0.5, P, P[-1] + (P[-1] - P[-2]) * 0.5])
    out = []; us = []
    for i in range(k - 1):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        n = per_seg if i < k - 2 else per_seg + 1
        for j in range(n):
            t = j / per_seg
            t2, t3 = t * t, t * t * t
            v = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            out.append(v); us.append(i + t)
    return np.array(out), np.array(us)

# ------------------------------------------------------------------ mesh accumulator
class Part:
    """Collects triangles/quads per material, then becomes one Blender object."""
    def __init__(self):
        self.verts = []
        self.faces = []
        self.mats = []
        self.smooth = []
        self.fixed = []

    def add(self, verts, faces, mat, smooth=True, fixed=False):
        base = len(self.verts)
        self.verts.extend([tuple(map(float, v)) for v in verts])
        for f, m in zip(faces, mat if isinstance(mat, list) else [mat] * len(faces)):
            self.faces.append(tuple(int(i) + base for i in f))
            self.mats.append(m)
            self.smooth.append(smooth)
            self.fixed.append(fixed)

    def merge(self, other):
        base = len(self.verts)
        self.verts.extend(other.verts)
        for f, m, s, x in zip(other.faces, other.mats, other.smooth, other.fixed):
            self.faces.append(tuple(i + base for i in f)); self.mats.append(m); self.smooth.append(s); self.fixed.append(x)

    def to_object(self, name, materials, parent=None, smooth_angle=50.0):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        me.validate(clean_customdata=False)
        names = sorted(set(self.mats), key=lambda n: list(materials).index(n) if n in materials else 999)
        for n in names:
            me.materials.append(materials[n])
        slot = {n: i for i, n in enumerate(names)}
        for p, m, s in zip(me.polygons, self.mats, self.smooth):
            p.material_index = slot[m]
            p.use_smooth = s
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if parent is not None:
            ob.parent = parent
        # merge coincident seams (mirror centre line, lathe seams) and smooth by angle
        fl = me.attributes.new('fixed', 'BOOLEAN', 'FACE')
        fl.data.foreach_set('value', self.fixed)
        bm = bmesh.new(); bm.from_mesh(me)
        lay = bm.faces.layers.bool.get('fixed')
        free = [f for f in bm.faces if not f[lay]]
        fixed_v = set(v for f in bm.faces if f[lay] for v in f.verts)
        bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v not in fixed_v], dist=0.0005)
        free = [f for f in bm.faces if not f[lay]]
        bmesh.ops.recalc_face_normals(bm, faces=free)
        bm.to_mesh(me); bm.free()
        if 'fixed' in me.attributes:
            me.attributes.remove(me.attributes['fixed'])
        try:
            me.set_sharp_from_angle(angle=math.radians(smooth_angle))
        except Exception:
            pass
        return ob

# ------------------------------------------------------------------ primitives
def grid_faces(nr, nc, wrap_c=False):
    f = []
    cc = nc if wrap_c else nc - 1
    for r in range(nr - 1):
        for c in range(cc):
            a = r * nc + c; b = r * nc + (c + 1) % nc
            f.append((a, b, b + nc, a + nc))
    return f

def lathe(profile, n=48, axis_x_sign=1.0):
    """Revolve profile [(radius, x)] about the X axis. Returns verts, faces (quads)."""
    V = []
    for i in range(n):
        a = 2 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        for r, x in profile:
            V.append((x * axis_x_sign, r * ca, r * sa))
    m = len(profile)
    F = []
    for i in range(n):
        j = (i + 1) % n
        for k in range(m - 1):
            a, b = i * m + k, i * m + k + 1
            c, d = j * m + k + 1, j * m + k
            F.append((a, b, c, d) if axis_x_sign > 0 else (a, d, c, b))
    return V, F

def box(c, s, rot=(0, 0, 0)):
    cx, cy, cz = c; sx, sy, sz = (s[0] / 2, s[1] / 2, s[2] / 2)
    P = np.array([(-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
                  (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz)])
    P = P @ rotm(rot).T + np.array(c)
    F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return P, F

def rotm(r):
    rx, ry, rz = r
    Rx = np.array([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]])
    Ry = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]])
    Rz = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx

def ellipsoid(c, r, nu=24, nv=14):
    V = []; F = []
    for i in range(nv + 1):
        th = math.pi * i / nv
        for j in range(nu):
            ph = 2 * math.pi * j / nu
            V.append((c[0] + r[0] * math.sin(th) * math.cos(ph), c[1] + r[1] * math.sin(th) * math.sin(ph), c[2] + r[2] * math.cos(th)))
    for i in range(nv):
        for j in range(nu):
            a = i * nu + j; b = i * nu + (j + 1) % nu
            F.append((a, a + nu, b + nu, b))
    return V, F

def tube(points, radius, sides=10, closed_ends=True, radius_fn=None):
    """Sweep a circle along a polyline (n,3)."""
    P = np.asarray(points, float)
    n = len(P)
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    up = np.array([0, 0, 1.0])
    V = []
    for i in range(n):
        t = T[i]
        a = up if abs(np.dot(t, up)) < 0.95 else np.array([1.0, 0, 0])
        nrm = np.cross(t, a); nrm /= np.linalg.norm(nrm)
        bin_ = np.cross(t, nrm)
        r = radius if radius_fn is None else radius_fn(i / max(n - 1, 1))
        for k in range(sides):
            ang = 2 * math.pi * k / sides
            V.append(P[i] + r * (math.cos(ang) * nrm + math.sin(ang) * bin_))
    F = []
    for i in range(n - 1):
        for k in range(sides):
            a = i * sides + k; b = i * sides + (k + 1) % sides
            F.append((a, b, b + sides, a + sides))
    if closed_ends:
        c0 = len(V); V.append(P[0]); c1 = len(V); V.append(P[-1])
        for k in range(sides):
            F.append((c0, (k + 1) % sides, k))
            F.append((c1, (n - 1) * sides + k, (n - 1) * sides + (k + 1) % sides))
    return V, F

def ribbon(points, normals, width, thick=0.004):
    """Thin flat strip along a polyline on a surface (for light strips): width across, slight thickness."""
    P = np.asarray(points, float); N = np.asarray(normals, float)
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    S = np.cross(N, T); S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-9
    n = len(P)
    V = []
    for i in range(n):
        for a, b in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
            V.append(P[i] + S[i] * width * 0.5 * a + N[i] * thick * b)
    F = []
    for i in range(n - 1):
        for k in range(4):
            a = i * 4 + k; b = i * 4 + (k + 1) % 4
            F.append((a, b, b + 4, a + 4))
    F.append((0, 1, 2, 3)[::-1]); F.append(((n - 1) * 4, (n - 1) * 4 + 1, (n - 1) * 4 + 2, (n - 1) * 4 + 3))
    return V, F

AIRFOIL = [(1.0, 0.0), (0.9, 0.018), (0.7, 0.05), (0.5, 0.075), (0.3, 0.09), (0.15, 0.085), (0.05, 0.06), (0.0, 0.0),
           (0.05, -0.02), (0.15, -0.03), (0.3, -0.03), (0.5, -0.022), (0.7, -0.012), (0.9, -0.004)]

def wing(center, span, chord, aoa_deg, thick=1.0, camber_flip=True, sweep=0.0, ny=6):
    """Inverted (downforce) airfoil element spanning X. center = leading-edge centre (x,y,z)."""
    prof = [(c, t * thick * 1.25) for c, t in AIRFOIL]
    a = math.radians(aoa_deg)
    V = []
    xs = np.linspace(-span / 2, span / 2, ny)
    for x in xs:
        sw = sweep * abs(x) / (span / 2 + 1e-9)
        for c, t in prof:
            # chord runs backwards (-Y); downforce wing: flip camber (suction side down)
            yy = -c * chord
            zz = (-t if camber_flip else t) * chord
            yr = yy * math.cos(a) - zz * math.sin(a)
            zr = yy * math.sin(a) + zz * math.cos(a)
            V.append((center[0] + x, center[1] + yr - sw, center[2] + zr))
    m = len(prof)
    F = []
    for i in range(ny - 1):
        for k in range(m):
            p = i * m + k; q = i * m + (k + 1) % m
            F.append((p, q, q + m, p + m))
    # caps
    F.append(tuple(range(m))[::-1]); F.append(tuple(range((ny - 1) * m, ny * m)))
    return V, F

def plate(pts2d, x, thick, axis='x'):
    """Extrude a 2D polygon (y,z) by thickness along X at position x (endplates, fins)."""
    n = len(pts2d)
    V = [(x - thick / 2, y, z) for y, z in pts2d] + [(x + thick / 2, y, z) for y, z in pts2d]
    F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        F.append((i, j, n + j, n + i))
    return V, F

def mirror_x(V, F):
    V2 = [(-v[0], v[1], v[2]) for v in V]
    F2 = [tuple(reversed(f)) for f in F]
    return V2, F2

# ------------------------------------------------------------------ the body loft
class Body:
    """Lofted car body.
    keys: list of (y, params) from front tip (largest y) to tail; params dict with
      w   max half width        zb  bottom height      zs  height of max width
      zh  shoulder/belt height  wt  top-edge half width zt  top centre height
      tuck  underside tuck-in    crown  top edge drop relative to zt
    The half section is 8 control points from bottom centre to top centre."""
    def __init__(self, keys, ns=150, per_seg=6, cap_bulge=(0.04, 0.03)):
        self.cap_bulge = cap_bulge
        keys = sorted(keys, key=lambda k: -k[0])
        self.ys = np.array([k[0] for k in keys])
        names = ['w', 'zb', 'zs', 'zh', 'wt', 'zt', 'tuck', 'crown', 'side', 'gh', 'cab', 'rw']
        defaults = {'tuck': 0.08, 'crown': 0.04, 'side': 0.0, 'gh': 0.15, 'cab': 0.0, 'rw': 0.0}
        vals = np.array([[k[1].get(n, defaults.get(n, 0.0)) for n in names] for k in keys])
        # sample y finer near the ends for round nose/tail
        t = np.linspace(0, 1, ns)
        t = 0.5 - 0.5 * np.cos(np.pi * t) * 0.35 + (t - 0.5) * 0.65  # mild end clustering
        t = (t - t.min()) / (t.max() - t.min())
        y0, y1 = self.ys[0], self.ys[-1]
        self.sy = y0 + (y1 - y0) * t
        # pchip needs increasing x
        order = np.argsort(self.ys)
        P = pchip(self.ys[order], vals[order], self.sy)
        self.params = {n: P[:, i] for i, n in enumerate(names)}
        self.per_seg = per_seg
        rings = []; us = None
        for i in range(ns):
            p = {n: self.params[n][i] for n in names}
            ctrl = self.section(p)
            s, u = catmull(ctrl, per_seg)
            rings.append(s); us = u
        self.half = np.array(rings)           # (ns, m, 2)  x,z
        self.u = us                           # (m,)
        self.ns = ns
        self.m = len(us)

    @staticmethod
    def section(p):
        w, zb, zs, zh, wt, zt = p['w'], p['zb'], p['zs'], p['zh'], p['wt'], p['zt']
        tuck, crown, side, gh = p['tuck'], p['crown'], p['side'], p.get('gh', 0.15)
        w = max(w, 0.02); wt = max(min(wt, w), 0.01)
        zt = max(zt, zh + 0.005); zh = max(zh, zs + 0.004); zs = max(zs, zb + 0.004)
        p5 = (wt + (w - wt) * gh, zh + 0.6 * (zt - crown - zh))
        p6 = (wt * 0.55, zt - crown * 0.35)
        cab = float(np.clip(p.get('cab', 0.0), 0.0, 1.0))
        if cab > 0.0:
            # a real glasshouse: a shoulder ledge at the belt, glass that leans in, and a broad, slightly domed roof
            rw = p.get('rw', 0.0); rw = rw if rw > 0.05 else wt * 0.72
            q5 = (wt, zh + 0.035)
            q6 = (rw, zt - 0.045)
            p5 = (p5[0] + (q5[0] - p5[0]) * cab, p5[1] + (q5[1] - p5[1]) * cab)
            p6 = (p6[0] + (q6[0] - p6[0]) * cab, p6[1] + (q6[1] - p6[1]) * cab)
        return [(0.0, zb), (max(w - tuck, 0.01), zb), (w - side * 0.5, zb + 0.4 * (zs - zb)), (w, zs),
                (w - 0.35 * (w - wt) * 0.3, zh), p5, p6, (0.0, zt)]

    def point(self, i, k, side=1):
        x, z = self.half[i, k]
        return (side * x, self.sy[i], z)

    def surface_at(self, y, u, side=1):
        """Surface point at length coordinate y and section parameter u (0 bottom centre .. 7 top centre)."""
        i = int(np.clip(np.searchsorted(-self.sy, -y), 1, self.ns - 1))
        a = (self.sy[i - 1] - y) / (self.sy[i - 1] - self.sy[i] + 1e-9)
        k = np.clip(u * self.per_seg, 0, self.m - 1.001)
        k0 = int(k); f = k - k0
        p0 = self.half[i - 1, k0] * (1 - f) + self.half[i - 1, k0 + 1] * f
        p1 = self.half[i, k0] * (1 - f) + self.half[i, k0 + 1] * f
        x, z = p0 * (1 - a) + p1 * a
        # normal from neighbours
        e = 0.02
        return np.array([side * x, y, z])

    def normal_at(self, y, u, side=1):
        p = self.surface_at(y, u, side)
        a = self.surface_at(y + 0.01, u, side) - self.surface_at(y - 0.01, u, side)
        b = self.surface_at(y, min(u + 0.05, 7.0), side) - self.surface_at(y, max(u - 0.05, 0.0), side)
        n = np.cross(a, b) * side
        n /= np.linalg.norm(n) + 1e-9
        # outward: away from the centre line roughly
        c = np.array([0, y, 0.5])
        if np.dot(n, p - c) < 0:
            n = -n
        return n

    def build(self, part, material_fn, cut_fn=None, signed=False):
        """material_fn(x,y,z,u,side) -> material name; cut_fn(x,y,z,u)->True to drop the face."""
        ns, m = self.ns, self.m
        for side in (1, -1):
            V = []
            for i in range(ns):
                for k in range(m):
                    V.append(self.point(i, k, side))
            F = []; M = []
            for i in range(ns - 1):
                for k in range(m - 1):
                    a = i * m + k
                    q = (a, a + 1, a + 1 + m, a + m) if side > 0 else (a, a + m, a + 1 + m, a + 1)
                    cx = np.mean([V[j][0] for j in q]); cy = np.mean([V[j][1] for j in q]); cz = np.mean([V[j][2] for j in q])
                    uu = (self.u[k] + self.u[k + 1]) * 0.5
                    xx = cx if signed else abs(cx)
                    if cut_fn is not None and cut_fn(xx, cy, cz, uu):
                        continue
                    F.append(q); M.append(material_fn(xx, cy, cz, uu, side))
            part.add(V, F, M)
        # caps at the nose and the tail: a gently bulged grid spanning the last ring
        self.caps = {}
        for i, sgn in ((0, 1.0), (ns - 1, -1.0)):
            ring = self.half[i]
            y0 = self.sy[i]
            bulge = self.cap_bulge[0 if sgn > 0 else 1]
            rows = list(range(self.per_seg, m))   # from the bottom edge up to the top centre
            nc = 40
            V = []
            for k in rows:
                xk, zk = ring[k]
                for c in range(nc + 1):
                    t = -1.0 + 2.0 * c / nc
                    x = xk * t
                    yy = y0 + sgn * bulge * (1 - t * t) * min(1.0, xk / 0.5)
                    V.append((x, yy, zk))
            # bottom strip down to the bottom centre line (flat underside edge)
            F = []; M = []
            for r_ in range(len(rows) - 1):
                for c in range(nc):
                    a_ = r_ * (nc + 1) + c
                    q = (a_, a_ + 1, a_ + nc + 2, a_ + nc + 1)
                    if sgn < 0:
                        q = q[::-1]
                    cx = np.mean([V[j][0] for j in q]); cx = cx if signed else abs(cx); cz = np.mean([V[j][2] for j in q]); cy = np.mean([V[j][1] for j in q])
                    if cut_fn is not None and cut_fn(cx, cy, cz, -1.0 if sgn > 0 else -2.0):
                        continue
                    F.append(q); M.append(material_fn(cx, cy, cz, -1.0 if sgn > 0 else -2.0, 1))
            part.add(V, F, M)
            self.caps['front' if sgn > 0 else 'rear'] = (rows, [ring[k] for k in rows], y0, bulge, sgn)
            # close the underside between the bottom edge row and the centre line
            xk, zk = ring[self.per_seg]
            Vb = [(-xk, y0, zk), (xk, y0, zk), (xk, self.sy[i + (1 if sgn > 0 else -1)], zk), (-xk, self.sy[i + (1 if sgn > 0 else -1)], zk)]

    def cap_y(self, which, x, z):
        """y of the cap surface at (x, z)."""
        rows, pts, y0, bulge, sgn = self.caps[which]
        zs = [p[1] for p in pts]; xs = [p[0] for p in pts]
        xk = float(np.interp(z, zs, xs)) if zs[0] <= zs[-1] else float(np.interp(z, zs[::-1], xs[::-1]))
        t = 0.0 if xk < 1e-3 else min(abs(x) / xk, 1.0)
        return y0 + sgn * bulge * (1 - t * t) * min(1.0, xk / 0.5)

    def half_width_at(self, y, z):
        """Outer half width of the body at length y and height z (for arch lips, mirrors)."""
        if y > self.sy[0] or y < self.sy[-1]:
            return 0.0
        i = int(np.clip(np.searchsorted(-self.sy, -y), 0, self.ns - 1))
        ring = self.half[i]
        best = 0.0
        for k in range(len(ring) - 1):
            (x0, z0), (x1, z1) = ring[k], ring[k + 1]
            if (z0 - z) * (z1 - z) <= 0 and z1 != z0:
                x = x0 + (x1 - x0) * (z - z0) / (z1 - z0)
                best = max(best, x)
        return best

    def top_z_at(self, y, x=0.0):
        i = int(np.clip(np.searchsorted(-self.sy, -y), 0, self.ns - 1))
        ring = self.half[i]
        best = 0.0
        for k in range(len(ring) - 1):
            (x0, z0), (x1, z1) = ring[k], ring[k + 1]
            if (x0 - x) * (x1 - x) <= 0 and x1 != x0:
                best = max(best, z0 + (z1 - z0) * (x - x0) / (x1 - x0))
        return best

# ------------------------------------------------------------------ wheels
def tyre_profile(r, width, sidewall=0.11):
    rr = r - sidewall
    h = width / 2
    pts = []
    # inner rim bead -> sidewall -> tread -> sidewall -> bead
    for a in np.linspace(0, 1, 5):
        pts.append((rr + (r - 0.025 - rr) * a, -h + 0.012 * math.sin(a * math.pi) - 0.01 * a))
    for a in np.linspace(0, math.pi / 2, 4)[1:]:
        pts.append((r - 0.025 + 0.025 * math.sin(a), -h + 0.03 - 0.03 * math.cos(a) * 1.0 + 0.0))
    pts.append((r, h - 0.03))
    for a in np.linspace(math.pi / 2, 0, 4)[1:]:
        pts.append((r - 0.025 + 0.025 * math.sin(a), h - 0.03 + 0.03 * math.cos(a)))
    for a in np.linspace(1, 0, 5)[1:]:
        pts.append((rr + (r - 0.025 - rr) * a, h - 0.012 * math.sin(a * math.pi) + 0.01 * (1 - a) * 0))
    return pts

def build_wheel(part, r, width, rim_style, spokes, outward=1, rim_mat='rim', tyre_mat='tyre', caliper_mat='caliper', disc_mat='disc', sidewall=0.105, nut_mat='rim'):
    """Wheel centred at the origin, axle along X, outer face towards +X*outward."""
    V, F = lathe(tyre_profile(r, width, sidewall), n=56)
    if outward < 0:
        V, F = mirror_x(V, F)
    part.add(V, F, tyre_mat)
    rr = r - sidewall
    h = width / 2
    s = outward
    # rim barrel
    V, F = lathe([(rr + 0.005, -h + 0.01), (rr - 0.012, -h + 0.03), (rr - 0.02, h - 0.05), (rr, h - 0.005), (rr + 0.006, h + 0.002)], n=48)
    if s < 0: V, F = mirror_x(V, F)
    part.add(V, F, rim_mat)
    # dish face + hub
    face_x = h - 0.04
    # only a small hub dish, so the brake disc and caliper show between the spokes like the concept wheels
    V, F = lathe([(rr * 0.3, face_x - 0.05), (rr * 0.24, face_x - 0.04), (0.06, face_x - 0.03), (0.0, face_x - 0.025)], n=40)
    if s < 0: V, F = mirror_x(V, F)
    part.add(V, F, 'rim_dark')
    # spokes
    for k in range(spokes):
        a = 2 * math.pi * k / spokes
        if rim_style == 'split':
            offs = (-0.09, 0.09)
        else:
            offs = (0.0,)
        for o in offs:
            aa = a + o
            pts = []
            for t in np.linspace(0, 1, 6):
                rad = 0.07 + (rr - 0.03 - 0.07) * t
                xx = face_x - 0.03 + 0.03 * t - (0.035 * (1 - (2 * t - 1) ** 2) if rim_style == 'concave' else 0.0)
                pts.append((xx * s, rad * math.cos(aa), rad * math.sin(aa)))
            wsp = 0.032 if rim_style != 'split' else 0.02
            Vt, Ft = tube(pts, wsp, sides=6, radius_fn=lambda t: wsp * (1.25 - 0.45 * t))
            part.add(Vt, Ft, rim_mat)
    # centre lock nut
    V, F = lathe([(0.05, face_x - 0.03), (0.05, face_x + 0.01), (0.03, face_x + 0.025), (0.0, face_x + 0.028)], n=6)
    if s < 0: V, F = mirror_x(V, F)
    part.add(V, F, nut_mat, smooth=False)
    # brake disc + caliper (inside the rim)
    V, F = lathe([(rr * 0.85, -0.02), (rr * 0.85, 0.02), (rr * 0.45, 0.02), (rr * 0.45, -0.02), (rr * 0.85, -0.02)], n=40)
    if s < 0: V, F = mirror_x(V, F)
    part.add(V, F, disc_mat, smooth=False)

def caliper(part, r, width, outward, front=True):
    """Caliper is static (does not spin): built in the car body, placed at the wheel centre."""
    pass
