import * as THREE from 'three';
import { smokeTexture } from '../lib/textures';

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (260.0 / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    a *= a * (3.0 - 2.0 * a);
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

export class ParticleSystem {
  readonly points: THREE.Points;
  private count: number;
  private positions: Float32Array;
  private velocities: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private sizes: Float32Array;
  private alphas: Float32Array;
  private colors: Float32Array;
  private gravity: Float32Array;
  private growth: Float32Array;
  private baseAlpha: Float32Array;
  private cursor = 0;
  private geo: THREE.BufferGeometry;

  constructor(count: number, additive: boolean) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count);
    this.sizes = new Float32Array(count);
    this.alphas = new Float32Array(count);
    this.colors = new Float32Array(count * 3);
    this.gravity = new Float32Array(count);
    this.growth = new Float32Array(count);
    this.baseAlpha = new Float32Array(count);

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geo.setDrawRange(0, count);

    const mat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
  }

  spawn(pos: THREE.Vector3, vel: THREE.Vector3, color: THREE.Color, size: number, life: number, gravity = 0, growth = 1.6, alpha = 1) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.count;
    this.positions[i * 3] = pos.x;
    this.positions[i * 3 + 1] = pos.y;
    this.positions[i * 3 + 2] = pos.z;
    this.velocities[i * 3] = vel.x;
    this.velocities[i * 3 + 1] = vel.y;
    this.velocities[i * 3 + 2] = vel.z;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.sizes[i] = size;
    this.alphas[i] = 1;
    this.colors[i * 3] = color.r;
    this.colors[i * 3 + 1] = color.g;
    this.colors[i * 3 + 2] = color.b;
    this.gravity[i] = gravity;
    this.growth[i] = growth;
    this.baseAlpha[i] = alpha;
  }

  update(dt: number) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) {
        this.alphas[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      this.velocities[i * 3 + 1] -= this.gravity[i] * dt;
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
      // fade in quickly, then thin out as the puff expands
      const fadeIn = Math.min(1, (1 - t) * 8);
      this.alphas[i] = this.baseAlpha[i] * fadeIn * t * t;
      this.sizes[i] += dt * this.growth[i];
      // drag
      const drag = Math.exp(-dt * 1.4);
      this.velocities[i * 3] *= drag;
      this.velocities[i * 3 + 2] *= drag;
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
  }
}

export class SkidMarks {
  readonly mesh: THREE.Mesh;
  private max = 1800;
  private positions: Float32Array;
  private cursor = 0;
  private filled = 0;
  private geo: THREE.BufferGeometry;
  private last = new Map<string, THREE.Vector3>();

