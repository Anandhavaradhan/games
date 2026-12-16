import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
/** Race cars sit lower than road cars: body drop over the wheels, m. */
const RACE_DROP = 0.03;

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
    // slick tread: no grooves, just rubber scrub and a few picked-up marbles
    const t0 = H * 0.34;
    const t1 = H * 0.66;
    ctx.fillStyle = rough ? 'rgb(0,200,0)' : '#151516';
    ctx.fillRect(0, t0, W, t1 - t0);
    for (let k = 0; k < 900; k++) {
      const x = (k * 97.3) % W;
      const y = t0 + ((k * 53.7) % (t1 - t0));
      ctx.fillStyle = rough ? `rgb(0,${170 + (k % 5) * 14},0)` : `rgba(${k % 2 ? 40 : 8},${k % 2 ? 38 : 8},${k % 2 ? 36 : 9},0.55)`;
      ctx.fillRect(x, y, 1 + (k % 4), 1);
    }
    // shoulder wear lines and the compound ring on each sidewall
    ctx.fillStyle = rough ? 'rgb(0,235,0)' : '#0b0b0c';
    ctx.fillRect(0, t0 - 2, W, 2);
    ctx.fillRect(0, t1, W, 2);
    ctx.fillStyle = rough ? 'rgb(0,120,0)' : '#e8c21a';
    for (const gy of [0.27, 0.73]) ctx.fillRect(0, H * gy - 1.5, W, 3);
    // sidewall lettering on both walls (raised rubber is a little shinier)
    ctx.textBaseline = 'middle';
    for (const vy of [0.15, 0.85]) {
      for (let k = 0; k < 2; k++) {
        const x0 = k * (W / 2);
        ctx.fillStyle = rough ? 'rgb(0,130,0)' : '#d9d9d6';
        ctx.font = 'italic 900 19px Arial, sans-serif';
        ctx.fillText('TORSA', x0 + 30, H * vy);
        ctx.fillStyle = rough ? 'rgb(0,140,0)' : '#e8c21a';
        ctx.font = '700 12px Arial, sans-serif';
        ctx.fillText('RACE  SLICK  ·  MEDIUM', x0 + 120, H * vy);
        ctx.fillStyle = rough ? 'rgb(0,150,0)' : '#4a4a4c';
        ctx.font = '400 10px Arial, sans-serif';
        ctx.fillText('30/68 R18  ·  FOR CIRCUIT USE ONLY', x0 + 300, H * vy);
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
  titanium: THREE.MeshStandardMaterial;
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
    disc: new THREE.MeshStandardMaterial({ map: discTexture(), roughness: 0.42, metalness: 0.85 }),
    titanium: new THREE.MeshStandardMaterial({ color: 0x9c8f7a, roughness: 0.28, metalness: 1, side: THREE.DoubleSide }),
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

const colourMats = new Map<string, THREE.MeshStandardMaterial>();
/** Shared plain coloured materials for small parts (buttons, LEDs, straps). */
function colourMat(c: number, glow = false) {
  const key = `${c}:${glow}`;
  let m = colourMats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.1, emissive: glow ? c : 0x000000, emissiveIntensity: glow ? 0.9 : 0 });
    colourMats.set(key, m);
  }
  return m;
}

/** Inverted, cambered wing section (chord along -z from the leading edge), span along x. */
function aerofoil(chord: number, span: number) {
  return cached(`foil:${chord.toFixed(3)}:${span.toFixed(3)}`, () => {
    const N = 18;
    const t = 0.13;
    const yt = (x: number) => 5 * t * chord * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = (x: number) => -0.06 * chord * 4 * x * (1 - x);
    const shape = new THREE.Shape();
    for (let i = 0; i <= N; i++) {
      const x = 1 - Math.cos((i / N) * Math.PI * 0.5);
      const px = x * chord;
      const py = yc(x) + yt(x);
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    for (let i = N; i >= 0; i--) {
      const x = 1 - Math.cos((i / N) * Math.PI * 0.5);
      shape.lineTo(x * chord, yc(x) - yt(x));
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: span, bevelEnabled: false, curveSegments: 1 });
    g.rotateY(Math.PI / 2);
    g.translate(-span / 2, 0, 0);
    g.computeVertexNormals();
    return g;
  });
}

function endplateGeo(chord: number) {
  return cached(`endplate:${chord}`, () => {
    const s = new THREE.Shape();
    const c = chord * 1.35;
    s.moveTo(-c * 0.2, -0.1);
    s.lineTo(c * 0.85, -0.12);
    s.quadraticCurveTo(c * 1.02, -0.02, c * 0.95, 0.16);
    s.lineTo(-c * 0.05, 0.13);
    s.quadraticCurveTo(-c * 0.28, 0.02, -c * 0.2, -0.1);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 6 });
    g.translate(0, 0, -0.004);
    g.rotateY(Math.PI / 2);
    g.translate(0, 0, -chord * 0.3);
    return g;
  });
}

let endplateMatCache: THREE.MeshStandardMaterial | null = null;
function endplateMat() {
  if (endplateMatCache) return endplateMatCache;
  const map = canvasTex(256, 64, (ctx) => {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = '#f4f4f2';
    ctx.font = 'italic 900 44px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('QUORRA', 128, 34);
  });
  endplateMatCache = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3, roughness: 0.4, side: THREE.DoubleSide });
  return endplateMatCache;
}

