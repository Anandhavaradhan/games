import type {
  CarSnapshot,
  NetMsg,
  NetPlayer,
  PlayerMeta,
  PlayerProfile,
  RaceState,
  ResultRow,
} from '../types';
import { createTransport, type Transport, type TransportEvents } from './transport';
import { getBackend } from '../backend';
import { set, toast } from '../store/store';
import { TRACK_LAPS } from '../config';
import { roomCode as makeCode } from '../lib/math';

export interface SessionEvents {
  onRace?: (race: RaceState) => void;
  onPlayers?: (players: NetPlayer[]) => void;
}

interface MigrationState {
  active: boolean;
  startedAt: number;
  candidates: string[];
  index: number;
}

/**
 * Authoritative-session layer on top of the transport.
 *
 * The host owns race state and aggregates every car snapshot into a 15 Hz
 * state broadcast. Clients simulate their own car and stream 20 Hz snapshots.
 * If the host disappears, every peer computes the same successor from the last
 * known roster (lowest priority wins), the successor claims the role and the
 * remaining clients reconnect to it. No race state is lost because each client
 * keeps simulating locally throughout the hand-over.
 */
export class NetSession {
  transport?: Transport;
  readonly me: PlayerMeta;
  isHost: boolean;
  hostId: string | null = null;
  players = new Map<string, PlayerMeta>();
  cars = new Map<string, { snap: CarSnapshot; at: number }>();
  aiCars = new Map<string, CarSnapshot>();
  race: RaceState = {
    phase: 'lobby',
    laps: TRACK_LAPS,
    countdownEnd: 0,
    startTime: 0,
    finishedAt: 0,
  };
  readonly code: string;
  readonly profile: PlayerProfile;
  readonly solo: boolean;
  clockOffset = 0;
  mySnap: CarSnapshot | null = null;
  private stateAcc = 0;
  private carAcc = 0;
  private pingAcc = 0;
  private migAcc = 0;
  private seq = 0;
  private nextPriority = 1;
  private rtts = new Map<string, number>();
  private migration: MigrationState = { active: false, startedAt: 0, candidates: [], index: 0 };
  private lastStateAt = Date.now();
  private welcomeWaiters: Array<() => void> = [];
  private events: SessionEvents = {};
  private closed = false;

  private constructor(profile: PlayerProfile, color: string, code: string, isHost: boolean, solo: boolean) {
    this.profile = profile;
    this.code = code;
    this.isHost = isHost;
    this.solo = solo;
    this.me = {
      uid: profile.uid,
      peerId: '',
      name: profile.name,
      color,
      priority: isHost ? 0 : Number.MAX_SAFE_INTEGER,
      ready: true,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
    };
  }

  static async solo(profile: PlayerProfile, color: string): Promise<NetSession> {
    const s = new NetSession(profile, color, 'SOLO', true, true);
    s.me.peerId = `solo-${profile.uid}`;
    s.hostId = s.me.peerId;
    s.players.set(s.me.peerId, { ...s.me });
    s.addAI();
    set({ roomCode: null, isHost: true, transportMode: 'none', netStatus: 'online', players: s.netPlayers() });
    return s;
  }

  static async create(profile: PlayerProfile, color: string): Promise<NetSession> {
    const code = makeCode();
    const s = new NetSession(profile, color, code, true, false);
    await s.initTransport(`apex-${code.toLowerCase()}-host`);
    s.players.set(s.me.peerId, { ...s.me });
    s.addAI();
    await getBackend().createRoom(code, {
      uid: profile.uid,
      peerId: s.me.peerId,
      name: profile.name,
    });
    set({
      roomCode: code,
      isHost: true,
      transportMode: s.transport!.type,
      netStatus: 'online',
      players: s.netPlayers(),
      race: s.race,
    });
    return s;
  }

  static async join(profile: PlayerProfile, color: string, code: string): Promise<NetSession> {
    const clean = code.trim().toUpperCase();
    if (!clean) throw new Error('Enter a room code');
    const s = new NetSession(profile, color, clean, false, false);
    await s.initTransport();
    const room = await getBackend().joinRoom(clean, {
      uid: profile.uid,
      peerId: s.me.peerId,
      name: profile.name,
      color,
    });
    // Rooms are discovered through the backend when available; otherwise the
    // host registers a deterministic PeerJS id derived from the room code.
    s.hostId = room?.hostPeerId || `apex-${clean.toLowerCase()}-host`;
    s.transport?.connect(s.hostId);
    s.sendHello();
    set({ netStatus: 'connecting', transportMode: s.transport!.type });
    await s.waitForWelcome(7000);
    set({
      roomCode: clean,
      isHost: false,
      transportMode: s.transport!.type,
      netStatus: 'online',
      players: s.netPlayers(),
      race: s.race,
    });
    return s;
  }

