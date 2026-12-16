import { useApp } from '../store/store';
import { getGame } from '../game/instance';
import { formatTime } from '../lib/math';
import { leaveToMenu } from './actions';

export function Results() {
  const { results, isHost, profile } = useApp();

  if (!results || results.length === 0) {
    return (
      <div className="overlay">
        <div className="panel results-panel">
          <h2 className="panel-title">Calculating results…</h2>
          <p className="panel-sub">Waiting for the host to publish the final classification.</p>
        </div>
      </div>
    );
  }

  const myRow = results.find((r) => r.uid === profile?.uid);
  const credits = myRow?.credits ?? 0;

  return (
    <div className="overlay">
      <div className="panel results-panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Race classification</h2>
            <p className="panel-sub">
              {myRow
                ? myRow.finished
                  ? `You finished P${myRow.position}${myRow.position === 1 ? ' — lights out and away we go.' : ''}.`
                  : 'Race over — you did not finish. Better luck next time.'
                : 'Final classification.'}
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 10, letterSpacing: '0.24em', color: 'var(--dimmer)', textTransform: 'uppercase' }}>
              Reward
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--amber)' }}>+{credits.toLocaleString()} CR</div>
          </div>
        </div>

        <table className="results-table">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Driver</th>
              <th>Best lap</th>
              <th>Total</th>
              <th>Credits</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => (
              <tr key={r.uid} className={r.uid === profile?.uid ? 'me' : ''}>
                <td className="pos">{r.position}</td>
                <td className="name">
                  <span
                    style={{
                      display: 'inline-block',
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: r.color,
                      marginRight: 10,
                      boxShadow: `0 0 8px ${r.color}`,
                    }}
                  />
                  {r.name}
                  {r.isAI ? ' · AI' : ''}
                </td>
                <td>{r.bestLap ? formatTime(r.bestLap) : '—'}</td>
                <td>{r.finished && r.totalTime ? formatTime(r.totalTime) : 'DNF'}</td>
                <td className="credits">{r.credits ? `+${r.credits}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="results-actions">
          {isHost ? (
            <button className="btn primary" onClick={() => getGame()?.restartRace()}>
              Race again
              <span className="key">Same grid</span>
            </button>
          ) : (
            <button className="btn" disabled>
              Waiting for host
              <span className="key">Restart</span>
            </button>
          )}
          <button className="btn ghost" onClick={() => leaveToMenu()}>
            Leave to menu
          </button>
        </div>
      </div>
    </div>
  );
}
