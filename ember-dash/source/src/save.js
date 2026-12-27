// Player accounts. Each holds a purse, a wardrobe and a best score.
//
// The same account can be open in two places at once, so nothing is stored as a
// plain total. Every device keeps its own running counts, and two copies merge by
// taking the higher count for each device. Merging twice changes nothing.
import { SHELVES, find } from './shop.js';
import { TRACKS } from './goals.js';

export const MOST_PLAYERS = 8;
export const NAME_LENGTH = 14;
export const WAYS = ['hand', 'keys']; // ways to play, each with its own best score and leaderboard. Swipes count as keys.
const WORN = { runner: 'cinder', scarf: 'coral', trail: 'embers' };
const TOP = 1e9;

const int = (v, max = TOP) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const okKey = (k) => /^[a-z0-9]{1,16}$/.test(k);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const sum = (counts, i) => Object.values(counts).reduce((n, c) => n + c[i], 0);
export const newId = () => Array.from({ length: 10 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
export const cleanName = (v) => [...String(v ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_LENGTH).join('').trim();

function pairs(raw) {
  const out = {};
  for (const k of Object.keys(obj(raw)).filter(okKey).sort().slice(0, 200)) out[k] = [int(raw[k]?.[0]), int(raw[k]?.[1])];
  return out;
}

// Rebuilds an account from anything at all, keeping only what makes sense. Keys
// always come out in the same order, so equal accounts give equal JSON.
export function clean(raw, id) {
  raw = obj(raw);
  const p = { id: okKey(id ?? raw.id ?? '') ? id ?? raw.id : newId(), name: cleanName(raw.name) || 'Player', at: int(raw.at, 1e14) };
  p.owns = {};
  for (const shelf of ['runner', 'scarf', 'trail']) p.owns[shelf] = SHELVES[shelf].filter((g) => g.price && obj(raw.owns)[shelf]?.includes?.(g.id)).map((g) => g.id);
  for (const [shelf, basic] of Object.entries(WORN)) p[shelf] = p.owns[shelf].includes(raw[shelf]) ? raw[shelf] : basic;
  p.levels = {};
  for (const u of SHELVES.upgrade) p.levels[u.id] = int(obj(raw.levels)[u.id], u.prices.length);
  p.stock = {};
  p.packed = {};
  for (const b of SHELVES.boost) { p.stock[b.id] = pairs(obj(raw.stock)[b.id]); p.packed[b.id] = obj(raw.packed)[b.id] !== false; }
  p.purse = pairs(raw.purse);
  p.practised = { hand: !!obj(raw.practised).hand, keys: !!obj(raw.practised).keys };
  // Older accounts have one best score. If they only ever played one way, it was made that way.
  const only = !raw.tops && WAYS.filter((w) => p.practised[w]), tops = obj(raw.tops);
  p.tops = {};
  for (const w of WAYS) p.tops[w] = int(only?.length === 1 && only[0] === w ? raw.best : tops[w]);
  p.best = Math.max(int(raw.best), ...Object.values(p.tops));
  p.goals = {}; // [goals met, how far the next one is] for each list
  for (const t of TRACKS) p.goals[t] = [int(obj(raw.goals)[t]?.[0], 9999), int(obj(raw.goals)[t]?.[1])];
  return p;
}

const higher = (a, b) => {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = [Math.max(a[k]?.[0] ?? 0, b[k]?.[0] ?? 0), Math.max(a[k]?.[1] ?? 0, b[k]?.[1] ?? 0)];
  return out;
};
export function merge(a, b) {
  a = clean(a); b = clean(b, a.id);
  const latest = b.at > a.at || (b.at === a.at && JSON.stringify(b) > JSON.stringify(a)) ? b : a; // for name and clothes
  const m = { ...latest, best: Math.max(a.best, b.best), purse: higher(a.purse, b.purse), owns: {}, levels: {}, stock: {}, tops: {}, goals: {}, practised: {} };
  for (const k of Object.keys(a.owns)) m.owns[k] = [...a.owns[k], ...b.owns[k]];
  for (const k of Object.keys(a.levels)) m.levels[k] = Math.max(a.levels[k], b.levels[k]);
  for (const k of Object.keys(a.stock)) m.stock[k] = higher(a.stock[k], b.stock[k]);
  for (const w of WAYS) m.tops[w] = Math.max(a.tops[w], b.tops[w]);
  for (const t of TRACKS) { const [x, y] = [a.goals[t], b.goals[t]]; m.goals[t] = x[0] > y[0] || (x[0] === y[0] && x[1] > y[1]) ? x : y; }
  for (const k of Object.keys(a.practised)) m.practised[k] = a.practised[k] || b.practised[k];
  return clean(m, a.id);
}

export const sparks = (p) => Math.max(0, sum(p.purse, 0) - sum(p.purse, 1));
export const inStock = (p, boost) => Math.max(0, sum(p.stock[boost], 0) - sum(p.stock[boost], 1));
export const owns = (p, shelf, id) => !find(shelf, id).price || p.owns[shelf].includes(id);
export const priceOf = (p, shelf, id) => (shelf === 'upgrade' ? find(shelf, id).prices[p.levels[id]] : find(shelf, id).price);
// A best score from before the two ways were counted apart, when it can't be told which
// way it was made. Whoever ran it can say, and until then it's on neither list.
export const unsorted = (p) => (p.best > Math.max(...Object.values(p.tops)) ? p.best : 0);
export const untouched = (p) => !p.at && !p.best && !Object.keys(p.purse).length;

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
// A short mark that changes whenever the account does.
export const stamp = (p) => { const s = JSON.stringify(clean(p, p.id)); return `${s.length.toString(36)}.${hash(s)}`; };

// ---- save codes, for moving an account to another device ---------------------
export function toCode(p) {
  const body = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `EMBER.${body}.${hash(body)}`;
}
export function fromCode(text) {
  const [, body, sum] = /EMBER\.([\w-]+)\.([0-9a-z]+)/.exec(String(text).replace(/\s+/g, '')) ?? [];
  if (!body || hash(body) !== sum) return null;
  try {
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    return okKey(raw?.id ?? '') ? clean(raw) : null;
  } catch { return null; }
}

// ---- everyone who plays on this device ---------------------------------------
export class Roster {
  constructor(store, { now = Date.now } = {}) {
    this.store = store;
    this.now = now;
    this.onchange = () => {};
    this.device = store.get('device', null);
    if (!okKey(this.device ?? '')) {
      this.device = newId();
      store.set('device', this.device);
      // With nowhere to keep it, use one shared name so that visits don't pile up.
      if (store.get('device', null) !== this.device) this.device = 'visitor';
    }
    this.kept = this.device !== 'visitor';
    this.read(obj(store.get('players', null)));
  }
  read(saved) {
    this.owner = typeof saved.owner === 'string' ? saved.owner : null; // who is signed in, if anyone
    this.gone = Object.fromEntries(Object.keys(obj(saved.gone)).filter(okKey).map((k) => [k, true]));
    this.players = (Array.isArray(saved.players) ? saved.players : []).map((p) => clean(p)).filter((p) => !this.gone[p.id]);
    if (!this.players.length) this.players = [this.first()];
    this.id = saved.id;
    if (!this.me) this.id = this.players[0].id;
  }
  // carries over the best score from before there were accounts
  first() {
    const s = this.store, best = int(s.get('best', 0));
    return clean({ id: newId(), name: 'Player 1', best, at: best ? this.now() : 0, practised: { hand: s.get('practised-hand', false), keys: s.get('practised-keys', false) } });
  }
  get me() { return this.players.find((p) => p.id === this.id); }
  save(touched = true) {
    if (touched) this.me.at = this.now();
    this.keep();
    this.onchange();
  }
  keep() { if (!this.stale) this.store.set('players', { id: this.id, owner: this.owner, players: this.players, gone: this.gone }); }

  // ---- signing in and out, for cloud.js ----
  arrive(owner) {
    this.owner = owner;
    const left = obj(this.store.get(`left-${owner}`, null)); // progress that was never sent
    for (const p of Array.isArray(left.players) ? left.players : []) this.settle(this.absorb(p));
    Object.assign(this.gone, obj(left.gone));
    this.store.set(`left-${owner}`, null);
    this.keep();
  }
  leave(unsent) {
    if (unsent) this.store.set(`left-${this.owner}`, { players: this.players, gone: this.gone });
    this.owner = null;
    this.gone = {};
    this.players = [clean({ id: newId(), name: 'Player 1' })];
    this.id = this.players[0].id;
    this.keep();
  }
  // Somebody new to this device is really the player that was just found.
  settle(found) {
    const { me } = this;
    if (me === found || !untouched(me)) return;
    this.players = this.players.filter((p) => p !== me);
    this.id = found.id;
  }
  // The game is open in another tab, which has just saved. Returns false if that
  // tab signed in or out, and this one has to start again.
  reread() {
    const saved = obj(this.store.get('players', null));
    if ((saved.owner ?? null) !== this.owner) { this.stale = true; return false; }
    for (const id of Object.keys(obj(saved.gone))) if (!this.gone[id]) this.remove(id, 'cloud');
    for (const p of Array.isArray(saved.players) ? saved.players : []) if (!this.gone[p.id]) this.settle(this.absorb(p));
    this.onchange('cloud');
    return true;
  }

  add(name) {
    name = cleanName(name);
    if (!name || this.players.length >= MOST_PLAYERS) return false;
    const p = clean({ id: newId(), name });
    this.players.push(p);
    this.id = p.id;
    this.save();
    return true;
  }
  choose(id) { if (this.players.some((p) => p.id === id)) { this.id = id; this.save(); } }
  rename(name) { name = cleanName(name); if (!name) return false; this.me.name = name; this.save(); return true; }
  remove(id, from) {
    this.gone[id] = true;
    this.players = this.players.filter((p) => p.id !== id);
    if (!this.players.length) this.players = [clean({ id: newId(), name: 'Player 1' })];
    if (!this.me) this.id = this.players[0].id;
    this.keep();
    this.onchange(from);
  }
  // Takes in a copy from a save code or from the cloud. Returns the account.
  absorb(raw) {
    const p = clean(raw), i = this.players.findIndex((q) => q.id === p.id);
    if (i < 0) this.players.push(p); else this.players[i] = merge(this.players[i], p);
    return this.players.find((q) => q.id === p.id);
  }
  useCode(text) {
    const p = fromCode(text);
    if (!p) return null;
    if (this.gone[p.id]) p.id = newId(); // deleted before, and that stays true online
    const known = this.players.some((q) => q.id === p.id);
    if (!known && this.players.length >= MOST_PLAYERS && !untouched(this.me)) return null;
    if (!known && untouched(this.me)) this.players = this.players.filter((q) => q !== this.me);
    this.id = this.absorb(p).id;
    this.save();
    return this.me;
  }

  count(counts, i, n) { (counts[this.device] ??= [0, 0])[i] += n; }
  earn(n) { if (n > 0) { this.count(this.me.purse, 0, Math.floor(n)); this.save(); } }
  score(points, way) {
    const { me } = this, record = points > me.tops[way];
    if (record) { me.tops[way] = Math.floor(points); me.best = Math.max(me.best, me.tops[way]); this.save(); }
    return record;
  }
  sortBest(way) { const old = unsorted(this.me); if (old) { this.me.tops[way] = old; this.save(); } }
  buy(shelf, id) {
    const p = this.me, price = priceOf(p, shelf, id);
    if (price === undefined || sparks(p) < price) return false;
    if (shelf === 'boost') { this.count(p.stock[id], 0, 1); p.packed[id] = true; }
    else if (shelf === 'upgrade') p.levels[id]++;
    else if (owns(p, shelf, id)) return false;
    else { p.owns[shelf].push(id); p[shelf] = id; }
    this.count(p.purse, 1, price);
    this.players[this.players.indexOf(p)] = clean(p);
    this.save();
    return true;
  }
  wear(shelf, id) { if (owns(this.me, shelf, id)) { this.me[shelf] = id; this.save(); } }
  pack(boost, on) { this.me.packed[boost] = on; this.save(); }
  has(boost) { return this.me.packed[boost] && inStock(this.me, boost) > 0; }
  // Uses one up, if there is one and it is packed.
  use(boost) {
    const p = this.me;
    if (!this.has(boost)) return false;
    this.count(p.stock[boost], 1, 1);
    this.save();
    return true;
  }
}
