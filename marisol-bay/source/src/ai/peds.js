// Pedestrians: sidewalk walkers, people at the beach, on benches, at the pool party and
// club line at night. They react to danger, and some report crimes to the police.
import { Ped } from '../entities/ped.js';
import { randomLook } from '../entities/personModel.js';
import { sidewalkLoops, SHORE_X, CAUSEWAY } from '../world/map.js';
import { mulberry32, pick, range, clamp } from '../util.js';

const BEACH_X0 = 440, BEACH_X1 = SHORE_X - 4;

export class Peds {
  constructor(game) {
    this.g = game;
    this.list = [];
    this.loops = sidewalkLoops();
    this.rng = mulberry32(7);
    this.target = game.quality.peds;
    this.spawnT = 0;
    this.scenarios = this.buildScenarios();
    this.busy = new Set();
  }

  /** fixed spots where people hang out: loungers, benches, volleyball, shop doors, party spots */
  buildScenarios() {
    const out = [];
    const props = this.g.city.props;
    for (const p of props) {
      if (p.type === 'lounger') out.push({ x: p.x, z: p.z, h: (p.rot || 0) + Math.PI / 2, state: 'sunbathe', beach: true });
      if (p.type === 'umbrella' && this.rng() < 0.35) out.push({ x: p.x + 1.2, z: p.z + 0.5, h: Math.PI / 2, state: 'sunbathe', beach: true });
      if (p.type === 'umbrella' && this.rng() < 0.15) out.push({ x: p.x - 0.8, z: p.z - 0.8, h: Math.PI / 2 + 0.6, state: 'sit', beach: true });
      if (p.type === 'bench') out.push({ x: p.x, z: p.z, h: p.rot || 0, state: 'sit' });
      if (p.type === 'volley') for (const s of [-1, 1]) for (const k of [-1, 1]) out.push({ x: p.x + s * 4, z: p.z + k * 2, h: s > 0 ? -Math.PI / 2 : Math.PI / 2, state: 'wave', beach: true });
      if (p.type === 'fountain') for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; out.push({ x: p.x + Math.cos(a) * 7, z: p.z + Math.sin(a) * 7, h: Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI, state: k % 2 ? 'phone' : 'talk' }); }
    }
    // people standing in the shallows and walking along the waterline
    for (let z = -500; z < 500; z += 23) if (Math.abs(z - CAUSEWAY.z) > 20) out.push({ x: SHORE_X - 1 + this.rng() * 3, z: z + this.rng() * 8, h: Math.PI / 2 + range(this.rng, -1, 1), state: 'idle', beach: true, wade: true });
    // party spots come from the game (pool party, club line) once interiors register them
    for (const s of this.g.partySpots || []) out.push(s);
    return out;
  }

  spawnWalker(fx, fz) {
    const rng = this.rng;
    for (let t = 0; t < 12; t++) {
      const L = this.loops[Math.floor(rng() * this.loops.length)];
      const side = Math.floor(rng() * 4), u = rng();
      let x, z;
      if (side === 0) { x = L.minX + (L.maxX - L.minX) * u; z = L.minZ; }
      else if (side === 1) { x = L.maxX; z = L.minZ + (L.maxZ - L.minZ) * u; }
      else if (side === 2) { x = L.maxX - (L.maxX - L.minX) * u; z = L.maxZ; }
      else { x = L.minX; z = L.maxZ - (L.maxZ - L.minZ) * u; }
      const d = Math.hypot(x - fx, z - fz);
      if (d < 30 || d > 120) continue;
      if (this.g.isVisible && d < 60 && this.g.isVisible(x, z)) continue;
      const p = new Ped(this.g.scene, x, z, { rng });
      p.ai = { kind: 'walk', loop: L, side, dir: rng() < 0.5 ? 1 : -1, speed: range(rng, 1.15, 1.6), pauseT: 0, lane: range(rng, -0.7, 0.7) };
      this.add(p);
      return p;
    }
    return null;
  }

  spawnScenario(fx, fz) {
    const night = this.g.env ? this.g.env.night : 0;
    for (let t = 0; t < 10; t++) {
      const s = this.scenarios[Math.floor(this.rng() * this.scenarios.length)];
      if (!s || this.busy.has(s)) continue;
      if (s.beach && night > 0.55) continue;
      if (s.night && night < 0.45) continue;
      const d = Math.hypot(s.x - fx, s.z - fz);
      if (d < 20 || d > 110) continue;
      const look = randomLook(this.rng);
      if (s.beach) { look.shirt = look.skin; look.shorts = true; look.sleeveless = true; look.shoes = look.skin; }
      if (s.party) { look.shorts = this.rng() < 0.3; }
      const p = new Ped(this.g.scene, s.x, s.z, { look, h: s.h, state: s.state });
      p.ai = { kind: 'scene', spot: s, base: s.state, wanderT: range(this.rng, 20, 80) };
      if (s.state === 'sunbathe' || s.state === 'sit') p.pos.y += 0.0;
      this.busy.add(s);
      this.add(p);
      return p;
    }
    return null;
  }

  add(p) { this.list.push(p); this.g.peds.push(p); }
  remove(p) {
    if (p.ai && p.ai.spot) this.busy.delete(p.ai.spot);
    this.list.splice(this.list.indexOf(p), 1);
    const i = this.g.peds.indexOf(p); if (i >= 0) this.g.peds.splice(i, 1);
    p.dispose();
  }

  update(dt) {
    const g = this.g, f = g.focus;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.list.length < this.target) {
      this.spawnT = 0.12;
      if (this.rng() < 0.55) this.spawnWalker(f.x, f.z); else this.spawnScenario(f.x, f.z);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if ((d > 160 || (p.dead && p.deadT > 30 && d > 40)) && !p.persistent) { this.remove(p); continue; }
      this.think(p, dt, d);
    }
  }

  think(p, dt, camD) {
    const a = p.ai, g = this.g;
    if (p.dead) { p.deadT = (p.deadT || 0) + dt; p.move(dt, g.world, 0, 0); return; }
    if (p.state === 'fall') {
      p.fallT -= dt;
      p.move(dt, g.world, 0, 0);
      if (p.fallT <= 0 && p.onGround) { p.state = 'run'; if (a.kind !== 'hostile' && a.kind !== 'custom') { a.kind = 'flee'; a.fleeT = 8; } }
      return;
    }
    // danger: being near a fight, a gunshot, a speeding car or a wreck
    const danger = g.dangerNear(p.x, p.z);
    if (danger && a.kind !== 'flee' && a.kind !== 'hostile' && a.kind !== 'custom') {
      a.prev = a.kind === 'flee' ? a.prev : { ...a };
      a.kind = 'flee'; a.fleeT = 6 + Math.random() * 6; a.fromX = danger.x; a.fromZ = danger.z;
      if (a.spot) { this.busy.delete(a.spot); a.spot = null; }
      if (danger.crime && Math.random() < 0.35) g.reportCrime && g.reportCrime(p, danger);
      if (Math.random() < 0.5) g.audio && g.audio.scream(p);
    }
    if (a.kind === 'walk') this.walk(p, a, dt);
    else if (a.kind === 'scene') {
      p.state = a.base;
      p.move(dt, null, 0, 0);
      if (a.spot.wade) { p.pos.y = -0.35; }
      a.wanderT -= dt;
      if (a.wanderT <= 0 && !a.spot.party) {
        // get up and walk off along the beach or sidewalk
        this.busy.delete(a.spot);
        p.state = 'walk';
        p.ai = { kind: 'stroll', tx: a.spot.beach ? range(this.rng, BEACH_X0, BEACH_X1 - 6) : p.x + range(this.rng, -30, 30), tz: p.z + range(this.rng, -60, 60), speed: 1.2 };
      }
    } else if (a.kind === 'stroll') {
      const dx = a.tx - p.x, dz = a.tz - p.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d < 1) { a.tx = p.x + range(this.rng, -20, 20); a.tz = p.z + range(this.rng, -40, 40); if (a.tx > BEACH_X1 - 4) a.tx = BEACH_X1 - 6; }
      p.state = 'walk';
      if (d < 1) { p.move(dt, g.world, 0, 0); } else { p.move(dt, g.world, dx / d * a.speed, dz / d * a.speed, 6); p.face(dx, dz, dt, 5); }
    } else if (a.kind === 'flee') {
      a.fleeT -= dt;
      let dx = p.x - (a.fromX ?? p.x), dz = p.z - (a.fromZ ?? p.z);
      if (dx * dx + dz * dz < 1e-4) { const r = Math.random() * Math.PI * 2; dx = Math.sin(r); dz = Math.cos(r); a.fromX = p.x - dx; a.fromZ = p.z - dz; }
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      p.state = 'run';
      p.move(dt, g.world, dx * 5.2, dz * 5.2, 6);
      p.face(dx, dz, dt, 8);
      if (a.fleeT <= 0) { p.state = 'walk'; p.ai = { kind: 'stroll', tx: p.x + dx * 30, tz: p.z + dz * 30, speed: 1.4 }; }
    } else if (a.kind === 'hostile') {
      g.hostileThink && g.hostileThink(p, dt);
    } else if (a.kind === 'custom') {
      a.fn(p, dt);
    }
  }

  walk(p, a, dt) {
    const L = a.loop;
    const corners = [[L.minX, L.minZ], [L.maxX, L.minZ], [L.maxX, L.maxZ], [L.minX, L.maxZ]];
    if (a.pauseT > 0) { a.pauseT -= dt; p.state = a.pauseState || 'idle'; p.move(dt, this.g.world, 0, 0); return; }
    // current segment: side k goes from corner k to k+1 (dir 1) or reverse
    const k = a.side;
    const tgt = a.dir > 0 ? corners[(k + 1) % 4] : corners[k];
    let dx = tgt[0] - p.x, dz = tgt[1] - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.8) {
      a.side = a.dir > 0 ? (k + 1) % 4 : (k + 3) % 4;
      if (this.rng() < 0.12) { a.pauseT = range(this.rng, 3, 12); a.pauseState = pick(this.rng, ['idle', 'phone', 'phone', 'talk']); }
      if (this.rng() < 0.08) a.dir = -a.dir;
      return;
    }
    dx /= d; dz /= d;
    // keep to one side of the sidewalk
    const ox = -dz * a.lane * 0.6, oz = dx * a.lane * 0.6;
    const vx = dx * a.speed, vz = dz * a.speed;
    // avoid other walkers in front
    let slow = 1;
    for (const o of this.g.nearPeds) {
      if (o === p) continue;
      const rx = o.x - p.x, rz = o.z - p.z;
      const ahead = rx * dx + rz * dz;
      if (ahead > 0 && ahead < 1.6 && Math.abs(rx * dz - rz * dx) < 0.6) slow = 0.3;
    }
    p.state = 'walk';
    p.move(dt, this.g.world, vx * slow + ox * 0.3, vz * slow + oz * 0.3, 6);
    p.face(dx, dz, dt, 6);
  }
}

export function clampBeach(x) { return clamp(x, BEACH_X0, BEACH_X1); }