let netMatCache: THREE.MeshStandardMaterial | null = null;
function windowNetMat() {
  if (netMatCache) return netMatCache;
  const map = canvasTex(256, 192, (ctx) => {
    ctx.clearRect(0, 0, 256, 192);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 5;
    for (let x = 14; x < 256; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 192);
      ctx.stroke();
    }
    for (let y = 14; y < 192; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 242, 178);
  });
  netMatCache = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide });
  return netMatCache;
}

/** Cross-drilled, slotted disc face with a darker friction band. */
function discTexture() {
  const t = canvasTex(256, 256, (ctx) => {
    const c = 128;
    ctx.fillStyle = '#8a8d91';
    ctx.fillRect(0, 0, 256, 256);
    const rg = ctx.createRadialGradient(c, c, 60, c, c, 128);
    rg.addColorStop(0, '#6e7175');
    rg.addColorStop(0.5, '#9a9da1');
    rg.addColorStop(1, '#55585c');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(c, c, 128, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e3033';
    ctx.lineWidth = 3;
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2;
      ctx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const r = 70 + s * 8.5;
        const aa = a + s * 0.03;
        const x = c + Math.cos(aa) * r;
        const y = c + Math.sin(aa) * r;
        if (s) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#26282a';
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2 + 0.06;
      const r = 76 + (k % 3) * 16;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // inner hat
    ctx.fillStyle = '#3a3c3f';
    ctx.beginPath();
    ctx.arc(c, c, 62, 0, Math.PI * 2);
    ctx.fill();
  });
  return t;
}

// ---------------------------------------------------------------------------
// race livery: stripes, number boards and invented sponsor decals, drawn on a
// transparent layer over the paint. All names and marks are made up.
// ---------------------------------------------------------------------------

/** A stable race number (2..98) for a driver or player id. */
export function raceNumber(seed: string) {
  let h = 7;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return 2 + (Math.abs(h) % 97);
}

function luminance(hex: string) {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/** Metres between ring points k and k+1 of the shell section nearest z. */
function ringStep(kit: BodyKit, z: number, k: number) {
  const pos = kit.geo.attributes.position.array as ArrayLike<number>;
  const n = Math.floor((pos.length / 3 - 2) / RING);
  let best = 0;
  let bd = Infinity;
  for (let s = 0; s < n; s++) {
    const dz = Math.abs(pos[s * RING * 3 + 2] - z);
    if (dz < bd) {
      bd = dz;
      best = s;
    }
  }
  const k0 = clamp(Math.floor(k), 0, RING - 2);
  const i = (best * RING + k0) * 3;
  const j = i + 3;
  return Math.max(0.006, Math.hypot(pos[j] - pos[i], pos[j + 1] - pos[i + 1]));
}

function arcLen(kit: BodyKit, z: number, k0: number, k1: number) {
  let s = 0;
  for (let k = Math.floor(k0); k < Math.ceil(k1); k++) s += ringStep(kit, z, k);
  return s;
}

type Face = 'left' | 'right' | 'rear' | 'front';
/**
 * Draw a decal centred at (z, ring position k) so that it reads correctly to
 * someone looking at that face: on the left or right flank, on the top read
 * from behind (the chase camera) or from the front. Units inside are cm,
 * x to the viewer's right, y down.
 */
function place(ctx: CanvasRenderingContext2D, S: number, kit: BodyKit, z: number, k: number, face: Face, draw: () => void) {
  const L = kit.def.dims.length;
  const su = S / L;
  const sv = S / (RING - 1) / ringStep(kit, z, face === 'left' || face === 'right' ? k : Math.min(k, HALF_PTS - 2));
  const cx = ((z + kit.HL) / L) * S;
  const vL = k / (RING - 1);
  ctx.save();
  if (face === 'left') ctx.setTransform(-su, 0, 0, sv, cx, (1 - vL) * S);
  else if (face === 'right') ctx.setTransform(su, 0, 0, -sv, cx, vL * S);
  else if (face === 'rear') ctx.setTransform(0, -sv, -su, 0, cx, (1 - vL) * S);
  else ctx.setTransform(0, sv, su, 0, cx, (1 - vL) * S);
  ctx.scale(0.01, 0.01);
  draw();
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Text squeezed to fit a width, centred on (0, 0). */
function fitText(ctx: CanvasRenderingContext2D, text: string, w: number, h: number, weight = '900', italic = true) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${h}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const m = ctx.measureText(text).width;
  ctx.save();
  if (m > w) ctx.scale(w / m, 1);
  ctx.fillText(text, 0, h * 0.04);
  ctx.restore();
}

function sponsor(ctx: CanvasRenderingContext2D, text: string, w: number, h: number, bg: string | null, fg: string, edge?: string) {
  if (bg) {
    ctx.fillStyle = bg;
    roundRect(ctx, -w / 2, -h / 2, w, h, h * 0.12);
    ctx.fill();
  }
  if (edge) {
    ctx.fillStyle = edge;
    ctx.fillRect(-w / 2, h / 2 - h * 0.14, w, h * 0.14);
  }
  ctx.fillStyle = fg;
  fitText(ctx, text, w * 0.86, h * (bg ? 0.66 : 0.9));
}

function numberBoard(ctx: CanvasRenderingContext2D, num: number, h: number, accent: string, tab: string) {
  const w = h * 1.22;
  ctx.fillStyle = '#f6f6f2';
  roundRect(ctx, -w / 2, -h / 2, w, h, h * 0.1);
  ctx.fill();
  ctx.lineWidth = h * 0.035;
  ctx.strokeStyle = '#141414';
  ctx.stroke();
  // class tab along the top edge
  const th = h * 0.2;
  ctx.fillStyle = accent;
  roundRect(ctx, -w / 2 + h * 0.06, -h / 2 + h * 0.06, w - h * 0.12, th, th * 0.2);
  ctx.fill();
  ctx.fillStyle = luminance(accent) > 0.55 ? '#111' : '#fff';
  ctx.save();
  ctx.translate(0, -h / 2 + h * 0.06 + th / 2);
  fitText(ctx, tab, w * 0.7, th * 0.8, '800', false);
  ctx.restore();
  ctx.fillStyle = '#111';
  ctx.save();
  ctx.translate(0, h * 0.11);
  fitText(ctx, String(num), w * 0.86, h * 0.66);
  ctx.restore();
}

/** The blue triangle with a red spark that marks the electrical cut-off. */
function cutoffMark(ctx: CanvasRenderingContext2D, s: number) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.62);
  ctx.lineTo(s * 0.62, s * 0.44);
  ctx.lineTo(-s * 0.62, s * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1446b8';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.5);
  ctx.lineTo(s * 0.52, s * 0.38);
  ctx.lineTo(-s * 0.52, s * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8261c';
  ctx.beginPath();
  ctx.moveTo(s * 0.06, -s * 0.28);
  ctx.lineTo(-s * 0.12, s * 0.06);
  ctx.lineTo(s * 0.02, s * 0.04);
  ctx.lineTo(-s * 0.06, s * 0.3);
  ctx.lineTo(s * 0.14, -s * 0.04);
  ctx.lineTo(0, -s * 0.02);
  ctx.closePath();
  ctx.fill();
}

function towArrow(ctx: CanvasRenderingContext2D, dir: 1 | -1) {
  ctx.fillStyle = '#f2c300';
  roundRect(ctx, -9, -3.2, 18, 6.4, 1);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.moveTo(dir * 8, 0);
  ctx.lineTo(dir * 4.5, -2.4);
  ctx.lineTo(dir * 4.5, 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(-dir * 2, 0);
  fitText(ctx, 'TOW', 9, 4.4, '900', false);
  ctx.restore();
}

export interface LiveryOpts {
  color: string;
  accent: string;
  number: number;
  driver: string;
}

function drawRaceLivery(c: HTMLCanvasElement, kit: BodyKit, o: LiveryOpts) {
  const S = c.width;
  const ctx = c.getContext('2d')!;
  const def = kit.def;
  const d = def.dims;
  const g = def.glazing;
  const R = def.shape.archR;
  const L = d.length;
  const HL = kit.HL;
  const U = (z: number) => ((z + HL) / L) * S;
  const V = (v: number) => (1 - v) * S;
  const kv = (k: number) => k / (RING - 1);
  const dark = luminance(o.color) > 0.5;
  const ink = dark ? '#121212' : '#f4f4f2';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, S, S);

  // twin centre stripes with pinstripes, nose to tail ------------------------
  const zRoof = (g.aTop + g.cTop) / 2;
  const pvRoof = S / (RING - 1) / ringStep(kit, zRoof, HALF_PTS - 2);
  const band = (a: number, b: number, style: string) => {
    ctx.fillStyle = style;
    for (const sgn of [1, -1]) {
      const y0 = S * 0.5 + sgn * a * pvRoof;
      const y1 = S * 0.5 + sgn * b * pvRoof;
      ctx.fillRect(0, Math.min(y0, y1), S, Math.abs(y1 - y0));
    }
  };
  band(0.035, 0.165, o.accent);
  band(0.165, 0.178, ink);
  band(0.022, 0.035, ink);

  // side sweep: low behind the front wheel, rising over the rear wheel -------
  const zF = d.frontAxleZ - R + 0.02;
  const zB = d.rearAxleZ + R * 0.55;
  for (const f of [(v: number) => v, (v: number) => 1 - v]) {
    const poly = (pts: [number, number][], style: string) => {
      ctx.fillStyle = style;
      ctx.beginPath();
      pts.forEach(([z, k], i) => (i ? ctx.lineTo(U(z), V(f(kv(k)))) : ctx.moveTo(U(z), V(f(kv(k))))));
      ctx.closePath();
      ctx.fill();
    };
    poly([[zF, 6.4], [zB + 0.25, 7.9], [zB, 10.9], [zF - 0.22, 8.1]], o.accent);
    poly([[zF - 0.22, 8.1], [zB, 10.9], [zB - 0.04, 11.25], [zF - 0.3, 8.45]], ink);
    // speed chevrons ahead of the sweep
    for (let n = 0; n < 3; n++) {
      const z0 = zF + 0.08 + n * 0.09;
      if (z0 > d.frontAxleZ - R * 0.2) break;
      poly([[z0, 6.6], [z0 + 0.05, 6.6], [z0 - 0.07, 8.0], [z0 - 0.12, 8.0]], n === 1 ? ink : o.accent);
    }
  }

  // sponsors, numbers and service stickers ----------------------------------
  const zDoor = g.doors.length > 1 ? (g.doors[0] + g.doors[1]) / 2 : (d.frontAxleZ + d.rearAxleZ) / 2;
  const flank = arcLen(kit, zDoor, 6.5, 11.5);
  const boardH = clamp(flank * 100 * 0.78, 22, 40);
  const tab = def.carClass === 'Super' ? 'PROTO' : def.carClass === 'Street' ? 'TOURING' : def.carClass.toUpperCase();
  const sillLen = Math.max(0.5, d.frontAxleZ - d.rearAxleZ - 2 * R - 0.25) * 100;
  for (const face of ['left', 'right'] as const) {
    const fwd: 1 | -1 = face === 'left' ? -1 : 1;
    place(ctx, S, kit, zDoor, 8.9, face, () => numberBoard(ctx, o.number, boardH, o.accent, tab));
    place(ctx, S, kit, zDoor, 11.45, face, () => {
      ctx.fillStyle = o.accent;
      ctx.fillRect(-boardH * 0.6, -2.2, 4.4, 4.4);
      ctx.fillStyle = ink;
      ctx.save();
      ctx.translate(boardH * 0.08, 0);
      ctx.textAlign = 'center';
      fitText(ctx, o.driver.toUpperCase(), boardH * 0.95, 4.2, '800', false);
      ctx.restore();
    });
    place(ctx, S, kit, d.frontAxleZ - 0.04, 10.7, face, () => sponsor(ctx, 'TORSA', 42, 10, '#101010', '#f2c300'));
    place(ctx, S, kit, d.rearAxleZ + 0.02, 10.5, face, () => sponsor(ctx, 'ZEPHRIN', 48, 11, '#f6f6f2', '#121212', o.accent));
    place(ctx, S, kit, (d.frontAxleZ - R + d.rearAxleZ + R) / 2, 4.7, face, () => sponsor(ctx, 'APEX DRIFT SERIES', Math.min(150, sillLen), 7, null, ink));
    place(ctx, S, kit, Math.min(d.frontAxleZ - R - 0.06, g.doors[0] + 0.1), 11.2, face, () => cutoffMark(ctx, 8));
    place(ctx, S, kit, zDoor - 0.3, 6.6, face, () => sponsor(ctx, 'HALVEN', 30, 7, null, ink));
    const zTowF = HL - 0.2;
    if (zTowF > d.frontAxleZ + R + 0.06) place(ctx, S, kit, zTowF, 5.6, face, () => towArrow(ctx, fwd));
    const zTowR = -HL + 0.2;
    if (zTowR < d.rearAxleZ - R - 0.06) place(ctx, S, kit, zTowR, 5.6, face, () => towArrow(ctx, fwd === 1 ? -1 : 1));
  }
  place(ctx, S, kit, d.rearAxleZ + R + 0.12, 7.6, 'right', () => sponsor(ctx, 'FUEL', 12, 4, '#e8261c', '#fff'));

  // roof number, read from behind, and the bonnet sponsor, read from the front
  const roofLen = g.aTop - g.cTop;
  place(ctx, S, kit, zRoof, HALF_PTS - 1, 'rear', () => {
    ctx.rotate(0);
    numberBoard(ctx, o.number, clamp(roofLen * 100 * 0.5, 24, 38), o.accent, tab);
  });
  const zBonnet = (g.bonnet + HL - 0.3) / 2;
  const bonnetW = Math.min(90, kit.topW(zBonnet) * 2 * 100 * 0.7);
  place(ctx, S, kit, zBonnet, HALF_PTS - 1, 'front', () => sponsor(ctx, 'QUORRA', bonnetW, bonnetW * 0.2, null, ink));

  // dirt thrown up by the wheels along the lower body ------------------------
  for (const f of [(v: number) => v, (v: number) => 1 - v]) {
    const y0 = V(f(kv(1)));
    const y1 = V(f(kv(5.5)));
    const gr = ctx.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, 'rgba(38,30,22,0.42)');
    gr.addColorStop(1, 'rgba(38,30,22,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, Math.min(y0, y1), S, Math.abs(y1 - y0));
    for (const zA of [d.frontAxleZ, d.rearAxleZ]) {
      const cx = U(zA - R * 0.95);
      const cy = V(f(kv(4.2)));
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.06);
      rg.addColorStop(0, 'rgba(30,24,18,0.36)');
      rg.addColorStop(1, 'rgba(30,24,18,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(cx - S * 0.06, cy - S * 0.06, S * 0.12, S * 0.12);
    }
  }

  // keep the glass clear, then add the screen strip on top -------------------
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.scale(S / TEX, S / TEX);
  drawLayout(ctx, { paint: 'rgba(0,0,0,0)', under: 'rgba(0,0,0,0)', trim: 'rgba(0,0,0,0)', glass: '#000', line: 'rgba(0,0,0,0)', vent: 'rgba(0,0,0,0)', glassOnly: '1' }, kit);
  ctx.restore();
  place(ctx, S, kit, g.aTop + 0.1, HALF_PTS - 1, 'front', () => {
    ctx.fillStyle = '#0c0c0d';
    ctx.fillRect(-80, -7, 160, 14);
    ctx.fillStyle = '#f4f4f2';
    fitText(ctx, 'APEX DRIFT', 70, 9);
  });
}

/**
 * Merge the static meshes under `root` that share a material into one mesh
 * each, so a detailed car costs a few dozen draw calls rather than hundreds.
 * Objects in `skip` (and everything under them) are left alone.
 */
function consolidate(root: THREE.Object3D, skip: Set<THREE.Object3D>) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const groups = new Map<string, THREE.Mesh[]>();
  const visit = (o: THREE.Object3D) => {
    for (const c of o.children) {
      if (skip.has(c) || !c.visible) continue;
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh && c.children.length === 0 && !Array.isArray(mesh.material)) {
        const key = `${(mesh.material as THREE.Material).uuid}|${mesh.castShadow}|${mesh.renderOrder}`;
        let list = groups.get(key);
        if (!list) groups.set(key, (list = []));
        list.push(mesh);
      } else if (!mesh.isMesh) visit(c);
    }
  };
  visit(root);
  const m4 = new THREE.Matrix4();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map((mesh) => {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {};
      g.clearGroups();
      g.applyMatrix4(m4.multiplyMatrices(inv, mesh.matrixWorld));
      return g;
    });
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const first = list[0];
    const out = new THREE.Mesh(merged, first.material);
    out.castShadow = first.castShadow;
    out.receiveShadow = true;
    out.renderOrder = first.renderOrder;
    for (const mesh of list) mesh.removeFromParent();
    root.add(out);
  }
}

