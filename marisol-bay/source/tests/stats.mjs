import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href);
install();
const q = process.argv[2] || 'ultra';
localStorage.setItem('marisol-settings-v2', JSON.stringify({ quality: q }));
const { Game } = await import('/home/user/marisol/src/game/game.js');
const t0 = performance.now();
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: process.argv.includes('touch') });
console.log('quality', game.q?.name || q, 'built in', Math.round(performance.now() - t0), 'ms');
let meshes = 0, verts = 0, inst = 0, instVerts = 0;
const big = [];
game.cityGroup.traverse((o) => {
  if (!o.isMesh && !o.isPoints) return;
  const n = o.geometry.attributes.position.count;
  if (o.isInstancedMesh) { inst++; instVerts += n * o.count; big.push([n * o.count, 'inst x' + o.count, n]); }
  else { meshes++; verts += n; big.push([n, 'mesh', o.material.type]); }
});
big.sort((a, b) => b[0] - a[0]);
console.log('city draw objects', meshes + inst, 'verts merged', verts, 'instanced', instVerts);
console.log(big.slice(0, 12).map((b) => b.join(' ')).join('\n'));
console.log('clutter', game.city.clutter.length, Object.entries(game.city.clutter.reduce((a, c) => (a[c.type] = (a[c.type] || 0) + 1, a), {})).map((e) => e.join(':')).join(' '));
process.exit(0);
