// Rae's phone, "Coral OS": map with waypoints, jobs, contacts, radio, settings, save and help.
// The game pauses while it is open.
import { STORY } from '../game/missions.js';
import { STATIONS } from '../audio/audio.js';
import { formatMoney, formatClock } from '../util.js';

const APPS = [
  ['map', 'Map', '#2a9d8f', '⌖'],
  ['jobs', 'Jobs', '#e76f51', '✦'],
  ['contacts', 'Contacts', '#457b9d', '☏'],
  ['radio', 'Radio', '#9b5de5', '♫'],
  ['settings', 'Settings', '#6c757d', '⚙'],
  ['save', 'Save', '#f4a261', '⬇'],
  ['help', 'Controls', '#3a86ff', '?'],
];

export class Phone {
  constructor(root, game) {
    this.g = game;
    this.open = false;
    const el = document.createElement('div');
    el.id = 'phone';
    el.innerHTML = `<div class="ph-frame"><div class="ph-bar"><span id="phClock"></span><span>Coral OS</span><span id="phCash"></span></div><div class="ph-screen" id="phScreen"></div><div class="ph-home" id="phHome"></div></div>`;
    root.appendChild(el);
    this.el = el;
    this.screen = el.querySelector('#phScreen');
    el.querySelector('#phHome').addEventListener('click', () => (this.app ? this.home() : this.toggle()));
    el.addEventListener('click', (e) => { if (e.target === el) this.toggle(); });
    this.waypoint = null;
  }

  toggle() {
    this.open = !this.open;
    this.el.classList.toggle('on', this.open);
    this.g.paused = this.open;
    this.g.audio.click();
    if (this.open) { this.home(); this.g.input.enabled = false; if (document.pointerLockElement) document.exitPointerLock(); }
    else { this.g.input.enabled = true; }
  }

  bar() {
    this.el.querySelector('#phClock').textContent = formatClock(this.g.env.hours);
    this.el.querySelector('#phCash').textContent = formatMoney(this.g.money);
  }

  home() {
    this.app = null;
    this.bar();
    this.screen.innerHTML = `<div class="ph-grid">${APPS.map(([id, n, c, i]) => `<button class="ph-app" data-a="${id}"><span style="background:${c}">${i}</span>${n}</button>`).join('')}</div>`;
    for (const b of this.screen.querySelectorAll('.ph-app')) b.addEventListener('click', () => this.openApp(b.dataset.a));
  }

  page(title, html) {
    this.screen.innerHTML = `<div class="ph-page"><div class="ph-title"><button class="ph-back">‹</button>${title}</div><div class="ph-body">${html}</div></div>`;
    this.screen.querySelector('.ph-back').addEventListener('click', () => this.home());
    return this.screen.querySelector('.ph-body');
  }

  openApp(id) {
    this.app = id;
    this.g.audio.click();
    this['app_' + id]();
  }

