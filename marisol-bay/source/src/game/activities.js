// Things to do around town outside the story: holding up Sunny Mart, the smash-and-grab at
// Halden & Pierce, the Coquina street race, and the special vehicles that wait around the
// bay (motorbikes, convertibles, jet skis, skiffs) plus boats and jet skis moving offshore.
import * as THREE from 'three';
import { Vehicle } from '../entities/vehicle.js';
import { seatDriver, attachToRoad } from '../ai/traffic.js';
import { pursue } from '../ai/police.js';
import { SHORE_X } from '../world/map.js';
import { clamp, mulberry32, range, pick, wrapAngle } from '../util.js';

// race route along real streets (right-hand side), finishing where it starts
const RACE = {
  start: { x: 416.5, z: -150, h: 0 },
  points: [[416.5, 60], [416.5, 296.5], [296.5, 296.5], [-56.5, 296.5], [-56.5, -56.5], [296.5, -56.5], [296.5, -176.5], [416.5, -176.5], [416.5, -150]],
  prize: [2500, 1000, 400],
};

// fixed vehicles that are always around: id, spec, x, z, heading, colour
const FIXED = [
  ['bike1', 'surge', 437, -60, 0, 0x111316],
  ['bike2', 'surge', -140, 311, Math.PI / 2, 0x8c1c1c],
  ['bike3', 'surge', 66, -110, Math.PI, 0xe8633a],
  ['conv1', 'marlin', 438, 150, Math.PI, 0xf2efe6],
  ['conv2', 'marlin', 395, -78, Math.PI / 2, 0x0e5a7a],
  ['jet1', 'jetski', SHORE_X + 7, -250, Math.PI / 2, 0xffd23f],
  ['jet2', 'jetski', SHORE_X + 7, 100, Math.PI / 2, 0x3fc7ff],
  ['jet3', 'jetski', SHORE_X + 7, -460, Math.PI / 2, 0xff5e8a],
  ['skiff1', 'skiff', SHORE_X + 22, 410, Math.PI / 2, 0xffffff],
  ['skiff2', 'skiff', SHORE_X + 22, 450, Math.PI / 2, 0x1d3557],
  ['skiff3', 'skiff', 945, -410, Math.PI / 2, 0x2a9d8f],
];

export class Activities {
  constructor(game) {
    this.g = game;
    this.rng = mulberry32(31);
    this.fixed = new Map();
    this.storeRobbedAt = -1e9;
    this.holdT = 0;
    this.race = null;
    this.sea = [];
    this.raceMarker = RACE.start;
  }

  // ---------------- fixed vehicles ----------------
  updateFixed() {
    const g = this.g, f = g.focus;
    for (const [id, spec, x, z, h, col] of FIXED) {
      const v = this.fixed.get(id);
      const d = Math.hypot(x - f.x, z - f.z);
      if (v) {
        // gone or taken far away: free the slot once the player is away from the spot
        if (v.destroyed || v.disposed || (v.role !== 'player' && Math.hypot(v.x - x, v.z - z) > 30)) { if (d > 150) this.fixed.delete(id); }
        else if (d > 260 && v.role === 'parked' && !g.isVisible(v.x, v.z)) { g.removeVehicle(v); this.fixed.delete(id); }
        continue;
      }
      if (d > 220 || d < 25) continue;
      if (g.isVisible(x, z) && d < 120) continue;
      const nv = new Vehicle(g.scene, spec, x, z, h, { role: 'parked', color: col });
      nv.locked = false;
      g.addVehicle(nv);
      this.fixed.set(id, nv);
    }
  }

