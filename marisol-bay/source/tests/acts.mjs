import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install, fakeTimers } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install(); fakeTimers();
const errs = []; console.error = (...a) => errs.push(a.join(' '));
const touch = process.argv.includes('touch');
const { Game } = await import('/home/user/marisol/src/game/game.js');
const { RACE } = await import('/home/user/marisol/src/game/activities.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch });
game.start();
const p = game.player, A = game.activities, I = game.interiors;
const F = (n = 1, dt = 1 / 30, keys = [], edges = []) => { for (let i = 0; i < n; i++) { game.input.keys = new Set(keys); if (i === 0) edges.forEach((e) => game.input.edges.add(e)); game.frame(dt); __tick(dt); } };
F(60);
const place = (x, z, y = 0.15) => { if (p.vehicle) { const ph = p.vehicle.phys; ph.x = x; ph.z = z; ph.vx = ph.vz = 0; } else { p.ped.pos.set(x, y, z); p.ped.vel.set(0, 0, 0); } };
const door = (id) => I.doors.find((d) => d.id === id);
const st = () => `pos(${p.x.toFixed(0)},${p.z.toFixed(0)}) money=${game.money} heat=${game.police.heat} hp=${p.ped.hp.toFixed(0)} in=${I.current ? I.current.id : I.onRoof ? 'roof' : '-'} veh=${p.vehicle ? p.vehicle.spec.name : '-'}`;
// --- holdup
p.hasPistol = true; p.ammo = 50;
let d = door('store'); place(d.x, d.z); F(1, 1 / 30, [], ['KeyE']); F(10);
console.log('in store:', st());
const room = I.current; const c = room.clerk;
F(1, 1 / 30, [], ['KeyX']); F(5);
console.log('weapon', p.weapon, 'clerk at', c.x.toFixed(1), c.z.toFixed(1), 'player', p.ped.x.toFixed(1), p.ped.z.toFixed(1));
p.ped.pos.set(c.x, 0.02, c.z + 4); p.ped.h = Math.atan2(c.x - p.ped.pos.x, c.z - p.ped.pos.z);
for (let i = 0; i < 240; i++) { p.ped.h = Math.atan2(c.x - p.ped.x, c.z - p.ped.z); game.camRig.yaw = p.ped.h; F(1, 1 / 30, ['KeyR']); }
console.log('after holdup:', st(), 'aiming', p.aiming);
F(1, 1 / 30, [], ['KeyE']); // probably not at exit
I.exit(); F(30);
console.log('out of store:', st()); game.police.clear();
// --- jewel smash
d = door('jewel'); place(d.x, d.z); F(1, 1 / 30, [], ['KeyE']); F(10);
const jr = I.current; console.log('in jewel:', st(), 'cases', jr && jr.cases.length);
p.weapon = 'fists';
for (const k of jr.cases) { p.ped.pos.set(k.x, 0.02, k.z - 1.5); p.ped.h = 0; F(1, 1 / 30, [], ['Mouse0']); F(20); }
console.log('after smashing:', st(), 'broken', jr.cases.filter((k) => k.broken).length);
F(150); console.log('guard fight 5s:', st());
I.exit(); F(30); console.log('out:', st());
for (let i = 0; i < 900; i++) F(1);
console.log('30s later', st(), 'units', game.police.units.length, 'officers', game.police.officers.length);
game.police.clear(); F(10);
// --- club at night
game.env.hours = 22; F(30);
d = door('club'); place(d.x, d.z); F(1, 1 / 30, [], ['KeyE']); F(30);
console.log('club:', st(), 'canDance', game.canDance && game.canDance());
F(1, 1 / 30, [], ['KeyG']); F(90); console.log('dancing state', p.ped.state);
I.exit(); F(30);
// --- roof
d = door('rooftop'); place(d.x, d.z); F(1, 1 / 30, [], ['KeyE']); F(60); console.log('roof:', st(), 'y', p.ped.pos.y.toFixed(1));
place(I.roofExit.x, I.roofExit.z, I.roof.y); F(1, 1 / 30, [], ['KeyE']); F(30); console.log('roof exit:', st(), 'y', p.ped.pos.y.toFixed(1));
game.env.hours = 14; F(10);
// --- race
const car = game.vehicles.filter((v) => !v.water && !v.destroyed && v.role !== 'police').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
place(car.doorPoint().x, car.doorPoint().z); p.getIn(car); F(5);
place(RACE.start.x, RACE.start.z); F(1, 1 / 30, [], ['KeyE']); F(5);
console.log('race started', !!A.race, st());
let t = 0;
while (A.race && t < 200) {
  const tg = A.raceTarget(); if (t % 6 < 0.05 && A.race.t > 0) place(tg[0], tg[1]);
  F(3); t += 0.1;
  if (Math.round(t * 10) % 200 === 0) console.log('  t', A.race.t.toFixed(0), 'player cp', A.race.cp, 'ai cps', A.race.racers.map((r) => r.ai.cp + (r.destroyed ? 'X' : '') + `@${r.x.toFixed(0)},${r.z.toFixed(0)}`).join(' '));
}
console.log('race over', st(), 'race', !!A.race);
// --- drive chaos with police
game.crimeAt(p.x, p.z, 4, 'test', 40, true);
let steer = 0, crashes = 0;
for (let i = 0; i < 3600; i++) {
  if (i % 90 === 0) steer = [-1, 0, 0, 1][Math.floor(Math.random() * 4)];
  const keys = ['KeyW']; if (steer < 0) keys.push('KeyA'); if (steer > 0) keys.push('KeyD');
  if (!p.vehicle && i % 200 === 0) { const c2 = game.vehicles.filter((v) => !v.water && !v.destroyed && v.role !== 'police').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (c2) { place(c2.doorPoint().x, c2.doorPoint().z); p.getIn(c2); } }
  F(1, 1 / 30, keys);
  if (i % 900 === 0) console.log('  chase', (i / 30).toFixed(0), 's', st(), 'units', game.police.units.length, 'heli', !!game.police.heli, 'officers', game.police.officers.length, 'veh count', game.vehicles.length);
}
// --- wasted
if (p.vehicle) { p.exit(false); F(30); }
p.hurt(999, p.x + 1, p.z, 1); F(200); console.log('after death:', st());
// --- busted: heat and stand still near a cop
game.crimeAt(p.x, p.z, 1, 'test', 40, true);
for (let i = 0; i < 1800; i++) F(1);
console.log('after 60s at 1 chevron standing still:', st());
// --- boats
const boat = game.vehicles.filter((v) => v.water && !v.destroyed).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
if (boat) { p.ped.pos.set(boat.doorPoint().x, 0.15, boat.doorPoint().z); p.getIn(boat); F(5); F(300, 1 / 30, ['KeyW', 'KeyD']); console.log('boat ride:', st(), 'speed', boat.speed.toFixed(1)); }
else console.log('no boat found; vehicles water count', game.vehicles.filter((v) => v.water).length);
// phone apps
game.phone.toggle(); for (const a of ['jobs', 'map', 'radio', 'settings', 'contacts', 'stats']) { try { game.phone.open && game.phone.openApp(a); } catch (e) { errs.push('phone ' + a + ' ' + e.message); } } game.phone.toggle();
F(30);
game.save(); console.log('save keys', Object.keys(globalThis.__store), 'saveInfo', JSON.stringify(game.saveInfo()));
console.log('errors', errs.length, errs.slice(0, 6));
