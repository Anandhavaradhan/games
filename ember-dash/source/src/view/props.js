// Obstacles and pick-ups. Everything that hurts is made of, or stained by, ink.
import { bake, Clay, curve, ramp as shade, rgb, mix, dim, unit, G } from './gfx.js';
import { rng } from '../sim.js';

const INK = '#1a1030', INK2 = '#3a2560', STONE = '#e9d9c4', STONE2 = '#b79f94', EYE = '#e8fff4';
const PINK = '#ff4d7d', TEAL = '#4df0d0';

const eyes = (x, y, z, s = 1, tilt = 0.35, boost = 1.6) => [-1, 1].map((k) => [G.ball, EYE, { p: [x + k * 0.2 * s, y, z], s: [0.11 * s, 0.15 * s, 0.05], r: [0, 0, k * tilt], boost }]);
// Small glowing arrows that say how to get past: up to jump, down to roll.
const arrow = (x, y, z, dir, colour) => [-1, 1].map((k) => [G.box, colour, { p: [x + k * 0.13, y, z], s: [0.34, 0.09, 0.04], r: [0, 0, -k * dir * 0.75], boost: 1.7 }]);

const TAU = Math.PI * 2;
const tar = shade(INK, '#2a1a4a', INK2), vine = shade('#2c1038', '#6b2468', '#b0508c');
const make = (seed, f) => { const r = rng(seed), s = new Clay(r), g = new Clay(r); f(s, g, r); return { solid: s.mesh(), glow: g.mesh() }; };
// Ink running down: thin at the top, with a heavy drop at the end.
const drip = (s, x, y, z, len, w) => s.limb([[x, y, z], [x, y - len * 0.5, z + 0.02], [x, y - len, z]], (t) => (t > 0.99 ? 0 : w * (0.95 - t * 0.6 + 0.55 * Math.exp(-(((t - 0.84) / 0.12) ** 2)))), (t) => tar(0.35 + t * 0.3), { sides: 7, steps: 9 });
// A puddle of ink sitting on top of something, with a wavy edge.
const pour = (s, r, x, y, z, w, h, d) => { const p = r() * TAU; s.sheet(18, 5, (u, v) => { const a = -u * TAU, k = Math.sin(v * 1.75) * (1 + 0.09 * Math.sin(a * 4 + p) * v + 0.05 * Math.sin(a * 7 + p) * v); return [x + Math.cos(a) * w * k, y + Math.cos(v * 1.75) * h, z + Math.sin(a) * d * k]; }, (u, v) => tar(1 - v * 0.8), { closed: true }); };
const tentacle = (s, points, w, more = {}) => s.limb(points, (t) => w * (1 - t * 0.82), (t, a) => dim(vine(0.15 + t * 0.85), 0.85 + 0.25 * Math.cos(a)), { sides: 7, steps: 12, ...more });
const thorns = (s, points, n, w, r) => { for (let i = 1; i <= n; i++) { const p = curve(points, n + 1)[i], a = r() * 2.4 + 0.3, d = [Math.cos(a), Math.sin(a), (r() - 0.5) * 1.2], q = unit(d); s.limb([p, [p[0] + q[0] * w * 2.6, p[1] + q[1] * w * 2.6, p[2] + q[2] * w * 2.6]], (t) => w * 0.5 * (1 - t), (t) => mix(rgb('#5a2560'), rgb(PINK), t), { sides: 5, steps: 1 }); } };
// Weathered stone blocks with rounded edges.
const stone = (s, list) => s.parts(list.map(([colour, p, size, turn = 0, top = '#fff1dc']) => [G.soft, colour, { p, s: size, r: [0, turn, 0], top }]));

