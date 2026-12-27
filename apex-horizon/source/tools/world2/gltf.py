import json,sys,os,glob,numpy as np
CT={5120:'i1',5121:'u1',5122:'i2',5123:'u2',5125:'u4',5126:'f4'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(path):
    g=json.load(open(path)); d=os.path.dirname(path); B=[open(os.path.join(d,b['uri']),'rb').read() for b in g['buffers']]
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); n=NC[a['type']]; t=np.dtype(CT[a['componentType']]); st=v.get('byteStride',0) or n*t.itemsize
        if st==n*t.itemsize: r=np.frombuffer(B[v['buffer']],t,a['count']*n,o).reshape(-1,n)
        else: r=np.stack([np.frombuffer(B[v['buffer']],t,n,o+k*st) for k in range(a['count'])])
        return r
    out=[]
    def mat(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
        T=np.eye(4); q=n.get('rotation',[0,0,0,1]); x,y,z,w=q
        R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); T[:3,:3]=R*np.array(n.get('scale',[1,1,1])); T[:3,3]=n.get('translation',[0,0,0]); return T
    def walk(i,P):
        n=g['nodes'][i]; M=P@mat(n)
        if 'mesh' in n:
            for p in g['meshes'][n['mesh']]['primitives']:
                A=p['attributes']; v=acc(A['POSITION']).astype(float)@M[:3,:3].T+M[:3,3]; nr=acc(A['NORMAL']).astype(float)@np.linalg.inv(M[:3,:3]); nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-9
                m=g['materials'][p['material']]; tx={}
                pb=m.get('pbrMetallicRoughness',{})
                f=lambda t: os.path.join(d,g['images'][g['textures'][t['index']]['source']]['uri']) if t else None
                tx=dict(alb=f(pb.get('baseColorTexture')),nrm=f(m.get('normalTexture')),mr=f(pb.get('metallicRoughnessTexture')))
                out.append(dict(node=n.get('name'),mat=m['name'],alpha=m.get('alphaMode','OPAQUE'),v=v,n=nr,uv=(acc(A['TEXCOORD_0']) if 'TEXCOORD_0' in A else np.zeros((len(v),2))).astype(float),t=acc(p['indices']).reshape(-1,3).astype(np.int64),tex=tx))
        for c in n.get('children',[]): walk(c,M)
    for r in g['scenes'][g.get('scene',0)]['nodes']: walk(r,np.eye(4))
    return out
if __name__=='__main__':
    for f in sorted(glob.glob('/home/user/dl/ph/*/*.gltf')):
        P=load(f); print('##',os.path.basename(os.path.dirname(f)))
        for p in P: print('  %-34s %-26s %-6s tris %7d  size %s'%(p['node'],p['mat'],p['alpha'],len(p['t']),np.round(np.ptp(p['v'],axis=0),2)))
