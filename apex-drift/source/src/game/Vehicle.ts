import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { clamp, damp } from '../lib/math';
import { DEFAULT_CAR, wheelOffsets, type CarDef, type CarPhysics } from './cars';

export interface VehicleInput {
  throttle: number;
  brake: number;
  /** Normalised steering request, -1..1 (positive = left). */
  steer: number;
  handbrake: boolean;
  nitro: boolean;
  /** Optional direct road-wheel angle in radians (used by the AI). */
  steerRad?: number;
  /** Holding still (grid, finished): brakes never select reverse. */
  hold?: boolean;
}

export type Surface = 'asphalt' | 'kerb' | 'grass' | 'gravel';

export const RIDE_HEIGHT = 0.62;
export const WHEEL_RADIUS = DEFAULT_CAR.dims.wheelRadius;

const G = 9.81;
const AIR = 1.225;
const ROLL_RES = 0.013;

// Grip of each surface relative to dry tarmac (scaled by each car's tyre grip).
const SURFACE_MU: Record<Surface, number> = { asphalt: 1, kerb: 0.88, grass: 0.5, gravel: 0.43 };
const SURFACE_DRAG: Record<Surface, number> = { asphalt: 0, kerb: 0.004, grass: 0.06, gravel: 0.16 };

// lateral slip curve: grip rises to a peak at the car's peak slip and falls to SLIDE_FRAC
const SLIDE_FRAC = 0.78;

const SUBSTEPS = 4;

function torqueAt(curve: [number, number][], rpm: number) {
  for (let i = 1; i < curve.length; i++) {
    const [r1, t1] = curve[i];
    if (rpm <= r1) {
      const [r0, t0] = curve[i - 1];
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0);
    }
  }
  return 0;
}

/** Normalised lateral force (0..1) for a slip angle magnitude. */
function slipCurve(alpha: number, peak: number) {
  const a = Math.abs(alpha);
  if (a <= peak) return Math.sin((a / peak) * Math.PI * 0.5);
  const t = clamp((a - peak) / (peak * 2.2), 0, 1);
  return 1 - (1 - SLIDE_FRAC) * t * t * (3 - 2 * t);
}

/**
 * Damage that changes how a car drives. The game fills these in from the
 * car's DamageState; a fresh car has every multiplier at 1 and every offset 0.
 */
export class DriveDamage {
  /** Engine output multiplier (lost cylinders, overheating, intake damage). */
  power = 1;
  /** Aero drag multiplier (crumpled panels, hanging bumper). */
  drag = 1;
  /** Chance per second-ish of a misfire, 0..1. */
  misfire = 0;
  /** Rev limit multiplier (a hurt engine is held to lower revs). */
  revLimit = 1;
  /** Gearbox damage 0..1: slower shifts, missed shifts, lost top gear. */
  gearbox = 0;
  /** Downforce multipliers for the front and rear (lost splitter or wing). */
  aeroFront = 1;
  aeroRear = 1;
  /** Steering lock multiplier (bent rack). */
  steerLock = 1;
  /** Per wheel FL, FR, RL, RR: tyre grip multiplier (puncture, bent rim). */
  readonly grip = [1, 1, 1, 1];
  /** Per wheel: extra rolling drag as a share of the wheel load (flat tyre, rubbing arch). */
  readonly rollDrag = [0, 0, 0, 0];
  /** Per wheel: static toe change in radians (+ = turns the wheel left). */
  readonly toe = [0, 0, 0, 0];
  /** Per wheel: toe wobble amplitude in radians (bent hub or rim, once per wheel turn). */
  readonly wobble = [0, 0, 0, 0];
  /** Per wheel: brake effectiveness (damaged caliper or line). */
  readonly brake = [1, 1, 1, 1];
  /** Per wheel: how far that corner has dropped, metres (broken spring or damper). */
  readonly drop = [0, 0, 0, 0];
  /** Per wheel: rolling radius multiplier (a flat tyre rolls on a smaller radius). */
  readonly radius = [1, 1, 1, 1];

