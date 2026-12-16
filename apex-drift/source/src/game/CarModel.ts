import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { contactShadowTexture } from '../lib/textures';
import { clamp } from '../lib/math';
import { CAR, WHEEL_OFFSETS } from './carSpec';

/*
 * Apex GT: an original front-engined 2+2 grand tourer, modelled in code.
 *
 * The body shell is lofted from ~100 cross-sections whose shape is driven by
 * side-view and plan-view profile curves, with the wheel arches cut into the
 * lower edge. A shared "livery" texture lays out the glazing, shut lines and
 * black trim in (length, around-the-body) UV space, and a matching
 * roughness/metalness map gives glass, paint and plastics their own finish.
 *
 * Local space: +Z forward, +Y up, +X is the car's left. Origin on the ground
 * midway between the axles.
 */

const HL = CAR.length / 2; // 2.23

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

const yTop = monotone([
  [-HL, 0.74], [-2.17, 0.93], [-2.0, 0.985], [-1.7, 1.0], [-1.25, 1.06], [-0.75, 1.19], [-0.35, 1.245],
  [0.1, 1.25], [0.35, 1.2], [0.85, 0.955], [1.1, 0.91], [1.6, 0.865], [1.95, 0.8], [2.12, 0.72], [2.2, 0.62], [HL, 0.5],
]);
const yBelt = monotone([
  [-HL, 0.7], [-2.15, 0.86], [-1.9, 0.9], [-1.3, 0.905], [-0.6, 0.875], [0.4, 0.85], [0.9, 0.84], [1.5, 0.82],
  [1.95, 0.76], [2.15, 0.66], [HL, 0.5],
]);
const yBottom = monotone([
  [-HL, 0.42], [-2.12, 0.3], [-1.9, 0.2], [-1.6, 0.16], [1.7, 0.15], [2.05, 0.17], [2.2, 0.24], [HL, 0.32],
]);
const halfW = monotone([
  [-HL, 0.7], [-2.17, 0.84], [-2.0, 0.92], [-1.55, 0.965], [-1.1, 0.96], [-0.5, 0.93], [0.3, 0.915], [0.9, 0.93],
  [1.35, 0.94], [1.8, 0.915], [2.05, 0.86], [2.17, 0.78], [HL, 0.62],
]);
const topW = monotone([
  [-HL, 0.55], [-2.0, 0.78], [-1.6, 0.8], [-1.2, 0.74], [-0.7, 0.64], [-0.2, 0.6], [0.2, 0.6], [0.6, 0.66],
  [0.9, 0.76], [1.4, 0.8], [1.9, 0.74], [2.2, 0.5], [HL, 0.4],
]);

const ARCH_R = 0.425;
const AXLES = [CAR.frontAxleZ, CAR.rearAxleZ];
function archAt(z: number) {
  for (const a of AXLES) {
    const dz = z - a;
    if (Math.abs(dz) < ARCH_R) return CAR.wheelRadius + Math.sqrt(ARCH_R * ARCH_R - dz * dz);
  }
  return 0;
}

const SUB = 3; // spline subdivisions per control segment
const CTRL = 8; // control points per half section
const HALF_PTS = (CTRL - 1) * SUB + 1; // 22
const RING = HALF_PTS * 2 - 1; // 43 (bottom centre duplicated at both ends)
/** v coordinate of half-section control point k (left side, 0..0.5). */
const vOf = (k: number) => (k * SUB) / (RING - 1);