  private async initTransport(requestedId?: string) {
    const events: TransportEvents = {
      onMessage: (msg, from) => this.handle(msg, from),
      onPeerDisconnected: (id) => this.onPeerGone(id),
    };
    this.transport = await createTransport(this.code, events, false, requestedId);
    this.me.peerId = this.transport.id;
    this.players.set(this.me.peerId, { ...this.me });
  }

  addAI() {
    const roster = [
      { id: 'ai-viper', name: 'L. MORENO', color: '#a8160f' },
      { id: 'ai-ghost', name: 'J. HALE', color: '#1d3f78' },
      { id: 'ai-rook', name: 'K. TANAKA', color: '#e9eaec' },
    ];
    roster.forEach((r, i) => {
      this.players.set(r.id, {
        uid: r.id,
        peerId: r.id,
        name: r.name,
        color: r.color,
        priority: 500 + i,
        ready: true,
        isAI: true,
        joinedAt: Date.now(),
        lastSeen: Date.now(),
      });
    });
  }

  // -------------------------------------------------------------------------
  // messaging
  // -------------------------------------------------------------------------

  private handle(msg: NetMsg, from: string) {
    switch (msg.t) {
      case 'hello':
        this.onHello(msg, from);
        break;
      case 'welcome':
        this.onWelcome(msg);
        break;
      case 'car':
        if (this.isHost) {
          const snap = msg.s;
          this.cars.set(from, { snap, at: performance.now() });
          const p = this.players.get(from);
          if (p) p.lastSeen = Date.now();
        }
        break;
      case 'state':
        if (!this.isHost) this.onState(msg);
        break;
      case 'hostClaim':
        this.onHostClaim(msg, from);
        break;
      case 'ping':
        if (this.isHost) this.transport?.send(from, { t: 'pong', from: this.me.peerId, n: msg.n });
        break;
      case 'pong': {
        const rtt = Math.max(1, performance.now() - msg.n);
        this.rtts.set(from, rtt);
        break;
      }
      case 'leave':
        this.onPeerGone(from);
        break;
      case 'ready': {
        const p = this.players.get(from);
        if (p) p.ready = msg.ready;
        this.pushStore();
        break;
      }
      case 'startRace':
        if (!this.isHost) {
          this.race = msg.race;
          this.pushStore();
        }
        break;
    }
  }

  private onHello(msg: Extract<NetMsg, { t: 'hello' }>, from: string) {
    if (!this.isHost) return;
    const meta: PlayerMeta = {
      ...msg.player,
      peerId: from,
      priority: this.nextPriority++,
      lastSeen: Date.now(),
      ready: true,
    };
    this.players.set(from, meta);
    this.transport?.send(from, {
      t: 'welcome',
      from: this.me.peerId,
      hostId: this.me.peerId,
      players: this.playerList(),
      race: this.race,
      youPriority: meta.priority,
    });
    this.broadcastState();
    this.pushStore();
    toast(`${meta.name} joined the grid`, 'net');
  }

  private onWelcome(msg: Extract<NetMsg, { t: 'welcome' }>) {
    this.me.priority = msg.youPriority;
    this.hostId = msg.hostId;
    this.players = new Map(msg.players.map((p) => [p.peerId, p]));
    this.players.set(this.me.peerId, { ...this.me });
    this.race = msg.race;
    this.lastStateAt = Date.now();
    this.pushStore();
    this.sendCarNow();
    this.welcomeWaiters.forEach((w) => w());
    this.welcomeWaiters = [];
  }

  private onState(msg: Extract<NetMsg, { t: 'state' }>) {
    if (this.hostId && msg.from !== this.hostId) {
      // A new authoritative host appeared (migration or split-brain recovery).
      this.hostId = msg.from;
      this.migration.active = false;
      this.transport?.connect(msg.from);
      this.sendHello();
      set({ netStatus: 'online' });
    }
    this.lastStateAt = Date.now();
    this.race = msg.race;
    this.clockOffset = msg.now - Date.now();
    this.players = new Map(msg.players.map((p) => [p.peerId, p]));
    this.players.set(this.me.peerId, { ...this.me });
    const now = performance.now();
    this.cars = new Map(Object.entries(msg.cars).map(([k, s]) => [k, { snap: s, at: now }]));
    this.pushStore();
  }

