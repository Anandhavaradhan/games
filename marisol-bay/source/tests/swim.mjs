import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install, fakeTimers } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install(); fakeTimers();
const { Game } = await import('/home/user/marisol/src/game/game.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start();
const p = game.player;
const F = (n = 1, keys = []) => { for (let i = 0; i < n; i++) { game.input.keys = new Set(keys); game.camRig.yaw = -Math.PI / 2; if (game.camRig.targetYaw !== undefined) game.camRig.targetYaw = -Math.PI / 2; game.frame(1 / 30); __tick(1 / 30); } };
for (const z of [0, 380, -300, 200]) {
  p.ped.pos.set(540, -2.1, z); p.ped.vel.set(0, 0, 0); p.ped.onGround = true; p.ped.state = 'walk';
  const tr = [];
  for (let s = 0; s < 30; s++) { F(30, ['KeyW']); tr.push(p.ped.x.toFixed(0)); }
  const near = [...game.world.query(p.ped.x - 2, p.ped.x + 2, p.ped.z - 2, p.ped.z + 2)].map((o) => o.box ? `box x${o.minX.toFixed(0)}..${o.maxX.toFixed(0)} h${o.h}` : 'circ').join(';');
  console.log('z', z, 'x track', tr.join(' '), 'final y', p.ped.pos.y.toFixed(2), 'water', p.ped.inWater, 'camYaw', game.camRig.yaw?.toFixed?.(2), near);
}