function section(z: number): [number, number][] {
  const W = halfW(z);
  const Wt = Math.min(topW(z), W * 0.92);
  const yt = yTop(z);
  const ys = Math.min(yBelt(z), yt - 0.015);
  const yb = yBottom(z);
  const arch = archAt(z);
  const side = Math.max(yb, arch);
  const P: [number, number][] = [
    [0, yb],
    [arch ? W * 0.62 : W * 0.9, side],
    [W, side + Math.min(0.16, (ys - side) * 0.35)],
    [W * 0.995, ys - Math.min(0.1, (ys - side) * 0.3)],
    [W * 0.955, ys],
    [THREE.MathUtils.lerp(W * 0.955, Wt, 0.55), ys + (yt - ys) * 0.62],
    [Wt, yt - Math.min(0.03, (yt - ys) * 0.25)],
    [0, yt],
  ];
  // Catmull-Rom through the control points with mirrored phantoms at the ends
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
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([Math.max(0, f(p0[0], p1[0], p2[0], p3[0])), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(P[7]);
  return out;
}

function stations() {
  const zs: number[] = [];
  for (let z = -HL; z <= HL + 1e-6; z += 0.045) zs.push(Math.min(HL, z));
  for (const a of AXLES) {
    for (const e of [-0.004, 0.004]) {
      zs.push(a - ARCH_R + e, a + ARCH_R + e);
    }
    for (let k = -8; k <= 8; k++) zs.push(a + (k / 8.4) * ARCH_R);
  }
  zs.push(HL - 0.012, -HL + 0.012);
  zs.sort((a, b) => a - b);
  return zs.filter((z, i) => i === 0 || z - zs[i - 1] > 0.0025);
}

function buildShell() {
  const zs = stations();
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const z of zs) {
    const half = section(z);
    const u = (z + HL) / CAR.length;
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
  // end caps (fan to the section centroid)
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
  // make sure the shell faces outwards (roof normal must point up)
  const roofVertex = Math.floor(zs.length / 2) * RING + (HALF_PTS - 1);
  if ((geo.attributes.normal as THREE.BufferAttribute).getY(roofVertex) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  return geo;
}

// ---------------------------------------------------------------------------
// livery + finish maps
// ---------------------------------------------------------------------------

const TEX = 1024;
const U = (z: number) => ((z + HL) / CAR.length) * TEX;
const V = (v: number) => (1 - v) * TEX;

function drawLayout(ctx: CanvasRenderingContext2D, fill: Record<string, string>) {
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

  ctx.fillStyle = fill.paint;
  ctx.fillRect(0, 0, TEX, TEX);

  // underbody and sills
  mirror((f) => {
    poly([[-HL, f(0)], [HL, f(0)], [HL, f(vB)], [-HL, f(vB)]], fill.under);
    poly([[-1.6, f(vB)], [1.75, f(vB)], [1.75, f(vSill)], [-1.6, f(vSill)]], fill.trim);
  });

  // side glass with A, B and C pillars
  const aPill = (v: number) => THREE.MathUtils.lerp(0.8, 0.3, (v - vS) / (vR - vS));
  const cPill = (v: number) => THREE.MathUtils.lerp(-0.98, -0.46, (v - vS) / (vR - vS));
  mirror((f) => {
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
    poly(pts, fill.glass);
    // black B-pillar
    poly([[-0.15, f(vS)], [-0.09, f(vS)], [-0.13, f(vR)], [-0.19, f(vR)]], fill.trim);
    // window frame seal
    ctx.strokeStyle = fill.trim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    pts.forEach(([z, v], i) => (i ? ctx.lineTo(U(z), V(v)) : ctx.moveTo(U(z), V(v))));
    ctx.closePath();
    ctx.stroke();
  });

  // windscreen: wraps from the A-pillars over the top of the cowl
  {
    const pts: [number, number][] = [];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const v = vS + ((vR - vS) * i) / steps;
      pts.push([aPill(v) + 0.035, v]);
    }
    pts.push([0.33, 0.5]);
    for (let i = steps; i >= 0; i--) {
      const v = vS + ((vR - vS) * i) / steps;
      pts.push([aPill(v) + 0.035, 1 - v]);
    }
    pts.push([0.86, 1 - vS - 0.01], [0.865, 0.5], [0.86, vS + 0.01]);
    poly(pts, fill.glass);
  }

  // rear window on the fastback
  poly(
    [[-1.22, vR - 0.02], [-0.56, vR + 0.004], [-0.53, 0.5], [-0.56, 1 - vR - 0.004], [-1.22, 1 - vR + 0.02], [-1.26, 0.5]],
    fill.glass,
  );

  // shut lines
  ctx.strokeStyle = fill.line;
  ctx.lineWidth = 2;
  const line = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([z, v], i) => (i ? ctx.lineTo(U(z), V(v)) : ctx.moveTo(U(z), V(v))));
    ctx.stroke();
  };
  for (const f of [(v: number) => v, (v: number) => 1 - v]) {
    line([[0.8, f(vS)], [0.83, f(vOf(3))], [0.8, f(vSill)]]); // front door edge
    line([[-0.98, f(vS)], [-1.02, f(vOf(3))], [-0.92, f(vSill)]]); // rear door edge
    line([[0.79, f(vSill + 0.004)], [-0.93, f(vSill + 0.004)]]); // door bottom
    line([[-0.25, f(vOf(3) + 0.01)], [-0.12, f(vOf(3) + 0.01)]]); // door handle
    line([[0.98, f(vOf(4) - 0.002)], [2.0, f(vOf(4) - 0.002)]]); // bonnet side
    line([[-1.3, f(vOf(4) - 0.002)], [-2.05, f(vOf(4) - 0.002)]]); // boot side
    // fender vent behind the front wheel
    poly([[0.86, f(vOf(3) - 0.004)], [1.0, f(vOf(3) + 0.004)], [1.0, f(vOf(3) + 0.018)], [0.88, f(vOf(3) + 0.01)]], fill.trim);
  }
  line([[0.98, vOf(4)], [0.98, 1 - vOf(4)]]); // bonnet rear edge
  line([[-2.05, vOf(4)], [-2.05, 1 - vOf(4)]]); // boot lid rear
  line([[-1.3, vOf(4)], [-1.3, 1 - vOf(4)]]); // boot lid front
  // fuel flap
  ctx.beginPath();
  ctx.arc(U(-1.55), V(1 - vOf(3) - 0.012), 9, 0, Math.PI * 2);
  ctx.stroke();
}

