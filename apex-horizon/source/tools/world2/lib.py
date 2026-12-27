"""Shared pieces of the world builder: the circuit, field helpers, the voxel mesher and the erosion model."""
import os, sys, json, math
import numpy as np
from numba import njit
from scipy import ndimage
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import noise as N
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.environ.get('W2OUT', '/home/user/w2')   # raw meshes, turned into Godot resources by tools/world2/pack.gd

def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t
def smax(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.maximum(a, b) + h * h * k * 0.25
def smin(a, b, k): return -smax(-a, -b, k)

class Circuit:
    def __init__(self, tid, width):
        d = json.load(open(f'{ROOT}/data/tracks/{tid}.json')); self.id = tid; self.width = width; self.hw = width / 2
        self.x = np.array(d['x'], float); self.z = -np.array(d['z'], float); self.y = np.array(d['y'], float); self.step = d['step']
        self.tag = np.array([d['tags'][s] for s in d['seg']]); self.seg = np.array(d['seg']); self.n = len(self.x)
        f = np.stack([np.roll(self.x, -1) - np.roll(self.x, 1), np.roll(self.z, -1) - np.roll(self.z, 1)], 1); f /= np.linalg.norm(f, axis=1, keepdims=True)
        self.f = f; self.r = np.stack([-f[:, 1], f[:, 0]], 1)
        # finer centre line, so distances and heights are smooth between the 2 m samples
        k = 8; self.k = k; t = np.arange(self.n * k) / k; i0 = t.astype(int); fr = (t - i0)[:, None]; i1 = (i0 + 1) % self.n
        self.fx = self.x[i0] * (1 - fr[:, 0]) + self.x[i1] * fr[:, 0]; self.fz = self.z[i0] * (1 - fr[:, 0]) + self.z[i1] * fr[:, 0]; self.fy = self.y[i0] * (1 - fr[:, 0]) + self.y[i1] * fr[:, 0]
        r = self.r[i0] * (1 - fr) + self.r[i1] * fr; self.fr = r / np.linalg.norm(r, axis=1, keepdims=True)
        self.tree = cKDTree(np.stack([self.fx, self.fz], 1)); self.cx = self.x.mean(); self.cz = self.z.mean()
        a = np.sum(self.x * np.roll(self.z, -1) - np.roll(self.x, -1) * self.z)
        self.out = -1.0 if a < 0 else 1.0  # sign of "right of travel" that points out of the loop; checked below
        # a point just right of the start straight: inside or outside the loop?
        from matplotlib.path import Path
        self.path = Path(np.stack([self.x, self.z], 1))
        q = np.stack([self.x, self.z], 1) + self.r * 6.0; self.out = 1.0 if self.path.contains_points(q).mean() < 0.5 else -1.0
    def near(self, x, z):
        """dist, index (float), signed lateral (+ = right of travel), road height"""
        d, i = self.tree.query(np.stack([x, z], 1), workers=-1)
        lat = (x - self.fx[i]) * self.fr[i, 0] + (z - self.fz[i]) * self.fr[i, 1]
        return d, i / self.k, lat, self.fy[i]
    def rng(self, t):
        i = np.where(self.tag == t)[0]; return (int(i[0]), int(i[-1])) if len(i) else None
    def cyc(self, i, c):
        """signed sample distance from c along the lap"""
        return (i - c + self.n / 2) % self.n - self.n / 2

class Grid:
    """a low-frequency field stored on a regular grid and sampled smoothly anywhere"""
    def __init__(self, x0, z0, cell, a): self.x0, self.z0, self.c, self.a = x0, z0, cell, a.astype(np.float32)
    def __call__(self, x, z, order=1):
        return ndimage.map_coordinates(self.a, [(z - self.z0) / self.c, (x - self.x0) / self.c], order=order, mode='nearest').astype(np.float32)

# ------------------------------------------------------------------ voxel mesher
DIR16 = np.array([[math.cos(2 * math.pi * k / 16), math.sin(2 * math.pi * k / 16)] for k in range(16)])
@njit(cache=True)
def wall_field(H, lo, hi, n, pd, ys, cell, D):
    """how far every voxel is from the ground sideways, and which way the ground climbs there. H: heights on the block with pd cells more on each side. Returns side distance (1e9: none in reach) and the uphill direction"""
    ny = len(ys); dh = np.full((n, ny, n), 1e9, np.float32); ux = np.zeros((n, ny, n), np.float32); uz = np.zeros((n, ny, n), np.float32); m = 2 * (pd - 1); q = np.zeros(16)
    for a in range(n):
        for c in range(n):
            h0 = H[a + pd, c + pd]; l = lo[a, c]; u = hi[a, c]
            for b in range(ny):
                y = ys[b]
                if y <= l or y >= u: continue
                s0 = h0 - y; best = 1e9
                for k in range(16):
                    q[k] = 1e9; p = s0; dx = D[k, 0] * .5; dz = D[k, 1] * .5
                    for t in range(1, m + 1):
                        if t * .5 * cell > best * 2.5: break
                        fx = c + pd + dx * t; fz = a + pd + dz * t; i = int(fx); j = int(fz); gx = fx - i; gz = fz - j
                        v = (H[j, i] * (1 - gx) + H[j, i + 1] * gx) * (1 - gz) + (H[j + 1, i] * (1 - gx) + H[j + 1, i + 1] * gx) * gz - y
                        if (v > 0) != (s0 > 0):
                            q[k] = (t - 1 + p / (p - v)) * .5 * cell; best = min(best, q[k]); break
                        p = v
                if best < 1e8:
                    sx = 0.0; sz = 0.0
                    for k in range(16):
                        if q[k] < 1e8: w = ((best + .05) / (q[k] + .05)) ** 4; sx += w * D[k, 0]; sz += w * D[k, 1]
                    L = math.sqrt(sx * sx + sz * sz) + 1e-9; g = (-1.0 if s0 > 0 else 1.0) / L; dh[a, b, c] = best; ux[a, b, c] = sx * g; uz[a, b, c] = sz * g
    return dh, ux, uz
def voxel_chunk(sdf, x0, z0, size, cell, ylo, yhi, attr, bed=None):
    """Mesh sdf (solid > 0) over one square column. sdf(x,y,z) is vectorised; attr(p,n,ao) returns uint8 RGBA."""
    from skimage.measure import marching_cubes
    pad = 1; n = int(round(size / cell)) + 1 + 2 * pad
    ylo = math.floor(ylo / cell) * cell - 2 * cell; ny = int(math.ceil((yhi - ylo) / cell)) + 3
    gx = x0 + (np.arange(n) - pad) * cell; gz = z0 + (np.arange(n) - pad) * cell; gy = ylo + np.arange(ny) * cell
    Z, Y, X = np.meshgrid(gz, gy, gx, indexing='ij')
    f = sdf(X.ravel(), Y.ravel(), Z.ravel()).reshape(n, ny, n)
    if f.min() >= 0 or f.max() <= 0: return None
    # loose crumbs: solid bits not joined to anything that reaches the edge of the block
    lab, k = ndimage.label(f > 0)
    if k > 1:
        keep = np.zeros(k + 1, bool)
        for e in (lab[0], lab[-1], lab[:, 0], lab[:, :, 0], lab[:, :, -1]): keep[np.unique(e)] = True
        cnt = np.bincount(lab.ravel(), minlength=k + 1); keep |= cnt > 4000; bad = ~keep[lab] & (lab > 0)
        if bad.any(): f = np.where(ndimage.binary_dilation(bad), -np.abs(f) - 1e-3, f)
    v, tri, nrm, _ = marching_cubes(f, 0.0, spacing=(cell, cell, cell), gradient_direction='ascent', allow_degenerate=False)
    p = np.stack([v[:, 2] + gx[0], v[:, 1] + ylo, v[:, 0] + gz[0]], 1)
    g = np.stack(np.gradient(f, cell), 0); q = v.T / cell
    nn = np.stack([ndimage.map_coordinates(g[a], q, order=1) for a in (2, 1, 0)], 1); nn = -nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9)
    # ambient occlusion: how much solid lies out along the normal
    ao = np.ones(len(p))
    for d, w in ((1.2 * cell, 0.30), (2.6 * cell, 0.30), (5.0 * cell, 0.25)):
        s = ndimage.map_coordinates(f, ((v + nn[:, [2, 1, 0]] * d) / cell).T, order=1, mode='nearest')
        ao -= w * np.clip(1.0 + s / d, 0, 1.4)
    ao = np.clip(ao, 0.15, 1)
    # drop the padding triangles that lie wholly outside this column (keep one overlapping ring to hide cracks)
    lo = np.array([x0 - 0.51 * cell, z0 - 0.51 * cell]); hi = np.array([x0 + size + 0.51 * cell, z0 + size + 0.51 * cell])
    c = p[tri].mean(1)[:, [0, 2]]; keep = ((c > lo) & (c < hi)).all(1); tri = tri[keep]
    if len(tri) == 0: return None
    # orient triangles outward (Godot: clockwise front faces)
    fn = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]); 
    if np.sign((fn * nn[tri[:, 0]]).sum(1)).mean() > 0: tri = tri[:, [0, 2, 1]] # marching cubes winds every triangle the same way round
    used = np.unique(tri); re = np.full(len(p), -1); re[used] = np.arange(len(used)); tri = re[tri]; p = p[used]; nn = nn[used]; ao = ao[used]
    return p.astype('<f4'), nn.astype('<f4'), attr(p, nn, ao).astype(np.uint8), tri.astype('<i4'), *((bed(p, nn).astype('<f4'),) if bed else ())

