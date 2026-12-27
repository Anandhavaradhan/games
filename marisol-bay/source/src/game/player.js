// The player: Rae Calder on foot (walk, run, jump, swim, punch, aim and shoot) and in any
// vehicle (enter, carjack, break into parked cars, drive, bail out).
import * as THREE from 'three';
import { Ped } from '../entities/ped.js';
import { seatDriver, unseatDriver } from '../ai/traffic.js';
import { clamp, damp, wrapAngle } from '../util.js';

export const RAE_LOOK = { skin: 0xc68e62, hair: 0x2b1b12, shirt: 0xe9e4d8, pants: 0x2f3b4a, shoes: 0xf2f2f2, female: true, hairStyle: 'bun', build: 1.0, height: 0.98, shorts: false, sleeveless: true, cap: 0 };

export class Player {
  constructor(game, x, z, h) {
    this.g = game;
    this.ped = new Ped(game.scene, x, z, { look: RAE_LOOK, role: 'player', h, hp: 100 });
    this.ped.persistent = true;
    this.ped.state = 'idle';
    game.peds.push(this.ped);
    this.vehicle = null;
    this.stamina = 1;
    this.weapon = 'fists'; // fists | pistol
    this.hasPistol = false;
    this.ammo = 0;
    this.aiming = false;
    this.enterT = 0;
    this.enterTarget = null;
    this.punchCd = 0;
    this.fireCd = 0;
    this.armor = 0;
    this.lastCrimeT = 0;
    this.camYaw = h + Math.PI;
    this.dead = false;
  }
  get x() { return this.vehicle ? this.vehicle.x : this.ped.x; }
  get z() { return this.vehicle ? this.vehicle.z : this.ped.z; }
  get y() { return this.vehicle ? this.vehicle.y : this.ped.pos.y; }
  get hp() { return this.ped.hp; }

  hurt(amount, fx, fz, knock = 2) {
    if (this.dead || this.g.cutscene) return;
    if (this.armor > 0) { const a = Math.min(this.armor, amount * 0.7); this.armor -= a; amount -= a; }
    if (this.vehicle) { this.ped.hp -= amount * 0.5; }
    else this.ped.hurt(amount, fx, fz, knock);
    this.g.hud && this.g.hud.hurtFlash();
    if (this.ped.hp <= 0) { this.ped.hp = 0; this.g.wasted(); }
  }

  update(dt, input, camYaw) {
    if (this.dead) return;
    if (this.vehicle) this.drive(dt, input);
    else this.onFoot(dt, input, camYaw);
    // slow health regen up to half
    if (this.ped.hp < 50 && this.ped.hp > 0) this.ped.hp = Math.min(50, this.ped.hp + dt * 1.5);
  }

