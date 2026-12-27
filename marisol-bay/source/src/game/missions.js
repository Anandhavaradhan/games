// The story of Rae Calder coming home to Marisol Bay: eight jobs for her cousin Teo and the
// fixer Gigi Okafor against Dez Navarro's Gilt Line crew, plus courier side jobs from the phone.
// Story jobs open with a scene, run in stages with checkpoints, bring partners along who ride
// in your car and shoot back, and end with a results screen and a medal. A failed job offers
// a retry from the last checkpoint.
import * as THREE from 'three';
import { Vehicle } from '../entities/vehicle.js';
import { Ped } from '../entities/ped.js';
import { seatDriver, seatPassenger, unseatPassenger, lanePoint, driveRoad } from '../ai/traffic.js';
import { shoulderShot, establish } from './cine.js';
import { pursue } from '../ai/police.js';
import { findPath, nearestNode, otherEnd, XS, ZS, PLACES } from '../world/map.js';
import { clamp, mulberry32, pick, range } from '../util.js';

const TEO = { skin: 0xb07a52, hair: 0x15100c, shirt: 0x2f6f8f, pants: 0xd8cdb5, shoes: 0xf2f2f2, female: false, hairStyle: 'short', build: 1.05, height: 1.02, shorts: true, sleeveless: false, cap: 0 };
const GIGI = { skin: 0x6b4429, hair: 0x120d0a, shirt: 0xe8d9b0, pants: 0x1d1d22, shoes: 0x7a4b2e, female: true, hairStyle: 'long', build: 0.95, height: 1.0, shorts: false, sleeveless: true, cap: 0 };
const CREW = (rng) => ({ skin: pick(rng, [0x8d5524, 0xc68642, 0xe0ac69, 0x5a3a22, 0xf1c27d]), hair: 0x111111, shirt: pick(rng, [0xc9a227, 0xd4af37, 0x1b1b1b]), pants: 0x15161a, shoes: 0x0c0c0c, female: rng() < 0.2, hairStyle: pick(rng, ['short', 'buzz']), build: 1.1, height: 1.02, shorts: false, sleeveless: rng() < 0.5, cap: rng() < 0.4 ? 0x0f0f10 : 0 });

const GARAGE = { x: -425.9, z: 120 };
const MOTEL = { x: -306, z: 10 };
const YARD = { x: -432, z: -360 }; // Gilt Line container yard gate, Foundry Ave
const LEDGER = { x: -522, z: -398 };
const DINER = { x: -240, z: -76 };
const DEZ = { skin: 0x9c6b45, hair: 0x0e0b09, shirt: 0xd4af37, pants: 0x121214, shoes: 0x2a1a10, female: false, hairStyle: 'short', build: 1.18, height: 1.04, shorts: false, sleeveless: false, cap: 0 };
const PIKE = { skin: 0xe8c39e, hair: 0x6b4a2b, shirt: 0xdfe6ee, pants: 0x3b3f46, shoes: 0x2a1c12, female: false, hairStyle: 'short', build: 0.92, height: 0.98, shorts: false, sleeveless: false, cap: 0 };
const MASKED = (rng) => ({ ...CREW(rng), shirt: 0x222428, cap: 0x101012, sleeveless: false });

/** each story job: where it starts, who gives it, and its steps */
/** each story job: where it starts, who gives it, what it pays and what earns a gold medal */
export const STORY = [
  { id: 'homecoming', title: 'Homecoming', giver: 'Teo', at: { x: 14, z: -66 }, pay: 500, par: 240,
    goals: [['Teo\'s Solano undamaged', (m) => m.data.car && m.data.car.hp > 85], ['No police attention', (m) => !m.stats.heat], ['Under 4:00', (m) => m.total < 240]] },
  { id: 'window', title: 'Window Shopping', giver: 'Teo', at: { x: GARAGE.x, z: GARAGE.z - 10 }, pay: 1500, par: 300,
    goals: [['Keys taken unseen', (m) => !m.stats.spotted], ['No police attention', (m) => !m.stats.heat], ['Vantera in good shape', (m) => m.data.car && m.data.car.hp > 75]] },
  { id: 'express', title: 'Express Lane', giver: 'Gigi', at: { x: GARAGE.x, z: GARAGE.z - 10 }, pay: 3000, par: 360,
    goals: [['Lost the police in under 2:30', (m) => m.data.lostT != null && m.data.lostT < 150], ['Getaway car in good shape', (m) => m.data.car && m.data.car.hp > 55], ['Under 6:00', (m) => m.total < 360]] },
  { id: 'quiet', title: 'Quiet Hours', giver: 'Gigi', at: MOTEL, pay: 3500, par: 300,
    goals: [['Never spotted', (m) => !m.stats.spotted], ['Nobody killed', (m) => m.stats.kills === 0], ['Under 5:00', (m) => m.total < 300]] },
  { id: 'giltedge', title: 'Gilt Edge', giver: 'Gigi', at: MOTEL, pay: 4000, par: 300,
    goals: [['Brute stopped in under 1:30', (m) => m.data.stopT != null && m.data.stopT < 90], ['Accuracy over 40%', (m) => m.stats.shots === 0 || m.stats.hits / m.stats.shots > 0.4], ['Took little damage', (m) => m.stats.dmg < 40]] },
  { id: 'lowtide', title: 'Low Tide', giver: 'Teo', at: { x: -189, z: 232 }, pay: 5000, par: 300,
    goals: [['Both chase cars wrecked', (m) => m.data.c1 && m.data.c1.destroyed && m.data.c2 && m.data.c2.destroyed], ['40 seconds to spare', (m) => m.data.spare >= 40], ['Teo unhurt', (m) => m.data.teo && m.data.teo.hp >= 380]] },
  { id: 'badpaper', title: 'Bad Paper', giver: 'Gigi', at: MOTEL, pay: 6000, par: 240,
    goals: [['Caught him in under 1:00', (m) => m.data.catchT != null && m.data.catchT < 60], ['He wasn\'t hurt', (m) => m.data.pike && m.data.pike.hp >= 100], ['No police attention', (m) => !m.stats.heat]] },
  { id: 'keelkey', title: 'Keel Key', giver: 'Teo', at: { x: 836, z: -412 }, pay: 10000, par: 600,
    goals: [['Accuracy over 35%', (m) => m.stats.shots === 0 || m.stats.hits / m.stats.shots > 0.35], ['Took little damage', (m) => m.stats.dmg < 60], ['Under 10:00', (m) => m.total < 600]] },
];

export class Missions {
  constructor(game) {
    this.g = game;
    this.done = 0; // story jobs finished
    this.medals = {}; // best medal per job: 0 bronze, 1 silver, 2 gold
    this.active = null;
    this.rng = mulberry32(77);
    this.spawned = [];
    this.partners = [];
    this.lines = [];
    this.courierCount = 0;
    this.cooldown = 0;
    this.cones = [];
  }

  // ---------- helpers ----------
  get pl() { return this.g.player; }
  near(x, z, r) { return Math.hypot(this.pl.x - x, this.pl.z - z) < r; }
  say(lines) { this.g.hud.dialogue(lines); }
  car(spec, x, z, h, opts = {}) {
    const v = new Vehicle(this.g.scene, spec, x, z, h, { role: opts.role || 'mission', color: opts.color, persistent: true, tag: opts.tag });
    v.locked = !!opts.locked;
    this.g.addVehicle(v);
    this.spawned.push(v);
    return v;
  }
  crew(x, z, armed = true, look) {
    const p = new Ped(this.g.scene, x, z, { look: look || CREW(this.rng), role: 'gilt', hp: 90 });
    p.persistent = true;
    p.ai = { kind: 'hostile', armed, shootT: 1 + this.rng() * 2 };
    this.g.pedsMgr.add(p);
    this.spawned.push(p);
    return p;
  }
  contact(x, z, h, look, state = 'phone') {
    const p = new Ped(this.g.scene, x, z, { look, role: 'contact', h, state, hp: 1e6 });
    p.persistent = true;
    p.ai = { kind: 'custom', fn: (q, dt) => { q.state = q.ai.anim || state; q.move(dt, this.g.world, 0, 0); } };
    this.g.pedsMgr.add(p);
    this.spawned.push(p);
    return p;
  }
  /** a car driving a route from one node to another */
  routeCar(spec, fromXZ, toXZ, opts) {
    const g = this.g, gr = g.graph;
    const a = nearestNode(gr, fromXZ.x, fromXZ.z), b = nearestNode(gr, toXZ.x, toXZ.z);
    const path = findPath(gr, a.id, b.id);
    const eid = gr.nodes[path[0]].edges.find((id) => otherEnd(gr.edges[id], path[0]) === path[1]);
    const e = gr.edges[eid];
    const p = lanePoint(gr, e, path[0], 14, {});
    const v = this.car(spec, p.x, p.z, Math.atan2(p.dx, p.dz), opts);
    seatDriver(v, opts.look || CREW(this.rng));
    v.driver = 'npc';
    v.ai = { edge: e.id, from: path[0], s: 14, next: null, route: path.slice(1), speedLimit: opts.speed || 16, rng: this.rng, mood: 'calm', goal: b };
    return v;
  }
  chaser(x, z, h) {
    const v = this.car('gilt', x, z, h, { role: 'hostile', color: 0x1b1b1b });
    seatDriver(v, CREW(this.rng));
    v.driver = 'npc';
    v.ai = { chase: true };
    v.hp = 90;
    return v;
  }
  /** put the player somewhere, on foot or at the wheel of a new car */
  warp(x, z, h = 0, spec = null, opts = {}) {
    const g = this.g, pl = this.pl;
    if (pl.vehicle) pl.exit(false);
    const p = pl.ped;
    p.pos.set(x, g.groundAt ? g.groundAt(x, z) + 0.05 : 0.15, z);
    p.vel.set(0, 0, 0); p.h = h; p.state = 'idle';
    let v = null;
    if (spec) { v = this.car(spec, x, z, h, opts); v.role = 'mission'; pl.getIn(v); }
    g.focus.set(x, 0, z);
    g.camRig.snap(h);
    return v;
  }
  cleanup() {
    for (const q of [...this.partners]) this.dismount(q);
    this.partners = [];
    for (const c of this.cones) { this.g.scene.remove(c); c.traverse((o) => o.geometry && o.geometry.dispose()); }
    this.cones = [];
    for (const o of this.spawned) {
      if (o instanceof Vehicle) {
        if (o.driver === 'player') { o.persistent = false; o.role = 'player'; continue; }
        o.persistent = false;
        if (o.role === 'hostile' || o.role === 'mission') o.role = o.destroyed ? 'wreck' : 'parked';
        o.dropMe = true;
      } else {
        o.persistent = false;
        if (o.role === 'contact' || o.role === 'partner') { this.g.pedsMgr.remove(o); continue; }
        if (!o.dead && o.ai) o.ai = { kind: 'stroll', tx: o.x + 30, tz: o.z + 30, speed: 1.3 };
      }
    }
    this.spawned = [];
    const h = this.g.hud;
    h.timer(null); h.progress(null); h.suspicion(null);
  }