  // ---------------- boats and jet skis out at sea ----------------
  updateSea(dt) {
    const g = this.g, f = g.focus;
    const nearSea = f.x > 300;
    const want = nearSea ? 6 : 0;
    this.sea = this.sea.filter((v) => {
      if (v.destroyed || v.driver !== 'npc' || Math.hypot(v.x - f.x, v.z - f.z) > 520) { if (v.driver === 'npc' && !v.destroyed) g.removeVehicle(v); return false; }
      return true;
    });
    if (this.sea.length < want && this.rng() < dt * 2) {
      const z = clamp(f.z + range(this.rng, -300, 300), -600, 600);
      const x = range(this.rng, SHORE_X + 40, SHORE_X + 260);
      if (Math.hypot(x - 845, z + 420) > 160 && Math.abs(z + 420) > 20 && !(z > 380 && z < 540 && x < SHORE_X + 80) && !g.isVisible(x, z)) {
        const spec = this.rng() < 0.6 ? 'jetski' : 'skiff';
        const v = new Vehicle(g.scene, spec, x, z, this.rng() * 6.28, { role: 'boat', color: pick(this.rng, [0xffffff, 0xffd23f, 0x3fc7ff, 0xff5e8a, 0x1d3557]) });
        seatDriver(v);
        v.driver = 'npc';
        v.ai = { tx: x, tz: z, speed: spec === 'jetski' ? range(this.rng, 12, 20) : range(this.rng, 7, 12) };
        g.addVehicle(v);
        this.sea.push(v);
      }
    }
    for (const v of this.sea) {
      const a = v.ai;
      if (Math.hypot(a.tx - v.x, a.tz - v.z) < 18 || !g.world.isWater(a.tx, a.tz)) {
        // pick a new point further out to sea, weaving along the coast
        a.tx = clamp(v.x + range(this.rng, -90, 90), SHORE_X + 30, SHORE_X + 320);
        a.tz = clamp(v.z + range(this.rng, -160, 160), -650, 650);
        if (Math.hypot(a.tx - 845, a.tz + 420) < 150 || Math.abs(a.tz + 420) < 25) a.tx = SHORE_X + 280;
      }
      const p = v.phys;
      const rx = a.tx - v.x, rz = a.tz - v.z;
      const ang = wrapAngle(Math.atan2(rx, rz) - p.h);
      p.setInput(clamp(-ang * 1.4, -1, 1), clamp((a.speed - p.forwardSpeed) * 0.3, 0, 1), 0, 0, false, true);
    }
  }

  // ---------------- holdup at Sunny Mart ----------------
  updateHoldup(dt) {
    const g = this.g, room = g.inInterior;
    if (!room || room.id !== 'store' || !room.clerk || room.clerk.dead) { this.holdT = 0; return; }
    const pl = g.player, p = pl.ped, c = room.clerk;
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
    const facing = (Math.sin(p.h) * dx + Math.cos(p.h) * dz) / (d || 1);
    if (g.time - this.storeRobbedAt < 600) {
      if (pl.aiming && d < 9 && facing > 0.9) { c.ai.handsUp = 0.5; if (!this.toldEmpty) { g.hud.toast('The till is empty. Come back later.'); this.toldEmpty = true; } }
      return;
    }
    this.toldEmpty = false;
    if (pl.aiming && pl.weapon === 'pistol' && d < 9 && facing > 0.9) {
      if (this.holdT === 0) { g.audio.scream(c); g.hud.subtitle('Clerk', 'Okay, okay! Take it, just take it!'); room.alarm = true; }
      c.ai.handsUp = 1.2;
      this.holdT += dt / 5;
      g.hud.progress('Emptying the till', this.holdT);
      if (this.holdT >= 1) {
        const cash = Math.round(range(this.rng, 280, 760) / 10) * 10;
        g.addMoney(cash, 'Holdup');
        this.storeRobbedAt = g.time;
        this.holdT = 0;
        g.hud.progress(null);
        g.crimeAt(p.x, p.z, 2, 'robbery', 0, true);
        g.hud.toast('The clerk hit the alarm');
      }
    } else if (this.holdT > 0) {
      this.holdT = Math.max(0, this.holdT - dt / 8);
      g.hud.progress(this.holdT > 0 ? 'Emptying the till' : null, this.holdT);
      if (!pl.aiming && this.holdT > 0 && !this.toldAim) { g.hud.toast('Keep your aim on the clerk'); this.toldAim = true; }
    } else if (d < 4 && pl.weapon !== 'pistol' && !this.toldGun) {
      this.toldGun = true;
      if (!pl.hasPistol) g.hud.hint('A holdup needs a pistol. Teo has one for you after your first job.');
    }
  }

