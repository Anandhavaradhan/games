// The runner you play as, and the Hush, the ink tide behind you.
import * as THREE from 'three';
import { bake, solid, toy, glow, clock, meshPair, G } from './gfx.js';
import { kite } from './props.js';
import { buildRunner } from './runners.js';

const tint = new THREE.Color();

export class Hero {
  constructor(scene) {
    this.root = new THREE.Group();   // place on the road
    this.pivot = new THREE.Group();  // spins about the middle of the body
    this.pivot.position.y = 0.72;
    this.root.add(this.pivot);
    scene.add(this.root);

    // scarf tail: a ribbon that follows where the neck has been
    this.tail = Array.from({ length: 12 }, () => new THREE.Vector3());
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 2 * 3), 3));
    const idx = [];
    for (let i = 0; i < 11; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    rg.setIndex(idx);
    rg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12 * 2 * 3), 3));
    this.ribbon = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#2b1420' }));
    this.ribbon.frustumCulled = false;
    scene.add(this.ribbon);

    // comet shell and glass bell
    const shell = (colour, power, boost) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: clock, uA: { value: 0 }, uC: { value: new THREE.Color(colour).multiplyScalar(boost) } },
      vertexShader: 'varying vec3 vN, vV, vP; void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec3 vN, vV, vP; uniform vec3 uC; uniform float uA, uTime; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), ${power}); float s = 0.75 + 0.25 * sin(vP.z * 9.0 - uTime * 26.0 + vP.x * 5.0); gl_FragColor = vec4(uC * f * s * uA * smoothstep(1.0, -0.35, vP.z), 1.0); }`,
    });
    const ball = new THREE.SphereGeometry(1, 28, 20);
    this.comet = new THREE.Mesh(ball, shell('#ff7a2a', '1.6', 2.2));
    this.comet.scale.set(1.1, 1.1, 1.8);
    this.comet.position.set(0, 0.95, 0.75);
    this.bell = new THREE.Mesh(ball, shell('#6ff5d2', '2.6', 1.3));
    this.bell.position.y = 0.85;
    this.root.add(this.comet, this.bell);

    this.kite = meshPair(kite());
    this.kite.children[0].add(...[-1, 1].map((k) => {
      const m = new THREE.Mesh(bake([[G.tube, '#fff6e6', { p: [0, 0, 0], s: [0.014, 0.95, 0.014] }]]), solid);
      m.position.set(k * 0.24, -0.72, 0.02); m.rotation.z = k * -0.13;
      return m;
    }));
    this.kite.visible = false;
    this.lift = 0;
    this.root.add(this.kite);

    // a plain round shadow, for the settings without real ones
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.62, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2b1636', transparent: true, opacity: 0.38, depthWrite: false }));
    this.blob.visible = false;
    scene.add(this.blob);

    this.wear('cinder', { colours: ['#ff6a55', '#ff8a68'] });
    this.phase = 0;
    this.spin = 0;
    this.flip = 0;
    this.squash = 0;
    this.power = 1;
    this.blink = 2;
  }

  // `runner` is an id from shop.js and `scarf` one of its scarves.
  wear(runner, scarf) {
    if (this.is?.id !== runner) {
      if (this.is) { this.pivot.remove(this.is.body); this.is.dispose(); }
      this.is = buildRunner(runner);
      this.body = this.is.body;
      this.pivot.add(this.body);
      this.collar = null;
    }
    if (this.scarf === scarf && this.collar) return;
    this.scarf = scarf;
    if (this.collar) { this.body.remove(this.collar); this.collar.geometry.dispose(); }
    const [y, s] = { cinder: [0.22, 0.45], pip: [0.18, 0.31], tuff: [-0.02, 0.53], wick: [-0.05, 0.485], squall: [0.02, 0.47], rime: [0.17, 0.46] }[runner];
    this.collar = new THREE.Mesh(bake([[G.tube, scarf.colours[0], { p: [0, y, 0], s: [s, 0.13, s * 0.92], top: scarf.colours[1] }]]), toy);
    this.collar.castShadow = true;
    this.body.add(this.collar);
    this.dye();
  }
  // Colours the scarf's tail. The aurora scarf needs it on every frame.
  dye(t = 0) {
    const { colours, stripes, shift } = this.scarf, c = this.ribbon.geometry.attributes.color;
    const [a, b] = colours.map((x) => new THREE.Color(x));
    for (let i = 0; i < 12; i++) {
      const u = stripes ? (i >> 1) % 2 : i / 11;
      const m = shift ? tint.setHSL((0.45 + 0.35 * Math.sin(t * 0.9 - i * 0.22) + 1) % 1, 0.85, 0.62) : tint.copy(a).lerp(b, u);
      c.setXYZ(i * 2, m.r, m.g, m.b);
      c.setXYZ(i * 2 + 1, m.r, m.g, m.b);
    }
    c.needsUpdate = true;
  }

  jump() { this.flip = Math.random() < 0.45 ? 1 : 0; this.squash = 0.3; }
  land() { this.flip = 0; this.squash = -0.35; }

  update(sim, dt, { idle, dead }) {
    const h = sim.hero, t = clock.value;
    this.root.position.set(h.x, h.y, 0);
    this.blob.position.set(h.x, sim.floor + 0.03, 0);
    this.blob.scale.setScalar(1 / (1 + Math.max(0, h.y - sim.floor) * 0.35));
    const flying = sim.power.kite > 0;
    this.lift += ((flying ? 1 : 0) - this.lift) * (1 - Math.exp(-dt * 9));
    this.kite.visible = this.lift > 0.03;
    this.kite.scale.setScalar(1.35 * this.lift);
    this.kite.position.set(Math.sin(t * 2.1) * 0.12 - h.lean * 0.01, 2.62 + Math.sin(t * 3.3) * 0.08, 0.1);
    this.kite.rotation.set(-0.3, 0, Math.sin(t * 2.1) * 0.12 - h.lean * 0.02);
    const rolling = h.rolling > 0;
    this.phase += dt * (idle ? 2.4 : Math.min(25, sim.speed * 0.86));
    const p = this.phase;
    const air = !h.grounded;

    if (rolling) this.spin -= dt * 17; else this.spin = 0;
    let flip = 0;
    if (air && this.flip) flip = -Math.PI * 2 * THREE.MathUtils.smoothstep(14 - h.vy, 1, 25);
    this.pivot.rotation.x = rolling ? this.spin : idle ? 0 : flip - 0.13;
    this.pivot.rotation.z = -THREE.MathUtils.clamp(h.lean * 0.035, -0.5, 0.5);
    this.pivot.rotation.y = -THREE.MathUtils.clamp(h.lean * 0.03, -0.45, 0.45);
    this.pivot.position.y = rolling ? 0.42 : 0.72 + (air || idle ? Math.sin(t * 2.4) * 0.02 : Math.abs(Math.sin(p)) * 0.11);

    this.squash += (0 - this.squash) * (1 - Math.exp(-dt * 11));
    const k = rolling ? 0.8 : 1;
    this.body.scale.set(k * (1 - this.squash * 0.5), k * (1 + this.squash), k * (1 - this.squash * 0.5));

    const run = idle ? 0.06 : air ? 0.35 : 1;
    const { legs, arms, eyes, smile } = this.is;
    legs[0].rotation.x = rolling ? 1.9 : air ? 0.9 : Math.sin(p) * 1.15 * run;
    legs[1].rotation.x = rolling ? 1.9 : air ? -0.5 : -Math.sin(p) * 1.15 * run;
    arms[0].rotation.set(rolling ? 1.6 : air ? 0.4 : -Math.sin(p) * run, 0, air ? -2.2 : -0.32 - (idle ? Math.sin(t * 2.4) * 0.06 : 0));
    arms[1].rotation.set(rolling ? 1.6 : air ? 0.4 : Math.sin(p) * run, 0, air ? 2.2 : idle ? 2.45 + Math.sin(t * 7) * 0.3 : 0.32); // waves on the title screen

    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 3;
    eyes.scale.y = this.blink < 0 || dead ? 0.12 : 1;
    smile.rotation.z = dead ? Math.PI : 0;

    const want = dead ? 0.02 : [0.3, 0.42, 0.72, 1][Math.max(0, sim.health)] + (sim.comet > 0 ? 0.55 : 0) + (sim.charge >= 1 ? 0.12 : 0);
    this.power += (want - this.power) * (1 - Math.exp(-dt * 6));
    this.is.tick({ power: this.power, t, still: idle, ready: sim.charge >= 1 || sim.comet > 0 });
    if (this.scarf.shift) this.dye(t);

    this.root.visible = !(sim.invuln > 0 && sim.comet <= 0 && !flying && !dead && Math.sin(t * 38) > 0.35);
    const a = this.comet.material.uniforms.uA;
    a.value += ((sim.comet > 0 ? Math.min(1, sim.comet * 2) : 0) - a.value) * 0.2;
    this.comet.visible = a.value > 0.01;
    const b = this.bell.material.uniforms.uA;
    b.value += ((sim.power.bell ? 1 : 0) - b.value) * 0.15;
    this.bell.visible = b.value > 0.01;
    this.bell.scale.setScalar(1.12 + Math.sin(t * 4) * 0.03);

    // scarf
    const neck = this.tail[0].set(h.x - 0.12, h.y + this.pivot.position.y + 0.22, 0.4);
    const pos = this.ribbon.geometry.attributes.position;
    for (let i = 0; i < 12; i++) {
      if (i) {
        const q = this.tail[i], prev = this.tail[i - 1];
        const lag = 1 - Math.exp(-dt * 26);
        q.x += (prev.x + Math.sin(t * 8 - i * 0.7) * 0.022 * i * 0.5 - q.x) * lag;
        q.y += (prev.y - (idle ? 0.085 : 0.012) + (idle ? 0 : Math.sin(t * 13 - i * 0.8) * 0.03) - q.y) * lag;
        q.z = neck.z + i * (idle ? 0.025 : 0.125);
      }
      const q = this.tail[i], w = 0.09 + i * 0.006;
      pos.setXYZ(i * 2, q.x - w, q.y + 0.03, q.z);
      pos.setXYZ(i * 2 + 1, q.x + w, q.y - 0.05, q.z);
    }
    pos.needsUpdate = true;
    this.ribbon.geometry.computeVertexNormals();
    this.ribbon.visible = this.root.visible;
  }
}

