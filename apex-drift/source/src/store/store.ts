import { useSyncExternalStore } from 'react';
import type { PlayerProfile, NetPlayer, ResultRow, RaceState } from '../types';
import { DEFAULT_SETTINGS } from '../config';

export type Phase = 'boot' | 'menu' | 'garage' | 'lobby' | 'countdown' | 'racing' | 'finished';
export type Quality = 'low' | 'medium' | 'high';

export interface HudState {
  speed: number;
  gear: number;
  rpm: number;
  nitro: number;
  lap: number;
  totalLaps: number;
  position: number;
  lapTime: number;
  lastLap: number;
  bestLap: number;
  wrongWay: boolean;
  drifting: boolean;
  offroad: boolean;
  finished: boolean;
  /** Damage per zone [front, rear, left, right], 0..1. */
  damage: [number, number, number, number];
  /**
   * What the damage broke: suspension per corner (0..1), tyre pressure per
   * corner (1 = full), engine and gearbox damage (0..1), engine temperature
   * (0.4 = normal, 1 = boiling).
   */
  parts: { corners: number[]; tyres: number[]; engine: number; gearbox: number; temp: number };
  /** Slipstream strength 0..1. */
  draft: number;
}

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'warn' | 'success' | 'net';
}

export interface Settings {
  quality: Quality;
  muted: boolean;
  music: boolean;
  camera: 'chase' | 'hood' | 'tv' | 'orbit';
  assists?: boolean;
  /** Crash damage: 'full' bends the car and changes how it drives, 'visual' only dents it. */
  damage?: 'full' | 'visual' | 'off';
  /** Vibrate the phone or controller on bumps and crashes. */
  haptics?: boolean;
  /** Driving help: 'full' keeps the car on the road and brakes for corners, 'steer' only helps steering. */
  drivingHelp?: 'off' | 'steer' | 'full';
  /** How a touch screen steers: on-screen buttons or tilting the device. */
  touchSteer?: 'buttons' | 'tilt';
  /** Reverse the tilt direction. */
  tiltFlip?: boolean;
  name: string;
}

export interface AppState {
  phase: Phase;
  booted: boolean;
  profile: PlayerProfile | null;
  backendMode: 'firebase' | 'local' | 'none';
  transportMode: 'peerjs' | 'local' | 'room' | 'none';
  netStatus: 'idle' | 'connecting' | 'online' | 'migrating' | 'offline';
  roomCode: string | null;
  isHost: boolean;
  players: NetPlayer[];
  race: RaceState;
  hud: HudState;
  settings: Settings;
  toasts: Toast[];
  results: ResultRow[] | null;
  authOpen: boolean;
  loadingText: string;
  countdown: number;
  paused: boolean;
  /** Big race message in the middle of the screen (overtakes, final lap...). */
  callout: { id: number; text: string; sub?: string; tone?: 'good' | 'bad' | 'info' } | null;
}

const initialHud: HudState = {
  speed: 0,
  gear: 1,
  rpm: 0,
  nitro: 1,
  lap: 1,
  totalLaps: 3,
  position: 1,
  lapTime: 0,
  lastLap: 0,
  bestLap: 0,
  wrongWay: false,
  drifting: false,
  offroad: false,
  finished: false,
  damage: [0, 0, 0, 0],
    parts: { corners: [0, 0, 0, 0], tyres: [1, 1, 1, 1], engine: 0, gearbox: 0, temp: 0.4 },
  draft: 0,
};

let state: AppState = {
  phase: 'boot',
  booted: false,
  profile: null,
  backendMode: 'none',
  transportMode: 'none',
  netStatus: 'idle',
  roomCode: null,
  isHost: false,
  players: [],
  race: { phase: 'lobby', laps: 3, countdownEnd: 0, startTime: 0, finishedAt: 0 },
  hud: initialHud,
  settings: loadSettings(),
  toasts: [],
  results: null,
  authOpen: false,
  loadingText: 'Warming up the grid',
  countdown: 0,
  paused: false,
  callout: null,
};

function loadSettings(): Settings {
  const touch = typeof window !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
  // phones and tablets get full driving help unless the player has chosen otherwise
  const base: Settings = { ...DEFAULT_SETTINGS, drivingHelp: touch ? 'full' : 'off' };
  try {
    const raw = localStorage.getItem('apex.settings');
    if (raw) return { ...base, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    /* ignore */
  }
  // first run on a phone or tablet: start one quality step down to keep the frame rate smooth
  return { ...base, quality: touch ? 'medium' : DEFAULT_SETTINGS.quality };
}

export function saveSettings() {
  try {
    localStorage.setItem('apex.settings', JSON.stringify(state.settings));
  } catch {
    /* ignore */
  }
}

const listeners = new Set<() => void>();

export function getState() {
  return state;
}

export function set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const next = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

let toastId = 1;
export function toast(text: string, kind: Toast['kind'] = 'info', ttl = 3800) {
  const id = toastId++;
  set((s) => ({ toasts: [...s.toasts, { id, text, kind }] }));
  window.setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), ttl);
}

export function updateHud(patch: Partial<HudState>) {
  set((s) => ({ hud: { ...s.hud, ...patch } }));
}

export function updateSettings(patch: Partial<Settings>) {
  set((s) => ({ settings: { ...s.settings, ...patch } }));
  saveSettings();
}

let calloutId = 1;
/** Show a short race message in the middle of the screen. */
export function callout(text: string, sub?: string, tone: 'good' | 'bad' | 'info' = 'info', ttl = 1900) {
  const id = calloutId++;
  set({ callout: { id, text, sub, tone } });
  window.setTimeout(() => set((s) => (s.callout?.id === id ? { callout: null } : {})), ttl);
}