  private onHostClaim(msg: Extract<NetMsg, { t: 'hostClaim' }>, from: string) {
    if (this.isHost) {
      if (msg.priority < this.me.priority) this.stepDown(from);
      return;
    }
    if (from === this.me.peerId) return;
    const previous = this.hostId;
    this.hostId = from;
    this.migration.active = false;
    this.transport?.connect(from);
    this.sendHello();
    this.sendCarNow();
    const name = this.players.get(from)?.name ?? 'another driver';
    if (previous !== from) toast(`Host migrated to ${name}`, 'net');
    set({ netStatus: 'online', isHost: false });
  }

  private onPeerGone(id: string) {
    if (this.closed) return;
    if (this.isHost) {
      const p = this.players.get(id);
      if (p && !p.isAI) {
        this.players.delete(id);
        this.cars.delete(id);
        this.rtts.delete(id);
        toast(`${p.name} left the grid`, 'net');
        this.broadcastState();
        this.pushStore();
      }
    } else if (id === this.hostId) {
      this.lastStateAt = 0;
    }
  }

  private sendHello() {
    if (!this.hostId) return;
    this.transport?.send(this.hostId, { t: 'hello', from: this.me.peerId, player: this.me });
  }

  private waitForWelcome(ms: number) {
    return new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('The host did not respond')), ms);
      this.welcomeWaiters.push(() => {
        window.clearTimeout(timer);
        resolve();
      });
    });
  }

  // -------------------------------------------------------------------------
  // host migration
  // -------------------------------------------------------------------------

  private beginMigration() {
    const candidates = [...this.players.values()]
      .filter((p) => !p.isAI && p.peerId !== this.hostId)
      .sort((a, b) => a.priority - b.priority || a.peerId.localeCompare(b.peerId))
      .map((p) => p.peerId);
    this.migration = { active: true, startedAt: Date.now(), candidates, index: 0 };
    candidates.forEach((id) => this.transport?.connect(id));
    set({ netStatus: 'migrating' });
    toast('Host connection lost — electing a new host', 'net');
    if (candidates[0] === this.me.peerId) this.becomeHost();
  }

  private becomeHost() {
    const wasHost = this.isHost;
    const oldHost = this.hostId;
    if (oldHost && oldHost !== this.me.peerId) {
      // the old host has gone: take them off the grid
      this.players.delete(oldHost);
      this.cars.delete(oldHost);
    }
    this.isHost = true;
    this.hostId = this.me.peerId;
    this.migration.active = false;
    this.lastStateAt = Date.now();
    this.nextPriority =
      Math.max(1, ...[...this.players.values()].map((p) => (isFinite(p.priority) ? p.priority : 0))) + 1;
    if (this.race.phase === 'countdown' && Date.now() + this.clockOffset >= this.race.countdownEnd) {
      this.race = { ...this.race, phase: 'racing', startTime: Date.now() };
    }
    for (const id of this.players.keys()) if (id !== this.me.peerId) this.transport?.connect(id);
    this.transport?.broadcast({ t: 'hostClaim', from: this.me.peerId, priority: this.me.priority });
    getBackend().setHost(this.code, this.me.peerId, this.me.uid).catch(() => {});
    getBackend().award(this.profile.uid, 0, { hostMigrations: 1 }).catch(() => {});
    this.broadcastState();
    this.pushStore();
    if (!wasHost) toast('You are the new host — the race continues', 'success');
    set({ isHost: true, netStatus: 'online' });
  }

  private stepDown(newHost: string) {
    this.isHost = false;
    this.hostId = newHost;
    this.migration.active = false;
    this.transport?.connect(newHost);
    this.sendHello();
    this.sendCarNow();
    set({ isHost: false, netStatus: 'online' });
  }

  // -------------------------------------------------------------------------
  // per-frame
  // -------------------------------------------------------------------------

  tick(dt: number) {
    if (this.closed) return;
    if (this.isHost) {
      this.stateAcc += dt;
      if (this.stateAcc >= 1 / 15) {
        this.stateAcc = 0;
        this.broadcastState();
        this.prunePlayers();
      }
    } else if (!this.solo) {
      this.carAcc += dt;
      if (this.carAcc >= 1 / 20) {
        this.carAcc = 0;
        this.sendCarNow();
      }
      this.pingAcc += dt;
      if (this.pingAcc >= 1) {
        this.pingAcc = 0;
        if (this.hostId) this.transport?.send(this.hostId, { t: 'ping', from: this.me.peerId, n: performance.now() });
      }
      this.migAcc += dt;
      if (this.migAcc >= 0.25) {
        this.migAcc = 0;
        this.checkMigration();
      }
    }
  }

  private checkMigration() {
    if (this.isHost || this.solo) return;
    const now = Date.now();
    if (!this.migration.active && now - this.lastStateAt > 3200) this.beginMigration();
    if (!this.migration.active) return;
    const candidate = this.migration.candidates[this.migration.index];
    if (!candidate) return;
    if (candidate === this.me.peerId) {
      this.becomeHost();
      return;
    }
    if (now - this.migration.startedAt > 2800) {
      this.migration.index++;
      this.migration.startedAt = now;
      const next = this.migration.candidates[this.migration.index];
      if (next) this.transport?.connect(next);
    }
  }

  private prunePlayers() {
    const now = Date.now();
    let changed = false;
    for (const [id, p] of this.players) {
      if (id === this.me.peerId || p.isAI) continue;
      if (p.lastSeen && now - p.lastSeen > 12000) {
        this.players.delete(id);
        this.cars.delete(id);
        changed = true;
      }
    }
    if (changed) {
      this.broadcastState();
      this.pushStore();
    }
  }

  // -------------------------------------------------------------------------
  // public API used by the game
  // -------------------------------------------------------------------------

  setMyCar(snap: CarSnapshot) {
    this.mySnap = snap;
    if (this.isHost) this.cars.set(this.me.peerId, { snap, at: performance.now() });
  }

  setAISnapshot(id: string, snap: CarSnapshot) {
    this.aiCars.set(id, snap);
  }

  private sendCarNow() {
    if (!this.mySnap || !this.hostId || this.isHost) return;
    this.transport?.send(this.hostId, { t: 'car', from: this.me.peerId, s: this.mySnap });
  }

  private playerList(): PlayerMeta[] {
    const now = Date.now();
    return [...this.players.values()].filter(
      (p) => p.isAI || p.peerId === this.me.peerId || !p.lastSeen || now - p.lastSeen < 15000,
    );
  }

  private broadcastState() {
    if (!this.transport || !this.isHost) return;
    const cars: Record<string, CarSnapshot> = {};
    const now = performance.now();
    for (const [k, v] of this.cars) {
      if (now - v.at < 5000) cars[k] = v.snap;
      else this.cars.delete(k);
    }
    for (const [k, v] of this.aiCars) cars[k] = v;
    this.transport.broadcast({
      t: 'state',
      from: this.me.peerId,
      seq: ++this.seq,
      race: this.race,
      cars,
      players: this.playerList(),
      now: Date.now(),
    });
  }

  netPlayers(): NetPlayer[] {
    const arr = [...this.players.values()].map((p) => {
      const snap =
        p.peerId === this.me.peerId
          ? this.mySnap
          : this.cars.get(p.peerId)?.snap ?? this.aiCars.get(p.peerId);
      return {
        ...p,
        ping: this.rtts.get(p.peerId) ?? 0,
        progress: (snap?.lap ?? 1) + (snap?.pr ?? 0),
        finished: (snap?.ft ?? 0) > 0,
        finishTime: snap?.ft ?? 0,
        bestLap: snap?.bl ?? 0,
      };
    });
    arr.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    return arr;
  }

  startRace() {
    if (!this.isHost) return;
    const now = Date.now();
    this.race = {
      phase: 'countdown',
      laps: TRACK_LAPS,
      countdownEnd: now + 3800,
      startTime: 0,
      finishedAt: 0,
      results: [],
    };
    this.broadcastState();
    this.pushStore();
    window.setTimeout(() => {
      if (!this.isHost || this.closed) return;
      if (this.race.phase === 'countdown') {
        this.race = { ...this.race, phase: 'racing', startTime: Date.now() };
        this.broadcastState();
        this.pushStore();
      }
    }, 4000);
  }

  endRace(results: ResultRow[]) {
    if (!this.isHost) return;
    this.race = { ...this.race, phase: 'finished', finishedAt: Date.now(), results };
    this.broadcastState();
    this.pushStore();
  }

  pushStore() {
    if (this.closed) return;
    set({ players: this.netPlayers(), race: this.race, isHost: this.isHost });
  }

  async leave() {
    if (this.closed) return;
    this.closed = true;
    try {
      if (this.isHost && !this.solo) {
        this.transport?.broadcast({ t: 'leave', from: this.me.peerId });
        await getBackend().leaveRoom(this.code, this.profile.uid);
      } else if (this.hostId) {
        this.transport?.send(this.hostId, { t: 'leave', from: this.me.peerId });
      }
    } catch {
      /* ignore */
    }
    this.transport?.close();
  }
}
