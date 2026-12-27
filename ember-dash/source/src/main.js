import { Sim } from './sim.js';
import { GestureReader, measure } from './gesture.js';
import { Tracker } from './tracker.js';
import { NativeTracker, inApp } from './native-tracker.js';
import { Audio } from './audio.js';
import { UI, $, icon, bests, touch, WAY } from './ui.js';
import { Stage } from './view/stage.js';
import { Shop, Players, Board } from './screens.js';
import { Roster, sparks } from './save.js';
import { gearFor } from './shop.js';
import { Goals } from './goals.js';
import { Cloud } from './cloud.js';
import config from './firebase-config.js';
import { phone } from './google.js';
import { offline, update } from './offline.js';

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`ember-${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`ember-${k}`, JSON.stringify(v)); } catch { /* private mode */ } },
};
const debug = location.hash.includes('debug');

const ui = new UI();
const audio = new Audio();
const tracker = inApp ? new NativeTracker() : new Tracker();
const reader = new GestureReader({ sensitivity: store.get('sens', 1) });

let stage;
try { stage = new Stage($('stage'), { look: store.get('look', 'auto'), tier: store.get('tier', null), onTier: (t) => store.set('tier', t) }); } catch (e) { console.error(e); ui.screen('broken'); throw e; }

const roster = new Roster(store);
const sound = (name) => { audio.start(); audio.fx(name); };
const shop = new Shop({ roster, stage, sound });
const cloud = new Cloud({ roster, store, config, phone, tell: () => { players.status(); board.status(); } });
const players = new Players({ roster, shop, sound, cloud });
const board = new Board({ cloud, players, shop, store, sound });
const settings = { show() { $('senswrap').style.display = touch || tracker.stream || mode === 'hand' || roster.me.practised.hand ? '' : 'none'; $('drill').checked = drill; } };
const rooms = { shop, players, board, settings }; // the screens with a back button
const shopfront = new Sim({ warmup: true }); // a fresh runner to dress up

let screen = 'menu';
let cameFrom = 'menu';        // where the shop's back button goes
let banked = 0;               // sparks from this run that are already in the purse
let mode = 'keys';            // 'hand' or 'keys'
let sim = new Sim({ warmup: true });
let land = '';
let seenAt = 0;               // when the hand was last in view
let last = null;              // latest reading: { landmarks, hand }
let steady = null;            // calibration
let hold = 0;                 // fist held on the game-over screen
let armed = false;            // the hand has opened since that screen came up
let resumeAt = 0;             // countdown after a pause
let lostPause = false;
let step = 0, stepAt = 0;     // practice
let drill = false;            // practise before the next run, even if it's been done
let targets = [];             // scores to beat in this run, lowest first
let passedAt = 0;
const goals = new Goals(() => roster.me);

const now = () => performance.now() / 1000;
function go(name) {
  screen = name;
  ui.screen(name);
  audio.duck(name === 'paused' || name === 'over');
  if (name === 'menu') { audio.mood(0); audio.land(0); update(); }
  if (['menu', 'paused', 'over'].includes(name)) showGoals();
  if (['menu', 'welcome'].includes(name)) letSleep(); else if (['calibrate', 'warmup', 'run'].includes(name)) stayAwake();
}
const running = () => (sim.warmup ? null : sim);
function showGoals() { ui.goals(goals.list(running())); }

// Nobody touches the screen in a hand run, so ask for it not to switch off. The app
// does this for itself.
let awake = null;
async function stayAwake() {
  if (awake || inApp || !navigator.wakeLock) return;
  awake = 'asking';
  try { const lock = await navigator.wakeLock.request('screen'); if (!awake) return lock.release(); awake = lock; lock.addEventListener('release', () => { if (awake === lock) awake = null; }); } catch { awake = null; }
}
function letSleep() { awake?.release?.(); awake = null; }
const buzz = (pattern) => { if (store.get('buzz', true)) navigator.vibrate?.(pattern); };

// ---- accounts and the shop --------------------------------------------------
function meLine() {
  const { me } = roster;
  ui.set('myname', me.name);
  ui.set('mysparks', sparks(me).toLocaleString('en'));
  document.body.classList.toggle('played', !!me.best || Object.values(me.practised).some(Boolean));
  document.body.classList.toggle('handy', me.practised.hand);
  $('bestline').replaceChildren(...(me.best ? bests(me) : []));
}
roster.onchange = (from) => {
  meLine();
  if (screen === 'menu') showGoals();
  if (from !== 'cloud') return cloud.changed();
  if (screen === 'shop') shop.draw(); else shop.dress();
  if (screen === 'players' && !players.form) players.draw();
  board.status();
};
function bank() { // safe to call at any time: only new sparks are added
  const n = sim.sparks - banked;
  banked = sim.sparks;
  if (goals.keep(running()) && !n) roster.save();
  roster.earn(n);
}
function visit(name) {
  audio.start();
  if (!rooms[screen]) cameFrom = screen;
  go(name);
  rooms[name].show();
}
// The very first screen, shown until someone picks how to play.
function welcome() { cloud.ready(); go('welcome'); }
function welcomed() { store.set('welcomed', true); if (screen === 'welcome') go('menu'); }
// Names the player whose score goes on the leaderboard, then comes back to it.
board.rename = (id, way) => {
  roster.choose(id);
  visit('players');
  players.open('rename');
  players.then = () => { visit('board'); board.show(way); };
};
function leave() { shop.dress(); go(cameFrom === 'paused' && sim.over ? 'menu' : cameFrom); }
// The rules for the next run. Boosts are only used up once it really starts.
function outfit() {
  sim.gear.bell = roster.use('bell');
  sim.gear.jar = roster.use('jar');
  sim.gear.start = roster.use('start');
}
// Everyone ahead of you on the leaderboard you last saw, and your own best run.
function scout() {
  const mine = roster.me.tops[mode], others = (board.lists[mode]?.rows ?? []).filter((r) => r.id !== cloud.saved?.uid && r.score !== mine);
  targets = [...others.map((r) => ({ name: r.name, score: r.score })), ...(mine ? [{ score: mine }] : [])].sort((a, b) => a.score - b.score);
  passedAt = -9;
}
function chase() {
  const num = (n) => n.toLocaleString('en');
  let beaten = null;
  while (targets.length && sim.score > targets[0].score) beaten = targets.shift();
  if (beaten) { passedAt = sim.time; ui.rival(beaten.name ? `You passed ${beaten.name}!` : 'Your best run yet!', true); audio.fx(beaten.name ? 'pass' : 'goal'); }
  if (sim.time - passedAt < 2.2) return;
  const [next] = targets;
  ui.rival(!next ? '' : next.name ? `Next: ${next.name}, ${num(next.score)}` : `Your best: ${num(next.score)}`);
}
const newSim = (warmup) => { banked = 0; return new Sim({ warmup, gear: { ...gearFor(roster.me), wind: roster.has('wind') } }); };

// ---- starting and stopping ------------------------------------------------
function menu() {
  bank();
  if (roster.stale) return location.reload(); // signed in or out in another tab
  tracker.stop();
  document.body.classList.remove('hand');
  mode = 'keys';
  stage.reset();
  sim = newSim(true);
  goals.begin();
  ui.hud(sim);
  meLine();
  go('menu');
}
function begin(practice) {
  bank();
  stage.reset();
  sim = newSim(practice);
  goals.begin();
  scout();
  ui.rival('');
  board.peek(mode);
  if (!practice) { outfit(); sim.outfit(); }
  ui.hud(sim);
  land = '';
  resumeAt = 0;
  $('count').textContent = '';
  $('flaretext').textContent = mode === 'hand' ? 'Fist' : touch ? 'Comet' : 'Space';
  audio.mood(1);
  audio.land(0);
  if (practice) { step = -1; go('warmup'); nextStep(); } else go('run');
}

const problems = {
  NotAllowedError: 'The camera is blocked for this page. If you just allowed it, press the button again. You can still play without it.',
  NotFoundError: 'No camera was found. Plug one in, or play without it.',
  NotReadableError: 'Another app is using the camera. Close it, then try again.',
  Unsupported: 'This page can’t reach a camera. Open the game over https or on localhost, or play without it.',
};
let attempt = 0;
async function playHand() {
  audio.start();
  const mine = ++attempt;
  $('loadbar').style.width = '0';
  $('loadtext').textContent = 'Choose Allow when your browser asks.';
  go('loading');
  try {
    await tracker.start((p) => {
      $('loadbar').style.width = `${p * 100}%`;
      $('loadtext').textContent = p < 1 ? `Fetching the hand tracker, ${Math.round(p * 100)}%` : 'Almost ready';
    });
    if (mine !== attempt) return screen === 'menu' && tracker.stop();
    mode = 'hand';
    document.body.classList.add('hand');
    reader.reset();
    steady = null;
    go('calibrate');
  } catch (e) {
    if (mine !== attempt) return;
    console.error(e);
    menu();
    $('menunote').textContent = problems[e.name] ?? 'The hand tracker didn’t start on this device. You can still play without it.';
    $('menunote').classList.add('bad');
  }
}
function playKeys() {
  audio.start();
  attempt++;
  mode = 'keys';
  begin(drill || !roster.me.practised.keys);
}

function pause(title, text) {
  if (screen !== 'run') return;
  $('pausetitle').textContent = title ?? 'Paused';
  $('pausetext').textContent = text ?? (mode === 'hand' ? '' : touch ? 'Swipe to steer, jump and roll.' : 'Arrow keys steer, jump and roll. Space is the comet.');
  go('paused');
}
function resume() {
  if (screen !== 'paused') return;
  lostPause = false;
  go('run');
  resumeAt = now() + 1.8;
}
function finish() {
  const best = roster.me.tops[mode], got = sim.sparks, record = roster.score(sim.score, mode);
  bank();
  $('overtitle').textContent = record ? 'New best run' : 'Snuffed out';
  $('final').textContent = sim.score.toLocaleString('en');
  $('overtext').textContent = `${Math.floor(sim.s).toLocaleString('en')} metres${record || !best ? '' : `. Your best ${WAY[mode].toLowerCase()} is ${best.toLocaleString('en')}`}. You picked up ${got.toLocaleString('en')} sparks and have ${sparks(roster.me).toLocaleString('en')} to spend.`;
  $('againtext').textContent = mode === 'hand' ? 'Hold a fist to run again' : 'Run again';
  hold = 0;
  armed = false;
  audio.mood(0);
  audio.fx(record ? 'best' : 'over');
  setTimeout(() => { if (sim.over && screen === 'run') go('over'); }, 1100);
}

// ---- practice -------------------------------------------------------------
const STEPS = {
  hand: [['right', 'Slide your hand right'], ['left', 'Now all the way left'], ['up', 'Lift it quickly to jump'], ['down', 'Drop it quickly to roll'], ['fist', 'Close your fist to become a comet']],
  keys: [['right', 'Press the right arrow'], ['left', 'Press the left arrow'], ['up', 'Up arrow jumps'], ['down', 'Down arrow rolls'], ['fist', 'Space turns you into a comet']],
  touch: [['right', 'Swipe right'], ['left', 'Swipe left'], ['up', 'Swipe up to jump'], ['down', 'Swipe down to roll'], ['fist', 'Tap the comet button']],
};
const steps = () => STEPS[mode === 'hand' ? 'hand' : touch ? 'touch' : 'keys'];
function nextStep() {
  step++;
  stepAt = now();
  const list = steps();
  $('coachdots').innerHTML = list.map((_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('');
  if (step >= list.length) return endPractice();
  $('coachart').innerHTML = icon(list[step][0]);
  $('coachtext').textContent = list[step][1];
}
function endPractice() {
  drill = false;
  roster.me.practised[mode] = true;
  roster.save();
  outfit();
  sim.endWarmup();
  go('run');
  ui.toast('Run!');
  audio.fx('charged');
}
function practised(move) {
  if (screen !== 'warmup' || step >= steps().length || now() - stepAt < 0.35) return;
  if (move === steps()[step][0]) { audio.fx('good'); nextStep(); }
}

// ---- moves ----------------------------------------------------------------
const playing = () => (screen === 'run' || screen === 'warmup') && !resumeAt && !sim.over;
// Swipes, keys and the comet button. They do nothing in a hand run, so that every
// score on that leaderboard was really made by hand.
const press = (move) => { if (mode !== 'hand') act(move); };
function act(move) {
  if (!playing()) return;
  if (move === 'left') sim.left();
  else if (move === 'right') sim.right();
  else if (move === 'up') sim.jump();
  else if (move === 'down') sim.roll();
  else if (move === 'fist') sim.flare();
  practised(move);
}

$('cam').prepend(tracker.view);
tracker.onlost = () => { menu(); $('menunote').textContent = 'The camera stopped. Try your hand again, or play without it.'; $('menunote').classList.add('bad'); };
tracker.onhand = (landmarks, aspect, t) => {
  reader.lead = Math.min(0.13, Math.max(0.045, tracker.lag + (tracker.native ? 0 : 0.035))); // plus the camera's own delay
  const hand = reader.update(landmarks, aspect, t);
  last = { landmarks, hand };
  const box = $('cam');
  const lastT = seenAt;
  if (hand) seenAt = t;
  box.classList.toggle('lost', !hand);

  let progress = 0;
  if (screen === 'calibrate') progress = calibrate(landmarks, aspect, t);
  else if (hand) {
    if (playing()) {
      if (hand.lane !== sim.hero.lane) {
        sim.setLane(hand.lane);
        practised(hand.lane === 2 ? 'right' : hand.lane === 0 ? 'left' : '');
      }
      for (const m of hand.moves) if (m !== 'lane') act(m);
      if (hand.moves.length) { box.classList.add('hit'); setTimeout(() => box.classList.remove('hit'), 160); }
    }
    if (screen === 'over') {
      if (!hand.fist) armed = true;
      hold = armed && hand.fist ? hold + Math.min(0.1, t - lastT) : 0;
      if (hold >= 0.6) { hold = 0; begin(false); }
    }
    if (screen === 'paused' && lostPause) resume();
  }
  const word = !hand ? 'Show me your hand' : hand.fist ? 'Fist' : hand.vert === 'up' ? 'Jump' : hand.vert === 'down' ? 'Roll' : ['Left', 'Middle', 'Right'][hand.lane];
  ui.set('camtext', screen === 'calibrate' ? (hand ? 'Hold it there' : 'Show me your hand') : word);
  ui.camera(aspect, landmarks, hand, { progress, calibrating: screen === 'calibrate', lead: Math.min(0.1, tracker.lag), draw: tracker.native ? (o) => tracker.draw(o) : undefined });
};

function calibrate(landmarks, aspect, t) {
  const m = landmarks && measure(landmarks, aspect);
  // reaching both sides needs some room, so the middle must be near the middle
  const ok = m && m.curled <= 1 && m.x > aspect * 0.32 && m.x < aspect * 0.68 && m.y > 0.2 && m.y < 0.85;
  if (!ok) {
    steady = null;
    ui.set('caltitle', !m ? 'Hold up one open hand' : m.curled > 1 ? 'Open your hand wide' : 'Move your hand nearer the middle');
    return 0;
  }
  if (!steady || Math.hypot(m.x - steady.x, m.y - steady.y) > 0.09) steady = { x: m.x, y: m.y, t };
  steady.x += (m.x - steady.x) * 0.1;
  steady.y += (m.y - steady.y) * 0.1;
  ui.set('caltitle', 'Lovely, keep still');
  const u = (t - steady.t) / 1.1;
  if (u >= 1) {
    reader.reset();
    reader.calibrate(steady.x);
    seenAt = t;
    audio.fx('good');
    begin(drill || !roster.me.practised.hand);
  }
  return Math.min(1, u);
}

// The Android back button. Returns false on the title screen, which closes the app.
window.emberBack = () => {
  if (['menu', 'welcome', 'broken'].includes(screen)) return false;
  if (rooms[screen]) leave();
  else if (screen === 'run' && !sim.over) pause(); else { attempt++; menu(); }
  return true;
};

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'fist' };
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (rooms[screen]) { if (e.code === 'Escape') leave(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') return screen === 'paused' ? resume() : pause();
  if (e.code === 'KeyM') return $('mute').click();
  if (playing() && KEYS[e.code]) { e.preventDefault(); press(KEYS[e.code]); }
});
let swipe = null;
$('stage').addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  swipe = null;
  press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { swipe = null; });

const click = (id, f) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); f(); });
click('playhand', playHand);
click('playkeys', playKeys);
click('loadcancel', () => { attempt++; menu(); });
click('calcancel', menu);
click('skip', endPractice);
click('pause', () => pause());
click('resume', resume);
click('quit', menu);
click('home', menu);
click('opensettings', () => visit('settings'));
click('pausesettings', () => visit('settings'));
click('settingsback', leave);
click('openshop', () => visit('shop'));
click('overshop', () => visit('shop'));
click('welcomegoogle', () => { audio.start(); players.signIn($('welcomenote'), welcomed); });
click('guest', () => { audio.start(); welcomed(); });
click('openplayers', () => visit('players'));
click('shopback', leave);
click('playersback', leave);
click('openboard', () => visit('board'));
click('boardback', leave);
click('again', () => begin(false));
click('flare', () => press('fist'));
const setMute = (on) => { audio.mute(on); store.set('muted', on); $('mute').lastElementChild.textContent = on ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', !on); };
click('mute', () => setMute(!audio.muted));
$('sens').value = store.get('sens', 1);
$('sens').addEventListener('input', (e) => { reader.sensitivity = Number(e.target.value); store.set('sens', reader.sensitivity); });
$('look').value = stage.look;
$('look').addEventListener('change', (e) => { store.set('look', e.target.value); stage.setLook(e.target.value); });
for (const what of ['music', 'effects']) {
  const v = store.get(what, 0.8);
  audio.volume(what, v);
  $(what).value = v;
  $(what).addEventListener('input', (e) => { audio.start(); if (audio.muted) setMute(false); audio.volume(what, Number(e.target.value)); store.set(what, audio.loud[what]); });
  $(what).addEventListener('change', () => { if (what === 'effects') audio.fx('good'); });
}
$('buzzwrap').style.display = touch && navigator.vibrate ? '' : 'none';
$('buzz').checked = store.get('buzz', true);
$('buzz').addEventListener('change', (e) => { store.set('buzz', e.target.checked); buzz(40); });
$('drill').addEventListener('change', (e) => { drill = e.target.checked; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); bank(); } else { cloud.wake(); if (['calibrate', 'warmup', 'run', 'paused'].includes(screen)) stayAwake(); } });
addEventListener('online', () => cloud.wake());
addEventListener('storage', (e) => { if (e.key === 'ember-players' && !roster.reread() && (rooms[screen] || ['menu', 'welcome'].includes(screen))) location.reload(); });

// ---- loop -----------------------------------------------------------------
const TOASTS = { charged: () => (mode === 'hand' ? 'Comet ready: make a fist' : 'Comet ready'), multiplier: (e) => `×${e.value} points`, bellbreak: () => 'The bell took it', wind: () => 'Second wind' };
const POWER_NAMES = { lodestone: 'Lodestone', twin: 'Twin flame', bell: 'Glass bell', kindling: 'Kindling', kite: 'Kite' };
const BUZZ = { hurt: 70, bellbreak: 45, smash: 22, over: [90, 60, 140], bump: 18 };

function advance(dt) {
  sim.update(dt);
  for (const e of sim.drain()) {
    stage.event(e, sim);
    if (e.type === 'over') finish();
    else if (e.type === 'wind') { roster.use('wind'); audio.fx('best'); }
    else audio.fx({ notready: 'no', multiplier: 'good', heal: 'power', bellbreak: 'hurt', wind: 'best' }[e.type] ?? (e.kind === 'kite' ? 'kite' : e.type));
    if (BUZZ[e.type]) buzz(BUZZ[e.type]);
    if (!sim.warmup) goals.count(e.type === 'spark' ? 'sparks' : e.type);
    if (TOASTS[e.type]) ui.toast(TOASTS[e.type](e));
    if (e.type === 'power') { ui.toast(POWER_NAMES[e.kind]); if (e.kind === 'kite') goals.count('kite'); }
    if (e.type === 'close') ui.toast('Close one!');
  }
  if (!sim.warmup) {
    const name = stage.landName(sim.s);
    if (name !== land) { if (land || sim.s > 25) { land = name; ui.toast(name); audio.land(stage.world.landAt(sim.s)); } }
    for (const g of goals.check(sim)) { roster.earn(g.reward); ui.met(g); audio.fx('goal'); }
    chase();
  }
  audio.mood(sim.over ? 0 : sim.comet > 0 ? 3 : sim.s > 900 ? 2 : 1);
}

let before = performance.now();
let lastCount = 0;
function frame(time) {
  requestAnimationFrame(frame);
  const ms = time - before;
  before = time;
  if (debug && window.ember.hold) return;
  const dt = Math.min(0.05, Math.max(0, ms / 1000));
  const t = now();
  if (screen !== 'loading' && !document.hidden) stage.watch(ms);

  let moving = false;
  if (screen === 'run' || screen === 'warmup') {
    if (resumeAt) {
      const n = Math.ceil((resumeAt - t) / 0.6);
      if (n !== lastCount) { lastCount = n; $('count').textContent = n > 0 ? n : ''; audio.fx('tick', n <= 0); }
      if (n <= 0) resumeAt = 0;
    } else {
      moving = !sim.over;
      for (let left = dt; left > 0; left -= 1 / 60) advance(Math.min(left, 1 / 60));
      if (mode === 'hand' && screen === 'run' && !sim.over && t - seenAt > 0.9) {
        lostPause = true;
        pause('Where did your hand go?', 'Hold it up to the camera and the run carries on.');
      }
    }
    ui.hud(sim);
  }
  if (screen === 'over') $('fistfill').style.transform = `scaleX(${Math.min(1, hold / 0.6)})`;
  const inShop = screen === 'shop', side = inShop && shop.side, held = screen === 'paused' || (screen === 'settings' && cameFrom === 'paused');
  if (side) { shopfront.update(dt); shopfront.drain(); if (shopfront.s > 600) shopfront.s = 0; }
  stage.render(rooms[screen] && !held ? shopfront : sim, held ? 0 : dt, { menu: !held && ['menu', 'welcome', 'loading', 'calibrate', 'shop', 'players', 'board', 'settings'].includes(screen), moving: moving || side, shop: inShop, side });
}

if (touch) $('playkeys').textContent = $('playkeys').dataset.touch;
setMute(store.get('muted', false));
if (debug) {
  window.ember = {
    get sim() { return sim; }, set sim(v) { sim = v; }, get screen() { return screen; }, get last() { return last; },
    stage, reader, tracker, ui, roster, cloud, board, goals, audio, scout, shopfront, shop, players, go, begin, advance, hold: false,
    draw: (dt = 1 / 60, o = { menu: false, moving: true }) => { ui.hud(sim); stage.render(sim, dt, o); },
  };
}
shop.dress();
menu();
if (config && !cloud.email && !store.get('welcomed', false)) welcome();
requestAnimationFrame(frame);
$('openboard').style.display = config ? '' : 'none';
players.status();
cloud.start(); // whoever was signed in already is; this only looks for changes
offline(() => screen === 'menu');
