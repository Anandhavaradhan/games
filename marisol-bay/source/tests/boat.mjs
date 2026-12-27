import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install, fakeTimers } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install(); fakeTimers();
const { Game } = await import('/home/user/marisol/src/game/game.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start(); const p = game.player;
const F = (n = 1, keys = []) => { for (let i = 0; i < n; i++) { game.input.keys = new Set(keys); game.frame(1 / 30); __tick(1 / 30); } };
p.ped.pos.set(495, 0.15, 20); F(300);
const ws = game.vehicles.filter(v => v.water && !v.destroyed);
console.log('water vehicles', ws.length, ws.map(v => v.spec.name + '@' + v.x.toFixed(0) + ',' + v.z.toFixed(0)).join(' '));
const b = ws.sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0];
if (b) { p.getIn(b); F(5); console.log('in', p.vehicle && p.vehicle.spec.name); F(150, ['KeyW']); console.log('after 5s', b.x.toFixed(0), b.z.toFixed(0), 'speed', b.speed.toFixed(1), 'water', game.world.isWater(b.x, b.z));
  b.phys.h = -Math.PI / 2; F(300, ['KeyW']); console.log('drove west into shore', b.x.toFixed(0), b.z.toFixed(0), 'water', game.world.isWater(b.x, b.z), 'speed', b.speed.toFixed(1)); }
