// The game: renderer, city, every system, and the main loop that ties them together.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GradeShader, LensShader } from '../core/grade.js';
import { buildRoadGraph, buildCity as planCity, StaticWorld, PLACES, WORLD, findPath, nearestNode, SHORE_X } from '../world/map.js';
import { buildCity as buildScene, groundHeight } from '../world/cityBuilder.js';
import { setAnisotropy } from '../world/textures.js';
import { collideStatic, collidePair } from '../entities/vehiclePhysics.js';
import { Ped } from '../entities/ped.js';
import { loadHumans, disableGarmentRecolor } from '../entities/humanModel.js';
import { unseatDriver } from '../ai/traffic.js';
import { Environment } from '../core/environment.js';
import { Effects } from '../core/effects.js';
import { CameraRig } from '../core/camera.js';
import { Input } from '../ui/input.js';
import { TouchUI } from '../ui/touch.js';
import { Player } from './player.js';
import { Traffic } from '../ai/traffic.js';
import { Peds } from '../ai/peds.js';
import { Police } from '../ai/police.js';
import { Combat } from './combat.js';
import { Interiors } from './interiors.js';
import { Activities, RACE } from './activities.js';
import { Missions, STORY } from './missions.js';
import { Cine } from './cine.js';
import { Audio } from '../audio/audio.js';
import { HUD } from '../ui/hud.js';
import { Phone } from '../ui/phone.js';
import { clamp, lerp } from '../util.js';

export const QUALITY = {
  // ocean: size of the sea's mirror image (0 = plain sea); envCube: size of the live reflection capture of the street (0 = sky only)
  low: { name: 'low', people: 3, peopleDist: 28, pr: 0.75, shadows: 0, shadowRange: 0, traffic: 14, peds: 22, aniso: 2, fogMul: 1.3, bloom: false, msaa: 0, flare: false, ocean: 0, envCube: 0, clouds: false, grade: false },
  medium: { name: 'medium', people: 8, peopleDist: 40, pr: 1, shadows: 1024, shadowRange: 90, traffic: 20, peds: 34, aniso: 4, fogMul: 1.1, bloom: false, msaa: 0, flare: true, ocean: 0, envCube: 0, clouds: true, grade: false },
  high: { name: 'high', people: 14, peopleDist: 55, pr: 1.5, shadows: 2048, shadowRange: 130, traffic: 26, peds: 46, aniso: 8, fogMul: 1, bloom: true, msaa: 4, flare: true, ocean: 512, envCube: 128, clouds: true, grade: true },
  ultra: { name: 'ultra', people: 22, peopleDist: 70, pr: 2, shadows: 4096, shadowRange: 170, traffic: 32, peds: 60, aniso: 16, fogMul: 1, bloom: true, msaa: 4, flare: true, ocean: 1024, envCube: 256, clouds: true, grade: true },
};

const SAVE_KEY = 'marisol-save-v1';
const ATTRACT = { x: 400, z: -40 };
const NO_INPUT = { moveX: 0, moveY: 0, steer: 0, throttle: 0, brake: 0, handbrake: 0, lookX: 0, lookY: 0, wheel: 0 };
const SETTINGS_KEY = 'marisol-settings-v2'; // v2: higher default graphics with automatic resolution
const _v = new THREE.Vector3();
const _sphere = new THREE.Sphere(new THREE.Vector3(), 3);

