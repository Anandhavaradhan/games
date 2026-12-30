import numpy as np, sys
from PIL import Image,ImageDraw,ImageFilter
rng=np.random.default_rng(7)
S=1728                       # adaptive canvas (432 x 4); the shape a launcher cuts is the middle 1152
C0=(S-1152)//2
def lerp(stops,t):
    xs=[a for a,_ in stops]; cs=np.array([c for _,c in stops],float)
    return np.stack([np.interp(t,xs,cs[:,i]) for i in range(3)],-1)
def fractal(w,h,ax,ay,seed,oct=5):
    r=np.random.default_rng(seed); out=np.zeros((h,w)); a=1
    for o in range(oct):
        n=Image.fromarray((r.random((max(2,int(ay*2**o)),max(2,int(ax*2**o))))*255).astype('uint8')).resize((w,h),3)
        out+=a*np.asarray(n,float)/255; a*=.55
    out-=out.min(); return out/out.max()
def background(hor=905,sun=(1010,745),sr=108):
    y,x=np.mgrid[0:S,0:S].astype(float)
    import glob
    art=Image.open(glob.glob('/mnt/project-files/apex-horizon/concept/*/tracks/*/w2_golden_sunset/t05_w2_s2_*.jpg')[0]).convert('RGB')
    k=hor/373.; x0=1580-sun[0]/k
    sky=art.crop((int(x0),0,int(x0+S/k),373)).resize((S,hor),3)
    a=np.zeros((S,S,3)); a[:hor]=np.asarray(sky); a[hor:]=a[hor-1:hor]
    t=np.clip(y/hor,0,1)
    v=(a/255.); L=v.mean(-1,keepdims=True)
    # deeper clouds, with violet at the top as in the pink sunsets
    v=np.clip((v-.10)*1.14,0,1)**1.12
    tint=lerp([(0,(118,58,190)),(.35,(200,86,150)),(.7,(255,150,120)),(1,(255,255,255))],t)/255*1.25
    w_=np.clip(1-t*1.25,0,1)[...,None]*.85
    v=v*(1-w_)+np.clip(v*tint+ .05*tint,0,1)*w_
    img=v*255
    d=np.hypot(x-sun[0],y-sun[1])
    img+=(np.exp(-(d/300)**2)*66)[...,None]*np.array([1,.72,.3])+(np.exp(-(d/700)**2)*20)[...,None]*np.array([1,.5,.2])
    disc=np.clip((sr-d)/14+.5,0,1)[...,None]
    img=img*(1-disc)+np.array([255,250,222])*disc
    # road running to the sun
    gy=np.clip((y-hor)/(S-hor),0,1)
    g_=lerp([(0,(214,108,66)),(.09,(128,66,60)),(.30,(70,52,60)),(1,(34,29,40))],gy)
    vx=sun[0]; w=np.maximum(y-hor,1)
    u=(x-vx)/w
    n=np.random.default_rng(1).random(4096); st=np.interp((u*160)%4096,np.arange(4096),n)
    g_*= (0.80+.42*st*np.clip(gy*3,0,1))[...,None]
    refl=np.exp(-(u/ (0.55))**2)*np.exp(-gy*3.2)
    g_+= refl[...,None]*np.array([255,150,60])*.85
    # kerbs on both edges
    z=1/np.maximum(gy,1e-3)
    for s in (-1,1):
        e=s*2.05; k=np.clip((.16-np.abs(u-e))*w/2,0,1)
        stripe=(np.floor(z*2.6+.3)%2)
        c=np.where(stripe[...,None]>0,np.array([232,38,52]),np.array([255,226,214]))*(0.55+.45*np.exp(-gy*2))[...,None]
        ln=np.clip((.035-np.abs(u-s*1.82))*w/2,0,1)
        g_=g_*(1-k[...,None])+c*k[...,None]; g_=g_*(1-ln[...,None])+np.array([255,226,206])*.8*ln[...,None]
    gm=np.clip(y-hor,0,1.5)/1.5
    img=img*(1-gm[...,None])+g_*gm[...,None]
    hz=np.exp(-((y-hor)/26)**2)*np.exp(-((x-vx)/760)**2)
    img+=hz[...,None]*np.array([120,84,40])
    return np.clip(img,0,255)
