"""The three GT3 coupes: Corsa V8 (c04), Bavaria M-Spec (c05), Vipera R (c06). python gt.py c04"""
from carkit import *

class GT(Car):
    wheels = dict(f=(.84, .345, -1.35, .345, .30), r=(.82, .345, 1.35, .345, .31))
    M = dict(W=[(-2.32, .62), (-2.2, .78), (-1.95, .88), (-1.35, .92), (-.7, .885), (0, .875), (.7, .90), (1.35, .93), (2.0, .90), (2.3, .82)], T=[(-2.32, .47), (-2.2, .56), (-1.95, .655), (-1.6, .74), (-1.2, .81), (-.8, .87), (-.4, .915), (.4, .945), (1.0, .965), (1.6, .965), (2.05, .945), (2.3, .90)], side=[(-2.3, .36), (-1.9, .46), (-1.0, .56), (0, .60), (1.35, .62), (2.3, .60)])
    FF = dict(x=[(-2.1, .74), (-1.35, .80), (-.6, .78)], W=[(-2.1, .16), (-1.35, .205), (-.6, .12)], T=[(-2.15, .52), (-1.85, .70), (-1.55, .795), (-1.3, .825), (-1.0, .805), (-.6, .72)]); RF = dict(x=[(.4, .76), (1.35, .78), (2.3, .74)], W=[(.4, .12), (.9, .19), (1.35, .235), (1.9, .22), (2.3, .14)], T=[(.4, .70), (.8, .83), (1.15, .905), (1.5, .915), (1.9, .885), (2.3, .81)])
    C = dict(W=[(-1.0, .50), (-.8, .66), (-.4, .735), (.1, .745), (.6, .72), (1.1, .64), (1.6, .52), (1.95, .42)], T=[(-1.02, .84), (-.85, .925), (-.55, 1.055), (-.2, 1.175), (.1, 1.232), (.35, 1.242), (.7, 1.212), (1.1, 1.125), (1.55, 1.01), (1.95, .925)], z=(-1.05, 1.96)); KC = .035
    mouth = [(-.1, .16), (-.1, .435), (.40, .44), (.50, .385), (.52, .16)]; inlet = [(.575, .16), (.575, .37), (.63, .44), (.76, .455), (.83, .37), (.82, .16)]; lv = (.735, .865); corner = [(.80, .40), (.80, .70), (.84, .73), (.93, .73), (.94, .40)]; tail_cut = [(-.1, -.1), (-.1, .37), (.45, .38), (.70, .43), (.80, .385), (1.2, .33), (1.2, -.1)]
    hoodv = [(-1.60, .19), (-1.46, .50), (-1.08, .50), (-1.20, .22)]; sidev = [(.64, .70), (.78, .775), (.90, .735), (.925, .52), (.87, .40), (.72, .44)]
    ws = [(-.985, -.02), (-.975, .30), (-.90, .56), (-.76, .69, 0), (-.40, .625), (-.17, .555), (-.135, .30), (-.13, -.02)]; sw = [(-.56, .945, 0), (-.30, 1.075), (0, 1.155), (.35, 1.17), (.75, 1.125), (1.16, 1.0, 0), (.75, .955), (.1, .94)]; rw = [(.86, -.02), (.87, .42), (1.0, .50), (1.45, .44), (1.60, .36), (1.63, -.02)]; pillar = .64
    cab = dict(head=(-.33, 1.035, .20), yc=.80, hoop=.52, front=-.72, dash=(-.62, .80, .56), belt=.92, rear=1.25)
    lip = .72; wing_y = 1.33; wing_z = 2.22; mount = .40
    def __init__(self):
        super().__init__(); M, A, B, C = self.M, self.FF, self.RF, self.C; self.m = Pod(M['W'], M['T'], .12, M['side'], 0, M.get('nu', 3.0), 6.0, -2.33, 2.30, .10); self.ff = Pod([(a, b + .012) for a, b in A['W']], A['T'], .13, [(-2.1, .42), (-1.35, .60), (-.6, .52)], A['x'], 4.0, 9.0, -2.12, -.72, .045); self.rf = Pod([(a, b + .014) for a, b in B['W']], B['T'], .13, [(.4, .54), (1.35, .68), (2.3, .62)], B['x'], 3.8, 9.0, .52, 2.28, .05); self.c = Pod(C['W'], C['T'], .45, C.get('side', [(C['z'][0], C['T'][0][1] - .12), (C['z'][0] + .30, .84), (C['z'][0] + .75, .89), (1.3, .89), (1.96, .82)]), 0, C.get('nu', 2.45), 3.0, *C['z'], .05)
    cutd = (2.08, 1.98)  # how far back the openings in the nose reach
    creases = ((-2.25, .19, -1.66, .24, .018), (-2.2, .50, -1.0, .60, .010))  # (z, x) at the nose, (z, x) at the screen, height of the step
    def dome(self, x, z):
        """pressed lines of the bonnet: the middle stands a little higher between two creases, with a groove down the centre"""
        h = np.zeros(np.shape(x), F)
        for z0, x0, z1, x1, k in self.creases: t = np.clip((z - z0) / (z1 - z0), 0, 1); xc = x0 + (x1 - x0) * t; h = h + .6 * k * (lambda q: q * q * (3 - 2 * q))(np.clip((xc + .05 - x) / .10, 0, 1)) * np.clip((z - z0) / .25, 0, 1) * np.clip((z1 + .10 - z) / .15, 0, 1)
        return h.astype(F)
    def shape(self, x, y, z):
        b = smin(self.m(x, y - self.dome(x, z), z), self.ff(x, y, z), .024); b = smin(b, self.rf(x, y, z), .030); b = smin(b, self.c(x, y, z), self.KC); b = smax(b, plane(x, y, z, (.60, 0, -2.33), (.42, 0, -.9)), .07); b = smax(b, plane(x, y, z, (.64, 0, 2.30), (.36, 0, .93)), .05)
        # waist: the doors are drawn in between the arches, above the sill
        b = self.door(x, y, z, b)
        # tail: a lip above, a hollow for the lamps, the bumper leaning in below
        b = smax(b, plane(x, y, z, (0, .80, 2.305), (0, -.20, .98)), .03); return smax(b, -(np.sqrt((y - self.lip) ** 2 + (z - 2.50 - .10 * (x / .9) ** 2 * -1) ** 2) - .245), .03)
    doorp = (.880, .555, .665, .20, .10)  # crease: half width, height at the front and at the rear; how fast the side falls away below and above it
    def door(self, x, y, z, b):
        """pressed doors: a crisp line rises from the front arch to the rear one, the side tucks in under it towards the sill"""
        x0, y0, y1, lo, up = self.doorp; t = np.clip((z + .62) / 1.24, 0, 1); yc = y0 + (y1 - y0) * t; far = np.clip((np.abs(z - .02) - .50) / .28, 0, 1); xs = x0 + .22 * far * far * (3 - 2 * far)
        d = smax((x - xs) - lo * (y - yc), (x - xs) + up * (y - yc), .006); under = x - xs + .030 + 1.1 * (.235 - y); return smax(smax(b, d.astype(F), .016), under.astype(F), .012)
    def cuts(self, x, y, z, b): return b
    def f(self, x, y, z):
        s = self.shape(x, y, z); b = s; w = self.wheels
        for k, x0 in (('f', .66), ('r', .62)): b = smax(b, -cyl(x, y, z, w[k][1] + .005, w[k][2], w[k][3] + .042, x0), .004)
        b = smax(b, -np.maximum(poly2(x, y, self.mouth), z + self.cutd[0]), .004); b = smax(b, -np.maximum(poly2(x, y, self.inlet), z + self.cutd[1]), .004); b = smax(b, -np.maximum(poly2(x, y, self.tail_cut), 1.86 - z), .004); b = smax(b, -np.maximum(poly2(x, y, self.corner), 2.02 - z), .004)
        b = smax(b, -np.maximum(np.maximum(poly2(z, x, self.hoodv), -(s + .07)), .5 - y), .004); b = smax(b, -np.maximum(np.maximum(poly2(z, y, self.sidev), -(s + .08)), .5 - x), .004); return self.cuts(x, y, z, b)
    def plans(self):
        A = self.A; L = lambda p, P, w=.006, **k: A.line(p, 'l', P, w, **k)
        A.poly('top', 'g', self.ws); A.poly('side', 'g', self.sw); A.poly('top', 'g', self.rw) if self.rw else None
        for p, P in (('top', self.ws), ('side', self.sw)) + ((('top', self.rw),) if self.rw else ()): L(p, P, .014, closed=True)
        p = self.pillar; A.line('side', 'b', [(p, .93), (p + .03, 1.2)], .035, sm=False)
        # door, bonnet, wings, boot, sills
        L('side', [(-.60, .93), (-.66, .80), (-.66, .40), (-.56, .25), (0, .24), (.42, .25), (.56, .40), (.66, .70), (p, .95)]); L('side', [(-.665, .86), (-.75, .855), (-.98, .80)], .005); L('side', [(.36, .82), (.47, .825)], .012)
        L('top', [(-1.0, .56), (-1.3, .60), (-1.75, .56), (-2.06, .50), (-2.14, .30), (-2.16, 0)]); L('side', [(-2.02, .60), (-1.96, .45), (-1.90, .20)], .005); L('side', [(2.0, .78), (1.98, .50), (1.95, .25)], .005); L('top', [(1.72, 0), (1.72, .56), (1.95, .62), (2.22, .60)], .005)
        for z in np.arange(-1.52, -1.10, .07): A.line('top', 'b', [(z, .73), (z + .015, .86)], .020, sm=False)
        for a in ((-1.62, .52), (-1.02, .16), (1.80, .46)): A.dots('top', 'l', [a], .016)
        A.poly('side', 'b', [(-2.4, .02), (-2.4, .145), (2.4, .145), (2.4, .02)], sm=False)
        L('rear', [(0, .55), (.40, .545), (.70, .52), (.86, .50)], .005); L('rear', [(0, .395), (.45, .405), (.70, .455), (.84, .40)], .012)
    def aero(self, mirror='carbon', canards=2, fins=(.12, .30, .48, .66)):
        Y, Z = self.wing_y, self.wing_z; self.fit('carbon', 'gt_wing', (0, Y, Z))
        def r():
            m = self.mount; q, _ = self.on('top', [(1.92, m)]); y0 = q[0, 1] - .02; P = np.array([[m, y0, 1.88], [m, y0 + .16, 1.90], [m, Y - .08, 1.94], [m, Y + .055, 2.01], [m, Y + .075, 2.10], [m, Y + .03, 2.19]]); t = nrm(np.gradient(P, axis=0)); self.sweep('dark', rect(-.008, -.045, .008, .045), P, np.repeat(X_[None], 6, 0), np.cross(t, X_), sub=9)
            self.slab('carbon', 'top', [(-.92, .5), (-.92, .97), (-.5, .995), (.6, .985), (.92, .96), (.92, .5)], .10, .03); self.slab('carbon', 'side', [(-.90, .10), (-.90, .16), (-.4, .20), (.6, .20), (.90, .26), (.92, .10)], .955, .02)
            for y, k in ((.33, 1.0), (.47, .85))[:canards]:
                z = np.linspace(-2.08, -1.80, 7); q, n = self.on('side', np.stack([z, y + .05 * (z + 2.08) / .28 + .05 * ((z + 1.94) / .14) ** 2 * .5], 1), 0); self.sweep('carbon', np.array([[-.02, -.004], [.085 * k, -.004], [.085 * k, .004], [-.02, .004]]), q, np.repeat(nrm(np.array([[1, .10, -.25]])), 7, 0), np.repeat(UP[None], 7, 0), sub=9)
            q, _ = self.on('side', [(-.50, .93)]); b = q[0]; e = np.array([.985, .985, -.52]); self.tube('dark', smooth([(b[0] - .02, b[1]), (.93, .935), (e[0], e[1] - .02)], False, 4) @ np.array([[1, 0, 0], [0, 1, 0]]) + [0, 0, -.51], .011, 8); self.mirror(mirror, e)
        self.both(r); self.fit('carbon', 'gt_splitter', (0, .078, -1.745)); self.fit('carbon', 'gt_diffuser', (0, .150, 1.83)); self.slab('carbon', 'top', [(-1.85, -.62), (-1.85, .62), (1.85, .62), (1.85, -.62)], .10, .02); self.box('black', (0, .30, 1.80), X_, UP, Z_, (.62, .16, .06), .02); self.box('dark', (0, .25, 1.95), X_, UP, Z_, (.20, .05, .12), .03)
        zf = lambda x, y: -2.155 + .34 * x * x + .06 * (y - .16); self.grille([(-self.mouth[k][0], self.mouth[k][1]) for k in range(len(self.mouth) - 1, 1, -1)] + self.mouth[2:], zf, back=.05); self.both(lambda: self.grille(self.inlet, lambda x, y: -2.00 + .30 * (x - .6), back=.05))
        self.trim(mirror); self.slab('black', 'top', [(-2.24, -.46), (-2.24, .46), (-1.80, .46), (-1.80, -.46)], .096, .006)  # dark floor inside the intakes
        self.both(lambda: [self.box('skin2' if mirror != 'carbon' else 'carbon', (*(lambda q: (q[0], q[1] - .012))(self.on('top', [(z, (self.hoodv[0][1] + self.hoodv[1][1]) / 2 + .01)])[0][0][:2]), z), X_, nrm([0, 1, .55]), nrm([0, -.55, 1]), (.125, .004, .035), .002) for z in np.linspace(min(p[0] for p in self.hoodv) + .24, max(p[0] for p in self.hoodv) - .10, 3)])
        self.box('carbon', (0, .315, 2.10), X_, UP, Z_, (.62, .012, .16), .005); pass
    lv_z = (-1.56, -1.10)
    def trim(self, mat):
        """arch lips, louvres over the front wheels, fins in the side and rear corner vents"""
        def r():
            for k in 'fr':
                _, cy, cz, R, _ = self.wheels[k]; a = np.radians(np.linspace(6, 174, 29)); q, n = self.on('side', np.stack([cz + (R + .062) * np.cos(a), cy + (R + .062) * np.sin(a)], 1), -.004); t = nrm(np.gradient(q, axis=0)); o = nrm(np.stack([0 * a, np.sin(a), np.cos(a)], 1)); self.sweep('skin2', np.array([[-.018, -.012], [-.016, .010], [.014, .010], [.024, -.012]]), q, o, np.repeat(X_[None], len(a), 0), sub=9)
            for z in np.linspace(*self.lv_z, 7):
                q, n = self.on('top', [(z, self.lv[0]), (z + .02, self.lv[1])], .004); c = q.mean(0); u = nrm(n.mean(0)); x = nrm(q[1] - q[0]); f = nrm(np.cross(x, u)); f = f * (1 if f[2] > 0 else -1); up = nrm(u + f * .45); self.box('skin2', c + u * .007, x, up, nrm(np.cross(x, up)), (np.linalg.norm(q[1] - q[0]) / 2, .004, .026), .002); self.box('black', c - u * .001 + f * .012, x, u, f, (np.linalg.norm(q[1] - q[0]) / 2 - .008, .002, .018), .001)
            zs = [p[0] for p in self.sidev]; ys = [p[1] for p in self.sidev]; zc = (min(zs) + max(zs)) / 2 + .02
            for y in np.linspace(min(ys) + .09, max(ys) - .08, 4): q, _ = self.on('side', [(zc - .16, y)], -.025); self.box('dark', (q[0, 0] - .02, y, zc), X_, UP, Z_, (.02, .004, .12), .002)
            x0 = min(p[0] for p in self.corner); x1 = max(p[0] for p in self.corner)
            for y in np.linspace(.46, .67, 5): self.box('skin2', ((x0 + x1) / 2, y, 2.10), X_, nrm([0, 1, .35]), nrm([0, -.35, 1]), ((x1 - x0) / 2, .004, .05), .002)
        self.both(r)
    def mirror(self, mat, c):
        pr = np.array([[-1, 0], [-.8, .8], [0, 1], [.8, .75], [1, 0], [.8, -.7], [0, -.8], [-.8, -.7]]); z = np.array([-.075, -.06, -.02, .03]); k = np.array([.25, .7, .97, 1.0]); self.sweep(mat, pr[::-1], c + np.stack([0 * z, 0 * z, z], 1), np.repeat(X_[None], 4, 0), np.repeat(UP[None], 4, 0), smooth=True, sub=9, vary=lambda i, V: V * [.095 * k[i], .055 * k[i]]); self.box('mirror', tuple(c + [0, 0, .031]), X_, UP, Z_, (.072, .036, .002), .001)
    def wiper(self, a=(-.93, .10), b=(-.50, -.05)): z = np.linspace(a[0], b[0], 7); q, n = self.on('top', np.stack([z, np.linspace(a[1], b[1], 7)], 1), .014); q[:, 0] = np.linspace(a[1], b[1], 7); self.tube('black', q, .008, 6)
    def pipes(self, x=.10, y=.30, r=.052, z=2.08): self.both(lambda: self.pipe((x, y, z + .2), r))
    def rain(self, y, z): self.box('black', (0, y, z), X_, UP, Z_, (.05, .055, .012), .004); [self.box('tail', (a * .025, y + b * .025, z + .012), X_, UP, Z_, (.008, .008, .003), .002) for a in (-1.5, -.5, .5, 1.5) for b in (-1.5, -.5, .5, 1.5)]
    def antenna(self, z=.55): q, _ = self.on('top', [(z, 0)]); self.tube('black', [q[0], q[0] + [0, .16, .03]], .003, 5)
    def lamp(self, P, leds, w=.012):
        """headlamp: dark glass on the plan, light elements under it"""
        self.A.poly('front', 'g', P); self.A.line('front', 'l', P, .008, closed=True); [self.strip('head', 'front', q, w, .004, sm=False, both=False, off=.001) for q in leds]

