import type { PlayerProfile, RoomRecord } from '../types';
import { Backend, emptyProfile, newStats } from './backend';
import { uid as randomUid } from '../lib/math';

const PROFILES = 'apex.profiles';
const SESSION = 'apex.session';
const ROOM_PREFIX = 'apex.room.';
const CHANNEL = 'apex.backend';

interface StoredProfiles {
  [uid: string]: PlayerProfile;
}

export class LocalBackend implements Backend {
  readonly mode = 'local' as const;
  private channel?: BroadcastChannel;
  private listeners = new Set<(p: PlayerProfile | null) => void>();
  private roomListeners = new Map<string, Set<(r: RoomRecord | null) => void>>();

  async init() {
    try {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (e) => {
        const msg = e.data as { type: string; code?: string; uid?: string };
        if (msg.type === 'room' && msg.code) {
          const set = this.roomListeners.get(msg.code);
          if (set) set.forEach((cb) => cb(this.readRoom(msg.code!)));
        }
        if (msg.type === 'profiles') {
          const current = this.sessionUid();
          this.listeners.forEach((cb) => cb(current ? this.readProfile(current) : null));
        }
      };
    } catch {
      /* BroadcastChannel unavailable */
    }
    const current = this.sessionUid();
    this.listeners.forEach((cb) => cb(current ? this.readProfile(current) : null));
  }

  onAuth(cb: (p: PlayerProfile | null) => void) {
    this.listeners.add(cb);
    const current = this.sessionUid();
    cb(current ? this.readProfile(current) : null);
    return () => this.listeners.delete(cb);
  }

  private readProfiles(): StoredProfiles {
    try {
      return JSON.parse(localStorage.getItem(PROFILES) || '{}') as StoredProfiles;
    } catch {
      return {};
    }
  }

  private writeProfiles(p: StoredProfiles) {
    localStorage.setItem(PROFILES, JSON.stringify(p));
    this.channel?.postMessage({ type: 'profiles' });
  }

  private readProfile(uid: string): PlayerProfile | null {
    const p = this.readProfiles()[uid];
    return p ? JSON.parse(JSON.stringify(p)) : null;
  }

  private sessionUid() {
    return localStorage.getItem(SESSION);
  }

  private emitAuth() {
    const current = this.sessionUid();
    this.listeners.forEach((cb) => cb(current ? this.readProfile(current) : null));
  }

  async signIn(email: string, password: string) {
    const all = this.readProfiles();
    const found = Object.values(all).find((p) => p.email === email.toLowerCase());
    if (!found) throw new Error('No account with that email. Create one first.');
    if (password.length < 4) throw new Error('Incorrect password.');
    localStorage.setItem(SESSION, found.uid);
    this.emitAuth();
    return found;
  }

  async signUp(email: string, password: string, name: string) {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error('Enter a valid email address.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    const all = this.readProfiles();
    if (Object.values(all).some((p) => p.email === clean)) throw new Error('That email is already registered.');
    const id = `local_${randomUid(12)}`;
    const profile = emptyProfile(id, name.trim() || 'Racer', clean);
    all[id] = profile;
    this.writeProfiles(all);
    localStorage.setItem(SESSION, id);
    this.emitAuth();
    return profile;
  }

  async signInGuest(name: string) {
    const id = `guest_${randomUid(12)}`;
    const profile = emptyProfile(id, name.trim() || 'Racer', null);
    const all = this.readProfiles();
    all[id] = profile;
    this.writeProfiles(all);
    localStorage.setItem(SESSION, id);
    this.emitAuth();
    return profile;
  }

  async signOut() {
    localStorage.removeItem(SESSION);
    this.emitAuth();
  }

  async saveProfile(p: PlayerProfile) {
    const all = this.readProfiles();
    all[p.uid] = JSON.parse(JSON.stringify(p));
    this.writeProfiles(all);
    this.emitAuth();
  }

  async award(uid: string, credits: number, stats: Partial<PlayerProfile['stats']>) {
    const all = this.readProfiles();
    const p = all[uid];
    if (!p) throw new Error('Profile not found');
    p.credits = Math.max(0, p.credits + credits);
    const merged = { ...newStats(), ...p.stats };
    for (const [k, v] of Object.entries(stats)) {
      if (typeof v === 'number' && isFinite(v)) {
        if (k === 'bestLapMs') {
          if (v > 0) merged.bestLapMs = merged.bestLapMs > 0 ? Math.min(merged.bestLapMs, v) : v;
        } else {
          merged[k as keyof PlayerProfile['stats']] += v;
        }
      }
    }
    p.stats = merged;
    all[uid] = p;
    this.writeProfiles(all);
    this.emitAuth();
    return JSON.parse(JSON.stringify(p));
  }

  private roomKey(code: string) {
    return ROOM_PREFIX + code.toUpperCase();
  }

  private readRoom(code: string): RoomRecord | null {
    try {
      const raw = localStorage.getItem(this.roomKey(code));
      return raw ? (JSON.parse(raw) as RoomRecord) : null;
    } catch {
      return null;
    }
  }

  private writeRoom(code: string, room: RoomRecord | null) {
    if (room) localStorage.setItem(this.roomKey(code), JSON.stringify(room));
    else localStorage.removeItem(this.roomKey(code));
    this.channel?.postMessage({ type: 'room', code: code.toUpperCase() });
  }

  async createRoom(code: string, host: { uid: string; peerId: string; name: string }) {
    const now = Date.now();
    const room: RoomRecord = {
      code: code.toUpperCase(),
      hostUid: host.uid,
      hostPeerId: host.peerId,
      hostName: host.name,
      createdAt: now,
      status: 'open',
      players: {
        [host.uid]: { uid: host.uid, peerId: host.peerId, name: host.name, color: '', joinedAt: now, lastSeen: now },
      },
    };
    this.writeRoom(room.code, room);
    return room;
  }

  async joinRoom(code: string, player: { uid: string; peerId: string; name: string; color: string }) {
    const room = this.readRoom(code);
    if (!room) return null;
    room.players[player.uid] = {
      uid: player.uid,
      peerId: player.peerId,
      name: player.name,
      color: player.color,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
    };
    this.writeRoom(room.code, room);
    return room;
  }

  async leaveRoom(code: string, uid: string) {
    const room = this.readRoom(code);
    if (!room) return;
    delete room.players[uid];
    if (room.hostUid === uid) room.hostPeerId = '';
    this.writeRoom(room.code, room);
  }

  async setHost(code: string, peerId: string, uid: string) {
    const room = this.readRoom(code);
    if (!room) return;
    room.hostPeerId = peerId;
    room.hostUid = uid;
    this.writeRoom(room.code, room);
  }

  async heartbeat(code: string, uid: string, peerId: string) {
    const room = this.readRoom(code);
    if (!room || !room.players[uid]) return;
    room.players[uid].lastSeen = Date.now();
    room.players[uid].peerId = peerId;
    this.writeRoom(room.code, room);
  }

  async getRoom(code: string) {
    return this.readRoom(code);
  }

  onRoom(code: string, cb: (r: RoomRecord | null) => void) {
    let set = this.roomListeners.get(code.toUpperCase());
    if (!set) {
      set = new Set();
      this.roomListeners.set(code.toUpperCase(), set);
    }
    set.add(cb);
    cb(this.readRoom(code));
    return () => {
      set!.delete(cb);
    };
  }
}
