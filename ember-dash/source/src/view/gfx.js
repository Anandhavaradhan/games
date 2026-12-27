// Shared drawing helpers: materials that bend with the road, and a small
// "bake" tool that merges coloured primitives into one geometry.
import * as THREE from 'three';
import { rng } from '../sim.js';

export const bend = { value: new THREE.Vector2(0, 0.0009) };
export const clock = { value: 0 };

export const BEND_GLSL = /* glsl */ `
  uniform vec2 uBend;
  vec4 bendWorld(vec4 w) {
    float d = min(0.0, w.z);
    w.x += uBend.x * d * d;
    w.y -= uBend.y * d * d;
    return w;
  }
`;

// Cloud-like noise in a repeating texture, made once. The sky and the sea of clouds use
// it, and it keeps stone, grass and bark from looking like flat paint.
function noiseTexture() {
  const N = 256, CELLS = 8, data = new Uint8Array(N * N * 4), r = rng(4242);
  const grids = [0, 1, 2, 3].map((o) => Float32Array.from({ length: (CELLS << o) ** 2 }, r));
  const at = (o, x, y) => {
    const n = CELLS << o, g = grids[o], u = (x / N) * n, w = (y / N) * n, i = Math.floor(u), j = Math.floor(w);
    let a = u - i, b = w - j;
    a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const q = (s, t) => g[(t % n) * n + (s % n)];
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = at(0, x, y) * 0.5 + at(1, x, y) * 0.25 + at(2, x, y) * 0.125 + at(3, x, y) * 0.0625;
    data.set([n * 255, at(0, x, y) * 255, 0, 255], (y * N + x) * 4);
  }
  return texture(data, N, N, THREE.RepeatWrapping);
}
function texture(data, w, h, wrap) {
  const t = new THREE.DataTexture(data, w, h);
  t.wrapS = t.wrapT = wrap;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const noise = noiseTexture();
export const grit = { value: 1 }; // 0 leaves the noise out, for slower devices
export const rim = { value: new THREE.Color(0.3, 0.27, 0.24) }; // light that catches the edges of runners and obstacles

// grain: how much the noise shows. edge: catch the light at the edges. leaf: cards cut
// out of the leaf picture, which move in the wind.
function bendable(material, { grain = 0, edge = false, leaf = false } = {}) {
  material.customProgramCacheKey = () => `ember ${grain} ${edge} ${leaf}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uBend: bend, uTime: clock, uNoise: { value: noise }, uRim: rim, uGrain: grit });
    shader.vertexShader = `${BEND_GLSL} varying vec3 vAt; ${leaf ? 'attribute float sway; uniform float uTime;' : ''}\n` + shader.vertexShader.replace('#include <project_vertex>', /* glsl */ `
      vAt = position;
      ${leaf ? `float gust = 0.6 + 0.4 * sin(uTime * 0.55 + position.z * 0.12);
      transformed.x += sway * gust * (sin(uTime * 1.7 + position.z * 0.35 + position.y * 0.3) * 0.16 + sin(uTime * 5.3 + position.x * 2.1 + position.z * 1.7) * 0.035);
      transformed.y += sway * sin(uTime * 4.1 + position.x * 1.9 + position.z) * 0.03;` : ''}
      vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      mvPosition = viewMatrix * bendWorld(modelMatrix * mvPosition);
      gl_Position = projectionMatrix * mvPosition;`);
    let f = shader.fragmentShader;
    if (grain) {
      f = `varying vec3 vAt; uniform sampler2D uNoise; uniform float uGrain;\n${f}`.replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      if (uGrain > 0.0) { float n = texture2D(uNoise, vAt.xz * 0.11 + vAt.yy * vec2(0.17, 0.09)).r - 0.47, m = texture2D(uNoise, vAt.xz * 0.6 + vAt.yx * 0.47).r - 0.47;
        diffuseColor.rgb *= 1.0 + ${grain.toFixed(2)} * (n * 0.45 + m); }`);
    }
    // Light also comes through leaves, so their shaded side glows instead of going dark.
    if (leaf) f = `uniform vec3 uRim;\n${f}`.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * uRim * 2.7, 0.5);\n#include <opaque_fragment>');
    if (edge) f = `uniform vec3 uRim;\n${f}`.replace('#include <opaque_fragment>', 'outgoingLight += uRim * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0) * (0.55 + 0.45 * normal.y);\n#include <opaque_fragment>');
    // a leaf is lit the same from both sides, and far away it must not thin out to nothing
    if (leaf) f = f.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <map_fragment>', /* glsl */ `
      vec4 cut = texture2D(map, vMapUv);
      vec2 px = fwidth(vMapUv) * ${(CELLS_ACROSS * 256).toFixed(1)};
      cut.a *= 1.0 + 0.3 * max(0.0, log2(max(px.x, px.y)));
      diffuseColor *= cut;`);
    shader.fragmentShader = f;
  };
  return material;
}

// ---- leaves ---------------------------------------------------------------
// One picture holds every kind of leaf, in squares. They are drawn in greys and get
// their colour from the plant, except pine and flowers, which bring their own.
export const LEAF = { broad: 0, blossom: 1, frond: 2, pine: 3, grass: 4, strand: 5, fan: 6, flower: 7 };
const CELLS_ACROSS = 4, CELL = 256;
function leafPicture() {
  const W = CELL * CELLS_ACROSS, H = CELL * 2, r = rng(77), out = new Uint8Array(W * H * 4);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  // Leaves differ from each other only a little. The greys multiply the plant's colour, so
  // darker ones would turn it sooty; its shade comes from deeper colours instead.
  const grey = (v) => { const n = Math.round(255 * (1 - 0.34 * (1 - Math.min(1, v)))); return `rgb(${n},${n},${n})`; };
  const TAU = Math.PI * 2;
  // a pointed leaf from (x, y), going the way of `a`
  const blade = (x, y, a, len, wide, fill, vein) => {
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.45, -wide, len, 0); c.quadraticCurveTo(len * 0.45, wide, 0, 0); c.fillStyle = fill; c.fill();
    if (vein) { c.strokeStyle = vein; c.lineWidth = 1.6; c.beginPath(); c.moveTo(len * 0.08, 0); c.lineTo(len * 0.9, 0); c.stroke(); }
    c.restore();
  };
  const rib = (points, width, style) => { c.strokeStyle = style; c.lineCap = 'round'; c.lineWidth = width; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  const art = {
    broad() { for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 84 * Math.sqrt(1 - i / 46), v = 0.56 + 0.42 * (i / 46) + r() * 0.06; blade(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (r() - 0.5) * 1.5, 36 + r() * 14, 13 + r() * 5, grey(v), grey(v * 0.84)); } },
    blossom() {
      for (let i = 0; i < 27; i++) {
        const a = r() * TAU, d = 94 * Math.sqrt(1 - i / 27), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, q = 17 + r() * 9, v = 0.64 + 0.36 * (i / 27), turn = r() * TAU;
        for (let k = 0; k < 5; k++) { const b = turn + (k / 5) * TAU; c.fillStyle = grey(v - (k % 2) * 0.05); c.beginPath(); c.ellipse(x + Math.cos(b) * q * 0.56, y + Math.sin(b) * q * 0.56, q * 0.58, q * 0.42, b, 0, TAU); c.fill(); }
        c.fillStyle = `rgb(255,${Math.round(232 * v)},${Math.round(178 * v)})`; c.beginPath(); c.arc(x, y, q * 0.2, 0, TAU); c.fill();
      }
    },
    frond() {
      for (let i = 0; i < 27; i++) for (const k of [-1, 1]) { const u = i / 27, y = 250 - u * 232, len = 118 * Math.sin(Math.PI * (0.13 + 0.8 * u)) * (0.9 + r() * 0.16); blade(128, y, k > 0 ? -0.5 - u * 0.5 : Math.PI + 0.5 + u * 0.5, len, 8.5, grey(0.68 + r() * 0.3), grey(0.62)); }
      rib([[128, 256], [128, 12]], 5, grey(0.95));
    },
    pine() {
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 52; i++) for (const k of [-1, 1]) {
        const u = i / 52, y = 252 - u * 240, len = 92 * (1 - u * 0.75) * (0.75 + r() * 0.4), a = k > 0 ? -0.45 - r() * 0.5 : Math.PI + 0.45 + r() * 0.5;
        if (!pass) blade(128, y, a, len, 4.5, `rgb(${74 + r() * 34},${142 + r() * 38},${152 + r() * 34})`);
        else if (r() < 0.62) blade(128, y - 3, a, len * (0.45 + r() * 0.3), 7.5, `rgb(${226 + r() * 28},${238 + r() * 16},255)`);
      }
      rib([[128, 256], [128, 16]], 9, '#f4faff');
    },
    grass() { for (let i = 0; i < 34; i++) { const x = 128 + (r() - 0.5) * 96, a = (x - 128) / 90 + (r() - 0.5) * 0.7, len = 120 + r() * 118, tip = [x + Math.sin(a) * len * 0.75, 256 - Math.cos(a) * len], w = 6 + r() * 4; c.fillStyle = grey(0.55 + (i / 34) * 0.45); c.beginPath(); c.moveTo(x - w, 256); c.quadraticCurveTo(x - w + (tip[0] - x) * 0.25, 256 - len * 0.6, ...tip); c.quadraticCurveTo(x + w + (tip[0] - x) * 0.25, 256 - len * 0.55, x + w, 256); c.fill(); } },
    strand() { for (const x0 of [58, 128, 198]) { const path = Array.from({ length: 20 }, (_, i) => [x0 + Math.sin(i * 0.5 + x0) * 9, (i / 19) * (x0 === 128 ? 256 : 222)]); rib(path, 3, grey(0.55)); for (const [i, [x, y]] of path.entries()) for (const k of [-1, 1]) blade(x, y, Math.PI / 2 + k * (0.75 + r() * 0.3), 30 + r() * 9, 8.5, grey(0.62 + r() * 0.2 + (i / 19) * 0.2)); } },
    fan() {
      const grow = (x, y, a, len, w) => { if (w < 2.2 || len < 9) return; const p = [x + Math.cos(a) * len, y + Math.sin(a) * len]; if (Math.hypot(p[0] - 128, p[1] - 246) > 238 || p[0] < 8 || p[0] > 248) return; rib([[x, y], p], w, grey(1 - w * 0.028)); for (const k of [-1, 1]) grow(...p, a + k * (0.24 + r() * 0.2), len * (0.84 + r() * 0.12), w * 0.8); };
      for (const a of [-2.35, -1.95, -1.57, -1.2, -0.8]) grow(128, 252, a, 42, 13);
    },
    flower() { for (let i = 0; i < 9; i++) { const x = 26 + i * 25 + (r() - 0.5) * 12, y = 60 + r() * 100, q = 13 + r() * 7; rib([[128 + (x - 128) * 0.35, 256], [x + (r() - 0.5) * 8, (y + 256) / 2], [x, y]], 4.5, '#5f9a55'); blade((x + 128) / 2, 214, -1 - r(), 34, 7, '#79b45f'); for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#ffffff' : '#f1e6ee'; c.beginPath(); c.ellipse(x + Math.cos(k * 1.047) * q * 0.62, y + Math.sin(k * 1.047) * q * 0.62, q * 0.56, q * 0.36, k * 1.047, 0, TAU); c.fill(); } c.fillStyle = '#ffc93d'; c.beginPath(); c.arc(x, y, q * 0.34, 0, TAU); c.fill(); } },
  };
  for (const [name, i] of Object.entries(LEAF)) {
    c.clearRect(0, 0, CELL, CELL);
    c.save();
    if (['broad', 'blossom'].includes(name)) { c.translate(5, 5); c.scale(246 / 256, 246 / 256); }
    art[name]();
    c.restore();
    const { data } = c.getImageData(0, 0, CELL, CELL), x0 = (i % CELLS_ACROSS) * CELL, y0 = Math.floor(i / CELLS_ACROSS) * CELL;
    let sum = [0, 0, 0], n = 0;
    for (let j = 0; j < data.length; j += 4) if (data[j + 3] > 200) { for (let k = 0; k < 3; k++) sum[k] += data[j + k]; n++; }
    sum = sum.map((x) => x / Math.max(1, n));
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const j = (y * CELL + x) * 4, k = ((y0 + CELL - 1 - y) * W + x0 + x) * 4, clear = data[j + 3] < 40; // empty places take the average colour, so edges don't go dark
      for (let q = 0; q < 3; q++) out[k + q] = clear ? sum[q] : data[j + q];
      out[k + 3] = data[j + 3];
    }
  }
  const t = texture(out, W, H, THREE.ClampToEdgeWrapping);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

export const solid = bendable(new THREE.MeshLambertMaterial({ vertexColors: true }), { grain: 0.34 });
export const toy = bendable(new THREE.MeshLambertMaterial({ vertexColors: true }), { grain: 0.2, edge: true }); // runners, obstacles and things to pick up
export const leafy = bendable(new THREE.MeshLambertMaterial({ vertexColors: true, map: leafPicture(), alphaTest: 0.42, side: THREE.DoubleSide }), { leaf: true });
export const glow = bendable(new THREE.MeshBasicMaterial({ vertexColors: true }));
export const halo = bendable(new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
}));

const v = new THREE.Vector3();
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const n3 = new THREE.Matrix3();

const tones = new Map();
export const rgb = (hex) => { if (!tones.has(hex)) { const c = new THREE.Color(hex); tones.set(hex, [c.r, c.g, c.b]); } return tones.get(hex); };
export const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
// Colours along a list, for u from 0 to 1.
export const ramp = (...hex) => { const list = hex.map(rgb); return (u) => { const x = Math.min(1, Math.max(0, u)) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return mix(list[i], list[i + 1], x - i); }; };
export const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-5;
const along = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
// A smooth line through a few points, cut into `steps`.
export function curve(points, steps) {
  const at = (i) => points[Math.min(points.length - 1, Math.max(0, i))], out = [];
  for (let k = 0; k <= steps; k++) {
    const x = (k / steps) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(x)), t = x - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  return out;
}

// Gathers triangles, each with its own colours, into one mesh.
export class Clay {
  constructor(random = Math.random) { this.random = random; this.pos = []; this.nor = []; this.col = []; this.idx = []; }

  // part: [geometry, colour, { p, r, s, j, top, boost }]
  //   j     random push on each corner, for rough shapes with flat faces
  //   top   second colour, blended in towards the top of the part
  //   boost multiplies the colour past 1 so that it blooms
  parts(list) {
    const { random, pos, nor, col } = this;
    for (const [geo, colour, o = {}] of list) {
      let g = geo.clone();
      if (o.j) {
        const seen = new Map();
        const a = g.attributes.position;
        for (let i = 0; i < a.count; i++) {
          const k = `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`;
          if (!seen.has(k)) seen.set(k, [(random() - 0.5) * o.j, (random() - 0.5) * o.j, (random() - 0.5) * o.j]);
          const d = seen.get(k);
          a.setXYZ(i, a.getX(i) + d[0], a.getY(i) + d[1], a.getZ(i) + d[2]);
        }
      }
      if (g.index) g = g.toNonIndexed();
      const s = o.s ?? 1;
      const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s];
      m4.compose(v.set(...(o.p ?? [0, 0, 0])), q.setFromEuler(e.set(...(o.r ?? [0, 0, 0]))), new THREE.Vector3(sx, sy, sz));
      n3.getNormalMatrix(m4);
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      const c1 = dim(rgb(colour), o.boost ?? 1);
      const c2 = o.top ? dim(rgb(o.top), o.boost ?? 1) : c1;
      const src = g.attributes.position, round = !o.j && ROUND.has(geo) && g.attributes.normal;
      const start = pos.length;
      for (let i = 0; i < src.count; i++) {
        const u = (src.getY(i) - min.y) / Math.max(1e-6, max.y - min.y);
        v.fromBufferAttribute(src, i).applyMatrix4(m4);
        pos.push(v.x, v.y, v.z);
        col.push(c1[0] + (c2[0] - c1[0]) * u, c1[1] + (c2[1] - c1[1]) * u, c1[2] + (c2[2] - c1[2]) * u);
        if (round) { v.fromBufferAttribute(round, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); }
      }
      if (!round) this.flat(start); else this.count(start);
    }
    return this;
  }
  count(start) { for (let i = start / 3; i < this.pos.length / 3; i++) this.idx.push(i); }
  // Flat faces for everything from `start` on, where each triangle has its own corners.
  flat(start) {
    const { pos: p, nor } = this;
    for (let i = start; i < p.length; i += 9) {
      const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, n = Math.hypot(x, y, z) || 1;
      for (let k = 0; k < 3; k++) nor.push(x / n, y / n, z / n);
    }
    this.count(start);
  }
  // A bent sheet. at(u, w) gives a point and tone(u, w, point) its colour, for u and w
  // from 0 to 1. If it closes on itself around u, say so and the seam won't show.
  sheet(nu, nw, at, tone, { flat = false, closed = false } = {}) {
    const P = [], C = [], N = [];
    for (let j = 0; j <= nw; j++) for (let i = 0; i <= nu; i++) {
      const p = closed && i === nu ? P[j * (nu + 1)] : at(i / nu, j / nw);
      P.push(p); C.push(closed && i === nu ? C[j * (nu + 1)] : tone(i / nu, j / nw, p)); N.push([0, 0, 0]);
    }
    const tris = [];
    for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; tris.push([a, c, b], [b, c, d]); }
    const start = this.pos.length;
    if (!flat) {
      for (const [a, b, c] of tris) { const n = cross(sub(P[b], P[a]), sub(P[c], P[a])); for (const k of [a, b, c]) for (let q = 0; q < 3; q++) N[k][q] += n[q]; }
      if (closed) for (let j = 0; j <= nw; j++) { const a = N[j * (nu + 1)], b = N[j * (nu + 1) + nu]; for (let q = 0; q < 3; q++) a[q] = b[q] = a[q] + b[q]; }
      for (let i = 0; i < N.length; i++) N[i] = unit(N[i]);
    }
    if (flat) {
      for (const t of tris) { if (same(P[t[0]], P[t[1]]) || same(P[t[1]], P[t[2]]) || same(P[t[0]], P[t[2]])) continue; for (const k of t) { this.pos.push(...P[k]); this.col.push(...C[k]); } }
      this.flat(start);
    } else {
      for (let i = 0; i < P.length; i++) { this.pos.push(...P[i]); this.col.push(...C[i]); this.nor.push(...N[i]); }
      for (const [a, b, c] of tris) if (!same(P[a], P[b]) && !same(P[b], P[c]) && !same(P[a], P[c])) this.idx.push(start / 3 + a, start / 3 + b, start / 3 + c);
    }
    return this;
  }
  // A tube along a curve: trunks, branches, stems, tentacles. radius(t, angle), tone(t, angle).
  limb(points, radius, tone, { sides = 6, steps = 5, flat = false } = {}) {
    const path = curve(points, steps), frames = [];
    let side = null;
    for (let i = 0; i <= steps; i++) {
      const dir = unit(sub(path[Math.min(steps, i + 1)], path[Math.max(0, i - 1)]));
      if (!side) side = unit(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      side = unit(along(side, dir, -(side[0] * dir[0] + side[1] * dir[1] + side[2] * dir[2])));
      frames.push([side, cross(dir, side)]);
    }
    return this.sheet(sides, steps, (u, w) => {
      const i = Math.round(w * steps), a = -u * Math.PI * 2, k = Math.max(0, radius(w, a)), [x, y] = frames[i];
      return along(along(path[i], x, Math.cos(a) * k), y, Math.sin(a) * k);
    }, (u, w) => tone(w, -u * Math.PI * 2), { closed: true, flat });
  }
  // A lump with a lighter top.
  ball([x, y, z], size, low, high, { rough = 0, around = 8, up = 4 } = {}) {
    const [sx, sy, sz] = Array.isArray(size) ? size : [size, size, size], phase = this.random() * 9;
    return this.sheet(around, up, (u, w) => {
      const a = u * Math.PI * 2, b = (w - 0.5) * Math.PI, k = 1 + rough * Math.sin(a * 3 + phase + w * 7) * Math.sin(w * Math.PI) + rough * 0.6 * Math.sin(a * 5 - phase * 2);
      return [x + Math.cos(a) * Math.cos(b) * sx * k, y + Math.sin(b) * sy, z + Math.sin(a) * Math.cos(b) * sz * k];
    }, (u, w) => mix(low, high, w), { closed: true });
  }
  // `extra` holds small things that aren't drawn from far away. They go at the end.
  mesh(extra) {
    const main = this.idx.length;
    if (extra) { const at = this.pos.length / 3; for (const k of ['pos', 'nor', 'col']) for (const x of extra[k]) this[k].push(x); for (const i of extra.idx) this.idx.push(i + at); }
    if (!this.pos.length) return null;
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    out.setIndex(this.idx); // corners shared between triangles are worked out once
    out.userData = { main, all: this.idx.length };
    return out;
  }
}
export const bake = (parts, random) => new Clay(random).parts(parts).mesh();

// Gathers leaf cards. Each is a square, or a strip of squares, cut out of the leaf picture.
export class Leaves {
  constructor(random) { this.random = random; this.cards = []; }
  corner(cell, p, n, u, w, c, sway) { return [...p, ...n, ...c, (cell % CELLS_ACROSS + 0.008 + u * 0.984) / CELLS_ACROSS, (Math.floor(cell / CELLS_ACROSS) + 0.008 + w * 0.984) / 2, sway]; }
  // Facing the way of `out`, turned at random unless `up` is given.
  card(cell, p, out, wide, tall, low, high, { up, sway = 1, base = sway, light = out, foot = false } = {}) {
    const o = unit(out), x = unit(cross(up ?? [this.random() - 0.5, this.random() - 0.5, this.random() - 0.5], o)), y = cross(o, x), n = unit(light);
    const at = (a, b) => along(along(p, x, a * wide * 0.5), y, (foot ? b + 1 : b) * tall * 0.5);
    const [a, b, c, d] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => this.corner(cell, at(i, j), n, (i + 1) / 2, (j + 1) / 2, j < 0 ? low : high, j < 0 ? base : sway));
    this.cards.push([a, b, c, d]);
  }
  // Along a curve, for fronds and hanging strands. `across` is which way its width lies.
  strip(cell, points, across, wide, low, high, { steps = 4, sway = 1, light = [0, 1, 0], turned = false } = {}) {
    const path = curve(points, steps), x = unit(across), n = unit(light), row = path.map((p, i) => { const w = i / steps; return [-1, 1].map((k) => this.corner(cell, along(p, x, k * wide * 0.5), n, (k + 1) / 2, turned ? 1 - w : w, mix(low, high, w), sway * w)); });
    this.cards.push(row.flat());
  }
  // A cloud of cards around a centre, darker underneath and inside.
  puff(cell, [x, y, z], [rx, ry, rz], count, size, tone, { sway = 1, lift = 0, tall = 1 } = {}) {
    const r = this.random, turn = r() * 6.28;
    for (let i = 0; i < count; i++) {
      const h = 1 - ((i + 0.5) / count) * 1.55, a = i * 2.39996 + turn, k = Math.sqrt(Math.max(0, 1 - h * h)), d = [Math.cos(a) * k, h, Math.sin(a) * k], q = 0.86 + r() * 0.2;
      const out = unit([d[0] + (r() - 0.5) * 0.9, d[1] + (r() - 0.5) * 0.9, d[2] + (r() - 0.5) * 0.9]), u = lift + (0.5 + 0.5 * h) * tall + (r() - 0.5) * 0.16, w = size * (0.82 + r() * 0.4);
      this.card(cell, [x + d[0] * rx * q, y + d[1] * ry * q, z + d[2] * rz * q], out, w, w, tone(u - 0.1), tone(u + 0.12), { sway, light: [d[0] * 0.6, d[1] * 0.6 + 0.75, d[2] * 0.6 + 0.3] }); // lit from above all over: a pale leaf in the shade looks grey
    }
  }
  mesh() {
    const { cards, random } = this;
    if (!cards.length) return null;
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; } // so that drawing only some of them thins every tree alike
    const all = new Float32Array(cards.reduce((n, c) => n + c.length, 0) * 12);
    const idx = [];
    let at = 0;
    for (const c of cards) {
      for (let i = 0; i + 3 < c.length; i += 2) { const k = at / 12 + i; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      for (const p of c) { all.set(p, at); at += 12; }
    }
    const buffer = new THREE.InterleavedBuffer(all, 12), out = new THREE.BufferGeometry();
    for (const [name, size, from] of [['position', 3, 0], ['normal', 3, 3], ['color', 3, 6], ['uv', 2, 9], ['sway', 1, 11]]) out.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, from));
    out.setIndex(idx);
    return out;
  }
}

export function meshPair({ solid: s, glow: g }, shadow = true) {
  const group = new THREE.Group();
  if (s) {
    const m = new THREE.Mesh(s, toy);
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }
  if (g) {
    const m = new THREE.Mesh(g, glow);
    m.frustumCulled = false;
    group.add(m);
  }
  return group;
}

export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ico: new THREE.IcosahedronGeometry(1, 1),
  ico0: new THREE.IcosahedronGeometry(1, 0),
  ball: new THREE.IcosahedronGeometry(1, 3),
  octa: new THREE.OctahedronGeometry(1, 0),
  cone: new THREE.ConeGeometry(1, 1, 7),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  tube: new THREE.CylinderGeometry(1, 1, 1, 8),
  taper: new THREE.CylinderGeometry(0.62, 1, 1, 7),
  disc: new THREE.CylinderGeometry(1, 1, 1, 14),
  ring: new THREE.TorusGeometry(1, 0.1, 6, 22),
  arc: new THREE.TorusGeometry(1, 0.13, 6, 12, Math.PI),
  wedge: new THREE.BoxGeometry(1, 1, 1), // slopes up from the near end to the far end
  soft: new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), // a box with rounded edges
};
{
  const p = G.wedge.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, -0.499);
}
{
  const { position: p, normal: n } = G.soft.attributes, R = 0.13, w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const k of 'xyz') { v[k] = Math.abs(v[k]) < 0.3 ? Math.sign(v[k]) * (0.5 - R) : v[k]; w[k] = Math.min(0.5 - R, Math.max(R - 0.5, v[k])); }
    v.sub(w).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    w.addScaledVector(v, R);
    p.setXYZ(i, w.x, w.y, w.z);
  }
}
const ROUND = new Set([G.soft, G.ball, G.cone, G.tube, G.taper, G.disc, G.ring, G.arc]); // keep these smooth
