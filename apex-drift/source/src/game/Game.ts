import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Track } from './Track';
import { buildWorld, type WorldRefs } from './World';
import { loadPhotoSurfaces } from './PhotoSurfaces';
import { CarModel, raceNumber } from './CarModel';
import { Vehicle, RIDE_HEIGHT } from './Vehicle';
import { AIDriver } from './AI';
import { ChaseCamera, type CameraMode } from './ChaseCamera';
import { PostFX } from './PostFX';
import { Effects } from './Effects';
import { GameAudio } from './Audio';
import { Input } from './Input';
import { NetSession } from '../net/session';
import { set, toast, updateHud, getState, callout } from '../store/store';
import { DamageState, surfacePoint, zoneCentre, zonePush, packDamage, packParts, ZONE_NAMES, CORNER_NAMES, type Zone, type DamageEvent } from './Damage';
import type { DebrisPiece } from './CarModel';
import { carById, type CarDef } from './cars';
import { formatTime } from '../lib/math';
import { getBackend } from '../backend';
import { CAR_PAINTS, REWARD_TABLE, BEST_LAP_BONUS, TRACK_LAPS, AI_COUNT, AI_ROSTER } from '../config';
import type { CarSnapshot, NetPlayer, ResultRow } from '../types';
import { clamp } from '../lib/math';
import { drivingHelp, type HelpInput, type HelpLevel } from './DrivingHelp';

interface RemoteCar {
  model: CarModel;
  buffer: { snap: CarSnapshot; t: number }[];
  lastSnap?: CarSnapshot;
  stale: number;
  isAI: boolean;
  /** Solid body that follows the remote car so you can bump into it. */
  body: CANNON.Body;
  damage: DamageState;
  prev: THREE.Vector3;
  vel: THREE.Vector3;
  name: string;
}

/** A car that can be bent: the local player or a host-side AI. */
interface CrashTarget {
  damage: DamageState;
  model: CarModel;
  vehicle: Vehicle;
  isPlayer: boolean;
  cool: number;
  name: string;
}

/** Solid box for a car we only draw (another player's, or the host's AI). */
function halfExtents(def: CarDef) {
  return new CANNON.Vec3(def.dims.width / 2 - 0.02, 0.32, def.dims.length / 2 - 0.04);
}

/** Race number and name for a human driver's livery. */
function liveryFor(p: { uid?: string; name?: string } | null | undefined) {
  return { number: raceNumber(p?.uid ?? p?.name ?? 'you'), driver: p?.name ?? 'You' };
}

