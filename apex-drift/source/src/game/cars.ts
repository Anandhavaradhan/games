// ---------------------------------------------------------------------------
// The car line-up. Every car is an original design made for this game: the
// names, shapes and badges are invented. Each entry drives both the visual
// model (body profile curves, glazing, lights, wings, wheels, interior) and
// the physics model (mass, engine, gearbox, drivetrain, aero, brakes, tyres).
//
// Local car space: +Z forward, +Y up, +X to the car's left, origin on the
// ground midway between the axles.
// ---------------------------------------------------------------------------

export type Pts = [number, number][];

export interface CarDims {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  frontAxleZ: number;
  rearAxleZ: number;
  trackFront: number;
  trackRear: number;
  wheelRadius: number;
  rimRadius: number;
  tyreWidthFront: number;
  tyreWidthRear: number;
  /** Physics body centre height (the body is kept level). */
  rideHeight: number;
}

/** Profile curves of the body shell, in metres (z, value). */
export interface BodyShape {
  /** Roof / bonnet / boot top line, side view. */
  top: Pts;
  /** Shoulder (belt) line, side view. */
  belt: Pts;
  /** Lower edge of the body, side view. */
  bottom: Pts;
  /** Half width of the body at the shoulder, plan view. */
  halfW: Pts;
  /** Half width of the roof / bonnet crown, plan view. */
  topW: Pts;
  /** Wheel arch radius. */
  archR: number;
}

export interface Glazing {
  /** A-pillar foot (at the belt) and head (at the roof edge). */
  aBase: number;
  aTop: number;
  /** Rear end of the side glass at the belt and at the roof. */
  cBase: number;
  cTop: number;
  /** Body-colour or black pillars that split the side glass. */
  pillars: number[];
  /** Cowl line where the windscreen meets the bonnet. */
  cowl: number;
  /** Rear glass: lower and upper ends (z), or null for none. */
  rear: [number, number] | null;
  /** Vertical shut lines of the doors. */
  doors: number[];
  /** Bonnet rear edge, boot lid lines (front, back) and engine cover lines. */
  bonnet: number;
  boot: [number, number] | null;
  /** Louvred engine cover (mid-engine cars), z range. */
  louvres?: [number, number];
  /** Black side air intake behind the doors (mid-engine cars), z range. */
  sideIntake?: [number, number];
}

export interface CarStyle {
  lights: 'slim' | 'round' | 'square' | 'blade';
  tail: 'bar' | 'pair' | 'round' | 'blade';
  grille: 'hex' | 'bars' | 'mesh' | 'closed' | 'wide';
  wing: 'duck' | 'lip' | 'gt' | 'roof' | 'none' | 'active' | 'swan' | 'tcr';
  wheel: 'twin5' | 'ten' | 'mesh' | 'turbine' | 'six' | 'five';
  rimColor: number;
  /** Exhaust tip x positions, height and size. */
  exhaust: { xs: number[]; y: number; r: number; z?: number; square?: boolean };
  hoodScoop?: boolean;
  roofScoop?: boolean;
  mudflaps?: boolean;
  cage?: boolean;
  canards?: boolean;
  /** Wide, bolted-on wheel arch flares. */
  flares?: boolean;
  /** Stripes painted in the accent colour along the centre line. */
  stripes?: boolean;
  /** Driver's hip position (left-hand drive: +x). */
  seat: { x: number; z: number; y: number };
  plate: string;
  badge: string;
}

export interface CarPhysics {
  mass: number;
  /** Yaw inertia, kg m^2. */
  iyy: number;
  cgHeight: number;
  torque: Pts;
  rpmIdle: number;
  rpmLimit: number;
  upshift: number;
  downshift: number;
  gears: number[];
  reverse: number;
  finalDrive: number;
  efficiency: number;
  shiftTime: number;
  /** Drag coefficient times frontal area. */
  cda: number;
  /** Downforce coefficient times area. */
  cla: number;
  /** Share of the downforce on the front axle. */
  aeroFront: number;
  /** Total brake force capacity in g. */
  brakeG: number;
  brakeFront: number;
  /** Tyre grip on dry tarmac (friction coefficient). */
  grip: number;
  peakSlipFront: number;
  peakSlipRear: number;
  drive: 'RWD' | 'FWD' | 'AWD';
  /** AWD: share of the drive torque sent to the front axle. */
  frontShare: number;
  steerLock: number;
  electric?: boolean;
}

export interface CarSound {
  /** Firing pulses per crank revolution (cylinders / 2). 0 = electric. */
  pulses: number;
  /** Uneven-firing "burble" depth (cross-plane V8s burble, inline engines don't). */
  burble: number;
  /** Brightness of the exhaust note, 0.6 (deep) .. 1.6 (shrill). */
  bright: number;
  /** Turbo whistle level. */
  turbo: number;
}

export interface CarDef {
  id: string;
  name: string;
  maker: string;
  carClass: 'Street' | 'Sport' | 'GT' | 'Super';
  blurb: string;
  layout: string;
  engine: string;
  dims: CarDims;
  shape: BodyShape;
  glazing: Glazing;
  style: CarStyle;
  phys: CarPhysics;
  sound: CarSound;
}

