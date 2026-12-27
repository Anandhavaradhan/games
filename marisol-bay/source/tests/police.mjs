import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install();
const errs = []; console.error = (...a) => errs.push(a.join(' '));
const { Game } = await import('/home/user/marisol/src/game/game.js');
const { Vehicle } = await import('/home/user/marisol/src/entities/vehicle.js');
const { seatDriver, attachToRoad } = await import('/home/user/marisol/src/ai/traffic.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start();
const p = game.player, P = game.police, M = game.missions;
const calls = []; const _c = game.hud.callout.bind(game.hud); game.hud.callout = (w, t, k, d) => { calls.push(`${w}: ${t}`); _c(w, t, k, d); };
const F = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) { try { game.frame(dt); } catch (e) { errs.push(String(e.stack || e)); return; } } };
F(60);
const place = (x, z) => { if (p.vehicle) { const ph = p.vehicle.phys; ph.x = x; ph.z = z; ph.vx = 0; ph.vz = 0; } else { p.ped.pos.set(x, 0.15, z); p.ped.vel.set(0, 0, 0); } };
// 1. traffic stop: player car on Palmetto Ave heading south at 70 mph, cruiser behind
place(60 + 3.5, -200);
const car = new Vehicle(game.scene, 'solano', 63.5, -200, 0, { role: 'parked' }); game.addVehicle(car); p.getIn(car);
const cop = new Vehicle(game.scene, 'patrol', 63.5, -240, 0, { role: 'traffic' }); game.addVehicle(cop); cop.cruiser = true; cop.unitNo = 42; seatDriver(cop, {}); cop.driver = 'npc'; cop.ai = Object.assign(attachToRoad(game.graph, cop.x, cop.z, cop.h), { speedLimit: 12, mood: 'calm' });
car.phys.vz = 31; car.phys.vx = 0;
F(20);
console.log('stop started', !!P.stopping, P.stopping && P.stopping.kind);
car.phys.vz = 0; car.phys.vx = 0;
for (let k = 0; k < 40 && P.stopping; k++) { car.phys.vx = 0; car.phys.vz = 0; F(15); }
console.log('stop phase after wait', P.stopping ? P.stopping.phase : 'ended', 'money', game.money, 'heat', P.heat);
// 2. surrender on foot at heat 1
p.exit(false); F(30);
P.crime(1, p.x, p.z, true);
let tries = 0; while (!P.canSurrender && tries++ < 300 && !game.respawning) F(3);
console.log('heat', P.heat, 'units', P.units.length, 'officers', P.officers.length, 'canSurrender', P.canSurrender, 'after', (tries / 10).toFixed(1), 's');
P.requestSurrender();
console.log('surrendering', P.surrendering);
let t = 0; while (!game.respawning && t < 900) { F(1); t++; }
console.log('busted after', (t / 30).toFixed(1), 's respawning', game.respawning);
const _cr = P.crime.bind(P); P.crime = (...a) => { if (!game.respawning) console.log('crime', a[0], new Error().stack.split('\n').slice(2, 5).join(' | ')); return _cr(...a); };
F(150);
P.crime = _cr;
console.log('after bust heat', P.heat, 'type', P.lastType, 'weapon', p.weapon, 'money', game.money);
// 3. heat 3 in a car: roadblock and spikes
place(-60 + 3.5, 400);
const car2 = new Vehicle(game.scene, 'vantera', -56.5, 400, Math.PI, { role: 'parked' }); game.addVehicle(car2); p.getIn(car2);
P.crime(3, p.x, p.z, true);
P.blockT = 0;
for (let k = 0; k < 60 && !P.blocks.length; k++) { car2.phys.vz = -25; car2.phys.vx = 0; car2.phys.h = Math.PI; F(3); }
console.log('roadblocks', P.blocks.length, P.blocks[0] && [P.blocks[0].x.toFixed(0), P.blocks[0].z.toFixed(0)], 'player', p.x.toFixed(0), p.z.toFixed(0));
if (P.blocks.length) { const b = P.blocks[0]; car2.phys.x = b.sx; car2.phys.z = b.sz + 3; car2.phys.vz = -15; F(10); console.log('tyres out', !!car2.tyresOut); }
// 4. heat 4: tactical van
P.crime(4, p.x, p.z, true); F(400);
console.log('heat', P.heat, 'swat', P.units.some((u) => u.swat), 'units', P.units.length);
P.clear(); F(60);
console.log('blocks after clear', P.blocks.length);
// 5. retry from a checkpoint
p.exit(false); F(30);
M.done = 5; M.cooldown = 0; place(-189, 232); M.begin(5);
for (let k = 0; k < 20 && game.cine.active; k++) { game.cine.skip(); F(2); }
place(-189, 236); F(100);
console.log('lowtide step', M.active && M.active.step, 'cp', M.active && M.active.cp);
const m = M.active; M.fail('Rae went down'); F(5);
M.retry(m); F(5);
console.log('after retry step', M.active && M.active.step, 'cp', M.active && M.active.cp, 'timer job', M.active && M.active.def.id);
console.log('radio sample', calls.slice(0, 12));
console.log('errors', errs.slice(0, 5));
