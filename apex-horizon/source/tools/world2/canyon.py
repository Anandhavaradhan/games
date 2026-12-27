from biome import *
import valley
from relief import Relief, side_weights
from beds import ALL

class Canyon(Biome):
    """Red Mesa: a road through sandstone canyon country. Talus slopes, two sheer cliff bands with a bench between, flat mesa tops."""
    width = 13.0; shoulder = 3.0; bore = True; blend = 6.0; near_cell = .8
    def prep(self):
        C = self.C; n = C.n; self.B0 = ALL['canyon']; self.R1 = Relief('marble_cliff_03', 13.0); self.R2 = Relief('cliff_side', 5.6); self.R3 = Relief('marble_cliff_04', 45.0)
        # distance from the road to the foot of the slopes (inner side, outer side)
        self.D0 = self.lap_grid([(0, 60, 58), (150, 74, 52), (290, 60, 50), (380, 40, 24), (452, 20, 18), (520, 40, 20), (600, 30, 20), (655, 16, 14), (825, 16, 16), (860, 40, 40), (1075, 40, 40), (1130, 26, 26), (1205, 11, 12), (1255, 11, 12), (1310, 24, 30), (1380, 15, 40), (1510, 18, 40), (1560, 36, 36), (1620, 50, 48)])
        # length of the talus slope under the cliffs
        self.LT = self.lap_grid([(0, 48, 44), (290, 44, 34), (380, 26, 20), (452, 16, 15), (600, 22, 20), (655, 8, 8), (825, 8, 8), (860, 26, 26), (1130, 20, 20), (1205, 13, 11), (1255, 13, 11), (1380, 16, 24), (1510, 20, 26), (1620, 40, 40)])
        # how strongly walls are wanted here (0: only where the mesa pattern has one, 300: always)
        self.WANT = self.lap_grid([(0, 20, 60), (200, 40, 40), (300, 20, 40), (400, 60, 300), (470, 60, 300), (560, 120, 200), (640, 300, 300), (830, 300, 300), (870, -30, -30), (1060, -30, -30), (1150, 60, 60), (1200, 260, 260), (1260, 260, 260), (1340, 200, 60), (1500, 260, 0), (1600, 40, 30)], 40)
        b = C.rng('bridge'); self.b0, self.b1 = b; m = (b[0] + b[1]) // 2; self.bm = m; self.B = np.array([C.x[m], C.z[m]]); self.bt = C.f[m]; self.bo = C.r[m] * C.out; self.bh = (b[1] - b[0]) * C.step / 2
        t = C.rng('tunnel'); m = (t[0] + t[1]) // 2; self.TP = np.array([C.x[m], C.z[m]]); self.tt = C.f[m]; self.th = (t[1] - t[0]) * C.step / 2; self.tr = C.r[m]
        d = C.rng('drop'); self.dr = d; self.dm = (d[0] + d[1]) // 2
        self.AP = np.array([985.0, -203.0])
        # a dry side canyon leaves the outside of the hairpin, passes under the natural arch and runs out to the open country: x, z, half width
        self.WA = np.array([(850, -138, 30), (985, -203, 33), (1090, -254, 50), (1200, -304, 75), (1420, -400, 130)], float); v = self.WA[2, :2] - self.WA[0, :2]; self.AD = v / np.hypot(*v)
    def gorge_bridge(self, x, z):
        """positive inside the gorge under the bridge: metres in from its rim"""
        a = (x - self.B[0]) * self.bt[0] + (z - self.B[1]) * self.bt[1]; o = (x - self.B[0]) * self.bo[0] + (z - self.B[1]) * self.bo[1]
        c = 70 * np.sin(o / 210.0) * ss(40, 260, np.abs(o)) + 40 * np.sin(o / 95.0 + 1.0) * ss(60, 260, np.abs(o)); hw = self.bh * 0.80 + 10 * np.sin(o / 60.0)
        w = np.where(o < 0, hw - 0.55 * np.maximum(-o - 120, 0), hw + 0.03 * np.maximum(o - 80, 0)); return w - np.abs(a - c)
    def gorge_drop(self, x, z, d, i, lat):
        """metres in from the rim of the wide canyon beside the plunge: it comes right up to the road there and runs off to the south-west and south"""
        C = self.C; o = lat * C.out; k = np.minimum(i - 1296, 1532 - i); g = np.maximum(valley.inside(x, z), np.where(o > 0, np.minimum(230 - o, 2.2 * k), -300)); g = g + 34 * N.fbm2(x, z, 170.0, 3, 101) * ss(30, 110, d)
        return np.where(o > 0, np.minimum(g, d - self.edge - 4.5), -20.0)
    def canyon_floor(self, x, z, hill, fl, g, w):
        q = np.maximum(g + 0.5 * w * ss(-6, 14, g), 0); D = np.maximum(fl - valley.floor(x, z), 8.0); r = np.maximum(q - 13, 0)
        v = 0.15 * D * np.clip(q / 2.4, 0, 1) + 2.5 * np.clip((q - 2.4) / 8, 0, 1) + 0.20 * D * np.clip((q - 10.4) / 2.6, 0, 1) + (0.65 * D - 2.5) * (1 - np.exp(-r / 38.0)); h = np.minimum(hill, fl + 1) - v
        for (bx, bz, br, bh) in ((-1030, 190, 46, 62), (-1000, 262, 20, 44), (-440, 292, 26, 40), (-640, 300, 60, 70), (-230, 520, 30, 46)):  # buttes left standing on the floor
            p = br + 34 - np.hypot(x - bx, z - bz) + 0.8 * w + 6 * N.fbm2(x, z, 40.0, 2, 103); h = h + ss(20, 60, q) * bh * (0.34 * np.clip(p / 34, 0, 1) ** 1.3 + 0.40 * np.clip((p - 34) / 2.4, 0, 1) + 0.04 * np.clip((p - 36.4) / 6, 0, 1) + 0.22 * np.clip((p - 42.4) / 2.4, 0, 1))
        h = h + 2.2 * N.fbm2(x, z, 38.0, 3, 105) * ss(10, 60, q); dl, il = valley.lane(x, z); return mix(valley.lane_height()[il], h, ss(9, 32, dl))
    def wash(self, x, z):
        """metres outside the side canyon at the hairpin (negative inside it)"""
        r = np.full(np.shape(x), 1e9)
        for a, b in zip(self.WA[:-1], self.WA[1:]):
            e = b[:2] - a[:2]; t = np.clip(((x - a[0]) * e[0] + (z - a[1]) * e[1]) / (e @ e), 0, 1); r = np.minimum(r, np.hypot(x - a[0] - t * e[0], z - a[1] - t * e[1]) - (a[2] + t * (b[2] - a[2])))
        return r
    def cliff(self, phi, lt, ch, x, z):
        """height gained at phi metres into the slope: low ledges at the toe, talus, one tall sheer wall, a stepped cap, flat top, and set back a second, higher mesa"""
        n = N.fbm2(x, z, 380.0, 2, 41); toe = ss(-.05, .22, N.fbm2(x, z, 58.0, 2, 47)); ht = 0.50 * lt; c1 = (31 + 11 * n) * ch; bw = np.maximum(5 + 9 * N.fbm2(x, z, 60.0, 2, 43), 1.5)
        p = np.maximum(phi, 0); h = ht * np.minimum(p / lt, 1.0) ** 1.25
        # shelves of thin-bedded rock break out of the slope: rise, tread, rise
        for k, (at, up) in enumerate(((.05, 2.0), (.30, 1.5), (.62, 2.4))): j = p - at * lt - 3.0 * N.fbm2(x, z, 27.0, 2, 141 + k); h += toe * up * ch * (np.clip(j / .7, 0, 1) - .8 * ss(1.0, .26 * lt + 2, j))
        q = p - lt; h += c1 * np.clip(q / 2.4, 0, 1); q -= 2.4; h += 0.30 * np.clip(q, 0, bw); q -= bw
        for up, tread in ((4.2, 3.5), (3.0, 4.5), (5.2, 3.0)): h += up * ch * np.clip(q / 1.1, 0, 1); q -= 1.1; h += .25 * np.clip(q, 0, tread); q -= tread
        h += 3.0 * (1 - np.exp(-np.maximum(q, 0) / 26.0)); q -= 46 * ch + 60 * N.fbm2(x, z, 240.0, 2, 45)
        h += 15 * ch * np.clip(q / (26 * ch), 0, 1) ** 1.2; q -= 26 * ch; h += 30 * ch * np.clip(q / 2.8, 0, 1); q -= 2.8 + 8 * ch; h += 13 * ch * np.clip(q / 2.4, 0, 1); return h
    def land(self, x, z, d, i, lat, ry):
        x = x.astype(np.float64); z = z.astype(np.float64); near = self.edge_fade(x, z); far = 1 - near
        fl = self.floor(x, z) * near + 5.0 * N.fbm2(x, z, 900.0, 3, 5) * far
        F = 520 * N.fbm2(x, z, 1500.0, 3, 11) - 20
        # buttresses and alcoves along the walls, and side canyons that break them into separate mesas
        w = 9.0 * N.fbm2(x, z, 62.0, 3, 21) + 6.0 * (N.ridge2(x, z, 34.0, 3, 23) - 0.45) + 1.6 * N.fbm2(x, z, 9.0, 2, 25); amp = ss(8, 40, d)
        w = w + 26.0 * N.fbm2(x, z, 150.0, 2, 27) * ss(30, 80, d); cut = ss(0.66, 0.9, N.ridge2(x + 40 * N.fbm2(x, z, 90.0, 2, 28), z, 420.0, 1, 29))
        d0 = self.D0(x, z); dd = d - d0; want = self.WANT(x, z); phi = smin(dd, F + want, 24.0) * near + (F * 1.25 - 95) * far; phi = phi + w * (0.45 + 0.55 * amp) * (1 + 1.6 * far) - cut * (95 * ss(26, 60, d) * near + 220 * far)
        wa = self.wash(x, z); phi = np.where(wa < 160, smin(phi, wa + 0.7 * w, 10.0), phi)
        lt = np.maximum(self.LT(x, z), 7) * near + 120 * far; lt = mix(np.minimum(lt, 22), lt, ss(20, 120, wa)); ch = (1.0 + 0.12 * N.fbm2(x, z, 1100.0, 1, 31)) * (near + 2.3 * far)
        # the outcrop the tunnel is bored through, ending in a sheer face over each portal
        al = np.abs((x - self.TP[0]) * self.tt[0] + (z - self.TP[1]) * self.tt[1]) - self.th; ac = np.abs((x - self.TP[0]) * self.tr[0] + (z - self.TP[1]) * self.tr[1])
        face = -al - 0.6 + 2.2 * N.fbm2(x, z, 26.0, 3, 77) * ss(9, 20, ac); inr = np.minimum(face, 95 - ac + w)
        hill = fl + 0.6 * N.fbm2(x, z, 30.0, 3, 9) * ss(self.edge, 30, d) + self.cliff(phi, lt, ch, x, z)
        tun = self.floor(x, z) + 27 * np.clip(inr / 2.0, 0, 1) + 6 * ss(4, 26, inr) + 14 * np.clip((inr - 24) / 2.5, 0, 1); hill = np.where(inr > 0, np.maximum(hill, tun), np.where(al < 60, np.where((ac < 24) & (al > -2), np.minimum(hill, fl + 1.2 * np.maximum(ac - 11, 0)), hill), hill))
        # gorges: a sheer rim, ledges and a rubble slope down to the floor
        g = self.gorge_drop(x, z, d, i, lat); hill = np.where(g > 0, self.canyon_floor(x, z, hill, fl, g, w), hill)
        kb = np.minimum(i - (self.b0 - 28), self.b1 + 60 - i); bank = np.where(lat * self.C.out < 0, np.minimum(np.minimum(d - self.edge - 5.0, 2.4 * kb), 120 - d), -300.0)  # the rim follows the bends at both ends, so the arches show from the road
        for g, dep in ((np.maximum(self.gorge_bridge(x, z), bank), 74.0),):
            g = g + (0.8 * w) * ss(-6, 10, g); inn = g > 0; q = np.maximum(g, 0)
            v = 0.36 * dep * np.clip(q / 2.4, 0, 1) + 3.5 * np.clip((q - 2.4) / 9, 0, 1) + 0.26 * dep * np.clip((q - 11.4) / 2.6, 0, 1); r = np.maximum(q - 14, 0); v += (dep * 0.38 - 3.5) * (1 - np.exp(-r / 34.0))
            hill = np.where(inn, np.minimum(hill, np.minimum(hill, fl + 2) - v), hill)
        return hill
    def beds(self, x, y, z): return y + 5.0 * N.fbm2(x, z, 420.0, 2, 51) + 1.0 * N.fbm2(x, z, 70.0, 2, 52) + 0.02 * x
    def rock(self, x, y, z, sl, d, cell):
        x = x.astype(np.float64); y = y.astype(np.float64); z = z.astype(np.float64); steep = ss(0.75, 1.7, sl)
        yb = self.beds(x, y, z); P, K = self.B0.at(yb, cell); wx, wz = side_weights(*self.sxz); big = self.R3(x, yb, z, wx, wz, cell)
        r = steep * (P * (.35 + .65 * K) + (1 - K) * (1.0 * self.R1(x, yb, z, wx, wz, cell) + 3.0 * big) + K * (.75 * self.R2(x, yb, z, wx, wz, cell) + 1.9 * big))
        # upright joints split the walls into tall slabs that stand forward by different amounts
        _, j1, a1 = N.cell2(x + 4 * N.fbm2(x, z, 24.0, 2, 73), z, 23.0, 75); _, j2, a2 = N.cell2(x, z + 2 * N.fbm2(x, z, 12.0, 2, 74), 9.0, 77); far = ss(12, 30, d)
        r = r + steep * (.35 + .65 * far) * (4.4 * a1 * ss(0, .07, j1) + 1.5 * a2 * ss(0, .09, j2) - 1.6)
        r = np.where(r < -2.2, -2.2 + (r + 2.2) * 0.3, r)
        # low ledges breaking out of the talus, and rills washed into it
        out = ss(-.02, 0.22, N.fbm2(x, z, 31.0, 2, 71)) * ss(0.20, 0.42, sl) * (1 - steep) * ss(self.edge + 2, self.edge + 6, d); r = r + out * (1.35 * P * K + .55 * self.R2(x, yb, z, wx, wz, cell) + .2 * K)
        rill = (N.ridge2(x + 3 * N.fbm2(x, z, 11.0, 2, 171), z, 13.0, 2, 172) - .45) * ss(.10, .32, sl) * (1 - steep) * (1 - out); r = r - .55 * rill
        return r * ss(self.edge + 0.5, self.edge + 4, d) + (0.10 * N.fbm3(x, y, z, 4.0, 4.0, 4.0, 2, 67) + .10 * N.fbm3(x, y, z, 1.6, 1.6, 1.6, 2, 68)) * ss(self.edge + 1, self.edge + 5, d)
    def ledgy(self, x, y, z, n):
        """broken ledges in the slopes are always thin-bedded"""
        return ss(-.02, .22, N.fbm2(x, z, 31.0, 2, 71)) * ss(.62, .80, n[:, 1])
    def carve(self, x, y, z, f, d, i, lat, ry):
        # the natural arch: a sandstone fin with a wind-cut window
        ax = (x - self.AP[0]) * -self.AD[1] + (z - self.AP[1]) * self.AD[0]; az = (x - self.AP[0]) * self.AD[0] + (z - self.AP[1]) * self.AD[1]
        m = (np.abs(ax) < 60) & (np.abs(az) < 26)
        if not m.any(): return f
        A, B, Y = ax[m], az[m], y[m]; g = float(self.height(np.array([self.AP[0]]), np.array([self.AP[1]]))[0]); X, Zz = x[m].astype(float), z[m].astype(float)
        top = 40 - 0.012 * (A + 4) ** 2 + 5 * N.fbm2(A.astype(float), B.astype(float), 24.0, 2, 81); fin = np.minimum(7.5 + 2.5 * N.fbm2(X, Y.astype(float), 18.0, 2, 83) + 0.1 * np.maximum(g + 12 - Y, 0) - np.abs(B), np.minimum(top + g - Y, 52 - np.abs(A)))
        win = 1 - np.hypot((A - 2 + 2 * N.fbm2(Y.astype(float), B.astype(float), 14.0, 2, 85)) / 19.0, np.maximum(Y - g - 6, 0) / 21.0); fin = np.minimum(fin, -win * 17.0)
        self.sxz = (np.full(X.shape, self.AD[0] * 2), np.full(X.shape, self.AD[1] * 2)); fin = fin + self.rock(X, Y, Zz, np.full(X.shape, 2.0), np.full(X.shape, 60.0), 1.6) * 0.5; f = f.copy(); f[m] = np.maximum(f[m], fin); return f
    def top(self, x0, z0, s):
        near = math.hypot(np.clip(self.AP[0], x0, x0 + s) - self.AP[0], np.clip(self.AP[1], z0, z0 + s) - self.AP[1]) < 66; return float(self.height(np.array([self.AP[0]]), np.array([self.AP[1]]))[0]) + 54 if near else -1e9
    def extra(self): return [(self.AP[0], self.AP[1], 70), (1080, -249, 90), (1190, -300, 90)] + [(p[0], p[1], 90) for L in valley.LANES for p in L[::12] if p[0] > -1230 and p[1] < 640]
    def attr(self, p, n, ao):
        x, z = p[:, 0].astype(float), p[:, 2].astype(float); out = ss(.0, .22, N.fbm2(x, z, 31.0, 2, 71)); steep = 1 - ss(0.60, 0.84, n[:, 1] - .10 * out); lean = ss(.985, .90, n[:, 1]) * (1 - steep)
        v = np.clip(.75 * ss(-0.1, 0.3, N.fbm2(x, z, 45.0, 3, 91)) + .35 * lean, 0, 1) * (1 - steep); g = np.clip(ss(0.05, 0.38, N.fbm2(x, z, 18.0, 3, 93)) * .8 + .75 * lean, 0, 1) * (1 - steep)
        return np.stack([steep, v, g, ao], 1) * 255
    def flora(self, S):
        G = lambda a: 1 - ss(.35, .7, a[:, 0])
        road = lambda x, z: ss(8, 16, valley.lane(np.asarray(x, float), np.asarray(z, float))[0])  # nothing grows on the lanes
        patch = lambda x, z, s, k: ss(-.15, .35, N.fbm2(x, z, s, 3, k))
        flat = lambda n, lo=.72: ss(lo, lo + .14, n[:, 1])
        # dry bunch grass, thickest just behind the barrier and in the washes
        T = [('tuft_dry_a', 1), ('tuft_dry_b', .6), ('tuft_dry_c', 1)]
        S.verge(T, .34, (.30, 1.02), (.25, .8), (0, .5)); S.verge([('rooibos', 2), ('shrub2_d', 1), ('lucida_b', 1)], .035, (.62, .92), (.28, .55), (.4, .9)); S.verge(['stone0', 'stone2', 'boulder13'], .10, (.5, 1.0), (.12, .28), (0, 0), stretch=2)
        S.throw(T, lambda x, z, y, n, a, d, i, l, r: flat(n, .7) * G(a) * (.07 + .95 * patch(x, z, 22, 301) * (.4 + a[:, 1])) * np.exp(-np.maximum(d - 14, 0) / 38), ('near', 'mid'), (.5, 1.15), (0, .5), .35, .02, 32, dmax=150)
        # sage and rabbitbrush
        S.throw([('lucida_b', 1), ('rooibos', 2), ('shrub2_b', 1), ('shrub2_d', 1), ('didelta', .7)], lambda x, z, y, n, a, d, i, l, r: road(x, z) * flat(n) * G(a) * (.012 + .11 * patch(x, z, 34, 303)) * np.exp(-np.maximum(d - 34, 0) / 130), ('near', 'mid'), (.55, 1.15), (.35, .85), .2, .03, 48, .9, dmax=300)
        # juniper scrub: dark dots all the way up the talus and over the mesa tops
        S.throw([('burch_b', 2), ('burch_c', 2), ('burch_a', 1), ('juniper', 1.2)], lambda x, z, y, n, a, d, i, l, r: road(x, z) * flat(n, .66) * G(a) * (.0035 + .015 * patch(x, z, 70, 305)), ('near', 'mid'), (.55, 1.2), (0, .3), .1, .04, 96, 2.5, off=2.5)
        S.throw([('burch_b', 1), ('burch_a', 1), ('juniper', 1)], lambda x, z, y, n, a, d, i, l, r: road(x, z) * flat(n, .8) * (.0012 + .0045 * patch(x, z, 160, 307)), ('outer',), (.9, 1.7), (0, .25), 0, .05, 384, 3)
        # fallen blocks: apron under the cliffs, thinning out towards the road
        B = [f'boulder{k}' for k in (0, 1, 3, 5, 7)] + [(f'boulder{k}', w) for k, w in ((8, 2.2), (9, 1.2), (10, 1.6), (11, .7), (12, 1.6), (13, 1.2), (14, 1.5), (15, 1.0))]; ST = [f'stone{k}' for k in range(5)]
        talus = lambda n, a: ss(.99, .93, n[:, 1]) * ss(.5, .7, n[:, 1]) * G(a)
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: talus(n, a) * (.022 + .17 * patch(x, z, 30, 311)) + .004 * G(a), ('near',), (.28, 3.0), (0, 0), .7, .12, 64, stretch=2.4, off=1.6)
        S.throw(B, lambda x, z, y, n, a, d, i, l, r: road(x, z) * talus(n, a) * (.006 + .055 * patch(x, z, 40, 311)), ('mid',), (.8, 5.5), (0, 0), .7, .15, 96, stretch=2.2)
        # rubble and grit: thick on the slopes, strewn along the verge by the cars
        S.throw(ST, lambda x, z, y, n, a, d, i, l, r: G(a) * flat(n, .55) * (.10 + 1.3 * patch(x, z, 11, 313) ** 1.5 + 1.1 * ss(.985, .92, n[:, 1])) * np.exp(-np.maximum(d - 14, 0) / 15), ('near',), (.07, .42), (0, 0), .7, .12, 32, stretch=2.0, dmax=70, off=.2)
        S.verge(ST, 5.0, (.12, 1.0), (.018, .10), (0, 0), stretch=2.4, sink=.1)
