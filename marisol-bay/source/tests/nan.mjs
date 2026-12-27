import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install();
const { Game } = await import('/home/user/marisol/src/game/game.js');
const { Ped } = await import('/home/user/marisol/src/entities/ped.js');
const oh = Ped.prototype.hurt; Ped.prototype.hurt = function (a, fx, fz, k) { if (!Number.isFinite(fx) || !Number.isFinite(fz) || !Number.isFinite(k)) { console.log('BAD HURT', a, fx, fz, k, new Error().stack.split('\n').slice(2, 6).join(' | ')); } const bx = this.pos.x;
  if (!this.__trap) { this.__trap = 1; for (const o of [this.pos, this.vel]) for (const k of ['x', 'z']) { let val = o[k]; Object.defineProperty(o, k, { get: () => val, set: (v) => { if (!Number.isFinite(v)) { console.log('NaN SET', k, new Error().stack.split('\n').slice(2, 7).join(' | ')); process.exit(0); } val = v; } }); } } const r = oh.call(this, a, fx, fz, k); if (!Number.isFinite(this.pos.x) || !Number.isFinite(this.vel.x)) console.log('HURT made NaN', 'before', bx, 'args', a, fx, fz, k, 'vel', this.vel.x, this.vel.z); return r; };
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start(); const ls = game.police.lastSeen; const oset = ls.set.bind(ls); ls.set = (x, y, z) => { if (!Number.isFinite(x)) console.log('BAD lastSeen', x, z, new Error().stack.split('\n').slice(2, 5).join(' | ')); return oset(x, y, z); };
const p = game.player;
const F = (n = 1, keys = []) => { for (let i = 0; i < n; i++) { game.input.keys = new Set(keys); game.frame(1 / 30); } };
F(60);
const car = game.vehicles.filter((v) => !v.water && !v.destroyed).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
p.ped.pos.set(car.doorPoint().x, 0.15, car.doorPoint().z); p.getIn(car); F(5);
game.crimeAt(p.x, p.z, 4, 'test', 40, true);
let steer = 0;
for (let i = 0; i < 6000; i++) {
  if (i % 90 === 0) steer = [-1, 0, 0, 1][Math.floor(Math.random() * 4)];
  const keys = ['KeyW']; if (steer < 0) keys.push('KeyA'); if (steer > 0) keys.push('KeyD');
  if (!p.vehicle && i % 200 === 0) { const c2 = game.vehicles.filter((v) => !v.water && !v.destroyed && v.role !== 'police').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (c2) { p.ped.pos.set(c2.doorPoint().x, 0.15, c2.doorPoint().z); p.getIn(c2); } }
  try { F(1, keys); } catch (e) { console.log('THROW at', i, e.message); }
  const bad = [];
  if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) bad.push('player ' + (p.vehicle ? 'in ' + p.vehicle.spec.name + ' ' + JSON.stringify({ x: p.vehicle.phys.x, vx: p.vehicle.phys.vx, r: p.vehicle.phys.r, h: p.vehicle.phys.h }) : 'ped ' + JSON.stringify(p.ped.pos)));
  for (const v of game.vehicles) if (!Number.isFinite(v.x) || !Number.isFinite(v.z) || !Number.isFinite(v.phys.vx)) bad.push(`veh ${v.spec.name} role ${v.role} driver ${v.driver} ${JSON.stringify({ x: v.phys.x, z: v.phys.z, vx: v.phys.vx, r: v.phys.r, h: v.phys.h })}`);
  for (const q of [...game.pedsMgr.list, p.ped]) { if (!Number.isFinite(q.x)) bad.push('ped ' + q.state + ' ' + q.role + ' isPlayer=' + (q === p.ped) + ' prev=' + JSON.stringify(q.__prev) + ' now=' + JSON.stringify({ pos: q.pos, vel: q.vel, vy: q.vy, onGround: q.onGround, fallT: q.fallT, hp: q.hp, vehicle: !!q.vehicle })); else q.__prev = { pos: { ...q.pos }, vel: { ...q.vel }, vy: q.vy, onGround: q.onGround, state: q.state, hp: q.hp, inVeh: !!p.vehicle, pv: p.vehicle ? { vx: p.vehicle.phys.vx, vz: p.vehicle.phys.vz, x: p.vehicle.x } : null }; }
  if (!Number.isFinite(game.police.lastSeen.x)) bad.push('lastSeen');
  if (bad.length) { console.log('NaN at frame', i, bad.slice(0, 5)); break; }
  if (i % 1500 === 0) console.log('frame', i, 'heat', game.police.heat, 'units', game.police.units.length);
}
console.log('end');
