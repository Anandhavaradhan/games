import { useState, type FormEvent } from 'react';
import { useApp, set, toast } from '../store/store';
import { getBackend } from '../backend';
import { getGame } from '../game/instance';

export function AuthPanel() {
  const { backendMode } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const backend = getBackend();
      if (mode === 'signup') await backend.signUp(email, password, name);
      else await backend.signIn(email, password);
      getGame()?.audio.unlock();
      getGame()?.audio.ui();
      set({ authOpen: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const guest = async () => {
    setError('');
    setBusy(true);
    try {
      await getBackend().signInGuest(name.trim() || 'Racer');
      getGame()?.audio.unlock();
      getGame()?.audio.ui();
      set({ authOpen: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Guest sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel auth-panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Driver Profile</h2>
          <p className="panel-sub">
            {backendMode === 'firebase'
              ? 'Sign in with your Firebase account. Stats and credits sync to the cloud.'
              : 'Demo mode: profiles are stored in this browser. Add a Firebase config to enable cloud accounts.'}
          </p>
        </div>
      </div>

      <div className="auth-tabs">
        <button className={`auth-tab ${mode === 'signin' ? 'active' : ''}`} onClick={() => setMode('signin')}>
          Sign in
        </button>
        <button className={`auth-tab ${mode === 'signup' ? 'active' : ''}`} onClick={() => setMode('signup')}>
          Create account
        </button>
      </div>

      <form onSubmit={submit}>
        {mode === 'signup' && (
          <div className="field">
            <label>Driver name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Racer" maxLength={18} />
          </div>
        )}
        <div className="field">
          <label>Email</label>
          <input
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="driver@apex.gg"
            required
          />
        </div>
        <div className="field">
          <label>Password</label>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>
        <div className="auth-error">{error}</div>
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Connecting…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          <span className="key">↵</span>
        </button>
      </form>

      <button className="btn ghost" style={{ marginTop: 10 }} onClick={guest} disabled={busy}>
        Play as guest
        <span className="key">No account</span>
      </button>

      <div className="auth-note">
        {backendMode === 'firebase'
          ? 'Firebase Authentication secures your account; race results are written to Realtime Database with transactions.'
          : 'Local demo accounts are not password-secured — they only exist to demonstrate the profile, stats and currency flow.'}
      </div>
    </div>
  );
}
