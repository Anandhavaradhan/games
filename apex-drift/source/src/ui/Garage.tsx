import { useState } from 'react';
import { useApp, toast, set } from '../store/store';
import { getBackend } from '../backend';
import { CAR_PAINTS } from '../config';
import { TopBar } from './TopBar';
import type { PlayerProfile } from '../types';

export function Garage() {
  const { profile } = useApp();
  const [busy, setBusy] = useState(false);

  if (!profile) return null;

  const select = async (paintId: string, price: number) => {
    const owned = profile.ownedColors.includes(paintId);
    if (!owned && profile.credits < price) {
      toast('Not enough credits — race to earn more', 'warn');
      return;
    }
    setBusy(true);
    try {
      const next: PlayerProfile = owned
        ? { ...profile, equippedColor: paintId }
        : {
            ...profile,
            credits: profile.credits - price,
            ownedColors: [...profile.ownedColors, paintId],
            equippedColor: paintId,
          };
      await getBackend().saveProfile(next);
      set({ profile: next });
      toast(owned ? 'Paint equipped' : 'Paint purchased', 'success');
    } catch {
      toast('Could not update the garage', 'warn');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ui">
      <TopBar />
      <div className="garage">
        <div className="panel garage-panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Garage</h2>
              <p className="panel-sub">Paint liveries for your car. Earn credits by racing.</p>
            </div>
            <button className="panel-close" onClick={() => set({ phase: 'menu' })}>
              ✕
            </button>
          </div>

          <div className="paint-grid">
            {CAR_PAINTS.map((paint) => {
              const owned = profile.ownedColors.includes(paint.id);
              const equipped = profile.equippedColor === paint.id;
              return (
                <button
                  key={paint.id}
                  className={`paint-card ${equipped ? 'equipped' : ''}`}
                  style={{ ['--c' as any]: paint.color }}
                  onClick={() => select(paint.id, paint.price)}
                  disabled={busy}
                >
                  <span className="paint-swatch" />
                  <span>
                    <span className="paint-name">{paint.name}</span>
                    <span className="price-line">
                      {equipped ? 'EQUIPPED' : owned ? 'OWNED' : `${paint.price.toLocaleString()} CR`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="stats-grid">
            <Stat label="Races" value={String(profile.stats.races)} />
            <Stat label="Wins" value={String(profile.stats.wins)} />
            <Stat label="Podiums" value={String(profile.stats.podiums)} />
            <Stat
              label="Best lap"
              value={profile.stats.bestLapMs ? `${(profile.stats.bestLapMs / 1000).toFixed(2)}s` : '—'}
            />
            <Stat label="Distance" value={`${profile.stats.distanceKm.toFixed(1)} km`} />
            <Stat label="Host migrations" value={String(profile.stats.hostMigrations)} />
          </div>

          <button className="btn" style={{ marginTop: 16, width: '100%' }} onClick={() => set({ phase: 'menu' })}>
            Back to menu
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