  app_map() {
    const body = this.page('Map', '<canvas class="ph-map" width="900" height="640"></canvas><p class="ph-note">Tap the map to set a GPS waypoint. Tap it again to clear.</p>');
    const cv = body.querySelector('canvas');
    const draw = () => {
      const marks = this.g.mapMarkers();
      this.proj = this.g.hud.drawFullMap(cv, marks, this.waypoint);
    };
    draw();
    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      const p = this.proj.toWorld((e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height);
      if (this.waypoint && Math.hypot(p.x - this.waypoint.x, p.z - this.waypoint.z) < 40) this.waypoint = null;
      else this.waypoint = p;
      this.g.audio.click();
      draw();
    });
  }

  app_jobs() {
    const m = this.g.missions;
    const rows = STORY.map((s, i) => {
      const st = i < m.done ? 'done' : i === m.done ? (m.active && m.active.story ? 'active' : 'next') : 'locked';
      const md = m.medals[s.id];
      const medal = md != null ? ['Bronze', 'Silver', 'Gold'][md] : 'Done';
      return `<div class="ph-row ${st}"><b>${s.title}</b><span>${s.giver}</span><em class="${md != null ? 'md md' + md : ''}">${st === 'done' ? medal : st === 'active' ? 'In progress' : st === 'next' ? 'Available' : 'Locked'}</em>${st === 'next' ? `<button data-gps="${i}">GPS</button>` : ''}${st === 'done' && !m.active ? `<button data-replay="${i}">Replay</button>` : ''}</div>`;
    }).join('');
    const body = this.page('Jobs', `<h4>Story</h4>${rows}<h4>Side work</h4>
      <div class="ph-row"><b>Courier run</b><span>Pick up and deliver against the clock</span><button id="phCourier">Start</button></div>
      <div class="ph-row"><b>Coquina Run</b><span>Street race on Ocean Blvd, $2,500 to win</span><button id="phRace">GPS</button></div>
      <div class="ph-row"><b>Sunny Mart</b><span>Corner store on Tamarind St</span><button data-door="store">GPS</button></div>
      <div class="ph-row"><b>Halden &amp; Pierce</b><span>Jewellers in Midtown</span><button data-door="jewel">GPS</button></div>
      <div class="ph-row"><b>Volta</b><span>Nightclub on Lantern Row, 8 PM to 4 AM</span><button data-door="club">GPS</button></div>
      <div class="ph-row"><b>Altura rooftop</b><span>Bar on the hotel roof</span><button data-door="rooftop">GPS</button></div>
      ${m.active ? '<button class="ph-wide danger" id="phQuit">Abandon current job</button>' : ''}`);
    body.querySelectorAll('[data-replay]').forEach((b) => b.addEventListener('click', () => { this.toggle(); m.replay(+b.dataset.replay); }));
    body.querySelectorAll('[data-gps]').forEach((b) => b.addEventListener('click', () => { const s = STORY[+b.dataset.gps]; this.setWaypoint(s.at); }));
    body.querySelectorAll('[data-door]').forEach((b) => b.addEventListener('click', () => { const d = this.g.interiors.doors.find((q) => q.id === b.dataset.door); this.setWaypoint(d); }));
    body.querySelector('#phCourier').addEventListener('click', () => { this.toggle(); m.beginCourier(); });
    body.querySelector('#phRace').addEventListener('click', () => this.setWaypoint(this.g.activities.raceMarker));
    const q = body.querySelector('#phQuit');
    if (q) q.addEventListener('click', () => { m.fail('You walked away'); this.app_jobs(); });
  }
  setWaypoint(p) { this.waypoint = { x: p.x, z: p.z }; this.g.hud.toast('GPS set'); this.toggle(); }

  app_contacts() {
    const m = this.g.missions;
    const next = STORY[m.done];
    const lines = {
      Teo: next && next.giver === 'Teo' ? `Come find me, I've got "${next.title}" for you.` : 'Gigi has work for you. Stay out of trouble. Or at least out of sight.',
      Gigi: next && next.giver === 'Gigi' ? `"${next.title}". Meet me where the map says.` : "Busy. Call Teo.",
      'Tide\'s Garage': 'We fix anything with wheels. Bring the car round any time.',
      'Bay PD': 'This line is for emergencies.',
    };
    const body = this.page('Contacts', Object.keys(lines).map((n) => `<div class="ph-row"><b>${n}</b><button data-c="${n}">Call</button></div>`).join(''));
    body.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { this.toggle(); this.g.hud.subtitle(b.dataset.c, lines[b.dataset.c]); }));
  }

  app_radio() {
    const a = this.g.audio;
    const body = this.page('Radio', [...STATIONS.map((s, i) => `<button class="ph-wide ${a.station === i ? 'sel' : ''}" data-s="${i}">${s.name}</button>`), `<button class="ph-wide ${a.station < 0 ? 'sel' : ''}" data-s="-1">Radio off</button>`].join('') + '<p class="ph-note">Plays while you are in a vehicle. N or the RADIO button changes station.</p>');
    body.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { a.station = +b.dataset.s; this.app_radio(); }));
  }

  app_settings() {
    const g = this.g, s = g.settings;
    const body = this.page('Settings', `
      <label>Graphics <select id="sQ">${['low', 'medium', 'high', 'ultra'].map((q) => `<option ${s.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <label>Sound <input type="range" id="sV" min="0" max="1" step="0.05" value="${s.volume}"></label>
      <label>Music <input type="range" id="sM" min="0" max="1" step="0.05" value="${s.music}"></label>
      <label>Look speed <input type="range" id="sS" min="0.3" max="2.5" step="0.1" value="${s.sens}"></label>
      <label>Touch buttons <input type="range" id="sT" min="0.75" max="1.4" step="0.05" value="${s.touchScale}"></label>
      <label><input type="checkbox" id="sI" ${s.invertY ? 'checked' : ''}> Invert look up and down</label>
      <label><input type="checkbox" id="sF" ${s.fps ? 'checked' : ''}> Show frame rate</label>
      <p class="ph-note">Changing graphics reloads the page. Your game is saved first.</p>`);
    const q = (id) => body.querySelector(id);
    q('#sQ').addEventListener('change', (e) => { s.quality = e.target.value; g.saveSettings(); g.save(); location.reload(); });
    q('#sV').addEventListener('input', (e) => { s.volume = +e.target.value; g.applySettings(); });
    q('#sM').addEventListener('input', (e) => { s.music = +e.target.value; g.applySettings(); });
    q('#sS').addEventListener('input', (e) => { s.sens = +e.target.value; g.applySettings(); });
    q('#sT').addEventListener('input', (e) => { s.touchScale = +e.target.value; g.applySettings(); });
    q('#sI').addEventListener('change', (e) => { s.invertY = e.target.checked; g.applySettings(); });
    q('#sF').addEventListener('change', (e) => { s.fps = e.target.checked; g.applySettings(); });
  }

  app_save() {
    const g = this.g;
    const info = g.saveInfo();
    const body = this.page('Save', `<p>${info ? `Last save: ${info}` : 'No save yet.'}</p>
      <button class="ph-wide" id="pS">Save now</button>
      <button class="ph-wide" id="pL" ${info ? '' : 'disabled'}>Load last save</button>
      <button class="ph-wide danger" id="pN">Start a new game</button>
      <p class="ph-note">The game also saves after every job. Saves stay in this browser.</p>`);
    body.querySelector('#pS').addEventListener('click', () => { g.save(); g.hud.toast('Game saved'); this.app_save(); });
    body.querySelector('#pL').addEventListener('click', () => { location.reload(); });
    body.querySelector('#pN').addEventListener('click', () => { if (confirm('Start over? Your saved game will be erased.')) { g.wipeSave(); location.reload(); } });
  }

  app_help() {
    this.page('Controls', `
      <h4>Keyboard and mouse</h4>
      <p><b>WASD</b> move or drive · <b>Mouse</b> look · <b>Shift</b> sprint · <b>Space</b> jump, handbrake in a car<br>
      <b>E / F</b> enter or leave a car, use doors · <b>Left click</b> punch or shoot · <b>Right click / R</b> aim<br>
      <b>X</b> fists or pistol · <b>H</b> horn · <b>C</b> camera · <b>Q</b> look back · <b>N</b> radio station<br>
      <b>Tab / P</b> phone · <b>M</b> map · <b>G</b> dance (in the club or at a party)</p>
      <h4>Touch</h4>
      <p>Left thumb: drag anywhere on the left half to move or steer. Right side: drag to look, buttons for actions. The phone button is top left.</p>
      <h4>Gamepad</h4>
      <p>Sticks move and look, RT gas, LT brake, A jump or handbrake, Y enter, X hit, LB aim, Back phone.</p>
      <h4>Getting started</h4>
      <p>Yellow markers start story jobs. Blue squares are places you can walk into. Heat chevrons show how hard Bay PD is looking for you: stay out of sight until they fade.</p>`);
  }
}
