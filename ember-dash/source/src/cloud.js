// Online accounts, kept in Firebase.
//
// The game never waits for this file. Whoever was signed in last time is signed in
// straight away from what the device remembers, with or without internet. Later, in
// the background, it asks only for players that changed since the last look, and
// sends only what the server has not seen. Two copies of a player are always merged,
// never overwritten, so progress made offline is added to progress made elsewhere.
import { WAYS, clean, cleanName, merge, untouched, stamp } from './save.js';
import { find } from './shop.js';

const soon = (ms) => new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('timed out'), { code: 'slow' })), ms));
const limit = (promise, ms = 20000) => Promise.race([promise, soon(ms)]);
const OUT = ['auth/user-token-expired', 'auth/user-disabled', 'auth/user-not-found', 'auth/invalid-user-token', 'auth/invalid-refresh-token'];
const REFUSED = ['permission-denied', 'not-found', 'failed-precondition', 'invalid-argument'];
const RETRY = [4, 10, 20, 40, 60]; // seconds

export const TOP = 50;          // rows on a leaderboard
const BOARDS = { hand: 'leaderboard', keys: 'swipeboard' };
const HIGHEST = 5000000;       // firestore.rules refuses more
const rowStamp = (r) => JSON.stringify([r.name, r.runner, r.score]);
const readRow = (d) => { const { name, runner, score } = d.data(); return { id: d.id, name: cleanName(name) || 'Player', runner: find('runner', runner)?.id ?? 'cinder', score: Math.max(0, Math.floor(Number(score)) || 0) }; };

export class Cloud {
  constructor({ roster, store, config, load = () => import('../vendor/firebase/firebase.js'), phone = null, tell = () => {} }) {
    Object.assign(this, { roster, store, config, load, phone, tell });
    // { uid, email, seen: newest change we have, sent: { player id: stamp of what the server has },
    //   board: { in: on the leaderboards or not, sent: { way to play: the row the server has, or null } } }
    this.saved = config ? store.get('cloud', null) : null;
    if (this.saved && this.saved.uid !== roster.owner) this.saved = null;
    const b = this.saved?.board; // from when there was only one leaderboard
    if (b && (!b.sent || typeof b.sent === 'string')) b.sent = { hand: b.sent, keys: null };
    this.busy = false;
    this.problem = null; // null, 'offline', 'refused' (Firebase isn't set up right) or 'expired'
    this.tries = 0;
    this.checked = 0;
  }

  get email() { return this.saved?.email ?? null; }
  get waiting() { return !!this.saved && this.unsent().length + this.unsentGone().length + this.unsentRows().length > 0; }
  // 'off' (no Firebase project), 'guest', 'saved', 'busy', or the problem
  get state() { return !this.config ? 'off' : !this.saved ? 'guest' : this.problem ?? (this.busy ? 'busy' : 'saved'); }
  unsent() { return this.roster.players.filter((p) => !untouched(p) && this.saved.sent[p.id] !== stamp(p)); }
  unsentGone() { return Object.keys(this.roster.gone).filter((id) => this.saved.sent[id] && this.saved.sent[id] !== 'gone'); }

  // Each person has one row on each leaderboard: whichever of their players does best there.
  champion(way) { return this.roster.players.reduce((a, b) => (b.tops[way] > a.tops[way] ? b : a)); }
  row(way) { const p = this.champion(way); return { name: p.name, runner: p.runner, score: Math.min(HIGHEST, p.tops[way]) }; }
  get joined() { return !!this.saved?.board?.in; }
  wanted(way) { const row = this.row(way); return this.joined && row.score > 0 ? rowStamp(row) : null; }
  unsentRows() {
    const b = this.saved.board;
    return b ? WAYS.filter((w) => { const want = this.wanted(w); return want !== (b.sent[w] ?? null) && !(want && b.refused?.[w] === want); }) : [];
  }

