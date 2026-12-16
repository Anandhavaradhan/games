import * as THREE from 'three';
import { DEFAULT_CAR, type CarDef, type CarDims } from './cars';
import type { DriveDamage } from './Vehicle';


/**
 * Crash damage for one car.
 *
 * Bodywork is kept per zone (front, rear, left, right) from 0 (as new) to 1
 * (wrecked); that is what the model dents and what the network sends. Under
 * the bodywork each hit also reaches the parts behind it, scaled by how hard
 * the hit was (the energy grows with the square of the closing speed):
 *  - the corner nearest the hit: bent steering arm or axle (the car pulls to
 *    that side and wobbles once per wheel turn), broken spring or damper (that
 *    corner drops and the floor grounds out under load), a weaker brake there,
 *    camber loss (less grip), and a chance of a puncture that lets the tyre go
 *    down over a few seconds, or a burst on a big hit
 *  - the engine bay (the front, or the rear on a mid-engined car): lost power,
 *    misfires, a lower rev limit; a split radiator leaks coolant, so the engine
 *    runs hot and cuts power if it is driven hard
 *  - the gearbox: slower shifts, missed shifts, and on a bad hit no top gear
 *  - the splitter and wing: lost downforce
 *  - every zone: torn bodywork adds drag
 */
export type Zone = 0 | 1 | 2 | 3; // front, rear, left, right
export const ZONE_NAMES = ['front', 'rear', 'left', 'right'] as const;
export const CORNER_NAMES = ['front left', 'front right', 'rear left', 'rear right'] as const;

/** Normal impact speed (m/s) below which nothing gets bent. */
const THRESHOLD = 3.2;
/** Normal impact speed (m/s) that writes off a zone in one hit. */
const WRITE_OFF = 27;

export interface DamageHit {
  zone: Zone;
  /** Damage added to the zone by this hit, 0..1. */
  added: number;
  /** Hit point in car-local space (x left, y up, z forward). */
  local: THREE.Vector3;
  /** Direction the panel is pushed, car-local. */
  push: THREE.Vector3;
  /** Normal impact speed in m/s. */
  speed: number;
}

export type DamageEvent =
  | { kind: 'puncture'; corner: number }
  | { kind: 'burst'; corner: number }
  | { kind: 'flat'; corner: number }
  | { kind: 'suspension'; corner: number }
  | { kind: 'steering'; corner: number }
  | { kind: 'engine' }
  | { kind: 'radiator' }
  | { kind: 'overheat' }
  | { kind: 'gearbox' }
  | { kind: 'aero'; end: 'front' | 'rear' };

export class DamageState {
  readonly zones = [0, 0, 0, 0];
  /** Suspension and steering damage per corner FL, FR, RL, RR, 0..1. */
  readonly corners = [0, 0, 0, 0];
  /** Tyre pressure per corner, 1 = full, 0 = flat. */
  readonly tyres = [1, 1, 1, 1];
  /** Air loss per second per corner (a puncture). */
  readonly leaks = [0, 0, 0, 0];
  /** Engine (or motor) damage 0..1. */
  engine = 0;
  /** Radiator damage 0..1: how much coolant it loses. */
  radiator = 0;
  /** Engine temperature 0..1 (0.4 = normal running, over 0.85 = overheating). */
  temp = 0.4;
  gearbox = 0;
  /** Lifetime count of hard hits, for messages. */
  hits = 0;
  /** Events since the last drain, for HUD callouts and sounds. */
  readonly events: DamageEvent[] = [];
  readonly dims: CarDims;
  private engineRear: boolean;
  private seed: number;
  private flagged = new Set<string>();

  constructor(def: CarDef = DEFAULT_CAR, seed = 1) {
    this.dims = def.dims;
    this.engineRear = def.layout.startsWith('Mid');
    this.seed = (seed * 2654435761) >>> 0 || 1;
  }

  private rand() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private emit(e: DamageEvent, key: string) {
    if (this.flagged.has(key)) return;
    this.flagged.add(key);
    this.events.push(e);
  }