const zs = (pts: Pts) => pts;

// ---------------------------------------------------------------------------
// 1. Apex GT: front-engined 2+2 grand tourer, RWD
// ---------------------------------------------------------------------------
const apexGT: CarDef = {
  id: 'apex-gt',
  name: 'Apex GT',
  maker: 'Apex',
  carClass: 'GT',
  blurb: 'GT racer built from a front-engined grand tourer. Balanced, forgiving, quick everywhere.',
  layout: 'Front engine, rear-wheel drive',
  engine: '4.0 V8',
  dims: {
    length: 4.46, width: 1.9, height: 1.24, wheelbase: 2.62, frontAxleZ: 1.36, rearAxleZ: -1.26,
    trackFront: 1.62, trackRear: 1.64, wheelRadius: 0.335, rimRadius: 0.243, tyreWidthFront: 0.255, tyreWidthRear: 0.295,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.23, 0.74], [-2.17, 0.93], [-2.0, 0.985], [-1.7, 1.0], [-1.25, 1.06], [-0.75, 1.19], [-0.35, 1.245], [0.1, 1.25], [0.35, 1.2], [0.85, 0.955], [1.1, 0.91], [1.6, 0.865], [1.95, 0.8], [2.12, 0.72], [2.2, 0.62], [2.23, 0.5]]),
    belt: zs([[-2.23, 0.7], [-2.15, 0.86], [-1.9, 0.9], [-1.3, 0.905], [-0.6, 0.875], [0.4, 0.85], [0.9, 0.84], [1.5, 0.82], [1.95, 0.76], [2.15, 0.66], [2.23, 0.5]]),
    bottom: zs([[-2.23, 0.42], [-2.12, 0.3], [-1.9, 0.2], [-1.6, 0.16], [1.7, 0.15], [2.05, 0.17], [2.2, 0.24], [2.23, 0.32]]),
    halfW: zs([[-2.23, 0.7], [-2.17, 0.84], [-2.0, 0.92], [-1.55, 0.965], [-1.1, 0.96], [-0.5, 0.93], [0.3, 0.915], [0.9, 0.93], [1.35, 0.94], [1.8, 0.915], [2.05, 0.86], [2.17, 0.78], [2.23, 0.62]]),
    topW: zs([[-2.23, 0.55], [-2.0, 0.78], [-1.6, 0.8], [-1.2, 0.74], [-0.7, 0.64], [-0.2, 0.6], [0.2, 0.6], [0.6, 0.66], [0.9, 0.76], [1.4, 0.8], [1.9, 0.74], [2.2, 0.5], [2.23, 0.4]]),
    archR: 0.425,
  },
  glazing: {
    aBase: 0.8, aTop: 0.3, cBase: -0.98, cTop: -0.46, pillars: [-0.14], cowl: 0.865,
    rear: [-1.24, -0.55], doors: [0.8, -0.98], bonnet: 0.98, boot: [-1.3, -2.05],
  },
  style: {
    lights: 'slim', tail: 'bar', grille: 'hex', wing: 'swan', wheel: 'twin5', rimColor: 0xc9ccd1,
    exhaust: { xs: [-0.54, -0.42, 0.42, 0.54], y: 0.27, r: 0.045 },
    seat: { x: 0.38, z: -0.25, y: 0.32 }, plate: 'APX 07', badge: 'APEX',
  },
  phys: {
    mass: 1380, iyy: 2300, cgHeight: 0.5,
    torque: [[0, 180], [1000, 270], [2000, 345], [3000, 405], [4000, 450], [5000, 470], [6000, 462], [7000, 436], [7800, 398], [8200, 0]],
    rpmIdle: 900, rpmLimit: 7800, upshift: 7350, downshift: 3100,
    gears: [3.55, 2.36, 1.78, 1.4, 1.14, 0.94], reverse: 3.25, finalDrive: 3.7, efficiency: 0.88, shiftTime: 0.16,
    cda: 0.66, cla: 0.55, aeroFront: 0.44, brakeG: 1.3, brakeFront: 0.64, grip: 1.16, peakSlipFront: 0.1, peakSlipRear: 0.115,
    drive: 'RWD', frontShare: 0, steerLock: 0.58,
  },
  sound: { pulses: 4, burble: 0.28, bright: 1, turbo: 0 },
};

