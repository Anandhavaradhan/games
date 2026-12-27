import sys, json
from PIL import Image
inp, out, size, alpha = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4] == '1'
im = Image.open(inp).convert('RGBA')
if im.size[0] > size: im = im.resize((size, size), Image.LANCZOS)
# average colour of opaque pixels (sRGB 0..1)
px = [p for p in im.get_flattened_data() if p[3] > 128]
n = max(1, len(px)); avg = [round(sum(p[i] for p in px) / n / 255, 4) for i in range(3)]
if alpha: im.save(out, optimize=True)
else: im.convert('RGB').save(out, quality=85, optimize=True)
print(json.dumps(avg))
