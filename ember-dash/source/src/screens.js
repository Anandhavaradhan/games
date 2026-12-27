// The shop and the list of players. Names come from people and from save codes,
// so they only ever go on the page as text.
import { $, bests, WAY } from './ui.js';
import { SHELVES, find } from './shop.js';
import { TROUBLE } from './cloud.js';
import { WAYS, MOST_PLAYERS, sparks, inStock, owns, priceOf, toCode, unsorted } from './save.js';

const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const num = (n) => n.toLocaleString('en');
const price = (n) => { const e = make('span', 'sparks', ''); e.append(make('i'), num(n)); return e; };

const RIBBON = (g) => {
  const [a, b] = g.colours;
  const fill = g.stripes ? `repeating-linear-gradient(100deg, ${a} 0 12px, ${b} 12px 24px)` : g.shift ? 'linear-gradient(100deg, #4df0a0, #4db8ff, #a06bff, #ff7ad0)' : `linear-gradient(100deg, ${a}, ${b})`;
  const e = make('span', 'ribbon');
  e.style.background = fill;
  return e;
};
const DOTS = (g) => {
  const e = make('span', 'dotted');
  for (let i = 0; i < 9; i++) {
    const d = make('i'), s = 7 + ((i * 5) % 4) * 4;
    Object.assign(d.style, { background: g.colours[i % g.colours.length], width: `${s}px`, height: `${s}px`, left: `${8 + ((i * 37) % 78)}%`, top: `${14 + ((i * 53) % 66)}%` });
    e.append(d);
  }
  return e;
};
const SIGNS = {
  bell: '<path d="M24 5a16 16 0 0 1 16 16v17H8V21A16 16 0 0 1 24 5z" fill="#4df0d0"/><path d="M15 32V21a9 9 0 0 1 6-8" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M5 40h38" stroke="#2b1636" stroke-width="5" stroke-linecap="round"/>',
  jar: '<path d="M13 14h22v5c5 3 6 6 6 11 0 9-5 13-17 13S7 39 7 30c0-5 1-8 6-11z" fill="#fff6e6" stroke="#2b1636" stroke-width="3"/><path d="M14 6h20v8H14z" fill="#2b1636"/><path d="M24 20c1 5 8 7 8 13a8 8 0 0 1-16 0c0-4 4-5 4-8 2 0 3 1 3 2 1-2 1-4 1-7z" fill="#ff4d7d"/>',
  wind: '<path d="M24 4c1 8 14 12 14 25a14 14 0 0 1-28 0c0-8 6-10 6-17 4 2 5 4 6 7 2-4 3-9 2-15z" fill="#ff5a2a"/><path d="M24 22c0 5 6 6 6 12a6 6 0 0 1-12 0c0-5 6-6 6-12z" fill="#ffe08a"/><path d="M5 20c3-3 3-6 0-9M43 20c-3-3-3-6 0-9" fill="none" stroke="#2b1636" stroke-width="3.5" stroke-linecap="round"/>',
  lodestone: '<path d="M9 8h10v17a5 5 0 0 0 10 0V8h10v17a15 15 0 0 1-30 0z" fill="#f2452f"/><path d="M9 8h10v8H9zM29 8h10v8H29z" fill="#2b1636"/>',
  twin: '<path d="M16 8c1 6 9 9 9 18a9 9 0 0 1-18 0c0-6 4-7 4-12 3 1 4 3 4 5 1-3 1-7 1-11z" fill="#ff5a2a"/><path d="M34 14c1 5 8 8 8 15a8 8 0 0 1-16 0c0-5 3-6 3-10 3 1 3 3 4 4 1-2 1-6 1-9z" fill="#ffb52e"/>',
  luck: '<path d="M24 24c-9 1-15-2-15-8 0-5 7-8 10-3 1 2 4 6 5 11 1-5 4-9 5-11 3-5 10-2 10 3 0 6-6 9-15 8zM24 24c-7 2-11 6-10 11 1 4 7 4 8-1 1-3 1-6 2-10 1 4 1 7 2 10 1 5 7 5 8 1 1-5-3-9-10-11z" fill="#3fa35a"/><path d="M24 26c0 6 2 12 6 16" fill="none" stroke="#2b6b3c" stroke-width="3.5" stroke-linecap="round"/>',
};
const SIGN = (g) => { const e = make('span', 'sign'); e.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${SIGNS[g.id]}</svg>`; return e; };

const TABS = [['runner', 'Runners', ['runner']], ['scarf', 'Scarves', ['scarf']], ['trail', 'Trails', ['trail']], ['gear', 'Gear', ['boost', 'upgrade']]];

export class Shop {
  constructor({ roster, stage, sound }) {
    Object.assign(this, { roster, stage, sound, tab: 'runner', on: null });
    for (const [id, name] of TABS) {
      const b = make('button', '', name);
      b.type = 'button';
      b.dataset.tab = id;
      b.addEventListener('click', () => this.show(id));
      $('tabs').append(b);
    }
    $('dealgo').addEventListener('click', () => this.act());
    $('dealpack').addEventListener('click', () => { const g = this.on; roster.pack(g.id, !roster.me.packed[g.id]); this.draw(); });
  }
  get pictures() { return (this.shots ??= this.stage.portraits(SHELVES.runner.map((r) => r.id))); }

  show(tab = this.tab) {
    this.tab = tab;
    const me = this.roster.me, shelves = TABS.find(([id]) => id === tab)[2];
    this.goods = shelves.flatMap((shelf) => SHELVES[shelf].map((g) => ({ ...g, shelf, item: g })));
    this.on = this.goods.find((g) => me[g.shelf] === g.id) ?? this.goods[0];
    const box = $('goods');
    box.replaceChildren(...this.goods.map((g) => {
      const b = make('button', 'good');
      b.type = 'button';
      if (g.shelf === 'runner') { const i = make('img'); i.src = this.pictures[g.id]; i.alt = ''; b.append(i); }
      else b.append({ scarf: RIBBON, trail: DOTS }[g.shelf]?.(g) ?? SIGN(g));
      b.append(make('b', '', g.name), make('small'));
      b.addEventListener('click', () => { this.on = g; this.sound('tick'); this.draw(); });
      g.card = b;
      return b;
    }));
    box.scrollTop = 0;
    this.draw();
  }

  // Shows the picked thing on the runner, bought or not.
  preview() {
    const { me } = this.roster, on = (shelf) => find(shelf, this.on?.shelf === shelf ? this.on.id : me[shelf]);
    this.stage.hero.wear(on('runner').id, on('scarf'));
    this.stage.wake = on('trail');
  }
  get side() { return this.tab === 'scarf' || this.tab === 'trail'; }
  dress() { this.on = null; this.preview(); }

  draw() {
    const { me } = this.roster, purse = sparks(me), g = this.on;
    $('purse').textContent = num(purse);
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === this.tab);
    for (const x of this.goods) {
      const tag = x.card.lastChild, cost = priceOf(me, x.shelf, x.id);
      x.card.setAttribute('aria-pressed', x === g);
      let label = '';
      if (x.shelf === 'boost') { const n = inStock(me, x.id); label = n ? `You have ${n}` : ''; }
      else if (x.shelf === 'upgrade') label = cost === undefined ? 'Full' : me.levels[x.id] ? `Level ${me.levels[x.id]}` : '';
      else if (me[x.shelf] === x.id) label = 'Wearing';
      else if (owns(me, x.shelf, x.id)) label = 'Yours';
      x.card.classList.toggle('worn', label === 'Wearing');
      tag.replaceChildren(label || price(cost));
    }

    const cost = priceOf(me, g.shelf, g.id), go = $('dealgo'), pack = $('dealpack');
    const mine = !['boost', 'upgrade'].includes(g.shelf) && owns(me, g.shelf, g.id);
    $('dealname').textContent = g.name;
    $('dealtext').textContent = g.text;
    go.disabled = false;
    if (mine) { go.disabled = me[g.shelf] === g.id; go.textContent = go.disabled ? 'Wearing' : g.shelf === 'runner' ? `Play as ${g.name}` : 'Wear it'; }
    else if (cost === undefined) { go.disabled = true; go.textContent = 'Fully upgraded'; }
    else if (purse < cost) { go.disabled = true; go.textContent = `${num(cost - purse)} more sparks needed`; }
    else go.replaceChildren(g.shelf === 'upgrade' ? `Upgrade to level ${me.levels[g.id] + 1} for ` : 'Buy for ', price(cost));
    const some = g.shelf === 'boost' && inStock(me, g.id) > 0;
    pack.style.display = some ? '' : 'none';
    if (some) { pack.textContent = me.packed[g.id] ? 'Packed' : 'Not packed'; pack.setAttribute('aria-pressed', me.packed[g.id]); }
    this.preview();
  }

  act() {
    const g = this.on, { me } = this.roster;
    if (!['boost', 'upgrade'].includes(g.shelf) && owns(me, g.shelf, g.id)) { this.roster.wear(g.shelf, g.id); this.sound('good'); }
    else this.sound(this.roster.buy(g.shelf, g.id) ? 'best' : 'no');
    this.draw();
  }
}

const STATUS = {
  off: 'Accounts are kept on this device. To move one, use its save code.',
  none: 'This browser won’t let the game save. Copy your save code before you leave.',
  guest: 'You’re playing as a guest, so your players are only on this device. Sign in to keep them safe and play them anywhere.',
  saved: 'Everything is saved online.',
  busy: 'Checking for anything new.',
  waiting: 'New progress is on its way online.',
  offline: 'You’re offline. Keep playing: your progress is kept here and goes online by itself later.',
  refused: 'The online save isn’t working right now. Your progress is safe on this device.',
  expired: 'Please sign in again to carry on saving online. Your progress is safe on this device.',
};
const SIGNED_IN = { busy: 'Signed in, checking for changes', saved: 'Signed in and saved online', waiting: 'Signed in, saving', offline: 'Signed in, offline', refused: 'Signed in, not saving online', expired: 'Sign in again' };

export class Players {
  constructor({ roster, shop, sound, cloud }) {
    Object.assign(this, { roster, shop, sound, cloud, form: null });
    $('addplayer').addEventListener('click', () => this.open('add'));
    $('usecode').addEventListener('click', () => this.open('code'));
    $('signin').addEventListener('click', () => this.signIn($('signnote'), () => this.open(null)));
    $('signout').addEventListener('click', () => this.open('signout'));
    $('nameform').addEventListener('submit', (e) => { e.preventDefault(); this.submit(); });
    $('formcancel').addEventListener('click', () => this.open(null));
  }
  // The line under the heading, and the little cloud on the title screen.
  status() {
    const { cloud, roster } = this;
    let state = cloud.state;
    if (state === 'saved' && cloud.waiting) state = 'waiting';
    if ((state === 'off' || state === 'guest') && !roster.kept) state = 'none';
    $('saved').textContent = `${cloud.email && state !== 'expired' ? `Signed in as ${cloud.email}. ` : ''}${STATUS[state]}`;
    const inside = !!cloud.email, sign = $('cloudsign');
    $('account').style.display = state === 'off' || this.form ? 'none' : '';
    $('signin').style.display = !inside || state === 'expired' ? '' : 'none';
    $('signout').style.display = inside ? '' : 'none';
    sign.style.display = inside ? '' : 'none';
    sign.setAttribute('class', state === 'saved' || state === 'busy' ? 'full' : '');
    sign.setAttribute('aria-label', SIGNED_IN[state] ?? '');
  }

  show() { this.then = null; $('signnote').textContent = ''; this.cloud.ready(); this.open(null); }
  // form: null, 'add', 'rename', 'code', 'copy', 'remove' or 'signout'
  open(form) {
    if (!form && this.then) { const { then } = this; this.then = null; then(); } // back to where the form was asked for
    this.form = form;
    const { me } = this.roster, name = $('nameinput'), code = $('codeinput');
    $('nameform').style.display = form ? '' : 'none';
    $('formerror').textContent = '';
    name.parentElement.style.display = form === 'add' || form === 'rename' ? '' : 'none';
    code.parentElement.style.display = form === 'code' || form === 'copy' ? '' : 'none';
    $('formgo').disabled = false;
    code.readOnly = form === 'copy';
    $('formtitle').textContent = { add: 'New player', rename: `Rename ${me.name}`, code: 'Use a save code', copy: `${me.name}’s save code`, remove: `Delete ${me.name}?`, signout: 'Sign out?' }[form] ?? '';
    $('formtext').textContent = {
      signout: this.cloud.waiting ? 'Some progress hasn’t gone online yet. It stays on this device and is sent the next time you sign in here.' : 'Your players are saved online. They leave this device until you sign in again.',
      code: 'Paste a code from another device.',
      copy: 'Paste this into the game on another device. It is a copy from right now, so make a new one after you play more.',
      remove: `This deletes ${me.name}, ${num(sparks(me))} sparks and everything bought. It can’t be undone.`,
    }[form] ?? '';
    $('formgo').textContent = { add: 'Add player', rename: 'Save name', code: 'Use this code', copy: 'Copy code', remove: 'Delete for good', signout: 'Sign out' }[form] ?? '';
    $('formgo').classList.toggle('danger', form === 'remove');
    name.value = form === 'rename' ? me.name : '';
    code.value = form === 'copy' ? toCode(me) : '';
    this.draw();
    if (form === 'add' || form === 'rename') { name.focus(); name.select(); }
    if (form === 'code') code.focus();
  }

  draw() {
    this.status();
    const { roster } = this;
    $('roster').replaceChildren(...roster.players.map((p) => {
      const li = make('li', p === roster.me ? 'me' : ''), b = make('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', p === roster.me);
      const i = make('img'), who = make('span', 'who'), line = make('small'), tops = make('small', 'tops');
      i.src = this.shop.pictures[p.runner]; i.alt = '';
      line.append(price(sparks(p)));
      tops.append(...bests(p));
      who.append(make('b', '', p.name), line, tops);
      b.append(i, who, make('em', '', p === roster.me ? 'Playing' : 'Switch'));
      b.addEventListener('click', () => { if (p !== roster.me) { roster.choose(p.id); this.sound('good'); this.open(null); } });
      li.append(b);
      if (p === roster.me && unsorted(p)) {
        const ask = make('div', 'which'), way = (w, text) => { const x = make('button', 'big', text); x.type = 'button'; x.addEventListener('click', () => { roster.sortBest(w); this.sound('good'); this.draw(); }); return x; }, row = make('div', 'row');
        row.append(...WAYS.map((w) => way(w, WAY[w])));
        ask.append(make('p', '', `Your older best is ${num(unsorted(p))}, from before the game kept two. How did you play that run?`), row);
        li.append(ask);
      }
      if (p === roster.me) {
        const row = make('div', 'does');
        for (const [form, text] of [['rename', 'Rename'], ['copy', 'Save code'], ['remove', 'Delete']]) {
          const x = make('button', 'plain', text);
          x.type = 'button';
          x.addEventListener('click', () => this.open(form));
          row.append(x);
        }
        li.append(row);
      }
      return li;
    }));
    const full = roster.players.length >= MOST_PLAYERS;
    $('addplayer').disabled = full;
    $('addplayer').textContent = full ? `Room for ${MOST_PLAYERS} players` : 'Add a player';
    $('playerbuttons').style.display = this.form ? 'none' : '';
  }

  // Asks which Google account to use. Messages go in the given place.
  async signIn(note, done) {
    const buttons = document.querySelectorAll('.google'), turn = (this.asking = {});
    for (const b of buttons) b.disabled = true;
    note.textContent = 'Pick your Google account.';
    let trouble = '';
    try { await this.cloud.signIn(); } catch (e) {
      if (!TROUBLE[e?.code]) console.error(e);
      trouble = TROUBLE[e?.code] ?? (navigator.onLine ? 'That didn’t work. Try again in a moment.' : TROUBLE['auth/network-request-failed']);
    }
    for (const b of buttons) b.disabled = false;
    if (turn !== this.asking) return;
    this.sound(trouble ? 'no' : 'good');
    note.textContent = trouble;
    if (!trouble) done();
  }

  async submit() {
    if ($('formgo').disabled) return;
    const { roster, form } = this, error = (t) => { $('formerror').textContent = t; this.sound('no'); };
    if (form === 'add' && !roster.add($('nameinput').value)) return error('Type a name first.');
    if (form === 'rename' && !roster.rename($('nameinput').value)) return error('Type a name first.');
    if (form === 'code' && !roster.useCode($('codeinput').value)) return error(roster.players.length >= MOST_PLAYERS ? 'There is no room. Delete a player first.' : 'That code isn’t complete. Copy all of it and try again.');
    if (form === 'remove') roster.remove(roster.id);
    if (form === 'signout') { $('formgo').disabled = true; $('formerror').textContent = 'One moment…'; await this.cloud.signOut(); }
    if (form === 'copy') {
      const box = $('codeinput');
      box.focus();
      box.select();
      let ok = false;
      try { await navigator.clipboard.writeText(box.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* the code stays selected */ } }
      $('formerror').textContent = ok ? 'Copied.' : 'Select the code and copy it.';
      return;
    }
    this.sound('good');
    this.open(null);
  }
}

// Everyone's best runs: one list for playing by hand, which is the main one, and
// one for swipes and keys. The last lists are kept on the device, so they show at once
// and are still there with no internet.
const ago = (ms) => { const m = Math.round(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
export class Board {
  constructor({ cloud, players, shop, store, sound }) {
    Object.assign(this, { cloud, players, shop, store, sound, way: 'hand' });
    for (const b of $('ways').children) b.addEventListener('click', () => { sound('tick'); this.show(b.dataset.way); });
    $('boardgoogle').addEventListener('click', () => players.signIn($('boardnote'), () => this.show(this.way)));
    $('boardjoin').addEventListener('click', () => { if (this.nameless && !cloud.joined) return this.rename(this.nameless.id, this.way); cloud.join(!cloud.joined); sound('good'); this.draw(); });
  }
  get lists() { const l = this.store.get('boards', null); return l && l.uid === this.cloud.saved?.uid ? l : {}; }
  get list() { return this.lists[this.way] ?? null; }
  // Worth fetching again after a minute, or once this person's own row has changed.
  get old() { const { list } = this; return !list || Date.now() - list.at > 60000 || list.mine !== JSON.stringify(this.cloud.saved.board); }

  show(way = 'hand') {
    this.cloud.ready();
    this.way = way;
    this.trouble = '';
    $('boardnote').textContent = '';
    $('board').scrollTop = 0;
    this.draw();
    this.fetch();
  }
  async fetch() {
    const { cloud } = this, uid = cloud.saved?.uid;
    if (!uid || this.busy || cloud.problem === 'expired' || !this.old) return;
    if (cloud.busy || (cloud.unsentRows().length && !cloud.problem)) return; // status() comes again when that is done
    this.busy = true;
    const { way } = this, mine = JSON.stringify(cloud.saved.board);
    let trouble = '';
    try { const list = { mine, ...(await cloud.top(way)) }; this.store.set('boards', { ...this.lists, uid, [way]: list }); } catch (e) {
      trouble = e?.code === 'permission-denied' ? 'This leaderboard isn’t open yet.' : 'You’re offline.';
      if (e?.code === 'permission-denied') console.error(e);
    }
    this.busy = false;
    if (way !== this.way) return this.fetch(); // looking at the other list by now
    this.trouble = trouble;
    this.draw();
  }
  // A fresh list now and then for a run's rivals, without anyone having to ask.
  async peek(way) {
    const { cloud, lists } = this, uid = cloud.saved?.uid;
    if (!uid || this.busy || cloud.problem || !navigator.onLine || Date.now() - (lists[way]?.at ?? 0) < 6 * 3600e3) return;
    try { const list = { mine: '', ...(await cloud.top(way)) }; if (cloud.saved?.uid === uid) this.store.set('boards', { ...this.lists, uid, [way]: list }); } catch { /* next time */ }
  }
  // Called whenever anything about the account changes, so a new score shows up.
  status() { if (this.open) { this.draw(); this.fetch(); } }
  // A player who would be shown but still has the name the game gave them.
  get nameless() {
    const { cloud, way } = this, shown = WAYS.map((w) => cloud.champion(w)).filter((p, i) => p.tops[WAYS[i]]);
    return (shown.length ? shown : [cloud.champion(way)]).find((p) => /^Player( \d+)?$/.test(p.name));
  }
  get open() { return document.body.dataset.screen === 'board'; }

  draw() {
    const { cloud, list } = this, inside = !!cloud.saved && cloud.problem !== 'expired', row = cloud.row(this.way), rows = list?.rows ?? [];
    for (const b of $('ways').children) b.setAttribute('aria-pressed', b.dataset.way === this.way);
    $('ways').style.display = inside || cloud.saved ? '' : 'none';
    const line = (place, r, mine) => {
      const li = make('li', mine ? 'me' : ''), i = make('img');
      i.src = this.shop.pictures[r.runner]; i.alt = '';
      li.append(make('em', '', place > 1000 ? '1,000+' : num(place)), i, make('b', '', r.name), make('span', 'points', num(r.score)));
      return li;
    };
    $('board').replaceChildren(...rows.map((r, i) => line(i + 1, r, r.id === cloud.saved.uid)));
    const below = cloud.joined && list?.place > rows.length && row.score;
    $('boardme').replaceChildren(...(below ? [line(list.place, row, true)] : []));
    $('boardgoogle').style.display = inside ? 'none' : '';
    $('boardjoin').style.display = inside ? '' : 'none';
    $('boardjoin').className = cloud.joined ? 'plain' : 'big';
    $('boardjoin').textContent = cloud.joined ? 'Take me off the leaderboards' : this.nameless ? 'Pick a name to join' : `Join as ${row.name}`;
    $('boardask').textContent = !inside ? (cloud.saved ? 'Please sign in again to see the latest.' : 'Sign in with Google to see the best runs and add yours.')
      : cloud.saved.board?.refused?.[this.way] ? 'Your score can’t be shown on the leaderboard right now. It’s still saved.'
      : cloud.joined ? (row.score ? '' : this.way === 'hand' ? 'You’re in. Finish a run with your hand and it shows up here.' : 'You’re in. Finish a run with swipes or keys and it shows up here.')
        : `Everyone who plays will see ${this.nameless ? 'your player’s name' : `the name ${row.name}`}, the runner and the best scores. Your email is never shown.`;
    $('boardnews').textContent = !inside ? '' : this.trouble && list ? `${this.trouble} This list is from ${ago(Date.now() - list.at)}.`
      : this.trouble ? `${this.trouble}${/offline/.test(this.trouble) ? ' The list appears when you’re back.' : ''}` : list ? (rows.length ? '' : 'Nobody is here yet. Be the first.') : 'Fetching the best runs.';
  }
}
