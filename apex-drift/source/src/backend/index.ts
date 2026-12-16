import { LocalBackend } from './localBackend';
import { FirebaseBackend } from './firebaseBackend';
import type { Backend } from './backend';
import { FIREBASE_CONFIG } from '../config';
import { set } from '../store/store';

let backend: Backend | null = null;

export async function initBackend(): Promise<Backend> {
  if (FIREBASE_CONFIG) {
    try {
      const fb = new FirebaseBackend();
      await fb.init();
      backend = fb;
    } catch (err) {
      console.warn('[backend] Firebase init failed, using local demo backend.', err);
      backend = new LocalBackend();
      await backend.init();
    }
  } else {
    backend = new LocalBackend();
    await backend.init();
  }
  set({ backendMode: backend.mode });
  backend.onAuth((profile) => set({ profile }));
  return backend;
}

export function getBackend(): Backend {
  if (!backend) throw new Error('Backend not initialised');
  return backend;
}
