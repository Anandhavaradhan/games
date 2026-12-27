// Walk-in places. The corner store, the jewellery shop and the nightclub are rooms built far
// to the west of the city (you are moved there through the door, like stepping inside); the
// rooftop bar is the real roof of the Altura hotel, reached by its street-level lift.
import * as THREE from 'three';
import { GeoBuilder, colorOf } from '../world/geo.js';
import { FLOORS } from '../world/cityBuilder.js';
import { Ped } from '../entities/ped.js';
import { randomLook } from '../entities/personModel.js';
import { mulberry32, pick, range, damp } from '../util.js';

const C = colorOf;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.userData.canvas = c;
  return t;
}

const tileTex = (a, b, n = 8) => canvasTex(256, 256, (x, w, h) => {
  const s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * s, j * s, s, s);
    x.strokeStyle = 'rgba(0,0,0,0.12)'; x.strokeRect(i * s + 0.5, j * s + 0.5, s - 1, s - 1);
  }
}, [1, 1]);

const productTex = (seed) => canvasTex(512, 256, (x, w, h) => {
  const r = mulberry32(seed);
  x.fillStyle = '#e9e6df'; x.fillRect(0, 0, w, h);
  const shelves = 4, sh = h / shelves;
  for (let s = 0; s < shelves; s++) {
    let px = 4;
    while (px < w - 8) {
      const pw = 10 + r() * 26, ph = sh * (0.45 + r() * 0.45);
      const hue = Math.floor(r() * 360);
      x.fillStyle = `hsl(${hue},${55 + r() * 35}%,${35 + r() * 30}%)`;
      x.fillRect(px, (s + 1) * sh - ph - 6, pw - 2, ph);
      x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(px + 2, (s + 1) * sh - ph * 0.7 - 6, pw - 6, ph * 0.22);
      px += pw;
    }
    x.fillStyle = '#9a9a9a'; x.fillRect(0, (s + 1) * sh - 6, w, 6);
  }
});

const fridgeTex = () => canvasTex(512, 256, (x, w, h) => {
  x.fillStyle = '#10161c'; x.fillRect(0, 0, w, h);
  const r = mulberry32(77);
  for (let s = 0; s < 5; s++) for (let k = 0; k < 28; k++) {
    const hue = pick(r, [0, 25, 50, 120, 200, 280, 330]);
    x.fillStyle = `hsl(${hue},80%,${45 + r() * 20}%)`;
    x.fillRect(6 + k * 18, 10 + s * 49, 12, 36);
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(8 + k * 18, 14 + s * 49, 3, 28);
  }
  x.fillStyle = 'rgba(200,230,255,0.12)'; x.fillRect(0, 0, w, h);
  for (let i = 1; i < 4; i++) { x.fillStyle = '#c8ccd0'; x.fillRect(i * w / 4 - 3, 0, 6, h); }
});

const bottleTex = () => canvasTex(512, 256, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2a1a40'); g.addColorStop(1, '#0c0a14');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const r = mulberry32(5);
  for (let s = 0; s < 3; s++) {
    x.fillStyle = 'rgba(255,190,120,0.9)'; x.fillRect(0, 78 + s * 84, w, 3);
    for (let k = 0; k < 34; k++) {
      const bx = 6 + k * 15, bh = 40 + r() * 22;
      x.fillStyle = `hsla(${pick(r, [20, 35, 45, 120, 190, 0, 300])},70%,${40 + r() * 25}%,0.95)`;
      x.fillRect(bx, 78 + s * 84 - bh, 9, bh);
      x.fillRect(bx + 3, 78 + s * 84 - bh - 10, 3, 10);
    }
  }
});

const ledTex = () => canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); });

/** a room far from the city with its own walls and light */
class Room {
  constructor(game, id, ox, oz, W, D, H) {
    this.g = game; this.id = id;
    this.ox = ox; this.oz = oz; this.W = W; this.D = D; this.H = H;
    this.group = new THREE.Group();
    this.group.visible = false;
    game.scene.add(this.group);
    this.peds = [];
    this.lights = [];
    this.built = false;
    this.ceiling = H;
    this.rng = mulberry32(id.length * 977);
  }
  get minX() { return this.ox - this.W / 2; }
  get maxX() { return this.ox + this.W / 2; }
  get minZ() { return this.oz - this.D / 2; }
  get maxZ() { return this.oz + this.D / 2; }