let shellCache: { geo: THREE.BufferGeometry; livery: THREE.CanvasTexture; finish: THREE.CanvasTexture } | null = null;
function shell() {
  if (shellCache) return shellCache;
  const make = (fill: Record<string, string>, srgb: boolean) => {
    const c = document.createElement('canvas');
    c.width = c.height = TEX;
    drawLayout(c.getContext('2d')!, fill);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // colour: paint white (tinted by the material), black glass, trim, panel gaps
  const livery = make({ paint: '#ffffff', under: '#121212', trim: '#161718', glass: '#0b0e12', line: 'rgba(0,0,0,0.75)' }, true);
  // finish: G = roughness, B = metalness
  const finish = make(
    { paint: 'rgb(0,72,255)', under: 'rgb(0,235,0)', trim: 'rgb(0,150,40)', glass: 'rgb(0,8,0)', line: 'rgb(0,160,0)' },
    false,
  );
  shellCache = { geo: buildShell(), livery, finish };
  return shellCache;
}

// ---------------------------------------------------------------------------
// shared part geometries
// ---------------------------------------------------------------------------

interface Parts {
  tyreF: THREE.BufferGeometry;
  tyreR: THREE.BufferGeometry;
  barrel: THREE.BufferGeometry;
  spokes: THREE.BufferGeometry;
  lip: THREE.BufferGeometry;
  hub: THREE.BufferGeometry;
  disc: THREE.BufferGeometry;
  caliper: THREE.BufferGeometry;
  headHousing: THREE.BufferGeometry;
  drl: THREE.BufferGeometry;
  projector: THREE.BufferGeometry;
  tailBar: THREE.BufferGeometry;
  grille: THREE.BufferGeometry;
  splitter: THREE.BufferGeometry;
  diffuser: THREE.BufferGeometry;
  fin: THREE.BufferGeometry;
  tip: THREE.BufferGeometry;
  mirror: THREE.BufferGeometry;
  stalk: THREE.BufferGeometry;
  ducktail: THREE.BufferGeometry;
  plate: THREE.BufferGeometry;
  flame: THREE.BufferGeometry;
}

function tyre(width: number) {
  const r = CAR.wheelRadius;
  const rim = 0.243;
  const w = width / 2;
  const pts = [
    [rim, -w + 0.012],
    [rim + 0.03, -w],
    [r - 0.03, -w + 0.004],
    [r - 0.008, -w + 0.022],
    [r, -w + 0.05],
    [r, w - 0.05],
    [r - 0.008, w - 0.022],
    [r - 0.03, w - 0.004],
    [rim + 0.03, w],
    [rim, w - 0.012],
  ].map(([a, b]) => new THREE.Vector2(a, b));
  const g = new THREE.LatheGeometry(pts, 40);
  g.rotateZ(-Math.PI / 2); // axis along X
  return g;
}

let P: Parts | null = null;
function parts(): Parts {
  if (P) return P;
  const spokeParts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) {
    for (const off of [-0.11, 0.11]) {
      const a = (k / 5) * Math.PI * 2 + off;
      const s = new THREE.BoxGeometry(0.028, 0.19, 0.034);
      s.translate(0, 0.135, 0);
      // slight concave dish: spokes lean outwards towards the rim
      s.rotateZ(0.08);
      s.rotateX(a);
      spokeParts.push(s);
    }
  }
  const spokes = mergeSimple(spokeParts);
  spokes.translate(0.02, 0, 0);

  const barrel = new THREE.CylinderGeometry(0.236, 0.236, 0.22, 32, 1, true);
  barrel.rotateZ(Math.PI / 2);
  barrel.translate(-0.06, 0, 0);
  const lip = new THREE.TorusGeometry(0.238, 0.011, 8, 40);
  lip.rotateY(Math.PI / 2);
  lip.translate(0.045, 0, 0);
  const hub = new THREE.CylinderGeometry(0.06, 0.07, 0.05, 20);
  hub.rotateZ(Math.PI / 2);
  hub.translate(0.035, 0, 0);
  const disc = new THREE.CylinderGeometry(0.19, 0.19, 0.03, 36);
  disc.rotateZ(Math.PI / 2);
  disc.translate(-0.06, 0, 0);
  const caliper = new RoundedBoxGeometry(0.075, 0.2, 0.09, 2, 0.02);
  caliper.translate(-0.03, 0, 0);
  caliper.rotateX(-0.75);
  caliper.translate(0, 0.0, 0);

  const tail = new THREE.CatmullRomCurve3(
    [-0.82, -0.6, -0.3, 0, 0.3, 0.6, 0.82].map((x) => new THREE.Vector3(x, 0, 0)),
  );
  // project the bar onto the rear of the body
  tail.points.forEach((p) => {
    let z = -HL;
    while (z < -1.6 && halfW(z) * 0.96 < Math.abs(p.x)) z += 0.004;
    p.z = z - 0.004;
  });
  const tailBar = new THREE.TubeGeometry(tail, 40, 0.03, 8, false);
  tailBar.scale(1, 0.75, 1);

  const fins: THREE.BufferGeometry[] = [];
  const fin = new THREE.BoxGeometry(0.02, 0.12, 0.4);
  for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) {
    const f = fin.clone();
    f.translate(x, 0, 0);
    fins.push(f);
  }

  const mirror = new THREE.SphereGeometry(0.1, 16, 10);
  mirror.scale(0.9, 0.62, 1.25);
  const stalk = new THREE.BoxGeometry(0.12, 0.03, 0.06);

  const flame = new THREE.ConeGeometry(0.05, 0.42, 10, 1, true);
  flame.rotateX(-Math.PI / 2);
  flame.translate(0, 0, -0.21);

  P = {
    tyreF: tyre(CAR.tyreWidthFront),
    tyreR: tyre(CAR.tyreWidthRear),
    barrel,
    spokes,
    lip,
    hub,
    disc,
    caliper,
    headHousing: new RoundedBoxGeometry(0.42, 0.1, 0.2, 3, 0.04),
    drl: new THREE.BoxGeometry(0.34, 0.016, 0.02),
    projector: new THREE.SphereGeometry(0.032, 12, 8),
    tailBar,
    grille: new RoundedBoxGeometry(1.08, 0.2, 0.12, 3, 0.05),
    splitter: new RoundedBoxGeometry(1.74, 0.035, 0.26, 2, 0.015),
    diffuser: new THREE.BoxGeometry(1.2, 0.04, 0.42),
    fin: mergeSimple(fins),
    tip: new THREE.CylinderGeometry(0.045, 0.045, 0.12, 16, 1, true).rotateX(Math.PI / 2),
    mirror,
    stalk,
    ducktail: new RoundedBoxGeometry(1.36, 0.035, 0.16, 2, 0.015),
    plate: new THREE.PlaneGeometry(0.52, 0.12),
    flame,
  };
  return P;
}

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

function plateTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 118;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f4f4ef';
  ctx.fillRect(0, 0, 512, 118);
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 108);
  ctx.fillStyle = '#16181c';
  ctx.font = '700 78px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('APX 07', 256, 62);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function grilleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#2b2d30';
  ctx.lineWidth = 2;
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
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let shared: {
  tyre: THREE.MeshStandardMaterial;
  rim: THREE.MeshStandardMaterial;
  rimDark: THREE.MeshStandardMaterial;
  disc: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  lens: THREE.MeshPhysicalMaterial;
  grille: THREE.MeshStandardMaterial;
  plate: THREE.MeshStandardMaterial;
  shadow: THREE.MeshBasicMaterial;
  flame: THREE.MeshBasicMaterial;
} | null = null;
function sharedMats() {
  if (shared) return shared;
  shared = {
    tyre: new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.88, metalness: 0, side: THREE.DoubleSide }),
    rim: new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.28, metalness: 1 }),
    rimDark: new THREE.MeshStandardMaterial({ color: 0x3b3e43, roughness: 0.45, metalness: 0.9, side: THREE.DoubleSide }),
    disc: new THREE.MeshStandardMaterial({ color: 0x6c6f73, roughness: 0.42, metalness: 0.9 }),
    black: new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.55, metalness: 0.1 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dadd, roughness: 0.12, metalness: 1, side: THREE.DoubleSide }),
    lens: new THREE.MeshPhysicalMaterial({
      color: 0x0d0f12,
      roughness: 0.05,
      metalness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
    }),
    grille: new THREE.MeshStandardMaterial({ map: grilleTexture(), roughness: 0.6, metalness: 0.2 }),
    plate: new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.45, metalness: 0.1 }),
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
  };
  shared.shadow.alphaMap = shared.shadow.map;
  shared.shadow.map = null;
  return shared;
}

