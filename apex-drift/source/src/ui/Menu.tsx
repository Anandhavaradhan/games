import { useState } from 'react';
import { carById } from '../game/cars';
import { useApp, set } from '../store/store';
import { getGame } from '../game/instance';
import { TopBar } from './TopBar';
import { AuthPanel } from './Auth';
import { createRoom, joinRoom } from './actions';
import { CAR_PAINTS } from '../config';

const HELP_LABEL: Record<string, string> = {
  full: 'Full driving help',
  steer: 'Steering help',
  off: 'No driving help',
};

export function Menu({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { profile, settings } = useApp();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  if (!profile) {
    return (
      <div className="ui" style={{ display: 'grid', placeItems: 'center' }}>
        <AuthPanel />
      </div>
    );
  }

  const paint = CAR_PAINTS.find((p) => p.id === profile.equippedColor) ?? CAR_PAINTS[0];
  const help = HELP_LABEL[settings.drivingHelp ?? 'off'] ?? HELP_LABEL.off;

  const onCreate = async () => {
    setBusy(true);
    await createRoom();
    setBusy(false);
  };

  const onJoin = async () => {
    if (code.trim().length < 4) return;
    setBusy(true);
    await joinRoom(code);
    setBusy(false);
  };

  const best = profile.stats.bestLapMs ? (profile.stats.bestLapMs / 1000).toFixed(2) + ' s' : '—';

  return (
    <div className="ui menu-screen">
      <TopBar onSettings={onOpenSettings} />
      <div className="menu">
        <div className="menu-left">
          <section className="menu-hero">
            <div className="eyebrow">Apex Circuit · 1.7 km · Dry · Daylight</div>
            <h1 className="title">Apex Drift</h1>
            <p className="tagline">
              Three laps of a wide, fast road course. Real tyre grip, an engine you can feel, and damage when you hit something hard.
            </p>
          </section>

          <nav className="menu-actions" aria-label="Main menu">
            <button className="menu-card primary" onClick={() => getGame()?.startSolo()}>
              <span className="mc-kicker">Solo race</span>
              <span className="mc-title">Race now</span>
              <span className="mc-sub">
                3 laps · 3 rivals · {help}
              </span>
              <span className="mc-go" aria-hidden>
                →
              </span>
            </button>

            <div className="menu-grid">
              <button className="menu-card" onClick={onCreate} disabled={busy}>
                <span className="mc-kicker">Multiplayer</span>
                <span className="mc-title">{busy ? 'Creating…' : 'Create room'}</span>
                <span className="mc-sub">Get a code for friends</span>
              </button>

              <div className="menu-card join">
                <span className="mc-kicker">Have a code?</span>
                <div className="join-row">
                  <input
                    className="input"
                    value={code}
                    maxLength={5}
                    placeholder="CODE"
                    aria-label="Room code"
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onJoin();
                    }}
                  />
                  <button className="join-go" onClick={onJoin} disabled={busy || code.trim().length < 4}>
                    Join
                  </button>
                </div>
              </div>

              <button className="menu-card" onClick={() => set({ phase: 'garage' })}>
                <span className="mc-kicker">Garage</span>
                <span className="mc-title">
                  <i className="paint-dot" style={{ background: paint.color }} />
                  {paint.name}
                </span>
                <span className="mc-sub">{carById(profile.equippedCar).name} · change car or paint</span>
              </button>

              <button className="menu-card" onClick={onOpenSettings}>
                <span className="mc-kicker">Settings</span>
                <span className="mc-title">Controls & picture</span>
                <span className="mc-sub">
                  {settings.quality === 'high' ? 'High' : settings.quality === 'medium' ? 'Medium' : 'Low'} quality
                </span>
              </button>
            </div>
          </nav>

          <dl className="menu-stats">
            <div>
              <dt>Races</dt>
              <dd>{profile.stats.races}</dd>
            </div>
            <div>
              <dt>Wins</dt>
              <dd>{profile.stats.wins}</dd>
            </div>
            <div>
              <dt>Best lap</dt>
              <dd>{best}</dd>
            </div>
            <div>
              <dt>Credits</dt>
              <dd>{profile.credits.toLocaleString()}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="controls-hint">
        <div className="touch-only">Touch controls appear in the race. Tilt steering is in Settings.</div>
        <div className="keys keyboard-only">
          <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> drive</span>
          <span><kbd>Space</kbd> handbrake</span>
          <span><kbd>Shift</kbd> nitro</span>
          <span><kbd>R</kbd> reset</span>
          <span><kbd>C</kbd> camera</span>
        </div>
      </div>
    </div>
  );
}