  shell(floorMat, wallCol, ceilCol) {
    const { minX, maxX, minZ, maxZ, H } = this;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.D), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set(this.ox, 0.01, this.oz); floor.receiveShadow = true;
    this.group.add(floor);
    const wb = new GeoBuilder();
    // inward-facing walls
    wb.wall(minX, minZ, maxX, minZ, 0, H, 0.25, 0.25, 0, 0, C(wallCol));
    wb.wall(maxX, minZ, maxX, maxZ, 0, H, 0.25, 0.25, 0, 0, C(wallCol));
    wb.wall(maxX, maxZ, minX, maxZ, 0, H, 0.25, 0.25, 0, 0, C(wallCol));
    wb.wall(minX, maxZ, minX, minZ, 0, H, 0.25, 0.25, 0, 0, C(wallCol));
    const walls = new THREE.Mesh(wb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    walls.receiveShadow = true;
    this.group.add(walls);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.D), new THREE.MeshStandardMaterial({ color: ceilCol, roughness: 0.95, side: THREE.DoubleSide }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(this.ox, H, this.oz); ceil.castShadow = true;
    this.group.add(ceil);
    // outer shell blocks the sun so the room is lit by its own lamps
    const shade = new THREE.Mesh(new THREE.BoxGeometry(this.W + 2, H + 2, this.D + 2), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, colorWrite: false }));
    shade.position.set(this.ox, H / 2, this.oz); shade.castShadow = true;
    this.group.add(shade);
    const w = this.g.world, t = 0.5;
    w.addBox(minX - t, maxX + t, minZ - t, minZ, H, { room: this.id });
    w.addBox(minX - t, maxX + t, maxZ, maxZ + t, H, { room: this.id });
    w.addBox(minX - t, minX, minZ, maxZ, H, { room: this.id });
    w.addBox(maxX, maxX + t, minZ, maxZ, H, { room: this.id });
  }
  block(minX, maxX, minZ, maxZ, h) { this.g.world.addBox(minX, maxX, minZ, maxZ, h, { room: this.id }); }
  lamp(x, y, z, color, intensity, dist) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6);
    l.position.set(x, y, z);
    l.userData.base = intensity;
    this.group.add(l);
    this.lights.push(l);
    return l;
  }
  /** camera ray inside the room: walls and ceiling */
  rayCam(t, dx, dy, dz, want) {
    let w = this.g.world.rayFraction(t.x, t.y, t.z, t.x + dx * want, t.y + dy * want, t.z + dz * want) * want;
    if (dy > 0) w = Math.min(w, (this.ceiling - 0.25 - t.y) / dy);
    return Math.max(0.6, w);
  }
  rayFraction(o, d, maxT) {
    let w = this.g.world.rayFraction(o.x, o.y, o.z, o.x + d.x * maxT, o.y + d.y * maxT, o.z + d.z * maxT) * maxT;
    if (d.y > 0) w = Math.min(w, (this.ceiling - o.y) / d.y);
    return w;
  }
  spawn(x, z, h, state, opts = {}) {
    const p = new Ped(this.g.scene, x, z, { look: opts.look || randomLook(this.rng), h, state, role: opts.role || 'civ', persistent: true });
    p.ai = { kind: 'room', home: { x, z, h, state }, ...opts.ai };
    p.roomRole = opts.roomRole || 'guest';
    this.peds.push(p);
    this.g.peds.push(p);
    return p;
  }
  populate() {}
  enter() {
    if (!this.built) { this.build(); this.built = true; }
    this.group.visible = true;
    this.populate();
    this.alarm = false;
  }
  leave() {
    this.group.visible = false;
    for (const p of this.peds) { const i = this.g.peds.indexOf(p); if (i >= 0) this.g.peds.splice(i, 1); p.dispose(); }
    this.peds = [];
  }
  /** people inside: hold position, react when something goes wrong */
  update(dt, time) {
    const g = this.g;
    const danger = this.alarm || (g.player.aiming && g.player.weapon === 'pistol');
    for (const p of this.peds) {
      if (p.dead || p.state === 'fall') { if (p.state === 'fall') { p.fallT -= dt; if (p.fallT <= 0 && p.onGround && !p.dead) p.state = 'idle'; } p.move(dt, g.world, 0, 0); continue; }
      const a = p.ai;
      if (p.roomRole === 'hostile') continue;
      if (danger && p.roomRole === 'guest') {
        // run to a corner away from the player and crouch there
        if (!a.hide) a.hide = { x: range(this.rng, this.minX + 1.5, this.maxX - 1.5), z: this.rng() < 0.5 ? this.minZ + 1.5 : this.maxZ - 1.5 };
        const dx = a.hide.x - p.x, dz = a.hide.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.6) { p.state = 'run'; p.move(dt, g.world, dx / d * 4.5, dz / d * 4.5, 8); p.face(dx, dz, dt); }
        else { p.state = 'sit'; p.move(dt, g.world, 0, 0); }
      } else if (p.roomRole === 'clerk' && a.handsUp > 0) {
        a.handsUp -= dt;
        p.state = 'handsup'; p.move(dt, g.world, 0, 0);
        p.face(g.player.ped.x - p.x, g.player.ped.z - p.z, dt, 6);
      } else {
        const hm = a.home;
        const dx = hm.x - p.x, dz = hm.z - p.z, d = Math.hypot(dx, dz);
        if (d > 0.4) { p.state = 'walk'; p.move(dt, g.world, dx / d * 1.4, dz / d * 1.4); p.face(dx, dz, dt); }
        else { p.state = a.anim ? a.anim(time, p) : hm.state; p.move(dt, g.world, 0, 0); p.h = damp(p.h, hm.h, 3, dt); }
      }
    }
    this.tick(dt, time);
  }
  tick() {}
}

