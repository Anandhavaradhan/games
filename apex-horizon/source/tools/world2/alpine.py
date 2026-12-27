from biome import *
from erode import erode
import hairpins

class Alpine(Biome):
    """Stelvio Frost: a pass road on a snowy shoulder above a deep valley, real drainage-carved mountains all round."""
    width = 10.0; shoulder = 0.9; blend = 4.0; bore = True; bore_h = 6.3; near_r = 46.0; far_r = 10500.0; far_cell = 28.0; GH = 21.0
    SECOND = 90.0; near_cell = .8
    def prep(self):
        self.scans(('marble_cliff_05', 17.0), ('rock_face_04', 7.0), ('marble_cliff_02', 52.0), (1.5, .8, 3.4))
        C = self.C; c = 26.0; R = 10900.0; n = int(2 * R / c); cx, cz = C.cx, C.cz; gx = cx - R + np.arange(n) * c; gz = cz - R + np.arange(n) * c; X, Z = np.meshgrid(gx, gz); x, z = X.ravel(), Z.ravel(); f = f'{OUT}/t03_erosion.npy'; key = os.path.getmtime(__file__)
        d, i, lat, ry = C.near(x, z); D = d.reshape(n, n); fl = self.floor(x, z).reshape(n, n)
        # the great valley west of the pass, its river winding down to the south, and a side valley to the north-east
        vx = lambda q: -900 + 260 * np.sin(q / 1500.0 + .6) + 120 * np.sin(q / 640.0); vh = lambda q: -330 - .028 * (q - 0)
        v1 = np.abs(X - vx(Z)) ; V = v1 < 45; nv = np.abs(Z - (-1500 + 300 * np.sin(X / 1300.0) + .25 * X)); V2 = (nv < 40) & (X > -900)
        if not os.path.exists(f) or os.path.getmtime(f) < key:
            fix = (D < 40) | V | V2; edge = np.zeros_like(fix); edge[[0, -1]] = True; edge[:, [0, -1]] = True; r = np.hypot(X - cx, Z - cz); near = np.exp(-(D / 520.0) ** 2)
            up = 1.0 + .7 * N.fbm2(x, z, 3600.0, 2, 401).reshape(n, n) + .45 * ss(2200, 5200, r); up = np.clip(up, .3, 2.0) * (1 - .985 * near) * (1 - .5 * ss(8200, 10600, r)); h0 = np.where(D < 1200, fl, 0) * near - 150 * (1 - near) + 210 * N.fbm2(x, z, 1500.0, 5, 403).reshape(n, n) + 8 * np.random.default_rng(5).random((n, n))
            h0 = np.where(V, vh(Z), h0); h0 = np.where(V2, -150 + .05 * np.maximum(X, -900) + 25, h0); h0 = np.where(D < 40, fl, h0); h0 = np.where(edge, -100, h0)
            K = 1.0 * (1 + .55 * N.fbm2(x, z, 900.0, 2, 405).reshape(n, n)) * (1 - .93 * np.exp(-(D / 430.0) ** 2)); E, A = erode(h0, up * 62.0, K, fix | edge, c, 64, 1.0, .42, .95 + .55 * np.clip(N.fbm2(x, z, 700.0, 3, 407).reshape(n, n) + .3, 0, .9)); np.save(f, E); print('peaks', E.max(), 'valley', E.min(), flush=True)
        E = np.load(f); self.E = Grid(gx[0], gz[0], c, ndimage.gaussian_filter(E, .55)); self.r0 = r = np.hypot(X - cx, Z - cz)
        t = C.rng('tunnel'); mid = (t[0] + t[1]) // 2; self.us = C.out; self.tm = t
        b = C.rng('bridge'); m = (b[0] + b[1]) // 2; self.B = np.array([C.x[m], C.z[m]]); self.bt = C.f[m]; self.bo = C.r[m] * C.out; self.bh = (b[1] - b[0]) * C.step / 2
        # rock cuts beside the road: (inner, outer) distance to the bank and its height
        self.D0 = self.lap_grid([(0, 30, 30), (200, 26, 24), (300, 12, 12), (420, 10, 16), (520, 12, 10), (650, 10, 10), (735, 9, 9), (840, 9, 9), (890, 10, 10), (1020, 10, 10), (1100, 12, 11), (1200, 9, 16), (1300, 8, 30), (1420, 9, 30), (1500, 24, 26)], 10)
        self.HC = self.lap_grid([(0, 1, 1), (120, 0, 3), (230, 1, 0), (300, 3, 4), (400, 2.5, 1), (460, 3, 0), (540, 2.5, 3), (650, 4, 5), (735, 0, 9), (845, 0, 9), (890, 4, 5), (1020, 4, 5), (1100, 1.5, 4), (1160, 4, 1), (1230, 6, 0), (1330, 8, 0), (1420, 5, 0), (1500, 2, 1)], 14)
    def land(self, x, z, d, i, lat, ry):
        x = x.astype(np.float64); z = z.astype(np.float64); C = self.C; e = d - self.edge; far = ss(500, 1500, d); near = 1 - far; wa = ss(60, 700, d); E = self.E(x + wa * (150 * N.fbm2(x, z, 900.0, 2, 441) + 12 * N.fbm2(x, z, 170.0, 2, 442)), z + wa * (150 * N.fbm2(x, z, 900.0, 2, 443) + 12 * N.fbm2(x, z, 170.0, 2, 444)), 3)
        w = 5.0 * N.fbm2(x, z, 46.0, 3, 21) + 1.4 * N.fbm2(x, z, 9.0, 2, 25); o = lat * C.out
        det = 14 * N.fbm2(x, z, 120.0, 4, 411) * far * ss(-250, 300, E) + 34 * (N.ridge2(x, z, 210.0, 5, 413) - .5) * far + 5.0 * N.fbm2(x, z, 60.0, 3, 415) * ss(12, 90, d)
        h = E + det; fl = self.floor(x, z); k = np.exp(-(e / 34.0) ** 2); h = h * (1 - k) + fl * k
        # wind-packed drifts, and knolls of bare rock standing out of the snow
        h += (.9 * N.fbm2(x, z, 26.0, 2, 421) + .35 * N.fbm2(x, z, 7.0, 2, 422)) * ss(3, 14, e) * near
        kn = ss(.16, .34, N.fbm2(x, z, 88.0, 3, 423) + .10 * N.fbm2(x, z, 17.0, 2, 424)) * ss(14, 34, e); h += kn * (5 + 9 * N.fbm2(x, z, 120.0, 1, 425)) * near + 1.5 * kn * N.fbm2(x, z, 14.0, 2, 426)
        hc = np.maximum(self.HC(x, z), 0) * (1 + .6 * N.fbm2(x, z, 60.0, 2, 33)); p = np.maximum(d - self.D0(x, z) + w * ss(2, 12, e) * .7, 0); h += hc * np.clip(p / (1.2 + .16 * hc), 0, 1) ** .8 * np.exp(-np.maximum(p - 26, 0) / 60)
        # below the drop the mountainside falls away from the road's edge
        dr = C.rng('drop'); kd = ss(dr[0] - 70, dr[0] - 10, i) * (1 - ss(dr[1] + 10, dr[1] + 70, i)); fall = np.where(o > 0, kd * np.maximum(e - 2, 0) * .72, 0); lo = np.minimum(h, ry - fall + (6 * N.fbm2(x, z, 34.0, 3, 431) + 30 * N.fbm2(x, z, 160.0, 3, 432) * ss(30, 160, e)) * ss(4, 20, e)); lo = np.maximum(lo, np.minimum(h, -318 + .06 * e)); q = 1 - ss(470, 820, e); h = np.where(fall > 0, lo * q + h * (1 - q), h)
        # across from the drop a flank rises again, cut by the hairpins of the old pass road
        c0 = hairpins.cone(x, z); m = (c0 > -260) & (e > 45)
        if m.any():
            X, Z = x[m], z[m]; dl, hl = hairpins.near(X, Z); rough = 30 * N.fbm2(X, Z, 210.0, 4, 451) + 20 * (N.ridge2(X, Z, 130.0, 4, 453) - .5) + 3 * N.fbm2(X, Z, 22.0, 3, 455); fk = c0[m] - 1.7 * np.maximum(0, -120 - c0[m]) + rough * (.10 + .90 * ss(18, 75, dl)); fk = fk - 420 * (1 - ss(45, 170, e[m])); hh_ = -smin(-h[m], -fk, 22.0); hh_ = np.where(c0[m] > -230, hh_, h[m]); h[m] = mix(np.where(dl < 40, hl - .35, 0), hh_, ss(5.4, 17, dl))
        # snow bank thrown up by the plough behind the rail
        h += np.where((e > .3) & (e < 6), (.75 + .35 * N.fbm2(x, z, 5.0, 2, 433)) * ss(.2, 1.3, e) * (1 - ss(1.8, 5.5, e)), 0)
        # gallery: the hillside runs over the roof on the upper side, open slope below
        t = self.tm; g = (i > t[0] - 1.5) & (i < t[1] + 1.5); ge = np.minimum(i - t[0], t[1] - i) * C.step; lu = o; wd = self.edge + .5; roof = ry + 7.75 + .3 * N.fbm2(x, z, 6.0, 2, 441) + .62 * np.maximum(lu - wd, 0) + 1.5 * w * ss(3, 14, lu - wd)
        dn = ry - .5 - .55 * np.maximum(-lu - wd - 1.7, 0) + .5 * w * ss(2, 12, -lu - wd); gal = np.where(lu > -(wd + 1.2), roof, np.minimum(dn, h)); hh = np.where(g & (d < 60), np.where(d < 34, gal, gal * (1 - ss(34, 60, d)) + h * ss(34, 60, d)), h)
        side = (~g) & (ge > -46) & (ge <= 1.5 * C.step) & (lu > 0) & (d < 60); s = ss(-46, 0, ge) * ss(self.edge + 2, self.edge + 9, lu); hh = np.where(side, np.maximum(hh, hh * (1 - s) + (roof - 1.5) * s), hh); h = hh
        # gorge under the truss bridge, opening towards the outer valley
        a = (x - self.B[0]) * self.bt[0] + (z - self.B[1]) * self.bt[1]; b = (x - self.B[0]) * self.bo[0] + (z - self.B[1]) * self.bo[1]; c = 40 * np.sin(b / 120.0) * ss(30, 160, np.abs(b)); hw = self.bh * .82 + .10 * np.maximum(b, 0); gg = hw - np.abs(a - c) - .8 * np.maximum(-b - 70, 0) + 1.3 * w; gg = np.where(b < 420, gg, -30)
        dep = 58 + .16 * np.clip(b, 0, 420); q = np.maximum(gg, 0); v = .42 * dep * np.clip(q / 5, 0, 1) + 4 * np.clip((q - 5) / 9, 0, 1) + .25 * dep * np.clip((q - 14) / 5, 0, 1); r = np.maximum(q - 19, 0); v += (.33 * dep - 4) * (1 - np.exp(-r / 26.0)); return np.where(gg > 0, np.minimum(h, np.maximum(np.minimum(h, ry * 0 + fl + 3) - v, h - 400)), h)
    def bore_sdf(self, x, y, z, d, i, lat, ry):
        """open-sided: cut wall on the hill side, sky on the other"""
        lu = lat * self.C.out; ty = y - ry; return np.maximum(np.maximum(lu - (self.edge + .70), ty - 6.6), np.maximum(-ty - .4, -(lu + self.edge + 16)))
    def shade_bore(self, m): pass
    def rock(self, x, y, z, sl, d, cell):
        x = x.astype(np.float64); y = y.astype(np.float64); z = z.astype(np.float64); steep = ss(.62, 1.25, sl); S = self.scan_rock(x, y, z, cell, self.second(x, z)); u = x * .8 + y * .6; v = y * .8 - x * .6 # foliation dips to one side
        _, c1, i1 = N.cell3(u, v, z, 11.0, 5.0, 13.0, 61); r = steep * (S + (i1 - .5) * 2.6 - .9 * (1 - ss(0, .06, c1))); r = np.where(r < -1.8, -1.8 + (r + 1.8) * .3, r)
        return r * ss(self.edge + .8, self.edge + 3, d) + .08 * N.fbm3(x, y, z, 2.6, 2.6, 2.6, 2, 67) * ss(self.edge + .8, self.edge + 2, d)
    def attr(self, p, n, ao):
        x, y, z = p[:, 0].astype(float), p[:, 1].astype(float), p[:, 2].astype(float); br = N.fbm2(x, z, 36.0, 3, 91); fine = N.fbm3(x, y, z, 5.0, 5.0, 5.0, 2, 92)
        rk = 1 - ss(.56, .75, n[:, 1] + .10 * br + .12 * fine); bare = ss(.30, .5, br) * ss(.97, .86, n[:, 1]) * (1 - rk); return np.stack([rk, bare * .9, bare * .5 * ss(-.1, .3, fine), ao], 1) * 255
    def attr_far(self, p, n, ao):
        x, y, z = p[:, 0].astype(float), p[:, 1].astype(float), p[:, 2].astype(float); g = np.hypot(n[:, 0], n[:, 2]) + 1e-6; al = (x * n[:, 0] + z * n[:, 2]) / g; ac = (x * -n[:, 2] + z * n[:, 0]) / g
        # couloirs: snow lies in stripes that run down the fall line
        st = N.fbm2(ac, y * .25, 85.0, 3, 95); st2 = N.fbm2(x, z, 420.0, 3, 96); rk = 1 - ss(.65, .81, n[:, 1] + .20 * st + .10 * st2 - .00006 * np.maximum(0, 500 - y)); low = ss(-60, -260, y); return np.stack([rk, low * .6 * (1 - rk), low * .2, np.ones(len(p))], 1) * 255
    def extra(self): return [(p[0], p[2], 60) for p in hairpins.ALL[::24]]
    def flora(self, S):
        clear = lambda x, z: ss(8, 14, hairpins.near(x, z)[0]); G = lambda a: 1 - ss(.35, .7, a[:, 0]); patch = lambda x, z, s, k: ss(-.05, .3, N.fbm2(x, z, s, 3, k)); flat = lambda n, lo=.6: ss(lo, lo + .15, n[:, 1]); T = [('fir_a', 1), ('fir_b', 1.3), ('firlet_a', 1.2), ('firlet_b', 1)]
        gorge = lambda x, z: np.exp(-((x - self.B[0]) ** 2 + (z - self.B[1]) ** 2) / 260.0 ** 2)
        S.throw(T, lambda x, z, y, n, a, d, i, l, r: clear(x, z) * flat(n) * G(a) * (.0002 + .003 * patch(x, z, 95, 305) * ss(50, -20, y) + .016 * gorge(x, z)), ('near', 'mid'), (.55, 1.1), (0, .1), 0, .3, 128, 2.6, off=4.0)
        S.throw(T[:3], lambda x, z, y, n, a, d, i, l, r: flat(n, .55) * G(a) * (.013 * patch(x, z, 260, 307) * ss(120, -40, y)), ('outer',), (.7, 1.3), (0, .1), 0, .3, 384, 4.0)
        S.throw([('tuft_dry_a', 1), ('tuft_dry_b', 1)], lambda x, z, y, n, a, d, i, l, r: (a[:, 1] * 1.6 + .01) * flat(n) * np.exp(-np.maximum(d - 12, 0) / 40), ('near',), (.4, .9), (.1, .6), .3, .05, 48, dmax=90, off=1.6)
        S.throw([('burch_c', 1), ('shrub2_d', 1), ('rooibos', 1)], lambda x, z, y, n, a, d, i, l, r: (a[:, 1] * .12 + .0012) * flat(n), ('near', 'mid'), (.45, .9), (.5, 1.0), .1, .15, 64, 1.2, off=2)
        B = [f'boulder{k}' for k in range(8, 16)] + [f'slab{k}' for k in range(4)]
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: G(a) * flat(n) * (.0015 + .03 * patch(x, z, 26, 311) ** 2), ('near',), (.3, 2.6), (0, 0), .6, .3, 64, stretch=2.4, off=2.0)
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: clear(x, z) * G(a) * flat(n) * (.0006 + .010 * patch(x, z, 40, 311) ** 2), ('mid',), (.8, 5.0), (0, 0), .6, .3, 96, stretch=2.0)
        W = [f'snow{k}' for k in range(4)]; S.verge(W, 1.6, (.45, 1.0), (.10, .34), (0, 0), stretch=1.2, chunk=48)
        S.throw(W, lambda x, z, y, n, a, d, i, l, r: (d < self.edge + 4) * ss(.8, .93, n[:, 1]) * .5, ('near',), (.18, .62), (0, 0), .4, .15, 48, stretch=1.2, off=.35, dmax=14)
