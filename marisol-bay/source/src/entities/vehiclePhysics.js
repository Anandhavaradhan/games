// Vehicle dynamics in the ground plane: a two-axle tyre model with load transfer,
// a simple engine and gearbox, brakes, handbrake, and impulse collisions.
// Heading h: forward = (sin h, cos h). Side axis s = (cos h, -sin h) points to the car's left.
import { clamp, sign } from '../util.js';

export const SPECS = {
  brisa: { name: 'Brisa Hatch', mass: 1150, len: 4.05, wid: 1.78, hgt: 1.45, wb: 2.55, power: 85e3, vmax: 50, grip: 1.0, steer: 0.62, drive: 'fwd', seats: 4, kind: 'hatch' },
  solano: { name: 'Solano Sedan', mass: 1450, len: 4.75, wid: 1.85, hgt: 1.45, wb: 2.8, power: 130e3, vmax: 58, grip: 1.0, steer: 0.58, drive: 'rwd', seats: 4, kind: 'sedan' },
  baycab: { name: 'Bay Cab', mass: 1500, len: 4.8, wid: 1.85, hgt: 1.5, wb: 2.8, power: 120e3, vmax: 54, grip: 0.98, steer: 0.58, drive: 'rwd', seats: 4, kind: 'sedan', livery: 'cab' },
  vantera: { name: 'Vantera GT', mass: 1380, len: 4.5, wid: 1.95, hgt: 1.25, wb: 2.65, power: 340e3, vmax: 84, grip: 1.18, steer: 0.55, drive: 'rwd', seats: 2, kind: 'coupe' },
  kestrel: { name: 'Kestrel SUV', mass: 1950, len: 4.85, wid: 1.98, hgt: 1.75, wb: 2.9, power: 190e3, vmax: 56, grip: 0.95, steer: 0.55, drive: 'awd', seats: 5, kind: 'suv' },
  ridgeback: { name: 'Ridgeback Pickup', mass: 2050, len: 5.4, wid: 2.0, hgt: 1.85, wb: 3.3, power: 210e3, vmax: 52, grip: 0.92, steer: 0.52, drive: 'rwd', seats: 2, kind: 'pickup' },
  cargo: { name: 'Haulmark Van', mass: 2400, len: 5.6, wid: 2.05, hgt: 2.35, wb: 3.4, power: 140e3, vmax: 44, grip: 0.9, steer: 0.5, drive: 'rwd', seats: 2, kind: 'van' },
  patrol: { name: 'Bay PD Interceptor', mass: 1650, len: 4.95, wid: 1.92, hgt: 1.5, wb: 2.9, power: 300e3, vmax: 70, grip: 1.12, steer: 0.58, drive: 'awd', seats: 4, kind: 'sedan', livery: 'police' },
  marlin: { name: 'Marlin Convertible', mass: 1320, len: 4.6, wid: 1.82, hgt: 1.32, wb: 2.6, power: 160e3, vmax: 60, grip: 1.02, steer: 0.57, drive: 'rwd', seats: 2, kind: 'convertible' },
  surge: { name: 'Surge 600 Motorbike', mass: 260, len: 2.1, wid: 0.75, hgt: 1.15, wb: 1.42, power: 75e3, vmax: 66, grip: 1.05, steer: 0.6, drive: 'rwd', seats: 1, kind: 'bike' },
  gilt: { name: 'Gilt Line Brute', mass: 2300, len: 5.0, wid: 2.05, hgt: 1.85, wb: 3.0, power: 280e3, vmax: 60, grip: 1.0, steer: 0.52, drive: 'awd', seats: 4, kind: 'suv', livery: 'gilt' },
};

const G = 9.81;
const GEARS = [3.4, 2.1, 1.45, 1.1, 0.88, 0.72];

