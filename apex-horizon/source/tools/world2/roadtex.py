"""Road surface textures from Poly Haven CC0 scans plus drawn tyre marks: assets/world/{asphalt_a,asphalt_n,road_marks,kerb_wear,concrete_a,concrete_n}"""
import os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); T = '/home/user/dl/tex/'; O = ROOT + '/assets/world/'
im = lambda p, s: np.asarray(Image.open(p).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
wrapblur = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')
def save(a, p, **k): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(O + p, **k)
# asphalt: chippings from asphalt_04 and the pit-lane scan, large blotches removed so the shader can place its own
S = 2048; a = im(T + 'asphalt_04_alb.jpg', S).mean(-1); b = im(T + 'asphalt_pit_lane_alb.jpg', S).mean(-1)
hp = lambda x, s: x / (wrapblur(x, s) + 1e-3)
d = hp(a, 40) * 0.5 + hp(b, 40) * 0.5; low = wrapblur(a, 40) / a.mean()
g = 0.5 * np.clip(d, 0.4, 2.2) ** 1.15 * (0.75 + 0.25 * low); save(np.stack([g * 1.01, g, g * 0.985], -1), 'asphalt_a.jpg', quality=91)
n = im(T + 'asphalt_pit_lane_nrm.jpg', S); save(n, 'asphalt_n.jpg', quality=92)
# marks: x = across the road, y = 160 m along. R tyre rubber, G worn/polished tone, B cracks and seams, A fine streaks
rng = np.random.default_rng(12); W, H = 1024, 2048; M = 14.0; sx = W / M; sy = H / 160.0
def wander(n, amp, k):
    y = np.arange(n + 1) / n; x = np.zeros(n + 1)
    for q in range(1, k + 1): x += amp / q * rng.normal() * np.sin(2 * np.pi * (q * y + rng.random()))
    return x
def line(D, x, y0, y1, w, v, amp=0.25, k=3):
    n = 160; ys = np.linspace(y0, y1, n + 1); L = (y1 - y0) / sy; t = np.linspace(0, 1, n + 1)
    xs = x + (wander(n, amp, k) if L > 150 else wander(n, amp * .3, 1) * min(L / 80, 1) + (SL * t + BD * t * t) * L / 20) * sx
    pts = [(float(p), float(q)) for p, q in zip(xs, ys)]
    for o in (0, -H, H): D.line([(p, q + o) for p, q in pts], fill=int(v * 255), width=max(1, int(w * sx)), joint='curve')
SL = BD = 0.0
def layer(fn, blur=(2.0, .8)):
    acc = np.zeros((H, W), np.float32)
    for f in fn: L = Image.new('L', (W, H)); f(ImageDraw.Draw(L)); acc = 1 - (1 - acc) * (1 - nd.gaussian_filter(np.asarray(L, np.float32) / 255, blur, mode='wrap'))
    return acc
def pair(lo, hi, ln):
    def f(D):
        global SL, BD
        SL, BD = rng.normal(0, .16), rng.normal(0, .22) * (hi > .5); x = rng.normal(M / 2, M * 0.17) * sx; y0 = rng.uniform(0, H); l = rng.uniform(*ln) * sy; v = rng.uniform(lo, hi); w = rng.uniform(0.2, 0.34); g = rng.uniform(1.55, 1.75) * sx;
        amp = rng.uniform(0.05, 0.7); line(D, x - g / 2, y0, y0 + l, w, v, amp, 2); line(D, x + g / 2, y0, y0 + l, w, v * rng.uniform(.5, 1), amp, 2)
    return f
def single(D):
    global SL, BD
    SL, BD = rng.normal(0, .1), rng.normal(0, .2)
    for _ in range(26): line(D, rng.uniform(.8, M - .8) * sx, (y := rng.uniform(0, H)), y + rng.uniform(4, 40) * sy, rng.uniform(.08, .26), rng.uniform(.15, .6), 0.3, 2)
grain = nd.gaussian_filter1d(rng.random((H, W)), 12, axis=0, mode='wrap'); grain = (grain - grain.min()) / np.ptp(grain)
R = layer([pair(.12, .34, (40, 158)) for _ in range(16)] + [pair(.35, .8, (8, 30)) for _ in range(9)] + [single]); R *= np.clip(0.35 + 1.3 * grain, 0, 1.2)
blot = wrapblur(rng.random((H, W)), (60, 90)); blot = (blot - blot.min()) / np.ptp(blot); fine = nd.gaussian_filter(rng.random((H, W)), (40, 1.2), mode='wrap'); fine = (fine - fine.min()) / np.ptp(fine)
def seams(D):
    for x in (M * .33, M * .67): line(D, x * sx, 0, H, .035, .75, .05, 2)
def cracks(D):
    for _ in range(16):
        x, y = rng.uniform(.6, M - .6) * sx, rng.uniform(0, H); a = rng.choice([0, np.pi / 2]) + rng.normal(0, .25); L = rng.uniform(1, 5)
        for _ in range(int(L / .12)):
            a += rng.normal(0, .35); a *= .98; nx, ny = x + np.cos(a) * .12 * sx, y + np.sin(a) * .12 * sy
            D.line([(x, y), (nx, ny)], fill=int(rng.uniform(120, 230)), width=1); x, y = nx, ny
C = layer([seams, cracks], (.5, .6)); save(np.stack([R, blot, C, fine], -1), 'road_marks.png')
# worn paint: 1 where paint is left, from the peeling-paint scan (green paint over plaster)
p = im(T + 'painted_concrete_alb.jpg', 1024); green = p[..., 1] - p[..., 0]; m = np.clip((green - 0.02) / 0.16, 0, 1); c = hp(p.mean(-1), 30); save(np.stack([m, np.clip(c * .5, 0, 1), m], -1), 'kerb_wear.jpg', quality=92); Image.open(T + 'painted_concrete_nrm.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(O + 'kerb_n.jpg', quality=91)
q = im(T + 'brushed_concrete_alb.jpg', 1024); save(q / q.mean((0, 1)) * np.array([.56, .545, .52]), 'concrete_a.jpg', quality=91); Image.open(T + 'brushed_concrete_nrm.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(O + 'concrete_n.jpg', quality=91)