  constructor() {
    this.positions = new Float32Array(this.max * 18);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0a0a0a,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  private emit(a: THREE.Vector3, b: THREE.Vector3, width: number) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const nx = (-dz / len) * width * 0.5;
    const nz = (dx / len) * width * 0.5;
    const y = 0.055;
    const i = this.cursor * 18;
    const p = this.positions;
    p[i] = a.x - nx; p[i + 1] = y; p[i + 2] = a.z - nz;
    p[i + 3] = a.x + nx; p[i + 4] = y; p[i + 5] = a.z + nz;
    p[i + 6] = b.x + nx; p[i + 7] = y; p[i + 8] = b.z + nz;
    p[i + 9] = a.x - nx; p[i + 10] = y; p[i + 11] = a.z - nz;
    p[i + 12] = b.x + nx; p[i + 13] = y; p[i + 14] = b.z + nz;
    p[i + 15] = b.x - nx; p[i + 16] = y; p[i + 17] = b.z - nz;
    this.cursor = (this.cursor + 1) % this.max;
    this.filled = Math.min(this.max, this.filled + 1);
    this.geo.setDrawRange(0, this.filled * 6);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  update(id: string, current: THREE.Vector3, slipping: boolean) {
    const prev = this.last.get(id);
    if (prev && slipping) {
      const dist = prev.distanceTo(current);
      if (dist > 0.35) {
        this.emit(prev, current, 0.26);
        this.last.set(id, current.clone());
      }
    } else {
      this.last.set(id, current.clone());
    }
  }

  reset() {
    this.filled = 0;
    this.cursor = 0;
    this.geo.setDrawRange(0, 0);
    this.last.clear();
  }
}

/** Tumbling chunks thrown off a car in a crash: glass, paint, carbon, plates. */
export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private pos: THREE.Vector3[] = [];
  private vel: THREE.Vector3[] = [];
  private rot: THREE.Euler[] = [];
  private spin: THREE.Vector3[] = [];
  private size: THREE.Vector3[] = [];
  private life: number[] = [];
  private rest: boolean[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private col = new THREE.Color();
  private next = 0;

  constructor(readonly max = 260) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < max; i++) {
      this.pos.push(new THREE.Vector3());
      this.vel.push(new THREE.Vector3());
      this.rot.push(new THREE.Euler());
      this.spin.push(new THREE.Vector3());
      this.size.push(new THREE.Vector3());
      this.life.push(0);
      this.rest.push(false);
    }
  }

  spawn(pos: THREE.Vector3, vel: THREE.Vector3, color: THREE.ColorRepresentation, kind: 'glass' | 'panel' | 'carbon' | 'plate') {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    if (this.n < this.max) this.n++;
    this.pos[i].copy(pos);
    this.vel[i].set(
      vel.x * (0.35 + Math.random() * 0.4) + (Math.random() - 0.5) * 3.5,
      1.2 + Math.random() * 3.2,
      vel.z * (0.35 + Math.random() * 0.4) + (Math.random() - 0.5) * 3.5,
    );
    this.rot[i].set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.spin[i].set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22);
    const s = kind === 'glass' ? 0.03 + Math.random() * 0.05
      : kind === 'plate' ? 0.0
      : kind === 'carbon' ? 0.06 + Math.random() * 0.1
      : 0.05 + Math.random() * 0.12;
    if (kind === 'plate') this.size[i].set(0.52, 0.11, 0.012);
    else this.size[i].set(s, kind === 'glass' ? 0.008 : 0.012 + Math.random() * 0.01, s * (0.5 + Math.random() * 0.8));
    this.life[i] = 18 + Math.random() * 10;
    this.rest[i] = false;
    this.col.set(color);
    if (kind === 'glass') this.col.multiplyScalar(1.4);
    this.mesh.setColorAt(i, this.col);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number) {
    if (this.n === 0) return;
    for (let i = 0; i < this.n; i++) {
      let life = this.life[i];
      if (life <= 0) {
        this.m.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this.m);
        continue;
      }
      life -= dt;
      this.life[i] = life;
      const p = this.pos[i];
      if (!this.rest[i]) {
        const v = this.vel[i];
        v.y -= 9.81 * dt;
        v.multiplyScalar(1 - 0.25 * dt);
        p.addScaledVector(v, dt);
        const r = this.rot[i], w = this.spin[i];
        r.x += w.x * dt; r.y += w.y * dt; r.z += w.z * dt;
        const floor = this.size[i].y * 0.5 + 0.005;
        if (p.y < floor) {
          p.y = floor;
          if (Math.abs(v.y) < 1.1 && v.x * v.x + v.z * v.z < 1.5) {
            this.rest[i] = true;
            r.x = 0; r.z = 0;
          } else {
            v.y = -v.y * 0.32;
            v.x *= 0.55; v.z *= 0.55;
            w.multiplyScalar(0.5);
          }
        }
      }
      const fade = Math.min(1, life / 2);
      this.q.setFromEuler(this.rot[i]);
      this.m.compose(p, this.q, this.size[i].clone().multiplyScalar(fade));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  reset() {
    for (let i = 0; i < this.max; i++) this.life[i] = 0;
    this.n = 0;
    this.next = 0;
    this.mesh.count = 0;
  }
}

