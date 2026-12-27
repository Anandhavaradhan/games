"""Terrain heightfields, splat maps and scenery placement for the 5 circuits.
Godot coords: X = layout x, Z = -layout z, Y up.  Run: python3 tools/gen_world.py"""
import os, json, math, numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'..')
CELL=4.0; MARGIN=700.0
CFG={
 't01':dict(biome='city',width=14,water=-3.0,bridge_depth=14,hill=0,base_off=-3.1,blend=30),
 't02':dict(biome='canyon',width=13,water=None,bridge_depth=55,hill=1,base_off=-0.4,blend=10),
 't03':dict(biome='alpine',width=10,water=None,bridge_depth=45,hill=1,base_off=-0.4,blend=8,corr=1.6),
 't04':dict(biome='forest',width=11,water=None,bridge_depth=38,hill=1,base_off=-0.4,blend=14,corr=2.2),
 't05':dict(biome='coast',width=11,water=-30.0,bridge_depth=30,hill=1,base_off=-0.4,blend=10,corr=1.8),
}
def fbm(nx,nz,cell,scales,seed):
    rng=np.random.default_rng(seed); out=np.zeros((nz,nx))
    for sc,amp in scales:
        gx=int(nx*cell/sc)+3; gz=int(nz*cell/sc)+3
        g=rng.standard_normal((gz,gx))
        up=ndimage.zoom(g,(nz/gz*1.0+1e-9, nx/gx*1.0+1e-9),order=3)[:nz,:nx]
        if up.shape!=(nz,nx): up=np.pad(up,((0,nz-up.shape[0]),(0,nx-up.shape[1])),mode='edge')
        out+=amp*up/ (up.std()+1e-9)
    return out
