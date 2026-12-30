"""Neo-Harbor's buildings with fronts from pictures: python photocity.py tex  (crops the pictures in $PIC to tools/world2/fronts, for towers.py), then photocity.py kit, then pack.gd -- city kit2.
The fronts were drawn for this game by an open picture model (Z-Image-Turbo, Apache 2.0) run on our own computer."""
import sys, os
from citykit import *
from PIL import Image
PIC = os.environ.get('PIC', '/home/user/img/out/'); OUT = f'{ROOT}/assets/city/'; FR = f'{ROOT}/tools/world2/fronts/'
# name: picture, crop in pixels, metres wide, metres high, panes across, floors, rows (0 = top of the crop, 1 = bottom) that may repeat, pane finder
F = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fronts.json')))
def panes(a, kind):
    """how much of each pixel is window glass: glass is bluer or darker than the wall round it"""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; l = a @ np.array([.3, .59, .11]); from scipy.ndimage import gaussian_filter as G, uniform_filter as U
    if kind == 'all': m = np.ones_like(l) * .92 - ss(.10, .22, np.abs(l - G(l, 3))) * .2
    elif kind == 'blue': m = np.maximum(ss(.02, .09, b - r), ss(.36, .22, l))
    elif kind == 'cool': m = ss(-.09, -.03, b - r) * ss(.75, .6, l)
    elif kind == 'dark': m = ss(.50, .34, l)
    else: m = ss(float(kind) + .08, float(kind) - .08, l)
    return np.clip(G(m, .7), 0, 1)
