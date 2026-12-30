import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from comp import build,S,C0
from sheet import mask
import os
A='/home/claude/apex-horizon/assets/icon/'; os.makedirs(A,exist_ok=True)
b,f=build(); b.save('bg.png'); f.save('fg.png')
b.resize((432,432),1).save(A+'android_background.png',optimize=True); f.resize((432,432),1).save(A+'android_foreground.png',optimize=True)
m=b.convert('RGBA'); m.alpha_composite(f); m.save('full.png'); v=m.crop((C0,C0,S-C0,S-C0))
def crisp(n,shape='rounded',sharp=60):
    a=v.convert('RGB').resize((n,n),1).filter(ImageFilter.UnsharpMask(.7,sharp,0)).convert('RGBA'); a.putalpha(mask(n,shape)); return a
crisp(512).save(A+'icon.png',optimize=True); crisp(192).save(A+'android_192.png',optimize=True)
big=v.convert('RGB').resize((1024,1024),1); big.save('icon_1024.png')
ims=[crisp(n,sharp=90 if n<64 else 50) for n in (256,128,64,48,32,24,16)]
ims[0].save(A+'windows.ico',format='ICO',sizes=[i.size for i in ims],append_images=ims[1:])
# one colour, for Android's themed icons: the car's shape with the glass, wheels and lights cut out
c=Image.open('car.png'); W,H=c.size; al=np.asarray(c)[...,3]/255.; k=3
cut=Image.new('L',(W*k,H*k),0); d=ImageDraw.Draw(cut)
P=lambda p:[(x*k,y*k) for x,y in p]
d.polygon(P([(462,150),(474,128),(560,118),(660,110),(735,98),(790,128),(840,165),(884,207),(870,222),(800,238),(700,247),(600,250),(500,240),(455,228)]),fill=255)
d.polygon(P([(336,160),(360,142),(400,133),(446,133),(440,170),(434,222),(400,220),(355,202),(338,185)]),fill=255)
for box in ((66,240,96,405),(332,345,382,595)): d.ellipse([q*k for q in box],outline=255,width=11*k)
d.polygon(P([(466,336),(482,342),(575,458),(620,466),(842,474),(842,484),(600,484),(570,500),(530,588),(518,586),(552,498),(560,478)]),fill=255)
d.polygon(P([(1192,220),(1206,224),(1264,325),(1268,350),(1264,430),(1250,430),(1252,358),(1168,414),(1160,404),(1240,340),(1246,325)]),fill=255)
d.line(P([(560,610),(800,600),(1000,560),(1180,500)]),fill=255,width=12*k,joint='curve')
d.ellipse([q*k for q in (1000,212,1096,325)],fill=255)
d.line(P([(575,290),(600,320),(700,372),(772,374)]),fill=255,width=16*k)
cut=np.asarray(cut.resize((W,H),1))/255.
mono=Image.fromarray((al*(1-cut)*255).astype('uint8')); n=432; w=238; h=int(H*w/W)
o=Image.new('L',(n,n)); o.paste(mono.resize((w,h),1),((n-w)//2,(n-h)//2+4))
Image.merge('RGBA',(*(Image.new('L',(n,n),255),)*3,o)).save(A+'android_monochrome.png',optimize=True)
