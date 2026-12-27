"""Paints the foliage card textures (RGBA) used by the generated trees and plants. Pure procedural, no external art."""
import math, random, sys
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
S = 2  # supersample


def jitter(c, r, a=255):
    return tuple(max(0, min(255, int(v + random.uniform(-r, r)))) for v in c) + (a,)


def save(img, name, size):
    # fill transparent pixels with the mean foliage colour (no dark or odd fringes in mipmaps), then downsample
    a = img.split()[3]
    px = [p for p, al in zip(img.convert('RGB').getdata(), a.getdata()) if al > 200]
    mean = tuple(int(sum(c[i] for c in px) / max(1, len(px))) for i in range(3))
    bg = Image.new('RGB', img.size, mean)
    base = Image.composite(img.convert('RGB'), bg, a.point(lambda v: 255 if v > 0 else 0))
    base = base.resize(size, Image.BOX)
    a = a.resize(size, Image.BOX)
    base.putalpha(a)
    base.save(f'{OUT}/{name}.png')


def conifer_branch(name, needle=(38, 62, 30), twig=(70, 50, 34), dens=1.0, seed=1):
    random.seed(seed)
    W, H = 512 * S, 256 * S
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # main twig runs left (trunk) to right (tip), side twiglets
    def stem(x0, y0, x1, y1, w):
        d.line([(x0, y0), (x1, y1)], fill=twig + (255,), width=w)
    twigs = [(0, H / 2, W * 0.97, H / 2 + random.uniform(-8, 8) * S, 1.0)]
    for k in range(int(9 * dens)):
        t = 0.12 + k * 0.095
        x0 = W * t; y0 = H / 2
        for sgn in (1, -1):
            L = (W * 0.36) * (1 - t * 0.7) * random.uniform(0.8, 1.1)
            a = math.radians(random.uniform(28, 42)) * sgn
            twigs.append((x0, y0, x0 + L * math.cos(a), y0 + L * math.sin(a), 0.6))
    for (x0, y0, x1, y1, w) in twigs:
        stem(x0, y0, x1, y1, max(1, int(5 * S * w)))
        n = int(math.hypot(x1 - x0, y1 - y0) / (3.2 * S))
        for i in range(n):
            t = i / max(1, n - 1)
            px = x0 + (x1 - x0) * t; py = y0 + (y1 - y0) * t
            ang = math.atan2(y1 - y0, x1 - x0)
            ln = (26 + random.uniform(-6, 6)) * S * (1 - 0.45 * t) * w ** 0.3
            for sgn in (1, -1):
                aa = ang + sgn * math.radians(random.uniform(40, 70))
                c = jitter(needle, 14)
                if random.random() < 0.25:
                    c = jitter(tuple(min(255, v + 22) for v in needle), 10)
                d.line([(px, py), (px + ln * math.cos(aa), py + ln * math.sin(aa))], fill=c, width=max(1, int(2.2 * S)))
    save(im, name, (512, 256))


def palm_frond(name):
    random.seed(4)
    W, H = 1024 * S, 256 * S
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.line([(0, H / 2), (W, H / 2)], fill=(120, 110, 60, 255), width=6 * S)
    for i in range(70):
        t = 0.06 + i / 70 * 0.92
        x = W * t
        L = H * 0.47 * math.sin(math.pi * min(1, t * 1.1)) ** 0.5
        for sgn in (1, -1):
            a = math.radians(random.uniform(55, 70))
            pts = [(x, H / 2), (x + L * 0.55 * math.cos(a), H / 2 + sgn * L * math.sin(a)), (x + 9 * S, H / 2)]
            d.polygon(pts, fill=jitter((70, 108, 38), 16))
    save(im, name, (1024, 256))


def fern_frond(name):
    random.seed(5)
    W, H = 512 * S, 256 * S
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.line([(0, H / 2), (W * 0.98, H / 2)], fill=(60, 80, 30, 255), width=4 * S)
    for i in range(34):
        t = 0.08 + i / 34 * 0.9
        x = W * t
        L = H * 0.45 * (1 - t) ** 0.6
        for sgn in (1, -1):
            for j in range(7):
                u = j / 7
                px = x + L * 0.25 * u; py = H / 2 + sgn * L * u
                r = (1 - u) * 7 * S + 2 * S
                d.ellipse([px - r, py - r * 0.7, px + r, py + r * 0.7], fill=jitter((52, 98, 32), 14))
    save(im, name, (512, 256))


def leaf_cluster(name, col, n=900, size=(512, 512), leaf=(9, 5), seed=6, twig=(80, 64, 44)):
    random.seed(seed)
    W, H = size[0] * S, size[1] * S
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # a few twigs from the bottom centre
    for k in range(9):
        a = math.radians(random.uniform(-160, -20))
        d.line([(W / 2, H * 0.98), (W / 2 + math.cos(a) * W * 0.42, H * 0.98 + math.sin(a) * H * 0.75)], fill=twig + (255,), width=3 * S)
    for i in range(n):
        # leaves fill a rough dome
        a = random.uniform(math.pi, 2 * math.pi); r = random.random() ** 0.6
        px = W / 2 + math.cos(a) * r * W * 0.47; py = H * 0.98 + math.sin(a) * r * H * 0.92
        lw, lh = leaf[0] * S * random.uniform(0.7, 1.3), leaf[1] * S * random.uniform(0.7, 1.3)
        ang = random.uniform(0, math.pi)
        pts = [(px + math.cos(ang + q) * (lw if q % math.pi == 0 else lh), py + math.sin(ang + q) * (lw if q % math.pi == 0 else lh)) for q in (0, math.pi / 2, math.pi, 3 * math.pi / 2)]
        shade = random.uniform(0.75, 1.15)
        d.polygon(pts, fill=jitter(tuple(min(255, v * shade) for v in col), 12))
    save(im, name, size)


conifer_branch('pine_branch', needle=(34, 58, 30), dens=1.0, seed=1)
conifer_branch('redwood_branch', needle=(40, 66, 34), twig=(90, 54, 36), dens=1.2, seed=2)
conifer_branch('stonepine_branch', needle=(58, 84, 38), dens=0.9, seed=3)
palm_frond('palm_frond')
fern_frond('fern_frond')
leaf_cluster('cypress_foliage', (34, 56, 28), n=2600, leaf=(7, 4), seed=7)
leaf_cluster('bush_dry', (112, 122, 84), n=3200, leaf=(9, 5), seed=8, twig=(96, 80, 60))  # dense sage-green desert scrub (concept art)
print('cards ok')
