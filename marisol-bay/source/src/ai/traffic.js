// Road traffic: cars that follow lanes, stop at red lights, keep their distance, and
// react when something goes wrong. Also manages parked cars near the player.
import * as THREE from 'three';
import { Vehicle } from '../entities/vehicle.js';
import { buildPerson, randomLook, animatePerson } from '../entities/personModel.js';
import { LANE, ROAD_HW, otherEnd, nearestRoad, findPath, nearestNode } from '../world/map.js';
import { signalState } from '../world/cityBuilder.js';
import { clamp, wrapAngle, pick, mulberry32 } from '../util.js';

const CIV_SPECS = ['brisa', 'brisa', 'solano', 'solano', 'solano', 'baycab', 'kestrel', 'kestrel', 'ridgeback', 'cargo', 'marlin', 'vantera'];

/** seat a visible driver in a car (purely visual) */
export function seatDriver(v, look) {
  const p = buildPerson(look || randomLook());
  animatePerson(p, 'drive', 0, 0.016);
  const m = v.model;
  if (m.bike) { p.group.position.set(0, 0.42, -0.3); m.body.add(p.group); }
  else if (m.water) { p.group.position.set(0, m.deckY + (v.spec.kind === 'jetski' ? 0.05 : 0.25), v.spec.kind === 'jetski' ? -0.45 : -0.35); m.body.add(p.group); }
  else { p.group.position.set(0.4, 0.06 + (v.spec.hgt > 1.7 ? 0.18 : 0), -0.15); m.root.add(p.group); }
  v.driverModel = p.group;
  v.driverLook = p.look;
  return p;
}
/** a visible passenger beside the driver (purely visual) */
export function seatPassenger(v, look, slot = 0) {
  const p = buildPerson(look || randomLook());
  animatePerson(p, 'drive', 0, 0.016);
  const m = v.model;
  if (m.bike || m.water) { p.group.position.set(m.water ? (slot % 2 ? 0.55 : -0.55) : 0, m.bike ? 0.5 : (m.deckY || 0.5) + 0.25, m.bike ? -0.75 : -1.2 - Math.floor(slot / 2) * 1.1); (m.bike ? m.body : m.body).add(p.group); }
  else { p.group.position.set(slot === 0 ? -0.4 : slot === 1 ? 0.4 : -0.4, 0.06 + (v.spec.hgt > 1.7 ? 0.18 : 0), slot === 0 ? -0.15 : -1.05); m.root.add(p.group); }
  return p.group;
}
export function unseatPassenger(g) { if (g && g.parent) { g.parent.remove(g); g.traverse((o) => o.geometry && o.geometry.dispose()); } }
export function unseatDriver(v) {
  if (v.driverModel) { v.driverModel.parent && v.driverModel.parent.remove(v.driverModel); v.driverModel.traverse((o) => o.geometry && o.geometry.dispose()); v.driverModel = null; }
}

/** lane point on edge e travelling from node `from`, at distance s from that node */
export function lanePoint(graph, e, from, s, out) {
  const A = graph.nodes[from], B = graph.nodes[otherEnd(e, from)];
  const len = e.len, dx = (B.x - A.x) / len, dz = (B.z - A.z) / len;
  out.x = A.x + dx * s - dz * LANE;
  out.z = A.z + dz * s + dx * LANE;
  out.dx = dx; out.dz = dz;
  return out;
}

/** choose next edge at node n coming from edge e (no U-turns unless dead end) */
export function chooseNext(graph, e, n, rng = Math.random, bias = null) {
  const node = graph.nodes[n];
  const opts = node.edges.filter((id) => id !== e.id);
  if (!opts.length) return e.id;
  if (bias) return bias;
  // prefer straight a bit
  const straight = opts.find((id) => { const o = graph.edges[id]; const d = o.a === n ? o.dir : { x: -o.dir.x, z: -o.dir.z }; const ed = e.b === n ? e.dir : { x: -e.dir.x, z: -e.dir.z }; return d.x * ed.x + d.z * ed.z > 0.9; });
  if (straight !== undefined && rng() < 0.45) return straight;
  return opts[Math.floor(rng() * opts.length)];
}