export class Effects {
  readonly smoke: ParticleSystem;
  readonly sparks: ParticleSystem;
  readonly skids: SkidMarks;
  readonly debris: Debris;
  // particle colours are linear and go through tone mapping, so lit smoke
  // needs values above 1 to read as pale grey in sunlight
  private smokeColor = new THREE.Color(1.55, 1.55, 1.6);
  private dustColor = new THREE.Color(0.95, 0.78, 0.55);
  private grassColor = new THREE.Color(0.55, 0.62, 0.36);
  private sparkColor = new THREE.Color(4.0, 1.7, 0.45);
  private tmp = new THREE.Vector3();
  private engineCol = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.smoke = new ParticleSystem(420, false);
    this.sparks = new ParticleSystem(220, true);
    this.skids = new SkidMarks();
    this.debris = new Debris();
    scene.add(this.smoke.points, this.sparks.points, this.skids.mesh, this.debris.mesh);
  }

  /** Tyre smoke from a sliding wheel; `amount` 0..1 scales size and density. */
  drift(pos: THREE.Vector3, velocity: THREE.Vector3, amount = 1) {
    const v = this.tmp.copy(velocity).multiplyScalar(0.08);
    v.x += (Math.random() - 0.5) * 1.2;
    v.y += Math.random() * 0.6 + 0.25;
    v.z += (Math.random() - 0.5) * 1.2;
    const a = Math.min(1, Math.max(0.15, amount));
    this.smoke.spawn(pos, v, this.smokeColor, 0.7 + a * 1.1 + Math.random() * 0.5, 1.0 + a * 1.2 + Math.random() * 0.6, -0.35, 2.4, 0.55 * a + 0.1);
  }

  /** Dirt thrown up by a wheel on grass or gravel. */
  dust(pos: THREE.Vector3, gravel = false, velocity?: THREE.Vector3) {
    const v = this.tmp.set((Math.random() - 0.5) * 2, Math.random() * 1.6 + 0.4, (Math.random() - 0.5) * 2);
    if (velocity) v.addScaledVector(velocity, -0.12);
    const c = gravel ? this.dustColor : this.grassColor;
    this.smoke.spawn(pos, v, c, 1.0 + Math.random() * 0.8, 0.9 + Math.random() * 0.8, gravel ? 1.2 : 0.6, 1.8, 0.5);
  }

  wallSparks(pos: THREE.Vector3, normal: THREE.Vector3, strength: number) {
    const n = Math.min(22, Math.floor(strength * 1.6));
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(
        normal.x * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4,
        Math.random() * 4 + 1,
        normal.z * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4,
      );
      this.sparks.spawn(pos, v, this.sparkColor, 0.18 + Math.random() * 0.22, 0.35 + Math.random() * 0.45, 9.8, 0, 1);
    }
  }

  /** Small exhaust flame flicker while boosting. */
  nitroBurst(pos: THREE.Vector3, velocity: THREE.Vector3) {
    const v = new THREE.Vector3(-velocity.x * 0.05, Math.random() * 0.3, -velocity.z * 0.05);
    this.sparks.spawn(pos, v, this.sparkColor, 0.22 + Math.random() * 0.2, 0.12 + Math.random() * 0.1, 0, 0.5, 0.7);
  }

  /** Dark oily smoke from a damaged engine bay. `amount` 0..1. */
  engineSmoke(pos: THREE.Vector3, velocity: THREE.Vector3, amount: number) {
    const v = this.tmp.copy(velocity).multiplyScalar(0.25);
    v.x += (Math.random() - 0.5) * 0.6;
    v.y += 0.9 + Math.random() * 0.7;
    v.z += (Math.random() - 0.5) * 0.6;
    const g = 0.55 - amount * 0.35;
    this.engineCol.setRGB(g, g, g * 1.02);
    this.smoke.spawn(pos, v, this.engineCol, 0.5 + amount * 0.6, 1.1 + amount * 1.3, -0.5, 2.2, 0.35 + amount * 0.4);
  }

  /** A shower of parts from a crash, in world space. */
  crash(pieces: { pos: THREE.Vector3; kind: 'glass' | 'panel' | 'carbon' | 'plate'; color: THREE.ColorRepresentation; count: number }[], velocity: THREE.Vector3) {
    for (const pc of pieces) {
      for (let k = 0; k < pc.count; k++) this.debris.spawn(pc.pos, velocity, pc.color, pc.kind);
    }
  }

  update(dt: number) {
    this.smoke.update(dt);
    this.sparks.update(dt);
    this.debris.update(dt);
  }

  reset() {
    this.skids.reset();
    this.debris.reset();
  }
}

export function makeSmokeSprite(): THREE.Texture {
  return smokeTexture();
}
