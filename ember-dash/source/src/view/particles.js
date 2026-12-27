import * as THREE from 'three';
import { bend, BEND_GLSL } from './gfx.js';

const N = 1100;

export class Particles {
  constructor(scene) {
    this.p = new Float32Array(N * 3);
    this.c = new Float32Array(N * 3);
    this.a = new Float32Array(N * 2); // size, alpha
    this.v = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.max = new Float32Array(N);
    this.size = new Float32Array(N);
    this.g = new Float32Array(N);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    g.setAttribute('sa', new THREE.BufferAttribute(this.a, 2));
    this.uniforms = { uScale: { value: 900 }, uBend: bend };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.uniforms,
      vertexShader: `attribute vec3 color; attribute vec2 sa; varying vec3 vC; varying float vA; uniform float uScale; ${BEND_GLSL}
        void main() { vC = color; vA = sa.y; vec4 mv = viewMatrix * bendWorld(vec4(position, 1.0)); gl_Position = projectionMatrix * mv; gl_PointSize = uScale * sa.x / max(0.6, -mv.z); }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC, smoothstep(0.5, 0.25, d) * vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.colour = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, colour, size, life, gravity = 0, boost = 1.6) {
    const i = this.next;
    this.next = (i + 1) % N;
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.colour.set(colour).multiplyScalar(boost);
    this.c.set([this.colour.r, this.colour.g, this.colour.b], i * 3);
    this.life[i] = this.max[i] = life;
    this.size[i] = size;
    this.g[i] = gravity;
  }
  burst(x, y, z, n, colours, { speed = 5, up = 3, size = 0.16, life = 0.6, gravity = 12, boost = 1.6 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, b = Math.random() * 2 - 1, r = Math.sqrt(1 - b * b), s = speed * (0.35 + Math.random() * 0.65);
      this.emit(x, y, z, Math.cos(a) * r * s, b * s + up, Math.sin(a) * r * s, colours[i % colours.length], size * (0.5 + Math.random()), life * (0.6 + Math.random() * 0.7), gravity, boost);
    }
  }
  update(dt, travel) {
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { this.a[i * 2 + 1] = 0; continue; }
      this.life[i] -= dt;
      const u = Math.max(0, this.life[i] / this.max[i]);
      this.v[i * 3 + 1] -= this.g[i] * dt;
      this.p[i * 3] += this.v[i * 3] * dt;
      this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt;
      this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt + travel;
      this.a[i * 2] = this.size[i] * (0.35 + 0.65 * u);
      this.a[i * 2 + 1] = Math.min(1, u * 1.8);
    }
    const g = this.points.geometry.attributes;
    g.position.needsUpdate = g.color.needsUpdate = g.sa.needsUpdate = true;
  }
}
