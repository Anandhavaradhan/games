"""The app icon, from KP's concept pack: run car.py, then export.py, in this folder (needs Pillow and NumPy).
car.py cuts the Valkyrie-X9 out of the Red Mesa bridge sunset along the outline in poly.py; comp.py sets it on a road in
front of the Azure Cliff sunset; export.py writes assets/icon; sheet.py shows it in the shapes Android cuts."""
import glob
from PIL import Image,ImageDraw,ImageFilter
exec(open('poly.py').read())
im=Image.open(glob.glob('/mnt/project-files/apex-horizon/concept/*/tracks/*/w2_golden_sunset/t02_w2_s4_*.jpg')[0]).convert('RGB').crop((330,200,1700,980)); W,Hh=im.size; k=4
m=Image.new('L',(W*k,Hh*k),0); d=ImageDraw.Draw(m)
d.polygon([(x*k,y*k) for x,y in P],fill=255); d.polygon([(x*k,y*k) for x,y in H],fill=0)
m=m.filter(ImageFilter.GaussianBlur(2.2*k/2)).resize((W,Hh),1)
m=m.point(lambda v:max(0,min(255,int((v-110)*255/110))))
im.putalpha(m); im.save('car.png')
