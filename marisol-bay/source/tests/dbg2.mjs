import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install();
const { Game } = await import('/home/user/marisol/src/game/game.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start(); game.env.hours = 21;
for (let i = 0; i < 30; i++) game.frame(1 / 30);
const p = game.player;
for (const d of game.interiors.doors) {
  p.ped.pos.set(d.x, 0.15, d.z); p.ped.vel.set(0,0,0);
  for (let i = 0; i < 3; i++) game.frame(1 / 60);
  const dist = Math.hypot(p.ped.x - d.x, p.ped.z - d.z);
  const blk = [...game.world.query(d.x - 1, d.x + 1, d.z - 1, d.z + 1)].map((o) => o.box ? `box[${o.minX.toFixed(1)}..${o.maxX.toFixed(1)}, ${o.minZ.toFixed(1)}..${o.maxZ.toFixed(1)} h${o.h}]` : 'circle');
  game.input.edges.add('KeyE'); game.frame(1 / 60);
  console.log(d.id, 'door', d.x.toFixed(1), d.z.toFixed(1), 'h', d.h.toFixed(2), 'ped now', p.ped.x.toFixed(1), p.ped.z.toFixed(1), 'dist', dist.toFixed(2), 'y', p.ped.pos.y.toFixed(2), '| inside', game.interiors.current ? 'room' : game.interiors.onRoof ? 'roof' : 'no', blk.join(' '));
  if (game.interiors.current) game.interiors.exit(); if (game.interiors.onRoof) game.interiors.leaveRoof();
  for (let i = 0; i < 5; i++) game.frame(1 / 60);
}