export class VehiclePhysics {
  constructor(specId, x = 0, z = 0, h = 0) {
    const s = SPECS[specId];
    this.specId = specId;
    this.spec = s;
    this.m = s.mass;
    this.L = s.wb;
    this.a = s.wb * 0.48; // cg to front axle
    this.b = s.wb - this.a; // cg to rear axle
    this.hl = s.len / 2;
    this.hw = s.wid / 2;
    this.I = this.m * (s.len * s.len + s.wid * s.wid) / 12 * 1.1;
    this.cgH = s.hgt * 0.38;
    this.mu = s.grip * 1.05;
    this.drag = (s.power * 0.82) / Math.pow(s.vmax, 3);
    this.roll = 0.012 * this.m * G;
    this.maxBrake = this.m * G * 1.05;
    this.x = x; this.z = z; this.h = h;
    this.vx = 0; this.vz = 0; this.r = 0;
    this.steerAngle = 0;
    this.throttle = 0; this.brake = 0; this.handbrake = 0;
    this.ax = 0; this.ay = 0; // body accelerations for suspension visuals
    this.gear = 1; this.rpm = 900; this.wheelSpin = 0;
    this.slipFront = 0; this.slipRear = 0; this.skid = 0;
    this.hp = 100;
    this.lastImpact = 0;
    this.asleep = false;
    this.wheelAngle = 0; // rolling angle for visuals
  }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get forwardSpeed() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }

  /** inputs: steer -1..1 (+1 = right), throttle 0..1, brake 0..1, handbrake 0..1. steerAngle may be set directly by AI. */
  setInput(steer, throttle, brake, handbrake, direct = false, noReverse = false) {
    this.noReverse = noReverse;
    this.inSteer = steer;
    this.throttle = throttle;
    this.brake = brake;
    this.handbrake = handbrake;
    this.directSteer = direct;
  }

  step(dt) {
    const s = this.spec;
    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    let u = this.vx * sh + this.vz * ch; // forward speed
    let w = this.vx * ch - this.vz * sh; // leftward speed
    const spd = Math.hypot(u, w);

    // steering: speed sensitive limit, smoothed
    const maxSteer = s.steer / (1 + spd * 0.045);
    let target = this.directSteer ? clamp(this.inSteer, -s.steer, s.steer) : -clamp(this.inSteer || 0, -1, 1) * maxSteer;
    if (!this.directSteer && Math.abs(this.inSteer || 0) < 0.05 && spd > 3) {
      // gentle self-centring toward the direction of travel (helps on touch screens)
      const slip = Math.atan2(w, Math.max(Math.abs(u), 1));
      target = clamp(slip * 0.35, -0.12, 0.12);
    }
    const rate = 3.2;
    this.steerAngle += clamp(target - this.steerAngle, -rate * dt, rate * dt);
    const d = this.steerAngle;

    // drive / brake intent, with automatic reverse
    let drive = 0, brakeF = 0;
    const thr = this.throttle, brk = this.brake;
    if (thr > 0.01) {
      if (u < -0.6) brakeF = thr * this.maxBrake; else drive = thr;
    }
    if (brk > 0.01) {
      if (u > 0.6 || this.noReverse) brakeF = Math.max(brakeF, brk * this.maxBrake); else drive = -brk * 0.55;
    }
    const absU = Math.abs(u);
    brakeF = Math.min(brakeF, this.m * absU / Math.max(dt, 1e-3)); // never push past a standstill
    // engine force with power limit
    const vEff = Math.max(absU, 4);
    let Fdrive = drive * Math.min(this.m * G * 0.95 * (s.drive === 'awd' ? 1.1 : 1), s.power / vEff);
    if (drive < 0 && u < -12) Fdrive = 0; // reverse speed limit

    // load transfer
    const Nf0 = this.m * G * this.b / this.L, Nr0 = this.m * G * this.a / this.L;
    const dN = clamp(this.m * this.ax * this.cgH / this.L, -Nf0 * 0.6, Nr0 * 0.6);
    const Nf = Nf0 - dN, Nr = Nr0 + dN;

    // tyre slip angles
    const uAbs = Math.max(absU, 0.5);
    const wf = w + this.a * this.r, wr = w - this.b * this.r;
    const latF = -u * Math.sin(d) + wf * Math.cos(d);
    const lonF = u * Math.cos(d) + wf * Math.sin(d);
    const alphaF = Math.atan2(latF, Math.max(Math.abs(lonF), 0.5));
    const alphaR = Math.atan2(wr, uAbs);
    const muF = this.mu, muR = this.mu * (this.handbrake > 0.5 ? 0.42 : 1);
    const pac = (alpha, N, mu) => -mu * N * Math.sin(1.45 * Math.atan(9.5 * alpha - 0.97 * (9.5 * alpha - Math.atan(9.5 * alpha))));
    let Fyf = pac(alphaF, Nf, muF);
    let Fyr = pac(alphaR, Nr, muR);

    // longitudinal forces split by drive layout
    const fShare = s.drive === 'fwd' ? 1 : s.drive === 'awd' ? 0.4 : 0;
    let Fxf = Fdrive * fShare, Fxr = Fdrive * (1 - fShare);
    // brakes 60/40, handbrake rear only
    const bdir = -sign(u);
    Fxf += bdir * brakeF * 0.6;
    Fxr += bdir * brakeF * 0.4;
    if (this.handbrake > 0.5) Fxr += bdir * Math.min(Nr * muR, absU * this.m * 2);
    // friction circles
    const circle = (Fx, Fy, N, mu) => {
      const lim = N * mu, mag = Math.hypot(Fx, Fy);
      if (mag > lim) { const k = lim / mag; return [Fx * k, Fy * k, mag / lim]; }
      return [Fx, Fy, mag / lim];
    };
    let sf, sr;
    [Fxf, Fyf, sf] = circle(Fxf, Fyf, Nf, muF);
    [Fxr, Fyr, sr] = circle(Fxr, Fyr, Nr, muR);
    this.slipFront = sf; this.slipRear = sr;
    // wheelspin / skid estimate for audio and marks
    this.skid = clamp(Math.max(Math.abs(alphaR) * 3 - 0.35, Math.abs(alphaF) * 3 - 0.45, (sr > 0.98 && thr > 0.8 && absU < 18) ? 0.7 : 0, (brakeF > 0 && absU > 8 && brk > 0.9) ? 0.3 : 0, this.handbrake > 0.5 && absU > 6 ? 0.8 : 0), 0, 1) * clamp(spd / 6, 0, 1);

    // body frame force sums (forward, left)
    const cd = Math.cos(d), sd = Math.sin(d);
    let Ff = Fxf * cd - Fyf * sd + Fxr;
    let Fs = Fxf * sd + Fyf * cd + Fyr;
    Ff -= this.drag * u * Math.abs(u) + this.roll * clamp(u, -1, 1);
    Fs -= this.drag * 2 * w * Math.abs(w);
    const torque = this.a * (Fxf * sd + Fyf * cd) - this.b * Fyr;

    const accF = Ff / this.m, accS = Fs / this.m;
    this.ax = accF; this.ay = accS;
    this.vx += (accF * sh + accS * ch) * dt;
    this.vz += (accF * ch - accS * sh) * dt;
    this.r += (torque / this.I) * dt;

    // low speed: kill creeping and yaw drift so cars park nicely
    if (spd < 1.2 && thr < 0.05 && brk < 0.05) {
      const k = Math.exp(-dt * 4);
      this.vx *= k; this.vz *= k; this.r *= k;
    }
    if (spd < 0.3) {
      // kinematic yaw at walking pace
      this.r = u * Math.tan(d) / this.L;
    }
    this.r = clamp(this.r, -4, 4);
    this.h += this.r * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    if (this.h > Math.PI) this.h -= Math.PI * 2; else if (this.h < -Math.PI) this.h += Math.PI * 2;

    // gearbox, for sound and the tachometer
    u = this.forwardSpeed;
    const wheelRpm = Math.abs(u) / 0.33 * 60 / (Math.PI * 2);
    const final = 3.6 * (s.vmax < 55 ? 1.05 : s.vmax > 75 ? 0.8 : 0.92);
    let rpm = wheelRpm * GEARS[this.gear - 1] * final;
    if (rpm > 6400 && this.gear < GEARS.length) this.gear++;
    else if (this.gear > 1 && wheelRpm * GEARS[this.gear - 2] * final < 3600) this.gear--;
    rpm = wheelRpm * GEARS[this.gear - 1] * final;
    const free = 900 + thr * 5200;
    this.rpm = clamp(Math.max(rpm, absU < 3 ? free * (1 - absU / 3) + rpm * (absU / 3) : rpm, 850), 850, 7000);
    if (sr > 0.99 && thr > 0.7 && absU < 15) this.rpm = clamp(this.rpm + 1800, 0, 7000);
    this.wheelAngle += u / 0.33 * dt;
  }

  corners() {
    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    const fx = sh * this.hl, fz = ch * this.hl, sx = ch * this.hw, sz = -sh * this.hw;
    return [
      [this.x + fx + sx, this.z + fz + sz], [this.x + fx - sx, this.z + fz - sz],
      [this.x - fx - sx, this.z - fz - sz], [this.x - fx + sx, this.z - fz + sz],
    ];
  }

  /** Point velocity at world point (px,pz) */
  pointVel(px, pz) {
    const rx = px - this.x, rz = pz - this.z;
    // d/dt of a body-fixed vector: rotating with yaw rate r, (rx,rz) -> r * (rz, -rx)
    return [this.vx + this.r * rz, this.vz - this.r * rx];
  }

  applyImpulse(jx, jz, px, pz) {
    this.vx += jx / this.m;
    this.vz += jz / this.m;
    const rx = px - this.x, rz = pz - this.z;
    this.r += (rz * jx - rx * jz) / this.I;
  }
}