// ---------------------------------------------------------------------------
// 2. Kestrel R: five-door hot hatch, turbo four, FWD
// ---------------------------------------------------------------------------
const kestrel: CarDef = {
  id: 'kestrel-r',
  name: 'Kestrel R',
  maker: 'Kestrel',
  carClass: 'Street',
  blurb: 'Touring-car racer from a five-door hot hatch: turbo four, front-wheel drive, roof-height wing.',
  layout: 'Front engine, front-wheel drive',
  engine: '2.0 turbo I4',
  dims: {
    length: 4.12, width: 1.8, height: 1.44, wheelbase: 2.62, frontAxleZ: 1.33, rearAxleZ: -1.29,
    trackFront: 1.56, trackRear: 1.55, wheelRadius: 0.318, rimRadius: 0.229, tyreWidthFront: 0.235, tyreWidthRear: 0.235,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.06, 0.62], [-2.04, 0.92], [-2.0, 1.22], [-1.93, 1.37], [-1.75, 1.425], [-1.2, 1.44], [-0.4, 1.44], [0.15, 1.42], [0.35, 1.36], [0.62, 1.16], [0.86, 0.99], [1.2, 0.935], [1.6, 0.885], [1.88, 0.8], [2.0, 0.68], [2.06, 0.52]]),
    belt: zs([[-2.06, 0.6], [-2.0, 0.9], [-1.7, 0.975], [-1.0, 0.96], [-0.2, 0.945], [0.6, 0.915], [1.2, 0.88], [1.7, 0.83], [1.95, 0.74], [2.06, 0.52]]),
    bottom: zs([[-2.06, 0.46], [-1.96, 0.26], [-1.76, 0.18], [1.62, 0.17], [1.9, 0.21], [2.03, 0.29], [2.06, 0.35]]),
    halfW: zs([[-2.06, 0.74], [-1.98, 0.85], [-1.7, 0.895], [-1.0, 0.89], [0.0, 0.88], [0.9, 0.885], [1.45, 0.895], [1.8, 0.865], [1.98, 0.8], [2.06, 0.68]]),
    topW: zs([[-2.06, 0.6], [-1.95, 0.66], [-1.75, 0.7], [-0.8, 0.71], [0.2, 0.69], [0.55, 0.72], [0.9, 0.79], [1.5, 0.8], [1.9, 0.72], [2.06, 0.52]]),
    archR: 0.4,
  },
  glazing: {
    aBase: 0.84, aTop: 0.3, cBase: -1.72, cTop: -1.8, pillars: [-0.12, -1.24], cowl: 0.9,
    rear: [-2.0, -1.88], doors: [0.86, -0.14, -1.2], bonnet: 0.96, boot: null,
  },
  style: {
    lights: 'square', tail: 'pair', grille: 'mesh', wing: 'tcr', wheel: 'ten', rimColor: 0x2c2f33,
    exhaust: { xs: [-0.06, 0.06], y: 0.26, r: 0.05 },
    seat: { x: 0.37, z: -0.18, y: 0.4 }, plate: 'KSR 2T', badge: 'KESTREL',
  },
  phys: {
    mass: 1290, iyy: 1900, cgHeight: 0.53,
    torque: [[0, 160], [1000, 250], [1800, 400], [2500, 420], [4500, 420], [5500, 400], [6300, 360], [6800, 320], [7100, 0]],
    rpmIdle: 850, rpmLimit: 6800, upshift: 6500, downshift: 2900,
    gears: [3.46, 2.13, 1.48, 1.12, 0.92, 0.78], reverse: 3.4, finalDrive: 3.94, efficiency: 0.9, shiftTime: 0.18,
    cda: 0.7, cla: 0.14, aeroFront: 0.5, brakeG: 1.2, brakeFront: 0.68, grip: 1.08, peakSlipFront: 0.1, peakSlipRear: 0.11,
    drive: 'FWD', frontShare: 1, steerLock: 0.6,
  },
  sound: { pulses: 2, burble: 0.06, bright: 1.25, turbo: 0.9 },
};