export class Hush {
  constructor(scene) {
    this.group = new THREE.Group();
    this.blobs = [];
    const body = bake([[G.ball, '#0d0720', { top: '#3a2263' }]]);
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1;
      const m = new THREE.Mesh(body, solid);
      m.userData = { x: side * (2.3 + Math.random() * 4.6), z: -1.5 + Math.random() * 4.6, r: 0.6 + Math.random() * 0.85, k: Math.random() * 6 };
      this.group.add(m);
      this.blobs.push(m);
    }
    const eye = bake([-1, 1].map((k) => [G.ball, '#dffff2', { p: [k * 0.2, 0, 0], s: [0.1, 0.15, 0.04], r: [0, 0, k * 0.3], boost: 1.6 }]));
    this.eyes = [[-3.2, 0.4], [3.3, 0.1], [-4.9, -1], [5, -0.7]].map(([x, z], i) => {
      const m = new THREE.Mesh(eye, glow);
      const host = this.blobs[i];
      host.userData = { x, z, r: 1.15 + (i % 2) * 0.2, k: i * 1.7 };
      m.userData = { host, k: i * 1.7 };
      this.group.add(m);
      return m;
    });
    scene.add(this.group);
    this.level = 0;
  }
  update(sim, dt, { idle, dead }) {
    const want = idle ? 0 : dead ? 1.9 : (sim.comet > 0 ? 0 : (3 - sim.health) * 0.36) + (sim.stagger > 0 ? 0.35 : 0);
    this.level += (want - this.level) * (1 - Math.exp(-dt * (dead ? 1.6 : 2.6)));
    this.group.visible = this.level > 0.02;
    if (!this.group.visible) return;
    const t = clock.value, L = this.level;
    for (const m of this.blobs) {
      const u = m.userData;
      const pull = dead ? Math.max(0, L - 0.5) * 0.62 : 0;
      m.position.set(u.x * (1.25 - 0.25 * Math.min(1, L)) * (1 - pull), -1.9 + L * 1.7 + Math.sin(t * 2.3 + u.k) * 0.25, u.z + Math.sin(t * 1.7 + u.k) * 0.3);
      m.scale.setScalar(u.r * (0.8 + 0.2 * Math.sin(t * 3 + u.k * 2)));
    }
    for (const m of this.eyes) {
      const u = m.userData;
      const r = u.host.scale.x;
      m.position.copy(u.host.position).add({ x: -Math.sign(u.host.position.x) * r * 0.3, y: r * 0.56, z: r * 0.76 });
      m.rotation.x = -0.5;
      m.scale.y = Math.sin(t * 0.9 + u.k * 3) > 0.96 ? 0.1 : 1;
    }
  }
}
