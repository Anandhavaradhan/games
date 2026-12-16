import { useEffect, useMemo, useRef, useState } from 'react';
import { TouchControls } from './TouchControls';
import { useApp } from '../store/store';
import { getGame } from '../game/instance';
import { formatTime } from '../lib/math';

export function HUD() {
  const { hud, players, countdown, phase, race, isHost, transportMode, netStatus, callout, settings } = useApp();
  const [go, setGo] = useState(false);
  const prevPhase = useRef(phase);
  const track = getGame()?.track;
  const isTouch = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
    [],
  );

  useEffect(() => {
    if (prevPhase.current === 'countdown' && phase === 'racing') {
      setGo(true);
      const t = window.setTimeout(() => setGo(false), 950);
      prevPhase.current = phase;
      return () => window.clearTimeout(t);
    }
    prevPhase.current = phase;
  }, [phase]);

  const path = useMemo(() => {
    if (!track) return '';
    return track.minimap
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ') + ' Z';
  }, [track]);

  const dotFor = (progress: number) => {
    if (!track) return { x: 50, y: 50 };
    const s = ((progress % 1) + 1) % 1;
    const idx = Math.min(track.minimap.length - 1, Math.floor(s * track.minimap.length));
    return track.minimap[idx];
  };

  const total = Math.max(1, players.length);
  const me = players.find((p) => p.peerId === getGame()?.localPeerId);

  return (
    <div className={`hud ${isTouch ? 'touch' : ''}`}>
      <div className="hud-pos">
        <div className="pos-big">P{hud.position}</div>
        <div className="pos-meta">
          <span>of {total} drivers</span>
          <strong>
            Lap {hud.lap} / {hud.totalLaps}
          </strong>
        </div>
      </div>

      <div className={`net-pill ${netStatus === 'migrating' ? 'migrating' : ''}`}>
        {netStatus === 'migrating'
          ? 'Electing new host'
          : `${isHost ? 'Host' : 'Client'} · ${transportMode === 'peerjs' ? 'Online' : transportMode === 'room' ? 'Claude room' : transportMode === 'local' ? 'Same device' : 'Solo'}`}
      </div>

      <div className="leaderboard">
        <div className="lb-head">
          <span>Position</span>
          <span>Gap</span>
        </div>
        {players.slice(0, 5).map((p, i) => (
          <div className={`lb-row ${p.peerId === me?.peerId ? 'me' : ''}`} key={p.peerId}>
            <span className="lb-pos">{i + 1}</span>
            <span className="lb-dot" style={{ ['--c' as any]: p.color }} />
            <span className="lb-name">
              {p.name}
              {p.isAI ? ' · AI' : ''}
            </span>
            <span className="lb-gap">{p.finished ? formatTime(p.finishTime).slice(2) : p.bestLap ? formatTime(p.bestLap).slice(2) : '—'}</span>
          </div>
        ))}
      </div>

      <div className="minimap">
        <svg viewBox="-6 -6 112 112">
          <path d={path} fill="none" stroke="rgba(34,211,238,0.32)" strokeWidth="8" strokeLinejoin="round" />
          <path d={path} fill="none" stroke="rgba(200,240,255,0.8)" strokeWidth="1.6" strokeLinejoin="round" />
          {players.map((p) => {
            const d = dotFor(p.progress);
            const isMe = p.peerId === me?.peerId;
            return (
              <circle
                key={p.peerId}
                cx={d.x}
                cy={d.y}
                r={isMe ? 3.2 : 2.2}
                fill={isMe ? '#ffffff' : p.color}
                stroke={isMe ? '#22d3ee' : 'rgba(0,0,0,0.6)'}
                strokeWidth={isMe ? 1.4 : 0.8}
              />
            );
          })}
        </svg>
      </div>

      <div className="speedo">
        <div className="speedo-rpm">
          <i style={{ width: `${Math.round(hud.rpm * 100)}%` }} />
        </div>
        <div className="speedo-main">
          <span className="speedo-value">{Math.round(hud.speed)}</span>
          <span className="speedo-unit">KM/H</span>
        </div>
        <div className="speedo-row">
          <span className="nitro-label">Nitro</span>
          <div className="nitro">
            <i style={{ width: `${Math.round(hud.nitro * 100)}%` }} />
          </div>
          <span className="speedo-gear">{hud.gear < 0 ? 'R' : hud.gear === 0 ? 'N' : hud.gear}</span>
        </div>
      </div>

      {(settings.damage ?? 'full') !== 'off' && hud.damage.some((d) => d > 0.02) && <DamageGauge zones={hud.damage} />}

      {hud.draft > 0.25 && !hud.finished && (
        <div className="draft-pill" style={{ opacity: Math.min(1, hud.draft * 1.6) }}>
          Slipstream
        </div>
      )}

      {callout && (
        <div className="center-msg callout-wrap">
          <div className={`callout ${callout.tone ?? 'info'}`} key={callout.id}>
            <div className="callout-main">{callout.text}</div>
            {callout.sub && <div className="callout-sub">{callout.sub}</div>}
          </div>
        </div>
      )}

      <div className="lap-times">
        <span>
          LAP<b>{hud.lapTime ? formatTime(hud.lapTime) : '--:--.---'}</b>
        </span>
        <span>
          LAST<b>{hud.lastLap ? formatTime(hud.lastLap) : '--:--.---'}</b>
        </span>
        <span className="best">
          BEST<b>{hud.bestLap ? formatTime(hud.bestLap) : '--:--.---'}</b>
        </span>
      </div>

      {(phase === 'countdown' || countdown > 0) && countdown > 0 && (
        <div className="center-msg">
          <div className="countdown" key={countdown}>
            {countdown}
          </div>
        </div>
      )}

      {go && (
        <div className="center-msg">
          <div className="countdown go">GO</div>
        </div>
      )}

      {hud.wrongWay && (
        <div className="center-msg">
          <div className="race-banner">Wrong way</div>
        </div>
      )}

      {isTouch && <TouchControls />}

      {hud.finished && race.phase !== 'finished' && (
        <div className="center-msg">
          <div className="finish-banner">
            <div className="big">P{hud.position} · FINISHED</div>
            <div className="small">Waiting for the rest of the grid</div>
          </div>
        </div>
      )}
    </div>
  );
}

function DamageGauge({ zones }: { zones: [number, number, number, number] }) {
  const col = (d: number) =>
    d < 0.15 ? 'rgba(220,230,235,0.55)' : d < 0.4 ? '#f2c300' : d < 0.7 ? '#ff7a1a' : '#e5241b';
  const [f, r, l, ri] = zones;
  return (
    <div className="damage-gauge" title="Car damage">
      <svg viewBox="0 0 40 70" width="34" height="58">
        <rect x="8" y="8" width="24" height="54" rx="9" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.25)" />
        <rect x="10" y="3" width="20" height="5" rx="2.5" fill={col(f)} />
        <rect x="10" y="62" width="20" height="5" rx="2.5" fill={col(r)} />
        <rect x="2" y="16" width="5" height="38" rx="2.5" fill={col(l)} />
        <rect x="33" y="16" width="5" height="38" rx="2.5" fill={col(ri)} />
      </svg>
      <span>{Math.round(((f + r + l + ri) / 4) * 100)}%</span>
    </div>
  );
}
