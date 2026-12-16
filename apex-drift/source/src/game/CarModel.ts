import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { contactShadowTexture } from '../lib/textures';
import { clamp } from '../lib/math';
import { DEFAULT_CAR, wheelOffsets, type CarDef, type Pts } from './cars';

/*
 * The cars, modelled in code from their CarDef (see cars.ts).
 *
 * Each body shell is lofted from ~100 cross-sections whose shape is driven by
 * the car's side-view and plan-view profile curves, with the wheel arches cut
 * into the lower edge. A per-car "livery" texture lays out the glazing, shut
 * lines, vents and black trim in (length, around-the-body) UV space, and a
 * matching roughness/metalness map gives paint and plastics their own finish.
 * The glass is cut out of the paint with a mask and drawn as its own tinted,
 * see-through layer on the same (dentable) geometry, so you can see into the
 * cabin: dashboard, seats, steering wheel and a driver in a helmet. The
 * inside of the shell is drawn as dark trim (headlining and door cards).
 *
 * Local space: +Z forward, +Y up, +X is the car's left. Origin on the ground
 * midway between the axles.
 */

// ---------------------------------------------------------------------------
// profile curves (monotone cubic so nothing overshoots)
// ---------------------------------------------------------------------------

function monotone(keys: [number, number][]) {
  const n = keys.length;
  const xs = keys.map((k) => k[0]);
  const ys = keys.map((k) => k[1]);
  const d: number[] = [];
  const m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

const SUB = 3; // spline subdivisions per control segment
const CTRL = 8; // control points per half section
const HALF_PTS = (CTRL - 1) * SUB + 1; // 22
const RING = HALF_PTS * 2 - 1; // 43 (bottom centre duplicated at both ends)
/** v coordinate of half-section control point k (left side, 0..0.5). */
const vOf = (k: number) => (k * SUB) / (RING - 1);
const TEX = 1024;

/** Everything about one car's body shape, built once per car. */
export interface BodyKit {
  def: CarDef;
  HL: number;
  yTop: (z: number) => number;
  yBelt: (z: number) => number;
  yBottom: (z: number) => number;
  halfW: (z: number) => number;
  topW: (z: number) => number;
  archAt: (z: number) => number;
  /** Front face z at a lateral offset. */
  noseZ: (x: number) => number;
  /** Rear face z at a lateral offset. */
  tailZ: (x: number) => number;
  geo: THREE.BufferGeometry;
  livery: THREE.CanvasTexture;
  finish: THREE.CanvasTexture;
  /** White where the body is solid, black where it is glass. */
  solidMask: THREE.CanvasTexture;
  /** White where it is glass. */
  glassMask: THREE.CanvasTexture;
}

const kits = new Map<string, BodyKit>();

export function bodyKit(def: CarDef = DEFAULT_CAR): BodyKit {
  const hit = kits.get(def.id);
  if (hit) return hit;
  const d = def.dims;
  const sh = def.shape;
  const HL = d.length / 2;
  const yTop = monotone(sh.top);
  const yBelt = monotone(sh.belt);
  const yBottom = monotone(sh.bottom);
  const halfW = monotone(sh.halfW);
  const topW = monotone(sh.topW);
  const AXLES = [d.frontAxleZ, d.rearAxleZ];
  const R = sh.archR;
  const archAt = (z: number) => {
    for (const a of AXLES) {
      const dz = z - a;
      if (Math.abs(dz) < R) return d.wheelRadius + Math.sqrt(R * R - dz * dz);
    }
    return 0;
  };
  const noseZ = (x: number) => {
    let z = HL;
    while (z > HL - 0.8 && halfW(z) * 0.95 < Math.abs(x)) z -= 0.004;
    return z;
  };
  const tailZ = (x: number) => {
    let z = -HL;
    while (z < -HL + 0.8 && halfW(z) * 0.95 < Math.abs(x)) z += 0.004;
    return z;
  };

  const section = (z: number): [number, number][] => {
    const W = halfW(z);
    const Wt = Math.min(topW(z), W * 0.92);
    const yt = yTop(z);
    const ys = Math.min(yBelt(z), yt - 0.015);
    const yb = yBottom(z);
    const arch = Math.min(archAt(z), ys - 0.05);
    const side = Math.max(yb, arch);
    const P: [number, number][] = [
      [0, yb],
      [arch ? W * 0.62 : W * 0.9, side],
      [W, side + Math.max(0.01, Math.min(0.16, (ys - side) * 0.35))],
      [W * 0.995, ys - Math.max(0.005, Math.min(0.1, (ys - side) * 0.3))],
      [W * 0.955, ys],
      [THREE.MathUtils.lerp(W * 0.955, Wt, 0.55), ys + (yt - ys) * 0.62],
      [Wt, yt - Math.min(0.03, (yt - ys) * 0.25)],
      [0, yt],
    ];
    const ext: [number, number][] = [[-P[1][0], P[1][1]], ...P, [-P[6][0], P[6][1]]];
    const out: [number, number][] = [];
    for (let i = 1; i < ext.length - 2; i++) {
      const p0 = ext[i - 1];
      const p1 = ext[i];
      const p2 = ext[i + 1];
      const p3 = ext[i + 2];
      for (let s = 0; s < SUB; s++) {
        const t = s / SUB;
        const t2 = t * t;
        const t3 = t2 * t;
        const f = (a: number, b: number, c: number, e: number) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - e) * t2 + (-a + 3 * b - 3 * c + e) * t3);
        out.push([Math.max(0, f(p0[0], p1[0], p2[0], p3[0])), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(P[7]);
    return out;
  };

  const stations = () => {
    const zs: number[] = [];
    for (let z = -HL; z <= HL + 1e-6; z += 0.045) zs.push(Math.min(HL, z));
    for (const a of AXLES) {
      for (const e of [-0.004, 0.004]) zs.push(a - R + e, a + R + e);
      for (let k = -8; k <= 8; k++) zs.push(a + (k / 8.4) * R);
    }
    zs.push(HL - 0.012, -HL + 0.012);
    zs.sort((a, b) => a - b);
    return zs.filter((z, i) => i === 0 || z - zs[i - 1] > 0.0025);
  };

  const buildShell = () => {
    const zs = stations();
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (const z of zs) {
      const half = section(z);
      const u = (z + HL) / d.length;
      for (let k = 0; k < RING; k++) {
        const left = k < HALF_PTS;
        const [x, y] = left ? half[k] : half[RING - 1 - k];
        pos.push(left ? x : -x, y, z);
        uv.push(u, k / (RING - 1));
      }
    }
    for (let s = 0; s < zs.length - 1; s++) {
      const a = s * RING;
      const b = (s + 1) * RING;
      for (let k = 0; k < RING - 1; k++) idx.push(a + k, a + k + 1, b + k, b + k, a + k + 1, b + k + 1);
    }
    for (const end of [0, zs.length - 1]) {
      const base = end * RING;
      let cy = 0;
      for (let k = 0; k < RING; k++) cy += pos[(base + k) * 3 + 1];
      const c = pos.length / 3;
      pos.push(0, cy / RING, zs[end]);
      uv.push(end === 0 ? 0 : 1, 0.02);
      for (let k = 0; k < RING - 1; k++) {
        if (end === 0) idx.push(c, base + k + 1, base + k);
        else idx.push(c, base + k, base + k + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const roofVertex = Math.floor(zs.length / 2) * RING + (HALF_PTS - 1);
    if ((geo.attributes.normal as THREE.BufferAttribute).getY(roofVertex) < 0) {
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      geo.setIndex(idx);
      geo.computeVertexNormals();
    }
    return geo;
  };

  const kit: BodyKit = {
    def,
    HL,
    yTop,
    yBelt,
    yBottom,
    halfW,
    topW,
    archAt,
    noseZ,
    tailZ,
    geo: buildShell(),
    livery: null as unknown as THREE.CanvasTexture,
    finish: null as unknown as THREE.CanvasTexture,
    solidMask: null as unknown as THREE.CanvasTexture,
    glassMask: null as unknown as THREE.CanvasTexture,
  };
  const make = (fill: Record<string, string>, srgb: boolean) => {
    const c = document.createElement('canvas');
    c.width = c.height = TEX;
    drawLayout(c.getContext('2d')!, fill, kit);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // colour: paint white (tinted by the material), trim, vents, panel gaps
  kit.livery = make({ paint: '#ffffff', under: '#121212', trim: '#161718', glass: '#ffffff', line: 'rgba(0,0,0,0.75)', vent: '#0a0a0b' }, true);
  // finish: G = roughness, B = metalness
  kit.finish = make(
    { paint: 'rgb(0,72,255)', under: 'rgb(0,235,0)', trim: 'rgb(0,150,40)', glass: 'rgb(0,72,255)', line: 'rgb(0,160,0)', vent: 'rgb(0,220,0)' },
    false,
  );
  kit.solidMask = make({ paint: '#fff', under: '#fff', trim: '#fff', glass: '#000', line: '#fff', vent: '#fff', glassOnly: '1' }, false);
  kit.glassMask = make({ paint: '#000', under: '#000', trim: '#000', glass: '#fff', line: '#000', vent: '#000', glassOnly: '1' }, false);
  kits.set(def.id, kit);
  return kit;
}

// ---------------------------------------------------------------------------
// livery + finish maps
// ---------------------------------------------------------------------------

function drawLayout(ctx: CanvasRenderingContext2D, fill: Record<string, string>, kit: BodyKit) {
  const def = kit.def;
  const g = def.glazing;
  const HL = kit.HL;
  const L = def.dims.length;
  const U = (z: number) => ((z + HL) / L) * TEX;
  const V = (v: number) => (1 - v) * TEX;
  const glassOnly = !!fill.glassOnly;
  const vB = vOf(1);
  const vSill = vOf(1) + (vOf(2) - vOf(1)) * 0.7;
  const vS = vOf(4) + 0.004;
  const vR = vOf(6) - 0.003;
  const mirror = (draw: (flip: (v: number) => number) => void) => {
    draw((v) => v);
    draw((v) => 1 - v);
  };
  const poly = (pts: [number, number][], style: string) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    pts.forEach(([z, v], i) => (i ? ctx.lineTo(U(z), V(v)) : ctx.moveTo(U(z), V(v))));
    ctx.closePath();
    ctx.fill();
  };
  const line = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([z, v], i) => (i ? ctx.lineTo(U(z), V(v)) : ctx.moveTo(U(z), V(v))));
    ctx.stroke();
  };

  ctx.fillStyle = fill.paint;
  ctx.fillRect(0, 0, TEX, TEX);

  const d = def.dims;
  const R = def.shape.archR;
  if (!glassOnly) {
    // underbody and sills
    mirror((f) => {
      poly([[-HL, f(0)], [HL, f(0)], [HL, f(vB)], [-HL, f(vB)]], fill.under);
      poly([[d.rearAxleZ + R - 0.05, f(vB)], [d.frontAxleZ - R + 0.05, f(vB)], [d.frontAxleZ - R + 0.05, f(vSill)], [d.rearAxleZ + R - 0.05, f(vSill)]], fill.trim);
    });
  }

  // side glass between the A-pillar and the rearmost glass, split by pillars
  const lerpV = (a: number, b: number, v: number) => THREE.MathUtils.lerp(a, b, (v - vS) / (vR - vS));
  const aPill = (v: number) => lerpV(g.aBase, g.aTop, v);
  const cPill = (v: number) => lerpV(g.cBase, g.cTop, v);
  const sidePts = (f: (v: number) => number) => {
    const steps = 10;
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const v = vS + ((vR - vS) * i) / steps;
      pts.push([aPill(v) - 0.03, f(v)]);
    }
    for (let i = steps; i >= 0; i--) {
      const v = vS + ((vR - vS) * i) / steps;
      pts.push([cPill(v) + 0.03, f(v)]);
    }
    return pts;
  };
  mirror((f) => {
    const pts = sidePts(f);
    poly(pts, fill.glass);
    // pillars: lean back with the roof
    for (const z of g.pillars) {
      const lean = (g.aTop - g.aBase) * 0.12;
      poly([[z + 0.03, f(vS)], [z - 0.03, f(vS)], [z - 0.03 + lean, f(vR)], [z + 0.03 + lean, f(vR)]], glassOnly ? fill.paint : fill.trim);
    }
    if (!glassOnly) {
      // window frame seal
      ctx.strokeStyle = fill.trim;
      ctx.lineWidth = 5;
      ctx.beginPath();
      pts.forEach(([z, v], i) => (i ? ctx.lineTo(U(z), V(v)) : ctx.moveTo(U(z), V(v))));
      ctx.closePath();
      ctx.stroke();
    }
  });

  // windscreen: wraps from the A-pillars over the top of the cowl
  {
    const pts: [number, number][] = [];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const v = vS + ((vR - vS) * i) / steps;
      pts.push([aPill(v) + 0.035, v]);
    }
    pts.push([g.aTop + 0.03, 0.5]);
    for (let i = steps; i >= 0; i--) {
      const v = vS + ((vR - vS) * i) / steps;
      pts.push([aPill(v) + 0.035, 1 - v]);
    }
    pts.push([g.cowl - 0.005, 1 - vS - 0.01], [g.cowl, 0.5], [g.cowl - 0.005, vS + 0.01]);
    poly(pts, fill.glass);
  }

  // rear window
  if (g.rear) {
    const [lo, hi] = g.rear;
    poly([[lo + 0.02, vR - 0.02], [hi, vR + 0.004], [hi + 0.03, 0.5], [hi, 1 - vR - 0.004], [lo + 0.02, 1 - vR + 0.02], [lo - 0.02, 0.5]], fill.glass);
  }
  if (glassOnly) return;

  // engine cover louvres (mid-engined cars)
  if (g.louvres) {
    const [z0, z1] = g.louvres;
    poly([[z0, vR + 0.01], [z1, vR + 0.01], [z1, 1 - vR - 0.01], [z0, 1 - vR - 0.01]], fill.vent);
    ctx.fillStyle = fill.trim;
    for (let z = z0 + 0.04; z < z1 - 0.02; z += 0.07) poly([[z, vR + 0.015], [z + 0.025, vR + 0.015], [z + 0.025, 1 - vR - 0.015], [z, 1 - vR - 0.015]], fill.trim);
  }
  // side air intakes (mid-engined cars)
  if (g.sideIntake) {
    const [z0, z1] = g.sideIntake;
    mirror((f) => poly([[z0, f(vOf(2) + 0.01)], [z1, f(vOf(2) + 0.004)], [z1 + 0.12, f(vOf(4) - 0.006)], [z0 + 0.02, f(vOf(3) + 0.004)]], fill.vent));
  }

  // shut lines
  ctx.strokeStyle = fill.line;
  ctx.lineWidth = 2;
  const doors = g.doors;
  const front = doors[0];
  const back = doors[doors.length - 1];
  for (const f of [(v: number) => v, (v: number) => 1 - v]) {
    for (let k = 0; k < doors.length; k++) {
      const z = doors[k];
      const bow = k === 0 ? 0.03 : -0.04;
      line([[z, f(vS)], [z + bow, f(vOf(3))], [z + bow * 0.2, f(vSill)]]);
      // handle just ahead of each rear edge
      if (k > 0) line([[z + 0.27, f(vOf(3) + 0.012)], [z + 0.14, f(vOf(3) + 0.012)]]);
    }
    line([[front - 0.01, f(vSill + 0.004)], [back + 0.06, f(vSill + 0.004)]]);
    line([[g.bonnet, f(vOf(4) - 0.002)], [HL - 0.22, f(vOf(4) - 0.002)]]);
    if (g.boot) line([[g.boot[0], f(vOf(4) - 0.002)], [g.boot[1], f(vOf(4) - 0.002)]]);
    // front wing vent behind the front wheel
    if (def.id === 'apex-gt' || def.id === 'vanta-s4') {
      const z = d.frontAxleZ - R - 0.08;
      poly([[z, f(vOf(3) - 0.004)], [z + 0.14, f(vOf(3) + 0.004)], [z + 0.14, f(vOf(3) + 0.018)], [z + 0.02, f(vOf(3) + 0.01)]], fill.trim);
    }
  }
  line([[g.bonnet, vOf(4)], [g.bonnet, 1 - vOf(4)]]);
  if (g.boot) {
    line([[g.boot[1], vOf(4)], [g.boot[1], 1 - vOf(4)]]);
    line([[g.boot[0], vOf(4)], [g.boot[0], 1 - vOf(4)]]);
  }
  // fuel flap on the right rear quarter
  ctx.beginPath();
  ctx.arc(U(d.rearAxleZ + R + 0.12), V(1 - vOf(3) - 0.012), 9, 0, Math.PI * 2);
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// wheels and tyres
// ---------------------------------------------------------------------------

/** Sidewall lettering and tread grooves for every tyre. */
let tyreMapCache: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
function tyreMaps() {
  if (tyreMapCache) return tyreMapCache;
  const W = 1024;
  const H = 128;
  const draw = (rough: boolean) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = rough ? 'rgb(0,225,0)' : '#1c1c1d';
    ctx.fillRect(0, 0, W, H);
    // tread band (middle of v): circumferential grooves and sipes
    const t0 = H * 0.36;
    const t1 = H * 0.64;
    ctx.fillStyle = rough ? 'rgb(0,255,0)' : '#0d0d0e';
    for (const gy of [0.43, 0.5, 0.57]) ctx.fillRect(0, H * gy - 2, W, 4);
    for (let x = 0; x < W; x += 16) {
      ctx.fillRect(x, t0, 2, H * 0.06);
      ctx.fillRect(x + 8, t1 - H * 0.06, 2, H * 0.06);
    }
    // sidewall lettering on both walls (raised rubber is a little shinier)
    ctx.fillStyle = rough ? 'rgb(0,150,0)' : '#3a3a3c';
    ctx.font = '700 15px Arial, sans-serif';
    ctx.textBaseline = 'middle';
    for (const vy of [0.17, 0.83]) {
      for (let k = 0; k < 2; k++) {
        const x0 = k * (W / 2);
        ctx.fillText('TORSA  SPORT  4', x0 + 30, H * vy);
        ctx.font = '400 10px Arial, sans-serif';
        ctx.fillText('265/35 ZR19  97Y  XL', x0 + 240, H * vy);
        ctx.font = '700 15px Arial, sans-serif';
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (!rough) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  tyreMapCache = { map: draw(false), rough: draw(true) };
  return tyreMapCache;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

function tyre(width: number, r: number, rim: number) {
  return cached(`tyre:${width}:${r}:${rim}`, () => {
    const w = width / 2;
    const sw = r - rim; // sidewall height
    const pts = [
      [rim, -w + 0.012],
      [rim + sw * 0.32, -w],
      [r - sw * 0.33, -w + 0.004],
      [r - sw * 0.09, -w + 0.022],
      [r, -w + 0.05],
      [r, w - 0.05],
      [r - sw * 0.09, w - 0.022],
      [r - sw * 0.33, w - 0.004],
      [rim + sw * 0.32, w],
      [rim, w - 0.012],
    ].map(([a, b]) => new THREE.Vector2(a, b));
    const g = new THREE.LatheGeometry(pts, 48);
    // lathe v runs along the profile: stretch so the lettering sits on the walls
    g.rotateZ(-Math.PI / 2); // axis along X
    return g;
  });
}

/** Spoke pattern of the rim face, for a rim of radius rr. */
function spokes(style: string, rr: number) {
  return cached(`spokes:${style}:${rr}`, () => {
    const out: THREE.BufferGeometry[] = [];
    const len = rr - 0.06;
    const add = (a: number, w: number, depth: number, lean = 0.08, l = len, offset = 0.045) => {
      const s = new THREE.BoxGeometry(depth, l, w);
      s.translate(0, offset + l / 2, 0);
      s.rotateZ(lean);
      s.rotateX(a);
      out.push(s);
    };
    if (style === 'twin5') {
      for (let k = 0; k < 5; k++) for (const off of [-0.11, 0.11]) add((k / 5) * Math.PI * 2 + off, 0.034, 0.028);
    } else if (style === 'ten') {
      for (let k = 0; k < 10; k++) add((k / 10) * Math.PI * 2, 0.03, 0.03, 0.1);
    } else if (style === 'five') {
      for (let k = 0; k < 5; k++) add((k / 5) * Math.PI * 2, 0.07, 0.032, 0.05);
    } else if (style === 'six') {
      for (let k = 0; k < 6; k++) add((k / 6) * Math.PI * 2, 0.05, 0.034, 0.03);
    } else if (style === 'mesh') {
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        add(a + 0.16, 0.016, 0.022, 0.06);
        add(a - 0.16, 0.016, 0.022, 0.06);
      }
    } else {
      // turbine: a near-solid aero disc with curved blades
      const disc = new THREE.CylinderGeometry(rr - 0.012, rr - 0.012, 0.012, 40);
      disc.rotateZ(Math.PI / 2);
      disc.translate(0.03, 0, 0);
      out.push(disc);
      for (let k = 0; k < 14; k++) {
        const s = new THREE.BoxGeometry(0.02, len * 0.9, 0.016);
        s.translate(0.04, 0.05 + (len * 0.9) / 2, 0);
        s.rotateY(0.25);
        s.rotateX((k / 14) * Math.PI * 2);
        out.push(s);
      }
    }
    const g = mergeSimple(out);
    g.translate(0.02, 0, 0);
    return g;
  });
}

// ---------------------------------------------------------------------------
// shared part geometries and materials
// ---------------------------------------------------------------------------

function mergeSimple(list: THREE.BufferGeometry[]) {
  // minimal merge for non-indexed or indexed position/normal/uv geometries
  const geos = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const total = geos.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nrm.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return out;
}


function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const plateCache = new Map<string, THREE.MeshStandardMaterial>();
function plateMat(text: string) {
  let m = plateCache.get(text);
  if (m) return m;
  const map = canvasTex(512, 118, (ctx) => {
    ctx.fillStyle = '#f4f4ef';
    ctx.fillRect(0, 0, 512, 118);
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 108);
    ctx.fillStyle = '#16181c';
    ctx.font = '700 78px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 62);
  });
  m = new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.1 });
  plateCache.set(text, m);
  return m;
}

const badgeCache = new Map<string, THREE.MeshStandardMaterial>();
function badgeMat(text: string) {
  let m = badgeCache.get(text);
  if (m) return m;
  const map = canvasTex(256, 48, (ctx) => {
    ctx.clearRect(0, 0, 256, 48);
    ctx.fillStyle = '#e8eaed';
    ctx.font = '700 34px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.split('').join(' '), 128, 26);
  });
  m = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.2, metalness: 1, alphaTest: 0.3 });
  badgeCache.set(text, m);
  return m;
}

