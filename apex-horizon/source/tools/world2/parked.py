"""Everyday cars, a van, a race lorry and a marquee for the streets and the paddock of Neo-Harbor: smooth lofts, no badges, invented shapes. x = forward, y = up."""
from boats import *
class Car(Boat):
    M = 'ph_parked'
    def wheel(self, x, z, r, w=.21, disc=None):
        a = np.linspace(0, 2 * np.pi, 21); sg = np.sign(z); ring = lambda q, zz: np.stack([x + q * np.cos(a), r + q * np.sin(a), np.full(21, zz)], 1)
        c = (x, r, z - sg * w * .5); self.grid(np.stack([ring(r * .96, z - sg * w), ring(r, z - sg * w * .85), ring(r, z - sg * .03), ring(r * .95, z), ring(r * .66, z), ring(r * .63, z - sg * .04)]), c, .22, 0, 1.0)
        self.grid(np.stack([ring(r * .63, z - sg * .04), ring(r * .40, z - sg * (.045 if disc is None else .015)), ring(r * .22, z - sg * (.045 if disc is None else -.02)), ring(r * .03, z - sg * (.045 if disc is None else -.025))]), c, .16 if disc is None else disc, 0, 1.0)
        for k in range(5 if disc is None else 0): t = k * 2 * np.pi / 5; self.beam(self.M, (x, r, z - sg * .025), (x + r * .68 * np.cos(t), r + r * .68 * np.sin(t), z - sg * .02), .035, .075, up=np.array([-np.sin(t), np.cos(t), 0]), tone=.75, grow=1.0)
    def body(self, L, W, hood, tail, belt, sill=.22, nose=.10, wb=2.65, r=.33):
        """lower shell: heights along the car from the tail to the nose, sides bulging a little, rounded ends"""
        u = np.linspace(0, 1, 34); x = -L / 2 + L * u; top = np.interp(u, [0, .02, .10, .24, .60, .72, .95, .985, 1], [tail * .72, tail * .93, tail, belt, belt, hood * 1.04, hood * .86, hood * .70, hood * .48]); hw = W / 2 * (1 - .20 * np.clip((u - .88) / .12, 0, 1) ** 2.2 - .13 * np.clip((.10 - u) / .10, 0, 1) ** 2.2); bot = np.interp(u, [0, .05, .93, 1], [.42, sill, sill, .34])
        v = np.linspace(0, 1, 13); sec_z = np.interp(v, [0, .12, .35, .55, .70, .80, .90, 1], [.90, .97, 1.0, .985, .95, .86, .50, 0]); sec_y = np.interp(v, [0, .12, .35, .55, .70, .80, .90, 1], [0, .10, .42, .72, .92, .985, 1.0, 1.0])
        for sg in (1, -1):
            P = np.stack([np.broadcast_to(x[:, None], (34, 13)), bot[:, None] + (top - bot)[:, None] * sec_y[None], sg * hw[:, None] * sec_z[None]], -1); self.grid(P, (0, .5, 0), np.where(P[..., 1] < sill + .10, .25, 1.0).ravel())
            for ax in (-wb / 2, wb / 2): # dark arches with the wheels in them
                a = np.linspace(-.35, np.pi + .35, 15); xx = ax + (r + .065) * np.cos(a); yy = r + (r + .065) * np.sin(a); hz = np.interp(xx, x, hw) + .004; c = np.array([[ax, r, sg * (np.interp(ax, x, hw) - .01)]]); p = np.concatenate([c, np.stack([xx, yy, sg * hz], 1)]); self.add(self.M, p, np.repeat([[0, 0, sg]], 16, 0), [[0, i, i + 1] for i in range(1, 15)], tone=.05, grow=1.0); self.wheel(ax, sg * (np.interp(ax, x, hw) + .012), r)
            # lamps
            self.box(self.M, (L / 2 - .30, hood * .72, sg * W * .36), (1, 0, -sg * .55), UP, (sg * .55, 0, 1), (.10, .07, .19), .03, tone=.9, soot=.3, grow=1.0); self.box(self.M, (-L / 2 + .10, tail * .80, sg * W * .37), (1, 0, sg * .3), UP, (-sg * .3, 0, 1), (.05, .09, .16), .02, tone=.35, soot=0, grow=0)
        self.bx(self.M, L / 2 - .06, hood * .50, 0, .05, .09, W * .27, .03, tone=.10, grow=1.0); self.bx(self.M, L / 2 - .02, .36, 0, .02, .055, .26, .01, tone=.85, grow=1.0); self.bx(self.M, -L / 2 + .01, .52, 0, .02, .055, .26, .01, tone=.85, grow=1.0); self.bx(self.M, 0, .17, 0, L * .42, .05, W * .42, .02, tone=.05, grow=1.0)
        for sg in (1, -1): self.bx(self.M, L * .16, belt + .06, sg * (W / 2 + .07), .07, .06, .09, .03, tone=1.0)
