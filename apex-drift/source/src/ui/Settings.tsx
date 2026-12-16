import { useState } from 'react';
import { useApp, updateSettings, toast, set } from '../store/store';
import { getBackend } from '../backend';
import { saveProfilePatch } from './actions';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { settings, profile, backendMode, transportMode } = useApp();
  const [name, setName] = useState(profile?.name ?? 'Racer');

  const saveName = async () => {
    if (!profile) return;
    const clean = name.trim().slice(0, 18);
    if (!clean || clean === profile.name) return;
    await saveProfilePatch({ name: clean });
    toast('Driver name updated', 'success');
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel" style={{ width: 'min(460px, 94vw)' }} onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Settings</h2>
            <p className="panel-sub">Graphics, audio and driver identity.</p>
          </div>
          <button className="panel-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="settings-row">
          <label>Driver name</label>
          <input
            className="input"
            style={{ height: 34, width: 180, fontSize: 12, letterSpacing: '0.06em', textTransform: 'none' }}
            value={name}
            maxLength={18}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
          />
        </div>

        <div className="settings-row">
          <label>Graphics quality</label>
          <div className="seg">
            {(['low', 'medium', 'high'] as const).map((q) => (
              <button key={q} className={settings.quality === q ? 'on' : ''} onClick={() => updateSettings({ quality: q })}>
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-row">
          <label>Camera</label>
          <div className="seg">
            {(['chase', 'hood', 'tv', 'orbit'] as const).map((c) => (
              <button key={c} className={settings.camera === c ? 'on' : ''} onClick={() => updateSettings({ camera: c })}>
                {{ chase: 'Chase', hood: 'Cockpit', tv: 'TV', orbit: 'Orbit' }[c]}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-row">
          <label>Driving aids (traction, ABS, stability)</label>
          <button
            className={`switch ${settings.assists !== false ? 'on' : ''}`}
            onClick={() => updateSettings({ assists: settings.assists === false })}
            aria-label="Toggle driving aids"
          >
            <i />
          </button>
        </div>

        <div className="settings-row">
          <label>
            Driving help
            <small>Full keeps you on the road and slows you for corners</small>
          </label>
          <div className="seg">
            {(['full', 'steer', 'off'] as const).map((d) => (
              <button key={d} className={(settings.drivingHelp ?? 'off') === d ? 'on' : ''} onClick={() => updateSettings({ drivingHelp: d })}>
                {d === 'steer' ? 'steering' : d}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-row touch-setting">
          <label>Touch steering</label>
          <div className="seg">
            {(['buttons', 'tilt'] as const).map((d) => (
              <button key={d} className={(settings.touchSteer ?? 'buttons') === d ? 'on' : ''} onClick={() => updateSettings({ touchSteer: d })}>
                {d}
              </button>
            ))}
          </div>
        </div>

        {settings.touchSteer === 'tilt' && (
          <div className="settings-row touch-setting">
            <label>
              Reverse tilt direction
              <small>Hold the screen how you'll play when the race starts; that becomes straight ahead</small>
            </label>
            <button
              className={`switch ${settings.tiltFlip ? 'on' : ''}`}
              onClick={() => updateSettings({ tiltFlip: !settings.tiltFlip })}
              aria-label="Reverse tilt"
            >
              <i />
            </button>
          </div>
        )}

        <div className="settings-row">
          <label>Crash damage</label>
          <div className="seg">
            {(['full', 'visual', 'off'] as const).map((d) => (
              <button key={d} className={(settings.damage ?? 'full') === d ? 'on' : ''} onClick={() => updateSettings({ damage: d })}>
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-row">
          <label>Vibration on bumps and crashes</label>
          <button
            className={`switch ${settings.haptics !== false ? 'on' : ''}`}
            onClick={() => updateSettings({ haptics: settings.haptics === false })}
            aria-label="Toggle vibration"
          >
            <i />
          </button>
        </div>

        <div className="settings-row">
          <label>Music</label>
          <button
            className={`switch ${settings.music ? 'on' : ''}`}
            onClick={() => updateSettings({ music: !settings.music })}
            aria-label="Toggle music"
          >
            <i />
          </button>
        </div>

        <div className="settings-row" style={{ borderBottom: 'none' }}>
          <label>Mute all audio</label>
          <button
            className={`switch ${settings.muted ? 'on' : ''}`}
            onClick={() => updateSettings({ muted: !settings.muted })}
            aria-label="Toggle mute"
          >
            <i />
          </button>
        </div>

        <div className="auth-note" style={{ marginTop: 8 }}>
          Backend: <b style={{ color: 'var(--cyan)' }}>{backendMode}</b> · Transport:{' '}
          <b style={{ color: 'var(--cyan)' }}>{transportMode}</b>
          <br />
          {backendMode === 'local'
            ? 'Add VITE_FIREBASE_CONFIG to enable Firebase Auth, cloud profiles and Realtime Database rooms.'
            : 'Profiles and rooms are stored in Firebase Realtime Database.'}
        </div>

        <button
          className="btn"
          style={{ width: '100%', marginTop: 16 }}
          onClick={async () => {
            await getBackend().signOut();
            set({ authOpen: true });
            onClose();
            toast('Signed out', 'info');
          }}
        >
          Sign out
          <span className="key">Local session</span>
        </button>
      </div>
    </div>
  );
}
