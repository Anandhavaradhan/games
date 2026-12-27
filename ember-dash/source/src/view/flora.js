// Everything that grows or stands on the islands. Each land has plants of its own.
// c gathers solid shapes, g glowing ones and l leaves. r() gives random numbers.
import { G, LEAF, ramp, rgb, mix, dim, unit } from './gfx.js';

const TAU = Math.PI * 2;
const pick = (r, list) => list[Math.floor(r() * list.length)];
const flat = (hex) => { const c = rgb(hex); return () => c; };
const around = (a, d, y = 0) => [Math.cos(a) * d, y, Math.sin(a) * d];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// A trunk with spreading roots and bark that catches the light in streaks.
function trunk(c, r, path, k, wide, low, high, more = {}) {
  const bark = ramp(low, high), turn = r() * TAU, n = 3 + Math.floor(r() * 3);
  c.limb(path, (t, a) => k * wide * (1 - t * 0.62 + 0.95 * Math.exp(-t * 11) * (1 + 0.45 * Math.cos(a * n + turn)) + 0.09 * Math.cos(a * 5 + t * 6 + turn)), (t, a) => dim(bark(t * 0.9), 0.82 + 0.26 * (0.5 + 0.5 * Math.cos(a * 5 + turn + t * 6))), { sides: 8, steps: 6, ...more });
}

// A leafy tree: a leaning trunk, branches, and a cloud of leaves on each.
function leafTree(c, l, r, x, y, z, k, { cell, tones, bark, spread = 1, far }) {
  const h = (2.3 + r() * 1.5) * k, turn = r() * TAU, lean = (0.2 + r() * 0.5) * k, tone = ramp(...pick(r, tones));
  const top = [x + Math.cos(turn) * lean, y + h, z + Math.sin(turn) * lean], waist = [x - Math.cos(turn) * lean * 0.45, y + h * 0.5, z - Math.sin(turn) * lean * 0.45];
  trunk(c, r, [[x, y - 0.25 * k, z], waist, top], k, 0.2, ...bark, far ? { sides: 5, steps: 3 } : {});
  const n = 5 + Math.floor(r() * 2), puffs = [[top, 0.55, 1.02]];
  for (let i = 0; i < n; i++) puffs.push([add(top, around(turn + (i / n) * TAU + r() * 0.5, (0.95 + r() * 0.4) * spread * k)), (r() - 0.35) * 0.75, 0.66 + r() * 0.3]);
  for (const [at, up, size] of puffs) {
    const m = [at[0], at[1] + up * k, at[2]], q = size * k, lift = (up + 0.3) * 0.28;
    if (at !== top && !far) c.limb([add(waist, [0, h * 0.18, 0]), add(mix(waist, m, 0.55), [0, 0.12 * k, 0]), m], (t) => k * 0.085 * (1 - t * 0.6), ramp(...bark), { sides: 5, steps: 3 });
    c.ball(m, [q * 0.74, q * 0.55, q * 0.74], dim(tone(0.2 + lift), 1.25), dim(tone(0.6 + lift), 1.1), { rough: 0.1, around: far ? 6 : 7, up: far ? 3 : 4 });
    l.puff(cell, m, [q, q * 0.76, q], Math.round(18 + size * 11), q * 1.1, tone, { lift: lift - 0.04, sway: 0.8 });
  }
}

function palm(c, l, r, x, y, z, k) {
  const h = (3.4 + r() * 2) * k, turn = r() * TAU, lean = (0.5 + r() * 0.9) * k, top = add([x, y + h, z], around(turn, lean)), bark = ramp('#7a7350', '#b8ad7c');
  c.limb([[x, y - 0.2, z], [x + Math.cos(turn) * lean * 0.12, y + h * 0.45, z + Math.sin(turn) * lean * 0.12], top], (t) => k * (0.17 - t * 0.07 + 0.12 * Math.exp(-t * 12)) * (1 + 0.16 * ((t * 13) % 1)), (t) => dim(bark(t), 0.78 + 0.3 * ((t * 13) % 1)), { sides: 7, steps: 13 });
  const n = 10, tone = ramp('#0a6b4c', '#2fae62', '#c8f58a');
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.35, out = around(a, 1), len = (1.9 + r() * 0.6) * k, rise = (0.5 + (i % 2) * 0.5) * k, p = (t) => add(top, [out[0] * len * t, rise * t * 2.1 - (1.5 * k + rise * 1.7) * t * t, out[2] * len * t]), u = (i % 2) * 0.2 + r() * 0.15;
    l.strip(LEAF.frond, [p(0), p(0.4), p(0.75), p(1)], [-out[2], 0, out[0]], 1.15 * k, tone(0.1 + u), tone(0.68 + u), { steps: 5, sway: 1.5, light: [out[0] * 0.55, 1, out[2] * 0.55] });
  }
  for (let i = 0; i < 4; i++) c.ball(add(top, around(i * 1.7, 0.17 * k, -0.14 * k)), 0.12 * k, rgb('#5a3b22'), rgb('#b0793f'), { around: 6, up: 4 });
}

