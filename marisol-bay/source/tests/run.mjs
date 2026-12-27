import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href);
install();
const errs = [];
const origErr = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ')); origErr('[console.error]', ...a); };
const t0 = performance.now();
const { Game } = await import('/home/user/marisol/src/game/game.js');
const canvas = document.createElement('canvas'); const ui = document.createElement('div');
const prog = [];
const game = new Game(canvas, ui, { touch: process.argv.includes('touch'), onProgress: (s) => prog.push(s) });
console.log('constructed in', Math.round(performance.now() - t0), 'ms; progress:', prog.join(' > '));
let sceneCount = 0; game.scene.traverse(() => sceneCount++);
console.log('scene objects', sceneCount, 'vehicles', game.vehicles?.length, 'peds', game.pedsMgr?.list?.length);
const step = (n, dt = 1 / 60, keys = [], edges = []) => {
  for (let i = 0; i < n; i++) {
    game.input.keys = new Set(keys); for (const e of edges) if (i === 0) game.input.edges.add(e);
    game.frame(dt);
  }
};
// attract
for (let i = 0; i < 120; i++) game.frame(1 / 60, true);
console.log('attract ok; renders', globalThis.__renderer.renders);
game.start();
const p = game.player;
const pos = () => `(${p.x.toFixed(1)}, ${p.z.toFixed(1)}) veh=${p.vehicle ? p.vehicle.spec?.name || 'yes' : 'none'} hp=${p.ped.hp?.toFixed?.(0)} heat=${game.police.heat?.toFixed?.(2)} money=${game.money}`;
console.log('start', pos());
step(180, 1 / 60, ['KeyW']); console.log('walked 3s', pos());
step(120, 1 / 60, ['KeyW', 'ShiftLeft']); console.log('ran 2s', pos());
// punch someone
step(30, 1 / 60, [], ['Mouse0']); console.log('punched', pos());
// find nearest car and teleport next to it, then press E
const cars = game.vehicles.filter((v) => !v.water && !v.destroyed && v.spec);
cars.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
const car = cars[0];
console.log('nearest car', car.spec.name, 'dist', Math.hypot(car.x - p.x, car.z - p.z).toFixed(1), 'driver', car.driver);
const dp = car.doorPoint(); p.ped.pos.x = dp.x; p.ped.pos.z = dp.z;
step(1, 1 / 60, [], ['KeyE']); step(240);
console.log('after E + 4s', pos());
step(300, 1 / 60, ['KeyW']); console.log('drove 5s', pos(), 'speed', p.vehicle ? Math.hypot(p.vehicle.phys.vx, p.vehicle.phys.vz).toFixed(1) : '-');
step(120, 1 / 60, ['KeyW', 'KeyD']); console.log('turned', pos());
step(120, 1 / 60, ['KeyS']); console.log('braked', pos());
step(1, 1 / 60, [], ['KeyE']); step(90); console.log('exited', pos());
// phone
step(1, 1 / 60, [], ['Tab']); step(10); console.log('phone open', game.phone?.open ?? game.phone?.on);
step(1, 1 / 60, [], ['Tab']); step(10);
// long run of the world: 3 minutes at 30fps with nothing pressed, time passes
const tl = performance.now();
for (let i = 0; i < 5400; i++) game.frame(1 / 30);
console.log('3 min sim in', Math.round(performance.now() - tl), 'ms; hours', game.env.hours.toFixed(2), pos(), 'vehicles', game.vehicles.length, 'peds', game.pedsMgr.list.length);
// wanted level: commit a crime
game.crimeAt(p.x, p.z, 3, 'test', 40, true);
for (let i = 0; i < 1800; i++) game.frame(1 / 30);
console.log('after crime 60s', pos(), 'units', game.police.units?.length, 'officers', game.police.officers?.length);
// night
game.env.hours = 22; for (let i = 0; i < 300; i++) game.frame(1 / 30);
console.log('night ok', game.env.night.toFixed(2));
// interiors: go to every door and enter
for (const d of game.interiors.doors || []) {
  if (p.vehicle) { step(1, 1 / 60, [], ['KeyE']); step(60); }
  p.ped.pos.x = d.x; p.ped.pos.z = d.z; step(2);
  step(1, 1 / 60, [], ['KeyE']); step(60);
  const inside = game.interiors.current ? (game.interiors.current.id || 'room') : (game.interiors.onRoof ? 'roof' : 'none');
  step(1, 1 / 60, [], ['KeyE']); step(60);
  console.log('door', d.id, d.label, '-> inside:', inside, 'then', game.interiors.current ? 'still in' : 'out');
  if (game.interiors.current) { game.interiors.exit?.(); step(30); }
  if (game.interiors.onRoof) { game.interiors.leaveRoof?.(); step(30); }
}
// missions: try starting each story job
console.log('missions api', Object.getOwnPropertyNames(Object.getPrototypeOf(game.missions)).join(','));
console.log('done. errors:', errs.length, 'renders', globalThis.__renderer.renders);
console.log('saved', Object.keys(globalThis.__store));
