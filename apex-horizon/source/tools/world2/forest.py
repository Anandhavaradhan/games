from biome import *
import glen
mix_ = lambda a, b, t: a + (b - a) * t
nrm3 = lambda v: v / np.linalg.norm(v)

class Forest(Biome):
    """Ember Forest: old redwoods on rolling ground, mossy granite breaking out of the banks, a boulder-choked river under the bridge."""
    width = 11.0; shoulder = 1.4; blend = 5.0; bore = True; lined = True; near_r = 44.0; far_r = 9000.0; far_cell = 32.0; river = -24.0
    SECOND = 40.0; near_cell = .85
    def prep(self):
        self.scans(('rock_face_04', 6.0), ('mossy_rock', 5.0), ('marble_cliff_06', 24.0), (.6, .4, 1.5))
        C = self.C
        self.D0 = self.lap_grid([(0, 14, 12), (110, 9, 14), (220, 13, 9), (330, 16, 10), (420, 9, 9), (500, 9, 8), (548, 7, 7), (690, 7, 7), (735, 9, 9), (910, 9, 9), (985, 8, 10), (1050, 9, 8), (1130, 10, 12), (1210, 8, 18), (1340, 8, 20), (1420, 13, 16)], 10)
        self.HC = self.lap_grid([(0, 1.5, 2.5), (110, 4.5, 1.5), (220, 2, 4), (330, 3, 5), (420, 3.5, 5), (500, 5, 6), (548, 8, 8), (690, 8, 8), (735, 5, 5), (910, 5, 5), (985, 5, 2.5), (1050, 2.5, 6), (1130, 4, 2), (1210, 6, 0), (1340, 6, 0), (1420, 2, 2)], 14)
        t = C.rng('tunnel'); m = (t[0] + t[1]) // 2; self.TP = np.array([C.x[m], C.z[m]]); self.tt = C.f[m]; self.tr = C.r[m]; self.th = (t[1] - t[0]) * C.step / 2
        b = C.rng('bridge'); m = (b[0] + b[1]) // 2; self.B = np.array([C.x[m], C.z[m]]); self.bt = C.f[m]; self.bo = C.r[m] * C.out; self.bh = (b[1] - b[0]) * C.step / 2
    def river_axis(self, b): return 46 * np.sin(b / 105.0) * ss(20, 120, np.abs(b)) + 22 * np.sin(b / 41.0) * ss(40, 160, np.abs(b))
    def lanes(self): return glen.heights(lambda x, z: self._land(x, z, *self.C.near(x, z)))
    def land(self, x, z, d, i, lat, ry):
        h = self._land(x, z, d, i, lat, ry); dl, il = glen.lane(x, z); k = dl < 40
        if k.any(): h[k] = mix(np.concatenate(self.lanes())[il[k]], h[k], ss(6, 20, dl[k]))
        return h
    def _land(self, x, z, d, i, lat, ry):
        x = x.astype(np.float64); z = z.astype(np.float64); C = self.C; e = d - self.edge; near = self.edge_fade(x, z, 250, 1100); fl = self.floor(x, z); o = lat * C.out
        big = 170 * N.fbm2(x, z, 1500.0, 4, 11) + 60 * (N.ridge2(x, z, 620.0, 3, 12) - .45); r = np.hypot(x - C.cx, z - C.cz); mt = big + ss(1200, 5200, r) * (190 + 420 * N.fbm2(x, z, 2600.0, 4, 13)) + 60
        h = fl * near + mt * (1 - near) + ss(14, 260, d) * near * (22 * N.fbm2(x, z, 210.0, 3, 15) + .35 * big)
        # hummocks and hollows of the forest floor, root mounds
        h += (1.5 * N.fbm2(x, z, 24.0, 3, 17) + .35 * N.fbm2(x, z, 6.0, 2, 18)) * ss(1.5, 9, e)
        w = 4.0 * N.fbm2(x, z, 34.0, 3, 21) + 1.2 * N.fbm2(x, z, 9.0, 2, 25); hc = np.maximum(self.HC(x, z), 0) * np.clip(.75 + 1.3 * N.fbm2(x, z, 48.0, 2, 33), .15, 2); p = np.maximum(d - self.D0(x, z) + w * ss(2, 10, e) * .8, 0)
        h += hc * (.45 * np.clip(p / (1.0 + .22 * hc), 0, 1) + .55 * ss(0, 4 + 1.5 * hc, p)) + .10 * np.minimum(np.maximum(p - 6, 0), 60) * near
        kn = ss(.26, .42, N.fbm2(x, z, 60.0, 3, 423)) * ss(16, 34, e); h += kn * (3 + 7 * np.maximum(N.fbm2(x, z, 70.0, 1, 425) + .3, 0))
        h = self.valley(x, z, h, e, o, i, ry)
        # hill over the tunnel, cut to a face behind each portal
        al = np.abs((x - self.TP[0]) * self.tt[0] + (z - self.TP[1]) * self.tt[1]) - self.th; ac = np.abs((x - self.TP[0]) * self.tr[0] + (z - self.TP[1]) * self.tr[1]); inr = np.minimum(-al + 1.2, 85 - ac + w); hill = fl + 9.3 * np.clip(inr / 1.6, 0, 1) + 9 * ss(1, 22, inr) + .22 * np.maximum(inr - 10, 0) + 1.6 * N.fbm2(x, z, 14.0, 3, 79) * ss(1, 8, inr)
        sid = ss(8, 26, ac); h = np.where(inr > 0, np.maximum(h, hill), h); h = np.where((al > -1.2) & (al < 26) & (ac < 60), np.maximum(h, fl + sid * 11 * (1 - ss(0, 26, al)) + (h - fl) * .4), h)
        # river gorge
        a = (x - self.B[0]) * self.bt[0] + (z - self.B[1]) * self.bt[1]; b = (x - self.B[0]) * self.bo[0] + (z - self.B[1]) * self.bo[1]; q = np.abs(a - self.river_axis(b)); fade = 1 - ss(420, 700, np.abs(b)); bed = self.river + .008 * -b; g = bed - 1.4 + 2.2 * N.fbm2(x, z, 9.0, 3, 47) + np.maximum(q - 13, 0) * .55 + 15 * ss(40, 66, q + 1.2 * w) + 10 * ss(74, 100, q + w); g = g + np.maximum(q - 105, 0) * .5
        return np.minimum(h, np.where(fade > 0, g + (1 - fade) * 200, 1e9))
    def valley(self, x, z, h, e, o, i, ry):
        """outside the falling road the ground drops into a wooded valley; its far side climbs into ridge behind ridge"""
        C = self.C; s, fy = glen.side(x, z); q = np.abs(s); n1 = N.fbm2(x, z, 190.0, 4, 433); far = ss(-20, 60, s) * (1 - ss(1500, 2600, q))
        rid = 135 * ss(120, 620, s) * (.35 + 1.25 * N.ridge2(x + 90 * n1, z, 520.0, 4, 437)) + 60 * ss(700, 1500, s) * (.5 + N.ridge2(x, z, 700.0, 3, 439)); h = h + far * rid
        v = fy + np.maximum(q - 26, 0) * mix(.42, .23, ss(-10, 30, s)) + 16 * n1 * ss(30, 140, q) + 1.6 * N.fbm2(x, z, 26.0, 3, 435); h = np.where(e > 30, np.minimum(h, v + 1e3 * (1 - ss(30, 60, e))), h)
        dr = C.rng('drop'); kd = ss(dr[0] - 120, dr[0] - 70, i) * (1 - ss(dr[1] + 10, dr[1] + 80, i)) * (o > 0); near = ry - .46 * np.maximum(e - 3, 0) + 5 * N.fbm2(x, z, 40.0, 3, 431) * ss(6, 26, e); return np.where(kd > .02, np.minimum(h, np.where(s > 0, np.maximum(near, v), smax(near, fy + 2 + 5 * n1 + .03 * q, 12.0)) + 60 * (1 - kd)), h)
    def extra(self): return [(p[0], p[1], 70) for L in glen.LANES for p in L[::14] if -1080 < p[0] and p[1] < 640]
    def rock(self, x, y, z, sl, d, cell):
        x = x.astype(np.float64); y = y.astype(np.float64); z = z.astype(np.float64); steep = ss(.75, 1.5, sl); S = self.scan_rock(x, y, z, cell, self.second(x, z)); _, c1, i1 = N.cell3(x, y, z, 5.0, 3.2, 5.0, 61); r = steep * (S + (i1 - .5) * 1.8 - .8 * (1 - ss(0, .08, c1)))
        # roots, fallen sticks and root holes: the floor of an old forest is never smooth
        lump = .30 * np.maximum(N.ridge2(x + 2 * N.fbm2(x, z, 5.0, 2, 171), z, 4.6, 2, 172) - .55, 0) + .13 * N.fbm3(x, y, z, 2.2, 2.2, 2.2, 3, 67)
        return np.maximum(r, -1.4) * ss(self.edge + .8, self.edge + 3, d) + lump * ss(self.edge + .8, self.edge + 3, d)
    def attr(self, p, n, ao):
        x, y, z = p[:, 0].astype(float), p[:, 1].astype(float), p[:, 2].astype(float); d = self.C.near(x, z)[0]; m = N.fbm2(x, z, 9.0, 3, 92); rk = 1 - ss(.62, .82, n[:, 1] + .12 * m); a = (x - self.B[0]) * self.bt[0] + (z - self.B[1]) * self.bt[1]; b = (x - self.B[0]) * self.bo[0] + (z - self.B[1]) * self.bo[1]; bed = (1 - ss(12, 30, np.abs(a - self.river_axis(b)))) * (np.abs(b) < 600) * (y < self.river + 9); rk = np.maximum(rk, bed)
        g = np.clip(ss(.0, .35, N.fbm2(x, z, 19.0, 3, 91)) * .75 + np.exp(-np.maximum(d - self.edge, 0) / 5.0) * .8 + .9 * (1 - ss(22, 75, glen.lane(x, z)[0])) + .5 * (1 - ss(12, 34, np.abs(glen.side(x, z)[0]))), 0, 1) * (1 - rk); return np.stack([rk, g, ss(.2, .45, m) * .5 * (1 - rk), ao], 1) * 255
    def river_line(self):
        """the water's course through the gorge, for the game's river ribbon: x, level, z, half width"""
        b = np.arange(-640.0, 641.0, 5.0); a = self.river_axis(b); x = self.B[0] + self.bt[0] * a + self.bo[0] * b; z = self.B[1] + self.bt[1] * a + self.bo[1] * b; json.dump([[round(float(q), 2) for q in v] for v in zip(x, self.river + .008 * -b - .15, z, 0 * b + 24)], open(f'{ROOT}/data/world/{self.id}_river.json', 'w'))
    def portal_plants(self, S):
        """ferns on the coping of the tunnel mouths, creepers hanging over the edge, ferns at the foot of the wing walls"""
        C = self.C; r = S.rng; t0, t1 = C.rng('tunnel'); half = self.edge + .32 + 3.4; H = 9.7; top, hang, foot = [], [], []
        for s, g in ((t0 - 1.8, -1), (t1 + 1.8, 1)):
            k = s % C.n; j = int(k); u = k - j; j2 = (j + 1) % C.n; P = np.array([mix_(C.x[j], C.x[j2], u), mix_(C.y[j], C.y[j2], u), mix_(C.z[j], C.z[j2], u)]); f = np.array([C.f[j][0], 0, C.f[j][1]]) * g; X = np.array([C.r[j][0], 0, C.r[j][1]]); UPV = np.array([0, 1.0, 0])
            for q in r.uniform(-half, half, 46): c = P + X * q + UPV * (H + .42) + f * r.uniform(-.9, .55); top.append(np.concatenate([c, nrm3(UPV + f * r.uniform(-.1, .8) + X * r.uniform(-.4, .4))]))
            cl = r.uniform(-half * .95, half * .95, 12)
            for c0 in cl:
                L = r.uniform(1.0, 3.8)
                for v in np.arange(0, L, .22): w_ = .75 * (1 - v / (L + .4)); c = P + X * (c0 + r.uniform(-w_, w_)) + UPV * (H + .35 - v) + f * (1.02 if v < .9 else .62); hang.append(np.concatenate([c, nrm3(f * .85 - UPV * r.uniform(.2, .9) + X * r.uniform(-.5, .5))]))
            for e in (-1, 1):
                d = nrm3(f * .82 + X * e * .57)
                for v in np.linspace(0, 10, 26): c = P + X * e * (half - .1) + f * .3 + d * v + UPV * (H - .1 - v * .52); top.append(np.concatenate([c - np.cross(d, UPV) * 0, nrm3(UPV + X * e * r.uniform(-.3, .6) + f * r.uniform(-.3, .5))]))
        S.put([('fern_a', 1.2), ('fern_b', 1), ('tuft_green_a', .5)], np.array(top), (.8, 1.7), (0, .15), 1.0, .06, 64); S.put([('lucida_a', 1.2), ('lucida_b', 1), ('shrub2_a', .5)], np.array(hang), (.30, .62), (0, .1), 1.0, .02, 64); print('portal plants', len(top), len(hang))
    def flora(self, S):
        G = lambda a: 1 - ss(.35, .7, a[:, 0]); patch = lambda x, z, s, k: ss(-.2, .3, N.fbm2(x, z, s, 3, k)); flat = lambda n, lo=.62: ss(lo, lo + .15, n[:, 1]); a_b = lambda x, z: ((x - self.B[0]) * self.bt[0] + (z - self.B[1]) * self.bt[1], (x - self.B[0]) * self.bo[0] + (z - self.B[1]) * self.bo[1])
        def dryland(x, z, y): a, b = a_b(x, z); return ~((np.abs(a - self.river_axis(b)) < 22) & (np.abs(b) < 640) & (y < self.river + 7))
        dr = self.C.rng('drop')
        def view(x, z, d, i, l, keep=.1):
            """the forest stands back from the falling road's valley side and from the country road, so both can be seen"""
            dl = glen.lane(x, z)[0]; s = np.abs(glen.side(x, z)[0]); kd = ss(dr[0] - 125, dr[0] - 80, i) * (1 - ss(dr[1] + 20, dr[1] + 80, i)) * (l * self.C.out > 0); return ss(7, 13, dl) * (1 - (1 - keep) * np.maximum.reduce([1 - ss(42, 115, dl), kd * (1 - ss(120, 200, d)), .8 * (1 - ss(25, 60, s))]))
        R = [('redwood_a', 1), ('redwood_b', 1.4), ('redwood_c', 1.4)]; F = [('fir_a', 1), ('fir_b', 1.2), ('pine_a', .8), ('pine_b', .6)]; Y = [('firlet_a', 1), ('firlet_b', 1.2)]
        S.throw(R, lambda x, z, y, n, a, d, i, l, r: view(x, z, d, i, l, .06) * dryland(x, z, y) * flat(n) * G(a) * (.0022 + .0045 * patch(x, z, 60, 305)), ('near', 'mid'), (.72, 1.12), (0, .1), 0, .2, 160, 5.5, off=4.2)
        S.throw(F, lambda x, z, y, n, a, d, i, l, r: view(x, z, d, i, l, .06) * dryland(x, z, y) * flat(n, .55) * G(a) * (.003 + .0075 * patch(x, z, 45, 307)) * (.45 + .55 * ss(12, 40, d)), ('near', 'mid'), (.75, 1.45), (0, .1), 0, .2, 128, 3.2, off=3.6)
        S.throw(Y, lambda x, z, y, n, a, d, i, l, r: view(x, z, d, i, l, .3) * dryland(x, z, y) * flat(n, .55) * G(a) * (.003 + .013 * patch(x, z, 22, 309)) * np.exp(-np.maximum(d - 60, 0) / 120), ('near', 'mid'), (.35, 1.0), (0, .1), 0, .1, 96, 1.8, off=2.6)
        S.throw(F + R[1:], lambda x, z, y, n, a, d, i, l, r: view(x, z, d, i, l, .05) * flat(n, .5) * (.0085 + .003 * patch(x, z, 200, 311)), ('outer',), (.9, 1.6), (0, .1), 0, .2, 384, 3.0)
        S.throw([('fern_a', 1.2), ('fern_b', 1)], lambda x, z, y, n, a, d, i, l, r: dryland(x, z, y) * flat(n, .5) * G(a) * (.09 + 1.15 * patch(x, z, 12, 313) ** 1.5) * np.exp(-np.maximum(d - 22, 0) / 34), ('near', 'mid'), (.8, 1.9), (0, .12), .3, .04, 40, dmax=140, off=.7)
        S.throw([('shrub2_a', 1), ('shrub2_c', 1), ('lucida_a', 1), ('lucida_b', .8), ('oak_c', .4)], lambda x, z, y, n, a, d, i, l, r: ss(7, 11, glen.lane(x, z)[0]) * dryland(x, z, y) * flat(n, .55) * G(a) * (.012 + .10 * patch(x, z, 17, 315) ** 2) * np.exp(-np.maximum(d - 30, 0) / 60), ('near', 'mid'), (.5, 1.2), (0, .1), .1, .05, 56, .9, dmax=220, off=1.6)
        self.river_line(); self.portal_plants(S)
        T = [('tuft_green_a', 1.4), ('tuft_green_c', 1), ('tuft_green_b', .7), ('tuft_dry_b', .2)]
        S.verge(T, 1.5, (0, 1.0), (.30, .7), (0, .25)); S.throw(T, lambda x, z, y, n, a, d, i, l, r: flat(n, .6) * G(a) * (.10 + 1.7 * a[:, 1]) * np.exp(-np.maximum(d - 12, 0) / 18), ('near',), (.45, 1.15), (0, .35), .3, .02, 28, dmax=75, off=.25)
        B = [f'boulder{k}' for k in range(8, 16)] + [f'slab{k}' for k in range(4)]; ST = [f'stone{k}' for k in range(5)]; lane = lambda x, z: ss(7, 11, glen.lane(x, z)[0])
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: lane(x, z) * dryland(x, z, y) * G(a) * flat(n) * (.003 + .05 * patch(x, z, 24, 317) ** 3), ('near', 'mid'), (.4, 2.6), (0, 0), .5, .30, 72, stretch=1.6, off=1.8)
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: (~dryland(x, z, y)) * .05, ('near', 'mid'), (.5, 4.2), (0, 0), .4, .25, 72, stretch=1.8, off=0)
        S.throw(ST, lambda x, z, y, n, a, d, i, l, r: flat(n, .5) * (.05 + .5 * a[:, 2]), ('near',), (.05, .25), (0, 0), .8, .2, 40, dmax=60, off=.3)
        # what falls in an old forest stays there: trunks, stumps, torn-up roots, sticks
        S.throw([('log_a', .8), ('log_b', 1.4)], lambda x, z, y, n, a, d, i, l, r: lane(x, z) * dryland(x, z, y) * G(a) * flat(n, .6) * (.004 + .012 * patch(x, z, 40, 331)), ('near', 'mid'), (1.0, 2.6), (0, 0), 1.0, .05, 72, 3.0, dmax=150, off=2.8, lie=2.0)
        S.throw([('stump_a', 1), ('stump_b', 1)], lambda x, z, y, n, a, d, i, l, r: lane(x, z) * dryland(x, z, y) * G(a) * flat(n, .7) * .0025, ('near', 'mid'), (.8, 1.7), (0, 0), .5, .06, 72, 3.0, dmax=150, off=2.0, lie=1.2)
        S.throw([('roots_a', 1), ('roots_b', 2)], lambda x, z, y, n, a, d, i, l, r: lane(x, z) * dryland(x, z, y) * flat(n, .5) * (.006 + .03 * ss(.95, .8, n[:, 1])), ('near',), (.8, 1.6), (0, 0), 1.0, .05, 64, 2.0, dmax=70, off=2.2, lie=1.5)
        S.throw(['sticks_a'], lambda x, z, y, n, a, d, i, l, r: flat(n, .6) * G(a) * (.05 + .3 * patch(x, z, 9, 333)), ('near',), (.8, 2.2), (0, 0), .9, .02, 48, dmax=55, off=.5)
