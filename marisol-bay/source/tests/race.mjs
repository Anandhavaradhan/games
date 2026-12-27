import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install, fakeTimers } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install(); fakeTimers();
const errs = []; console.error = (...a) => errs.push(a.join(' '));
const { Game } = await import('/home/user/marisol/src/game/game.js');
const { RACE } = await import('/home/user/marisol/src/game/activities.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start();
const p = game.player, A = game.activities;
const F = (n = 1, keys = [], edges = []) => { for (let i = 0; i < n; i++) { game.input.keys = new Set(keys); if (i === 0) edges.forEach((e) => game.input.edges.add(e)); game.frame(1 / 30); __tick(1 / 30); } };
F(30);
const car = game.vehicles.filter((v) => !v.water && !v.destroyed).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
p.ped.pos.set(car.doorPoint().x, 0.15, car.doorPoint().z); p.getIn(car);
const ph = car.phys; ph.x = RACE.start.x; ph.z = RACE.start.z; ph.vx = ph.vz = 0; F(2);
console.log('prompt:', game.promptFor());
F(1, [], ['KeyE']); F(2);
console.log('race', !!A.race, 'in car', !!p.vehicle); const od = car.damage.bind(car); car.damage = (d) => { if (d > 5) console.log('DMG', d.toFixed(1), 'hp', car.hp?.toFixed?.(0), 'pos', car.x.toFixed(0), car.z.toFixed(0), new Error().stack.split('\n').slice(2, 4).join(' | ')); return od(d); };
const R = A.race; const racers = R.racers; const oe = p.exit.bind(p); p.exit = (b) => { console.log('EXIT', b, new Error().stack.split('\n').slice(2, 5).join(' | ')); return oe(b); }; const ot = game.hud.toast.bind(game.hud); game.hud.toast = (m, ...r) => { console.log('TOAST', m, 'veh', !!p.vehicle, p.vehicle && p.vehicle.destroyed); return ot(m, ...r); };
for (let s = 0; s < 150 && A.race; s++) {
  // player keeps pace: jump to the next checkpoint every 7 s
  if (s % 7 === 6 && R.t > 0) { const t = A.raceTarget(); ph.x = t[0]; ph.z = t[1]; ph.vx = ph.vz = 0; F(1); ph.x = t[0] + 40; ph.z = t[1] + 40; ph.vx = ph.vz = 0; }
  F(30);
  if (s % 10 === 0) console.log(`t=${R.t.toFixed(0)} p.cp=${R.cp} ai=` + racers.map((v) => `${v.ai.cp}${v.destroyed ? 'X' : ''}${v.ai.done ? 'F' : ''}(${v.x.toFixed(0)},${v.z.toFixed(0)} v${v.speed.toFixed(0)} hp${(v.hp ?? 0).toFixed?.(0)})`).join(' '));
}
console.log('race over?', !A.race, 'money', game.money, 'finish order', R.finishOrder.length);
// sea
if (p.vehicle) { p.exit(false); F(20); }
p.ped.pos.set(470, 0.15, 0); F(300);
const sea = game.vehicles.filter((v) => v.water);
console.log('sea vehicles near shore after 10s:', sea.length, sea.map((v) => v.spec.name + '@' + v.x.toFixed(0) + ',' + v.z.toFixed(0) + ' v' + v.speed.toFixed(0)).join(' '));
F(300); console.log('10s later', sea.map((v) => v.spec.name + '@' + v.x.toFixed(0) + ',' + v.z.toFixed(0) + ' v' + v.speed.toFixed(0)).join(' '));
const b = sea[0];
if (b) {
  p.ped.pos.set(b.x + 2, -0.5, b.z); p.ped.vel.set(0, 0, 0);
  F(1, [], ['KeyE']); F(120);
  console.log('E by boat ->', p.vehicle ? p.vehicle.spec.name : 'none', 'enterTarget', !!p.enterTarget);
  if (p.vehicle) { F(240, ['KeyW']); console.log('boat speed', p.vehicle.speed.toFixed(1), 'pos', p.x.toFixed(0), p.z.toFixed(0)); F(1, [], ['KeyE']); F(60); console.log('after exit at sea: swim?', p.ped.inWater, 'y', p.ped.pos.y.toFixed(2)); F(300, ['KeyA']); console.log('swimming west 10s', p.x.toFixed(0), p.z.toFixed(0)); }
}
// phone apps
for (const a of ['jobs', 'map', 'radio', 'settings', 'contacts', 'stats', 'texts', 'help']) { try { game.phone.toggle(); game.phone.openApp(a); F(3); game.phone.toggle(); F(3); } catch (e) { errs.push('phone ' + a + ' ' + e.message); } }
console.log('errors', errs.length, errs.slice(0, 6));
