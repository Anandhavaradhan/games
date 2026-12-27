// A car in the world: physics + model + lights + damage, plus who is driving it.
import * as THREE from 'three';
import { VehiclePhysics, BoatPhysics, SPECS } from './vehiclePhysics.js';
import { WATER_Y } from '../world/map.js';
import { buildCarModel, burnCar, PAINTS } from './carModel.js';
import { groundHeight } from '../world/cityBuilder.js';
import { damp, clamp } from '../util.js';

let nextId = 1;

export class Vehicle {
  constructor(scene, specId, x, z, h, opts = {}) {
    this.id = nextId++;
    this.scene = scene;
    this.specId = specId;
    this.spec = SPECS[specId];
    this.water = !!this.spec.water;
    this.phys = this.water ? new BoatPhysics(specId, x, z, h) : new VehiclePhysics(specId, x, z, h);
    this.color = opts.color ?? PAINTS[Math.floor(Math.random() * PAINTS.length)];
    this.model = buildCarModel(specId, this.color);
    scene.add(this.model.root);
    this.role = opts.role || 'parked'; // parked | traffic | police | hostile | player | mission | wreck
    this.driver = null; // Ped or 'player'
    this.locked = opts.locked ?? (this.role === 'parked');
    this.y = groundHeight(x, z);
    this.pitch = 0; this.roll = 0;
    this.destroyed = false;
    this.burnT = 0;
    this.siren = false;
    this.lightsOn = false;
    this.alarmT = 0;
    this.ai = null;
    this.tag = opts.tag || null; // mission marker name
    this.persistent = !!opts.persistent;
    this.lastHitBy = null;
    this.damageSmokeT = 0;
    this.skidT = 0;
    this.sinking = 0;
    this.sync(0, 0, 0);
  }
  get x() { return this.phys.x; }
  get z() { return this.phys.z; }
  get h() { return this.phys.h; }
  get speed() { return this.phys.speed; }
  get hp() { return this.phys.hp; }
  set hp(v) { this.phys.hp = v; }

  damage(amount, fx) {
    if (this.destroyed) return;
    this.phys.hp = Math.max(0, this.phys.hp - amount);
    if (this.phys.hp <= 0 && this.burnT === 0) this.burnT = 0.001; // catch fire
  }

  destroy(fx) {
    if (this.destroyed) return;
    this.destroyed = true;
    this.role = 'wreck';
    burnCar(this.model);
    if (fx) fx.explode(this.x, this.y, this.z);
    this.phys.vx *= 0.3; this.phys.vz *= 0.3;
    this.phys.hp = 0;
    // a burnt-out car rolls to a stop: no engine, wheels dragging
    this.phys.setInput(0, 0, 1, 1, true, true);
  }

  /** visual sync; night 0..1, fx effects, dt */
  sync(dt, night, time, fx) {
    const p = this.phys, m = this.model;
    const gy = this.water ? WATER_Y - 0.25 + Math.sin(time * 1.3 + this.id) * 0.06 : groundHeight(p.x, p.z);
    this.y = dt ? damp(this.y, gy, 18, dt) : gy;
    if (this.sinking > 0) this.y -= this.sinking;
    m.root.position.set(p.x, this.y, p.z);
    m.root.rotation.y = p.h;
    // body motion from accelerations
    const tp = clamp(-p.ax * 0.006, -0.06, 0.06);
    // cars roll out of a turn; a motorbike leans into it
    if (m.water) { m.body.rotation.set(clamp(-p.forwardSpeed * 0.012, -0.22, 0) + Math.sin(time * 1.7 + this.id) * 0.03, 0, clamp(-p.ay * 0.03, -0.35, 0.35) + Math.sin(time * 1.1 + this.id * 3) * 0.03); }
    const tr = m.bike ? clamp(-Math.atan2(p.ay, 9.81) * 1.1, -0.75, 0.75) : clamp(p.ay * 0.007, -0.07, 0.07);
    this.pitch = dt ? damp(this.pitch, tp, 8, dt) : tp;
    this.roll = dt ? damp(this.roll, tr, m.bike ? 5 : 8, dt) : tr;
    if (!m.water) m.body.rotation.set(m.bike ? this.pitch * 0.4 : this.pitch, 0, this.roll);
    if (m.bike) m.body.position.y = 0;
    if (!m.bike) m.body.position.y = Math.sin(time * 9 + this.id) * 0.004 * Math.min(1, p.speed / 10);
    for (const w of m.wheels) {
      if (w.front) w.pivot.rotation.y = p.steerAngle;
      w.spin.rotation.x = p.wheelAngle;
    }
    // lights
    const on = !this.destroyed && (this.driver || this.role === 'traffic' || this.role === 'police' || this.role === 'hostile') && night > 0.25;
    this.lightsOn = on;
    m.head.material.emissiveIntensity = this.destroyed ? 0 : on ? 3.2 : 0.15;
    const braking = !this.destroyed && p.brake > 0.1 && p.forwardSpeed > 0.5;
    m.tail.material.emissiveIntensity = this.destroyed ? 0 : braking ? 4 : on ? 1.4 : 0.25;
    if (m.lightbar) {
      const f = this.siren ? (Math.sin(time * 22) > 0 ? 1 : 0) : 0;
      m.lightbar.material.emissiveIntensity = this.siren ? 3.5 : 0;
      m.lightbar.material.emissive.setRGB(f ? 1 : 0.15, 0.1, f ? 0.15 : 1);
    }
    if (m.cabSign) m.cabSign.material.emissiveIntensity = on ? 1.6 : 0.2;
    // damage smoke and fire
    if (fx && dt) {
      if (!this.destroyed && p.hp < 45) {
        this.damageSmokeT -= dt;
        if (this.damageSmokeT <= 0) {
          this.damageSmokeT = p.hp < 20 ? 0.06 : 0.18;
          const sh = Math.sin(p.h), ch = Math.cos(p.h);
          fx.smoke(p.x + sh * this.spec.len * 0.38, this.y + this.spec.hgt * 0.7, p.z + ch * this.spec.len * 0.38, p.hp < 20 ? 0.12 : 0.55, 0.8);
        }
      }
      if (this.burnT > 0 && !this.destroyed) {
        this.burnT += dt;
        if (Math.random() < 0.5) fx.fire(p.x + Math.sin(p.h) * 1.4, this.y + 1, p.z + Math.cos(p.h) * 1.4);
        if (this.burnT > 4.5) this.destroy(fx);
      } else if (this.destroyed && this.burnT < 25) {
        this.burnT += dt;
        if (Math.random() < 0.35) fx.smoke(p.x, this.y + 1.4, p.z, 0.08, 1.6);
        if (this.burnT < 9 && Math.random() < 0.4) fx.fire(p.x, this.y + 0.8, p.z);
      }
    }
  }

  dispose() {
    this.scene.remove(this.model.root);
    this.model.head.material.dispose();
    this.model.tail.material.dispose();
    if (this.model.lightbar) this.model.lightbar.material.dispose();
    if (this.model.cabSign) this.model.cabSign.material.dispose();
    if (this.driverModel) this.model.root.remove(this.driverModel);
  }

  /** seat position in world for entering/exiting (driver door side, the car's left) */
  doorPoint(out = new THREE.Vector3()) {
    const p = this.phys;
    const sx = Math.cos(p.h), sz = -Math.sin(p.h);
    return out.set(p.x + sx * (this.spec.wid / 2 + 0.7) + Math.sin(p.h) * 0.3, 0, p.z + sz * (this.spec.wid / 2 + 0.7) + Math.cos(p.h) * 0.3);
  }
}