function mushroom(c, g, r, x, y, z, k) {
  const h = (1.8 + r() * 2.4) * k, wide = (1 + r() * 0.7) * k, turn = r() * TAU, lean = (r() - 0.5) * 0.8 * k, top = add([x, y + h, z], around(turn, lean));
  const [low, high, dot] = pick(r, [['#0c7f78', '#a6f5b0', '#f3ffe0'], ['#c2456a', '#ffb59a', '#fff3dc'], ['#3a63b8', '#9fe0ff', '#f0fbff']]), tone = ramp(low, high), stem = ramp('#9fcdb4', '#f2ffe8');
  c.limb([[x, y - 0.15, z], add([x, y + h * 0.5, z], around(turn, -lean * 0.3)), top], (t) => k * (0.2 - 0.07 * Math.sin(t * Math.PI) + 0.12 * Math.exp(-t * 9)), stem, { sides: 8, steps: 5 });
  const dome = (u, w) => { const a = u * TAU, b = w * 1.62, d = Math.sin(Math.min(b, 1.57)) * wide * (1 + 0.035 * Math.sin(a * 5 + turn)); return add(top, [Math.cos(a) * d, Math.cos(b) * wide * 0.72 - 0.04 * k, Math.sin(a) * d]); };
  c.sheet(18, 6, (u, w) => dome(-u, w), (u, w) => tone(1 - w * w), { closed: true });
  g.sheet(28, 1, (u, w) => add(top, [Math.cos(u * TAU) * (0.12 * k + w * (wide - 0.14 * k)), -0.06 * k - w * 0.01, Math.sin(u * TAU) * (0.12 * k + w * (wide - 0.14 * k))]), (u) => dim(rgb('#c6ffc0'), Math.round(u * 28) % 2 ? 0.62 : 1), { closed: true }); // gills
  c.limb([add(top, [0, -h * 0.2, 0]), add(top, [0, -h * 0.2 - 0.1 * k, 0])], (t) => k * (0.16 + t * 0.17), stem, { sides: 9, steps: 1 }); // skirt
  for (let i = 0; i < 9; i++) { const u = i * 0.382 + r() * 0.05, p = dome(u, 0.16 + (i / 9) * 0.68), s = (0.07 + r() * 0.09) * k; c.ball(p, [s * 1.5, s * 0.6, s * 1.5], rgb(dot), rgb(dot), { around: 6, up: 3 }); }
}

function fern(l, r, x, y, z, k, tone, n = 7) {
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.5, o = around(a, 1), len = (0.7 + r() * 0.4) * k; l.strip(LEAF.frond, [[x, y, z], add([x, y + 0.55 * len, z], o, len * 0.5), add([x, y + 0.3 * len, z], o, len)], [-o[2], 0, o[0]], 0.5 * k, tone(0.15), tone(0.75), { steps: 3, sway: 0.6, light: [o[0] * 0.4, 1, o[2] * 0.4] }); }
}

