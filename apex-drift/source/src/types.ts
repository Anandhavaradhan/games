export interface PlayerProfile {
  uid: string;
  name: string;
  email: string | null;
  credits: number;
  stats: {
    races: number;
    wins: number;
    podiums: number;
    bestLapMs: number;
    distanceKm: number;
    hostMigrations: number;
  };
  ownedColors: string[];
  equippedColor: string;
  /** Car in the garage (older profiles have none: the Apex GT). */
  equippedCar?: string;
  createdAt: number;
}

export interface CarPaint {
  id: string;
  name: string;
  color: string;
  accent: string;
  price: number;
}

export interface PlayerMeta {
  uid: string;
  peerId: string;
  name: string;
  color: string;
  /** Car id (older clients send none: the Apex GT). */
  car?: string;
  priority: number;
  ready: boolean;
  isAI?: boolean;
  joinedAt: number;
  lastSeen?: number;
}

export interface CarSnapshot {
  p: [number, number, number];
  q: [number, number, number, number];
  v: number;
  st: number;
  lap: number;
  cp: number;
  pr: number;
  ft: number;
  bl: number;
  nit: boolean;
  dr: boolean;
  /** Crash damage per zone [front, rear, left, right], 0..1. */
  dm?: [number, number, number, number];
  /** Brake lights on. */
  bk?: boolean;
  /** Corner damage then tyre pressure, eight numbers 0..1. */
  dc?: number[];
}

export interface RaceState {
  phase: 'lobby' | 'countdown' | 'racing' | 'finished';
  laps: number;
  countdownEnd: number;
  startTime: number;
  finishedAt: number;
  results?: ResultRow[];
}

export interface NetPlayer extends PlayerMeta {
  ping: number;
  progress: number;
  finished: boolean;
  finishTime: number;
  bestLap: number;
}

export type NetMsg =
  | { t: 'hello'; from: string; player: PlayerMeta }
  | { t: 'welcome'; from: string; hostId: string; players: PlayerMeta[]; race: RaceState; youPriority: number }
  | { t: 'car'; from: string; s: CarSnapshot }
  | {
      t: 'state';
      from: string;
      seq: number;
      race: RaceState;
      cars: Record<string, CarSnapshot>;
      players: PlayerMeta[];
      now: number;
    }
  | { t: 'hostClaim'; from: string; priority: number }
  | { t: 'ping'; from: string; n: number }
  | { t: 'pong'; from: string; n: number }
  | { t: 'leave'; from: string }
  | { t: 'ready'; from: string; ready: boolean }
  | { t: 'startRace'; from: string; race: RaceState };

export interface RoomRecord {
  code: string;
  hostUid: string;
  hostPeerId: string;
  hostName: string;
  createdAt: number;
  status: 'open' | 'racing';
  players: Record<
    string,
    { uid: string; peerId: string; name: string; color: string; joinedAt: number; lastSeen: number }
  >;
}

export interface ResultRow {
  uid: string;
  name: string;
  color: string;
  position: number;
  totalTime: number;
  bestLap: number;
  isAI?: boolean;
  credits: number;
  finished: boolean;
}
