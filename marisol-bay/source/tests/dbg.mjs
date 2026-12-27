import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install();
const { Game } = await import('/home/user/marisol/src/game/game.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start();
for (let i = 0; i < 300; i++) game.frame(1 / 30);
const pol = game.police; const orig = pol.spawnUnit.bind(pol); let calls = 0;
pol.spawnUnit = () => { calls++; const n = pol.units.length; orig(); if (pol.units.length === n && calls < 4) console.log('spawn failed'); };
game.crimeAt(game.player.x, game.player.z, 3, 'test', 40, true);
console.log('heat', pol.heat, 'heatF', pol.heatF);
for (let i = 0; i < 600; i++) { game.frame(1 / 30); if (i % 60 === 0) console.log(i / 30, 's heat', pol.heat, 'units', pol.units.length, 'officers', pol.officers.length, 'calls', calls, 'seen', pol.seen, 'heli', !!pol.heli); }
