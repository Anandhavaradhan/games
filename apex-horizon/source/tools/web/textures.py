"""Packs the game's pictures for the browser: one small file that turns into the graphics card's own format on any device.

Every picture is squeezed with Khronos' toktx (ETC1S, KTX2) and put into Godot's .ctex wrapper, so the engine reads it like
any imported picture. About a quarter of the size of the tablet game's files. Results are kept in a cache folder.
"""
import io, os, re, struct, subprocess, sys, hashlib, threading
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
TOKTX = os.environ.get('TOKTX', 'toktx')
RG, RGB, RGBA = 0, 1, 2  # Godot's numbers for what a picture holds (image_compress_basisu.h)
SHARP = ('asphalt_a', 'asphalt_n', 'road_marks', 'kerb_a', 'kerb_n')  # always close to the camera


def settings(imp):
    t = open(imp, encoding='utf8').read()
    return dict(re.findall(r'^([\w/]+)=(.*)$', t.split('[params]')[1], re.M))


def kind(src, par):
    if par.get('compress/normal_map') == '1': return RG
    im = Image.open(src)
    if im.mode in ('RGBA', 'LA', 'PA'):
        lo, hi = im.getchannel('A').getextrema()
        if lo < 255: return RGBA
    return RGB


def ktx(src, k, out, quality, size=0):
    """src -> out (.ktx2)"""
    im = Image.open(src); im = im.convert('RGBA' if k == RGBA else 'RGB')
    if size and max(im.size) > size:
        f = size / max(im.size); im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    tmp = out + '.png'; im.save(tmp, compress_level=1)
    a = [TOKTX, '--t2', '--genmipmap', '--filter', 'box', '--assign_primaries', 'none', '--encode', 'etc1s', '--clevel', '1', '--qlevel', str(quality), '--threads', '1']
    a += ['--assign_oetf', 'linear'] + (['--normal_mode', '--normalize'] if k == RG else [])
    subprocess.run(a + [out, tmp], check=True, stderr=subprocess.PIPE); os.remove(tmp)
    return im.size


def ctex(k, size, ktx2):
    w, h = size; mips = max(w, h).bit_length() - 1
    fmt = {RGB: 4, RGBA: 5, RG: 3}[k]  # Image.FORMAT_RGB8, RGBA8, RG8
    data = struct.pack('<I', k | 0x80000000) + ktx2
    return (b'GST2' + struct.pack('<IIIIiIII', 1, w, h, 1 << 23, -1, 0, 0, 0) + struct.pack('<IHHII', 3, w, h, mips, fmt) + struct.pack('<I', len(data)) + data)


def make(src, imp, cache, quality=110, size=0):
    """path of the finished .ctex in the cache"""
    par = settings(imp); k = kind(src, par)
    if os.path.splitext(os.path.basename(src))[0] in SHARP: quality = 230
    h = hashlib.md5(open(src, 'rb').read() + repr((k, quality, size, 1)).encode()).hexdigest()
    out = os.path.join(cache, h + '.ctex')
    if not os.path.exists(out):
        t = os.path.join(cache, '%s.%d.ktx2' % (h, threading.get_ident())); s = ktx(src, k, t, quality, size)
        open(t + 'x', 'wb').write(ctex(k, s, open(t, 'rb').read())); os.remove(t); os.replace(t + 'x', out)
    return out


def make_layers(src, imp, cache, quality=150):
    """a sheet cut into the layers of one picture -> .ctexarray in the cache"""
    par = settings(imp); nx, ny = int(par['slices/horizontal']), int(par['slices/vertical'])
    h = hashlib.md5(open(src, 'rb').read() + repr((nx, ny, quality, 1)).encode()).hexdigest(); out = os.path.join(cache, h + '.ctexarray')
    if not os.path.exists(out):
        im = Image.open(src); w, hh = im.width // nx, im.height // ny; k = RGBA if im.mode == 'RGBA' else RGB
        def one(i):
            t = os.path.join(cache, '%s.%d' % (h, i)); im.crop((i % nx * w, i // nx * hh, i % nx * w + w, i // nx * hh + hh)).save(t + '.src.png', compress_level=1)
            s = ktx(t + '.src.png', k, t + '.ktx2', quality); d = ctex(k, s, open(t + '.ktx2', 'rb').read())[36:]; os.remove(t + '.ktx2'); os.remove(t + '.src.png'); return d
        im.load(); parts = [one(i) for i in range(nx * ny)]
        open(out + '.tmp', 'wb').write(b'GSTL' + struct.pack('<IIIIiIII', 1, nx * ny, 0, 0, 0, 0, 0, 0) + b''.join(parts)); os.replace(out + '.tmp', out)
    return out


def land_extra(root, biome, cache):
    """what the land's shader looks up in one array instead of three pictures: the colours of the rock beds, and in the city two
    pictures of the hills from the air before them (a browser allows 16 pictures at a time, and the engine needs some itself)"""
    bed = Image.open(os.path.join(root, 'assets/world/strata_%s.png' % biome)).convert('RGBA'); air = [os.path.join(root, 'assets/city/aerial_%s.jpg' % c) for c in 'ab'] if biome == 'city' else []
    if not air: # small: kept exactly, with its smaller copies
        w, h = bed.size; mips = max(w, h).bit_length() - 1; d = struct.pack('<IHHII', 1, w, h, mips, 5)
        for i in range(mips + 1):
            b = io.BytesIO(); bed.resize((max(1, w >> i), max(1, h >> i)), Image.BOX).save(b, 'PNG'); d += struct.pack('<I', b.tell() + 4) + b'PNG ' + b.getvalue() # Godot wants the four letters in front
        return b'GSTL' + struct.pack('<IIIIiIII', 1, 1, 0, 0, 0, 0, 0, 0) + d
    out = os.path.join(cache, 'land_%s_1.ctexarray' % biome)
    if not os.path.exists(out):
        L = []
        for i, im in enumerate([Image.open(f).convert('RGBA') for f in air] + [bed.resize((1024, 1024), Image.NEAREST)]):
            t = os.path.join(cache, 'land%d' % i); im.save(t + '.png'); s = ktx(t + '.png', RGBA, t + '.ktx2', 255 if i == 2 else 160); L.append(ctex(RGBA, s, open(t + '.ktx2', 'rb').read())[36:]); os.remove(t + '.png'); os.remove(t + '.ktx2')
        open(out, 'wb').write(b'GSTL' + struct.pack('<IIIIiIII', 1, 3, 0, 0, 0, 0, 0, 0) + b''.join(L))
    return open(out, 'rb').read()


if __name__ == '__main__':
    # textures.py ROOT CACHE < list of pictures
    root, cache = sys.argv[1:3]; L = [l.strip() for l in sys.stdin if l.strip()]
    os.makedirs(cache, exist_ok=True)
    with ThreadPoolExecutor(int(os.environ.get('JOBS', os.cpu_count()))) as ex:
        for l, o in zip(L, ex.map(lambda f: make(os.path.join(root, f), os.path.join(root, f + '.import'), cache), L)):
            print('%.2f MB %s' % (os.path.getsize(o) / 1e6, l), flush=True)
