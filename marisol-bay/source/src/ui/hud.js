// The on-screen layer: minimap with GPS line, cash, heat, clock, objective, subtitles,
// prompts, speedo, banners and the wasted/busted screens. Original layout and styling.
import { WORLD, SHORE_X, ISLAND, CAUSEWAY, ROAD_HW, XS, ZS, streetAt, districtAt, DISTRICT_NAMES } from '../world/map.js';
import { formatMoney, formatClock, clamp } from '../util.js';

const PX = 1; // map pixels per metre

export class HUD {
  constructor(root, game) {
    this.g = game;
    const el = document.createElement('div');
    el.id = 'hud';
    el.innerHTML = `
      <div class="hud-tr">
        <div class="clock" id="hClock">5:12 PM</div>
        <div class="cash" id="hCash">$0</div>
        <div class="heat" id="hHeat">${'<i></i>'.repeat(5)}</div>
        <div class="weapon" id="hWeapon"></div>
      </div>
      <div class="hud-obj" id="hObj"></div>
      <div class="hud-timer" id="hTimer"></div>
      <div class="hud-race" id="hRace"></div>
      <div class="hud-toasts" id="hToasts"></div>
      <div class="hud-map" id="hMapWrap"><canvas id="hMap" width="420" height="420"></canvas><div class="map-n" id="hMapN">N</div>
        <div class="bars"><div class="bar hp"><b id="hHp"></b></div><div class="bar ar"><b id="hAr"></b></div></div>
        <div class="street" id="hStreet"></div></div>
      <div class="hud-speed" id="hSpeed"><div class="sp"><span id="hSpd">0</span><small>MPH</small></div><div class="veh" id="hVeh"></div><div class="dmg"><b id="hDmg"></b></div><div class="radio" id="hRadio"></div></div>
      <div class="hud-prompt" id="hPrompt"></div>
      <div class="hud-sub" id="hSub"></div>
      <div class="hud-progress" id="hProg"><span id="hProgL"></span><div><b id="hProgB"></b></div></div>
      <div class="hud-count" id="hCount"></div>
      <div class="hud-banner" id="hBanner"></div>
      <div class="hud-cross" id="hCross"></div>
      <div class="hud-hurt" id="hHurt"></div>
      <div class="hud-fade" id="hFade"></div>
      <div class="hud-big" id="hBig"></div>
      <div class="hud-lb" id="hLB"><i></i><i></i></div>
      <div class="hud-call" id="hCall"></div>
      <div class="hud-sus" id="hSus"></div>
      <button class="hud-skip" id="hSkip">Skip scene ›</button>
      <button class="hud-surr" id="hSurr">Hands up</button>
      <div class="hud-retry" id="hRetry"></div>
      <div class="hud-res" id="hRes"></div>
      <button class="hud-phone-btn" id="hPhoneBtn" aria-label="Phone"><span></span></button>
    `;
    root.appendChild(el);
    this.el = el;
    const $ = (id) => el.querySelector('#' + id);
    Object.assign(this, { cash: $('hCash'), clock: $('hClock'), heat: [...$('hHeat').children], heatBox: $('hHeat'), weapon: $('hWeapon'), obj: $('hObj'), timerEl: $('hTimer'), raceEl: $('hRace'), toasts: $('hToasts'), map: $('hMap'), mapN: $('hMapN'), hpB: $('hHp'), arB: $('hAr'), street: $('hStreet'), speed: $('hSpeed'), spd: $('hSpd'), veh: $('hVeh'), dmg: $('hDmg'), radio: $('hRadio'), prompt: $('hPrompt'), sub: $('hSub'), prog: $('hProg'), progL: $('hProgL'), progB: $('hProgB'), count: $('hCount'), bannerEl: $('hBanner'), cross: $('hCross'), hurt: $('hHurt'), fadeEl: $('hFade'), big: $('hBig') });
    $('hPhoneBtn').addEventListener('click', () => game.phone.toggle());
    Object.assign(this, { lb: $('hLB'), call: $('hCall'), sus: $('hSus'), skipBtn: $('hSkip'), surrBtn: $('hSurr'), retryEl: $('hRetry'), resEl: $('hRes') });
    const tap = (b, fn) => { b.addEventListener('click', fn); b.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false }); };
    tap(this.skipBtn, () => { game.cine && game.cine.skip(); });
    tap(this.surrBtn, () => { game.police.requestSurrender(); });
    this.callT = 0;
    this.mctx = this.map.getContext('2d');
    this.shownMoney = game.money;
    this.subQ = [];
    this.subT = 0;
    this.gps = null; this.gpsT = 0;
    this.base = this.renderBaseMap();
  }

  // ---------- the map picture, drawn once ----------
  renderBaseMap() {
    const g = this.g, W = Math.ceil((WORLD.maxX - WORLD.minX) * PX), H = Math.ceil((WORLD.maxZ - WORLD.minZ) * PX);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const X = (v) => (v - WORLD.minX) * PX, Z = (v) => (v - WORLD.minZ) * PX;
    // land and sea
    x.fillStyle = '#1d3b4a'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#2b2f33'; x.fillRect(0, 0, X(SHORE_X - 65), H);
    x.fillStyle = '#c9b68a'; x.fillRect(X(SHORE_X - 65), 0, X(SHORE_X + 2) - X(SHORE_X - 65), H);
    x.fillStyle = '#c9b68a'; x.beginPath(); x.arc(X(ISLAND.x), Z(ISLAND.z), ISLAND.r * PX, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#4a6b3e'; x.beginPath(); x.arc(X(ISLAND.x), Z(ISLAND.z), (ISLAND.r - 14) * PX, 0, Math.PI * 2); x.fill();
    // lots
    for (const l of g.city.lots) {
      x.fillStyle = l.kind === 'park' ? '#3f6a3a' : l.kind === 'pool' ? '#3aa6c4' : l.kind === 'plaza' ? '#5a5a55' : '#3a3d42';
      x.fillRect(X(l.minX), Z(l.minZ), (l.maxX - l.minX) * PX, (l.maxZ - l.minZ) * PX);
    }
    // buildings
    for (const b of g.city.buildings) {
      x.fillStyle = b.h > 60 ? '#6c747c' : b.h > 20 ? '#585f66' : '#4c5157';
      x.fillRect(X(b.minX), Z(b.minZ), (b.maxX - b.minX) * PX, (b.maxZ - b.minZ) * PX);
    }
    // roads
    x.strokeStyle = '#a7adb3'; x.lineCap = 'square';
    for (const e of g.graph.edges) {
      const a = g.graph.nodes[e.a], b = g.graph.nodes[e.b];
      x.lineWidth = ROAD_HW * 2 * PX * (e.bridge ? 0.9 : 1);
      x.beginPath(); x.moveTo(X(a.x), Z(a.z)); x.lineTo(X(b.x), Z(b.z)); x.stroke();
    }
    x.strokeStyle = '#d9dde0'; x.lineWidth = 1;
    for (const e of g.graph.edges) { const a = g.graph.nodes[e.a], b = g.graph.nodes[e.b]; x.beginPath(); x.moveTo(X(a.x), Z(a.z)); x.lineTo(X(b.x), Z(b.z)); x.stroke(); }
    // piers
    x.fillStyle = '#8a7356';
    for (const pz of [400, 440, 480, 520]) x.fillRect(X(SHORE_X), Z(pz - 2), 70 * PX, 4 * PX);
    this.X = X; this.Z = Z;
    return c;
  }

  // ---------- messages ----------
  toast(text, kind = '') {
    const d = document.createElement('div');
    d.className = 'toast ' + kind; d.textContent = text;
    this.toasts.appendChild(d);
    while (this.toasts.children.length > 4) this.toasts.firstChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 500); }, 3200);
  }
  hint(text) { this.toast(text, 'hint'); }
  subtitle(name, text, dur) { this.subQ.push({ name, text, dur: dur || clamp(text.length * 0.065, 2.4, 6) }); }
  dialogue(lines) { for (const [n, t] of lines) this.subtitle(n, t); }
  objective(text) {
    if (this._obj === text) return;
    this._obj = text;
    this.obj.textContent = text || '';
    this.obj.classList.toggle('on', !!text);
  }
  timer(sec) {
    if (sec == null) { this.timerEl.classList.remove('on'); return; }
    this.timerEl.classList.add('on');
    this.timerEl.classList.toggle('low', sec < 20);
    const s = Math.max(0, Math.ceil(sec));
    this.timerEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  progress(label, f) {
    if (label == null) { this.prog.classList.remove('on'); return; }
    this.prog.classList.add('on');
    this.progL.textContent = label;
    this.progB.style.width = clamp(f, 0, 1) * 100 + '%';
  }
  race(r) {
    if (!r) { this.raceEl.classList.remove('on'); return; }
    this.raceEl.classList.add('on');
    const t = r.t, m = Math.floor(t / 60), s = (t % 60).toFixed(1).padStart(4, '0');
    this.raceEl.innerHTML = `<b>${r.place}<sup>${['', 'st', 'nd', 'rd', 'th'][Math.min(r.place, 4)]}</sup></b><span>of ${r.of}</span><span>Checkpoint ${Math.min(r.cp + 1, r.total)} / ${r.total}</span><span>${m}:${s}</span>`;
  }
  countdown(n) {
    this.count.textContent = n > 0 ? n : 'GO';
    this.count.classList.remove('pop'); void this.count.offsetWidth; this.count.classList.add('pop');
  }
  banner(title, sub, kind, dur = 3.8) {
    this.banner_t && clearTimeout(this.banner_t);
    this.bannerEl.className = 'hud-banner on ' + (kind || '');
    this.bannerEl.innerHTML = `<div class="t">${title}</div>${sub ? `<div class="s">${sub}</div>` : ''}`;
    this.banner_t = setTimeout(() => this.bannerEl.classList.remove('on'), dur * 1000);
  }
  missionTitle(t) { this.banner(t, '', 'title', 3); }
  missionPassed(t, pay) { this.banner('Job done', `${t}  ·  +${formatMoney(pay)}`, 'pass', 4.5); }
  missionFailed(t, why) { this.banner('Job failed', why, 'fail', 4.5); this.objective(''); this.timer(null); }
  /** a police radio call or a shouted order, shown apart from story subtitles */
  callout(who, text, kind = 'radio', dur) {
    this.call.className = 'hud-call on ' + kind;
    this.call.innerHTML = `<b>${who}</b> ${text}`;
    this.callT = dur || clamp(text.length * 0.06, 2.2, 5.5);
  }
  letterbox(on) { this.lb.classList.toggle('on', on); this.el.classList.toggle('cine', on); this.skipBtn.classList.toggle('on', on); }
  /** how close a guard is to spotting you, 0..1, with the guard's screen bearing */
  suspicion(f, label) {
    if (f == null || f <= 0.01) { this.sus.classList.remove('on'); return; }
    this.sus.classList.add('on');
    this.sus.classList.toggle('hot', f > 0.65);
    this.sus.innerHTML = `<span>${label || 'Someone is looking'}</span><div><b style="width:${(f * 100).toFixed(0)}%"></b></div>`;
  }
  /** the job failed: offer a retry from the last checkpoint */
  retry(title, why, hasCp, onPick) {
    const r = this.retryEl;
    r.innerHTML = `<div class="t">Job failed</div><div class="s">${why}</div><div class="b"><button data-r="retry">${hasCp ? 'Retry from checkpoint' : 'Retry'}</button><button data-r="quit">Leave it</button></div>`;
    r.classList.add('on');
    const done = (k) => { if (!r.classList.contains('on')) return; r.classList.remove('on'); onPick(k); };
    r.querySelectorAll('button').forEach((b) => { b.addEventListener('click', () => done(b.dataset.r)); b.addEventListener('touchstart', (e) => { e.preventDefault(); done(b.dataset.r); }, { passive: false }); });
    this._retryPick = done;
  }
  retryKey(k) { if (this._retryPick && this.retryEl.classList.contains('on')) this._retryPick(k); }
  get retryOpen() { return this.retryEl.classList.contains('on'); }
  /** end-of-job results: time, goals and a medal */
  results(r) {
    const el = this.resEl;
    const medal = ['Bronze', 'Silver', 'Gold'][r.medal];
    const m = Math.floor(r.time / 60), sec = String(Math.floor(r.time % 60)).padStart(2, '0');
    el.innerHTML = `<div class="k">Job done</div><div class="t">${r.title}</div>
      <div class="m m${r.medal}">${medal}</div>
      <div class="rows">${r.rows.map(([a, b, ok]) => `<div class="${ok ? 'ok' : 'no'}"><span>${a}</span><em>${b}</em></div>`).join('')}
      <div class="sum"><span>Time</span><em>${m}:${sec}</em></div><div class="sum"><span>Paid</span><em>${formatMoney(r.pay)}</em></div></div>`;
    el.classList.add('on');
    clearTimeout(this._resT);
    this._resT = setTimeout(() => el.classList.remove('on'), 7500);
  }
  flashHeat() { this.heatBox.classList.remove('flash'); void this.heatBox.offsetWidth; this.heatBox.classList.add('flash'); }
  hurtFlash() { this.hurt.classList.remove('on'); void this.hurt.offsetWidth; this.hurt.classList.add('on'); }
  fade() { this.fadeEl.classList.remove('on'); void this.fadeEl.offsetWidth; this.fadeEl.classList.add('on'); }
  bigScreen(title, sub) {
    this.big.innerHTML = `<div class="t">${title}</div><div class="s">${sub}</div>`;
    this.big.classList.add('on');
    setTimeout(() => this.big.classList.remove('on'), 4200);
  }
  credits() {
    this.big.innerHTML = `<div class="t">Marisol Bay</div><div class="s">Story complete. The bay is yours: keep driving, racing and working.<br><br>An original game made with Three.js. Every place, name and character is invented.</div>`;
    this.big.classList.add('on', 'credits');
    setTimeout(() => this.big.classList.remove('on', 'credits'), 9000);
  }

  // ---------- per frame ----------
  update(dt) {
    const g = this.g, pl = g.player, v = pl.vehicle;
    // money counts up
    if (this.shownMoney !== g.money) {
      const d = g.money - this.shownMoney;
      this.shownMoney += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) * Math.min(1, dt * 6)));
      if (Math.abs(g.money - this.shownMoney) < 1) this.shownMoney = g.money;
    }
    this.cash.textContent = formatMoney(this.shownMoney);
    this.clock.textContent = formatClock(g.env.hours);
    const heat = g.police.heat;
    const flash = Math.floor(g.realTime * 4) % 2;
    this.heat.forEach((h, i) => { h.className = i < heat ? (g.police.seen ? (flash ? 'on r' : 'on b') : 'on dim') : ''; });
    this.heatBox.classList.toggle('active', heat > 0);
    this.weapon.textContent = pl.weapon === 'pistol' ? `Pistol  ${pl.ammo}` : pl.hasPistol ? 'Fists  ·  X for pistol' : '';
    // subtitles
    if (this.subT > 0) this.subT -= dt;
    if (this.subT <= 0) {
      const s = this.subQ.shift();
      if (s) { this.sub.innerHTML = `<b>${s.name}</b> ${s.text}`; this.sub.classList.add('on'); this.subT = s.dur; }
      else this.sub.classList.remove('on');
    }
    if (this.callT > 0) { this.callT -= dt; if (this.callT <= 0) this.call.classList.remove('on'); }
    this.surrBtn.classList.toggle('on', !!g.police.canSurrender && !g.cine?.active);
    // vitals
    this.hpB.style.width = clamp(pl.ped.hp, 0, 100) + '%';
    this.hpB.parentElement.classList.toggle('low', pl.ped.hp < 30);
    this.arB.style.width = clamp(pl.armor, 0, 100) + '%';
    // speedo
    this.speed.classList.toggle('on', !!v);
    if (v) {
      this.spd.textContent = Math.round(v.speed * 2.237);
      this.veh.textContent = v.spec.name;
      this.dmg.style.width = clamp(v.hp, 0, 100) + '%';
      this.dmg.parentElement.classList.toggle('low', v.hp < 35);
      this.radio.textContent = v.water ? '' : g.audio.stationName;
    }
    this.cross.classList.toggle('on', pl.aiming && pl.weapon === 'pistol' && !v);
    // prompt
    this.prompt.textContent = g.promptText || '';
    this.prompt.classList.toggle('on', !!g.promptText);
    // street name
    this.streetT = (this.streetT || 0) - dt;
    if (this.streetT <= 0) {
      this.streetT = 0.5;
      this.street.textContent = g.inInterior ? g.inInterior.door.label : `${streetAt(pl.x, pl.z) || ''}${streetAt(pl.x, pl.z) ? '  ·  ' : ''}${DISTRICT_NAMES[districtAt(pl.x, pl.z)] || ''}`;
    }
    this.drawMinimap(dt);
  }

  /** GPS: road route to the current target, refreshed every second */
  updateGps(target) {
    const g = this.g;
    this.gpsT -= 1;
    if (!target) { this.gps = null; return; }
    const pl = g.player;
    if (Math.hypot(target.x - pl.x, target.z - pl.z) < 60 || target.x > SHORE_X + 30 && !(Math.hypot(target.x - ISLAND.x, target.z - ISLAND.z) < ISLAND.r)) { this.gps = null; return; }
    const s = g.nearestNodeTo(pl.x, pl.z), e = g.nearestNodeTo(target.x, target.z);
    const path = g.pathBetween(s.id, e.id);
    this.gps = [{ x: pl.x, z: pl.z }, ...path.map((id) => g.graph.nodes[id]), { x: target.x, z: target.z }];
  }

  drawMinimap() {
    const g = this.g, c = this.mctx, S = this.map.width, pl = g.player;
    const yaw = g.camRig.yaw;
    const zoom = pl.vehicle ? clamp(1.6 - pl.vehicle.speed * 0.012, 0.95, 1.6) : 1.9;
    c.save();
    c.clearRect(0, 0, S, S);
    c.fillStyle = '#1d3b4a'; c.fillRect(0, 0, S, S);
    c.translate(S / 2, S / 2 + S * 0.12);
    c.rotate(yaw - Math.PI);
    c.scale(zoom, zoom);
    const ox = this.X(pl.x), oz = this.Z(pl.z);
    if (g.inInterior) {
      const o = g.inInterior.outside;
      c.drawImage(this.base, -this.X(o.x), -this.Z(o.z));
    } else c.drawImage(this.base, -ox, -oz);
    const mx = (x) => this.X(x) - (g.inInterior ? this.X(g.inInterior.outside.x) : ox), mz = (z) => this.Z(z) - (g.inInterior ? this.Z(g.inInterior.outside.z) : oz);
    // GPS line
    if (this.gps && !g.inInterior) {
      c.strokeStyle = 'rgba(255,196,64,0.95)'; c.lineWidth = 5 / zoom; c.lineJoin = 'round';
      c.beginPath(); this.gps.forEach((p, i) => (i ? c.lineTo(mx(p.x), mz(p.z)) : c.moveTo(mx(p.x), mz(p.z)))); c.stroke();
    }
    const icon = (x, z, color, r = 6, shape = 'dot', text) => {
      c.save(); c.translate(mx(x), mz(z)); c.rotate(-(yaw - Math.PI)); c.scale(1 / zoom, 1 / zoom);
      c.fillStyle = color; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.lineWidth = 2;
      if (shape === 'dot') { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill(); c.stroke(); }
      else if (shape === 'sq') { c.fillRect(-r, -r, r * 2, r * 2); c.strokeRect(-r, -r, r * 2, r * 2); }
      else if (shape === 'dia') { c.beginPath(); c.moveTo(0, -r * 1.3); c.lineTo(r, 0); c.lineTo(0, r * 1.3); c.lineTo(-r, 0); c.closePath(); c.fill(); c.stroke(); }
      if (text) { c.fillStyle = '#111'; c.font = `bold ${r * 1.5}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 1); }
      c.restore();
    };
    const R = (S / 2) / zoom;
    const inView = (x, z) => Math.hypot(mx(x), mz(z)) < R * 1.4;
    for (const d of g.interiors.doors) if (inView(d.x, d.z)) icon(d.x, d.z, '#7fd6ff', 7, 'sq', d.id === 'club' ? '♪' : d.id === 'store' ? '$' : d.id === 'jewel' ? '◆' : '▲');
    for (const u of g.police.units) if (!u.destroyed && inView(u.x, u.z)) icon(u.x, u.z, Math.floor(g.realTime * 5) % 2 ? '#ff3b3b' : '#3b7bff', 6);
    for (const o of g.police.officers) if (!o.dead && inView(o.x, o.z)) icon(o.x, o.z, '#5d8bff', 4);
    for (const p of g.peds) if (p.ai && p.ai.kind === 'hostile' && !p.dead && inView(p.x, p.z)) icon(p.x, p.z, '#ff4d4d', 5);
    if (g.activities && !g.activities.race) { const s = g.activities.raceMarker; if (inView(s.x, s.z)) icon(s.x, s.z, '#f5f5f5', 8, 'dia', '⚑'); }
    // markers: off-map ones are pinned to the edge
    for (const m of g.mapMarkers()) {
      let x = mx(m.x), z = mz(m.z);
      const d = Math.hypot(x, z), lim = R * 0.86;
      if (d > lim) { x = x / d * lim; z = z / d * lim; }
      c.save(); c.translate(x, z); c.rotate(-(yaw - Math.PI)); c.scale(1 / zoom, 1 / zoom);
      c.fillStyle = m.color; c.strokeStyle = '#000'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.fill(); c.stroke();
      if (m.letter) { c.fillStyle = '#111'; c.font = 'bold 12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.letter, 0, 1); }
      c.restore();
    }
    c.restore();
    // player arrow (always centred)
    c.save(); c.translate(S / 2, S / 2 + S * 0.12);
    const ph = pl.vehicle ? pl.vehicle.h : pl.ped.h;
    c.rotate(-(ph - yaw));
    c.fillStyle = '#ffffff'; c.strokeStyle = '#0b0b0b'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, -15); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.stroke(); c.fill();
    c.restore();
    // search circle at heat
    if (g.police.heat > 0 && !g.police.seen) {
      c.save(); c.translate(S / 2, S / 2 + S * 0.12); c.rotate(yaw - Math.PI); c.scale(zoom, zoom);
      const lx = mx(g.police.lastSeen.x), lz = mz(g.police.lastSeen.z);
      c.fillStyle = Math.floor(g.realTime * 3) % 2 ? 'rgba(255,60,60,0.16)' : 'rgba(60,110,255,0.16)';
      c.beginPath(); c.arc(lx, lz, g.police.searchR * PX, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // north marker rides the rim
    const rot = yaw - Math.PI, nr = S * 0.4, cy = S / 2 + S * 0.12;
    const nx = S / 2 + Math.cos(-Math.PI / 2 + rot) * nr, ny = cy + Math.sin(-Math.PI / 2 + rot) * nr;
    this.mapN.style.left = (clamp(nx, 18, S - 18) / S * 100) + '%'; this.mapN.style.top = (clamp(ny, 18, S - 18) / S * 100) + '%';
  }

  /** full-screen map for the phone, north up */
  drawFullMap(canvas, markers, waypoint) {
    const g = this.g, x = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const s = Math.min(W / this.base.width, H / this.base.height);
    x.fillStyle = '#1d3b4a'; x.fillRect(0, 0, W, H);
    const ox = (W - this.base.width * s) / 2, oy = (H - this.base.height * s) / 2;
    x.drawImage(this.base, ox, oy, this.base.width * s, this.base.height * s);
    const P = (wx, wz) => [ox + this.X(wx) * s, oy + this.Z(wz) * s];
    x.font = `${Math.max(10, 12 * s * 1.8)}px system-ui`;
    for (const m of markers) { const [a, b] = P(m.x, m.z); x.fillStyle = m.color; x.beginPath(); x.arc(a, b, 6, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#000'; x.stroke(); }
    for (const d of g.interiors.doors) { const [a, b] = P(d.x, d.z); x.fillStyle = '#7fd6ff'; x.fillRect(a - 4, b - 4, 8, 8); }
    if (waypoint) { const [a, b] = P(waypoint.x, waypoint.z); x.strokeStyle = '#ff5ad1'; x.lineWidth = 3; x.beginPath(); x.arc(a, b, 9, 0, Math.PI * 2); x.stroke(); }
    const [px, pz] = P(g.player.x, g.player.z);
    x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(px, pz, 6, 0, Math.PI * 2); x.fill(); x.stroke();
    // place names
    x.fillStyle = 'rgba(255,255,255,0.75)'; x.textAlign = 'center';
    for (const [n, wx, wz] of [['OLD QUARTER', -300, 240], ['LANTERN ROW', -60, 330], ['MIDTOWN', 60, -60], ['PALMETTO HEIGHTS', 60, -330], ['COQUINA BEACH', 470, -200], ['MARINA ROW', 470, 470], ['SALTWORKS', -480, -400], ['KEEL KEY', ISLAND.x, ISLAND.z - 130]]) { const [a, b] = P(wx, wz); x.fillText(n, a, b); }
    return { toWorld: (cx, cy) => ({ x: (cx - ox) / s / PX + WORLD.minX, z: (cy - oy) / s / PX + WORLD.minZ }) };
  }
}

export { CAUSEWAY, XS, ZS };
