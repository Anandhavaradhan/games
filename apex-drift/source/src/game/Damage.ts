import * as THREE from 'three';
import { CAR } from './carSpec';

/**
 * Crash damage for one car.
 *
 * Damage is kept per zone (front, rear, left, right) from 0 (as new) to 1
 * (wrecked). Hits below walking-pace energy do nothing; harder hits crumple
 * the zone they land on. The zones feed back into how the car drives:
 *  - front: radiator and engine bay, so power drops and the engine smokes
 *  - left / right: bent suspension, so the car pulls to that side
 *  - every zone: torn bodywork adds drag
 */
export type Zone = 0 | 1 | 2 | 3; // front, rear, left, right
export const ZONE_NAMES = ['front', 'rear', 'left', 'right'] as const;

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

export class DamageState {
  readonly zones = [0, 0, 0, 0];
  /** Lifetime count of hard hits, for messages. */
  hits = 0;

  get total() {
    return (this.zones[0] + this.zones[1] + this.zones[2] + this.zones[3]) / 4;
  }

  get worst() {
    return Math.max(...this.zones);
  }

  /** Share of engine power left. */
  get power() {
    const f = this.zones[0];
    return 1 - 0.5 * f * f - 0.08 * this.total;
  }

  /** Extra aerodynamic drag from loose bodywork. */
  get dragMul() {
    return 1 + 0.35 * this.total;
  }

  /** Steering pull in radians (+ = left), from bent suspension on one side. */
  get toe() {
    const l = this.zones[2];
    const r = this.zones[3];
    return (r * r - l * l) * 0.045;
  }

  /** Engine smoke level, 0..1. */
  get smoke() {
    return Math.max(0, (this.zones[0] - 0.45) / 0.55);
  }

  reset() {
    this.zones.fill(0);
    this.hits = 0;
  }

  /** Copy from a compact network form. */
  setFrom(z: ArrayLike<number>) {
    for (let i = 0; i < 4; i++) this.zones[i] = Math.max(this.zones[i], Number(z[i]) || 0);
  }

  /**
   * Register an impact. `local` is where the car was hit and `normal` is the
   * direction of the force on the car, both in car-local space; `speed` is the
   * closing speed along that normal in m/s.
   */
  hit(local: THREE.Vector3, normal: THREE.Vector3, speed: number): DamageHit | null {
    if (speed < THRESHOLD) return null;
    const zone = zoneOf(local, normal);
    const e = (speed - THRESHOLD) / (WRITE_OFF - THRESHOLD);
    // energy grows with the square of speed, so damage climbs steeply
    const added = Math.min(1 - this.zones[zone], e * e * 1.6 + e * 0.35);
    if (added <= 0.002) return null;
    this.zones[zone] = Math.min(1, this.zones[zone] + added);
    if (added > 0.08) this.hits++;
    const push = normal.clone().normalize();
    return { zone, added, local: local.clone(), push, speed };
  }
}

/** Which zone a car-local hit point and force direction belong to. */
export function zoneOf(local: THREE.Vector3, normal: THREE.Vector3): Zone {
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
export function zoneCentre(zone: Zone): THREE.Vector3 {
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
export function surfacePoint(dirLocal: THREE.Vector3, y = 0.55): THREE.Vector3 {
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
