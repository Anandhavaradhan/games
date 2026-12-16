import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Vehicle } from './Vehicle';
import { CarModel } from './CarModel';
import { DamageState, packDamage, packParts } from './Damage';
import { carById, performanceIndex, DEFAULT_CAR, type CarDef } from './cars';
import type { Track } from './Track';
import { clamp } from '../lib/math';

export interface AIObstacle {
  pos: THREE.Vector3;
  progress: number;
}

export interface AIStyle {
  color: string;
  accent: string;
  car: string;
  pace: number;
  lane: number;
  /** Race number on the livery. */
  num?: number;
}

/** The power-to-weight every computer car is trimmed to, relative to the player's car. */
export function balanceFor(def: CarDef, ref: CarDef) {
  return {
    power: clamp(performanceIndex(ref) / performanceIndex(def), 0.75, 1.3),
    // the corner speeds come from the circuit's speed profile, worked out for
    // the Apex GT's tyres, so every computer car gets that grip
    grip: DEFAULT_CAR.phys.grip / def.phys.grip,
  };
}

export class AIDriver {
  readonly vehicle: Vehicle;
  readonly model: CarModel;
  readonly id: string;
  readonly name: string;
  lap = 0;
  nextCp = 0;
  finished = false;
  finishTime = 0;
  bestLap = 0;
  s = 0;
  lastS = 0;
  lapStart = 0;
  private stuck = 0;
  private wheelTimer = 0;
  lastAlpha = 0;
  lastSteer = 0;
  lastTarget = new THREE.Vector3();
  braking = false;
  throttleOut = 0;
  brakeHeat = 0;
  readonly damage: DamageState;
  readonly def: CarDef;
  private hint = -1;
  /** Driver character: pace (share of the limit) and preferred lane. */
  private pace: number;
  private laneBias: number;

  constructor(
    world: CANNON.World,
    id: string,
    name: string,
    spawn: { pos: THREE.Vector3; yaw: number },
    style: AIStyle,
    ref: CarDef = DEFAULT_CAR,
  ) {
    this.id = id;
    this.name = name;
    this.pace = style.pace;
    this.laneBias = style.lane;
    this.def = carById(style.car);
    this.vehicle = new Vehicle(world, new CANNON.Vec3(spawn.pos.x, spawn.pos.y, spawn.pos.z), spawn.yaw, this.def);
    const bal = balanceFor(this.def, ref);
    this.vehicle.powerTrim = bal.power;
    this.vehicle.gripTrim = bal.grip;
    this.damage = new DamageState(this.def, id.length * 97 + id.charCodeAt(3));
    this.model = new CarModel(style.color, style.accent, { castShadow: true, def: this.def, number: style.num, driver: name });
    this.model.group.position.copy(spawn.pos);
    this.model.group.quaternion.setFromEuler(new THREE.Euler(0, spawn.yaw, 0));
  }

  reset(spawn: { pos: THREE.Vector3; yaw: number }) {
    this.lap = 0;
    this.nextCp = 0;
    this.finished = false;
    this.finishTime = 0;
    this.bestLap = 0;
    this.s = 0;
    this.lastS = 0;
    this.hint = -1;
    this.damage.reset();
    this.model.repair();
    this.brakeHeat = 0;
    this.vehicle.reset(new CANNON.Vec3(spawn.pos.x, spawn.pos.y, spawn.pos.z), spawn.yaw);
    this.model.group.position.copy(spawn.pos);
    this.model.group.quaternion.setFromEuler(new THREE.Euler(0, spawn.yaw, 0));
  }

  get progress() {
    return this.lap + this.s;
  }

  get speedKmh() {
    return this.vehicle.speedKmh;
  }

  update(
    dt: number,
    track: Track,
    obstacles: AIObstacle[],
    playerProgress: number | null,
    difficulty: number,
    frozen = false,
    raceStart = 0,
  ) {
    if (frozen) {
      this.vehicle.update(dt, { throttle: 0, brake: 1, steer: 0, handbrake: true, nitro: false, hold: true });
      this.syncModel(dt);
      return;
    }
    if (this.finished) {
      this.vehicle.update(dt, { throttle: 0, brake: 0.4, steer: 0, handbrake: false, nitro: false, hold: true });
      this.syncModel(dt);
      return;
    }
    const pos = this.vehicle.position;
    const here = new THREE.Vector3(pos.x, pos.y, pos.z);
    const near = track.nearest(here, this.hint);
    this.hint = near.index;
    this.s = near.s;
    const speed = this.vehicle.speed;
    const N = track.samples.length;

    // checkpoints + lap detection, mirroring the player's rules
    for (let i = 0; i < 3; i++) {
      if (this.nextCp === i && Math.abs(this.s - track.checkpoints[i]) < 0.022) this.nextCp = i + 1;
    }
    if (this.lastS > 0.9 && this.s < 0.1 && this.nextCp >= 3) {
      const now = Date.now();
      const lapTime = now - (this.lapStart || raceStart || now);
      if (lapTime > 0 && (!this.bestLap || lapTime < this.bestLap)) this.bestLap = lapTime;
      this.lapStart = now;
      this.lap++;
      this.nextCp = 0;
      if (this.lap >= 3 && !this.finished) {
        this.finished = true;
        this.finishTime = Math.max(1, Date.now() - raceStart);
      }
    }
    this.lastS = this.s;

    if (Math.abs(near.lateral) > track.halfWidth + 6 || speed < 2) this.stuck += dt;
    else this.stuck = 0;
    if (this.stuck > 3) {
      const f = track.frame(this.s + 0.004);
      this.vehicle.reset(new CANNON.Vec3(f.p.x, 0.9, f.p.z), Math.atan2(f.t.x, f.t.z));
      this.hint = -1;
      this.stuck = 0;
    }

    // steer along the racing line with pure pursuit
    const look = 7 + Math.abs(speed) * 0.42;
    const ahead = Math.round(look / (track.length / N));
    const ti = (near.index + ahead) % N;
    const frame = track.samples[ti];
    const lineOffset = track.racingLine[ti] + this.laneBias;
    const target = frame.p.clone().addScaledVector(frame.n, lineOffset);

    // give way: move across when a car is close ahead
    for (const o of obstacles) {
      const dx = o.pos.x - pos.x;
      const dz = o.pos.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.1 || d > 14) continue;
      const along = dx * near.tangent.x + dz * near.tangent.z;
      if (along < 0) continue;
      const side = dx * near.normal.x + dz * near.normal.z;
      const away = side >= 0 ? -1 : 1;
      target.addScaledVector(frame.n, away * clamp((14 - d) / 14, 0, 1) * 2.6);
    }
    // never aim off the tarmac
    const lat = (target.x - frame.p.x) * frame.n.x + (target.z - frame.p.z) * frame.n.z;
    const maxLat = track.halfWidth - 1.3;
    if (Math.abs(lat) > maxLat) target.addScaledVector(frame.n, (Math.sign(lat) * maxLat - lat));

