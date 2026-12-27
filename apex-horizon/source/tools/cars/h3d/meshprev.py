import sys, numpy as np, trimesh
from PIL import Image, ImageDraw
m = trimesh.load(sys.argv[1], force='mesh')
VC = m.visual.vertex_colors[:, :3].astype(float) if m.visual.kind == 'vertex' else None
out = sys.argv[2]
if VC is None and len(m.faces) > 80000:
    import pymeshlab
    ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(m.vertices, m.faces))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=80000)
    mm = ms.current_mesh(); m = trimesh.Trimesh(mm.vertex_matrix(), mm.face_matrix())
V = m.vertices - m.bounds.mean(0); V /= np.abs(V).max()
print('extent', m.extents)
def view(yaw, pitch, W=480):
    a, b = np.radians(yaw), np.radians(pitch)
    Ry = np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
    Rx = np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]])
    P = V @ Ry.T @ Rx.T
    F = m.faces; tri = P[F]
    n = np.cross(tri[:,1]-tri[:,0], tri[:,2]-tri[:,0]); n /= np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    L = np.array([0.4,0.6,0.7]); L/=np.linalg.norm(L)
    sh = np.clip(n@L,0,1)*0.75+0.2
    vis = n[:,2] > 0
    order = np.argsort(tri[:,:,2].mean(1))
    img = Image.new('RGB',(W,W),(40,40,46)); d = ImageDraw.Draw(img)
    for i in order:
        if not vis[i]: continue
        pts = [((p[0]*0.45+0.5)*W, (0.5-p[1]*0.45)*W) for p in tri[i]]
        if VC is None:
            c = int(sh[i]*255); d.polygon(pts, fill=(c,c,c))
        else:
            cc = VC[F[i]].mean(0) * (0.55 + 0.45*sh[i]); d.polygon(pts, fill=tuple(int(x) for x in cc.clip(0,255)))
    return img
ims = [view(y,p) for y,p in [(0,0),(35,12),(90,0),(-90,0),(180,0),(0,80)]]
W=480; S = Image.new('RGB',(W*len(ims),W))
for i,im in enumerate(ims): S.paste(im,(i*W,0))
S.save(out)
