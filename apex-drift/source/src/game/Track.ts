import * as THREE from 'three';
import {
  asphaltMaps,
  boardTexture,
  concreteMaps,
  gravelMaps,
  grassMaps,
  kerbTexture,
  antiTile,
  skidTexture,
  worldBoxMap,
  type SurfaceMaps,
} from '../lib/textures';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, mulberry32 } from '../lib/noise';
import { applyPhotoSet, type PhotoSurfaces } from './PhotoSurfaces';
import type { Surface } from './Vehicle';

export interface TrackFrame {
  p: THREE.Vector3;
  t: THREE.Vector3;
  n: THREE.Vector3;
  s: number;
}

export interface NearInfo {
  s: number;
  lateral: number;
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
  index: number;
}

const SAMPLES = 1600;
const SEGMENTS = 1100;
const KERB_W = 1.25;

// Circuit layout (metres). A flowing circuit of wide, sweeping corners: a long
// main straight, a broad U-turn, gentle esses and a long final curve. The
// tightest corner has a radius of about 75 m, so every bend can be taken
// smoothly on a phone.
const LAYOUT: [number, number][] = [
  [0, 0], [200, 0], [290, 6], [352, 40], [382, 105], [375, 175], [335, 235], [270, 270],
  [185, 286], [90, 274], [10, 262], [-75, 268], [-160, 280], [-235, 258], [-288, 200],
  [-305, 125], [-280, 52], [-210, 10], [-115, 0],
].map(([x, z]) => [x - 40, z - 143] as [number, number]);

/** Fictional trackside sponsors (original names). */
const SPONSORS: [string, string, string, string][] = [
  ['HALDEN TYRES', '#101418', '#f4c400', 'GRIP THAT LASTS'],
  ['KESTREL', '#f2f2ef', '#c8102e', 'MOTOR OILS'],
  ['NORVIA', '#0b3d91', '#ffffff', 'ELECTRIC MOBILITY'],
  ['APEX CIRCUIT', '#1d1d1f', '#ffffff', ''],
  ['MERIDIAN BANK', '#00594f', '#ffffff', ''],
  ['TORQUEWORKS', '#e85d04', '#111111', 'PERFORMANCE PARTS'],
  ['SOLANO', '#ffffff', '#1d3557', 'TIMEPIECES'],
  ['VANTA FUEL', '#111111', '#e9ecef', ''],
];

export class Track {
  readonly group = new THREE.Group();
  readonly curve: THREE.CatmullRomCurve3;
  readonly length: number;
  readonly halfWidth = 9;
  readonly samples: TrackFrame[] = [];
  readonly checkpoints = [0.25, 0.5, 0.75];
  readonly minimap: { x: number; y: number }[] = [];
  readonly spawnPoints: { pos: THREE.Vector3; yaw: number }[] = [];
  /** Signed curvature per sample (+ = left-hand turn). */
  readonly curvature = new Float32Array(SAMPLES);
  /** Target speed (m/s) per sample for a fast, safe lap. */
  readonly speedProfile = new Float32Array(SAMPLES);
  /** Barrier distance from the centre line, per sample, left (+n) and right. */
  readonly barrierL = new Float32Array(SAMPLES);
  readonly barrierR = new Float32Array(SAMPLES);
  readonly kerbL = new Uint8Array(SAMPLES);
  readonly kerbR = new Uint8Array(SAMPLES);
  readonly gravelL = new Uint8Array(SAMPLES);
  readonly gravelR = new Uint8Array(SAMPLES);
  /** Lateral position of the rubbered-in racing line per sample. */
  readonly racingLine = new Float32Array(SAMPLES);
  /** Number of braking zones that got tyre marks (for tests). */
  skidZones = 0;
  private roadMat?: THREE.MeshStandardMaterial;
  private vergeMat?: THREE.MeshStandardMaterial;
  private gravelMat?: THREE.MeshStandardMaterial;
  private concreteMats: THREE.MeshStandardMaterial[] = [];
  private startLamps: THREE.MeshStandardMaterial[] = [];
  private ds: number;

  constructor(scene: THREE.Scene) {
    const pts = LAYOUT.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    this.length = this.curve.getLength();
    this.ds = this.length / SAMPLES;

    for (let i = 0; i < SAMPLES; i++) {
      const s = i / SAMPLES;
      const p = this.curve.getPointAt(s);
      const t = this.curve.getTangentAt(s).setY(0).normalize();
      const n = new THREE.Vector3(t.z, 0, -t.x).normalize();
      this.samples.push({ p, t, n, s });
    }

    this.analyse();

    for (let i = 0; i < 260; i++) {
      const p = this.curve.getPointAt(i / 260);
      this.minimap.push({ x: p.x, y: p.z });
    }
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const m of this.minimap) {
      minX = Math.min(minX, m.x);
      maxX = Math.max(maxX, m.x);
      minY = Math.min(minY, m.y);
      maxY = Math.max(maxY, m.y);
    }
    const scale = 100 / Math.max(maxX - minX, maxY - minY);
    const ox = (maxX + minX) / 2;
    const oy = (maxY + minY) / 2;
    for (const m of this.minimap) {
      m.x = (m.x - ox) * scale + 50;
      m.y = (m.y - oy) * scale + 50;
    }

    this.spawnPoints = this.buildSpawnPoints();

