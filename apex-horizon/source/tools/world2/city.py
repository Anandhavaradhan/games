from biome import *

class City(Biome):
    """Neo-Harbor: quays, port land and a dry hillside above the bay. Follows the first map's layout, so the skyline, port and marina keep their places."""
    width = 14.0; shoulder = 2.4; blend = 3.0; bore = True; lined = True; water = -3.0; far_r = 9000.0; far_cell = 40.0; near_r = 40.0
    near_cell = .85
    def beds(self, x, y, z): return y + 3.0 * N.fbm2(x, z, 200.0, 2, 51) + .12 * x - .06 * z
    def prep(self):
        self.scans(('marble_cliff_03', 12.0), ('cliff_side', 5.6), ('marble_cliff_04', 38.0), (.9, .6, 1.9))
        W = json.load(open(f'{ROOT}/data/world/t01.json')); D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data'); H = np.fromfile(D + '/t01_h.bin', '<f4').reshape(W['nz'], W['nx']); self.O = Grid(W['x0'], W['z0'], W['cell'], H); self.OX = (W['x0'], W['x0'] + (W['nx'] - 1) * W['cell'], W['z0'], W['z0'] + (W['nz'] - 1) * W['cell'])
        from scipy.ndimage import distance_transform_edt; self.WD = Grid(W['x0'], W['z0'], W['cell'], distance_transform_edt(H > -3.0) * W['cell'])  # how far inland a place lies
        self.LD = Grid(W['x0'], W['z0'], W['cell'], distance_transform_edt(H > 24.0) * W['cell'])  # and how far from the low ground round the hills
        F = W['far']; n = int(F['n']); self.F = Grid(F['x0'], F['z0'], F['cell'], np.fromfile(D + '/t01_far.bin', '<f4').reshape(n, n))
        t = self.C.rng('tunnel'); self.tm = t
    def land(self, x, z, d, i, lat, ry):
        x = x.astype(np.float64); z = z.astype(np.float64); a = self.OX; q = np.minimum(np.minimum(x - a[0], a[1] - x), np.minimum(z - a[2], a[3] - z)); k = ss(0, 160, q); e = d - self.edge
        o1 = self.O(x, z, 1); o3 = self.O(x, z, 3); o = np.where(o1 > 6, o3, o1); f = self.F(x, z, 3); in_hp = ss(0, 30, np.minimum(np.minimum(x + 275, -95 - x), np.minimum(z - 150, 420 - z))) * ss(self.edge + 5, self.edge + 26, d); dw = self.WD(x, z); sl_ = 2.0 + 1.02 * dw + 9.0 * N.fbm2(x, z, 52.0, 3, 27); bn = sl_ / 17.0 + .5 * N.fbm2(x, z, 70.0, 2, 28); fr = bn - np.floor(bn); sl_ = sl_ + 17.0 * (np.where(fr < .66, fr * .45, .297 + 2.07 * (fr - .66)) - fr) * ss(4, 16, dw)  # the hill inside the hairpin comes down to the dock in scrub slopes and rock steps, not in one wall
        o = np.where(o > 1, mix(o, smin(o, np.maximum(sl_, 1.2), 6.0), in_hp), o); ld = self.LD(x, z); m2 = ss(0, 30, np.minimum(np.minimum(x + 215, 40 - x), np.minimum(z - 165, 400 - z))) * ss(self.edge + 8, self.edge + 30, d); s2 = 19.0 + .92 * ld + 8.0 * N.fbm2(x, z, 48.0, 3, 37); b2 = s2 / 15.0 + .5 * N.fbm2(x, z, 64.0, 2, 38); f2 = b2 - np.floor(b2); s2 = s2 + 15.0 * (np.where(f2 < .66, f2 * .45, .297 + 2.07 * (f2 - .66)) - f2) * ss(4, 16, ld)
        o = np.where(o > 20, mix(o, smin(o, s2, 6.0), m2), o); # the mesa beside the bridge is a hill you could climb, not a table cut off on all sides
        hill = ss(5, 16, o); w = 4.0 * N.fbm2(x, z, 40.0, 3, 21) + 1.2 * N.fbm2(x, z, 9.0, 2, 25)
        o = o + hill * (w * ss(3, 16, e) + 2.0 * np.sign(w) * ss(3, 5, np.abs(w)) * ss(6, 18, e))
        # quay walls: the edge of the land drops straight into the harbour
        o = np.where((o < .9) & (o > -8.6), np.where(o > -2.2, np.maximum(o, .9 - .0 * o), -9.0), o); far = np.where(f > 1.5, f + ss(6, 40, f) * (16 * N.fbm2(x, z, 260.0, 4, 31) + .18 * f * (N.ridge2(x, z, 700.0, 4, 32) - .4)), np.where(f > -1.5, 1.2, -10.0)); h = o * k + far * (1 - k); h = np.where((k > 0) & (k < 1) & (np.minimum(o, far) < -2) & (h < 1), -9.0, h)
        # the hill over the tunnel
        t = self.tm; g = (i > t[0] - .5) & (i < t[1] + .5); return np.where(g & (d < 40), np.maximum(h, ry + 9.2 + 2.2 * ss(2, 24, np.minimum(i - t[0], t[1] - i) * 2)), h)
    def rock(self, x, y, z, sl, d, cell):
        x = x.astype(np.float64); y = y.astype(np.float64); z = z.astype(np.float64); hill = ss(4.5, 8, y); steep = ss(.75, 1.5, sl) * hill; yb = self.beds(x, y, z); P, K = BEDS['city'].at(yb, cell); r = steep * (self.scan_rock(x, yb, z, cell, K) + P * (.3 + .7 * K)); _, j1, a1 = N.cell2(x + 3 * N.fbm2(x, z, 14.0, 2, 73), z, 13.0, 75); r = r + steep * (1.9 * a1 * ss(0, .10, j1) - .7)
        return np.maximum(r, -1.6) * ss(self.edge + .8, self.edge + 3, d) + hill * (.1 * N.fbm3(x, y, z, 3.0, 3.0, 3.0, 2, 67) + .08 * N.fbm3(x, y, z, 1.4, 1.4, 1.4, 2, 68)) * ss(self.edge + .8, self.edge + 3, d)
    def attr(self, p, n, ao):
        x, y, z = p[:, 0].astype(float), p[:, 1].astype(float), p[:, 2].astype(float); hill = ss(4.5, 8, y); rk = 1 - ss(.62, .84, n[:, 1]); v = np.where(hill > .5, 1.0, ss(.12, .22, N.fbm2(x, z, 75.0, 2, 91))) * (1 - rk); g = ss(.0, .3, N.fbm2(x, z, 14.0, 3, 93)) * hill * (1 - rk); return np.stack([rk, v, g, ao], 1) * 255
    def flora(self, S):
        import flyover; fc = flyover.clear
        G = lambda a: 1 - ss(.3, .65, a[:, 0]); patch = lambda x, z, s, k: ss(-.2, .3, N.fbm2(x, z, s, 3, k)); flat = lambda n, lo=.6: ss(lo, lo + .14, n[:, 1]); hill = lambda y: ss(4.5, 8, y)
        M = [('burch_b', 1), ('burch_c', 1), ('lucida_a', 1), ('lucida_b', 1), ('shrub2_a', .7), ('shrub2_c', .7), ('oak_c', .5)]; T = [('tuft_dry_a', 1), ('tuft_dry_c', .7), ('tuft_green_b', 1.4)]
        S.throw(T, lambda x, z, y, n, a, d, i, l, r: hill(y) * flat(n) * G(a) * (.7 + 1.3 * patch(x, z, 14, 301)) * np.exp(-np.maximum(d - 18, 0) / 26), ('near', 'mid'), (.5, 1.25), (0, .4), .3, .02, 32, dmax=110, off=.3)
        S.throw(M, lambda x, z, y, n, a, d, i, l, r: fc(x, z) * hill(y) * flat(n, .5) * G(a) * (.10 + .22 * patch(x, z, 26, 303)), ('near', 'mid'), (.6, 1.4), (0, .3), .15, .05, 64, 1.0, off=1.5)
        S.throw([('oak_a', 1), ('oak_b', 1), ('oak_c', 1), ('stonepine_b', .15)], lambda x, z, y, n, a, d, i, l, r: fc(x, z) * hill(y) * flat(n, .62) * G(a) * (.006 + .020 * patch(x, z, 60, 305)), ('near', 'mid'), (1.0, 2.0), (0, .15), 0, .1, 128, 3.4, off=3)
        S.throw([('oak_a', 1), ('oak_c', 1), ('oak_b', 1)], lambda x, z, y, n, a, d, i, l, r: hill(y) * flat(n, .7) * (.003 + .010 * patch(x, z, 160, 307)), ('outer',), (1.4, 2.6), (0, .15), 0, .1, 384, 4.0)
        S.throw([('jacaranda', 1), ('oak_a', 2.4)], lambda x, z, y, n, a, d, i, l, r: fc(x, z) * (y < 5) * (y > .5) * a[:, 1] * flat(n, .9) * .0035, ('near', 'mid'), (.55, 1.0), (0, .1), 0, .05, 160, 7.0, off=5)
        B = [f'boulder{k}' for k in range(8, 16)]; ST = [f'stone{k}' for k in range(5)]
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: hill(y) * flat(n, .5) * G(a) * (.002 + .035 * patch(x, z, 18, 331) ** 3), ('near', 'mid'), (.3, 1.8), (0, 0), .5, .25, 64, stretch=1.7, off=1.2)
        S.throw(ST, lambda x, z, y, n, a, d, i, l, r: hill(y) * flat(n, .5) * (.05 + .6 * a[:, 2]), ('near',), (.05, .26), (0, 0), .8, .2, 40, dmax=60, off=.3)
        # palms along the promenade, the strip between the straights and the far shore
        P = np.array([[float(q) for q in it[:3]] for it in json.load(open(f'{ROOT}/data/world/t01.json'))['scenery']['tree_palm']]); r = np.random.default_rng(7); keep = ~((P[:, 0] > 70) & (P[:, 0] < 420) & (P[:, 2] > 0) & (P[:, 2] < 48)); P = P[keep]; far = np.stack([np.arange(-60, 1010, 11.0) + r.uniform(-2, 2, 98), np.zeros(98), np.full(98, -296.0) + r.uniform(-1.5, 1.5, 98)], 1); row = np.stack([np.arange(20, 880, 13.0), np.zeros(67), np.full(67, -14.6)], 1); P = np.concatenate([P, far]); h = self.height(P[:, 0], P[:, 2]); m = (h > .3) & (self.C.near(P[:, 0], P[:, 2])[0] > self.edge + 2.2); P = P[m]; h = h[m]
        S.put([('palm_a', 1), ('palm_b', 1.3), ('palm_c', .8)], np.concatenate([np.stack([P[:, 0], h, P[:, 2]], 1), np.tile([0, 1.0, 0], (len(P), 1))], 1), (.85, 1.2), (0, .3), 0, .06, 160)
