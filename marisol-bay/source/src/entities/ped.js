// A person in the world: model + simple kinematics + collision against the static city.
import * as THREE from 'three';
import { buildPerson, randomLook, animatePerson } from './personModel.js';
import { takeHuman, giveBack } from './humanModel.js';
import { groundHeight } from '../world/cityBuilder.js';
import { WATER_Y } from '../world/map.js';
import { damp, dampAngle, clamp } from '../util.js';

let nextId = 1;
export const PED_R = 0.32;

/** push a circle out of static boxes and circles */
export function resolveCircle(world, pos, r, maxH = 99) {
  const set = world.query(pos.x - r - 1, pos.x + r + 1, pos.z - r - 1, pos.z + r + 1);
  let hit = false;
  for (const o of set) {
    if (o.box) {
      if (o.h < 0.6 || o.baseOnly || o.h < pos.y + 0.6) continue;
      const cx = clamp(pos.x, o.minX, o.maxX), cz = clamp(pos.z, o.minZ, o.maxZ);
      let dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        hit = true;
        if (d2 < 1e-6) { // inside: push out the shortest way
          const opts = [[o.minX - r - pos.x, 0], [o.maxX + r - pos.x, 0], [0, o.minZ - r - pos.z], [0, o.maxZ + r - pos.z]];
          opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          pos.x += opts[0][0]; pos.z += opts[0][1];
        } else {
          const d = Math.sqrt(d2);
          pos.x += (dx / d) * (r - d); pos.z += (dz / d) * (r - d);
        }
      }
    } else if (o.circle) {
      const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), m = r + o.r;
      if (d < m && d > 1e-6) { hit = true; pos.x += (dx / d) * (m - d); pos.z += (dz / d) * (m - d); }
    }
  }
  return hit;
}

export class Ped {
  constructor(scene, x, z, opts = {}) {
    this.id = nextId++;
    this.scene = scene;
    this.look = opts.look || randomLook(opts.rng || Math.random);
    this.model = buildPerson(this.look);
    scene.add(this.model.group);
    this.pos = new THREE.Vector3(x, groundHeight(x, z), z);
    this.vel = new THREE.Vector3();
    this.h = opts.h ?? Math.random() * Math.PI * 2;
    this.hp = opts.hp ?? 100;
    this.maxHp = this.hp;
    this.state = opts.state || 'walk'; // walk idle run sit lie sunbathe fall dead punch drive swim wave phone flee
    this.anim = 'idle';
    this.role = opts.role || 'civ'; // civ | player | cop | gilt | contact
    this.vehicle = null;
    this.ai = null;
    this.fallT = 0;
    this.punchT = 0;
    this.speedNow = 0;
    this.vy = 0;
    this.onGround = true;
    this.dead = false;
    this.tag = opts.tag || null;
    this.persistent = !!opts.persistent;
    this.panic = 0;
    this.human = null; // detailed body when near the camera (humanModel.js)
    this.sync(0);
  }
  get x() { return this.pos.x; }
  get z() { return this.pos.z; }

  hurt(amount, fromX, fromZ, knock = 4) {
    if (this.dead) return;
    this.hp -= amount;
    const dx = this.pos.x - fromX, dz = this.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
    this.vel.x += (dx / d) * knock; this.vel.z += (dz / d) * knock;
    if (knock > 3 || this.hp <= 0) { this.state = 'fall'; this.fallT = this.hp <= 0 ? 99 : 2.2 + Math.random(); this.vy = knock > 6 ? 3 : 1.5; this.onGround = false; }
    if (this.hp <= 0) { this.dead = true; this.hp = 0; }
    this.panic = 1;
  }

  /** move with desired velocity (world xz), handles collision, gravity, water */
  move(dt, world, wantVx, wantVz, accel = 10) {
    if (this.state === 'fall') {
      this.vel.x = damp(this.vel.x, 0, this.onGround ? 4 : 0.5, dt);
      this.vel.z = damp(this.vel.z, 0, this.onGround ? 4 : 0.5, dt);
    } else {
      this.vel.x = damp(this.vel.x, wantVx, accel, dt);
      this.vel.z = damp(this.vel.z, wantVz, accel, dt);
    }
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    if (world) resolveCircle(world, this.pos, PED_R);
    const gy = groundHeight(this.pos.x, this.pos.z);
    const water = world && world.isWater(this.pos.x, this.pos.z);
    this.inWater = water;
    const floor = water ? WATER_Y - 1.25 : gy;
    if (!this.onGround || this.pos.y > floor + 0.05) {
      this.vy -= 22 * dt;
      this.pos.y += this.vy * dt;
      if (water && this.pos.y < floor) { this.pos.y = floor; this.vy = 0; this.onGround = true; }
      else if (this.pos.y <= floor) { this.pos.y = floor; this.vy = 0; this.onGround = true; }
      else this.onGround = false;
    } else {
      this.pos.y = damp(this.pos.y, floor, 20, dt);
      this.onGround = true;
    }
    this.speedNow = Math.hypot(this.vel.x, this.vel.z);
  }

  jump() { if (this.onGround && !this.inWater) { this.vy = 6.2; this.onGround = false; this.pos.y += 0.02; } }

  sync(dt, camDist = 0) {
    const g = this.model.group;
    g.position.copy(this.pos);
    g.rotation.y = this.h;
    if (!dt) return;
    // skip animation far away (cheap LOD)
    if (camDist > 120 && (this.id + Math.floor(performance.now() / 50)) % 4) return;
    let st = this.state, k = 0;
    if (st === 'fall') st = this.onGround ? 'lie' : 'fall';
    else if (st === 'dead') st = 'lie';
    else if (this.inWater) st = 'swim';
    else if (st === 'walk' || st === 'run' || st === 'flee') st = this.speedNow < 0.3 ? 'idle' : this.speedNow > 3.2 ? 'run' : 'walk';
    else if (st === 'punch') k = this.punchT;
    if (!this.onGround && this.state !== 'fall' && !this.inWater) st = 'fall';
    if (this.human) this.human.animate(st, this.speedNow, dt, k);
    else animatePerson(this.model, st, this.speedNow, dt, k);
    this.anim = st;
  }

  face(dx, dz, dt, rate = 10) {
    if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    this.h = dampAngle(this.h, Math.atan2(dx, dz), rate, dt);
  }

  /** swap between the detailed body and the simple figure */
  setDetailed(on) {
    if (on && !this.human) {
      const h = takeHuman(this.look);
      if (!h) return false;
      this.human = h;
      this.model.group.add(h.group);
      this.model.mesh.visible = false;
      h.animate(this.anim || 'idle', this.speedNow, 0.016);
    } else if (!on && this.human) {
      giveBack(this.human);
      this.human = null;
      this.model.mesh.visible = true;
    }
    return true;
  }

  dispose() {
    this.setDetailed(false);
    this.scene.remove(this.model.group);
    this.model.mesh.geometry.dispose();
  }
}
