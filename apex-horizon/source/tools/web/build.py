"""Makes the browser version: python3 tools/web/build.py OUT [--work DIR] [--tracks t01,t02]

OUT gets index.html, the engine and the packs: a small one to open the game with, and one set for each circuit.
Needs Godot 4.5.1 with its web templates (GODOT, default "godot"), Khronos' toktx (TOKTX), numpy, pillow, zstandard.
tools/web/files.json says which files each circuit opens (tools/web/used.py writes it).
"""
import argparse, gzip, hashlib, json, os, re, shutil, struct, subprocess, sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
import pck, shaders, squeeze, textures

PART = 60e6  # a pack is cut when its files reach this size, before gzip
PRESET = '''[preset.0]
name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
include_filter="data/*, assets/flora/index.json, assets/city/*.json"
exclude_filter=""
export_path="out/index.html"
script_export_mode=2
[preset.0.options]
variant/thread_support=false
vram_texture_compression/for_desktop=true
vram_texture_compression/for_mobile=false
html/canvas_resize_policy=0
'''


def stage(work, names):
    """a copy of the game (hard links) with only the files the browser version needs, its shaders made ready"""
    st = os.path.join(work, 'stage'); shutil.rmtree(st, ignore_errors=True)
    def cp(p):
        d = os.path.join(st, p); s = os.path.join(ROOT, p)
        if os.path.isfile(s) and not os.path.exists(d):
            os.makedirs(os.path.dirname(d), exist_ok=True)
            try: os.link(s, d)
            except OSError: shutil.copy(s, d)
    for p in ['assets/icon/icon.png', '.godot/global_script_class_cache.cfg', '.godot/uid_cache.bin'] + names:
        cp(p); imp = os.path.join(ROOT, p + '.import')
        if os.path.exists(imp):
            cp(p + '.import')
            for q in re.findall(r'"res://(\.godot/imported/[^"]+)"', open(imp).read()): cp(q); cp(re.sub(r'(\.s3tc|\.etc2)?\.\w+$', '.md5', q))
    for d in ('scripts', 'shaders', 'scenes'):
        for f in os.listdir(os.path.join(ROOT, d)):
            if not f.endswith('.uid') or True: cp(d + '/' + f)
    t = open(os.path.join(ROOT, 'project.godot'), encoding='utf8').read().replace('import_etc2_astc=true', 'import_etc2_astc=false')
    t = t.replace('[rendering]\n', '[rendering]\n\ndriver/depth_prepass/enable=false\n', 1); assert 'depth_prepass' in t # draws the scene once: a browser is held up by the number of drawings, not by hidden dots
    open(os.path.join(st, 'project.godot'), 'w', encoding='utf8').write(t); open(os.path.join(st, 'export_presets.cfg'), 'w').write(PRESET)
    shaders.run(ROOT, st); return st


def simpler(st):
    """plants and fallen wood get simpler shapes for further away; new files, since the copy shares its files with the game"""
    d = os.path.join(st, 'assets/flora'); t = st + '-simpler'; shutil.rmtree(t, ignore_errors=True); os.makedirs(t)
    r = subprocess.run([os.environ.get('GODOT', 'godot'), '--headless', '--path', st, '-s', os.path.join(HERE, 'simpler.gd'), '--', d, t], capture_output=True, text=True, timeout=300)
    new = os.listdir(t); want = [f for f in os.listdir(d) if f.endswith('.res')]
    if len(new) != len(want): sys.exit('simpler shapes failed\n' + (r.stdout + r.stderr)[-1500:])
    for f in new: os.remove(os.path.join(d, f)); shutil.move(os.path.join(t, f), os.path.join(d, f))
    print('simpler shapes for', len(new), 'plants')


