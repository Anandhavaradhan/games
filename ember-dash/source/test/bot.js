// Perfect players, used to prove that every road can be finished.
function dodge(sim, lane, s) {
  const h = sim.hero, eta = (s - sim.s) / sim.speed;
  const o = sim.obstacles.find((o) => !o.broken && o.s === s && o.lane === lane && o.kind !== 'wisp' && !((o.y ?? 0) > h.y + 1));
  if (!o || !h.grounded || h.y > (o.y ?? 0) + 1) return;
  if (o.kind === 'beam') { if (eta < 0.3 && h.rolling <= 0.05) sim.roll(); }
  else if (eta < (o.kind === 'ink' ? 0.34 : 0.3)) sim.jump();
}
// Keeps to the good line.
export function drive(sim) {
  const next = sim.rows.find((r) => r.s > sim.s - 2.1);
  if (!next) return;
  sim.setLane(next.safe);
  dodge(sim, next.safe, next.s);
}
// The same, but stays off the walkways and runs along the ground beside them.
export function low(sim) {
  const next = sim.rows.find((r) => r.s > sim.s - 2.1);
  if (!next) return;
  const near = sim.decks.filter((d) => d.from < Math.max(next.s, sim.s) + 1 && d.to > sim.s - 1), now = sim.hero.lane;
  if (!near.length) return drive(sim);
  const block = (l) => sim.obstacles.some((o) => o.lane === l && o.s === next.s && o.kind === 'totem');
  const open = [0, 1, 2].filter((l) => !near.some((d) => d.lane === l)), way = (l) => !near.some((d) => (d.lane - now) * (d.lane - l) < 0);
  if (sim.floor > 1) return drive(sim); // up there after all: stay on it
  const lane = open.filter((l) => way(l) && !block(l)).sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0] ?? now;
  sim.setLane(lane);
  dodge(sim, lane, next.s);
}