  // ---------------- smash-and-grab at Halden & Pierce ----------------
  smashCase(c) {
    const g = this.g, room = g.inInterior;
    if (c.broken) return;
    c.broken = true; c.brokenAt = g.time;
    c.glass.visible = false; c.items.visible = false;
    g.audio.glass();
    g.effects && g.effects.sparks(c.x, 1.2, c.z, 14);
    const cash = Math.round(range(this.rng, 1100, 2100) / 50) * 50;
    g.addMoney(cash, 'Jewellery');
    const n = room.cases.filter((k) => k.broken).length;
    if (!room.alarm) {
      room.alarm = true;
      g.audio.alarm(true);
      g.hud.subtitle('Clerk', 'Somebody call the police!');
      if (room.guard && !room.guard.dead) { room.guard.ai.kind = 'room'; room.guard.roomRole = 'hostile'; }
    }
    g.crimeAt(g.player.ped.x, g.player.ped.z, n >= 4 ? 3 : 2, 'robbery', 0, true);
    if (n === room.cases.length) g.hud.toast('Every case is empty. Get out!');
  }
  onPunch(p) {
    const g = this.g, room = g.inInterior;
    if (!room || room.id !== 'jewel') return false;
    const fx = Math.sin(p.h), fz = Math.cos(p.h);
    for (const c of room.cases) {
      if (c.broken) continue;
      const dx = c.x - p.x, dz = c.z - p.z;
      if (Math.abs(dx) < 2.1 && Math.abs(dz) < 1.6 && dx * fx + dz * fz > 0) { this.smashCase(c); return true; }
    }
    return false;
  }
  onShot(o, d) {
    const g = this.g, room = g.inInterior;
    if (!room || room.id !== 'jewel') return;
    for (const c of room.cases) {
      if (c.broken) continue;
      // ray against the case's box
      const t = rayBox(o, d, c.x - 1.3, c.x + 1.3, 0.9, 1.4, c.z - 0.55, c.z + 0.55);
      if (t < 14) { this.smashCase(c); return; }
    }
  }
  /** guard in the jewellery shop fights back once the alarm goes */
  updateGuard(dt) {
    const g = this.g, room = g.inInterior;
    if (!room || room.id !== 'jewel' || !room.guard || room.guard.dead || room.guard.roomRole !== 'hostile') return;
    const o = room.guard, p = g.player.ped;
    if (o.state === 'fall') return;
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
    o.ai.home = { x: o.x, z: o.z, h: o.h, state: 'idle' };
    if (d > 1.1) { o.state = 'run'; o.move(dt, g.world, dx / d * 4.6, dz / d * 4.6, 8); o.face(dx, dz, dt); }
    else {
      o.face(dx, dz, dt);
      o.ai.hitT = (o.ai.hitT || 0) - dt;
      if (o.ai.hitT <= 0) { o.ai.hitT = 1.1; o.state = 'punch'; o.punchT = 0.5; g.player.hurt(7, o.x, o.z, 2.5); g.audio.punch(); }
    }
  }