    const asphalt = asphaltMaps(512);
    const grass = grassMaps(512);
    const gravel = gravelMaps(512);
    const concrete = concreteMaps(256);
    this.buildRoad(asphalt);
    this.buildSkidMarks();
    this.buildVerges(grass);
    this.buildKerbs();
    this.buildGravel(gravel);
    this.buildBarriers();
    this.buildTyreWalls();
    this.buildStartLine();
    this.buildGantry();
    this.buildGrandstand(concrete);
    this.buildPitBuilding(concrete);
    this.buildBoards();
    this.buildMarshalPosts();
    scene.add(this.group);
  }

  // -------------------------------------------------------------------------
  // analysis: curvature, kerbs, run-off, barriers, speed profile
  // -------------------------------------------------------------------------

  private wrap(i: number) {
    return ((i % SAMPLES) + SAMPLES) % SAMPLES;
  }

  private smooth(src: Float32Array, radius: number) {
    const out = new Float32Array(SAMPLES);
    for (let i = 0; i < SAMPLES; i++) {
      let s = 0;
      for (let k = -radius; k <= radius; k++) s += src[this.wrap(i + k)];
      out[i] = s / (radius * 2 + 1);
    }
    return out;
  }

  private analyse() {
    const raw = new Float32Array(SAMPLES);
    for (let i = 0; i < SAMPLES; i++) {
      const a = this.samples[this.wrap(i - 2)].t;
      const b = this.samples[this.wrap(i + 2)].t;
      const n = this.samples[i].n;
      raw[i] = ((b.x - a.x) * n.x + (b.z - a.z) * n.z) / (4 * this.ds);
    }
    this.curvature.set(this.smooth(raw, 3));
    const k = this.curvature;

    // kerbs on both sides of real corners, gravel on the outside of slow ones
    const dilate = (flag: Uint8Array, i: number, back: number, fwd: number) => {
      for (let j = -back; j <= fwd; j++) flag[this.wrap(i + j)] = 1;
    };
    for (let i = 0; i < SAMPLES; i++) {
      const ak = Math.abs(k[i]);
      if (ak > 1 / 170) {
        dilate(this.kerbL, i, 10, 12);
        dilate(this.kerbR, i, 10, 12);
      }
      if (ak > 1 / 95) {
        if (k[i] > 0) dilate(this.gravelR, i, 12, 34);
        else dilate(this.gravelL, i, 12, 34);
      }
    }

    // barrier distance: wider where there is a gravel trap
    const bl = new Float32Array(SAMPLES);
    const br = new Float32Array(SAMPLES);
    for (let i = 0; i < SAMPLES; i++) {
      bl[i] = this.gravelL[i] ? 22 : 12.5;
      br[i] = this.gravelR[i] ? 22 : 12.5;
    }
    const sl = this.smooth(this.smooth(bl, 18), 18);
    const sr = this.smooth(this.smooth(br, 18), 18);
    for (let i = 0; i < SAMPLES; i++) {
      // keep the inside barrier outside the curve's centre
      const r = 1 / Math.max(1e-4, Math.abs(k[i]));
      this.barrierL[i] = k[i] > 0 ? Math.min(sl[i], r - 5) : sl[i];
      this.barrierR[i] = k[i] < 0 ? Math.min(sr[i], r - 5) : sr[i];
    }

    // speed profile: tyre limit in each corner, then braking zones backwards
    const mu = 1.06;
    const v = this.speedProfile;
    for (let i = 0; i < SAMPLES; i++) {
      v[i] = Math.min(76, Math.sqrt((mu * 9.81) / Math.max(1e-4, Math.abs(k[i]))));
    }
    const decel = 8.6;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = SAMPLES - 1; i >= 0; i--) {
        const next = v[this.wrap(i + 1)];
        v[i] = Math.min(v[i], Math.sqrt(next * next + 2 * decel * this.ds));
      }
    }

    // racing line: drift towards the inside of each corner
    const rl = new Float32Array(SAMPLES);
    for (let i = 0; i < SAMPLES; i++) rl[i] = Math.max(-1, Math.min(1, k[i] * 140)) * this.halfWidth * 0.55;
    this.racingLine.set(this.smooth(this.smooth(rl, 30), 30));
  }

  private buildSpawnPoints() {
    const out: { pos: THREE.Vector3; yaw: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const back = 9 + row * 9 + col * 4.5;
      const f = this.frame(1 - back / this.length);
      const lat = col === 0 ? 3.1 : -3.1;
      out.push({
        pos: f.p.clone().addScaledVector(f.n, lat).setY(0.72),
        yaw: Math.atan2(f.t.x, f.t.z),
      });
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // queries
  // -------------------------------------------------------------------------

  frame(s: number): TrackFrame {
    const wrapped = ((s % 1) + 1) % 1;
    const f = wrapped * SAMPLES;
    const i = Math.floor(f) % SAMPLES;
    const t = f - Math.floor(f);
    const a = this.samples[i];
    const b = this.samples[(i + 1) % SAMPLES];
    return {
      p: a.p.clone().lerp(b.p, t),
      t: a.t.clone().lerp(b.t, t).normalize(),
      n: a.n.clone().lerp(b.n, t).normalize(),
      s: wrapped,
    };
  }

  /** Sample index nearest to (x, z); searches around `hint` when given. */
  nearestIndex(x: number, z: number, hint = -1): number {
    let best = -1;
    let bestD = Infinity;
    if (hint >= 0) {
      const R = 70;
      for (let k = -R; k <= R; k++) {
        const i = this.wrap(hint + k);
        const p = this.samples[i].p;
        const d = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      const off = Math.abs(((best - hint + SAMPLES + SAMPLES / 2) % SAMPLES) - SAMPLES / 2);
      if (off < R - 2 && bestD < 60 * 60) return best;
    }
    best = -1;
    bestD = Infinity;
    for (let i = 0; i < SAMPLES; i++) {
      const p = this.samples[i].p;
      const d = (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  nearest(pos: THREE.Vector3, hint = -1): NearInfo {
    const best = this.nearestIndex(pos.x, pos.z, hint);
    const f = this.samples[best];
    const dx = pos.x - f.p.x;
    const dz = pos.z - f.p.z;
    const lateral = dx * f.n.x + dz * f.n.z;
    return {
      s: f.s,
      lateral,
      point: f.p.clone(),
      tangent: f.t.clone(),
      normal: f.n.clone(),
      index: best,
    };
  }

  /** Barrier distance from the centre line on the given side at a sample. */
  barrierAt(index: number, lateral: number) {
    return lateral >= 0 ? this.barrierL[index] : this.barrierR[index];
  }

  surfaceAtIndex(index: number, lateral: number): Surface {
    const a = Math.abs(lateral);
    if (a <= this.halfWidth + 0.15) return 'asphalt';
    const left = lateral >= 0;
    if (a <= this.halfWidth + KERB_W && (left ? this.kerbL[index] : this.kerbR[index])) return 'kerb';
    if ((left ? this.gravelL[index] : this.gravelR[index]) && a > this.halfWidth + 1.3 && a < this.barrierAt(index, lateral) - 1)
      return 'gravel';
    return 'grass';
  }

  /** A fast surface lookup with its own search hint (one per vehicle). */
  makeSurfaceSampler() {
    let hint = -1;
    return (x: number, z: number): Surface => {
      hint = this.nearestIndex(x, z, hint);
      const f = this.samples[hint];
      const lateral = (x - f.p.x) * f.n.x + (z - f.p.z) * f.n.z;
      return this.surfaceAtIndex(hint, lateral);
    };
  }

  /** Distance from the track centre line to a world point (approximate). */
  distanceTo(x: number, z: number, hint = -1) {
    const i = this.nearestIndex(x, z, hint);
    const p = this.samples[i].p;
    return Math.hypot(x - p.x, z - p.z);
  }

  /** Light the start lights: 0 = all off, 1..5 = that many pairs lit. */
  setStartLights(n: number) {
    this.startLamps.forEach((m, i) => {
      const on = i < n;
      m.emissiveIntensity = on ? 9 : 0;
      m.color.setHex(on ? 0xff2a1a : 0x1a0706);
    });
  }

  // -------------------------------------------------------------------------
  // geometry helpers
  // -------------------------------------------------------------------------

  /**
   * Ribbon along the track between two lateral offsets (functions of sample
   * index so they can vary), with `cols` lateral subdivisions.
   */
  private ribbon(opts: {
    inner: (i: number) => number;
    outer: (i: number) => number;
    y: (i: number, u: number) => number;
    from?: number;
    to?: number;
    cols?: number;
    vScale: number;
    uScale?: number;
    color?: (i: number, u: number) => number;
    segments?: number;
  }) {
    const cols = opts.cols ?? 1;
    const segs = opts.segments ?? SEGMENTS;
    const from = opts.from ?? 0;
    const to = opts.to ?? SAMPLES;
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const span = to - from;
    const steps = Math.max(2, Math.round((span / SAMPLES) * segs));
    for (let k = 0; k <= steps; k++) {
      const fi = from + (span * k) / steps;
      const i0 = Math.floor(fi);
      const tt = fi - i0;
      const a = this.samples[this.wrap(i0)];
      const b = this.samples[this.wrap(i0 + 1)];
      const p = a.p.clone().lerp(b.p, tt);
      const n = a.n.clone().lerp(b.n, tt).normalize();
      const ii = this.wrap(Math.round(fi));
      const inner = opts.inner(ii);
      const outer = opts.outer(ii);
      const v = (fi * this.ds) / opts.vScale;
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const off = inner + (outer - inner) * u;
        pos.push(p.x + n.x * off, opts.y(ii, u), p.z + n.z * off);
        uv.push(u * (opts.uScale ?? 1), v);
        const shade = opts.color ? opts.color(ii, u) : 1;
        col.push(shade, shade, shade);
      }
      if (k < steps) {
        const r0 = k * (cols + 1);
        const r1 = (k + 1) * (cols + 1);
        for (let c = 0; c < cols; c++) {
          idx.push(r0 + c, r1 + c, r0 + c + 1, r0 + c + 1, r1 + c, r1 + c + 1);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // make sure faces point up
    const nrm = geo.attributes.normal as THREE.BufferAttribute;
    if (nrm.count && nrm.getY(0) < 0) {
      geo.setIndex(idx.map((_, j) => idx[j - (j % 3) + (2 - (j % 3))]));
      geo.computeVertexNormals();
    }
    return geo;
  }

  /** Runs of consecutive flagged samples as [start, end) index pairs. */
  private runs(flag: Uint8Array) {
    const out: [number, number][] = [];
    let start = -1;
    // rotate so we start on an unflagged sample
    let offset = 0;
    while (offset < SAMPLES && flag[offset]) offset++;
    if (offset === SAMPLES) return [[0, SAMPLES]] as [number, number][];
    for (let k = 0; k <= SAMPLES; k++) {
      const i = offset + k;
      const on = k < SAMPLES && flag[this.wrap(i)] === 1;
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        out.push([start, i]);
        start = -1;
      }
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // road surface
  // -------------------------------------------------------------------------

  /**
   * Swaps the photographed asphalt, grass, gravel and concrete in over the
   * code-made textures, at their real-world scale.
   */
  applyPhotoSurfaces(p: PhotoSurfaces) {
    const hw = this.halfWidth;
    // road: u runs across the full width, v is metres / 4 along the track
    const ASPHALT_TILE = 3.5;
    if (this.roadMat) applyPhotoSet(this.roadMat, p.asphalt, new THREE.Vector2(((hw + 0.35) * 2) / ASPHALT_TILE, 4 / ASPHALT_TILE), { normalScale: 0.9 });
    // verges: u runs across the verge, v is metres / 6
    let verge = 0;
    for (let i = 0; i < SAMPLES; i++) verge += (this.barrierL[i] + this.barrierR[i]) / 2 + 6 - hw - 0.2;
    verge /= SAMPLES;
    const GRASS_TILE = 2.2;
    if (this.vergeMat) {
      applyPhotoSet(this.vergeMat, p.grass, new THREE.Vector2(verge / GRASS_TILE, 6 / GRASS_TILE), { normalScale: 0.8 });
      // a touch greener: a mown, watered circuit verge
      this.vergeMat.color.setRGB(0.86, 1.0, 0.8);
    }
    const GRAVEL_TILE = 2.6;
    if (this.gravelMat) applyPhotoSet(this.gravelMat, p.gravel, new THREE.Vector2(8 / GRAVEL_TILE, 6 / GRAVEL_TILE), { normalScale: 1 });
    for (const m of this.concreteMats) {
      applyPhotoSet(m, p.concrete, new THREE.Vector2(1, 1), { normalScale: 0.6 });
      worldBoxMap(m, 2.5);
    }
  }

  private buildRoad(maps: SurfaceMaps) {
    const hw = this.halfWidth;
    const width = (hw + 0.35) * 2;
    for (const t of [maps.map, maps.roughnessMap, maps.normalMap]) t.repeat.set(width / 4, 1);
    const roadMat = new THREE.MeshStandardMaterial({
      map: maps.map,
      roughnessMap: maps.roughnessMap,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 1,
      metalness: 0,
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    antiTile(roadMat, 0.14);
    this.roadMat = roadMat;
    const rl = this.racingLine;
    const geo = this.ribbon({
      inner: () => -(hw + 0.35),
      outer: () => hw + 0.35,
      y: () => 0.02,
      cols: 16,
      vScale: 4,
      color: (i, u) => {
        const lat = -(hw + 0.35) + u * width;
        const s = i * this.ds;
        // rubbered-in racing line and older resurfaced patches
        const line = Math.exp(-Math.pow((lat - rl[i]) / 2.4, 2));
        const patch = fbm(s / 45, lat / 9, 3, 4);
        const edge = Math.abs(lat) > hw - 0.6 ? 0.06 : 0;
        return 0.98 - line * 0.2 + (patch - 0.5) * 0.22 + edge;
      },
    });
    const road = new THREE.Mesh(geo, roadMat);
    road.receiveShadow = true;
    this.group.add(road);

    // white edge lines
    const lineMat = new THREE.MeshStandardMaterial({
      color: 0xe8e8e2,
      roughness: 0.62,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (const side of [1, -1]) {
      const a = side * (hw - 0.32);
      const b = side * (hw - 0.08);
      const line = new THREE.Mesh(
        this.ribbon({ inner: () => Math.min(a, b), outer: () => Math.max(a, b), y: () => 0.024, vScale: 4 }),
        lineMat,
      );
      line.receiveShadow = true;
      this.group.add(line);
    }
  }

  /**
   * Black rubber streaks laid down where cars brake hard: a few overlapping
   * pairs of tyre marks on the racing line in each braking zone, darkest where
   * braking starts and fading out toward the corner.
   */
  private buildSkidMarks() {
    const tex = skidTexture();
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      opacity: 0.55,
      roughness: 0.75,
      metalness: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const rnd = mulberry32(31);
    const starts: number[] = [];
    for (let i = 0; i < SAMPLES; i++) {
      const v0 = this.speedProfile[i];
      const ahead = this.speedProfile[this.wrap(i + Math.round(60 / this.ds))];
      const prev = this.speedProfile[this.wrap(i - 1)];
      if (v0 - ahead > 7 && prev <= v0 + 0.01 && !starts.some((m) => Math.abs(m - i) < 150 && Math.abs(m - i) < SAMPLES - 150)) starts.push(i);
    }
    const rl = this.racingLine;
    const geos: THREE.BufferGeometry[] = [];
    for (const start of starts) {
      const sets = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < sets; k++) {
        const len = 18 + rnd() * 24;
        const from = start + Math.round((rnd() * 24 - 4) / this.ds);
        const to = from + Math.round(len / this.ds);
        const shift = (rnd() - 0.5) * 1.1;
        const w = 0.22 + rnd() * 0.08;
        for (const side of [-0.8, 0.8]) {
          const c = (i: number) => Math.max(-this.halfWidth + 0.6, Math.min(this.halfWidth - 0.6, rl[i] + shift + side));
          const geo = this.ribbon({
            inner: (i) => c(i) - w / 2,
            outer: (i) => c(i) + w / 2,
            y: () => 0.021,
            from,
            to,
            vScale: 1,
            segments: SEGMENTS * 2,
          });
          // stretch the streak texture once along the whole mark
          const uv = geo.attributes.uv as THREE.BufferAttribute;
          let lo = Infinity;
          let hi = -Infinity;
          for (let j = 0; j < uv.count; j++) {
            lo = Math.min(lo, uv.getY(j));
            hi = Math.max(hi, uv.getY(j));
          }
          for (let j = 0; j < uv.count; j++) uv.setY(j, (uv.getY(j) - lo) / (hi - lo || 1));
          geos.push(geo);
        }
      }
    }
    if (geos.length) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      for (const g of geos) g.dispose();
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      this.group.add(mesh);
    }
    this.skidZones = starts.length;
  }

  private buildVerges(grass: SurfaceMaps) {
    for (const t of [grass.map, grass.normalMap]) t.repeat.set(3, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: grass.map,
      normalMap: grass.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.96,
      metalness: 0,
      vertexColors: true,
    });
    antiTile(mat, 0.22);
    this.vergeMat = mat;
    for (const side of [1, -1]) {
      const geo = this.ribbon({
        inner: (i) => side * (this.halfWidth + 0.2),
        outer: (i) => side * ((side > 0 ? this.barrierL[i] : this.barrierR[i]) + 6),
        y: (_, u) => 0.004 + u * 0.01,
        cols: 4,
        vScale: 6,
        segments: 700,
        // mowing stripes every ~12 m
        color: (i) => (Math.floor((i * this.ds) / 12) % 2 === 0 ? 1.0 : 0.86),
      });
      const verge = new THREE.Mesh(geo, mat);
      verge.receiveShadow = true;
      this.group.add(verge);
    }
  }

  private buildKerbs() {
    const tex = kerbTexture();
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.58,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const hw = this.halfWidth;
    for (const side of [1, -1]) {
      const flag = side > 0 ? this.kerbL : this.kerbR;
      for (const [a, b] of this.runs(flag)) {
        const geo = this.ribbon({
          inner: () => side * (hw - 0.05),
          outer: () => side * (hw + KERB_W),
          // gently raised profile with a rounded outer lip
          y: (_, u) => 0.026 + Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5) * 0.05 - (u > 0.9 ? (u - 0.9) * 0.5 : 0),
          from: a,
          to: b,
          cols: 5,
          vScale: 3,
        });
        const kerb = new THREE.Mesh(geo, mat);
        kerb.receiveShadow = true;
        this.group.add(kerb);
      }
    }
  }

  private buildGravel(maps: SurfaceMaps) {
    for (const t of [maps.map, maps.normalMap]) t.repeat.set(3, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.95,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.gravelMat = mat;
    const hw = this.halfWidth;
    for (const side of [1, -1]) {
      const flag = side > 0 ? this.gravelL : this.gravelR;
      const bar = side > 0 ? this.barrierL : this.barrierR;
      for (const [a, b] of this.runs(flag)) {
        const len = b - a;
        const geo = this.ribbon({
          inner: () => side * (hw + 1.6),
          outer: (i) => {
            // taper the trap at both ends
            const k = ((i - a + SAMPLES) % SAMPLES) / len;
            const taper = Math.min(1, Math.min(k, 1 - k) * 6);
            return side * (hw + 1.6 + Math.max(0.5, (bar[i] - hw - 3.2) * taper));
          },
          y: () => 0.03,
          from: a,
          to: b,
          cols: 3,
          vScale: 6,
        });
        const g = new THREE.Mesh(geo, mat);
        g.receiveShadow = true;
        this.group.add(g);
      }
    }
  }

  // -------------------------------------------------------------------------
  // barriers
  // -------------------------------------------------------------------------

  private buildBarriers() {
    // galvanised W-beam guard rail, two rails high, on steel posts
    const profile: [number, number][] = [
      [0.0, 0.42],
      [0.06, 0.47],
      [0.06, 0.55],
      [0.0, 0.6],
      [0.06, 0.65],
      [0.06, 0.73],
      [0.0, 0.78],
    ];
    const rails = [0, 0.42];
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xb4b9be,
      metalness: 0.85,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    const postGeo = new THREE.BoxGeometry(0.1, 1.25, 0.16);
    postGeo.translate(0, 0.62, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x7d8388, metalness: 0.7, roughness: 0.55 });
    const step = Math.max(1, Math.round(4 / this.ds));
    const postCount = Math.ceil(SAMPLES / step) * 2;
    const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
    const dummy = new THREE.Object3D();
    let pc = 0;

    for (const side of [1, -1]) {
      const bar = side > 0 ? this.barrierL : this.barrierR;
      const pos: number[] = [];
      const idx: number[] = [];
      const P = profile.length;
      const stride = 2;
      let ring = 0;
      for (let i = 0; i <= SAMPLES; i += stride) {
        const ii = this.wrap(i);
        const f = this.samples[ii];
        const off = side * bar[ii];
        for (const ry of rails) {
          for (let k = 0; k < P; k++) {
            const [d, y] = profile[k];
            const o = off + side * d;
            pos.push(f.p.x + f.n.x * o, y + ry, f.p.z + f.n.z * o);
          }
        }
        if (i < SAMPLES) {
          const R = P * rails.length;
          const a = ring * R;
          const b = (ring + 1) * R;
          for (let r = 0; r < rails.length; r++) {
            for (let k = 0; k < P - 1; k++) {
              const c0 = r * P + k;
              idx.push(a + c0, b + c0, a + c0 + 1, a + c0 + 1, b + c0, b + c0 + 1);
            }
          }
        }
        ring++;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const rail = new THREE.Mesh(geo, railMat);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.group.add(rail);

      for (let i = 0; i < SAMPLES; i += step) {
        const f = this.samples[i];
        const o = side * (bar[i] + 0.16);
        dummy.position.set(f.p.x + f.n.x * o, 0, f.p.z + f.n.z * o);
        dummy.rotation.set(0, Math.atan2(f.t.x, f.t.z), 0);
        dummy.updateMatrix();
        if (pc < postCount) posts.setMatrixAt(pc++, dummy.matrix);
      }
    }
    posts.count = pc;
    posts.instanceMatrix.needsUpdate = true;
    posts.castShadow = true;
    this.group.add(posts);
  }

  private buildTyreWalls() {
    // tyre barriers bolted in front of the rail on the outside of slow corners
    const geo = new THREE.TorusGeometry(0.29, 0.13, 5, 12);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92, metalness: 0 });
    const white = new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.8, metalness: 0 });
    const spots: { p: THREE.Vector3; t: THREE.Vector3 }[] = [];
    for (let i = 0; i < SAMPLES; i += 1) {
      const k = this.curvature[i];
      if (Math.abs(k) < 1 / 75) continue;
      const side = k > 0 ? -1 : 1; // outside of the corner
      if (!(side > 0 ? this.gravelL[i] : this.gravelR[i])) continue;
      const f = this.samples[i];
      const off = side * ((side > 0 ? this.barrierL[i] : this.barrierR[i]) - 0.5);
      const p = f.p.clone().addScaledVector(f.n, off);
      if (spots.length && spots[spots.length - 1].p.distanceTo(p) < 0.82) continue;
      spots.push({ p, t: f.t });
    }
    const n = spots.length * 3;
    const black = new THREE.InstancedMesh(geo, mat, n);
    const tops = new THREE.InstancedMesh(geo, white, spots.length);
    const dummy = new THREE.Object3D();
    let bi = 0;
    spots.forEach((s, j) => {
      for (let h = 0; h < 3; h++) {
        dummy.position.copy(s.p).setY(0.13 + h * 0.26);
        dummy.updateMatrix();
        if (h < 2 || j % 2 === 0) black.setMatrixAt(bi++, dummy.matrix);
        else tops.setMatrixAt(j, dummy.matrix);
      }
    });
    black.count = bi;
    black.instanceMatrix.needsUpdate = true;
    tops.instanceMatrix.needsUpdate = true;
    black.castShadow = true;
    this.group.add(black, tops);
  }

  // -------------------------------------------------------------------------
  // start / finish
  // -------------------------------------------------------------------------

  private buildStartLine() {
    const f0 = this.frame(0);
    const yaw = Math.atan2(f0.t.x, f0.t.z);
    const paint = new THREE.MeshStandardMaterial({
      color: 0xeeeeea,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(this.halfWidth * 2, 0.6), paint);
    line.rotation.set(-Math.PI / 2, 0, yaw);
    line.position.copy(f0.p).setY(0.026);
    line.receiveShadow = true;
    this.group.add(line);

    // grid slot markings (painted brackets)
    for (const slot of this.spawnPoints) {
      const g = new THREE.Group();
      g.position.copy(slot.pos).setY(0.026);
      g.rotation.y = slot.yaw;
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.22), paint);
      bar.rotation.x = -Math.PI / 2;
      bar.position.z = 2.6;
      g.add(bar);
      for (const sx of [1.1, -1.1]) {
        const leg = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.9), paint);
        leg.rotation.x = -Math.PI / 2;
        leg.position.set(sx, 0, 2.2);
        g.add(leg);
      }
      this.group.add(g);
    }
  }

  private buildGantry() {
    const f = this.frame(6 / this.length);
    const g = new THREE.Group();
    g.position.copy(f.p);
    g.rotation.y = Math.atan2(f.t.x, f.t.z);
    const steel = new THREE.MeshStandardMaterial({ color: 0x5d6368, metalness: 0.8, roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.4, roughness: 0.6 });
    const span = this.halfWidth + 2.4;
    for (const side of [1, -1]) {
      for (const dz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 7.4, 0.22), steel);
        leg.position.set(side * span, 3.7, dz);
        leg.castShadow = true;
        g.add(leg);
      }
    }
    // box truss
    for (const y of [6.6, 7.4]) {
      for (const dz of [-0.45, 0.45]) {
        const chord = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 0.3, 0.12, 0.12), steel);
        chord.position.set(0, y, dz);
        chord.castShadow = true;
        g.add(chord);
      }
    }
    const nDiag = 16;
    for (let i = 0; i < nDiag; i++) {
      const x0 = -span + ((i + 0.5) / nDiag) * span * 2;
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), steel);
      d.position.set(x0, 7.0, 0.45);
      d.rotation.z = i % 2 === 0 ? 0.6 : -0.6;
      g.add(d);
      const d2 = d.clone();
      d2.position.z = -0.45;
      g.add(d2);
    }
    // start light pods
    const lampGeo = new THREE.CircleGeometry(0.13, 16);
    for (let i = 0; i < 5; i++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.3), dark);
      pod.position.set((i - 2) * 0.62, 6.1, -0.5);
      pod.castShadow = true;
      g.add(pod);
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0x1a0706,
        emissive: 0xff2a1a,
        emissiveIntensity: 0,
        roughness: 0.3,
      });
      this.startLamps.push(lampMat);
      for (const y of [6.35, 5.9]) {
        const lamp = new THREE.Mesh(lampGeo, lampMat);
        lamp.position.set((i - 2) * 0.62, y, -0.66);
        lamp.rotation.y = Math.PI;
        g.add(lamp);
      }
    }
    // finish banner
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(span * 1.6, 0.75),
      new THREE.MeshStandardMaterial({ map: boardTexture('APEX CIRCUIT', '#1d1d1f', '#ffffff'), roughness: 0.7 }),
    );
    banner.position.set(0, 7.0, -0.58);
    banner.rotation.y = Math.PI;
    g.add(banner);
    const back = banner.clone();
    back.position.z = 0.58;
    back.rotation.y = 0;
    g.add(back);
    this.group.add(g);
  }

  // -------------------------------------------------------------------------
  // buildings and dressing
  // -------------------------------------------------------------------------

  private placeAt(s: number, lateral: number, faceTrack = true) {
    const f = this.frame(s);
    const g = new THREE.Group();
    g.position.copy(f.p).addScaledVector(f.n, lateral);
    // local +Z points back at the track when faceTrack
    const dir = faceTrack ? f.n.clone().multiplyScalar(-Math.sign(lateral)) : f.t.clone();
    g.rotation.y = Math.atan2(dir.x, dir.z);
    return g;
  }

  private buildGrandstand(concrete: SurfaceMaps) {
    const conc = new THREE.MeshStandardMaterial({
      map: concrete.map,
      normalMap: concrete.normalMap,
      roughness: 0.9,
      color: 0xd8d6d0,
    });
    this.concreteMats.push(conc);
    const steel = new THREE.MeshStandardMaterial({ color: 0x9aa1a7, metalness: 0.75, roughness: 0.4 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xe4e6e8, metalness: 0.3, roughness: 0.55, side: THREE.DoubleSide });
    const seatColors = [0x1f4e9a, 0x2a5fb5, 0x1b3f7d];
    const rnd = mulberry32(77);
    const shirts = [0xd8d8d8, 0x202020, 0xb3261e, 0x1d4e89, 0xf2c14e, 0x3b7d3a, 0xe76f51, 0x6d597a, 0xf4f1de];

    for (const s of [0.02, 0.955]) {
      const lateral = this.barrierL[Math.floor(s * SAMPLES)] + 7;
      const g = this.placeAt(s, lateral);
      const W = 64;
      const rows = 12;
      // terraces
      for (let r = 0; r < rows; r++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(W, 0.45, 0.9), conc);
        step.position.set(0, 0.22 + r * 0.45, -r * 0.9);
        step.receiveShadow = true;
        step.castShadow = r % 3 === 0;
        g.add(step);
        const seat = new THREE.Mesh(
          new THREE.BoxGeometry(W - 1, 0.18, 0.42),
          new THREE.MeshStandardMaterial({ color: seatColors[r % 3], roughness: 0.6 }),
        );
        seat.position.set(0, 0.54 + r * 0.45, -r * 0.9 - 0.15);
        g.add(seat);
      }
      const back = new THREE.Mesh(new THREE.BoxGeometry(W, rows * 0.45 + 4, 0.4), conc);
      back.position.set(0, (rows * 0.45 + 4) / 2, -rows * 0.9 - 0.2);
      back.castShadow = true;
      g.add(back);
      // cantilever roof
      const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.25, rows * 0.9 + 5), roofMat);
      roof.position.set(0, rows * 0.45 + 4.3, -rows * 0.45 + 1.6);
      roof.rotation.x = 0.07;
      roof.castShadow = true;
      g.add(roof);
      for (let c = -3; c <= 3; c++) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.35, rows * 0.45 + 4.4, 0.35), steel);
        col.position.set(c * (W / 6.4), (rows * 0.45 + 4.4) / 2, -rows * 0.9 - 0.6);
        g.add(col);
      }
      // spectators: little instanced figures with varied clothing
      const bodyGeo = new THREE.CapsuleGeometry(0.2, 0.42, 3, 6);
      const headGeo = new THREE.SphereGeometry(0.12, 8, 6);
      const count = 520;
      const bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), count);
      const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ roughness: 0.7 }), count);
      const dummy = new THREE.Object3D();
      const c = new THREE.Color();
      const skins = [0xf1c27d, 0xc68642, 0x8d5524, 0xe0ac69, 0xffdbac];
      let n = 0;
      for (let r = 0; r < rows && n < count; r++) {
        for (let x = -W / 2 + 0.8; x < W / 2 - 0.8 && n < count; x += 0.62) {
          if (rnd() < 0.3) continue;
          const px = x + (rnd() - 0.5) * 0.15;
          const py = 0.95 + r * 0.45;
          const pz = -r * 0.9 - 0.2;
          dummy.position.set(px, py, pz);
          dummy.rotation.set(0, (rnd() - 0.5) * 0.6, 0);
          dummy.scale.setScalar(0.92 + rnd() * 0.16);
          dummy.updateMatrix();
          bodies.setMatrixAt(n, dummy.matrix);
          bodies.setColorAt(n, c.setHex(shirts[Math.floor(rnd() * shirts.length)]));
          dummy.position.y += 0.47;
          dummy.updateMatrix();
          heads.setMatrixAt(n, dummy.matrix);
          heads.setColorAt(n, c.setHex(skins[Math.floor(rnd() * skins.length)]));
          n++;
        }
      }
      bodies.count = heads.count = n;
      g.add(bodies, heads);
      this.group.add(g);
    }
  }

  private buildPitBuilding(concrete: SurfaceMaps) {
    const s = 0.985;
    const lateral = -(this.barrierR[Math.floor(s * SAMPLES)] + 16);
    const g = this.placeAt(s, lateral);
    const conc = new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normalMap, roughness: 0.85 });
    this.concreteMats.push(conc);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x23313d, metalness: 0.1, roughness: 0.05, clearcoat: 1 });
    const door = new THREE.MeshStandardMaterial({ color: 0x8e979e, metalness: 0.6, roughness: 0.5 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.6 });
    const W = 110;
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, 4.2, 14), conc);
    base.position.set(0, 2.1, -7);
    base.castShadow = base.receiveShadow = true;
    g.add(base);
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.4), door);
      d.position.set(-W / 2 + 4.6 + i * 9, 1.8, 0.02);
      g.add(d);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.45), trim);
      label.position.set(d.position.x, 3.75, 0.03);
      g.add(label);
    }
    const upper = new THREE.Mesh(new THREE.BoxGeometry(W, 3.2, 12), glass);
    upper.position.set(0, 5.8, -7);
    upper.castShadow = true;
    g.add(upper);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 3, 0.5, 16), conc);
    roof.position.set(0, 7.65, -6);
    roof.castShadow = true;
    g.add(roof);
    for (let i = 0; i < 23; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.3), trim);
      fin.position.set(-W / 2 + i * (W / 22), 5.8, -0.95);
      g.add(fin);
    }
    // pit lane apron in front of the garages
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(W + 30, 12), new THREE.MeshStandardMaterial({ color: 0x6d6d6a, roughness: 0.9 }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.012, 6);
    apron.receiveShadow = true;
    g.add(apron);
    // concrete pit wall with debris fence
    const wall = new THREE.Mesh(new THREE.BoxGeometry(W + 30, 1.1, 0.5), conc);
    wall.position.set(0, 0.55, 12.2);
    wall.castShadow = true;
    g.add(wall);
    this.group.add(g);
  }

  private buildBoards() {
    const legMat = new THREE.MeshStandardMaterial({ color: 0x6f757a, metalness: 0.6, roughness: 0.5 });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x2b2e31, roughness: 0.8 });
    const textures = SPONSORS.map(([t, bg, fg, sub]) => boardTexture(t, bg, fg, sub));
    let k = 0;
    for (let i = 0; i < SAMPLES; i += 34) {
      // boards along straights and behind gravel traps
      if (Math.abs(this.curvature[i]) > 1 / 140 && !(this.gravelL[i] || this.gravelR[i])) continue;
      const side = (k % 2 === 0 ? 1 : -1) * (this.gravelR[i] ? -1 : 1);
      const lateral = side * ((side > 0 ? this.barrierL[i] : this.barrierR[i]) + 1.6);
      const g = this.placeAt(i / SAMPLES, lateral);
      const tex = textures[k % textures.length];
      const face = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 1.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
      face.position.set(0, 1.25, 0.06);
      g.add(face);
      const back = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.5, 0.08), backMat);
      back.position.set(0, 1.25, 0);
      back.castShadow = true;
      g.add(back);
      for (const x of [-3.3, 3.3]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), legMat);
        leg.position.set(x, 0.55, -0.1);
        g.add(leg);
      }
      this.group.add(g);
      k++;
    }

    // braking distance boards before the slowest corners
    const marks: number[] = [];
    for (let i = 0; i < SAMPLES; i++) {
      const v0 = this.speedProfile[i];
      const v1 = this.speedProfile[this.wrap(i + 1)];
      if (v0 > 55 && v1 < v0 - 0.15 && !marks.some((m) => Math.abs(m - i) < 200)) marks.push(i);
    }
    for (const start of marks) {
      // find the corner apex (minimum speed) after the braking point
      let apex = start;
      for (let j = 0; j < 200; j++) if (this.speedProfile[this.wrap(start + j)] < this.speedProfile[apex]) apex = this.wrap(start + j);
      const side = this.curvature[apex] > 0 ? -1 : 1;
      for (const d of [150, 100, 50]) {
        const idx = this.wrap(apex - Math.round((d + 40) / this.ds));
        const lateral = side * (this.halfWidth + 3.2);
        const g = this.placeAt(idx / SAMPLES, lateral, false);
        g.rotation.y += Math.PI;
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(1.1, 0.8),
          new THREE.MeshStandardMaterial({ map: boardTexture(String(d), '#f5f5f0', '#111111'), roughness: 0.6 }),
        );
        sign.position.y = 0.9;
        sign.scale.x = 1;
        g.add(sign);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.06), legMat);
        post.position.set(0, 0.45, -0.04);
        g.add(post);
        this.group.add(g);
      }
    }
  }

  private buildMarshalPosts() {
    const hut = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ color: 0xe07a1f, roughness: 0.7 });
    for (let i = 120; i < SAMPLES; i += 260) {
      const side = this.curvature[i] > 0 ? 1 : -1; // inside of the bend
      const lateral = side * ((side > 0 ? this.barrierL[i] : this.barrierR[i]) + 3);
      const g = this.placeAt(i / SAMPLES, lateral);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 1.8), hut);
      box.position.y = 1.1;
      box.castShadow = true;
      g.add(box);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.15, 2.2), roof);
      top.position.y = 2.28;
      g.add(top);
      this.group.add(g);
    }
  }
}