// Six flat sides and a point.
function crystal(c, r, p, dir, len, wide, low, high) {
  const tone = ramp(low, high), shade = Array.from({ length: 6 }, () => 0.8 + r() * 0.4), d = unit(dir);
  c.limb([p, add(p, d, len * 0.5), add(p, d, len)], (t) => wide * (t > 0.95 ? 0 : t > 0.7 ? 1.05 : 0.72 + t * 0.4), (t, a) => dim(tone(t), shade[Math.round((a / TAU) * 6 + 6) % 6]), { sides: 6, steps: 4, flat: true });
}
function crystals(c, g, r, x, y, z, k, sets) {
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, tilt = i ? 0.22 + r() * 0.5 : 0.05, len = (i ? 0.7 + r() * 1.7 : 2.6 + r() * 1.2) * k, [low, high] = sets[i % sets.length];
    crystal(i === 1 ? g : c, r, add([x, y - 0.2 * k, z], around(a, i ? 0.42 * k : 0)), [Math.cos(a) * tilt, 1, Math.sin(a) * tilt], len, (0.16 + len * 0.075) * (i ? 1 : 1.1), low, high);
  }
  for (let i = 0; i < 7; i++) { const a = r() * TAU, d = (0.7 + r() * 0.7) * k; crystal(c, r, add([x, y - 0.05, z], around(a, d)), [Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7], (0.2 + r() * 0.35) * k, 0.07 * k, ...sets[i % sets.length]); }
}

// A night willow: long glowing strands under an umbrella of dark boughs.
function willow(c, g, l, r, x, y, z, k) {
  const h = (2.9 + r() * 1.1) * k, turn = r() * TAU, tone = ramp(...pick(r, [['#5b2a9c', '#c45cf0', '#ffc6f4'], ['#8a2a7c', '#ff6fb8', '#ffd9c8'], ['#2f49a8', '#6fa8ff', '#d8f0ff']])), top = [x + Math.cos(turn) * 0.3 * k, y + h, z + Math.sin(turn) * 0.3 * k];
  trunk(c, r, [[x, y - 0.25 * k, z], [x - Math.cos(turn) * 0.35 * k, y + h * 0.4, z - Math.sin(turn) * 0.35 * k], [x + Math.cos(turn) * 0.15 * k, y + h * 0.72, z + Math.sin(turn) * 0.15 * k], top], k, 0.24, '#5c3a86', '#9468b2');
  c.ball(add(top, [0, 0.12 * k, 0]), [1.05 * k, 0.5 * k, 1.05 * k], tone(0.05), tone(0.45), { rough: 0.12, around: 9, up: 5 });
  l.puff(LEAF.broad, add(top, [0, 0.15 * k, 0]), [1.35 * k, 0.62 * k, 1.35 * k], 34, 0.95 * k, tone, { sway: 0.7 });
  for (let i = 0; i < 9; i++) {
    const a = turn + (i / 9) * TAU + r() * 0.3, o = around(a, 1), d = (1.15 + r() * 0.55) * k, end = add(top, [o[0] * d, -0.1 * k, o[2] * d]), drop = (1.2 + r() * 1.2) * k;
    c.limb([add(top, [0, -0.3 * k, 0]), add(top, [o[0] * d * 0.55, 0.3 * k, o[2] * d * 0.55]), end], (t) => k * 0.07 * (1 - t * 0.7), flat('#4a2a6a'), { sides: 4, steps: 3 });
    for (let j = 0; j < 2; j++) { const s = add(end, [(r() - 0.5) * 0.5 * k, 0.1 * k, (r() - 0.5) * 0.5 * k]), f = r() * TAU; l.strip(LEAF.strand, [s, add(s, [o[0] * 0.14 * k, -drop * 0.5, o[2] * 0.14 * k]), add(s, [o[0] * 0.05 * k, -drop, o[2] * 0.05 * k])], [Math.cos(f), 0, Math.sin(f)], 0.7 * k, tone(0.3), tone(0.95), { steps: 3, sway: 1.4, light: [o[0], 0.6, o[2]], turned: true }); }
    if (i % 2) { const p = add(end, [0, -0.35 * k, 0]); g.ball(p, 0.13 * k, dim(rgb('#ffb45e'), 1.5), dim(rgb('#fff0b8'), 1.5), { around: 7, up: 5 }); c.limb([end, p], () => 0.012 * k, flat('#2a1540'), { sides: 3, steps: 1 }); }
  }
}

