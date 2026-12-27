"""Colour a Hunyuan3D shape from KP's concept views.

For each view: find the camera (yaw, pitch, roll, field of view) whose silhouette of the mesh best
matches the car's mask in the picture, then paint every visible vertex with the picture's colour,
weighted by how squarely the surface faces the camera. Unseen vertices take the colour of their
mirror twin across the car's centre line, then spread from painted neighbours.

usage: colorize.py shape.glb out.ply view1.png [view2.png ...]  (views are RGBA, alpha = car mask)
"""
import sys, os, json, numpy as np, trimesh, pymeshlab
from PIL import Image
from scipy.spatial import cKDTree
from scipy import ndimage

shape, out = sys.argv[1], sys.argv[2]
views = sys.argv[3:]
m = trimesh.load(shape, force='mesh')
ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(m.vertices, m.faces))
if len(m.faces) > int(os.environ.get("CFACES", "200000")):
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(os.environ.get("CFACES", "200000")), preservenormal=True)
ms.apply_coord_taubin_smoothing(stepsmoothnum=16)
mm = ms.current_mesh()
V = mm.vertex_matrix().astype(np.float64); F = mm.face_matrix()
V -= (V.min(0) + V.max(0)) / 2
# square the car up: turn it about the vertical axis so its length runs along z (small turn only)
best_a, best_area = 0.0, 1e9
for a_ in np.radians(np.arange(-45, 45.1, 0.5)):
    ca, sa = np.cos(a_), np.sin(a_)
    x_ = V[:, 0] * ca + V[:, 2] * sa; z_ = -V[:, 0] * sa + V[:, 2] * ca
    ar = np.ptp(x_) * np.ptp(z_)
    if ar < best_area and np.ptp(z_) > np.ptp(x_):
        best_area, best_a = ar, a_
ca, sa = np.cos(best_a), np.sin(best_a)
V = np.stack([V[:, 0] * ca + V[:, 2] * sa, V[:, 1], -V[:, 0] * sa + V[:, 2] * ca], 1)
V -= (V.min(0) + V.max(0)) / 2
print('squared up by', round(float(np.degrees(best_a)), 1), 'deg', flush=True)
# level the car: the picture may show it rolling or pitching in a slide; pick the small tilt that
# puts all four tyres on the ground together
def tilt(V_, rx, rz):
    a1, a2 = np.radians(rx), np.radians(rz)
    Rx_ = np.array([[1, 0, 0], [0, np.cos(a1), -np.sin(a1)], [0, np.sin(a1), np.cos(a1)]])
    Rz_ = np.array([[np.cos(a2), -np.sin(a2), 0], [np.sin(a2), np.cos(a2), 0], [0, 0, 1]])
    return V_ @ (Rz_ @ Rx_).T
def ground_score(V_):
    y0 = V_[:, 1].min(); H_ = np.ptp(V_[:, 1])
    low = V_[:, 1] < y0 + 0.025 * H_
    q = [(low & (np.sign(V_[:, 0]) == sx) & (np.sign(V_[:, 2]) == sz)).sum() for sx in (1, -1) for sz in (1, -1)]
    return min(q)
bt = (0.0, 0.0); bs_ = ground_score(V)
for rx in np.arange(-8, 8.1, 1.0):
    for rz in np.arange(-8, 8.1, 1.0):
        sc0 = ground_score(tilt(V, rx, rz))
        if sc0 > bs_:
            bs_, bt = sc0, (rx, rz)
V = tilt(V, *bt); V -= (V.min(0) + V.max(0)) / 2
print('levelled by', bt, 'ground', bs_, flush=True)
rad = np.linalg.norm(V, axis=1).max()
mesh = trimesh.Trimesh(V, F, process=False)
N = mesh.vertex_normals.copy()
P, fi = trimesh.sample.sample_surface_even(mesh, 160000, seed=1)
PN = mesh.face_normals[fi]


def rot(yaw, pitch, roll):
    a, b, c = np.radians([yaw, pitch, roll])
    Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
    Rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


def project(X, yaw, pitch, roll, fov):
    R = rot(yaw, pitch, roll)
    C = X @ R.T
    f = 1.0 / np.tan(np.radians(fov) / 2)
    D = rad * f * 1.15 + rad
    depth = D - C[:, 2]
    return np.stack([f * C[:, 0] / depth, -f * C[:, 1] / depth], 1), depth, R