def grid_mesh(X, Z, H, attr, mask=None, nrm=None, bed=None):
    """heightfield patch -> mesh arrays; mask False drops cells"""
    nz, nx = H.shape; c = X[0, 1] - X[0, 0]
    if nrm is None:
        gz, gx = np.gradient(H, c); nrm = np.stack([-gx, np.ones_like(H), -gz], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    p = np.stack([X, H, Z], -1).reshape(-1, 3); nn = nrm.reshape(-1, 3)
    i = np.arange(nz * nx).reshape(nz, nx); a, b, d, e = i[:-1, :-1], i[:-1, 1:], i[1:, :-1], i[1:, 1:]
    # split each quad along its flatter diagonal
    h = H; diag = np.abs(h[:-1, :-1] - h[1:, 1:]) < np.abs(h[:-1, 1:] - h[1:, :-1])
    t = np.where(diag[..., None], np.stack([a, b, e, a, e, d], -1), np.stack([a, b, d, b, e, d], -1))
    if mask is not None: t = t[mask[:-1, :-1] | mask[1:, 1:] | mask[:-1, 1:] | mask[1:, :-1]]
    tri = t.reshape(-1, 3)
    if len(tri) == 0: return None
    used = np.unique(tri); re = np.full(len(p), -1); re[used] = np.arange(len(used)); tri = re[tri]; p = p[used]; nn = nn[used]
    return p.astype('<f4'), nn.astype('<f4'), attr(p, nn, np.ones(len(p))).astype(np.uint8), tri.astype('<i4'), *((bed(p, nn).astype('<f4'),) if bed else ())

class Writer:
    """one raw file per layer: JSON index + packed arrays, read by pack.gd"""
    def __init__(self, path): os.makedirs(os.path.dirname(path), exist_ok=True); self.f = open(path + '.bin', 'wb'); self.path = path; self.idx = []; self.tris = 0
    def add(self, m, name='', o=None, target=0):
        if m is None: return
        p, n, c, t = m[:4]; o = p.mean(0).round(1) if o is None else np.array(o, float)
        self.idx.append(dict(name=name, off=self.f.tell(), nv=len(p), nt=len(t), o=[float(v) for v in o], target=target, **(dict(bed=1) if len(m) > 4 else {})))
        self.f.write((p - o.astype('<f4')).astype('<f4').tobytes()); self.f.write(n.tobytes()); self.f.write(c.tobytes()); self.f.write(t.tobytes()); (self.f.write(m[4].tobytes()) if len(m) > 4 else None); self.tris += len(t)
    def close(self): self.f.close(); json.dump(self.idx, open(self.path + '.json', 'w')); print(os.path.basename(self.path), len(self.idx), 'chunks', self.tris, 'tris', flush=True)

def merge(path, k):
    """joins the part files written by k parallel workers"""
    idx = []; o = 0
    with open(path + '.bin', 'wb') as f:
        for i in range(k):
            b = open(f'{path}.{i}.bin', 'rb').read(); f.write(b)
            for e in json.load(open(f'{path}.{i}.json')): e['off'] += o; idx.append(e)
            o += len(b); os.remove(f'{path}.{i}.bin'); os.remove(f'{path}.{i}.json')
    json.dump(idx, open(path + '.json', 'w'))
