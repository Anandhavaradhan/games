// The sky-road and the lands it crosses.
import * as THREE from 'three';
import { bake, Clay, Leaves, solid, glow, halo, leafy, bend, clock, noise, rim, ramp, rgb, mix, dim, BEND_GLSL, G, LEAF } from './gfx.js';
import { PLANTS, BUILDINGS, cover } from './flora.js';
import { rng } from '../sim.js';

const CHUNK = 40;
const COUNT = 6;
const LOOKS = [0, 1, 2, 4]; // seeds
export const LAND_LENGTH = 720;

export const LANDS = [
  {
    name: 'Apricot Terraces', top: '#2a7f9e', mid: '#ffc59a', low: '#ffdcb8', sun: '#fff1c4', cloud: '#fff3e6', cloudShade: '#f0a08e',
    light: '#ffe6bf', sky: '#f0e4e2', ground: '#dfa598', power: 2.6, ambient: 1.7, stars: 0, sunY: 0.17, mote: '#ff9db4', moteFall: 0.5,
    road: ['#f7e3c8', '#efd3b8', '#fbeed8'], base: '#b9737a', grass: '#7fb58a', grassTop: '#d6dc8c', rock: '#bd7480',
  },
  {
    name: 'Jade Monsoon', top: '#06555f', mid: '#8fe0c0', low: '#d8f7da', sun: '#f4ffd8', cloud: '#e4fff0', cloudShade: '#4fae9f',
    light: '#f6ffdc', sky: '#d2f5e4', ground: '#6cb8a8', power: 2.3, ambient: 1.75, stars: 0, sunY: 0.3, mote: '#e2ff9a', moteFall: -0.3,
    road: ['#cfe3cf', '#bcd8c6', '#dcefd8'], base: '#2f6d6b', grass: '#238a6b', grassTop: '#7fe08e', rock: '#42858a',
  },
  {
    name: 'Plum Night', top: '#170d3a', mid: '#a8407f', low: '#ff8f86', sun: '#ffd9e6', cloud: '#c86a9f', cloudShade: '#3a1c5e',
    light: '#ffc6da', sky: '#a58cf0', ground: '#8a4c9c', power: 1.7, ambient: 1.65, stars: 1, sunY: 0.24, mote: '#ffe58a', moteFall: -0.12,
    road: ['#b9a2cf', '#a78fc2', '#cbb5dc'], base: '#4d2c68', grass: '#5b3b8c', grassTop: '#b46bc4', rock: '#6a3f8e',
  },
  {
    name: 'Frostlight Pass', top: '#2c62b4', mid: '#a9d4f7', low: '#dcebfb', sun: '#ffffff', cloud: '#f4faff', cloudShade: '#8fb0dc',
    light: '#fff4e6', sky: '#dcebff', ground: '#8fa4d4', power: 2.1, ambient: 1.95, stars: 0.4, sunY: 0.14, mote: '#ffffff', moteFall: 1.2,
    road: ['#d3deee', '#c3d1e8', '#e2eaf6'], base: '#6f88b8', grass: '#cfdff2', grassTop: '#eef6ff', rock: '#6b82b0',
  },
  {
    name: 'Coral Shallows', top: '#0b4a8c', mid: '#3cc4d2', low: '#b4f0e0', sun: '#fff6cf', cloud: '#dcfff6', cloudShade: '#2a93ae',
    light: '#fff8e4', sky: '#e2f4ec', ground: '#86bcc4', power: 2.3, ambient: 1.75, stars: 0, sunY: 0.4, mote: '#d6fbff', moteFall: -0.9,
    road: ['#efd6bd', '#e4c3aa', '#f6e4cf'], base: '#c06f86', grass: '#dba77f', grassTop: '#ffdfae', rock: '#bd6e88',
  },
];

// ---- scenery -------------------------------------------------------------
const TAU = Math.PI * 2;
const DEEP = 0.86; // islands are a little shorter than they are wide