/** The car's lower front edge position (z) at a given lateral offset. */
function noseZ(x: number) {
  let z = HL;
  while (z > 1.5 && halfW(z) * 0.95 < Math.abs(x)) z -= 0.004;
  return z;
}

export interface CarOptions {
  headlight?: boolean;
  castShadow?: boolean;
}

export class CarModel {
  readonly group = new THREE.Group();
  /** Sprung mass: everything that pitches and rolls with the suspension. */
  readonly body = new THREE.Group();
  readonly wheels: { pivot: THREE.Group; spin: THREE.Group }[] = [];
  readonly paintMat: THREE.MeshPhysicalMaterial;
  readonly accentMat: THREE.MeshStandardMaterial;
  readonly glassMat: THREE.MeshPhysicalMaterial;
  readonly tailMat: THREE.MeshStandardMaterial;
  readonly headMat: THREE.MeshStandardMaterial;
  readonly rimMat: THREE.MeshStandardMaterial;
  readonly flames: THREE.Mesh[] = [];
  readonly headlight?: THREE.SpotLight;
  private bodyPivot = new THREE.Group();
  private brakeLevel = 0;
  readonly discMat: THREE.MeshStandardMaterial;
  private shellMesh!: THREE.Mesh;
  private shellBase: Float32Array | null = null;
  private tagged: { obj: THREE.Object3D; tag: PartTag; base: THREE.Vector3; baseRot: THREE.Euler; mat?: THREE.Material }[] = [];
  private broken = new Set<THREE.Object3D>();
  private wheelBend = [0, 0, 0, 0];