/**
 * Road-following driver. State: {edge, from, s, next, speedLimit, route (node ids, optional)}
 * Writes vehicle inputs. Returns info about what it is doing.
 */
const _p = { x: 0, z: 0, dx: 0, dz: 0 };
export function driveRoad(v, d, graph, dt, time, others, opts = {}) {
  const p = v.phys;
  let e = graph.edges[d.edge];
  const to = otherEnd(e, d.from);
  // progress along edge from projection
  const A = graph.nodes[d.from], B = graph.nodes[to];
  const ex = (B.x - A.x) / e.len, ez = (B.z - A.z) / e.len;
  d.s = (p.x - A.x) * ex + (p.z - A.z) * ez;
  if (d.next == null) d.next = pickNext(graph, e, to, d);
  if (d.s > e.len - 1) {
    // advance onto next edge
    const ne = graph.edges[d.next];
    d.edge = ne.id; d.from = to; d.next = null;
    if (d.route && d.route[0] === to) d.route.shift();
    e = ne;
    return driveRoad(v, d, graph, dt, time, others, opts);
  }
  const fwd = p.forwardSpeed;
  const look = clamp(4 + Math.abs(fwd) * 0.55, 5, 18);
  const remain = e.len - d.s;
  let tx, tz;
  if (remain > look + 2) {
    lanePoint(graph, e, d.from, d.s + look, _p); tx = _p.x; tz = _p.z;
  } else {
    const ne = graph.edges[d.next];
    const over = Math.max(ROAD_HW * 0.6, look - remain);
    lanePoint(graph, ne, to, over, _p); tx = _p.x; tz = _p.z;
  }
  // pure pursuit steering
  const hx = Math.sin(p.h), hz = Math.cos(p.h);
  const rx = tx - p.x, rz = tz - p.z;
  // lateral offset on the car's left axis s=(cos h,-sin h); positive steer angle turns left
  const lat = rx * Math.cos(p.h) - rz * Math.sin(p.h);
  const dist = Math.hypot(rx, rz) || 1;
  let delta = Math.atan2(2 * p.spec.wb * lat, dist * dist);
  delta = clamp(delta, -p.spec.steer, p.spec.steer);
  // target speed
  let vt = d.speedLimit ?? 13;
  // turning ahead
  const ne = graph.edges[d.next];
  const nd = ne.a === to ? ne.dir : { x: -ne.dir.x, z: -ne.dir.z };
  const turning = ex * nd.x + ez * nd.z < 0.7;
  if (turning) vt = Math.min(vt, 4.5 + (remain - ROAD_HW) * 0.35);
  // signals
  let stopAt = Infinity;
  if (!opts.ignoreSignals) {
    const node = graph.nodes[to];
    if (node.signal) {
      const st = signalState(node, Math.abs(ex) > 0.5 ? 'x' : 'z', time);
      const stopDist = remain - ROAD_HW - 2.5;
      if (st === 'red' && stopDist > -1) stopAt = stopDist;
      else if (st === 'amber' && stopDist > fwd * fwd / 8) stopAt = stopDist;
    }
  }
  // car ahead
  let gap = Infinity, gapV = 0, blocker = null;
  for (const o of others) {
    if (o === v || o.destroyed && o.role !== 'wreck') continue;
    const ox = o.x - p.x, oz = o.z - p.z;
    const ahead = ox * hx + oz * hz;
    if (ahead < 0 || ahead > 40) continue;
    const side = Math.abs(ox * Math.cos(p.h) - oz * Math.sin(p.h));
    if (side > 2.3) continue;
    const g = ahead - (v.spec.len + o.spec.len) / 2;
    if (g < gap) { gap = g; gapV = o.phys ? o.phys.forwardSpeed * (Math.sin(o.h) * hx + Math.cos(o.h) * hz) : 0; blocker = o; }
  }
  // pedestrians and the player on foot in front
  if (opts.peds) for (const ped of opts.peds) {
    if (ped.vehicle || ped.dead) continue;
    const ox = ped.x - p.x, oz = ped.z - p.z;
    const ahead = ox * hx + oz * hz;
    if (ahead < 0 || ahead > 18) continue;
    if (Math.abs(ox * Math.cos(p.h) - oz * Math.sin(p.h)) > 1.8) continue;
    const g = ahead - v.spec.len / 2 - 0.6;
    if (g < gap) { gap = g; gapV = 0; blocker = ped; }
  }
  if (gap < Infinity) {
    const want = Math.max(0, (gap - 2.5) * 0.7 + gapV * 0.6);
    vt = Math.min(vt, want);
  }
  if (stopAt < Infinity) vt = Math.min(vt, Math.max(0, Math.sqrt(Math.max(0, 2 * 3.5 * stopAt)) - 0.5));
  // speed control
  const err = vt - fwd;
  let thr = 0, brk = 0;
  if (err > 0) thr = clamp(err * 0.35, 0, opts.aggressive ? 1 : 0.7);
  else brk = clamp(-err * 0.3, 0, 1);
  if (vt < 0.2 && fwd < 0.6) { thr = 0; brk = 1; }
  p.setInput(delta, thr, brk, 0, true, true);
  d.blocked = blocker && gap < 3 && fwd < 0.5 ? (d.blocked || 0) + dt : 0;
  return { blocker, gap, vt };
}