  reset() {
    this.power = this.drag = this.revLimit = this.steerLock = this.aeroFront = this.aeroRear = 1;
    this.misfire = this.gearbox = 0;
    for (let i = 0; i < 4; i++) {
      this.grip[i] = this.brake[i] = this.radius[i] = 1;
      this.rollDrag[i] = this.toe[i] = this.wobble[i] = this.drop[i] = 0;
    }
  }
}

/** Driven share of the drive force per wheel FL, FR, RL, RR. */
function driveSplit(p: CarPhysics): number[] {
  if (p.drive === 'FWD') return [0.5, 0.5, 0, 0];
  if (p.drive === 'RWD') return [0, 0, 0.5, 0.5];
  const f = p.frontShare;
  return [f / 2, f / 2, (1 - f) / 2, (1 - f) / 2];
}

/**
 * Four-wheel vehicle model on a cannon-es rigid body, built from a CarDef.
 *
 * Every physics step is split into sub-steps. In each one the model works out
 * the load on each tyre (static weight + aero downforce + longitudinal and
 * lateral load transfer), the slip angle of each contact patch, the lateral
 * force from a tyre slip curve, and the drive / brake force from the engine,
 * gearbox and brakes. Forces share each tyre's friction ellipse, so a driven
 * wheel that is spinning loses cornering grip (power oversteer on a rear-drive
 * car, understeer on a front-drive car) and a locked rear wheel (handbrake)
 * slides. Front, rear and all-wheel drive split the drive force between the
 * axles; an electric car has one gear and regenerative braking on a lift.
 *
 * Damage works through `damage` (a DriveDamage): each corner can lose tyre
 * grip, gain rolling drag (a flat tyre), change toe (bent steering arm, the
 * car pulls to one side), wobble once per wheel turn (bent hub), lose brake
 * force (the car pulls under braking) or drop (broken spring: the floor hits
 * the road over bumps and under load). The engine can lose power, misfire and
 * be held to lower revs; the gearbox can shift slowly, miss shifts and lose
 * its top gear; a lost splitter or wing takes its downforce with it.
 *
 * The body is kept level and yaw-only so it stays stable on the flat circuit;
 * pitch and roll are simulated by a spring-damper on the measured
 * accelerations and applied to the visual model.
 *
 * Driver aids (on by default): ABS, traction control and a light stability
 * control that trims oversteer and adds a little counter-steer.
 */
export class Vehicle {
  readonly chassis: CANNON.Body;
  readonly def: CarDef;
  private world: CANNON.World;
  private p: CarPhysics;
  readonly offsets: [number, number, number][];
  private split: number[];
  offroad = false;
  assists = true;
  /** Optional per-wheel surface lookup supplied by the game. */
  surfaceAt?: (x: number, z: number) => Surface;
  readonly wheelSurface: Surface[] = ['asphalt', 'asphalt', 'asphalt', 'asphalt'];

  // driveline state
  rpm: number;
  gear = 1; // -1 reverse, 1..n
  private shiftTimer = 0;
  private shiftPending = 0; // a missed shift finds the gear late
  private reverseTimer = 0;
  wheelspin = 0;
  shifted = 0; // increments on each gear change (audio hook)
  /** Increments on each missed shift (audio / HUD hook). */
  missedShifts = 0;
  /** Increments on each misfire (audio hook). */
  misfires = 0;
  /** Engine load 0..1 last step (audio hook). */
  load = 0;

  /** Crash damage that changes the handling (set by the game). */
  readonly damage = new DriveDamage();
  /** Extra power multiplier on top of the damage (balance of performance). */
  powerTrim = 1;
  /** Extra grip multiplier (balance of performance). */
  gripTrim = 1;
  /** Slipstream: 0 = clean air, 1 = tucked right behind another car. */
  draft = 0;
  /** 0..1 how hard the floor is scraping the road this step (sparks, sound). */
  scrape = 0;
  /** Which wheel is scraping hardest. */
  scrapeWheel = 0;

