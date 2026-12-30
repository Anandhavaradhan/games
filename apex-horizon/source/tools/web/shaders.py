"""Turns the game's shaders into the form the browser's renderer needs.

The game's shaders work in linear light. The browser runs Godot's Compatibility renderer, which hands a shader its
colour pictures and colour settings as stored (sRGB) and expects sRGB back. So every colour picture and every colour
setting is made linear where it is read, and the shader is marked with a variable called apex_lin: page/glfix.js then
leaves out the engine's own conversion at the end. The game's own files are not touched: this works on a copy.
"""
import os, re, sys

HELP = ("vec4 ax4(vec4 c) { return vec4(c.rgb * (c.rgb * (c.rgb * 0.305306011 + 0.682171111) + 0.012522878), c.a); }\n"
        "vec3 ax3(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }\n")


def close(s, i):
    """index just after the bracket that closes the one at s[i]"""
    d = 0
    for k in range(i, len(s)):
        if s[k] == '(': d += 1
        elif s[k] == ')':
            d -= 1
            if d == 0: return k + 1
    raise ValueError('bracket')


def wrap_reads(s, name):
    """texture(name, ...) -> ax4(texture(name, ...))"""
    out, i = '', 0
    for m in re.finditer(r'\btexture(?:Lod|Grad)?\(\s*%s\b' % re.escape(name), s):
        if m.start() < i: continue
        a = m.start(); b = close(s, s.index('(', a))
        out += s[i:a] + 'ax4(' + s[a:b] + ')'; i = b
    return out + s[i:]


def params(s):
    """functions that take a picture: name -> list of (position, parameter name)"""
    f = {}
    for m in re.finditer(r'\b\w+\s+(\w+)\(([^)]*)\)\s*\{', s):
        a = [p.strip() for p in m.group(2).split(',')]
        t = [(k, p.split()[-1]) for k, p in enumerate(a) if 'sampler2D' in p]
        if t: f[m.group(1)] = (t, m.start(), m.end())
    return f


def convert(s, colour_names=()):
    """s: shader text with its includes already pulled in"""
    s = re.sub(r'//[^\n]*', '', s)
    pics = set(re.findall(r'uniform\s+sampler2D(?:Array)?\s+(\w+)\s*:\s*[^;]*\bsource_color', s)) | set(colour_names)
    cols = re.findall(r'uniform\s+(vec[34])\s+(\w+)\s*:\s*[^;=]*\bsource_color[^;]*;', s)
    for n in pics: s = wrap_reads(s, n)
    # pictures handed to a function: whether they are colours is seen from the calls
    for fn, (ps, a, b) in params(s).items():
        calls = [m.end() - 1 for m in re.finditer(r'\b%s\(' % fn, s) if not (a <= m.start() < b)]
        colour = set()
        for c in calls:
            args, d, cur = [], 0, ''
            for ch in s[c + 1:close(s, c) - 1]:
                if ch == ',' and d == 0: args.append(cur.strip()); cur = ''; continue
                d += (ch == '(') - (ch == ')'); cur += ch
            args.append(cur.strip())
            for k, nm in ps:
                if args[k] in pics: colour.add(nm)
        if colour:
            e = b; d = 1
            while d: d += (s[e] == '{') - (s[e] == '}'); e += 1
            body = s[b:e]
            for nm in colour: body = wrap_reads(body, nm)
            s = s[:b] + body + s[e:]
    for ty, n in cols:
        out = []
        for line in s.split('\n'):
            if re.match(r'\s*uniform\b.*\b%s\b' % n, line): out.append(line); continue
            out.append(re.sub(r'\b%s\b(?!\s*=[^=])' % n, ('ax3(%s)' if ty == 'vec3' else 'ax4(%s)') % n, line))
        s = '\n'.join(out)
    if pics or cols:
        # after the header lines (shader_type, render_mode) and before the first function that could use them
        m = list(re.finditer(r'^(?:shader_type|render_mode)[^;]*;', s, re.M))[-1]
        s = s[:m.end()] + '\n' + HELP + s[m.end():]
    return mark(s)


