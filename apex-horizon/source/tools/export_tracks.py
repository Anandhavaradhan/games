"""Solve the five circuit recipes and write dense centre-line samples for Godot.
Run: python3 tools/export_tracks.py  (needs numpy, scipy, pillow)"""
import sys, os, json, math
here=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,here)
import numpy as np
from layout3 import solve
from layout2 import sample
exec(open(os.path.join(here,'tracks.py')).read().split('out={}')[0].split('from layout2 import sample')[1])
STEP=2.0
def heights(segs, pts):
    # per-sample height from segment dh, smoothstep inside each segment
    seg_n={}
    for p in pts: seg_n[p[2]]=seg_n.get(p[2],0)+1
    y=0.0; seen={}; H=[]
    base=[0.0]
    for i,s in enumerate(segs): base.append(base[-1]+s[3])
    drift=base[-1]
    # distribute drift over untagged segments by length
    free=[i for i,s in enumerate(segs) if not s[4]]
    flen=sum(seg_n.get(i,0) for i in free)
    corr=[0.0]*len(segs); acc=0.0
    for i,s in enumerate(segs):
        corr[i]=acc
        if i in free: acc+= -drift*seg_n.get(i,0)/flen
    for p in pts:
        i=p[2]; k=seen.get(i,0); seen[i]=k+1; n=seg_n[i]; t=(k+1)/n
        dh=segs[i][3]; c=-drift*n/flen if i in free else 0.0
        if segs[i][4]=='drop':
            # crest then plunge
            sm = 0.25*math.sin(min(t/0.25,1)*math.pi) if t<0.25 else 0
            f = (t*t*(3-2*t))
            H.append(base[i]+corr[i]+dh*f + 2.0*sm + c*t)
        else:
            f=t*t*(3-2*t)
            H.append(base[i]+corr[i]+(dh+c)*f)
    H=np.array(H)
    # smooth (circular) to remove kinks
    k=15; ker=np.ones(2*k+1)/(2*k+1)
    Hp=np.concatenate([H[-k:],H,H[:k]]); H=np.convolve(Hp,ker,'valid')
    return H
out_dir=os.path.join(here,'..','data','tracks')
for name,rec in T.items():
    segs,err,herr=solve(rec)
    pts=sample(segs,STEP)
    H=heights(segs,pts)
    # the harbour circuit's drop would dip below the sea, so the whole lap sits 2.5 m higher
    if name=='t01': H=H+2.5
    data={'id':name,'step':STEP,'length':len(pts)*STEP,
          'x':[round(p[0],3) for p in pts],'z':[round(p[1],3) for p in pts],'y':[round(float(h),3) for h in H],
          'seg':[p[2] for p in pts],'tags':[s[4] for s in segs],
          'segs':[[s[0],round(s[1],2),round(s[2],2),s[3],s[4]] for s in segs]}
    json.dump(data,open(os.path.join(out_dir,name+'.json'),'w'),separators=(',',':'))
    print(name,'len',data['length'],'ymin',round(H.min(),1),'ymax',round(H.max(),1),'closure',round(err,3))