function pine(c, l, r, x, y, z, k) {
  const h = (3.4 + r() * 2.4) * k, lean = (r() - 0.5) * 0.25 * k, tiers = 7, dark = rgb('#3a7f93'), pale = rgb('#a5cfdd');
  c.limb([[x, y - 0.2, z], [x + lean, y + h, z]], (t) => k * (0.17 * (1 - t) + 0.12 * Math.exp(-t * 14)), ramp('#6a6088', '#8f82a2'), { sides: 6, steps: 4 });
  c.sheet(9, 3, (u, w) => { const a = u * TAU, d = (1 - w) * 0.8 * k * (1 + 0.12 * Math.cos(a * 4)); return [x + lean * w + Math.cos(a) * d, y + h * (0.24 + w * 0.7), z + Math.sin(a) * d]; }, (u, w) => mix(dark, pale, w * 0.7), { closed: true });
  for (let j = 0; j < tiers; j++) {
    const w = j / tiers, len = (1.5 * (1 - w) + 0.32) * k, at = [x + lean * w, y + h * (0.24 + w * 0.7), z], n = Math.max(5, 11 - j);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + j * 0.7 + r() * 0.2, o = around(a, 1), q = 0.74 + w * 0.26, low = [q * 0.8, q * 0.86, q * 0.95]; l.strip(LEAF.pine, [add(at, [0, 0.16 * k, 0]), add(at, [o[0] * len * 0.55, 0.03 * k, o[2] * len * 0.55]), add(at, [o[0] * len, -0.3 * len, o[2] * len])], [-o[2], 0, o[0]], (0.92 - w * 0.3) * k, low, [1, 1, 1], { steps: 2, sway: 0.45, light: [o[0] * 0.6, 1, o[2] * 0.6] }); }
  }
  for (const a of [0, 1.57]) l.card(LEAF.pine, [x + lean, y + h * 0.9, z], around(a, 1), 0.7 * k, 0.95 * k, [0.9, 0.95, 1], [1, 1, 1], { up: [0, 1, 0], sway: 0.4, light: [0, 1, 0] });
}