  get total() {
    return (this.zones[0] + this.zones[1] + this.zones[2] + this.zones[3]) / 4;
  }

  get worst() {
    return Math.max(...this.zones);
  }

  /** Share of engine power left (damage and overheating). */
  get power() {
    const e = this.engine;
    const derate = this.temp > 0.85 ? Math.max(0.35, 1 - (this.temp - 0.85) * 4) : 1;
    return Math.max(0.22, (1 - 0.5 * e * e - 0.22 * e - 0.04 * this.total) * derate);
  }

  /** Extra aerodynamic drag from loose bodywork. */
  get dragMul() {
    return 1 + 0.35 * this.total;
  }

  /** Engine smoke level, 0..1 (damage, or steam from an overheating engine). */
  get smoke() {
    return Math.max(0, (this.engine - 0.35) / 0.65, (this.temp - 0.82) / 0.18, (this.radiator - 0.5) * 0.6);
  }

  /** Where the engine is, car-local, for smoke. */
  get engineZ() {
    return this.engineRear ? -1.2 : this.dims.frontAxleZ;
  }

  reset() {
    this.zones.fill(0);
    this.corners.fill(0);
    this.tyres.fill(1);
    this.leaks.fill(0);
    this.engine = this.radiator = this.gearbox = 0;
    this.temp = 0.4;
    this.hits = 0;
    this.events.length = 0;
    this.flagged.clear();
  }

  /** Copy from a compact network form (zones, then optional corners and tyres). */
  setFrom(z: ArrayLike<number>, extra?: ArrayLike<number>) {
    for (let i = 0; i < 4; i++) this.zones[i] = Math.max(this.zones[i], Number(z[i]) || 0);
    if (extra && extra.length >= 8) {
      for (let i = 0; i < 4; i++) {
        this.corners[i] = Math.max(this.corners[i], Number(extra[i]) || 0);
        this.tyres[i] = Math.min(this.tyres[i], Number(extra[4 + i]) || 0);
      }
    }
  }

  /**
   * Register an impact. `local` is where the car was hit and `normal` is the
   * direction of the force on the car, both in car-local space; `speed` is the
   * closing speed along that normal in m/s.
   */
  hit(local: THREE.Vector3, normal: THREE.Vector3, speed: number): DamageHit | null {
    if (speed < THRESHOLD) return null;
    const zone = zoneOf(local, normal, this.dims);
    const e = (speed - THRESHOLD) / (WRITE_OFF - THRESHOLD);
    // energy grows with the square of speed, so damage climbs steeply
    const raw = e * e * 1.6 + e * 0.35;
    const added = Math.min(1 - this.zones[zone], raw);
    if (raw <= 0.002) return null;
    this.zones[zone] = Math.min(1, this.zones[zone] + Math.max(0, added));
    if (raw > 0.08) this.hits++;
    this.damageParts(local, zone, raw, e);
    const push = normal.clone().normalize();
    return { zone, added: Math.max(added, 0), local: local.clone(), push, speed };
  }