def mark(s):
    return re.sub(r'\bvoid\s+(fragment|sky)\s*\(\s*\)\s*\{', r'void \1() { float apex_lin = 1.0;', s)


def depth(s):
    """the browser's depth picture runs from 0 near to 1 far; the full game's runs the other way"""
    s = s.replace('vec4(SCREEN_UV * 2.0 - 1.0, d, 1.0)', 'vec4(SCREEN_UV * 2.0 - 1.0, d * 2.0 - 1.0, 1.0)')
    return s.replace('d <= 0.0 ?', 'd >= 1.0 ?')


def land(s):
    """the land looks at 15 pictures; a browser leaves room for 13: beds and views from the air share one array (textures.land_extra)"""
    s = re.sub(r'uniform sampler2D (strata_tex|aerial_a|aerial_b)\b[^;]*;', '', s)
    for n, layer in (('aerial_a', '0.0'), ('aerial_b', '1.0')):
        while True:
            m = re.search(r'\btexture\(%s, ' % n, s)
            if not m: break
            e = close(s, s.index('(', m.start())); s = s[:m.start()] + 'texture(extra, vec3(' + s[m.end():e - 1] + ', ' + layer + '))' + s[e:]
    s = s.replace('texture(strata_tex, vec2(0.5, UV.x), 3.0)', 'bed_of(UV.x, 3.0)').replace('texture(strata_tex, vec2(0.5, UV.x))', 'bed_of(UV.x, 0.0)')
    s = s.replace('void vertex()', 'uniform sampler2DArray extra : filter_linear_mipmap_anisotropic, repeat_enable;\nvec4 bed_of(float y, float b) { return texture(extra, vec3(0.5, y, aerial > 0.0 ? 2.0 : 0.0), b); }\nvoid vertex()', 1)
    assert not re.search(r'strata_tex|aerial_[ab]', s); return s


OWN_COLOUR = ('container.gdshader', 'puff.gdshader')  # scattered objects and particles that carry a colour each


def pull_in(path, root):
    s = open(path, encoding='utf8').read()
    return re.sub(r'#include\s+"res://([^"]+)"', lambda m: pull_in(os.path.join(root, m.group(1)), root), s)


def run(src, dst):
    """src: the game's folder, dst: the copy"""
    n = 0
    for f in sorted(os.listdir(os.path.join(src, 'shaders'))):
        if not f.endswith('.gdshader'): continue
        s = pull_in(os.path.join(src, 'shaders', f), src)
        own = os.path.join(src, 'tools/web/shaders', f)  # a version written for the browser replaces the game's
        if os.path.exists(own): s = open(own, encoding='utf8').read()
        if f in OWN_COLOUR: s = re.sub(r'(void\s+vertex\s*\(\s*\)\s*\{)', r'\1 float apex_ic = 1.0;', s, count=1)
        p = os.path.join(dst, 'shaders', f)
        if os.path.islink(p) or os.path.exists(p): os.remove(p)
        s = depth(convert(s)); s = land(s) if f == 'terrain3.gdshader' else s
        open(p, 'w', encoding='utf8').write(s); n += 1
    # small shaders written inside scripts
    for f in sorted(os.listdir(os.path.join(src, 'scripts'))):
        if not f.endswith('.gd'): continue
        s = open(os.path.join(src, 'scripts', f), encoding='utf8').read()
        if 'shader_type spatial' not in s: continue
        t = re.sub(r'(void\s+fragment\s*\(\s*\)\s*\{)', r'\1 float apex_lin = 1.0;', s)
        p = os.path.join(dst, 'scripts', f); os.remove(p); open(p, 'w', encoding='utf8').write(t)
    print('shaders', n)


if __name__ == '__main__':
    run(sys.argv[1], sys.argv[2])