def sstep(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
for name,cfg in CFG.items():
    if os.environ.get('ONLY') and name not in os.environ['ONLY'].split(','): continue
    d=json.load(open(os.path.join(ROOT,'data','tracks',name+'.json')))
    X=np.array(d['x']); Z=-np.array(d['z']); Y=np.array(d['y']); seg=np.array(d['seg']); tags=d['tags']
    n=len(X); stag=np.array([tags[s] for s in seg])
    T=np.stack([np.roll(X,-1)-np.roll(X,1),np.roll(Z,-1)-np.roll(Z,1)],1); T/=np.linalg.norm(T,axis=1,keepdims=True)
    R=np.stack([-T[:,1],T[:,0]],1)   # right vector in XZ (forward x up): (fx,fz)->( -fz, fx)
    x0=X.min()-MARGIN; x1=X.max()+MARGIN; z0=Z.min()-MARGIN; z1=Z.max()+MARGIN
    nx=int((x1-x0)/CELL)+1; nz=int((z1-z0)/CELL)+1
    gx=x0+np.arange(nx)*CELL; gz=z0+np.arange(nz)*CELL
    GX,GZ=np.meshgrid(gx,gz)
    tree=cKDTree(np.stack([X,Z],1))
    dist,idx=tree.query(np.stack([GX.ravel(),GZ.ravel()],1)); dist=dist.reshape(nz,nx); idx=idx.reshape(nz,nx)
    yr=Y[idx]; tg=stag[idx]
    side=( (GX-X[idx])*R[idx,0]+(GZ-Z[idx])*R[idx,1] )  # + right of travel
    # smooth road-height field
    smooth=ndimage.gaussian_filter(yr,sigma=60/CELL,mode='nearest')
    seed=sum(map(ord,name))
    F1=fbm(nx,nz,CELL,[(400,1.0),(160,0.5),(60,0.25),(24,0.12)],seed)
    F2=fbm(nx,nz,CELL,[(900,1.0),(300,0.6)],seed+7)
    ramp=sstep(cfg['width']/2+8, cfg['width']/2+80, dist)
    cx,cz=X.mean(),Z.mean()
    # bridge geometry / outward direction
    bi=np.where(stag=='bridge')[0]; bm=bi[len(bi)//2]; Bp=np.array([X[bm],Z[bm]]); Bt=T[bm]; Br=R[bm]
    o=Br if np.dot(np.array([cx,cz])-Bp,Br)<0 else -Br
    alongB=(GX-Bp[0])*Bt[0]+(GZ-Bp[1])*Bt[1]; outB=(GX-Bp[0])*o[0]+(GZ-Bp[1])*o[1]
    halfB=len(bi)*d['step']/2
    proj=(X-Bp[0])*o[0]+(Z-Bp[1])*o[1]
    coast=proj.max()+70
    biome=cfg['biome']; water=cfg['water']
    # coast: the sea lies off the outer side of the start straight
    st=int(len([q for q in seg if q==0])*0.35)
    Cp=np.array([X[st],Z[st]]); Ct=T[st]
    oc=R[st] if np.dot(np.array([cx,cz])-Cp,R[st])<0 else -R[st]
    outC=(GX-Cp[0])*oc[0]+(GZ-Cp[1])*oc[1]; projC=(X-Cp[0])*oc[0]+(Z-Cp[1])*oc[1]
    hill_keep=0.0; bank_keep=0.0; quay_keep=0.0; drop_frame=None
    if biome=='city':
        N=smooth+cfg['base_off']+0.0*F1
        land=0.0
        sea=sstep(coast-30,coast+10,outB)
        chan=(1-sstep(halfB-60,halfB-25,np.abs(alongB)))*sstep(-40,10,outB)
        wmask=np.maximum(sea,chan)
        # harbour basin behind the waterfront bend, so the art's view (water, then the skyline) exists in the game;
        # still-shot camera at sample 1345 looks along (-0.165, 0.976) in these (game) x,z coordinates
        wi=min(1345,len(X)-1); vd=np.array([-0.165,0.976]); vn=np.array([-vd[1],vd[0]])
        axb=(GX-X[wi])*vd[0]+(GZ-Z[wi])*vd[1]; ltb=(GX-X[wi])*vn[0]+(GZ-Z[wi])*vn[1]
        basin=sstep(4,22,axb)*(1-sstep(520,580,axb))*(1-sstep(0.6*axb+60,0.6*axb+110,np.abs(ltb)))
        wmask=np.maximum(wmask,basin)
        # the far shore across the harbour, where the art's skyline stands
        farshore=sstep(600,650,axb)*(1-sstep(0.7*axb+250,0.7*axb+300,np.abs(ltb)))
        wmask=wmask*(1-farshore)
        # the harbour bridge art spans open water on both sides
        bri_=np.where(stag=='bridge')[0]
        if len(bri_):
            from scipy.spatial import cKDTree as _KD
            _bd,_=_KD(np.stack([X[bri_],Z[bri_]],1)).query(np.stack([GX.ravel(),GZ.ravel()],1))
            _bd=_bd.reshape(GX.shape)
            _bm=bri_[len(bri_)//2]; _end=min(np.hypot(X[bri_[0]]-X[_bm],Z[bri_[0]]-Z[_bm]),np.hypot(X[bri_[-1]]-X[_bm],Z[bri_[-1]]-Z[_bm]))
            _mid=np.hypot(GX-X[_bm],GZ-Z[_bm])
            wmask=np.maximum(wmask,(1-sstep(160,240,_bd))*(1-sstep(_end*0.7,_end*0.95,_mid)))
        # the tunnel art comes out beside the harbour, with the bridge across the water ahead: open water on the low side
        tun_=np.where(stag=='tunnel')[0]
        if len(tun_) and len(bri_):
            a_=tun_[-1]-10; b_=bri_[0]+20
            span=((idx-a_)%n)<=((b_-a_)%n)
            harb=span*(side<0)*sstep(cfg['width']/2+14,cfg['width']/2+30,dist)*(1-sstep(320,380,dist))
            wmask=np.maximum(wmask,harb)
        # the straightaway and chicane art run along a marina: water right behind the barrier on the outer side
        marina_side={}
        for tg_ in ('straight','chicane'):
            mi_=np.where(stag==tg_)[0]
            if not len(mi_): continue
            mm_=mi_[len(mi_)//2]; ms_=-np.sign(np.dot(np.array([cx,cz])-np.array([X[mm_],Z[mm_]]),R[mm_]))
            a_=mi_[0]-40; b_=mi_[-1]+40
            span=((idx-a_)%n)<=((b_-a_)%n)
            mar=span*(side*ms_>0)*sstep(cfg['width']/2+12,cfg['width']/2+22,dist)*(1-sstep(240,300,dist))
            wmask=np.maximum(wmask,mar)
            marina_side[tg_]=(mi_,ms_)
        # the drop art runs down a hillside: a scrubby slope climbing on the inner side, the port and water opening below on the outer
        dro_=np.where(stag=='drop')[0]
        if len(dro_):
            dm_=dro_[len(dro_)//2]; os_=-np.sign(np.dot(np.array([cx,cz])-np.array([X[dm_],Z[dm_]]),R[dm_]))
            a_=dro_[0]-60; b_=dro_[-1]+10
            span=((idx-a_)%n)<=((b_-a_)%n)
            # below the bank a container port on a flat quay, the harbour water beyond it (the drop art)
            quay_keep=span*(side*os_>0)*sstep(cfg['width']/2+55,cfg['width']/2+85,dist)*(1-sstep(290,330,dist))
            drop_frame=(dm_,os_)
            port=span*(side*os_>0)*sstep(290,330,dist)*(1-sstep(460,560,dist))
            wmask=np.maximum(wmask,port)
            hillm=span*(side*os_<0)*sstep(cfg['width']/2+3,cfg['width']/2+24,dist)*(1-sstep(300,420,dist))
            hill_keep=hillm
            wmask=wmask*(1-sstep(0.02,0.3,hillm))
            # the outer side is a steep scrubby bank down to the port, not a sheer drop
            bank=span*(side*os_>0)*(1-sstep(cfg['width']/2+4,cfg['width']/2+70,dist))
            bank_keep=bank*sstep(cfg['width']/2+4,cfg['width']/2+8,dist)
            N=np.maximum(N,N*(1-bank)+bank*(yr-1.0-0.45*np.clip(dist-cfg['width']/2-4,0,None)))
            N=np.maximum(N,N*(1-hillm)+hillm*(yr+14+14*F1+0.1*np.clip(dist-cfg['width']/2,0,None)))
        N=N*(1-wmask)+(water-6)*wmask
        if not np.isscalar(quay_keep):
            N=N*(1-quay_keep)+(water+2.2)*quay_keep
    elif biome=='canyon':
        # open desert floor; canyon walls only in a few places so the mesas on the horizon stay in view
        wallmask=sstep(-0.15,0.35,F2)*sstep(-0.5,0.2,F1)
        walls=(30+22*F1)*sstep(cfg['width']/2+16,cfg['width']/2+26,dist)*wallmask  # sheer cliff faces set back from the road
        walls=np.round(walls/9.0)*9.0*sstep(0,4,walls)
        # the art's hairpin sits deep in the canyon: red walls close behind the barriers all round the bend
        # (still-shot sample 456; the canyon opens out again further along the circuit)
        hi=min(456,len(X)-1); dhp=np.hypot(GX-X[hi],GZ-Z[hi])
        # walls rise straight behind the barriers round the bend (about 30-60 m back), tall and broken into ledges
        bowl=(1-sstep(650,900,dhp))*sstep(cfg['width']/2+20,cfg['width']/2+36,dist)*np.maximum(sstep(-0.45,-0.1,F2),1-sstep(200,320,dhp))
        Rk=fbm(nx,nz,CELL,[(60,1.0),(24,0.5),(10,0.25)],seed+9)
        # keep the valley open where the still shot looks: back along the road into the hairpin, as in the art,
        # so the walls frame the view on both sides instead of filling it
        vdir=-T[hi]/np.linalg.norm(T[hi]); ax_=(GX-X[hi])*vdir[0]+(GZ-Z[hi])*vdir[1]; lt_=np.abs((GX-X[hi])*vdir[1]-(GZ-Z[hi])*vdir[0])
        bowl=bowl*np.maximum(sstep(-30,-5,-ax_), sstep(1.5*np.maximum(ax_,0)+25,1.5*np.maximum(ax_,0)+70,lt_))
        bwall=(52+30*np.clip(F1+0.3,0,None)+12*F2)*bowl
        bwall=(np.round(bwall/8.0)*8.0+4*Rk)*sstep(0,6,bwall)
        walls=np.maximum(walls,bwall)
        # the chicane art threads the S-bends between ledged red walls close behind the barriers
        ci=np.where(stag=='chicane')[0]
        if len(ci):
            dc,_=cKDTree(np.stack([X[ci],Z[ci]],1)).query(np.stack([GX.ravel(),GZ.ravel()],1)); dc=dc.reshape(nz,nx)
            cw=(38+22*np.clip(F1+0.4,0,None)+10*F2)*sstep(cfg['width']/2+18,cfg['width']/2+34,dist)*(1-sstep(140,260,dc))
            cw=(np.round(cw/7.0)*7.0+3*Rk)*sstep(0,6,cw)
            walls=np.maximum(walls,cw)
        # the straightaway art is open desert: flat scrub on both sides and the mesas far off, so no walls near it
        si=np.where(stag=='straight')[0]
        if len(si):
            ds,_=cKDTree(np.stack([X[si],Z[si]],1)).query(np.stack([GX.ravel(),GZ.ravel()],1)); ds=ds.reshape(nz,nx)
            walls=walls*sstep(160,260,ds)
        # the elevation-drop art runs the road along a rim: the ground beside it falls away into a deep side canyon
        di=np.where(stag=='drop')[0]
        if len(di):
            dmid=di[len(di)//2]
            out_s=-np.sign(np.dot(np.array([cx,cz])-np.array([X[dmid],Z[dmid]]),R[dmid]))
            near_drop=np.clip(1-np.abs(((idx-dmid+n//2)%n)-n//2)/220.0,0,1)
            rim=near_drop*(side*out_s>0)
            walls=walls*(1-rim)
            # ... and the far side of that canyon rises again as a wall of ledged mesas, as in the art
            # a sharp rim a few metres past the barrier, then sheer ledged walls dropping well over a hundred metres
            gd=sstep(cfg['width']/2+9,cfg['width']/2+26,dist+6*F1)
            gorge=(115+15*F2)*gd*sstep(0.0,0.35,rim)*(1-1.3*sstep(260,380,dist))  # far wall climbs back above the rim, as in the art
            # a few broad ledges, not a staircase: soften the steps so the strata bands carry the layering
            gorge=gorge-6*np.sin(gorge/28.0*np.pi)**2*sstep(10,40,gorge)
        else:
            gorge=0
        N=smooth+cfg['base_off']+ramp*(2.5*F1+1.2*F2)+walls-gorge
    elif biome=='alpine':
        # a valley side: the slope falls away on one side of the road and climbs on the other
        Vd=np.array([0.82,0.57]); tilt=-((GX-cx)*Vd[0]+(GZ-cz)*Vd[1])*0.5
        C=ndimage.gaussian_filter(yr-tilt[np.clip(((Z[idx]-z0)/CELL).astype(int),0,nz-1),np.clip(((X[idx]-x0)/CELL).astype(int),0,nx-1)],sigma=90/CELL,mode='nearest')
        tilt_rel=tilt+C-smooth
        # rocky crags rise on the uphill side, like the cut rock walls and outcrops in the concept art
        Rn=1-np.abs(fbm(nx,nz,CELL,[(220,1.0),(90,0.5),(36,0.25)],seed+5))/2.0
        crag=(6+34*np.clip(Rn,0,1)**3)*sstep(cfg['width']/2+16,cfg['width']/2+70,dist)*sstep(2,30,tilt_rel+8*F2)
        N=smooth+cfg['base_off']+ramp*(tilt_rel+7*F1+4*F2)+crag
        N=np.minimum(N,smooth+110+0.2*dist)
        bank=np.exp(-((dist-(cfg['width']/2+5.5))/2.2)**2)*(1.1+0.4*F1)
        N+=bank
        # the drop art looks down from the pass road into a deep valley, its switchbacks far below
        di=np.where(stag=='drop')[0]
        if len(di):
            dmid=di[len(di)//2]
            out_s=-np.sign(np.dot(np.array([cx,cz])-np.array([X[dmid],Z[dmid]]),R[dmid]))
            near_drop=np.clip(1-np.abs(((idx-dmid+n//2)%n)-n//2)/240.0,0,1)
            vm=sstep(0.0,0.3,near_drop*(side*out_s>0))*sstep(cfg['width']/2+7,cfg['width']/2+30,dist+4*F1)*(1-sstep(520,760,dist))
            floor_=yr-130-12*F2+0.08*np.clip(dist-60,0,None)
            N=N*(1-vm)+np.minimum(N,floor_)*vm
    elif biome=='forest':
        N=smooth+cfg['base_off']+ramp*(14*F1+10*F2+dist*0.06)
        # the elevation-drop art looks out from the hillside road over a wooded valley to distant ridges
        di=np.where(stag=='drop')[0]
        if len(di):
            dmid=di[len(di)//2]
            out_s=-np.sign(np.dot(np.array([cx,cz])-np.array([X[dmid],Z[dmid]]),R[dmid]))
            near_drop=np.clip(1-np.abs(((idx-dmid+n//2)%n)-n//2)/200.0,0,1)
            rim=near_drop*(side*out_s>0)
            N=N-60*sstep(cfg['width']/2+12,cfg['width']/2+90,dist)*sstep(0.0,0.35,rim)
    else: # coast: sea right beside the road on the outer side, limestone hills inland
        # coastline hugs the outer edge of the circuit on the sea side
        along=(GX-Cp[0])*Ct[0]+(GZ-Cp[1])*Ct[1]; along_t=(X-Cp[0])*Ct[0]+(Z-Cp[1])*Ct[1]
        bins=np.arange(along.min()-20,along.max()+40,20.0); env=np.full(len(bins),-1e9)
        for k,b in enumerate(bins):
            m_=np.abs(along_t-b)<140
            if m_.any(): env[k]=projC[m_].max()
        ok_=env>-1e8; env=np.interp(bins,bins[ok_],env[ok_]); env=ndimage.gaussian_filter1d(env,3)+24
        coast=np.interp(along,bins,env)
        coast_bins=(bins,env)
        inland=sstep(coast-120,coast-400,outC)
        N=smooth+cfg['base_off']+ramp*(4*F1)*(1-inland)+inland*(40+70*sstep(-200,-700,outC-coast)+30*F2)*sstep(cfg['width']/2+20,cfg['width']/2+140,dist)
        inner=outC<projC[idx]-2
        nearc=sstep(coast-140,coast-60,projC[idx])
        # limestone hills inland: smooth the fine noise octaves so slopes read as rounded cliffs, not sawtooth pyramids
        Fs=ndimage.gaussian_filter(F1,8)
        N+=inner*nearc*(50+40*np.clip(Fs/(np.abs(Fs).max()+1e-6)+0.5,0,None))*sstep(cfg['width']/2+9,cfg['width']/2+40,dist)
        seaside=sstep(coast-120,coast-20,outC)
        N=N*(1-seaside)+np.minimum(N,yr-2.5)*seaside
        cliff=sstep(coast-18,coast+6,outC)
        N=np.maximum(N,water+3+2*np.abs(F1))
        N=N*(1-cliff)+(water-16+3*F1)*cliff
        # the hairpin in the concept art hangs over the sea: drop the land on its sea side into a small bay
        hi=min(553,len(X)-1); dhp=np.hypot(GX-X[hi],GZ-Z[hi])
        bay=(1-sstep(260,440,dhp+60*F2))*sstep(cfg['width']/2+12,cfg['width']/2+34,dist)*(~inner)
        N=N*(1-bay)+np.minimum(N,water-14+3*F1)*bay
        # every section of the corniche in the art has the sea on its outer side and a limestone cliff on the inner:
        # drop the ground on the side facing away from the circuit's middle into the sea, raise cliffs on the other
        o_sign=np.sign((X-cx)*R[:,0]+(Z-cz)*R[:,1])
        seaward=(side*o_sign[idx])>0
        # (not round the hairpin, whose two legs face each other: the bay above already shapes it)
        keep_hp=sstep(150,260,dhp)
        drop_=sstep(cfg['width']/2+9,cfg['width']/2+24,dist)*seaward*(1-sstep(260,420,dist))*keep_hp
        N=N*(1-drop_)+np.minimum(N,water-18+4*F1)*drop_
        # the art looks out over open sea to far headlands: no land outside the circuit within the detailed grid
        from PIL import Image as _I, ImageDraw as _D
        _m=_I.new('L',(nx,nz),0); _D.Draw(_m).polygon([(float((a-x0)/CELL),float((b-z0)/CELL)) for a,b in zip(X,Z)],fill=1)
        inside_loop=np.array(_m)>0
        open_sea=(~inside_loop)*sstep(cfg['width']/2+24,cfg['width']/2+60,dist)*keep_hp
        N=N*(1-open_sea)+np.minimum(N,water-25+4*F1)*open_sea
        Fs2=ndimage.gaussian_filter(F1,6)
        wall_=sstep(cfg['width']/2+8,cfg['width']/2+30,dist)*(~seaward)*(1-sstep(220,380,dist))*keep_hp
        # above the chicane the art has a village terraced up the hillside instead of a sheer wall
        ci=np.where(stag=='chicane')[0]
        if len(ci):
            cm=ci[len(ci)//2]
            near_c=np.clip(1-np.abs(((idx-cm+n//2)%n)-n//2)/90.0,0,1)
            wall_=wall_*(1-sstep(0.2,0.6,near_c))
            terr=(~seaward)*sstep(0.2,0.6,near_c)*sstep(cfg['width']/2+8,cfg['width']/2+16,dist)
            steps_=yr+2.5+np.floor(np.clip(dist-cfg['width']/2-10,0,None)/14.0)*5.5
            N=N*(1-terr)+np.minimum(np.maximum(N,steps_),yr+45)*terr
        N=np.maximum(N,(yr+35+30*np.clip(Fs2/(np.abs(Fs2).max()+1e-6)+0.6,0,None))*wall_+N*(1-wall_))
        # the bridge art has a rocky, pine-topped islet just offshore
        bmid=np.where(stag=='bridge')[0]
        if len(bmid):
            bm_=bmid[len(bmid)//2]; ob=np.sign((X[bm_]-cx)*R[bm_,0]+(Z[bm_]-cz)*R[bm_,1])
            ic=np.array([X[bm_],Z[bm_]])+R[bm_]*ob*175-T[bm_]*130
            di_=np.hypot(GX-ic[0],GZ-ic[1])+12*F1
            isl=water-8+(36+8*F2)*(1-sstep(18,58,di_))
            N=np.maximum(N,isl)
            ISLAND=(float(ic[0]),float(ic[1]))
    # tunnels: raise cover around tunnel corridor
    tun=(tg=='tunnel')
    cover=yr+16+8*np.abs(F1)
    tunzone=tun & (dist<160)
    N=np.where(tunzone, np.maximum(N, cover*(1-sstep(60,160,dist))+N*sstep(60,160,dist)), N)
    # also build hills over tunnel mouths so portals sit in a slope
    tun_idx=np.where(stag=='tunnel')[0]
    # bridges: carve valley under bridge corridor
    br=(tg=='bridge')
    depth=cfg['bridge_depth']
    endfade=np.clip(1-np.abs(alongB)/(halfB+10),0,1)**0.5
    valley=yr-depth*(1-sstep(30,120,dist))*np.minimum(1,endfade*1.4)
    vmask=sstep(-1,1,(halfB+25)-np.abs(alongB))*(1-sstep(40,160,np.abs(outB)))
    N=np.where(br|(vmask>0.01), np.minimum(N, valley*vmask+N*(1-vmask)) , N)
    # river / gorge channel continuing under bridge (forest/alpine/canyon)
    if biome in ('forest','alpine','canyon'):
        ch=(1-sstep(10,40,np.abs(alongB)))*(1-sstep(200,420,np.abs(outB)))
        if biome=='canyon':
            # the canyon bridge art leaps a wide, deep gorge: the drop spans most of the bridge, walls stepping up beyond
            ch=np.maximum(ch,(1-sstep(halfB*0.55,halfB*0.85,np.abs(alongB)+12*F1))*(1-sstep(260,480,np.abs(outB))))
        N=N*(1-ch)+np.minimum(N,yr-depth*0.9)*ch
    # road corridor
    corr=cfg['width']/2+cfg.get('corr',3.5)
    # inside tunnels the visual terrain keeps its cover; the tunnel mesh fills a hole cut over the road
    hole=(tg=='tunnel')&(dist<cfg['width']/2+4.5)
    # the visible ground stays closed over the bore (the hill covers the tube); it opens only at the two portals
    tix=np.where(stag=='tunnel')[0]
    if len(tix):
        ends=np.array([[X[tix[0]],Z[tix[0]]],[X[tix[-1]],Z[tix[-1]]]])
        dend=np.min(np.hypot(GX[...,None]-ends[:,0],GZ[...,None]-ends[:,1]),axis=2)
        open_cut=hole&(dend<18)
    else:
        open_cut=hole
    tunc=(tg=='tunnel')&(dist<corr+cfg['blend'])
    H=np.where((dist<corr)&~tunc, yr-0.45, N)
    bl=sstep(corr,corr+cfg['blend'],dist)
    H=np.where((dist>=corr)&~br&~tunc, (yr-0.45)*(1-bl)+N*bl, H)
    # the corniche bridge in the art leaps a sea inlet: open water under the arches and out to sea beside it
    if biome=='coast':
        o_s=np.sign((X[idx]-cx)*R[idx,0]+(Z[idx]-cz)*R[idx,1])
        inlet=br&((side*o_s>-70.0)|(dist<cfg["width"]/2+3))&(dist<cfg["width"]/2+140)
        inlet=ndimage.binary_dilation(inlet,iterations=2)&(tg=='bridge')
        H=np.where(inlet&(dist>0.0), np.minimum(H, water-10+2*F1), H)
    # under the bridge deck the corridor is not supported
    H=np.where(br&(dist<corr+40), np.minimum(H, N), H)
    # protect: terrain never above road inside corridor
    H=np.where((dist<corr)&~tunc, np.minimum(H,yr-0.45), H)
    # Stelvio's tunnel is an avalanche gallery: built against the slope, open through arches on the valley side
    gal_open=np.zeros_like(dist,dtype=bool)
    if biome=='alpine':
        tix2=np.where(stag=='tunnel')[0]
        if len(tix2):
            tm=tix2[len(tix2)//2]
            def h_at(px,pz):
                ix=int(np.clip((px-x0)/CELL,0,nx-1)); iz=int(np.clip((pz-z0)/CELL,0,nz-1)); return N[iz,ix]
            up_s=1.0 if h_at(X[tm]+R[tm,0]*40,Z[tm]+R[tm,1]*40)>h_at(X[tm]-R[tm,0]*40,Z[tm]-R[tm,1]*40) else -1.0
            gal_open=tunc&(side*up_s<0)
            hole=hole&~((side*up_s<0)&(dist>cfg['width']/2+1.5))
    H=np.where(tunc&~gal_open, np.maximum(H, yr+9.0), H)
    H=np.where(gal_open, np.minimum(H, yr-0.6), H)
    # the art bores the tunnel through a massive rock outcrop, not a low mound: raise a broad, ledged hill over it
    if biome in ('canyon','forest','alpine','coast'):
        ti=np.where(stag=='tunnel')[0]
        if len(ti):
            dt,_=cKDTree(np.stack([X[ti],Z[ti]],1)).query(np.stack([GX.ravel(),GZ.ravel()],1)); dt=dt.reshape(nz,nx)
            ytun=Y[ti].mean()
            mass_h={'canyon':34,'forest':22,'alpine':40,'coast':30}[biome]+10*F1
            # the outcrop ends in a sheer face at each portal: no cutting runs on past the tunnel mouth
            t0,t1=ti[0],ti[-1]
            before=((t0-idx)%n); after=((idx-t1)%n)
            beyond=np.minimum(np.where(before<n//2,before,n),np.where(after<n//2,after,n))*d['step']
            inside=(idx>=t0)&(idx<=t1)
            beyond=np.where(inside,0,beyond)
            face=1-sstep(0,4,beyond)*(1-sstep(30,55,dist))
            mass=(ytun+mass_h)*(1-sstep(45,110,dt))*face
            if biome=='canyon':
                mass=np.round(mass/7.0)*7.0
            m_on=((1-sstep(45,110,dt))*face)>0.02
            if biome=='alpine':
                m_on=m_on&~(side*up_s<0)  # nothing over the open valley side of the gallery
            if biome=='coast':
                inl=np.sign(np.dot(np.array([cx,cz])-np.array([X[ti[len(ti)//2]],Z[ti[len(ti)//2]]]),R[ti[len(ti)//2]]))
                m_on=m_on&(side*inl>0)    # the sea side stays open, as in the art
            keep_road=(dist<corr+2)&~tunc
            H=np.where(m_on&~keep_road, np.maximum(H, mass*sstep(corr+2,corr+8,np.where(tunc,99,dist))+H*(1-sstep(corr+2,corr+8,np.where(tunc,99,dist)))), H)
    if water is not None and biome=='city':
        # the harbour basin comes right up to the waterfront barrier (a short sea wall), as in the art
        bas2=basin*sstep(corr+3,corr+10,dist)*(1-sstep(0.02,0.2,hill_keep))
        H=H*(1-bas2)+np.minimum(H,water-5)*bas2
        if not np.isscalar(quay_keep):
            H=H*(1-quay_keep)+(water+2.2)*quay_keep   # the container quay stands above the harbour
    # splat weights RGBA
    gyz,gyx=np.gradient(H,CELL); slope=np.sqrt(gyx**2+gyz**2)
    rel=H-yr
    Wt=np.zeros((nz,nx,4))
    s_rock=sstep(0.55,1.1,slope)
    if biome=='city':
        Wt[...,0]=sstep(40,90,dist)*(0.6+0.4*sstep(-0.5,0.5,F1))   # grass park
        Wt[...,1]=1-sstep(30,120,dist)*0.6                          # concrete
        Wt[...,2]=sstep(water-3,water+1.5,H)*(1-sstep(water+1.5,water+4,H))  # sand at shore
        # the drop's hillside and bank: dry grass and scrubby gravel, not paving
        hk=sstep(0.05,0.4,np.asarray(hill_keep)+bank_keep) if not np.isscalar(hill_keep) else 0
        Wt[...,0]=Wt[...,0]*(1-hk)+hk*1.0; Wt[...,1]=Wt[...,1]*(1-hk); Wt[...,3]=Wt[...,3]*(1-hk)+hk*(0.12+s_rock)
        if not np.isscalar(quay_keep):
            qk=sstep(0.3,0.8,quay_keep); Wt[...,0]*=(1-qk); Wt[...,1]=Wt[...,1]*(1-qk)+qk*1.5
    elif biome=='canyon':
        Wt[...,0]=1.0; Wt[...,1]=s_rock*1.5+sstep(6,20,rel); Wt[...,2]=sstep(-0.3,0.6,F1)*0.6*(1-s_rock)
    elif biome=='alpine':
        out_r=sstep(0.55,1.3,F1+0.6*F2)*sstep(cfg['width']/2+10,cfg['width']/2+40,dist)
        Wt[...,3]=1.2*(1-s_rock*0.9)*(1-out_r*0.8); Wt[...,1]=s_rock*1.4+out_r; Wt[...,2]=(dist<corr+6)*0.6; Wt[...,0]=0.05
    elif biome=='forest':
        # short grass on the verge, then needle-and-leaf forest floor under the trees (concept art)
        fl=sstep(corr+5,corr+20,dist)
        Wt[...,0]=(1-fl)*1.0+0.05; Wt[...,1]=s_rock*1.4; Wt[...,2]=fl*1.2*(1-s_rock); Wt[...,3]=sstep(0.2,1,F2)*0.45*(1-s_rock)
    else:
        Wt[...,0]=1.0; Wt[...,1]=s_rock*1.4+sstep(coast-40,coast-10,outC)+sstep(3,12,rel)*1.6*sstep(0.25,0.6,slope); Wt[...,2]=sstep(water-2,water+3,H)*(1-sstep(water+3,water+8,H)); Wt[...,3]=(1-sstep(corr,corr+6,dist))*0.7
    Wt/=Wt.sum(axis=2,keepdims=True)+1e-6
    os.makedirs(os.path.join(ROOT,'data','world'),exist_ok=True)
    H.astype('<f4').tofile(os.path.join(ROOT,'data','world',name+'_h.bin'))
    (Wt*255).astype(np.uint8).tofile(os.path.join(ROOT,'data','world',name+'_w.bin'))
    (hole.astype(np.uint8)+open_cut.astype(np.uint8)).tofile(os.path.join(ROOT,'data','world',name+'_m.bin'))
    # ---------------- far backdrop (mountains, mesas, distant coast) ----------------
    FC=70.0; FR=14000.0
    fx0=cx-FR; fz0=cz-FR; fn=int(2*FR/FC)+1
    fgx=fx0+np.arange(fn)*FC; fgz=fz0+np.arange(fn)*FC; FX,FZ=np.meshgrid(fgx,fgz)
    ix=np.clip((FX-x0)/CELL,0,nx-1); iz=np.clip((FZ-z0)/CELL,0,nz-1)
    edgeH=ndimage.map_coordinates(H,[iz.ravel(),ix.ravel()],order=1).reshape(fn,fn)
    ox=np.maximum(np.maximum(x0-FX,FX-x1),0); oz=np.maximum(np.maximum(z0-FZ,FZ-z1),0); out=np.hypot(ox,oz)
    inside=(ox==0)&(oz==0)
    G1=fbm(fn,fn,FC,[(5000,1.0),(2000,0.6),(800,0.35),(300,0.18)],seed+31)
    G2=fbm(fn,fn,FC,[(2500,1.0),(900,0.5)],seed+37)
    ridge=1-np.abs(fbm(fn,fn,FC,[(1800,1.0),(700,0.5),(300,0.25)],seed+41))/2.2
    ramp_o=sstep(0,1600,out)
    if biome=='alpine':
        # the art's peaks stand well back across the valley, about ten degrees above the road
        # broad massifs, not single spires: a high snow shoulder carrying several ridged summits, as in the art
        M=fbm(fn,fn,FC,[(7000,1.0),(3200,0.5)],seed+43)
        mass=sstep(-0.35,0.55,M)
        mtn=(450+800*mass+(600+900*mass)*np.clip(ridge,0,1)**2.2+240*G1)*sstep(900,5500,out)
        mtn=ndimage.gaussian_filter(mtn,0.9)  # no single-cell spikes on the 70 m backdrop grid
        FH=edgeH+np.maximum(mtn,0)
    elif biome=='canyon':
        F=(G1*0.6+G2*0.4)
        mesa=120*sstep(0.0,0.06,F)+90*sstep(0.45,0.5,F)+60*sstep(0.9,0.94,F)
        FH=edgeH+mesa*sstep(0,400,out)+6*G2
    elif biome=='forest':
        FH=edgeH+(200+340*np.clip(G1+0.6,0,None))*ramp_o   # layered forested ridges close the view, as in the drop art
    elif biome=='coast':
        fo=(FX-Cp[0])*oc[0]+(FZ-Cp[1])*oc[1]
        coast=np.interp((FX-Cp[0])*Ct[0]+(FZ-Cp[1])*Ct[1],coast_bins[0],coast_bins[1])
        # the art's bay: beyond the circuit the shore swings out to sea, so headlands close the view across the water
        alf=(FX-Cp[0])*Ct[0]+(FZ-Cp[1])*Ct[1]
        amid=0.5*(coast_bins[0][0]+coast_bins[0][-1]); ahalf=0.5*(coast_bins[0][-1]-coast_bins[0][0])
        swing=np.maximum(np.abs(alf-amid)-ahalf-250,0)
        shore=coast+swing*1.1
        land=(1-sstep(shore-150,shore+250,fo+300*G2))
        FH=edgeH*land+(water-60)*(1-land)
        FH+=land*(180+220*np.clip(G1+0.5,0,None))*sstep(0,1400,out)*sstep(coast-400,coast-1800,fo)
        # limestone headlands: high ground right up to their shore, falling to the sea in cliffs
        head=land*sstep(coast+150,coast+500,fo)
        FH+=head*(90+160*np.clip(G1+0.6,0,None))*sstep(shore+250,shore-200,fo)
        FH=np.where(land<0.5,np.minimum(FH,water-30),FH)
        # the circuit is a rocky promontory in the art: open water all round it, the nearest headlands kilometres off
        FH=np.where((~inside)&(out<2600),np.minimum(FH,water-30),FH)
        FH=np.where((~inside)&(out>=2600)&(out<3400),np.minimum(FH,water-30+(FH-water+30)*sstep(2600,3400,out)),FH)
    else:
        FH=edgeH+(60+90*np.clip(G1,0,None))*ramp_o
    # inside the detailed grid the coarse 70 m backdrop must sit under the lowest ground nearby, or it pokes
    # through steep drops and into tunnel bores cut under the raised rock
    Hmin=ndimage.minimum_filter(H,size=int(2*110/CELL)+1)
    edgeLo=ndimage.map_coordinates(Hmin,[iz.ravel(),ix.ravel()],order=1).reshape(fn,fn)
    FH=np.where(inside,edgeLo-6.0,FH)
    FH.astype('<f4').tofile(os.path.join(ROOT,'data','world',name+'_far.bin'))
    # ---------------- scenery ----------------
    rng=np.random.default_rng(seed+99)
    def hat(px,pz):
        ix=np.clip(((px-x0)/CELL).astype(int),0,nx-1); iz=np.clip(((pz-z0)/CELL).astype(int),0,nz-1)
        return H[iz,ix], dist[iz,ix], tg[iz,ix], outB[iz,ix], slope[iz,ix]
    def scatter(count,mind,maxd,maxslope=9,minh=-1e9,pool=4,maxh=1e9):
        px=rng.uniform(x0+50,x1-50,count*pool); pz=rng.uniform(z0+50,z1-50,count*pool)
        h,ds,t_,ob,sl=hat(px,pz)
        ok=(ds>mind)&(ds<maxd)&(sl<maxslope)&(h>minh)&(h<maxh)&(t_!='tunnel')
        px,pz,h=px[ok][:count],pz[ok][:count],h[ok][:count]
        return [[round(float(a),2),round(float(c),2),round(float(b),2),round(float(rng.uniform(0,6.283)),3),round(float(rng.uniform(0.75,1.3)),3)] for a,b,c in zip(px,pz,h)]
    S={}
    if biome=='city':
        # skyline: blocks beyond the water / inland, dense cluster
        B=[]
        sky_c=Bp+o*(coast+380)+Bt*rng.uniform(-100,100)
        for k in range(160):
            r=abs(rng.normal(0,260)); a=rng.uniform(0,2*math.pi)
            px=sky_c[0]+math.cos(a)*r*1.6; pz=sky_c[1]+math.sin(a)*r
            hgt=float(np.clip(rng.lognormal(4.2,0.5)*(1.6-min(r,500)/500),25,260))
            B.append([round(px,1),float(water-3.0),round(pz,1),round(float(rng.uniform(0,0.3)),3),round(float(rng.uniform(18,45)),1),round(hgt,1),round(float(rng.uniform(18,45)),1),int(rng.integers(0,3))])
        # mid-rise blocks on land around the circuit
        # the art keeps the circuit open: grandstands, marina and water beside the road, the towers set well back
        pts=scatter(900,120,420,0.3,minh=-1,pool=12)
        bri=np.where(stag=='bridge')[0]
        for p in pts[:340]:
            if len(bri) and np.min(np.hypot(X[bri]-p[0],Z[bri]-p[2]))<260: continue  # the bridge crosses open water
            hgt=float(rng.uniform(12,70))
            B.append([p[0],p[1]-1,p[2],p[3],round(float(rng.uniform(14,32)),1),round(hgt,1),round(float(rng.uniform(14,32)),1),int(rng.integers(0,3))])
        S['building']=B
        # cranes along the sea edge
        S['crane']=[]
        for k in range(6):
            p=Bp+o*(coast-8)+Bt*(-260+k*85+rng.uniform(-10,10))
            S['crane'].append([round(float(p[0]),1),float(water+1),round(float(p[1]),1),round(float(math.atan2(o[0],o[1])),3),1.0])
        # yachts in the marina channel
        S['yacht']=[]
        for k in range(46):
            p=Bp+o*rng.uniform(20,coast+150)+Bt*rng.uniform(-halfB+40,halfB-40)
            h_,ds,_,_,_=hat(np.array([p[0]]),np.array([p[1]]))
            if h_[0]<water-1 and ds[0]>30:
                S['yacht'].append([round(float(p[0]),1),float(water),round(float(p[1]),1),round(float(math.atan2(Bt[0],Bt[1])+rng.normal(0,0.1)),3),round(float(rng.uniform(0.7,1.4)),2)])
        # the marina art: rows of moored yachts and sailboats just past the barrier
        for tg_,(mi_,ms_) in marina_side.items():
            for k in range(70):
                j=int(mi_[0]+rng.uniform(-30,len(mi_)+30))%n
                off=rng.choice([38,60,82,104,126])+rng.uniform(-3,3)
                p=np.array([X[j],Z[j]])+R[j]*ms_*off
                h_,ds,_,_,_=hat(np.array([p[0]]),np.array([p[1]]))
                if h_[0]<water-1 and ds[0]>24:
                    S.setdefault('sailboat',[])
                    (S['sailboat'] if rng.random()<0.4 else S['yacht']).append([round(float(p[0]),1),float(water),round(float(p[1]),1),round(float(math.atan2(R[j][0]*ms_,R[j][1]*ms_)+rng.normal(0,0.05)),3),round(float(rng.uniform(0.8,1.5)),2)])
        S['tree_palm']=scatter(120,16,60,0.2,minh=water+1)
        # a row of palms behind the inner wall of the marina straight, as in the art
        for tg_,(mi_,ms_) in marina_side.items():
            for j in range(int(mi_[0])-20,int(mi_[-1])+20,9):
                j%=n
                for off in (17.0,27.0):
                    p=np.array([X[j],Z[j]])-R[j]*ms_*(off+rng.uniform(-1.5,1.5))+T[j]*rng.uniform(-3,3)
                    h_,ds,t_,_,_=hat(np.array([p[0]]),np.array([p[1]]))
                    if h_[0]>water+0.5 and ds[0]>14 and t_[0]!='tunnel':
                        S['tree_palm'].append([round(float(p[0]),2),round(float(h_[0]),2),round(float(p[1]),2),round(float(rng.uniform(0,6.283)),3),round(float(rng.uniform(0.9,1.25)),3)])
        if not np.isscalar(hill_keep):
            # scrub and dry bushes over the drop's hillside, as in the art
            hb=[]
            for k in range(600000):
                if len(hb)>=6000: break
                px=rng.uniform(x0+20,x1-20); pz=rng.uniform(z0+20,z1-20)
                ix_=int((px-x0)/CELL); iz_=int((pz-z0)/CELL)
                if (hill_keep+bank_keep)[iz_,ix_]<0.3 or dist[iz_,ix_]<cfg['width']/2+5: continue
                if dist[iz_,ix_]>160 and rng.random()<0.7: continue   # thickest near the road, where the art looks
                hb.append([round(px,2),round(float(hat(np.array([px]),np.array([pz]))[0][0]),2),round(pz,2),round(float(rng.uniform(0,6.283)),3),round(float(rng.uniform(1.0,2.4)),3)])
            # photo-scanned shrubs make up most of the scrub, as in the art; a few dry bushes between them
            S['bush_dry']=[]
            for j_,k_ in enumerate(('scrub_a','scrub_b','scrub_c')):
                S[k_]=[[t[0],t[1],t[2],t[3],round(t[4]*3.2,3)] for t in hb[900+j_:5400:3]]
            # a few umbrella pines among the scrub
            S['tree_pine_med']=[[t[0],t[1],t[2],t[3],round(0.7+t[4]*0.25,3)] for t in hb[5400:5520]]
        # second skyline across the water from the waterfront bend, as seen in the art
        wi=min(1345,n-1); Pw=np.array([X[wi],Z[wi]])
        for sgn in (1,-1):
            q=Pw+R[wi]*sgn*80
            if hat(np.array([q[0]]),np.array([q[1]]))[0][0]<water: break
        dirw=R[wi]*sgn
        # the waterfront art looks back across the harbour at a dense skyline: fill the camera's view
        # (still-shot camera at this bend looks along (-0.165, 0.976); these x,z match the game world)
        vd=np.array([-0.165,0.976]); vd/=np.linalg.norm(vd); vn=np.array([-vd[1],vd[0]])
        def hall(c):
            # ground height anywhere: the detailed grid near the circuit, the far backdrop beyond it
            if x0+8<c[0]<x1-8 and z0+8<c[1]<z1-8:
                return float(hat(np.array([c[0]]),np.array([c[1]]))[0][0])
            fi=int(np.clip((c[0]-fx0)/FC,0,fn-1)); fj=int(np.clip((c[1]-fz0)/FC,0,fn-1))
            return float(FH[fj,fi])
        # in the art the harbour opens out behind the barrier: nothing tall stands on the near side of the water,
        # so clear the view cone of the generic blocks first
        keep=[]
        for bb in S['building']:
            rel=np.array([bb[0],bb[2]])-Pw; pr=float(rel@vd); la=abs(float(rel@vn))
            if 0<pr<820 and la<pr*0.85+90: continue
            keep.append(bb)
        print('view cone cleared',len(S['building'])-len(keep))
        S['building']=keep
        # a low waterfront along the far shore: the convention hall, marina offices, hotels
        put=0
        for k in range(3000):
            if put>=46: break
            dd=rng.uniform(560,820); lat=rng.normal(0,dd*0.42)
            c=Pw+vd*dd+vn*lat
            hh=hall(c)
            if hh<water+0.5: continue
            S['building'].append([round(float(c[0]),1),hh-2.0,round(float(c[1]),1),round(float(rng.uniform(-0.15,0.15)),3),round(float(rng.uniform(26,70)),1),round(float(rng.uniform(9,30)),1),round(float(rng.uniform(20,40)),1),int(rng.integers(0,3))])
            put+=1
        # then the towers, well back across the water and climbing toward the middle, slender and of mixed heights
        put=0
        for k in range(6000):
            if put>=230: break
            dd=rng.uniform(820,1800); lat=rng.normal(0,240+dd*0.22)
            c=Pw+vd*dd+vn*lat
            hh=hall(c)
            if hh<water+0.5: continue
            core=np.exp(-(lat/(380+dd*0.1))**2)
            hgt=float(np.clip(rng.lognormal(4.25,0.45)*(0.75+0.9*core)*(0.8+0.4*min((dd-820)/700,1.0)),30,330))
            wd=float(rng.uniform(16,34)) if hgt>110 else float(rng.uniform(22,48))
            S['building'].append([round(float(c[0]),1),hh-3.0,round(float(c[1]),1),round(float(rng.uniform(0,0.3)),3),round(wd,1),round(hgt,1),round(wd*float(rng.uniform(0.8,1.25)),1),int(rng.integers(0,3))])
            put+=1
        print('waterfront view skyline',put,Pw)
        for k in range(110):
            c=Pw+dirw*rng.uniform(520,900)+T[wi]*rng.normal(0,260)
            hh=hat(np.array([c[0]]),np.array([c[1]]))[0][0]
            hgt=float(np.clip(rng.lognormal(4.3,0.5),30,240))
            rel=c-Pw; pr=float(rel@vd)
            if 0<pr<820 and abs(float(rel@vn))<pr*0.85+90: continue
            S['building'].append([round(float(c[0]),1),float(max(hh,water)-3.0),round(float(c[1]),1),round(float(rng.uniform(0,0.3)),3),round(float(rng.uniform(18,42)),1),round(hgt,1),round(float(rng.uniform(18,42)),1),int(rng.integers(0,3))])
        # the art never has a tower beside the road: grandstands, fences and water line the circuit, the skyline stands back
        P2=np.stack([X,Z],1); bri=np.where(stag=='bridge')[0]; tun=np.where(stag=='tunnel')[0]
        def open_ok(bb):
            q=np.array([bb[0],bb[2]])
            if x0+8<q[0]<x1-8 and z0+8<q[1]<z1-8 and float(hat(np.array([q[0]]),np.array([q[1]]))[0][0])<water+0.3: return False  # never standing in the water
            if np.min(np.hypot(*(P2-q).T))<90+0.5*max(bb[4],bb[6]): return False
            if len(bri) and np.min(np.hypot(*(P2[bri]-q).T))<300: return False   # the bridge spans open harbour
            if len(tun) and np.min(np.hypot(*(P2[tun[-1]:tun[-1]+60]-q).T))<200: return False  # the view out of the tunnel is harbour and bridge
            return True
        nb=len(S['building']); S['building']=[bb for bb in S['building'] if open_ok(bb)]
        print('buildings kept clear of the circuit',nb-len(S['building']))
        if drop_frame is not None:
            # the drop art's container port: stacked boxes in blocks, sheds along the back of the quay, cranes at the water
            dm_,os_=drop_frame; tq=T[dm_]; oq=R[dm_]*os_; P0=np.array([X[dm_],Z[dm_]])
            rot_=float(math.atan2(-tq[1],tq[0]))
            def qat(q):
                ix_=int(np.clip((q[0]-x0)/CELL,0,nx-1)); iz_=int(np.clip((q[1]-z0)/CELL,0,nz-1)); return float(quay_keep[iz_,ix_])
            S['container']=[]
            for a in np.arange(-260,260,13.2):
                if int((a+260)//80)%3==2: continue   # roads between the blocks
                for c in np.arange(120,270,2.6):
                    if int((c-120)//18)%2==1 and (c-120)%18>13: continue
                    q=P0+tq*a+oq*c
                    if qat(q)<0.95: continue
                    lv=int(rng.choice([0,1,1,2,2,3,3,4]))
                    for l in range(lv):
                        S['container'].append([round(float(q[0]),2),round(float(water+2.2+1.3+2.6*l),2),round(float(q[1]),2),rot_,1.0,int(rng.integers(0,7))])
            for k in range(6):
                q=P0+tq*(-230+k*90+rng.uniform(-8,8))+oq*rng.uniform(96,104)
                if qat(q)<0.9: continue
                S['building'].append([round(float(q[0]),1),float(water+2.0),round(float(q[1]),1),rot_,round(float(rng.uniform(45,70)),1),round(float(rng.uniform(8,13)),1),round(float(rng.uniform(20,28)),1),int(rng.integers(0,3)),1])
            for k in range(4):
                q=P0+tq*(-180+k*120+rng.uniform(-10,10))+oq*285
                S['crane'].append([round(float(q[0]),1),float(water+2.2),round(float(q[1]),1),round(float(math.atan2(oq[0],oq[1])),3),1.0])
            print('port containers',len(S['container']))
        # the tallest blocks become stepped towers with crowns, as in the art's skyline
        tw=[b for b in S['building'] if b[5]>70 and (int(b[0]*7+b[2]*3)%10)<7]
        S['tower']=tw; tws=set(id(b) for b in tw)
        S['building']=[b for b in S['building'] if id(b) not in tws]
        print('towers',len(tw))
    elif biome=='canyon':
        # red boulders and sparse olive scrub right up to the verge, as in the art
        # only on ground flat enough to rest on, seated at the lowest point under them (none perched on a crest)
        S['rock']=scatter(700,9,45,1.1,pool=60)+scatter(900,45,500,1.1,pool=8)
        _Hlo=ndimage.minimum_filter(H,size=3)
        for r_ in S['rock']:
            ix_=int(np.clip((r_[0]-x0)/CELL,0,nx-1)); iz_=int(np.clip((r_[2]-z0)/CELL,0,nz-1)); r_[1]=round(float(_Hlo[iz_,ix_]),2)
        S['bush_dry']=scatter(900,9,140,0.5,pool=20)+scatter(400,140,400,0.5)
        # the drop art looks over a bare rim into the gorge: nothing stands between the barrier and the far wall
        di_=np.where(stag=='drop')[0]
        if len(di_):
            dm_=di_[len(di_)//2]; os_=-np.sign(np.dot(np.array([cx,cz])-np.array([X[dm_],Z[dm_]]),R[dm_]))
            def off_rim(t):
                dd,ii=tree.query([t[0],t[2]])
                near=1-abs(((ii-dm_+n//2)%n)-n//2)/220.0
                sd=(t[0]-X[ii])*R[ii,0]+(t[2]-Z[ii])*R[ii,1]
                return not (near>0 and sd*os_>0 and dd<460)
            for k_ in ('rock','bush_dry'):
                S[k_]=[t for t in S[k_] if off_rim(t)]
        # the natural arch in the art stands in the canyon wall on the left of the hairpin view
        hi=min(456,len(X)-1); vd=-T[hi]; ang=math.radians(float(os.environ.get('ARCH_ANG','8'))); rr=float(os.environ.get('ARCH_R','200'))
        ad=np.array([vd[0]*math.cos(ang)-vd[1]*math.sin(ang), vd[0]*math.sin(ang)+vd[1]*math.cos(ang)])
        ap=np.array([X[hi],Z[hi]])+ad*rr
        ah=hat(np.array([ap[0]]),np.array([ap[1]]))[0][0]
        S['arch']=[[round(float(ap[0]),1),float(ah)-3.0,round(float(ap[1]),1),round(float(math.atan2(ad[0],ad[1])),3),1.0]]
        S['mesa']=[]
        for k in range(18):
            a=rng.uniform(0,2*math.pi); r=rng.uniform(900,1600)
            S['mesa'].append([round(cx+math.cos(a)*r,1),0.0,round(cz+math.sin(a)*r,1),round(float(rng.uniform(0,6.28)),2),round(float(rng.uniform(0.7,1.5)),2)])
    elif biome=='alpine':
        # above the tree line like the concept art: pines only in the low valley pockets, bare rock and snow elsewhere
        _hs=hat(rng.uniform(x0+50,x1-50,4000),rng.uniform(z0+50,z1-50,4000))[0]
        S['tree_pine']=scatter(500,30,600,0.6,maxh=float(np.percentile(_hs,18)),pool=30)
        # boulders sit on the snow, never hanging off a steep bank: keep them to moderate slopes and seat them on the low side
        # dark firs on the valley floor below the drop give the depth its scale, as in the art
        di_=np.where(stag=='drop')[0]
        if len(di_):
            vf=[t for t in scatter(4000,60,700,1.2,pool=6) if t[1]<float(np.median(Y))-50]
            S['tree_pine']+=vf[:1200]
        S['rock']=scatter(900,10,500,0.9,pool=8)
        _Hlo=ndimage.minimum_filter(H,size=3)
        for r_ in S['rock']:
            ix_=int(np.clip((r_[0]-x0)/CELL,0,nx-1)); iz_=int(np.clip((r_[2]-z0)/CELL,0,nz-1)); r_[1]=round(float(_Hlo[iz_,ix_]),2)
    elif biome=='forest':
        # old-growth a few metres back from the verge, as in the concept art, thinning further out
        S['tree_redwood']=[t for i,t in enumerate(scatter(2200,13,45,1.8,pool=160)) if i%5 not in (1,3)]+scatter(2600,45,520,1.6)
        # the art's forest has no open hillsides: firs fill the slopes out to the ridges
        S['tree_pine']=scatter(2000,10,160,1.4,pool=60)+scatter(3000,160,700,1.5,pool=20)
        S['fern']=scatter(11000,5,50,1.6,pool=220)+scatter(3000,50,120,1.6,pool=60)
        S['rock']=scatter(200,9,200,9)
        # keep the valley below the drop section open, so the art's view over the treetops to the far ridges exists
        di=np.where(stag=='drop')[0]
        if len(di):
            dmid=di[len(di)//2]
            out_s=-np.sign(np.dot(np.array([cx,cz])-np.array([X[dmid],Z[dmid]]),R[dmid]))
            def in_view(t):
                dd,ii=tree.query([t[0],t[2]])
                near=1-abs(((ii-dmid+n//2)%n)-n//2)/200.0
                sd=(t[0]-X[ii])*R[ii,0]+(t[2]-Z[ii])*R[ii,1]
                return near>0.15 and sd*out_s>0 and dd<260
            for k in ('tree_redwood','tree_pine'):
                S[k]=[t for j,t in enumerate(S[k]) if not in_view(t) or j%9==0]
    else:
        # cypress and limestone close to the corniche road, as in the art
        S['tree_cypress']=scatter(220,16,40,1.6,minh=water+4,pool=60)+scatter(700,40,320,1.3,minh=water+10,pool=30)
        S['tree_pine_med']=scatter(800,10,420,1.4,minh=water+10,pool=30)
        S['bush_dry']=scatter(2200,8,220,1.5,minh=water+8,pool=40)
        # village houses on gentle land inland
        V=[]
        # the chicane art: pastel houses terraced up the hillside right above the road, facing the sea
        ci=np.where(stag=='chicane')[0]
        if len(ci):
            cm=ci[len(ci)//2]
            for j in range(cm-80,cm+80,3):
                jj=j%n; rr=R[jj]
                inl=np.sign(np.dot(np.array([cx,cz])-np.array([X[jj],Z[jj]]),rr))
                for row in range(4):
                    if rng.random()<0.25: continue
                    off=cfg['width']/2+16+row*14+rng.uniform(-1.5,1.5)
                    px=X[jj]+rr[0]*inl*off; pz=Z[jj]+rr[1]*inl*off
                    if min(math.hypot(px-q[0],pz-q[2]) for q in V) < 9.5 if V else False: continue
                    h_=hat(np.array([px]),np.array([pz]))
                    if h_[1][0] < cfg['width']/2+12: continue
                    yaw=math.atan2(-rr[0]*inl,-rr[1]*inl)
                    V.append([round(float(px),1),round(float(h_[0][0])-0.6,2),round(float(pz),1),round(yaw,2),round(float(rng.uniform(8,11)),1),round(float(rng.uniform(6.5,10)),1),round(float(rng.uniform(7,9.5)),1),int(rng.integers(0,4))])
        S['house']=V
        # nothing grows on the sea side of the corniche: the wall drops straight to the water in the art
        def landward(t):
            dd,ii=tree.query([t[0],t[2]])
            o_=np.sign((X[ii]-cx)*R[ii,0]+(Z[ii]-cz)*R[ii,1])
            sd=(t[0]-X[ii])*R[ii,0]+(t[2]-Z[ii])*R[ii,1]
            return not (sd*o_>0 and dd>cfg['width']/2+3)
        for k_ in ('tree_cypress','tree_pine_med','bush_dry'):
            S[k_]=[t for t in S[k_] if landward(t)]
        S['rock']=scatter(350,8,60,9,minh=water+2,pool=40)+scatter(200,60,300,9)
        if 'ISLAND' in dir() or 'ISLAND' in globals():
            ic_=ISLAND
            for k_ in range(26):
                a_=rng.uniform(0,6.283); r_=rng.uniform(0,30)
                px=ic_[0]+math.cos(a_)*r_; pz=ic_[1]+math.sin(a_)*r_
                h_=hat(np.array([px]),np.array([pz]))[0][0]
                if h_>water+6: S['tree_pine_med'].append([round(px,1),round(float(h_),1),round(pz,1),round(float(rng.uniform(0,6.28)),2),round(float(rng.uniform(0.7,1.1)),2)])
            for k_ in range(40):
                a_=rng.uniform(0,6.283); r_=rng.uniform(25,55)
                px=ic_[0]+math.cos(a_)*r_; pz=ic_[1]+math.sin(a_)*r_
                h_=hat(np.array([px]),np.array([pz]))[0][0]
                S['rock'].append([round(px,1),round(float(max(h_,water-1)),1),round(pz,1),round(float(rng.uniform(0,6.28)),2),round(float(rng.uniform(2.0,5.0)),2)])
        # boats out on the bay, as in the art
        S['yacht']=[]
        for k in range(400):
            if len(S['yacht'])>=34: break
            px=rng.uniform(x0+50,x1-50); pz=rng.uniform(z0+50,z1-50)
            h_,ds,_,_,_=hat(np.array([px]),np.array([pz]))
            if h_[0]<water-4 and ds[0]>90:
                S['yacht'].append([round(float(px),1),float(water),round(float(pz),1),round(float(rng.uniform(0,6.28)),3),round(float(rng.uniform(0.7,1.5)),2)])
    start=int(len([s for s in seg if s==0])*0.35)
    meta={'far':{'x0':fx0,'z0':fz0,'cell':FC,'n':fn},'id':name,'biome':biome,'width':cfg['width'],'water':cfg['water'],'x0':x0,'z0':z0,'cell':CELL,'nx':nx,'nz':nz,'start':start,'scenery':S}
    json.dump(meta,open(os.path.join(ROOT,'data','world',name+'.json'),'w'),separators=(',',':'))
    # preview
    from PIL import Image
    v=(H-np.percentile(H,1))/(np.percentile(H,99)-np.percentile(H,1)+1e-6)
    img=np.dstack([v,v,v]); 
    if water is not None: img[H<water]=[0.1,0.3,0.6]
    img[dist<cfg['width']/2]=[1,0.2,0.2]
    Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8)).resize((nx//2,nz//2)).save('/home/user/sheets/terrain_%s.png'%name)
    print(name,biome,'grid',nx,nz,'H',round(float(H.min()),1),round(float(H.max()),1),{k:len(v) for k,v in S.items()})