def tex():
    os.makedirs(FR, exist_ok=True)
    for n, f in F.items():
        if sys.argv[2:] and n not in sys.argv[2:]: continue
        p = PIC + f['pic'] + '.png'
        if not os.path.exists(p): print('missing', n); continue
        im = Image.open(p).convert('RGB'); x0, y0, x1, y1 = f['crop']; q = f.get('quad')
        W, H = f.get('px', [1024, 1024])
        im = im.transform((W, H), Image.QUAD, [*q[0], *q[1], *q[2], *q[3]], Image.BICUBIC) if q else im.crop((x0, y0, x1, y1)).resize((W, H), Image.LANCZOS)
        if f.get('rows'): # floors that grow down the picture are evened out
            r = np.interp(np.arange(H) + .5, np.linspace(0, H, len(f['rows'])), (np.array(f['rows'], float) - y0) / (y1 - y0) * H) - .5; from scipy.ndimage import map_coordinates as MC; b = np.asarray(im).astype(float)
            im = Image.fromarray(np.clip(np.stack([MC(b[..., c], np.meshgrid(r, np.arange(W), indexing='ij'), order=1, mode='nearest') for c in range(3)], -1), 0, 255).astype(np.uint8))
        a = np.asarray(im).astype(float) / 255; from scipy.ndimage import gaussian_filter as G
        # take out slow light falls across the picture, so it can repeat and be lit by the game
        if f.get('flat', 1): s = [H * .22, W * .3, 0]; lo = G(a, s, mode='nearest'); a = a * (lo.mean((0, 1)) / (lo + 1e-3)) ** f.get('flat', .6)
        a = np.clip((a - .5) * f.get('con', 1.0) + .5, 0, 1); m = panes(a, f.get('glass', 'blue')); a = np.clip(a * f.get('gain', 1.0), 0, 1)
        Image.fromarray((a * 255).astype(np.uint8)).save(FR + n + '_a.jpg', quality=93); Image.fromarray((np.stack([m, m, m], -1) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS).save(FR + n + '_m.jpg', quality=90)
        print(n, im.size, 'glass', round(float(m.mean()), 2))
TONE = {'white': .92, 'panel': .62, 'metal': .42, 'dark': .10, 'tan': .74, 'stone': .56, 'seat': .30}
class PK(Kit):
    def add(self, mat, P, N, T, tone=.5, **k):
        """walls, plant and steel share one material, so a building costs few draw calls: 0 black .. 1 white, +-0.08 from the piece's own tone"""
        if mat in TONE: tone = np.clip(TONE[mat] + (np.asarray(tone, float) - .5) * .16, 0, 1); mat = 'ph_trim'
        super().add(mat, P, N, T, tone=tone, **k)
    def screen(self, w, d, y, h, cx=0., cz=0., every=1.5, mat='metal'):
        """louvred screen round the roof plant"""
        for s in (-1, 1):
            for t in np.arange(.35, h, .55): self.bx(mat, cx, y + t, cz + s * d / 2, w / 2, .06, .05, 0, tone=.4); self.bx(mat, cx + s * w / 2, y + t, cz, .05, .06, d / 2, 0, tone=.4)
            for x in np.arange(-w / 2, w / 2 + .1, every * 3): self.bx(mat, cx + x, y + h / 2, cz + s * d / 2, .06, h / 2, .06, 0)
            for z in np.arange(-d / 2, d / 2 + .1, every * 3): self.bx(mat, cx + s * w / 2, y + h / 2, cz + z, .06, h / 2, .06, 0)
def aerial():
    """the pictures from the air, made to repeat: each edge fades into the opposite one"""
    for n, pic, gain, sat in [q for q in (('aerial_a', 't_scrub', 1.0, .95), ('aerial_b', 't_suburb', .82, .80)) if os.path.exists(PIC + q[1] + '.png')]:
        a = np.asarray(Image.open(PIC + pic + '.png').convert('RGB')).astype(np.float32) / 255; from scipy.ndimage import gaussian_filter as G; lo = G(a, [120, 120, 0], mode='wrap'); a = np.clip(a * (lo.mean((0, 1)) / (lo + 1e-3)) ** .7, 0, 1); k = int(a.shape[0] * .16); r = np.random.default_rng(3)
        if n == 'aerial_a':  # the drawn field has few trees: more of its own trees, turned and moved, close it to woodland
            b = a.copy()
            for q in range(26):
                c = np.rot90(b, r.integers(4)); c = np.roll(c[::-1] if r.random() < .5 else c, r.integers(0, 832, 2), (0, 1)); l = c @ np.array([.3, .59, .11]); m = G(ss(.36, .28, l) * (c[..., 1] > c[..., 0] - .02), .8)[..., None]; zone = ss(-.45, .25, np.sin(np.linspace(0, 2 * np.pi, 832) * 2 + 1.0)[:, None] + np.sin(np.linspace(0, 2 * np.pi, 832) + 2.0)[None])[..., None] if q > 9 else 1; a = a * (1 - m * zone) + c * m * zone * r.uniform(.8, 1.15)
            a = np.clip(a * [.86, .93, .80], 0, 1)
        for ax in (0, 1): a = np.moveaxis(a, ax, 0); w = ss(0, 1, np.linspace(0, 1, k))[:, None, None]; body = a[:-k].copy(); body[:k] = a[:k] * w + a[-k:] * (1 - w); a = np.moveaxis(body, 0, ax)
        l = (a @ np.array([.3, .59, .11]))[..., None]; a = np.clip((l + (a - l) * sat) * gain, 0, 1); Image.fromarray((a * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(OUT + n + '.jpg', quality=92); print(n, a.shape, a.mean((0, 1)).round(2))
PPL = lambda: json.load(open(OUT + 'crowd.json'))
MH = {'c_row1': 1.03, 'c_row2': 1.03, 'c_stan': 1.80}
def crowd():
    """cuts single people out of the painted rows and lays them on one sheet with see-through edges: assets/city/crowd.png + crowd.json (box in the sheet, metres wide and high, sitting or standing)"""
    from scipy.ndimage import gaussian_filter as G, label, binary_erosion
    S = np.zeros((1024, 2048, 4), np.float32); x0, y0 = 4, 4; L = []; cut = []; H = 200; r = np.random.default_rng(5)
    for f in ('c_row1', 'c_row2', 'c_stand1', 'c_stand2'):
        p = PIC + f + '.png'
        if not os.path.exists(p): continue
        a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255; g = a[..., 1] - np.maximum(a[..., 0], a[..., 2]); al = 1 - ss(.10, .30, g); a[..., 1] = np.minimum(a[..., 1], np.maximum(a[..., 0], a[..., 2]) + .03)  # no green rims
        lb, n = label(al > .5); rows = np.where((al > .5).mean(1) > .03)[0]; t, b = rows[0], rows[-1] + 1; h = b - t; col = G((al[t:t + int(h * .74)] > .5).sum(0).astype(float), 2); on = col > h * .10; e = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(int), [0]]))).reshape(-1, 2)
        for u, v in e:
            k = max(1, round((v - u) / (h * .56)))  # people who touch are parted at the thinnest place
            for j in range(k):
                q0, q1 = int(u + (v - u) * j / k) - 5 * (j == 0), int(u + (v - u) * (j + 1) / k) + 5 * (j == k - 1); q0, q1 = max(q0, 0), min(q1, a.shape[1])
                if q1 - q0 < h * (.3 if f[:5] == 'c_row' else .14): continue
                m = al[t:b, q0:q1].copy(); top = np.where((m > .5).any(1))[0][0]; c = np.dstack([a[t:b, q0:q1], m])[top:]; hh = int(c.shape[0] * H / h); W = max(20, int(c.shape[1] * H / h)); cut.append((f, np.asarray(Image.fromarray((c * 255).clip(0, 255).astype(np.uint8), 'RGBA').resize((W, hh), Image.LANCZOS)).astype(np.float32) / 255))
    dye = np.array([[.80, .07, .06], [.06, .12, .38], [.93, .40, .05], [.05, .33, .20], [.95, .78, .12], [.18, .50, .80], [.10, .10, .11], [.55, .08, .25], [.98, .98, .98], [.98, .98, .98]])
    want = 90; base = len(cut)
    for q in range(want):
        f, c = cut[q % base]; c = c.copy(); hh, W = c.shape[:2]
        if q >= base:  # the same person in other clothes
            R, Gn, Bl = c[..., 0], c[..., 1], c[..., 2]; skin = ss(.07, .14, R - Bl) * (R > Gn) * (Bl > .12 * R); y = np.linspace(0, 1, hh)[:, None]; lum = c[..., :3] @ np.array([.3, .59, .11]); d1, d2 = dye[r.integers(len(dye))], dye[r.integers(len(dye))]; st = f[:5] != 'c_row'; body = (ss(.14, .17, y) * (1 - ss(.50, .53, y)) if st else ss(.20, .26, y) * (1 - ss(.66, .72, y))) * (1 - skin); cap = (1 - ss(*((.06, .075) if st else (.10, .14)), y)) * (1 - skin)
            sh = np.clip(lum / max(np.percentile(lum[(body > .5) & (c[..., 3] > .9)], 80), .25), 0, 1.15)[..., None]
            for mk, d in ((body, d1), (cap, d2)): c[..., :3] = c[..., :3] * (1 - mk[..., None]) + mk[..., None] * d * (.12 + .88 * sh)
            c = c[:, ::-1] if r.random() < .5 else c
        if x0 + W + 6 > 2048: x0 = 4; y0 += H + 5
        if y0 + H > 1024: break
        S[y0 + H - hh:y0 + H, x0:x0 + W] = c; L.append(dict(box=[x0 / 2048, (y0 + H - hh) / 1024, (x0 + W) / 2048, (y0 + H) / 1024], m=[W / H * MH[f[:6]], hh / H * MH[f[:6]]], stand=f.startswith('c_stand'))); x0 += W + 8
    # colours run out under the edge, so small copies of the picture get no dark rims
    A = S[..., 3:]; C = S[..., :3].copy(); w = A.copy(); acc = C * A
    for sg in (2, 6, 18, 60): bl = np.stack([G(acc[..., i], sg) for i in range(3)], -1); bw = G(w[..., 0], sg)[..., None]; C = np.where(A > .6, C, np.where(bw > .02, bl / (bw + 1e-4), C)) if sg == 2 else np.where((A > .02) | (G(A[..., 0], sg / 3)[..., None] > .02), C, bl / (bw + 1e-4))
    Image.fromarray((np.dstack([C, S[..., 3]]) * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(OUT + 'crowd.png'); json.dump(L, open(OUT + 'crowd.json', 'w')); print('people', len(L))
def gstand(K, L=30.0, rows=17, roof=True, full=.86, seed=1):
    """race-weekend grandstand bay: alloy steps on a steel frame, a crowd of photographed people, a light roof on raking struts. Faces -z, front edge at z = 0"""
    r = np.random.default_rng(seed); tr, rs, y0 = .80, .40, 1.9; D = rows * tr; top = y0 + rows * rs; pp = [q for q in PPL() if not q.get('stand')]
    K.bx('white', 0, 1.0, .1, L / 2, 1.0, .07, tone=.5); K.bx('metal', 0, 2.95, .1, L / 2, .03, .03); K.bx('metal', 0, 2.5, .1, L / 2, .02, .02)
    for x in np.arange(-L / 2 + .05, L / 2 + .1, 2.0): K.bx('metal', x, 2.45, .1, .025, .55, .025, 0)
    for i in range(rows):
        z, y = .5 + i * tr, y0 + i * rs; K.bx('stone', 0, y - .04, z + tr / 2, L / 2, .05, tr / 2, 0, tone=.55); K.bx('dark', 0, y - rs / 2 - .05, z + .02, L / 2, rs / 2, .02, 0, tone=.9); K.bx('white', 0, y + .40, z + tr * .62, L / 2 - .1, .025, .17, 0, tone=.2)
    for x in np.linspace(-L / 2 + .3, L / 2 - .3, 6):  # frame under and behind the steps
        K.beam('metal', (x, 0, .6), (x, top, D + .3), .12, .16); K.beam('metal', (x, 0, D + .4), (x, top + 1.1, D + .4), .14, .14); K.beam('metal', (x, 0, D * .5), (x, y0 + rows * .5 * rs, D * .5), .12, .12); K.beam('metal', (x, 0, D + .4), (x, top * .55, D * .5), .08, .08)
    for y in (1.6, 3.4, 5.2, 7.0): K.bx('metal', 0, y, D + .4, L / 2, .05, .05, 0) if y < top else None
    K.bx('panel', 0, top + .55, D + .42, L / 2, .5, .03, 0, tone=.6)
    # stairs left free every 10 m
    for i in range(rows):
        z, y = .5 + i * tr + tr * .62, y0 + i * rs + .42; x = -L / 2 + .4 + r.random() * .2
        while x < L / 2 - .4:
            gap = min(abs(x - g) for g in (-L / 3, 0.0, L / 3)); f = pp[r.integers(len(pp))]; w, h = np.array(f['m']) * r.uniform(.95, 1.07); yb = y - .15
            if gap > .75 and r.random() < full:
                u0, v0, u1, v1 = f['box']; m = r.random() < .5; u0, u1 = (u1, u0) if m else (u0, u1); zz = z - .16; q = r.random()
                K.g.setdefault('ph_crowd', []); Solid.add(K, 'ph_crowd', [[x - w / 2, yb, zz], [x + w / 2, yb, zz], [x + w / 2, yb + h, zz], [x - w / 2, yb + h, zz]], np.repeat([[0, .35, -.94]], 4, 0), [[0, 2, 1], [0, 3, 2]], tone=np.array([0, 1, 1, 0]), soot=w / 1.5, grow=q, uv=np.array([[u1, v1], [u0, v1], [u0, v0], [u1, v0]]))
            x += .52 * r.uniform(.94, 1.12)
    if roof:
        H = top + 4.6
        for x in np.linspace(-L / 2 + 1.2, L / 2 - 1.2, 4):
            K.beam('white', (x, top, D + .4), (x, H + .4, D + .9), .24, .30); K.beam('white', (x, H + .1, D + 1.8), (x, H + 1.5, -1.2), .16, .42); K.beam('white', (x, top + 1.4, D + .5), (x, H + .75, D * .55), .13, .13); K.beam('metal', (x, H + 2.9, D + 1.1), (x, H + 1.35, 1.5), .06, .06); K.beam('white', (x, H, D + .9), (x, H + 3.0, D + 1.1), .16, .16)
        K.beam('white', (0, H + .42, D + 2.2), (0, H + 1.86, -1.8), L, .10, bev=.02); K.beam('panel', (0, H + .32, D + 2.2), (0, H + 1.76, -1.8), L - .1, .03, bev=.0)
        for t in np.linspace(.04, .96, 7): K.bx('metal', 0, mix(H + .24, H + 1.68, t), mix(D + 2.2, -1.8, t), L / 2, .07, .04, 0)
def fans(K, L=20.0, n=46, deep=3.2, seed=5):
    """people standing in a loose crowd along a fence; they face -z"""
    r = np.random.default_rng(seed); pp = [q for q in PPL() if q.get('stand')]
    for i in range(n):
        x, z = r.uniform(-L / 2, L / 2), deep * r.random() ** 1.6; f = pp[r.integers(len(pp))]; w, h = np.array(f['m']) * r.uniform(.90, 1.05); u0, v0, u1, v1 = f['box']; u0, u1 = (u1, u0) if r.random() < .5 else (u0, u1)
        Solid.add(K, 'ph_crowd', [[x - w / 2, 0, z], [x + w / 2, 0, z], [x + w / 2, h, z], [x - w / 2, h, z]], np.repeat([[0, .35, -.94]], 4, 0), [[0, 2, 1], [0, 3, 2]], tone=np.array([0, 1, 1, 0]), soot=w / 1.5, grow=r.random() * .85, uv=np.array([[u1, v1], [u0, v1], [u0, v0], [u1, v0]]))
def kit():
    dims = {}; A = Solid(); A.cap = {}
    if os.path.exists(OUT + 'crowd.json'):
        for n, kw in (('gstand0', dict(seed=1)), ('gstand1', dict(seed=2)), ('gstand2', dict(seed=3, roof=False, rows=13, full=.8))):
            K = PK(); gstand(K, **kw); c = K.g.pop('ph_crowd'); K.occlude(16, 7.0); K.g['ph_crowd'] = c; dims[n] = dict(dim=[30, 14, 17], pool='', tris=K.n); print(n, K.n, flush=True)
            for mat, L in K.g.items(): A.g[f'{n}__{mat}'] = L
    if any(q.get('stand') for q in PPL()):
        for j in range(3): K = PK(); fans(K, seed=5 + j); dims[f'fans{j}'] = dict(dim=[20, 2, 3], pool='', tris=K.n); A.g[f'fans{j}__ph_crowd'] = K.g['ph_crowd']
    from boats import boats; boats(A, dims); A.cap.update({'motoryacht__ph_boat': 8500, 'midyacht__ph_boat': 5000, 'sportboat__ph_boat': 3200})
    from parked import cars; cars(A, dims); A.cap.update({f'{n}__ph_parked': 1500 for n in ('hatch', 'suv', 'saloon', 'van')})
    A.write(os.environ.get('W2OUT', '/home/user/w2') + '/city_kit2')
    ix = os.environ.get('W2OUT', '/home/user/w2') + '/city_kit2.json'; L = json.load(open(ix))
    for e in L: q = e['name'].rsplit('__', 1)[0]; e.update(target=A.cap[q]) if q in A.cap else None; e.update(nolod=True) if q.split('__')[0] in ('lorry', 'tent') or q.endswith('ph_crowd') else None
    json.dump(L, open(ix, 'w'))
    json.dump(dict(blocks=dims), open(f'{ROOT}/data/world/city_kit2.json', 'w'))
if __name__ == '__main__': {'tex': tex, 'crowd': crowd, 'kit': kit, 'aerial': aerial}[sys.argv[1]]()