function pickNext(graph, e, to, d) {
  if (d.route && d.route.length) {
    // route holds node ids still to visit (first may equal `to`)
    let r = d.route;
    if (r[0] === to) r = r.slice(1);
    if (r.length) {
      const target = r[0];
      const id = graph.nodes[to].edges.find((eid) => otherEnd(graph.edges[eid], to) === target);
      if (id !== undefined) return id;
    }
  }
  return chooseNext(graph, e, to, d.rng || Math.random);
}

/** put a driver state onto the nearest lane for a vehicle position */
export function attachToRoad(graph, x, z, h) {
  const r = nearestRoad(graph, x, z);
  const e = r.edge;
  const fx = Math.sin(h), fz = Math.cos(h);
  const forward = e.dir.x * fx + e.dir.z * fz >= 0;
  return { edge: e.id, from: forward ? e.a : e.b, s: 0, next: null };
}

export class Traffic {
  constructor(game) {
    this.g = game;
    this.cars = [];
    this.parked = new Map(); // spot index -> vehicle
    this.rng = mulberry32(99);
    this.target = game.quality.traffic;
    this.spawnT = 0;
    this.honkT = 0;
  }

  spawnOnRoad(px, pz, minD, maxD, spec, role = 'traffic') {
    const g = this.g.graph;
    for (let tries = 0; tries < 20; tries++) {
      const e = g.edges[Math.floor(this.rng() * g.edges.length)];
      if (e.bridge && this.rng() < 0.5) continue;
      const from = this.rng() < 0.5 ? e.a : e.b;
      const s = ROAD_HW + 4 + this.rng() * (e.len - 2 * ROAD_HW - 8);
      lanePoint(g, e, from, s, _p);
      const d = Math.hypot(_p.x - px, _p.z - pz);
      if (d < minD || d > maxD) continue;
      if (this.g.isVisible && d < 140 && this.g.isVisible(_p.x, _p.z)) continue;
      if (role === 'traffic' && this.g.activities && this.g.activities.race && this.g.activities.nearRoute(_p.x, _p.z, 16)) continue;
      let clear = true;
      for (const o of this.g.vehicles) if (Math.abs(o.x - _p.x) < 9 && Math.abs(o.z - _p.z) < 9) { clear = false; break; }
      if (!clear) continue;
      const h = Math.atan2(_p.dx, _p.dz);
      const v = new Vehicle(this.g.scene, spec || pick(this.rng, CIV_SPECS), _p.x, _p.z, h, { role });
      v.phys.vx = _p.dx * 8; v.phys.vz = _p.dz * 8;
      v.ai = { edge: e.id, from, s, next: null, speedLimit: e.bridge ? 20 : 11 + this.rng() * 4, rng: this.rng, mood: 'calm' };
      v.locked = false;
      seatDriver(v);
      v.driver = 'npc';
      this.g.addVehicle(v);
      return v;
    }
    return null;
  }