// ---- collision helpers ----
function obbAxes(v) {
  const sh = Math.sin(v.h), ch = Math.cos(v.h);
  return [[sh, ch], [ch, -sh]];
}

function project(pts, ax) {
  let mn = Infinity, mx = -Infinity;
  for (const p of pts) { const d = p[0] * ax[0] + p[1] * ax[1]; if (d < mn) mn = d; if (d > mx) mx = d; }
  return [mn, mx];
}

/** SAT between a vehicle and polygon points; returns {nx,nz,depth} pushing vehicle out, or null */
function sat(pa, pb, axes) {
  let best = null;
  for (const ax of axes) {
    const [a0, a1] = project(pa, ax), [b0, b1] = project(pb, ax);
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return null;
    if (!best || o < best.depth) {
      const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
      const s = ca < cb ? -1 : 1;
      best = { nx: ax[0] * s, nz: ax[1] * s, depth: o };
    }
  }
  return best;
}

function inside(poly, p) {
  let pos = 0, neg = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    if (c > 0) pos++; else if (c < 0) neg++;
  }
  return pos === 0 || neg === 0;
}

function contactPoint(pa, pb, n) {
  let sx = 0, sz = 0, k = 0;
  for (const p of pa) if (inside(pb, p)) { sx += p[0]; sz += p[1]; k++; }
  if (!k) for (const p of pb) if (inside(pa, p)) { sx += p[0]; sz += p[1]; k++; }
  if (k) return [sx / k, sz / k];
  // edge-edge: deepest point of A along -n, averaged with deepest of B along +n
  let ma = Infinity, pA = pa[0];
  for (const p of pa) { const d = p[0] * n[0] + p[1] * n[1]; if (d < ma) { ma = d; pA = p; } }
  let mb = -Infinity, pB = pb[0];
  for (const p of pb) { const d = p[0] * n[0] + p[1] * n[1]; if (d > mb) { mb = d; pB = p; } }
  // pick whichever lies inside the other shape region; average is a good approximation
  return [(pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2];
}

/** Resolve vehicle vs static box/circle. Returns impact speed (m/s) or 0 */
export function collideStatic(v, obj, restitution = 0.25) {
  const pa = v.corners();
  let res, cp;
  if (obj.box) {
    const pb = [[obj.minX, obj.minZ], [obj.maxX, obj.minZ], [obj.maxX, obj.maxZ], [obj.minX, obj.maxZ]];
    res = sat(pa, pb, [...obbAxes(v), [1, 0], [0, 1]]);
    if (!res) return 0;
    cp = contactPoint(pa, pb, [res.nx, res.nz]);
  } else {
    // circle: closest point on the OBB
    const sh = Math.sin(v.h), ch = Math.cos(v.h);
    const dx = obj.x - v.x, dz = obj.z - v.z;
    const lf = dx * sh + dz * ch, ls = dx * ch - dz * sh;
    const cf = clamp(lf, -v.hl, v.hl), cs = clamp(ls, -v.hw, v.hw);
    const px = v.x + cf * sh + cs * ch, pz = v.z + cf * ch - cs * sh;
    let nx = px - obj.x, nz = pz - obj.z;
    let dd = Math.hypot(nx, nz);
    if (dd > obj.r) return 0;
    if (dd < 1e-4) { nx = -dx; nz = -dz; dd = Math.hypot(nx, nz) || 1; }
    res = { nx: nx / dd, nz: nz / dd, depth: obj.r - dd };
    cp = [px, pz];
  }
  v.x += res.nx * res.depth;
  v.z += res.nz * res.depth;
  const [pvx, pvz] = v.pointVel(cp[0], cp[1]);
  const vn = pvx * res.nx + pvz * res.nz;
  if (vn >= 0) return 0;
  const rx = cp[0] - v.x, rz = cp[1] - v.z;
  const rn = rz * res.nx - rx * res.nz;
  const j = -(1 + restitution) * vn / (1 / v.m + rn * rn / v.I);
  v.applyImpulse(res.nx * j, res.nz * j, cp[0], cp[1]);
  // tangential friction
  const tx = -res.nz, tz = res.nx;
  const [qvx, qvz] = v.pointVel(cp[0], cp[1]);
  const vt = qvx * tx + qvz * tz;
  const rt = rz * tx - rx * tz;
  const jt = clamp(-vt / (1 / v.m + rt * rt / v.I), -Math.abs(j) * 0.4, Math.abs(j) * 0.4);
  v.applyImpulse(tx * jt, tz * jt, cp[0], cp[1]);
  return -vn;
}

/** Vehicle vs vehicle. Returns impact speed or 0 */
export function collidePair(a, b, restitution = 0.2) {
  const dxc = a.x - b.x, dzc = a.z - b.z;
  const rr = a.hl + a.hw + b.hl + b.hw;
  if (dxc * dxc + dzc * dzc > rr * rr) return 0;
  const pa = a.corners(), pb = b.corners();
  const res = sat(pa, pb, [...obbAxes(a), ...obbAxes(b)]);
  if (!res) return 0;
  const n = [res.nx, res.nz];
  const cp = contactPoint(pa, pb, n);
  const ima = a.kinematic ? 0 : 1 / a.m, imb = b.kinematic ? 0 : 1 / b.m;
  const tot = ima + imb || 1;
  a.x += n[0] * res.depth * ima / tot; a.z += n[1] * res.depth * ima / tot;
  b.x -= n[0] * res.depth * imb / tot; b.z -= n[1] * res.depth * imb / tot;
  const [avx, avz] = a.pointVel(cp[0], cp[1]);
  const [bvx, bvz] = b.pointVel(cp[0], cp[1]);
  const vn = (avx - bvx) * n[0] + (avz - bvz) * n[1];
  if (vn >= 0) return 0;
  const rax = cp[0] - a.x, raz = cp[1] - a.z, rbx = cp[0] - b.x, rbz = cp[1] - b.z;
  const ran = raz * n[0] - rax * n[1], rbn = rbz * n[0] - rbx * n[1];
  const iia = a.kinematic ? 0 : 1 / a.I, iib = b.kinematic ? 0 : 1 / b.I;
  const j = -(1 + restitution) * vn / (ima + imb + ran * ran * iia + rbn * rbn * iib);
  if (!a.kinematic) a.applyImpulse(n[0] * j, n[1] * j, cp[0], cp[1]);
  if (!b.kinematic) b.applyImpulse(-n[0] * j, -n[1] * j, cp[0], cp[1]);
  a.asleep = false; b.asleep = false;
  return -vn;
}

// ---- watercraft ----
SPECS.skiff = { name: 'Sandbar 22 Boat', mass: 1400, len: 6.6, wid: 2.3, hgt: 1.6, wb: 4, power: 150e3, vmax: 24, grip: 1, steer: 0.6, drive: 'prop', seats: 4, kind: 'boat', water: true };
SPECS.jetski = { name: 'Riptide Jet Ski', mass: 380, len: 3.1, wid: 1.15, hgt: 1.1, wb: 2, power: 70e3, vmax: 28, grip: 1, steer: 0.7, drive: 'jet', seats: 1, kind: 'jetski', water: true };

/** Planing boat: thrust, quadratic drag, strong sideways keel drag, rudder turning. */
export class BoatPhysics extends VehiclePhysics {
  constructor(specId, x, z, h) {
    super(specId, x, z, h);
    this.bob = 0;
    this.drag = (this.spec.power * 0.8) / Math.pow(this.spec.vmax, 3);
  }
  step(dt) {
    const s = this.spec;
    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    let u = this.vx * sh + this.vz * ch;
    let w = this.vx * ch - this.vz * sh;
    const steer = this.directSteer ? this.inSteer / s.steer : -clamp(this.inSteer || 0, -1, 1);
    this.steerAngle += clamp(steer * s.steer - this.steerAngle, -3 * dt, 3 * dt);
    const thr = this.throttle, brk = this.brake;
    let F = 0;
    if (thr > 0.01) F = thr * Math.min(this.m * 6, s.power / Math.max(Math.abs(u), 3));
    if (brk > 0.01) F -= brk * Math.min(this.m * 3, s.power * 0.4 / Math.max(Math.abs(u), 3));
    F -= this.drag * u * Math.abs(u) + this.m * 0.6 * u * (Math.abs(u) < 4 ? 1 : 0.15);
    const au = F / this.m;
    u += au * dt;
    // keel: kill sideways speed (less for a jet ski when it is skipping)
    const keel = s.kind === 'jetski' ? 2.6 : 4;
    const aw = -w * keel;
    w += aw * dt;
    // turning: a jet or prop turns even at low speed when thrusting
    const auth = Math.min(1, Math.abs(u) / 6) + thr * 0.35;
    const targetR = (this.steerAngle / s.steer) * (s.kind === 'jetski' ? 1.9 : 1.1) * auth * (u < -0.5 ? -1 : 1);
    this.r += (targetR - this.r) * Math.min(1, dt * 3);
    this.h += this.r * dt;
    if (this.h > Math.PI) this.h -= Math.PI * 2; else if (this.h < -Math.PI) this.h += Math.PI * 2;
    const nsh = Math.sin(this.h), nch = Math.cos(this.h);
    this.vx = u * nsh + w * nch;
    this.vz = u * nch - w * nsh;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.ax = au; this.ay = this.r * u;
    this.rpm = clamp(1000 + thr * 5500 + Math.abs(u) * 60, 900, 7000);
    this.gear = 1;
    this.skid = 0;
    this.wheelAngle = 0;
    this.bob += dt;
  }
}