// ---------------------------------------------------------------------------
// 3. Ridge RS: rally-bred hatch, turbo four, AWD, arch flares and mud flaps
// ---------------------------------------------------------------------------
const ridge: CarDef = {
  id: 'ridge-rs',
  name: 'Ridge RS',
  maker: 'Ridge',
  carClass: 'Street',
  blurb: 'Rally-bred racer with four-wheel drive, wide arches and mud flaps. Grips anywhere.',
  layout: 'Front engine, all-wheel drive',
  engine: '2.0 turbo I4',
  dims: {
    length: 4.2, width: 1.86, height: 1.47, wheelbase: 2.6, frontAxleZ: 1.34, rearAxleZ: -1.26,
    trackFront: 1.6, trackRear: 1.6, wheelRadius: 0.322, rimRadius: 0.216, tyreWidthFront: 0.235, tyreWidthRear: 0.235,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.1, 0.64], [-2.08, 0.95], [-2.03, 1.25], [-1.95, 1.4], [-1.75, 1.455], [-1.2, 1.47], [-0.4, 1.47], [0.15, 1.45], [0.36, 1.39], [0.64, 1.18], [0.88, 1.01], [1.2, 0.97], [1.62, 0.92], [1.9, 0.84], [2.04, 0.7], [2.1, 0.54]]),
    belt: zs([[-2.1, 0.62], [-2.03, 0.92], [-1.72, 0.99], [-1.0, 0.98], [-0.2, 0.965], [0.6, 0.935], [1.2, 0.9], [1.72, 0.86], [1.98, 0.77], [2.1, 0.54]]),
    bottom: zs([[-2.1, 0.5], [-2.0, 0.3], [-1.8, 0.22], [1.66, 0.21], [1.94, 0.25], [2.07, 0.33], [2.1, 0.39]]),
    halfW: zs([[-2.1, 0.78], [-2.02, 0.89], [-1.72, 0.93], [-1.0, 0.905], [0.0, 0.895], [0.9, 0.905], [1.45, 0.925], [1.82, 0.89], [2.0, 0.82], [2.1, 0.7]]),
    topW: zs([[-2.1, 0.62], [-1.97, 0.68], [-1.75, 0.71], [-0.8, 0.72], [0.2, 0.7], [0.55, 0.73], [0.92, 0.8], [1.5, 0.82], [1.92, 0.74], [2.1, 0.54]]),
    archR: 0.42,
  },
  glazing: {
    aBase: 0.86, aTop: 0.31, cBase: -1.74, cTop: -1.82, pillars: [-0.12, -1.24], cowl: 0.92,
    rear: [-2.03, -1.9], doors: [0.88, -0.14, -1.2], bonnet: 0.98, boot: null,
  },
  style: {
    lights: 'square', tail: 'pair', grille: 'bars', wing: 'tcr', wheel: 'six', rimColor: 0xe8e8e8,
    exhaust: { xs: [0.42], y: 0.3, r: 0.06 },
    hoodScoop: true, roofScoop: true, mudflaps: true, flares: true,
    seat: { x: 0.37, z: -0.2, y: 0.42 }, plate: 'RDG 4WD', badge: 'RIDGE',
  },
  phys: {
    mass: 1380, iyy: 2000, cgHeight: 0.54,
    torque: [[0, 170], [1000, 280], [2000, 440], [3000, 460], [5000, 450], [6000, 420], [6800, 370], [7200, 0]],
    rpmIdle: 900, rpmLimit: 7000, upshift: 6700, downshift: 3200,
    gears: [3.31, 2.05, 1.48, 1.13, 0.92, 0.79], reverse: 3.4, finalDrive: 4.1, efficiency: 0.86, shiftTime: 0.15,
    cda: 0.75, cla: 0.28, aeroFront: 0.45, brakeG: 1.22, brakeFront: 0.65, grip: 1.1, peakSlipFront: 0.105, peakSlipRear: 0.115,
    drive: 'AWD', frontShare: 0.45, steerLock: 0.6,
  },
  sound: { pulses: 2, burble: 0.12, bright: 1.1, turbo: 1 },
};

// ---------------------------------------------------------------------------
// 4. Vanta S4: four-door sports saloon, twin-turbo V8, AWD
// ---------------------------------------------------------------------------
const vanta: CarDef = {
  id: 'vanta-s4',
  name: 'Vanta S4',
  maker: 'Vanta',
  carClass: 'Sport',
  blurb: 'Endurance racer built from a twin-turbo V8 saloon. Heavy, brutal and very stable.',
  layout: 'Front engine, all-wheel drive',
  engine: '4.0 twin-turbo V8',
  dims: {
    length: 4.8, width: 1.89, height: 1.42, wheelbase: 2.86, frontAxleZ: 1.48, rearAxleZ: -1.38,
    trackFront: 1.6, trackRear: 1.6, wheelRadius: 0.333, rimRadius: 0.242, tyreWidthFront: 0.255, tyreWidthRear: 0.275,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.4, 0.6], [-2.36, 0.86], [-2.25, 0.985], [-1.95, 1.015], [-1.58, 1.03], [-1.3, 1.12], [-0.95, 1.33], [-0.6, 1.405], [0.0, 1.42], [0.35, 1.39], [0.75, 1.18], [1.06, 0.995], [1.5, 0.925], [2.0, 0.865], [2.28, 0.76], [2.37, 0.64], [2.4, 0.52]]),
    belt: zs([[-2.4, 0.58], [-2.3, 0.86], [-2.0, 0.955], [-1.3, 0.975], [-0.5, 0.955], [0.5, 0.935], [1.2, 0.905], [1.9, 0.855], [2.3, 0.72], [2.4, 0.52]]),
    bottom: zs([[-2.4, 0.42], [-2.3, 0.26], [-2.05, 0.17], [1.9, 0.155], [2.25, 0.19], [2.38, 0.27], [2.4, 0.32]]),
    halfW: zs([[-2.4, 0.76], [-2.3, 0.88], [-2.0, 0.935], [-1.5, 0.945], [-0.6, 0.93], [0.6, 0.925], [1.5, 0.94], [2.0, 0.91], [2.3, 0.84], [2.4, 0.7]]),
    topW: zs([[-2.4, 0.62], [-2.1, 0.8], [-1.6, 0.8], [-1.2, 0.72], [-0.6, 0.68], [0.2, 0.68], [0.7, 0.74], [1.1, 0.82], [1.8, 0.82], [2.3, 0.64], [2.4, 0.48]]),
    archR: 0.42,
  },
  glazing: {
    aBase: 1.04, aTop: 0.37, cBase: -1.5, cTop: -0.93, pillars: [-0.12, -1.18], cowl: 1.1,
    rear: [-1.54, -0.97], doors: [1.05, -0.14, -1.28], bonnet: 1.14, boot: [-1.58, -2.32],
  },
  style: {
    lights: 'slim', tail: 'bar', grille: 'wide', wing: 'swan', wheel: 'five', rimColor: 0x3b3e43,
    exhaust: { xs: [-0.62, -0.5, 0.5, 0.62], y: 0.26, r: 0.05 },
    seat: { x: 0.38, z: 0.05, y: 0.38 }, plate: 'VNT 4S', badge: 'VANTA',
  },
  phys: {
    mass: 1690, iyy: 2900, cgHeight: 0.52,
    torque: [[0, 250], [1000, 400], [1800, 640], [2500, 660], [5000, 660], [6000, 620], [6800, 560], [7200, 0]],
    rpmIdle: 750, rpmLimit: 7000, upshift: 6700, downshift: 3000,
    gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], reverse: 3.3, finalDrive: 3.15, efficiency: 0.86, shiftTime: 0.12,
    cda: 0.72, cla: 0.22, aeroFront: 0.46, brakeG: 1.25, brakeFront: 0.64, grip: 1.12, peakSlipFront: 0.1, peakSlipRear: 0.115,
    drive: 'AWD', frontShare: 0.38, steerLock: 0.56,
  },
  sound: { pulses: 4, burble: 0.2, bright: 0.95, turbo: 0.6 },
};