  update(dt, time) {
    const g = this.g, focus = g.focus;
    // spawn / despawn traffic
    this.spawnT -= dt;
    const mine = g.vehicles.filter((v) => v.role === 'traffic');
    if (this.spawnT <= 0 && mine.length < this.target) {
      this.spawnT = 0.25;
      const cops = mine.filter((v) => v.cruiser).length;
      if (cops < 2 && this.rng() < 0.08 && !(g.police && g.police.heat > 0)) {
        const v = this.spawnOnRoad(focus.x, focus.z, 90, 240, 'patrol');
        if (v) { v.cruiser = true; v.unitNo = 10 + Math.floor(this.rng() * 60); unseatDriver(v); seatDriver(v, { skin: pick(this.rng, [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d]), hair: 0x1a1410, shirt: 0x1d2b44, pants: 0x161b26, shoes: 0x0c0c0c, female: this.rng() < 0.3, hairStyle: 'short', build: 1.05, height: 1, shorts: false, sleeveless: false, cap: 0x141a28 }); v.ai.speedLimit = 12; }
      } else this.spawnOnRoad(focus.x, focus.z, 70, 240);
    }
    for (const v of mine) {
      const d = Math.hypot(v.x - focus.x, v.z - focus.z);
      if (d > 300 || (v.ai && v.ai.blocked > 25 && d > 60)) { g.removeVehicle(v); continue; }
      this.think(v, dt, time);
    }
    this.updateParked();
  }

  think(v, dt, time) {
    const a = v.ai;
    if (!a) return;
    const g = this.g;
    if (v.destroyed || !v.driverModel) { v.phys.setInput(0, 0, 1, 0, true); return; }
    if (v.raceHold) { v.phys.setInput(0, 0, 1, 0, true, true); return; }
    if (a.mood === 'flee') {
      a.speedLimit = 22; a.fleeT -= dt;
      if (a.fleeT <= 0) { a.mood = 'calm'; a.speedLimit = 13; }
    }
    // re-attach if knocked off the road
    const r = a.checkT = (a.checkT || 0) - dt;
    if (r <= 0) {
      a.checkT = 1.5;
      const nr = nearestRoad(g.graph, v.x, v.z);
      if (nr.d > ROAD_HW + 6) { Object.assign(a, attachToRoad(g.graph, v.x, v.z, v.h)); }
    }
    const info = driveRoad(v, a, g.graph, dt, time, g.vehicles, { peds: g.nearPeds, aggressive: a.mood === 'flee', ignoreSignals: a.mood === 'flee' });
    if (info.blocker && info.blocker === g.playerVehicle && a.blocked > 2.5 && Math.random() < dt * 0.6) g.audio && g.audio.horn(v, 0.4);
    if (a.blocked > 6) { // stuck behind something: back up a little (brake at a standstill reverses)
      v.phys.setInput(-0.15, 0, 0.8, 0, true);
      if (a.blocked > 9) a.blocked = 0;
    }
  }

  /** parked cars appear in spots near the player and vanish when far */
  updateParked() {
    const g = this.g, f = g.focus;
    const spots = g.city.parkSpots;
    this._scan = ((this._scan || 0) + 37) % spots.length;
    for (let k = 0; k < 40; k++) {
      const i = (this._scan + k) % spots.length;
      const s = spots[i];
      const d = Math.hypot(s.x - f.x, s.z - f.z);
      const have = this.parked.get(i);
      if (have) {
        if (d > 190) {
          if (have.role === 'parked' && !have.moved) g.removeVehicle(have);
          this.parked.delete(i);
        } else if (have.role !== 'parked' || Math.hypot(have.x - s.x, have.z - s.z) > 3) { have.moved = true; this.parked.delete(i); }
        continue;
      }
      if (d > 150 || d < 30) continue;
      if (g.isVisible && d < 100 && g.isVisible(s.x, s.z)) continue;
      const hash = (i * 2654435761) >>> 0;
      if ((hash % 100) > 58) continue;
      let clear = true;
      for (const o of g.vehicles) if (Math.abs(o.x - s.x) < 4 && Math.abs(o.z - s.z) < 4) { clear = false; break; }
      if (!clear) continue;
      const spec = s.police ? 'patrol' : CIV_SPECS[hash % CIV_SPECS.length];
      const v = new Vehicle(g.scene, spec, s.x, s.z, s.h, { role: 'parked' });
      v.spot = i;
      g.addVehicle(v);
      this.parked.set(i, v);
    }
  }
}

export { CIV_SPECS };
