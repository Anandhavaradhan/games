"""Find the sun in each sky HDRI (brightest blurred spot) and print direction + colour for weather.gd.
Mapping used by shaders/sky_hdri.gdshader: u = 0.5 + atan2(d.x, -d.z)/(2pi) + rot, v = acos(d.y)/pi."""
import sys, glob, os, numpy as np
from scipy import ndimage
def read_hdr(path):
    f=open(path,'rb'); data=f.read(); f.close()
    i=data.index(b'\n\n')+2; j=data.index(b'\n',i); dims=data[i:j].split(); H=int(dims[1]); W=int(dims[3]); p=j+1
    img=np.zeros((H,W,4),np.uint8)
    for y in range(H):
        if data[p]==2 and data[p+1]==2:
            p+=4
            for c in range(4):
                x=0
                while x<W:
                    n=data[p]; p+=1
                    if n>128:
                        n-=128; img[y,x:x+n,c]=data[p]; p+=1
                    else:
                        img[y,x:x+n,c]=np.frombuffer(data[p:p+n],np.uint8); p+=n
                    x+=n
        else:
            img[y]=np.frombuffer(data[p:p+W*4],np.uint8).reshape(W,4); p+=W*4
    e=img[...,3].astype(np.float32); m=np.where(e>0,np.ldexp(1.0,(e-136).astype(np.int32)),0)
    return img[...,:3].astype(np.float32)*m[...,None]
for f in sorted(glob.glob(sys.argv[1]+'/*.hdr')):
    im=read_hdr(f); H,W,_=im.shape
    L=im.mean(2); Lb=ndimage.gaussian_filter(L,2)
    y,x=np.unravel_index(np.argmax(Lb),Lb.shape)
    u=(x+0.5)/W; v=(y+0.5)/H
    th=v*np.pi; ph=(u-0.5)*2*np.pi
    d=(np.sin(th)*np.sin(ph), np.cos(th), -np.sin(th)*np.cos(ph))
    sun=im[max(0,y-2):y+3,max(0,x-2):x+3].reshape(-1,3).mean(0)
    sky=im[:H//2].reshape(-1,3).mean(0)
    print(f"{os.path.basename(f)[:-7]:40s} elev={90-np.degrees(th):5.1f} dir=({d[0]:.3f},{d[1]:.3f},{d[2]:.3f}) peak={L[y,x]:.0f} sun={sun/sun.max()} skyavg={sky}")
