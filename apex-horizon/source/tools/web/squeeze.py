"""Rearranges the numbers inside the game's files so that ordinary gzip makes them much smaller; page/unpack.js puts them back.

squeeze(name, data) -> (data, steps, extra): `steps` says what page/unpack.js has to undo:
  [offset, count, "2222"]  records of numbers, one digit per number: how many bytes it has. Each number was replaced by the
                           difference to the one in the record before, and the bytes were sorted by place. An f stands for
                           a number with a point that was rounded to 16384ths.
  [offset, count, "i2", m] corners of triangles: how long ago each point was last a new one (0 = new). `extra` has the m new
                           points, each as the difference to the new one before
  [offset, length, "same", from]  the same bytes as an earlier place in the pack
  [offset, count, "flora"] plants and stones: 16 numbers each (a 3x4 matrix and four settings) in 64ths
  [offset, width, "sky", height]  pictures of the sky, four bytes a dot, with a fifth in `extra`
"""
import json, hashlib, re, struct, zlib
import numpy as np
import zstandard


def unpack(b):
    """a compressed Godot resource -> the plain one"""
    if b[:4] != b'RSCC': return b
    mode, bs, total = struct.unpack('<III', b[4:16]); n = total // bs + 1
    sz = struct.unpack('<%dI' % n, b[16:16 + 4 * n]); o = 16 + 4 * n; out = []; d = zstandard.ZstdDecompressor()
    assert mode == 2
    for i, s in enumerate(sz):
        want = bs if i < n - 1 else total % bs
        if want: out.append(d.decompress(b[o:o + s], max_output_size=want))
        o += s
    return plain(b''.join(out))


def plain(s):
    """what a compressed resource holds -> a plain resource file: four letters longer, so its table of places moves by four"""
    b = bytearray(s); u = lambda p: struct.unpack('<I', b[p:p + 4])[0]; skip = lambda p: p + 4 + u(p)
    p = skip(20) + 8; flags = u(p); p += 4 + 8
    if flags & 8: p = skip(p)
    p += 44; n = u(p); p += 4
    for _ in range(n): p = skip(p)
    n = u(p); p += 4
    for _ in range(n): p = skip(skip(p)) + (8 if flags & 2 else 0)
    n = u(p); p += 4; assert 0 < n < 100000
    for _ in range(n): p = skip(p); b[p:p + 8] = struct.pack('<Q', struct.unpack('<Q', b[p:p + 8])[0] + 4); p += 8
    return b'RSRC' + bytes(b)


# ---- records
def split(buf, count, widths):
    st = sum(4 if w == 'f' else w for w in widths); a = np.frombuffer(buf, np.uint8).reshape(count, st); out = []; o = 0
    for w in widths:
        if w == 'f':
            w = 4; a = a.copy(); a[:, o:o + 4] = np.round(np.frombuffer(a[:, o:o + 4].tobytes(), np.float32).astype(np.float64) * 16384).astype(np.int32).view(np.uint8).reshape(count, 4)
        c = a[:, o:o + w].astype(np.int64); o += w
        v = sum(c[:, i] << (8 * i) for i in range(w)); bits = 8 * w
        d = np.diff(v, prepend=0) & ((1 << bits) - 1); d = np.where(d >> (bits - 1), d - (1 << bits), d)
        z = ((d << 1) ^ (d >> 63)) & ((1 << bits) - 1)
        for i in reversed(range(w)): out.append(((z >> (8 * i)) & 255).astype(np.uint8).tobytes())
    return b''.join(out)


def key(name):
    n = name.encode() + b'\0'; return struct.pack('<II', 5, len(n)) + n


KEYS = {k: key(k) for k in ('format', 'vertex_count', 'vertex_data', 'attribute_data', 'skin_data', 'index_data', 'index_count', 'lods')}