def car_layer(scale,cx,cy,rot=0):
    c=Image.open('car.png'); a=np.asarray(c).astype(float); rgb=a[...,:3]/255; al=a[...,3]/255
    lum=rgb.mean(-1,keepdims=True)
    rgb=np.clip((rgb-.02)*1.22,0,1); rgb=np.clip(rgb*np.array([1.06,.98,1.06]),0,1)
    # the car's own lights, brighter
    R,G,B=a[...,0]/255,a[...,1]/255,a[...,2]/255
    cy_=np.clip((np.minimum(G,B)-R-.06)*4,0,1)*al; hot=np.clip((np.minimum(G,B)-.62)*4,0,1)*np.clip((B-R)*6,0,1)*al
    rgb=rgb*(1-cy_[...,None]*.6)+np.array([.05,.82,1.])*cy_[...,None]*.6
    rgb=rgb*(1-hot[...,None])+np.array([.82,1,1])*hot[...,None]
    # warm light from the sun behind along the upper edges
    H,W=al.shape; sh=np.zeros_like(al); k=7; sh[k:]=al[:-k]
    rim=np.asarray(Image.fromarray((np.clip(al-sh,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.6))).astype(float)/255*al
    yy=np.arange(H)[:,None]/H
    rgb=np.clip(rgb+ (rim*np.clip(1.25-yy*1.5,0,1))[...,None]*np.array([1.,.55,.28])*1.5,0,1)
    o=Image.fromarray((np.dstack([rgb,al])*255).astype('uint8'),'RGBA')
    gl=Image.fromarray(((cy_*.5+hot)*255).clip(0,255).astype('uint8'))
    w,h=int(W*scale),int(H*scale); o=o.resize((w,h),1); gl=gl.resize((w,h),1)
    lay=Image.new('RGBA',(S,S)); gg=Image.new('L',(S,S)); lay.paste(o,(int(cx-w/2),int(cy-h/2))); gg.paste(gl,(int(cx-w/2),int(cy-h/2)))
    if rot: lay=lay.rotate(rot,3,center=(cx,cy)); gg=gg.rotate(rot,3,center=(cx,cy))
    return lay,gg
def build(scale=1.0,cx=752,cy=946,rot=0,**k):
    bg=background(**k); lay,gl=car_layer(scale,cx,cy,rot)
    al=np.asarray(lay.split()[3]).astype(float)/255
    # shadow on the road, part of the back layer
    sm=Image.fromarray((al*255).astype('uint8')); s2=Image.new('L',(S,S)); s2.paste(sm.resize((int(S*1.03),int(S*.5))),(int(-S*.015),int(cy+300*scale-(cy+330*scale)*.5-6)))
    s2=np.asarray(s2.filter(ImageFilter.GaussianBlur(26))).astype(float)/255
    yy=np.arange(S)[:,None]; s2=s2*np.clip((yy-(cy+20))/80,0,1)
    bg=bg*(1-.88*s2[...,None])
    g=sum(np.asarray(gl.filter(ImageFilter.GaussianBlur(r))).astype(float)/255*a for r,a in ((10,.9),(34,1.1),(90,1.0)))
    # the lights shine on the road
    road=np.asarray(gl.transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(40))).astype(float)/255
    fg=np.asarray(lay).astype(float); frgb=fg[...,:3]+g[...,None]*np.array([20,150,190])*al[...,None]
    ga=np.clip(g*.75,0,1)*(1-al)
    # front layer: car plus glow (premultiplied into straight alpha)
    A=al+ga*(1-al); col=(np.clip(frgb,0,255)*al[...,None]+np.array([40,205,255])*(ga*(1-al))[...,None])/np.maximum(A,1e-4)[...,None]
    fgim=Image.fromarray(np.dstack([col.clip(0,255),A*255]).astype('uint8'),'RGBA')
    bgim=Image.fromarray(bg.clip(0,255).astype('uint8'),'RGB')
    return bgim,fgim
if __name__=='__main__':
    b,f=build(); b.save('bg.png'); f.save('fg.png'); m=b.copy(); m.paste(f,(0,0),f); m.save('full.png')
    m.crop((C0,C0,S-C0,S-C0)).resize((900,900),1).save('v.png')
