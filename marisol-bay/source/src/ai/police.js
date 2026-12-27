// Bay PD and heat. Patrol cars drive in traffic and pull you over for speeding or crashing.
// Crimes raise heat. At one chevron officers try to arrest you and only draw on you if you're
// armed; at two they draw and take cover; from three they shoot, a helicopter joins and
// roadblocks with spike strips go up ahead of you; at four a tactical team rolls. Dispatch
// talks over the radio the whole time, and when they lose you they search an area.
import * as THREE from 'three';
import { Vehicle } from '../entities/vehicle.js';
import { Ped } from '../entities/ped.js';
import { driveRoad, attachToRoad, seatDriver, unseatDriver, lanePoint } from './traffic.js';
import { findPath, nearestNode, nearestRoad, streetAt, districtAt, DISTRICT_NAMES, ROAD_HW } from '../world/map.js';
import { clamp, wrapAngle } from '../util.js';

const SWAT_LOOK = (rng) => ({ skin: [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x5a3a22][Math.floor(rng() * 5)], hair: 0x111111, shirt: 0x15171a, pants: 0x202326, shoes: 0x0a0a0a, female: rng() < 0.15, hairStyle: 'buzz', build: 1.22, height: 1.03, shorts: false, sleeveless: false, cap: 0x1b1e22 });
const COP_LOOK = (rng) => ({ skin: [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x5a3a22][Math.floor(rng() * 5)], hair: 0x1a1410, shirt: 0x1d2b44, pants: 0x161b26, shoes: 0x0c0c0c, female: rng() < 0.3, hairStyle: 'short', build: 1.05, height: 1.0, shorts: false, sleeveless: false, cap: 0x141a28 });

/** steer a car straight at a target with simple prediction; used by police and hostiles */
export function pursue(v, tx, tz, tvx, tvz, dt, opts = {}) {
  const p = v.phys;
  const d = Math.hypot(tx - p.x, tz - p.z);
  const lead = clamp(d / 25, 0, 1.2);
  const px = tx + tvx * lead, pz = tz + tvz * lead;
  const rx = px - p.x, rz = pz - p.z;
  const lat = rx * Math.cos(p.h) - rz * Math.sin(p.h);
  const fwd = rx * Math.sin(p.h) + rz * Math.cos(p.h);
  const ang = Math.atan2(lat, fwd);
  let steer = clamp(ang * 1.6, -p.spec.steer, p.spec.steer);
  const tsp = Math.hypot(tvx, tvz);
  let want = opts.ram ? Math.max(tsp + 6, 14) : Math.max(tsp + 3, Math.min(d * 0.6, 30));
  if (Math.abs(ang) > 1.2) want = Math.min(want, 9);
  if (!opts.ram && d < 9) want = Math.min(want, tsp * 0.8);
  const err = want - p.forwardSpeed;
  let thr = err > 0 ? clamp(err * 0.3, 0, 1) : 0, brk = err < 0 ? clamp(-err * 0.25, 0, 1) : 0;
  // target behind us at close range: reverse and swing round
  if (fwd < -2 && d < 14 && p.speed < 6) { steer = -steer; thr = 0; brk = 0.8; p.setInput(steer, thr, brk, 0, true, false); return d; }
  p.setInput(steer, thr, brk, Math.abs(ang) > 1.3 && p.speed > 12 ? 0.6 : 0, true, true);
  return d;
}