// A floating island: a soft green top that hangs over a layered rock. Returns a
// function that gives the height of the ground at a place on it.
function island(c, l, r, index, x, y, z, w) {
  const land = LANDS[index], [p1, p2, p3] = [r() * TAU, r() * TAU, r() * TAU], deep = w * (1.15 + r() * 0.4), hump = 0.12 + w * 0.045;
  const edge = (a) => w * (1 + 0.13 * Math.sin(a * 2 + p1) + 0.08 * Math.sin(a * 3 + p2) + 0.05 * Math.sin(a * 5 + p3));
  const rise = (dx, dz) => 0.09 * Math.sin(dx * 1.7 + p1) * Math.sin(dz * 1.9 + p2);
  const on = (dx, dz) => { const d = Math.hypot(dx, dz / DEEP) / edge(Math.atan2(dz / DEEP, dx)); return y + 0.22 + hump * Math.max(0, 1 - d * d) + rise(dx, dz); };
  const [grass, high, rock, base, pale] = [land.grass, land.grassTop, land.rock, land.base, land.road[1]].map(rgb);
  c.sheet(20, 5, (u, v) => {
    const a = -u * TAU, over = v > 0.99, d = over ? 1.035 : v * 1.17, k = edge(a) * Math.min(d, 1), px = Math.cos(a) * k * (over ? 1.03 : 1), pz = Math.sin(a) * k * DEEP * (over ? 1.03 : 1);
    return [x + px, over ? y - 0.16 - 0.2 * Math.abs(Math.sin(a * 6.5 + p3)) - w * 0.03 : on(px, pz) - (v > 0.8 ? 0.05 : 0), z + pz];
  }, (u, v) => dim(mix(high, grass, Math.min(1, v * v * 1.1)), v > 0.99 ? 0.78 : 0.94 + r() * 0.12), { closed: true });
  c.sheet(15, 7, (u, v) => {
    const a = -u * TAU, k = edge(a) * 0.97 * ((1 - v) ** 0.72 * (0.8 + 0.2 * Math.cos(v * 17 + p1)) + 0.02) * (0.9 + r() * 0.2);
    return [x + Math.cos(a) * k + v * v * w * 0.12 * Math.cos(p2), y - 0.1 - deep * v * (0.94 + r() * 0.08), z + Math.sin(a) * k * DEEP];
  }, (u, v) => { const band = Math.sin(v * 21 + p1 + Math.sin(u * TAU * 2 + p2) * 0.8); return dim(mix(mix(rock, base, 0.5 + 0.5 * Math.sin(v * 9 + p2)), pale, band > 0.55 ? 0.34 : 0), (1.08 - v * 0.42) * (0.94 + r() * 0.12)); }, { closed: true, flat: true });
  const vine = ramp(land.grass, land.grassTop); // roots and vines trail from the edge
  for (let i = 0; i < Math.round(w * 2.2); i++) {
    const a = r() * TAU, k = edge(a), q = [x + Math.cos(a) * k, y - 0.1, z + Math.sin(a) * k * DEEP], len = 0.7 + r() * w * 0.32, o = [Math.cos(a), 0, Math.sin(a)];
    l.strip(LEAF.strand, [q, [q[0] + o[0] * 0.04, q[1] - len * 0.5, q[2] + o[2] * 0.04], [q[0] - o[0] * 0.12, q[1] - len, q[2] - o[2] * 0.12]], [-o[2], 0, o[0]], 0.55, dim(vine(0.1), 0.85), vine(0.7), { steps: 2, sway: 0.5, light: [o[0], 0.6, o[2]], turned: true });
  }
  return on;
}

// A paving stone with worn, sloping edges.
const SLAB = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
function slab(c, x, y, z, w, d, colour, r) {
  const cut = 0.075, low = dim(colour, 0.66), p = SLAB.map(([i, k]) => [x + i * (w / 2 - cut), y + (r() - 0.5) * 0.014, z + k * (d / 2 - cut)]), q = SLAB.map(([i, k]) => [x + (i * w) / 2, y - 0.07, z + (k * d) / 2]);
  const start = c.pos.length, face = (...m) => { for (const [v, tone] of m) { c.pos.push(...v); c.col.push(...tone); } };
  face([p[0], colour], [p[2], colour], [p[1], colour], [p[0], colour], [p[3], colour], [p[2], colour]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face([p[i], colour], [p[j], colour], [q[i], low], [p[j], colour], [q[j], low], [q[i], low]); }
  c.flat(start);
}

