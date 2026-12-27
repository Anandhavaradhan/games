import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, laneX, DECK, RAMP, KITE_Y } from '../src/sim.js';
import { drive, low } from './bot.js';

const run = (sim, seconds, each) => { for (let i = 0; i < seconds * 60 && !sim.over; i++) { each?.(sim); sim.update(1 / 60); } };

const clean = (bot, seeds, seconds, far) => {
  for (let seed = 1; seed <= seeds; seed++) {
    const sim = new Sim({ seed }), hurts = [];
    run(sim, seconds, (s) => { bot(s); for (const e of s.drain()) if (e.type === 'hurt' || e.type === 'bellbreak') hurts.push([e.o.kind, e.o.lane, Math.round(s.s)]); });
    assert.deepEqual(hurts, [], `seed ${seed}`);
    assert.ok(sim.s > far);
  }
};
test('every generated road can be finished without a scratch', () => clean(drive, 60, 240, 5000));
test('and without ever using a walkway', () => clean(low, 60, 240, 5000));
test('a player who does nothing loses', () => {
  for (let seed = 1; seed <= 20; seed++) { const sim = new Sim({ seed }); run(sim, 90); assert.ok(sim.over, `seed ${seed}`); }
});
test('jump clears brambles, roll clears beams, and not the reverse', () => {
  const attempt = (kind, move) => {
    const sim = new Sim({ seed: 1, warmup: true });
    sim.put(kind, 1, 20);
    run(sim, 3, (s) => { if (move && !s.done && (20 - s.s) / s.speed < 0.3) { s[move](); s.done = true; } });
    return sim.health;
  };
  assert.equal(attempt('bramble', 'jump'), 3);
  assert.equal(attempt('bramble', 'roll'), 2);
  assert.equal(attempt('ink', 'jump'), 3);
  assert.equal(attempt('beam', 'roll'), 3);
  assert.equal(attempt('beam', 'jump'), 2);
  assert.equal(attempt('totem', 'jump'), 2);
});
test('comet needs a full charge and smashes through', () => {
  const sim = new Sim({ seed: 1 });
  assert.equal(sim.flare(), false);
  sim.charge = 1;
  assert.equal(sim.flare(), true);
  sim.obstacles = [];
  sim.put('totem', 1, sim.s + 15);
  run(sim, 1);
  assert.equal(sim.health, 3);
  assert.ok(sim.drain().some((e) => e.type === 'smash'));
});
test('lanes stop at the edges and diving rolls on landing', () => {
  const sim = new Sim({ seed: 1, warmup: true });
  sim.left(); sim.left(); sim.left();
  assert.equal(sim.hero.lane, 0);
  run(sim, 0.6);
  assert.ok(Math.abs(sim.hero.x - laneX(0)) < 0.05);
  sim.jump(); run(sim, 0.15); sim.roll(); run(sim, 0.25);
  assert.ok(sim.hero.grounded && sim.hero.rolling > 0);
});

const deck = (lane, from = 20, len = 40) => { const s = new Sim({ warmup: true }); s.decks.push({ lane, x: laneX(lane), from, to: from + len }); return s; };
test('a walkway: up the ramp, along the top, and down off the end', () => {
  const sim = deck(1), seen = [];
  run(sim, 5.4, (s) => { if (s.s > 20 + RAMP && s.s < 59) assert.ok(Math.abs(s.hero.y - DECK) < 0.01, `${s.s}`); seen.push(...s.drain().map((e) => e.type)); });
  assert.ok(sim.s > 62 && sim.hero.y === 0 && sim.hero.grounded);
  assert.deepEqual(seen.filter((e) => e === 'deck' || e === 'land'), ['deck', 'land']);
  const late = deck(1); run(late, 5.4, (s) => { if (s.s > 60.2 && !s.done) { s.jump(); s.done = true; } }); // just past the edge
  assert.ok(late.drain().some((e) => e.type === 'jump'));
});
test('the side of a walkway is a wall from the ground, and a jump gets on top', () => {
  const at = (s) => s.s > 20 + RAMP + 4;
  const wall = deck(2);
  run(wall, 3.4, (s) => { if (at(s)) s.setLane(2); });
  assert.ok(wall.hero.x < 0.5 && wall.hero.y === 0, 'held beside it');
  assert.equal(wall.drain().filter((e) => e.type === 'bump').length, 1);
  run(wall, 2); assert.ok(Math.abs(wall.hero.x - laneX(2)) < 0.05, 'slides across once it ends');
  const across = deck(1); across.setLane(0); // the far lane is behind the wall too
  run(across, 3.4, (s) => { if (at(s)) s.setLane(2); }); assert.ok(across.hero.x < -1.5);
  const up = deck(2);
  run(up, 3.4, (s) => { if (at(s) && !s.done) { s.jump(); s.done = true; } if (s.done && s.hero.y > 1.6) s.setLane(2); });
  assert.ok(Math.abs(up.hero.y - DECK) < 0.01 && Math.abs(up.hero.x - laneX(2)) < 0.05);
});
test('what stands on a walkway only matters up there', () => {
  const hit = (y, lane) => { const s = deck(1, 10, 60); s.setLane(lane); s.put('bramble', lane, 40, { y }); run(s, 3.4); return s.health; };
  assert.equal(hit(DECK, 1), 2);
  assert.equal(hit(0, 0), 2);
});
test('the kite flies over everything, pays out, and lands softly', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const sim = new Sim({ seed }); run(sim, 25, drive); sim.drain(); const { health, sparks } = sim;
    sim.fly(); run(sim, 1); assert.ok(sim.hero.y > KITE_Y - 0.2); sim.jump(); sim.roll();
    let lane = sim.hero.lane; run(sim, 4, (s) => { const it = s.items.find((i) => i.y > 6.9 && i.s > s.s); if (it) s.setLane(Math.round(it.x / 2.4) + 1); });
    assert.equal(sim.health, health); assert.ok(sim.sparks - sparks > 15, `${sim.sparks - sparks}`);
    let down = false; run(sim, 1.4, (s) => { drive(s); down ||= s.hero.grounded; }); assert.ok(down); assert.equal(sim.health, health);
  }
});
test('a close call is leaving a lane at the last moment', () => {
  const go = (eta) => { const s = new Sim({ warmup: true }); s.put('totem', 1, 30); run(s, 3, (q) => { if ((30 - q.s) / q.speed < eta) q.setLane(0); }); return [s.health, s.drain().filter((e) => e.type === 'close').length]; };
  assert.deepEqual(go(0.25), [3, 1]);
  assert.deepEqual(go(0.8), [3, 0]);
});
test('never more on screen than there is room to draw', () => {
  for (let seed = 1; seed <= 20; seed++) { const sim = new Sim({ seed }); let most = 0; run(sim, 120, (s) => { drive(s); if (s.time > 60 && !s.done) { s.fly(); s.done = true; } most = Math.max(most, s.items.filter((i) => i.kind === 'spark').length); }); assert.ok(most <= 300, `${most}`); }
});