def hatch(K): K.body(4.2, 1.78, .92, .98, .98); K.house(-2.02, 1.12, .79, .93, 1.47, rake=1.55, aft=.75, tum=.17, band=(.14, .84), nose=.45, pillars=3, wrap=1.0, tone=1.0, e=.30)
def suv(K): K.body(4.65, 1.88, 1.06, 1.10, 1.10, sill=.30, r=.37, wb=2.75); K.house(-2.24, 1.10, .84, 1.04, 1.69, rake=1.25, aft=.35, tum=.14, band=(.14, .82), nose=.42, pillars=3, wrap=1.0, tone=1.0, e=.28); K.bx(K.M, -.5, 1.73, .62, 1.1, .02, .03, .01, tone=.3, grow=1.0); K.bx(K.M, -.5, 1.73, -.62, 1.1, .02, .03, .01, tone=.3, grow=1.0)
def saloon(K): K.body(4.8, 1.84, .88, .98, .95, wb=2.85); K.house(-1.95, 1.25, .78, .90, 1.44, rake=1.75, aft=1.35, tum=.20, band=(.16, .84), nose=.45, pillars=3, wrap=1.0, tone=1.0, e=.30)
def van(K): K.body(5.3, 1.98, 1.22, 1.30, 1.20, sill=.30, r=.35, wb=3.3); K.house(-2.62, 2.1, .95, 1.1, 2.25, rake=.85, aft=.04, tum=.09, band=(.34, .78), nose=.35, pillars=2, wrap=.42, tone=1.0, e=.24)
def lorry(K):
    K.bx(K.M, -2.2, 2.55, 0, 6.6, 1.40, 1.25, .06, tone=1.0); K.bx(K.M, -2.2, 1.45, 0, 6.6, .30, 1.26, .03, tone=.18, grow=1.0); K.bx(K.M, -2.2, .85, 1.22, 3.2, .35, .02, .01, tone=.30, grow=1.0); K.bx(K.M, -2.2, .85, -1.22, 3.2, .35, .02, .01, tone=.30, grow=1.0)
    for z in (1.262, -1.262): K.bx(K.M, -2.2, 2.55, z, 6.4, .16, .004, 0, tone=.12, grow=1.0)
    K.house(4.95, 7.35, 1.22, 1.0, 3.55, rake=.10, aft=.0, tum=.05, band=(.42, .74), nose=.45, pillars=2, wrap=.60, tone=1.0, e=.18); K.bx(K.M, 6.0, .75, 0, 1.25, .38, 1.22, .08, tone=.25, grow=1.0); K.bx(K.M, 5.2, 3.75, 0, .75, .38, 1.05, .2, tone=1.0)
    K.bx(K.M, 7.27, 1.28, 0, .05, .30, .72, .02, tone=.10, grow=1.0)
    for z in (1, -1): K.bx(K.M, 7.24, .92, z * .92, .05, .10, .18, .02, tone=.95, grow=1.0); K.bx(K.M, 7.15, 2.35, z * 1.42, .06, .34, .12, .03, tone=.12, grow=1.0); K.bx(K.M, 4.4, .72, z * 1.10, .55, .30, .14, .1, tone=.62, grow=1.0)
    for x in (-7.2, -6.0, -4.8, 3.9, 6.6):
        for z in (1.24, -1.24): K.wheel(x, z, .50, .30, .74)
def tent(K, a=2.9, h=2.5, top=5.0):
    u = np.linspace(0, 1, 9)
    for k in range(4):
        t = k * np.pi / 2; d = np.array([np.cos(t), 0, np.sin(t)]); q = np.array([-np.sin(t), 0, np.cos(t)]); P = np.stack([[(d * a * (1 - s) + q * a * (1 - s) * w) + UP * (h + (top - h) * s ** 1.9) for w in np.linspace(-1, 1, 7)] for s in u]); K.grid(P, (0, 1.0, 0), 1.0); K.grid(np.stack([P[0], P[0] - UP * .32]), (0, h, 0), .96); K.grid(np.stack([P[0] * [.985, 1, .985] - UP * .32, P[0] * [.985, 1, .985]]), d * 90 + UP * h, .8); c = (d + q) * a * .98; K.bx(K.M, c[0], h / 2, c[2], .04, h / 2, .04, 0, tone=.7, grow=1.0)
        if k in (0, 3): K.grid(np.stack([d * a * .97 + q[None] * a * np.linspace(-.97, .97, 3)[:, None], d * a * .97 + q[None] * a * np.linspace(-.97, .97, 3)[:, None] + UP * (h - .3)]), (0, 1, 0), 1.0)
CARS = {'hatch': (hatch, (4.2, 1.5, 1.8)), 'suv': (suv, (4.65, 1.75, 1.9)), 'saloon': (saloon, (4.8, 1.45, 1.85)), 'van': (van, (5.3, 2.25, 2)), 'lorry': (lorry, (16, 4, 2.6)), 'tent': (tent, (5.8, 5, 5.8))}
def cars(A, dims):
    for n, (f, d) in CARS.items(): K = Car(); f(K); K.occlude(24, 1.6 if n not in ('lorry', 'tent') else 3.0); dims[n] = dict(dim=list(d), pool='', tris=K.n); print(n, K.n, flush=True); A.g[f"{n}__{'ph_white' if n == 'tent' else 'ph_parked'}"] = K.g['ph_parked']