// Building a piece takes a while, so it stops for breath at each `yield`.
function* buildChunk(index, seed) {
  const land = LANDS[index], r = rng(seed * 977 + index * 31 + 3);
  const c = new Clay(r), d = new Clay(r), g = new Clay(r), l = new Leaves(r), road = land.road.map(rgb), vine = ramp(land.grass, land.grassTop);
  // paving: big slabs laid unevenly, an inlaid line between lanes, and a low wall each side
  for (let lane = 0; lane < 3; lane++) for (let z = 0; z < CHUNK;) {
    const x = (lane - 1) * 2.4, long = Math.min(CHUNK - z, [2, 2, 4][Math.floor(r() * 3)]), split = long === 2 && r() < 0.45, tone = () => dim(road[Math.floor(r() * 3)], 0.93 + r() * 0.12), h = () => -r() * 0.02;
    if (split) { const a = 0.9 + r() * 0.5; slab(c, x - 1.14 + a / 2, h(), -z - 1, a - 0.03, long - 0.05, tone(), r); slab(c, x + 1.14 - (2.28 - a) / 2, h(), -z - 1, 2.25 - a, long - 0.05, tone(), r); } else slab(c, x, h(), -z - long / 2, 2.27, long - 0.05, tone(), r);
    z += long;
  }
  const inlay = dim(rgb(land.base), 1.25), edging = [];
  for (const k of [-1, 1]) {
    edging.push([G.box, land.base, { p: [k * 1.2, -0.06, -CHUNK / 2], s: [0.12, 0.1, CHUNK], top: `#${[0, 1, 2].map((i) => Math.round(255 * Math.min(1, inlay[i]) ** 0.4545).toString(16).padStart(2, '0')).join('')}` }]);
    for (let z = 0; z < CHUNK; z += 4) {
      if (r() < 0.93) slab(c, k * 3.92, 0.3 + r() * 0.03, -z - 2, 0.5, 3.2, dim(road[2], 0.98), r);
      edging.push([G.box, land.road[0], { p: [k * 3.92, 0.06, -z - 2], s: [0.4, 0.42, 3.1], r: [0, (r() - 0.5) * 0.03, 0], top: land.road[2] }]);
      edging.push([G.box, land.road[1], { p: [k * 3.92, 0.2, -z], s: [0.56, 0.72, 0.56], j: 0.03, top: land.road[2] }], [G.cone4, land.base, { p: [k * 3.92, 0.68, -z], s: [0.44, 0.24, 0.44], r: [0, Math.PI / 4, 0], top: land.road[1] }]);
      for (let i = 0; i < 3; i++) { const s = 0.3 + r() * 0.3, q = r() * 0.3; l.card(index === 0 && r() < 0.4 ? LEAF.flower : LEAF.grass, [k * (3.62 + r() * 0.06), -0.05, -z - r() * 4], [r() - 0.5, 0, 1], s * 1.2, s, vine(q), vine(0.6 + q), { up: [0, 1, 0], foot: true, base: 0, sway: 0.3, light: [-k * 0.3, 1, 0] }); }
      if (r() < 0.6) { const at = -z - r() * 4, len = 0.9 + r() * 1.6, q = k * 4.2; l.strip(LEAF.strand, [[q, 0.3, at], [q + k * 0.12, 0.3 - len * 0.5, at], [q + k * 0.04, 0.3 - len, at]], [0, 0, 1], 0.75, vine(0.2), vine(0.8), { steps: 2, sway: 0.4, light: [k, 0.6, 0], turned: true }); }
    }
  }
  c.parts([...edging, [G.box, land.base, { p: [0, -0.42, -CHUNK / 2], s: [8.1, 0.6, CHUNK] }]]);
  yield;
  const under = ramp(land.rock, land.base, land.road[1]);
  for (let i = 0; i < 8; i++) {
    const h = 3.4 + r() * 3.6, x = (r() - 0.5) * 3, z = -(i + 0.5) * (CHUNK / 8), w = 2.4 + r() * 0.9, p = r() * TAU;
    c.sheet(10, 5, (u, v) => { const a = -u * TAU, k = w * ((1 - v) ** 0.8 * (0.85 + 0.15 * Math.cos(v * 15 + p)) + 0.02) * (0.88 + r() * 0.24); return [x + Math.cos(a) * k, -0.62 - h * v, z + Math.sin(a) * k * 1.15]; }, (u, v) => dim(under(0.5 - v * 0.5 + (Math.sin(v * 18 + p) > 0.5 ? 0.25 : 0)), 0.92 + r() * 0.14), { closed: true, flat: true });
  }
  // lantern posts, twenty metres apart to match the flames in World
  const iron = ramp('#33203c', '#6d4468');
  for (const z of [-10, -30]) for (const k of [-1, 1]) {
    c.limb([[k * 4.5, -0.3, z], [k * 4.5, 1.2, z], [k * 4.52, 2.35, z], [k * 4.36, 2.72, z], [k * 4.16, 2.62, z]], (t) => 0.055 + 0.09 * Math.exp(-t * 9) + (Math.abs(t - 0.32) < 0.05 ? 0.03 : 0), (t) => iron(t), { sides: 5, steps: 10 });
    c.sheet(6, 3, (u, v) => { const a = -u * TAU, d = 0.03 + 0.34 * v ** 1.5; return [k * 4.16 + Math.cos(a) * d, 2.6 - 0.26 * v ** 0.7, z + Math.sin(a) * d]; }, (u, v) => mix(rgb('#ffb07e'), rgb('#c23f4a'), v), { closed: true, flat: true });
    const bars = [[G.disc, '#c23f4a', { p: [k * 4.16, 1.72, z], s: [0.2, 0.07, 0.2], top: '#ff9a72' }], [G.cone, '#c23f4a', { p: [k * 4.16, 1.6, z], s: [0.09, 0.18, 0.09], r: [Math.PI, 0, 0] }]];
    for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, x = k * 4.16 + Math.cos(a) * 0.19, q = z + Math.sin(a) * 0.19; d.limb([[x, 1.73, q], [x, 2.35, q]], () => 0.015, () => iron(0.5), { sides: 3, steps: 1 }); }
    d.parts(bars);
  }
  yield;
  // islands on both sides
  const boulder = (x, y, z, s) => [G.ico0, land.rock, { p: [x, y, z], s: [s * 1.2, s * 0.8, s], r: [0, r() * 6, 0], j: 0.3, top: land.road[1] }];
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = 2.5 + r() * 2.5, x = k * (6.4 + w * 1.15 + r() * 4 + (i % 2) * 5), y = -1.8 + r() * 1.8, z = -6 - i * 13 - r() * 5, on = island(c, l, r, index, x, y, z, w);
      yield;
      const n = w > 3.4 ? 2 : 1, turn = r() * TAU;
      for (let t = 0; t < n; t++) { const dx = Math.cos(turn + t * Math.PI) * w * 0.42 * (n - 1 + r() * 0.4), dz = Math.sin(turn + t * Math.PI) * w * 0.34 * (n - 1 + r() * 0.4); PLANTS[index](c, g, l, r, x + dx, on(dx, dz), z + dz, 0.78 + r() * 0.42); }
      yield;
      cover(index, l, d, r, x, z, w, DEEP, on);
      const rocks = [];
      for (let t = 0; t < 4; t++) { const a = r() * TAU, far = w * (0.45 + r() * 0.4); rocks.push(boulder(x + Math.cos(a) * far, on(Math.cos(a) * far, Math.sin(a) * far * DEEP) + 0.02, z + Math.sin(a) * far * DEEP, 0.16 + r() * 0.3)); }
      d.parts(rocks);
      yield;
    }
    const w = 7 + r() * 6, x = k * (32 + r() * 22), y = -9 + r() * 15, z = -r() * CHUNK, on = island(c, l, r, index, x, y, z, w), house = r() < 0.6;
    yield;
    if (house) BUILDINGS[index](c, g, l, r, x, on(0, 0), z, 1.25 + r() * 0.5);
    for (let t = 0; t < 5; t++) { const a = (t / 5) * TAU + r(), d = w * (house ? 0.68 : 0.3 + r() * 0.4), dx = Math.cos(a) * d, dz = Math.sin(a) * d * DEEP; PLANTS[index](c, g, l, r, x + dx, on(dx, dz), z + dz, 1.2 + r() * 0.8, true); yield; }
    cover(index, l, d, r, x, z, w, DEEP, on, 0.6);
    if (index === 1) { // a waterfall
      const wx = x - k * w * 0.92;
      g.sheet(6, 8, (u, v) => { const o = v * 24; return [wx - k * (0.3 + Math.sqrt(v) * 2.2), y + 0.25 - o - (v < 0.05 ? -0.1 : 0), z + (u - 0.5) * (1.8 + v * 1.6) * k]; }, (u, v) => dim(mix(rgb('#bff5e6'), rgb('#ffffff'), Math.round(u * 6) % 2 ? 0.85 : 0.15), 0.86 - v * 0.12));
    }
  }
  yield;
  // an old aqueduct over the road, built of cut stone
  if (seed % 3 === 0) {
    const z = -20, stone = [];
    for (const k of [-1, 1]) for (let i = 0; i < 9; i++) stone.push([G.box, i % 2 ? land.road[0] : land.road[1], { p: [k * (6.2 + (r() - 0.5) * 0.06), -3.4 + i * 1.22, z], s: [1.7 - i * 0.045, 1.16, 1.9 - i * 0.05], j: 0.05, top: land.road[2] }]);
    for (let i = 0; i < 13; i++) { const a = (i / 12) * Math.PI; stone.push([G.box, i % 2 ? land.road[1] : land.road[0], { p: [Math.cos(a) * 5.75, 7.4 + Math.sin(a) * 3.1, z], s: [1.5, i === 6 ? 1.35 : 1.02, 1.75], r: [0, 0, a - Math.PI / 2], j: 0.05, top: land.road[2] }]); }
    for (let i = 0; i < 10; i++) stone.push([G.box, land.road[i % 3], { p: [-7.2 + i * 1.6, 11.35 + (r() - 0.5) * 0.05, z], s: [1.55, 0.72, 2.2], j: 0.05, top: land.road[2] }]);
    for (let i = 0; i < 7; i++) if (r() < 0.8) stone.push([G.box, land.base, { p: [-6.9 + i * 2.3, 11.95, z + 0.75], s: [0.5, 0.5, 0.5], j: 0.05, top: land.road[1] }]);
    c.parts(stone);
    for (let i = 0; i < 20; i++) { const x = -7 + i * 0.74, len = 0.9 + r() * 2.1; l.strip(LEAF.strand, [[x, 11.6, z + 1.13], [x, 11.6 - len * 0.5, z + 1.2], [x, 11.6 - len, z + 1.13]], [1, 0, 0], 0.95, vine(0.15), vine(0.85), { steps: 3, sway: 0.7, light: [0, 0.6, 1], turned: true }); }
    for (let i = 0; i < 16; i++) l.card(LEAF.grass, [-7 + i * 0.93, 11.65, z + (r() - 0.5) * 1.6], [0, 0, 1], 0.8, 0.7, vine(0.2), vine(0.9), { up: [0, 1, 0], foot: true, base: 0, sway: 0.5, light: [0, 1, 0] });
  }
  yield;
  const solid = c.mesh(d);
  yield;
  return { solid, glow: g.mesh(), leaf: l.mesh() };
}

