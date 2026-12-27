import test from 'node:test';
import assert from 'node:assert/strict';
import { Roster, sparks, toCode, untouched } from '../src/save.js';
import { Cloud } from '../src/cloud.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms = 4000) => { for (const end = Date.now() + ms; !f(); await wait(5)) assert.ok(Date.now() < end, `never happened: ${f}`); };

// A stand-in for Firebase: one server, reached by any number of devices.
function server() {
  const s = { docs: new Map(), clock: 1e12, rows: 0, writes: 0, reads: 0, queries: [] };
  const stamp = (ms) => ({ ms, toMillis: () => ms });
  const code = (c) => Object.assign(new Error(c), { code: c });
  s.ranked = ({ shelf, field, above = -1, most }) => [...s.docs].filter(([k]) => k.startsWith(`${shelf}/`)).map(([k, v]) => ({ id: k.split('/').pop(), v: JSON.parse(v.json), data() { return this.v; } })).filter((d) => d.v[field] > above).sort((a, b) => b.v[field] - a.v[field]).slice(0, most);
  s.google = (email) => ({ uid: `uid-${email}`, email });
  s.device = (app = false) => {
    const kept = new Map(), d = { online: true, loads: 0, picks: null, forgot: 0 };
    d.store = { get: (k, v) => (kept.has(k) ? JSON.parse(kept.get(k)) : v), set: (k, v) => kept.set(k, JSON.stringify(v)) };
    const net = async () => { await wait(1); if (!d.online) throw code('auth/network-request-failed'); };
    let user = null; // Firebase remembers this on the device
    d.load = async () => {
      d.loads++;
      const auth = { get currentUser() { return user; }, authStateReady: async () => {} };
      const enter = (u) => ({ user: (user = { uid: u.uid, email: u.email }) });
      return {
        initializeApp: () => ({}), initializeAuth: () => auth, getFirestore: () => ({}), serverTimestamp: () => 'now',
        GoogleAuthProvider: Object.assign(class { setCustomParameters() {} }, { credential: (token) => ({ token }) }),
        signInWithCredential: async (_, { token }) => { await net(); return enter(s.google(token)); }, // in the app
        signInWithPopup: async (_, provider) => { await net(); if (!d.picks) throw code('auth/popup-closed-by-user'); return enter(s.google(d.picks)); }, // in a browser
        signOut: async () => { user = null; },
        collection: (_, ...path) => path.join('/'), doc: (...path) => path.filter((x) => typeof x === 'string').join('/'),
        where: (field, _, v) => ({ above: v.ms ?? v }), orderBy: (field) => ({ field }), limit: (most) => ({ most }), Timestamp: { fromMillis: stamp },
        query: (shelf, ...how) => { const q = Object.assign({ shelf }, ...how); return q.field ? q : { shelf, after: q.above }; },
        getDoc: async (ref) => { await net(); if (s.closed?.test(ref)) throw code('permission-denied'); const v = s.docs.get(ref); return { id: ref.split('/').pop(), exists: () => !!v, data: () => JSON.parse(v.json) }; },
        setDoc: async (ref, { changed, ...v }) => { await net(); assert.equal(changed, 'now'); if (s.blocked?.test(ref)) throw code('permission-denied'); s.docs.set(ref, { json: JSON.stringify(v), changed: 0 }); s.rows++; },
        deleteDoc: async (ref) => { await net(); s.docs.delete(ref); },
        getCount: async (q) => { await net(); return { data: () => ({ count: s.ranked(q).length }) }; },
        getDocs: async (q) => {
          await net();
          if (q.field) return { docs: s.ranked(q) };
          const shelf = q.shelf ?? q, after = q.after ?? -1;
          const docs = [...s.docs].filter(([k, v]) => k.startsWith(`${shelf}/`) && v.changed > after).map(([k, v]) => ({ id: k.split('/').pop(), data: () => ({ ...JSON.parse(v.json), changed: stamp(v.changed) }) }));
          s.reads += docs.length; s.queries.push(after);
          return { docs };
        },
        runTransaction: async (_, f) => {
          await net();
          const sets = [];
          const out = await f({ get: async (ref) => { await net(); const v = s.docs.get(ref); return { exists: () => !!v, data: () => JSON.parse(v.json) }; }, set: (ref, v) => sets.push([ref, v]) });
          await net();
          for (const [ref, { changed, ...v }] of sets) { assert.equal(changed, 'now'); s.docs.set(ref, { json: JSON.stringify(v), changed: (s.clock += 120000) }); s.writes++; }
          return out;
        },
      };
    };
    // opening the game on this device
    d.open = () => {
      const roster = new Roster(d.store), g = { roster };
      g.cloud = new Cloud({ roster, store: d.store, config: { webClientId: 'web' }, load: d.load, phone: app ? { pick: async (id) => { assert.equal(id, 'web'); if (!d.picks) throw code('google/cancelled'); return d.picks; }, forget: () => d.forgot++ } : null });
      g.signIn = (who) => { d.picks = who; return g.cloud.signIn(); };
      roster.onchange = (from) => { if (from !== 'cloud') g.cloud.changed(); };
      g.quiet = () => until(() => !g.cloud.busy && g.cloud.state === 'saved' && !g.cloud.waiting);
      return g;
    };
    return d;
  };
  return s;
}

