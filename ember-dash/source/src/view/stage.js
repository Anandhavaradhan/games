// Puts it all on screen: camera, effects, and the pools of obstacles and items.
import * as THREE from 'three';
import { Glow, Halos } from './glow.js';
import { World, LANDS } from './world.js';
import { Hero, Hush } from './hero.js';
import { Particles } from './particles.js';
import { clock, meshPair, solid, leafy, glow, bend, grit, BEND_GLSL } from './gfx.js';
import { buildRunner } from './runners.js';
import { TRAILS } from '../shop.js';
import { DECK, RAMP } from '../sim.js';
import * as props from './props.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const m4 = new THREE.Matrix4();
const look = new THREE.Vector3();
const tint = new THREE.Color();
const TALL = { totem: 4.6, beam: 4.6, wisp: 3 }; // how far each sinks once it is behind you
const SPARKS = 300;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// From prettiest to lightest. `mp` caps the drawn size in millions of pixels.
const TIERS = [
  { glow: true, dpr: 1.5, mp: 2.6, shadow: 1536, lush: 1, grit: 1 },
  { glow: true, dpr: 1.15, mp: 1.5, shadow: 1024, lush: 1, grit: 1 },
  { glow: false, dpr: 1.35, mp: 1.1, shadow: 1024, lush: 1, grit: 1 },
  { glow: false, dpr: 1, mp: 0.8, shadow: 0, lush: 0.8, grit: 1 },
  { glow: false, dpr: 0.8, mp: 0.5, shadow: 0, lush: 0.6, grit: 0 },
  { glow: false, dpr: 0.6, mp: 0.3, shadow: 0, lush: 0.4, grit: 0, bare: true },
];
export const LOOKS = { auto: null, smooth: 4, pretty: 0 };

export class Stage {
  constructor(canvas, { look = 'auto', tier = null, onTier } = {}) {
    const phone = matchMedia('(pointer: coarse)').matches;
    this.look = look;
    this.onTier = onTier;
    this.quality = LOOKS[look] ?? tier ?? (phone ? 2 : 1);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality >= 2, powerPreference: 'high-performance', stencil: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1200);
    this.world = new World(this.scene);
    this.hero = new Hero(this.scene);
    this.hush = new Hush(this.scene);
    this.particles = new Particles(this.scene);
    this.glow = new Glow(this.renderer);
    this.halos = new Halos(this.scene, { scale: this.particles.uniforms.uScale, bend, glsl: BEND_GLSL });