class C04(GT):
    """long-nosed V8 coupe in candy red with twin white stripes"""
    M = dict(W=[(-2.32, .62), (-2.2, .78), (-1.95, .88), (-1.35, .92), (-.7, .885), (0, .875), (.7, .90), (1.35, .93), (2.0, .905), (2.3, .82)], T=[(-2.32, .47), (-2.2, .56), (-1.95, .655), (-1.6, .74), (-1.2, .81), (-.8, .87), (-.4, .915), (.4, .94), (1.0, .945), (1.6, .915), (2.05, .875), (2.3, .845)], side=[(-2.3, .36), (-1.9, .46), (-1.0, .56), (0, .60), (1.35, .62), (2.3, .58)])
    RF = dict(x=[(.4, .76), (1.35, .775), (2.3, .73)], W=[(.4, .12), (.9, .19), (1.35, .24), (1.9, .225), (2.3, .15)], T=[(.4, .70), (.8, .83), (1.15, .905), (1.5, .91), (1.9, .855), (2.3, .765)])
    lamps = (.67, .59, 0); mouth = [(-.1, .04), (-.1, .375), (.43, .375), (.505, .315), (.465, .04)]; inlet = [(.555, .14), (.575, .345), (.655, .36), (.735, .30), (.70, .14)]
    def build(self):
        self.meta.update(wheel=dict(cad='wheel_y12')); A = self.A; self.body(); self.plans(); self.mark()
        for p, a, b in (('top', -2.5, 2.4), ('front', 0, 0), ('rear', 0, 0)):
            for u, v in ((.030, .125), (.148, .160)): A.poly(p, 'a', [(a, u), (a, v), (b, v), (b, u)] if p == 'top' else [(u, .40), (v, .40), (v, 1.2), (u, 1.2)], sm=False)
        A.poly('side', 'b', [(-.93, .13), (-.93, .20), (.90, .25), (.92, .13)], sm=False); A.line('rear', 'l', [(0, .765), (.40, .755), (.62, .70), (.86, .69)], .006); A.poly('rear', 'b', [(-.1, .78), (-.1, .81), (.34, .805), (.46, .77), (.62, .745), (.86, .765), (.86, .70), (.60, .69), (.42, .735), (.32, .78)], sm=False)
        self.both(lambda: (self.lamp([(.50, .545), (.60, .60), (.74, .655), (.85, .67), (.84, .60), (.74, .545), (.60, .525)], [], .018), [self.leds(q[0] + n[0] * .006, 3, 2, .017, .004, n[0]) for q, n in (self.on('front', [(.625, .572)]), self.on('front', [(.745, .602)]))], self.strip('tail', 'rear', [(.0, .806), (.32, .802), (.44, .762), (.60, .730), (.84, .748)], .012, .012, both=False), self.strip('tail', 'rear', [(.50, .728), (.62, .704), (.84, .716)], .008, .010, both=False)))
        self.aero('skin2'); self.wiper((-.94, .02), (-.92, .52)); self.pipes(.075, .315, .05); h = smooth([(0, .37), (.30, .375), (.46, .43), (.62, .475), (.76, .46), (.81, .38), (.76, .27), (.74, .16)], False, 6); self.both(lambda: self.sweep('carbon', np.array([[-.022, -.05], [.022, -.05], [.022, .05], [-.022, .05]]), np.stack([h[:, 0], h[:, 1], 0 * h[:, 0] + 2.20], 1), np.stack([nrm(np.gradient(h, axis=0))[:, 1], -nrm(np.gradient(h, axis=0))[:, 0], 0 * h[:, 0]], 1), np.repeat(Z_[None], len(h), 0), sub=9)); self.rain(.46, 2.235); self.antenna()