  // tyre state
  readonly wheelSlip = [0, 0, 0, 0];
  readonly wheelSpinRate = [0, 0, 0, 0];
  readonly wheelLoad = [0, 0, 0, 0];
  /** Wheel rotation angle, radians (drives the wobble of a bent hub). */
  readonly wheelPhase = [0, 0, 0, 0];
  private steer = 0;
  private ax = 0;
  private ay = 0;
  private yawRate = 0;
  private seed = 12345;
  private peakTorque: number;

  // body motion (visual)
  private pitch = 0;
  private pitchVel = 0;
  private roll = 0;
  private rollVel = 0;

  private tmpF = new CANNON.Vec3();

  constructor(world: CANNON.World, position: CANNON.Vec3, yaw = 0, def: CarDef = DEFAULT_CAR) {
    this.world = world;
    this.def = def;
    this.p = def.phys;
    this.offsets = wheelOffsets(def.dims);
    this.split = driveSplit(def.phys);
    this.rpm = this.p.rpmIdle;
    this.peakTorque = Math.max(...this.p.torque.map((t) => t[1]));
    this.seed = Math.floor(Math.abs(position.x * 131 + position.z * 71)) + 7;
    this.chassis = new CANNON.Body({
      mass: this.p.mass,
      shape: new CANNON.Box(new CANNON.Vec3(def.dims.width / 2 - 0.02, 0.32, def.dims.length / 2 - 0.04)),
      position: new CANNON.Vec3(position.x, RIDE_HEIGHT, position.z),
      angularDamping: 0,
      linearDamping: 0,
    });
    this.chassis.allowSleep = false;
    this.chassis.quaternion.setFromEuler(0, yaw, 0);
    world.addBody(this.chassis);
  }

  private rand() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  get position() {
    return this.chassis.position;
  }

  get quaternion() {
    return this.chassis.quaternion;
  }

  /** Signed forward speed in m/s. */
  get speed(): number {
    const f = this.tmpF.set(0, 0, 1);
    this.chassis.quaternion.vmult(f, f);
    return this.chassis.velocity.dot(f);
  }

  get speedKmh() {
    return Math.abs(this.speed) * 3.6;
  }

  get steerAngle() {
    return this.steer;
  }

  get uprightness(): number {
    return 1;
  }

  get bodyPitch() {
    return this.pitch;
  }

  get bodyRoll() {
    return this.roll;
  }

  /** Engine speed normalised to the rev limiter (0..1). */
  get rpmNorm() {
    return clamp(this.rpm / this.p.rpmLimit, 0, 1);
  }

  get rpmLimit() {
    return this.p.rpmLimit;
  }

  get electric() {
    return !!this.p.electric;
  }

  /** Largest slip of the rear tyres, 0..1. */
  get rearSlip() {
    return Math.max(this.wheelSlip[2], this.wheelSlip[3]);
  }

  /** Body slip angle (radians) between heading and travel direction. */
  get slipAngle() {
    const q = this.chassis.quaternion;
    const yaw = this.yaw(q);
    const v = this.chassis.velocity;
    const vl = v.x * Math.sin(yaw) + v.z * Math.cos(yaw);
    const vt = v.x * Math.cos(yaw) - v.z * Math.sin(yaw);
    if (Math.hypot(vl, vt) < 3) return 0;
    return Math.atan2(vt, Math.abs(vl));
  }

  get lateralG() {
    return this.ay / G;
  }

  get longitudinalG() {
    return this.ax / G;
  }

  get yawVelocity() {
    return this.yawRate;
  }

  /** Highest gear the gearbox can still find. */
  get topGear() {
    const n = this.p.gears.length;
    if (n <= 1) return n;
    return this.damage.gearbox > 0.75 ? n - 1 : n;
  }

  private yaw(q: CANNON.Quaternion) {
    return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
  }