// ---------------- the corner store ----------------
class Store extends Room {
  build() {
    const { minX, maxX, minZ, maxZ, ox, oz } = this;
    this.shell(new THREE.MeshStandardMaterial({ map: tileTex('#e8e4da', '#d6d1c4', 16), roughness: 0.35 }), 0xf2efe6, 0xf4f4f0);
    this.group.children[0].material.map.repeat.set(2, 2);
    const prod = new THREE.MeshStandardMaterial({ map: productTex(3), roughness: 0.7 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0xbfc4c8, roughness: 0.4, metalness: 0.6 });
    // three aisles of shelving
    for (let k = 0; k < 3; k++) {
      const x = minX + 4.5 + k * 3.2;
      const g = new THREE.BoxGeometry(0.9, 1.8, 6.5);
      const m = new THREE.Mesh(g, [prod, prod, shelfMat, shelfMat, shelfMat, shelfMat]);
      // BoxGeometry material order: +x, -x, +y, -y, +z, -z
      m.position.set(x, 0.9, oz - 0.5); m.castShadow = true; m.receiveShadow = true;
      this.group.add(m);
      this.block(x - 0.45, x + 0.45, oz - 3.75, oz + 2.75, 1.8);
    }
    // fridges along the back wall
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(this.W - 6, 2.2), new THREE.MeshStandardMaterial({ map: fridgeTex(), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0, roughness: 0.15, metalness: 0.2 }));
    fr.material.emissiveMap = fr.material.map; fr.material.emissiveIntensity = 0.55;
    fr.position.set(ox - 1, 1.15, minZ + 0.12);
    this.group.add(fr);
    const frBox = new THREE.Mesh(new THREE.BoxGeometry(this.W - 6, 2.5, 0.7), new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.5 }));
    frBox.position.set(ox - 1, 1.25, minZ - 0.28); this.group.add(frBox);
    this.block(minX, maxX, minZ, minZ + 0.6, 2.5);
    // counter with a register near the door (door on the south wall, east side)
    const cx = maxX - 2.6, cz = maxZ - 4.5;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 4.2), new THREE.MeshStandardMaterial({ color: 0x8c5a3c, roughness: 0.6 }));
    counter.position.set(cx, 0.52, cz); counter.castShadow = true; this.group.add(counter);
    this.block(cx - 0.5, cx + 0.5, cz - 2.1, cz + 2.1, 1.05);
    const reg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.4), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 }));
    reg.position.set(cx, 1.18, cz - 0.8); this.group.add(reg);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 3.6), new THREE.MeshStandardMaterial({ map: productTex(9), roughness: 0.6 }));
    rack.position.set(maxX - 0.3, 1.6, cz); this.group.add(rack);
    // fluorescent ceiling panels
    const panel = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf4fbff, emissiveIntensity: 1.6 });
    for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) {
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 2.4), panel);
      pm.rotation.x = Math.PI / 2; pm.position.set(minX + 3 + k * 3, this.H - 0.02, oz - 2 + j * 4); this.group.add(pm);
    }
    this.lamp(ox - 2, this.H - 0.4, oz - 1, 0xf2f6ff, 14, 16);
    this.lamp(ox + 3, this.H - 0.4, oz + 2, 0xf2f6ff, 12, 14);
    // glass front door with an OPEN sign
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.4), new THREE.MeshStandardMaterial({ color: 0xa8d4e6, emissive: 0x6c8a99, emissiveIntensity: 0.6, roughness: 0.05 }));
    door.position.set(maxX - 5.5, 1.2, maxZ - 0.05); door.rotation.y = Math.PI; this.group.add(door);
    const open = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.4), new THREE.MeshBasicMaterial({ map: canvasTex(256, 96, (x, w, h) => { x.fillStyle = '#100'; x.fillRect(0, 0, w, h); x.font = 'bold 64px Arial'; x.fillStyle = '#ff3b3b'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#f00'; x.shadowBlur = 14; x.fillText('OPEN', w / 2, h / 2); }) }));
    open.position.set(maxX - 3.6, 2.0, maxZ - 0.06); open.rotation.y = Math.PI; this.group.add(open);
    this.entry = { x: maxX - 5.5, z: maxZ - 1.2, h: Math.PI };
    this.exitPt = { x: maxX - 5.5, z: maxZ - 0.9 };
    this.registerPt = { x: cx - 1.2, z: cz };
  }
  populate() {
    const cx = this.maxX - 1.6, cz = this.maxZ - 4.5;
    this.clerk = this.spawn(cx, cz, -Math.PI / 2, 'idle', { roomRole: 'clerk', look: { skin: 0x9c6644, hair: 0x1b1410, shirt: 0xd94f3d, pants: 0x2b3a55, shoes: 0x222222, female: false, hairStyle: 'short', build: 1.05, height: 1.0, shorts: false, cap: 0 } });
    this.clerk.ai.handsUp = 0;
    for (let k = 0; k < 2 + Math.floor(this.rng() * 2); k++) this.spawn(this.minX + 3 + k * 3.2, this.oz - 1 + range(this.rng, -2, 2), Math.PI / 2, 'phone');
  }
}

// ---------------- the jewellery shop ----------------
class Jewel extends Room {
  build() {
    const { minX, maxX, minZ, maxZ, ox, oz } = this;
    const floor = canvasTex(256, 256, (x, w, h) => {
      for (let i = 0; i < 16; i++) { x.fillStyle = `hsl(25,${35 + (i % 3) * 5}%,${22 + (i * 7) % 10}%)`; x.fillRect(0, i * 16, w, 16); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, i * 16, w, 1); }
    }, [3, 3]);
    this.shell(new THREE.MeshStandardMaterial({ map: floor, roughness: 0.3 }), 0xeee3cf, 0xf7f1e6);
    this.cases = [];
    const glass = new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.25, roughness: 0.02, metalness: 0.1, depthWrite: false });
    const baseM = new THREE.MeshStandardMaterial({ color: 0x2b2019, roughness: 0.4 });
    const velvet = new THREE.MeshStandardMaterial({ color: 0x1a2340, roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: 1, roughness: 0.2, emissive: 0x3a2a00 });
    const gem = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.2, roughness: 0, emissive: 0x99ccff, emissiveIntensity: 0.6 });
    const ring = new THREE.TorusGeometry(0.06, 0.015, 6, 12);
    const stone = new THREE.OctahedronGeometry(0.035);
    for (let k = 0; k < 6; k++) {
      const x = minX + 3.5 + (k % 3) * 5, z = k < 3 ? oz - 2 : oz + 1.8;
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 1.1), baseM); base.position.set(x, 0.45, z); base.castShadow = true; this.group.add(base);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 1.1), velvet); top.position.set(x, 0.91, z); this.group.add(top);
      const g = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 1.1), glass); g.position.set(x, 1.14, z); this.group.add(g);
      const items = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const r = new THREE.Mesh(ring, gold); r.position.set(x - 1.1 + (i % 5) * 0.55, 0.98, z - 0.25 + Math.floor(i / 5) * 0.5); r.rotation.x = -1.2; items.add(r);
        const s = new THREE.Mesh(stone, gem); s.position.copy(r.position).add(new THREE.Vector3(0, 0.07, 0.02)); items.add(s);
      }
      this.group.add(items);
      this.block(x - 1.3, x + 1.3, z - 0.55, z + 0.55, 1.4);
      this.cases.push({ x, z, glass: g, items, broken: false });
    }
    // back wall: necklaces on busts, brand panel
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.2), new THREE.MeshBasicMaterial({ map: canvasTex(512, 96, (x, w, h) => { x.fillStyle = '#1b1410'; x.fillRect(0, 0, w, h); x.fillStyle = '#e6c27a'; x.font = '600 52px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('HALDEN & PIERCE', w / 2, h / 2 + 2); }) }));
    panel.position.set(ox, 2.7, minZ + 0.05); this.group.add(panel);
    for (let k = 0; k < 5; k++) {
      const bust = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.55, 12), velvet); bust.position.set(ox - 4 + k * 2, 1.55, minZ + 0.6); this.group.add(bust);
      const neck = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 24), gold); neck.position.set(ox - 4 + k * 2, 1.7, minZ + 0.72); neck.rotation.x = 1.3; this.group.add(neck);
    }
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(11, 1.3, 0.8), baseM); shelf.position.set(ox, 0.65, minZ + 0.6); this.group.add(shelf);
    this.block(ox - 5.5, ox + 5.5, minZ, minZ + 1.0, 1.3);
    // warm spot lights
    for (let k = 0; k < 3; k++) this.lamp(minX + 3.5 + k * 5, this.H - 0.3, oz, 0xfff0d6, 10, 9);
    this.lamp(ox, this.H - 0.3, minZ + 2, 0xfff0d6, 8, 8);
    const spots = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dd, emissiveIntensity: 2 });
    for (let k = 0; k < 8; k++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), spots); s.rotation.x = Math.PI / 2; s.position.set(minX + 2 + k * 2, this.H - 0.02, oz); this.group.add(s); }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.4), new THREE.MeshStandardMaterial({ color: 0xa8d4e6, emissive: 0x6c8a99, emissiveIntensity: 0.6, roughness: 0.05 }));
    door.position.set(ox, 1.2, maxZ - 0.05); door.rotation.y = Math.PI; this.group.add(door);
    this.entry = { x: ox, z: maxZ - 1.3, h: Math.PI };
    this.exitPt = { x: ox, z: maxZ - 0.9 };
  }
  populate() {
    this.clerk = this.spawn(this.ox + 2, this.minZ + 1.6, 0, 'idle', { roomRole: 'clerk', look: { skin: 0xf1c7a5, hair: 0xc9a86a, shirt: 0x111111, pants: 0x111111, shoes: 0x111111, female: true, hairStyle: 'long', build: 0.95, height: 0.98, shorts: false, cap: 0 } });
    this.clerk.ai.handsUp = 0;
    this.guard = this.spawn(this.maxX - 1.4, this.maxZ - 2.2, -Math.PI / 2, 'idle', { roomRole: 'guard', look: { skin: 0x7a4b2e, hair: 0x1b1410, shirt: 0x2b3a55, pants: 0x1c1c1c, shoes: 0x111111, female: false, hairStyle: 'buzz', build: 1.2, height: 1.04, shorts: false, cap: 0 } });
    for (let k = 0; k < 2; k++) this.spawn(this.minX + 3.5 + k * 5, this.oz - 0.1, k ? 0 : Math.PI, 'talk');
    for (const c of this.cases) if (c.broken && this.g.time - c.brokenAt > 600) { c.broken = false; c.glass.visible = true; c.items.visible = true; }
  }
}

