import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install, fakeTimers } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install(); fakeTimers();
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
F(1, [], ['KeyE']); F(2);
const R = A.race;
// park the player far away (off route) so only racers and traffic matter; keep race alive by teleporting player when needed
const oi = game.onImpact.bind(game);
game.onImpact = (a, b, imp) => { for (const r of R.racers) if ((a === r || b === r) && imp > 6) { const other = a === r ? b : a; console.log(`t=${R.t.toFixed(1)} racer${R.racers.indexOf(r)} hit ${other ? (R.racers.includes(other) ? 'racer' + R.racers.indexOf(other) : other === car ? 'PLAYER' : other.role + ' ' + other.spec.name) : 'STATIC'} imp ${imp.toFixed(1)} at ${r.x.toFixed(0)},${r.z.toFixed(0)} v${r.speed.toFixed(0)} h${r.phys.h.toFixed(2)}`); } return oi(a, b, imp); };
ph.x = 470; ph.z = -150;
for (let s = 0; s < (+process.env.SECS || 70) && A.race; s++) { F(30); if (s % 8 === 0) console.log(`t=${R.t.toFixed(0)} ai=` + R.racers.map((v) => `${v.ai.cp}${v.destroyed ? 'X' : ''}(${v.x.toFixed(0)},${v.z.toFixed(0)} v${v.speed.toFixed(0)} hp${v.hp.toFixed(0)})`).join(' ')); }