const CORAL = [['#d43d5c', '#ff8a7d', '#ffe0c8'], ['#e06a2c', '#ffb052', '#fff0b0'], ['#7a3fb8', '#d082f0', '#ffd6f6'], ['#d8407e', '#ff8fb8', '#ffe6ee'], ['#1f8fa8', '#6fe0d8', '#e6fff4']];
function coral(c, g, l, r, x, y, z, k, far) {
  const kind = r(), tone = ramp(...pick(r, CORAL));
  if (kind < 0.42) { // branching
    const grow = (p, dir, len, wide, deep, t) => {
      const d = unit(dir), end = add(p, d, len), bend = add(add(p, d, len * 0.5), [(r() - 0.5) * 0.2 * len, 0, (r() - 0.5) * 0.2 * len]);
      c.limb([p, bend, end], (u) => wide * (1 - u * 0.28), (u) => tone(t + u * 0.3), { sides: far ? 4 : 6, steps: far ? 1 : 2 });
      if (!deep) return void c.ball(end, wide * 0.92, tone(t + 0.3), tone(1), { around: far ? 4 : 6, up: far ? 2 : 3 });
      const n = 2 + (r() < 0.45 ? 1 : 0), a = r() * TAU;
      for (let i = 0; i < n; i++) grow(end, add(d, around(a + (i / n) * TAU, 0.62), 1), len * (0.68 + r() * 0.2), wide * 0.72, deep - 1, t + 0.3);
    };
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); grow(add([x, y - 0.1, z], around(a, 0.16 * k)), [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55], (0.75 + r() * 0.5) * k, 0.17 * k, 2, 0); }
  } else if (kind < 0.68) { // sea fans
    const turn = r() * TAU;
    for (let i = 0; i < 3; i++) { const a = turn + (i - 1) * 0.65, s = (2.2 + r() * 1.3) * k; l.card(LEAF.fan, add([x, y - 0.08, z], around(turn, (i - 1) * 0.4 * k)), around(a, 1), s * 1.1, s, tone(0.1), tone(0.85), { up: [0, 1, 0], sway: 1.2, base: 0, foot: true, light: [Math.cos(a) * 0.3, 0.8, Math.sin(a) * 0.3 + 0.5] }); }
  } else if (kind < 0.86) { // an anemone
    c.limb([[x, y - 0.1, z], [x, y + 0.75 * k, z]], (t) => k * (0.6 - 0.16 * Math.sin(t * 3.1) + 0.05), (t) => tone(t * 0.6), { sides: 12, steps: 4 });
    for (let i = 0; i < 22; i++) { const a = i * 2.4, d = 0.12 + 0.4 * Math.sqrt(i / 22), o = around(a, 1), p = add([x, y + 0.7 * k, z], o, d * k), len = (0.75 + r() * 0.3) * k; (i % 3 ? c : g).limb([p, add(p, [o[0] * d * 0.5 * k, len * 0.6, o[2] * d * 0.5 * k]), add(p, [o[0] * d * 1.5 * k, len, o[2] * d * 1.5 * k])], (t) => k * 0.062 * (1 - t * 0.45), (t) => (t > 0.8 ? rgb('#ffffff') : mix(rgb('#38c6b8'), rgb('#b8fff0'), t)), { sides: 5, steps: 3 }); }
  } else { // tube sponges
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.4, h = (0.9 + r() * 1.7) * k, q = (0.17 + r() * 0.1) * k, p = add([x, y - 0.1, z], around(a, (i ? 0.42 : 0) * k)), e = add(p, [Math.cos(a) * 0.14 * h, h, Math.sin(a) * 0.14 * h]); c.limb([p, add(mix(p, e, 0.5), [0, 0, 0.04]), e], (t) => q * (0.8 + t * 0.35), (t) => tone(0.05 + t * 0.75), { sides: 9, steps: 4 }); c.sheet(9, 1, (u, w) => add(e, [Math.cos(-u * TAU) * q * 1.15 * w, -0.02 * k * (1 - w), Math.sin(-u * TAU) * q * 1.15 * w]), (u, w) => mix(dim(tone(0), 0.45), tone(0.95), w ** 3), { closed: true }); }
  }
}
function kelp(l, r, x, y, z, k) {
  const tone = ramp('#0f6f6a', '#3fbf8a', '#d6f59a');
  for (let i = 0; i < 4; i++) { const p = add([x, y - 0.1, z], around(i * 1.6, 0.25 * k)), h = (2 + r() * 1.8) * k, a = r() * TAU; l.strip(LEAF.frond, [p, add(p, [0.25 * k, h * 0.35, 0]), add(p, [-0.2 * k, h * 0.7, 0.1]), add(p, [0.15 * k, h, 0])], around(a, 1), 0.6 * k, tone(0.1), tone(0.9), { steps: 5, sway: 2.4, light: [Math.sin(a), 0.7, Math.cos(a)] }); }
}

