import test from 'node:test';
import assert from 'node:assert/strict';
import { GestureReader } from '../src/gesture.js';

const ASPECT = 4 / 3;
// A simple stand-in hand. cx and cy are in frame heights, as the player sees them.
function hand(cx, cy, size = 0.2, fist = false) {
  const pts = Array.from({ length: 21 }, () => [0, 0]);
  pts[0] = [0, 0.5];
  [5, 9, 13, 17].forEach((m, i) => {
    const x = (i - 1.5) * 0.22;
    pts[m] = [x, -0.45];
    pts[m + 1] = [x, fist ? -0.75 : -0.85];
    pts[m + 2] = [x, fist ? -0.5 : -1.1];
    pts[m + 3] = [x, fist ? -0.2 : -1.35];
  });
  const oy = (0.5 - 0.45 * 4) / 5;
  return pts.map(([x, y]) => ({ x: 1 - (cx + x * size) / ASPECT, y: cy + (y - oy) * size }));
}
function play(path, { fps = 30, size, noise = 0, sensitivity } = {}) {
  const g = new GestureReader({ sensitivity });
  g.calibrate(ASPECT / 2);
  const moves = [];
  let seed = 7;
  const n = () => (((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5) * noise;
  const end = path.at(-1)[0];
  for (let t = 0; t <= end; t += 1 / fps) {
    const i = Math.max(1, path.findIndex((p) => p[0] >= t));
    const [a, b] = [path[i - 1], path[i]];
    const u = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
    const r = g.update(hand(ASPECT / 2 + a[1] + (b[1] - a[1]) * u + n(), a[2] + (b[2] - a[2]) * u + n(), size, b[3]), ASPECT, t);
    for (const m of r.moves) moves.push(m === 'lane' ? `lane${r.lane}` : m);
  }
  return moves;
}

for (const fps of [15, 30, 60]) {
  test(`lift is one jump and drop is one roll at ${fps} fps`, () => {
    const o = { fps, noise: 0.004 };
    assert.deepEqual(play([[0, 0, 0.5], [1, 0, 0.5], [1.15, 0, 0.3], [1.35, 0, 0.3], [1.55, 0, 0.5], [3, 0, 0.5]], o), ['up']);
    assert.deepEqual(play([[0, 0, 0.5], [1, 0, 0.5], [1.15, 0, 0.7], [1.35, 0, 0.7], [1.55, 0, 0.5], [3, 0, 0.5]], o), ['down']);
  });
  test(`sliding sideways changes lane and nothing else at ${fps} fps`, () => {
    const o = { fps, noise: 0.004 };
    assert.deepEqual(play([[0, 0, 0.5], [1, 0, 0.5], [1.2, 0.25, 0.52], [2, 0.25, 0.52], [2.2, 0, 0.5], [3, 0, 0.5], [3.2, -0.25, 0.52], [4, -0.25, 0.52]], o), ['lane2', 'lane1', 'lane0']);
  });
}
test('a still but shaky hand does nothing', () => {
  assert.deepEqual(play([[0, 0, 0.5], [12, 0, 0.5]], { noise: 0.02 }), []);
});
test('hovering on a lane line does not flicker', () => {
  const m = play([[0, 0, 0.5], [1, 0, 0.5], [1.4, 0.13, 0.5], [6, 0.13, 0.5]], { noise: 0.02 });
  assert.ok(m.length <= 1, m.join());
});
test('slowly drifting up or down is not a move', () => {
  assert.deepEqual(play([[0, 0, 0.7], [5, 0, 0.4], [10, 0, 0.7]]), []);
});
test('works close to and far from the camera', () => {
  for (const [size, d] of [[0.13, 0.12], [0.32, 0.28]]) {
    assert.deepEqual(play([[0, 0, 0.5], [1, 0, 0.5], [1.15, 0, 0.5 - d], [1.3, 0, 0.5 - d], [1.5, 0, 0.5], [2.5, 0, 0.5]], { size }), ['up'], `size ${size}`);
  }
});
test('the middle follows a hand that settles somewhere else, but not one held in a side lane', () => {
  const rest = (off, seconds, start = 0, g = new GestureReader()) => {
    if (!start) g.calibrate(ASPECT / 2);
    let lane;
    for (let t = start; t < start + seconds; t += 1 / 30) lane = g.update(hand(ASPECT / 2 + off, 0.5), ASPECT, t).lane;
    return { g, lane, moved: g.centre - ASPECT / 2 };
  };
  const near = rest(0.05, 20);
  assert.equal(near.lane, 1);
  assert.ok(near.moved > 0.04 && near.moved < 0.051, `moved ${near.moved}`);
  // the same reach to the left still changes lane from the new middle, and coming back returns
  assert.equal(rest(-0.09, 1, 20, near.g).lane, 0);
  assert.equal(rest(0.05, 1, 21, near.g).lane, 1);
  const side = rest(0.25, 20);
  assert.equal(side.lane, 2);
  assert.ok(Math.abs(side.moved) < 0.02, `moved ${side.moved}`);
});
test('two quick jumps count as two', () => {
  assert.deepEqual(play([[0, 0, 0.5], [1, 0, 0.5], [1.15, 0, 0.3], [1.35, 0, 0.5], [1.75, 0, 0.5], [1.9, 0, 0.3], [2.1, 0, 0.5], [3, 0, 0.5]]), ['up', 'up']);
});
test('closing the hand is one fist', () => {
  assert.deepEqual(play([[0, 0, 0.5], [1, 0, 0.5], [1.05, 0, 0.5, true], [2, 0, 0.5, true], [2.1, 0, 0.5], [3, 0, 0.5]]), ['fist']);
});
test('a move is read before the hand has finished making it', () => {
  // A 150 ms lift and a 200 ms slide, both starting at one second.
  for (const fps of [15, 30]) for (const [dx, dy, want] of [[0, -0.2, 'up'], [0, 0.2, 'down'], [0.25, 0, 'lane']]) {
    const g = new GestureReader();
    g.calibrate(ASPECT / 2);
    const len = dx ? 0.2 : 0.15;
    let at = null;
    for (let t = 0; t < 2 && at === null; t += 1 / fps) {
      const u = Math.min(1, Math.max(0, (t - 1) / len));
      if (g.update(hand(ASPECT / 2 + dx * u, 0.5 + dy * u), ASPECT, t).moves.includes(want)) at = t - 1;
    }
    assert.ok(at !== null && at <= (fps === 15 ? 0.14 : 0.105), `${want} at ${fps} fps took ${at}`);
  }
});
test('the palm shifting as a fist closes or opens is not a jump or roll', () => {
  for (const d of [0.1, -0.1]) {
    assert.deepEqual(play([[0, 0, 0.5], [1, 0, 0.5], [1.03, 0.05, 0.5 + d, true], [2, 0.05, 0.5 + d, true], [2.03, 0, 0.5], [3, 0, 0.5]]), ['fist']);
  }
});