class C05(GT):
    """square-shouldered six-cylinder coupe in deep blue, white slash along the door, yellow lamps"""
    lamps = (.66, .64, 0)
    M = dict(W=[(-2.32, .72), (-2.2, .84), (-1.95, .90), (-1.35, .925), (-.7, .885), (0, .875), (.7, .90), (1.35, .935), (2.0, .915), (2.3, .85)], T=[(-2.32, .58), (-2.2, .655), (-1.95, .725), (-1.6, .785), (-1.2, .84), (-.8, .89), (-.4, .925), (.4, .955), (1.0, .985), (1.6, 1.0), (2.05, 1.005), (2.3, .985)], side=[(-2.3, .42), (-1.9, .50), (-1.0, .58), (0, .62), (1.35, .66), (2.3, .66)], nu=3.6)
    C = dict(W=[(-1.0, .54), (-.8, .69), (-.4, .75), (.1, .755), (.6, .735), (1.1, .67), (1.6, .56), (1.8, .50)], T=[(-1.02, .86), (-.85, .945), (-.55, 1.085), (-.2, 1.21), (.1, 1.268), (.35, 1.28), (.7, 1.255), (1.1, 1.175), (1.5, 1.055), (1.8, .97)], z=(-1.05, 1.80), nu=2.7)
    mouth = [(-.1, .04), (-.1, .505), (.40, .50), (.52, .40), (.46, .04)]; inlet = [(.545, .16), (.60, .37), (.68, .45), (.80, .47), (.845, .36), (.82, .16)]; hoodv = [(-1.56, .18), (-1.44, .50), (-1.06, .52), (-1.20, .22)]; creases = ((-2.25, .17, -1.60, .24, .020), (-2.25, .46, -1.0, .61, .014), (-2.0, .035, -1.2, .06, -.008)); sw = [(-.58, .955, 0), (-.30, 1.10), (0, 1.19), (.35, 1.205), (.75, 1.16), (1.14, 1.03, 0), (.75, .975), (.1, .955)]; wing_y = 1.37; cab = dict(head=(-.33, 1.07, .20), yc=.82, hoop=.52, front=-.74, dash=(-.62, .815, .56), belt=.94, rear=1.2)
    def build(self):
        self.meta.update(wheel=dict(cad='wheel_y10', lip=False)); A = self.A; self.body(); self.plans(); self.mark(); A.poly('side', 'a', [(1.40, 1.02), (1.17, 1.05), (.66, .78), (.10, .56), (-.38, .34), (-.60, .17), (-.26, .17), (-.05, .32), (.30, .46), (.80, .66), (1.20, .86)], sm=False)
        A.poly('side', 'b', [(-.93, .13), (-.93, .19), (.90, .24), (.92, .13)], sm=False); A.line('front', 'b', [(-.05, .515), (.41, .51), (.535, .405), (.485, .16)], .030, sm=False); A.line('front', 'b', [(.53, .16), (.59, .38), (.675, .465), (.81, .485), (.86, .36), (.835, .16)], .022, sm=False); A.line('front', 'l', [(0, .575), (.30, .572), (.44, .60)], .008, sm=False)
        A.poly('top', 'b', [(-1.18, -.02), (-1.17, .09), (-1.10, .075), (-1.10, -.02)], sm=False); A.poly('rear', 'a', [(9, 9), (9.1, 9), (9, 9.1)], sm=False); A.poly('rear', 'b', [(.86, .44), (.92, .60), (.95, .60), (.95, .40)], sm=False); A.line('rear', 'l', [(0, .46), (.60, .48), (.62, .72), (.56, .90)], .007, sm=False); A.poly('rear', 'g', [(.30, .765), (.52, .785), (.84, .845), (.87, .70), (.80, .675), (.54, .715), (.34, .735)], sm=False)
        def r():
            self.lamp([(.42, .60), (.60, .665), (.85, .73), (.88, .665), (.76, .605), (.58, .575), (.46, .575)], [[(.50, .600), (.56, .592), (.60, .618), (.55, .632)], [(.66, .620), (.74, .628), (.80, .668), (.72, .668)]], .013); self.strip('tail', 'rear', [(.36, .745), (.60, .722), (.80, .690, 0), (.845, .72, 0), (.83, .82)], .018, .010, sm=False, both=False); self.strip('tail', 'rear', [(.56, .765), (.80, .80)], .010, .008, sm=False, both=False)
        self.both(r); self.aero('carbon', fins=(.30, .62)); self.wiper((-.94, .05), (-.46, -.06)); self.pipes(.50, .27, .04); self.rain(.27, 2.26); self.antenna(); self.sweep('carbon', np.array([[-.5, 0], [-.42, .05], [.42, .05], [.5, 0]]), [[0, 1.0, 1.98], [0, 1.045, 2.12], [0, 1.05, 2.30]], np.repeat(X_[None], 3, 0), np.repeat(UP[None], 3, 0), sub=9)
