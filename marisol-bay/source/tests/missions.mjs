import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href); install();
const errs = []; console.error = (...a) => errs.push(a.join(' '));
const { Game } = await import('/home/user/marisol/src/game/game.js');
const { STORY } = await import('/home/user/marisol/src/game/missions.js');
const game = new Game(document.createElement('canvas'), document.createElement('div'), { touch: false });
game.start();
const p = game.player, M = game.missions; const _mf = game.hud.missionFailed.bind(game.hud); game.hud.missionFailed = (t, why) => { console.log('    FAILED:', t, why); _mf(t, why); };
const F = (n = 1, dt = 1 / 30) => { for (let i = 0; i < n; i++) game.frame(dt); };
F(60);
const place = (x, z) => {
  if (p.vehicle) { const ph = p.vehicle.phys; ph.x = x; ph.z = z; ph.vx = 0; ph.vz = 0; if (ph.w !== undefined) ph.w = 0; }
  else { p.ped.pos.set(x, game.groundAt ? game.groundAt(x, z) : 0.15, z); p.ped.vel.set(0, 0, 0); }
};
const nearestCar = (x, z, water = false) => game.vehicles.filter((v) => !!v.water === water && !v.destroyed && v.role !== 'police').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
const needsCar = new Set(['express', 'courier', 'window', 'homecoming']);
const runJob = (label, startFn, limit = 240) => {
  startFn();
  const m0 = M.active; if (!m0) { console.log(label, 'did not start'); return; }
  let lastStep = -1, t = 0;
  while (M.active && t < limit) {
    const m = M.active, id = m.def.id;
    if (m.step !== lastStep) { console.log(`  ${label} step ${m.step} @${t.toFixed(0)}s obj="${game.hud.objText || ''}" marker=${m.marker ? m.marker.kind + ' ' + m.marker.x.toFixed(0) + ',' + m.marker.z.toFixed(0) : 'none'}`); lastStep = m.step; }
    if (game.police.heat > 0) game.police.clear();
    const mk = m.marker, d = m.data;
    const onFoot = () => { if (p.vehicle) { p.exit(false); F(30); } };
    if (game.cine.active) { game.cine.skip(); F(2); }
    else if (id === 'homecoming' && m.step === 2 && d.teo && !d.teo.riding && p.vehicle) M.ride(d.teo, p.vehicle);
    else if (id === 'homecoming' && m.step === 3) { for (const q of d.targets) q.hurt(999, q.x + 1, q.z, 1); }
    else if (id === 'window' && m.step === 0) { onFoot(); place(d.keybox.x, d.keybox.z); F(2); if (m.onUse) m.onUse(); }
    else if (id === 'quiet' && m.step === 1) { onFoot(); place(-522, -398); F(2); for (let k = 0; k < 5 && M.active && M.active.step === 1; k++) { if (m.onUse) m.onUse(); F(2); } }
    else if (id === 'quiet' && m.step === 2) { place(-300, -360); }
    else if (id === 'giltedge' && m.step === 0) { if (d.brute) d.brute.damage(999); }
    else if (id === 'giltedge' && m.step === 1) { onFoot(); place(d.bag.x, d.bag.z); }
    else if (id === 'lowtide' && m.step === 0) { onFoot(); place(-189, 236); }
    else if (id === 'lowtide' && m.step === 1) { if (!d.teo.riding) d.teo.pos.set(846, 0.2, -417); place(845, -420); }
    else if (id === 'badpaper' && m.step === 0) { place(d.pike.x + 8, d.pike.z); }
    else if (id === 'badpaper' && m.step === 1) { onFoot(); place(d.pike.x + 1, d.pike.z); }
    else if (id === 'keelkey' && m.step === 0) { for (const c of d.crew) if (!c.dead) c.hurt(999, c.x + 1, c.z, 1); }
    else if (id === 'keelkey' && m.step === 1) { d.dez.hurt(300, d.dez.x + 1, d.dez.z, 0); }
    else if (id === 'keelkey' && m.step === 4) { d.dezBoat.damage(999); }
    else if (mk && mk.kind === 'car') {
      const target = game.vehicles.filter((v) => Math.hypot(v.x - mk.x, v.z - mk.z) < 6).sort((a, b) => Math.hypot(a.x - mk.x, a.z - mk.z) - Math.hypot(b.x - mk.x, b.z - mk.z))[0];
      if (target && p.vehicle !== target) { if (p.vehicle) { p.exit(false); F(30); } place(target.doorPoint().x, target.doorPoint().z); p.getIn(target); }
    } else if (mk) {
      if (needsCar.has(id) && p.vehicle && p.vehicle.water) { p.exit(false); F(30); place(400, 0); } if (needsCar.has(id) && !p.vehicle) { const c = nearestCar(p.x, p.z); place(c.doorPoint().x, c.doorPoint().z); p.getIn(c); }
      place(mk.x, mk.z);
    } else if (!mk && needsCar.has(id) && !p.vehicle) { const c = nearestCar(p.x, p.z); place(c.doorPoint().x, c.doorPoint().z); p.getIn(c); }
    F(15); t += 0.5;
  }
  console.log(label, M.active ? `STUCK at step ${M.active.step}` : 'finished', 'medal', M.medals[label], 'money', game.money, 'done', M.done, 'hp', p.ped.hp.toFixed(0), 'errors', errs.length);
  if (M.active) M.fail('test');
  F(60);
};
for (let i = 0; i < STORY.length; i++) runJob(STORY[i].id, () => { M.cooldown = 0; M.begin(M.done); });
runJob('courier', () => M.beginCourier());
console.log('errors', errs.slice(0, 5));