export const obstacles = {
  bramble: () => make(5, (s, g, r) => {
    for (let i = 0; i < 7; i++) {
      const x = -1.02 + i * 0.3, h = 0.62 + r() * 0.34, z = (r() - 0.5) * 0.5, w = 0.42 + r() * 0.12, path = [[x - w, -0.08, z], [x - w * 0.75, h * 0.72, z + 0.1], [x + (r() - 0.5) * 0.2, h, z + (r() - 0.5) * 0.3], [x + w * 0.8, h * 0.66, z - 0.1], [x + w, -0.08, z]];
      s.limb(path, (t) => 0.062 + 0.02 * Math.sin(t * Math.PI), (t, a) => dim(vine(0.2 + 0.6 * Math.sin(t * Math.PI)), 0.85 + 0.2 * Math.cos(a * 2)), { sides: 7, steps: 10 });
      thorns(s, path, 6, 0.075, r);
      if (i % 2) for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; g.parts([[G.ball, k % 2 ? '#ff6f98' : PINK, { p: [x + Math.cos(a) * 0.09, h + 0.09, z + 0.1 + Math.sin(a) * 0.09], s: [0.085, 0.035, 0.055], r: [0, -a, 0.5], boost: 1.6 }]]); }
      if (i % 2) g.ball([x, h + 0.12, z + 0.1], 0.05, [2, 1.5, 0.6], [2.2, 1.9, 1], { around: 6, up: 4 });
    }
    g.parts(arrow(0, 0.42, 0.5, 1, TEAL));
  }),
  ink: () => make(9, (s, g, r) => {
    for (const [x, z, a, b] of [[0, 0, 1.05, 1.45], [-0.35, 0.9, 0.7, 0.75], [0.4, -0.95, 0.68, 0.7], [0.5, 0.7, 0.5, 0.6]]) {
      const p = r() * TAU, edge = (q) => 1 + 0.07 * Math.sin(q * 3 + p) + 0.04 * Math.sin(q * 5 - p), ring = (k, y, lift = 0) => (u, v) => { const q = -u * TAU, d = v * edge(q); return [x + Math.cos(q) * (a + k) * d, y + lift * (1 - v * v), z + Math.sin(q) * (b + k) * d]; };
      g.sheet(24, 1, ring(0.075, 0.014), () => dim(rgb('#a75cff'), 1.15), { closed: true });
      s.sheet(24, 3, ring(0, 0.022, 0.05), (u, v) => tar(0.55 - v * 0.55), { closed: true });
    }
    for (const [x, z, k] of [[-0.35, 0.3, 0.3], [0.45, -0.6, 0.21], [0.55, 0.75, 0.12], [-0.62, -0.7, 0.14], [0.1, 1.15, 0.09]]) s.ball([x, 0.05, z], [k, k * 0.72, k], tar(0.1), tar(1), { around: 10, up: 6 });
    g.parts([...eyes(-0.35, 0.18, 0.55, 0.55, -0.2), ...eyes(0.45, 0.13, -0.42, 0.4, 0.2)]);
  }),
  beam: () => make(12, (s, g, r) => {
    const wood = shade('#7d3a3a', '#c9604e', '#ef9a74');
    for (const k of [-1, 1]) {
      s.limb([[k * 1.12, 0, 0], [k * 1.1, 1.6, 0], [k * 1.06, 3.1, 0]], (t) => 0.15 - t * 0.02 + (t < 0.05 ? 0.09 : 0) + (Math.abs(t - 0.36) < 0.03 ? 0.035 : 0), (t) => (Math.abs(t - 0.36) < 0.05 ? rgb('#ffc65c') : wood(t)), { sides: 10, steps: 16 });
      stone(s, [[STONE2, [k * 1.12, 0.1, 0], [0.5, 0.26, 0.5], 0.1 * k]]);
    }
    // hanging boards with a carved line of arrows
    for (let i = 0; i < 5; i++) s.parts([[G.soft, i % 2 ? STONE : '#dcc8b2', { p: [-0.96 + i * 0.48, 1.84 + (r() - 0.5) * 0.05, 0], s: [0.465, 1.16, 0.3], top: '#fff1dc' }]]);
    s.parts([[G.soft, '#a34a44', { p: [0, 2.38, 0], s: [2.62, 0.2, 0.44], top: '#e07a5c' }], [G.soft, '#a34a44', { p: [0, 1.32, 0], s: [2.5, 0.13, 0.4], top: '#e07a5c' }]]);
    // and something asleep along the top
    s.sheet(16, 12, (u, v) => { const a = u * TAU, x = (v - 0.5) * 2.72, k = Math.sqrt(Math.max(0, 1 - Math.abs(v * 2 - 1) ** 5)) * (1 + 0.07 * Math.sin(v * 17) + 0.04 * Math.sin(a * 3)); return [x, 2.9 + Math.sin(a) * 0.52 * k, Math.cos(a) * 0.36 * k]; }, (u) => tar(0.5 + 0.5 * Math.sin(u * TAU)), { closed: true });
    for (let i = 0; i < 9; i++) drip(s, -1.14 + i * 0.285 + (r() - 0.5) * 0.08, 2.66, 0.2 + r() * 0.08, 0.3 + r() * 0.55, 0.085 + r() * 0.03);
    g.parts([...eyes(0, 2.95, 0.34, 1.25, 0.4), ...arrow(-0.62, 1.8, 0.17, -1, PINK), ...arrow(0, 1.8, 0.17, -1, PINK), ...arrow(0.62, 1.8, 0.17, -1, PINK)]);
  }),
  totem: () => make(21, (s, g, r) => {
    stone(s, [
      [STONE2, [0, 0.14, 0], [2.02, 0.32, 1.62], 0.02, STONE], [STONE, [0, 0.72, 0], [1.92, 0.92, 1.46], -0.05], [STONE2, [0, 1.24, 0], [2.04, 0.18, 1.6], 0.03, STONE],
      ['#f0e0ca', [0, 1.76, 0], [1.82, 0.94, 1.38], 0.03], [STONE2, [0, 2.28, 0], [2.02, 0.18, 1.58], -0.03, STONE], [STONE, [0, 2.7, 0], [1.9, 0.74, 1.46], 0.05],
      [STONE, [0, 1.58, 0.72], [0.26, 0.42, 0.24]], [STONE2, [-0.46, 2.06, 0.7], [0.62, 0.16, 0.2]], [STONE2, [0.46, 2.06, 0.7], [0.62, 0.16, 0.2]], // nose and brows
      [STONE, [-1.02, 1.7, 0], [0.22, 0.66, 0.5]], [STONE, [1.02, 1.7, 0], [0.22, 0.66, 0.5]], // ears
    ]);
    s.parts([[G.soft, INK, { p: [0, 0.74, 0.7], s: [1.02, 0.42, 0.12] }]]);
    for (let i = 0; i < 5; i++) s.parts([[G.soft, '#fff1dc', { p: [-0.36 + i * 0.18, 0.88 - (i % 2) * 0.29, 0.76], s: [0.14, 0.18, 0.09] }]]); // teeth
    for (const k of [-1, 1]) s.limb([[k * 0.72, 0.9, 0.735], [k * 0.86, 0.72, 0.735], [k * 0.72, 0.52, 0.735], [k * 0.62, 0.7, 0.735]], () => 0.022, () => rgb('#c8705a'), { sides: 5, steps: 8 });
    pour(s, r, 0, 3.0, 0, 1.08, 0.4, 0.84);
    for (let i = 0; i < 8; i++) drip(s, -0.94 + i * 0.27, 3.0, 0.74 - Math.abs(i - 3.5) * 0.02, 0.35 + r() * 0.62, 0.09 + r() * 0.04);
    g.parts(eyes(0, 1.78, 0.74, 1.7, 0.45));
  }),
  // Two more looks for the totem, so a long run isn't lined with the same face.
  totem1: () => make(27, (s, g, r) => { // a painted urn, spilling over
    const clay = shade('#b8745c', '#e9c9a8', '#fff1dc'), PROFILE = [[0.62, 0], [0.74, 0.06], [0.6, 0.24], [0.78, 0.5], [1.0, 0.95], [1.04, 1.35], [0.9, 1.85], [0.62, 2.2], [0.52, 2.38], [0.6, 2.54], [0.78, 2.62], [0.74, 2.7]], line = curve(PROFILE.map(([d, y]) => [d, y, 0]), 30);
    s.sheet(26, 30, (u, v) => { const [d, y] = line[Math.round(v * 30)], a = -u * TAU; return [Math.cos(a) * d, y, Math.sin(a) * d * 0.86]; }, (u, v, [, y]) => { const zig = Math.abs(((u * 13) % 1) - 0.5) * 0.34; return (y > 0.86 && y < 0.98) || (y > 1.88 && y < 1.99) ? rgb('#c0503f') : y > 0.5 && y < 0.56 + zig ? rgb('#3f6f86') : clay(0.35 + y * 0.25); }, { closed: true });
    for (const k of [-1, 1]) s.limb([[k * 0.86, 1.32, 0], [k * 1.24, 1.6, 0], [k * 1.16, 2.18, 0], [k * 0.72, 2.34, 0]], () => 0.085, (t) => mix(rgb('#a8432f'), rgb('#ff9a72'), t), { sides: 8, steps: 10 });
    pour(s, r, 0, 2.72, 0, 0.74, 0.34, 0.64);
    for (let i = 0; i < 7; i++) { const a = 0.45 + (i / 6) * 2.25; drip(s, Math.cos(a) * 0.76, 2.72, Math.sin(a) * 0.66, 0.35 + r() * 0.85, 0.08 + r() * 0.04); }
    g.parts(eyes(0, 1.42, 0.92, 1.5, 0.4));
  }),
  totem2: () => make(29, (s, g, r) => { // a broken column with something living in it
    stone(s, [[STONE2, [0, 0.15, 0], [1.98, 0.32, 1.62], 0, STONE], [STONE, [0, 0.38, 0], [1.76, 0.2, 1.5]]]);
    s.limb([[0, 0.4, 0], [0.03, 1.5, 0], [0, 2.66, 0]], (t, a) => (0.8 - t * 0.06) * (1 - 0.045 * Math.cos(a * 14)) * (t > 0.31 && t < 0.35 || t > 0.66 && t < 0.7 ? 0.95 : 1), (t, a) => dim(mix(rgb('#d9c4ae'), rgb('#fff1dc'), t), 0.9 + 0.12 * Math.cos(a * 14 + Math.PI)), { sides: 42, steps: 24 });
    s.sheet(16, 4, (u, v) => { const a = -u * TAU; return [Math.cos(a) * 0.76 * v, 2.64 + (1 - v) * 0.34 + 0.2 * Math.sin(a * 2 + 1) * Math.sin(v * Math.PI) + (r() - 0.5) * 0.1 * (1 - v), Math.sin(a) * 0.76 * v]; }, (u, v) => mix(rgb('#fff1dc'), rgb(STONE2), v * 0.7), { closed: true, flat: true });
    for (const [a, y, k] of [[2.2, 0.35, 1], [0.8, 0.5, -1], [1.7, 2.1, 1]]) tentacle(s, Array.from({ length: 9 }, (_, i) => { const u = i / 8, q = a + k * u * 4.2, d = 0.9 + 0.05 * Math.sin(u * 9); return [Math.cos(q) * d, y + u * (y > 1 ? 0.7 : 1.7), Math.sin(q) * d]; }), 0.13, { steps: 26 });
    for (const k of [-1, 1]) tentacle(s, [[k * 0.4, 1.4, 0.8], [k * 0.95, 1.15, 1], [k * 1.12, 1.55, 0.9], [k * 0.9, 1.8, 0.86], [k * 0.82, 1.6, 0.92]], 0.11);
    s.ball([0, 1.5, 0.66], [0.62, 0.56, 0.42], tar(0), tar(1), { around: 16, up: 10, rough: 0.02 });
    g.parts(eyes(0, 1.54, 1.07, 1.5, 0.15));
    for (const [x, y] of [[-0.62, 0.72], [0.64, 1.02], [-0.56, 2.28], [0.52, 2.4]]) g.parts([[G.ball, PINK, { p: [x, y, 0.72], s: 0.08, boost: 1.7 }]]);
  }),
  wisp: () => make(33, (s, g, r) => { // a jellyfish of ink
    s.sheet(28, 9, (u, v) => { const a = -u * TAU, k = Math.sin(v * 1.95), f = v > 0.8 ? 1 + 0.07 * Math.sin(a * 9) : 1; return [Math.cos(a) * 0.86 * k * f, 1.12 + Math.cos(v * 1.95) * 0.86, Math.sin(a) * 0.76 * k * f]; }, (u, v) => mix(rgb('#8a5ad8'), rgb(INK), Math.min(1, v * 1.25)), { closed: true });
    s.sheet(20, 2, (u, v) => { const a = u * TAU, k = 0.78 * v; return [Math.cos(a) * k, 0.86 + 0.14 * (1 - v), Math.sin(a) * k * 0.88]; }, () => tar(0.2), { closed: true });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, d = 0.55, x = Math.cos(a), z = Math.sin(a), q = r() * TAU; s.limb([[x * d, 0.9, z * d * 0.88], [x * d + Math.cos(q) * 0.1, 0.6, z * d + Math.sin(q) * 0.1], [x * d * 1.15, 0.35, z * d], [x * d - Math.cos(q) * 0.12, 0.05, z * d - Math.sin(q) * 0.12]], (t) => 0.085 * (1 - t * 0.8), (t) => mix(rgb(INK2), rgb('#a75cff'), t), { sides: 6, steps: 8 }); }
    g.parts([...eyes(0, 1.32, 0.72, 1.6, -0.25), [G.ring, '#a75cff', { p: [0, 0.83, 0], s: [0.8, 0.7, 0.45], r: [Math.PI / 2, 0, 0], boost: 1.6 }]]);
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; g.ball([Math.cos(a) * 0.5, 1.68 - (i % 2) * 0.14, Math.sin(a) * 0.42], 0.045, [1.1, 0.6, 1.9], [1.5, 1.1, 2.2], { around: 6, up: 4 }); }
  }),
};