// ---------------------------------------------------------------------------
// 5. Brawler 66: long-bonnet muscle coupe, big naturally aspirated V8, RWD
// ---------------------------------------------------------------------------
const brawler: CarDef = {
  id: 'brawler-66',
  name: 'Brawler 66',
  maker: 'Brawler',
  carClass: 'GT',
  blurb: 'Long-bonnet V8 muscle racer on a pedestal wing. Loud, heavy and loose at the rear.',
  layout: 'Front engine, rear-wheel drive',
  engine: '5.8 V8',
  dims: {
    length: 4.84, width: 1.93, height: 1.36, wheelbase: 2.78, frontAxleZ: 1.52, rearAxleZ: -1.26,
    trackFront: 1.62, trackRear: 1.64, wheelRadius: 0.345, rimRadius: 0.242, tyreWidthFront: 0.275, tyreWidthRear: 0.305,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.42, 0.62], [-2.38, 0.9], [-2.25, 0.99], [-1.9, 1.01], [-1.58, 1.04], [-1.0, 1.2], [-0.55, 1.33], [-0.15, 1.36], [0.15, 1.34], [0.5, 1.1], [0.72, 0.995], [1.2, 0.96], [1.8, 0.935], [2.2, 0.885], [2.36, 0.8], [2.42, 0.62]]),
    belt: zs([[-2.42, 0.6], [-2.35, 0.88], [-2.0, 0.93], [-1.3, 0.95], [-0.4, 0.92], [0.6, 0.91], [1.5, 0.9], [2.1, 0.86], [2.35, 0.78], [2.42, 0.6]]),
    bottom: zs([[-2.42, 0.42], [-2.32, 0.27], [-2.05, 0.18], [2.0, 0.17], [2.3, 0.2], [2.4, 0.3], [2.42, 0.36]]),
    halfW: zs([[-2.42, 0.82], [-2.3, 0.93], [-2.0, 0.965], [-1.4, 0.96], [-0.7, 0.935], [0.4, 0.93], [1.3, 0.95], [1.9, 0.94], [2.3, 0.9], [2.42, 0.84]]),
    topW: zs([[-2.42, 0.7], [-2.0, 0.85], [-1.5, 0.82], [-1.0, 0.7], [-0.5, 0.64], [0.1, 0.64], [0.5, 0.72], [0.9, 0.84], [1.8, 0.86], [2.3, 0.82], [2.42, 0.78]]),
    archR: 0.43,
  },
  glazing: {
    aBase: 0.68, aTop: 0.12, cBase: -1.15, cTop: -0.62, pillars: [-0.76], cowl: 0.74,
    rear: [-1.6, -0.56], doors: [0.69, -0.8], bonnet: 0.76, boot: [-1.62, -2.3],
  },
  style: {
    lights: 'round', tail: 'round', grille: 'bars', wing: 'gt', wheel: 'five', rimColor: 0xd8dadd,
    exhaust: { xs: [-0.6, 0.6], y: 0.28, r: 0.06, square: true },
    hoodScoop: true, stripes: true,
    seat: { x: 0.38, z: -0.3, y: 0.36 }, plate: 'BRL 66', badge: 'BRAWLER',
  },
  phys: {
    mass: 1720, iyy: 3000, cgHeight: 0.53,
    torque: [[0, 300], [1000, 430], [2000, 520], [3000, 560], [4200, 585], [5200, 570], [6200, 520], [6800, 470], [7100, 0]],
    rpmIdle: 800, rpmLimit: 6900, upshift: 6600, downshift: 2900,
    gears: [2.97, 2.07, 1.43, 1.0, 0.84, 0.62], reverse: 3.28, finalDrive: 3.73, efficiency: 0.88, shiftTime: 0.2,
    cda: 0.8, cla: 0.16, aeroFront: 0.48, brakeG: 1.18, brakeFront: 0.62, grip: 1.08, peakSlipFront: 0.1, peakSlipRear: 0.11,
    drive: 'RWD', frontShare: 0, steerLock: 0.56,
  },
  sound: { pulses: 4, burble: 0.4, bright: 0.78, turbo: 0 },
};