def fit2d(uv, box):
    """uniform scale + shift so the projected bbox matches the mask bbox"""
    lo, hi = uv.min(0), uv.max(0)
    bw, bh = box[2] - box[0], box[3] - box[1]
    s = 0.5 * (bw / (hi[0] - lo[0]) + bh / (hi[1] - lo[1]))
    c_uv = (lo + hi) / 2; c_b = np.array([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2])
    return s, c_b - c_uv * s


def silhouette(px, shape_hw):
    H, W = shape_hw
    img = np.zeros((H, W), bool)
    x = np.clip(px[:, 0].astype(int), 0, W - 1); y = np.clip(px[:, 1].astype(int), 0, H - 1)
    img[y, x] = True
    img = ndimage.binary_closing(img, iterations=2)
    return ndimage.binary_fill_holes(img)


def score(params, mask_s, box_s):
    uv, _, _ = project(P, *params)
    s, t = fit2d(uv, box_s)
    sil = silhouette(uv * s + t, mask_s.shape)
    inter = (sil & mask_s).sum(); uni = (sil | mask_s).sum()
    return inter / max(uni, 1)


acc = np.zeros((len(V), 3)); wsum = np.zeros(len(V))
best_s = np.zeros(len(V)); best_c = np.zeros((len(V), 3))
cands = []
report = {}
for vp in views:
    im = np.array(Image.open(vp).convert('RGBA')).astype(np.float32)
    H0, W0 = im.shape[:2]
    mask = im[:, :, 3] > 127
    k = 6
    mask_s = mask[::k, ::k]
    ys, xs = np.nonzero(mask_s); box_s = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    best = (-1, None)
    for yaw in range(0, 360, 10):
        for pitch in (0, 8, 16, 24, 34, 45, 58, 70):
            for fov in (28, 40):
                sc = score((yaw, pitch, 0, fov), mask_s, box_s)
                if sc > best[0]:
                    best = (sc, [yaw, pitch, 0, fov])
    cur = best
    for step in (5, 2.5, 1.0):
        improved = True
        while improved:
            improved = False
            for i, d in ((0, step), (1, step), (2, step), (3, step * 2)):
                for sgn in (-1, 1):
                    p = list(cur[1]); p[i] += sgn * d
                    if p[3] < 24 or p[3] > 52 or p[1] < -5 or p[1] > 80:
                        continue
                    sc = score(p, mask_s, box_s)
                    if sc > cur[0] + 1e-4:
                        cur = (sc, p); improved = True
    params = cur[1]
    report[vp] = {'iou': round(float(cur[0]), 3), 'yaw_pitch_roll_fov': [round(x, 1) for x in params]}
    print(vp, report[vp], flush=True)
    # full-res projection of the vertices and a depth buffer from the dense surface samples
    uvP, dP, R = project(P, *params)
    ys, xs = np.nonzero(mask); box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    s, t = fit2d(uvP, box)
    zk = 3
    Hz, Wz = H0 // zk + 1, W0 // zk + 1
    zb = np.full((Hz, Wz), np.inf)
    pp = (uvP * s + t) / zk
    xi = np.clip(pp[:, 0].astype(int), 0, Wz - 1); yi = np.clip(pp[:, 1].astype(int), 0, Hz - 1)
    np.minimum.at(zb, (yi, xi), dP)
    zb = ndimage.grey_erosion(zb, size=(3, 3))  # min filter: fill splat gaps
    uvV, dV, _ = project(V, *params)
    pv = uvV * s + t
    xv = np.clip((pv[:, 0] / zk).astype(int), 0, Wz - 1); yv = np.clip((pv[:, 1] / zk).astype(int), 0, Hz - 1)
    vis = dV <= zb[yv, xv] + rad * 0.015
    camdir = R.T @ np.array([0, 0, 1.0])  # direction from the car toward the camera, in model space
    facing = np.clip(N @ camdir, 0, 1)
    xi = np.clip(pv[:, 0].round().astype(int), 0, W0 - 1); yi = np.clip(pv[:, 1].round().astype(int), 0, H0 - 1)
    inmask = mask[yi, xi]
    w = vis * inmask * facing ** 6 * cur[0] ** 10
    col = im[yi, xi, :3]
    acc += col * w[:, None]; wsum += w
    cands.append((vis * inmask * facing ** 2 * cur[0] ** 10 * (s * rad) ** 2, col.copy()))
    # prefer the view where this spot shows its most saturated colour: reflections only wash out
    cmax, cmin = col.max(1), col.min(1)
    chroma_ = (cmax - cmin)
    sc_ = vis * inmask * (facing > 0.3) * (0.5 + 0.5 * facing) * cur[0] ** 4 * (1.0 + np.minimum(chroma_, 60) / 60.0)
    upd = sc_ > best_s
    best_s[upd] = sc_[upd]; best_c[upd] = col[upd]

