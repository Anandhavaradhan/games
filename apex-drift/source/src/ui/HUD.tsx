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

      {(settings.damage ?? 'full') !== 'off' && (hud.damage.some((d) => d > 0.02) || hud.parts.temp > 0.75) && (
        <DamageGauge zones={hud.damage} parts={hud.parts} />
      )}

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

function DamageGauge({
  zones,
  parts,
}: {
  zones: [number, number, number, number];
  parts: { corners: number[]; tyres: number[]; engine: number; gearbox: number; temp: number };
}) {
  const col = (d: number) =>
    d < 0.15 ? 'rgba(220,230,235,0.55)' : d < 0.4 ? '#f2c300' : d < 0.7 ? '#ff7a1a' : '#e5241b';
  const [f, r, l, ri] = zones;
  // a wheel shows the worse of its suspension and its tyre
  const wheel = (i: number) => col(Math.max(parts.corners[i] ?? 0, (1 - (parts.tyres[i] ?? 1)) * 1.2));
  const hot = parts.temp > 0.82;
  const tempCol = parts.temp > 0.95 ? '#e5241b' : hot ? '#ff7a1a' : 'rgba(220,230,235,0.55)';
  const flat = parts.tyres.some((t) => t < 0.6);
  return (
    <div className="damage-gauge" title="Car damage">
      <svg viewBox="0 0 52 82" width="44" height="70">
        {/* body, seen from above, nose at the top */}
        <rect x="13" y="8" width="26" height="66" rx="10" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.25)" />
        <rect x="15" y="3" width="22" height="5" rx="2.5" fill={col(f)} />
        <rect x="15" y="74" width="22" height="5" rx="2.5" fill={col(r)} />
        <rect x="8" y="26" width="4" height="30" rx="2" fill={col(l)} />
        <rect x="40" y="26" width="4" height="30" rx="2" fill={col(ri)} />
        {/* wheels: front left is on the left of the picture */}
        <rect x="3" y="12" width="7" height="13" rx="2" fill={wheel(0)} />
        <rect x="42" y="12" width="7" height="13" rx="2" fill={wheel(1)} />
        <rect x="3" y="57" width="7" height="13" rx="2" fill={wheel(2)} />
        <rect x="42" y="57" width="7" height="13" rx="2" fill={wheel(3)} />
        {/* engine block and gearbox */}
        <rect x="20" y="14" width="12" height="9" rx="2" fill={col(parts.engine)} />
        <rect x="23" y="25" width="6" height="7" rx="1.5" fill={col(parts.gearbox)} />
        {/* water temperature */}
        <rect x="21" y="40" width="10" height="26" rx="2" fill="rgba(255,255,255,0.12)" />
        <rect x="21" y={66 - 26 * Math.min(1, parts.temp)} width="10" height={26 * Math.min(1, parts.temp)} rx="2" fill={tempCol} />
      </svg>
      <span>{Math.round(((f + r + l + ri) / 4) * 100)}%</span>
      {hot && <span className="dmg-warn">HOT</span>}
      {flat && <span className="dmg-warn">FLAT</span>}
    </div>
  );
}
