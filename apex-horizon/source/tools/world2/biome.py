"""Base class: turns a biome's landform into meshes. A biome gives floor/landform heights and rock detail;
the road corridor, tunnel bores, meshing, collision grid and exports are shared."""
from lib import *
from relief import Relief, side_weights
from beds import ALL as BEDS

CELL = 4.0; MARGIN = 700.0

class Biome:
    width = 12.0; shoulder = 3.0; water = None; blend = 9.0; near_r = 44.0; mid_r = 300.0; near_cell = 1.0; mid_cell = 2.5
    outer_r = 1800.0; outer_cell = 12.0; far_r = 9600.0; far_cell = 32.0; bore = False; lined = False; bore_h = 7.4
    def __init__(self, tid):
        self.C = c = Circuit(tid, self.width); self.id = tid; self.hw = c.hw; self.edge = c.hw + self.shoulder
        self.x0 = c.x.min() - MARGIN; self.z0 = c.z.min() - MARGIN
        self.nx = int((c.x.max() + MARGIN - self.x0) / CELL) + 1; self.nz = int((c.z.max() + MARGIN - self.z0) / CELL) + 1
        self.gx = self.x0 + np.arange(self.nx) * CELL; self.gz = self.z0 + np.arange(self.nz) * CELL
        self.GX, self.GZ = np.meshgrid(self.gx, self.gz)
        d, i, lat, ry = c.near(self.GX.ravel(), self.GZ.ravel()); sh = self.GX.shape
        self.gd, self.gi, self.glat, self.gy = [a.reshape(sh) for a in (d, i, lat, ry)]
        # the road's height, carried outwards and smoothed, is the valley floor everything else is measured from
        w = np.exp(-self.gd / 60.0) + 1e-4
        self.floor = Grid(self.x0, self.z0, CELL, self.wblur(self.gy, w, 70)); self.prep()
    def wblur(self, a, w, m):
        s = m / CELL; return ndimage.gaussian_filter(a * w, s, mode='nearest') / (ndimage.gaussian_filter(w, s, mode='nearest') + 1e-12)
    def lap(self, pts):
        """control points (index, inner value, outer value) -> two per-sample arrays round the lap"""
        p = sorted(pts); n = self.C.n; i = np.array([q[0] for q in p], float); x = np.concatenate([i - n, i, i + n]); s = np.arange(n)
        return [np.interp(s, x, np.tile(np.array([q[k] for q in p], float), 3)) for k in (1, 2)]
    def lap_grid(self, pts, blur=16.0):
        """the control points as a field over the land: value of the nearest road sample on that side, softened"""
        a, b = self.lap(pts); i = np.clip(self.gi.astype(int), 0, self.C.n - 1); o = self.glat * self.C.out > 0
        g = np.where(o, b[i], a[i]); return Grid(self.x0, self.z0, CELL, ndimage.gaussian_filter(g, blur / CELL, mode='nearest'))
    def edge_fade(self, x, z, a=250.0, b=650.0):
        """1 near the circuit, 0 far away"""
        ox = np.maximum(np.maximum(self.x0 + MARGIN - x, x - (self.x0 + self.nx * CELL - MARGIN)), 0); oz = np.maximum(np.maximum(self.z0 + MARGIN - z, z - (self.z0 + self.nz * CELL - MARGIN)), 0)
        return 1 - ss(a, b, np.hypot(ox, oz))
    # -------- to be given by each biome
    def prep(self): pass
    def land(self, x, z, d, i, lat, ry): raise NotImplementedError
    def rock(self, x, y, z, slope): return 0.0
    def attr(self, p, n, ao): raise NotImplementedError
    def carve(self, x, y, z, f, d, i, lat, ry): return f
    def beds(self, x, y, z): return y
    def bed(self, p, n):
        """second set of coordinates: height in the pile of rock beds, and how much the thin-bedded rock shows whatever the bed"""
        x, y, z = [p[:, k].astype(float) for k in range(3)]; return np.stack([self.beds(x, y, z) / 128.0, self.ledgy(x, y, z, n)], 1)
    def ledgy(self, x, y, z, n): return self.second(x, z) if hasattr(self, 'SECOND') else np.zeros(len(x))
    def second(self, x, z): return ss(-.12, .22, N.fbm2(x, z, self.SECOND, 3, 88))
    def scans(self, a, b, c, amt):
        """the rock scans that shape this country's walls: (scan, metres) for massive rock, broken rock and whole walls, and how far each pushes the land"""
        self.R1, self.R2, self.R3, self.amt = Relief(*a), Relief(*b), Relief(*c), amt
    def scan_rock(self, x, yb, z, cell, K):
        wx, wz = side_weights(*self.sxz); a, b, c = self.amt; big = self.R3(x, yb, z, wx, wz, cell); return (1 - K) * a * self.R1(x, yb, z, wx, wz, cell) + K * b * self.R2(x, yb, z, wx, wz, cell) + c * big
    # -------- corridor
    def tunnel_mask(self, i):
        t = self.C.rng('tunnel'); return (i >= t[0]) & (i <= t[1]) if t else np.zeros(i.shape, bool)
    def bridge_mask(self, i):
        t = self.C.rng('bridge'); return (i >= t[0] + 1) & (i <= t[1] - 1) if t else np.zeros(i.shape, bool)
    def height(self, x, z, raw=False):
        """visible ground (no tunnel bore), road corridor included"""
        d, i, lat, ry = self.C.near(x, z); h = self.land(x, z, d, i, lat, ry)
        if raw: return h
        tun = self.tunnel_mask(i); br = self.bridge_mask(i)
        under = ry - 0.45; verge = ry - 0.07
        c = np.where(d < self.edge - 0.6, under, verge)
        bl = ss(self.edge + 0.8, self.edge + 0.8 + self.blend, d); k = np.where(tun | br, h, c * (1 - bl) + h * bl)
        k = np.where(br & (d < self.edge + 30), np.minimum(k, ry - 3.0), k)
        return k.astype(np.float32)
    def slope_at(self, x, z, e=1.5):
        a = self.height(x + e, z) - self.height(x - e, z); b = self.height(x, z + e) - self.height(x, z - e)
        return a / (2 * e), b / (2 * e)
    def bore_sdf(self, x, y, z, d, i, lat, ry):
        """distance outside the tunnel's arch (negative inside)"""
        w = self.edge + 0.7; ex = np.abs(lat); ty = y - ry
        arch = np.hypot(ex / w, np.maximum(ty - 4.4, 0) / (self.bore_h - 4.0)); s = np.where(ty > 4.4, (arch - 1) * min(w, 3.4), ex - w)
        return np.maximum(s, -ty - 0.35)
    def make_sdf(self, x0, z0, size, cell):
        """per-column data once, then f(x,y,z) for the whole block"""
        n = int(round(size / cell)) + 3; gx = x0 + (np.arange(n) - 1) * cell; gz = z0 + (np.arange(n) - 1) * cell
        X, Z = np.meshgrid(gx, gz); xf, zf = X.ravel(), Z.ravel(); h = self.height(xf, zf); sx, sz = self.slope_at(xf, zf, max(1.0, cell * 0.6)); sl = np.hypot(sx, sz)
        d, i, lat, ry = self.C.near(xf, zf); col = lambda a, ny: np.repeat(a.reshape(n, 1, n), ny, 1).ravel()
        # nothing may stand higher than the ground within a few metres, or displaced beds would float over the rims
        pd = int(math.ceil(4.0 / cell)) + 1; ex = x0 + (np.arange(n + 2 * pd) - 1 - pd) * cell; ez = z0 + (np.arange(n + 2 * pd) - 1 - pd) * cell; EX, EZ = np.meshgrid(ex, ez)
        HX = self.height(EX.ravel(), EZ.ravel()).reshape(n + 2 * pd, n + 2 * pd).astype(np.float64); hm = ndimage.maximum_filter(HX, 2 * pd + 1)[pd:-pd, pd:-pd]; lm = ndimage.minimum_filter(HX, 2 * pd + 1)[pd:-pd, pd:-pd]; hm2, hm = hm, hm.ravel()
        tun = self.tunnel_mask(i); near_t = tun
        if self.bore and self.C.rng('tunnel'):
            t = self.C.rng('tunnel'); near_t = (i > t[0] - (3 if self.lined else 14)) & (i < t[1] + (3 if self.lined else 14))
        def f(x, y, z):
            ny = x.size // (n * n); H = col(h, ny); S = np.minimum(col(sl, ny), 7.0); f0 = (H - y) / np.sqrt(1 + S * S); GX, GZ = col(sx, ny), col(sz, ny)
            # beside a cliff the ground is nearest sideways: true distance, slope and lie of the wall, so relief stands out from the face and never tears it
            dh, ux, uz = [a.ravel() for a in wall_field(HX, lm, hm2, n, pd, y.reshape(n, ny, n)[0, :, 0].astype(np.float64), cell, DIR16)]; m = dh < 1e8; dv = np.abs(H[m] - y[m]); q = dh[m]; k = ss(.03, .5, dv); s1 = np.minimum(dv / np.maximum(q, .02), 7.0); f0[m] = mix(f0[m], np.sign(H[m] - y[m]) * dv * q / np.sqrt(dv * dv + q * q + 1e-9), k); S[m] = mix(S[m], s1, k); GX[m] = mix(GX[m], ux[m] * s1, k); GZ[m] = mix(GZ[m], uz[m] * s1, k)
            b = np.abs(f0) < 7.0
            if b.any():
                r = np.zeros_like(f0); self.sxz = (GX[b], GZ[b]); r[b] = self.rock(x[b], y[b], z[b], S[b], col(d, ny)[b], cell); f0 = f0 + r - np.maximum(y - col(hm, ny) - 0.3, 0) * 1.5
            D, I, L, R = col(d, ny), col(i, ny), col(lat, ny), col(ry, ny)
            f0 = self.carve(x, y, z, f0, D, I, L, R)
            # nothing ever grows into the road corridor
            opn = ~col(tun, ny) if not self.bore else np.ones_like(f0, bool)
            free = np.maximum(np.abs(L) * 0 + D - (self.edge + 0.9), np.maximum((y - R) - 9.0, -(y - R) - 0.06))
            keep = np.minimum(f0, free); f0 = np.where(~col(tun, ny) & ~col(self.bridge_mask(i), ny), keep, f0)
            if self.bore and near_t.any():
                m = col(near_t, ny) & (D < 30)
                if m.any():
                    q = self.bore_sdf(x[m], y[m], z[m], D[m], I[m], L[m], R[m]) + (-1.5 if self.lined else 0.55 * N.fbm3(x[m], y[m], z[m], 2.6, 1.9, 2.6, 3, 91) - 0.15)
                    f0[m] = np.minimum(f0[m], q)
            return f0
        lo = float(h.min())
        if self.bore and near_t.any(): lo = min(lo, float(np.where(near_t & (d < 30), ry, 1e9).min()) - 1.5)
        return f, h, lo
    # -------- build
    def shade_bore(self, m):
        """daylight dies away inside the tunnel: baked into the occlusion"""
        p, col = m[0], m[2]; d, i, lat, ry = self.C.near(p[:, 0].astype(float), p[:, 2].astype(float)); t = self.C.rng('tunnel'); k = np.minimum(i - t[0], t[1] - i) * self.C.step; inside = (k > -4) & (d < self.edge + 2.2) & (p[:, 1] - ry < self.bore_h + 1.6)
        col[inside, 3] = (col[inside, 3] * (0.07 + 0.93 * np.exp(-np.maximum(k[inside], 0) / 9.0))).astype(np.uint8)
    def tiles(self):
        S = 40.0; X0 = math.floor(self.x0 / 80) * 80; Z0 = math.floor(self.z0 / 80) * 80
        nx = int(math.ceil((self.x0 + self.nx * CELL - X0) / S)); nz = int(math.ceil((self.z0 + self.nz * CELL - Z0) / S)); nx += nx % 2; nz += nz % 2
        cx = X0 + (np.arange(nx) + .5) * S; cz = Z0 + (np.arange(nz) + .5) * S; A, B = np.meshgrid(cx, cz)
        d = self.C.near(A.ravel(), B.ravel())[0].reshape(nz, nx); near = d < self.near_r + S * 0.7; mid = d < self.mid_r; out = []
        for (ex, ez, r) in self.extra(): mid |= np.hypot(A - ex, B - ez) < r + S
        for jz in range(0, nz, 2):
            for jx in range(0, nx, 2):
                q = near[jz:jz + 2, jx:jx + 2]
                if not q.any():
                    if mid[jz:jz + 2, jx:jx + 2].any(): out.append((X0 + jx * S, Z0 + jz * S, 80.0, self.mid_cell))
                else:
                    for a in range(2):
                        for b in range(2): out.append((X0 + (jx + b) * S, Z0 + (jz + a) * S, S, self.near_cell if q[a, b] else self.mid_cell))
        return out
    def extra(self): return []
    def top(self, x0, z0, s):
        """height that free-standing rock reaches over this block, above the ground's own height"""
        return -1e9
    def build(self, only=None, part=None):
        T = self.tiles(); sfx = '' if part is None else f'.{part[0]}'; w = Writer(f'{OUT}/{self.id}_near{sfx}'); m = Writer(f'{OUT}/{self.id}_mid{sfx}'); cov = []
        if part: T = T[part[0]::part[1]]
        for (x0, z0, s, c) in T:
            cov.append((x0, z0, s))
            if only and not only(x0 + s / 2, z0 + s / 2): continue
            f, h, lo = self.make_sdf(x0, z0, s, c); r = voxel_chunk(f, x0, z0, s, c, lo - 6, max(float(h.max()) + 6, self.top(x0, z0, s)), self.attr, self.bed)
            if self.bore and not self.lined and r: self.shade_bore(r)
            (w if c == self.near_cell else m).add(r, f'{int(x0)}_{int(z0)}')
        w.close(); m.close(); self.cover = cov
    def ring(self, r, cell, inner_mask, name, tile=64):
        """heightfield out to r metres, split into tiles; inner_mask(x,z) True where a finer layer already covers"""
        cx, cz = self.C.cx, self.C.cz; n = int(2 * r / cell) + 1; gx = cx - r + np.arange(n) * cell; gz = cz - r + np.arange(n) * cell; X, Z = np.meshgrid(gx, gz)
        H = np.concatenate([self.height(a.ravel(), b.ravel()) for a, b in zip(np.array_split(X, 16), np.array_split(Z, 16))]).reshape(n, n)
        cov = inner_mask(X, Z); H = np.where(ndimage.binary_erosion(cov, iterations=1), H - cell * 0.35, H); vis = ~ndimage.binary_erosion(cov, iterations=2)
        gzr, gxr = np.gradient(H, cell); nn = np.stack([-gxr, np.ones_like(H), -gzr], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
        w = Writer(f'{OUT}/{self.id}_{name}')
        for a in range(0, n - 1, tile):
            for b in range(0, n - 1, tile):
                s = np.s_[a:min(a + tile + 1, n), b:min(b + tile + 1, n)]
                if vis[s].any(): w.add(grid_mesh(X[s], Z[s], H[s], self.attr_far, vis[s], nn[s], self.bed), f'{name}_{a}_{b}')
        w.close(); return X, Z, H
    def attr_far(self, p, n, ao): return self.attr(p, n, ao)
    def covered(self, X, Z):
        m = np.zeros(X.shape, bool)
        for (x0, z0, s) in self.cover: m |= (X >= x0) & (X <= x0 + s) & (Z >= z0) & (Z <= z0 + s)
        return m
    def rings(self):
        T = self.tiles(); self.cover = [t[:3] for t in T]; c0 = min(t[0] for t in T); c1 = min(t[1] for t in T); k = np.zeros((400, 400), bool)
        for (x0, z0, s) in self.cover: a, b = int((z0 - c1) / 40), int((x0 - c0) / 40); e = int(s / 40); k[a:a + e, b:b + e] = True
        def inner(X, Z):
            a = np.floor((Z - c1) / 40).astype(int); b = np.floor((X - c0) / 40).astype(int); ok = (a >= 0) & (b >= 0) & (a < 400) & (b < 400); return np.where(ok, k[np.clip(a, 0, 399), np.clip(b, 0, 399)], False)
        self.ring(self.outer_r, self.outer_cell, inner, 'outer')
        cx, cz, r = self.C.cx, self.C.cz, self.outer_r; self.ring(self.far_r, self.far_cell, lambda X, Z: (np.abs(X - cx) < r - 10) & (np.abs(Z - cz) < r - 10), 'far')
    def collision(self):
        """the 4 m grid the physics and the game's height queries use"""
        H = self.height(self.GX.ravel(), self.GZ.ravel()).reshape(self.GX.shape); tun = self.tunnel_mask(self.gi)
        # the 4 m physics grid may not lean into the road from a steep bank: push the nodes beside it under the tarmac
        H = np.where(~tun & (self.gd < self.edge + 6.0), np.minimum(H, self.gy - 0.55), H)
        hole = tun & (self.gd < self.hw + 4.5 + 3.0); d = f'{ROOT}/data/world/'
        H.astype('<f4').tofile(d + self.id + '_h.bin'); (hole.astype(np.uint8) * 2).tofile(d + self.id + '_m.bin'); self.H = H; return H
