import math, json, sys
import numpy as np
from scipy.optimize import minimize
from PIL import Image, ImageDraw
FIXED=('hairpin','chicane','switch')
def norm_turns(segs):
    tot=sum(s[2] for s in segs if s[0]=='A'); fx=sum(s[2] for s in segs if s[0]=='A' and s[4] in FIXED)
    target=360 if tot>0 else -360
    k=(target-fx)/(tot-fx)
    for s in segs:
        if s[0]=='A' and s[4] not in FIXED: s[2]*=k
def endpoint(segs):
    x=z=h=0.0
    for s in segs:
        if s[0]=='S': x+=math.cos(h)*s[1]; z+=math.sin(h)*s[1]
        else:
            R=s[1]; a=math.radians(s[2]); 
            # chord
            c=2*R*math.sin(abs(a)/2); x+=math.cos(h+a/2)*c; z+=math.sin(h+a/2)*c; h+=a
    return np.array([x,z])
def solve(rec, minlen=40):
    segs=[list(s) for s in rec]; norm_turns(segs)
    idx=[i for i,s in enumerate(segs) if s[0]=='S']
    L0=np.array([segs[i][1] for i in idx],float)
    def setL(L):
        for k,i in enumerate(idx): segs[i][1]=L[k]
    def cons(L): setL(L); return endpoint(segs)
    r=minimize(lambda L: np.sum(((L-L0)/np.maximum(L0,50))**2), L0, method='SLSQP',
               bounds=[((0.85*l if segs[i][4] else min(minlen,l)),None) for l,i in zip(L0,idx)], constraints=[{'type':'eq','fun':cons}], options={'maxiter':500})
    setL(r.x)
    return segs, np.linalg.norm(cons(r.x))
def sample(segs, step=2.0):
    x=z=h=0.0; pts=[]
    for i,s in enumerate(segs):
        if s[0]=='S':
            L=s[1]; n=max(1,int(round(L/step)))
            for j in range(n): x+=math.cos(h)*L/n; z+=math.sin(h)*L/n; pts.append((x,z,i))
        else:
            R=s[1]; a=math.radians(s[2]); L=abs(a)*R; n=max(1,int(round(L/step)))
            for j in range(n):
                h+=a/n/2; x+=math.cos(h)*L/n; z+=math.sin(h)*L/n; h+=a/n/2; pts.append((x,z,i))
    return pts
def selfcross(pts, segs, clear=24):
    # min distance between points far apart along path
    P=np.array([(p[0],p[1]) for p in pts]); n=len(P); worst=1e9; where=None
    for i in range(0,n,3):
        d=np.linalg.norm(P-P[i],axis=1)
        gap=np.minimum(abs(np.arange(n)-i), n-abs(np.arange(n)-i))
        d[gap<60]=1e9
        j=int(np.argmin(d))
        if d[j]<worst: worst=d[j]; where=(i,j)
    return worst, where
def draw(name, rec):
    segs,err=solve(rec)
    pts=sample(segs)
    xs=[p[0] for p in pts]; zs=[p[1] for p in pts]
    mx,Mx,mz,Mz=min(xs),max(xs),min(zs),max(zs)
    W=800; sc=(W-40)/max(Mx-mx,Mz-mz)
    im=Image.new('RGB',(W,W),'white'); d=ImageDraw.Draw(im)
    cols={'hairpin':'red','straight':'blue','tunnel':'black','bridge':'orange','chicane':'magenta','drop':'green'}
    for k,p in enumerate(pts):
        c=cols.get(segs[p[2]][4],'gray')
        X=20+(p[0]-mx)*sc; Y=20+(p[1]-mz)*sc
        d.ellipse((X-2,Y-2,X+2,Y+2),fill=c)
        if k%100==0: d.text((X+4,Y),str(p[2]),fill='black')
    X=20+(0-mx)*sc; Y=20+(0-mz)*sc; d.ellipse((X-6,Y-6,X+6,Y+6),outline='black',width=2)
    sc_d,where=selfcross(pts,segs)
    L=len(pts)*2
    d.text((10,W-20),f"{name} L={L:.0f} {Mx-mx:.0f}x{Mz-mz:.0f} err={err:.2f} minclear={sc_d:.0f}",fill='black')
    im.save(f'/home/user/sheets/layout_{name}.png')
    print(name,'L',L,'ext',round(Mx-mx),round(Mz-mz),'err',round(err,3),'clear',round(sc_d),'lens',[round(s[1]) for s in segs if s[0]=='S'])
    return segs
