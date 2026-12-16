import { useState } from 'react';
import { useApp, toast, set } from '../store/store';
import { getBackend } from '../backend';
import { CAR_PAINTS } from '../config';
import { CARS, DEFAULT_CAR, peakPower, topSpeed } from '../game/cars';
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

  const carId = profile.equippedCar ?? DEFAULT_CAR.id;
  const pickCar = async (id: string) => {
    if (id === carId) return;
    setBusy(true);
    try {
      const next: PlayerProfile = { ...profile, equippedCar: id };
      await getBackend().saveProfile(next);
      set({ profile: next });
    } catch {
      toast('Could not change car', 'warn');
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
              <p className="panel-sub">Pick a car, then a paint. Earn credits by racing to buy more paints.</p>
            </div>
            <button className="panel-close" onClick={() => set({ phase: 'menu' })}>
              ✕
            </button>
          </div>

          <div className="car-list" role="listbox" aria-label="Cars">
            {CARS.map((c) => {
              const pw = peakPower(c.phys);
              const on = c.id === carId;
              return (
                <button
                  key={c.id}
                  role="option"
                  aria-selected={on}
                  className={`car-card ${on ? 'equipped' : ''}`}
                  onClick={() => pickCar(c.id)}
                  disabled={busy}
                >
                  <span className="car-head">
                    <span className="car-class">{c.carClass}</span>
                    <span className="car-name">{c.name}</span>
                    {on && <span className="car-on">DRIVING</span>}
                  </span>
                  <span className="car-blurb">{c.blurb}</span>
                  <span className="car-specs">
                    <span>{c.engine}</span>
                    <span>{Math.round(pw.hp)} hp</span>
                    <span>{Math.round(c.phys.mass)} kg</span>
                    <span>{c.phys.drive}</span>
                    <span>{Math.round(topSpeed(c))} km/h</span>
                  </span>
                </button>
              );
            })}
          </div>

          <h3 className="garage-sub">Paint</h3>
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