// ---- walkways ---------------------------------------------------------------
// Built in greys, because each land adds its own colour. Pieces start at z = 0 and
// run away from the camera.
export const PIECE = 4;
export function deck() {
  const r = rng(41), s = [], g = [];
  s.push([G.box, '#8a7f8c', { p: [0, 0.72, -2], s: [2.1, 1.5, 4], top: '#b9aeb6' }]);
  for (const z of [-0.42, -3.58]) s.push([G.soft, '#cfc6ca', { p: [0, 0.72, z], s: [2.3, 1.56, 0.7], top: '#f4eeee' }], [G.soft, '#b9aeb6', { p: [0, 0.1, z], s: [2.4, 0.34, 0.84], top: '#e6dfe2' }]);
  for (const z of [-1, -3]) s.push([G.soft, '#d4cbd0', { p: [0, 1.585, z], s: [2.38, 0.23, 1.975], top: '#ffffff' }]);
  for (const k of [-1, 1]) {
    s.push([G.disc, '#5a4a62', { p: [k * 1.05, 0.72, -2], s: [0.46, 0.05, 0.46], r: [0, 0, Math.PI / 2] }], [G.ring, '#f4eeee', { p: [k * 1.06, 0.72, -2], s: [0.48, 0.48, 0.7], r: [0, Math.PI / 2, 0] }]);
    g.push([G.ball, '#ff9a3d', { p: [k * 1.08, 0.68, -2], s: [0.08, 0.2, 0.17], top: '#fff0a8', boost: 1.5 }], [G.cone, '#ffb45a', { p: [k * 1.08, 0.98, -2], s: [0.06, 0.3, 0.12], top: '#fff0a8', boost: 1.5 }]);
    g.push([G.box, '#ffcf7a', { p: [k * 1.1, 1.71, -2], s: [0.07, 0.03, 4], boost: 1.25 }]);
  }
  return { solid: bake(s, r), glow: bake(g, r) };
}
export function ramp() {
  const s = [[G.wedge, '#c9bfc4', { p: [0, 0.85, -3], s: [2.34, 1.7, 6], top: '#ffffff' }]], g = [], up = Math.atan(1.7 / 6);
  for (const u of [0.24, 0.5, 0.76]) for (const k of [-1, 1]) g.push([G.box, TEAL, { p: [k * 0.36, 1.7 * u + 0.03, -6 * u], s: [0.92, 0.05, 0.2], r: [up, k * -0.62, 0], boost: 1.5 }]);
  for (const k of [-1, 1]) g.push([G.box, '#ffcf7a', { p: [k * 1.13, 0.865, -3], s: [0.07, 0.05, 6.1], r: [up, 0, 0], boost: 1.25 }]);
  return { solid: bake(s), glow: bake(g) };
}
// Also worn above the hero while it lasts.
export const kite = () => make(47, (s, g) => {
  const tip = [0, 0.72], side = 0.62, low = -0.62;
  for (const [k, a, b] of [[-1, '#f2453f', '#ff9a8a'], [1, '#ff9d1c', '#fff0a8']]) for (const f of [1, -1]) { // two cloth halves, bowed, seen from both sides
    const tone = shade(a, b);
    s.sheet(4, 6, (u, v) => { const y = tip[1] + (low - tip[1]) * v, w = (v < 0.36 ? v / 0.36 : (1 - v) / 0.64) * side, x = k * w * (f * k > 0 ? u : 1 - u); return [x, y, -0.2 * (Math.abs(x) / side) ** 1.5]; }, (u, v) => tone(1 - v), {});
  }
  s.limb([[0, tip[1] + 0.03, 0.01], [0, low - 0.03, 0.01]], () => 0.022, () => rgb('#fff6e6'), { sides: 6, steps: 1 });
  s.limb([[-side, 0.24, -0.2], [0, 0.24, 0.02], [side, 0.24, -0.2]], () => 0.02, () => rgb('#fff6e6'), { sides: 6, steps: 6 });
  for (const k of [-1, 1]) for (const f of [1, -1]) s.parts([[G.ball, '#2b1636', { p: [k * 0.17, 0.32, f * 0.03 - 0.03], s: [0.055, 0.085, 0.03] }]]);
  s.limb([[0, low, 0], [0.12, low - 0.25, 0], [-0.1, low - 0.55, 0], [0.06, low - 0.9, 0]], () => 0.012, () => rgb('#fff6e6'), { sides: 4, steps: 9 });
  for (const [x, y, c] of [[0.09, -0.2, '#4df0d0'], [-0.04, -0.45, '#ffd34d'], [-0.02, -0.72, '#4df0d0']]) for (const k of [-1, 1]) g.parts([[G.cone, c, { p: [x + k * 0.075, low + y, 0], s: [0.055, 0.14, 0.03], r: [0, 0, k * 1.57], boost: 1.4 }]]);
});