  constructor(color: string, accent: string, opts: CarOptions = {}) {
    const sh = shell();
    const p = parts();
    const m = sharedMats();
    const cast = opts.castShadow !== false;

    this.paintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color),
      map: sh.livery,
      roughnessMap: sh.finish,
      metalnessMap: sh.finish,
      roughness: 1,
      metalness: paintMetalness(color),
      clearcoat: 1,
      clearcoatRoughness: 0.035,
      envMapIntensity: 1.1,
    });
    this.accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(accent), roughness: 0.35, metalness: 0.2 });
    this.glassMat = m.lens;
    this.rimMat = m.rim;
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

    this.shellMesh = add(sh.geo, this.paintMat);
    const tag = (obj: THREE.Object3D, t: PartTag) => {
      this.tagged.push({ obj, tag: t, base: obj.position.clone(), baseRot: obj.rotation.clone(), mat: (obj as THREE.Mesh).material as THREE.Material });
      return obj;
    };

    // front end -------------------------------------------------------------
    for (const side of [1, -1]) {
      const x = side * 0.6;
      const z = noseZ(x + side * 0.2) - 0.02;
      const y = Math.min(yBelt(z) - 0.02, 0.69);
      const yaw = side * 0.42;
      const housing = add(p.headHousing, m.lens, false);
      housing.position.set(x, y, z);
      housing.rotation.set(-0.12, yaw, 0);
      tag(housing, 'lens');
      const drl = add(p.drl, this.headMat, false);
      drl.position.set(x, y - 0.03, z + 0.08);
      drl.rotation.copy(housing.rotation);
      tag(drl, 'lamp');
      for (const dx of [-0.07, 0.07]) {
        const proj = add(p.projector, m.chrome, false);
        proj.position.set(x + dx * Math.cos(yaw), y + 0.012, z + 0.06 - dx * Math.sin(yaw) * side * 0);
        tag(proj, 'trim');
      }
    }
    const grille = add(p.grille, m.grille, false);
    grille.position.set(0, 0.36, noseZ(0.54) - 0.03);
    tag(grille, 'trim');
    const split = add(p.splitter, m.black);
    split.position.set(0, 0.135, noseZ(0.87) - 0.02);
    tag(split, 'splitter');
    const plateF = add(p.plate, m.plate, false);
    plateF.position.set(0, 0.47, noseZ(0.3) + 0.012);
    plateF.rotation.x = -0.22;
    tag(plateF, 'plate');

    // rear end --------------------------------------------------------------
    const tail = add(p.tailBar, this.tailMat, false);
    tail.position.set(0, 0.86, 0);
    tag(tail, 'tail');
    const diff = add(p.diffuser, m.black);
    diff.position.set(0, 0.17, -2.0);
    tag(diff, 'diffuser');
    const fins = add(p.fin, m.black);
    fins.position.set(0, 0.22, -2.0);
    tag(fins, 'diffuser');
    const plateR = add(p.plate, m.plate, false);
    plateR.position.set(0, 0.56, -HL - 0.006);
    plateR.rotation.y = Math.PI;
    plateR.rotation.x = -0.1;
    tag(plateR, 'plate');
    const duck = add(p.ducktail, this.paintMat);
    duck.position.set(0, yTop(-2.12) + 0.012, -2.12);
    duck.rotation.x = 0.16;
    tag(duck, 'trim');
    for (const x of [-0.54, -0.42, 0.42, 0.54]) {
      const tip = add(p.tip, m.chrome, false);
      tip.position.set(x, 0.27, -2.17);
      tag(tip, 'trim');
    }
    for (const x of [-0.48, 0.48]) {
      const flame = new THREE.Mesh(p.flame, m.flame.clone());
      flame.position.set(x, 0.27, -2.22);
      flame.visible = false;
      this.body.add(flame);
      this.flames.push(flame);
    }

    // mirrors ----------------------------------------------------------------
    for (const side of [1, -1]) {
      const mir = add(p.mirror, this.paintMat);
      mir.position.set(side * 1.0, 0.98, 0.66);
      tag(mir, 'mirror');
      const st = add(p.stalk, m.black, false);
      st.position.set(side * 0.93, 0.95, 0.66);
      tag(st, 'mirror');
      const glass = add(new THREE.CircleGeometry(0.075, 16), m.chrome, false);
      glass.scale.set(0.9, 0.6, 1);
      glass.position.set(side * 1.0, 0.98, 0.535);
      glass.rotation.y = Math.PI;
      tag(glass, 'mirror');
    }

    // wheels -------------------------------------------------------------------
    WHEEL_OFFSETS.forEach(([x, y, z], i) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);
      if (x < 0) pivot.scale.x = -1;
      const spin = new THREE.Group();
      pivot.add(spin);
      add(i < 2 ? p.tyreF : p.tyreR, m.tyre, cast, spin);
      add(p.barrel, m.rimDark, false, spin);
      add(p.spokes, this.rimMat, false, spin);
      add(p.lip, this.rimMat, false, spin);
      add(p.hub, m.rimDark, false, spin);
      add(p.disc, this.discMat, false, spin);
      const cal = add(p.caliper, this.accentMat, false, pivot);
      cal.position.set(-0.04, 0.11, i < 2 ? -0.11 : 0.11);
      cal.rotation.x = i < 2 ? 0.75 : -0.75;
      this.group.add(pivot);
      this.wheels.push({ pivot, spin });
    });

    // soft contact shadow so the car sits on the road even without shadow maps
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 5.0), m.shadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.035;
    shadow.renderOrder = 1;
    this.group.add(shadow);
  }

  setPaint(color: string, accent: string) {
    this.paintMat.color.set(color);
    this.paintMat.metalness = paintMetalness(color);
    this.accentMat.color.set(accent);
  }

  /** Visual suspension: pitch (+ = nose down) and roll (+ = left side up). */
  setBodyTilt(pitch: number, roll: number) {
    this.bodyPivot.rotation.set(pitch, 0, roll);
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
    // the hit lands on the surface: move the point to the outside edge along -push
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
          mesh.material = t.tag === 'lamp' ? brokenLamp() : t.tag === 'tail' ? brokenTail() : brokenLens();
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
    // hanging splitter and diffuser once an end is badly hit
    if (zone === 0 && zoneLevel > 0.5) {
      for (const t of this.tagged) if (t.tag === 'splitter') {
        t.obj.rotation.x = t.baseRot.x + 0.08 + zoneLevel * 0.22;
        t.obj.position.y = t.base.y - 0.03 - zoneLevel * 0.05;
      }
    }
    if (zone === 1 && zoneLevel > 0.5) {
      for (const t of this.tagged) if (t.tag === 'diffuser') {
        t.obj.rotation.x = t.baseRot.x - 0.06 - zoneLevel * 0.18;
        t.obj.position.y = t.base.y - 0.02 - zoneLevel * 0.05;
      }
    }
    // bent suspension: the wheel on the hit side leans in
    if (zone >= 2 && zoneLevel > 0.35) {
      const left = zone === 2;
      const front = p.z > 0;
      const i = (front ? 0 : 2) + (left ? 0 : 1);
      this.wheelBend[i] = Math.min(0.14, (zoneLevel - 0.35) * 0.22);
    }
    if (zone === 0 && zoneLevel > 0.6) {
      this.wheelBend[0] = Math.max(this.wheelBend[0], (zoneLevel - 0.6) * 0.12);
      this.wheelBend[1] = Math.max(this.wheelBend[1], (zoneLevel - 0.6) * 0.1);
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
        // crumple: a little noise keyed to the rest position, so seams stay closed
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
      // never pull a vertex further than MAX from where it was built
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
      this.shellMesh.geometry = this.shellMesh.geometry.clone();
      this.shellBase = Float32Array.from((this.shellMesh.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array);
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
      if (t.mat) (t.obj as THREE.Mesh).material = t.mat;
    }
    this.broken.clear();
    this.wheelBend.fill(0);
  }

  /**
   * Steer the front wheels and roll all four. `spinRates` (rad/s per wheel)
   * lets locked or spinning wheels show up; otherwise they roll with speed.
   */
  setWheelState(steer: number, speed: number, dt: number, spinRates?: ArrayLike<number>) {
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i];
      w.pivot.rotation.y = i < 2 ? steer : 0;
      w.pivot.rotation.z = this.wheelBend[i];
      const omega = spinRates ? spinRates[i] : speed / CAR.wheelRadius;
      w.spin.rotation.x = (w.spin.rotation.x + omega * dt) % (Math.PI * 2);
    }
  }

  dispose() {
    this.paintMat.dispose();
    this.accentMat.dispose();
    this.tailMat.dispose();
    this.headMat.dispose();
    this.discMat.dispose();
    if (this.shellBase) this.shellMesh.geometry.dispose();
    for (const f of this.flames) (f.material as THREE.Material).dispose();
  }
}

export type PartTag = 'lens' | 'lamp' | 'tail' | 'trim' | 'mirror' | 'plate' | 'splitter' | 'diffuser';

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