def export(st):
    os.makedirs(os.path.join(st, 'out'), exist_ok=True)
    r = subprocess.run([os.environ.get('GODOT', 'godot'), '--headless', '--path', st, '--export-release', 'Web', 'out/index.html'], capture_output=True, text=True)
    bad = [l for l in (r.stdout + r.stderr).split('\n') if 'ERROR' in l]
    if bad: print('\n'.join(sorted(set(bad))[:10]))
    return os.path.join(st, 'out')


def one(files):
    """squeezes and packs one part: [(name, bytes, steps or None)] -> gzip"""
    files = [(n, squeeze.unpack(d), s) for n, d, s in files]; b, at = pck.write([(n, d) for n, d, s in files]); b = bytearray(b); L, more, seen = [], [], {}
    for n, d, steps in files:
        x = b''; o = at[n]
        if steps is None: e, steps, x = squeeze.squeeze(n, d, seen, o); b[o:o + len(d)] = e
        L += [[s[0] + o] + s[1:3] + [s[3] + o if s[2] == 'same' else s[3]] if len(s) > 3 else [s[0] + o] + s[1:] for s in steps]; more.append(x)
    j = json.dumps({'size': len(b), 'steps': L}, separators=(',', ':')).encode()
    raw = struct.pack('<I', len(j)) + j + bytes(b) + b''.join(more)
    return gzip.compress(raw, 9, mtime=0), len(raw)


