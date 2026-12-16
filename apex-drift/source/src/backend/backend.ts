import type { PlayerProfile, RoomRecord } from '../types';

export type Stats = PlayerProfile['stats'];

export interface Backend {
  readonly mode: 'firebase' | 'local';
  init(): Promise<void>;
  onAuth(cb: (p: PlayerProfile | null) => void): () => void;
  signIn(email: string, password: string): Promise<PlayerProfile>;
  signUp(email: string, password: string, name: string): Promise<PlayerProfile>;
  signInGuest(name: string): Promise<PlayerProfile>;
  signOut(): Promise<void>;
  saveProfile(p: PlayerProfile): Promise<void>;
  award(uid: string, credits: number, stats: Partial<Stats>): Promise<PlayerProfile>;
  createRoom(code: string, host: { uid: string; peerId: string; name: string }): Promise<RoomRecord>;
  joinRoom(code: string, player: { uid: string; peerId: string; name: string; color: string }): Promise<RoomRecord | null>;
  leaveRoom(code: string, uid: string): Promise<void>;
  setHost(code: string, peerId: string, uid: string): Promise<void>;
  heartbeat(code: string, uid: string, peerId: string): Promise<void>;
  getRoom(code: string): Promise<RoomRecord | null>;
  onRoom(code: string, cb: (r: RoomRecord | null) => void): () => void;
}

export function newStats(): Stats {
  return { races: 0, wins: 0, podiums: 0, bestLapMs: 0, distanceKm: 0, hostMigrations: 0 };
}

export function emptyProfile(uid: string, name: string, email: string | null = null): PlayerProfile {
  return {
    uid,
    name,
    email,
    credits: 1500,
    stats: newStats(),
    ownedColors: ['cyan', 'magenta', 'amber'],
    equippedColor: 'cyan',
    createdAt: Date.now(),
  };
}
