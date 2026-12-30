from PIL import Image,ImageDraw
import numpy as np
def mask(n,shape):
    k=4;N=n*k;y,x=np.mgrid[0:N,0:N]; u=(x+.5-N/2)/(N/2);v=(y+.5-N/2)/(N/2)
    if shape=='circle': m=u*u+v*v<=1
    elif shape=='squircle': m=np.abs(u)**4.6+np.abs(v)**4.6<=1
    else: m=(np.maximum(np.abs(u)-.72,0)**2+np.maximum(np.abs(v)-.72,0)**2)<=.28**2
    return Image.fromarray((m*255).astype('uint8')).resize((n,n),1)
def adaptive(bg,fg,n,shape):
    a=bg.convert('RGBA').resize((432,432),1); a.alpha_composite(fg.convert('RGBA').resize((432,432),1)); a=a.crop((72,72,360,360))
    a=a.resize((n,n),1); a.putalpha(mask(n,shape)); return a