  reset(position: CANNON.Vec3, yaw: number) {
    this.chassis.position.set(position.x, RIDE_HEIGHT, position.z);
    this.chassis.quaternion.setFromEuler(0, yaw, 0);
    this.chassis.velocity.setZero();
    this.chassis.angularVelocity.setZero();
    this.chassis.force.setZero();
    this.chassis.torque.setZero();
    this.steer = 0;
    this.pitch = this.pitchVel = 0;
    this.roll = this.rollVel = 0;
    this.ax = this.ay = 0;
    this.rpm = this.p.rpmIdle;
    this.gear = 1;
    this.shiftTimer = 0;
    this.shiftPending = 0;
    this.reverseTimer = 0;
    this.wheelspin = 0;
    this.scrape = 0;
    for (let i = 0; i < 4; i++) {
      this.wheelSlip[i] = 0;
      this.wheelSpinRate[i] = 0;
    }
    this.chassis.wakeUp();
  }

  update(dt: number, input: VehicleInput) {
    const p = this.p;
    const d = this.def.dims;
    const dmg = this.damage;
    const MASS = p.mass;
    const body = this.chassis;
    const q = body.quaternion;
    let yaw = this.yaw(q);
    const vel = body.velocity;
    const rpmLimit = p.rpmLimit * dmg.revLimit;

    // surfaces under each wheel (once per step)
    if (this.surfaceAt) {
      const s = Math.sin(yaw);
      const c = Math.cos(yaw);
      for (let i = 0; i < 4; i++) {
        const [ox, , oz] = this.offsets[i];
        const wx = body.position.x + ox * c + oz * s;
        const wz = body.position.z - ox * s + oz * c;
        this.wheelSurface[i] = this.surfaceAt(wx, wz);
      }
    } else {
      const surf: Surface = this.offroad ? 'grass' : 'asphalt';
      for (let i = 0; i < 4; i++) this.wheelSurface[i] = surf;
    }
    this.offroad = this.wheelSurface.filter((w) => w === 'grass' || w === 'gravel').length >= 2;

    // --- forward speed and gear selection --------------------------------
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const vLong = vel.x * fwdX + vel.z * fwdZ;
    const absV = Math.abs(vLong);

    let throttle = clamp(input.throttle, 0, 1);
    let brake = clamp(input.brake, 0, 1);

    // reverse: hold brake at a standstill to engage, throttle to leave
    if (this.gear > 0) {
      if (absV < 0.8 && brake > 0.3 && throttle < 0.05 && !input.handbrake && !input.hold) {
        this.reverseTimer += dt;
        if (this.reverseTimer > 0.35) {
          this.gear = -1;
          this.shifted++;
        }
      } else this.reverseTimer = 0;
    } else {
      if (throttle > 0.05) {
        if (absV < 1.2) {
          this.gear = 1;
          this.shifted++;
        } else {
          // moving backwards: throttle acts as the brake
          brake = Math.max(brake, throttle);
          throttle = 0;
        }
      } else {
        // in reverse the brake pedal drives backwards, like most racing games
        throttle = brake;
        brake = 0;
      }
    }

    // automatic gearbox (a damaged one shifts slowly and sometimes misses)
    const shiftTime = p.shiftTime * (1 + dmg.gearbox * 2.5);
    if (this.shiftTimer > 0) {
      this.shiftTimer -= dt;
      if (this.shiftTimer <= 0 && this.shiftPending) {
        this.gear += this.shiftPending;
        this.shiftPending = 0;
        this.shifted++;
      }
    }
    const top = this.topGear;
    if (this.gear > top) this.gear = top;
    if (this.gear > 0 && this.shiftTimer <= 0 && p.gears.length > 1) {
      const wheelRpm = (Math.max(0, vLong) / d.wheelRadius) * (60 / (2 * Math.PI));
      const rpmIn = (g: number) => wheelRpm * p.gears[g - 1] * p.finalDrive;
      const up = Math.min(p.upshift, rpmLimit - 300);
      if (this.gear < top && rpmIn(this.gear) > up && throttle > 0.1) {
        if (dmg.gearbox > 0.15 && this.rand() < dmg.gearbox * 0.45) {
          // missed shift: falls out of gear, finds it after a long pause
          this.shiftTimer = 0.45 + dmg.gearbox * 0.5;
          this.shiftPending = 1;
          this.missedShifts++;
        } else {
          this.gear++;
          this.shiftTimer = shiftTime;
          this.shifted++;
        }
      } else if (this.gear > 1) {
        const down = brake > 0.2 ? Math.max(p.downshift, p.rpmLimit * 0.55) : p.downshift;
        if (rpmIn(this.gear) < down && rpmIn(this.gear - 1) < up - 500) {
          this.gear--;
          this.shiftTimer = shiftTime * 0.8;
          this.shifted++;
        }
      }
    }
    const inGear = this.shiftTimer <= 0;
    const ratio = this.gear > 0 ? p.gears[Math.min(this.gear, p.gears.length) - 1] : -p.reverse;
    const totalRatio = ratio * p.finalDrive;

    // engine speed: locked to the driven wheels, clutch slips at low speed
    let drivenRoll = 0;
    for (let i = 0; i < 4; i++) drivenRoll += this.wheelSpinRate[i] * this.split[i];
    const coupledRpm = Math.abs(drivenRoll * totalRatio) * (60 / (2 * Math.PI));
    let targetRpm: number;
    if (p.electric) {
      targetRpm = coupledRpm;
    } else {
      const launchRpm = p.rpmIdle + throttle * Math.min(3200, p.rpmLimit * 0.42);
      targetRpm = Math.max(coupledRpm, coupledRpm < launchRpm ? launchRpm : coupledRpm);
      if (!inGear) targetRpm = this.shiftPending ? p.rpmIdle + throttle * 2500 : Math.max(p.rpmIdle, targetRpm * 0.92);
    }
    targetRpm = clamp(targetRpm, p.rpmIdle, rpmLimit + 120);
    this.rpm = damp(this.rpm, targetRpm, coupledRpm > targetRpm - 1 ? 30 : 9, dt);
    const limiter = this.rpm >= rpmLimit;

    // engine torque at the wheels (total for the driven axles)
    let engineTorque = 0;
    let misfire = false;
    if (inGear) {
      if (throttle > 0.01 && !limiter) {
        engineTorque = torqueAt(p.torque, this.rpm) * throttle * (input.nitro ? 1.45 : 1) * dmg.power * this.powerTrim;
        // a damaged engine stumbles: cylinders cut out for a moment
        if (dmg.misfire > 0 && this.rand() < dmg.misfire * dt * (3 + this.rpmNorm * 9)) {
          misfire = true;
          this.misfires++;
        }
        if (misfire) engineTorque *= 0.15;
      } else if (throttle <= 0.01) {
        // engine braking, or regenerative braking on an electric car
        engineTorque = p.electric ? -(60 + this.rpm * 0.012) : -(25 + this.rpm * 0.0105) * this.peakTorque / 470;
      }
    }
    this.load = clamp(throttle * (limiter ? 0.3 : 1) * (misfire ? 0.1 : 1), 0, 1);
    let driveForce = (engineTorque * totalRatio * p.efficiency) / d.wheelRadius;
    if (this.gear < 0 && vLong < -7.5) driveForce = 0; // reverse speed cap
    if (throttle <= 0.01 && absV < 2) driveForce = 0;

    // --- steering --------------------------------------------------------
    const lock = p.steerLock * dmg.steerLock;
    const steerLimit = this.assists ? lock / (1 + absV / 9) : lock / (1 + absV / 14);
    let target: number;
    if (input.steerRad !== undefined) target = clamp(input.steerRad, -lock, lock);
    else target = clamp(input.steer, -1, 1) * steerLimit;
    if (this.assists && input.steerRad === undefined && absV > 6) {
      // gentle counter-steer: point the front wheels along the slide
      target += clamp(this.slipAngle * 0.55, -0.25, 0.25);
    }
    const rate = Math.abs(target) < Math.abs(this.steer) ? 3.4 : 2.4;
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    const steer = this.steer;

    // --- sub-stepped tyre integration ------------------------------------
    const h = dt / SUBSTEPS;
    let vx = vel.x;
    let vz = vel.z;
    let wy = body.angularVelocity.y;
    const vxStart = vx;
    const vzStart = vz;
    let spinSum = 0;
    let scrape = 0;
    const slipAcc = [0, 0, 0, 0];
    const L = d.wheelbase;
    const staticFront = (MASS * G * (-d.rearAxleZ / L)) / 2;
    const staticRear = (MASS * G * (d.frontAxleZ / L)) / 2;
    const brakeMax = p.brakeG * MASS * G;
    const gripBase = p.grip * this.gripTrim;
    const aeroF = p.aeroFront * dmg.aeroFront;
    const aeroR = (1 - p.aeroFront) * dmg.aeroRear;

    for (let step = 0; step < SUBSTEPS; step++) {
      const sy = Math.sin(yaw);
      const cy = Math.cos(yaw);
      const vLongB = vx * sy + vz * cy;
      const vLatB = vx * cy - vz * sy; // + = toward car's left (+X)
      const v2 = vx * vx + vz * vz;
      const downforce = 0.5 * AIR * p.cla * v2;

      // tyre loads with load transfer
      const longT = (MASS * this.ax * p.cgHeight) / L / 2;
      const latF = ((MASS * this.ay * p.cgHeight) / d.trackFront) * 0.56;
      const latR = ((MASS * this.ay * p.cgHeight) / d.trackRear) * 0.44;
      const loads = [
        staticFront - longT - latF + downforce * aeroF * 0.5,
        staticFront - longT + latF + downforce * aeroF * 0.5,
        staticRear + longT - latR + downforce * aeroR * 0.5,
        staticRear + longT + latR + downforce * aeroR * 0.5,
      ];

      let fx = 0;
      let fz = 0;
      let tq = 0;
      for (let i = 0; i < 4; i++) {
        const Fz = Math.max(60, loads[i]);
        this.wheelLoad[i] = Fz;
        const [ox, , oz] = this.offsets[i];
        // contact offset in world space
        const rx = ox * cy + oz * sy;
        const rz = -ox * sy + oz * cy;
        // contact patch velocity: v + w x r
        const cvx = vx + wy * rz;
        const cvz = vz - wy * rx;
        const front = i < 2;
        // bent parts: a static toe change plus a wobble once per wheel turn
        const toe = dmg.toe[i] + (dmg.wobble[i] ? dmg.wobble[i] * Math.sin(this.wheelPhase[i]) : 0);
        const wAng = yaw + (front ? steer : 0) + toe;
        const hx = Math.sin(wAng);
        const hz = Math.cos(wAng);
        const lx = Math.cos(wAng);
        const lz = -Math.sin(wAng);
        const wl = cvx * hx + cvz * hz;
        const wt = cvx * lx + cvz * lz;
        const surf = this.wheelSurface[i];
        const mu = SURFACE_MU[surf] * gripBase * dmg.grip[i];
        const fMax = mu * Fz;
        const rr = d.wheelRadius * dmg.radius[i];

        let Fl = 0; // along wheel heading
        let Ft = 0; // along wheel lateral (+X side)
        let slip = 0;
        const locked = !front && input.handbrake;
        const share = this.split[i];
        const driven = share > 0;

        if (locked && Math.hypot(wl, wt) > 0.4) {
          // sliding rubber: friction opposes contact-patch velocity
          const sp = Math.hypot(wl, wt);
          const fk = fMax * 0.82;
          Fl = (-wl / sp) * fk;
          Ft = (-wt / sp) * fk;
          slip = clamp(sp / 6, 0.4, 1);
          this.wheelSpinRate[i] = 0;
        } else {
          // lateral force from the slip curve
          const denom = Math.max(Math.abs(wl), 4.5);
          const alpha = Math.atan2(wt, denom);
          const peak = front ? p.peakSlipFront : p.peakSlipRear;
          Ft = -Math.sign(alpha) * slipCurve(alpha, peak) * fMax;
          slip = clamp((Math.abs(alpha) - peak * 0.8) / (peak * 1.4), 0, 1);

          // longitudinal request: drive + brakes + rolling resistance
          // the differential: a wheel can't push much harder than its partner on
          // the same axle, so one flat or damaged tyre doesn't slew the car
          // (a limited-slip diff lets it carry about a third more, no further)
          let req = driveForce * share;
          if (driven) {
            const j = i ^ 1;
            const pairCap = 1.35 * SURFACE_MU[this.wheelSurface[j]] * gripBase * dmg.grip[j] * Math.max(60, loads[j]);
            if (Math.abs(req) > pairCap) req = Math.sign(req) * pairCap;
          }
          if (brake > 0) {
            const bShare = front ? p.brakeFront : 1 - p.brakeFront;
            const bf = brakeMax * bShare * 0.5 * brake * dmg.brake[i];
            if (Math.abs(wl) > 0.3) req -= Math.sign(wl) * bf;
            else req -= clamp(wl * 400, -bf, bf);
          }
          if (locked) req -= clamp(wl * 400, -fMax, fMax);
          req -= Math.sign(wl) * (ROLL_RES + SURFACE_DRAG[surf] + dmg.rollDrag[i]) * Fz * Math.min(1, Math.abs(wl));

          // friction ellipse
          const avail = Math.sqrt(Math.max(0, fMax * fMax - Ft * Ft * 0.9));
          const isBrake = Math.sign(req) !== Math.sign(wl) && Math.abs(wl) > 0.3;
          let spinning = false;
          if (Math.abs(req) > avail) {
            if (isBrake || (this.assists && driven)) {
              // ABS / traction control: hold the tyre at its limit
              req = Math.sign(req) * avail * 0.97;
              if (!isBrake && driven) spinSum += 0.25 * share * 2;
            } else {
              // wheelspin: kinetic friction and less side grip
              req = Math.sign(req) * fMax * 0.86;
              Ft *= 0.55;
              slip = Math.max(slip, 0.85);
              if (driven) {
                spinSum += share * 2;
                spinning = true;
              }
            }
          }
          Fl = req;
          const total = Math.hypot(Fl, Ft);
          if (total > fMax) {
            Fl *= fMax / total;
            Ft *= fMax / total;
          }
          const roll = wl / rr;
          this.wheelSpinRate[i] = driven && spinning && throttle > 0.2 ? roll + Math.sign(driveForce || 1) * 18 : roll;
        }

        // a dropped corner grounds out under load and over the kerbs
        if (dmg.drop[i] > 0.02) {
          const bump = surf === 'kerb' ? 0.05 : surf === 'asphalt' ? 0 : 0.03;
          const squat = ((Fz - (front ? staticFront : staticRear)) / (front ? staticFront : staticRear)) * 0.035;
          const contact = dmg.drop[i] + bump + squat - 0.07;
          if (contact > 0 && Math.abs(wl) > 1) {
            const k = clamp(contact / 0.05, 0, 1);
            const f = k * 0.12 * Fz;
            const sp = Math.hypot(cvx, cvz) || 1;
            fx -= (cvx / sp) * f;
            fz -= (cvz / sp) * f;
            tq -= rz * (cvx / sp) * f - rx * (cvz / sp) * f;
            if (k > scrape) this.scrapeWheel = i;
            scrape = Math.max(scrape, k);
          }
        }

        slipAcc[i] = Math.max(slipAcc[i], slip);

        const Fwx = Fl * hx + Ft * lx;
        const Fwz = Fl * hz + Ft * lz;
        fx += Fwx;
        fz += Fwz;
        tq += rz * Fwx - rx * Fwz;
      }

      // aerodynamic drag
      const sp = Math.sqrt(v2);
      if (sp > 0.01) {
        const drag = 0.5 * AIR * p.cda * v2 * dmg.drag * (1 - 0.32 * this.draft);
        fx -= (vx / sp) * drag;
        fz -= (vz / sp) * drag;
      }

      // stability control: trim yaw rate that exceeds what the tyres allow
      if (this.assists && !input.handbrake && Math.abs(vLongB) > 8) {
        const expected = (vLongB * Math.tan(steer)) / L;
        const maxYaw = (gripBase * G) / Math.abs(vLongB);
        const ref = clamp(expected, -maxYaw, maxYaw);
        const excess = wy - ref;
        const slipB = Math.atan2(vLatB, Math.abs(vLongB));
        if (Math.abs(excess) > 0.08 && Math.abs(slipB) > 0.05) tq -= excess * 5200 * (p.iyy / 2300);
      }

      vx += (fx / MASS) * h;
      vz += (fz / MASS) * h;
      wy += (tq / p.iyy) * h;
      yaw += wy * h;
      for (let i = 0; i < 4; i++) this.wheelPhase[i] = (this.wheelPhase[i] + this.wheelSpinRate[i] * h) % (Math.PI * 2);
    }

    // low-speed settling so the car does not creep at a standstill
    if (throttle < 0.01 && Math.hypot(vx, vz) < 0.25 && brake > 0) {
      vx *= 0.8;
      vz *= 0.8;
      wy *= 0.8;
    }

    body.velocity.x = vx;
    body.velocity.z = vz;
    body.velocity.y = 0;
    body.angularVelocity.set(0, wy, 0);
    for (let i = 0; i < 4; i++) this.wheelSlip[i] = damp(this.wheelSlip[i], slipAcc[i], 14, dt);
    this.wheelspin = damp(this.wheelspin, clamp(spinSum / SUBSTEPS, 0, 1), 10, dt);
    this.scrape = damp(this.scrape, scrape, 20, dt);

    // measured accelerations in the car frame (filtered like a suspension)
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const axW = (vx - vxStart) / dt;
    const azW = (vz - vzStart) / dt;
    const aLong = axW * sy + azW * cy;
    const aLat = axW * cy - azW * sy;
    this.ax = damp(this.ax, clamp(aLong, -18, 18), 12, dt);
    this.ay = damp(this.ay, clamp(aLat, -18, 18), 12, dt);
    this.yawRate = wy;

    // --- keep the body level and on the deck -----------------------------
    const curYaw = this.yaw(q);
    body.quaternion.setFromEuler(0, curYaw, 0);
    body.position.y = RIDE_HEIGHT;

    // --- body pitch / roll as a damped spring ----------------------------
    // A broken corner makes the body sit low there and bounce more.
    const soft = 1 + (dmg.drop[0] + dmg.drop[1] + dmg.drop[2] + dmg.drop[3]) * 4;
    const pitchTarget = clamp(-this.ax * 0.0042 * soft, -0.08, 0.08);
    const rollTarget = clamp(this.ay * 0.0046 * soft, -0.095, 0.095);
    const k = 85 / soft;
    const c = 10 / Math.sqrt(soft);
    this.pitchVel += ((pitchTarget - this.pitch) * k - this.pitchVel * c) * dt;
    this.pitch += this.pitchVel * dt;
    this.rollVel += ((rollTarget - this.roll) * k * 0.8 - this.rollVel * c * 0.9) * dt;
    this.roll += this.rollVel * dt;
    // wobble from a bent hub shakes the body a little
    let wob = 0;
    for (let i = 0; i < 4; i++) wob += dmg.wobble[i] * Math.sin(this.wheelPhase[i]);
    if (wob) this.rollVel += wob * Math.min(absV, 40) * 0.6 * dt;
    if (this.scrape > 0.05) this.pitchVel += (this.rand() - 0.5) * this.scrape * 3 * dt * 60 * 0.05;
  }

  /** World-space wheel centre for effects and skid marks. */
  wheelWorld(index: number, out = new THREE.Vector3()): THREE.Vector3 {
    const [x, , z] = this.offsets[index];
    const q = this.chassis.quaternion;
    const yaw = this.yaw(q);
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    return out.set(this.chassis.position.x + x * c + z * s, this.def.dims.wheelRadius, this.chassis.position.z - x * s + z * c);
  }

  removeFromWorld() {
    this.world.removeBody(this.chassis);
  }
}