const COLOR_NAMES = [[0xf4f4f2, 'white'], [0x111316, 'black'], [0x9aa1a8, 'silver'], [0x5c6168, 'grey'], [0x1d3f6e, 'blue'], [0x8c1c1c, 'red'], [0xc7c2b6, 'beige'], [0x2f4f3f, 'green'], [0x0e5a7a, 'teal'], [0xd6a531, 'gold'], [0x6e2a4f, 'maroon'], [0xb8b0a2, 'tan'], [0xe8633a, 'orange'], [0x3a3f8f, 'navy'], [0xfafafa, 'white'], [0x272a30, 'charcoal'], [0x2f6f8f, 'blue'], [0xb3121c, 'red'], [0xc9a227, 'gold'], [0x1b1b1b, 'black'], [0x1fa39a, 'teal'], [0xe9e4d8, 'white'], [0x2a9d8f, 'teal']];
export function colorName(hex) {
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  let best = 'dark', bd = 1e9;
  for (const [c, n] of COLOR_NAMES) { const d = (r - ((c >> 16) & 255)) ** 2 + (g - ((c >> 8) & 255)) ** 2 + (b - (c & 255)) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
const CRIME_TEXT = { shots: 'shots fired', robbery: 'an armed robbery', carjack: 'a carjacking', theft: 'a vehicle break-in', assault: 'an assault', hit: 'a hit-and-run', ram: 'an officer rammed', heist: 'a robbery in progress', traffic: 'a suspect fleeing a traffic stop' };
const SHOUTS = {
  arrest: ['Police! Stop right there!', 'Bay PD! Stop!', 'Hands where I can see them!', 'Get on the ground, now!', "Don't make this worse. Stop!"],
  armed: ['Drop the weapon!', 'Gun! Drop it, now!', 'Put the gun down!', 'Drop it or I will shoot!'],
  fire: ['Shots fired! Return fire!', 'Taking fire!', 'Get down!', 'Suspect is shooting!'],
  cuff: ["Don't move. You're under arrest.", 'Turn around, hands behind your back.', 'Stay still. Keep your hands up.'],
  car: ['Out of the car!', 'Step out of the vehicle!', 'Engine off! Hands out the window!'],
  lost: ['Where did they go?', "I've lost them.", 'Check the alley!'],
};
const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
function dirName(vx, vz) {
  if (Math.abs(vx) + Math.abs(vz) < 0.5) return null;
  return Math.abs(vz) > Math.abs(vx) ? (vz < 0 ? 'north' : 'south') : (vx > 0 ? 'east' : 'west');
}

export class Police {
  constructor(game) {
    this.g = game;
    this.heat = 0; // whole chevrons 0..5
    this.heatF = 0; // fractional progress toward the next chevron
    this.units = [];
    this.officers = [];
    this.lastSeen = new THREE.Vector3();
    this.unseenT = 0;
    this.seen = false;
    this.reports = [];
    this.heli = null;
    this.spawnT = 0;
    this.arrestT = 0;
    this.rng = Math.random;
    this.searchR = 0;
    this.stopping = null; // a traffic stop in progress
    this.blocks = []; // roadblocks
    this.blockT = 12;
    this.radioT = 0;
    this.radioCd = 0;
    this.shoutCd = 0;
    this.surrendering = false;
    this.lastType = '';
    this.armedT = 99; // seconds since an officer saw the player holding a gun
    this.shotT = 99; // seconds since the player fired
    this.prevHeat = 0;
    this.prevSeen = false;
    this.recentCrash = -99;
    this.offenceT = 0;
  }

  // ---------- radio and shouting ----------
  radio(text, force = false) {
    if (!force && this.radioCd > 0) return;
    this.radioCd = 3.5;
    const g = this.g;
    g.hud && g.hud.callout('Bay PD dispatch', text, 'radio');
    g.audio && g.audio.radio && g.audio.radio();
  }
  shout(who, kind) {
    if (this.shoutCd > 0) return;
    this.shoutCd = 3.2;
    this.g.hud && this.g.hud.callout(who || 'Officer', pickOf(SHOUTS[kind]), 'shout', 2.4);
  }
  where(x, z) {
    const st = streetAt(x, z), di = DISTRICT_NAMES[districtAt(x, z)];
    return st ? `on ${st}${di ? ', ' + di : ''}` : di ? `in ${di}` : 'out of the city grid';
  }
  suspect() {
    const pl = this.g.player, v = pl.vehicle;
    if (v) return `Suspect is in a ${colorName(v.color)} ${v.spec.name}`;
    return 'Suspect is on foot, a woman in a white top';
  }

  get canSurrender() {
    const g = this.g, pl = g.player;
    if (this.heat <= 0 || this.surrendering || pl.vehicle || pl.dead || g.inInterior || g.cutscene) return false;
    for (const o of this.officers) if (!o.dead && o.state !== 'fall' && Math.hypot(o.x - pl.x, o.z - pl.z) < 30) return true;
    for (const u of this.units) if (!u.destroyed && Math.hypot(u.x - pl.x, u.z - pl.z) < 35) return true;
    return false;
  }
  requestSurrender() {
    if (!this.canSurrender) return;
    const pl = this.g.player;
    this.surrendering = true;
    this.surrT = 0;
    pl.weapon = 'fists'; pl.aiming = false; pl.dancing = false;
    pl.ped.state = 'handsup';
    this.shout('Officer', 'cuff');
    this.radio('Suspect is giving up. Units, move in and make the arrest.', true);
  }
  cancelSurrender() {
    if (!this.surrendering) return;
    this.surrendering = false;
    this.shoutCd = 0;
    this.shout('Officer', 'arrest');
    this.crime(1, this.g.player.x, this.g.player.z, true);
    this.radio('Suspect is running again!', true);
  }
  onPlayerShot(hit) {
    this.shotT = 0;
    if (hit && hit.ped && hit.ped.role === 'cop' && this.heat > 0) { this.shoutCd = 0; this.shout('Officer', 'fire'); }
  }
  /** a crash or a ped hit, so patrol cars that see it can pull you over */
  noteCrash() { this.recentCrash = this.g.time; }

  get coolTime() { return 10 + this.heat * 6; }

  /** a crime the police witnessed or that was reported. severity in chevrons */
  crime(severity, x, z, witnessed = true) {
    const before = this.heat;
    if (witnessed) {
      this.heatF = Math.min(5, this.heatF + severity);
      this.heat = Math.max(this.heat, Math.min(5, Math.ceil(this.heatF)));
      this.lastSeen.set(x, 0, z);
      this.unseenT = 0;
      this.seen = true;
      if (this.heat > before) { this.g.hud && this.g.hud.flashHeat(); this.onHeatUp(before); }
    }
  }

  onHeatUp(before) {
    const g = this.g, pl = g.player;
    if (this.stopping) this.escalateStop();
    if (this.surrendering && this.heat > before + 0) { /* stays surrendered */ }
    const h = this.heat;
    if (before === 0) this.radio(`All units, ${CRIME_TEXT[this.lastType] || 'a disturbance'} ${this.where(pl.x, pl.z)}. ${this.suspect()}.`, true);
    else if (h === 2) this.radio(this.armedT < 8 ? 'Suspect is armed. Use caution, units are cleared to draw.' : 'Suspect is resisting. All nearby units respond.', true);
    else if (h === 3) this.radio('Shots fired. Air unit is on the way. Units are cleared to use force.', true);
    else if (h === 4) this.radio('Tactical team is rolling. Set up roadblocks ahead of the suspect.', true);
    else if (h === 5) this.radio(`Every available unit to ${DISTRICT_NAMES[districtAt(pl.x, pl.z)] || 'the suspect'}. Do not let them get away.`, true);
    // patrol cars cruising nearby answer the call
    for (const v of g.vehicles) {
      if (!v.cruiser || v.destroyed || v.role !== 'traffic' || !v.driverModel) continue;
      if (Math.hypot(v.x - pl.x, v.z - pl.z) > 260) continue;
      this.enlist(v);
    }
  }

  /** turn a car into a pursuing unit */
  enlist(v, crew = 2) {
    if (this.units.includes(v)) return;
    v.role = 'police'; v.siren = true; v.persistent = true;
    v.ai = { ...(v.ai || {}), speedLimit: 32, mode: 'route', routeT: 0, crew: v.ai && v.ai.crew != null ? v.ai.crew : crew };
    this.units.push(v);
  }

  /** a bystander phoned it in: heat starts a few seconds later unless they get stopped */
  report(ped, severity, x, z) {
    this.reports.push({ ped, severity, x, z, t: 4 + Math.random() * 3 });
  }

  clear() {
    const had = this.heat > 0;
    this.heat = 0; this.heatF = 0; this.reports.length = 0;
    this.surrendering = false;
    this.clearBlocks();
    if (had && !this.g.player.dead) this.radio('Suspect lost. All units, resume patrol.', true);
    for (const u of this.units) { u.role = 'traffic'; u.siren = false; u.ai = Object.assign(attachToRoad(this.g.graph, u.x, u.z, u.h), { speedLimit: 13, mood: 'calm' }); }
    this.units.length = 0;
    for (const o of this.officers) { o.ai = { kind: 'stroll', tx: o.x + 20, tz: o.z + 20, speed: 1.3 }; o.role = 'civ'; o.persistent = false; if (!this.g.pedsMgr.list.includes(o)) this.g.pedsMgr.list.push(o); }
    this.officers.length = 0;
    this.removeHeli();
  }

  spawnUnit() {
    const g = this.g, f = g.focus;
    const swat = this.heat >= 4 && !this.units.some((u) => u.swat && !u.destroyed);
    const v = g.traffic.spawnOnRoad(f.x, f.z, 110, 220, swat ? 'cargo' : 'patrol', 'police');
    if (!v) return;
    unseatDriver(v);
    seatDriver(v, swat ? SWAT_LOOK(Math.random) : COP_LOOK(Math.random));
    v.siren = true;
    if (swat) { v.swat = true; v.color = 0x16181c; v.model.bodyMesh.material = v.model.bodyMesh.material.clone(); v.model.bodyMesh.material.color.setHex(0x16181c); v.hp = 260; }
    v.ai = { ...v.ai, speedLimit: 32, mode: 'route', routeT: 0, crew: swat ? 4 : 2 };
    v.persistent = true;
    this.units.push(v);
  }

  update(dt, time) {
    const g = this.g;
    this.radioCd -= dt; this.shoutCd -= dt; this.shotT += dt; this.armedT += dt;
    if (this.stopping) this.updateStop(dt, time);
    else if (this.heat <= 0) this.watchTraffic(dt);
    this.updateBlocks(dt);
    // pending phone reports
    for (let i = this.reports.length - 1; i >= 0; i--) {
      const r = this.reports[i];
      r.t -= dt;
      if (r.ped.dead || r.ped.state === 'fall') { this.reports.splice(i, 1); continue; }
      if (r.t <= 0) { this.reports.splice(i, 1); this.crime(r.severity, r.x, r.z, true); g.hud && g.hud.toast('Someone called Bay PD'); }
    }
    if (this.heat <= 0) { if (this.units.length || this.heli) this.clear(); return; }
    const pl = g.policeTarget();
    const px = pl.x, pz = pl.z;
    // who can see the player
    this.seen = false;
    for (const u of this.units) if (!u.destroyed && this.canSee(u.x, 1.4, u.z, px, pz, 75)) this.seen = true;
    for (const o of this.officers) if (!o.dead && o.state !== 'fall' && this.canSee(o.x, 1.6, o.z, px, pz, 45)) this.seen = true;
    if (this.heli && Math.hypot(this.heli.x - px, this.heli.z - pz) < 90 && !g.inInterior) this.seen = true;
    if (g.inInterior && g.inInterior.hideout) this.seen = false;
    if (this.seen) {
      this.lastSeen.set(px, 0, pz); this.unseenT = 0;
      if (!this.prevSeen && this.prevHeat === this.heat && this.heat > 0) this.radio(`Eyes on the suspect ${this.where(px, pz)}!`);
      if (!pl.vehicle && pl.weapon === 'pistol' && (pl.aiming || this.shotT < 4)) this.armedT = 0;
      this.radioT -= dt;
      if (this.radioT <= 0) {
        this.radioT = 14 + Math.random() * 8;
        const v = pl.vehicle ? pl.vehicle.phys : pl.ped.vel;
        const dn = dirName(v.vx ?? v.x, v.vz ?? v.z);
        this.radio(dn ? `Suspect heading ${dn} ${this.where(px, pz)}.` : `Suspect is ${this.where(px, pz)}. Units, close in.`);
      }
    } else {
      if (this.prevSeen) { this.radio(`We've lost visual. Search the area around ${streetAt(this.lastSeen.x, this.lastSeen.z) || 'the last location'}.`); this.radioT = 6; }
      // they wait outside buildings; leaving the search area cools things down faster
      const out = Math.hypot(px - this.lastSeen.x, pz - this.lastSeen.z) > this.searchR;
      this.unseenT += g.inInterior ? 0 : dt * (out ? 2.2 : 0.8);
      if (this.unseenT > this.coolTime) { this.clear(); g.hud && g.hud.toast('Heat cleared'); g.audio && g.audio.sting('clear'); return; }
    }
    this.prevSeen = this.seen; this.prevHeat = this.heat;
    this.searchR = 60 + this.heat * 35;
    // patrol cars that are already close join in
    if (this.units.length < 8) for (const v of g.vehicles) if (v.cruiser && v.role === 'traffic' && !v.destroyed && v.driverModel && Math.hypot(v.x - px, v.z - pz) < 160) this.enlist(v);
    // roadblocks ahead of a driving suspect from three chevrons
    if (this.heat >= 3 && pl.vehicle && !pl.vehicle.water && (this.seen || this.unseenT < 6)) {
      this.blockT -= dt;
      if (this.blockT <= 0) { this.blockT = this.heat >= 4 ? 24 : 34; this.tryRoadblock(); }
    }
    // keep the right number of units
    const want = [0, 1, 2, 3, 4, 6][this.heat];
    this.units = this.units.filter((u) => {
      if (u.destroyed || Math.hypot(u.x - px, u.z - pz) > 420) { if (!u.destroyed) g.removeVehicle(u); else u.role = 'wreck'; return false; }
      return true;
    });
    this.spawnT -= dt;
    if (this.units.length < want && this.spawnT <= 0) { this.spawnT = 2.5; this.spawnUnit(); }
    if (this.heat >= 3 && !this.heli) this.spawnHeli();
    for (const u of this.units) this.driveUnit(u, dt, time);
    this.officers = this.officers.filter((o) => !(o.dead && o.deadT > 20));
    for (const o of this.officers) this.officerThink(o, dt);
    if (this.heli) this.updateHeli(dt, time);
    // busted: an officer holding on to a slow player
    if (this.surrendering) { pl.ped.state = 'handsup'; pl.ped.vel.set(0, 0, 0); }
    const holding = this.officers.some((o) => !o.dead && o.state !== 'fall' && Math.hypot(o.x - px, o.z - pz) < 1.5);
    const slow = pl.vehicle ? pl.vehicle.speed < 1.2 : pl.ped.speedNow < 2.2 || pl.ped.state === 'fall';
    if (holding && slow && !g.inInterior && (!pl.vehicle || pl.vehicle.speed < 1.2)) {
      this.arrestT += dt;
      if (this.arrestT > 0.6 && this.arrestT - dt <= 0.6) this.shout('Officer', pl.vehicle ? 'car' : 'cuff');
      if (this.arrestT > (pl.vehicle ? 2.6 : this.surrendering ? 1.2 : 1.6)) { this.arrestT = 0; const s = this.surrendering; this.surrendering = false; g.busted(s); }
    } else this.arrestT = Math.max(0, this.arrestT - dt * 2);
  }

  canSee(x, y, z, px, pz, range) {
    const d = Math.hypot(px - x, pz - z);
    if (d > range) return false;
    if (this.g.inInterior) return false;
    return !this.g.world.segmentBlocked(x, z, px, pz, 2);
  }

  driveUnit(u, dt, time) {
    const g = this.g, pl = g.policeTarget();
    const tx = pl.x, tz = pl.z;
    const tv = pl.vehicle ? pl.vehicle.phys : { vx: pl.ped.vel.x, vz: pl.ped.vel.z };
    const d = Math.hypot(tx - u.x, tz - u.z);
    const a = u.ai;
    let target = this.seen ? { x: tx, z: tz } : { x: this.lastSeen.x, z: this.lastSeen.z };
    if (!this.seen) {
      // search: each unit sweeps its own spot inside the search area
      a.searchT = (a.searchT || 0) - dt;
      if (!a.search || a.searchT <= 0 || Math.hypot(u.x - a.search.x, u.z - a.search.z) < 18) {
        const r = this.searchR * Math.sqrt(Math.random()) * 0.8, ang = Math.random() * Math.PI * 2;
        const nr = nearestRoad(g.graph, this.lastSeen.x + Math.cos(ang) * r, this.lastSeen.z + Math.sin(ang) * r);
        a.search = { x: nr.x, z: nr.z }; a.searchT = 14; a.routeT = 0;
      }
      target = a.search;
    }
    const direct = d < 55 && !g.world.segmentBlocked(u.x, u.z, tx, tz, 1.5) && this.seen;
    if (direct) {
      pursue(u, tx, tz, tv.vx, tv.vz, dt, { ram: !!pl.vehicle && this.heat >= 2 });
      // player on foot nearby: stop and send officers out
      if (!pl.vehicle && d < 22 && a.crew > 0 && u.speed < 4) this.dismount(u);
    } else {
      a.routeT -= dt;
      if (a.routeT <= 0) {
        a.routeT = 3;
        const s = nearestNode(g.graph, u.x, u.z), e = nearestNode(g.graph, target.x, target.z);
        Object.assign(a, attachToRoad(g.graph, u.x, u.z, u.h));
        a.route = findPath(g.graph, s.id, e.id);
      }
      driveRoad(u, a, g.graph, dt, time, g.vehicles, { ignoreSignals: true, aggressive: true });
      a.speedLimit = d > 150 ? 34 : 24;
    }
  }

  dismount(u) {
    const g = this.g;
    u.phys.setInput(0, 0, 1, 1, true, true);
    const n = u.ai.crew || 2;
    u.ai.crew = 0;
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? -1 : 1, back = Math.floor(k / 2) * -2.2;
      const sx = Math.cos(u.h) * 1.6 * side + Math.sin(u.h) * back, sz = -Math.sin(u.h) * 1.6 * side + Math.cos(u.h) * back;
      const o = new Ped(g.scene, u.x + sx, u.z + sz, { look: u.swat ? SWAT_LOOK(Math.random) : COP_LOOK(Math.random), role: 'cop', hp: u.swat ? 230 : 140 });
      o.persistent = true;
      o.ai = { kind: 'cop', car: u, shootT: 1 + Math.random(), swat: !!u.swat, acc: u.swat ? 1.35 : 1 };
      g.peds.push(o);
      this.officers.push(o);
    }
    unseatDriver(u);
  }

  officerThink(o, dt) {
    const g = this.g, pl = g.policeTarget();
    if (o.dead) { o.deadT = (o.deadT || 0) + dt; o.move(dt, g.world, 0, 0); return; }
    if (o.state === 'fall') { o.fallT -= dt; o.move(dt, g.world, 0, 0); if (o.fallT <= 0 && o.onGround) o.state = 'run'; return; }
    const a = o.ai;
    const dx = pl.x - o.x, dz = pl.z - o.z, d = Math.hypot(dx, dz) || 1;
    const sees = this.canSee(o.x, 1.6, o.z, pl.x, pl.z, 50);
    // armed when the player holds a gun up, fired lately, or the chase is already serious
    const threat = this.heat >= 3 || this.armedT < 6 || this.shotT < 5 || (pl.vehicle && this.heat >= 2);
    const shootOk = this.heat >= 3 || this.shotT < 4 || (this.heat >= 2 && pl.aiming);
    const run = (tx, tz, sp, st = 'run') => { const ex = tx - o.x, ez = tz - o.z, ed = Math.hypot(ex, ez) || 1; o.state = st; o.move(dt, g.world, ex / ed * sp, ez / ed * sp, 8); o.face(ex, ez, dt, 10); return ed; };
    const aimAt = () => { o.state = 'aim'; o.move(dt, g.world, 0, 0); o.face(dx, dz, dt, 12); };
    const fire = () => {
      a.shootT -= dt;
      if (a.shootT <= 0) { a.shootT = (a.swat ? 0.45 : 0.8) + Math.random() * 0.8; g.combat && g.combat.npcShoot(o, pl, a.acc || 1); }
    };
    // the suspect gave up: walk in with the gun on them and cuff
    if (this.surrendering) {
      if (d > 1.2) run(pl.x, pl.z, d > 8 ? 3.2 : 1.4, d > 8 ? 'run' : 'aim');
      else { o.state = 'idle'; o.move(dt, g.world, 0, 0); o.face(dx, dz, dt, 12); }
      return;
    }
    // roadblock officers hold their post
    if (a.post && (pl.vehicle || d > 35)) {
      const pd = Math.hypot(a.post.x - o.x, a.post.z - o.z);
      if (pd > 1.5) { run(a.post.x, a.post.z, 4.5); return; }
      aimAt();
      if (sees && d < 45 && this.heat >= 3) fire();
      return;
    }
    // player drove off: run back to the car
    if (pl.vehicle && d > 25) {
      const c = a.car;
      if (c && !c.destroyed) {
        const cd = Math.hypot(c.x - o.x, c.z - o.z);
        if (cd < 2.5) { this.remountOfficer(o, c); return; }
        run(c.x, c.z, 5.5);
        return;
      }
    }
    // lost sight: search on foot near the last place they saw the suspect
    if (!this.seen && !sees) {
      if (!a.look || Math.hypot(a.look.x - o.x, a.look.z - o.z) < 2) {
        const r = 6 + Math.random() * 22, an = Math.random() * Math.PI * 2;
        a.look = { x: this.lastSeen.x + Math.cos(an) * r, z: this.lastSeen.z + Math.sin(an) * r };
        if (Math.random() < 0.25) this.shout('Officer', 'lost');
      }
      run(a.look.x, a.look.z, 2.6, 'walk');
      return;
    }
    if (sees && d < 30) this.shout(a.swat ? 'Tactical' : 'Officer', pl.vehicle ? 'car' : this.armedT < 6 ? 'armed' : this.shotT < 3 ? 'fire' : 'arrest');
    if (threat && d > 3.5 && d < 38) {
      // take cover behind the patrol car if it is close, then aim
      const c = a.car;
      if (c && !c.destroyed && Math.hypot(c.x - o.x, c.z - o.z) < 14) {
        const cx = c.x - pl.x, cz = c.z - pl.z, cl = Math.hypot(cx, cz) || 1;
        const off = (o.id || 0) % 2 ? 1 : -1;
        const kx = c.x + cx / cl * 2.3 - cz / cl * 1.4 * off, kz = c.z + cz / cl * 2.3 + cx / cl * 1.4 * off;
        if (Math.hypot(kx - o.x, kz - o.z) > 1.2) { run(kx, kz, 5); return; }
      }
      aimAt();
      if (shootOk && sees) fire();
      return;
    }
    if (d > 1.15) {
      run(pl.x, pl.z, d > 6 ? 5.9 : 3.8);
      // a running suspect gets tackled
      if (!pl.vehicle && d < 1.7 && pl.ped && pl.ped.speedNow > 3 && pl.ped.state !== 'fall' && Math.random() < dt * 1.2) {
        g.player.hurt(this.heat >= 2 ? 4 : 0.5, o.x, o.z, 4.2);
        this.shout('Officer', 'cuff');
      }
    } else {
      o.face(dx, dz, dt, 12);
      o.move(dt, g.world, 0, 0);
      if (this.heat >= 2 && !this.surrendering) {
        o.state = 'punch';
        o.punchT = (o.punchT || 0) + dt * 2;
        if (o.punchT > 1) { o.punchT = 0; if (!pl.vehicle) g.player.hurt(6, o.x, o.z, 2.5); }
      } else o.state = 'idle';
    }
  }

  // ---------- traffic stops ----------
  watchTraffic(dt) {
    const g = this.g, pl = g.player, v = pl.vehicle;
    this.offenceT -= dt;
    if (!v || v.water || this.offenceT > 0 || g.cutscene || (g.missions && g.missions.active && g.missions.active.noStops)) return;
    this.offenceT = 0.4;
    const mph = v.speed * 2.237;
    const crash = g.time - this.recentCrash < 2.5;
    if (mph < 62 && !crash) return;
    for (const c of g.vehicles) {
      if (!c.cruiser || c.role !== 'traffic' || c.destroyed || !c.driverModel) continue;
      if (Math.hypot(c.x - v.x, c.z - v.z) > 60 || !this.canSee(c.x, 1.4, c.z, v.x, v.z, 60)) continue;
      this.startStop(c, crash ? 'crash' : 'speed', mph);
      return;
    }
  }
  startStop(c, kind, mph) {
    const g = this.g, pl = g.player;
    c.role = 'police'; c.siren = true; c.persistent = true;
    this.stopping = { c, kind, mph: Math.round(mph), phase: 'follow', t: 0, still: 0, o: null };
    const v = pl.vehicle;
    const cn = colorName(v.color);
    this.radio(`Unit ${c.unitNo || 21}, traffic stop ${this.where(v.x, v.z)}. ${cn[0].toUpperCase() + cn.slice(1)} ${v.spec.name}${kind === 'speed' ? `, doing ${Math.round(mph)} in a 35` : ', left the scene of a crash'}.`, true);
    g.hud && g.hud.hint('Bay PD is pulling you over. Stop and wait for the ticket, or drive off and they give chase.');
  }
  updateStop(dt, time) {
    const g = this.g, pl = g.player, st = this.stopping, c = st.c;
    st.t += dt;
    if (c.destroyed || this.heat > 0) { this.escalateStop(); return; }
    const car = pl.vehicle || g.playerVehicle;
    const px = pl.x, pz = pl.z;
    const d = Math.hypot(c.x - px, c.z - pz);
    if (st.phase === 'follow') {
      const tv = pl.vehicle ? pl.vehicle.phys : { vx: 0, vz: 0 };
      if (d > 14 || (pl.vehicle && pl.vehicle.speed > 2)) pursue(c, px, pz, tv.vx, tv.vz, dt, {});
      else c.phys.setInput(0, 0, 1, 0, true, true);
      const still = pl.vehicle ? pl.vehicle.speed < 1 : true;
      st.still = still && d < 30 ? st.still + dt : 0;
      if (st.still > 1.6) {
        st.phase = 'walk'; st.t = 0;
        c.phys.setInput(0, 0, 1, 1, true, true);
        const sx = Math.cos(c.h) * 1.6, sz = -Math.sin(c.h) * 1.6;
        const o = new Ped(g.scene, c.x + sx, c.z + sz, { look: COP_LOOK(Math.random), role: 'cop', hp: 140 });
        o.persistent = true; o.ai = { kind: 'stop' };
        g.peds.push(o);
        st.o = o;
      }
      if ((st.t > 6 && d > 70) || (st.t > 3 && pl.vehicle && pl.vehicle.speed > 24 && d > 30)) this.fleeStop();
      if (st.t > 50) this.endStop(false);
      return;
    }
    const o = st.o;
    if (!o || o.dead) { this.endStop(false); return; }
    // driving off or walking away is fleeing
    if (pl.vehicle && pl.vehicle.speed > 6 && st.phase !== 'back') { this.fleeStop(); return; }
    if (!pl.vehicle && car && Math.hypot(px - car.x, pz - car.z) > 12 && st.phase !== 'back') { this.fleeStop(); return; }
    if (!pl.vehicle && st.phase !== 'back') this.shout('Officer', 'car');
    const target = st.phase === 'back' ? { x: c.x + Math.cos(c.h) * 1.6, z: c.z - Math.sin(c.h) * 1.6 } : car ? car.doorPoint() : { x: px, z: pz };
    const ex = target.x - o.x, ez = target.z - o.z, ed = Math.hypot(ex, ez);
    if (st.phase === 'walk') {
      if (ed > 1.1) { o.state = 'walk'; o.move(dt, g.world, ex / ed * 1.6, ez / ed * 1.6); o.face(ex, ez, dt); }
      else { st.phase = 'talk'; st.t = 0; o.move(dt, g.world, 0, 0); g.hud.dialogue([['Officer', 'License and registration, please.'], ['Officer', st.kind === 'speed' ? `I clocked you at ${st.mph} in a 35. That's reckless on these streets.` : "You hit a car back there and kept going. That's not how this works."], ['Officer', "I'm writing you a ticket. Slow it down."]]); }
    } else if (st.phase === 'talk') {
      o.state = 'talk'; o.move(dt, g.world, 0, 0); o.face(px - o.x, pz - o.z, dt);
      if (st.t > 8.5) {
        const fine = st.kind === 'speed' ? 150 + Math.max(0, st.mph - 62) * 5 : 300;
        g.money = Math.max(0, g.money - fine);
        g.hud.toast(`Ticket: -$${fine} for ${st.kind === 'speed' ? 'speeding' : 'leaving a crash'}`);
        st.phase = 'back'; st.t = 0;
      }
    } else if (st.phase === 'back') {
      if (ed > 1) { o.state = 'walk'; o.move(dt, g.world, ex / ed * 1.8, ez / ed * 1.8); o.face(ex, ez, dt); }
      if (ed <= 1 || st.t > 14) this.endStop(true);
    }
  }
  fleeStop() {
    const st = this.stopping; if (!st) return;
    this.lastType = 'traffic';
    this.escalateStop();
    this.crime(1, this.g.player.x, this.g.player.z, true);
  }
  /** the stop turns into a chase: the car becomes a unit and the officer joins the foot officers */
  escalateStop() {
    const st = this.stopping; if (!st) return;
    this.stopping = null;
    const c = st.c;
    if (!c.destroyed) { c.ai = { ...(c.ai || {}), crew: st.o ? 1 : 2 }; this.enlist(c); }
    if (st.o && !st.o.dead) { st.o.ai = { kind: 'cop', car: c, shootT: 1.5 }; this.officers.push(st.o); }
  }
  endStop(ok) {
    const g = this.g, st = this.stopping; if (!st) return;
    this.stopping = null;
    if (st.o) { st.o.dispose(); const i = g.peds.indexOf(st.o); if (i >= 0) g.peds.splice(i, 1); }
    const c = st.c;
    if (!c.destroyed) {
      c.role = 'traffic'; c.siren = false; c.persistent = false;
      c.ai = Object.assign(attachToRoad(g.graph, c.x, c.z, c.h), { speedLimit: 12, mood: 'calm' });
    }
    if (ok) this.radio(`Unit ${c.unitNo || 21}, citation issued. Back in service.`, true);
  }

  // ---------- roadblocks and spike strips ----------
  tryRoadblock() {
    const g = this.g, pv = g.player.vehicle;
    if (!pv) return;
    const nr = nearestRoad(g.graph, pv.x, pv.z);
    if (!nr || nr.d > ROAD_HW) return;
    const e = nr.edge, vx = pv.phys.vx, vz = pv.phys.vz;
    const along = vx * e.dir.x + vz * e.dir.z;
    if (Math.abs(along) < pv.speed * 0.75) return;
    const sg = Math.sign(along), tx = e.dir.x * sg, tz = e.dir.z * sg;
    for (const D of [150, 190, 230]) {
      let x = nr.x + tx * D, z = nr.z + tz * D;
      const n = nearestNode(g.graph, x, z);
      if (Math.hypot(n.x - x, n.z - z) < 20) { x += tx * 24; z += tz * 24; }
      const chk = nearestRoad(g.graph, x, z);
      if (!chk || chk.d > 1 || chk.edge.bridge) continue;
      if (Math.abs(chk.edge.dir.x * tx + chk.edge.dir.z * tz) < 0.9) continue;
      if (g.isVisible && g.isVisible(x, z) && D < 230) continue;
      this.buildBlock(x, z, tx, tz);
      return;
    }
  }
  buildBlock(x, z, tx, tz) {
    const g = this.g;
    const px = -tz, pz = tx; // across the road
    const b = { x, z, tx, tz, cars: [], cops: [], spike: null, t: 0, popped: false };
    for (const side of [-1, 1]) {
      const h = Math.atan2(px * side, pz * side) + (Math.random() - 0.5) * 0.4;
      const v = new Vehicle(g.scene, 'patrol', x + px * 3.3 * side, z + pz * 3.3 * side, h, { role: 'police', persistent: true });
      v.siren = true; v.locked = false; v.block = true;
      v.phys.setInput(0, 0, 1, 1, true, true);
      g.addVehicle(v);
      b.cars.push(v);
      const o = new Ped(g.scene, x + px * 2.2 * side + tx * 3.2, z + pz * 2.2 * side + tz * 3.2, { look: COP_LOOK(Math.random), role: 'cop', hp: 140 });
      o.persistent = true;
      o.ai = { kind: 'cop', car: v, shootT: 1 + Math.random(), post: { x: o.x, z: o.z } };
      o.h = Math.atan2(-tx, -tz);
      g.peds.push(o);
      this.officers.push(o);
      b.cops.push(o);
    }
    // the spike strip, laid across the lanes in front of the cars
    const grp = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HW * 2 - 0.6, 0.05, 0.42), new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.7, metalness: 0.5 }));
    strip.position.y = 0.04;
    grp.add(strip);
    const teeth = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.12, 4), new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 1, roughness: 0.3 }), 60);
    const m4 = new THREE.Matrix4();
    for (let k = 0; k < 60; k++) { m4.makeTranslation(-ROAD_HW + 0.5 + (k % 30) * ((ROAD_HW * 2 - 1) / 29), 0.12, k < 30 ? -0.1 : 0.1); teeth.setMatrixAt(k, m4); }
    grp.add(teeth);
    grp.position.set(x - tx * 16, 0, z - tz * 16);
    grp.position.y = g.groundAt ? g.groundAt(grp.position.x, grp.position.z) : 0;
    grp.rotation.y = Math.atan2(-pz, px);
    g.scene.add(grp);
    b.spike = grp; b.sx = grp.position.x; b.sz = grp.position.z;
    this.blocks.push(b);
    this.radio(`Roadblock set ${this.where(x, z)}. Spike strip is down.`, true);
  }
  updateBlocks(dt) {
    const g = this.g, pl = g.player;
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i];
      b.t += dt;
      if (this.heat <= 0 || Math.hypot(b.x - pl.x, b.z - pl.z) > 320 || b.t > 150) { this.removeBlock(b); this.blocks.splice(i, 1); continue; }
      if (!b.spike) continue;
      for (const v of g.vehicles) {
        if (v.water || v.tyresOut || v.block || Math.abs(v.x - b.sx) > 9 || Math.abs(v.z - b.sz) > 9) continue;
        const rx = v.x - b.sx, rz = v.z - b.sz;
        if (Math.abs(rx * b.tx + rz * b.tz) < 1.1 && Math.abs(rx * -b.tz + rz * b.tx) < ROAD_HW) {
          v.tyresOut = true;
          v.phys.mu *= 0.42; v.phys.drag *= 3.2;
          g.effects && g.effects.sparks(v.x, v.y + 0.3, v.z, 14);
          g.audio && g.audio.crash(5);
          if (v === pl.vehicle) { g.hud.toast('Spike strip. Your tyres are shredded'); g.camRig.addShake(0.4); if (!b.popped) this.radio("Suspect hit the spikes. Tyres are out, box them in!", true); b.popped = true; }
        }
      }
    }
  }
  removeBlock(b) {
    const g = this.g;
    if (b.spike) { g.scene.remove(b.spike); b.spike.traverse((o) => o.geometry && o.geometry.dispose()); b.spike = null; }
    for (const v of b.cars) { v.persistent = false; v.siren = false; if (!v.destroyed) v.role = 'parked'; v.dropMe = true; }
    for (const o of b.cops) { const k = this.officers.indexOf(o); if (k >= 0) this.officers.splice(k, 1); o.persistent = false; o.role = 'civ'; o.ai = { kind: 'stroll', tx: o.x + 10, tz: o.z + 10, speed: 1.2 }; if (g.pedsMgr && !g.pedsMgr.list.includes(o)) g.pedsMgr.list.push(o); }
  }
  clearBlocks() { for (const b of this.blocks) this.removeBlock(b); this.blocks.length = 0; }

  remountOfficer(o, c) {
    const g = this.g;
    o.dispose();
    const i = g.peds.indexOf(o); if (i >= 0) g.peds.splice(i, 1);
    this.officers.splice(this.officers.indexOf(o), 1);
    c.ai.crew = (c.ai.crew || 0) + 1;
    if (!c.driverModel) seatDriver(c, COP_LOOK(Math.random));
  }

  // ---- helicopter ----
  spawnHeli() {
    const g = this.g;
    const grp = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.45, metalness: 0.4 });
    const white = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.3, 3.2, 6, 12), white); body.rotation.x = Math.PI / 2; grp.add(body);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, 5.5, 8), dark); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.4, -4.6); grp.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 0.8), dark); fin.position.set(0, 1.1, -7.1); grp.add(fin);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x0b1015, roughness: 0.05, metalness: 0.3 })); glass.rotation.x = Math.PI / 2; glass.position.set(0, 0.25, 1.6); grp.add(glass);
    for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3.6), dark); sk.position.set(s * 1.1, -1.55, 0.2); grp.add(sk); }
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(11, 0.06, 0.35), dark); rotor.position.y = 1.65; grp.add(rotor);
    const rotor2 = rotor.clone(); rotor2.rotation.y = Math.PI / 2; rotor.add(rotor2); rotor2.position.set(0, 0, 0);
    const trot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.8, 0.2), dark); trot.position.set(0.15, 0.6, -7.4); grp.add(trot);
    const spot = new THREE.SpotLight(0xf3f6ff, 0, 140, 0.16, 0.5, 1.2);
    spot.position.set(0, -1.6, 1.2);
    grp.add(spot);
    grp.add(spot.target);
    const f = g.focus;
    grp.position.set(f.x + 200, 70, f.z + 200);
    g.scene.add(grp);
    this.heli = { grp, rotor, trot, spot, x: grp.position.x, z: grp.position.z, vx: 0, vz: 0, a: 0 };
  }
  removeHeli() { if (this.heli) { this.g.scene.remove(this.heli.grp); this.heli = null; } }
  updateHeli(dt, time) {
    const h = this.heli, g = this.g, pl = g.policeTarget();
    h.a += dt * 0.35;
    const tx = (this.seen ? pl.x : this.lastSeen.x) + Math.cos(h.a) * 45, tz = (this.seen ? pl.z : this.lastSeen.z) + Math.sin(h.a) * 45;
    const dx = tx - h.x, dz = tz - h.z;
    h.vx += clamp(dx * 0.6 - h.vx * 0.9, -12, 12) * dt;
    h.vz += clamp(dz * 0.6 - h.vz * 0.9, -12, 12) * dt;
    h.x += h.vx * dt; h.z += h.vz * dt;
    h.grp.position.set(h.x, 62 + Math.sin(time * 0.5) * 2, h.z);
    h.grp.rotation.y = Math.atan2(pl.x - h.x, pl.z - h.z);
    h.grp.rotation.x = clamp(Math.hypot(h.vx, h.vz) * 0.012, 0, 0.25);
    h.rotor.rotation.y += dt * 38;
    h.trot.rotation.x += dt * 50;
    h.spot.intensity = g.env && g.env.night > 0.3 ? 9000 : 0;
    h.spot.target.position.set(0, 0, 0);
    h.spot.target.matrixAutoUpdate = true;
    const tpos = new THREE.Vector3(pl.x, 0, pl.z);
    h.grp.worldToLocal(tpos);
    h.spot.target.position.copy(tpos);
    g.audio && g.audio.heli(h.x, 62, h.z);
  }
}

export { COP_LOOK, lanePoint, wrapAngle, ROAD_HW };