test('an account follows its owner, and only changes are fetched', async () => {
  const s = server(), phone = s.device(true), laptop = s.device();
  const a = phone.open();
  a.roster.rename('Asha'); a.roster.earn(600);
  assert.equal(phone.loads, 0); // guests never load Firebase
  await a.signIn('a@example.com');
  await a.quiet();
  assert.equal(s.docs.size, 1);
  a.roster.add('Ben'); a.cloud.later(0); await a.quiet();

  const b = laptop.open();
  assert.ok(untouched(b.roster.me));
  await b.signIn('a@example.com');
  assert.deepEqual(b.roster.players.map((p) => p.name).sort(), ['Asha', 'Ben']);
  b.roster.choose(b.roster.players.find((p) => p.name === 'Asha').id);
  assert.ok(b.roster.buy('runner', 'pip')); b.cloud.later(0); await b.quiet();

  const again = phone.open(), was = s.reads, writes = s.writes;
  again.cloud.start(0); await until(() => again.cloud.checked);
  assert.ok(s.queries.at(-1) > 0, 'asks only for changes');
  assert.ok(s.reads - was <= 2, `fetched ${s.reads - was}`); // Asha's change, and Ben, whom this phone sent last
  const asha = again.roster.players.find((p) => p.name === 'Asha');
  assert.equal(sparks(asha), 100); assert.deepEqual(asha.owns.runner, ['pip']);
  await wait(50); assert.equal(s.writes, writes, 'nothing is sent back');

  // nothing has changed by the next visit: only the newest player is looked at again
  const third = phone.open(), then = s.reads;
  third.cloud.start(0); await until(() => third.cloud.checked);
  assert.equal(third.roster.players.length, 2); assert.equal(s.reads - then, 1);
});

test('opening with no internet: signed in at once, and progress goes up when it returns', async () => {
  const s = server(), phone = s.device(), laptop = s.device();
  const first = phone.open(); first.roster.rename('Asha'); first.roster.earn(500);
  await first.signIn('a@example.com'); await first.quiet();
  const other = laptop.open(); await other.signIn('a@example.com');

  phone.online = false;
  const loads = phone.loads, a = phone.open();
  // before anything has loaded or been asked
  assert.equal(a.cloud.email, 'a@example.com'); assert.equal(a.roster.me.name, 'Asha'); assert.equal(sparks(a.roster.me), 500); assert.equal(phone.loads, loads);
  a.cloud.start(0); await until(() => a.cloud.state === 'offline');
  a.roster.earn(70); a.roster.score(900, 'hand'); assert.ok(a.roster.buy('scarf', 'tidewater'));
  other.roster.earn(30); other.cloud.later(0); await other.quiet(); // meanwhile, elsewhere

  // the app is closed and opened again, still with no internet
  const b = phone.open();
  assert.equal(sparks(b.roster.me), 420); assert.ok(b.cloud.waiting);
  b.cloud.start(0); await until(() => b.cloud.state === 'offline');
  phone.online = true; b.cloud.wake(); await b.quiet();
  assert.equal(sparks(b.roster.me), 450); // both kept
  other.cloud.later(0); await until(() => sparks(other.roster.me) === 450);
  assert.equal(other.roster.me.best, 900); assert.deepEqual(other.roster.me.owns.scarf, ['tidewater']);
});

test('a connection that drops halfway loses and repeats nothing', async () => {
  const s = server(), d = s.device(), a = d.open();
  await a.signIn('a@example.com');
  for (let i = 0; i < 30; i++) {
    a.roster.earn(10); a.cloud.later(0); await wait(i % 5); d.online = false; await wait(3); d.online = true; a.cloud.wake();
  }
  a.cloud.wake(); await a.quiet();
  assert.equal(sparks(a.roster.me), 300);
  const b = s.device().open(); await b.signIn('a@example.com'); assert.equal(sparks(b.roster.me), 300);
});

