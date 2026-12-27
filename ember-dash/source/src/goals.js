// Goals: three at a time, one from each list, and each pays sparks when it is met.
// No DOM here, so it can be tested in Node.
//
// An account keeps [level, so far] for each list. Two copies of an account merge by
// taking the one that is further on, so nothing is lost and nothing is counted twice.

// kind: [what to do, true if it has to happen within one run]
const KINDS = {
  metres: [(n) => `Run ${n} metres in one run`, true],
  unhurt: [(n) => `Run ${n} metres without being hit`, true],
  haul: [(n) => `Pick up ${n} sparks in one run`, true],
  points: [(n) => `Score ${n} points in one run`, true],
  sparks: [(n) => `Pick up ${n} sparks`],
  jump: [(n) => `Jump ${n} times`],
  roll: [(n) => `Roll ${n} times`],
  power: [(n) => `Pick up ${n} power-ups`],
  smash: [(n) => `Smash ${n} things as a comet`],
  comet: [(n) => `Become a comet ${n} times`, false, 'Become a comet'],
  deck: [(n) => `Run along ${n} walkways`, false, 'Run along a walkway'],
  close: [(n) => `Dodge at the last moment ${n} times`],
  bloom: [(n) => `Bounce on ${n} flowers`],
  kite: [(n) => `Fly the kite ${n} times`, false, 'Catch a kite and fly'],
};
const LISTS = {
  far: ['metres 300', 'haul 50', 'unhurt 400', 'metres 800', 'points 5000', 'haul 150', 'unhurt 900', 'metres 1600', 'points 20000', 'haul 300', 'unhurt 1500', 'metres 2600', 'points 50000'],
  many: ['sparks 100', 'jump 30', 'power 4', 'roll 25', 'sparks 500', 'jump 120', 'power 15', 'roll 80', 'sparks 1500', 'smash 60', 'power 40', 'sparks 3000'],
  trick: ['deck 1', 'comet 1', 'close 3', 'kite 1', 'bloom 5', 'smash 12', 'deck 12', 'close 12', 'kite 4', 'comet 12', 'bloom 20', 'close 40', 'deck 40'],
};
export const TRACKS = Object.keys(LISTS);
const tidy = (n) => (n < 100 ? Math.round(n) : n < 2000 ? Math.round(n / 10) * 10 : Math.round(n / 500) * 500);

// Once a list has been finished, the hardest goal of each kind comes round again and
// again, asking for more each time.
const HARDEST = Object.fromEntries(TRACKS.map((t) => [t, LISTS[t].filter((g, i, all) => all.findLastIndex((x) => x.split(' ')[0] === g.split(' ')[0]) === i)]));
export function goalAt(track, level) {
  const list = LISTS[track], last = HARDEST[track], over = level - list.length;
  const lap = over < 0 ? 0 : 1 + Math.floor(over / last.length);
  const [kind, base] = (over < 0 ? list[level] : last[over % last.length]).split(' ');
  const n = tidy(base * (1 + 0.4 * lap)), [text, once, one] = KINDS[kind];
  return { track, level, kind, n, once: !!once, text: n === 1 ? one : text(n.toLocaleString('en')), reward: Math.min(250, 40 + 15 * level) };
}

// Follows one player's goals through a run. `player()` gives the account as it is now,
// because a copy from another device can replace it halfway.
export class Goals {
  constructor(player) { this.player = player; this.begin(); }
  begin() { this.n = {}; this.at = Object.fromEntries(TRACKS.map((t) => [t, this.mark(t)])); }
  // Where a list stood when counting began.
  mark(track) { const [level, have] = this.player().goals[track]; return { id: this.player().id, level, have, from: { ...this.n } }; }

  count(type) { this.n[type] = (this.n[type] ?? 0) + 1; }
  // How far along each goal is. `run` is null when nobody is running.
  now(track, run) {
    const p = this.player();
    if (this.at[track].id !== p.id || this.at[track].level !== p.goals[track][0]) this.at[track] = this.mark(track);
    const { level, have, from } = this.at[track], goal = goalAt(track, level);
    const live = !run ? 0 : { metres: run.s, unhurt: run.unhurt, haul: run.sparks, points: run.score }[goal.kind];
    // A goal for one run shows the best try so far. The others add up.
    const got = goal.once ? Math.max(p.goals[track][1], live ?? 0) : Math.max(p.goals[track][1], have + (this.n[goal.kind] ?? 0) - (from[goal.kind] ?? 0));
    return { ...goal, have: Math.min(goal.n, Math.floor(got)) };
  }
  list(run = null) { return TRACKS.map((t) => this.now(t, run)); }
  // Moves on from any goal that has been met, and returns those.
  check(run) {
    const met = [];
    for (const t of TRACKS) {
      const g = this.now(t, run);
      if (g.have < g.n) continue;
      this.player().goals[t] = [g.level + 1, 0];
      this.at[t] = this.mark(t);
      met.push(g);
    }
    return met;
  }
  // Writes down how far the unfinished ones have come. True if anything changed.
  keep(run) {
    let changed = false;
    for (const t of TRACKS) {
      const { have } = this.now(t, run), g = this.player().goals[t];
      if (have > g[1]) { g[1] = have; changed = true; }
    }
    return changed;
  }
}