// ---- things people built --------------------------------------------------
// A little tower with curled roofs and lit windows.
function pagoda(c, g, r, x, y, z, k, [wall, roofLow, roofHigh]) {
  const roof = ramp(roofLow, roofHigh), turn = r() * 1.5, spin = ([a, b, d]) => [x + a * Math.cos(turn) + d * Math.sin(turn), b, z - a * Math.sin(turn) + d * Math.cos(turn)];
  let at = y - 0.2;
  c.parts([[G.box, '#7a5a66', { p: [x, at + 0.2 * k, z], s: [2.5 * k, 0.5 * k, 2.5 * k], r: [0, turn, 0], top: '#c9a59a' }]]);
  at += 0.42 * k;
  for (let i = 0; i < 3; i++) {
    const w = (0.86 - i * 0.2) * k, h = (0.95 - i * 0.12) * k;
    c.parts([[G.box, wall, { p: [x, at + h / 2, z], s: [w * 2, h, w * 2], r: [0, turn, 0] }]]);
    for (let f = 0; f < 4; f++) { const a = f * 1.5708, o = [Math.sin(a), Math.cos(a)]; for (const q of [-0.42, 0.42]) g.parts([[G.box, '#ffb45e', { p: spin([o[0] * w * 1.005 + o[1] * q * w, at + h * 0.52, o[1] * w * 1.005 - o[0] * q * w]), s: [0.36 * w, h * 0.46, 0.03], r: [0, a + turn, 0], top: '#ffe6a6', boost: 1.05 }]]); }
    at += h;
    const R = w * 1.95, up = 0.62 * k;
    c.sheet(16, 4, (u, t) => { const a = -u * TAU + 0.785, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), d = (0.12 * k + t * (R - 0.12 * k)) * (0.5 + 0.5 * sq) * 0.82; return spin([Math.cos(a) * d, at + up * (1 - t) ** 1.7 + (t > 0.9 ? (sq - 1) * 0.42 * k : 0), Math.sin(a) * d]); }, (u, t) => dim(roof(1 - t), Math.round(u * 16) % 2 ? 0.9 : 1.06), { closed: true });
    c.sheet(16, 1, (u, t) => { const a = u * TAU + 0.785, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), d = R * (0.4 + 0.6 * t) * (0.5 + 0.5 * sq) * 0.82; return spin([Math.cos(a) * d, at - 0.03 + (t ? (sq - 1) * 0.42 * k : 0), Math.sin(a) * d]); }, flat('#5a3140'), { closed: true });
    at += up * 0.42;
  }
  c.limb([[x, at, z], [x, at + 1.05 * k, z]], (t) => k * (t > 0.95 ? 0 : 0.05 + 0.05 * Math.abs(Math.sin(t * 9))), flat('#ffc65c'), { sides: 7, steps: 9 });
}
// Broken columns with a beam still across two of them.
function ruin(c, l, r, x, y, z, k, stone, tone) {
  const face = ramp(...stone), turn = r() * TAU, tops = [];
  for (let i = 0; i < 5; i++) {
    const p = add([x, y - 0.2, z], around(turn + (i / 5) * TAU, 1.35 * k)), h = (i < 2 ? 2.7 : 0.8 + r() * 1.6) * k;
    c.limb([p, add(p, [0, h, 0])], (t, a) => k * (0.27 + (t < 0.08 || (t > 0.92 && i < 2) ? 0.1 : 0) - 0.02 * Math.cos(a * 10)), (t, a) => dim(face(0.2 + t * 0.7), 0.88 + 0.16 * Math.cos(a * 10)), { sides: 10, steps: 12 });
    c.ball(add(p, [0, h, 0]), [0.3 * k, 0.08 * k, 0.3 * k], face(0.6), face(1), { rough: 0.15, around: 8, up: 3 });
    tops.push(add(p, [0, h, 0]));
    for (let j = 0; j < 2; j++) { const a = r() * TAU, s = add(p, around(a, 0.3 * k, h * (0.7 + r() * 0.3))); l.strip(LEAF.strand, [s, add(s, [Math.cos(a) * 0.08, -0.5 * k, Math.sin(a) * 0.08]), add(s, [Math.cos(a) * 0.02, -1.1 * k, Math.sin(a) * 0.02])], [-Math.sin(a), 0, Math.cos(a)], 0.5 * k, tone(0.3), tone(0.8), { steps: 2, sway: 0.5, light: [Math.cos(a), 0.5, Math.sin(a)], turned: true }); }
  }
  const [a, b] = tops, d = [b[0] - a[0], 0, b[2] - a[2]], len = Math.hypot(...d);
  c.parts([[G.box, stone[0], { p: [(a[0] + b[0]) / 2, a[1] + 0.2 * k, (a[2] + b[2]) / 2], s: [len + 0.9 * k, 0.36 * k, 0.62 * k], r: [0, -Math.atan2(d[2], d[0]), 0], j: 0.05, top: stone[1] }]]);
}

// ---- each land's plants and ground -----------------------------------------
const BLOSSOM = [['#dc3672', '#ff6f9c', '#ffb0c6'], ['#ea5c38', '#ff9358', '#ffcb80'], ['#c54ca4', '#f680c2', '#ffbfe2']];
const LUSH = [['#168562', '#37b56f', '#c8f58e'], ['#148a80', '#3cc09a', '#d2ffb8']];
const ICE = [['#4f93e0', '#e8f8ff'], ['#8fcaff', '#ffffff'], ['#5f86d8', '#cfe9ff']];
const GEMS = [['#5a34c8', '#e0b8ff'], ['#d43f98', '#ffd0ec'], ['#3f74e0', '#c4ecff']];

