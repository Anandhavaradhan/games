// ---------------------------------------------------------------------------
// APEX DRIFT configuration
//
// Firebase is optional. When VITE_FIREBASE_CONFIG is provided (a JSON string)
// the app uses real Firebase Auth + Realtime Database. Without it, the app
// runs on a fully local backend (localStorage + BroadcastChannel) so that the
// whole game, including multiplayer and host migration, is playable in demo.
// ---------------------------------------------------------------------------

export const FIREBASE_CONFIG: Record<string, string> | null = (() => {
  try {
    const raw = import.meta.env.VITE_FIREBASE_CONFIG as string | undefined;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.apiKey ? parsed : null;
  } catch {
    return null;
  }
})();

export const PEERJS_CLOUD_HOST = '0.peerjs.com';
export const PEERJS_CLOUD_PORT = 443;

export const TRACK_LAPS = 3;
export const AI_COUNT = 5;

/**
 * The computer drivers: each drives a different car in its own colours.
 * pace is the share of the car's limit they drive at; lane their preferred
 * side of the racing line.
 */
export const AI_ROSTER = [
  { id: 'ai-viper', name: 'L. MORENO', color: '#a8160f', accent: '#e8c21a', car: 'vespera-v10', pace: 0.95, lane: 0, num: 7 },
  { id: 'ai-ghost', name: 'J. HALE', color: '#1d3f78', accent: '#c8c8c8', car: 'vanta-s4', pace: 0.93, lane: 0.6, num: 22 },
  { id: 'ai-rook', name: 'K. TANAKA', color: '#e9eaec', accent: '#b3121b', car: 'strata-rs', pace: 0.92, lane: -0.6, num: 31 },
  { id: 'ai-moss', name: 'S. OKAFOR', color: '#16422e', accent: '#e8e8e8', car: 'brawler-66', pace: 0.94, lane: 0.3, num: 66 },
  { id: 'ai-flint', name: 'M. LINDQVIST', color: '#d9d9d6', accent: '#0a5cc2', car: 'ridge-rs', pace: 0.93, lane: -0.3, num: 44 },
];

export const CAR_PAINTS = [
  { id: 'cyan', name: 'Deep Ocean Blue', color: '#2a5ea8', accent: '#c8102e', price: 0 },
  { id: 'magenta', name: 'Race Red', color: '#b3100c', accent: '#f2c300', price: 0 },
  { id: 'amber', name: 'Sunburst Yellow', color: '#f2b705', accent: '#111111', price: 0 },
  { id: 'violet', name: 'Midnight Violet', color: '#3d2b63', accent: '#b0b0b0', price: 1200 },
  { id: 'lime', name: 'Forest Green', color: '#0f3d2a', accent: '#c9a227', price: 1200 },
  { id: 'coral', name: 'Sunset Orange', color: '#ff6a13', accent: '#111111', price: 1800 },
  { id: 'ice', name: 'Pearl White', color: '#eef0f2', accent: '#c8102e', price: 2600 },
  { id: 'graphite', name: 'Gunmetal Grey', color: '#3a3f47', accent: '#f2c300', price: 3400 },
];

export const REWARD_TABLE = [600, 420, 300, 220, 170, 130, 100, 80];
export const BEST_LAP_BONUS = 120;

export const DEFAULT_SETTINGS = {
  quality: 'high' as 'low' | 'medium' | 'high',
  muted: false,
  music: true,
  camera: 'chase' as 'chase' | 'hood' | 'tv' | 'orbit',
  /** Traction control, ABS and stability control. */
  assists: true,
  damage: 'full' as 'full' | 'visual' | 'off',
  haptics: true,
  touchSteer: 'buttons' as 'buttons' | 'tilt',
  tiltFlip: false,
  name: 'Racer',
};