export interface CarOptions {
  headlight?: boolean;
  castShadow?: boolean;
  def?: CarDef;
  /** Leave the cabin out (distant cars on low quality). */
  noInterior?: boolean;
  /** Race number and driver name on the livery. */
  number?: number;
  driver?: string;
  /** Sharper livery for the car the camera follows. */
  hiRes?: boolean;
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
  private decalMat: THREE.MeshPhysicalMaterial;
  private liveryCanvas: HTMLCanvasElement;
  private livery: LiveryOpts;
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
    // race ride height: the body sits 3 cm lower over the wheels
    this.body.position.set(0, -0.45 - RACE_DROP, 0.05);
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
    // race livery: a transparent decal layer over the paint
    this.livery = {
      color,
      accent,
      number: opts.number ?? raceNumber(def.id + color + accent),
      driver: opts.driver ?? 'Driver',
    };
    this.liveryCanvas = document.createElement('canvas');
    this.liveryCanvas.width = this.liveryCanvas.height = opts.hiRes ? 2048 : 1024;
    drawRaceLivery(this.liveryCanvas, kit, this.livery);
    const decalMap = new THREE.CanvasTexture(this.liveryCanvas);
    decalMap.colorSpace = THREE.SRGBColorSpace;
    decalMap.anisotropy = 8;
    this.decalMat = new THREE.MeshPhysicalMaterial({
      map: decalMap,
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      roughness: 0.32,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    const decals = add(kit.geo, this.decalMat, false);
    decals.renderOrder = 1;
    this.shellMeshes.push(decals);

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
    const badge = add(new THREE.PlaneGeometry(0.34, 0.064), badgeMat(st.badge), false);
    badge.position.set(0, THREE.MathUtils.lerp(yBottom(zt), yTail, 0.42) + 0.13, tailZ(0.2) - 0.008);
    badge.rotation.y = Math.PI;
    tag(badge, 'trim');

    // exhausts
    const ex = st.exhaust;
    for (const x of ex.xs) {
      const z = (ex.z ?? tailZ(x)) + 0.03;
      const geo = ex.square
        ? new RoundedBoxGeometry(ex.r * 2.6, ex.r * 1.5, 0.12, 2, 0.012)
        : new THREE.CylinderGeometry(ex.r, ex.r, 0.12, 18, 1, true).rotateX(Math.PI / 2);
      const tip = add(geo, m.titanium, false);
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
    } else if (st.wing === 'gt' || st.wing === 'active' || st.wing === 'swan' || st.wing === 'tcr') {
      // a cambered, inverted aerofoil on uprights: pedestal, swan neck or
      // (hatchbacks) up at roof height on the tailgate
      const kind = st.wing === 'active' ? 'swan' : st.wing;
      const z = kind === 'tcr' ? -HL + 0.16 : -HL + (kind === 'swan' ? 0.34 : 0.28);
      const base = yTop(z);
      const roofY = yTop(Math.min(gl.cTop + 0.1, z + 0.6));
      const h = kind === 'tcr' ? clamp(roofY - base + 0.03, 0.1, 0.42) : clamp(roofY - base - 0.02, 0.2, 0.36);
      const span = Math.min(kind === 'tcr' ? 1.5 : 1.82, tailW * 2 * (kind === 'tcr' ? 0.9 : 0.98));
      const chord = kind === 'tcr' ? 0.26 : 0.34;
      const wing = new THREE.Group();
      wing.position.set(0, base, z);
      const plane = new THREE.Group();
      plane.position.set(0, h, chord * 0.45);
      plane.rotation.x = 0.16;
      wing.add(plane);
      const foil = new THREE.Mesh(aerofoil(chord, span), m.carbon);
      foil.castShadow = cast;
      plane.add(foil);
      // upper flap with a slot gap and a gurney strip in the accent colour
      const flap = new THREE.Mesh(aerofoil(chord * 0.42, span - 0.02), m.carbon);
      flap.position.set(0, 0.05, -chord * 0.86);
      flap.rotation.x = 0.42;
      plane.add(flap);
      const gurney = new THREE.Mesh(new THREE.BoxGeometry(span - 0.02, 0.022, 0.006), this.accentMat);
      gurney.position.set(0, 0.075, -chord * 1.22);
      gurney.rotation.x = 0.42;
      plane.add(gurney);
      for (const side of [1, -1]) {
        // endplates with a sponsor panel on the outside
        const ep = new THREE.Mesh(endplateGeo(chord), m.carbon);
        ep.position.set(side * (span / 2 + 0.008), h, chord * 0.45);
        ep.castShadow = cast;
        wing.add(ep);
        const sp = new THREE.Mesh(new THREE.PlaneGeometry(chord * 1.1, 0.08), endplateMat());
        sp.position.set(side * (span / 2 + 0.016), h + 0.06, -chord * 0.15);
        sp.rotation.y = side * Math.PI / 2;
        wing.add(sp);
        const x = side * span * (kind === 'tcr' ? 0.36 : 0.26);
        if (kind === 'swan') {
          // swan neck: rises behind the wing and hooks over onto its top
          const neck = new THREE.Mesh(
            tube([[0, 0, 0.04], [0, h * 0.45, 0.02], [0, h + 0.06, -0.02], [0, h + 0.09, chord * 0.2], [0, h + 0.035, chord * 0.42]], 0.03),
            m.satin,
          );
          neck.scale.x = 0.3;
          neck.position.x = x;
          wing.add(neck);
          const foot = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.02, 0.14, 2, 0.008), m.satin);
          foot.position.set(x, 0.01, 0.04);
          wing.add(foot);
        } else {
          const up = new THREE.Mesh(new THREE.BoxGeometry(0.014, h, chord * 0.62), m.carbon);
          up.position.set(x, h / 2, chord * 0.2);
          wing.add(up);
          const foot = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.02, chord * 0.7, 2, 0.008), m.satin);
          foot.position.set(x, 0.01, chord * 0.2);
          wing.add(foot);
        }
        // adjuster bolts on the endplate
        for (const dz of [-0.05, 0.05]) {
          const bolt = new THREE.Mesh(cached('bolt', () => new THREE.CylinderGeometry(0.008, 0.008, 0.006, 6).rotateZ(Math.PI / 2)), m.chrome);
          bolt.position.set(side * (span / 2 + 0.017), h - 0.02, dz);
          wing.add(bolt);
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
        const fl = add(new THREE.TorusGeometry(def.shape.archR + 0.01, 0.04, 6, 24, Math.PI), st.mudflaps ? m.black : this.paintMat, false);
        fl.rotation.y = Math.PI / 2;
        fl.scale.set(1, 1, 1.6);
        fl.position.set(side * (halfW(z) + 0.0), d.wheelRadius, z);
        tag(fl, 'trim');
      }
    }

    // race hardware ------------------------------------------------------------
    {
      // splitter fences and the stays that hold the splitter up
      const sy = split.position.y;
      const sz = split.position.z;
      const sw = noseW * 0.95;
      for (const side of [1, -1]) {
        const fence = add(new THREE.BoxGeometry(0.01, 0.07, 0.22), m.carbon, false);
        fence.position.set(side * sw, sy + 0.03, sz + 0.01);
        tag(fence, 'splitter');
        const stay = add(cached('stay', () => new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6)), m.chrome, false);
        stay.position.set(side * sw * 0.55, sy + 0.07, sz + 0.06);
        stay.rotation.x = -0.6;
        tag(stay, 'splitter');
        // second dive plane above the first
        const c2 = add(new THREE.BoxGeometry(0.15, 0.012, 0.1), m.carbon, false);
        c2.position.set(side * noseW * 0.9, yNoseBottom + 0.2, noseZ(side * noseW * 0.9) - 0.06);
        c2.rotation.set(0.12, side * 0.5, -side * 0.22);
        tag(c2, 'splitter');
      }
      // louvred vents over the front wheels let air out of the arches
      for (const side of [1, -1]) {
        const z = d.frontAxleZ - 0.02;
        const W = halfW(z);
        const ys = Math.min(yBelt(z), yTop(z) - 0.015);
        const y = THREE.MathUtils.lerp(ys, yTop(z), 0.3) + 0.004;
        const vent = new THREE.Group();
        vent.position.set(side * W * 0.74, y, z);
        vent.rotation.z = side * 0.28;
        const plate = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.012, 0.36, 2, 0.005), m.black);
        vent.add(plate);
        for (let n = 0; n < 7; n++) {
          const slat = new THREE.Mesh(cached('slat', () => new THREE.BoxGeometry(0.19, 0.016, 0.012)), m.carbon);
          slat.position.set(0, 0.008, -0.15 + n * 0.05);
          slat.rotation.x = 0.5;
          vent.add(slat);
        }
        this.body.add(vent);
      }
      // bonnet: radiator exit vent and quick-release pins
      if (!def.layout.startsWith('Mid') && !def.phys.electric) {
        const z = (gl.bonnet + d.frontAxleZ) / 2 + 0.1;
        const vent = new THREE.Group();
        vent.position.set(0, yTop(z) + 0.004, z);
        vent.rotation.x = -0.06;
        vent.add(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.01, 0.3, 2, 0.004), m.black));
        for (let n = 0; n < 6; n++) {
          const slat = new THREE.Mesh(cached('bslat', () => new THREE.BoxGeometry(0.6, 0.014, 0.01)), m.carbon);
          slat.position.set(0, 0.008, -0.12 + n * 0.048);
          slat.rotation.x = 0.55;
          vent.add(slat);
        }
        this.body.add(vent);
      }
      for (const side of [1, -1]) {
        const z = HL - 0.36;
        const x = side * kit.topW(z) * 0.72;
        const pin = add(cached('pin', () => new THREE.CylinderGeometry(0.018, 0.018, 0.012, 14)), m.chrome, false);
        pin.position.set(x, yTop(z) + 0.004, z);
        const loop = add(cached('pinloop', () => new THREE.TorusGeometry(0.014, 0.003, 4, 10).rotateX(Math.PI / 2)), m.chrome, false);
        loop.position.set(x + side * 0.03, yTop(z) + 0.006, z - 0.01);
      }
      // tow straps front and back
      const strapF = add(cached('strap', () => new THREE.TorusGeometry(0.05, 0.012, 4, 14).scale(1, 0.55, 1)), this.accentMat, false);
      strapF.position.set(-noseW * 0.42, yNoseBottom + 0.1, noseZ(noseW * 0.42) + 0.025);
      const strapR = add(cached('strap', () => new THREE.TorusGeometry(0.05, 0.012, 4, 14).scale(1, 0.55, 1)), this.accentMat, false);
      strapR.position.set(tailW * 0.45, yBottom(zt) + 0.12, tailZ(tailW * 0.45) - 0.025);
      // side skirts with a small fin ahead of each rear wheel
      for (const side of [1, -1]) {
        const z0 = d.rearAxleZ + def.shape.archR + 0.03;
        const z1 = d.frontAxleZ - def.shape.archR - 0.03;
        const zm = (z0 + z1) / 2;
        const skirt = add(new THREE.BoxGeometry(0.06, 0.05, z1 - z0), m.carbon);
        skirt.position.set(side * (halfW(zm) * 0.985), yBottom(zm) + 0.015, zm);
        const fin = add(new THREE.BoxGeometry(0.012, 0.09, 0.14), m.carbon, false);
        fin.position.set(side * (halfW(z0) * 1.0), yBottom(z0) + 0.06, z0 + 0.08);
      }
      // roof: TV camera pod and antenna
      const zr = gl.cTop + 0.12;
      const cam = add(new RoundedBoxGeometry(0.1, 0.07, 0.16, 2, 0.02), m.black, false);
      cam.position.set(0, yTop(zr) + 0.035, zr);
      const lens = add(cached('camlens', () => new THREE.CircleGeometry(0.022, 14)), m.lens, false);
      lens.position.set(0, yTop(zr) + 0.04, zr + 0.081);
      const ant = add(cached('ant', () => new THREE.CylinderGeometry(0.003, 0.005, 0.3, 5)), m.black, false);
      ant.position.set(-0.18, yTop(zr - 0.05) + 0.15, zr - 0.05);
      ant.rotation.x = -0.35;
      // rain light in the middle of the tail
      const rain = add(new RoundedBoxGeometry(0.12, 0.05, 0.03, 2, 0.008), this.tailMat, false);
      rain.position.set(0, THREE.MathUtils.lerp(yBottom(zt), yTail, 0.45), tailZ(0) - 0.004);
      tag(rain, 'tail');
      // dry-break refuelling valve in the rear side window
      const zf = gl.cTop + 0.05;
      const fuel = add(cached('fuel', () => new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16).rotateZ(Math.PI / 2)), m.chrome, false);
      fuel.position.set(-((halfW(zf) * 0.955 + Math.min(kit.topW(zf), halfW(zf) * 0.92)) / 2 + 0.012), (yBelt(zf) + yTop(zf)) / 2, zf);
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
      add(cached(`bell:${discR}`, () => new THREE.CylinderGeometry(discR * 0.52, discR * 0.56, 0.05, 24).rotateZ(Math.PI / 2).translate(-0.03, 0, 0)), m.rimDark, false, spin);
      add(cached('nut', () => new THREE.CylinderGeometry(0.05, 0.05, 0.045, 6).rotateZ(Math.PI / 2).translate(0.07, 0, 0)), this.accentMat, false, spin);
      add(cached('nutpin', () => new THREE.CylinderGeometry(0.012, 0.012, 0.03, 8).rotateZ(Math.PI / 2).translate(0.1, 0, 0)), m.chrome, false, spin);
      const valve = add(cached('valve', () => new THREE.CylinderGeometry(0.006, 0.006, 0.03, 6).rotateZ(Math.PI / 2)), m.chrome, false, spin);
      valve.position.set(0.04, rim - 0.035, 0);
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

    // fewer draw calls: merge the static parts that share a material
    const skip = new Set<THREE.Object3D>([...this.shellMeshes, ...this.flames, ...this.tagged.map((t) => t.obj)]);
    if (this.steeringWheel) skip.add(this.steeringWheel);
    if (this.driver) skip.add(this.driver);
    consolidate(this.body, skip);
    for (const t of this.tagged) if (!(t.obj as THREE.Mesh).isMesh) consolidate(t.obj, new Set());
    if (this.driver) consolidate(this.driver, new Set());
    if (this.steeringWheel) consolidate(this.steeringWheel, new Set());
    for (const w of this.wheels) consolidate(w.spin, new Set([w.tyre]));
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
    for (let i = 0; i < 10; i++) {
      const col = i < 4 ? 0x22dd44 : i < 7 ? 0xffc400 : 0xff2020;
      const led = add(cached('led', () => new THREE.BoxGeometry(0.018, 0.012, 0.01)), colourMat(col, true));
      led.position.set(seat.x - 0.12 + i * 0.027, yDash + 0.155, zDash - 0.19);
    }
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
    for (const sx of [seat.x]) {
      const base = add(new RoundedBoxGeometry(0.5, 0.11, 0.5, 2, 0.04), m.carbon);
      base.position.set(sx, seat.y - 0.02, seat.z + 0.06);
      base.rotation.x = 0.08;
      const back = add(new RoundedBoxGeometry(0.5, 0.7, 0.12, 2, 0.05), m.carbon);
      back.position.set(sx, seat.y + 0.33, seat.z - 0.22);
      back.rotation.x = -0.22;
      for (const bx of [-0.23, 0.23]) {
        const bol = add(new RoundedBoxGeometry(0.07, 0.5, 0.18, 2, 0.03), m.seat);
        bol.position.set(sx + bx, seat.y + 0.3, seat.z - 0.17);
        bol.rotation.x = -0.22;
      }
    }
    // head surround and harness on the race seat
    for (const bx of [-0.2, 0.2]) {
      const wingRest = add(new RoundedBoxGeometry(0.06, 0.24, 0.2, 2, 0.03), m.seat);
      wingRest.position.set(seat.x + bx, seat.y + 0.74, seat.z - 0.24);
      wingRest.rotation.x = -0.22;
    }
    const harnessMat = colourMat(0xb3121b);
    for (const bx of [-0.09, 0.09]) {
      const strap = add(new THREE.BoxGeometry(0.05, 0.5, 0.008), harnessMat);
      strap.position.set(seat.x + bx, seat.y + 0.42, seat.z - 0.02);
      strap.rotation.x = -0.22;
    }
    const lap = add(new THREE.BoxGeometry(0.4, 0.05, 0.008), harnessMat);
    lap.position.set(seat.x, seat.y + 0.15, seat.z + 0.05);
    const buckle = add(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16).rotateX(Math.PI / 2), m.chrome);
    buckle.position.set(seat.x, seat.y + 0.17, seat.z + 0.06);
    // fire extinguisher and electronics box where the passenger seat was
    const ext = add(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 16).rotateX(Math.PI / 2), colourMat(0xc81d12));
    ext.position.set(-seat.x, seat.y + 0.03, seat.z + 0.15);
    const extTop = add(new THREE.CylinderGeometry(0.03, 0.04, 0.06, 12).rotateX(Math.PI / 2), m.chrome);
    extTop.position.set(-seat.x, seat.y + 0.03, seat.z + 0.39);
    const ecu = add(new RoundedBoxGeometry(0.26, 0.08, 0.2, 2, 0.01), m.satin);
    ecu.position.set(-seat.x, seat.y - 0.02, seat.z - 0.25);
    // window net on the driver's door
    {
      const zn = seat.z + 0.18;
      const y0 = kit.yBelt(zn) + 0.03;
      const y1 = kit.yTop(zn) - 0.1;
      const net = add(new THREE.PlaneGeometry(0.5, Math.max(0.15, y1 - y0)), windowNetMat());
      net.position.set(Math.sign(seat.x) * kit.halfW(zn) * 0.88, (y0 + y1) / 2, zn);
      net.rotation.y = Math.PI / 2;
    }
    const fourSeat = false;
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
    // race wheel: carbon plate, suede grips, a small display, buttons and paddles
    add(new RoundedBoxGeometry(0.26, 0.15, 0.025, 2, 0.02), m.carbon, inner);
    for (const side of [1, -1]) {
      const grip = add(new RoundedBoxGeometry(0.05, 0.18, 0.05, 2, 0.022), m.seat, inner);
      grip.position.set(side * 0.145, -0.005, 0);
      const paddle = add(new THREE.BoxGeometry(0.07, 0.11, 0.006), m.carbon, inner);
      paddle.position.set(side * 0.09, 0.02, 0.03);
    }
    const disp = add(new THREE.PlaneGeometry(0.1, 0.045), m.screen, inner);
    disp.position.set(0, 0.03, -0.014);
    disp.rotation.y = Math.PI;
    const btnCols = [0xd01c1c, 0x1c7ad0, 0xe8c21a, 0x2fae4a, 0xf2f2f2, 0xd01c1c];
    btnCols.forEach((c, i) => {
      const b = add(cached('btn', () => new THREE.CylinderGeometry(0.009, 0.009, 0.01, 10).rotateX(Math.PI / 2)), colourMat(c), inner);
      b.position.set((i % 2 ? 1 : -1) * 0.085, 0.035 - Math.floor(i / 2) * 0.03, -0.016);
    });
    const mark = add(new THREE.BoxGeometry(0.03, 0.012, 0.024), this.accentMat, inner);
    mark.position.set(0, 0.075, 0);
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
    if (color !== this.livery.color || accent !== this.livery.accent) {
      this.livery.color = color;
      this.livery.accent = accent;
      drawRaceLivery(this.liveryCanvas, this.kit, this.livery);
      if (this.decalMat.map) this.decalMat.map.needsUpdate = true;
    }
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
    this.decalMat.map?.dispose();
    this.decalMat.dispose();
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