// ---- sky -----------------------------------------------------------------
const NOISE = /* glsl */ `
  uniform sampler2D uNoise;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { return texture2D(uNoise, p * 0.125).g; }
  float fbm(vec2 p) { return texture2D(uNoise, p * 0.125).r; }`;

const m4 = new THREE.Matrix4();
const tint = new THREE.Color();

// The leaves are in a random order, so drawing only the first ones thins them evenly.
function trim() { const g = this.geometry; g.setDrawRange(0, Math.ceil((g.index.count * this.userData.part) / 6) * 6); }
function plain() { const g = this.geometry; g.setDrawRange(0, this.userData.far ? g.userData.main : g.userData.all); }

export class World {
  constructor(scene) {
    this.scene = scene;
    this.mix = {};
    for (const k of ['top', 'mid', 'low', 'sun', 'cloud', 'cloudShade', 'light', 'sky', 'ground', 'mote']) this.mix[k] = new THREE.Color(LANDS[0][k]);
    for (const k of ['power', 'ambient', 'stars', 'sunY', 'moteFall']) this.mix[k] = LANDS[0][k];
    scene.fog = new THREE.Fog(this.mix.low, 55, 205);

    this.hemi = new THREE.HemisphereLight(this.mix.sky, this.mix.ground, 1.5);
    this.sun = new THREE.DirectionalLight(this.mix.light, 2.4);
    this.sun.position.set(-9, 17, 9);
    this.sun.target.position.set(0, 0, -14);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 34, bottom: -18, near: 1, far: 70 });
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.hemi, this.sun, this.sun.target);

    const m = this.mix;
    this.skyUniforms = { uNoise: { value: noise }, uTime: clock, uTop: { value: m.top }, uMid: { value: m.mid }, uLow: { value: m.low }, uSun: { value: m.sun }, uCloud: { value: m.cloud }, uShade: { value: m.cloudShade }, uStars: { value: 0 }, uSunY: { value: 0.17 }, uBend: bend };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.skyUniforms,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vDir; uniform vec3 uTop, uMid, uLow, uSun, uCloud, uShade; uniform float uTime, uStars, uSunY; uniform vec2 uBend;
        ${NOISE}
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 c = mix(uLow, uMid, smoothstep(-0.02, 0.16, h));
          c = mix(c, uTop, smoothstep(0.1, 0.62, h));
          // hills far away, one range behind the other
          if (h < 0.3) {
            float way = atan(d.x, -d.z) - uBend.x * 160.0;
            for (int i = 0; i < 2; i++) {
              float k = float(i), n = texture2D(uNoise, vec2(way * (0.34 + k * 0.22) + k * 0.37, 0.21 + k * 0.4)).r, top = 0.02 + (0.26 - k * 0.12) * n * n * 1.7;
              c = mix(c, mix(uLow, mix(uMid, uShade, 0.55), (0.3 + k * 0.2) * smoothstep(-0.01, top + 0.05, h)), smoothstep(top + 0.004, top - 0.004, h));
            }
          }
          vec3 sd = normalize(vec3(0.26 - uBend.x * 160.0, uSunY, -1.0));
          float a = acos(clamp(dot(d, sd), -1.0, 1.0));
          c += uSun * (0.5 * exp(-a * 5.5) + 0.35 * exp(-a * 18.0));
          float disc = smoothstep(0.093, 0.088, a);
          float bands = uStars > 0.5 ? 1.0 - 0.16 * smoothstep(0.45, 0.62, noise(d.xy * 26.0)) : 1.0;
          c = mix(c, uSun * 1.35 * bands, disc);
          vec2 p = d.xz / (h + 0.16);
          float w = fbm(p * vec2(0.8, 1.7) + vec2(uTime * 0.012, 0.0));
          float cl = smoothstep(0.5, 0.78, w) * smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.55, 0.95, h));
          vec3 cc = mix(uShade, uCloud, smoothstep(0.5, 0.86, fbm(p * vec2(0.8, 1.7) + vec2(uTime * 0.012, 0.09))));
          c = mix(c, cc, cl * 0.78 * (1.0 - disc * 0.5));
          if (uStars > 0.01) {
            vec2 g = vec2(atan(d.x, -d.z) * 46.0, h * 60.0), id = floor(g);
            float n = hash(id);
            float s = smoothstep(0.12, 0.0, length(fract(g) - 0.5 - (vec2(hash(id + 3.0), hash(id + 7.0)) - 0.5) * 0.7)) * step(0.86, n);
            c += s * uStars * smoothstep(0.12, 0.4, h) * (0.6 + 0.6 * sin(uTime * 2.0 + n * 90.0)) * (1.0 - cl);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    sky.frustumCulled = false;
    sky.renderOrder = 20; // after the solid things, so hidden sky is never shaded
    scene.add(sky);

    this.seaUniforms = { ...this.skyUniforms, uS: { value: 0 } };
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 460, 60, 60).rotateX(-Math.PI / 2).translate(0, -21, -200), new THREE.ShaderMaterial({
      uniforms: this.seaUniforms,
      vertexShader: `varying vec3 vW; ${BEND_GLSL} void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * bendWorld(w); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; uniform vec3 uLow, uCloud, uShade, uMid; uniform float uTime, uS;
        ${NOISE}
        void main() {
          vec2 p = vec2(vW.x, vW.z - uS * 0.6) * 0.032;
          float n = fbm(p + fbm(p * 0.7 + uTime * 0.02) * 1.4);
          vec3 c = mix(uShade, mix(uMid, uCloud, 0.6), smoothstep(0.28, 0.72, n));
          c = mix(c, uLow, smoothstep(40.0, 190.0, length(vW.xz)));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    sea.frustumCulled = false;
    sea.renderOrder = 10;
    scene.add(sea);

    // Four looks for each land, kept once made. Only the first land is needed to
    // open the game. The rest are made on the title screen, and while you run.
    this.bank = LANDS.map(() => []);
    this.ready = false;
    this.lush = 1; // how many of the leaves to draw
    this.chunks = Array.from({ length: COUNT }, () => {
      const a = new THREE.Mesh(this.piece(0, 0).solid, solid);
      const b = new THREE.Mesh(this.piece(0, 0).solid, glow), l = new THREE.Mesh(this.piece(0, 0).leaf, leafy);
      a.receiveShadow = true;
      a.castShadow = true;
      a.frustumCulled = b.frustumCulled = l.frustumCulled = false;
      a.onBeforeRender = a.onBeforeShadow = plain;
      l.onBeforeRender = trim;
      scene.add(a, b, l);
      return { a, b, l, index: null };
    });

    // lantern flames that catch as you come near
    const n = (COUNT * CHUNK) / 10;
    this.flames = new THREE.InstancedMesh(bake([[G.ball, '#ff9a3d', { s: [0.17, 0.24, 0.17], top: '#fff2b0', boost: 1.9 }]]), glow, n);
    this.pools = new THREE.InstancedMesh(poolGeometry(), halo, n);
    for (const x of [this.flames, this.pools]) { x.frustumCulled = false; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(x); }

    this.motes = this.buildMotes();
    scene.add(this.motes);
    this.landIndex = 0;
  }

  buildMotes() {
    const n = 260, p = new Float32Array(n * 3), k = new Float32Array(n);
    for (let i = 0; i < n; i++) { p.set([Math.random() * 44, Math.random() * 16, Math.random() * 70], i * 3); k[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    this.moteUniforms = { uTime: clock, uS: { value: 0 }, uFall: { value: 0 }, uColour: { value: this.mix.mote }, uScale: { value: 900 }, uBend: bend };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.moteUniforms,
      vertexShader: /* glsl */ `
        attribute float k; varying float vA; uniform float uTime, uS, uFall, uScale; ${BEND_GLSL}
        void main() {
          vec3 p = position;
          p.x = mod(p.x + sin(uTime * 0.7 + k * 40.0) * 1.2, 44.0) - 22.0;
          p.y = mod(p.y - uFall, 16.0) - 2.0;
          p.z = mod(p.z + uS, 70.0) - 64.0;
          vec4 mv = viewMatrix * bendWorld(vec4(p, 1.0));
          vA = (0.55 + 0.45 * sin(uTime * 2.0 + k * 60.0)) * smoothstep(-64.0, -45.0, p.z) * smoothstep(-1.5, -5.0, mv.z);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * (0.05 + 0.08 * k) / max(1.0, -mv.z);
        }`,
      fragmentShader: 'varying float vA; uniform vec3 uColour; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColour * 1.25, smoothstep(0.5, 0.2, d) * vA * 0.85);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    m.frustumCulled = false;
    return m;
  }

  // A finished piece. If it's needed before its turn, the rest is built on the spot.
  piece(land, k) {
    const { bank } = this;
    if (!bank[land][k]?.solid) { const job = bank[land][k] ?? buildChunk(land, LOOKS[k]); let step; do step = job.next(); while (!step.done); bank[land][k] = step.value; }
    return bank[land][k];
  }
  // Works on the missing pieces for about `ms`, nearest land first. False once all are done.
  prepare(ms, from = 0) {
    const end = performance.now() + ms;
    for (let i = 0; i < LANDS.length; i++) for (let k = 0; k < LOOKS.length; k++) {
      const land = (from + i) % LANDS.length;
      if (this.bank[land][k]?.solid) continue;
      const job = (this.bank[land][k] ??= buildChunk(land, LOOKS[k]));
      do { const step = job.next(); if (step.done) { this.bank[land][k] = step.value; break; } } while (performance.now() < end);
      if (performance.now() >= end) return true;
    }
    return false;
  }

  landAt(s) {
    return Math.floor(Math.max(0, s) / LAND_LENGTH) % LANDS.length;
  }

  update(s, dt, halos, idle) {
    if (!this.ready) this.ready = !this.prepare(idle ? 5 : 2, this.landAt(s)); // a little in each frame, so that it never shows
    // place chunks
    const first = Math.floor((s - 14) / CHUNK);
    for (let i = 0; i < COUNT; i++) {
      const index = first + i;
      const c = this.chunks[((index % COUNT) + COUNT) % COUNT];
      if (c.index !== index) {
        c.index = index;
        const pick = this.piece(this.landAt(index * CHUNK), (((index * 7 + 5) % 11) + 11) % 11 % LOOKS.length);
        c.a.geometry = pick.solid;
        c.b.visible = !!pick.glow;
        if (pick.glow) c.b.geometry = pick.glow;
        c.l.geometry = pick.leaf;
      }
      c.a.position.z = c.b.position.z = c.l.position.z = s - index * CHUNK;
      c.a.castShadow = i < 2; // shadows reach about forty metres
    }
    // what is far off needs fewer leaves and no small things
    for (const { a, l } of this.chunks) { const far = -l.position.z; l.userData.part = this.lush * (far < 50 ? 1 : far < 90 ? 0.7 : 0.45); a.userData.far = far > 100 * this.lush; }
    // lanterns
    const base = Math.floor((s - 14) / 20) * 20 + 10;
    for (let i = 0; i < this.flames.count; i++) {
      const at = base + Math.floor(i / 2) * 20;
      const x = (i % 2 ? 1 : -1) * 4.16;
      const u = THREE.MathUtils.clamp((s + 26 - at) / 9, 0, 1);
      const pop = u * (1 + Math.sin(u * Math.PI) * 0.7) * (1 + Math.sin(clock.value * 11 + i * 2) * 0.07 * u);
      m4.makeScale(pop + 1e-4, pop + 1e-4, pop + 1e-4).setPosition(x, 2.04, s - at);
      this.flames.setMatrixAt(i, m4);
      if (halos && u > 0) halos.add(x, 2.04, s - at, 0.62 * pop, 0.27 * pop, 0.07 * pop, 2.6);
      m4.makeScale(pop + 1e-4, 1, pop + 1e-4).setPosition(x * 0.86, 0.035, s - at);
      this.pools.setMatrixAt(i, m4);
    }
    this.flames.instanceMatrix.needsUpdate = this.pools.instanceMatrix.needsUpdate = true;

    // blend the light towards the land underfoot
    const land = LANDS[this.landAt(s + 30)];
    const k = 1 - Math.exp(-dt * 0.9);
    for (const key in this.mix) {
      if (this.mix[key].isColor) this.mix[key].lerp(tint.set(land[key]), k);
      else this.mix[key] += (land[key] - this.mix[key]) * k;
    }
    const m = this.mix;
    this.scene.fog.color.copy(m.low);
    this.hemi.color.copy(m.sky);
    this.hemi.groundColor.copy(m.ground);
    this.hemi.intensity = m.ambient;
    this.sun.color.copy(m.light);
    this.sun.intensity = m.power;
    rim.value.copy(m.light).multiplyScalar(0.42);
    this.skyUniforms.uStars.value = m.stars;
    this.skyUniforms.uSunY.value = m.sunY;
    this.seaUniforms.uS.value = s;
    this.moteUniforms.uS.value = s;
    this.moteUniforms.uFall.value += m.moteFall * dt * 2;
    bend.value.x = Math.sin(s / 170) * 0.00085 + Math.sin(s / 71) * 0.0003;
    bend.value.y = 0.00085 + Math.sin(s / 240) * 0.00035;
  }
}

function poolGeometry() {
  const g = new THREE.CircleGeometry(1.9, 20).rotateX(-Math.PI / 2);
  const c = new Float32Array(g.attributes.position.count * 3);
  c.set([0.55, 0.24, 0.07]); // bright in the middle, nothing at the rim
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
