import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';
import { RUNNERS, SHELVES, gearFor } from '../src/shop.js';
import { Roster, clean, merge, sparks, inStock, toCode, fromCode, unsorted, untouched } from '../src/save.js';
import { drive } from './bot.js';

const memory = (data = {}) => ({ data, get: (k, d) => (k in data ? JSON.parse(data[k]) : d), set: (k, v) => { data[k] = JSON.stringify(v); } });
const roster = (data) => { let t = 1000; return new Roster(memory(data), { now: () => ++t }); };

test('every id is unique and every price is a whole number', () => {
  const ids = Object.entries(SHELVES).flatMap(([k, l]) => l.map((g) => `${k}/${g.id}`));
  assert.equal(new Set(ids).size, ids.length);
  for (const g of Object.values(SHELVES).flat()) for (const n of g.prices ?? [g.price]) assert.ok(Number.isInteger(n) && n >= 0);
});
test('every runner can finish the road, with every upgrade', () => {
  for (const { id } of RUNNERS) for (let seed = 1; seed <= 8; seed++) {
    const sim = new Sim({ seed, gear: gearFor({ runner: id, levels: { lodestone: 4, twin: 4, luck: 3 } }) });
    for (let i = 0; i < 150 * 60; i++) { drive(sim); sim.update(1 / 60); for (const e of sim.drain()) assert.notEqual(e.type, 'hurt', `${id} ${seed}`); }
  }
});
test('each runner does what the shop says', () => {
  const catches = (gear, lane) => { const s = new Sim({ warmup: true, gear }); s.item('spark', lane, 20); for (let i = 0; i < 180; i++) s.update(1 / 60); return s.sparks; };
  assert.equal(catches(gearFor(), 2), 0);
  assert.equal(catches(gearFor({ runner: 'pip' }), 2), 1);
  const collect = (gear, n, health = 3) => { const s = new Sim({ warmup: true, gear }); s.health = health; for (let i = 0; i < n; i++) s.item('spark', 1, 5 + i); for (let i = 0; i < 400; i++) s.update(1 / 60); return s; };
  assert.ok(collect(gearFor(), 54).charge < 1);
  assert.ok(collect(gearFor({ runner: 'squall' }), 54).charge >= 0.999);
  assert.equal(collect(gearFor(), 30, 2).health, 2);
  assert.equal(collect(gearFor({ runner: 'tuff' }), 30, 2).health, 3);
  const comet = (runner) => { const s = new Sim({ gear: { ...gearFor({ runner }), jar: true } }); assert.ok(s.flare()); return s.comet; };
  assert.deepEqual([comet('cinder'), comet('rime')], [4.5, 6]);
  assert.ok(Math.abs(gearFor({ runner: 'wick' }).power.twin - 14) < 1e-9);
});
test('boosts: a bell takes a hit, and second wind saves you once', () => {
  const s = new Sim({ gear: { bell: true, wind: true } });
  const o = { kind: 'totem' };
  s.hurt(o); assert.equal(s.health, 3);
  s.hurt(o); s.hurt(o); s.hurt(o);
  assert.equal(s.health, 2); assert.equal(s.over, false);
  s.hurt(o); s.hurt(o); assert.equal(s.over, true);
});
test('buying takes the price once, and never goes into debt', () => {
  const r = roster();
  r.earn(520);
  assert.equal(r.buy('runner', 'tuff'), false);
  assert.equal(r.buy('runner', 'pip'), true);
  assert.equal(r.me.runner, 'pip');
  assert.equal(sparks(r.me), 20);
  assert.equal(r.buy('runner', 'pip'), false);
  r.earn(400);
  assert.ok(r.buy('boost', 'bell') && r.buy('boost', 'bell') && r.buy('upgrade', 'twin'));
  assert.equal(sparks(r.me), 100);
  assert.equal(r.me.levels.twin, 1);
  assert.equal(inStock(r.me, 'bell'), 2);
  r.pack('bell', false); assert.equal(r.use('bell'), false);
  r.pack('bell', true); assert.equal(r.use('bell'), true);
  assert.equal(inStock(r.me, 'bell'), 1);
  assert.equal(r.use('wind'), false);
});
test('accounts are separate, survive a restart and keep the old best score', () => {
  const data = { best: '4321', 'practised-hand': 'true' };
  const r = roster(data);
  assert.equal(r.me.best, 4321); assert.equal(r.me.practised.hand, true);
  r.earn(50);
  assert.ok(r.add('  Asha\u0000 <b> ')); r.earn(7);
  const again = roster(data);
  assert.deepEqual(again.players.map((p) => [p.name, sparks(p)]), [['Player 1', 50], ['Asha <b>', 7]]);
  assert.equal(again.me.name, 'Asha <b>');
  again.remove(again.id);
  assert.deepEqual(roster(data).players.map((p) => p.name), ['Player 1']);
  assert.equal(r.add('   '), false);
});
test('two copies of an account merge without losing or doubling anything', () => {
  const a = roster(); a.earn(1000);
  const b = roster(); b.useCode(toCode(a.me));
  assert.notEqual(a.device, b.device);
  a.buy('scarf', 'tidewater'); a.earn(10);
  b.buy('runner', 'pip'); b.earn(5); b.score(900, 'hand');
  const m = merge(a.me, b.me);
  assert.equal(sparks(m), 1000 - 150 - 500 + 15);
  assert.deepEqual(m.owns, { runner: ['pip'], scarf: ['tidewater'], trail: [] });
  assert.equal(m.best, 900);
  assert.deepEqual(merge(b.me, a.me), m);
  assert.deepEqual(merge(m, a.me), m);
});
test('save codes: round trip, and bad ones are turned away', () => {
  const r = roster(); r.rename('Zoë 🔥'); r.earn(77);
  const code = toCode(r.me);
  assert.deepEqual(fromCode(`  ${code.slice(0, 40)}\n${code.slice(40)} `), r.me);
  assert.equal(fromCode(code.slice(0, -1) + (code.endsWith('a') ? 'b' : 'a')), null);
  assert.equal(fromCode('hello'), null);
  const other = roster(); assert.equal(other.useCode(code).name, 'Zoë 🔥'); assert.equal(other.players.length, 1);
});
test('nonsense is cleaned up', () => {
  for (const junk of [null, 5, [], { owns: 7, purse: { x: 'y', __proto__: 1, 'bad key': [1, 1] }, best: -4, runner: 'rime', levels: { twin: 99 }, stock: { bell: [1] } }]) {
    const p = clean(junk);
    assert.equal(p.runner, 'cinder'); assert.equal(sparks(p), 0); assert.ok(p.levels.twin <= 4); assert.equal(p.best, 0);
    assert.deepEqual(clean(p), p);
  }
});

test('an older best score goes to whichever way its player says, and to both devices', () => {
  const data = { players: JSON.stringify({ id: 'a', players: [{ id: 'a', name: 'Asha', at: 1, best: 9000, practised: { hand: true, keys: true }, tops: { hand: 800, keys: 0 } }], gone: {} }) };
  const store = memory(data);
  const r = new Roster(store), before = structuredClone(r.me);
  assert.equal(unsorted(r.me), 9000); assert.deepEqual(r.me.tops, { hand: 800, keys: 0 });
  r.sortBest('keys'); assert.deepEqual(r.me.tops, { hand: 800, keys: 9000 }); assert.equal(unsorted(r.me), 0);
  r.sortBest('hand'); assert.equal(r.me.tops.hand, 800); // asked once only
  assert.deepEqual(merge(before, r.me).tops, { hand: 800, keys: 9000 }); assert.equal(new Roster(store).me.tops.keys, 9000);
});