// ---------------------------------------------------------------------------
// 6. Strata RS: lightweight track coupe, high-revving straight six, big wing
// ---------------------------------------------------------------------------
const strata: CarDef = {
  id: 'strata-rs',
  name: 'Strata RS',
  maker: 'Strata',
  carClass: 'Sport',
  blurb: 'Lightweight cup racer: stripped cabin, slicks and a swan-neck wing.',
  layout: 'Front engine, rear-wheel drive',
  engine: '3.2 straight six',
  dims: {
    length: 4.05, width: 1.82, height: 1.22, wheelbase: 2.45, frontAxleZ: 1.24, rearAxleZ: -1.21,
    trackFront: 1.56, trackRear: 1.58, wheelRadius: 0.32, rimRadius: 0.229, tyreWidthFront: 0.245, tyreWidthRear: 0.285,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.025, 0.62], [-1.99, 0.86], [-1.85, 0.93], [-1.55, 0.95], [-1.2, 1.0], [-0.75, 1.13], [-0.35, 1.2], [0.0, 1.21], [0.25, 1.17], [0.6, 0.93], [0.85, 0.86], [1.3, 0.8], [1.7, 0.74], [1.92, 0.64], [2.0, 0.55], [2.025, 0.46]]),
    belt: zs([[-2.025, 0.6], [-1.95, 0.82], [-1.7, 0.86], [-1.1, 0.86], [-0.4, 0.83], [0.5, 0.8], [1.2, 0.77], [1.7, 0.71], [1.95, 0.6], [2.025, 0.46]]),
    bottom: zs([[-2.025, 0.4], [-1.92, 0.25], [-1.7, 0.14], [1.6, 0.125], [1.88, 0.15], [2.0, 0.22], [2.025, 0.28]]),
    halfW: zs([[-2.025, 0.72], [-1.95, 0.85], [-1.7, 0.91], [-1.3, 0.91], [-0.7, 0.87], [0.2, 0.86], [0.9, 0.89], [1.3, 0.9], [1.7, 0.87], [1.95, 0.78], [2.025, 0.6]]),
    topW: zs([[-2.025, 0.55], [-1.75, 0.74], [-1.4, 0.74], [-1.0, 0.66], [-0.5, 0.58], [0.0, 0.58], [0.4, 0.64], [0.75, 0.74], [1.3, 0.77], [1.8, 0.7], [2.025, 0.42]]),
    archR: 0.41,
  },
  glazing: {
    aBase: 0.62, aTop: 0.22, cBase: -0.95, cTop: -0.48, pillars: [-0.42], cowl: 0.68,
    rear: [-1.15, -0.5], doors: [0.63, -0.5], bonnet: 0.72, boot: [-1.2, -1.92],
  },
  style: {
    lights: 'slim', tail: 'pair', grille: 'mesh', wing: 'swan', wheel: 'mesh', rimColor: 0x2a2c2f,
    exhaust: { xs: [0.0], y: 0.24, r: 0.06 },
    cage: true, canards: true,
    seat: { x: 0.36, z: -0.3, y: 0.3 }, plate: 'STR 8K', badge: 'STRATA',
  },
  phys: {
    mass: 1110, iyy: 1600, cgHeight: 0.46,
    torque: [[0, 150], [1000, 230], [2000, 300], [3000, 340], [4500, 370], [6000, 375], [7500, 360], [8400, 330], [8800, 0]],
    rpmIdle: 1000, rpmLimit: 8600, upshift: 8300, downshift: 3900,
    gears: [3.1, 2.2, 1.7, 1.36, 1.12, 0.94], reverse: 3.3, finalDrive: 3.9, efficiency: 0.9, shiftTime: 0.1,
    cda: 0.66, cla: 1.05, aeroFront: 0.4, brakeG: 1.45, brakeFront: 0.62, grip: 1.22, peakSlipFront: 0.095, peakSlipRear: 0.105,
    drive: 'RWD', frontShare: 0, steerLock: 0.58,
  },
  sound: { pulses: 3, burble: 0.05, bright: 1.35, turbo: 0 },
};

