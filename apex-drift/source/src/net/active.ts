import type { NetSession } from './session';

let active: NetSession | null = null;

export function setActiveSession(s: NetSession | null) {
  active = s;
}

export function getActiveSession(): NetSession | null {
  return active;
}
