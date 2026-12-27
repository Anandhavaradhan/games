import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install();
const errs = []; console.error = (...a) => errs.push(a.join(' '));
const { Game } = await import('/home/user/marisol/src/game/game.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start();
const p = game.player, M = game.missions;
const F = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) { try { game.frame(dt); } catch (e) { errs.push(String(e.stack || e)); return; } } };
const place = (x, z) => { p.ped.pos.set(x, 0.15, z); p.ped.vel.set(0, 0, 0); };
F(30);
M.done = 3; place(-306, 12); M.begin(3);
while (game.cine.active) { game.cine.skip(); F(2); }
place(-430, -360); F(30);
console.log('quiet step', M.active.step, 'guards', M.active.data.guards.length);
// stand in front of guard 1
const g1 = M.active.data.guards[1];
for (let k = 0; k < 200 && !M.active.data.loud; k++) { place(g1.x + Math.sin(g1.h) * 6, g1.z + Math.cos(g1.h) * 6); F(3); }
console.log('spotted', M.active.data.loud, 'guards hostile', M.active.data.guards.filter((q) => q.ai.kind === 'hostile').length, 'hp', p.ped.hp.toFixed(0));
M.fail('test'); F(30);
// finale fight with partners, no cheats for 25 s
p.hasPistol = true; p.ammo = 200; p.ped.hp = 100;
M.done = 7; place(836, -410); M.begin(7);
while (game.cine.active) { game.cine.skip(); F(2); }
for (let k = 0; k < 25; k++) { p.ped.hp = 100; F(30); }
const m = M.active;
console.log('keelkey step', m && m.step, 'crew left', m && m.data.crew.filter((c) => !c.dead).length, 'teo hp', m && m.data.teo.hp, 'gigi hp', m && m.data.gigi.hp);
console.log('errors', errs.slice(0, 4));
