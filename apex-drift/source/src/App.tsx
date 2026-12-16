import { useEffect, useRef, useState } from 'react';
import { Game } from './game/Game';
import { setGame, getGame } from './game/instance';
import { initBackend } from './backend';
import { useApp, set, toast } from './store/store';
import { getActiveSession } from './net/active';
import { Boot } from './ui/Boot';
import { Menu } from './ui/Menu';
import { Garage } from './ui/Garage';
import { Lobby } from './ui/Lobby';
import { HUD } from './ui/HUD';
import { Results } from './ui/Results';
import { Toasts } from './ui/Toasts';
import { SettingsModal } from './ui/Settings';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [booted, setBooted] = useState(false);
  const lastQuality = useRef('');
  const lastMuted = useRef(false);
  const lastMusic = useRef(true);
  const lastCamera = useRef('');
  const lastProfile = useRef<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new Game(canvas);
    setGame(game);
    initBackend()
      .then(() => {
        setBooted(true);
        set({ booted: true, phase: 'menu' });
      })
      .catch((err) => {
        console.error(err);
        setBooted(true);
        set({ booted: true, phase: 'menu' });
        toast('Cloud backend unavailable — running in local demo mode', 'warn');
      });

    const unlock = () => game.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      game.dispose();
      setGame(null as any);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const game = getGame();
    if (!game) return;
    if (state.settings.quality !== lastQuality.current) {
      lastQuality.current = state.settings.quality;
      game.applyQuality(state.settings.quality);
    }
    if (state.settings.muted !== lastMuted.current) {
      lastMuted.current = state.settings.muted;
      game.audio.setMuted(state.settings.muted);
    }
    if (state.settings.music !== lastMusic.current) {
      lastMusic.current = state.settings.music;
      game.audio.setMusic(state.settings.music);
    }
    if (state.settings.camera !== lastCamera.current) {
      lastCamera.current = state.settings.camera;
      if (state.phase === 'racing' || state.phase === 'countdown') {
        game.cameraRig.mode = state.settings.camera;
      }
    }
    const pid = state.profile ? `${state.profile.uid}|${state.profile.equippedColor}|${state.profile.equippedCar ?? ''}` : null;
    if (pid !== lastProfile.current) {
      lastProfile.current = pid;
      game.refreshHero();
    }
  }, [state.settings, state.profile, state.phase]);

  // clients automatically enter the race when the host starts it
  useEffect(() => {
    if (state.phase !== 'lobby') return;
    const session = getActiveSession();
    if (!session) return;
    if (state.race.phase === 'countdown' || state.race.phase === 'racing') {
      getGame()?.enterRace(session);
    }
  }, [state.phase, state.race.phase]);

  const showHud =
    state.phase === 'countdown' || state.phase === 'racing' || state.phase === 'finished';

  return (
    <div className="app">
      <canvas ref={canvasRef} className="game-canvas" />

      {!booted && <Boot />}

      {booted && state.phase === 'menu' && (
        <Menu onOpenSettings={() => setSettingsOpen(true)} />
      )}

      {booted && state.phase === 'garage' && <Garage />}

      {booted && state.phase === 'lobby' && <Lobby />}

      {showHud && <HUD />}

      {booted && state.phase === 'finished' && <Results />}

      <Toasts />

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