    const yaw = Math.atan2(
      2 * (this.vehicle.quaternion.w * this.vehicle.quaternion.y + this.vehicle.quaternion.x * this.vehicle.quaternion.z),
      1 - 2 * (this.vehicle.quaternion.y * this.vehicle.quaternion.y + this.vehicle.quaternion.z * this.vehicle.quaternion.z),
    );
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const tx = target.x - pos.x;
    const tz = target.z - pos.z;
    // +x of the car is its left
    const leftDot = tx * fz - tz * fx;
    const fwdDot = tx * fx + tz * fz;
    const alpha = Math.atan2(leftDot, fwdDot);
    const dist = Math.max(4, Math.hypot(tx, tz));
    this.lastAlpha = alpha;
    this.lastTarget.copy(target);
    const lock = this.def.phys.steerLock * 0.95;
    const steerRad = clamp(Math.atan((2 * this.def.dims.wheelbase * Math.sin(alpha)) / dist), -lock, lock);
    this.lastSteer = steerRad;

    // speed from the circuit's speed profile, looking a little ahead
    const prof = track.speedProfile;
    const reach = Math.round((Math.abs(speed) * 0.35) / (track.length / N));
    let targetSpeed = Infinity;
    for (let k = 0; k <= reach + 2; k += 2) targetSpeed = Math.min(targetSpeed, prof[(near.index + k) % N]);
    targetSpeed *= this.pace;
    if (playerProgress != null) {
      const gap = playerProgress - this.progress;
      if (gap > 0.06) targetSpeed *= 1.03;
      else if (gap < -0.08) targetSpeed *= 0.95;
    }
    targetSpeed *= difficulty;
    // a damaged car is driven to what it has left: a flat tyre or bent corner costs corner speed
    targetSpeed *= Math.sqrt(Math.min(...this.vehicle.damage.grip));
    if (Math.abs(near.lateral) > track.halfWidth + 1) targetSpeed = Math.min(targetSpeed, 18);

    const err = targetSpeed - speed;
    const throttle = err > 0 ? clamp(err * 0.45 + 0.1, 0, 1) : 0;
    const brake = err < -0.6 ? clamp(-err * 0.22, 0, 1) : 0;

    this.braking = brake > 0.1;
    this.throttleOut = throttle;
    this.brakeHeat = clamp(this.brakeHeat + brake * (speed / 45) * dt * 0.9 - dt * (0.05 + speed * 0.0025), 0, 1);
    this.vehicle.update(dt, { throttle, brake, steer: 0, steerRad, handbrake: false, nitro: false });

    this.syncModel(dt);
  }

  private syncModel(dt: number) {
    const q = this.vehicle.quaternion;
    const quat = new THREE.Quaternion(q.x, q.y, q.z, q.w);
    const pos = this.vehicle.position;
    this.model.group.position.set(pos.x, 0, pos.z);
    this.model.group.quaternion.copy(quat);
    this.model.setBodyTilt(this.vehicle.bodyPitch, this.vehicle.bodyRoll);
    this.model.setWheelState(this.vehicle.steerAngle, this.vehicle.speed, dt, this.vehicle.wheelSpinRate);
    this.model.setLights(this.braking, false, this.vehicle.speedKmh);
    this.model.setBrakeHeat(this.brakeHeat);
  }

  snapshot(): import('../types').CarSnapshot {
    const p = this.vehicle.position;
    const q = this.vehicle.quaternion;
    return {
      p: [p.x, p.y, p.z],
      q: [q.x, q.y, q.z, q.w],
      v: this.vehicle.speed,
      st: 0,
      lap: this.lap,
      cp: this.nextCp,
      pr: this.s,
      ft: this.finished ? this.finishTime : 0,
      bl: this.bestLap,
      nit: false,
      dr: false,
      dm: packDamage(this.damage),
      dc: packParts(this.damage),
      bk: this.braking,
    };
  }

  dispose() {
    this.vehicle.removeFromWorld();
    this.model.dispose();
  }
}
