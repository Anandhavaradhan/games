"""Procedural, tileable PBR textures for Apex Horizon 170 (CC0, generated here).
Run: python3 tools/gen_textures.py  -> assets/tex/*.png|jpg"""
import os, numpy as np
from PIL import Image
from scipy import ndimage
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','tex')
N=1024
def tnoise(n,beta,seed,aniso=(1,1)):
    rng=np.random.default_rng(seed); f=np.fft.fftfreq(n)
    fx,fy=np.meshgrid(f*aniso[0],f*aniso[1]); r=np.sqrt(fx**2+fy**2); r[0,0]=1
    amp=r**(-beta/2); amp[0,0]=0
    sp=amp*np.exp(1j*rng.uniform(0,2*np.pi,(n,n)))
    img=np.real(np.fft.ifft2(sp)); return (img-img.mean())/img.std()
def band(n,lo,hi,seed):
    """band-limited tileable noise between frequencies lo..hi (cycles per tile)"""
    rng=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n
    fx,fy=np.meshgrid(f,f); r=np.sqrt(fx**2+fy**2)
    m=((r>=lo)&(r<=hi)).astype(float)
    img=np.real(np.fft.ifft2(m*np.exp(1j*rng.uniform(0,2*np.pi,(n,n)))))
    return (img-img.mean())/(img.std()+1e-9)
