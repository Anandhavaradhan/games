"""Thins the trunks in the raw plants (plants.py, deadwood.py) with a proper edge collapse that keeps bark whole, then pack_plants.gd:
bvenv/bin/python tools/world2/woodlod.py [name...]"""
import bpy, json, os, sys, glob
import numpy as np
OUT = os.environ.get('W2OUT', '/home/user/w2')
def thin(V, U, T, tris):
    T = T[:, [0, 2, 1]]; key, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); inv = inv.ravel(); t = inv[T]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); t, T = t[ok], T[ok]
    m = bpy.data.meshes.new('m'); m.from_pydata(key.tolist(), [], t.tolist()); uv = m.uv_layers.new(name='u'); L = np.zeros(len(m.loops), np.int64)
    # from_pydata keeps the corner order, so the pictures' places carry over corner by corner
    uv.data.foreach_set('uv', U[T.ravel()].astype(np.float32).ravel()); m.update(); o = bpy.data.objects.new('o', m); bpy.context.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1.0, tris / max(len(t), 1)); d.use_collapse_triangulate = True
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); nl = len(me.loops); vi = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', vi); P = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); Nn = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', Nn); q = np.zeros(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', q); lt = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', lt)
    P, Nn, q = P.reshape(-1, 3)[vi], Nn.reshape(-1, 3)[vi], q.reshape(-1, 2); a = np.concatenate([P, Nn, q], 1); u, first, inv = np.unique(np.round(a, 4), axis=0, return_index=True, return_inverse=True); bpy.data.objects.remove(o); return a[first, :3], a[first, 3:6], a[first, 6:8], inv.ravel()[lt].reshape(-1, 3)[:, [0, 2, 1]]
for fn in sorted(glob.glob(f'{OUT}/plant_*.json')):
    nm = os.path.basename(fn)[6:-5]; d = json.load(open(fn))
    if (len(sys.argv) > 1 and nm not in sys.argv[1:]) or not any(s['target'] > 0 for s in d['surf']): continue
    raw = open(fn[:-5] + '.bin', 'rb').read(); out = b''; S = []; rep = []
    for s in d['surf']:
        nv, nt, k = s['nv'], s['nt'], s['off']; V = np.frombuffer(raw, '<f4', nv * 3, k).reshape(-1, 3); Nn = np.frombuffer(raw, '<f4', nv * 3, k + nv * 12).reshape(-1, 3); U = np.frombuffer(raw, '<f4', nv * 2, k + nv * 24).reshape(-1, 2); C = np.frombuffer(raw, 'u1', nv * 4, k + nv * 32).reshape(-1, 4); T = np.frombuffer(raw, '<i4', nt * 3, k + nv * 36).reshape(-1, 3)
        if s['target'] > 0:
            from scipy.spatial import cKDTree
            want = int(s['target'] * (1.0 if nm.split('_')[0] in ('log', 'stump', 'roots', 'sticks') else 1.8)); V2, N2, U2, T2 = thin(V, U, T, want); i = cKDTree(V).query(V2)[1]; flip = (N2 * Nn[i]).sum(1).mean(); N2 = N2 if flip > 0 else -N2; rep.append((nt, len(T2), round(float(flip), 2))); V, Nn, U, C, T = V2, N2, U2, C[i], T2; s = dict(s, target=-1)
        S.append(dict(s, off=len(out), nv=len(V), nt=len(T))); out += V.astype('<f4').tobytes() + Nn.astype('<f4').tobytes() + U.astype('<f4').tobytes() + C.astype('u1').tobytes() + T.astype('<i4').tobytes()
    open(fn[:-5] + '.bin', 'wb').write(out); json.dump(dict(d, surf=S), open(fn, 'w')); print(nm, rep, flush=True)