export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly track: Track;
  readonly worldRefs: WorldRefs;
  readonly cameraRig: ChaseCamera;
  readonly post: PostFX;
  readonly effects: Effects;
  readonly audio = new GameAudio();
  readonly input = new Input();
  private physics: CANNON.World;
  private clock = new THREE.Clock();
  private raf = 0;
  private elapsed = 0;
  private mode: 'showroom' | 'race' = 'showroom';
  private hero?: CarModel;
  private heroPivot = new THREE.Group();
  private heroPaint = '';
  private player?: { vehicle: Vehicle; model: CarModel };
  private ai: AIDriver[] = [];
  private remotes = new Map<string, RemoteCar>();
  private session?: NetSession;
  private acc = 0;
  private completedLaps = 0;
  private nextCp = 0;
  private lastTrackS = 0;
  private trackS = 0;
  private lapStart = 0;
  private lapTimes: number[] = [];
  private bestLap = 0;
  private lastLap = 0;
  private finished = false;
  private finishTime = 0;
  private nitro = 1;
  private rewarded = false;
  private resultsSent = false;
  private firstFinisherAt = 0;
  private raceStart = 0;
  private wrongTimer = 0;
  private wrongWay = false;
  private drifting = false;
  private offroad = false;
  private steerVisual = 0;
  private hudAcc = 0;
  private lastCountdown = -1;
  private goPlayed = false;
  private lastPhase = '';
  private wasHost = false;
  private nitroAcc = 0;
  private nearHint = -1;
  private wheelTmp = new THREE.Vector3();
  private skidAcc = 0;
  private disposed = false;
  private paused = false;
  private speedRatio = 0;
  private lastSpeed = 0;
  private frameCount = 0;
  private playerDamage = new DamageState();
  private heroCar = '';
  private playerDef: CarDef = carById(undefined);
  private overheatWarned = 0;
  private crashTargets: CrashTarget[] = [];
  private brakeHeat = 0;
  private draft = 0;
  private lastPos = 0;
  private posSince = 0;
  private finalLapShown = false;
  private smokeNoticeShown = false;
  private lastBigHit = 0;
  freeCam: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.62;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.cameraRig = new ChaseCamera(window.innerWidth / window.innerHeight);
    this.track = new Track(this.scene);
    this.worldRefs = buildWorld(this.scene, this.renderer, this.track);
    this.effects = new Effects(this.scene);
    this.post = new PostFX(this.renderer, this.scene, this.cameraRig.camera);
    this.cameraRig.setTrack(this.track, this.worldRefs.heightAt);
    this.physics = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
    this.physics.broadphase = new CANNON.SAPBroadphase(this.physics);
    this.physics.allowSleep = false;
    this.physics.defaultContactMaterial.friction = 0.35;
    this.physics.defaultContactMaterial.restitution = 0.05;
    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.physics.addBody(ground);

    (window as any).__apexGame = this;
    this.buildShowroom();
    this.applyQuality(getState().settings.quality);
    // photographed road, grass, gravel and concrete, swapped in once loaded
    void loadPhotoSurfaces(this.renderer, getState().settings.quality)
      .then((p) => {
        this.track.applyPhotoSurfaces(p);
        this.worldRefs.applyPhotoGrass(p.grass);
      })
      .catch(() => { /* keep the code-made surfaces */ });
    this.resize();
    window.addEventListener('resize', this.resize);
    this.loop();
  }

  debugAi(steps = 60) {
    const ai = this.ai[0];
    if (!ai) return null;
    const yawOf = (q: any) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
    const out = [];
    for (let i = 0; i < steps; i++) {
      ai.update(1 / 60, this.track, [], null, 1, false);
      this.physics.step(1 / 60);
      if (i % 10 === 0) {
        out.push({
          i,
          yaw: +yawOf(ai.vehicle.quaternion).toFixed(2),
          s: +ai.s.toFixed(3),
          kmh: Math.round(ai.speedKmh),
          steer: +ai.lastSteer.toFixed(2),
          alpha: +ai.lastAlpha.toFixed(2),
          pos: [+ai.vehicle.position.x.toFixed(0), +ai.vehicle.position.z.toFixed(0)],
          target: [+ai.lastTarget.x.toFixed(0), +ai.lastTarget.z.toFixed(0)],
        });
      }
    }
    return out;
  }

  debugEndRace() {
    const session = this.session;
    if (!session) return;
    const players = session.netPlayers();
    const rows = players.map((p, i) => ({
      uid: p.uid,
      name: p.name,
      color: p.color,
      position: i + 1,
      totalTime: p.finishTime,
      bestLap: p.bestLap,
      isAI: p.isAI,
      credits: p.isAI ? 0 : p.finished ? (REWARD_TABLE[i] ?? 80) : 60,
      finished: p.finished,
    }));
    session.endRace(rows);
  }

  /** Debug helper: advance the simulation without rendering. */
  debugSimulate(seconds: number, steer = 0, throttle = 1) {
    const steps = Math.floor(seconds * 60);
    for (let i = 0; i < steps; i++) {
      this.stepPhysics(1 / 60, { throttle, brake: 0, steer, handbrake: false, nitro: false }, true);
      this.updateRaceLogic(1 / 60, Date.now() + i * 16, true);
    }
    this.updatePlayerVisuals(1 / 60);
    this.syncNetwork(1 / 60, Date.now());
    const q = this.player?.vehicle.quaternion;
    const yaw = q ? Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)) : 0;
    return {
      yaw,
      speed: this.player?.vehicle.speedKmh ?? 0,
      pos: this.player ? [this.player.vehicle.position.x, this.player.vehicle.position.y, this.player.vehicle.position.z] : null,
      trackS: this.trackS,
      laps: this.completedLaps,
      ai: this.ai.map((a) => ({ lap: a.lap, s: +a.s.toFixed(3), kmh: Math.round(a.speedKmh) })),
    };
  }

  resetToTrack() {
    if (!this.player || this.finished) return;
    const near = this.track.nearest(
      new THREE.Vector3(this.player.vehicle.position.x, 0, this.player.vehicle.position.z),
    );
    this.player.vehicle.reset(
      new CANNON.Vec3(near.point.x, RIDE_HEIGHT, near.point.z),
      Math.atan2(near.tangent.x, near.tangent.z),
    );
    this.cameraRig.shake = 0;
    toast('Back on track', 'info', 1400);
  }

  setFreeCamera(pos: [number, number, number], look: [number, number, number]) {
    this.freeCam = { pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look) };
  }

  clearFreeCamera() {
    this.freeCam = null;
  }

  get localPeerId(): string {
    return this.session?.me.peerId ?? '';
  }

  // -------------------------------------------------------------------------
  // setup
  // -------------------------------------------------------------------------

  /** A paint by its id, or by its colour (what other players send). */
  private paintFor(idOrColor: string) {
    const key = (idOrColor || '').toLowerCase();
    const hit = CAR_PAINTS.find((p) => p.id === key || p.color.toLowerCase() === key);
    if (hit) return hit;
    if (/^#[0-9a-f]{6}$/.test(key)) {
      // AI cars and older clients: use the colour as sent, with dark calipers
      const light = parseInt(key.slice(1, 3), 16) + parseInt(key.slice(3, 5), 16) + parseInt(key.slice(5, 7), 16) > 600;
      return { ...CAR_PAINTS[0], id: key, color: key, accent: light ? '#b3121b' : '#c8c8c8' };
    }
    return CAR_PAINTS[0];
  }

  private buildShowroom() {
    this.mode = 'showroom';
    const profile = getState().profile;
    const paint = this.paintFor(profile?.equippedColor ?? 'cyan');
    this.heroPaint = paint.id;
    const def = carById(profile?.equippedCar);
    this.heroCar = def.id;
    this.hero = new CarModel(paint.color, paint.accent, { castShadow: true, def, hiRes: true, ...liveryFor(profile) });
    const spawn = this.showroomSpot();
    this.hero.group.position.set(0, 0, 0);
    this.hero.group.quaternion.setFromEuler(new THREE.Euler(0, spawn.yaw + 0.35, 0));
    this.heroPivot.position.set(spawn.pos.x, 0, spawn.pos.z);
    this.heroPivot.add(this.hero.group);

    this.scene.add(this.heroPivot);
    this.cameraRig.mode = 'orbit';
    this.cameraRig.cinematic = true;
    this.cameraRig.snapOrbit(new THREE.Vector3(spawn.pos.x, 0, spawn.pos.z), 0.72, 3.4);
  }

  /** Where the car is parked in the menus: on the grid, just behind the line. */
  private showroomSpot() {
    const f = this.track.frame(1 - 30 / this.track.length);
    return { pos: f.p.clone().addScaledVector(f.n, 1.2), yaw: Math.atan2(f.t.x, f.t.z) };
  }

  refreshHero() {
    const profile = getState().profile;
    const paint = this.paintFor(profile?.equippedColor ?? 'cyan');
    const def = carById(profile?.equippedCar);
    if (this.hero && def.id !== this.heroCar) {
      // a different car: swap the model on the showroom turntable
      this.heroPivot.remove(this.hero.group);
      this.hero.dispose();
      this.heroCar = def.id;
      this.heroPaint = paint.id;
      this.hero = new CarModel(paint.color, paint.accent, { castShadow: true, def, hiRes: true, ...liveryFor(profile) });
      this.heroPivot.add(this.hero.group);
    } else if (this.hero && paint.id !== this.heroPaint) {
      this.heroPaint = paint.id;
      this.hero.setPaint(paint.color, paint.accent);
    }
  }

  applyQuality(q: 'low' | 'medium' | 'high') {
    const pr = q === 'high' ? 1.6 : q === 'medium' ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pr));
    this.renderer.shadowMap.enabled = q !== 'low';
    this.renderer.shadowMap.needsUpdate = true;
    this.worldRefs.setQuality(q);
    this.post.setQuality(q);
    this.resize();
  }

  private resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.cameraRig.setAspect(w / h);
    this.post.setSize(w, h);
  };

  // -------------------------------------------------------------------------
  // main loop
  // -------------------------------------------------------------------------

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;
    if (this.mode === 'showroom') this.updateShowroom(dt);
    else this.updateRace(dt);
    this.worldRefs.update(dt, this.elapsed, this.shadowFocus());
    this.effects.update(dt);
    if (this.mode === 'showroom' && !this.freeCam) {
      this.post.setDof(true, this.cameraRig.camera.position.distanceTo(this.heroPivot.position) - 0.4);
    } else {
      this.post.setDof(false);
    }
    this.post.update(dt, this.elapsed, this.speedRatio, 0);
    this.post.render(dt);
  };

  private focusTmp = new THREE.Vector3();
  /** Centre of the sun's shadow area: a little ahead of the camera's subject. */
  private shadowFocus() {
    if (this.mode === 'race' && this.player) {
      const v = this.player.vehicle;
      const q = v.quaternion;
      const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
      return this.focusTmp.set(v.position.x + Math.sin(yaw) * 14, 0, v.position.z + Math.cos(yaw) * 14);
    }
    return this.focusTmp.copy(this.heroPivot.position);
  }

  private updateShowroom(dt: number) {
    if (!this.hero) return;
    this.heroPivot.rotation.y += dt * 0.12;
    this.hero.setLights(false, false, 0);
    this.hero.setWheelState(0.18, 0, dt);
    this.hero.setBodyTilt(0, 0);
    this.audio.silence();
    this.track.setStartLights(0);
    const p = this.heroPivot.position;
    if (this.freeCam) {
      this.cameraRig.camera.position.copy(this.freeCam.pos);
      this.cameraRig.camera.lookAt(this.freeCam.look);
    } else {
      this.cameraRig.update(dt, new THREE.Vector3(p.x, 0.75, p.z), new THREE.Quaternion(), 0, false, this.elapsed, 3.4);
    }
    this.speedRatio = 0;
  }

  // -------------------------------------------------------------------------
  // race lifecycle
  // -------------------------------------------------------------------------

  startSolo() {
    const profile = getState().profile;
    if (!profile) return;
    NetSession.solo(profile, this.paintFor(profile.equippedColor).color).then((session) => {
      this.enterRace(session);
    });
  }

  enterRace(session: NetSession) {
    this.input.recentreTilt();
    this.clearRace();
    this.mode = 'race';
    this.session = session;
    this.wasHost = session.isHost;
    this.cameraRig.mode = getState().settings.camera;
    this.cameraRig.cinematic = false;
    this.heroPivot.visible = false;

    const profile = getState().profile;
    const paint = this.paintFor(profile?.equippedColor ?? 'cyan');
    const def = carById(profile?.equippedCar);
    this.playerDef = def;
    this.playerDamage = new DamageState(def, 7);
    const spawn = this.track.spawnPoints[this.playerSlot()];
    const vehicle = new Vehicle(
      this.physics,
      new CANNON.Vec3(spawn.pos.x, 0.9, spawn.pos.z),
      spawn.yaw,
      def,
    );
    vehicle.surfaceAt = this.track.makeSurfaceSampler();
    vehicle.assists = getState().settings.assists !== false;
    const model = new CarModel(paint.color, paint.accent, { castShadow: true, def, hiRes: true, ...liveryFor(profile) });
    model.group.position.set(spawn.pos.x, 0, spawn.pos.z);
    model.group.quaternion.setFromEuler(new THREE.Euler(0, spawn.yaw, 0));
    this.scene.add(model.group);
    this.player = { vehicle, model };
    this.audio.setCar(def);
    const seat = def.style.seat;
    this.cameraRig.eye = new THREE.Vector3(seat.x, seat.y + 0.76 - RIDE_HEIGHT, seat.z - 0.04);
    this.registerCrash(vehicle, model, this.playerDamage, true, profile?.name ?? 'You');

    if (session.isHost) this.spawnAI();
    this.resetRaceLocal();
    this.cameraRig.snapTo(
      new THREE.Vector3(vehicle.position.x, vehicle.position.y, vehicle.position.z),
      new THREE.Quaternion(vehicle.quaternion.x, vehicle.quaternion.y, vehicle.quaternion.z, vehicle.quaternion.w),
    );

    set({ phase: 'countdown', results: null, countdown: 3, paused: false });
    if (session.isHost) session.startRace();
  }

  /** Grid slot for this player: rivals fill the front, people line up behind. */
  private playerSlot() {
    const s = this.session;
    if (!s) return AI_COUNT;
    const humans = [...s.players.values()]
      .filter((p) => !p.isAI)
      .sort((a, b) => a.priority - b.priority || a.peerId.localeCompare(b.peerId));
    const rank = Math.max(0, humans.findIndex((p) => p.peerId === s.me.peerId));
    return Math.min(this.track.spawnPoints.length - 1, AI_COUNT + rank);
  }

  private spawnAI() {
    const roster = AI_ROSTER.slice(0, AI_COUNT);
    for (let i = 0; i < roster.length; i++) {
      const r = roster[i];
      const spawn = this.track.spawnPoints[i];
      const ai = new AIDriver(this.physics, r.id, r.name, spawn, r, this.playerDef);
      ai.vehicle.surfaceAt = this.track.makeSurfaceSampler();
      this.scene.add(ai.model.group);
      this.ai.push(ai);
      this.registerCrash(ai.vehicle, ai.model, ai.damage, false, r.name);
    }
  }

  private spawnAIFromSnapshots() {
    if (!this.session || this.ai.length > 0) return;
    const entries = [...this.session.aiCars.entries()];
    const roster = AI_ROSTER.slice(0, AI_COUNT);
    const ids = roster.map((r) => r.id);
    for (let i = 0; i < roster.length; i++) {
      const r = roster[i];
      const snap = entries.find(([id]) => id === ids[i])?.[1];
      const spawn = snap
        ? { pos: new THREE.Vector3(snap.p[0], 0, snap.p[2]), yaw: Math.atan2(2 * (snap.q[3] * snap.q[1] + snap.q[0] * snap.q[2]), 1 - 2 * (snap.q[1] * snap.q[1] + snap.q[2] * snap.q[2])) }
        : this.track.spawnPoints[i];
      const ai = new AIDriver(this.physics, r.id, r.name, spawn, r, this.playerDef);
      if (snap) {
        ai.lap = Math.max(1, snap.lap);
        ai.s = snap.pr;
        ai.lastS = snap.pr;
        ai.finished = snap.ft > 0;
        if (snap.dm) {
          // carry the dents and broken parts over from the old host's picture of this car
          ai.damage.setFrom(snap.dm, snap.dc);
          for (let z = 0; z < 4; z++) {
            if (snap.dm[z] > 0.02) {
              ai.model.applyDamage(zoneCentre(z as Zone, ai.def.dims), zonePush(z as Zone), snap.dm[z], snap.dm[z], z);
            }
          }
          ai.model.setDamageState(ai.damage.corners, ai.damage.tyres);
        }
      }
      ai.vehicle.surfaceAt = this.track.makeSurfaceSampler();
      this.scene.add(ai.model.group);
      this.ai.push(ai);
      this.registerCrash(ai.vehicle, ai.model, ai.damage, false, r.name);
      // the remote copy of this car is replaced by the real one
      const rc = this.remotes.get(ids[i]);
      if (rc) {
        this.scene.remove(rc.model.group);
        rc.model.dispose();
        this.physics.removeBody(rc.body);
        this.remotes.delete(ids[i]);
      }
    }
  }

  private resetRaceLocal() {
    if (!this.player) return;
    this.completedLaps = 0;
    this.nextCp = 0;
    this.lastTrackS = 0;
    this.trackS = 0;
    this.lapTimes = [];
    this.bestLap = 0;
    this.lastLap = 0;
    this.finished = false;
    this.finishTime = 0;
    this.nitro = 1;
    this.rewarded = false;
    this.resultsSent = false;
    this.firstFinisherAt = 0;
    this.wrongTimer = 0;
    this.wrongWay = false;
    this.drifting = false;
    this.lastCountdown = -1;
    this.goPlayed = false;
    this.lastSpeed = 0;
    this.acc = 0;
    this.brakeHeat = 0;
    this.draft = 0;
    this.lastPos = 0;
    this.finalLapShown = false;
    this.smokeNoticeShown = false;
    this.overheatWarned = 0;
    this.effects.reset();
    this.playerDamage.reset();
    this.player.model.repair();
    for (const r of this.remotes.values()) {
      r.buffer = [];
      r.lastSnap = undefined;
      r.stale = 0;
      r.damage.reset();
      r.model.repair();
    }

    const spawn = this.track.spawnPoints[this.playerSlot()];
    this.player.vehicle.reset(new CANNON.Vec3(spawn.pos.x, 0.95, spawn.pos.z), spawn.yaw);
    this.player.model.group.position.set(spawn.pos.x, 0, spawn.pos.z);
    this.player.model.group.quaternion.setFromEuler(new THREE.Euler(0, spawn.yaw, 0));
    this.ai.forEach((ai, i) => ai.reset(this.track.spawnPoints[i]));
    this.updatePlayerVisuals(0);
    const q = new THREE.Quaternion(
      this.player.vehicle.quaternion.x,
      this.player.vehicle.quaternion.y,
      this.player.vehicle.quaternion.z,
      this.player.vehicle.quaternion.w,
    );
    // every start (first race, Race again, host restart) uses the same camera view and framing
    this.cameraRig.resetForRace(getState().settings.camera);
    this.cameraRig.snapTo(
      new THREE.Vector3(this.player.vehicle.position.x, this.player.vehicle.position.y, this.player.vehicle.position.z),
      q,
    );
  }

  leaveRace() {
    this.session?.leave();
    this.session = undefined;
    this.clearRace();
    this.mode = 'showroom';
    this.heroPivot.visible = true;
    this.cameraRig.mode = 'orbit';
    this.cameraRig.cinematic = true;
    const spawn = this.showroomSpot();
    this.cameraRig.snapOrbit(new THREE.Vector3(spawn.pos.x, 0, spawn.pos.z), 0.72, 3.4);
    set({ phase: 'menu', results: null, roomCode: null, isHost: false, players: [], netStatus: 'idle' });
  }

  private clearRace() {
    if (this.player) {
      this.scene.remove(this.player.model.group);
      this.player.vehicle.removeFromWorld();
      this.player.model.dispose();
      this.player = undefined;
    }
    for (const ai of this.ai) {
      this.scene.remove(ai.model.group);
      ai.dispose();
    }
    this.ai = [];
    for (const r of this.remotes.values()) {
      this.scene.remove(r.model.group);
      r.model.dispose();
      this.physics.removeBody(r.body);
    }
    this.remotes.clear();
    this.crashTargets = [];
    this.effects.reset();
    this.paused = false;
    this.input.clearPressed();
  }

  restartRace() {
    if (!this.session) return;
    if (!this.session.isHost) {
      toast('Waiting for the host to restart', 'info');
      return;
    }
    this.resetRaceLocal();
    this.session.startRace();
    set({ phase: 'countdown', results: null, countdown: 3 });
  }

  // -------------------------------------------------------------------------
  // per-frame race update
  // -------------------------------------------------------------------------

  private updateRace(dt: number) {
    const player = this.player;
    const session = this.session;
    if (!player || !session) return;

    const race = session.race;
    const hostNow = Date.now() + session.clockOffset;
    const countdownLeft = race.countdownEnd - hostNow;

    if (this.input.pressedOnce('Escape') && session.solo) {
      this.paused = !this.paused;
      set({ paused: this.paused });
    }
    if (this.paused) {
      this.updatePlayerVisuals(0);
      this.updateCamera(dt, false);
      this.audio.silence();
      return;
    }

    // phase transitions -----------------------------------------------------
    if (race.phase !== this.lastPhase) {
      if (race.phase === 'countdown') {
        if (this.lastPhase === 'finished' || this.lastPhase === 'racing') this.resetRaceLocal();
        this.raceStart = race.countdownEnd;
        this.lapStart = race.countdownEnd;
        set({ phase: 'countdown', results: null });
      }
      if (race.phase === 'racing') {
        this.raceStart = race.startTime || hostNow;
        this.lapStart = this.raceStart;
        if (!this.goPlayed) {
          this.audio.beep(1040, 0.35, 0.18);
          this.goPlayed = true;
        }
        set({ phase: 'racing' });
      }
      if (race.phase === 'finished') this.onRaceFinished();
      this.lastPhase = race.phase;
    }

    const racing = race.phase === 'racing' || (race.phase === 'countdown' && countdownLeft <= 0);
    // start lights: five pairs come on through the countdown, all out = go
    this.track.setStartLights(
      race.phase === 'countdown' && countdownLeft > 0 ? clamp(Math.floor((3200 - countdownLeft) / 600) + 1, 0, 5) : 0,
    );
    if (race.phase === 'countdown') {
      const cd = clamp(Math.ceil(countdownLeft / 1000), 0, 3);
      if (cd !== this.lastCountdown) {
        this.lastCountdown = cd;
        set({ countdown: cd });
        if (cd > 0) this.audio.beep(cd === 1 ? 880 : 560, 0.14, 0.14);
      }
    } else if (this.lastCountdown !== 0) {
      this.lastCountdown = 0;
      set({ countdown: 0 });
    }

    this.input.poll();

    if (this.input.pressedOnce('KeyC')) {
      const modes: CameraMode[] = ['chase', 'hood', 'tv', 'orbit'];
      const idx = modes.indexOf(this.cameraRig.mode);
      this.cameraRig.mode = modes[(idx + 1) % modes.length];
    }
    if (this.input.pressedOnce('KeyR')) this.resetToTrack();

    const canDrive = racing && !this.finished;
    const input: { throttle: number; brake: number; steer: number; handbrake: boolean; nitro: boolean; steerRad?: number } = {
      throttle: canDrive ? this.input.throttle : 0,
      brake: canDrive ? this.input.brake : 0,
      steer: canDrive ? this.input.steer : 0,
      handbrake: canDrive ? this.input.handbrake : false,
      nitro: canDrive ? this.input.nitro && this.nitro > 0.02 : false,
    };
    const st = getState().settings;
    this.input.setTilt(st.touchSteer === 'tilt' && this.isTouch, !!st.tiltFlip);
    if (canDrive) this.applyDrivingHelp(input, (st.drivingHelp ?? 'off') as HelpLevel);

    if (input.nitro) this.nitro = Math.max(0, this.nitro - dt * 0.3);
    else this.nitro = Math.min(1, this.nitro + dt * 0.11);

    player.vehicle.assists = getState().settings.assists !== false;
    // physics ---------------------------------------------------------------
    this.acc += dt;
    let steps = 0;
    while (this.acc >= 1 / 60 && steps < 5) {
      this.stepPhysics(1 / 60, input, racing && !this.finished);
      this.acc -= 1 / 60;
      steps++;
    }

    this.updateRaceLogic(dt, hostNow, racing);
    this.updateDamage(dt);
    this.updatePlayerVisuals(dt);
    this.syncNetwork(dt, hostNow);
    this.updateRemotes(dt);
    this.updateOpponentAudio();

    // audio + camera --------------------------------------------------------
    const kmh = player.vehicle.speedKmh;
    const veh = player.vehicle;
    const rpm = veh.rpmNorm;
    let squeal = 0;
    let rough = 0;
    for (let i = 0; i < 4; i++) {
      const surf = veh.wheelSurface[i];
      if (surf === 'asphalt' || surf === 'kerb') squeal = Math.max(squeal, veh.wheelSlip[i]);
      else rough += 0.25;
      if (surf === 'kerb') rough += 0.12;
    }
    this.audio.update({
      rpm,
      throttle: input.throttle,
      speed: veh.speed,
      squeal: clamp(squeal, 0, 1),
      rough: clamp(rough, 0, 1),
      gear: veh.gear,
      shifted: veh.shifted,
      limiter: veh.rpmNorm > 0.985,
      damage: Math.max(this.playerDamage.smoke, this.playerDamage.zones[0] * 0.4),
    });
    // grandstands at the start / finish straight
    const f0 = this.track.frame(0).p;
    const dStand = Math.hypot(veh.position.x - f0.x, veh.position.z - f0.z);
    this.audio.setCrowd(clamp(1 - dStand / 160, 0, 1));
    this.updateCamera(dt, input.nitro);

    // HUD -------------------------------------------------------------------
    this.hudAcc += dt;
    if (this.hudAcc >= 0.05) {
      this.hudAcc = 0;
      this.pushHud(kmh, rpm);
    }

    if (race.phase === 'racing' && session.isHost) this.maybeEndRace(hostNow);
    if (session.isHost && !this.wasHost) {
      this.wasHost = true;
      this.spawnAIFromSnapshots();
    }
  }


  private readonly isTouch = typeof window !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
  private help = { lateral: 0 };

  private applyDrivingHelp(input: HelpInput, level: HelpLevel) {
    if (!this.player) return;
    drivingHelp(this.track, this.player.vehicle, input, level, this.help, this.nearHint);
  }

  private stepPhysics(h: number, input: { throttle: number; brake: number; steer: number; handbrake: boolean; nitro: boolean; steerRad?: number }, canDrive: boolean) {
    const player = this.player!;
    player.vehicle.update(h, canDrive ? input : { throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false, hold: true });

    const obstacles = [
      {
        pos: new THREE.Vector3(player.vehicle.position.x, player.vehicle.position.y, player.vehicle.position.z),
        progress: this.completedLaps + this.trackS,
      },
    ];
    for (const a of this.ai) {
      obstacles.push({
        pos: new THREE.Vector3(a.vehicle.position.x, a.vehicle.position.y, a.vehicle.position.z),
        progress: a.progress,
      });
    }
    const playerProgress = this.completedLaps + this.trackS;
    for (const ai of this.ai) {
      ai.update(h, this.track, obstacles, playerProgress, 0.985, !canDrive, this.raceStart);
    }
    this.physics.step(h);
  }

  private updateRaceLogic(dt: number, hostNow: number, racing: boolean) {
    const player = this.player!;
    const body = player.vehicle.chassis;
    const pos = new THREE.Vector3(body.position.x, body.position.y, body.position.z);
    const near = this.track.nearest(pos, this.nearHint);
    this.nearHint = near.index;
    this.trackS = near.s;

    // off-road: most of the car on grass or gravel
    this.offroad = player.vehicle.offroad;

    // barrier collision (guard rail at a per-corner distance from the road)
    const limit = this.track.barrierAt(near.index, near.lateral) - 1.0;
    if (Math.abs(near.lateral) > limit) {
      const sign = Math.sign(near.lateral);
      const over = Math.abs(near.lateral) - limit;
      body.position.x -= near.normal.x * sign * over;
      body.position.z -= near.normal.z * sign * over;
      const vn = body.velocity.x * near.normal.x + body.velocity.z * near.normal.z;
      if (vn * sign > 0) {
        // lose the normal velocity with a little bounce, and scrub some speed
        body.velocity.x -= near.normal.x * vn * 1.3;
        body.velocity.z -= near.normal.z * vn * 1.3;
        const scrub = clamp(1 - Math.abs(vn) * 0.02, 0.6, 1);
        body.velocity.x *= scrub;
        body.velocity.z *= scrub;
        const strength = Math.min(1.4, Math.abs(vn) / 12);
        this.cameraRig.shake = Math.min(1.2, strength);
        this.audio.impact(strength);
        const hit = new THREE.Vector3(
          near.point.x + near.normal.x * (limit + 0.9) * sign,
          0.5,
          near.point.z + near.normal.z * (limit + 0.9) * sign,
        );
        this.effects.wallSparks(hit, near.normal.clone().multiplyScalar(-sign), Math.abs(vn));
        const target = this.crashTargets.find((c) => c.isPlayer);
        if (target) this.crash(target, hit, new THREE.Vector3(-near.normal.x * sign, 0, -near.normal.z * sign), Math.abs(vn), 'barrier');
      }
      // grinding along the rail
      const tangentSpeed = Math.abs(body.velocity.x * near.tangent.x + body.velocity.z * near.tangent.z);
      if (tangentSpeed > 3) {
        this.audio.scrape(Math.min(1, tangentSpeed / 30));
        if (this.frameCount % 2 === 0) {
          const sp = new THREE.Vector3(
            near.point.x + near.normal.x * (limit + 0.9) * sign,
            0.45,
            near.point.z + near.normal.z * (limit + 0.9) * sign,
          );
          this.effects.wallSparks(sp, near.normal.clone().multiplyScalar(-sign), Math.min(9, tangentSpeed * 0.3));
        }
        this.haptic(0.15, 40);
      }
    }

    // checkpoints + laps
    const rawDelta = this.trackS - this.lastTrackS;
    if (this.lastTrackS > 0) {
      for (let i = 0; i < 3; i++) {
        if (this.nextCp === i && Math.abs(this.trackS - this.track.checkpoints[i]) < 0.022) this.nextCp = i + 1;
      }
      if (rawDelta < -0.5) {
        if (this.nextCp >= 3 && racing) {
          const lapTime = hostNow - this.lapStart;
          this.completedLaps++;
          this.lapTimes.push(lapTime);
          this.lastLap = lapTime;
          if (!this.bestLap || lapTime < this.bestLap) this.bestLap = lapTime;
          this.lapStart = hostNow;
          this.nextCp = 0;
          const personalBest = this.bestLap === lapTime && this.lapTimes.length > 1;
          if (this.completedLaps === TRACK_LAPS - 1 && !this.finalLapShown) {
            this.finalLapShown = true;
            callout('Final lap', `Lap ${formatTime(lapTime)}${personalBest ? ' · personal best' : ''}`, 'info', 2400);
          } else if (this.completedLaps < TRACK_LAPS) {
            callout(`Lap ${this.completedLaps + 1}`, `${formatTime(lapTime)}${personalBest ? ' · personal best' : ''}`, personalBest ? 'good' : 'info');
          }
          if (this.completedLaps >= TRACK_LAPS && !this.finished) {
            this.finished = true;
            this.finishTime = hostNow - this.raceStart;
            this.audio.beep(1320, 0.4, 0.16);
            toast(`Finished! ${this.positionLabel()}`, 'success');
          } else if (this.completedLaps < TRACK_LAPS) {
            this.audio.beep(980, 0.16, 0.12);
          }
        }
      }
    }
    this.lastTrackS = this.trackS;

    // wrong way
    const vel = body.velocity;
    const along = vel.x * near.tangent.x + vel.z * near.tangent.z;
    if (along < -4 && !this.finished) this.wrongTimer += dt;
    else this.wrongTimer = 0;
    this.wrongWay = this.wrongTimer > 1.2;

    // drift detection: a real slide, not just a fast corner
    const flatVel = new THREE.Vector3(vel.x, 0, vel.z);
    const veh = player.vehicle;
    this.drifting =
      ((Math.abs(veh.slipAngle) > 0.17 && veh.speed > 8) || (this.input.handbrake && veh.speed > 7)) && !this.offroad;

    // tyre smoke, dirt and rubber marks from each wheel
    const emit = this.frameCount % 2 === 0;
    const laySkid = this.skidAcc > 0.03;
    for (let i = 0; i < 4; i++) {
      const slip = veh.wheelSlip[i];
      const surf = veh.wheelSurface[i];
      const wp = veh.wheelWorld(i, this.wheelTmp);
      const onTarmac = surf === 'asphalt' || surf === 'kerb';
      if (onTarmac) {
        if (emit && slip > 0.35 && veh.speed > 3) this.effects.drift(wp, flatVel, (slip - 0.3) * 1.6);
        if (laySkid) this.effects.skids.update(`p${i}`, wp.clone().setY(0), slip > 0.5);
      } else {
        if (laySkid) this.effects.skids.update(`p${i}`, wp.clone().setY(0), false);
        if (veh.speed > 5 && this.frameCount % 3 === i % 3) this.effects.dust(wp, surf === 'gravel', flatVel);
      }
    }
    if (laySkid) this.skidAcc = 0;
    this.skidAcc += dt;
    this.frameCount++;

    if (this.input.nitro && this.nitro > 0.05) {
      this.nitroAcc += dt;
      if (this.nitroAcc > 0.05) {
        this.nitroAcc = 0;
        this.effects.nitroBurst(this.player!.model.group.localToWorld(new THREE.Vector3(0.48, 0.27, -2.3)), flatVel);
      }
    }

    if (this.finished) this.cameraRig.shake = Math.max(0, this.cameraRig.shake - dt * 2);
  }

  // -------------------------------------------------------------------------
  // crash damage
  // -------------------------------------------------------------------------

  private registerCrash(vehicle: Vehicle, model: CarModel, damage: DamageState, isPlayer: boolean, name: string) {
    const target: CrashTarget = { damage, model, vehicle, isPlayer, cool: 0, name };
    this.crashTargets.push(target);
    vehicle.chassis.addEventListener('collide', (e: any) => {
      const other = e.body as CANNON.Body;
      if (other.type === CANNON.Body.STATIC) return;
      const c = e.contact as CANNON.ContactEquation;
      const self = vehicle.chassis;
      const closing = Math.abs(c.getImpactVelocityAlongNormal());
      if (closing < 1.2) return;
      // ni points from bi to bj; the force on bi is along -ni
      const sgn = c.bi === self ? -1 : 1;
      const r = c.bi === self ? c.ri : c.rj;
      const point = new THREE.Vector3(self.position.x + r.x, self.position.y + r.y, self.position.z + r.z);
      this.crash(target, point, new THREE.Vector3(c.ni.x * sgn, 0, c.ni.z * sgn), closing, 'car');
    });
  }

  /**
   * One impact on a car: noise, shake and vibration, then bent panels,
   * broken lights and bits on the road. `force` is the direction the car is
   * pushed (world), `speed` the closing speed along it in m/s.
   */
  private crash(t: CrashTarget, worldPoint: THREE.Vector3, force: THREE.Vector3, speed: number, what: 'barrier' | 'car') {
    const strength = Math.min(1.4, speed / 12);
    const v = t.vehicle;
    const mine = t.isPlayer;
    const pp = this.player?.vehicle.position;
    const dist = pp ? Math.hypot(v.position.x - pp.x, v.position.z - pp.z) : 999;
    if (t.cool <= 0 && speed > 2) {
      if (mine) {
        this.cameraRig.shake = Math.min(1.3, Math.max(this.cameraRig.shake, strength));
        this.haptic(strength, 50 + strength * 120);
      }
      if (what === 'car' || !mine) {
        const fall = mine ? 1 : clamp(1 - dist / 90, 0, 1);
        if (fall > 0.02) this.audio.impact(strength * fall);
        if (what === 'car' && speed > 4) this.effects.wallSparks(worldPoint, force, speed * 0.6);
      }
    }
    const mode = getState().settings.damage ?? 'full';
    if (mode === 'off' || t.cool > 0) return;

    const q = new THREE.Quaternion(v.quaternion.x, v.quaternion.y, v.quaternion.z, v.quaternion.w);
    const inv = q.clone().invert();
    const nLocal = force.clone().applyQuaternion(inv).setY(0);
    if (nLocal.lengthSq() < 1e-6) return;
    nLocal.normalize();
    const contact = worldPoint.clone().sub(new THREE.Vector3(v.position.x, 0, v.position.z)).applyQuaternion(inv);
    const dims = v.def.dims;
    const local = surfacePoint(nLocal.clone().negate(), 0.55, dims);
    if (Math.abs(nLocal.x) > Math.abs(nLocal.z)) local.z = clamp(contact.z, -dims.length / 2 + 0.35, dims.length / 2 - 0.35);
    else local.x = clamp(contact.x, -dims.width / 2 + 0.25, dims.width / 2 - 0.25);

    const hit = t.damage.hit(local, nLocal, speed);
    if (!hit) return;
    t.cool = 0.15;
    const level = t.damage.zones[hit.zone];
    const pieces = t.model.applyDamage(hit.local, hit.push, hit.added, level, hit.zone);
    t.model.setDamageState(t.damage.corners, t.damage.tyres);
    this.spawnDebris(t.model, pieces, new THREE.Vector3(v.chassis.velocity.x, 0, v.chassis.velocity.z), mine ? 1 : clamp(1 - dist / 90, 0, 1));

    if (mine) {
      const now = performance.now();
      if (hit.added > 0.22 && now - this.lastBigHit > 2500) {
        this.lastBigHit = now;
        callout('Heavy impact', `${ZONE_NAMES[hit.zone]} damage ${Math.round(level * 100)}%`, 'bad', 2000);
      }
      if (!this.smokeNoticeShown && t.damage.smoke > 0 && (getState().settings.damage ?? 'full') === 'full') {
        this.smokeNoticeShown = true;
        toast('Engine damaged: power is down', 'warn', 3200);
      }
    }
  }

  /** Tell the driver what broke, once per fault, in plain words. */
  private damageEvents(events: DamageEvent[], d: DamageState) {
    for (const e of events) {
      switch (e.kind) {
        case 'puncture':
          callout('Puncture', `${CORNER_NAMES[e.corner]} tyre losing air`, 'bad', 2400);
          break;
        case 'burst':
          callout('Tyre burst', `${CORNER_NAMES[e.corner]} is on the rim`, 'bad', 2600);
          break;
        case 'flat':
          callout('Flat tyre', `${CORNER_NAMES[e.corner]}: grip and braking down`, 'bad', 2400);
          break;
        case 'suspension':
          callout('Suspension broken', `${CORNER_NAMES[e.corner]} corner is sitting low`, 'bad', 2400);
          break;
        case 'steering':
          callout('Steering bent', `the car pulls to the ${e.corner === 0 || e.corner === 2 ? 'left' : 'right'}`, 'bad', 2400);
          break;
        case 'engine':
          toast('Engine damaged: power and top speed are down', 'warn', 3200);
          this.smokeNoticeShown = true;
          break;
        case 'radiator':
          toast('Radiator holed: the engine will run hot', 'warn', 3200);
          break;
        case 'overheat':
          callout('Overheating', 'ease off to let the engine cool', 'bad', 2600);
          break;
        case 'gearbox':
          toast('Gearbox damaged: shifts are slow and can miss', 'warn', 3200);
          break;
        case 'aero':
          toast(`${e.end === 'front' ? 'Front splitter' : 'Rear wing'} damaged: less downforce`, 'warn', 2800);
          break;
      }
    }
    events.length = 0;
    void d;
  }

  private spawnDebris(model: CarModel, pieces: DebrisPiece[], vel: THREE.Vector3, loud: number) {
    if (!pieces.length) return;
    const world = pieces.map((pc) => ({
      pos: model.group.localToWorld(pc.local.clone()),
      kind: pc.kind,
      color: pc.color,
      count: pc.count,
    }));
    this.effects.crash(world, vel);
    const glass = pieces.filter((p) => p.kind === 'glass').length;
    if (glass && loud > 0.03) this.audio.glass(Math.min(1.4, glass * 0.5) * loud);
  }

  /** Damage feeds back into how each car drives; smashed engines smoke. */
  private updateDamage(dt: number) {
    const mode = getState().settings.damage ?? 'full';
    const smokeTick = this.frameCount % 3 === 0;
    for (const t of this.crashTargets) {
      t.cool -= dt;
      const d = t.damage;
      const v = t.vehicle;
      if (mode === 'full') {
        // leaks, heat and wear carry on between hits, then set how the car drives
        d.tick(dt, v.load, v.speed);
        d.apply(v.damage);
      } else {
        v.damage.reset();
        d.events.length = 0;
      }
      if (t.isPlayer) this.damageEvents(d.events, d);
      else d.events.length = 0;
      if (mode === 'full' && this.frameCount % 15 === 0) t.model.setDamageState(d.corners, d.tyres);
      if (mode !== 'off' && smokeTick && d.smoke > 0) {
        const p = t.model.group.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.95, d.engineZ));
        this.effects.engineSmoke(p, new THREE.Vector3(v.chassis.velocity.x, 0, v.chassis.velocity.z), d.smoke);
      }
      // a corner dragging on the road throws sparks
      if (mode !== 'off' && v.scrape > 0.05 && v.speed > 4 && this.frameCount % 2 === 0) {
        const off = v.offsets[v.scrapeWheel] ?? v.offsets[0];
        const p = t.model.group.localToWorld(new THREE.Vector3(off[0], 0.08, off[2]));
        const back = new THREE.Vector3(-v.chassis.velocity.x, 0, -v.chassis.velocity.z).normalize();
        this.effects.wallSparks(p, back, v.speed * 0.5 * v.scrape);
      }
    }
    if (this.player) this.audio.setDamageSound(this.player.vehicle, mode === 'full');
    // slipstream: tucked in behind another car cuts the drag
    if (this.player) {
      const target = this.draftFor(this.player.vehicle);
      this.draft += (target - this.draft) * Math.min(1, dt * 3);
      this.player.vehicle.draft = this.draft;
    }
    for (const ai of this.ai) ai.vehicle.draft = this.draftFor(ai.vehicle);
  }

  private draftFor(me: Vehicle): number {
    const speed = me.speed;
    if (speed < 20) return 0;
    const q = me.quaternion;
    const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    let best = 0;
    const check = (x: number, z: number) => {
      const dx = x - me.position.x;
      const dz = z - me.position.z;
      const ahead = dx * fx + dz * fz;
      const lat = Math.abs(dx * fz - dz * fx);
      if (ahead < 3.5 || ahead > 30 || lat > 2.4) return;
      const k = (1 - (ahead - 3.5) / 26.5) * (1 - lat / 2.4);
      best = Math.max(best, k);
    };
    if (this.player && this.player.vehicle !== me) check(this.player.vehicle.position.x, this.player.vehicle.position.z);
    for (const a of this.ai) if (a.vehicle !== me) check(a.vehicle.position.x, a.vehicle.position.z);
    for (const r of this.remotes.values()) if (r.model.group.visible) check(r.model.group.position.x, r.model.group.position.z);
    return clamp(best * Math.min(1, (speed - 20) / 15), 0, 1);
  }

  /** Phone vibration and controller rumble. */
  private haptic(strength: number, ms: number) {
    if (getState().settings.haptics === false) return;
    try {
      if (navigator.vibrate && 'ontouchstart' in window) navigator.vibrate(Math.round(ms));
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        const act = (p as any)?.vibrationActuator;
        if (act?.playEffect) {
          act.playEffect('dual-rumble', {
            duration: Math.round(ms),
            strongMagnitude: clamp(strength, 0, 1),
            weakMagnitude: clamp(strength * 0.7, 0, 1),
          });
        }
      }
    } catch {
      /* not supported */
    }
  }

  /** Engines of the other cars, placed around the camera. */
  private updateOpponentAudio() {
    const cam = this.cameraRig.camera;
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const pv = this.player?.vehicle.chassis.velocity;
    const cars: import('./Audio').OpponentSound[] = [];
    for (const a of this.ai) {
      const v = a.vehicle;
      cars.push({ id: a.id, pos: v.position, vel: v.chassis.velocity, rpm: v.rpmNorm, throttle: a.throttleOut, sound: a.def.sound, rpmLimit: a.def.phys.rpmLimit });
    }
    for (const [id, r] of this.remotes) {
      if (!r.model.group.visible) continue;
      const sp = Math.hypot(r.vel.x, r.vel.z);
      cars.push({ id, pos: r.model.group.position, vel: r.vel, rpm: clamp(0.25 + ((sp * 3.6) % 60) / 80 + sp / 300, 0.12, 1), throttle: 0.6, sound: r.model.def.sound, rpmLimit: r.model.def.phys.rpmLimit });
    }
    this.audio.opponents(cars, {
      pos: cam.position,
      fwd,
      up: cam.up,
      vel: pv ? { x: pv.x, y: 0, z: pv.z } : { x: 0, y: 0, z: 0 },
    });
  }

  private positionLabel(): string {
    const players = this.session?.netPlayers() ?? [];
    const idx = players.findIndex((p) => p.peerId === this.session?.me.peerId);
    const n = idx + 1;
    return n === 1 ? 'P1 — victory!' : `P${n}`;
  }

  private updatePlayerVisuals(dt: number) {
    const player = this.player;
    if (!player) return;
    const v = player.vehicle;
    const q = new THREE.Quaternion(v.quaternion.x, v.quaternion.y, v.quaternion.z, v.quaternion.w);
    player.model.group.position.set(v.position.x, 0, v.position.z);
    player.model.group.quaternion.copy(q);
    player.model.setBodyTilt(v.bodyPitch, v.bodyRoll);
    // in the driver's seat the camera is the driver's head
    player.model.setDriverVisible(this.cameraRig.mode !== 'hood' || !!this.freeCam);
    player.model.setWheelState(v.steerAngle, v.speed, dt, v.wheelSpinRate);

    const braking = (this.input.brake > 0.1 && v.gear > 0) || this.input.handbrake;
    const nitroOn = this.input.nitro && this.nitro > 0.02 && !this.finished;
    player.model.setLights(braking, nitroOn, v.speedKmh);
    const brakeIn = this.input.brake > 0.1 && v.gear > 0 ? this.input.brake : 0;
    this.brakeHeat = clamp(this.brakeHeat + brakeIn * (v.speed / 45) * dt * 0.9 - dt * (0.05 + v.speed * 0.0025), 0, 1);
    player.model.setBrakeHeat(this.brakeHeat);
    this.steerVisual = v.steerAngle;
  }

  private updateCamera(dt: number, nitro: boolean) {
    const player = this.player;
    if (!player) return;
    const v = player.vehicle;
    const q = new THREE.Quaternion(v.quaternion.x, v.quaternion.y, v.quaternion.z, v.quaternion.w);
    const pos = new THREE.Vector3(v.position.x, v.position.y, v.position.z);
    this.speedRatio = clamp(v.speedKmh / 220, 0, 1);
    if (this.freeCam) {
      this.cameraRig.camera.position.copy(this.freeCam.pos);
      this.cameraRig.camera.lookAt(this.freeCam.look);
      return;
    }
    this.cameraRig.update(dt, pos, q, this.speedRatio, nitro, this.elapsed);
  }

  // -------------------------------------------------------------------------
  // networking
  // -------------------------------------------------------------------------

  private syncNetwork(dt: number, hostNow: number) {
    const session = this.session;
    if (!session || !this.player) return;
    session.tick(dt);

    const v = this.player.vehicle;
    const snap: CarSnapshot = {
      p: [v.position.x, v.position.y, v.position.z],
      q: [v.quaternion.x, v.quaternion.y, v.quaternion.z, v.quaternion.w],
      v: v.speed,
      st: v.steerAngle,
      lap: this.completedLaps,
      cp: this.nextCp,
      pr: this.trackS,
      ft: this.finished ? this.finishTime : 0,
      bl: this.bestLap,
      nit: this.input.nitro && this.nitro > 0.02,
      dr: this.drifting,
      dm: packDamage(this.playerDamage),
      dc: packParts(this.playerDamage),
      bk: this.input.brake > 0.1 && v.gear > 0,
    };
    session.setMyCar(snap);

    for (const ai of this.ai) {
      if (ai.finished && ai.finishTime < 0) ai.finishTime = Math.max(1, hostNow - this.raceStart);
      session.setAISnapshot(ai.id, ai.snapshot());
    }
  }

  private updateRemotes(dt: number) {
    const session = this.session;
    if (!session) return;
    const now = performance.now();
    const seen = new Set<string>();
    for (const [id, entry] of session.cars) {
      if (id === session.me.peerId) continue;
      seen.add(id);
      let rc = this.remotes.get(id);
      if (!rc) {
        const meta = session.players.get(id);
        const paint = this.paintFor(meta?.color ?? 'cyan');
        const def = carById(meta?.car);
        const model = new CarModel(paint.color, paint.accent, { castShadow: true, def, ...liveryFor(meta ? { uid: meta.uid, name: meta.name } : { uid: id, name: 'Driver' }) });
        model.group.visible = true;
        this.scene.add(model.group);
        const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, shape: new CANNON.Box(halfExtents(def)) });
        body.position.set(entry.snap.p[0], RIDE_HEIGHT, entry.snap.p[2]);
        body.quaternion.set(entry.snap.q[0], entry.snap.q[1], entry.snap.q[2], entry.snap.q[3]);
        this.physics.addBody(body);
        rc = {
          model,
          buffer: [],
          stale: 0,
          isAI: !!meta?.isAI,
          body,
          damage: new DamageState(def),
          prev: new THREE.Vector3(entry.snap.p[0], 0, entry.snap.p[2]),
          vel: new THREE.Vector3(),
          name: meta?.name ?? 'Driver',
        };
        if (meta && !meta.isAI) {
          const sprite = makeNameSprite(meta.name);
          sprite.position.set(0, 2.35, 0);
          model.group.add(sprite);
        }
        this.remotes.set(id, rc);
      }
      if (entry.snap !== rc.lastSnap) {
        rc.lastSnap = entry.snap;
        rc.buffer.push({ snap: entry.snap, t: now });
        if (rc.buffer.length > 40) rc.buffer.shift();
        this.syncRemoteDamage(rc, entry.snap);
      }
      rc.stale = 0;
      rc.model.group.visible = true;
      this.applyRemote(rc, now, dt);
    }
    for (const [id, rc] of this.remotes) {
      if (!seen.has(id)) {
        rc.stale += dt;
        if (rc.stale > 4) rc.model.group.visible = false;
        else this.applyRemote(rc, now, dt);
      } else {
        const entry = session.cars.get(id);
        if (entry && performance.now() - entry.at > 5000) rc.model.group.visible = false;
      }
      // a car that has gone is no longer something to crash into
      rc.body.collisionResponse = rc.model.group.visible;
      if (!rc.model.group.visible) rc.body.position.set(0, -50, 0);
    }
  }

  /** Show the dents another player (or the host's AI) reports for its car. */
  private syncRemoteDamage(rc: RemoteCar, snap: CarSnapshot) {
    const dm = snap.dm;
    if (!dm) return;
    const zones = rc.damage.zones;
    if (dm.every((x, i) => x < zones[i] - 0.1)) {
      rc.damage.reset();
      rc.model.repair();
      return;
    }
    const pp = this.player?.vehicle.position;
    const g = rc.model.group.position;
    const dist = pp ? Math.hypot(g.x - pp.x, g.z - pp.z) : 999;
    for (let z = 0; z < 4; z++) {
      const add = dm[z] - zones[z];
      if (add > 0.03) {
        zones[z] = dm[z];
        if ((getState().settings.damage ?? 'full') === 'off') continue;
        const pieces = rc.model.applyDamage(zoneCentre(z as Zone, rc.damage.dims), zonePush(z as Zone), add, dm[z], z);
        this.spawnDebris(rc.model, pieces, rc.vel, clamp(1 - dist / 90, 0, 1));
      }
    }
    if (snap.dc && snap.dc.length >= 8) {
      rc.damage.setFrom(dm, snap.dc);
      rc.model.setDamageState(rc.damage.corners, rc.damage.tyres);
    }
    if (rc.damage.smoke > 0 && this.frameCount % 3 === 0) {
      /* smoke is drawn every frame in applyRemote */
    }
  }

  private applyRemote(rc: RemoteCar, now: number, dt: number) {
    if (!rc.buffer.length) return;
    const renderT = now - 110;
    let a = rc.buffer[0];
    let b = rc.buffer[rc.buffer.length - 1];
    for (let i = 0; i < rc.buffer.length - 1; i++) {
      if (rc.buffer[i].t <= renderT && rc.buffer[i + 1].t >= renderT) {
        a = rc.buffer[i];
        b = rc.buffer[i + 1];
        break;
      }
    }
    const span = Math.max(1, b.t - a.t);
    const alpha = clamp((renderT - a.t) / span, 0, 1);
    const pa = new THREE.Vector3(...a.snap.p);
    const pb = new THREE.Vector3(...b.snap.p);
    const pos = pa.lerp(pb, alpha);
    const qa = new THREE.Quaternion(...a.snap.q);
    const qb = new THREE.Quaternion(...b.snap.q);
    const quat = qa.slerp(qb, alpha);
    rc.model.group.position.set(pos.x, 0, pos.z);
    rc.model.group.quaternion.copy(quat);
    rc.model.setWheelState(a.snap.st, a.snap.v, dt);
    rc.model.setLights(!!a.snap.bk, a.snap.nit, Math.abs(a.snap.v) * 3.6);
    // the solid body follows the drawn car, with matching velocity so hits feel right
    if (dt > 0) {
      rc.vel.set((pos.x - rc.prev.x) / dt, 0, (pos.z - rc.prev.z) / dt);
      if (rc.vel.lengthSq() > 90 * 90) rc.vel.set(0, 0, 0);
    }
    rc.prev.set(pos.x, 0, pos.z);
    rc.body.position.set(pos.x, RIDE_HEIGHT, pos.z);
    rc.body.quaternion.set(quat.x, quat.y, quat.z, quat.w);
    rc.body.velocity.set(rc.vel.x, 0, rc.vel.z);
    if (rc.damage.smoke > 0 && this.frameCount % 3 === 0 && (getState().settings.damage ?? 'full') !== 'off') {
      const p = rc.model.group.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.95, rc.damage.engineZ));
      this.effects.engineSmoke(p, rc.vel, rc.damage.smoke);
    }
  }

  // -------------------------------------------------------------------------
  // results
  // -------------------------------------------------------------------------

  private maybeEndRace(hostNow: number) {
    const session = this.session;
    if (!session || !session.isHost || this.resultsSent) return;
    const players = session.netPlayers();
    const humans = players.filter((p) => !p.isAI);
    const finished = players.filter((p) => p.finished);
    if (finished.length > 0 && this.firstFinisherAt === 0) this.firstFinisherAt = hostNow;
    const allDone = humans.length > 0 && humans.every((p) => p.finished);
    const timeout = this.firstFinisherAt > 0 && hostNow - this.firstFinisherAt > 30000;
    if (!allDone && !timeout) return;

    const bestLaps = players.filter((p) => !p.isAI && p.bestLap > 0).map((p) => p.bestLap);
    const fastest = bestLaps.length ? Math.min(...bestLaps) : 0;
    const rows: ResultRow[] = players.map((p, i) => {
      const credits = p.isAI
        ? 0
        : p.finished
          ? (REWARD_TABLE[i] ?? 80) + (p.bestLap > 0 && p.bestLap === fastest ? BEST_LAP_BONUS : 0)
          : 60;
      return {
        uid: p.uid,
        name: p.name,
        color: p.color,
        position: i + 1,
        totalTime: p.finishTime,
        bestLap: p.bestLap,
        isAI: p.isAI,
        credits,
        finished: p.finished,
      };
    });
    this.resultsSent = true;
    session.endRace(rows);
  }

  private onRaceFinished() {
    const session = this.session;
    if (!session) return;
    const results = session.race.results ?? [];
    set({ phase: 'finished', results });
    this.cameraRig.mode = 'orbit';
    this.cameraRig.cinematic = true;
    if (!this.rewarded) {
      this.rewarded = true;
      const profile = getState().profile;
      const row = results.find((r) => r.uid === profile?.uid);
      if (profile && row) {
        getBackend()
          .award(profile.uid, row.credits, {
            races: 1,
            wins: row.position === 1 ? 1 : 0,
            podiums: row.position <= 3 ? 1 : 0,
            bestLapMs: this.bestLap,
            distanceKm: (this.track.length * this.completedLaps) / 1000,
          })
          .then((p) => set({ profile: p }))
          .catch(() => {});
      }
    }
  }

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------

  private pushHud(kmh: number, rpm: number) {
    const session = this.session;
    if (!session) return;
    const players = session.netPlayers();
    const idx = players.findIndex((p) => p.peerId === session.me.peerId);
    const pos = idx >= 0 ? idx + 1 : 1;
    const now = performance.now();
    if (this.lastPos && pos !== this.lastPos && session.race.phase === 'racing' && !this.finished && now - this.posSince > 900) {
      if (pos < this.lastPos) {
        const passed = players[pos]; // the driver now just behind you
        callout(`P${pos}`, passed ? `Overtook ${passed.name}` : 'Position gained', 'good', 1500);
      } else {
        const by = players[pos - 2];
        callout(`P${pos}`, by ? `Passed by ${by.name}` : 'Position lost', 'bad', 1500);
      }
      this.posSince = now;
    }
    if (pos !== this.lastPos) this.lastPos = pos;
    updateHud({
      speed: kmh,
      gear: this.player?.vehicle.gear ?? 1,
      rpm,
      nitro: this.nitro,
      lap: Math.min(TRACK_LAPS, this.completedLaps + 1),
      totalLaps: TRACK_LAPS,
      position: idx >= 0 ? idx + 1 : 1,
      lapTime: this.finished ? this.finishTime : this.lapStart ? Math.max(0, Date.now() + session.clockOffset - this.lapStart) : 0,
      lastLap: this.lastLap,
      bestLap: this.bestLap,
      wrongWay: this.wrongWay,
      drifting: this.drifting,
      offroad: this.offroad,
      finished: this.finished,
      damage: packDamage(this.playerDamage),
      parts: {
        corners: this.playerDamage.corners.map((c) => Math.round(c * 50) / 50),
        tyres: this.playerDamage.tyres.map((c) => Math.round(c * 50) / 50),
        engine: Math.round(this.playerDamage.engine * 50) / 50,
        gearbox: Math.round(this.playerDamage.gearbox * 50) / 50,
        temp: Math.round(this.playerDamage.temp * 50) / 50,
      },
      draft: Math.round(this.draft * 20) / 20,
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    this.input.dispose();
    this.audio.dispose();
    this.post.dispose();
    this.renderer.dispose();
  }
}

function makeNameSprite(name: string) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);
  ctx.font = '600 56px "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = name.toUpperCase();
  const w = Math.min(480, ctx.measureText(label).width + 56);
  ctx.fillStyle = 'rgba(12,14,18,0.72)';
  ctx.beginPath();
  ctx.roundRect(256 - w / 2, 30, w, 68, 10);
  ctx.fill();
  ctx.fillStyle = '#f2f2f2';
  ctx.fillText(label, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(3.6, 0.9, 1);
  return sprite;
}