  // ---------------- on foot ----------------
  onFoot(dt, s, camYaw) {
    const p = this.ped, g = this.g;
    this.punchCd -= dt; this.fireCd -= dt;
    if (s.weapon && this.hasPistol) { this.weapon = this.weapon === 'fists' ? 'pistol' : 'fists'; g.hud && g.hud.toast(this.weapon === 'pistol' ? 'Pistol' : 'Fists'); }
    if (this.enterTarget) { this.enterStep(dt, s); return; }
    if (p.state === 'fall') {
      p.fallT -= dt;
      p.move(dt, g.world, 0, 0);
      if (p.fallT <= 0 && p.onGround && !p.dead) p.state = 'idle';
      return;
    }
    // movement relative to the camera
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw); // camera forward on ground
    const rx = -fz, rz = fx; // camera right
    let mx = s.moveX, my = s.moveY;
    const mag = Math.min(1, Math.hypot(mx, my));
    let dx = fx * my + rx * mx, dz = fz * my + rz * mx;
    const dl = Math.hypot(dx, dz);
    if (dl > 0) { dx /= dl; dz /= dl; }
    const sprinting = s.sprint && mag > 0.3 && this.stamina > 0.05 && !p.inWater;
    this.stamina = clamp(this.stamina + (sprinting ? -dt * 0.09 : dt * 0.15), 0, 1);
    this.aiming = (s.aim || this.weapon === 'pistol' && s.fireHeld) && !p.inWater;
    let speed = p.inWater ? 1.6 + (sprinting ? 0.9 : 0) : sprinting ? 6.6 : mag > 0.65 ? 3.6 : 1.7 * mag / 0.65;
    if (this.aiming) speed = Math.min(speed, 2.2);
    p.move(dt, g.world, dx * speed * (mag > 0.05 ? 1 : 0), dz * speed * (mag > 0.05 ? 1 : 0), p.inWater ? 3 : 11);
    if (this.aiming) p.face(fx, fz, dt, 18);
    else if (mag > 0.05) p.face(dx, dz, dt, 11);
    if (s.jump) p.jump();
    // state for animation
    if (this.punchT > 0) { this.punchT -= dt * 2.4; p.state = 'punch'; p.punchT = 1 - this.punchT; }
    else if (this.aiming && this.weapon === 'pistol') p.state = 'aim';
    else p.state = 'walk';
    // attack
    if (s.fire && !p.inWater) {
      if (this.weapon === 'pistol' && this.aiming) this.shoot();
      else if (this.punchCd <= 0) this.punch();
    }
    // enter a vehicle
    if (s.action) {
      if (!(g.interact && g.interact(this))) {
        const v = this.nearestVehicle(4.5);
        if (v) this.beginEnter(v);
      }
    }
    if (mag > 0.05 || s.fire || this.aiming) this.dancing = false;
    if (this.dancing && this.punchT <= 0) p.state = 'dance';
  }

  punch() {
    const p = this.ped, g = this.g;
    this.punchCd = 0.45;
    this.punchT = 1;
    g.audio && g.audio.whoosh();
    setTimeout(() => {
      const fx = Math.sin(p.h), fz = Math.cos(p.h);
      if (g.onPunch && g.onPunch(p)) return;
      for (const o of g.peds) {
        if (o === p || o.dead || o.vehicle) continue;
        const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
        if (d > 1.5 || (dx * fx + dz * fz) / (d || 1) < 0.5) continue;
        o.hurt(o.role === 'cop' ? 14 : 18, p.x, p.z, 3.5 + Math.random() * 2);
        g.audio && g.audio.punch();
        g.crimeAt(p.x, p.z, o.role === 'cop' ? 2 : 1, 'assault');
        if (o.ai && o.ai.kind !== 'cop' && o.ai.kind !== 'hostile' && Math.random() < 0.25 && !o.dead && o.role === 'civ') { o.ai.kind = 'fightback'; }
        g.onPedHit && g.onPedHit(o);
        break;
      }
      // punching a car: dents it a little and sets off parked car alarms
      for (const v of g.vehicles) {
        const dx = v.x - p.x, dz = v.z - p.z;
        if (Math.hypot(dx, dz) < v.spec.len / 2 + 0.8 && (dx * fx + dz * fz) > 0) { v.damage(1); if (v.role === 'parked') v.alarmT = 8; break; }
      }
    }, 140);
  }

  shoot() {
    const g = this.g;
    if (this.fireCd > 0) return;
    if (this.ammo <= 0) { g.hud && g.hud.toast('Out of ammo'); g.audio && g.audio.click(); this.fireCd = 0.3; return; }
    this.fireCd = 0.28;
    this.ammo--;
    g.combat.playerShoot(this);
  }

  nearestVehicle(r) {
    let best = null, bd = r;
    for (const v of this.g.vehicles) {
      if (v.destroyed) continue;
      if (v.water && !this.ped.inWater && Math.hypot(v.x - this.ped.x, v.z - this.ped.z) > 4) continue;
      const d = Math.hypot(v.x - this.ped.x, v.z - this.ped.z) - (v.spec.len * 0.35);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  beginEnter(v) {
    this.enterTarget = v;
    this.enterT = 0;
    this.enterPhase = 'walk';
  }

  enterStep(dt, s) {
    const v = this.enterTarget, p = this.ped, g = this.g;
    if (!v || v.destroyed || s.moveX * s.moveX + s.moveY * s.moveY > 0.6 && this.enterPhase === 'walk') { this.enterTarget = null; return; }
    const door = v.doorPoint(new THREE.Vector3());
    if (v.model.bike || v.water) door.set(v.x + Math.cos(v.h) * 1.0, 0, v.z - Math.sin(v.h) * 1.0);
    const dx = door.x - p.x, dz = door.z - p.z, d = Math.hypot(dx, dz);
    this.enterT += dt;
    if (this.enterPhase === 'walk') {
      if (d > 0.5 && this.enterT < 2.5) { p.state = 'walk'; p.move(dt, v.water ? null : g.world, dx / d * 3.4, dz / d * 3.4, 12); p.face(dx, dz, dt, 12); return; }
      this.enterPhase = 'open'; this.enterT = 0;
      if (v.driver === 'npc') { this.carjack(v); }
      else if (v.locked && v.role === 'parked') { this.enterPhase = 'break'; g.audio && g.audio.glass(); v.alarmT = 12; g.crimeAt(v.x, v.z, 0.5, 'theft'); }
    }
    p.face(Math.sin(v.h + Math.PI / 2), Math.cos(v.h + Math.PI / 2), dt, 12);
    p.move(dt, null, 0, 0);
    p.state = 'idle';
    const need = this.enterPhase === 'break' ? 1.1 : 0.45;
    if (this.enterT > need) this.getIn(v);
  }

  carjack(v) {
    const g = this.g;
    const look = v.driverLook;
    unseatDriver(v);
    v.driver = null;
    const door = v.doorPoint(new THREE.Vector3());
    const victim = g.spawnPed(door.x + Math.cos(v.h) * 0.6, door.z - Math.sin(v.h) * 0.6, look);
    victim.hurt(0, v.x, v.z, 5);
    victim.state = 'fall'; victim.fallT = 1.6;
    if (v.role === 'police') g.crimeAt(v.x, v.z, 2, 'carjack');
    else g.crimeAt(v.x, v.z, 1, 'carjack');
    g.audio && g.audio.scream(victim);
  }

  getIn(v) {
    const g = this.g;
    this.enterTarget = null;
    this.vehicle = v;
    v.driver = 'player';
    v.locked = false;
    if (v.role === 'parked' || v.role === 'traffic') v.role = 'player';
    if (v.role === 'police') { v.role = 'player'; v.stolenPolice = true; }
    v.ai = null;
    this.ped.model.group.visible = false;
    this.ped.vehicle = v;
    const pm = seatDriver(v, this.ped.look);
    v.playerSeat = pm;
    g.onEnterVehicle && g.onEnterVehicle(v);
  }

  exit(bail = false) {
    const v = this.vehicle, g = this.g;
    if (!v) return;
    unseatDriver(v);
    v.driver = null;
    v.phys.setInput(0, 0, bail ? 0 : 1, bail ? 0 : 1);
    const door = v.doorPoint(new THREE.Vector3());
    if (v.model.bike || v.water) door.set(v.x + Math.cos(v.h) * 1.1, 0, v.z - Math.sin(v.h) * 1.1);
    const p = this.ped;
    p.pos.set(door.x, v.y + 0.2, door.z);
    p.vel.set(bail ? v.phys.vx * 0.6 : 0, 0, bail ? v.phys.vz * 0.6 : 0);
    if (g.world && !v.water) { const r = g.world.query(p.pos.x - 1, p.pos.x + 1, p.pos.z - 1, p.pos.z + 1); if (r.size) { p.pos.x = v.x; p.pos.z = v.z; } }
    p.h = v.h;
    p.vehicle = null;
    p.model.group.visible = true;
    p.onGround = false;
    if (bail) { p.state = 'fall'; p.fallT = 1.2; p.hurt(Math.min(25, v.speed * 0.8), v.x - v.phys.vx, v.z - v.phys.vz, 0); }
    this.vehicle = null;
    g.onExitVehicle && g.onExitVehicle(v);
  }

  // ---------------- driving ----------------
  drive(dt, s) {
    const v = this.vehicle, g = this.g;
    if (v.destroyed) { this.exit(true); return; }
    v.phys.setInput(s.steer, s.throttle, s.brake, s.handbrake, false, false);
    if (s.horn) g.audio && g.audio.horn(v, 1);
    if (s.action && !(v.speed < 3 && g.activities && g.activities.tryUse(this))) this.exit(v.speed > 7);
    if (v.water && !g.world.isWater(v.x + Math.sin(v.h) * v.spec.len * 0.5, v.z + Math.cos(v.h) * v.spec.len * 0.5)) {
      // ran aground
      v.phys.vx *= 0.8; v.phys.vz *= 0.8;
    }
  }
}

export { wrapAngle, damp };
