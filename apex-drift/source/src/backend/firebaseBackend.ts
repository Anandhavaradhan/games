import type { PlayerProfile, RoomRecord } from '../types';
import { Backend, emptyProfile, newStats } from './backend';
import { FIREBASE_CONFIG } from '../config';

type AnyRec = Record<string, any>;

/**
 * Real Firebase implementation: Auth for accounts, Realtime Database for
 * profiles, stats, credits and room/host presence. The SDK is loaded lazily so
 * the demo build never downloads it when no config is present.
 */
export class FirebaseBackend implements Backend {
  readonly mode = 'firebase' as const;
  private app: any;
  private auth: any;
  private db: any;
  private fns: AnyRec = {};
  private unsubAuth?: () => void;

  async init() {
    if (!FIREBASE_CONFIG) throw new Error('Missing Firebase config');
    const [{ initializeApp }, authMod, dbMod] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/database'),
    ]);
    this.app = initializeApp(FIREBASE_CONFIG);
    this.auth = authMod.getAuth(this.app);
    this.db = dbMod.getDatabase(this.app);
    this.fns = { ...authMod, ...dbMod };
    this.unsubAuth = authMod.onAuthStateChanged(this.auth, async (user: any) => {
      if (!user) {
        this.listeners.forEach((cb) => cb(null));
        return;
      }
      const profile = await this.ensureProfile(user);
      this.listeners.forEach((cb) => cb(profile));
    });
  }

  private listeners = new Set<(p: PlayerProfile | null) => void>();

  onAuth(cb: (p: PlayerProfile | null) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private async ensureProfile(user: any): Promise<PlayerProfile> {
    const { ref, get, set } = this.fns;
    const profileRef = ref(this.db, `players/${user.uid}`);
    const snap = await get(profileRef);
    if (snap.exists()) return snap.val() as PlayerProfile;
    const name = user.displayName || user.email?.split('@')[0] || 'Racer';
    const profile = emptyProfile(user.uid, name, user.email || null);
    await set(profileRef, profile);
    return profile;
  }

  async signIn(email: string, password: string) {
    const cred = await this.fns.signInWithEmailAndPassword(this.auth, email.trim(), password);
    return this.ensureProfile(cred.user);
  }

  async signUp(email: string, password: string, name: string) {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error('Enter a valid email address.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters.');
    const cred = await this.fns.createUserWithEmailAndPassword(this.auth, clean, password);
    if (cred.user) {
      try {
        await this.fns.updateProfile(cred.user, { displayName: name.trim() || 'Racer' });
      } catch {
        /* non fatal */
      }
    }
    return this.ensureProfile(cred.user);
  }

  async signInGuest(name: string) {
    const cred = await this.fns.signInAnonymously(this.auth);
    try {
      await this.fns.updateProfile(cred.user, { displayName: name.trim() || 'Racer' });
    } catch {
      /* non fatal */
    }
    return this.ensureProfile(cred.user);
  }

  async signOut() {
    await this.fns.signOut(this.auth);
  }

  async saveProfile(p: PlayerProfile) {
    const { ref, set } = this.fns;
    await set(ref(this.db, `players/${p.uid}`), p);
    this.listeners.forEach((cb) => cb(p));
  }

  async award(uid: string, credits: number, stats: Partial<PlayerProfile['stats']>) {
    const { ref, runTransaction } = this.fns;
    const result = await runTransaction(ref(this.db, `players/${uid}`), (cur: any) => {
      if (!cur) return cur;
      const merged = { ...newStats(), ...(cur.stats || {}) };
      cur.credits = Math.max(0, (cur.credits || 0) + credits);
      for (const [k, v] of Object.entries(stats)) {
        if (typeof v !== 'number' || !isFinite(v)) continue;
        if (k === 'bestLapMs') {
          if (v > 0) merged.bestLapMs = merged.bestLapMs > 0 ? Math.min(merged.bestLapMs, v) : v;
        } else {
          merged[k as keyof PlayerProfile['stats']] += v;
        }
      }
      cur.stats = merged;
      return cur;
    });
    if (!result.snapshot.exists()) throw new Error('Profile not found');
    return result.snapshot.val() as PlayerProfile;
  }

  async createRoom(code: string, host: { uid: string; peerId: string; name: string }) {
    const { ref, set, onDisconnect } = this.fns;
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
    await set(ref(this.db, `rooms/${room.code}`), room);
    try {
      onDisconnect(ref(this.db, `rooms/${room.code}/players/${host.uid}`)).remove();
    } catch {
      /* best effort */
    }
    return room;
  }

  async joinRoom(code: string, player: { uid: string; peerId: string; name: string; color: string }) {
    const { ref, get, update, onDisconnect } = this.fns;
    const roomRef = ref(this.db, `rooms/${code.toUpperCase()}`);
    const snap = await get(roomRef);
    if (!snap.exists()) return null;
    await update(ref(this.db, `rooms/${code.toUpperCase()}/players/${player.uid}`), {
      uid: player.uid,
      peerId: player.peerId,
      name: player.name,
      color: player.color,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
    });
    try {
      onDisconnect(ref(this.db, `rooms/${code.toUpperCase()}/players/${player.uid}`)).remove();
    } catch {
      /* best effort */
    }
    return (await get(roomRef)).val() as RoomRecord;
  }

  async leaveRoom(code: string, uid: string) {
    const { ref, remove, update } = this.fns;
    try {
      await remove(ref(this.db, `rooms/${code.toUpperCase()}/players/${uid}`));
      const roomSnap = await this.fns.get(ref(this.db, `rooms/${code.toUpperCase()}`));
      if (roomSnap.exists() && roomSnap.val().hostUid === uid) {
        await update(ref(this.db, `rooms/${code.toUpperCase()}`), { hostPeerId: '', hostUid: '' });
      }
    } catch {
      /* best effort */
    }
  }

  async setHost(code: string, peerId: string, uid: string) {
    const { ref, update } = this.fns;
    await update(ref(this.db, `rooms/${code.toUpperCase()}`), { hostPeerId: peerId, hostUid: uid });
  }

  async heartbeat(code: string, uid: string, peerId: string) {
    const { ref, update } = this.fns;
    try {
      await update(ref(this.db, `rooms/${code.toUpperCase()}/players/${uid}`), {
        lastSeen: Date.now(),
        peerId,
      });
    } catch {
      /* ignore transient errors */
    }
  }

  async getRoom(code: string) {
    const { ref, get } = this.fns;
    const snap = await get(ref(this.db, `rooms/${code.toUpperCase()}`));
    return (snap.val() as RoomRecord) ?? null;
  }

  onRoom(code: string, cb: (r: RoomRecord | null) => void) {
    const { ref, onValue } = this.fns;
    return onValue(ref(this.db, `rooms/${code.toUpperCase()}`), (snap: any) => cb(snap.val()));
  }
}