test('signing out and in: people stay apart and unsent progress waits', async () => {
  const s = server(), d = s.device(true), a = d.open();
  a.roster.rename('Asha'); a.roster.earn(100);
  await a.signIn('a@example.com'); await a.quiet();
  d.online = false; a.roster.earn(11);
  a.cloud.problem = 'offline';
  assert.equal(await a.cloud.signOut(), true);
  assert.equal(a.cloud.state, 'guest'); assert.ok(untouched(a.roster.me)); assert.equal(a.roster.players.length, 1);
  d.online = true;
  await a.signIn('b@example.com'); a.roster.rename('Bo'); a.cloud.later(0); await a.quiet();
  assert.deepEqual(a.roster.players.map((p) => p.name), ['Bo']);
  assert.equal(await a.cloud.signOut(), false); assert.equal(d.forgot, 2); // the phone asks which account next time
  await a.signIn('a@example.com'); await a.quiet();
  assert.deepEqual(a.roster.players.map((p) => [p.name, sparks(p)]), [['Asha', 111]]);
  const again = s.device().open(); again.roster.earn(9);
  await assert.rejects(again.signIn(null), { code: 'auth/popup-closed-by-user' }); // changed their mind
  assert.equal(again.cloud.state, 'guest'); assert.equal(sparks(again.roster.me), 9);
});

test('a deleted player is gone everywhere', async () => {
  const s = server(), a = s.device().open(), b = s.device().open();
  a.roster.rename('Asha'); a.roster.add('Ben');
  await a.signIn('a@example.com'); await a.quiet();
  await b.signIn('a@example.com'); await b.quiet();
  b.roster.earn(5); // changed on one device while deleted on the other
  a.roster.remove(b.roster.me.id); a.cloud.later(0); await a.quiet();
  b.cloud.later(0); await b.quiet(); a.cloud.later(0); await a.quiet();
  assert.equal(a.roster.players.length, 1); assert.deepEqual(a.roster.players.map((p) => p.name), b.roster.players.map((p) => p.name));
});

test('a deleted player can come back with a save code', async () => {
  const s = server(), a = s.device().open(), b = s.device().open();
  a.roster.rename('Asha'); a.roster.earn(40); a.roster.add('Ben'); const code = toCode(a.roster.players[0]);
  await a.signIn('a@example.com'); await a.quiet();
  a.roster.remove(a.roster.players[0].id); a.cloud.later(0); await a.quiet();
  assert.ok(a.roster.useCode(code)); a.cloud.later(0); await a.quiet(); a.cloud.checked = 0; a.cloud.wake(); await a.quiet();
  await b.signIn('a@example.com'); await b.quiet();
  for (const g of [a, b]) assert.deepEqual(g.roster.players.map((p) => [p.name, sparks(p)]).sort(), [['Asha', 40], ['Ben', 0]]);
});

test('the leaderboard shows only those who joined, and keeps up with them', async () => {
  const s = server(), d = s.device(), a = d.open(), row = () => JSON.parse(s.docs.get('leaderboard/uid-a@example.com')?.json ?? 'null');
  for (let i = 1; i <= 60; i++) s.docs.set(`leaderboard/x${i}`, { json: JSON.stringify({ name: `X${i}`, runner: 'tuff', score: i * 100 }), changed: 0 });
  a.roster.rename('Asha'); a.roster.score(250, 'hand');
  await a.signIn('a@example.com'); await a.quiet();
  assert.equal(row(), null); assert.equal(a.cloud.joined, false); // nothing is shown without asking
  a.cloud.join(true); await a.quiet();
  assert.deepEqual(row(), { name: 'Asha', runner: 'cinder', score: 250 }); // and never the email
  let top = await a.cloud.top('hand');
  assert.equal(top.rows.length, 50); assert.equal(top.rows[0].name, 'X60'); assert.equal(top.place, 59);

  // a record set with no internet
  d.online = false; a.roster.score(5950, 'hand'); a.cloud.later(0); await until(() => a.cloud.state === 'offline'); assert.equal(row().score, 250);
  const again = d.open(); d.online = true; again.cloud.start(0); await until(() => row().score === 5950); await again.quiet();
  top = await again.cloud.top('hand'); assert.equal(top.place, 2); assert.equal(top.rows[1].name, 'Asha');

  // a second player who does worse doesn't take the row, and saving twice sends it once
  const rows = s.rows; again.roster.add('Ben'); again.roster.score(300, 'hand'); again.roster.earn(5); again.cloud.later(0); await again.quiet(); assert.equal(s.rows, rows);

  // another device knows, and can leave, even offline
  const e = s.device(), b = e.open(); await b.signIn('a@example.com'); await b.quiet(); assert.equal(b.cloud.joined, true);
  e.online = false; b.cloud.join(false); await until(() => b.cloud.state === 'offline'); assert.ok(row());
  const c = e.open(); e.online = true; c.cloud.start(0); await until(() => !row()); await c.quiet(); assert.equal(c.cloud.joined, false);
  const last = d.open(); last.cloud.start(0); await until(() => last.cloud.checked); assert.equal(last.cloud.joined, false); assert.equal(row(), null);
});

