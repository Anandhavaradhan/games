import { useApp, toast } from '../store/store';
import { TopBar } from './TopBar';
import { leaveToMenu, startRaceFromLobby } from './actions';

export function Lobby() {
  const { roomCode, isHost, players, race, netStatus, transportMode, backendMode, profile } = useApp();

  const copy = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      toast('Room code copied', 'success');
    } catch {
      toast(`Room code: ${roomCode}`, 'info');
    }
  };

  const hostPlayer = players.find((p) => !p.isAI && p.priority === 0);

  return (
    <div className="ui">
      <TopBar />
      <div className="overlay">
        <div className="panel lobby-panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Grid</h2>
              <p className="panel-sub">
                {isHost
                  ? 'Share the code. The race starts when you are ready — if you leave, another driver is promoted to host automatically.'
                  : 'Waiting for the host to start the race.'}
              </p>
            </div>
          </div>

          <div className="room-code">
            <span className="code">{roomCode}</span>
            <span className="hint">Room code</span>
            <button className="btn small" style={{ width: 96 }} onClick={copy}>
              Copy
            </button>
          </div>

          <div className="player-list">
            {players.map((p, i) => {
              const isYou = p.uid === profile?.uid;
              return (
                <div className="player-row" key={p.peerId}>
                  <span className="player-swatch" style={{ ['--c' as any]: p.color }} />
                  <span className="player-name">
                    {i + 1}. {p.name}
                    {isYou ? ' (you)' : ''}
                  </span>
                  {p.isAI ? (
                    <span className="player-tag ai">AI</span>
                  ) : (
                    <span className="player-tag host">
                      {hostPlayer?.peerId === p.peerId ? 'Host' : 'Racer'}
                    </span>
                  )}
                  <span className="player-ping">{p.isAI ? '—' : p.ping ? `${Math.round(p.ping)} ms` : 'sync'}</span>
                </div>
              );
            })}
            {players.length === 0 && <div className="player-row">Waiting for drivers…</div>}
          </div>

          <div className="lobby-actions">
            {isHost ? (
              <button className="btn primary" onClick={startRaceFromLobby}>
                Start race
                <span className="key">3 laps</span>
              </button>
            ) : (
              <button className="btn" disabled>
                {netStatus === 'migrating' ? 'Migrating host…' : 'Waiting for host'}
                <span className="key">{race.phase === 'countdown' ? 'Starting…' : 'Lobby'}</span>
              </button>
            )}
            <button className="btn ghost" onClick={() => leaveToMenu()}>
              Leave
            </button>
          </div>

          <div className="auth-note" style={{ marginTop: 14 }}>
            {transportMode === 'peerjs'
              ? 'Online over a direct peer-to-peer link. Friends join from anywhere with this code.'
              : transportMode === 'room'
                ? 'Online through this Claude page. Friends open the same page, signed in to Claude, and join with this code.'
                : 'Same-device mode: online links are not available here, so other players must open the game in another tab on this device.'}
            {backendMode === 'firebase'
              ? ' Room presence and host hand-off are stored in Firebase Realtime Database.'
              : ' Room presence is mirrored in the local demo backend.'}
          </div>
        </div>
      </div>
    </div>
  );
}
