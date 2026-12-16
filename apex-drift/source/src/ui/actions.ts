import { getActiveSession, setActiveSession } from '../net/active';
import { NetSession } from '../net/session';
import { getGame } from '../game/instance';
import { set, toast, getState } from '../store/store';
import { getBackend } from '../backend';
import type { PlayerProfile } from '../types';
import { CAR_PAINTS } from '../config';

export function paintColor(profile: PlayerProfile | null): string {
  const paint = CAR_PAINTS.find((p) => p.id === profile?.equippedColor) ?? CAR_PAINTS[0];
  return paint.color;
}

export async function createRoom(): Promise<boolean> {
  const profile = getProfile();
  if (!profile) return false;
  set({ netStatus: 'connecting' });
  try {
    const session = await NetSession.create(profile, paintColor(profile));
    setActiveSession(session);
    set({ phase: 'lobby', roomCode: session.code, isHost: true });
    getGame()?.audio.ui();
    return true;
  } catch (err) {
    set({ netStatus: 'idle' });
    toast(err instanceof Error ? err.message : 'Could not create the room', 'warn');
    return false;
  }
}

export async function joinRoom(code: string): Promise<boolean> {
  const profile = getProfile();
  if (!profile) return false;
  set({ netStatus: 'connecting' });
  try {
    const session = await NetSession.join(profile, paintColor(profile), code);
    setActiveSession(session);
    set({ phase: 'lobby', roomCode: session.code, isHost: false });
    getGame()?.audio.ui();
    return true;
  } catch (err) {
    set({ netStatus: 'idle' });
    toast(err instanceof Error ? err.message : 'Could not join the room', 'warn');
    return false;
  }
}

export function startRaceFromLobby() {
  const session = getActiveSession();
  if (!session) return;
  getGame()?.enterRace(session);
}

export async function leaveToMenu() {
  const session = getActiveSession();
  if (session) {
    await session.leave();
    setActiveSession(null);
  }
  getGame()?.leaveRace();
}

export async function saveProfilePatch(patch: Partial<PlayerProfile>) {
  const profile = getProfile();
  if (!profile) return;
  const next = { ...profile, ...patch };
  set({ profile: next });
  try {
    await getBackend().saveProfile(next);
  } catch (err) {
    toast('Could not save your profile', 'warn');
  }
}

function getProfile() {
  return getState().profile;
}
