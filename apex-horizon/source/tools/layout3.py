import math, json
import numpy as np
from scipy.optimize import minimize
from layout2 import sample, selfcross, FIXED
from PIL import Image, ImageDraw
def endpoint(segs):
    x=z=h=0.0
    for s in segs:
        if s[0]=='S': x+=math.cos(h)*s[1]; z+=math.sin(h)*s[1]
        else:
            R=s[1]; a=math.radians(s[2]); c=2*R*math.sin(abs(a)/2)
            x+=math.cos(h+a/2)*c; z+=math.sin(h+a/2)*c; h+=a
    return x,z,h
def solve(rec):
    segs=[list(s) for s in rec]
    tot=sum(s[2] for s in segs if s[0]=='A'); target=math.copysign(360,tot)
    var=[]; x0=[]; bnd=[]
    for i,s in enumerate(segs):
        if s[0]=='S':
            var.append((i,1)); x0.append(s[1]); bnd.append((s[1]*(0.75 if s[4] else 0.4), s[1]*(1.35 if s[4] else 2.2)))
        elif s[4] not in FIXED:
            var.append((i,2)); x0.append(s[2]); lo,hi=sorted((s[2]*0.55,s[2]*1.5)); bnd.append((lo,hi))
            var.append((i,1)); x0.append(s[1]); bnd.append((s[1]*0.7,s[1]*1.6))
    x0=np.array(x0,float)
    def put(x):
        for (i,f),v in zip(var,x): segs[i][f]=v
    def cons(x):
        put(x); X,Z,H=endpoint(segs); return np.array([X/100,Z/100,(math.degrees(H)-target)/30])
    r=minimize(lambda x: np.sum(((x-x0)/np.maximum(np.abs(x0),40))**2), x0, method='SLSQP', bounds=bnd,
               constraints=[{'type':'eq','fun':cons}], options={'maxiter':1000,'ftol':1e-10})
    put(r.x); X,Z,H=endpoint(segs)
    return segs, math.hypot(X,Z), math.degrees(H)-target
def draw(name, rec):
    segs,err,herr=solve(rec)
    pts=sample(segs)
    xs=[p[0] for p in pts]; zs=[p[1] for p in pts]
    mx,Mx,mz,Mz=min(xs),max(xs),min(zs),max(zs)
    W=500; sc=(W-40)/max(Mx-mx,Mz-mz)
    im=Image.new('RGB',(W,W),'white'); d=ImageDraw.Draw(im)
    cols={'hairpin':'red','straight':'blue','tunnel':'black','bridge':'orange','chicane':'magenta','drop':'green'}
    for k,p in enumerate(pts):
        c=cols.get(segs[p[2]][4],'gray'); X=20+(p[0]-mx)*sc; Y=20+(p[1]-mz)*sc
        d.ellipse((X-2,Y-2,X+2,Y+2),fill=c)
    X=20+(0-mx)*sc; Y=20+(0-mz)*sc; d.ellipse((X-6,Y-6,X+6,Y+6),outline='black',width=2)
    cl,_=selfcross(pts,segs); L=len(pts)*2
    d.text((10,W-20),f"{name} L={L} {Mx-mx:.0f}x{Mz-mz:.0f} err={err:.1f}/{herr:.1f} clear={cl:.0f}",fill='black')
    im.save(f'/home/user/sheets/layout_{name}.png')
    print(name,'L',L,'err',round(err,2),round(herr,2),'clear',round(cl), [ (s[0],round(s[1]),round(s[2])) for s in segs])
    return segs