// ---------------------------------------------------------------------------
// 7. Vespera V10: mid-engined supercar, naturally aspirated V10, AWD
// ---------------------------------------------------------------------------
const vespera: CarDef = {
  id: 'vespera-v10',
  name: 'Vespera V10',
  maker: 'Vespera',
  carClass: 'Super',
  blurb: 'Mid-engined GT racer with a screaming V10 behind your head and four-wheel drive.',
  layout: 'Mid engine, all-wheel drive',
  engine: '5.2 V10',
  dims: {
    length: 4.52, width: 1.96, height: 1.17, wheelbase: 2.62, frontAxleZ: 1.38, rearAxleZ: -1.24,
    trackFront: 1.68, trackRear: 1.64, wheelRadius: 0.34, rimRadius: 0.254, tyreWidthFront: 0.245, tyreWidthRear: 0.305,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.26, 0.58], [-2.22, 0.86], [-2.05, 0.975], [-1.6, 1.0], [-1.0, 1.03], [-0.55, 1.12], [-0.2, 1.16], [0.1, 1.17], [0.35, 1.12], [0.8, 0.9], [1.1, 0.82], [1.5, 0.78], [1.85, 0.72], [2.1, 0.6], [2.2, 0.5], [2.26, 0.4]]),
    belt: zs([[-2.26, 0.56], [-2.15, 0.84], [-1.8, 0.9], [-1.2, 0.88], [-0.5, 0.84], [0.3, 0.79], [1.0, 0.745], [1.6, 0.7], [2.0, 0.62], [2.26, 0.4]]),
    bottom: zs([[-2.26, 0.38], [-2.15, 0.24], [-1.9, 0.12], [1.8, 0.11], [2.1, 0.14], [2.24, 0.2], [2.26, 0.24]]),
    halfW: zs([[-2.26, 0.8], [-2.15, 0.92], [-1.8, 0.98], [-1.3, 0.98], [-0.6, 0.93], [0.2, 0.9], [0.9, 0.93], [1.4, 0.96], [1.85, 0.92], [2.1, 0.84], [2.26, 0.66]]),
    topW: zs([[-2.26, 0.66], [-1.9, 0.84], [-1.4, 0.82], [-0.9, 0.68], [-0.4, 0.56], [0.1, 0.56], [0.5, 0.64], [0.9, 0.76], [1.4, 0.84], [1.9, 0.78], [2.26, 0.5]]),
    archR: 0.43,
  },
  glazing: {
    aBase: 0.82, aTop: 0.32, cBase: -0.55, cTop: -0.3, pillars: [], cowl: 0.88,
    rear: [-0.78, -0.46], doors: [0.83, -0.56], bonnet: 0.92, boot: null,
    louvres: [-1.82, -0.86], sideIntake: [-1.0, -0.6],
  },
  style: {
    lights: 'slim', tail: 'blade', grille: 'wide', wing: 'swan', wheel: 'ten', rimColor: 0x1f2124,
    exhaust: { xs: [-0.36, 0.36], y: 0.34, r: 0.055, square: true },
    seat: { x: 0.34, z: 0.05, y: 0.26 }, plate: 'VSP 10', badge: 'VESPERA',
  },
  phys: {
    mass: 1520, iyy: 2200, cgHeight: 0.45,
    torque: [[0, 240], [1000, 330], [2500, 450], [4000, 520], [6500, 560], [7500, 550], [8300, 520], [8700, 480], [9000, 0]],
    rpmIdle: 1000, rpmLimit: 8700, upshift: 8400, downshift: 4000,
    gears: [3.13, 2.59, 1.96, 1.55, 1.24, 1.0, 0.8], reverse: 3.1, finalDrive: 4.1, efficiency: 0.87, shiftTime: 0.09,
    cda: 0.68, cla: 0.8, aeroFront: 0.42, brakeG: 1.4, brakeFront: 0.6, grip: 1.18, peakSlipFront: 0.1, peakSlipRear: 0.11,
    drive: 'AWD', frontShare: 0.3, steerLock: 0.56,
  },
  sound: { pulses: 5, burble: 0.08, bright: 1.45, turbo: 0 },
};

