"""Reads and writes Godot 4.5 packs (.pck)."""
import hashlib, struct


def read(path):
    """-> {name: bytes}, names as in the pack (without res://)"""
    b = open(path, 'rb').read(); magic, ver, *_ = struct.unpack('<IIIIII', b[:24]); assert magic == 0x43504447 and ver == 3, 'not a Godot 4.5 pack'
    base, d = struct.unpack('<QQ', b[24:40]); n, = struct.unpack('<I', b[d:d + 4]); p = d + 4; out = {}
    for _ in range(n):
        l, = struct.unpack('<I', b[p:p + 4]); name = b[p + 4:p + 4 + l].rstrip(b'\0').decode(); p += 4 + l
        o, s = struct.unpack('<QQ', b[p:p + 16]); p += 36; out[name] = b[base + o:base + o + s]
    return out


def write(files):
    """[(name, bytes)] -> (pack bytes, {name: where its bytes start})"""
    out = bytearray(112); at = {}; rows = []
    for name, d in files:
        out += b'\0' * (-len(out) % 16); at[name] = len(out); rows.append((name, len(out) - 112, len(d), hashlib.md5(d).digest())); out += d
    out += b'\0' * (-len(out) % 16); dir_ = len(out); out += struct.pack('<I', len(rows))
    for name, o, s, m in rows:
        n = name.encode(); n += b'\0' * (-len(n) % 4); out += struct.pack('<I', len(n)) + n + struct.pack('<QQ', o, s) + m + struct.pack('<I', 0)
    out[:40] = struct.pack('<IIIIIIQQ', 0x43504447, 3, 4, 5, 1, 2, 112, dir_)
    return bytes(out), at