function grilleTexture(kind: string) {
  return canvasTex(256, 64, (ctx) => {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#2b2d30';
    ctx.lineWidth = 2;
    if (kind === 'hex') {
      const r = 6;
      for (let y = 0; y < 64 + r; y += r * 1.5) {
        for (let x = 0; x < 256 + r; x += r * Math.sqrt(3)) {
          const ox = (Math.round(y / (r * 1.5)) % 2) * r * 0.866;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
            const px = x + ox + Math.cos(a) * r * 0.8;
            const py = y + Math.sin(a) * r * 0.8;
            if (k) ctx.lineTo(px, py);
            else ctx.moveTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    } else if (kind === 'bars') {
      ctx.fillStyle = '#9a9ca0';
      for (let y = 6; y < 64; y += 11) ctx.fillRect(0, y, 256, 3);
    } else if (kind === 'mesh' || kind === 'wide') {
      for (let k = -64; k < 256; k += 9) {
        ctx.beginPath();
        ctx.moveTo(k, 0);
        ctx.lineTo(k + 64, 64);
        ctx.moveTo(k + 64, 0);
        ctx.lineTo(k, 64);
        ctx.stroke();
      }
    } else {
      // closed: gloss panel with a sensor window
      ctx.fillStyle = '#0b0c0e';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#1b1e22';
      ctx.fillRect(108, 22, 40, 20);
    }
  });
}

let shared: {
  tyre: THREE.MeshStandardMaterial;
  rimDark: THREE.MeshStandardMaterial;
  disc: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
  satin: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  lens: THREE.MeshPhysicalMaterial;
  clearLens: THREE.MeshPhysicalMaterial;
  carbon: THREE.MeshStandardMaterial;
  grille: Record<string, THREE.MeshStandardMaterial>;
  shadow: THREE.MeshBasicMaterial;
  flame: THREE.MeshBasicMaterial;
  cabin: THREE.MeshStandardMaterial;
  seat: THREE.MeshStandardMaterial;
  dash: THREE.MeshStandardMaterial;
  suit: THREE.MeshStandardMaterial;
  helmet: THREE.MeshPhysicalMaterial;
  visor: THREE.MeshPhysicalMaterial;
  screen: THREE.MeshStandardMaterial;
  cage: THREE.MeshStandardMaterial;
  mud: THREE.MeshStandardMaterial;
} | null = null;
function sharedMats() {
  if (shared) return shared;
  const tm = tyreMaps();
  const screen = canvasTex(256, 96, (ctx) => {
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#4fc3ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(70, 60, 34, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();
    ctx.strokeStyle = '#ff8a3c';
    ctx.beginPath();
    ctx.arc(186, 60, 34, Math.PI * 0.8, Math.PI * 1.7);
    ctx.stroke();
    ctx.fillStyle = '#e6f2ff';
    ctx.font = '700 22px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('3', 128, 58);
  });
  const carbon = canvasTex(128, 128, (ctx) => {
    for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) {
      const odd = ((x + y) / 8) % 2;
      const gr = ctx.createLinearGradient(x, y, odd ? x + 8 : x, odd ? y : y + 8);
      gr.addColorStop(0, '#0c0d0e');
      gr.addColorStop(0.5, '#2a2c2f');
      gr.addColorStop(1, '#0c0d0e');
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, 8, 8);
    }
  });
  carbon.wrapS = carbon.wrapT = THREE.RepeatWrapping;
  carbon.repeat.set(4, 4);
  shared = {
    tyre: new THREE.MeshStandardMaterial({ map: tm.map, roughnessMap: tm.rough, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
    rimDark: new THREE.MeshStandardMaterial({ color: 0x3b3e43, roughness: 0.45, metalness: 0.9, side: THREE.DoubleSide }),
    disc: new THREE.MeshStandardMaterial({ color: 0x6c6f73, roughness: 0.42, metalness: 0.9 }),
    black: new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.55, metalness: 0.1 }),
    satin: new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.35, metalness: 0.3 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dadd, roughness: 0.12, metalness: 1, side: THREE.DoubleSide }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0x0d0f12, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 }),
    clearLens: new THREE.MeshPhysicalMaterial({ color: 0x9aa4ad, roughness: 0.04, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.02 }),
    carbon: new THREE.MeshStandardMaterial({ map: carbon, roughness: 0.3, metalness: 0.35 }),
    grille: {},
    shadow: new THREE.MeshBasicMaterial({
      map: contactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
      color: 0x000000,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    flame: new THREE.MeshBasicMaterial({
      color: 0xff9a3c,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    cabin: new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9, metalness: 0, side: THREE.BackSide }),
    seat: new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.85, metalness: 0 }),
    dash: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.7, metalness: 0.05 }),
    suit: new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.8, metalness: 0 }),
    helmet: new THREE.MeshPhysicalMaterial({ color: 0xe9eaec, roughness: 0.25, metalness: 0.1, clearcoat: 1 }),
    visor: new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, roughness: 0.05, metalness: 0.8, clearcoat: 1 }),
    screen: new THREE.MeshStandardMaterial({ map: screen, emissiveMap: screen, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.2 }),
    cage: new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.4, metalness: 0.6 }),
    mud: new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }),
  };
  for (const k of ['hex', 'bars', 'mesh', 'wide', 'closed']) {
    shared.grille[k] = new THREE.MeshStandardMaterial({ map: grilleTexture(k), roughness: k === 'closed' ? 0.15 : 0.6, metalness: 0.2 });
  }
  shared.shadow.alphaMap = shared.shadow.map;
  shared.shadow.map = null;
  return shared;
}