test('hand and swipes have a leaderboard each', async () => {
  const s = server(), a = s.device().open(), row = (board) => { const v = s.docs.get(`${board}/uid-a@example.com`); return v ? JSON.parse(v.json) : null; };
  a.roster.rename('Asha'); await a.signIn('a@example.com'); a.cloud.join(true); await a.quiet();
  assert.ok(a.roster.score(900, 'keys')); a.cloud.later(0); await a.quiet();
  assert.equal(row('leaderboard'), null); assert.equal(row('swipeboard').score, 900); // a swiped run stays off the main one
  assert.ok(a.roster.score(400, 'hand'), 'a first hand run is a record even if swiping went better');
  assert.equal(a.roster.score(300, 'hand'), false);
  a.roster.add('Ben'); a.roster.score(650, 'hand'); a.cloud.later(0); await a.quiet(); // each list shows whoever does best there
  assert.deepEqual([row('leaderboard').name, row('leaderboard').score, row('swipeboard').name, row('swipeboard').score], ['Ben', 650, 'Asha', 900]);
  assert.equal((await a.cloud.top('keys')).rows[0].name, 'Asha'); assert.equal((await a.cloud.top('hand')).place, 1);
  a.cloud.join(false); await a.quiet(); assert.equal(row('leaderboard'), null); assert.equal(row('swipeboard'), null);
});

test('updating from the version with one leaderboard', async () => {
  const s = server(), d = s.device(), uid = 'uid-a@example.com', put = (score) => s.docs.set(`leaderboard/${uid}`, { json: JSON.stringify({ name: 'Asha', runner: 'cinder', score }), changed: 0 });
  const update = (practised, best) => { // what version 1.2 left on the phone
    d.store.set('players', { id: 'asha', owner: uid, players: [{ id: 'asha', name: 'Asha', at: 5, best, practised }], gone: {} });
    d.store.set('cloud', { uid, email: 'a@example.com', seen: 0, sent: {}, board: { in: true, sent: JSON.stringify(['Asha', 'cinder', best]) } }); put(best);
    return d.open();
  };
  await d.open().signIn('a@example.com');
  s.closed = s.blocked = /swipeboard/; // the new rules aren't published yet
  const a = update({ hand: true, keys: false }, 14074); assert.deepEqual(a.roster.me.tops, { hand: 14074, keys: 0 });
  a.cloud.start(0); await a.quiet(); assert.equal(a.cloud.joined, true); assert.equal(JSON.parse(s.docs.get(`leaderboard/${uid}`).json).score, 14074);
  a.roster.score(500, 'keys'); a.cloud.later(0); await a.quiet(); assert.equal(a.cloud.state, 'saved'); // saving carries on
  s.closed = s.blocked = null;
  const b = d.open(); b.cloud.start(0); await until(() => s.docs.has(`swipeboard/${uid}`)); await b.quiet(); // sent once they are

  s.docs.clear(); const c = update({ hand: false, keys: true }, 800); assert.deepEqual(c.roster.me.tops, { hand: 0, keys: 800 });
  c.cloud.start(0); await until(() => c.cloud.checked); await c.quiet(); assert.ok(!s.docs.has(`leaderboard/${uid}`)); assert.ok(s.docs.has(`swipeboard/${uid}`)); // moved across
  const both = update({ hand: true, keys: true }, 700); assert.deepEqual(both.roster.me.tops, { hand: 0, keys: 0 }); assert.equal(both.roster.me.best, 700); // can't tell, so on neither
});

test('someone kept off the leaderboard can still save', async () => {
  const s = server(), a = s.device().open(); s.blocked = /board\//;
  await a.signIn('a@example.com'); a.roster.score(10, 'hand'); a.cloud.join(true); await a.quiet();
  a.roster.earn(50); a.cloud.later(0); await a.quiet();
  assert.equal(a.cloud.state, 'saved'); assert.ok(a.cloud.saved.board.refused);
  const b = s.device().open(); await b.signIn('a@example.com'); assert.equal(sparks(b.roster.me), 50);
});

test('two tabs of the same game agree', () => {
  const d = server().device(), a = new Roster(d.store); a.rename('Asha'); a.earn(50);
  const b = new Roster(d.store); b.earn(20); a.earn(0);
  assert.equal(a.reread(), true); assert.equal(sparks(a.me), 70);
  b.arrive('u1'); assert.equal(a.reread(), false);
  a.earn(999); assert.equal(sparks(new Roster(d.store).me), 70); // the old tab no longer writes
});