  // ---------- partners: follow you, ride in your car, shoot back ----------
  partner(look, name, x, z, h = 0) {
    const p = new Ped(this.g.scene, x, z, { look, role: 'partner', h, hp: 400 });
    p.persistent = true;
    p.name = name;
    p.ai = { kind: 'custom', fn: (q, dt) => this.partnerThink(q, dt), shootT: 1, follow: false, anim: 'idle', acc: 0.36 };
    this.g.pedsMgr.add(p);
    this.spawned.push(p);
    this.partners.push(p);
    return p;
  }
  hostileNear(x, z, r) {
    let best = null, bd = r;
    for (const o of this.spawned) {
      if (o instanceof Vehicle) {
        if (o.role !== 'hostile' || o.destroyed || o.driver !== 'npc') continue;
        const d = Math.hypot(o.x - x, o.z - z);
        if (d < bd) { bd = d; best = o; }
      } else if (o.role === 'gilt' && !o.dead && !o.out && o.ai && o.ai.kind === 'hostile') {
        const d = Math.hypot(o.x - x, o.z - z);
        if (d < bd && !this.g.world.segmentBlocked(x, z, o.x, o.z, 1.5)) { bd = d; best = o; }
      }
    }
    return best;
  }
  ride(q, v) {
    v.passengers = v.passengers || [];
    const slot = v.passengers.length;
    if (slot >= (v.spec.seats || 2) - 1) return false;
    q.riding = v; q.vehicle = v;
    q.model.group.visible = false;
    q.seatModel = seatPassenger(v, q.look, slot);
    v.passengers.push(q);
    return true;
  }
  dismount(q) {
    const v = q.riding;
    if (!v) return;
    unseatPassenger(q.seatModel); q.seatModel = null;
    if (v.passengers) v.passengers.splice(v.passengers.indexOf(q), 1);
    q.riding = null; q.vehicle = null;
    const side = (v.passengers ? v.passengers.length : 0) % 2 ? 1 : -1;
    const x = v.x - Math.cos(v.h) * 1.9 * side, z = v.z + Math.sin(v.h) * 1.9 * side;
    q.pos.set(x, this.g.groundAt ? this.g.groundAt(x, z) + 0.05 : 0.1, z);
    q.vel.set(0, 0, 0);
    q.model.group.visible = true;
  }
  partnerThink(q, dt) {
    const g = this.g, pl = this.pl, a = q.ai;
    if (q.riding) {
      const v = q.riding;
      q.pos.set(v.x, (v.y || 0) + 0.1, v.z);
      if (pl.vehicle !== v || v.destroyed) { this.dismount(q); return; }
      const t = this.hostileNear(v.x, v.z, 45);
      a.shootT -= dt;
      if (t && a.shootT <= 0 && a.follow) {
        a.shootT = 0.6 + Math.random() * 0.9;
        g.combat.shootAt({ x: v.x, z: v.z, y: (v.y || 0) + 0.2, h: Math.atan2(t.x - v.x, t.z - v.z) }, t, a.acc * 0.75, 26);
      }
      return;
    }
    if (q.state === 'fall') return;
    if (!a.follow) { q.state = a.anim || 'idle'; q.move(dt, g.world, 0, 0); if (a.faceP) q.face(pl.x - q.x, pl.z - q.z, dt, 4); return; }
    const v = pl.vehicle;
    if (v && !v.destroyed) {
      const d = Math.hypot(v.x - q.x, v.z - q.z);
      if (d < 4.5 && v.speed < 3.5) { if (this.ride(q, v)) return; }
      if (d > 70 || (v.water && d > 12)) { if (this.ride(q, v)) return; } // catches up off screen
      if (d < 70 && v.speed < 3.5) {
        const ex = v.x - q.x, ez = v.z - q.z;
        q.state = 'run'; q.move(dt, g.world, ex / d * 5.6, ez / d * 5.6, 8); q.face(ex, ez, dt, 10);
        return;
      }
    }
    // shoot at anyone from Gilt Line in sight
    const t = this.hostileNear(q.x, q.z, 34);
    if (t) {
      q.state = 'aim'; q.move(dt, g.world, 0, 0); q.face(t.x - q.x, t.z - q.z, dt, 10);
      a.shootT -= dt;
      if (a.shootT <= 0) { a.shootT = 0.55 + Math.random() * 0.8; g.combat.shootAt(q, t, a.acc, 30); }
      return;
    }
    // keep a couple of metres off the player's shoulder
    const off = this.partners.indexOf(q) % 2 ? 1 : -1;
    const tx = pl.x - Math.sin(pl.ped.h) * 2.2 + Math.cos(pl.ped.h) * 1.6 * off, tz = pl.z - Math.cos(pl.ped.h) * 2.2 - Math.sin(pl.ped.h) * 1.6 * off;
    const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz);
    if (d > 1) {
      const sp = d > 8 ? 5.8 : d > 3 ? 3.4 : 1.6;
      q.state = sp > 4 ? 'run' : 'walk';
      q.move(dt, g.world, dx / d * sp, dz / d * sp, 8); q.face(dx, dz, dt, 8);
    } else { q.state = 'idle'; q.move(dt, g.world, 0, 0); q.face(pl.x - q.x, pl.z - q.z, dt, 3); }
  }
  follow(q, on = true) { if (q) q.ai.follow = on; }

  // ---------- lifecycle ----------
  /** next story job's start marker when nothing is running */
  startMarker() {
    if (this.active || this.done >= STORY.length) return null;
    const s = STORY[this.done];
    return { x: s.at.x, z: s.at.z, label: s.title, kind: 'start', giver: s.giver };
  }

  begin(i, cp = 0, replay = false) {
    const g = this.g;
    if (g.police.heat > 0) { g.hud.toast('Lose the police before you start a job'); this.cooldown = 2; return false; }
    if (g.police.stopping) g.police.endStop(false);
    const def = STORY[i];
    this.active = { def, idx: i, step: 0, t: 0, total: 0, data: {}, story: true, cp, replay, noStops: true, stats: { shots: 0, hits: 0, dmg: 0, kills: 0, heat: false, spotted: false } };
    this.active.lastHp = this.pl.ped.hp + (this.pl.armor || 0);
    if (!cp) g.hud.missionTitle(def.title);
    g.audio.sting('start');
    this[def.id + 'Start'](this.active, cp);
    return true;
  }
  /** a story job reached a checkpoint: a retry starts here */
  checkpoint(m, n) {
    if (m.cp >= n) return;
    m.cp = n;
    m.cpStats = { ...m.stats };
    m.cpTotal = m.total;
    this.g.hud.toast('Checkpoint');
  }
  retry(m) {
    const g = this.g;
    if (this.active) return;
    g.police.clear();
    if (this.pl.vehicle) this.pl.exit(false);
    this.cooldown = 0;
    if (!m.cp) this.warp(m.def.at.x, m.def.at.z + 2, Math.PI);
    if (this.begin(m.idx, m.cp, m.replay) && m.cp) { this.active.stats = { ...m.cpStats }; this.active.total = m.cpTotal; this.active.cpStats = m.cpStats; this.active.cpTotal = m.cpTotal; }
  }
  /** play a scene, then carry on */
  scene(shots, then) { this.g.cine.play(shots.filter(Boolean), then); }

  beginCourier() {
    if (this.active) { this.g.hud.toast('Finish the current job first'); return; }
    const g = this.g, gr = g.graph, f = g.focus;
    // a pickup on a nearby road, a drop far away
    const pick2 = (minD, maxD, ox, oz) => {
      for (let t = 0; t < 60; t++) {
        const e = gr.edges[Math.floor(this.rng() * gr.edges.length)];
        if (e.bridge) continue;
        const from = this.rng() < 0.5 ? e.a : e.b;
        const p = lanePoint(gr, e, from, e.len * range(this.rng, 0.3, 0.7), {});
        const d = Math.hypot(p.x - ox, p.z - oz);
        if (d > minD && d < maxD) return p;
      }
      return null;
    };
    const a = pick2(60, 260, f.x, f.z), b = a && pick2(450, 900, a.x, a.z);
    if (!a || !b) return;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    this.active = { def: { id: 'courier', title: 'Courier run', pay: Math.round((150 + d * 0.5) / 10) * 10 }, step: 0, t: 0, total: 0, data: { a, b, limit: Math.round(d / 11 + 35) }, stats: { shots: 0, hits: 0, dmg: 0, kills: 0 } };
    g.hud.missionTitle('Courier run');
    g.audio.sting('start');
  }

  complete() {
    const g = this.g, m = this.active;
    const pay = m.replay ? Math.round(m.def.pay * 0.25 / 50) * 50 : m.def.pay;
    if (m.story) {
      m.stats.kills = this.spawned.filter((o) => !(o instanceof Vehicle) && o.role === 'gilt' && o.dead).length;
      const rows = (m.def.goals || []).map(([label, test]) => { let ok = false; try { ok = !!test(m); } catch { ok = false; } return [label, ok ? 'Yes' : 'No', ok]; });
      const met = rows.filter((r) => r[2]).length;
      const medal = met === rows.length ? 2 : met >= Math.ceil(rows.length / 2) ? 1 : 0;
      if (m.stats.shots) rows.push(['Accuracy', `${Math.round(m.stats.hits / m.stats.shots * 100)}%`, true]);
      this.medals[m.def.id] = Math.max(this.medals[m.def.id] ?? -1, medal);
      g.addMoney(pay);
      g.hud.results({ title: m.def.title, medal, rows, time: m.total, pay });
      if (!m.replay && m.idx === this.done) this.done++;
    } else {
      g.addMoney(pay, m.def.title);
      g.hud.missionPassed(m.def.title, pay);
      this.courierCount++;
    }
    g.audio.sting('pass');
    this.cleanup();
    this.active = null;
    this.cooldown = 3;
    g.save();
    if (m.story && !m.replay && this.done >= STORY.length && m.idx === STORY.length - 1) setTimeout(() => g.hud.credits(), 8000);
  }

  fail(reason) {
    const g = this.g, m = this.active;
    if (!m) return;
    if (g.cine.active) g.cine.skip();
    g.hud.missionFailed(m.def.title, reason);
    g.audio.sting('fail');
    this.cleanup();
    this.active = null;
    this.cooldown = 4;
    if (m.story && reason !== 'You walked away' && reason !== 'test') {
      const show = () => { if (!this.active) g.hud.retry(m.def.title, reason, m.cp > 0, (pick) => { if (pick === 'retry') this.retry(m); }); };
      if (typeof setTimeout === 'function') setTimeout(show, g.respawning ? 4300 : 1800);
    }
  }

  /** on-foot E near a start marker begins a job; inside a job it may do a takedown or pick something up */
  tryUse(player) {
    const m = this.active;
    if (m && m.onUse && m.onUse()) return true;
    const s = this.startMarker();
    if (s && this.near(s.x, s.z, 4) && this.cooldown <= 0) { this.begin(this.done); return true; }
    return false;
  }
  nearPrompt(player) {
    const m = this.active;
    if (m && m.prompt) return m.prompt;
    const s = this.startMarker();
    if (s && this.near(s.x, s.z, 4)) return `Start "${s.label}"`;
    return null;
  }
  /** replay a finished job from the phone */
  replay(i) {
    if (this.active || i >= this.done) return;
    const def = STORY[i];
    if (!this.begin(i, 0, true)) return;
    if (!this.near(def.at.x, def.at.z, 60)) {
      // most jobs expect you at the start point
      const m = this.active;
      this.cleanup(); this.active = null;
      this.warp(def.at.x, def.at.z + 2, Math.PI);
      this.begin(i, 0, true);
      if (!this.active) this.active = m;
    }
  }
  onShot(hit) {
    const m = this.active;
    if (!m || !m.stats) return;
    m.stats.shots++;
    if (hit && (hit.ped || hit.vehicle) && hit.ped !== this.pl.ped) m.stats.hits++;
    if (m.onShotFn) m.onShotFn(hit);
  }

  update(dt) {
    this.cooldown -= dt;
    const g = this.g;
    const s = this.startMarker();
    // drive into a start marker to begin
    if (s && this.cooldown <= 0 && this.near(s.x, s.z, 3.2) && this.pl.vehicle && this.pl.vehicle.speed < 3) this.begin(this.done);
    const m = this.active;
    if (!m) return;
    if (g.cine.active) return; // the world waits while a scene plays
    m.t += dt; m.total += dt;
    if (m.stats) {
      const hp = this.pl.ped.hp + (this.pl.armor || 0);
      if (hp < m.lastHp) m.stats.dmg += m.lastHp - hp;
      m.lastHp = hp;
      if (g.police.heat > 0) m.stats.heat = true;
    }
    for (const q of this.partners) if (q.dead) return this.fail(`${q.name} went down`);
    if (m.def.id === 'courier') this.courierUpdate(m, dt);
    else this[m.def.id + 'Update'](m, dt);
    if (this.active !== m) return;
    // hostile cars ram the player
    for (const v of this.spawned) {
      if (!(v instanceof Vehicle) || !v.ai || !v.ai.chase || v.destroyed || v.driver !== 'npc') continue;
      const pl = this.pl, t = pl.vehicle ? pl.vehicle.phys : { vx: pl.ped.vel.x, vz: pl.ped.vel.z };
      pursue(v, pl.x, pl.z, t.vx, t.vz, dt, { ram: true });
      // a crewman leans out and shoots
      if (v.hp > 0 && Math.hypot(v.x - pl.x, v.z - pl.z) < 32) {
        v.ai.gunT = (v.ai.gunT ?? 2) - dt;
        if (v.ai.gunT <= 0) { v.ai.gunT = 1.4 + this.rng() * 1.6; g.combat.npcShoot({ x: v.x, z: v.z, h: Math.atan2(pl.x - v.x, pl.z - v.z), pos: { y: (v.y || 0) - 0.3 } }, pl, 0.55); }
      }
    }
  }

  /** the current objective as a marker {x,z,y,label,kind} */
  objective() {
    const m = this.active;
    return m ? m.marker || null : null;
  }
  setObj(m, text, marker) {
    m.marker = marker || null;
    this.g.hud.objective(text);
  }

  // ---------- hostile people (called from the ped manager) ----------
  hostileThink(p, dt) {
    const g = this.g, pl = this.pl;
    if (p.state === 'fall') return;
    const dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz) || 1;
    const a = p.ai;
    const sees = d < 34 && !g.world.segmentBlocked(p.x, p.z, pl.x, pl.z, 1.5);
    // sometimes they turn on a partner who is closer
    let tgt = null;
    for (const q of this.partners) if (!q.dead && !q.riding) { const dq = Math.hypot(q.x - p.x, q.z - p.z); if (dq < d * 0.7 && dq < 25) tgt = q; }
    if (a.armed && sees && d > 3.5 && !g.inInterior) {
      p.state = 'aim';
      p.move(dt, g.world, 0, 0);
      p.face(tgt ? tgt.x - p.x : dx, tgt ? tgt.z - p.z : dz, dt, 10);
      a.shootT -= dt;
      if (a.shootT <= 0) {
        a.shootT = (a.boss ? 0.45 : 0.9) + this.rng() * 1.2;
        if (tgt && this.rng() < 0.6) { if (this.rng() < 0.35) tgt.hurt(6, p.x, p.z, 0); g.combat.shootAt(p, tgt, 0.1, 0); }
        else g.combat.npcShoot(p, pl, a.acc || 1);
        g.crimeAt(p.x, p.z, 0, 'shots', 40);
      }
      return;
    }
    if (d > 1.2) {
      p.state = 'run';
      const sp = d > 8 ? 5.4 : 3.6;
      p.move(dt, g.world, dx / d * sp, dz / d * sp, 8);
      p.face(dx, dz, dt, 9);
    } else {
      p.face(dx, dz, dt, 12);
      p.move(dt, g.world, 0, 0);
      a.hitT = (a.hitT || 0) - dt;
      if (a.hitT <= 0) { a.hitT = 1; p.state = 'punch'; p.punchT = 0.5; if (!pl.vehicle) pl.hurt(8, p.x, p.z, 2.5); g.audio.punch(); }
    }
  }

  // =========== 1. Homecoming ===========
  homecomingStart(m, cp) {
    const g = this.g;
    m.data.teo = this.contact(-191.5, 80, -Math.PI / 2, TEO);
    if (cp >= 1) {
      m.data.car = this.warp(-178, 80, -Math.PI / 2, 'solano', { color: 0x2f6f8f, tag: "Teo's Solano" });
      this.homecomingPickup(m);
      return;
    }
    m.data.car = this.car('solano', GARAGE.x, GARAGE.z + 8, 0, { color: 0x2f6f8f, tag: "Teo's Solano" });
    const pl = this.pl.ped;
    this.scene([
      establish(pl.x, pl.z, 16, 34, -2.2, -1.4, 4.2, ['', 'Palmetto Heights. Eleven years since Rae Calder left Marisol Bay.']),
      { cam: [pl.x + 2.2, pl.pos.y + 1.6, pl.z + 2.6], camTo: [pl.x + 1.6, pl.pos.y + 1.55, pl.z + 2], look: [pl.x, pl.pos.y + 1.5, pl.z], dur: 3.6, line: ['Teo', '(phone) Rae! Tell me you actually landed this time.'], fn: () => { pl.state = 'phone'; } },
      { cam: [pl.x - 2, pl.pos.y + 1.7, pl.z + 2.4], look: [pl.x, pl.pos.y + 1.5, pl.z], dur: 3.4, line: ['Rae', "I'm here. Standing on the corner like a tourist."] },
      { cam: [pl.x + 2.2, pl.pos.y + 1.6, pl.z + 2.6], look: [pl.x, pl.pos.y + 1.5, pl.z], dur: 4.4, line: ['Teo', "(phone) My Solano's done at Tide's Garage. Bring it to me on Reyes Ave and we'll catch up."], fn: () => { pl.state = 'idle'; } },
    ], () => this.setObj(m, "Get Teo's Solano from Tide's Garage", { x: GARAGE.x, z: GARAGE.z + 8, kind: 'car' }));
  }
  homecomingPickup(m) {
    const teo = m.data.teo, c = m.data.car;
    m.step = 2; m.t = 0;
    this.pl.hasPistol = true; this.pl.ammo = Math.max(this.pl.ammo, 48);
    // Teo is now a partner who gets in and talks on the drive
    const tx = teo.x, tz = teo.z;
    this.g.pedsMgr.remove(teo); this.spawned.splice(this.spawned.indexOf(teo), 1);
    const p = this.partner(TEO, 'Teo', tx, tz, -Math.PI / 2);
    m.data.teo = p;
    this.follow(p);
    this.g.hud.toast('Pistol +48 rounds. X switches weapon');
    this.setObj(m, 'Wait for Teo to get in, then drive to the Precinct gun range on Mangrove St', { x: -72, z: 196, kind: 'drop' });
    m.data.talk = [[6, 'Teo', "So. Eleven years. You look like Chicago chewed you up."], [12, 'Rae', "It did. Dad's yard still standing?"], [18, 'Teo', 'Barely. Dez Navarro wants the whole waterfront. The Gilt Line crew leans on everyone.'], [26, 'Teo', "That pistol's for you. Range officer owes me, so learn which end goes bang."], [34, 'Rae', "I know which end goes bang, Teo."]];
    m.data.ti = 0;
    if (c) c.locked = false;
  }
  homecomingUpdate(m, dt) {
    const c = m.data.car, pl = this.pl, g = this.g;
    if (c.destroyed) return this.fail("Teo's car was wrecked");
    if (m.step === 0) {
      m.marker = { x: c.x, z: c.z, kind: 'car' };
      if (pl.vehicle === c) { m.step = 1; this.setObj(m, 'Drive it to Teo on Reyes Ave', { x: -184, z: 80, kind: 'drop' }); }
    } else if (m.step === 1) {
      if (pl.vehicle !== c) { this.setObj(m, "Get back in Teo's Solano", { x: c.x, z: c.z, kind: 'car' }); m.step = 0; return; }
      if (this.near(-184, 80, 7) && c.speed < 2) {
        const teo = m.data.teo;
        m.step = 9;
        this.scene([
          shoulderShot(pl.ped, teo, ['Teo', 'Not a scratch on her. Look at you, all grown up and on time.'], 3.6, 1),
          { cam: [c.x + 3, 1.4, c.z - 3], look: [c.x, 1.1, c.z], dur: 3.2, line: ['Rae', 'Get in. You can buy me lunch with what you owe me.'] },
          shoulderShot(pl.ped, teo, ['Teo', 'First, a present. Dez has people asking where you are.'], 3.6, -1),
        ], () => { this.checkpoint(m, 1); this.homecomingPickup(m); });
      }
    } else if (m.step === 2) {
      if (pl.vehicle !== c) { g.hud.objective("Get back in Teo's Solano"); m.marker = { x: c.x, z: c.z, kind: 'car' }; return; }
      if (!m.data.teo.riding) { g.hud.objective('Wait for Teo to get in'); return; }
      m.data.rideT = (m.data.rideT || 0) + dt;
      const L = m.data.talk[m.data.ti];
      if (L && m.data.rideT > L[0]) { g.hud.subtitle(L[1], L[2]); m.data.ti++; }
      g.hud.objective('Drive Teo to the gun range on Mangrove St');
      m.marker = { x: -72, z: 196, kind: 'drop' };
      if (this.near(-72, 196, 8) && c.speed < 2) {
        m.step = 3; m.t = 0;
        pl.exit(false);
        // three paper targets at the range
        m.data.targets = [];
        for (let k = 0; k < 3; k++) {
          const t = this.crew(-60 + k * 5, 206 + k * 2, false, { ...CREW(this.rng), shirt: 0xf0e6d0 });
          t.role = 'gilt'; t.hp = 30; t.ai = { kind: 'custom', fn: (q, ddt) => { q.state = 'idle'; q.move(ddt, g.world, 0, 0); q.h = Math.PI; } };
          m.data.targets.push(t);
        }
        this.setObj(m, 'Shoot the three practice dummies. Hold R to aim, click to fire', null);
        m.data.teo.ai.follow = false; m.data.teo.ai.anim = 'idle'; m.data.teo.ai.faceP = true;
      }
    } else if (m.step === 3) {
      const left = m.data.targets.filter((t) => !t.dead);
      g.hud.objective(`Shoot the practice dummies (${left.length} left). Hold R to aim, click to fire`);
      m.marker = left[0] ? { x: left[0].x, z: left[0].z, kind: 'target' } : null;
      if (!left.length && m.t > 1) {
        m.step = 4; m.t = 0;
        this.say([['Teo', "Okay, okay. You haven't lost it."], ['Teo', "Come by Tide's Garage when you want real work. I'll be around."]]);
        this.setObj(m, '', null);
      }
    } else if (m.step === 4 && m.t > 5) this.complete();
  }

  // =========== 2. Window Shopping ===========
  windowStart(m, cp) {
    const g = this.g;
    const KEYBOX = { x: 404, z: -110 };
    m.data.keybox = KEYBOX;
    if (cp >= 1) {
      m.data.car = this.warp(413.8, -128, 0, 'vantera', { color: 0xb3121c, tag: 'red Vantera' });
      m.step = 3;
      this.setObj(m, 'Take the Vantera to Ruiz Auto Body to pull the tracker', { x: 300 - 9, z: -228, kind: 'drop' });
      return;
    }
    m.data.car = this.car('vantera', 413.8, -128, 0, { color: 0xb3121c, locked: true, tag: 'red Vantera' });
    m.data.valet = this.contact(KEYBOX.x + 1.2, KEYBOX.z + 1.5, Math.PI, { ...CREW(this.rng), shirt: 0x7a1f2b, pants: 0x111111, cap: 0 }, 'idle');
    const teo = this.contact(GARAGE.x + 2, GARAGE.z - 12, Math.PI, TEO, 'talk');
    const pl = this.pl.ped;
    this.scene([
      shoulderShot(pl, teo, ['Teo', 'A guest at the Coquina Grand leaves a red Vantera with the valet every night.'], 4),
      shoulderShot(teo, pl, ['Rae', 'And you want me to ask nicely for the keys.'], 3, -1),
      shoulderShot(pl, teo, ['Teo', "Keys hang in the valet box. Wait till he turns his back. Then get it to Ruiz to pull the tracker before it comes here."], 5.2),
      establish(413, -128, 18, 46, 0.4, 1.1, 4, ['', 'The Coquina Grand, Ocean Blvd.']),
    ], () => { teo.ai.anim = 'phone'; this.setObj(m, 'Go to the valet stand at the Coquina Grand', { x: KEYBOX.x, z: KEYBOX.z, kind: 'drop' }); });
  }
  windowUpdate(m, dt) {
    const c = m.data.car, pl = this.pl, g = this.g, heat = g.police.heat;
    if (c.destroyed) return this.fail('The Vantera was wrecked');
    const KB = m.data.keybox;
    if (m.step === 0) {
      // the valet paces and looks around; take the keys while he faces away
      const v = m.data.valet;
      v.ai.t = (v.ai.t || 0) + dt;
      const look = Math.sin(v.ai.t * 0.55) > 0.1; // facing the box half the time
      v.h = look ? Math.atan2(KB.x - v.x, KB.z - v.z) : Math.atan2(0, 1) + Math.PI * 0.95;
      v.ai.anim = look ? 'idle' : 'phone';
      if (this.near(KB.x, KB.z, 2.2) && !pl.vehicle) {
        m.prompt = look ? 'The valet is watching' : 'Take the keys';
        m.onUse = () => {
          if (look) { m.stats.spotted = true; g.hud.callout('Valet', 'Hey! Those are guest keys!', 'shout'); g.crimeAt(pl.x, pl.z, 1, 'theft', 20, true); }
          m.step = 1; m.prompt = null; m.onUse = null; c.locked = false; g.audio.click();
          this.setObj(m, 'Get in the red Vantera', { x: c.x, z: c.z, kind: 'car' });
          return true;
        };
        g.hud.suspicion(look ? 0.8 : 0.1, look ? 'Valet is watching' : 'Valet looks away');
      } else { m.prompt = null; m.onUse = null; g.hud.suspicion(this.near(KB.x, KB.z, 12) ? (look ? 0.4 : 0.05) : null, 'Valet'); }
      m.marker = { x: KB.x, z: KB.z, kind: 'drop' };
    } else if (m.step === 1) {
      g.hud.suspicion(null);
      m.marker = { x: c.x, z: c.z, kind: 'car' };
      if (pl.vehicle === c) { m.step = 2; this.checkpoint(m, 1); this.setObj(m, 'Take the Vantera to Ruiz Auto Body to pull the tracker', { x: 291, z: -228, kind: 'drop' }); this.say([['Teo', '(phone) That car has a tracker. Ruiz will pull it, he knows you are coming.']]); }
    } else if (m.step === 2 || m.step === 3) {
      if (pl.vehicle !== c) { g.hud.objective('Get back in the Vantera'); m.marker = { x: c.x, z: c.z, kind: 'car' }; return; }
      m.step = 2;
      m.marker = { x: 291, z: -228, kind: 'drop' };
      g.hud.objective(heat > 0 ? 'Lose the police, then go to Ruiz Auto Body' : 'Take the Vantera to Ruiz Auto Body');
      if (this.near(291, -228, 7) && c.speed < 2 && heat === 0) {
        m.step = 4; m.t = 0;
        g.hud.progress('Pulling the tracker', 0);
      }
    } else if (m.step === 4) {
      g.hud.progress('Pulling the tracker', m.t / 4);
      if (pl.vehicle !== c || c.speed > 2) { m.step = 2; g.hud.progress(null); return; }
      if (m.t > 4) { g.hud.progress(null); m.step = 5; this.setObj(m, "Bring the Vantera to Tide's Garage", { x: GARAGE.x, z: GARAGE.z, kind: 'drop' }); g.hud.toast('Tracker pulled'); }
    } else if (m.step === 5) {
      if (pl.vehicle !== c) { g.hud.objective('Get back in the Vantera'); m.marker = { x: c.x, z: c.z, kind: 'car' }; return; }
      m.marker = { x: GARAGE.x, z: GARAGE.z, kind: 'drop' };
      g.hud.objective(heat > 0 ? 'Lose the police before you bring it in' : "Bring the Vantera to Tide's Garage");
      if (this.near(GARAGE.x, GARAGE.z, 7) && heat === 0 && c.speed < 2) {
        m.step = 6; m.t = 0;
        pl.exit(false);
        this.say([['Teo', c.hp > 70 ? "Clean. The buyer's going to love it." : "It's dented, but it'll sell."]]);
      }
    } else if (m.step === 6 && m.t > 3) this.complete();
  }

  // =========== 3. Express Lane ===========
  expressStart(m, cp) {
    const g = this.g, pl = this.pl.ped;
    if (cp >= 1) {
      const v = this.warp(405, 470, Math.PI, 'vantera', { color: 0x272a30 });
      m.data.car = v;
      this.expressGo(m);
      return;
    }
    const gigi = this.contact(GARAGE.x + 3, GARAGE.z - 12, Math.PI, GIGI, 'talk');
    this.scene([
      shoulderShot(pl, gigi, ['Gigi', "You're Teo's cousin. I'm Gigi Okafor. I need a driver who doesn't panic."], 4),
      shoulderShot(gigi, pl, ['Rae', "Depends what I'm driving away from."], 2.8, -1),
      shoulderShot(pl, gigi, ['Gigi', 'Harborline Savings. Two of mine walk out with Gilt Line money. You get us clear and back to the Driftwood Motor Inn.'], 5.2),
      shoulderShot(pl, gigi, ['Gigi', "Bring something quick. The police will be on you in a minute, and they'll set roadblocks."], 4.4),
    ], () => { gigi.ai.anim = 'phone'; this.setObj(m, 'Get a fast car and drive to Harborline Savings', { x: 413.8, z: 480, kind: 'drop' }); });
  }
  expressGo(m) {
    const g = this.g, pl = this.pl;
    m.step = 2; m.t = 0;
    m.data.a = this.partner(MASKED(this.rng), 'Moss', pl.x, pl.z); m.data.b = this.partner(MASKED(this.rng), 'Kit', pl.x, pl.z);
    for (const q of [m.data.a, m.data.b]) { q.ai.follow = true; q.ai.acc = 0.35; this.ride(q, m.data.car); }
    m.data.goT = m.total;
    g.police.lastType = 'heist';
    g.police.crime(3, pl.x, pl.z, true);
    g.audio.alarm(true);
    setTimeout(() => g.audio.alarm(false), 7000);
    this.say([['Moss', 'Go, go, go!'], ['Kit', "Cops'll box the main roads. Take the side streets!"]]);
    this.setObj(m, 'Lose the police', null);
  }
  expressUpdate(m) {
    const pl = this.pl, g = this.g;
    if (m.step === 0) {
      if (!pl.vehicle) g.hud.objective('Get a car');
      else if (pl.vehicle.water || pl.vehicle.model.bike) g.hud.objective('You need a car with room for two');
      else g.hud.objective('Drive to Harborline Savings');
      m.marker = { x: 413.8, z: 480, kind: 'drop' };
      if (pl.vehicle && !pl.vehicle.water && !pl.vehicle.model.bike && this.near(413.8, 480, 7) && pl.vehicle.speed < 2) {
        m.step = 1; m.t = 0; m.data.car = pl.vehicle; pl.vehicle.persistent = true;
        const v = pl.vehicle;
        const bank = { x: 398, z: 480 };
        const a = this.crew(bank.x - 6, bank.z - 2, false, MASKED(this.rng)), b = this.crew(bank.x - 6, bank.z + 2, false, MASKED(this.rng));
        for (const p of [a, b]) p.ai = { kind: 'custom', fn: (q, dt) => { const dx = v.x - q.x, dz = v.z - q.z, d = Math.hypot(dx, dz); q.state = 'run'; if (d > 2.2) { q.move(dt, g.world, dx / d * 5.4, dz / d * 5.4); q.face(dx, dz, dt); } else { q.model.group.visible = false; q.move(dt, g.world, 0, 0); } } };
        m.data.runners = [a, b];
        g.audio.alarm(true);
        this.scene([
          { cam: [bank.x + 6, 2.2, bank.z + 9], look: [bank.x - 4, 1.4, bank.z], dur: 3.4, line: ['', 'Harborline Savings. The alarm goes off.'] },
          { cam: [v.x + Math.sin(v.h) * 6, 1.6, v.z + Math.cos(v.h) * 6], look: [v.x, 1, v.z], dur: 3.2, line: ['Gigi', '(radio) They are out. Do not leave without them.'] },
        ], () => this.setObj(m, 'Wait for the crew', null));
      }
    } else if (m.step === 1) {
      if (!pl.vehicle) return this.fail('You left the crew behind');
      if (m.t > 5) {
        for (const p of m.data.runners) { this.g.pedsMgr.remove(p); this.spawned.splice(this.spawned.indexOf(p), 1); }
        this.checkpoint(m, 1);
        this.expressGo(m);
      }
    } else if (m.step === 2) {
      if (m.data.car.destroyed) return this.fail('The getaway car was wrecked');
      if (pl.vehicle !== m.data.car) { g.hud.objective('Get back in the getaway car'); m.marker = { x: m.data.car.x, z: m.data.car.z, kind: 'car' }; return; }
      if (g.police.heat === 0) {
        m.data.lostT = m.total - m.data.goT;
        m.step = 3;
        this.say([['Kit', 'We lost them. Nice.'], ['Moss', 'Driftwood Motor Inn. Gigi is waiting.']]);
        this.setObj(m, 'Drop the crew at the Driftwood Motor Inn', { x: MOTEL.x, z: MOTEL.z, kind: 'drop' });
      } else { g.hud.objective(g.police.blocks.length ? 'Lose the police. Watch for roadblocks' : 'Lose the police'); m.marker = null; }
    } else if (m.step === 3) {
      if (m.data.car.destroyed) return this.fail('The getaway car was wrecked');
      if (g.police.heat > 0) { m.step = 2; return; }
      if (pl.vehicle !== m.data.car) { g.hud.objective('Get back in the getaway car'); m.marker = { x: m.data.car.x, z: m.data.car.z, kind: 'car' }; return; }
      m.marker = { x: MOTEL.x, z: MOTEL.z, kind: 'drop' };
      if (this.near(MOTEL.x, MOTEL.z, 7) && pl.vehicle && pl.vehicle.speed < 2) {
        m.step = 4; m.t = 0;
        for (const q of [m.data.a, m.data.b]) this.dismount(q);
        for (const q of [m.data.a, m.data.b]) { q.ai.follow = false; q.ai.anim = 'idle'; }
        this.say([['Gigi', "Smooth. You've got a feel for this town."], ['Gigi', "Your cut's in your account. I'll call."]]);
      }
    } else if (m.step === 4 && m.t > 4) this.complete();
  }

  // =========== 4. Quiet Hours (stealth) ===========
  quietStart(m, cp) {
    const g = this.g;
    const routes = [
      [[-450, -392], [-450, -325], [-445, -325], [-445, -392]],
      [[-525, -369], [-455, -369]],
      [[-455, -347], [-525, -347]],
      [[-530, -392], [-480, -392]],
      [[-512, -320], [-512, -404]],
    ];
    m.data.guards = routes.map((r, k) => {
      const p = this.crew(r[0][0], r[0][1], true);
      p.ai = { kind: 'custom', fn: (q, dt) => this.guardThink(m, q, dt), route: r, wi: 1, pause: 0, acc: 0.9, shootT: 1.2 };
      p.hp = 90;
      p.cone = this.cone(16);
      return p;
    });
    m.data.sus = 0;
    if (cp >= 1) {
      m.data.got = true;
      this.warp(LEDGER.x + 2, LEDGER.z + 3, 0);
      m.step = 2;
      this.setObj(m, 'Get out of the yard', { x: YARD.x + 10, z: YARD.z, kind: 'drop' });
      return;
    }
    const gigi = this.contact(MOTEL.x + 2, MOTEL.z - 2, Math.PI, GIGI, 'talk');
    const pl = this.pl.ped;
    this.scene([
      shoulderShot(pl, gigi, ['Gigi', "Dez keeps a ledger: who he pays at the port, who owes him. It sits in the site office at his container yard."], 5),
      shoulderShot(gigi, pl, ['Rae', 'Guards?'], 2, -1),
      shoulderShot(pl, gigi, ['Gigi', "Five, with guns. If they see you, it gets loud and Dez moves the ledger. Stay out of their sight, come up behind them, and put them to sleep."], 6),
      establish(-485, -360, 26, 70, 2.4, 3.1, 4.5, ['', "Gilt Line container yard, Foundry Ave. Midnight shift."]),
    ], () => { gigi.ai.anim = 'phone'; this.setObj(m, 'Go to the Gilt Line container yard', { x: YARD.x + 6, z: YARD.z, kind: 'drop' }); });
  }
  cone(r) {
    const grp = new THREE.Group();
    const geo = new THREE.CircleGeometry(r, 18, -Math.PI / 2 - 0.5, 1.0);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.16, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.08;
    grp.add(mesh);
    grp.visible = false;
    this.g.scene.add(grp);
    this.cones.push(grp);
    return grp;
  }
  /** can guard q see the player? 0 (no) to 1 (close, in plain view) */
  guardSees(q) {
    const g = this.g, pl = this.pl;
    if (q.dead || q.out) return 0;
    const dx = pl.x - q.x, dz = pl.z - q.z, d = Math.hypot(dx, dz);
    const range = g.env && g.env.night > 0.5 ? 13 : 17;
    if (d > range) return d < 2.5 ? 0.6 : 0; // they hear you if you bump into them
    const fx = Math.sin(q.h), fz = Math.cos(q.h);
    const dot = (dx * fx + dz * fz) / (d || 1);
    if (dot < 0.86 && d > 2.5) return 0;
    if (g.world.segmentBlocked(q.x, q.z, pl.x, pl.z, 1.4)) return 0;
    const moving = pl.vehicle ? 1 : pl.ped.speedNow > 4 ? 1.6 : pl.ped.speedNow > 2 ? 1 : 0.55;
    return clamp((1 - d / range) * 1.6 + 0.25, 0, 1) * moving;
  }
  guardThink(m, q, dt) {
    const g = this.g;
    if (q.out) { q.state = 'lie'; q.move(dt, g.world, 0, 0); return; }
    const a = q.ai;
    // patrol the route, pausing at each end to look around
    if (a.pause > 0) {
      a.pause -= dt; q.state = 'idle'; q.move(dt, g.world, 0, 0);
      q.h += Math.sin(a.pause * 1.3) * dt * 0.9;
    } else {
      const [tx, tz] = a.route[a.wi];
      const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz);
      if (d < 0.8) { a.wi = (a.wi + 1) % a.route.length; a.pause = 1.5 + this.rng() * 2.5; }
      else { q.state = 'walk'; q.move(dt, g.world, dx / d * 1.25, dz / d * 1.25, 6); q.face(dx, dz, dt, 4); }
    }
    // investigate: turn toward the player when suspicious
    if (a.sus > 0.35) { const pl = this.pl; q.face(pl.x - q.x, pl.z - q.z, dt, 2.5); }
  }
  quietAlarm(m) {
    const g = this.g;
    if (m.data.loud) return;
    m.data.loud = true;
    m.stats.spotted = true;
    g.hud.suspicion(null);
    g.hud.callout('Gilt Line guard', 'Intruder! In the yard!', 'shout');
    for (const q of m.data.guards) if (!q.out && !q.dead) { q.ai = { kind: 'hostile', armed: true, shootT: 0.8 + this.rng(), acc: 0.9 }; if (q.cone) q.cone.visible = false; }
    // two more come running from the gate
    for (let k = 0; k < 2; k++) m.data.guards.push(this.crew(YARD.x - 4, YARD.z + 30 + k * 3, true));
    g.audio.alarm(true);
    setTimeout(() => g.audio.alarm(false), 5000);
  }
  quietUpdate(m, dt) {
    const g = this.g, pl = this.pl;
    // vision cones, suspicion and takedowns
    let top = 0, topQ = null;
    for (const q of m.data.guards) {
      if (q.cone) {
        const show = !m.data.loud && !q.out && !q.dead && Math.hypot(q.x - pl.x, q.z - pl.z) < 60;
        q.cone.visible = show;
        if (show) { q.cone.position.set(q.x, q.pos.y, q.z); q.cone.rotation.y = q.h; }
      }
      if (m.data.loud || q.out || q.dead || !q.ai.route) continue;
      const s = this.guardSees(q);
      q.ai.sus = clamp((q.ai.sus || 0) + (s > 0 ? s * dt * 1.25 : -dt * 0.25), 0, 1);
      if (q.cone) q.cone.children[0].material.color.setHex(q.ai.sus > 0.5 ? 0xff4b3e : q.ai.sus > 0.05 ? 0xffa23f : 0xffd23f);
      if (q.ai.sus > top) { top = q.ai.sus; topQ = q; }
    }
    if (!m.data.loud) {
      g.hud.suspicion(top > 0.02 ? top : this.near(-485, -360, 90) ? 0 : null, top > 0.6 ? 'They know something is wrong' : top > 0.02 ? 'A guard noticed something' : 'Unseen');
      if (top >= 1) this.quietAlarm(m);
      if (topQ && top > 0.5 && !m.data.hey) { m.data.hey = true; g.hud.callout('Gilt Line guard', pick(this.rng, ['Who is there?', 'Hey. Hello?', 'Did you hear that?']), 'shout'); }
      if (top < 0.2) m.data.hey = false;
      // takedown from behind
      let tq = null;
      for (const q of m.data.guards) {
        if (q.out || q.dead || pl.vehicle) continue;
        const dx = q.x - pl.x, dz = q.z - pl.z, d = Math.hypot(dx, dz);
        if (d > 1.9) continue;
        const behind = (dx * Math.sin(q.h) + dz * Math.cos(q.h)) / (d || 1) > 0.2;
        if (behind) tq = q;
      }
      if (tq) {
        m.prompt = 'Take down quietly';
        m.onUse = () => {
          tq.out = true; tq.state = 'fall'; tq.fallT = 99; tq.hurt(0, pl.x, pl.z, 2);
          tq.ai = { kind: 'custom', fn: (q, ddt) => { q.state = 'lie'; q.move(ddt, g.world, 0, 0); } };
          if (tq.cone) tq.cone.visible = false;
          pl.ped.state = 'punch'; g.audio.punch(); g.camRig.addShake(0.1);
          m.data.downs = (m.data.downs || 0) + 1;
          return true;
        };
      } else if (m.step !== 1 || !this.near(LEDGER.x, LEDGER.z, 2.2)) { m.prompt = null; m.onUse = null; }
    } else if (m.prompt === 'Take down quietly') { m.prompt = null; m.onUse = null; }
    // a gunshot from you is loud
    if (!m.onShotFn) m.onShotFn = () => this.quietAlarm(m);
    if (m.step === 0) {
      m.marker = { x: YARD.x + 6, z: YARD.z, kind: 'drop' };
      if (this.near(YARD.x + 6, YARD.z, 14)) {
        m.step = 1;
        if (pl.vehicle) g.hud.hint('Leave the car. On foot, walk (don\'t sprint) to stay quiet.');
        this.setObj(m, 'Find the ledger in the site office. Stay out of the guards\' sight', { x: LEDGER.x, z: LEDGER.z, kind: 'drop' });
      }
    } else if (m.step === 1) {
      m.marker = { x: LEDGER.x, z: LEDGER.z, kind: 'drop' };
      if (this.near(LEDGER.x, LEDGER.z, 2.2) && !pl.vehicle) {
        if (!m.prompt || m.prompt === 'Take the ledger') {
          m.prompt = 'Take the ledger';
          m.onUse = () => {
            m.data.got = true; m.prompt = null; m.onUse = null; m.step = 2;
            g.audio.click();
            this.checkpoint(m, 1);
            this.say([['Gigi', '(phone) Got it? Now walk out the way you came. Quietly.']]);
            this.setObj(m, 'Get out of the yard', { x: YARD.x + 10, z: YARD.z, kind: 'drop' });
            return true;
          };
        }
      }
    } else if (m.step === 2) {
      m.marker = { x: YARD.x + 10, z: YARD.z, kind: 'drop' };
      if (Math.hypot(pl.x - (-485), pl.z - (-360)) > 95) {
        m.step = 3;
        g.hud.suspicion(null);
        for (const c of this.cones) c.visible = false;
        this.setObj(m, g.police.heat > 0 ? 'Lose the police, then take the ledger to Gigi' : 'Take the ledger to Gigi at the Driftwood Motor Inn', { x: MOTEL.x, z: MOTEL.z, kind: 'drop' });
      }
    } else if (m.step === 3) {
      g.hud.suspicion(null);
      m.marker = { x: MOTEL.x, z: MOTEL.z, kind: 'drop' };
      g.hud.objective(g.police.heat > 0 ? 'Lose the police, then take the ledger to Gigi' : 'Take the ledger to Gigi at the Driftwood Motor Inn');
      if (this.near(MOTEL.x, MOTEL.z, 6) && g.police.heat === 0 && (!pl.vehicle || pl.vehicle.speed < 2)) {
        m.step = 4; m.t = 0;
        this.say([['Gigi', m.stats.spotted ? 'Loud, but you got it. Dez will know it was us.' : "Not a sound. Dez won't even know it's gone until Monday."], ['Gigi', 'Names, dates, a harbor clerk on the payroll. This is leverage.']]);
      }
    } else if (m.step === 4 && m.t > 5) this.complete();
  }

  // =========== 5. Gilt Edge ===========
  giltedgeStart(m, cp) {
    const g = this.g, pl = this.pl.ped;
    if (cp >= 1) {
      m.data.wreck = this.car('gilt', -300, 412, Math.PI / 2, { role: 'mission', color: 0xc9a227 });
      m.data.wreck.destroy(null);
      this.warp(-300, 398, Math.PI);
      m.data.stopT = 999;
      this.giltedgeCash(m);
      return;
    }
    const gigi = this.contact(MOTEL.x + 2, MOTEL.z - 2, Math.PI, GIGI, 'talk');
    this.scene([
      shoulderShot(pl, gigi, ['Gigi', "The ledger says Dez moves cash every Thursday in a gold Brute, from his club down to the Marina Row docks."], 5),
      shoulderShot(pl, gigi, ['Gigi', 'Stop it before it reaches the docks and take the bag. It has an escort, and it will not stop for anyone.'], 4.6),
      shoulderShot(gigi, pl, ['Rae', 'Then I will make it stop.'], 2.4, -1),
    ], () => {
      gigi.ai.anim = 'phone';
      m.data.brute = this.routeCar('gilt', { x: -300, z: -420 }, PLACES.docks, { role: 'hostile', color: 0xc9a227, speed: 17, tag: 'Gilt Brute' });
      m.data.brute.ai.chase = false;
      m.data.brute.hp = 140;
      this.setObj(m, 'Stop the Gilt Brute', { x: m.data.brute.x, z: m.data.brute.z, kind: 'target' });
    });
  }
  giltedgeCash(m) {
    const w = m.data.wreck;
    m.step = 1; m.t = 0;
    m.data.bag = { x: w.x + Math.cos(w.h) * 2.4, z: w.z - Math.sin(w.h) * 2.4 };
    this.setObj(m, 'Grab the cash bag from the Brute', { x: m.data.bag.x, z: m.data.bag.z, kind: 'drop' });
  }
  giltedgeUpdate(m, dt) {
    const g = this.g, pl = this.pl;
    if (m.step === 0) {
      const v = m.data.brute;
      if (!v) return;
      if (v.destroyed || v.hp < 6 || v.driver !== 'npc') {
        m.data.stopT = m.total;
        if (!v.destroyed) v.destroy(g.effects);
        m.data.wreck = v;
        this.say([['Gigi', '(phone) The Brute is down. Get that bag before the escort comes back around.']]);
        this.checkpoint(m, 1);
        this.giltedgeCash(m);
        return;
      }
      m.marker = { x: v.x, z: v.z, kind: 'target' };
      if (Math.hypot(v.x - pl.x, v.z - pl.z) < 45) v.ai.speedLimit = 24;
      if (v.ai.route && v.ai.route.length === 0 && Math.hypot(v.x - v.ai.goal.x, v.z - v.ai.goal.z) < 30) return this.fail('The Brute made it to the docks');
      if (!m.data.escort && m.t > 4) { const e = this.routeCar('gilt', { x: v.x - 60, z: v.z }, PLACES.docks, { role: 'hostile', color: 0x1b1b1b, speed: 17 }); e.ai.chase = false; e.hp = 90; m.data.escort = e; }
      if (m.data.escort && !m.data.escort.ai.chase && Math.hypot(m.data.escort.x - pl.x, m.data.escort.z - pl.z) < 50) m.data.escort.ai.chase = true;
      for (const c of [v, m.data.escort]) if (c && !c.ai.chase && c.driver === 'npc' && !c.destroyed) driveTo(g, c, dt);
    } else if (m.step === 1) {
      const b = m.data.bag;
      m.marker = { x: b.x, z: b.z, kind: 'drop' };
      if (this.near(b.x, b.z, 2.4) && !pl.vehicle) {
        m.data.hold = (m.data.hold || 0) + dt;
        g.hud.progress('Grabbing the bag', m.data.hold / 1.5);
        if (m.data.hold > 1.5) {
          g.hud.progress(null);
          m.step = 2; m.t = 0;
          // Dez's people arrive
          const w = m.data.wreck;
          m.data.c1 = this.chaser(w.x + 70, w.z, -Math.PI / 2);
          m.data.c2 = this.chaser(w.x - 70, w.z, Math.PI / 2);
          g.hud.callout('Gigi', '(phone) Two Gilt cars are coming for that bag. Get out of there.', 'radio');
          this.setObj(m, 'Get the bag to Gigi at the Driftwood Motor Inn', { x: MOTEL.x, z: MOTEL.z, kind: 'drop' });
        }
      } else if (m.data.hold) { m.data.hold = 0; g.hud.progress(null); }
    } else if (m.step === 2) {
      m.marker = { x: MOTEL.x, z: MOTEL.z, kind: 'drop' };
      g.hud.objective(g.police.heat > 0 ? 'Lose the police, then bring the bag to Gigi' : 'Get the bag to Gigi at the Driftwood Motor Inn');
      if (this.near(MOTEL.x, MOTEL.z, 7) && g.police.heat === 0 && (!pl.vehicle || pl.vehicle.speed < 2)) {
        m.step = 3; m.t = 0;
        for (const c of [m.data.c1, m.data.c2]) if (c) c.ai.chase = false;
        this.say([['Gigi', "That's Dez's payroll. His people won't get paid this week."], ['Gigi', 'Now he knows someone is coming for him.']]);
      }
    } else if (m.step === 3 && m.t > 4) this.complete();
  }

  // =========== 6. Low Tide ===========
  lowtideStart(m, cp) {
    const g = this.g;
    const teo = this.partner(TEO, 'Teo', -186, 228, Math.PI);
    m.data.teo = teo;
    if (cp >= 1) {
      this.warp(-189, 238, Math.PI);
      const c = this.car('solano', -176, 238, Math.PI, { color: 0x2f6f8f, tag: "Teo's Solano" });
      c.locked = false;
      this.lowtideRun(m);
      return;
    }
    const pl = this.pl.ped;
    this.scene([
      shoulderShot(pl, teo, ['Teo', "Dad's deed to the boatyard is in a box at Old Quarter Records. With the ledger out, Dez wants it more than ever."], 5),
      shoulderShot(pl, teo, ['Teo', "I'll cover the door. You sign for it, then we run it out to Calder Boatyard on Keel Key."], 4.5),
      shoulderShot(teo, pl, ['Rae', 'And if they follow us?'], 2.2, -1),
      shoulderShot(pl, teo, ['Teo', "Then you drive, and I'll shoot."], 2.8),
    ], () => { teo.ai.anim = 'phone'; teo.ai.faceP = true; this.setObj(m, 'Sign for the deed at Old Quarter Records', { x: -189, z: 236, kind: 'drop' }); });
  }
  lowtideRun(m) {
    const g = this.g;
    m.step = 1; m.t = 0; m.data.limit = 150;
    this.follow(m.data.teo);
    this.setObj(m, 'Get the deed to Calder Boatyard', { x: 845, z: -420, kind: 'drop' });
    this.say([['Teo', 'Two Gilt cars just turned onto the street. Get us a car and go!']]);
    m.data.c1 = this.chaser(-120, 300.5 + 3.5, -Math.PI / 2);
    m.data.c2 = this.chaser(-250, 176.5, Math.PI / 2);
  }
  lowtideUpdate(m, dt) {
    const pl = this.pl, g = this.g;
    if (m.step === 0) {
      if (this.near(-189, 236, 2.6) && !pl.vehicle) {
        m.data.hold = (m.data.hold || 0) + dt;
        g.hud.progress('Signing for the deed', m.data.hold / 2.5);
        if (m.data.hold > 2.5) { g.hud.progress(null); this.checkpoint(m, 1); this.lowtideRun(m); }
      } else if (m.data.hold) { m.data.hold = 0; g.hud.progress(null); }
    } else if (m.step === 1) {
      const left = m.data.limit - m.t;
      g.hud.timer(left);
      if (left <= 0) { g.hud.timer(null); return this.fail('Gilt Line got to the yard first'); }
      if (pl.vehicle && !m.data.teo.riding) g.hud.objective('Wait for Teo to get in');
      else g.hud.objective('Get the deed to Calder Boatyard');
      if (this.near(845, -420, 9)) {
        if (!m.data.teo.riding && Math.hypot(m.data.teo.x - pl.x, m.data.teo.z - pl.z) > 25) { g.hud.objective('Teo has the other copy. Wait for him'); return; }
        g.hud.timer(null);
        m.data.spare = Math.floor(left);
        this.say([['Teo', "The yard's ours. Dad would be proud."], ['Teo', 'Dez will not take this sitting down. Get some sleep.']]);
        m.step = 2; m.t = 0;
        for (const c of [m.data.c1, m.data.c2]) if (c) c.ai.chase = false;
      }
    } else if (m.t > 4) this.complete();
  }

  // =========== 7. Bad Paper (foot chase) ===========
  badpaperStart(m, cp) {
    const g = this.g, pl = this.pl.ped;
    const gigi = this.contact(MOTEL.x + 2, MOTEL.z - 2, Math.PI, GIGI, 'talk');
    this.scene([
      shoulderShot(pl, gigi, ['Gigi', "One name in the ledger keeps coming up: Marlon Pike. Dez's accountant. He moves the money."], 4.6),
      shoulderShot(pl, gigi, ['Gigi', "He eats at the diner in the Hibiscus St strip mall every day at this time. I want his phone, and I want him scared, not hurt."], 5.4),
      shoulderShot(gigi, pl, ['Rae', 'Scared I can do.'], 2, -1),
    ], () => { gigi.ai.anim = 'phone'; this.setObj(m, 'Find Marlon Pike at the strip mall diner', { x: DINER.x, z: DINER.z, kind: 'target' }); });
    const pike = new Ped(g.scene, DINER.x, DINER.z, { look: PIKE, role: 'contact', h: 0, hp: 120 });
    pike.persistent = true; pike.name = 'Marlon Pike';
    pike.ai = { kind: 'custom', fn: (q, dt) => this.pikeThink(m, q, dt), mode: 'eat', run: 0, tired: 0 };
    g.pedsMgr.add(pike); this.spawned.push(pike);
    m.data.pike = pike;
  }
  pikeThink(m, q, dt) {
    const g = this.g, pl = this.pl, a = q.ai;
    if (q.state === 'fall' && a.mode !== 'caught') return;
    if (a.mode === 'eat') { q.state = 'phone'; q.move(dt, g.world, 0, 0); return; }
    if (a.mode === 'caught') { q.state = 'handsup'; q.move(dt, g.world, 0, 0); q.face(pl.x - q.x, pl.z - q.z, dt, 5); return; }
    // run: from intersection to intersection, always away from Rae
    const gr = g.graph;
    if (!a.goal || Math.hypot(a.goal.x - q.x, a.goal.z - q.z) < 3) {
      const n = nearestNode(gr, q.x, q.z);
      let best = null, bs = -1e9;
      for (const eid of n.edges) {
        const o = gr.nodes[otherEnd(gr.edges[eid], n.id)];
        const sc = Math.hypot(o.x - pl.x, o.z - pl.z) - Math.hypot(o.x - q.x, o.z - q.z) * 0.2 + this.rng() * 30;
        if (sc > bs) { bs = sc; best = o; }
      }
      // keep to the sidewalk corner rather than the middle of the junction
      a.goal = best ? { x: best.x + 8.5 * Math.sign(q.x - best.x || 1), z: best.z + 8.5 * Math.sign(q.z - best.z || 1) } : { x: q.x + 20, z: q.z };
      if (Math.hypot(n.x - q.x, n.z - q.z) > 14 && Math.hypot(n.x - pl.x, n.z - pl.z) > Math.hypot(n.x - q.x, n.z - q.z)) a.goal = { x: n.x + 8.5, z: n.z + 8.5 };
    }
    a.run += dt;
    if (a.tired > 0) a.tired -= dt;
    else if (a.run > 6.5 + this.rng() * 2) { a.run = 0; a.tired = 1.6; if (this.rng() < 0.4) g.hud.callout('Marlon Pike', pick(this.rng, ['Leave me alone!', "I don't know anything!", 'Help! Somebody!']), 'shout', 1.8); }
    const sp = a.tired > 0 ? 3.2 : 6.0;
    const dx = a.goal.x - q.x, dz = a.goal.z - q.z, d = Math.hypot(dx, dz) || 1;
    q.state = 'run';
    q.move(dt, g.world, dx / d * sp, dz / d * sp, 9);
    q.face(dx, dz, dt, 10);
  }
  badpaperUpdate(m, dt) {
    const g = this.g, pl = this.pl, q = m.data.pike;
    if (q.dead) return this.fail('Marlon Pike is dead. Gigi needed him alive');
    const d = Math.hypot(q.x - pl.x, q.z - pl.z);
    if (m.step === 0) {
      m.marker = { x: q.x, z: q.z, kind: 'target' };
      if (d < 16 || (d < 30 && pl.vehicle)) {
        m.step = 1; m.t = 0;
        q.ai.mode = 'run';
        m.data.chaseT = m.total;
        g.hud.callout('Marlon Pike', "You're Calder. Oh no. No no no.", 'shout');
        this.setObj(m, 'Chase Marlon Pike down on foot and tackle him', { x: q.x, z: q.z, kind: 'target' });
      }
    } else if (m.step === 1) {
      m.marker = { x: q.x, z: q.z, kind: 'target' };
      g.hud.objective(pl.vehicle ? 'Get out and chase him on foot. Hit him with the car and he could die' : 'Catch Marlon Pike. Sprint to close the gap');
      m.data.far = d > 95 ? (m.data.far || 0) + dt : 0;
      if (m.data.far > 6) return this.fail('Marlon Pike got away');
      if (d < 1.6 && !pl.vehicle) {
        m.data.catchT = m.total - m.data.chaseT;
        q.hurt(0, pl.x, pl.z, 5);
        pl.ped.state = 'punch';
        q.ai.mode = 'caught';
        g.audio.punch(); g.camRig.addShake(0.25);
        m.step = 2;
        this.checkpoint(m, 1);
        this.scene([
          { cam: [q.x + 1.8, q.pos.y + 0.9, q.z + 1.8], look: [q.x, q.pos.y + 0.4, q.z], dur: 2.4, line: ['Rae', 'Phone. Now.'] },
          shoulderShot(pl.ped, q, ['Marlon Pike', "Take it! Take it! It's just numbers, I just move numbers!"], 3.6),
          shoulderShot(q, pl.ped, ['Rae', 'Then you can move out of town. Tonight. Tell Dez you lost it.'], 3.8, -1),
          shoulderShot(pl.ped, q, ['Marlon Pike', 'He has a boat on Keel Key. He is going to hit the Calder yard. Tomorrow.'], 4.2),
        ], () => {
          q.ai.mode = 'run'; q.ai.goal = null;
          this.setObj(m, 'Bring Pike\'s phone to Gigi at the Driftwood Motor Inn', { x: MOTEL.x, z: MOTEL.z, kind: 'drop' });
          setTimeout(() => { if (q.ai) q.ai = { kind: 'flee', fleeT: 20, fromX: pl.x, fromZ: pl.z }; }, 4000);
        });
      }
    } else if (m.step === 2) {
      m.marker = { x: MOTEL.x, z: MOTEL.z, kind: 'drop' };
      g.hud.objective(g.police.heat > 0 ? 'Lose the police, then bring the phone to Gigi' : "Bring Pike's phone to Gigi");
      if (this.near(MOTEL.x, MOTEL.z, 7) && g.police.heat === 0 && (!pl.vehicle || pl.vehicle.speed < 2)) {
        m.step = 3; m.t = 0;
        this.say([['Gigi', "Every account Dez has, right here. And he's going after your family's yard."], ['Gigi', "Tell Teo. Tomorrow night we end this, on Keel Key."]]);
      }
    } else if (m.step === 3 && m.t > 5) this.complete();
  }

  // =========== 8. Keel Key (finale) ===========
  keelkeyStart(m, cp) {
    const g = this.g;
    m.data.teo = this.partner(TEO, 'Teo', 838, -408, Math.PI);
    m.data.gigi = this.partner(GIGI, 'Gigi', 834, -410, Math.PI);
    m.data.gigi.ai.acc = 0.44;
    m.data.crew = [];
    if (!this.pl.hasPistol) this.pl.hasPistol = true;
    this.pl.ammo = Math.max(this.pl.ammo, 90);
    this.pl.armor = Math.max(this.pl.armor || 0, 50);
    if (cp >= 1) {
      this.warp(968, -420, Math.PI / 2);
      for (const q of [m.data.teo, m.data.gigi]) { q.pos.set(966, 0.1, -418); this.follow(q); }
      this.keelkeyBoat(m);
      return;
    }
    const spots = [[800, -470], [815, -372], [880, -470], [900, -380], [790, -425], [930, -430]];
    for (const [x, z] of spots) m.data.crew.push(this.crew(x, z, true));
    for (const c of m.data.crew) { c.ai = { kind: 'custom', fn: (q, dt) => { q.state = 'idle'; q.move(dt, g.world, 0, 0); }, wait: true }; }
    const pl = this.pl.ped, teo = m.data.teo, gigi = m.data.gigi;
    this.scene([
      establish(845, -420, 34, 120, 2.8, 3.5, 4.5, ['', 'Keel Key. Calder Boatyard. 11:40 PM.']),
      shoulderShot(pl, teo, ['Teo', "Six of Dez's people in the yard, and his boat is tied up off the east point."], 4.2),
      shoulderShot(pl, gigi, ['Gigi', "Dez is here himself. He doesn't trust anyone else with this."], 3.6, -1),
      shoulderShot(teo, pl, ['Rae', "This is Dad's yard. Let's take it back."], 3, 1),
    ], () => {
      for (const c of m.data.crew) c.ai = { kind: 'hostile', armed: true, shootT: 1.5 + this.rng() * 2 };
      this.follow(teo); this.follow(gigi);
      this.setObj(m, 'Clear Gilt Line out of the boatyard (6 left)', null);
    });
  }
  keelkeyBoat(m) {
    const g = this.g;
    m.step = 3; m.t = 0;
    m.data.boat = this.car('skiff', 975, -412, Math.PI, { color: 0x2a9d8f, tag: "Dad's skiff" });
    m.data.boat.locked = false;
    const dz = this.car('skiff', 1010, -440, Math.PI / 2, { role: 'hostile', color: 0xc9a227, tag: "Dez's boat" });
    seatDriver(dz, DEZ); dz.driver = 'npc'; dz.hp = 260; dz.ai = { wp: 0 };
    m.data.dezBoat = dz;
    this.setObj(m, "Get in Dad's skiff and go after Dez", { x: 975, z: -412, kind: 'car' });
  }
  keelkeyUpdate(m, dt) {
    const pl = this.pl, g = this.g;
    if (m.step === 0) {
      const left = m.data.crew.filter((p) => !p.dead).length;
      g.hud.objective(`Clear Gilt Line out of the boatyard (${left} left)`);
      const nearest = m.data.crew.filter((p) => !p.dead).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z))[0];
      m.marker = nearest ? { x: nearest.x, z: nearest.z, kind: 'target' } : null;
      if (left === 0 && m.t > 1) {
        m.step = 1; m.t = 0;
        // Dez comes out of the shed with a rifle
        const dez = this.crew(905, -402, true, DEZ);
        dez.hp = 380; dez.ai.boss = true; dez.ai.acc = 1.3; dez.name = 'Dez Navarro';
        m.data.dez = dez;
        this.scene([
          { cam: [dez.x - 6, 2.2, dez.z + 6], look: [dez.x, 1.5, dez.z], dur: 3.4, line: ['Dez Navarro', "Eleven years gone, and you come back to take my waterfront? Calder, you should have stayed away."], talker: dez },
          shoulderShot(dez, pl.ped, ['Rae', "It was never yours, Dez."], 2.6),
        ], () => this.setObj(m, 'Take down Dez Navarro', { x: dez.x, z: dez.z, kind: 'target' }));
      }
    } else if (m.step === 1) {
      const dez = m.data.dez;
      m.marker = { x: dez.x, z: dez.z, kind: 'target' };
      g.hud.progress('Dez Navarro', dez.hp / 380);
      if (dez.hp < 150 || dez.dead) {
        g.hud.progress(null);
        if (dez.dead) { dez.dead = false; dez.hp = 60; dez.state = 'idle'; }
        // he runs for his boat
        dez.ai = { kind: 'custom', fn: (q, ddt) => { const dx = 1004 - q.x, dz2 = -440 - q.z, d = Math.hypot(dx, dz2); q.state = 'run'; if (d > 2) { q.move(ddt, g.world, dx / d * 6.2, dz2 / d * 6.2); q.face(dx, dz2, ddt); } else q.model.group.visible = false; } };
        g.hud.callout('Dez Navarro', 'This is not over!', 'shout');
        m.step = 2; m.t = 0;
        this.checkpoint(m, 1);
        this.setObj(m, 'Dez is running for his boat', { x: 1004, z: -440, kind: 'target' });
      }
    } else if (m.step === 2) {
      if (m.t > 4) {
        const dez = m.data.dez;
        this.g.pedsMgr.remove(dez); this.spawned.splice(this.spawned.indexOf(dez), 1);
        this.keelkeyBoat(m);
        this.say([['Teo', "He's on the water! Dad's skiff is tied up right there!"]]);
      }
    } else if (m.step === 3 || m.step === 4) {
      const b = m.data.boat, dz = m.data.dezBoat;
      if (b.destroyed) return this.fail('The skiff sank');
      // Dez's boat runs along the coast to the marina
      const WP = [[1060, -300], [1000, -60], [880, 160], [700, 330], [600, 430], [560, 470]];
      if (!dz.destroyed && dz.hp > 0) {
        const w = WP[dz.ai.wp];
        if (Math.hypot(dz.x - w[0], dz.z - w[1]) < 30) dz.ai.wp++;
        if (dz.ai.wp >= WP.length) return this.fail('Dez got away into the marina');
        if (m.step === 4) {
          const d = Math.hypot(dz.x - pl.x, dz.z - pl.z);
          // he slows when you fall behind and opens up when you're close, so it stays a chase
          pursue(dz, w[0], w[1], 0, 0, dt, { ram: true });
          if (d > 140) dz.phys.setInput(dz.phys.steer || 0, 0.35, 0, 0, true, true);
          g.hud.progress("Dez's boat", dz.hp / 260);
        } else dz.phys.setInput(0, 0, 1, 0, true, true);
      }
      if (m.step === 3) {
        m.marker = { x: b.x, z: b.z, kind: 'car' };
        if (pl.vehicle === b) { m.step = 4; this.setObj(m, "Catch Dez's boat and stop it. Partners shoot while you drive", { x: dz.x, z: dz.z, kind: 'target' }); }
      } else {
        if (pl.vehicle !== b) { m.step = 3; this.setObj(m, 'Get back in the skiff', { x: b.x, z: b.z, kind: 'car' }); return; }
        m.marker = { x: dz.x, z: dz.z, kind: 'target' };
        if (dz.hp <= 0 || dz.destroyed) {
          g.hud.progress(null);
          if (!dz.destroyed) dz.destroy(g.effects);
          m.step = 5; m.t = 0;
          this.say([['Teo', "That's it. Dez Navarro is done."], ['Rae', 'Take us home.']]);
          this.setObj(m, 'Take the skiff to the Marina Row docks', { x: 560, z: 460, kind: 'drop' });
        }
      }
    } else if (m.step === 5) {
      if (pl.vehicle !== m.data.boat) { this.setObj(m, 'Get back in the skiff', { x: m.data.boat.x, z: m.data.boat.z, kind: 'car' }); return; }
      m.marker = { x: 560, z: 460, kind: 'drop' };
      g.hud.objective('Take the skiff to the Marina Row docks');
      if (this.near(560, 460, 16)) {
        m.step = 6; m.t = 0;
        const b = m.data.boat;
        this.scene([
          establish(b.x, b.z, 10, 30, 0.3, 1.2, 4.5, ['', 'Marina Row. Sunrise.']),
          { cam: [b.x + 4, 2.4, b.z + 5], look: [b.x, 1.4, b.z], dur: 3.8, line: ['Teo', "Dez is done in this town. The yard is ours again. Welcome home, Rae."] },
          { cam: [b.x - 4, 2.2, b.z + 4], look: [b.x, 1.4, b.z], dur: 4, line: ['Gigi', "Call me when you get bored. Marisol Bay never sleeps, and neither do I."] },
        ], () => { m.step = 7; m.t = 0; });
      }
    } else if (m.step === 7 && m.t > 1) this.complete();
  }

  // =========== courier side job ===========
  courierUpdate(m) {
    const pl = this.pl, g = this.g, { a, b } = m.data;
    if (m.step === 0) {
      this.setObj(m, pl.vehicle ? 'Pick up the parcel' : 'Get a vehicle and pick up the parcel', { x: a.x, z: a.z, kind: 'drop' });
      if (pl.vehicle && !pl.vehicle.water && this.near(a.x, a.z, 7) && pl.vehicle.speed < 4) { m.step = 1; m.t = 0; this.setObj(m, 'Deliver the parcel', { x: b.x, z: b.z, kind: 'drop' }); g.audio.click(); }
    } else if (m.step === 1) {
      const left = m.data.limit - m.t;
      g.hud.timer(left);
      if (left <= 0) { g.hud.timer(null); return this.fail('Too late, the customer cancelled'); }
      if (this.near(b.x, b.z, 7) && pl.vehicle && pl.vehicle.speed < 4) { g.hud.timer(null); m.def.pay += Math.round(left * 4); this.complete(); }
    }
  }
}

/** drive a route car along its path */
function driveTo(g, v, dt) {
  driveRoad(v, v.ai, g.graph, dt, g.time, g.vehicles, { ignoreSignals: true, aggressive: true });
}