function tube(points: [number, number, number][], r: number) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), r, 8, false);
}

export interface CarOptions {
  headlight?: boolean;
  castShadow?: boolean;
  def?: CarDef;
  /** Leave the cabin out (distant cars on low quality). */
  noInterior?: boolean;
}

export class CarModel {
  readonly group = new THREE.Group();
  /** Sprung mass: everything that pitches and rolls with the suspension. */
  readonly body = new THREE.Group();
  readonly def: CarDef;
  readonly kit: BodyKit;
  readonly wheels: { pivot: THREE.Group; spin: THREE.Group; tyre: THREE.Mesh; baseY: number }[] = [];
  readonly paintMat: THREE.MeshPhysicalMaterial;
  readonly accentMat: THREE.MeshStandardMaterial;
  readonly glassMat: THREE.MeshPhysicalMaterial;
  readonly tailMat: THREE.MeshStandardMaterial;
  readonly headMat: THREE.MeshStandardMaterial;
  readonly rimMat: THREE.MeshStandardMaterial;
  readonly flames: THREE.Mesh[] = [];
  readonly headlight?: THREE.SpotLight;
  private cabinMat: THREE.MeshStandardMaterial;
  private helmetMat: THREE.MeshPhysicalMaterial;
  private bodyPivot = new THREE.Group();
  private brakeLevel = 0;
  readonly discMat: THREE.MeshStandardMaterial;
  private shellMesh!: THREE.Mesh;
  private shellMeshes: THREE.Mesh[] = [];
  private shellBase: Float32Array | null = null;
  private tagged: { obj: THREE.Object3D; tag: PartTag; base: THREE.Vector3; baseRot: THREE.Euler; mat?: THREE.Material }[] = [];
  private broken = new Set<THREE.Object3D>();
  private wheelBend = [0, 0, 0, 0];
  private wheelDrop = [0, 0, 0, 0];
  private tyreSquash = [1, 1, 1, 1];
  private cornerDrop = [0, 0, 0, 0];
  private steeringWheel?: THREE.Group;
  private driver?: THREE.Group;
  private tilt = { pitch: 0, roll: 0 };

