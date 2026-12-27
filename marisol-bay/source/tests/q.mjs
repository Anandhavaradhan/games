import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install, fakeTimers } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install(); fakeTimers();
const { Game } = await import('/home/user/marisol/src/game/game.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
const W = game.world;
console.log(Object.keys(W).slice(0,40).join(' '));
for (const [x,z] of [[365,286],[376,286],[-52,-37],[-48,0],[10,-14],[401,195]]) {
  const s = [...(W.static||W).query(x-6,x+6,z-6,z+6)].filter(o=>o.box).map(o=>`[${o.minX.toFixed(1)}..${o.maxX.toFixed(1)} x ${o.minZ.toFixed(1)}..${o.maxZ.toFixed(1)} h${o.h.toFixed(1)}${o.rail?' rail':''}]`);
  console.log(x,z,s.join(' '));
}
