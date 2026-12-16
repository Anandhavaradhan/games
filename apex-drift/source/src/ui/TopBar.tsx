import { useApp } from '../store/store';

export function TopBar({ onSettings }: { onSettings?: () => void }) {
  const { profile, backendMode, transportMode } = useApp();
  return (
    <header className="topbar">
      <div className="logo">
        <span className="logo-main">APEX DRIFT</span>
        <span className="logo-sub">Apex Circuit</span>
      </div>
      <div className="topbar-right">
        {profile && (
          <div className="profile-chip">
            <div className="avatar">{profile.name.slice(0, 2).toUpperCase()}</div>
            <div>
              <div className="profile-name">{profile.name}</div>
              <div className="profile-credits">
                <span>◈</span> {profile.credits.toLocaleString()} CR
              </div>
            </div>
          </div>
        )}
        <span className={`badge ${backendMode}`}>{backendMode === 'firebase' ? 'Firebase Cloud' : 'Local Demo'}</span>
        {transportMode !== 'none' && (
          <span className="badge">{transportMode === 'peerjs' ? 'PeerJS' : 'Local Mesh'}</span>
        )}
        {onSettings && (
          <button className="icon-btn" onClick={onSettings} title="Settings" aria-label="Settings">
            ⚙
          </button>
        )}
      </div>
    </header>
  );
}