// ---------------- the nightclub ----------------
class Club extends Room {
  build() {
    const { minX, maxX, minZ, maxZ, ox, oz } = this;
    const floor = new THREE.MeshStandardMaterial({ color: 0x18161c, roughness: 0.35, metalness: 0.2 });
    this.shell(floor, 0x141218, 0x0b0a0e);
    // LED dance floor
    const nx = 12, nz = 9, s = 1.0;
    this.tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(s * 0.96, 0.06, s * 0.96), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 0.2 }), nx * nz);
    this.tiles.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vColor * 1.6;'); };
    this.tiles.material.vertexColors = false;
    const m4 = new THREE.Matrix4();
    this.floorC = { x: ox - 1, z: oz + 1 };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      m4.makeTranslation(this.floorC.x - (nx / 2) * s + (i + 0.5) * s, 0.04, this.floorC.z - (nz / 2) * s + (j + 0.5) * s);
      this.tiles.setMatrixAt(i * nz + j, m4);
      this.tiles.setColorAt(i * nz + j, new THREE.Color(0xff00aa));
    }
    this.tiles.receiveShadow = true;
    this.group.add(this.tiles);
    this.nx = nx; this.nz = nz;
    // stage and DJ booth on the north wall
    const stage = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 4), new THREE.MeshStandardMaterial({ color: 0x222026, roughness: 0.6 }));
    stage.position.set(ox - 1, 0.4, minZ + 2); this.group.add(stage);
    this.block(ox - 6, ox + 4, minZ, minZ + 4, 0.8);
    const booth = new THREE.Mesh(new THREE.BoxGeometry(3, 1.1, 1), new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.3, metalness: 0.4 }));
    booth.position.set(ox - 1, 1.35, minZ + 2.6); this.group.add(booth);
    for (const sx of [-5.5, 3.5]) { const sp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3, 1.2), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.7 })); sp.position.set(ox + sx, 2.3, minZ + 1.2); this.group.add(sp); }
    // LED wall behind the DJ
    this.led = ledTex();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.5), new THREE.MeshBasicMaterial({ map: this.led, toneMapped: false }));
    wall.position.set(ox - 1, 3.6, minZ + 0.06); this.group.add(wall);
    // bar along the east wall with backlit bottles
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 12), new THREE.MeshStandardMaterial({ color: 0x2a1f2e, roughness: 0.3, metalness: 0.3 }));
    bar.position.set(maxX - 3.2, 0.55, oz + 1); this.group.add(bar);
    this.block(maxX - 3.75, maxX - 2.65, oz - 5, oz + 7, 1.1);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.05, 12), new THREE.MeshBasicMaterial({ color: 0xff3fd0 }));
    strip.position.set(maxX - 3.2, 1.08, oz + 1); this.group.add(strip);
    const bottles = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: bottleTex() }));
    bottles.position.set(maxX - 0.06, 2.1, oz + 1); bottles.rotation.y = -Math.PI / 2; this.group.add(bottles);
    // booths on the west wall
    const sofa = new THREE.MeshStandardMaterial({ color: 0x5a1430, roughness: 0.8 });
    for (let k = 0; k < 4; k++) {
      const z = minZ + 6 + k * 4;
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 3), sofa); b.position.set(minX + 0.8, 0.45, z); this.group.add(b);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.75, 16), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.6, roughness: 0.3 })); t.position.set(minX + 2.2, 0.38, z); this.group.add(t);
      this.block(minX, minX + 1.4, z - 1.5, z + 1.5, 0.9);
    }
    // moving coloured lights and lasers
    this.movers = [];
    for (const [k, col] of [[0, 0xff2fd0], [1, 0x2fd8ff], [2, 0x8a5cff], [3, 0xffb030]]) {
      const sl = new THREE.SpotLight(col, 0, 26, 0.32, 0.5, 1.3);
      sl.position.set(this.floorC.x - 5 + k * 3.4, this.H - 0.3, this.floorC.z - 2);
      sl.target.position.set(this.floorC.x, 0, this.floorC.z);
      this.group.add(sl, sl.target);
      this.movers.push(sl);
      sl.userData.base = 60;
      this.lights.push(sl);
    }
    const lz = [];
    for (let k = 0; k < 14; k++) lz.push(0, 0, 0, 0, 0, 0);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lz, 3));
    this.lasers = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x40ff90, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.group.add(this.lasers);
    this.lamp(maxX - 3, 3, oz + 1, 0xff70c0, 6, 12);
    this.lamp(ox, 4, maxZ - 3, 0x5060ff, 5, 14);
    this.entry = { x: ox + 6, z: maxZ - 1.4, h: Math.PI };
    this.exitPt = { x: ox + 6, z: maxZ - 0.9 };
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff3fd0, emissiveIntensity: 0.15 }));
    door.position.set(ox + 6, 1.3, maxZ - 0.05); door.rotation.y = Math.PI; this.group.add(door);
  }
  populate() {
    const r = this.rng;
    const fc = this.floorC;
    for (let k = 0; k < 26; k++) this.spawn(fc.x + range(r, -5.3, 5.3), fc.z + range(r, -4, 4), range(r, 0, Math.PI * 2), 'dance', { ai: { phase: r() * 10 } });
    for (let k = 0; k < 6; k++) this.spawn(this.maxX - 4.4, this.oz - 4 + k * 2, Math.PI / 2, k % 2 ? 'talk' : 'phone');
    this.spawn(this.maxX - 2, this.oz + 1, -Math.PI / 2, 'idle', { roomRole: 'staff' });
    for (let k = 0; k < 4; k++) this.spawn(this.minX + 2, this.minZ + 5 + k * 4, -Math.PI / 2, 'sit');
    this.dj = this.spawn(this.ox - 1, this.minZ + 1.6, 0, 'dance', { roomRole: 'staff' });
    this.dj.pos.y = 0.8;
    this.bouncer = this.spawn(this.ox + 4.5, this.maxZ - 2, Math.PI, 'idle', { roomRole: 'guard', look: { skin: 0x5a3520, hair: 0x1b1410, shirt: 0x111111, pants: 0x111111, shoes: 0x111111, female: false, hairStyle: 'buzz', build: 1.3, height: 1.06, shorts: false, cap: 0 } });
  }
  tick(dt, time) {
    const t = performance.now() / 1000;
    const beat = (t * 2.1) % 1;
    const c = new THREE.Color();
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) {
      const v = Math.sin(i * 0.9 + t * 3) + Math.cos(j * 1.1 - t * 2.3) + Math.sin((i + j) * 0.5 + t * 1.3);
      c.setHSL(((v * 0.12 + t * 0.07) % 1 + 1) % 1, 0.9, 0.18 + (1 - beat) * 0.22 * ((i + j + Math.floor(t * 4)) % 2));
      this.tiles.setColorAt(i * this.nz + j, c);
    }
    this.tiles.instanceColor.needsUpdate = true;
    this.movers.forEach((sl, k) => {
      sl.target.position.set(this.floorC.x + Math.sin(t * (0.7 + k * 0.23) + k) * 5, 0, this.floorC.z + Math.cos(t * (0.5 + k * 0.31) + k * 2) * 4);
      sl.intensity = sl.userData.base * (0.6 + 0.4 * (1 - beat));
    });
    const p = this.lasers.geometry.attributes.position;
    for (let k = 0; k < 14; k++) {
      const a = t * 0.8 + k * 0.45, sx = this.ox - 1 + (k % 2 ? -3 : 3), sz = this.minZ + 1;
      p.setXYZ(k * 2, sx, 5.5, sz);
      p.setXYZ(k * 2 + 1, sx + Math.sin(a) * 14, 0.5 + Math.abs(Math.sin(a * 1.7)) * 2, sz + 10 + Math.cos(a) * 6);
    }
    p.needsUpdate = true;
    this.lasers.material.color.setHSL((t * 0.05) % 1, 1, 0.55);
    // LED wall: equaliser bars
    const cv = this.led.userData.canvas, x = cv.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 0, cv.width, cv.height);
    for (let k = 0; k < 24; k++) {
      const hgt = (0.2 + 0.8 * Math.abs(Math.sin(t * 3 + k * 0.7) * Math.cos(t * 1.3 + k * 0.21))) * (1 - beat * 0.4) * cv.height;
      x.fillStyle = `hsl(${(k * 12 + t * 40) % 360},90%,55%)`;
      x.fillRect(k * 10 + 8, cv.height - hgt, 7, hgt);
    }
    x.font = 'bold 30px Arial'; x.fillStyle = 'rgba(255,255,255,0.85)'; x.textAlign = 'center'; x.fillText('VOLTA', cv.width / 2, 34);
    this.led.needsUpdate = true;
    // dancers move with their own rhythm
    for (const p2 of this.peds) if (p2.ai.home.state === 'dance' && !this.alarm) p2.h += Math.sin(t * 0.7 + p2.id) * dt * 0.6;
  }
}