// ---------------------------------------------------------------------------
// 8. Ion Halo: electric hypercar, two motors, single-speed, AWD
// ---------------------------------------------------------------------------
const ion: CarDef = {
  id: 'ion-halo',
  name: 'Ion Halo',
  maker: 'Ion',
  carClass: 'Super',
  blurb: 'Electric prototype racer: instant torque from two motors and a heavy battery floor.',
  layout: 'Dual motor, all-wheel drive',
  engine: 'Two electric motors',
  dims: {
    length: 4.7, width: 2.0, height: 1.16, wheelbase: 2.8, frontAxleZ: 1.44, rearAxleZ: -1.36,
    trackFront: 1.7, trackRear: 1.68, wheelRadius: 0.345, rimRadius: 0.254, tyreWidthFront: 0.265, tyreWidthRear: 0.315,
    rideHeight: 0.62,
  },
  shape: {
    top: zs([[-2.35, 0.66], [-2.3, 0.88], [-2.15, 0.94], [-1.8, 0.97], [-1.3, 1.03], [-0.8, 1.1], [-0.3, 1.15], [0.1, 1.16], [0.4, 1.12], [0.8, 0.92], [1.1, 0.84], [1.6, 0.79], [2.0, 0.72], [2.25, 0.6], [2.35, 0.44]]),
    belt: zs([[-2.35, 0.64], [-2.25, 0.86], [-1.9, 0.9], [-1.2, 0.89], [-0.5, 0.86], [0.3, 0.81], [1.0, 0.77], [1.7, 0.72], [2.15, 0.6], [2.35, 0.44]]),
    bottom: zs([[-2.35, 0.42], [-2.25, 0.26], [-2.0, 0.14], [1.9, 0.13], [2.2, 0.16], [2.33, 0.22], [2.35, 0.26]]),
    halfW: zs([[-2.35, 0.8], [-2.25, 0.94], [-1.9, 1.0], [-1.3, 0.99], [-0.5, 0.95], [0.4, 0.94], [1.2, 0.97], [1.7, 0.96], [2.1, 0.88], [2.35, 0.7]]),
    topW: zs([[-2.35, 0.66], [-2.0, 0.8], [-1.5, 0.76], [-0.9, 0.66], [-0.3, 0.6], [0.2, 0.6], [0.6, 0.68], [1.0, 0.8], [1.6, 0.86], [2.1, 0.76], [2.35, 0.5]]),
    archR: 0.43,
  },
  glazing: {
    aBase: 0.84, aTop: 0.38, cBase: -1.2, cTop: -0.75, pillars: [], cowl: 0.9,
    rear: [-1.78, -0.7], doors: [0.85, -1.0], bonnet: 0.94, boot: [-1.9, -2.27],
  },
  style: {
    lights: 'blade', tail: 'blade', grille: 'closed', wing: 'swan', wheel: 'turbine', rimColor: 0x9aa0a6,
    exhaust: { xs: [], y: 0.3, r: 0.05 },
    seat: { x: 0.36, z: 0.0, y: 0.28 }, plate: 'ION 0E', badge: 'ION',
  },
  phys: {
    mass: 1960, iyy: 3100, cgHeight: 0.42,
    torque: [[0, 900], [6000, 900], [9000, 640], [12000, 470], [15000, 370], [16000, 340], [16600, 0]],
    rpmIdle: 0, rpmLimit: 16000, upshift: 99999, downshift: 0,
    gears: [1], reverse: 1, finalDrive: 6.0, efficiency: 0.92, shiftTime: 0,
    cda: 0.58, cla: 0.7, aeroFront: 0.44, brakeG: 1.35, brakeFront: 0.6, grip: 1.12, peakSlipFront: 0.1, peakSlipRear: 0.11,
    drive: 'AWD', frontShare: 0.45, steerLock: 0.56, electric: true,
  },
  sound: { pulses: 0, burble: 0, bright: 1, turbo: 0 },
};

export const CARS: CarDef[] = [apexGT, kestrel, ridge, vanta, strata, brawler, vespera, ion];
export const DEFAULT_CAR = apexGT;
// every car is prepared for racing: roll cage, dive planes and wide arches
for (const c of CARS) Object.assign(c.style, { cage: true, canards: true, flares: true });

export function carById(id: string | undefined | null): CarDef {
  return CARS.find((c) => c.id === id) ?? DEFAULT_CAR;
}

/** Wheel centre offsets in car space: FL, FR, RL, RR. */
export function wheelOffsets(d: CarDims): [number, number, number][] {
  return [
    [d.trackFront / 2, d.wheelRadius, d.frontAxleZ],
    [-d.trackFront / 2, d.wheelRadius, d.frontAxleZ],
    [d.trackRear / 2, d.wheelRadius, d.rearAxleZ],
    [-d.trackRear / 2, d.wheelRadius, d.rearAxleZ],
  ];
}

function torqueAt(curve: Pts, rpm: number) {
  for (let i = 1; i < curve.length; i++) {
    const [r1, t1] = curve[i];
    if (rpm <= r1) {
      const [r0, t0] = curve[i - 1];
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0);
    }
  }
  return 0;
}

/** Peak power (kW, metric hp) and the rpm it comes at, from the torque curve. */
export function peakPower(p: CarPhysics) {
  let best = 0;
  let at = 0;
  for (let rpm = 500; rpm <= p.rpmLimit; rpm += 50) {
    const kw = (torqueAt(p.torque, rpm) * rpm * 2 * Math.PI) / 60 / 1000;
    if (kw > best) {
      best = kw;
      at = rpm;
    }
  }
  return { kw: best, hp: best * 1.3596, rpm: at };
}

/** Top speed in km/h: where drag and rolling resistance use up the power, or the gearing runs out. */
export function topSpeed(c: CarDef) {
  const p = c.phys;
  const pw = peakPower(p).kw * 1000 * p.efficiency;
  let v = 10;
  for (let i = 0; i < 200; i++) {
    const need = (0.5 * 1.225 * p.cda * v * v + 0.013 * p.mass * 9.81) * v;
    v += (pw - need) / 20000;
  }
  const lastRatio = p.gears[p.gears.length - 1] * p.finalDrive;
  const geared = ((p.rpmLimit / lastRatio) * 2 * Math.PI * c.dims.wheelRadius) / 60;
  return Math.min(v, geared) * 3.6;
}

/** Ranking used to balance a mixed grid: power to weight and grip. */
export function performanceIndex(c: CarDef) {
  return (peakPower(c.phys).kw / c.phys.mass) * 1000;
}