  constructor(color: string, accent: string, opts: CarOptions = {}) {
    const def = opts.def ?? DEFAULT_CAR;
    this.def = def;
    const kit = bodyKit(def);
    this.kit = kit;
    const d = def.dims;
    const st = def.style;
    const gl = def.glazing;
    const HL = kit.HL;
    const { yTop, yBelt, yBottom, halfW, noseZ, tailZ } = kit;
    const m = sharedMats();
    const cast = opts.castShadow !== false;

    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color),
      map: kit.livery,
      roughnessMap: kit.finish,
      metalnessMap: kit.finish,
      roughness: 1,
      metalness: paintMetalness(color),
      clearcoat: 1,
      clearcoatRoughness: 0.035,
      envMapIntensity: 1.1,
      alphaMap: kit.solidMask,
      alphaTest: 0.5,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1016,
      roughness: 0.03,
      metalness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.01,
      transparent: true,
      opacity: 0.62,
      alphaMap: kit.glassMask,
      alphaTest: 0.15,
      depthWrite: false,
      envMapIntensity: 1.4,
    });
    this.cabinMat = m.cabin.clone();
    this.cabinMat.alphaMap = kit.solidMask;
    this.cabinMat.alphaTest = 0.5;
    this.accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(accent), roughness: 0.35, metalness: 0.2 });
    this.helmetMat = m.helmet.clone();
    this.helmetMat.color.set(accent);
    this.rimMat = new THREE.MeshStandardMaterial({ color: st.rimColor, roughness: 0.28, metalness: 1 });
    this.tailMat = new THREE.MeshStandardMaterial({
      color: 0x4a0608,
      emissive: 0xff1a10,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.1,
    });
    this.headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xf4f8ff,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this.discMat = m.disc.clone();
    this.discMat.emissive = new THREE.Color(0xff3a08);
    this.discMat.emissiveIntensity = 0;

    // sprung body pivots around a point near the roll centre
    this.bodyPivot.position.set(0, 0.45, -0.05);
    this.body.position.set(0, -0.45, 0.05);
    this.bodyPivot.add(this.body);
    this.group.add(this.bodyPivot);

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, castShadow = cast, parent: THREE.Object3D = this.body) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const tag = (obj: THREE.Object3D, t: PartTag) => {
      this.tagged.push({ obj, tag: t, base: obj.position.clone(), baseRot: obj.rotation.clone(), mat: (obj as THREE.Mesh).material as THREE.Material });
      return obj;
    };

    // body shell: paint, glass and the inside of the cabin share one geometry
    this.shellMesh = add(kit.geo, this.paintMat);
    const glass = add(kit.geo, this.glassMat, false);
    glass.renderOrder = 2;
    this.shellMeshes.push(this.shellMesh, glass);
    if (!opts.noInterior) {
      const cabin = add(kit.geo, this.cabinMat, false);
      this.shellMeshes.push(cabin);
    }

    const darkTrim = st.cage || def.carClass === 'Super' ? m.carbon : m.black;

    // headlights ---------------------------------------------------------------
    const noseW = halfW(HL - 0.3);
    const xh = noseW * 0.64;
    if (st.lights === 'blade') {
      const zc = noseZ(0) - 0.01;
      const yb = Math.min(yBelt(zc), yTop(HL - 0.12)) - 0.03;
      const pts: [number, number, number][] = [];
      for (let k = -6; k <= 6; k++) {
        const x = (k / 6) * noseW * 0.86;
        pts.push([x, yb - Math.abs(k / 6) * 0.03, noseZ(x) - 0.006]);
      }
      const bar = add(tube(pts, 0.014), this.headMat, false);
      tag(bar, 'lamp');
      for (const side of [1, -1]) {
        const x = side * xh;
        const z = noseZ(x) - 0.03;
        const pod = add(new RoundedBoxGeometry(0.24, 0.05, 0.12, 2, 0.02), m.lens, false);
        pod.position.set(x, yb - 0.08, z);
        pod.rotation.y = side * 0.4;
        tag(pod, 'lens');
      }
    } else {
      for (const side of [1, -1]) {
        const x = side * xh;
        const z = noseZ(x + side * 0.18) - 0.02;
        const y = clamp(yBelt(z) - 0.05, yBottom(z) + 0.22, 0.95);
        const yaw = side * 0.42;
        if (st.lights === 'round') {
          for (const dx of [-0.11, 0.1]) {
            const lx = x + side * dx;
            const lz = noseZ(lx) - 0.015;
            const lamp = add(new THREE.CylinderGeometry(0.074, 0.08, 0.07, 28).rotateX(Math.PI / 2), m.clearLens, false);
            lamp.position.set(lx, y - 0.02, lz);
            tag(lamp, 'lens');
            const ring = add(new THREE.TorusGeometry(0.08, 0.011, 8, 28), m.chrome, false);
            ring.position.set(lx, y - 0.02, lz + 0.036);
            tag(ring, 'trim');
            const bulb = add(new THREE.CircleGeometry(0.03, 16), this.headMat, false);
            bulb.position.set(lx, y - 0.02, lz + 0.037);
            tag(bulb, 'lamp');
          }
        } else {
          const square = st.lights === 'square';
          const housing = add(square ? new RoundedBoxGeometry(0.36, 0.15, 0.18, 3, 0.04) : new RoundedBoxGeometry(0.42, 0.1, 0.2, 3, 0.04), m.lens, false);
          housing.position.set(x, y, z);
          housing.rotation.set(-0.12, yaw, 0);
          tag(housing, 'lens');
          const drl = add(new THREE.BoxGeometry(square ? 0.3 : 0.34, 0.016, 0.02), this.headMat, false);
          drl.position.set(x, y - (square ? 0.055 : 0.03), z + 0.08);
          drl.rotation.copy(housing.rotation);
          tag(drl, 'lamp');
          if (square) {
            const drl2 = add(new THREE.BoxGeometry(0.016, 0.1, 0.02), this.headMat, false);
            drl2.position.set(x - side * 0.15, y, z + 0.07);
            drl2.rotation.copy(housing.rotation);
            tag(drl2, 'lamp');
          }
          for (const dx of square ? [0.04] : [-0.07, 0.07]) {
            const proj = add(new THREE.SphereGeometry(square ? 0.045 : 0.032, 12, 8), m.chrome, false);
            proj.position.set(x + dx * Math.cos(yaw), y + 0.012, z + 0.06);
            tag(proj, 'trim');
          }
        }
      }
    }

    // grille, intakes, splitter, plate --------------------------------------
    const zn = HL - 0.12;
    const yNoseBottom = yBottom(zn);
    const gw = noseW * 2 * (st.grille === 'wide' ? 0.74 : st.grille === 'bars' ? 0.7 : 0.52);
    const gh = st.grille === 'wide' ? 0.22 : st.grille === 'bars' ? 0.2 : 0.18;
    const gy = st.lights === 'round' ? clamp(yBelt(zn) - 0.08, yNoseBottom + 0.2, 0.9) : yNoseBottom + 0.18;
    const grille = add(new RoundedBoxGeometry(gw, gh, 0.12, 3, 0.05), m.grille[st.grille], false);
    grille.position.set(0, gy, noseZ(gw * 0.5) - 0.04);
    tag(grille, 'trim');
    if (st.lights !== 'round') {
      // lower air intakes for the brakes
      for (const side of [1, -1]) {
        const x = side * noseW * 0.66;
        const duct = add(new RoundedBoxGeometry(0.28, 0.1, 0.1, 2, 0.03), m.grille.mesh, false);
        duct.position.set(x, yNoseBottom + 0.07, noseZ(x) - 0.04);
        duct.rotation.y = side * 0.3;
        tag(duct, 'trim');
      }
    }
    const split = add(new RoundedBoxGeometry(noseW * 2 * 0.95, 0.035, 0.26, 2, 0.015), darkTrim);
    split.position.set(0, Math.max(0.08, yNoseBottom - 0.04), noseZ(noseW * 0.9) - 0.03);
    tag(split, 'splitter');
    if (st.canards) {
      for (const side of [1, -1]) {
        const x = side * noseW * 0.86;
        const c = add(new THREE.BoxGeometry(0.2, 0.012, 0.12), m.carbon, false);
        c.position.set(x, yNoseBottom + 0.12, noseZ(x) - 0.05);
        c.rotation.set(0.1, side * 0.5, -side * 0.18);
        tag(c, 'splitter');
      }
    }
    if (st.grille !== 'closed') {
      const plateF = add(new THREE.PlaneGeometry(0.52, 0.12), plateMat(st.plate), false);
      plateF.position.set(0, Math.max(gy - gh / 2 - 0.08, yNoseBottom + 0.06), noseZ(0.3) + 0.012);
      plateF.rotation.x = -0.18;
      tag(plateF, 'plate');
    }

    // rear end --------------------------------------------------------------
    const zt = -HL + 0.1;
    const tailW = halfW(-HL + 0.2);
    const yTail = clamp(yBelt(zt) - 0.03, yBottom(zt) + 0.3, 1.25);
    if (st.tail === 'bar' || st.tail === 'blade') {
      const pts: [number, number, number][] = [];
      for (let k = -6; k <= 6; k++) {
        const x = (k / 6) * tailW * 0.86;
        pts.push([x, yTail, tailZ(x) - 0.004]);
      }
      const bar = add(tube(pts, st.tail === 'blade' ? 0.016 : 0.03), this.tailMat, false);
      bar.scale.y = st.tail === 'blade' ? 1 : 0.75;
      bar.position.y = yTail * (1 - bar.scale.y);
      tag(bar, 'tail');
    } else {
      for (const side of [1, -1]) {
        const x = side * tailW * 0.7;
        const z = tailZ(x) - 0.005;
        if (st.tail === 'round') {
          for (const dx of [-0.1, 0.1]) {
            const lx = x + dx;
            const l = add(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 24).rotateX(Math.PI / 2), this.tailMat, false);
            l.position.set(lx, yTail - 0.03, tailZ(lx) - 0.005);
            tag(l, 'tail');
          }
        } else {
          const l = add(new RoundedBoxGeometry(0.34, 0.13, 0.09, 2, 0.03), this.tailMat, false);
          l.position.set(x, yTail, z);
          l.rotation.y = -side * 0.35;
          tag(l, 'tail');
        }
      }
    }
    const zDiff = -HL + 0.24;
    const yDiff = yBottom(zDiff) + 0.01;
    const diffW = Math.min(1.4, tailW * 1.3);
    const diff = add(new THREE.BoxGeometry(diffW, 0.04, 0.42), darkTrim);
    diff.position.set(0, yDiff, zDiff);
    tag(diff, 'diffuser');
    const finParts: THREE.BufferGeometry[] = [];
    for (let k = -2; k <= 2; k++) finParts.push(new THREE.BoxGeometry(0.02, 0.12, 0.4).translate((k / 2) * diffW * 0.36, 0, 0));
    const fins = add(mergeSimple(finParts), darkTrim);
    fins.position.set(0, yDiff + 0.05, zDiff);
    tag(fins, 'diffuser');
    const plateR = add(new THREE.PlaneGeometry(0.52, 0.12), plateMat(st.plate), false);
    const zPlate = tailZ(0.3) - 0.006;
    plateR.position.set(0, THREE.MathUtils.lerp(yBottom(zt), yTail, 0.42), zPlate);
    plateR.rotation.y = Math.PI;
    plateR.rotation.x = -0.1;
    tag(plateR, 'plate');
    const badge = add(new THREE.PlaneGeometry(0.34, 0.064), badgeMat(st.badge), false);
    badge.position.set(0, plateR.position.y + 0.13, tailZ(0.2) - 0.008);
    badge.rotation.y = Math.PI;
    tag(badge, 'trim');

    // exhausts
    const ex = st.exhaust;
    for (const x of ex.xs) {
      const z = (ex.z ?? tailZ(x)) + 0.03;
      const geo = ex.square
        ? new RoundedBoxGeometry(ex.r * 2.6, ex.r * 1.5, 0.12, 2, 0.012)
        : new THREE.CylinderGeometry(ex.r, ex.r, 0.12, 18, 1, true).rotateX(Math.PI / 2);
      const tip = add(geo, m.chrome, false);
      tip.position.set(x, ex.y, z);
      tag(tip, 'trim');
      const inner = add(new THREE.CircleGeometry(ex.r * 0.82, 16), m.black, false);
      inner.position.set(x, ex.y, z - 0.03);
      inner.rotation.y = Math.PI;
      tag(inner, 'trim');
      if (!def.phys.electric) {
        const flame = new THREE.Mesh(sharedFlame(), m.flame.clone());
        flame.position.set(x, ex.y, z - 0.05);
        flame.visible = false;
        this.body.add(flame);
        this.flames.push(flame);
      }
    }

    // spoilers and wings ------------------------------------------------------
    if (st.wing === 'duck' || st.wing === 'lip') {
      const z = gl.boot ? gl.boot[1] - 0.06 : -HL + 0.11;
      const duck = add(new RoundedBoxGeometry(tailW * 2 * (st.wing === 'lip' ? 0.82 : 0.75), 0.03, st.wing === 'lip' ? 0.1 : 0.16, 2, 0.012), st.wing === 'lip' ? darkTrim : this.paintMat);
      duck.position.set(0, yTop(z) + 0.01, z);
      duck.rotation.x = 0.16;
      tag(duck, 'wing');
    } else if (st.wing === 'gt' || st.wing === 'active') {
      const gt = st.wing === 'gt';
      const z = -HL + (gt ? 0.26 : 0.2);
      const base = yTop(z);
      const h = gt ? 0.3 : 0.07;
      const span = Math.min(1.7, tailW * 2 * (gt ? 0.95 : 0.8));
      const wing = new THREE.Group();
      wing.position.set(0, base, z);
      const plane = new THREE.Mesh(new RoundedBoxGeometry(span, 0.026, gt ? 0.32 : 0.22, 2, 0.012), gt ? m.carbon : this.paintMat);
      plane.position.y = h;
      plane.rotation.x = gt ? -0.12 : -0.05;
      plane.castShadow = cast;
      wing.add(plane);
      for (const side of [1, -1]) {
        const up = new THREE.Mesh(new THREE.BoxGeometry(0.02, h, 0.14), m.satin);
        up.position.set(side * span * 0.3, h / 2, 0);
        wing.add(up);
        if (gt) {
          const ep = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.38), m.carbon);
          ep.position.set(side * span * 0.5, h - 0.02, 0);
          wing.add(ep);
        }
      }
      this.body.add(wing);
      tag(wing, 'wing');
    } else if (st.wing === 'roof') {
      const z = gl.rear ? gl.rear[1] + 0.02 : -HL + 0.3;
      const roof = add(new RoundedBoxGeometry(halfW(z) * 2 * 0.72, 0.03, 0.28, 2, 0.012), this.paintMat);
      roof.position.set(0, yTop(z) + 0.012, z - 0.1);
      roof.rotation.x = 0.12;
      tag(roof, 'wing');
    }

    // bonnet and roof scoops, mud flaps, arch flares
    if (st.hoodScoop) {
      const z = (gl.bonnet + HL - 0.3) / 2;
      const scoop = add(new RoundedBoxGeometry(0.52, 0.09, 0.5, 3, 0.04), this.paintMat);
      scoop.position.set(0, yTop(z) + 0.02, z);
      scoop.rotation.x = -0.05;
      tag(scoop, 'trim');
      const mouth = add(new THREE.PlaneGeometry(0.42, 0.05), m.black, false);
      mouth.position.set(0, yTop(z) + 0.035, z + 0.251);
      tag(mouth, 'trim');
    }
    if (st.roofScoop) {
      const z = gl.aTop - 0.12;
      const rs = add(new RoundedBoxGeometry(0.26, 0.06, 0.22, 2, 0.025), this.paintMat);
      rs.position.set(0, yTop(z) + 0.02, z);
      tag(rs, 'trim');
    }
    if (st.mudflaps) {
      for (const [x, , z] of wheelOffsets(d)) {
        const flap = add(new THREE.PlaneGeometry(0.3, 0.22), m.mud, false);
        flap.position.set(x, 0.17, z - def.shape.archR + 0.02);
        tag(flap, 'trim');
      }
    }
    if (st.flares) {
      for (const [x, , z] of wheelOffsets(d)) {
        const side = Math.sign(x);
        const fl = add(new THREE.TorusGeometry(def.shape.archR + 0.01, 0.04, 6, 24, Math.PI), m.black, false);
        fl.rotation.y = Math.PI / 2;
        fl.scale.set(1, 1, 1.6);
        fl.position.set(side * (halfW(z) + 0.0), d.wheelRadius, z);
        tag(fl, 'trim');
      }
    }

    // mirrors ----------------------------------------------------------------
    const zMir = gl.aBase - 0.14;
    const xMir = halfW(zMir) + 0.07;
    const yMir = yBelt(zMir) + 0.13;
    for (const side of [1, -1]) {
      const mir = add(new THREE.SphereGeometry(0.1, 16, 10).scale(0.9, 0.62, 1.25), this.paintMat);
      mir.position.set(side * xMir, yMir, zMir);
      tag(mir, 'mirror');
      const stalk = add(new THREE.BoxGeometry(0.12, 0.03, 0.06), m.black, false);
      stalk.position.set(side * (xMir - 0.07), yMir - 0.03, zMir);
      tag(stalk, 'mirror');
      const mg = add(new THREE.CircleGeometry(0.075, 16), m.chrome, false);
      mg.scale.set(0.9, 0.6, 1);
      mg.position.set(side * xMir, yMir, zMir - 0.125);
      mg.rotation.y = Math.PI;
      tag(mg, 'mirror');
    }

    // cabin -------------------------------------------------------------------
    if (!opts.noInterior) this.buildInterior(m);

    // wheels -------------------------------------------------------------------
    const rim = d.rimRadius;
    wheelOffsets(d).forEach(([x, y, z], i) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);
      if (x < 0) pivot.scale.x = -1;
      const spin = new THREE.Group();
      pivot.add(spin);
      const tyreMesh = add(tyre(i < 2 ? d.tyreWidthFront : d.tyreWidthRear, d.wheelRadius, rim), m.tyre, cast, spin);
      const w = (i < 2 ? d.tyreWidthFront : d.tyreWidthRear) * 0.86;
      add(cached(`barrel:${rim}:${w}`, () => new THREE.CylinderGeometry(rim - 0.007, rim - 0.007, w, 32, 1, true).rotateZ(Math.PI / 2).translate(-0.06, 0, 0)), m.rimDark, false, spin);
      add(spokes(st.wheel, rim), this.rimMat, false, spin);
      add(cached(`lip:${rim}`, () => new THREE.TorusGeometry(rim - 0.005, 0.011, 8, 40).rotateY(Math.PI / 2).translate(0.045, 0, 0)), this.rimMat, false, spin);
      add(cached('hub', () => new THREE.CylinderGeometry(0.06, 0.07, 0.05, 20).rotateZ(Math.PI / 2).translate(0.035, 0, 0)), m.rimDark, false, spin);
      const discR = rim - 0.055;
      add(cached(`disc:${discR}`, () => new THREE.CylinderGeometry(discR, discR, 0.03, 36).rotateZ(Math.PI / 2).translate(-0.06, 0, 0)), this.discMat, false, spin);
      const cal = add(cached(`cal:${discR}`, () => new RoundedBoxGeometry(0.075, discR * 1.05, 0.09, 2, 0.02).translate(-0.03, 0, 0)), this.accentMat, false, pivot);
      cal.position.set(-0.04, discR * 0.58, i < 2 ? -discR * 0.58 : discR * 0.58);
      cal.rotation.x = i < 2 ? 0.75 : -0.75;
      this.group.add(pivot);
      this.wheels.push({ pivot, spin, tyre: tyreMesh, baseY: y });
    });

    // soft contact shadow so the car sits on the road even without shadow maps
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(d.width * 1.32, d.length * 1.12), m.shadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.035;
    shadow.renderOrder = 1;
    this.group.add(shadow);
  }

  /** Dashboard, seats, steering wheel, driver and (track cars) roll cage. */
  private buildInterior(m: NonNullable<typeof shared>) {
    const def = this.def;
    const kit = this.kit;
    const st = def.style;
    const gl = def.glazing;
    const seat = st.seat;
    const cab = new THREE.Group();
    this.body.add(cab);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = cab) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    // dashboard runs across under the windscreen
    const zDash = gl.cowl - 0.22;
    const yDash = kit.yBelt(zDash) - 0.06;
    const wDash = kit.halfW(zDash) * 2 * 0.86;
    const dash = add(new RoundedBoxGeometry(wDash, 0.16, 0.36, 3, 0.05), m.dash);
    dash.position.set(0, yDash, zDash);
    const binnacle = add(new RoundedBoxGeometry(0.34, 0.09, 0.14, 2, 0.03), m.dash);
    binnacle.position.set(seat.x, yDash + 0.1, zDash - 0.12);
    const cluster = add(new THREE.PlaneGeometry(0.3, 0.1), m.screen);
    cluster.position.set(seat.x, yDash + 0.09, zDash - 0.192);
    cluster.rotation.y = Math.PI;
    cluster.rotation.x = 0.2;
    const screen = add(new THREE.PlaneGeometry(0.24, 0.13), m.screen);
    screen.position.set(0, yDash + 0.02, zDash - 0.185);
    screen.rotation.set(0.3, Math.PI, 0);
    // centre console and gear selector
    const zCon = seat.z + 0.2;
    const console = add(new RoundedBoxGeometry(0.22, 0.18, Math.max(0.4, zDash - zCon), 2, 0.04), m.dash);
    console.position.set(0, seat.y + 0.06, (zDash + zCon) / 2 - 0.1);
    const lever = add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), m.satin);
    lever.position.set(0, seat.y + 0.2, zCon + 0.1);
    const knob = add(new THREE.SphereGeometry(0.03, 10, 8), m.satin);
    knob.position.set(0, seat.y + 0.27, zCon + 0.1);

    // seats: deep buckets
    for (const sx of [seat.x, -seat.x]) {
      const base = add(new RoundedBoxGeometry(0.5, 0.11, 0.5, 2, 0.04), m.seat);
      base.position.set(sx, seat.y - 0.02, seat.z + 0.06);
      base.rotation.x = 0.08;
      const back = add(new RoundedBoxGeometry(0.5, 0.7, 0.12, 2, 0.05), m.seat);
      back.position.set(sx, seat.y + 0.33, seat.z - 0.22);
      back.rotation.x = -0.22;
      for (const bx of [-0.23, 0.23]) {
        const bol = add(new RoundedBoxGeometry(0.07, 0.5, 0.18, 2, 0.03), m.seat);
        bol.position.set(sx + bx, seat.y + 0.3, seat.z - 0.17);
        bol.rotation.x = -0.22;
      }
    }
    const fourSeat = !st.cage && !def.layout.startsWith('Mid') && def.id !== 'ion-halo';
    if (fourSeat) {
      const z = seat.z - 0.8;
      const bench = add(new RoundedBoxGeometry(kit.halfW(z) * 1.5, 0.1, 0.42, 2, 0.04), m.seat);
      bench.position.set(0, seat.y + 0.02, z);
      const bback = add(new RoundedBoxGeometry(kit.halfW(z) * 1.5, 0.52, 0.11, 2, 0.04), m.seat);
      bback.position.set(0, seat.y + 0.28, z - 0.24);
      bback.rotation.x = -0.28;
    }

    // steering wheel, angled toward the driver
    const wz = seat.z + 0.5;
    const wy = seat.y + 0.4;
    const col = add(new THREE.CylinderGeometry(0.03, 0.035, 0.32, 10), m.satin);
    col.position.set(seat.x, wy + 0.04, wz + 0.16);
    col.rotation.x = Math.PI / 2 - 0.4;
    const sw = new THREE.Group();
    sw.position.set(seat.x, wy, wz);
    sw.rotation.x = -0.4;
    cab.add(sw);
    const inner = new THREE.Group();
    sw.add(inner);
    add(new THREE.TorusGeometry(0.17, 0.02, 8, 32), m.seat, inner);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16).rotateX(Math.PI / 2), m.satin, inner);
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const sp = add(new THREE.BoxGeometry(0.02, 0.15, 0.016), m.satin, inner);
      sp.position.set(Math.sin(a) * 0.08, -Math.cos(a) * 0.08, 0);
      sp.rotation.z = a;
    }
    const mark = add(new THREE.BoxGeometry(0.03, 0.012, 0.024), this.accentMat, inner);
    mark.position.set(0, 0.17, 0);
    this.steeringWheel = inner;

    // driver: helmet, suit, arms on the wheel
    const drv = new THREE.Group();
    cab.add(drv);
    const torso = add(new RoundedBoxGeometry(0.4, 0.52, 0.24, 2, 0.08), m.suit, drv);
    torso.position.set(seat.x, seat.y + 0.36, seat.z - 0.12);
    torso.rotation.x = -0.22;
    const neck = add(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), m.suit, drv);
    neck.position.set(seat.x, seat.y + 0.65, seat.z - 0.17);
    const helmet = add(new THREE.SphereGeometry(0.13, 20, 14), this.helmetMat, drv);
    helmet.scale.set(1, 1.02, 1.12);
    helmet.position.set(seat.x, seat.y + 0.78, seat.z - 0.16);
    const visor = add(new THREE.SphereGeometry(0.133, 18, 6, Math.PI / 2 - 0.75, 1.5, 1.15, 0.5), m.visor, drv);
    visor.scale.copy(helmet.scale);
    visor.position.copy(helmet.position);
    for (const side of [1, -1]) {
      const sh: [number, number, number] = [seat.x + side * 0.19, seat.y + 0.56, seat.z - 0.08];
      const elbow: [number, number, number] = [seat.x + side * 0.24, wy - 0.06, (sh[2] + wz) / 2];
      const grip: [number, number, number] = [seat.x + side * 0.15, wy + 0.02, wz - 0.02];
      add(tube([sh, elbow, grip], 0.042), m.suit, drv);
      const glove = add(new THREE.SphereGeometry(0.04, 10, 8), m.seat, drv);
      glove.position.set(...grip);
      // legs run forward under the dash
      add(tube([[seat.x + side * 0.1, seat.y + 0.08, seat.z + 0.05], [seat.x + side * 0.11, seat.y + 0.2, seat.z + 0.45], [seat.x + side * 0.12, seat.y + 0.02, seat.z + 0.9]], 0.06), m.suit, drv);
    }
    this.driver = drv;

    // roll cage on the track car
    if (st.cage) {
      const zh = seat.z - 0.42;
      const hw = kit.halfW(zh) * 0.86;
      const top = kit.yTop(zh) - 0.08;
      const yb = 0.25;
      const zA = gl.cowl - 0.1;
      const hwA = kit.halfW(zA) * 0.84;
      const yA = kit.yBelt(zA);
      const parts = [
        tube([[hw, yb, zh], [hw * 0.92, top - 0.05, zh], [0, top, zh], [-hw * 0.92, top - 0.05, zh], [-hw, yb, zh]], 0.022),
        tube([[hw * 0.9, top - 0.06, zh], [hw * 0.92, top - 0.12, (zh + zA) / 2], [hwA, yA, zA], [hwA, yb, zA + 0.05]], 0.02),
        tube([[-hw * 0.9, top - 0.06, zh], [-hw * 0.92, top - 0.12, (zh + zA) / 2], [-hwA, yA, zA], [-hwA, yb, zA + 0.05]], 0.02),
        tube([[hw, yb + 0.1, zh], [hwA, yb + 0.35, zA]], 0.018),
        tube([[hw, yb + 0.35, zh], [hwA, yb + 0.1, zA]], 0.018),
        tube([[-hw, yb + 0.1, zh], [-hwA, yb + 0.35, zA]], 0.018),
        tube([[-hw, yb + 0.35, zh], [-hwA, yb + 0.1, zA]], 0.018),
        tube([[hw * 0.9, top - 0.06, zh], [-hw, yb + 0.05, zh - 0.02]], 0.018),
        tube([[hw * 0.6, top - 0.03, zh], [hw * 0.6, yb + 0.15, zh - 0.7]], 0.018),
        tube([[-hw * 0.6, top - 0.03, zh], [-hw * 0.6, yb + 0.15, zh - 0.7]], 0.018),
      ];
      for (const p of parts) add(p, m.cage);
    }
  }

  setPaint(color: string, accent: string) {
    this.paintMat.color.set(color);
    this.paintMat.metalness = paintMetalness(color);
    this.accentMat.color.set(accent);
    this.helmetMat.color.set(accent);
  }

  /** Hide the driver (for the in-car camera, where the camera is their head). */
  setDriverVisible(v: boolean) {
    if (this.driver) this.driver.visible = v;
  }

  /** Visual suspension: pitch (+ = nose down) and roll (+ = left side up). */
  setBodyTilt(pitch: number, roll: number) {
    this.tilt.pitch = pitch;
    this.tilt.roll = roll;
    this.applyTilt();
  }

  private applyTilt() {
    const d = this.def.dims;
    const c = this.cornerDrop;
    // a broken corner lets the body sit down at that corner
    const pitchDrop = ((c[0] + c[1]) / 2 - (c[2] + c[3]) / 2) / d.wheelbase;
    const rollDrop = ((c[1] + c[3]) / 2 - (c[0] + c[2]) / 2) / ((d.trackFront + d.trackRear) / 2);
    this.bodyPivot.rotation.set(this.tilt.pitch + pitchDrop, 0, this.tilt.roll + rollDrop);
    this.bodyPivot.position.y = 0.45 - (c[0] + c[1] + c[2] + c[3]) / 4;
  }

  /**
   * Show what the damage did underneath: `corners` is suspension damage per
   * wheel (FL, FR, RL, RR, 0..1) and `tyres` the tyre pressure (1 = full).
   * Bent corners lean the wheel and sit low; flat tyres drop onto the rim.
   */
  setDamageState(corners: ArrayLike<number>, tyres: ArrayLike<number>) {
    for (let i = 0; i < 4; i++) {
      const c = corners[i] ?? 0;
      const flat = 1 - (tyres[i] ?? 1);
      this.wheelBend[i] = c > 0.25 ? Math.min(0.16, (c - 0.25) * 0.22) : 0;
      this.wheelDrop[i] = flat * 0.05;
      this.tyreSquash[i] = 1 - (flat * 0.05) / this.def.dims.wheelRadius;
      this.cornerDrop[i] = Math.max(0, c - 0.45) * 0.17 + flat * 0.05;
    }
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      w.pivot.position.y = w.baseY - this.wheelDrop[i];
      w.tyre.scale.set(1, this.tyreSquash[i], this.tyreSquash[i]);
    }
    this.applyTilt();
  }

  setLights(brake: boolean, nitro: boolean, speed: number) {
    this.brakeLevel = brake ? 1 : 0;
    this.tailMat.emissiveIntensity = brake ? 6 : 1.2;
    for (const f of this.flames) {
      f.visible = nitro;
      if (nitro) {
        const s = 0.6 + Math.random() * 0.7 + clamp(speed / 200, 0, 1) * 0.4;
        f.scale.set(s, s, s * (0.8 + Math.random() * 0.6));
        const mat = f.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.4 + Math.random() * 0.45;
        mat.color.setHSL(0.07 + Math.random() * 0.04, 1, 0.55);
      }
    }
  }

  /** Brake disc glow, 0 (cold) .. 1 (glowing orange after hard braking). */
  setBrakeHeat(h: number) {
    const k = clamp((h - 0.35) / 0.65, 0, 1);
    this.discMat.emissiveIntensity = k * k * 2.4;
  }

  /**
   * Crumple the body at a hit. `local` is the hit point and `push` the
   * direction the panels are driven (both car-local), `amount` the damage the
   * hit added (0..1) and `zoneLevel` the zone's total damage after the hit.
   * Returns bits that came off, in car-local space, for the debris effect.
   */
  applyDamage(local: THREE.Vector3, push: THREE.Vector3, amount: number, zoneLevel: number, zone: number): DebrisPiece[] {
    const debris: DebrisPiece[] = [];
    if (amount <= 0) return debris;
    const depth = Math.min(0.3, 0.035 + amount * 0.34);
    const radius = 0.45 + Math.min(0.75, amount * 0.9 + zoneLevel * 0.25);
    const dir = push.clone().setY(0).normalize();
    const p = local.clone();
    this.dentShell(p, dir, depth, radius);

    for (const t of this.tagged) {
      if (!t.obj.visible) continue;
      const d = t.obj.position.distanceTo(p);
      if (d > radius * 1.15) continue;
      const f = smoothFall(1 - d / (radius * 1.15));
      t.obj.position.addScaledVector(dir, depth * f * 0.85);
      t.obj.rotation.x += (hash3(t.base.x, t.base.y, t.base.z) - 0.5) * amount * 0.5 * f;
      t.obj.rotation.y += (hash3(t.base.z, t.base.x, 3) - 0.5) * amount * 0.6 * f;
      const worldish = t.obj.position.clone();
      if ((t.tag === 'lens' || t.tag === 'lamp' || t.tag === 'tail') && !this.broken.has(t.obj) && f * amount > 0.06) {
        if (t.tag !== 'tail' || zoneLevel > 0.45) {
          this.broken.add(t.obj);
          const mesh = t.obj as THREE.Mesh;
          if (mesh.isMesh) mesh.material = t.tag === 'lamp' ? brokenLamp() : t.tag === 'tail' ? brokenTail() : brokenLens();
          debris.push({ local: worldish, kind: 'glass', color: t.tag === 'tail' ? 0x9a1010 : 0xdfe6ee, count: 14 });
        }
      }
      if (t.tag === 'mirror' && f * amount > 0.07 && (zone === 2 || zone === 3)) {
        t.obj.visible = false;
        if ((t.obj as THREE.Mesh).material === this.paintMat) debris.push({ local: worldish, kind: 'panel', color: this.paintMat.color.getHex(), count: 1 });
      }
      if (t.tag === 'plate' && zoneLevel > 0.4 && f > 0.3) {
        t.obj.visible = false;
        debris.push({ local: worldish, kind: 'plate', color: 0xf2f2f2, count: 1 });
      }
    }
    // hanging splitter and diffuser once an end is badly hit; the wing breaks off
    if (zone === 0 && zoneLevel > 0.5) {
      for (const t of this.tagged) if (t.tag === 'splitter') {
        t.obj.rotation.x = t.baseRot.x + 0.08 + zoneLevel * 0.22;
        t.obj.position.y = t.base.y - 0.03 - zoneLevel * 0.05;
      }
    }
    if (zone === 1 && zoneLevel > 0.5) {
      for (const t of this.tagged) {
        if (t.tag === 'diffuser') {
          t.obj.rotation.x = t.baseRot.x - 0.06 - zoneLevel * 0.18;
          t.obj.position.y = t.base.y - 0.02 - zoneLevel * 0.05;
        }
        if (t.tag === 'wing' && t.obj.visible) {
          if (zoneLevel > 0.72) {
            t.obj.visible = false;
            debris.push({ local: t.obj.position.clone(), kind: 'carbon', color: 0x141414, count: 10 });
          } else {
            t.obj.rotation.z = t.baseRot.z + (hash3(zoneLevel, 1, 2) - 0.5) * 0.3;
          }
        }
      }
    }
    // flakes of paint and carbon from every solid hit
    debris.push({ local: p, kind: 'panel', color: this.paintMat.color.getHex(), count: Math.round(2 + amount * 10) });
    if (amount > 0.12) debris.push({ local: p, kind: 'carbon', color: 0x141414, count: Math.round(amount * 12) });
    return debris;
  }

  private dentShell(p: THREE.Vector3, dir: THREE.Vector3, depth: number, radius: number) {
    const geo = this.ownShell();
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    const base = this.shellBase!;
    const r2 = radius * radius;
    const MAX = 0.42;
    // buckling: a front or rear hit lifts the bonnet / boot just behind it
    const lengthwise = Math.abs(dir.z) > 0.7;
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i];
      const y = a[i + 1];
      const z = a[i + 2];
      const dx = x - p.x;
      const dy = (y - p.y) * 1.3;
      const dz = z - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < r2) {
        const f = smoothFall(1 - Math.sqrt(d2) / radius);
        const n = hash3(base[i] * 7.1, base[i + 1] * 9.3, base[i + 2] * 5.7) - 0.5;
        const off = depth * f * (1 + n * 0.7);
        a[i] += dir.x * off;
        a[i + 2] += dir.z * off;
        a[i + 1] += n * depth * f * 0.25 - depth * f * 0.08;
      }
      if (lengthwise && y > 0.62) {
        const along = (z - p.z) * Math.sign(dir.z);
        if (along > 0.15 && along < 1.1 && Math.abs(x - p.x) < radius) {
          const g = Math.sin(((along - 0.15) / 0.95) * Math.PI) * (1 - Math.abs(x - p.x) / radius);
          a[i + 1] += depth * 0.32 * g;
        }
      }
      const ox = a[i] - base[i];
      const oy = a[i + 1] - base[i + 1];
      const oz = a[i + 2] - base[i + 2];
      const ol = Math.sqrt(ox * ox + oy * oy + oz * oz);
      if (ol > MAX) {
        const k = MAX / ol;
        a[i] = base[i] + ox * k;
        a[i + 1] = base[i + 1] + oy * k;
        a[i + 2] = base[i + 2] + oz * k;
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }

  private ownShell() {
    if (!this.shellBase) {
      const own = this.shellMesh.geometry.clone();
      for (const mesh of this.shellMeshes) mesh.geometry = own;
      this.shellBase = Float32Array.from((own.attributes.position as THREE.BufferAttribute).array as Float32Array);
    }
    return this.shellMesh.geometry;
  }

  /** Back to showroom condition. */
  repair() {
    if (this.shellBase) {
      const pos = this.shellMesh.geometry.attributes.position as THREE.BufferAttribute;
      (pos.array as Float32Array).set(this.shellBase);
      pos.needsUpdate = true;
      this.shellMesh.geometry.computeVertexNormals();
    }
    for (const t of this.tagged) {
      t.obj.position.copy(t.base);
      t.obj.rotation.copy(t.baseRot);
      t.obj.visible = true;
      if (t.mat && (t.obj as THREE.Mesh).isMesh) (t.obj as THREE.Mesh).material = t.mat;
    }
    this.broken.clear();
    this.setDamageState([0, 0, 0, 0], [1, 1, 1, 1]);
  }

  /**
   * Steer the front wheels and roll all four. `spinRates` (rad/s per wheel)
   * lets locked or spinning wheels show up; otherwise they roll with speed.
   */
  setWheelState(steer: number, speed: number, dt: number, spinRates?: ArrayLike<number>) {
    const r = this.def.dims.wheelRadius;
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      w.pivot.rotation.y = i < 2 ? steer : 0;
      w.pivot.rotation.z = this.wheelBend[i];
      const omega = spinRates ? spinRates[i] : speed / r;
      w.spin.rotation.x = (w.spin.rotation.x + omega * dt) % (Math.PI * 2);
    }
    if (this.steeringWheel) this.steeringWheel.rotation.z = clamp(-steer * 14, -2.6, 2.6);
  }

  dispose() {
    this.paintMat.dispose();
    this.glassMat.dispose();
    this.cabinMat.dispose();
    this.helmetMat.dispose();
    this.accentMat.dispose();
    this.rimMat.dispose();
    this.tailMat.dispose();
    this.headMat.dispose();
    this.discMat.dispose();
    if (this.shellBase) this.shellMesh.geometry.dispose();
    for (const f of this.flames) (f.material as THREE.Material).dispose();
  }
}

