"""3D textures need mipmaps and GPU compression; Godot's default import has neither until the editor sees them in use.
python tools/world2/set_imports.py [folder...] patches the .import files (run --import before and after)"""
import os, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); n = 0
for d in sys.argv[1:] or ['assets/world', 'assets/flora', 'assets/ph', 'assets/tex', 'assets/scenery']:
    for r, _, fs in os.walk(ROOT + '/' + d):
        for f in fs:
            if not f.endswith(('.jpg.import', '.png.import', '.webp.import')): continue
            p = r + '/' + f; s = open(p).read(); b = f[:-7].rsplit('.', 1)[0].lower(); nrm = b.endswith(('_n', '_nrm')) or '_nor' in b
            t = s.replace('compress/mode=0', 'compress/mode=2').replace('mipmaps/generate=false', 'mipmaps/generate=true').replace('detect_3d/compress_to=1', 'detect_3d/compress_to=0')
            if nrm: t = t.replace('compress/normal_map=0', 'compress/normal_map=1')
            if 'road_marks' in b: t = t.replace('process/fix_alpha_border=true', 'process/fix_alpha_border=false')
            if t != s: open(p, 'w').write(t); n += 1
print(n, 'import files set')
