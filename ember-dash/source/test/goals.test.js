import test from 'node:test';
import assert from 'node:assert/strict';
import { goalAt, Goals, TRACKS } from '../src/goals.js';
import { clean, merge } from '../src/save.js';
import { Sim } from '../src/sim.js';
import { drive } from './bot.js';

test('goals go on for ever, stay whole, and get harder and better paid', () => {
  for (const t of TRACKS) {
    const seen = {};
    for (let i = 0; i < 200; i++) {
      const g = goalAt(t, i);
      assert.ok(Number.isInteger(g.n) && g.n > 0 && g.reward > 0 && g.reward <= 250 && g.text && !/undefined|NaN/.test(g.text), `${t} ${i} ${g.text}`);
      assert.ok(g.n >= (seen[g.kind] ?? 0), `${t} ${i}`); seen[g.kind] = g.n;
    }
  }
});
test('a run moves goals on, once each, and stopping halfway keeps the count', () => {
  let me = clean({ name: 'Asha', at: 1 }); const goals = new Goals(() => me), sim = new Sim({ seed: 3 }), met = [];
  const go = (seconds) => { for (let i = 0; i < seconds * 60; i++) { drive(sim); sim.update(1 / 60); for (const e of sim.drain()) goals.count(e.type === 'power' && e.kind === 'kite' ? 'kite' : e.type), e.type === 'spark' && goals.count('sparks'); met.push(...goals.check(sim)); } };
  go(45);
  assert.ok(met.length >= 3, `${met.length}`); assert.equal(new Set(met.map((g) => g.track + g.level)).size, met.length);
  const before = JSON.stringify(goals.list(sim)); goals.keep(sim); me = clean(JSON.parse(JSON.stringify(me))); // saved, then loaded again
  assert.equal(JSON.stringify(new Goals(() => me).list()), before);
  assert.equal(goals.keep(sim), false); // keeping twice adds nothing
});
test('what counts within one run starts again with the next', () => {
  const me = clean({ goals: { far: [3, 0], many: [0, 0], trick: [0, 0] } }), goals = new Goals(() => me); // 800 metres in one run
  goals.keep({ s: 500, unhurt: 0, sparks: 0, score: 0 }); goals.begin();
  assert.equal(goals.now('far', { s: 400, unhurt: 0, sparks: 0, score: 0 }).have, 500); // shows the best try
  assert.equal(goals.check({ s: 790, unhurt: 0, sparks: 0, score: 0 }).length, 0);
  assert.equal(goals.check({ s: 800, unhurt: 0, sparks: 0, score: 0 }).length, 1);
});
test('two copies of an account keep the goals that are further on', () => {
  const a = clean({ id: 'x', at: 1, goals: { far: [2, 90], many: [1, 10], trick: [0, 0] } }), b = clean({ id: 'x', at: 2, goals: { far: [1, 700], many: [1, 25], trick: [4, 1] } });
  assert.deepEqual(merge(a, b).goals, { far: [2, 90], many: [1, 25], trick: [4, 1] }); assert.deepEqual(merge(b, a), merge(a, b)); assert.deepEqual(merge(a, a), a);
  assert.deepEqual(clean({ goals: { far: 'x', many: [-1, NaN] } }).goals, { far: [0, 0], many: [0, 0], trick: [0, 0] });
});
test('goals carry on when another device was further ahead, or the player changes', () => {
  let me = clean({ id: 'x', at: 1 }); const goals = new Goals(() => me);
  for (let i = 0; i < 40; i++) goals.count('sparks');
  assert.equal(goals.now('many').have, 40);
  me = merge(me, clean({ id: 'x', at: 2, goals: { many: [4, 200] } })); // 500 sparks
  assert.equal(goals.now('many').have, 200); goals.count('sparks'); assert.equal(goals.now('many').have, 201);
  me = clean({ id: 'y' }); assert.equal(goals.now('many').have, 0);
});