def main():
    a = argparse.ArgumentParser(); a.add_argument('out'); a.add_argument('--work', default='/tmp/apex-web'); a.add_argument('--cache', default=''); a.add_argument('--tracks', default='t01,t02,t03,t04,t05'); a = a.parse_args()
    cache = a.cache or os.path.join(a.work, 'pictures'); os.makedirs(cache, exist_ok=True); os.makedirs(a.out, exist_ok=True)
    use = json.load(open(os.path.join(HERE, 'files.json'))); tracks = a.tracks.split(',')
    names = sorted(set(use['base']) | set(f for t in tracks for f in use[t]))
    st = stage(a.work, names); simpler(st); ex = export(st); files = pck.read(os.path.join(ex, 'index.pck')); print('exported', len(files), 'files', round(sum(map(len, files.values())) / 1e6), 'MB')
    # pictures: one small file for every device in place of the one for desktop cards
    own = {}  # imported file -> its picture
    todo = []
    for p in [f for f in files if f.endswith('.import')]:
        t = files[p].decode(); m = re.search(r'path\.s3tc="res://([^"]+)"', t); src = p[:-7]
        if m:
            q = m.group(1); n = q.replace('.s3tc.', '.web.'); todo.append((src, q, n))
            t = re.sub(r'path\.s3tc="[^"]+"', 'path="res://%s"' % n, t); t = re.sub(r'metadata=\{.*?\}', 'metadata={\n"vram_texture": false\n}', t, flags=re.S); files[p] = t.encode(); own[n] = src
        for q in re.findall(r'"res://(\.godot/imported/[^"]+)"', t): own[q] = src
    def pic(x):
        src, q, n = x; f = textures.make_layers if q.endswith('.ctexarray') else textures.make
        return x, f(os.path.join(ROOT, src), os.path.join(ROOT, src + '.import'), cache)
    with ThreadPoolExecutor(os.cpu_count()) as e:
        for (src, q, n), o in e.map(pic, todo): files.pop(q); files[n] = open(o, 'rb').read()
    ready = {}
    for t in tracks: # plants as plain numbers, without the kinds the browser version leaves out
        k = 'data/world/%s_flora' % t
        if k + '.bin' in files:
            idx, d, steps = squeeze.flora_file(json.loads(files[k + '.json']), files[k + '.bin'], squeeze.road(files['data/tracks/%s.json' % t])); files[k + '.json'] = json.dumps(idx, separators=(',', ':')).encode(); files[k + '.bin'] = d; ready[k + '.bin'] = steps
    for t, b in {'t01': 'city', 't02': 'canyon', 't03': 'alpine', 't04': 'forest', 't05': 'coast'}.items():
        if t in tracks: k = 'assets/web/land_%s.ctexarray' % b; files[k] = textures.land_extra(ROOT, b, cache); use[t].append(k)
        for f in ['assets/world/strata_%s.png' % b] + (['assets/city/aerial_a.jpg', 'assets/city/aerial_b.jpg'] if b == 'city' else []):
            for g in [f + '.import'] + [q for q, sr in own.items() if sr == f]: files.pop(g, None)
    files['assets/web/symbols.ttf'] = open(os.path.join(HERE, 'symbols.ttf'), 'rb').read() # arrows from DejaVu Sans, free to use
    # which pack each file goes to
    def src(f):
        if f in own: return own[f]
        return f[:-7] if f.endswith('.import') else f
    base = set(use['base']); of = {t: set(use[t]) - base for t in tracks}; every = set().union(*of.values()) if of else set()
    packs = {'base': [f for f in files if src(f) not in every]}
    for t in tracks: packs[t] = [f for f in files if src(f) in of[t]]
    for f in os.listdir(a.out):
        if f.endswith('.apx'): os.remove(os.path.join(a.out, f))
    jobs = []
    for k, L in packs.items():
        cur, size, n = [], 0, 0 # the first pack stays whole: scripts may ask for anything in it
        for f in sorted(L, key=lambda f: (os.path.splitext(f)[1], f)):
            if size + len(files[f]) > PART and cur and k != 'base': jobs.append((k, n, cur)); cur, size, n = [], 0, n + 1
            cur.append(f); size += len(files[f])
        jobs.append((k, n, cur))
    man = {}
    with ProcessPoolExecutor(3) as e:
        for (k, n, L), (z, raw) in zip(jobs, e.map(one, [[(f, files[f], ready.get(f)) for f in L] for k, n, L in jobs])):
            nm = '%s-%d.%s.apx' % (k, n, hashlib.md5(z).hexdigest()[:8]); open(os.path.join(a.out, nm), 'wb').write(z); man.setdefault(k, []).append([nm, len(z), raw]); print(nm, round(len(z) / 1e6, 1), 'MB from', round(raw / 1e6, 1))
    for k, v in man.items(): print(k, round(sum(x[1] for x in v) / 1e6, 1), 'MB')
    # the engine and the page around the game
    w = open(os.path.join(ex, 'index.wasm'), 'rb').read(); z = gzip.compress(w, 9, mtime=0); nm = 'engine.%s.apx' % hashlib.md5(z).hexdigest()[:8]
    open(os.path.join(a.out, nm), 'wb').write(z); man['engine'] = [nm, len(z), len(w)]; print('engine', round(len(z) / 1e6, 1), 'MB')
    json.dump(man, open(os.path.join(a.out, 'packs.json'), 'w'))
    for f in ('index.js', 'index.audio.worklet.js', 'index.audio.position.worklet.js'): shutil.copy(os.path.join(ex, f), a.out)
    f = os.path.join(a.out, 'index.audio.position.worklet.js'); t = open(f).read(); m = "this.port.postMessage({ type: 'position', data: this.position });"; assert m in t
    open(f, 'w').write(t.replace(m, 'if ((this.turn = (this.turn | 0) + 1) % 16 === 0) ' + m)) # every playing sound tells where it is 375 times a second: 23 will do
    shutil.copytree(os.path.join(HERE, 'page'), a.out, dirs_exist_ok=True)
    os.makedirs(os.path.join(a.out, 'fonts'), exist_ok=True)
    for f in ('Orbitron.ttf', 'Orbitron-OFL.txt', 'Rajdhani-Bold.ttf', 'Rajdhani-SemiBold.ttf', 'Rajdhani-OFL.txt'): shutil.copy(os.path.join(ROOT, 'assets/fonts', f), os.path.join(a.out, 'fonts'))


if __name__ == '__main__': main()