export const PLANTS = [
  (c, g, l, r, x, y, z, k, far) => leafTree(c, l, r, x, y, z, k, { far, cell: LEAF.blossom, tones: BLOSSOM, bark: ['#8a5555', '#bd8672'] }),
  (c, g, l, r, x, y, z, k, far) => { const q = r(); if (q < 0.4) palm(c, l, r, x, y, z, k); else if (q < 0.7) mushroom(c, g, r, x, y, z, k); else leafTree(c, l, r, x, y, z, k, { far, cell: LEAF.broad, tones: LUSH, bark: ['#5a7f6c', '#9ab58c'], spread: 1.15 }); },
  (c, g, l, r, x, y, z, k) => { if (r() < 0.42) crystals(c, g, r, x, y, z, k, GEMS); else willow(c, g, l, r, x, y, z, k); },
  (c, g, l, r, x, y, z, k) => { if (r() < 0.76) pine(c, l, r, x, y, z, k); else crystals(c, g, r, x, y, z, k, ICE); },
  (c, g, l, r, x, y, z, k, far) => { if (r() < 0.8) coral(c, g, l, r, x, y, z, k, far); else kelp(l, r, x, y, z, k * 1.2); },
];
export const BUILDINGS = [
  (c, g, l, r, x, y, z, k) => pagoda(c, g, r, x, y, z, k, ['#ffe9cc', '#c23f4a', '#ff9a70']),
  (c, g, l, r, x, y, z, k) => ruin(c, l, r, x, y, z, k, ['#6fa596', '#e2f5dc'], ramp(...LUSH[0])),
  (c, g, l, r, x, y, z, k) => pagoda(c, g, r, x, y, z, k, ['#a98fd0', '#3a2470', '#9a62d8']),
  (c, g, l, r, x, y, z, k) => crystals(c, g, r, x, y, z, k * 1.7, ICE),
  (c, g, l, r, x, y, z, k) => ruin(c, l, r, x, y, z, k, ['#cf9a90', '#ffeccc'], ramp('#0f6f6a', '#3fbf8a', '#d6f59a')),
];
const GRASS = [['#4f8f5c', '#a3cf72', '#f3f2a8'], ['#0b6b50', '#2fb573', '#c9ff94'], ['#4a2f86', '#9a5ac0', '#f0a6e0'], ['#7f9fc8', '#cfe0f4', '#ffffff'], ['#1f8a80', '#64cfa0', '#e8ffb4']].map((x) => ramp(...x));
const PETALS = [['#ffffff', '#ffe0ea'], ['#ffd0e6', '#fff6c8'], ['#ffc4f4', '#c8b8ff'], ['#dff0ff', '#ffffff'], ['#ffd8b8', '#ffc8dc']];

// Small things that cover the ground. on(dx, dz) is its height, w how far it reaches.
export function cover(land, l, c, r, x, z, w, deep, on, much = 1) {
  const spot = () => { const a = r() * TAU, d = Math.sqrt(r()) * w * 0.86; return [Math.cos(a) * d, Math.sin(a) * d * deep]; };
  const place = ([dx, dz]) => [x + dx, on(dx, dz) - 0.03, z + dz];
  const tone = GRASS[land], tufts = Math.round(w * (land === 3 ? 3.5 : 8) * much);
  for (let i = 0; i < tufts; i++) { const s = 0.55 + r() * 0.5, u = r() * 0.25; l.card(LEAF.grass, place(spot()), around(r() * TAU, 1), s * 1.05, s, tone(u), tone(0.62 + u), { up: [0, 1, 0], foot: true, base: 0, sway: 0.5, light: [0, 1, 0.2] }); }
  if (land !== 3) for (let i = 0; i < Math.round(w * 2 * much); i++) { const s = 0.5 + r() * 0.35, q = rgb(pick(r, PETALS[land])); l.card(LEAF.flower, place(spot()), around(r() * TAU, 1), s, s, q, q, { up: [0, 1, 0], foot: true, base: 0, sway: 0.5, light: [0, 1, 0.2] }); }
  if (land === 1) for (let i = 0; i < Math.round(w * 0.6 * much); i++) fern(l, r, ...place(spot()), 0.9 + r() * 0.5, GRASS[1]);
  if (land === 3) for (let i = 0; i < Math.round(w * 0.9 * much); i++) { const s = 0.3 + r() * 0.5; c.ball(place(spot()), [s * 1.5, s * 0.5, s * 1.2], rgb('#b9cdea'), rgb('#ffffff'), { rough: 0.12, around: 8, up: 4 }); }
}
export { trunk, crystal, around };