def surfaces(raw):
    ev = []
    for k, b in KEYS.items():
        i = raw.find(b)
        while i >= 0: ev.append((i, k, i + len(b))); i = raw.find(b, i + 4)
    ev.sort(); cur = {}
    for i, k, j in ev:
        if k in cur: yield cur; cur = {}
        ty, = struct.unpack('<I', raw[j:j + 4])
        if k == 'lods':
            if ty != 30: continue
            n, = struct.unpack('<I', raw[j + 4:j + 8]); p = j + 8; L = []
            for _ in range(n & 0x7fffffff):
                t, = struct.unpack('<I', raw[p:p + 4])
                if t == 31: l, = struct.unpack('<I', raw[p + 4:p + 8]); L.append((p + 8, l)); p += 8 + l + (-l) % 4
                elif t in (4,): p += 8
                elif t == 41: p += 12
                else: L = []; break
            cur[k] = L
        elif k.endswith('_data'):
            if ty == 31: cur[k] = (j + 8, struct.unpack('<I', raw[j + 4:j + 8])[0])
        elif ty == 3: cur[k] = struct.unpack('<i', raw[j + 4:j + 8])[0]
        elif ty == 40: cur[k] = struct.unpack('<q', raw[j + 4:j + 12])[0]
    if cur: yield cur


def coarse(a, bits):
    """16-bit numbers with fewer steps, both ends kept"""
    t = np.minimum((a.astype(np.uint32) + (1 << (15 - bits))) >> (16 - bits), (1 << bits) - 1)
    return ((t << (16 - bits)) | (t >> (2 * bits - 16) if 2 * bits >= 16 else t << (16 - 2 * bits))).astype(np.uint16)


def corners(I):
    """-> (how long ago, the new points)"""
    u, first, inv = np.unique(I, return_index=True, return_inverse=True); o = np.argsort(first); rank = np.empty(len(u), np.int64); rank[o] = np.arange(len(u)); J = rank[inv]
    d = np.diff(u[o], prepend=0); return np.maximum.accumulate(np.concatenate([[-1], J[:-1]])) + 1 - J, (d << 1) ^ (d >> 63)


def places(v, w):
    return b''.join(((v >> (8 * i)) & 255).astype(np.uint8).tobytes() for i in reversed(range(w)))