class C06(GT):
    """mid-engined wedge in acid green with a carbon bonnet"""
    lamps = (.64, .55, 0)
    M = dict(W=[(-2.32, .66), (-2.2, .80), (-1.95, .89), (-1.35, .925), (-.7, .90), (0, .885), (.7, .915), (1.35, .94), (2.0, .92), (2.3, .86)], T=[(-2.32, .42), (-2.2, .50), (-1.95, .585), (-1.6, .68), (-1.2, .78), (-.8, .86), (-.4, .90), (.4, .925), (1.0, .955), (1.6, .965), (2.05, .945), (2.3, .905)], side=[(-2.3, .34), (-1.9, .44), (-1.0, .54), (0, .58), (1.35, .64), (2.3, .62)], nu=3.4)
    FF = dict(x=[(-2.1, .75), (-1.35, .80), (-.6, .78)], W=[(-2.1, .15), (-1.35, .205), (-.6, .12)], T=[(-2.15, .48), (-1.85, .645), (-1.55, .75), (-1.3, .79), (-1.0, .78), (-.6, .72)])
    C = dict(W=[(-1.3, .50), (-1.1, .66), (-.7, .745), (-.2, .755), (.3, .73), (.8, .65), (1.4, .54), (1.95, .46)], T=[(-1.32, .74), (-1.15, .845), (-.85, .975), (-.5, 1.105), (-.2, 1.172), (.05, 1.185), (.4, 1.158), (.9, 1.075), (1.5, .985), (1.95, .925)], z=(-1.35, 1.96), nu=2.6)
    mouth = [(-.1, .04), (-.1, .365), (.44, .37), (.50, .33), (.47, .04)]; inlet = [(.54, .16), (.56, .355), (.72, .40), (.81, .34), (.80, .16)]; hoodv = [(-1.80, .20), (-1.66, .52), (-1.38, .54), (-1.46, .18)]; creases = ((-2.25, .14, -1.84, .18, .022), (-2.2, .42, -1.30, .64, .014)); sidev = [(.50, .72), (.76, .80), (.80, .66), (.72, .42), (.56, .44), (.60, .58)]; cab = dict(head=(-.33, .985, -.06), yc=.76, hoop=.28, front=-1.02, dash=(-.90, .755, .56), belt=.88, rear=None)
    ws = [(-1.285, -.02), (-1.27, .30), (-1.19, .58), (-1.05, .70, 0), (-.66, .635), (-.42, .565), (-.38, .30), (-.375, -.02)]; sw = [(-.86, .90, 0), (-.60, 1.025), (-.30, 1.10), (0, 1.115), (.40, 1.075), (.92, .955, 0), (.4, .92), (-.3, .905)]; rw = None; pillar = .20; wing_y = 1.30; mount = .36
    def build(self):
        self.meta.update(wheel=dict(cad='wheel_y12', lip=False)); A = self.A; self.body(); self.plans(); self.mark(); A.poly('top', 'a', [(-1.36, -.02), (-1.34, .30), (-1.20, .66), (-1.50, .635), (-1.86, .50), (-2.06, .36), (-2.17, .10), (-2.18, -.02)], sm=False)
        A.poly('side', 'a', [(-.92, .10), (-.92, .17), (-.3, .26), (.50, .42), (.92, .47), (.95, .10)], sm=False); A.poly('front', 'a', [(-.1, .10), (-.1, .40), (.45, .40), (.62, .44), (.84, .42), (.80, .20), (.70, .10)], sm=False); A.poly('side', 'b', [(.24, .925), (.27, 1.07), (.42, 1.055), (.88, .955, 0)], sm=False)
        for z in (.72, .88, 1.04, 1.32, 1.46): A.line('top', 'b', [(z, .20), (z + .10, .42)], .050, sm=False)
        A.poly('rear', 'b', [(-.1, .56), (-.1, .69), (.52, .70), (.86, .66), (.70, .57)], sm=False); A.line('rear', 'l', [(0, .74), (.55, .75), (.90, .73)], .006)
        def r():
            self.lamp([(.42, .490, 0), (.58, .560), (.86, .665, 0), (.865, .61), (.74, .520), (.55, .465, 0)], [[(.55, .500), (.62, .555)], [(.62, .515), (.66, .535), (.655, .565)], [(.72, .545), (.77, .60)], [(.77, .56), (.80, .575), (.795, .605)]], .014); self.strip('tail', 'rear', [(.44, .755), (.76, .75, 0), (.86, .69, 0)], .022, .010, sm=False, both=False); self.strip('tail', 'rear', [(.77, .745), (.87, .775)], .016, .010, sm=False, both=False)
        self.both(r); self.aero('skin2', fins=(.24, .46, .64)); self.wiper((-1.22, .02), (-1.20, .50)); self.pipes(.30, .36, .048); self.antenna(.1)
CARS = dict(c04=C04, c05=C05, c06=C06)
if __name__ == '__main__':
    for c in sys.argv[1:]: k = CARS[c](); k.build(); k.cabin(**k.cab); k.finish(c)
