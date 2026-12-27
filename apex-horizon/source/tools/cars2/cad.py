"""Machined parts drawn in 3D Builds (tools/cars2/parts/*.part.txt): python cad.py built.json name -> parts/name.npz (metres, exact normals), and load(name)."""
import sys, os, json, base64
import numpy as np
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'parts')
def convert(src, name):
    d = json.load(open(src)); P, N, T, k = [], [], [], 0
    for b in d['bodies']:
        s = d['shapes'][b['shape']]; M = np.array(b['matrix'], float).reshape(4, 4); M = M if abs(M[3, :3]).sum() < 1e-9 else M.T; f = lambda key, t: np.frombuffer(base64.b64decode(s[key]), t); p = f('positions', '<f4').reshape(-1, 3); n = f('normals', '<f4').reshape(-1, 3); t = f('indices', '<u4').reshape(-1, 3)
        P.append(p @ M[:3, :3].T + M[:3, 3]); N.append(n @ M[:3, :3].T); T.append(t.astype(np.int64) + k); k += len(p)
    P, N, T = np.concatenate(P) / 1000.0, np.concatenate(N), np.concatenate(T); np.savez_compressed(f'{HERE}/{name}.npz', P=P.astype(np.float32), N=np.round(N * 127).astype(np.int8), T=T.astype(np.uint32 if k > 65535 else np.uint16)); print(name, 'verts', len(P), 'tris', len(T), 'size', P.min(0).round(3), P.max(0).round(3))
def load(name):
    d = np.load(f'{HERE}/{name}.npz'); N = d['N'].astype(float) / 127; return d['P'].astype(float), N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9), d['T'].astype(int)
if __name__ == '__main__': convert(*sys.argv[1:3])