  // ---------------- street race ----------------
  startRace() {
    const g = this.g, pl = g.player;
    if (!pl.vehicle || pl.vehicle.water) { g.hud.hint('Bring a car or a bike to start the race.'); return; }
    const s = RACE.start;
    const v = pl.vehicle;
    v.phys.x = s.x; v.phys.z = s.z; v.phys.h = s.h; v.phys.vx = v.phys.vz = 0; v.phys.r = 0;
    const racers = [];
    const specs = ['vantera', 'marlin', 'surge'];
    for (let k = 0; k < 3; k++) {
      const off = [[-3.5, 0], [-3.5, -9], [-3.5, -18]][k];
      const r = new Vehicle(g.scene, specs[k], s.x + off[0], s.z + off[1], s.h, { role: 'racer', color: [0xd6a531, 0x8c1c1c, 0x111316][k], persistent: true });
      seatDriver(r);
      r.driver = 'npc';
      r.phys.hp = 260; // race-prepped: takes a few knocks
      r.ai = { cp: 0, skill: [1.0, 0.94, 0.97][k], laneOff: [0.4, -0.6, 0.9][k] };
      g.addVehicle(r);
      racers.push(r);
    }
    this.race = { racers, cp: 0, t: -4, done: false, place: 0, finishOrder: [] };
    // the route is closed for the race: moving traffic on it pulls over and stops
    for (const o of g.vehicles) if (o.role === 'traffic' && this.nearRoute(o.x, o.z, 16)) { if (!g.isVisible(o.x, o.z)) g.removeVehicle(o); else o.raceHold = true; }
    g.hud.toast('Coquina Run: follow the checkpoints');
    g.audio.sting('go');
  }
  /** distance test against the race route (start line and every checkpoint leg) */
  nearRoute(x, z, r = 14) {
    const pts = [[RACE.start.x, RACE.start.z], ...RACE.points];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
      if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < r) return true;
    }
    return false;
  }
  endRace(msg) {
    const g = this.g, r = this.race;
    if (!r) return;
    for (const o of g.vehicles) o.raceHold = false;
    for (const v of r.racers) { if (v.destroyed || v.driver !== 'npc') continue; v.role = 'traffic'; v.persistent = false; v.ai = Object.assign(attachToRoad(g.graph, v.x, v.z, v.h), { speedLimit: 13, rng: Math.random, mood: 'calm' }); }
    this.race = null;
    g.hud.race(null);
    if (msg) g.hud.toast(msg);
  }
  updateRace(dt) {
    const g = this.g, r = this.race;
    if (!r) return;
    const pl = g.player;
    r.t += dt;
    const freeze = r.t < 0;
    if (freeze) {
      g.hud.countdown(Math.ceil(-r.t));
      if (pl.vehicle) { pl.vehicle.phys.vx *= 0.5; pl.vehicle.phys.vz *= 0.5; }
    } else if (r.t - dt < 0) { g.hud.countdown(0); g.audio.sting('go'); }
    if (!pl.vehicle) { this.endRace('You left the race'); return; }
    const pts = RACE.points;
    // player checkpoints
    const cpp = pts[r.cp];
    if (Math.hypot(pl.x - cpp[0], pl.z - cpp[1]) < 14 && !freeze) {
      r.cp++;
      g.audio.click();
      if (r.cp >= pts.length) {
        const place = r.finishOrder.length + 1;
        const prize = RACE.prize[place - 1] || 0;
        if (prize) g.addMoney(prize, 'Race');
        this.endRace(place === 1 ? 'You won the Coquina Run!' : `You finished ${['', '1st', '2nd', '3rd', '4th'][place]}`);
        return;
      }
    }
    // keep the route clear: traffic that turns onto it stops where it is
    if ((r.holdT = (r.holdT || 0) - dt) <= 0) {
      r.holdT = 0.5;
      for (const o of g.vehicles) if (o.role === 'traffic' && !o.raceHold && this.nearRoute(o.x, o.z, 12)) o.raceHold = true;
    }
    // AI racers
    const progress = [];
    for (const v of r.racers) {
      const a = v.ai;
      if (v.destroyed || v.driver !== 'npc') { progress.push(-1); continue; }
      if (a.done) {
        // past the line: ease over to the kerb a little way on, so the cars behind don't run into a car parked on the line
        progress.push(1e6 - a.done);
        const p = v.phys, gx = RACE.start.x - 4.5 + (a.laneOff || 0), gz = RACE.start.z + 45 + r.finishOrder.indexOf(v) * 10;
        const lat = (gx - p.x) * Math.cos(p.h) - (gz - p.z) * Math.sin(p.h), fwd = (gx - p.x) * Math.sin(p.h) + (gz - p.z) * Math.cos(p.h);
        const go = fwd > 2 ? Math.min(9, fwd * 0.5) : 0, e = go - p.forwardSpeed;
        p.setInput(fwd > 2 ? clamp(Math.atan2(lat, fwd) * 1.5, -p.spec.steer, p.spec.steer) : 0, e > 0 ? clamp(e * 0.3, 0, 0.6) : 0, e < 0 ? clamp(-e * 0.5, 0, 1) : 0, 0, true, true);
        continue;
      }
      const tp = pts[Math.min(a.cp, pts.length - 1)];
      // a checkpoint counts once the car reaches the middle of the junction (or has gone past it), so it turns from the centre line
      const prv = a.cp > 0 ? pts[a.cp - 1] : [RACE.start.x, RACE.start.z];
      const pastIt = (v.x - tp[0]) * (tp[0] - prv[0]) + (v.z - tp[1]) * (tp[1] - prv[1]) > 0;
      const dTp = Math.hypot(v.x - tp[0], v.z - tp[1]);
      if (dTp < 5 || (pastIt && dTp < 18)) { a.cp++; if (a.cp >= pts.length) { a.done = r.t; r.finishOrder.push(v); } }
      const nxt = pts[Math.min(a.cp + 1, pts.length - 1)];
      // aim through the corner: blend toward the next point when close
      const dd = Math.hypot(v.x - tp[0], v.z - tp[1]);
      // ease the aim a few metres toward the next leg as the corner nears (a fixed distance, so long legs don't drag the line into the buildings)
      const nl = Math.hypot(nxt[0] - tp[0], nxt[1] - tp[1]) || 1;
      const k = clamp(1 - dd / 30, 0, 1) * 4 / nl;
      // each racer keeps its own line a little to one side so they don't all funnel into one lane
      const ux = (tp[0] - v.x) / (dd || 1), uz = (tp[1] - v.z) / (dd || 1);
      const lo = dd > 35 ? (a.laneOff || 0) * 1.6 : 0;
      const tx = tp[0] + (nxt[0] - tp[0]) * k + uz * lo, tz = tp[1] + (nxt[1] - tp[1]) * k - ux * lo;
      if (freeze) v.phys.setInput(0, 0, 1, 0, true, true);
      else {
        // corner speed from the turn angle at the next checkpoint
        const inA = Math.atan2(tp[0] - v.x, tp[1] - v.z), outA = Math.atan2(nxt[0] - tp[0], nxt[1] - tp[1]);
        const turn = Math.abs(wrapAngle(outA - inA));
        const cornerV = turn > 0.6 ? 11 : 60;
        // brake in time for the corner: v^2 = vc^2 + 2 a d, with about 7 m/s^2 of braking
        const want = Math.min(v.spec.vmax * 0.82, Math.sqrt(cornerV * cornerV + 2 * 5 * Math.max(0, dd - 12))) * a.skill;
        const p = v.phys;
        const lat = (tx - p.x) * Math.cos(p.h) - (tz - p.z) * Math.sin(p.h);
        const fwd = (tx - p.x) * Math.sin(p.h) + (tz - p.z) * Math.cos(p.h);
        let ang = Math.atan2(lat, fwd);
        // look ahead for slower cars and go round them, or brake if there is no room
        let limit = Infinity;
        const sh = Math.sin(p.h), ch = Math.cos(p.h), look = 14 + p.forwardSpeed * 1.6;
        for (const o of g.vehicles) {
          if (o === v || o.water) continue;
          const ox = o.x - p.x, oz = o.z - p.z;
          if (Math.abs(ox) > look || Math.abs(oz) > look) continue;
          const of = ox * sh + oz * ch, ol = ox * ch - oz * sh;
          if (of < 2 || of > look || Math.abs(ol) > 3.2) continue;
          const closing = p.forwardSpeed - (o.phys.vx * sh + o.phys.vz * ch);
          if (closing < 1) continue;
          ang += (ol >= 0 ? -1 : 1) * clamp(1 - of / look, 0.15, 1) * 0.35;
          if (of < 6 + closing * 1.2) limit = Math.min(limit, Math.max(4, p.forwardSpeed - closing * 0.6));
        }
        const err = Math.min(want, limit) - p.forwardSpeed;
        // stuck against something: back off and try again
        if (Math.abs(p.forwardSpeed) < 1 && err > 3) a.stuckT = (a.stuckT || 0) + dt; else if (!a.backT) a.stuckT = 0;
        if (a.stuckT > 1.5) { a.backT = 1.4; a.stuckT = 0; }
        if (a.backT > 0) { a.backT -= dt; p.setInput(clamp(-ang * 1.5, -p.spec.steer, p.spec.steer), 0, 1, 0, true, false); progress.push(a.cp * 1000 - dd); continue; }
        p.setInput(clamp(ang * 1.7, -p.spec.steer, p.spec.steer), err > 0 ? clamp(err * 0.25, 0, 1) : 0, err < 0 ? clamp(-err * 0.45, 0, 1) : 0, 0, true, true);
      }
      progress.push(a.cp * 1000 - dd);
    }
    // player's place
    const mine = r.cp * 1000 - Math.hypot(pl.x - cpp[0], pl.z - cpp[1]);
    const place = 1 + progress.filter((q) => q > mine).length;
    g.hud.race({ cp: r.cp, total: pts.length, place, of: r.racers.length + 1, t: Math.max(0, r.t), next: pts[Math.min(r.cp, pts.length - 1)] });
    if (r.t > 300) this.endRace('Race timed out');
  }
  raceTarget() { return this.race ? RACE.points[Math.min(this.race.cp, RACE.points.length - 1)] : null; }

  /** E near the race flag starts it */
  tryUse(player) {
    if (this.race || !player.vehicle) return false;
    const s = RACE.start;
    if (Math.hypot(player.x - s.x, player.z - s.z) < 9 && player.vehicle.speed < 3) { this.startRace(); return true; }
    return false;
  }
  near(player) {
    if (this.race) return null;
    const s = RACE.start;
    if (Math.hypot(player.x - s.x, player.z - s.z) < 9) return player.vehicle ? 'Start the Coquina Run' : 'Coquina Run starts here (bring a vehicle)';
    return null;
  }

  update(dt) {
    this.updateFixed();
    this.updateSea(dt);
    this.updateHoldup(dt);
    this.updateGuard(dt);
    this.updateRace(dt);
  }
}

export function rayBox(o, d, x0, x1, y0, y1, z0, z1) {
  let t0 = 0, t1 = 1e9;
  for (const [p, dd, lo, hi] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
    if (Math.abs(dd) < 1e-9) { if (p < lo || p > hi) return 1e9; continue; }
    let a = (lo - p) / dd, b = (hi - p) / dd;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 > t1) return 1e9;
  }
  return t0;
}

export { RACE };