def mesh_file(raw, steps, land=False, seen=None, at=0):
    """seen: what earlier files of this pack hold, digest -> place; at: where this file starts in the pack"""
    out = bytearray(raw); extra = []; seen = {} if seen is None else seen
    def put(o, b, n, w): out[o:o + len(b)] = split(bytes(b), n, w); steps.append([o, n, ''.join(map(str, w))])
    def again(o, l):
        h = hashlib.md5(raw[o:o + l]).digest() + (b'l' if land else b'')
        if h in seen and l > 64: out[o:o + l] = bytes(l); steps.append([o, l, 'same', seen[h] - at]); return True
        seen[h] = o + at; return False
    for s in surfaces(raw):
        n = s.get('vertex_count', 0)
        if not n or 'vertex_data' not in s: continue
        o, l = s['vertex_data']
        if again(o, l): pass
        elif l == 12 * n: # packed: place and a turn (its top bit is the tangent's side), then the axis: turn and axis together give the normal and the tangent
            p = np.frombuffer(raw, np.uint16, 4 * n, o).reshape(n, 4).copy(); v = p[:, 3]; t = np.minimum(((v & 0x7fff) + 8) >> 4, 2047); p[:, 3] = (v & 0x8000) | (t << 4) | (t >> 7); put(o, p.tobytes(), n, [2] * 4)
            put(o + 8 * n, coarse(np.frombuffer(raw, np.uint16, 2 * n, o + 8 * n), 11).tobytes(), n, [2] * 2)
        elif l >= 12 * n and (l - 12 * n) % (4 * n) == 0:
            big = np.abs(np.frombuffer(raw, np.float32, 3 * n, o)).max() > 1000
            put(o, raw[o:o + 12 * n], n, [4] * 3 if big else ['f'] * 3); c = (l - 12 * n) // (2 * n)
            if c: put(o + 12 * n, coarse(np.frombuffer(raw, np.uint16, c * n, o + 12 * n), 12).tobytes(), n, [2] * c)
        if 'attribute_data' in s and not again(*s['attribute_data']):
            o, l = s['attribute_data']; st = l // n
            if l % n == 0 and st % 4 == 0 and st: # a colour first where the format says so, then texture places
                col = [1] * 4 if s.get('format', 0) & 8 else []; rest = st - len(col)
                wide = not (s.get('format', 0) & (1 << 29)); d = raw[o:o + l] # plain numbers of four bytes
                if land and st == 8 and not wide: # height in the beds and thinness of the beds need few steps
                    a = np.frombuffer(d, np.uint8).reshape(n, 8).copy(); u = np.frombuffer(a[:, 4:].tobytes(), np.uint16).reshape(n, 2); a[:, 4:] = np.stack([coarse(u[:, 0], 12), coarse(u[:, 1], 8)], 1).copy().view(np.uint8); d = a.tobytes()
                put(o, d, n, col + ([4] * (rest // 4) if wide else [2] * (rest // 2)))
        if 'index_data' in s and s.get('index_count'):
            o, l = s['index_data']; w = l // s['index_count']
            for o, l in [(o, l)] + s.get('lods', []):
                if not l or again(o, l): continue
                c, m = l // w, 0; I = np.frombuffer(raw[o:o + c * w], '<u%d' % w).astype(np.int64); a, m = corners(I)
                out[o:o + c * w] = places(a, w); extra.append(places(m, 4)); steps.append([o, c, 'i%d' % w, len(m)])
    return bytes(out), b''.join(extra)


# ---- plants and stones
def flora(a):
    """a: float32 (n, 16): a 3x4 matrix (turn and size in 256ths, place in 64ths) and four settings in 64ths -> bytes"""
    f = np.full(16, 64); f[[0, 1, 2, 4, 5, 6, 8, 9, 10]] = 256
    q = np.round(a * f).astype(np.int64); assert np.abs(q).max() < 32768 and np.abs(q / f - a).max() < 1e-6
    q[:, 15] -= np.floor(q[:, 5] / 4).astype(np.int64)
    q[:, 5] -= np.floor(np.sqrt(q[:, 0] ** 2 + q[:, 2] ** 2)).astype(np.int64)
    q[:, 10] -= q[:, 0]; q[:, 8] += q[:, 2]
    for c in (3, 7, 11): q[:, c] = ((np.diff(q[:, c], prepend=0) + 32768) & 65535) - 32768
    assert np.abs(q).max() <= 32768
    z = ((q << 1) ^ (q >> 63)).astype(np.uint16).T
    b = (z >> 8).astype(np.uint8).tobytes() + (z & 255).astype(np.uint8).tobytes()
    return b + b'\0' * (len(a) * 64 - len(b))


def road(track):
    """the middle of the road, as the game places it: float32 (n, 3)"""
    d = json.loads(track); return np.stack([np.array(d['x']), np.array(d['y']), -np.array(d['z'])], 1).astype(np.float32)


def flora_file(index, data, road):
    """the list of patches and their numbers -> the same as plain numbers, without what scripts/flora.gd leaves out: grass tufts, pebbles,
    and small plants too far from the road to be seen from it. Every row ends with a mark:
    0 the real shapes of one patch   1 further than 420 m from the road (float32 (n, 3)): only pictures, the patches of 360 m joined
    2 the same plants as pictures, the patches of 240 m joined; the last setting says where the middle of a plant's own patch is
      (steps of 6 m, 45 each way, x + 45 z), because shaders/imp2.gdshader shows the picture only while the patch hides its shapes"""
    idx, all_, o, far, near = [], [], 0, {}, {}
    def add(e, c, a, mark):
        nonlocal o
        idx.append(e[:2] + [len(a), o, len(a) * 64] + [float(v) for v in c] + [mark]); all_.append(a); o += len(a) * 64
    def row(e): # by x, but the first one stays: it says how big the stones of a patch are
        a = np.frombuffer(zlib.decompress(data[int(e[3]):int(e[3]) + int(e[4])]), np.float32).reshape(-1, 16); assert len(a) == int(e[2])
        return np.concatenate([a[:1], a[1:][np.argsort(a[1:, 3], kind='stable')]])
    for e in index:
        n = e[1]; h = n.split('_')[0]; stone = n.startswith(('boulder', 'slab', 'snow'))
        if n.startswith('tuft') or n.startswith('stone') and not n.startswith('stonepine'): continue
        away = np.sqrt(((road[::24] - np.array(e[5:8])) ** 2).sum(1)).min() > 420
        if away and not stone:
            if h in ('fern', 'lucida', 'shrub2', 'rooibos', 'didelta', 'log', 'stump', 'roots', 'sticks'): continue
            far.setdefault((n, int(e[5] // 360), int(e[7] // 360)), []).append(e); continue
        a = row(e)
        if stone and abs(a[0, 15]) < 0.3: continue
        add(e, e[5:8], a, int(away))
        if not stone and h not in ('log', 'stump', 'roots', 'sticks'): near.setdefault((n, int(e[5] // 240), int(e[7] // 240)), []).append(e)
    for L, mark in [(L, 1) for L in far.values()] + [(L, 2) for L in near.values()]:
        c = np.round(np.mean([e[5:8] for e in L], 0)); A = []
        for e in L:
            a = row(e).copy(); a[:, [3, 7, 11]] = np.round((a[:, [3, 7, 11]].astype(np.float64) + np.array(e[5:8]) - c) * 64) / 64; A.append(a)
            if mark == 2: a[:, 15] = (round(e[5] / 6) % 45 + 45 * (round(e[7] / 6) % 45)) / 64
        a = np.concatenate(A); add(L[0], c, a[np.argsort(a[:, 3], kind='stable')], mark)
    a = np.concatenate(all_); return idx, flora(a), [[0, len(a), 'flora']]


# ---- the sky: three numbers of 9 bits that share an exponent of 5, each guessed from the dots to the left and above
def guess(p):
    l = np.zeros_like(p); l[:, 1:] = p[:, :-1]; u = np.zeros_like(p); u[1:] = p[:-1]; c = np.zeros_like(p); c[1:, 1:] = p[:-1, :-1]
    lo = np.minimum(l, u); hi = np.maximum(l, u); d = p - np.where(c >= hi, lo, np.where(c <= lo, hi, l + u - c))
    return ((d << 1) ^ (d >> 31)).astype(np.uint32)


def sky(data, w, h):
    """-> (data, the exponents, which travel at the end of the pack)"""
    o = len(data) - 4 * w * h; v = np.frombuffer(data, np.uint32, w * h, o).reshape(h, w)
    r, g, b = [((v >> s) & 511).astype(np.int32) for s in (0, 9, 18)]
    z = [guess(p) for p in (g, r - g, b - g)]; x = guess((v >> 27).astype(np.int32))
    assert max(p.max() for p in z) < 1024 and x.max() < 256
    hi = (z[0] >> 8) | (z[1] >> 8 << 2) | (z[2] >> 8 << 4)
    return data[:o] + b''.join(p.astype(np.uint8).tobytes() for p in (hi, z[0] & 255, z[1] & 255, z[2] & 255)), x.astype(np.uint8).tobytes()


def squeeze(name, data, seen=None, at=0):
    """-> (data, steps, extra)"""
    if name.endswith(('.scn', '.res')) and data[:4] == b'RSRC':
        steps = []; d, x = mesh_file(data, steps, bool(re.search(r'data/world/t\d\d_(near|mid|outer|far)\.scn', name)), seen, at); return d, steps, x
    if '_2k.hdr-' in name and data[:4] == b'GST2':
        w, h = struct.unpack('<II', data[8:16])
        if len(data) == 52 + 4 * w * h:
            d, x = sky(data, w, h); return d, [[52, w, 'sky', h]], x
    m = re.search(r'data/world/t\d\d_([hw])\.bin', name)
    if m: w = {'h': '4', 'w': '1111'}[m.group(1)]; return split(data, len(data) // 4, [int(c) for c in w]), [[0, len(data) // 4, w]], b''
    return data, [], b''
