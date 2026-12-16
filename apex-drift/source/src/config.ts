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
export const AI_COUNT = 3;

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

export const REWARD_TABLE = [600, 400, 260, 180];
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