/** all walk-in places, with the doors in the city that lead to them */
export class Interiors {
  constructor(game) {
    this.g = game;
    this.rooms = {
      store: new Store(game, 'store', -2000, 0, 14, 11, 3.4),
      jewel: new Jewel(game, 'jewel', -2100, 0, 16, 10, 3.6),
      club: new Club(game, 'club', -2200, 0, 30, 22, 7),
    };
    this.doors = game.city.doors;
    this.current = null;
    // the rooftop bar is a real roof
    const roof = game.city.roofs.find((r) => r.id === 'rooftop');
    this.roof = roof;
    if (roof) {
      FLOORS.push(roof);
      const w = game.world, y = roof.y + 1.1, t = 0.3;
      w.addBox(roof.minX - t, roof.maxX + t, roof.minZ - t, roof.minZ, y, { parapet: true });
      w.addBox(roof.minX - t, roof.maxX + t, roof.maxZ, roof.maxZ + t, y, { parapet: true });
      w.addBox(roof.minX - t, roof.minX, roof.minZ, roof.maxZ, y, { parapet: true });
      w.addBox(roof.maxX, roof.maxX + t, roof.minZ, roof.maxZ, y, { parapet: true });
      const cx = (roof.minX + roof.maxX) / 2;
      w.addBox(cx - 7, cx + 7, roof.minZ + 3.6, roof.minZ + 5.6, roof.y + 1.1, { parapet: true }); // bar counter
      this.roofExit = { x: roof.maxX - 3, z: roof.maxZ - 3, h: 0 };
      // lift kiosk on the roof
      const k = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.8 }));
      k.position.set(roof.maxX - 2, roof.y + 1.5, roof.maxZ - 1.4); k.castShadow = true;
      game.scene.add(k);
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.3), new THREE.MeshStandardMaterial({ color: 0x8a8f94, metalness: 0.8, roughness: 0.3 }));
      dm.position.set(roof.maxX - 2, roof.y + 1.15, roof.maxZ - 2.92); dm.rotation.y = Math.PI; game.scene.add(dm);
      w.addBox(roof.maxX - 3.5, roof.maxX - 0.5, roof.maxZ - 2.9, roof.maxZ, roof.y + 3);
      this.roofExit = { x: roof.maxX - 2, z: roof.maxZ - 3.6 };
      this.roofPeds = [];
    }
  }

  /** markers the HUD and world draw: city doors when outside, the exit when inside */
  markers() {
    if (this.current) return [{ x: this.current.exitPt.x, z: this.current.exitPt.z, y: 0, label: 'Leave' }];
    const out = this.doors.map((d) => ({ x: d.x, z: d.z, y: 0.15, label: d.label, id: d.id }));
    if (this.roof) out.push({ x: this.roofExit.x, z: this.roofExit.z, y: this.roof.y, label: 'Lift down', id: 'roofexit' });
    return out;
  }

  /** E pressed on foot: go through a door if one is close. Returns true if used */
  tryUse(player) {
    const p = player.ped;
    if (this.current) {
      const e = this.current.exitPt;
      if (Math.hypot(p.x - e.x, p.z - e.z) < 2.2) { this.exit(); return true; }
      return false;
    }
    for (const d of this.doors) {
      if (Math.hypot(p.x - d.x, p.z - d.z) < 2.4 && Math.abs(p.pos.y - 0.15) < 2) { this.enter(d); return true; }
    }
    if (this.roof && Math.hypot(p.x - this.roofExit.x, p.z - this.roofExit.z) < 2.4 && p.pos.y > this.roof.y - 2) {
      const d = this.doors.find((q) => q.id === 'rooftop');
      this.teleport(d.x, d.z + 1.2, 0, 0.15);
      this.leaveRoof();
      return true;
    }
    return false;
  }

  nearDoor(player) {
    const p = player.ped;
    if (player.vehicle) return null;
    for (const m of this.markers()) if (Math.hypot(p.x - m.x, p.z - m.z) < 2.4 && Math.abs(p.pos.y - m.y) < 2) return m;
    return null;
  }

  teleport(x, z, h, y) {
    const p = this.g.player.ped;
    p.pos.set(x, y, z); p.vel.set(0, 0, 0); p.h = h; p.onGround = true; p.vy = 0;
    this.g.camRig && this.g.camRig.snap(h);
    this.g.hud && this.g.hud.fade();
  }

  enter(door) {
    const g = this.g;
    if (door.id === 'rooftop') {
      const r = this.roof;
      this.teleport(r.maxX - 2, r.maxZ - 5, Math.PI, r.y);
      this.enterRoof();
      g.hud && g.hud.toast('Altura rooftop bar');
      return;
    }
    const room = this.rooms[door.id];
    if (!room) return;
    if (door.id === 'club' && g.env.hours > 4 && g.env.hours < 20) { g.hud && g.hud.toast('Volta opens at 8 PM'); return; }
    room.enter();
    this.current = room;
    this.door = door;
    g.inInterior = room;
    room.door = door;
    room.outside = { x: door.x, z: door.z };
    g.cityVisible(false);
    this.teleport(room.entry.x, room.entry.z, room.entry.h, 0.02);
    g.audio && g.audio.setInterior(door.id);
    g.hud && g.hud.toast(door.label);
    g.onEnterRoom && g.onEnterRoom(door.id, room);
  }

  exit() {
    const g = this.g, room = this.current, d = this.door;
    room.leave();
    this.current = null;
    g.inInterior = null;
    g.cityVisible(true);
    // step out onto the pavement facing away from the door
    const ox = d.x - Math.sin(d.h) * 1.4, oz = d.z - Math.cos(d.h) * 1.4;
    this.teleport(ox, oz, d.h + Math.PI, 0.15);
    g.audio && g.audio.setInterior(null);
    g.onLeaveRoom && g.onLeaveRoom(d.id, room);
  }

  enterRoof() {
    const g = this.g, r = this.roof, rng = mulberry32(Math.floor(g.time));
    if (this.roofPeds.length) return;
    const night = g.env.night > 0.5;
    const cx = (r.minX + r.maxX) / 2;
    const add = (x, z, h, state) => {
      const p = new Ped(g.scene, x, z, { rng, h, state });
      p.persistent = true;
      p.ai = { kind: 'scene', spot: { x, z, h, state, party: true }, base: state, wanderT: 1e9 };
      this.roofPeds.push(p);
      g.pedsMgr.add(p);
    };
    add(cx, r.minZ + 2.6, 0, 'idle'); // bartender
    for (let k = 0; k < 6; k++) add(cx - 6 + k * 2.4, r.minZ + 6.4, Math.PI, k % 2 ? 'talk' : 'phone');
    for (let z = r.minZ + 12; z < r.maxZ - 6; z += 9) for (const x of [r.minX + 5, r.maxX - 5]) add(x, z, x < cx ? Math.PI / 2 : -Math.PI / 2, night ? 'talk' : 'sit');
    for (let k = 0; k < (night ? 14 : 4); k++) add(cx + range(rng, -6, 6), range(rng, r.minZ + 12, r.maxZ - 10), rng() * 6.28, night ? 'dance' : 'talk');
    g.audio && g.audio.setInterior('roof');
    this.onRoof = true;
  }
  leaveRoof() {
    const g = this.g;
    for (const p of this.roofPeds) g.pedsMgr.remove(p);
    this.roofPeds = [];
    this.onRoof = false;
    g.audio && g.audio.setInterior(null);
  }

  update(dt, time) {
    if (this.current) this.current.update(dt, time);
    // walked or fell off the roof some other way
    if (this.onRoof && this.g.player.ped.pos.y < this.roof.y - 3) this.leaveRoof();
  }
}