seen = wsum > 1e-3
colour = np.zeros((len(V), 3)); colour[seen] = acc[seen] / wsum[seen, None]
# winner takes all: each spot is painted from the single best view of it, or of its mirror twin
tree = cKDTree(V)
mir = V.copy(); mir[:, 0] *= -1
d, j = tree.query(mir)
twin_ok = d < rad * 0.03
bestsc = np.zeros(len(V)); 
for sc_v, col_v in cands:
    u = sc_v > bestsc
    colour[u] = col_v[u]; bestsc[u] = sc_v[u]
    sc_m = np.where(twin_ok, sc_v[j] * 0.97, 0)
    u = sc_m > bestsc
    colour[u] = col_v[j[u]]; bestsc[u] = sc_m[u]
seen = bestsc > 1e-6
# spread a short way from painted neighbours, then give what is left the car's main paint colour
E = mesh.edges_unique
for it in range(12):
    if seen.all():
        break
    a, b = E[:, 0], E[:, 1]
    s2 = np.zeros((len(V), 3)); n2 = np.zeros(len(V))
    ma = seen[b] & ~seen[a]; np.add.at(s2, a[ma], colour[b[ma]]); np.add.at(n2, a[ma], 1)
    mb = seen[a] & ~seen[b]; np.add.at(s2, b[mb], colour[a[mb]]); np.add.at(n2, b[mb], 1)
    new = n2 > 0
    colour[new] = s2[new] / n2[new, None]; seen = seen | new
if (~seen).any():
    # main paint: median of well-seen upward/sideways facing vertices
    good = (wsum > np.percentile(wsum[wsum > 0], 50)) if (wsum > 0).any() else seen
    base = np.median(colour[good], axis=0)
    under = N[:, 1] < -0.5
    colour[~seen & under] = base * 0.25
    colour[~seen & ~under] = base
    seen[:] = True
colour[~seen] = 30
# photo highlights: pull very bright, unsaturated texels back toward their neighbourhood
lum = colour.mean(1)
mx, mn = colour.max(1), colour.min(1)
sat = (mx - mn) / np.maximum(mx, 1)
E2 = mesh.edges_unique
def smooth(c, it):
    for _ in range(it):
        s3 = np.zeros_like(c); n3 = np.zeros(len(c))
        np.add.at(s3, E2[:, 0], c[E2[:, 1]]); np.add.at(n3, E2[:, 0], 1)
        np.add.at(s3, E2[:, 1], c[E2[:, 0]]); np.add.at(n3, E2[:, 1], 1)
        c = 0.5 * c + 0.5 * s3 / np.maximum(n3, 1)[:, None]
    return c
blur = smooth(colour.copy(), 6)
med = np.median(lum)
hi = (lum > np.maximum(med * 2.2, blur.mean(1) * 1.35)) & (sat < 0.25)
colour[hi] = blur[hi]
colour = 0.6 * colour + 0.4 * smooth(colour.copy(), 1)
# even out the mottled reflections on plain paint, keep saturated details (stripes, lights) crisp
mx, mn = colour.max(1), colour.min(1)
sat = (mx - mn) / np.maximum(mx, 1)
soft = smooth(colour.copy(), 10)
k = np.clip((0.35 - sat) / 0.2, 0, 1)[:, None] * np.clip(1 - np.abs(colour - soft).max(1) / 70.0, 0, 1)[:, None]
colour = colour * (1 - 0.75 * k) + soft * 0.75 * k
if os.environ.get('SNAP') == '1':
    exec(open('/home/user/scripts3d/snap_block.py').read())
colour = 0.7 * colour + 0.3 * smooth(colour.copy(), 2)
print('painted share', float((wsum > 1e-3).mean()), 'after fill', float(seen.mean()))
out_m = trimesh.Trimesh(V, F, vertex_colors=np.hstack([colour.clip(0, 255), np.full((len(V), 1), 255)]).astype(np.uint8), process=False)
out_m.export(out)
json.dump(report, open(out + '.json', 'w'), indent=1)
