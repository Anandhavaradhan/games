import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href);
install();
const errs = [];
const origErr = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ')); origErr('[console.error]', ...a); };
const THREE = await import('three');
const { GLTFLoader } = await import('/home/user/marisol/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
const H = await import('/home/user/marisol/src/entities/humanModel.js');
const loader = new GLTFLoader();
const parse = (f) => new Promise((res, rej) => { const b = fs.readFileSync(f); loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', res, rej); });
const g = {};
for (const k of ['m_casual', 'm_work', 'f_sport']) g[k] = await parse(`/home/user/smoke/models/${k}.glb`);
const P = '/home/user/marisol/public/models/people/';
H.installHumans(g, JSON.parse(fs.readFileSync(P + 'walk.json')), JSON.parse(fs.readFileSync(P + 'manifest.json')));
console.log('templates', Object.keys(H.HUMANS.templates).map((k) => k + ' h=' + H.HUMANS.templates[k].height.toFixed(2) + ' pelvis=' + H.HUMANS.templates[k].pelvisH.toFixed(3)).join(', '), 'walk speed', H.HUMANS.walk.speed.toFixed(2), 'offset', H.HUMANS.walk.offset.toFixed(2));
const { randomLook } = await import('/home/user/marisol/src/entities/personModel.js');
// geometry checks on one model per template
const wp = (h, n) => h.bones[n].getWorldPosition(new THREE.Vector3());
for (const key of ['m_casual', 'm_work', 'f_sport']) {
  const look = randomLook(); look.female = key === 'f_sport'; look.build = key === 'm_work' ? 1.12 : 1.0; look.height = 1;
  const h = H.takeHuman(look);
  const sc = new THREE.Scene(); sc.add(h.group);
  for (const st of ['idle', 'walk', 'run', 'sit', 'lie', 'punch', 'wave', 'phone', 'aim', 'swim', 'dance', 'handsup', 'drive']) {
    const sp = st === 'walk' ? 1.4 : st === 'run' ? 5 : 0;
    let minFoot = 9, maxFoot = -9, footZ = [], bad = 0;
    for (let i = 0; i < 90; i++) {
      h.animate(st, sp, 1 / 60, (i % 30) / 30);
      h.group.updateMatrixWorld(true);
      const fl = wp(h, 'foot_l'), fr = wp(h, 'foot_r');
      minFoot = Math.min(minFoot, fl.y, fr.y); maxFoot = Math.max(maxFoot, fl.y, fr.y); footZ.push(fl.z - fr.z);
      for (const n in h.bones) { const b = h.bones[n]; if (![b.quaternion.x, b.quaternion.w, b.position.x, b.position.y].every(Number.isFinite)) bad++; }
    }
    const head = wp(h, 'Head'), hl = wp(h, 'hand_l'), hr = wp(h, 'hand_r'), pel = wp(h, 'pelvis'), sl = wp(h, 'upperarm_l');
    const zr = Math.max(...footZ) - Math.min(...footZ);
    console.log(key.padEnd(8), st.padEnd(7), `head ${head.y.toFixed(2)} pelvis ${pel.y.toFixed(2)} feet ${minFoot.toFixed(2)}..${maxFoot.toFixed(2)} strideZ ${zr.toFixed(2)} handL (${hl.x.toFixed(2)},${hl.y.toFixed(2)},${hl.z.toFixed(2)}) handR (${hr.x.toFixed(2)},${hr.y.toFixed(2)},${hr.z.toFixed(2)}) shL y ${sl.y.toFixed(2)}${bad ? ' NaN ' + bad : ''}`);
  }
  H.giveBack(h);
}
// timing
const look = randomLook(); const h = H.takeHuman(look);
let t = performance.now(); for (let i = 0; i < 2000; i++) h.animate(i % 400 < 200 ? 'walk' : 'run', 3, 1 / 60); console.log('animate cost', ((performance.now() - t) / 2000 * 1000).toFixed(1), 'us');
// in the game
const { Game } = await import('/home/user/marisol/src/game/game.js');
const canvas = document.createElement('canvas'); const ui = document.createElement('div');
const game = new Game(canvas, ui, { touch: process.argv.includes('touch') });
await Promise.resolve(); await Promise.resolve(); await new Promise((r) => setImmediate(r));
for (let i = 0; i < 30; i++) game.frame(1 / 60, true);
game.start();
const step = (n, dt = 1 / 60, keys = [], edges = []) => { for (let i = 0; i < n; i++) { game.input.keys = new Set(keys); for (const e of edges) if (i === 0) game.input.edges.add(e); game.frame(dt); } };
step(60);
const count = () => game.peds.filter((p) => p.human).length;
console.log('quality', game.quality.name, 'humansReady', game.humansReady, 'detailed people', count(), 'player detailed', !!game.player.ped.human);
step(180, 1 / 60, ['KeyW']); step(120, 1 / 60, ['KeyW', 'ShiftLeft']);
console.log('after walk+run detailed', count(), 'player anim', game.player.ped.anim, 'pos', game.player.x.toFixed(1), game.player.z.toFixed(1));
t = performance.now(); for (let i = 0; i < 1800; i++) game.frame(1 / 30); console.log('60s sim', Math.round(performance.now() - t), 'ms; detailed', count(), 'peds', game.peds.length);
game.crimeAt(game.player.x, game.player.z, 3, 'test', 40, true);
for (const p of game.peds.slice(0, 15)) if (p !== game.player.ped) p.hurt(30, game.player.x, game.player.z, 7);
t = performance.now(); for (let i = 0; i < 1800; i++) game.frame(1 / 30); console.log('wanted 60s', Math.round(performance.now() - t), 'ms; detailed', count(), 'states', [...new Set(game.peds.filter((p) => p.human).map((p) => p.anim))].join(','));
game.env.hours = 22; for (let i = 0; i < 300; i++) game.frame(1 / 30);
for (const d of (game.interiors.doors || []).slice(0, 3)) { game.player.ped.pos.x = d.x; game.player.ped.pos.z = d.z; step(1, 1 / 60, [], ['KeyE']); step(120); console.log('door', d.name || d.id, 'inside', game.inInterior ? 'yes' : 'no', 'detailed', count()); step(1, 1 / 60, [], ['KeyE']); step(120); }
// NaN scan
let nan = 0; for (const p of game.peds) if (p.human) for (const n in p.human.bones) { const b = p.human.bones[n]; if (!Number.isFinite(b.quaternion.w + b.position.y)) nan++; }
console.log('NaN bones', nan, 'errors', errs.length);
process.exit(0);