export function loadSettings(touch) {
  const def = { quality: touch ? 'high' : 'ultra', volume: 0.8, music: 0.55, sens: 1, touchScale: 1, invertY: false, fps: false };
  try { return { ...def, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return def; }
}

export class Game {
  constructor(canvas, uiRoot, { touch = false, onProgress = () => {} } = {}) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.isTouch = touch;
    this.settings = loadSettings(touch);
    const q = (this.quality = { ...(QUALITY[this.settings.quality] || QUALITY.high) });
    setAnisotropy(q.aniso);

    // ---- renderer ----
    onProgress('Starting the renderer');
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !q.bloom && q.name !== 'low', powerPreference: 'high-performance', stencil: false }));
    r.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
    r.setSize(innerWidth, innerHeight, false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.7;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = q.shadows > 0;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 9000);
    this.frustum = new THREE.Frustum();
    this._pm = new THREE.Matrix4();

    // ---- the city ----
    onProgress('Laying out Marisol Bay');
    this.graph = buildRoadGraph();
    this.city = planCity(1337);
    this.world = new StaticWorld(this.city);
    onProgress('Building streets and towers');
    const built = buildScene(this.scene, this.city, this.graph, q);
    this.cityGroup = built.group;
    this.dyn = built.dyn;
    this.partySpots = this.city.partySpots || [];

    // ---- state ----
    this.money = 250;
    this.time = 0;
    this.realTime = 0;
    this.paused = false;
    this.cutscene = false;
    this.inInterior = null;
    this.focus = new THREE.Vector3(PLACES.start.x, 0, PLACES.start.z);
    this.vehicles = [];
    this.peds = [];
    this.nearPeds = [];
    this.playerVehicle = null;
    this.partyNear = 0;
    this.dangers = [];
    this.promptText = '';
    this.respawning = false;

    // ---- systems ----
    onProgress('Lighting the sky');
    this.env = new Environment(r, this.scene, q);
    this.effects = new Effects(this.scene);
    this.camRig = new CameraRig(this.camera, this);
    this.touch = new TouchUI(uiRoot);
    this.touch.setActive(touch);
    this.input = new Input(canvas, this.touch);
    onProgress('Filling the streets');
    this.player = new Player(this, PLACES.start.x, PLACES.start.z, Math.PI / 2);
    this.traffic = new Traffic(this);
    this.pedsMgr = new Peds(this);
    this.police = new Police(this);
    this.combat = new Combat(this);
    this.interiors = new Interiors(this);
    this.activities = new Activities(this);
    this.missions = new Missions(this);
    this.cine = new Cine(this);
    this.audio = new Audio();
    this.hud = new HUD(uiRoot, this);
    this.phone = new Phone(uiRoot, this);
    this.markers = this.buildMarkers();
    // the player's headlights: one spot light that is always in the scene (so switching it on never recompiles shaders)
    this.headlight = new THREE.SpotLight(0xfff1dc, 0, 75, 0.48, 0.55, 1.6);
    this.headlight.castShadow = false;
    this.scene.add(this.headlight, this.headlight.target);
    this.camRig.snap(Math.PI / 2);
    // detailed people load in the background; until then (or if they can't load) the simple figures stay
    loadHumans().then((ok) => { this.humansReady = ok; this.peopleT = 0; this._shaderChecks = 0; });

    // ---- post ----
    this.composer = null;
    if (q.bloom) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: q.msaa });
      const c = (this.composer = new EffectComposer(r, rt));
      c.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.55, 0.92);
      c.addPass(this.bloom);
      if (q.grade) { this.gradePass = new ShaderPass(GradeShader); c.addPass(this.gradePass); }
      c.addPass(new OutputPass());
      if (q.grade) { this.lensPass = new ShaderPass(LensShader); c.addPass(this.lensPass); }
    }
    if (!this.lensPass) {
      // without post-processing, a soft CSS vignette still gives the lens fall-off
      const vg = document.createElement('div');
      vg.className = 'lens-vignette';
      uiRoot.prepend(vg);
    }

    this.load();
    this.applySettings();
    addEventListener('resize', () => this.resize());
    this.resize();
    // keys that still work while the phone is open
    addEventListener('keydown', (e) => {
      if (this.phone.open && ['Escape', 'Tab', 'KeyP', 'KeyM'].includes(e.code)) { e.preventDefault(); this.phone.toggle(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('pagehide', () => this.save());
    this.fpsEl = document.createElement('div');
    this.fpsEl.id = 'fps';
    uiRoot.appendChild(this.fpsEl);
    this.fpsAcc = 0; this.fpsN = 0;
  }

  // ======================= helpers the systems call =======================
  addVehicle(v) { if (!this.vehicles.includes(v)) this.vehicles.push(v); return v; }
  removeVehicle(v) {
    if (!v || v === this.player.vehicle) return;
    const i = this.vehicles.indexOf(v);
    if (i >= 0) this.vehicles.splice(i, 1);
    if (v.driverModel) unseatDriver(v);
    v.dispose();
    v.removed = true;
  }
  spawnPed(x, z, look) {
    const p = new Ped(this.scene, x, z, { look, rng: Math.random });
    p.ai = { kind: 'flee', fleeT: 8, fromX: x, fromZ: z };
    this.pedsMgr.add(p);
    return p;
  }
  groundAt(x, z) { return groundHeight(x, z); }
  isVisible(x, z, y = 1.5, r = 3) {
    if (this.inInterior) return false;
    _sphere.center.set(x, y, z); _sphere.radius = r;
    return this.frustum.intersectsSphere(_sphere);
  }
  cityVisible(on) {
    this.cityGroup.visible = on;
    this.env.sky.visible = on;
    this.env.stars.visible = on;
    this.env.moonSprite.visible = on;
    if (this.env.flare) this.env.flareLight.visible = on;
    for (const v of this.vehicles) v.model.root.visible = on;
    for (const p of this.peds) if (!p.roomRole && p !== this.player.ped && !p.vehicle) p.model.group.visible = on;
    this.scene.background = on ? null : new THREE.Color(0x050506);
  }
  policeTarget() {
    const pl = this.player;
    if (!this.inInterior) return pl;
    const o = this.inInterior.outside;
    return { x: o.x, z: o.z, vehicle: null, ped: { speedNow: 0, vel: { x: 0, z: 0 } } };
  }

  /** something scary happened: people nearby run; police may see or hear of it */
  crimeAt(x, z, sev, type, noise = 25, force = false) {
    let wx = x, wz = z;
    if (this.inInterior && this.inInterior.outside) { wx = this.inInterior.outside.x; wz = this.inInterior.outside.z; }
    this.dangers.push({ x, z, t: this.time, r: Math.max(noise, 12), crime: sev, type });
    if (this.dangers.length > 24) this.dangers.shift();
    if (type === 'crash' || type === 'hit' || type === 'ram') this.police.noteCrash();
    if (sev <= 0) return;
    this.police.lastType = type;
    this.player.lastCrimeT = this.time;
    const pol = this.police;
    let witnessed = force;
    if (!witnessed && !this.inInterior) {
      for (const u of pol.units) if (!u.destroyed && pol.canSee(u.x, 1.4, u.z, x, z, 75)) { witnessed = true; break; }
      if (!witnessed) for (const o of pol.officers) if (!o.dead && pol.canSee(o.x, 1.6, o.z, x, z, 45)) { witnessed = true; break; }
      if (!witnessed) for (const p of this.nearPeds) if (p.role === 'cop' && !p.dead && Math.hypot(p.x - x, p.z - z) < 40 && !this.world.segmentBlocked(p.x, p.z, x, z, 2)) { witnessed = true; break; }
      if (!witnessed && pol.heat > 0) witnessed = true; // already being chased: it all counts
    }
    if (witnessed) pol.crime(sev, wx, wz, true);
  }
  dangerNear(x, z) {
    for (let i = this.dangers.length - 1; i >= 0; i--) {
      const d = this.dangers[i];
      if (this.time - d.t > 6) continue;
      if (Math.hypot(d.x - x, d.z - z) < d.r) return d;
    }
    return null;
  }
  reportCrime(p, danger) {
    if (!danger || !danger.crime || danger.reported) return;
    danger.reported = true;
    const o = this.inInterior && this.inInterior.outside;
    this.police.report(p, danger.crime, o ? o.x : danger.x, o ? o.z : danger.z);
  }
  hostileThink(p, dt) { this.missions.hostileThink(p, dt); }

  interact(player) {
    if (this.interiors.tryUse(player)) return true;
    if (this.missions.tryUse(player)) return true;
    if (this.activities.tryUse(player)) return true;
    if (this.canDance() && !player.vehicle) { player.dancing = !player.dancing; return true; }
    return false;
  }
  onPunch(p) { return this.activities.onPunch(p); }
  onPlayerShot(o, d, hit) { this.activities.onShot(o, d, hit); this.missions.onShot(hit); this.police.onPlayerShot(hit); }
  onPedHit(ped) { if (!ped.dead && Math.random() < 0.6) this.audio.scream(ped); }
  onEnterVehicle(v) {
    this.playerVehicle = v;
    this.touch.setMode('car');
    this.player.dancing = false;
    if (v.water) this.hud.hint(this.isTouch ? 'Steer with the stick, GAS to go' : 'W to go, A and D to steer');
  }
  onExitVehicle() {
    this.playerVehicle = null;
    this.touch.setMode('foot');
  }
  onEnterRoom(id) { if (id === 'club') this.hud.hint(this.isTouch ? 'Tap ENTER on the dance floor to dance' : 'Press G on the dance floor to dance'); }
  onLeaveRoom() { this.player.dancing = false; }
  canDance() {
    if (this.inInterior && this.inInterior.id === 'club') return true;
    if (this.interiors.onRoof) return true;
    return this.partyNear > 0.6 && this.env.night > 0.3;
  }

  addMoney(n, why) {
    this.money = Math.max(0, Math.round(this.money + n));
    if (n > 0) { this.audio.sting('cash'); if (why) this.hud.toast(`+$${n.toLocaleString('en-US')}  ${why}`); }
  }

  busted(surrendered = false) {
    this.downAndOut('Picked up by Bay PD', surrendered ? 'You came quietly. The judge went easy: a small fine and you keep your gear.' : 'Released from the Precinct. Bail took a cut of your cash.', PLACES.precinct, surrendered ? 0.03 : 0.1, !surrendered);
  }
  wasted() { this.downAndOut('You went down', 'Patched up at Mercy Bay Hospital. The bill took a cut of your cash.', PLACES.hospital); }
  downAndOut(title, sub, place, cut = 0.1, takeGun = false) {
    if (this.respawning) return;
    this.respawning = true;
    const pl = this.player;
    pl.dead = true;
    this.hud.bigScreen(title, sub);
    this.audio.sting('fail');
    if (this.missions.active) this.missions.fail(title);
    if (this.activities.race) this.activities.endRace(null);
    setTimeout(() => {
      if (pl.vehicle) pl.exit(false);
      if (this.inInterior) this.interiors.exit();
      if (this.interiors.onRoof) this.interiors.leaveRoof();
      const loss = Math.min(1000, Math.round(this.money * cut));
      this.money -= loss;
      if (takeGun) { pl.weapon = 'fists'; pl.ammo = Math.floor((pl.ammo || 0) / 2); }
      this.police.clear();
      const p = pl.ped;
      p.pos.set(place.x, groundHeight(place.x, place.z) + 0.05, place.z);
      p.vel.set(0, 0, 0); p.vy = 0; p.onGround = true;
      p.hp = 100; p.dead = false; p.state = 'idle'; p.fallT = 0;
      p.model.group.visible = true;
      pl.dead = false;
      pl.armor = 0;
      this.camRig.snap(p.h);
      this.hud.fade();
      this.respawning = false;
      this.save();
    }, 3800);
  }

  // ---------- markers, GPS ----------
  mapMarkers() {
    const out = [];
    const m = this.missions;
    const s = m.startMarker();
    if (s) out.push({ x: s.x, z: s.z, color: '#ffd23f', letter: s.giver ? s.giver[0] : '!' });
    const o = m.objective();
    if (o) out.push({ x: o.x, z: o.z, color: o.kind === 'target' ? '#ff4d4d' : o.kind === 'car' ? '#4dc3ff' : '#ffd23f', letter: '' });
    const rt = this.activities.raceTarget();
    if (rt) out.push({ x: rt[0], z: rt[1], color: '#ffffff', letter: '' });
    if (this.phone.waypoint) out.push({ x: this.phone.waypoint.x, z: this.phone.waypoint.z, color: '#c77dff', letter: '' });
    return out;
  }
  gpsTarget() {
    const rt = this.activities.raceTarget();
    if (rt) return { x: rt[0], z: rt[1] };
    const o = this.missions.objective();
    if (o) return o;
    if (this.phone.waypoint) return this.phone.waypoint;
    return this.missions.startMarker();
  }
  nearestNodeTo(x, z) { return nearestNode(this.graph, x, z); }
  pathBetween(a, b) { return findPath(this.graph, a, b) || []; }

  buildMarkers() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
    const tex = new THREE.CanvasTexture(c);
    const geo = new THREE.CylinderGeometry(1.4, 1.4, 6, 24, 1, true); geo.translate(0, 3, 0);
    const ringGeo = new THREE.RingGeometry(1.2, 1.55, 32); ringGeo.rotateX(-Math.PI / 2);
    const pool = [];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false });
      const m = new THREE.Mesh(geo, mat);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
      ring.position.y = 0.06;
      m.add(ring);
      m.visible = false;
      m.renderOrder = 5;
      this.scene.add(m);
      pool.push(m);
    }
    return pool;
  }
  updateMarkers() {
    const list = [];
    const s = this.missions.startMarker();
    if (s) list.push([s.x, s.z, 0xffd23f, 1]);
    const o = this.missions.objective();
    if (o && !o.noBeacon) list.push([o.x, o.z, o.kind === 'target' ? 0xff4d4d : 0xffd23f, o.r ? o.r / 1.4 : 1]);
    const r = this.activities.race;
    if (r) { const p = RACE.points[Math.min(r.cp, RACE.points.length - 1)]; list.push([p[0], p[1], 0xffffff, 5]); }
    else if (this.player.vehicle) list.push([RACE.start.x, RACE.start.z, 0xffffff, 2.5]);
    if (this.inInterior || this.interiors.onRoof) for (const m of this.interiors.markers()) list.push([m.x, m.z, 0x7fd6ff, 0.8, m.y]);
    else for (const d of this.interiors.doors) list.push([d.x, d.z, 0x7fd6ff, 0.8, 0.15]);
    const f = this.player;
    let n = 0;
    for (const [x, z, col, sc, y] of list) {
      if (n >= this.markers.length) break;
      const d = Math.hypot(x - f.x, z - f.z);
      if (d > 260 || d < 0.5 && sc < 1) continue;
      const m = this.markers[n++];
      m.visible = true;
      m.position.set(x, y ?? groundHeight(x, z) + 0.02, z);
      const k = sc * (1 + Math.sin(this.realTime * 3) * 0.04);
      m.scale.set(k, sc < 1 ? 0.6 : Math.max(1, sc * 0.6), k);
      m.material.color.setHex(col); m.children[0].material.color.setHex(col);
      m.material.opacity = clamp((d - 2) / 10, 0.25, 0.85);
    }
    for (; n < this.markers.length; n++) this.markers[n].visible = false;
  }

  promptFor() {
    const pl = this.player;
    if (pl.dead) return '';
    const key = this.isTouch ? (pl.vehicle ? 'EXIT button:' : 'ENTER') : 'E';
    const d = this.interiors.nearDoor(pl);
    if (d) return `${key}  ${d.label}`;
    const mp = !pl.vehicle && this.missions.nearPrompt(pl);
    if (mp) return `${key}  ${mp}`;
    const ap = this.activities.near(pl);
    if (ap) return pl.vehicle ? `${key}  ${ap}` : ap;
    if (this.activities.prompt) return this.activities.prompt;
    if (!pl.vehicle && this.canDance() && !pl.dancing) return this.isTouch ? 'DANCE  to dance' : 'G  Dance';
    if (!pl.vehicle && !pl.enterTarget) {
      const v = pl.nearestVehicle(3.2);
      if (v) return `${key}  ${v.driver === 'npc' ? 'Pull the driver out' : v.locked && v.role === 'parked' ? 'Break in' : 'Get in'}  ·  ${v.spec.name}`;
    }
    return '';
  }

  // ======================= save / settings =======================
  save() {
    if (this.respawning) return;
    const pl = this.player;
    const spot = this.inInterior ? this.inInterior.outside : { x: pl.x, z: pl.z };
    const data = { v: 1, sv: 2, medals: this.missions.medals, money: this.money, done: this.missions.done, courier: this.missions.courierCount, pistol: pl.hasPistol, ammo: pl.ammo, armor: pl.armor, hours: this.env.hours, x: spot.x, z: spot.z, at: Date.now() };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* storage full or blocked */ }
  }
  saveInfo() {
    try { const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return d; } catch { return null; }
  }
  wipeSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }
  load() {
    const d = this.saveInfo();
    if (!d) return false;
    this.money = d.money ?? this.money;
    let done = d.done | 0;
    // saves from before the story had eight jobs: map the old count onto the new order
    if (!d.sv) { const old = ['homecoming', 'window', 'express', 'giltedge', 'lowtide', 'keelkey']; done = done > 0 ? STORY.findIndex((s) => s.id === old[Math.min(done, 6) - 1]) + 1 : 0; }
    this.missions.done = clamp(done, 0, STORY.length);
    this.missions.medals = d.medals && typeof d.medals === 'object' ? d.medals : {};
    this.missions.courierCount = d.courier | 0;
    const pl = this.player;
    pl.hasPistol = !!d.pistol; pl.ammo = d.ammo | 0; pl.armor = d.armor || 0;
    if (typeof d.hours === 'number') { this.env.hours = d.hours; this.env.update(0, this.focus, true); }
    if (typeof d.x === 'number' && d.x > WORLD.minX && d.x < WORLD.maxX && !this.world.isWater(d.x, d.z)) {
      // nudge out of any building
      const p = pl.ped;
      p.pos.set(d.x, groundHeight(d.x, d.z) + 0.05, d.z);
      const hit = this.world.query(d.x - 1, d.x + 1, d.z - 1, d.z + 1);
      for (const o of hit) if (o.box && d.x > o.minX && d.x < o.maxX && d.z > o.minZ && d.z < o.maxZ) { p.pos.set(PLACES.start.x, 0.15, PLACES.start.z); break; }
      this.focus.set(p.pos.x, 0, p.pos.z);
    }
    return true;
  }
  saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* ignore */ } }
  applySettings() {
    const s = this.settings;
    this.audio.setVolume(s.volume);
    this.audio.setMusicVolume(s.music);
    this.input.sensitivity = s.sens;
    this.input.invertY = s.invertY;
    this.touch.setScale(s.touchScale);
    if (this.fpsEl) this.fpsEl.style.display = s.fps ? 'block' : 'none';
    this.saveSettings();
  }

  /** keeps the frame rate up by lowering the render resolution when frames run slow, and raising it again when there is room */
  autoScale(dt) {
    const a = this._as || (this._as = { t: 0, n: 0, slow: 0, pr: this.renderer.getPixelRatio(), done: false, warm: 0 });
    a.t += dt; a.n++;
    if (a.t < 1) return;
    const fps = a.n / a.t;
    a.t = 0; a.n = 0;
    if (this.paused || (typeof document !== 'undefined' && document.hidden)) return;
    if ((a.warm += 1) < 3) return; // let loading hitches pass
    const maxPr = Math.min(devicePixelRatio || 1, this.quality.pr), minPr = Math.min(maxPr, 0.6);
    let pr = a.pr;
    // a screen capped at 30 Hz (battery saver) stays at 30 whatever the resolution: if two drops in a row
    // gained nothing, go back to where it was and stop scaling
    if (a.lastDrop && fps < a.lastDrop.fps * 1.06) a.noGain = (a.noGain || 0) + 1; else if (a.lastDrop) a.noGain = 0;
    a.lastDrop = null;
    if (a.noGain >= 2 && !a.frozen) { a.frozen = true; pr = a.topPr || pr; }
    else if (!a.frozen) {
      if (fps < 42 && pr > minPr) { a.topPr = a.topPr || pr; a.lastDrop = { fps }; pr = Math.max(minPr, pr - (fps < 30 ? 0.2 : 0.1)); }
      else if (fps > 57 && pr < maxPr) { pr = Math.min(maxPr, pr + 0.05); a.topPr = 0; a.noGain = 0; }
    }
    if (Math.abs(pr - a.pr) > 1e-3) { a.pr = pr; this.renderer.setPixelRatio(pr); this.resize(); }
    // still slow at the lowest resolution: use the next setting down from the next visit
    if (fps < 28 && pr <= minPr + 1e-3) a.slow++; else a.slow = 0;
    if (a.slow >= 8 && !a.done) {
      a.done = true;
      const order = ['low', 'medium', 'high', 'ultra'], i = order.indexOf(this.settings.quality);
      if (i > 0) {
        this.settings.quality = order[i - 1];
        this.saveSettings();
        this.hud.toast(`To keep it smooth, graphics will be ${order[i - 1]} next time. You can change this in Phone, Settings.`);
      }
    }
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
    }
  }

  // ======================= main loop =======================
  /** title screen: the city runs on its own while a slow camera circles the beach */
  startAttract() {
    this.attract = true;
    this.last = performance.now();
    const loop = (t) => {
      if (!this.attract) return;
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.0005, (t - this.last) / 1000));
      this.last = t;
      try { this.frame(dt, true); } catch (e) { console.error(e); }
    };
    requestAnimationFrame(loop);
  }

  start() {
    this.attract = false;
    this.camRig.snap(this.player.ped.h);
    this.last = performance.now();
    this.hud.toast('Welcome to Marisol Bay');
    const s = this.missions.startMarker();
    if (s && this.missions.done === 0) this.hud.hint(this.isTouch ? 'Follow the yellow marker on the map to meet Teo. Tap ☰ for the phone.' : 'Follow the yellow marker to meet Teo. Tab opens the phone, M the map.');
    const loop = (t) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.0005, (t - this.last) / 1000));
      this.last = t;
      try { this.frame(dt); } catch (e) { console.error(e); if (!this.errShown) { this.errShown = true; this.hud.toast('Something went wrong: ' + e.message); } }
    };
    requestAnimationFrame(loop);
  }

  frame(dt, attract = false) {
    this.realTime += dt;
    // fps counter
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fpsEl.textContent = Math.round(this.fpsN / this.fpsAcc) + ' fps  ' + this.renderer.getPixelRatio().toFixed(2) + 'x'; this.fpsAcc = 0; this.fpsN = 0; }
    if (!attract) this.autoScale(dt);
    const s = attract ? NO_INPUT : this.input.read();
    if (attract) this.input.edges.clear();
    if (s.phone || s.pause) { this.phone.toggle(); }
    else if (s.map) { this.phone.toggle(); if (this.phone.open) this.phone.openApp('map'); }
    if (this.paused) { this.render(); return; }
    if (s.radio && this.player.vehicle && !this.player.vehicle.water) { this.audio.nextStation(); this.hud.toast(this.audio.stationName); }
    if (s.dance && !this.player.vehicle) { if (this.canDance()) this.player.dancing = !this.player.dancing; else this.hud.toast('Find a dance floor or a party'); }

    this.time += dt;
    const pl = this.player;

    // ---- player and the focus point everything spawns around ----
    if (!attract) {
      if (this.hud.retryOpen) { if (s.action) this.hud.retryKey('retry'); else if (s.jump) this.hud.retryKey('quit'); }
      if (!this.cine.active && this.input.held && this.input.held('KeyY') && !pl.vehicle) this.police.requestSurrender();
      else if (this.police.surrendering && (Math.abs(s.moveX) > 0.5 || Math.abs(s.moveY) > 0.5 || s.fire || s.jump)) { pl.ped.state = 'idle'; this.police.cancelSurrender(); }
      pl.update(dt, this.cine.active || this.police.surrendering ? NO_INPUT : s, this.camRig.yaw);
    }
    if (attract) this.focus.set(ATTRACT.x, 0, ATTRACT.z);
    else if (this.inInterior) this.focus.set(this.inInterior.outside.x, 0, this.inInterior.outside.z);
    else this.focus.set(pl.x, 0, pl.z);

    // ---- people near the focus (for drivers and hits) ----
    this.nearT = (this.nearT || 0) - dt;
    if (this.nearT <= 0) {
      this.nearT = 0.2;
      const f = this.focus;
      this.nearPeds = this.peds.filter((p) => !p.vehicle && Math.abs(p.x - f.x) < 90 && Math.abs(p.z - f.z) < 90);
      // party nearby (pool party lots)
      let best = 0;
      for (const sp of this.partySpots) { const d = Math.hypot(sp.x - pl.x, sp.z - pl.z); best = Math.max(best, clamp(1 - d / 70, 0, 1)); }
      this.partyNear = this.inInterior ? 0 : best;
    }

    // ---- systems ----
    this.traffic.update(dt, this.time);
    this.pedsMgr.update(dt);
    this.police.update(dt, this.time);
    this.activities.update(dt);
    this.missions.update(dt);
    this.interiors.update(dt, this.time);
    this.combat.update(dt);

    // ---- vehicle physics ----
    this.stepVehicles(dt);
    this.hitPeds(dt);

    // ---- visuals ----
    const night = this.env.night;
    this.effects.light = 1 - night * 0.75;
    const cp = this.camera.position;
    for (const v of this.vehicles) {
      v.sync(dt, night, this.time, this.effects);
      if (v.phys.skid > 0.35 && v.speed > 4 && !v.water && !v.destroyed) {
        v.skidT -= dt;
        if (v.skidT <= 0) {
          v.skidT = 0.03;
          const sh = Math.sin(v.h), ch = Math.cos(v.h), b = v.spec.len * 0.33, w = v.spec.wid * 0.42;
          for (const side of v.model.bike ? [0] : [-1, 1]) {
            const x = v.x - sh * b + ch * w * side, z = v.z - ch * b - sh * w * side;
            this.effects.skid(x, z, v.h, v.model.bike ? 0.14 : 0.24);
            if (v.phys.skid > 0.6 && Math.random() < 0.35) this.effects.tyreSmoke(x, v.y, z);
          }
        }
      }
      if (v.water && v.speed > 6 && Math.random() < 0.3) this.effects.spawn('smoke', v.x - Math.sin(v.h) * v.spec.len * 0.5, v.y + 0.3, v.z - Math.cos(v.h) * v.spec.len * 0.5, (Math.random() - 0.5), 0.8, (Math.random() - 0.5), 0.8, 0.8, 0.98);
    }
    this.updatePeople(dt);
    for (const p of this.peds) {
      if (p.vehicle) continue;
      const d = Math.hypot(p.x - cp.x, p.z - cp.z);
      p.sync(dt, d);
    }

    let yaw;
    if (attract) {
      const a = this.realTime * 0.035;
      cp.set(ATTRACT.x + Math.cos(a) * 150, 38 + Math.sin(a * 0.7) * 10, ATTRACT.z + Math.sin(a) * 150);
      this.camera.lookAt(ATTRACT.x + 40, 6, ATTRACT.z);
      yaw = 0;
    } else yaw = this.cine.active ? this.cine.update(dt, s) : this.camRig.update(dt, s, pl);
    this.camera.updateMatrixWorld();
    this._pm.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this._pm);
    this.yaw = yaw;

    this.env.update(dt, this.inInterior || attract ? this.focus : _v.set(pl.x, 0, pl.z));
    this.env.sky.position.copy(cp);
    if (this.inInterior) { this.scene.fog.density = 0; }
    this.updateCityLights(dt);
    this.updateMarkers();
    this.effects.update(dt, this.camera);

    // ---- tidy up vehicles nobody needs ----
    this.cleanT = (this.cleanT || 0) - dt;
    if (this.cleanT <= 0) { this.cleanT = 1; this.cleanup(); }

    if (attract) { this.render(); return; }
    // ---- HUD and sound ----
    this.promptText = this.promptFor();
    this.audio.update(dt, this);
    this.hud.update(dt);
    this.gpsT = (this.gpsT || 0) - dt;
    if (this.gpsT <= 0) { this.gpsT = 1; this.hud.updateGps(this.inInterior ? null : this.gpsTarget()); }
    if (this.phone.waypoint && Math.hypot(this.phone.waypoint.x - pl.x, this.phone.waypoint.z - pl.z) < 25) { this.phone.waypoint = null; this.hud.toast('Waypoint reached'); }

    this.render();
  }

  stepVehicles(dt) {
    const vs = this.vehicles;
    const n = Math.max(1, Math.ceil(dt / (1 / 90)));
    const h = dt / n;
    const pv = this.player.vehicle;
    for (let k = 0; k < n; k++) {
      for (const v of vs) {
        const p = v.phys;
        if (!v.driver && p.speed < 0.05 && Math.abs(p.r || 0) < 0.01 && v.role === 'parked') continue;
        p.step(h);
      }
      for (const v of vs) {
        const p = v.phys;
        if (!v.driver && p.speed < 0.05 && v.role === 'parked') continue;
        if (v.water) {
          // the shoreline is a wall for boats: bounce back to the last spot that was water
          if (this.world.isWater(p.x, p.z)) { p.lastWx = p.x; p.lastWz = p.z; }
          else if (p.lastWx !== undefined) {
            const sp = Math.hypot(p.vx, p.vz);
            p.x = p.lastWx; p.z = p.lastWz; p.vx *= -0.25; p.vz *= -0.25;
            if (v === pv && sp > 6) { this.camRig.addShake(clamp(sp / 30, 0.05, 0.5)); this.audio.crash(sp * 0.5); }
          } else { p.vx *= 0.9; p.vz *= 0.9; }
          continue;
        }
        const r = v.spec.len * 0.6 + 1;
        const set = this.world.query(p.x - r, p.x + r, p.z - r, p.z + r);
        for (const o of set) {
          if (o.room || o.parapet) continue;
          if (o.box && o.h < 0.35) continue;
          if (o.circle && o.r < 1 && v.role === 'racer') continue; // racers brush past thin poles and palm trunks
          const imp = collideStatic(p, o, o.rail ? 0.1 : 0.25);
          if (imp > 3) this.onImpact(v, null, imp);
        }
        // world edge
        p.x = clamp(p.x, WORLD.minX + 5, WORLD.maxX - 5);
        p.z = clamp(p.z, WORLD.minZ + 5, WORLD.maxZ - 5);
      }
      for (let i = 0; i < vs.length; i++) {
        const a = vs[i];
        for (let j = i + 1; j < vs.length; j++) {
          const b = vs[j];
          if (a.water !== b.water) continue;
          if (Math.abs(a.x - b.x) > 12 || Math.abs(a.z - b.z) > 12) continue;
          const imp = collidePair(a.phys, b.phys);
          if (imp > 2.5) this.onImpact(a, b, imp);
        }
      }
    }
    // cars that drive into the sea sink
    for (const v of vs) {
      if (v.water || v.destroyed) continue;
      if (this.world.isWater(v.x, v.z) && groundHeight(v.x, v.z) < -0.9) {
        v.sinking = Math.min(2.2, (v.sinking || 0) + dt * 0.6);
        v.phys.vx *= 0.94; v.phys.vz *= 0.94;
        if (v.sinking > 0.8) {
          if (v === pv) { this.player.exit(false); this.hud.toast('Your ride is sinking. Swim back to shore'); }
          if (v.driver === 'npc') { unseatDriver(v); v.driver = null; }
          v.role = 'wreck'; v.destroyed = true;
          v.dropMe = true;
        }
      }
    }
  }

  onImpact(a, b, imp) {
    const pv = this.player.vehicle;
    const mine = !!pv && (a === pv || b === pv);
    const dmg = Math.max(0, imp - 3) * 2.2;
    a.damage(dmg * (a.spec.mass ? clamp(1400 / a.spec.mass, 0.5, 1.6) : 1));
    if (b) b.damage(dmg * (b.spec.mass ? clamp(1400 / b.spec.mass, 0.5, 1.6) : 1));
    if (mine) {
      this.camRig.addShake(clamp(imp / 25, 0.05, 0.8));
      if (pv.model.bike && imp > 9) this.player.exit(true);
      if (b) {
        const other = a === pv ? b : a;
        if (other.role === 'police') this.crimeAt(other.x, other.z, 1, 'ram', 20);
        else if (other.driver === 'npc' && imp > 6) { this.crimeAt(other.x, other.z, 0, 'crash', 25); if (other.ai) { other.ai.mood = 'flee'; other.ai.fleeT = 10; } }
        if (other.role === 'parked' && !other.moved) { other.moved = true; other.alarmT = 10; }
      }
    }
    const now = this.realTime;
    if (now - (this.lastCrash || 0) > 0.12 && Math.hypot(a.x - this.player.x, a.z - this.player.z) < 120) {
      this.lastCrash = now;
      this.audio.crash(imp);
      if (imp > 8) this.effects.sparks(a.x, a.y + 0.6, a.z, Math.min(20, imp | 0));
    }
  }

  /** cars hitting people */
  hitPeds() {
    for (const v of this.vehicles) {
      if (v.speed < 2.5 || v.water) continue;
      const sh = Math.sin(v.h), ch = Math.cos(v.h);
      const hl = v.spec.len / 2 + 0.3, hw = v.spec.wid / 2 + 0.3;
      for (const p of this.nearPeds) {
        if (p.dead && p.onGround || p.vehicle || p.hitBy === v && this.time - p.hitT < 0.6) continue;
        const dx = p.x - v.x, dz = p.z - v.z;
        if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
        const lf = dx * sh + dz * ch, ls = dx * ch - dz * sh;
        if (Math.abs(lf) > hl || Math.abs(ls) > hw) continue;
        if (Math.abs(p.pos.y - v.y) > 2) continue;
        p.hitBy = v; p.hitT = this.time;
        const sp = v.speed;
        if (p === this.player.ped) { this.player.hurt(sp * 2.2, v.x, v.z, sp * 0.6); continue; }
        p.hurt(sp * 4.5, v.x - v.phys.vx, v.z - v.phys.vz, Math.min(12, sp * 0.7));
        if (v === this.player.vehicle) {
          this.crimeAt(p.x, p.z, p.role === 'cop' ? 2 : 1, 'hit', 30);
          this.camRig.addShake(0.15);
        } else this.crimeAt(p.x, p.z, 0, 'hit', 20);
        this.audio.punch();
        this.onPedHit(p);
        v.phys.vx *= 0.96; v.phys.vz *= 0.96;
      }
    }
  }

  cleanup() {
    const pl = this.player, f = this.focus;
    for (const v of [...this.vehicles]) {
      if (v === pl.vehicle) continue;
      const d = Math.hypot(v.x - f.x, v.z - f.z);
      const seen = this.isVisible(v.x, v.z);
      if (v.dropMe && !v.persistent && d > 140 && !seen) { this.removeVehicle(v); continue; }
      if (v.role === 'wreck' && !v.persistent && d > 160 && !seen) { this.removeVehicle(v); continue; }
      if (v.role === 'player' && !v.driver && !v.persistent && d > 260 && !seen) { this.removeVehicle(v); continue; }
      if (v.role === 'player' && !v.driver && d < 260) { /* the car you left stays where you left it */ }
      if (!v.persistent && d > 700) this.removeVehicle(v);
    }
    // forget the last car once it is far away
    if (this.lastCar && this.lastCar.removed) this.lastCar = null;
  }

  updateCityLights(dt) {
    const dyn = this.dyn, night = this.env.night, dusk = this.env.dusk || 0;
    const lit = clamp(night * 1.15 + dusk * 0.25, 0, 1);
    if (Math.abs(lit - (this.lastLit ?? -1)) > 0.01) {
      this.lastLit = lit;
      for (const e of dyn.emissiveMats) e.mat.emissiveIntensity = e.k * Math.max(lit, e.dayMin || 0);
      for (const m of dyn.neonMats) m.emissiveIntensity = lerp(0.35, 2.4, lit);
      for (const m of dyn.poolMats) m.emissiveIntensity = lerp(0.3, 2.2, lit);
      if (dyn.glow) dyn.glow.opacity = lit;
      if (dyn.streetPool) dyn.streetPool.opacity = lit * 0.55;
      if (dyn.bulbs) dyn.bulbs.opacity = lerp(0.25, 1, lit);
      if (this.bloom) this.bloom.strength = lerp(0.28, 0.75, lit);
      if (this.gradePass) { this.gradePass.uniforms.night.value = night; this.gradePass.uniforms.saturation.value = lerp(1.06, 0.92, night); }
    }
    if (dyn.partyLights) {
      const t = this.realTime;
      dyn.partyLights.forEach((l, i) => { l.intensity = lit * (40 + Math.sin(t * (2.2 + i * 0.7) + i) * 22); });
    }
    if (dyn.water) { dyn.water.tex.offset.x += dt * 0.006; dyn.water.tex.offset.y += dt * 0.0035; }
    {
      const hv = this.player.vehicle, hl = this.headlight;
      const want = hv && !hv.water && !hv.destroyed && !this.inInterior ? clamp(night * 1.3 + dusk * 0.3, 0, 1) : 0;
      hl.intensity += (want * 260 - hl.intensity) * Math.min(1, dt * 6);
      if (hv && hl.intensity > 0.5) {
        const p = hv.phys, sh = Math.sin(p.h), ch = Math.cos(p.h), f = hv.spec.len * 0.5;
        hl.position.set(p.x + sh * f, (hv.y || 0) + 0.75, p.z + ch * f);
        hl.target.position.set(p.x + sh * (f + 22), (hv.y || 0) - 0.6, p.z + ch * (f + 22));
        hl.target.updateMatrixWorld();
      }
    }
    if (dyn.ocean) {
      const u = dyn.ocean.material.uniforms, env = this.env;
      u.time.value += dt * 0.6;
      if (env.night > 0.5) {
        // moonlight glints on the sea at night
        u.sunDirection.value.copy(env.moon.position).sub(env.moon.target.position).normalize();
        u.sunColor.value.copy(env.moon.color).multiplyScalar(env.moon.intensity * 1.4);
      } else {
        u.sunDirection.value.copy(env.sunDir);
        u.sunColor.value.copy(env.sun.color).multiplyScalar(env.sun.intensity / 3.4);
      }
      u.ambientTint.value.copy(env.hemi.color).multiplyScalar(env.hemi.intensity * 0.45);
      dyn.ocean.skipMirror = !!this.inInterior;
    }
    if (dyn.foam) dyn.foam.material.map.offset.y += dt * 0.01;
    if (dyn.aviation) dyn.aviation.opacity = (Math.sin(this.realTime * 3.1) > 0.2 ? 1 : 0.15) * clamp(lit * 1.2 + 0.1, 0, 1);
    if (dyn.signals) dyn.signals.update(this.time);
    if (dyn.boats) for (const b of dyn.boats) if (b.userData.bob) { b.position.y = -0.75 + Math.sin(this.realTime * 1.2 + b.userData.phase) * 0.08; b.rotation.z = Math.sin(this.realTime * 0.9 + b.userData.phase) * 0.03; }
  }

  /** a shader that fails to compile on this device turns its effect off instead of blacking out the screen */
  checkShaders() {
    const progs = (this.renderer.info && this.renderer.info.programs) || [];
    for (const p of progs) {
      if (!p.diagnostics || p.diagnostics.runnable !== false) continue;
      const n = p.name || '';
      if (n === 'GradeShader' && this.gradePass) this.gradePass.enabled = false;
      if (n === 'LensShader' && this.lensPass) this.lensPass.enabled = false;
      if (n === 'MirrorShader' && this.dyn.ocean) { this.dyn.ocean.visible = false; this.dyn.ocean.skipMirror = true; this.dyn.ocean = null; if (this.dyn.water) this.dyn.water.mesh.visible = true; }
      if (n === 'CloudShader' && this.env.clouds) { this.env.clouds.mesh.visible = false; this.env.clouds = null; }
      if (n.startsWith('garment_')) disableGarmentRecolor();
    }
  }

  /** give the detailed bodies to the people nearest the camera (the rest keep the simple figures) */
  updatePeople(dt) {
    if (!this.humansReady) return;
    this.peopleT = (this.peopleT || 0) - dt;
    if (this.peopleT > 0) return;
    this.peopleT = 0.35;
    const q = this.quality, cp = this.camera.position, maxD = q.peopleDist || 50, n = q.people ?? 12;
    const list = [];
    const fw = this.camera.getWorldDirection(this._fw || (this._fw = new THREE.Vector3()));
    for (const p of this.peds) {
      let vis = !p.vehicle;
      for (let o = p.model.group; vis && o; o = o.parent) if (!o.visible) vis = false;
      const d = Math.hypot(p.x - cp.x, p.z - cp.z);
      const keep = p.human ? 1.15 : 1;
      if (p === this.player.ped && !p.vehicle) list.push([p, -1]);
      else if (vis && d < maxD * keep) {
        const behind = d > 6 && ((p.x - cp.x) * fw.x + (p.z - cp.z) * fw.z) / d < -0.3;
        list.push([p, (p.human ? d * 0.85 : d) + (behind ? maxD : 0)]);
      }
      else if (p.human) p.setDetailed(false);
    }
    list.sort((a, b) => a[1] - b[1]);
    list.forEach(([p], i) => p.setDetailed(i < n + 1));
  }

  render() {
    if ((this._shaderChecks = (this._shaderChecks || 0) + 1) <= 6 || this._shaderChecks % 300 === 0) this.checkShaders();
    // live reflections of the street around the player (one cube face per frame)
    if (this.env.capture && !this.inInterior) {
      const now = this.realTime, dt = now - (this._capLast ?? now);
      this._capLast = now;
      const dyn = this.dyn, ocean = dyn.ocean, plain = dyn.water && dyn.water.mesh;
      if (ocean && plain) { ocean.visible = false; plain.visible = true; }
      this.env.captureStep(dt, this.focus, () => {
        const pl = this.player, out = [];
        if (pl.ped && pl.ped.model) out.push(pl.ped.model.group);
        if (pl.vehicle && pl.vehicle.model) out.push(pl.vehicle.model.root);
        return out;
      });
      if (ocean && plain) { ocean.visible = true; plain.visible = false; }
    }
    if (this.gradePass) this.gradePass.uniforms.warmth.value = this.env.dusk || 0;
    if (this.lensPass) { this.lensPass.uniforms.time.value = this.realTime; this.lensPass.uniforms.aspect.value = this.camera.aspect; }
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}

export { SHORE_X };