// A flame in the shape of a drop, with a brighter heart.
const flame = (g, [x, y, z], h, w, lean = 0) => {
  const one = (k, a, b) => { const tone = shade(a, b); g.limb([[x, y, z + (1 - k) * w * 0.8], [x - lean * 0.3, y + h * 0.45 * k, z + (1 - k) * w * 0.8], [x + lean, y + h * k, z + (1 - k) * w * 0.4]], (t) => w * k * (Math.sin(Math.min(1, t * 1.9 + 0.12) * 1.57) * (1 - t) ** 0.72 * 1.35), (t) => dim(tone(t), 1.5), { sides: 10, steps: 9 }); };
  one(1, '#ff4a1c', '#ffb347'); one(0.62, '#ffd45e', '#fff6cf');
};

export const items = {
  kite,
  bloom: () => make(51, (s, g) => {
    const tone = shade('#e8407c', '#ff8fb4', '#ffe6ee');
    for (const [n, len, lift, turn] of [[9, 1.12, 0.05, 0], [7, 0.8, 0.3, 0.3]]) for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU, x = Math.cos(a), z = Math.sin(a);
      s.sheet(5, 5, (u, v) => { const w = Math.sin(v ** 0.8 * Math.PI * 0.92 + 0.12) * 0.3 * len, q = (0.5 - u) * 2, d = 0.16 + v * len; return [x * d - z * q * w, 0.09 + Math.sin(v * 2.2) * lift + q * q * 0.09 + v * v * lift * 0.5, z * d + x * q * w]; }, (u, v) => tone(v * 0.9 + 0.1 - Math.abs(u - 0.5) * 0.25));
    }
    for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.1 + 0.17 * Math.sqrt(i / 12); g.ball([Math.cos(a) * d, 0.24 + 0.05 * (i % 2), Math.sin(a) * d], 0.06, [1.7, 1.1, 0.25], [1.9, 1.7, 0.8], { around: 6, up: 4 }); }
    g.parts([[G.ball, '#ffe27a', { p: [0, 0.13, 0], s: [0.32, 0.14, 0.32], boost: 1.4 }], [G.ring, '#ffb0c8', { p: [0, 0.04, 0], s: [1.24, 1.24, 0.3], r: [Math.PI / 2, 0, 0], boost: 1.5 }]]);
  }),
  lodestone: () => make(53, (s, g, r) => { // a magnet with a light between its ends
    const red = shade('#a81f3c', '#ff5f6d');
    s.limb([[-0.3, 0.42, 0], [-0.31, 0.05, 0], [-0.24, -0.26, 0], [0, -0.4, 0], [0.24, -0.26, 0], [0.31, 0.05, 0], [0.3, 0.42, 0]], (t) => 0.13 * (t < 0.001 || t > 0.999 ? 0.86 : 1), (t) => (t < 0.17 || t > 0.83 ? rgb('#eaf6ff') : red(0.3 + 0.5 * Math.sin(t * 3.1))), { sides: 12, steps: 26 });
    for (const k of [-1, 1]) s.ball([k * 0.3, 0.42, 0], [0.112, 0.03, 0.112], rgb('#cfe0ee'), rgb('#ffffff'), { around: 12, up: 3 });
    for (let i = 0; i < 3; i++) g.limb([[-0.27, 0.5, 0], [0, 0.6 + i * 0.12, (i - 1) * 0.08], [0.27, 0.5, 0]], (t) => 0.02 * Math.sin(t * Math.PI) + 0.006, () => [0.6, 1.6, 2], { sides: 5, steps: 8 });
    g.parts([[G.octa, '#59d8ff', { p: [0, 0.12, 0], s: [0.12, 0.2, 0.12], boost: 1.7 }]]);
  }),
  twin: () => make(55, (s, g) => { for (const k of [-1, 1]) flame(g, [k * 0.23, -0.36, k * 0.05], 0.98 + k * 0.08, 0.23, k * 0.1); }),
  bell: () => make(57, (s, g) => {
    const glass = shade('#4fc4a8', '#a8f2da', '#f0fffa'), P = curve([[0.56, -0.38, 0], [0.5, -0.3, 0], [0.4, -0.08, 0], [0.34, 0.16, 0], [0.22, 0.32, 0], [0, 0.38, 0]], 18);
    s.sheet(22, 18, (u, v) => { const [d, y] = P[Math.round(v * 18)], a = u * TAU; return [Math.cos(a) * d, y, Math.sin(a) * d]; }, (u, v, [, y]) => (y > -0.24 && y < -0.16 ? rgb('#ffd76a') : glass(v)), { closed: true });
    s.parts([[G.ring, '#ffd76a', { p: [0, 0.48, 0], s: [0.11, 0.11, 0.3] }], [G.ring, '#e8fff6', { p: [0, -0.38, 0], s: [0.55, 0.55, 0.5], r: [Math.PI / 2, 0, 0] }]]);
    g.parts([[G.ball, '#fff3b0', { p: [0, -0.46, 0], s: 0.13, boost: 1.8 }]]);
  }),
  kindling: () => make(59, (s, g, r) => { // three crossed logs, alight
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.3, x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.46, y = -0.42 + i * 0.035;
      s.limb([[-x, y - 0.06, -z], [x, y + 0.1, z]], (t, q) => 0.095 + 0.008 * Math.cos(q * 5), (t, q) => dim(mix(rgb('#6b3a26'), rgb('#b9774c'), 0.5 + 0.5 * Math.cos(q * 3)), 1), { sides: 9, steps: 1 });
      for (const k of [-1, 1]) s.ball([k * x, y + (k > 0 ? 0.1 : -0.06), k * z], [0.09, 0.09, 0.09], rgb('#e8b98a'), rgb('#ffdcb0'), { around: 8, up: 4 });
    }
    flame(g, [0, -0.36, 0], 1.02, 0.3, 0.06); flame(g, [-0.2, -0.36, 0.08], 0.62, 0.17, -0.1); flame(g, [0.21, -0.36, 0.06], 0.68, 0.18, 0.1);
  }),
};
export const sparkGeometry = () => bake([[G.octa, '#ffb52e', { s: [0.2, 0.33, 0.2], top: '#fff6c9', boost: 1.75 }]]);
