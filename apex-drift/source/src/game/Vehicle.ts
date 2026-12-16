import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { clamp, damp } from '../lib/math';
import { CAR, WHEEL_OFFSETS } from './carSpec';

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

export const RIDE_HEIGHT = CAR.rideHeight;
export const WHEEL_RADIUS = CAR.wheelRadius;

// ---------------------------------------------------------------------------
// Car data (a front-engine, rear-wheel-drive GT of about 390 hp)
// ---------------------------------------------------------------------------
const MASS = 1380;
const IYY = 2300; // yaw inertia, kg m^2
const CG_HEIGHT = 0.5;
const G = 9.81;

const RPM_IDLE = 900;
const RPM_LIMIT = 7800;
const RPM_UPSHIFT = 7350;
const RPM_DOWNSHIFT = 3100;
const TORQUE_CURVE: [number, number][] = [
  [0, 180],
  [1000, 270],
  [2000, 345],
  [3000, 405],
  [4000, 450],
  [5000, 470],
  [6000, 462],
  [7000, 436],
  [7800, 398],
  [8200, 0],
];
const GEARS = [3.55, 2.36, 1.78, 1.4, 1.14, 0.94];
const REVERSE_RATIO = 3.25;
const FINAL_DRIVE = 3.7;
const DRIVELINE_EFF = 0.88;
const SHIFT_TIME = 0.16;

const CDA = 0.66; // drag coefficient * frontal area
const CLA = 0.55; // downforce coefficient * area
const AIR = 1.225;
const ROLL_RES = 0.013;

const BRAKE_MAX = 1.3 * MASS * G; // total brake force capacity
const BRAKE_FRONT = 0.64;

const SURFACE_MU: Record<Surface, number> = { asphalt: 1.16, kerb: 1.02, grass: 0.58, gravel: 0.5 };
const SURFACE_DRAG: Record<Surface, number> = { asphalt: 0, kerb: 0.004, grass: 0.06, gravel: 0.16 };

// lateral slip curve: grip rises to a peak at PEAK_SLIP and falls to SLIDE_FRAC
const PEAK_SLIP_FRONT = 0.1;
const PEAK_SLIP_REAR = 0.115;
const SLIDE_FRAC = 0.78;

const SUBSTEPS = 4;

