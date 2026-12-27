from biome import *

class Coast(Biome):
    """Costa Serpente: a corniche round a limestone cape. The road clings to the cliff with the sea below;
    the tunnel pierces the neck that joins the cape to the mainland."""
    width = 11.0; shoulder = 1.1; bore = True; blend = 3.2; water = -30.0; far_r = 11000.0; far_cell = 36.0; near_r = 46.0
    SECOND = 64.0; near_cell = .8
    def beds(self, x, y, z): return y + 6.0 * N.fbm2(x, z, 260.0, 2, 51) + .10 * x + .05 * z
    def prep(self):
        self.scans(('marble_cliff_06', 9.0), ('marble_cliff_01', 11.0), ('marble_cliff_02', 38.0), (.85, 1.0, 2.6))
        C = self.C; I = lambda *a: self.lap_grid(list(a), 14)
        # inland: how far back the cut starts, how high it is
        self.D0 = self.lap_grid([(0, 9, 0), (60, 13, 0), (150, 8, 0), (250, 10, 0), (330, 16, 0), (410, 10, 0), (470, 9, 9), (540, 12, 12), (600, 9, 10), (660, 10, 14), (715, 8, 8), (870, 8, 8), (900, 9, 9), (1085, 9, 9), (1140, 8, 0), (1190, 9, 0), (1240, 9, 0), (1300, 8, 0), (1380, 8, 0), (1460, 9, 0), (1530, 12, 0)], 10)
        self.HC = self.lap_grid([(0, 15, 0), (90, 26, 0), (180, 17, 0), (260, 30, 0), (340, 13, 0), (410, 20, 0), (470, 11, 0), (540, 6, 0), (620, 13, 12), (700, 24, 24), (880, 24, 24), (905, 16, 12), (1085, 18, 0), (1140, 30, 0), (1200, 17, 0), (1236, 13, 0), (1256, 5, 0), (1318, 5, 0), (1346, 24, 0), (1400, 20, 0), (1470, 26, 0), (1540, 17, 0)], 16)
        # seaward: width of the shelf beside the road, and how far out the foot of the cliff lies
        self.SH = self.lap_grid([(0, 0, 5), (70, 0, 2.5), (150, 0, 7), (230, 0, 2.5), (320, 0, 9), (400, 0, 4), (470, 0, 3), (520, 0, 4), (560, 0, 9), (640, 0, 16), (1100, 0, 5), (1160, 0, 2.5), (1230, 0, 3), (1300, 0, 7), (1360, 0, 2.5), (1450, 0, 4), (1540, 0, 8)], 12)
        self.FT = self.lap_grid([(0, 0, 26), (70, 0, 17), (150, 0, 34), (230, 0, 18), (320, 0, 38), (400, 0, 24), (470, 0, 22), (550, 0, 40), (640, 0, 60), (1100, 0, 34), (1160, 0, 20), (1230, 0, 24), (1300, 0, 42), (1360, 0, 22), (1450, 0, 26), (1540, 0, 40)], 14)
        t = C.rng('tunnel'); m = (t[0] + t[1]) // 2; self.TP = np.array([C.x[m], C.z[m]]); self.tt = C.f[m]; self.to = C.r[m] * C.out; self.th = (t[1] - t[0]) * C.step / 2
        b = C.rng('bridge'); m = (b[0] + b[1]) // 2; self.B = np.array([C.x[m], C.z[m]]); self.bt = C.f[m]; self.bo = C.r[m] * C.out; self.bh = (b[1] - b[0]) * C.step / 2
        self.b0, self.b1 = b; self.HL = np.array([-350.0, 890.0])
        X, Z = self.GX.ravel(), self.GZ.ravel(); self.INS = self.C.path.contains_points(np.stack([X, Z], 1)).reshape(self.GX.shape)
    def extra(self): return [(self.HL[0] + .80 * a + .60 * 70, self.HL[1] + .60 * a - .80 * 70, 60) for a in (-260, -170, -80, 10, 100, 190)]
    def frame(self, P, t, o, x, z): return (x - P[0]) * t[0] + (z - P[1]) * t[1], (x - P[0]) * o[0] + (z - P[1]) * o[1]
    def land(self, x, z, d, i, lat, ry):
        x = x.astype(np.float64); z = z.astype(np.float64); near = self.edge_fade(x, z, 200, 600); sea = self.water; C = self.C
        ins = C.path.contains_points(np.stack([x, z], 1)); e = d - self.edge; fl = self.floor(x, z)
        w = 7.0 * N.fbm2(x, z, 58.0, 3, 21) + 4.5 * (N.ridge2(x, z, 26.0, 3, 23) - .5) + 1.2 * N.fbm2(x, z, 7.0, 2, 25)
        # ---- mountain side: a rock cut, a scrub slope with crags, a second wall, then the back of the cape
        d0 = self.D0(x, z) - 5.0; hc = np.maximum(self.HC(x, z), 5) * (1 + .5 * N.fbm2(x, z, 90.0, 2, 33)); p = np.maximum(d - d0 - self.edge + w * ss(2, 14, e) * .8, 0)
        big = ss(20, 170, d); up = .7 * np.minimum(p, 5) + hc * np.clip(p / (2.0 + .12 * hc), 0, 1) ** .8; q = np.maximum(p - 4 - .12 * hc, 0); up += .62 * np.minimum(q, 34) + .30 * np.clip(q - 34, 0, 400); q2 = q - 40 - 26 * N.fbm2(x, z, 120.0, 2, 35); up += (26 + 26 * N.fbm2(x, z, 200.0, 2, 37)) * np.clip(q2 / 6, 0, 1)
        up = smin(up, 104 + 40 * N.fbm2(x, z, 260.0, 3, 39), 40)
        inland = fl + up
        # ---- sea side: shelf, broken cliff, boulders at the water line, sea bed
        sh = self.SH(x, z); ft = np.maximum(self.FT(x, z), sh + 9) * (1 + .35 * N.fbm2(x, z, 75.0, 2, 41)) + .9 * w; k = np.clip((e - sh - .25 * w) / np.maximum(ft - sh, 6), 0, 1.0); H = ry - (sea - 1.5); step = .55 * k ** 1.5 + .45 * np.clip((k - .12 - .1 * N.fbm2(x, z, 30.0, 2, 43)) / .22, 0, 1)
        out = ry - 1.0 * ss(0, 6, e) - H * step; out = out - ss(ft, ft + 60, e) * 11.0 + 2.2 * N.fbm2(x, z, 14.0, 3, 45) * ss(.6, 1, k) * (1 - ss(ft + 14, ft + 40, e))
        # by the bridge the hill side opens too, so its arches show from the road on either bank
        op = ss(self.b0 - 34, self.b0 - 20, i) * (1 - ss(self.b1 + 44, self.b1 + 70, i)) * (1 - ss(110, 170, d)); f2 = np.maximum(ft, 20) + .5 * w; k2 = np.clip(e / f2, 0, 1); low = ry - 1.0 * ss(0, 6, e) - H * (.5 * k2 ** 1.4 + .5 * np.clip((k2 - .2 - .1 * N.fbm2(x, z, 30.0, 2, 43)) / .25, 0, 1)) - ss(f2, f2 + 60, e) * 9.0; inland = np.where(op > .01, np.minimum(inland, mix(inland, low, op)), inland)
        h = np.where(ins, inland, out)
        # ---- bay under the bridge
        a, o = self.frame(self.B, self.bt, self.bo, x, z); wv = 1.6 * w + 30 * N.fbm2(x, z, 110.0, 2, 48); wd = self.bh * .84 + wv * ss(10, 60, np.abs(o)); aa = np.abs(a + 30 * np.sin(o / 70.0) * ss(20, 90, np.abs(o))); bay = np.where(o > -60, wd - aa, (wd - np.hypot(aa, (-o - 60) * 1.15))); g = np.where((np.abs(a) < self.bh * 1.7) & (o < 150), bay, -90.0)
        cut = sea - 5 + 3 * N.fbm2(x, z, 16.0, 3, 47) - np.minimum(np.maximum(g - 12, 0) * .2, 5); bw = 12 + 88 * ss(18, 90, -o) * (.65 + .8 * N.fbm2(x, z, 60.0, 2, 49)); kb = np.clip((g + bw) / bw, 0, 1); tk = kb + .10 * N.fbm2(x, z, 34.0, 3, 50); led = sum(q_ * ss(c_ - .045, c_ + .045, tk) for c_, q_ in ((.14, .30), (.40, .24), (.63, .22), (.88, .24))); kb = np.clip(.36 * kb + .64 * np.where(kb > .985, 1, led), 0, 1); h = np.where(g > -bw, np.minimum(h, np.maximum(cut, h - kb * (h - cut))), h)
        # ---- the neck and the mainland beyond the tunnel
        v, u = self.frame(self.TP, self.tt, self.to, x, z); hd = 95 * N.fbm2(x, z, 420.0, 3, 51) + 420 * N.fbm2(x, z, 1900.0, 2, 53) * ss(300, 1500, u); half = 150 + .10 * np.clip(u, 0, 260) + .92 * np.maximum(u - 180, 0) + hd * ss(30, 300, u)
        c = np.where(u > -6, half - np.abs(v), -400.0); c = np.where(ins & (d < 200), np.minimum(c, 160), c)
        ridge = N.ridge2(x, z, 1300.0, 3, 55); mt = 30 + 17 * np.clip(c / 14, 0, 1) + .36 * np.minimum(np.maximum(c, 0), 240) + 26 * np.clip((c - 95 - 40 * N.fbm2(x, z, 150.0, 2, 57)) / 9, 0, 1) + ss(60, 1500, c) * (330 * ridge + 170 + 330 * N.fbm2(x, z, 1100.0, 4, 58))
        mt = mt + (62 * (N.ridge2(x + 30 * N.fbm2(x, z, 200.0, 2, 571), z, 300.0, 3, 573) - .5) + 16 * N.fbm2(x, z, 90.0, 3, 575)) * ss(110, 420, c); ml = np.where(c > 0, sea + mt, sea - 9 - np.minimum(-c * .1, 3) + 9 * ss(-22, 0, c)); hug = ss(2, 60, e); ml = np.where(~ins & (d < 150) & (ry > 5), ry * (1 - hug) + ml * hug + 9 * ss(3, 9, e + .5 * w) * (1 - hug), ml)
        # limestone breaks in sheer bands with wooded benches between them
        ck = ss(20, 60, ml - sea) * ss(-.22, .10, N.fbm2(x, z, 380.0, 2, 531)) * ss(60, 160, d); bh = 74.0; tb = (ml - sea + 34 * N.fbm2(x, z, 230.0, 3, 533)) / bh; fr = tb - np.floor(tb); ml = ml + ck * bh * (np.where(fr < .62, fr * .42, .26 + 1.95 * (fr - .62)) - fr)
        side = (~ins) & (u > -6) & (c > -30); h = np.where(side, np.maximum(h, ml), h)
        # the hill over the tunnel, faced off above each mouth
        al = np.abs(v) - self.th; ac = np.abs(u); fc = -al - .4 + 1.6 * N.fbm2(x, z, 22.0, 3, 77) * ss(7, 18, ac); inr = np.minimum(fc, 120 - ac); hill = ry * 0 + self.floor(x, z) + 21 * np.clip(inr / 2.2, 0, 1) + 10 * ss(3, 20, inr) + .5 * np.maximum(inr - 14, 0) + 5 * N.fbm2(x, z, 45.0, 3, 79) * ss(6, 20, inr)
        h = np.where(inr > 0, np.maximum(h, hill), h)
        # ---- an islet off the bridge and stacks along the shore
        for (P, r, t) in ((self.B + self.bo * 175 + self.bt * 65, 52, 44), (self.B + self.bo * 262 + self.bt * 6, 24, 26), (self.B + self.bo * 118 + self.bt * 128, 13, 15)):
            s = r - np.hypot(x - P[0], z - P[1]) + 1.2 * w; h = np.where(s > -20, np.maximum(h, sea - 6 + (t * .72 + 6) * np.clip((s + 3) / 8, 0, 1) + t * .28 * ss(6, r * .7, s)), h)
        # a headland to the south, across a strait: cliffs, coves and pines closing the view down the corniche
        hx, hz = x - self.HL[0], z - self.HL[1]; ha = hx * .80 + hz * .60; hb = -hx * .60 + hz * .80; hb = hb + 46 * np.sin(ha / 82.0) + 22 * np.sin(ha / 37.0 + 1); s = 118 * (1 - (np.abs(ha) / 345) ** 2.6) - np.abs(hb) + 1.5 * w + 26 * N.fbm2(x, z, 95.0, 3, 501)
        cl = 24 + 14 * N.fbm2(x, z, 140.0, 2, 503); cap = sea - 8 + (cl + 8) * np.clip((s + 6) / 13, 0, 1) + .52 * np.clip(s - 8, 0, 90) + 15 * np.clip((s - 34 - 14 * N.fbm2(x, z, 60.0, 2, 505)) / 6, 0, 1) + 9 * N.fbm2(x, z, 70.0, 3, 507) * ss(4, 40, s); h = np.where(s > -14, np.maximum(h, cap), h); sho = 1 - ss(0, 70, -s); h = np.where((s <= -14) & (h < sea - 3), np.maximum(h, sea - 3 - 7 * (1 - sho)), h)
        _, cr, idn = N.cell2(x, z, 34.0, 61); st = (~ins) & (e > ft) & (e < ft + 60) & (idn > .72); h = np.where(st, np.maximum(h, sea - 7 + 14 * (idn - .6) * 2.5 * ss(.12, .36, cr)), h)
        # ---- far capes across the water
        fc = N.fbm2(x, z, 2700.0, 3, 91) - .30 + .16 * ss(2200, 6000, np.hypot(x - C.cx, z - C.cz)); far = 1 - near; isl = np.where(fc > 0, sea + 40 * np.clip(fc / .012, 0, 1) + 900 * np.minimum(fc, .5) * (.7 + .6 * ridge) + (90 * N.fbm2(x, z, 420.0, 3, 59) + 105 * (N.ridge2(x + 60 * N.fbm2(x, z, 400.0, 2, 561), z, 520.0, 3, 563) - .5) + 34 * N.fbm2(x, z, 150.0, 3, 565)) * ss(.01, .10, fc), sea - 10); bh = 120.0; tb = (isl - sea + 60 * N.fbm2(x, z, 520.0, 3, 535)) / bh; fr = tb - np.floor(tb); isl = isl + ss(0, 40, isl - sea) * ss(-.25, .1, N.fbm2(x, z, 900.0, 2, 537)) * bh * (np.where(fr < .62, fr * .42, .26 + 1.95 * (fr - .62)) - fr); h = np.where((far > .5) & (np.hypot(x - C.cx, z - C.cz) > 2300), np.maximum(h, isl), h)
        return np.maximum(h, sea - 14)
    def village(self):
        """houses above the chicane and on the capes: rows stepping up the slope, each on its own stone footing"""
        C = self.C; r = np.random.default_rng(5); out = []; K = ['villa0', 'villa1', 'villa2', 'villa3', 'villa4']; size = dict(villa0=9, villa1=10, villa2=9.5, villa3=9, villa4=8, church=11); last = ''
        def put(nm, x, z, yaw, s=1.0):
            R = size[nm] * s
            if any(math.hypot(x - o[1], z - o[3]) < (R + size[o[0]] * o[5]) * .80 for o in out): return False
            a = np.linspace(0, 2 * np.pi, 9)[:-1]; qx, qz = x + np.cos(a) * R * .6, z + np.sin(a) * R * .6; h = self.height(np.append(qx, x), np.append(qz, z)); d = C.near(np.append(qx, x), np.append(qz, z))[0].min()
            if d < self.edge + 4.0 or h.max() - h.min() > 8.5 or h.min() < self.water + 4: return False
            out.append([nm, round(float(x), 2), round(float(np.percentile(h, 38)) + .2, 2), round(float(z), 2), round(float(yaw), 3), s]); return True
        def pick():
            nonlocal last
            while True:
                k = K[r.integers(len(K))]
                if k != last: last = k; return k
        for row, (lat, a, b, step) in enumerate(((17, 1246, 1322, 7.2), (33, 1240, 1326, 7.6), (50, 1236, 1330, 8.0), (68, 1240, 1330, 9.5), (88, 1246, 1326, 12))):
            i = a + r.uniform(0, 4)
            while i < b:
                j = int(i); o = C.r[j] * C.out; f = C.f[j]; L = lat + r.uniform(-3, 3); x, z = C.x[j] - o[0] * L, C.z[j] - o[1] * L; yaw = math.atan2(o[0], o[1]) + r.uniform(-.22, .22); nm = 'church' if (row == 2 and 1280 < i < 1290 and not any(q[0] == 'church' for q in out)) else pick(); put(nm, x, z, yaw, 1.0 if nm == 'church' else float(r.choice([.92, 1.0, 1.06]))); i += step + r.uniform(0, 2.5)
        # villas strung along the corniche, on the slopes above the road and out on the mainland shore
        for _ in range(6000):
            if len(out) > 120: break
            x, z = r.uniform(self.x0 + 80, self.x0 + self.nx * CELL - 80), r.uniform(self.z0 + 80, self.z0 + self.nz * CELL - 80); d, i, l, ry = C.near(np.array([x]), np.array([z])); d, i = d[0], i[0]
            if d < 24 or N.fbm2(np.array([x]), np.array([z]), 170.0, 2, 401)[0] < .10: continue
            e = 6.0; g = np.array([float(self.height(np.array([x + e]), np.array([z]))[0] - self.height(np.array([x - e]), np.array([z]))[0]), float(self.height(np.array([x]), np.array([z + e]))[0] - self.height(np.array([x]), np.array([z - e]))[0])]); put(pick(), x, z, math.atan2(-g[0], -g[1]), float(r.choice([.95, 1.0, 1.08])))
        json.dump(out, open(f'{ROOT}/data/world/{self.id}_village.json', 'w')); print('village', len(out), 'near chicane', sum(1 for q in out if math.hypot(q[1] + 90, q[3] - 440) < 150)); return out
    def rock(self, x, y, z, sl, d, cell):
        x = x.astype(np.float64); y = y.astype(np.float64); z = z.astype(np.float64); steep = ss(.7, 1.5, sl); K = self.second(x, z); P, Kb = BEDS['coast'].at(self.beds(x, y, z), cell); S = self.scan_rock(x, y, z, cell, K); r = steep * (S + .8 * P * Kb + .25 * P)
        _, j1, a1 = N.cell2(x + 5 * N.fbm2(x, z, 24.0, 2, 73), z + .35 * y, 21.0, 75); _, j2, a2 = N.cell2(x + .3 * y, z + 3 * N.fbm2(x, z, 12.0, 2, 74), 9.0, 77); far = ss(12, 32, d); r = r + steep * (.3 + .7 * far) * (4.2 * a1 * ss(0, .10, j1) + 1.7 * a2 * ss(0, .12, j2) - 1.7)
        r = np.where(r < -2.0, -2.0 + (r + 2.0) * .3, r)
        crag = ss(.02, .24, N.fbm2(x, z, 24.0, 2, 71)) * ss(.2, .45, sl) * (1 - steep) * ss(self.edge + 3, self.edge + 7, d); r = r + crag * (.9 * S + 1.3)
        return r * ss(self.edge + .6, self.edge + 3.5, d) + (.12 * N.fbm3(x, y, z, 4.0, 4.0, 4.0, 2, 67) + .08 * N.fbm3(x, y, z, 1.5, 1.5, 1.5, 2, 68)) * ss(self.edge + 1, self.edge + 4, d)
    def attr(self, p, n, ao):
        x, z = p[:, 0].astype(float), p[:, 2].astype(float); crag = ss(.02, .24, N.fbm2(x, z, 24.0, 2, 71)); steep = 1 - ss(.58, .82, n[:, 1] - .14 * crag); shore = 1 - ss(self.water + 1.5, self.water + 5.5, p[:, 1]); rk = np.maximum(steep, shore)
        v = ss(-.25, .2, N.fbm2(x, z, 38.0, 3, 91)) * (1 - rk); g = np.clip(ss(.02, .36, N.fbm2(x, z, 15.0, 3, 93)) + .55 * ss(.95, .80, n[:, 1]), 0, 1) * (1 - rk); wet = 1 - .45 * (1 - ss(self.water + .4, self.water + 2.2, p[:, 1])); return np.stack([rk, v, g, ao * wet], 1) * 255
    def attr_far(self, p, n, ao):
        a = self.attr(p, n, ao); x, z = p[:, 0].astype(float), p[:, 2].astype(float); far = ss(700, 1500, np.hypot(x - self.C.cx, z - self.C.cz)); rk = np.maximum(1 - ss(.655, .82, n[:, 1] + .18 * N.fbm2(x, z, 140.0, 3, 541) + .10 * N.fbm2(x, z, 420.0, 2, 543)), 1 - ss(self.water + 3, self.water + 14, p[:, 1])); a[:, 0] = mix(a[:, 0], rk * 255, far); a[:, 1] = np.maximum(a[:, 1], (150 + 100 * ss(-.2, .2, N.fbm2(x, z, 260.0, 3, 545))) * far * (1 - rk)); return a
    def flora(self, S):
        G = lambda a: 1 - ss(.3, .65, a[:, 0]); patch = lambda x, z, s, k: ss(-.2, .3, N.fbm2(x, z, s, 3, k)); flat = lambda n, lo=.7: ss(lo, lo + .14, n[:, 1]); dry = lambda y: y > self.water + 4
        T = [('tuft_dry_a', 1), ('tuft_dry_c', .8), ('tuft_green_b', 1.6), ('tuft_green_a', .5)]; M = [('burch_b', 1.2), ('burch_c', 1.4), ('lucida_a', 1.2), ('lucida_b', 1.2), ('shrub2_a', .8), ('shrub2_c', .8), ('juniper', .6), ('oak_c', .5)]
        S.verge(T, .5, (.2, 1.0), (.3, .7), (0, .4)); bay = lambda d, i, l: 1 - .92 * (l * self.C.out < 0) * ss(self.b0 - 30, self.b0 - 15, i) * (1 - ss(self.b1 + 50, self.b1 + 60, i)) * (1 - ss(40, 70, d))  # low plants only where the bridge should show
        S.throw(T, lambda x, z, y, n, a, d, i, l, r: dry(y) * flat(n, .66) * G(a) * (.35 + 1.1 * patch(x, z, 14, 301)) * np.exp(-np.maximum(d - 14, 0) / 26), ('near', 'mid'), (.5, 1.2), (0, .45), .3, .02, 32, dmax=95, off=.3)
        S.throw(M, lambda x, z, y, n, a, d, i, l, r: bay(d, i, l) * dry(y) * flat(n, .6) * G(a) * (.03 + .12 * patch(x, z, 30, 303)), ('near',), (.55, 1.3), (0, .3), .15, .05, 48, .9, off=1.6)
        S.throw(M, lambda x, z, y, n, a, d, i, l, r: dry(y) * flat(n, .6) * G(a) * (.02 + .07 * patch(x, z, 30, 303)), ('mid',), (.7, 1.6), (0, .3), .15, .05, 80, 1.4)
        # scrub finds a hold on ledges of the cliffs
        S.throw([('burch_c', 1), ('lucida_b', 1), ('shrub2_d', 1)], lambda x, z, y, n, a, d, i, l, r: dry(y) * ss(.35, .6, n[:, 1]) * a[:, 0] * (.08 + .3 * patch(x, z, 22, 321)), ('near', 'mid'), (.35, 1.1), (0, .3), .1, .1, 64, 1.2, off=1.5)
        S.throw([('tuft_dry_a', 1), ('tuft_green_b', 1.2)], lambda x, z, y, n, a, d, i, l, r: dry(y) * ss(.4, .62, n[:, 1]) * a[:, 0] * .5, ('near',), (.5, 1.2), (0, .4), .3, .05, 40, dmax=60, off=.6)
        # the foot of the rock cut: grass, bushes, fallen stones
        toe = lambda x, z, d, i, l: (l * self.C.out < 0) * np.exp(-((d - self.D0(x, z) - 1.0) / 3.5) ** 2)
        S.throw(T, lambda x, z, y, n, a, d, i, l, r: dry(y) * flat(n, .55) * toe(x, z, d, i, l) * 2.2, ('near',), (.6, 1.3), (0, .4), .3, .03, 32, off=.4)
        S.throw(M, lambda x, z, y, n, a, d, i, l, r: dry(y) * flat(n, .5) * toe(x, z, d, i, l) * .16, ('near',), (.45, 1.1), (0, .3), .15, .05, 48, .9, off=1.7)
        S.throw([('stonepine_a', 1), ('stonepine_b', 1)], lambda x, z, y, n, a, d, i, l, r: bay(d, i, l) * dry(y) * flat(n, .72) * G(a) * (.0004 + .0065 * patch(x, z, 75, 305) ** 2), ('near', 'mid'), (.7, 1.25), (0, .1), 0, .1, 128, 6.0, off=3.5)
        S.throw([('cypress_a', 1), ('cypress_b', 1)], lambda x, z, y, n, a, d, i, l, r: bay(d, i, l) * dry(y) * flat(n, .72) * G(a) * (.0002 + .006 * ss(.15, .4, N.fbm2(x, z, 60.0, 2, 307))), ('near', 'mid'), (.65, 1.2), (0, .05), 0, .1, 128, 3.0, off=2.2)
        S.throw([('oak_a', 1), ('oak_b', 1)], lambda x, z, y, n, a, d, i, l, r: bay(d, i, l) * dry(y) * flat(n, .66) * G(a) * (.006 + .02 * patch(x, z, 55, 309)), ('near', 'mid'), (1.1, 2.2), (0, .15), 0, .1, 128, 3.2, off=3.0)
        S.throw([('oak_a', 1), ('oak_b', 1), ('stonepine_a', .5), ('burch_a', 1)], lambda x, z, y, n, a, d, i, l, r: dry(y) * flat(n, .72) * G(a) * (.004 + .014 * patch(x, z, 160, 311)), ('outer',), (1.3, 2.6), (0, .15), 0, .1, 384, 4.0)
        # bushes on the pergolas and against the garden walls
        q = []; r = S.rng
        for (nm, hx, hy, hz, yaw, k) in S.houses:
            for _ in range(7): a = r.uniform(0, 2 * np.pi); u = r.uniform(8.0, 10.5) * k; x, z = hx + math.sin(a) * u, hz + math.cos(a) * u; y = float(self.height(np.array([x]), np.array([z]))[0]); d = self.C.near(np.array([x]), np.array([z]))[0][0]; (q.append([x, y - .1, z, 0, 1, 0]) if y > self.water + 4 and d > self.edge + 1.5 else None)
        if q: S.put([('lucida_a', 1), ('burch_a', 1), ('oak_c', .6), ('juniper', .6), ('cypress_a', .5), ('stonepine_b', .15)], np.array(q), (.7, 1.3), (0, .2), 0, .1, 64)
        B = [f'boulder{k}' for k in range(8, 16)]; ST = [f'stone{k}' for k in range(5)]
        S.throw(ST, lambda x, z, y, n, a, d, i, l, r: dry(y) * flat(n, .5) * (.06 + .7 * toe(x, z, d, i, l) + .5 * G(a) * a[:, 2]), ('near',), (.05, .28), (0, 0), .8, .2, 40, dmax=60, off=.3)
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: (y < self.water + 3) * (y > self.water - 2.5) * .05, ('near', 'mid'), (.8, 4.5), (0, 0), .4, .2, 96, stretch=1.6)
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: dry(y) * G(a) * flat(n, .6) * (.004 + .05 * patch(x, z, 12, 313) ** 2) * np.exp(-np.maximum(d - 12, 0) / 30), ('near',), (.15, 1.2), (0, 0), .6, .15, 48, stretch=2.2, off=.6)