  /** Spread one hit to the parts behind the panel it landed on. */
  private damageParts(local: THREE.Vector3, zone: Zone, raw: number, e: number) {
    const d = this.dims;
    // corners: the nearer the hit to a wheel, the more that corner takes
    const wheels: [number, number][] = [
      [d.trackFront / 2, d.frontAxleZ],
      [-d.trackFront / 2, d.frontAxleZ],
      [d.trackRear / 2, d.rearAxleZ],
      [-d.trackRear / 2, d.rearAxleZ],
    ];
    for (let i = 0; i < 4; i++) {
      const dist = Math.hypot(local.x - wheels[i][0], local.z - wheels[i][1]);
      const w = Math.max(0, 1 - dist / 1.35);
      if (w <= 0) continue;
      const before = this.corners[i];
      const add = raw * w * w * 0.95;
      this.corners[i] = Math.min(1, before + add);
      if (before < 0.25 && this.corners[i] >= 0.25) this.emit({ kind: 'steering', corner: i }, 'steer' + i);
      if (before < 0.5 && this.corners[i] >= 0.5) this.emit({ kind: 'suspension', corner: i }, 'susp' + i);
      // the tyre: cut by the bent metal, or burst on a big hit
      if (this.tyres[i] > 0.05 && w > 0.35) {
        if (add > 0.45 && this.rand() < 0.6) {
          this.tyres[i] = 0;
          this.leaks[i] = 0;
          this.emit({ kind: 'burst', corner: i }, 'flat' + i);
        } else if (add > 0.1 && this.leaks[i] === 0 && this.rand() < add * 1.6) {
          this.leaks[i] = 0.05 + add * 0.25;
          this.emit({ kind: 'puncture', corner: i }, 'punct' + i);
        }
      }
    }
    // engine bay and radiator
    const engineZone: Zone = this.engineRear ? 1 : 0;
    if (zone === engineZone) {
      const before = this.engine;
      this.engine = Math.min(1, this.engine + raw * 0.75);
      if (before < 0.3 && this.engine >= 0.3) this.emit({ kind: 'engine' }, 'engine');
    }
    if (zone === 0) {
      const before = this.radiator;
      this.radiator = Math.min(1, this.radiator + raw * 1.15);
      if (before < 0.25 && this.radiator >= 0.25) this.emit({ kind: 'radiator' }, 'rad');
      if (raw > 0.3) this.emit({ kind: 'aero', end: 'front' }, 'aeroF');
    }
    if (zone === 1 && raw > 0.3) this.emit({ kind: 'aero', end: 'rear' }, 'aeroR');
    // the gearbox sits behind the engine: it takes a share of engine-bay hits,
    // and any very big hit can shake it
    const gb = (zone === engineZone ? raw * 0.4 : 0) + Math.max(0, e - 0.45) * 0.5;
    if (gb > 0) {
      const before = this.gearbox;
      this.gearbox = Math.min(1, this.gearbox + gb);
      if (before < 0.25 && this.gearbox >= 0.25) this.emit({ kind: 'gearbox' }, 'gearbox');
    }
  }

  /**
   * Run the slow parts of damage: tyres going down, the engine heating up.
   * `load` is the throttle (0..1) and `speed` in m/s (air through the radiator).
   */
  tick(dt: number, load: number, speed: number) {
    for (let i = 0; i < 4; i++) {
      if (this.leaks[i] > 0 && this.tyres[i] > 0) {
        this.tyres[i] = Math.max(0, this.tyres[i] - this.leaks[i] * dt * (0.4 + Math.min(1, speed / 30)));
        if (this.tyres[i] < 0.25) this.emit({ kind: 'flat', corner: i }, 'flat' + i);
      }
    }
    // coolant: a healthy system holds 0.4 whatever you do; a leaking radiator
    // lets the temperature climb with load and fall with airflow
    const leak = this.radiator;
    const target = 0.4 + leak * (0.25 + 0.75 * load) * 0.85 - Math.min(speed, 60) / 60 * leak * 0.12;
    const rate = target > this.temp ? 1 / 22 : 1 / 14;
    this.temp += (target - this.temp) * Math.min(1, dt * rate * 2);
    if (this.temp > 0.86) this.emit({ kind: 'overheat' }, 'overheat');
    // an engine run very hot hurts itself
    if (this.temp > 0.95) this.engine = Math.min(1, this.engine + dt * 0.01);
  }