function torqueAt(rpm: number) {
  for (let i = 1; i < TORQUE_CURVE.length; i++) {
    const [r1, t1] = TORQUE_CURVE[i];
    if (rpm <= r1) {
      const [r0, t0] = TORQUE_CURVE[i - 1];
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
 * Four-wheel vehicle model on a cannon-es rigid body.
 *
 * Every physics step is split into sub-steps. In each one the model works out
 * the load on each tyre (static weight + aero downforce + longitudinal and
 * lateral load transfer), the slip angle of each contact patch, the lateral
 * force from a tyre slip curve, and the drive / brake force from the engine,
 * gearbox and brakes. Forces share each tyre's friction ellipse, so a driven
 * wheel that is spinning loses cornering grip (power oversteer) and a locked
 * rear wheel (handbrake) slides. The body is kept level and yaw-only so it
 * stays stable on the flat circuit; pitch and roll are simulated by a
 * spring-damper on the measured accelerations and applied to the visual model.
 *
 * Driver aids (on by default): ABS, traction control and a light stability
 * control that trims oversteer and adds a little counter-steer.
 */
export class Vehicle {
  readonly chassis: CANNON.Body;
  private world: CANNON.World;
  offroad = false;
  assists = true;
  /** Optional per-wheel surface lookup supplied by the game. */
  surfaceAt?: (x: number, z: number) => Surface;
  readonly wheelSurface: Surface[] = ['asphalt', 'asphalt', 'asphalt', 'asphalt'];

  // driveline state
  rpm = RPM_IDLE;
  gear = 1; // -1 reverse, 1..6
  private shiftTimer = 0;
  private reverseTimer = 0;
  wheelspin = 0;
  shifted = 0; // increments on each gear change (audio hook)

  // crash damage hooks (set by the game from DamageState)
  powerMul = 1;
  dragMul = 1;
  /** Static steering pull from bent suspension, radians (+ = left). */
  toe = 0;
  /** Slipstream: 0 = clean air, 1 = tucked right behind another car. */
  draft = 0;

  // tyre state
  readonly wheelSlip = [0, 0, 0, 0];
  readonly wheelSpinRate = [0, 0, 0, 0];
  readonly wheelLoad = [0, 0, 0, 0];
  private steer = 0;
  private ax = 0;
  private ay = 0;
  private yawRate = 0;

  // body motion (visual)
  private pitch = 0;
  private pitchVel = 0;
  private roll = 0;
  private rollVel = 0;

  private tmpF = new CANNON.Vec3();

  constructor(world: CANNON.World, position: CANNON.Vec3, yaw = 0) {
    this.world = world;
    this.chassis = new CANNON.Body({
      mass: MASS,
      shape: new CANNON.Box(new CANNON.Vec3(CAR.width / 2 - 0.02, 0.32, CAR.length / 2 - 0.04)),
      position: new CANNON.Vec3(position.x, RIDE_HEIGHT, position.z),
      angularDamping: 0,
      linearDamping: 0,
    });
    this.chassis.allowSleep = false;
    this.chassis.quaternion.setFromEuler(0, yaw, 0);
    world.addBody(this.chassis);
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
    return clamp(this.rpm / RPM_LIMIT, 0, 1);
  }

  get rpmLimit() {
    return RPM_LIMIT;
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
    this.rpm = RPM_IDLE;
    this.gear = 1;
    this.shiftTimer = 0;
    this.reverseTimer = 0;
    this.wheelspin = 0;
    for (let i = 0; i < 4; i++) {
      this.wheelSlip[i] = 0;
      this.wheelSpinRate[i] = 0;
    }
    this.chassis.wakeUp();
  }

  update(dt: number, input: VehicleInput) {
    const body = this.chassis;
    const q = body.quaternion;
    let yaw = this.yaw(q);
    const vel = body.velocity;

    // surfaces under each wheel (once per step)
    if (this.surfaceAt) {
      const s = Math.sin(yaw);
      const c = Math.cos(yaw);
      for (let i = 0; i < 4; i++) {
        const [ox, , oz] = WHEEL_OFFSETS[i];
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

    // automatic gearbox
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    if (this.gear > 0 && this.shiftTimer <= 0) {
      const wheelRpm = (Math.max(0, vLong) / CAR.wheelRadius) * (60 / (2 * Math.PI));
      const rpmIn = (g: number) => wheelRpm * GEARS[g - 1] * FINAL_DRIVE;
      if (this.gear < GEARS.length && rpmIn(this.gear) > RPM_UPSHIFT && throttle > 0.1) {
        this.gear++;
        this.shiftTimer = SHIFT_TIME;
        this.shifted++;
      } else if (this.gear > 1) {
        const down = brake > 0.2 ? 4300 : RPM_DOWNSHIFT;
        if (rpmIn(this.gear) < down && rpmIn(this.gear - 1) < RPM_UPSHIFT - 500) {
          this.gear--;
          this.shiftTimer = SHIFT_TIME * 0.8;
          this.shifted++;
        }
      }
    }
    const ratio = this.gear > 0 ? GEARS[this.gear - 1] : -REVERSE_RATIO;
    const totalRatio = ratio * FINAL_DRIVE;

    // engine speed: locked to the rear wheels, clutch slips at low speed
    const rearRoll = (this.wheelSpinRate[2] + this.wheelSpinRate[3]) * 0.5;
    const coupledRpm = Math.abs(rearRoll * totalRatio) * (60 / (2 * Math.PI));
    const launchRpm = RPM_IDLE + throttle * 3200;
    let targetRpm = Math.max(coupledRpm, coupledRpm < launchRpm ? launchRpm : coupledRpm);
    if (this.shiftTimer > 0) targetRpm = Math.max(RPM_IDLE, targetRpm * 0.92);
    targetRpm = clamp(targetRpm, RPM_IDLE, RPM_LIMIT + 120);
    this.rpm = damp(this.rpm, targetRpm, coupledRpm > launchRpm ? 30 : 9, dt);
    const limiter = this.rpm >= RPM_LIMIT;

    // engine torque at the wheels (total for the driven axle)
    let engineTorque = 0;
    if (this.shiftTimer <= 0) {
      if (throttle > 0.01 && !limiter) {
        engineTorque = torqueAt(this.rpm) * throttle * (input.nitro ? 1.45 : 1) * this.powerMul;
      } else if (throttle <= 0.01) {
        engineTorque = -(25 + this.rpm * 0.0105); // engine braking
      }
    }
    let driveForce = (engineTorque * totalRatio * DRIVELINE_EFF) / CAR.wheelRadius;
    if (this.gear < 0 && vLong < -7.5) driveForce = 0; // reverse speed cap
    if (throttle <= 0.01 && absV < 2) driveForce = 0;

    // --- steering --------------------------------------------------------
    const steerLimit = this.assists ? 0.58 / (1 + absV / 9) : 0.58 / (1 + absV / 14);
    let target: number;
    if (input.steerRad !== undefined) target = clamp(input.steerRad, -0.58, 0.58);
    else target = clamp(input.steer, -1, 1) * steerLimit;
    if (this.assists && input.steerRad === undefined && absV > 6) {
      // gentle counter-steer: point the front wheels along the slide
      target += clamp(this.slipAngle * 0.55, -0.25, 0.25);
    }
    const rate = Math.abs(target) < Math.abs(this.steer) ? 3.4 : 2.4;
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    const steer = this.steer + this.toe;

    // --- sub-stepped tyre integration ------------------------------------
    const h = dt / SUBSTEPS;
    let vx = vel.x;
    let vz = vel.z;
    let wy = body.angularVelocity.y;
    const vxStart = vx;
    const vzStart = vz;
    let spinSum = 0;
    const slipAcc = [0, 0, 0, 0];

    for (let step = 0; step < SUBSTEPS; step++) {
      const sy = Math.sin(yaw);
      const cy = Math.cos(yaw);
      const vLongB = vx * sy + vz * cy;
      const vLatB = vx * cy - vz * sy; // + = toward car's left (+X)
      const v2 = vx * vx + vz * vz;
      const downforce = 0.5 * AIR * CLA * v2;

      // tyre loads with load transfer
      const L = CAR.wheelbase;
      const staticFront = (MASS * G * (-CAR.rearAxleZ / L)) / 2;
      const staticRear = (MASS * G * (CAR.frontAxleZ / L)) / 2;
      const longT = (MASS * this.ax * CG_HEIGHT) / L / 2;
      const latF = ((MASS * this.ay * CG_HEIGHT) / CAR.trackFront) * 0.56;
      const latR = ((MASS * this.ay * CG_HEIGHT) / CAR.trackRear) * 0.44;
      const loads = [
        staticFront - longT - latF + downforce * 0.22,
        staticFront - longT + latF + downforce * 0.22,
        staticRear + longT - latR + downforce * 0.28,
        staticRear + longT + latR + downforce * 0.28,
      ];

      let fx = 0;
      let fz = 0;
      let tq = 0;
      for (let i = 0; i < 4; i++) {
        const Fz = Math.max(60, loads[i]);
        this.wheelLoad[i] = Fz;
        const [ox, , oz] = WHEEL_OFFSETS[i];
        // contact offset in world space
        const rx = ox * cy + oz * sy;
        const rz = -ox * sy + oz * cy;
        // contact patch velocity: v + w x r
        const cvx = vx + wy * rz;
        const cvz = vz - wy * rx;
        const front = i < 2;
        const wAng = yaw + (front ? steer : 0);
        const hx = Math.sin(wAng);
        const hz = Math.cos(wAng);
        const lx = Math.cos(wAng);
        const lz = -Math.sin(wAng);
        const wl = cvx * hx + cvz * hz;
        const wt = cvx * lx + cvz * lz;
        const surf = this.wheelSurface[i];
        const mu = SURFACE_MU[surf];
        const fMax = mu * Fz;

        let Fl = 0; // along wheel heading
        let Ft = 0; // along wheel lateral (+X side)
        let slip = 0;
        const locked = !front && input.handbrake;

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
          const peak = front ? PEAK_SLIP_FRONT : PEAK_SLIP_REAR;
          Ft = -Math.sign(alpha) * slipCurve(alpha, peak) * fMax;
          slip = clamp((Math.abs(alpha) - peak * 0.8) / (peak * 1.4), 0, 1);

          // longitudinal request: drive (rear) + brakes + rolling resistance
          let req = 0;
          if (!front) req += driveForce * 0.5;
          if (brake > 0) {
            const share = front ? BRAKE_FRONT : 1 - BRAKE_FRONT;
            const bf = (BRAKE_MAX * share * 0.5) * brake;
            if (Math.abs(wl) > 0.3) req -= Math.sign(wl) * bf;
            else req -= clamp(wl * 400, -bf, bf);
          }
          if (locked) req -= clamp(wl * 400, -fMax, fMax);
          req -= Math.sign(wl) * (ROLL_RES + SURFACE_DRAG[surf]) * Fz * Math.min(1, Math.abs(wl));

          // friction ellipse
          const avail = Math.sqrt(Math.max(0, fMax * fMax - Ft * Ft * 0.9));
          const isBrake = Math.sign(req) !== Math.sign(wl) && Math.abs(wl) > 0.3;
          if (Math.abs(req) > avail) {
            if (isBrake || (this.assists && !front)) {
              // ABS / traction control: hold the tyre at its limit
              req = Math.sign(req) * avail * 0.97;
              if (!isBrake && !front) spinSum += 0.25;
            } else {
              // wheelspin: kinetic friction and less side grip
              req = Math.sign(req) * fMax * 0.86;
              Ft *= 0.55;
              slip = Math.max(slip, 0.85);
              if (!front) spinSum += 1;
            }
          }
          Fl = req;
          const total = Math.hypot(Fl, Ft);
          if (total > fMax) {
            Fl *= fMax / total;
            Ft *= fMax / total;
          }
          const roll = wl / CAR.wheelRadius;
          this.wheelSpinRate[i] = !front && spinSum > 0.5 && throttle > 0.2 ? roll + Math.sign(driveForce || 1) * 18 : roll;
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
        const drag = 0.5 * AIR * CDA * v2 * this.dragMul * (1 - 0.32 * this.draft);
        fx -= (vx / sp) * drag;
        fz -= (vz / sp) * drag;
      }

      // stability control: trim yaw rate that exceeds what the tyres allow
      if (this.assists && !input.handbrake && Math.abs(vLongB) > 8) {
        const expected = (vLongB * Math.tan(steer)) / L;
        const maxYaw = (SURFACE_MU.asphalt * G) / Math.abs(vLongB);
        const ref = clamp(expected, -maxYaw, maxYaw);
        const excess = wy - ref;
        const slipB = Math.atan2(vLatB, Math.abs(vLongB));
        if (Math.abs(excess) > 0.08 && Math.abs(slipB) > 0.05) tq -= excess * 5200;
      }

      vx += (fx / MASS) * h;
      vz += (fz / MASS) * h;
      wy += (tq / IYY) * h;
      yaw += wy * h;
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
    const pitchTarget = clamp(-this.ax * 0.0042, -0.06, 0.06);
    const rollTarget = clamp(this.ay * 0.0046, -0.075, 0.075);
    const k = 85;
    const c = 10;
    this.pitchVel += ((pitchTarget - this.pitch) * k - this.pitchVel * c) * dt;
    this.pitch += this.pitchVel * dt;
    this.rollVel += ((rollTarget - this.roll) * k * 0.8 - this.rollVel * c * 0.9) * dt;
    this.roll += this.rollVel * dt;
  }

  /** World-space wheel centre for effects and skid marks. */
  wheelWorld(index: number, out = new THREE.Vector3()): THREE.Vector3 {
    const [x, , z] = WHEEL_OFFSETS[index];
    const q = this.chassis.quaternion;
    const yaw = this.yaw(q);
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    return out.set(this.chassis.position.x + x * c + z * s, WHEEL_RADIUS, this.chassis.position.z - x * s + z * c);
  }

  removeFromWorld() {
    this.world.removeBody(this.chassis);
  }
}