def norm01(a): return (a-a.min())/(a.max()-a.min()+1e-9)
def nmap(h,strength):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*0.5*strength; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*0.5*strength
    n=np.dstack([-dx,dy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
    return ((n*0.5+0.5)*255).astype(np.uint8)
def lerpc(a,b,t): t=t[...,None]; return a*(1-t)+b*t
def save(name,alb,h,strength,rough,emit=None):
    alb=np.clip(alb,0,1)
    Image.fromarray((alb*255).astype(np.uint8)).save(os.path.join(OUT,name+'_alb.jpg'),quality=92)
    Image.fromarray(nmap(h,strength)).save(os.path.join(OUT,name+'_nrm.png'))
    Image.fromarray((np.clip(rough,0,1)*255).astype(np.uint8)).save(os.path.join(OUT,name+'_rgh.jpg'),quality=90)
    if emit is not None: Image.fromarray((np.clip(emit,0,1)*255).astype(np.uint8)).save(os.path.join(OUT,name+'_emi.jpg'),quality=90)
    print('wrote',name)
C=lambda *v: np.array(v,float)
yy,xx=np.mgrid[0:N,0:N]/N
# --- red sandstone with strata ---
w=tnoise(N,3.2,1); f=tnoise(N,2.2,2); g=band(N,60,200,3)
strata=np.sin((yy*14+w*0.18)*2*np.pi)*0.5+np.sin((yy*37+w*0.25)*2*np.pi)*0.25
t=norm01(strata+0.35*f)
alb=lerpc(C(0.55,0.22,0.11),C(0.78,0.43,0.24),t); alb=lerpc(alb,C(0.42,0.17,0.09),norm01(-f)**3)
alb*=(0.88+0.12*norm01(g))[...,None]
h=strata*0.6+f*0.8+g*0.12; save('rock_red',alb,h,6.0,0.85+0.1*norm01(g))
# --- alpine granite ---
f=tnoise(N,2.4,11); r=1-np.abs(band(N,4,24,12)); g=band(N,80,300,13)
cr=np.clip((r-0.75)*4,0,1)
t=norm01(f)
alb=lerpc(C(0.36,0.37,0.38),C(0.56,0.56,0.55),t); alb=lerpc(alb,C(0.18,0.18,0.19),cr)
alb*=(0.85+0.15*norm01(g))[...,None]; alb[...,2]*=1.03
h=f*0.8-cr*1.2+g*0.15; save('rock_gray',alb,h,7.0,0.8+0.15*norm01(g))
# --- pale limestone (Mediterranean cliffs / walls) ---
f=tnoise(N,2.6,21); g=band(N,40,180,22); r=np.clip((np.abs(band(N,3,14,23))<0.08)*1.0,0,1)
alb=lerpc(C(0.70,0.64,0.54),C(0.86,0.81,0.71),norm01(f)); alb=lerpc(alb,C(0.52,0.47,0.40),ndimage.gaussian_filter(r,1.2,mode='wrap'))
alb*=(0.9+0.1*norm01(g))[...,None]
h=f*0.7+g*0.2-r*0.8; save('rock_lime',alb,h,5.0,0.75+0.15*norm01(g))
# --- snow ---
f=tnoise(N,2.8,31); g=band(N,150,400,32)
alb=lerpc(C(0.83,0.86,0.92),C(0.97,0.98,1.0),norm01(f)); alb+= (g>2.6)[...,None]*0.04
h=f*0.6+g*0.05; save('snow',alb,h,3.0,0.55+0.1*norm01(f))
# --- desert red sand / dust ---
f=tnoise(N,2.4,41); rp=np.sin((xx*30+yy*8+tnoise(N,3,42)*0.15)*2*np.pi); g=band(N,200,480,43)
alb=lerpc(C(0.66,0.36,0.20),C(0.82,0.52,0.32),norm01(f)); alb*=(0.93+0.07*norm01(g))[...,None]
h=f*0.3+rp*0.25+g*0.2; save('sand_red',alb,h,3.0,0.92+0*f)
# --- beach sand ---
f=tnoise(N,2.4,51); g=band(N,200,480,52)
alb=lerpc(C(0.72,0.65,0.50),C(0.88,0.82,0.67),norm01(f)); alb*=(0.92+0.08*norm01(g))[...,None]
h=f*0.3+g*0.25; save('sand_beach',alb,h,3.0,0.9+0*f)
# --- forest floor: needles, moss, soil ---
f=tnoise(N,2.2,61); m=norm01(tnoise(N,3.0,62)); nd=band(N,120,400,63); nd2=tnoise(N,1.2,64,aniso=(6,1))
alb=lerpc(C(0.20,0.12,0.07),C(0.36,0.22,0.12),norm01(nd2)); alb=lerpc(alb,C(0.17,0.30,0.08),np.clip((m-0.5)*3,0,1))
alb*=(0.8+0.2*norm01(nd))[...,None]
h=nd2*0.4+nd*0.3+f*0.4; save('forest_floor',alb,h,5.0,0.9+0*f)
# --- dry Mediterranean grass ---
f=tnoise(N,2.4,71); m=norm01(tnoise(N,3.0,72)); gb=tnoise(N,1.0,73,aniso=(1,5))
alb=lerpc(C(0.47,0.42,0.22),C(0.62,0.56,0.32),norm01(gb)); alb=lerpc(alb,C(0.30,0.34,0.16),np.clip((m-0.55)*3,0,1))
h=gb*0.5+f*0.3; save('dry_grass',alb,h,4.0,0.9+0*f)
# --- dirt ---
f=tnoise(N,2.2,81); g=band(N,100,400,82)
alb=lerpc(C(0.28,0.21,0.15),C(0.45,0.36,0.27),norm01(f)); alb*=(0.85+0.15*norm01(g))[...,None]
h=f*0.5+g*0.3; save('dirt',alb,h,5.0,0.9+0*f)
# --- redwood bark (vertical fibres) ---
fb=tnoise(N,1.6,91,aniso=(1,10)); f=tnoise(N,2.6,92); fi=band(N,30,90,93)
alb=lerpc(C(0.26,0.11,0.06),C(0.55,0.27,0.15),norm01(fb+0.3*f)); alb*=(0.85+0.15*norm01(fi))[...,None]
h=fb*1.0+f*0.3; save('bark',alb,h,9.0,0.9+0*f)
# --- stone masonry wall (voronoi blocks) ---
rng=np.random.default_rng(101); nb=70
cx=[];cy=[]
for r_ in range(9):
    for c_ in range(8):
        cx.append((c_+0.5+(r_%2)*0.5+rng.uniform(-0.18,0.18))/8); cy.append((r_+0.5+rng.uniform(-0.15,0.15))/9)
cx=np.array(cx)%1; cy=np.array(cy)%1
P=np.stack([xx.ravel(),yy.ravel()],1)
d1=np.full(P.shape[0],9.0); d2=np.full(P.shape[0],9.0); idx=np.zeros(P.shape[0],int)
for k,(a,b) in enumerate(zip(cx,cy)):
    for ox in (-1,0,1):
        for oy in (-1,0,1):
            dd=np.sqrt(((P[:,0]-a-ox)*1.0)**2+((P[:,1]-b-oy)*1.15)**2)
            m=dd<d1; d2=np.where(m,d1,np.minimum(d2,dd)); idx=np.where(m,k,idx); d1=np.where(m,dd,d1)
edge=(d2-d1).reshape(N,N); tone=rng.uniform(0,1,len(cx))[idx].reshape(N,N)
mort=np.clip(1-edge/0.012,0,1); f=tnoise(N,2.4,102)
alb=lerpc(C(0.55,0.50,0.43),C(0.76,0.70,0.60),np.clip(tone*0.7+0.3*norm01(f),0,1)); alb=lerpc(alb,C(0.42,0.40,0.36),mort)
h=-mort*1.0+np.clip(edge*8,0,1)*0.5+f*0.15; save('stone_wall',alb,h,10.0,0.85+0*f)
# --- carbon fibre twill ---
M=256; y,x=np.mgrid[0:M,0:M]; s=16
wx=(x//s+y//s)%4<2
fib=np.where(wx,np.sin((x%s)/s*np.pi),np.sin((y%s)/s*np.pi))
alb=np.dstack([0.05+0.05*fib]*3); alb[...,2]+=0.006
Image.fromarray((alb*255).astype(np.uint8)).resize((512,512)).save(os.path.join(OUT,'carbon_alb.jpg'),quality=94)
h=np.where(wx,fib,-fib)*0.5
Image.fromarray(nmap(h,2.0)).resize((512,512)).save(os.path.join(OUT,'carbon_nrm.png'))
# --- water waves normal (tileable) ---
h=band(N,6,20,111)*0.6+band(N,20,60,112)*0.3+band(N,60,160,113)*0.1
Image.fromarray(nmap(h,6.0)).save(os.path.join(OUT,'water_nrm.png'))
# --- chain-link fence (alpha) ---
M=128; y,x=np.mgrid[0:M,0:M]/M
d=np.minimum(np.abs(((x+y)*4)%1-0.5),np.abs(((x-y)*4)%1-0.5))
a=np.clip(1-(d-0.0)/0.06,0,1)
img=np.dstack([np.full((M,M),0.55),np.full((M,M),0.57),np.full((M,M),0.6),a])
Image.fromarray((img*255).astype(np.uint8),'RGBA').save(os.path.join(OUT,'fence.png'))
# --- building facades (glass curtain wall + concrete grid), with night emission ---
for k,(base,glass,frame) in enumerate([(C(0.25,0.33,0.42),C(0.32,0.42,0.52),C(0.55,0.58,0.6)),(C(0.62,0.60,0.56),C(0.18,0.22,0.28),C(0.70,0.68,0.64)),(C(0.12,0.14,0.18),C(0.15,0.2,0.3),C(0.35,0.37,0.4))]):
    M=512; y,x=np.mgrid[0:M,0:M]
    cols=8; rows=16; cw=M//cols; rh=M//rows
    fx=(x%cw)/cw; fy=(y%rh)/rh
    win=((fx>0.12)&(fx<0.92)&(fy>0.18)&(fy<0.88)) if k!=0 else ((fx>0.04)&(fy>0.08))
    rng=np.random.default_rng(200+k)
    cell=rng.uniform(0,1,(rows,cols)); lit=(cell>0.55)[y//rh,x//cw]
    sky=np.clip(1-y/M,0,1)[...,None]
    alb=np.where(win[...,None],glass+0.10*sky*(cell[y//rh,x//cw][...,None]-0.5),frame)
    emit=np.where((win&lit)[...,None],C(1.0,0.86,0.6)*(0.6+0.4*cell[y//rh,x//cw][...,None]),0)
    rough=np.where(win,0.08,0.7)
    Image.fromarray((np.clip(alb,0,1)*255).astype(np.uint8)).save(os.path.join(OUT,f'facade{k}_alb.jpg'),quality=92)
    Image.fromarray((np.clip(emit,0,1)*255).astype(np.uint8)).save(os.path.join(OUT,f'facade{k}_emi.jpg'),quality=90)
    Image.fromarray((rough*255).astype(np.uint8)).save(os.path.join(OUT,f'facade{k}_rgh.jpg'),quality=90)
print('done')