  /** Turn the damage into handling changes for the physics model. */
  apply(out: DriveDamage) {
    const e = this.engine;
    out.power = this.power;
    out.misfire = e > 0.22 ? (e - 0.22) * 1.4 : 0;
    out.revLimit = 1 - 0.22 * Math.max(0, e - 0.3);
    out.drag = this.dragMul;
    out.gearbox = this.gearbox;
    out.aeroFront = 1 - 0.85 * this.zones[0];
    out.aeroRear = 1 - 0.9 * this.zones[1];
    out.steerLock = 1 - 0.3 * Math.max(0, Math.max(this.corners[0], this.corners[1]) - 0.3);
    // a bent front corner turns its wheel outward, so the car pulls toward the hit;
    // a bent rear corner steers the tail a little (toe-in, so it stays drivable)
    const toeSign = [1, -1, 1, -1];
    for (let i = 0; i < 4; i++) {
      const c = this.corners[i];
      const flat = 1 - this.tyres[i];
      out.toe[i] = toeSign[i] * Math.pow(c, 1.4) * (i < 2 ? 0.045 : 0.014);
      out.wobble[i] = Math.max(0, c - 0.3) * 0.035;
      out.drop[i] = Math.max(0, c - 0.45) * 0.12 + flat * 0.05;
      out.brake[i] = 1 - Math.max(0, c - 0.5);
      out.grip[i] = (1 - 0.25 * c) * (1 - 0.45 * flat);
      out.rollDrag[i] = 0.03 * flat + (c > 0.6 ? (c - 0.6) * 0.04 : 0);
      out.radius[i] = 1 - 0.07 * flat;
    }
  }
}

/** Which zone a car-local hit point and force direction belong to. */
export function zoneOf(local: THREE.Vector3, normal: THREE.Vector3, CAR: CarDims = DEFAULT_CAR.dims): Zone {
  const halfL = CAR.length / 2;
  const halfW = CAR.width / 2;
  // compare how far toward each end / side the point is, weighted by the push
  const fz = local.z / halfL;
  const fx = local.x / halfW;
  if (Math.abs(fz) * 0.85 > Math.abs(fx) || Math.abs(normal.z) > Math.abs(normal.x) * 1.4) {
    return fz >= 0 ? 0 : 1;
  }
  return fx >= 0 ? 2 : 3;
}

/** Car-local point on the body surface roughly at a zone's centre. */
export function zoneCentre(zone: Zone, CAR: CarDims = DEFAULT_CAR.dims): THREE.Vector3 {
  switch (zone) {
    case 0:
      return new THREE.Vector3(0, 0.55, CAR.length / 2 - 0.15);
    case 1:
      return new THREE.Vector3(0, 0.6, -CAR.length / 2 + 0.15);
    case 2:
      return new THREE.Vector3(CAR.width / 2 - 0.05, 0.6, 0.2);
    default:
      return new THREE.Vector3(-CAR.width / 2 + 0.05, 0.6, 0.2);
  }
}

export function zonePush(zone: Zone): THREE.Vector3 {
  return [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0)][zone];
}

/**
 * Where a ray from the car's centre in direction `dirLocal` (car-local, flat)
 * leaves the body outline, at bumper height. Used to place a hit on the panel.
 */
export function surfacePoint(dirLocal: THREE.Vector3, y = 0.55, CAR: CarDims = DEFAULT_CAR.dims): THREE.Vector3 {
  const dx = dirLocal.x;
  const dz = dirLocal.z;
  const hw = CAR.width / 2 - 0.04;
  const hl = CAR.length / 2 - 0.08;
  const tx = Math.abs(dx) > 1e-4 ? hw / Math.abs(dx) : Infinity;
  const tz = Math.abs(dz) > 1e-4 ? hl / Math.abs(dz) : Infinity;
  const t = Math.min(tx, tz);
  return new THREE.Vector3(dx * t, y, dz * t);
}

/** Round damage zones for the network: four numbers 0..1 at 2 decimals. */
export function packDamage(d: DamageState): [number, number, number, number] {
  const z = d.zones;
  return [Math.round(z[0] * 100) / 100, Math.round(z[1] * 100) / 100, Math.round(z[2] * 100) / 100, Math.round(z[3] * 100) / 100];
}

/** Corners and tyres for the network: eight numbers 0..1 at 2 decimals. */
export function packParts(d: DamageState): number[] {
  return [...d.corners, ...d.tyres].map((v) => Math.round(v * 100) / 100);
}