let flameGeo: THREE.BufferGeometry | null = null;
function sharedFlame() {
  if (!flameGeo) {
    flameGeo = new THREE.ConeGeometry(0.05, 0.42, 10, 1, true);
    flameGeo.rotateX(-Math.PI / 2);
    flameGeo.translate(0, 0, -0.21);
  }
  return flameGeo;
}

export type PartTag = 'lens' | 'lamp' | 'tail' | 'trim' | 'mirror' | 'plate' | 'splitter' | 'diffuser' | 'wing';

export interface DebrisPiece {
  local: THREE.Vector3;
  kind: 'glass' | 'panel' | 'carbon' | 'plate';
  color: number;
  count: number;
}

function smoothFall(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

function hash3(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

let brokenMats: { lens: THREE.MeshStandardMaterial; lamp: THREE.MeshStandardMaterial; tail: THREE.MeshStandardMaterial } | null = null;
function broken() {
  if (!brokenMats) {
    brokenMats = {
      lens: new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.55, metalness: 0.3 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.7, metalness: 0.2 }),
      tail: new THREE.MeshStandardMaterial({ color: 0x2a0606, emissive: 0x5a0805, emissiveIntensity: 0.35, roughness: 0.6 }),
    };
  }
  return brokenMats;
}
const brokenLens = () => broken().lens;
const brokenLamp = () => broken().lamp;
const brokenTail = () => broken().tail;

/** Light solid colours look best as non-metallic paint, darker ones metallic. */
function paintMetalness(hex: string) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  if (hsl.l > 0.8) return 0.15; // pearl white
  if (hsl.h > 0.06 && hsl.h < 0.18 && hsl.s > 0.7) return 0.25; // yellows/oranges: solid
  return 0.55;
}