  // Call once at the start. The game is already running on the device's own copy.
  start(delay = 700) { if (this.saved) this.later(delay); }
  // Call after anything changes on this device.
  changed() { if (this.saved) { this.tell(); if (this.problem !== 'expired') this.later(1200); } }
  // Call when the internet comes back, or the game comes back into view.
  wake() { if (this.saved && this.problem !== 'expired' && (this.problem || this.waiting || Date.now() - this.checked > 30000)) { this.tries = 0; this.later(0); } }
  later(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), ms); }

  open(popup = false) {
    this.opening ??= (async () => {
      const F = await this.load();
      const { emulator, ...config } = this.config;
      const app = F.initializeApp(config, { automaticDataCollectionEnabled: false });
      const auth = F.initializeAuth(app, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence], ...(popup && !this.phone && { popupRedirectResolver: F.browserPopupRedirectResolver }) });
      const db = F.getFirestore(app);
      if (emulator) { F.connectAuthEmulator(auth, emulator.auth, { disableWarnings: true }); F.connectFirestoreEmulator(db, ...emulator.firestore); }
      await auth.authStateReady();
      return { F, auth, db };
    })().catch((e) => { this.opening = null; throw e; });
    return this.opening;
  }

  async sync() {
    if (!this.saved || this.problem === 'expired') return;
    clearTimeout(this.timer);
    if (this.busy) { this.again = true; return; }
    const me = this.saved; // replaced when someone signs in or out
    this.busy = true;
    this.again = false;
    this.tell();
    let next = 0;
    try {
      const { F, auth, db } = await limit(this.open());
      if (this.saved !== me) return;
      if (auth.currentUser?.uid !== me.uid) throw Object.assign(new Error('signed out'), { code: OUT[0] });
      const shelf = F.collection(db, 'accounts', me.uid, 'players');
      await this.pull(F, shelf, me);
      if (!this.checked || !me.board) await this.findRows(F, db, me);
      for (let round = 0; round < 4 && this.saved === me && this.waiting; round++) await this.push(F, db, shelf, me);
      if (this.saved !== me) return;
      this.problem = null;
      this.tries = 0;
      this.checked = Date.now();
      if (this.waiting) next = 1200;
    } catch (e) {
      if (this.saved !== me) return;
      if (OUT.includes(e?.code)) this.problem = 'expired';
      else {
        this.problem = REFUSED.includes(e?.code) ? 'refused' : 'offline';
        if (this.problem === 'refused') console.error(e);
        next = RETRY[Math.min(this.tries++, RETRY.length - 1)] * 1000;
      }
    } finally {
      this.busy = false;
      if (this.saved === me) this.store.set('cloud', me);
      this.tell();
      if (this.again && !next) next = 1;
      if (next && this.saved) this.later(next);
    }
  }

  // Fetches what changed since the last look, with a minute's overlap in case two
  // devices saved at nearly the same moment.
  async pull(F, shelf, me) {
    const which = me.seen ? F.query(shelf, F.where('changed', '>', F.Timestamp.fromMillis(me.seen - 60000))) : shelf;
    const { docs } = await limit(F.getDocs(which));
    if (this.saved !== me) return;
    let news = false, newest = null;
    for (const d of docs) {
      const { player, gone, changed } = d.data(), { roster } = this;
      me.seen = Math.max(me.seen, changed?.toMillis() ?? 0);
      if (gone) {
        me.sent[d.id] = 'gone';
        if (roster.players.some((p) => p.id === d.id)) { roster.remove(d.id, 'cloud'); news = true; }
        continue;
      }
      const theirs = clean(player, d.id);
      me.sent[d.id] = stamp(theirs);
      if (roster.gone[d.id]) continue;
      const was = roster.players.find((p) => p.id === d.id);
      if (was && stamp(was) === stamp(theirs)) continue;
      const p = roster.absorb(theirs);
      news = true;
      if (!newest || p.at > newest.at) newest = p;
    }
    if (newest) this.roster.settle(newest);
    if (news) { this.roster.keep(); this.roster.onchange('cloud'); }
  }

  async push(F, db, shelf, me) {
    const { roster } = this;
    await this.pushRows(F, db, me);
    for (const id of this.unsentGone()) {
      await limit(F.runTransaction(db, async (t) => { t.set(F.doc(shelf, id), { gone: true, changed: F.serverTimestamp() }); }));
      me.sent[id] = 'gone';
    }
    for (const { id } of this.unsent()) {
      const mine = clean(roster.players.find((p) => p.id === id), id);
      const both = await limit(F.runTransaction(db, async (t) => {
        const ref = F.doc(shelf, id), was = await t.get(ref), old = was.exists() ? was.data() : null;
        if (old?.gone) return null;
        const p = old ? merge(mine, old.player) : mine;
        t.set(ref, { player: p, changed: F.serverTimestamp() });
        return p;
      }));
      if (this.saved !== me) return;
      if (!both) { me.sent[id] = 'gone'; roster.remove(id, 'cloud'); continue; }
      me.sent[id] = stamp(both);
      if (stamp(both) !== stamp(mine) && roster.players.some((p) => p.id === id)) { roster.absorb(both); roster.keep(); roster.onchange('cloud'); }
    }
  }

  // ---- the leaderboards ------------------------------------------------------
  // Another device may have joined or left since the last visit.
  async findRows(F, db, me) {
    const there = {};
    await Promise.all(WAYS.map(async (w) => {
      try { const d = await limit(F.getDoc(F.doc(db, BOARDS[w], me.uid))); there[w] = d.exists() ? rowStamp(readRow(d)) : null; } catch (e) {
        if (e?.code !== 'permission-denied') throw e;
        there[w] = null; // the rules for this one aren't published, which must not hold up saving
      }
    }));
    if (this.saved !== me) return;
    const b = me.board ?? { in: false, sent: {} }, had = WAYS.some((w) => b.sent[w]);
    if (!b.in && had) return; // leaving is still to be sent
    me.board = { in: WAYS.some((w) => there[w]) || (b.in && !had), sent: there }; // or joining is
  }
  async pushRows(F, db, me) {
    for (const w of this.unsentRows()) {
      const ref = F.doc(db, BOARDS[w], me.uid), want = this.wanted(w), b = me.board;
      try {
        if (want) await limit(F.setDoc(ref, { ...this.row(w), changed: F.serverTimestamp() })); else await limit(F.deleteDoc(ref));
        b.sent[w] = want;
      } catch (e) {
        if (e?.code !== 'permission-denied' || !want) throw e;
        (b.refused ??= {})[w] = want; // kept off by the rules. Tried again next time the game opens.
      }
      if (this.saved !== me) return;
    }
  }
  join(yes) {
    this.saved.board = { in: yes, sent: this.saved.board?.sent ?? {} };
    this.store.set('cloud', this.saved);
    this.later(0);
  }
  // The top rows, and this person's place if they are further down.
  async top(way) {
    const me = this.saved, { F, auth, db } = await limit(this.open());
    if (auth.currentUser?.uid !== me?.uid) throw Object.assign(new Error('signed out'), { code: OUT[0] });
    const shelf = F.collection(db, BOARDS[way]), { score } = this.row(way);
    const rows = (await limit(F.getDocs(F.query(shelf, F.orderBy('score', 'desc'), F.limit(TOP))))).docs.map(readRow);
    let place = rows.findIndex((r) => r.id === me.uid) + 1;
    if (!place && this.joined && score) place = 1 + (await limit(F.getCount(F.query(shelf, F.where('score', '>', score), F.orderBy('score', 'desc'), F.limit(1000))))).data().count;
    return { at: Date.now(), rows, place };
  }

  // ---- signing in and out ----------------------------------------------------
  // Gets Firebase ready before anyone presses the button: browsers only allow
  // Google's window to open straight after a press.
  ready() { if (this.config && !this.saved) this.open(true).catch(() => {}); }

  async signIn() {
    let user;
    if (this.phone) {
      const token = await this.phone.pick(this.config.webClientId);
      const { F, auth } = await limit(this.open());
      ({ user } = await limit(F.signInWithCredential(auth, F.GoogleAuthProvider.credential(token))));
    } else {
      const { F, auth } = await limit(this.open(true)), google = new F.GoogleAuthProvider();
      google.setCustomParameters({ prompt: 'select_account' });
      ({ user } = await F.signInWithPopup(auth, google, F.browserPopupRedirectResolver));
    }
    await this.enter(user);
  }

  async enter({ uid, email }) {
    const { roster } = this;
    if (roster.owner !== uid || !this.saved) {
      if (roster.owner && roster.owner !== uid) roster.leave(true);
      roster.arrive(uid); // a guest's players come along
      this.saved = { uid, email, seen: 0, sent: {} };
    }
    this.saved.email = email;
    this.problem = null;
    this.store.set('cloud', this.saved);
    // Usually long enough to show the right players at once; if not, they appear when they arrive.
    await Promise.race([this.sync(), new Promise((r) => setTimeout(r, 4000))]);
  }

  // Progress that was not sent yet stays on the device, out of sight, for next time.
  async signOut() {
    if (this.waiting && this.problem !== 'expired') await Promise.race([this.sync(), new Promise((r) => setTimeout(r, 6000))]);
    const left = this.waiting;
    clearTimeout(this.timer);
    this.roster.leave(left);
    this.saved = null;
    this.problem = null;
    this.store.set('cloud', null);
    this.roster.onchange('cloud');
    this.tell();
    try { const { F, auth } = await limit(this.open(), 5000); await F.signOut(auth); this.phone?.forget(); } catch { /* nothing uses the old sign-in any more */ }
    return left;
  }
}

const CLOSED = 'You closed Google’s window. Press the button to try again.';
export const TROUBLE = {
  'auth/popup-closed-by-user': CLOSED,
  'auth/cancelled-popup-request': CLOSED,
  'google/cancelled': 'No account was picked. Press the button to try again.',
  'google/none': 'There’s no Google account on this phone yet. Add one in the phone’s settings, or play as a guest.',
  'google/missing': 'Signing in needs Google Play services, and they’re missing or too old on this phone. Update them in the Play Store, or play as a guest.',
  'auth/popup-blocked': 'Your browser stopped Google’s window from opening. Allow pop-ups for this page, then try again.',
  'auth/network-request-failed': 'No internet. You need it once, to sign in. Until then you can play as a guest.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  slow: 'The connection is too slow right now. Try again in a moment.',
  'auth/operation-not-allowed': 'Google sign-in isn’t turned on in Firebase yet.',
  'auth/configuration-not-found': 'Google sign-in isn’t turned on in Firebase yet.',
  'auth/unauthorized-domain': 'This web address isn’t on the list of allowed domains in Firebase yet.',
};