    this.kinds = {};
    for (const [k, f] of Object.entries({ ...props.obstacles, ...props.items })) this.kinds[k] = { parts: f(), free: [] };
    this.live = new Map();
    this.sparks = new THREE.InstancedMesh(props.sparkGeometry(), glow, SPARKS);
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);
    // walkways: a ramp and then as many pieces as it takes
    this.decks = [[props.ramp(), 10], [props.deck(), 110]].map(([parts, n]) => [[parts.solid, solid], [parts.glow, glow]].map(([g, material], i) => {
      const m = new THREE.InstancedMesh(g, material, n);
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = !i;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (!i) for (let k = 0; k < n; k++) m.setColorAt(k, tint.set('#ffffff'));
      this.scene.add(m);
      return m;
    }));

    this.shake = 0;
    this.camX = 0;
    this.camY = 0;
    this.menu = 1; // 1 = title view, 0 = running view
    this.fov = 60;
    this.trail = 0;
    this.wake = TRAILS[0]; // what the runner leaves behind
    this.shop = 0; // 1 = the shop's view
    this.side = 0; // 1 = seen from the side, to show off a scarf or a trail
    this.frames = [];
    this.settle = 1;
    this.apply();
    this.renderer.compile(this.scene, this.camera);
    addEventListener('resize', () => this.resize());
  }

  apply() {
    const q = TIERS[this.quality], sun = this.world.sun;
    sun.castShadow = q.shadow > 0;
    if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    this.halos.points.visible = !q.glow;
    this.hero.blob.visible = !q.shadow;
    this.world.motes.visible = !q.bare;
    this.world.lush = q.lush;
    grit.value = q.grit;
    if (leafy.alphaToCoverage !== q.glow) { leafy.alphaToCoverage = q.glow; leafy.needsUpdate = true; } // smooth edges, but drawn straight to the page they'd get white outlines
    this.frames = [];
    this.settle = 0.8;
    this.resize();
  }
  setLook(look) {
    this.look = look;
    if (LOOKS[look] !== null) { this.quality = LOOKS[look]; this.apply(); }
  }

  resize() {
    const w = innerWidth, h = innerHeight, q = TIERS[this.quality];
    const ratio = Math.min(devicePixelRatio || 1, q.dpr, Math.sqrt((q.mp * 1e6) / (w * h)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h);
    if (q.glow) this.glow.setSize(Math.round(w * ratio), Math.round(h * ratio));
    this.camera.aspect = w / h;
    // tall phones need a wider view to keep all three lanes on screen
    this.baseFov = w >= h ? 58 : Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(0.42) / (w / h))));
    this.particles.uniforms.uScale.value = this.world.moteUniforms.uScale.value = (h * ratio) / (2 * Math.tan(THREE.MathUtils.degToRad(this.baseFov) / 2));
  }

  // On "auto", give up sharpness before smoothness, and do it within a second.
  watch(ms) {
    if (this.look !== 'auto' || ms > 1000) return;
    if (this.settle > 0) { this.settle -= ms / 1000; return; }
    this.frames.push(ms);
    if (this.frames.length < 24) return;
    const mid = this.frames.sort((a, b) => a - b)[12];
    this.frames = [];
    if (mid < 19.5 || this.quality >= TIERS.length - 1) return;
    this.quality = Math.min(TIERS.length - 1, this.quality + (mid > 45 ? 3 : mid > 28 ? 2 : 1));
    this.apply();
    this.onTier?.(this.quality);
  }

  reset() {
    for (const [, m] of this.live) { m.visible = false; this.kinds[m.userData.kind].free.push(m); }
    this.live.clear();
  }

  // A small picture of each runner, for the shop and the list of players.
  portraits(ids) {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
    sun.position.set(-2, 3, -4);
    scene.add(sun, new THREE.HemisphereLight('#fff4e4', '#b57a8c', 1.7));
    scene.background = new THREE.Color('#f7d9bf');
    cam.position.set(1.15, 0.75, -4.6);
    cam.lookAt(0, 0.3, 0);
    const R = this.renderer, ratio = R.getPixelRatio();
    const px = Math.min(192, R.domElement.width, R.domElement.height), out = {};
    const view = R.getViewport(new THREE.Vector4());
    R.setRenderTarget(null);
    R.setViewport(0, 0, px / ratio, px / ratio);
    for (const id of ids) {
      const one = buildRunner(id);
      one.arms[0].rotation.z = -0.5;
      one.arms[1].rotation.z = 2.3;
      one.tick({ power: 0.8, t: 0.3, still: true, ready: false });
      scene.add(one.body);
      R.render(scene, cam);
      const c = document.createElement('canvas');
      c.width = c.height = px;
      c.getContext('2d').drawImage(R.domElement, 0, R.domElement.height - px, px, px, 0, 0, px, px);
      out[id] = c.toDataURL('image/webp', 0.9);
      scene.remove(one.body);
      one.dispose();
    }
    R.setViewport(view);
    return out;
  }

  place(o, y, s) {
    let m = this.live.get(o.id);
    if (!m) {
      const name = o.kind === 'totem' && o.id % 3 ? `totem${o.id % 3}` : o.kind;
      const k = this.kinds[name];
      m = k.free.pop() ?? meshPair(k.parts);
      m.userData.kind = name;
      m.rotation.set(0, 0, 0);
      m.scale.setScalar(1);
      if (!m.parent) this.scene.add(m);
      this.live.set(o.id, m);
    }
    m.visible = true;
    m.userData.seen = this.tick;
    m.position.set(o.x, y, s - o.s);
    return m;
  }

  drawDecks(sim) {
    const s = sim.s, n = [0, 0];
    const put = (i, d, at) => {
      const [a, b] = this.decks[i], k = n[i];
      if (k >= a.instanceMatrix.count) return;
      n[i]++;
      m4.makeTranslation(d.x, 0, s - at);
      a.setMatrixAt(k, m4);
      b.setMatrixAt(k, m4);
      a.setColorAt(k, tint.set(LANDS[this.world.landAt(at)].road[2]));
    };
    for (const d of sim.decks) {
      if (d.from > s - 14) put(0, d, d.from);
      for (let at = d.from + RAMP; at < d.to - 0.1; at += props.PIECE) if (at > s - 14) put(1, d, at);
    }
    this.decks.forEach((pair, i) => pair.forEach((m) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }));
  }

  event(e, sim) {
    const P = this.particles, h = sim.hero;
    const at = (o) => [o.x, 1 + (o.y ?? 0), sim.s - o.s];
    switch (e.type) {
      case 'jump': this.hero.jump(); P.burst(h.x, h.y + 0.1, 0.2, 10, ['#ffe2b8', '#ff9a4a'], { speed: 3, up: 1, size: 0.16, life: 0.4, gravity: 4 }); break;
      case 'land': this.hero.land(); P.burst(h.x, h.y + 0.1, 0, 14, ['#ffe2b8', '#ffc08a'], { speed: 4, up: 0.6, size: 0.18, life: 0.4, gravity: 3, boost: 1 }); break;
      case 'bloom': P.burst(h.x, h.y + 0.3, 0, 40, ['#ff7aa2', '#ffe1ea', '#ffe27a'], { speed: 7, up: 6, life: 0.9 }); this.hero.jump(); this.hero.flip = 1; break;
      case 'spark': P.burst(e.it.x, e.it.y, -0.2, 6, ['#ffdf70', '#fff6c9'], { speed: 3.4, up: 1, size: 0.12, life: 0.35, gravity: 0 }); break;
      case 'power': case 'heal': P.burst(h.x, h.y + 1, 0, 34, ['#8ff5e0', '#ffffff', '#ffd76a'], { speed: 6, up: 2, life: 0.8, gravity: 2 }); break;
      case 'smash': P.burst(...at(e.o), 60, ['#ff7a2e', '#ffe08a', '#6d4aa8', '#2a1748'], { speed: 13, up: 5, size: 0.34, life: 0.8, gravity: 20 }); this.shake = Math.max(this.shake, 0.35); break;
      case 'bellbreak': P.burst(h.x, h.y + 1, 0, 50, ['#8ff5e0', '#ffffff'], { speed: 9, up: 3, size: 0.2, life: 0.8 }); this.shake = 0.5; break;
      case 'hurt': P.burst(h.x, h.y + 0.9, -0.6, 50, ['#2a1748', '#6d4aa8', '#ff7a2e'], { speed: 9, up: 4, size: 0.34, life: 0.9, boost: 1 }); this.shake = 0.8; break;
      case 'comet': P.burst(h.x, h.y + 1, 0, 70, ['#ff4a8a', '#ffb25e', '#ffffff'], { speed: 12, up: 2, size: 0.26, life: 0.7, gravity: 0 }); this.shake = 0.4; break;
      case 'deck': P.burst(h.x, DECK + 0.1, 0, 16, ['#ffcf7a', '#fff6e6'], { speed: 5, up: 1.6, size: 0.15, life: 0.45, gravity: 6 }); break;
      case 'bump': P.burst(h.x + e.dir * 0.6, h.y + 0.9, 0, 14, ['#fff1dc', '#d8c4b8'], { speed: 3.5, up: 1.4, size: 0.15, life: 0.4, gravity: 9, boost: 1 }); this.shake = Math.max(this.shake, 0.14); break;
      case 'close': P.burst((h.x + e.o.x) / 2, 1.1, 0.4, 22, ['#4df0d0', '#ffffff'], { speed: 6, up: 1, size: 0.13, life: 0.45, gravity: 0 }); break;
      case 'kiteend': P.burst(h.x, h.y + 2.2, 0, 26, ['#ff8a7a', '#ffd34d', '#ffffff'], { speed: 5, up: 2, size: 0.2, life: 0.8, gravity: 3 }); break;
      case 'wind': P.burst(h.x, 1, 0, 80, ['#ffffff', '#ffd76a', '#ff9a4a'], { speed: 10, up: 4, size: 0.28, life: 1, gravity: 2 }); this.shake = 0.6; break;
      case 'over': P.burst(h.x, 1.4, 0, 60, ['#8a7a90', '#4a3a58'], { speed: 3, up: 3, size: 0.45, life: 1.7, gravity: -1, boost: 0.7 }); break;
    }
  }

  render(sim, dt, { menu, moving, shop = false, side = false }) {
    this.tick = (this.tick || 0) + 1;
    clock.value += dt;
    const h = sim.hero, s = sim.s, t = clock.value;
    const dead = sim.over;
    const speed = moving ? sim.speed : 0;
    const halos = TIERS[this.quality].glow ? null : this.halos;
    halos?.begin();
    this.world.update(s, dt, halos, menu);
    // on the title screen and in the shop you see the runner's shaded side, so lift it
    this.world.hemi.intensity *= 1 + 0.65 * this.menu;
    this.world.sun.intensity *= 1 - 0.2 * this.menu;
    this.hero.update(sim, dt, { idle: menu && !side, dead });
    this.hush.update(sim, dt, { idle: menu, dead });

    for (const o of sim.obstacles) {
      if (o.broken && o.kind !== 'ink') continue;
      // Tall things sink away once they are behind you. The camera would fly through them.
      const sink = TALL[o.kind] ? TALL[o.kind] * THREE.MathUtils.smoothstep(s - o.s, 0.7, 3.6) : 0;
      const m = this.place(o, (o.y ?? 0) - sink + (o.kind === 'wisp' ? Math.sin(t * 5 + o.id) * 0.14 : 0), s);
      if (o.kind === 'wisp') m.rotation.z = Math.sin(t * 2.6 + o.phase) * 0.2;
    }
    this.drawDecks(sim);
    let n = 0;
    for (const it of sim.items) {
      if (it.gone) continue;
      if (it.kind === 'spark') {
        if (halos && s - it.s > -70) halos.add(it.x, it.y, s - it.s, 0.3, 0.17, 0.03, 1);
        if (n < SPARKS) this.sparks.setMatrixAt(n++, m4.makeRotationY(t * 3.4 + it.s * 0.35).setPosition(it.x, it.y + Math.sin(t * 3 + it.s) * 0.05, s - it.s));
      } else if (it.kind === 'bloom') {
        this.place(it, 0, s).scale.setScalar(it.used ? 1.35 : 1 + Math.sin(t * 5) * 0.05);
      } else {
        const m = this.place(it, it.y + 0.15 + Math.sin(t * 3) * 0.12, s);
        m.rotation.y = t * 2.2;
        m.scale.setScalar(1.35);
      }
    }
    this.sparks.count = n;
    this.sparks.instanceMatrix.needsUpdate = true;
    for (const [id, m] of this.live) if (m.userData.seen !== this.tick) { m.visible = false; this.kinds[m.userData.kind].free.push(m); this.live.delete(id); }

    // embers shed by the hero
    if ((moving || shop) && !dead) {
      const w = this.wake;
      this.trail += dt * (sim.comet > 0 ? 150 : (h.rolling > 0 ? 70 : 34) * (w.rate ?? 1));
      while (this.trail > 1) {
        this.trail--;
        const comet = sim.comet > 0, plain = w.fall === undefined;
        const c = comet ? ['#ff4a8a', '#ffb25e', '#fff0c0'] : w.colours;
        const wide = comet ? 0.8 : shop ? 1.5 : plain ? 0.25 : 0.7;
        const size = (0.07 + Math.random() * 0.13) * (comet ? 1 : w.size ?? 1);
        this.particles.emit(h.x + (Math.random() - 0.5) * wide, h.y + 0.5 + Math.random() * 1.1, 0.4, (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.4, -speed * 0.45, c[Math.floor(Math.random() * c.length)], size, comet ? 0.5 : w.life ?? 0.5, comet ? -1.5 : w.fall ?? -1.5);
      }
    }
    if (halos) {
      const f = this.hero.power, hot = sim.comet > 0 || sim.charge >= 1;
      if (this.hero.root.visible && f > 0.04) halos.add(h.x, h.y + (h.rolling > 0 ? 0.6 : 1.55), 0.1, ...(hot ? [0.55, 0.12, 0.26] : this.hero.is.light).map((v) => v * f), 3 + (sim.comet > 0 ? 2.5 : 0));
      halos.end();
    }
    this.particles.update(dt, speed * dt);

    // camera
    this.menu = damp(this.menu, menu ? 1 : 0, menu ? 4 : 2.6, dt);
    const k = THREE.MathUtils.smoothstep(this.menu, 0, 1);
    this.shop = damp(this.shop, shop ? 1 : 0, 6, dt);
    this.side = damp(this.side, side ? 1 : 0, 5, dt);
    this.camX = damp(this.camX, h.x * 0.62, 9, dt);
    this.camY = damp(this.camY, Math.min(h.y, 3) * 0.42 + Math.max(0, h.y - 3) * 0.95, 6, dt);
    this.shake = damp(this.shake, 0, 6, dt);
    const q = calm ? 0 : this.shake;
    const wide = this.camera.aspect > 1.05;
    const a = k * Math.PI * ((wide ? 0.86 : 0.93) - this.side * 0.5); // swings from behind the hero round to the front
    const r = 6.7 - k * (wide ? 2.7 : 1.7) + this.shop * (wide ? 0.3 : 0.9);
    const cx = this.camX + Math.sin(a) * r, cz = Math.cos(a) * r;
    const cy = (3.85 + this.camY) * (1 - k) + (wide ? 1.45 : 1.9) * k;
    this.camera.position.set(cx + (Math.random() - 0.5) * q * 0.5, cy + (Math.random() - 0.5) * q * 0.5, cz);
    // on wide screens the title sits left, so aim the camera to put the hero right
    look.set(this.camX * 0.9, (1.5 + this.camY * 0.8 + this.hero.lift * 1.1) * (1 - k) + (wide ? 1.15 : 0.35) * k, -6.5 * (1 - k));
    if (wide) { const by = k * (1.15 + this.shop * 0.35); look.x -= Math.cos(a) * by; look.z += Math.sin(a) * by; }
    else look.y -= this.shop * 1.95; // on a phone the shelves cover the lower half
    this.camera.lookAt(look);
    this.camera.rotation.z -= calm ? 0 : h.lean * 0.0014;
    const boost = calm ? 0 : (sim.comet > 0 ? 17 : 0) + Math.max(0, speed - 15) * 0.42;
    this.fov = damp(this.fov, this.baseFov + (menu ? -8 : boost), 4, dt);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    if (halos) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    } else {
      this.glow.strength = damp(this.glow.strength, sim.comet > 0 ? 1.3 : 0.8, 4, dt);
      this.glow.render(this.scene, this.camera);
    }
  }

  landName(s) { return LANDS[this.world.landAt(s)].name; }
}
