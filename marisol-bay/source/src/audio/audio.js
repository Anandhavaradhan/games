// All sound is made in code with WebAudio: engines, tyres, wind, sirens, gunshots, glass,
// crowds, the sea, a helicopter, and three original radio stations plus club and party music.
import { clamp } from '../util.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

// ---- original music: chord loops and patterns, written for this game ----
const STATIONS = [
  { name: 'Bayline 88.4', bpm: 104, chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]], bass: [45, 41, 43, 40], lead: [76, 74, 72, 71, 72, 74, 76, 79], style: 'synth' },
  { name: 'Coral 97.1', bpm: 96, chords: [[62, 65, 69], [60, 64, 67], [58, 62, 65], [57, 61, 64]], bass: [50, 48, 46, 45], lead: [74, 77, 76, 74, 72, 74, 69, 72], style: 'latin' },
  { name: 'Low Tide FM', bpm: 78, chords: [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]], bass: [48, 45, 50, 43], lead: [79, 76, 74, 72, 74, 76, 72, 71], style: 'chill' },
];
const CLUB = { name: 'club', bpm: 124, chords: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]], bass: [45, 45, 41, 43], lead: [81, 79, 76, 74, 76, 79, 76, 72], style: 'house' };

export class Audio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.8;
    this.musicVol = 0.55;
    this.station = 0; // -1 off
    this.interior = null;
    this.lastHorn = 0;
  }

  /** browsers only allow sound after a tap or key */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0;
    this.musicFilter = c.createBiquadFilter(); this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 18000;
    this.musicBus.connect(this.musicFilter); this.musicFilter.connect(this.master);
    // shared noise buffers
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.brown = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const b = this.brown.getChannelData(0); let last = 0;
    for (let i = 0; i < b.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    // simple room reverb
    this.verb = c.createConvolver();
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3); }
    this.verb.buffer = ir;
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.22;
    this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
    this.musicBus.connect(this.verb);
    this.buildLoops();
    this.seqT = c.currentTime + 0.1; this.step = 0;
  }

  loopSrc(buf, gain, filterType, freq, q = 1) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(this.sfx);
    s.start(0, Math.random() * 1.5);
    return { s, f, g };
  }

  buildLoops() {
    const c = this.ctx;
    // engine: two detuned saws and a sub through a lowpass that opens with throttle
    const eg = c.createGain(); eg.gain.value = 0;
    const ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 600; ef.Q.value = 2;
    const o1 = c.createOscillator(); o1.type = 'sawtooth';
    const o2 = c.createOscillator(); o2.type = 'square'; o2.detune.value = 7;
    const o3 = c.createOscillator(); o3.type = 'sine';
    const g2 = c.createGain(); g2.gain.value = 0.35; const g3 = c.createGain(); g3.gain.value = 0.8;
    o1.connect(ef); o2.connect(g2); g2.connect(ef); o3.connect(g3); g3.connect(ef);
    // a little rasp from noise, gated by throttle
    const rasp = c.createBufferSource(); rasp.buffer = this.noise; rasp.loop = true;
    const rf = c.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 900; rf.Q.value = 3;
    const rg = c.createGain(); rg.gain.value = 0;
    rasp.connect(rf); rf.connect(rg); rg.connect(ef);
    ef.connect(eg); eg.connect(this.sfx);
    for (const o of [o1, o2, o3]) o.start();
    rasp.start();
    this.engine = { o1, o2, o3, ef, eg, rg, rf };
    this.tyres = this.loopSrc(this.noise, 0, 'bandpass', 1400, 4);
    this.wind = this.loopSrc(this.noise, 0, 'lowpass', 500, 0.5);
    this.city = this.loopSrc(this.brown, 0.08, 'lowpass', 700, 0.7);
    this.sea = this.loopSrc(this.brown, 0, 'lowpass', 900, 0.5);
    this.crowd = this.loopSrc(this.noise, 0, 'bandpass', 700, 0.9);
    // siren voice: one oscillator, pitch swept in update
    const so = c.createOscillator(); so.type = 'triangle';
    const sg = c.createGain(); sg.gain.value = 0;
    so.connect(sg); sg.connect(this.sfx); so.start();
    this.siren = { o: so, g: sg };
    // helicopter: noise with a fast amplitude wobble
    const h = this.loopSrc(this.brown, 0, 'lowpass', 300, 0.7);
    const lfo = c.createOscillator(); lfo.frequency.value = 13; const lg = c.createGain(); lg.gain.value = 0;
    lfo.connect(lg); lg.connect(h.g.gain); lfo.start();
    this.heliSnd = { ...h, lg };
    this.heliLevel = 0;
    // alarm two-tone
    const ao = c.createOscillator(); ao.type = 'square'; const ag = c.createGain(); ag.gain.value = 0;
    const af = c.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 2400;
    ao.connect(af); af.connect(ag); ag.connect(this.sfx); ao.start();
    this.alarmSnd = { o: ao, g: ag, on: false };
  }

  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  setMusicVolume(v) { this.musicVol = v; }

  /** per-frame: listener-relative levels for the continuous sounds */
  update(dt, g) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime, pl = g.player, v = pl.vehicle;
    this.listener = { x: pl.x, z: pl.z };
    const set = (param, val, k = 0.06) => param.setTargetAtTime(val, t, k);
    // engine
    const e = this.engine;
    if (v && !v.destroyed) {
      const p = v.phys, rpm = p.rpm || 900;
      const bike = v.model.bike, boat = v.water;
      const base = (rpm / 60) * (bike ? 1.0 : boat ? 0.5 : v.spec.power > 250e3 ? 0.5 : 0.42);
      set(e.o1.frequency, base, 0.03); set(e.o2.frequency, base * 1.002, 0.03); set(e.o3.frequency, base * 0.5, 0.03);
      set(e.ef.frequency, 300 + p.throttle * 1800 + rpm * 0.25, 0.05);
      set(e.eg.gain, 0.09 + p.throttle * 0.12, 0.08);
      set(e.rg.gain, p.throttle * (v.spec.power > 250e3 ? 0.5 : 0.25), 0.05);
      set(e.rf.frequency, 400 + rpm * 0.3, 0.05);
      set(this.tyres.g.gain, boat ? 0 : clamp(p.skid, 0, 1) * 0.35, 0.04);
      set(this.tyres.f.frequency, 900 + p.speed * 20, 0.1);
      set(this.wind.g.gain, clamp((p.speed - 8) / 50, 0, 1) * (v.spec.kind === 'convertible' || bike || boat ? 0.4 : 0.18), 0.2);
    } else {
      set(e.eg.gain, 0, 0.15); set(this.tyres.g.gain, 0, 0.1);
      set(this.wind.g.gain, pl.ped && !pl.ped.onGround ? 0.1 : 0, 0.2);
    }
    // ambience: city hum inland, surf near the beach, crowds near parties and inside
    const inside = !!g.inInterior;
    const shore = clamp(1 - Math.abs(pl.x - 505) / 140, 0, 1);
    set(this.city.g.gain, inside ? 0.01 : (0.05 + (1 - shore) * 0.07) * (g.env.night > 0.5 ? 0.6 : 1), 0.5);
    set(this.sea.g.gain, inside ? 0 : shore * 0.35, 0.5);
    set(this.sea.f.frequency, 500 + Math.sin(t * 0.4) * 250 + 300, 0.3);
    const crowd = inside ? (this.interior === 'club' ? 0.05 : 0.025) : this.interior === 'roof' ? 0.04 : g.partyNear ? 0.04 * g.partyNear : 0;
    set(this.crowd.g.gain, crowd, 0.4);
    // police sirens: the loudest nearby unit
    let best = 0;
    for (const u of g.police.units) if (u.siren && !u.destroyed) best = Math.max(best, clamp(1 - Math.hypot(u.x - pl.x, u.z - pl.z) / 220, 0, 1));
    set(this.siren.g.gain, inside ? best * 0.02 : best * best * 0.12, 0.1);
    const wail = (Math.sin(t * 1.6) * 0.5 + 0.5);
    set(this.siren.o.frequency, g.police.heat >= 3 ? (Math.sin(t * 9) > 0 ? 1350 : 950) : 650 + wail * 650, 0.02);
    // helicopter
    this.heliLevel = Math.max(0, this.heliLevel - dt * 0.5);
    set(this.heliSnd.g.gain, this.heliLevel * 0.25, 0.2);
    set(this.heliSnd.lg.gain, this.heliLevel * 0.2, 0.2);
    // alarm
    if (this.alarmSnd.on) { set(this.alarmSnd.g.gain, 0.05, 0.05); this.alarmSnd.o.frequency.setValueAtTime(Math.floor(t * 2) % 2 ? 880 : 660, t); }
    else set(this.alarmSnd.g.gain, 0, 0.1);
    // music: radio in vehicles, club or party music near those places
    let song = null, mvol = 0, muffled = false;
    if (this.interior === 'club') { song = CLUB; mvol = 0.9; }
    else if (this.interior === 'roof') { song = STATIONS[2]; mvol = 0.6; }
    else if (v && this.station >= 0 && !v.destroyed) { song = STATIONS[this.station]; mvol = 0.55; }
    else if (g.partyNear > 0) { song = CLUB; mvol = g.partyNear * 0.6; muffled = true; }
    else if (inside && this.interior === 'store') { song = STATIONS[2]; mvol = 0.2; muffled = true; }
    this.song = song;
    set(this.musicBus.gain, song ? mvol * this.musicVol : 0, 0.3);
    set(this.musicFilter.frequency, muffled ? 900 : 18000, 0.3);
    set(this.verbGain.gain, this.interior === 'club' ? 0.45 : 0.12, 0.5);
    if (song) this.sequence(song);
  }

  // ---- music sequencer: schedules 16th notes a little ahead ----
  sequence(s) {
    const c = this.ctx, spb = 60 / s.bpm / 4;
    if (this.seqT < c.currentTime - 0.2) this.seqT = c.currentTime + 0.05;
    while (this.seqT < c.currentTime + 0.15) {
      const st = this.step % 64, bar = Math.floor(st / 16), q = st % 16;
      const t = this.seqT;
      const ch = s.chords[bar];
      if (s.style === 'house' || s.style === 'synth') { if (q % 4 === 0) this.kick(t); if (q % 4 === 2) this.hat(t, 0.06); if (q === 4 || q === 12) this.clap(t); }
      if (s.style === 'latin') { if (q === 0 || q === 6 || q === 10) this.kick(t, 0.7); if (q % 2 === 1) this.hat(t, 0.03); if ([3, 7, 10, 14].includes(q)) this.rim(t); }
      if (s.style === 'chill') { if (q === 0 || q === 10) this.kick(t, 0.55); if (q === 8) this.clap(t, 0.5); if (q % 2 === 0) this.hat(t, 0.025); }
      // bass
      const bn = s.bass[bar];
      if (s.style === 'house' ? q % 4 === 2 : s.style === 'latin' ? [0, 3, 6, 10, 12].includes(q) : q % 8 === 0) this.tone(NOTE(bn), t, spb * (s.style === 'chill' ? 6 : 1.8), 'sawtooth', 0.16, 500);
      // chords
      if (q === 0 || (s.style === 'house' && q % 4 === 2) || (s.style === 'latin' && q === 8)) for (const n of ch) this.tone(NOTE(n), t, spb * (s.style === 'house' ? 1.2 : 7), s.style === 'chill' ? 'triangle' : 'sawtooth', s.style === 'chill' ? 0.05 : 0.035, s.style === 'chill' ? 1400 : 2200);
      // lead on the second half of the loop
      if (st >= 32 && q % 2 === 0 && (st * 7) % 5 !== 0) this.tone(NOTE(s.lead[(q / 2) % 8] + (bar % 2 ? 0 : 0)), t, spb * 1.6, s.style === 'latin' ? 'triangle' : 'square', 0.03, 3200);
      this.seqT += spb;
      this.step++;
    }
  }
  tone(freq, t, dur, type, vol, cutoff) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  kick(t, v = 0.9) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.32);
  }
  hat(t, v) { this.burst(t, 0.04, v, 'highpass', 8000, this.musicBus); }
  clap(t, v = 0.25) { this.burst(t, 0.12, v, 'bandpass', 1600, this.musicBus); }
  rim(t) { this.burst(t, 0.03, 0.12, 'bandpass', 3200, this.musicBus); }
  burst(t, dur, vol, type, freq, dest, q = 1) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  // ---- one-shots ----
  dist(x, z) { const p = this.listener; return p ? clamp(1 - Math.hypot(x - p.x, z - p.z) / 160, 0, 1) : 1; }
  gunshot(x, z, mine) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = mine ? 1 : 0.25 + this.dist(x, z) * 0.6;
    this.burst(t, 0.18, 0.9 * k, 'lowpass', 3500);
    this.burst(t, 0.6, 0.25 * k, 'lowpass', 600);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    g.gain.setValueAtTime(0.6 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.22);
  }
  glass() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.burst(t, 0.35, 0.5, 'highpass', 4000);
    for (let i = 0; i < 9; i++) {
      const tt = t + 0.02 + Math.random() * 0.4, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = 2500 + Math.random() * 4500;
      g.gain.setValueAtTime(0.06, tt); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.08);
      o.connect(g); g.connect(this.sfx); o.start(tt); o.stop(tt + 0.1);
    }
  }
  crash(force) {
    if (!this.ctx || force < 2) return;
    const t = this.ctx.currentTime, k = clamp(force / 18, 0.15, 1);
    this.burst(t, 0.4 * k + 0.1, 0.8 * k, 'lowpass', 1200);
    this.burst(t, 0.25, 0.35 * k, 'bandpass', 2600, null, 2);
    if (force > 9) this.glass();
  }
  punch() { if (this.ctx) { const t = this.ctx.currentTime; this.burst(t, 0.09, 0.6, 'lowpass', 500); } }
  whoosh() { if (this.ctx) { const t = this.ctx.currentTime; this.burst(t, 0.16, 0.12, 'bandpass', 900, null, 0.8); } }
  click() { if (this.ctx) { const t = this.ctx.currentTime; this.burst(t, 0.02, 0.2, 'highpass', 3000); } }
  scream(p) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = p ? this.dist(p.x, p.z) : 1;
    if (k <= 0.05) return;
    const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    const female = p && p.look && p.look.female;
    o.type = 'sawtooth'; const base = female ? 720 : 430;
    o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.25, t + 0.15); o.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.7);
    f.type = 'bandpass'; f.frequency.value = female ? 1600 : 1100; f.Q.value = 4;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * k, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.8);
  }
  horn(v, k = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t - this.lastHorn < 0.18) return;
    this.lastHorn = t;
    const vol = (v && v.driver === 'player' ? 0.12 : 0.06 * (v ? this.dist(v.x, v.z) : 1)) * k;
    for (const fq of [392, 494]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
      o.type = 'square'; o.frequency.value = fq * (v && v.spec.mass > 2000 ? 0.75 : 1);
      f.type = 'lowpass'; f.frequency.value = 1800;
      g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      o.connect(f); f.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.27);
    }
  }
  sting(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const seqs = { start: [62, 66, 69], pass: [60, 64, 67, 72, 76], fail: [64, 61, 57], clear: [67, 72], go: [72, 79], cash: [79, 84] };
    (seqs[kind] || [72]).forEach((n, i) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = NOTE(n);
      const tt = t + i * (kind === 'pass' ? 0.11 : 0.09);
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.14, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.5);
      o.connect(g); g.connect(this.sfx); o.start(tt); o.stop(tt + 0.55);
    });
  }
  /** police radio squelch: a click, a burst of hiss and a click */
  radio() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.burst(t, 0.03, 0.18, 'bandpass', 2400, null, 3);
    this.burst(t + 0.04, 0.22, 0.05, 'bandpass', 1800, null, 0.7);
    this.burst(t + 0.27, 0.03, 0.14, 'bandpass', 2600, null, 3);
  }
  heli(x, y, z) { this.heliLevel = Math.max(this.heliLevel, this.dist(x, z) * 0.9 + 0.1); }
  alarm(on) { if (this.alarmSnd) this.alarmSnd.on = on; }
  setInterior(id) { this.interior = id; if (id !== 'jewel') this.alarm(false); }
  nextStation() {
    this.station = this.station >= STATIONS.length - 1 ? -1 : this.station + 1;
    return this.station < 0 ? 'Radio off' : STATIONS[this.station].name;
  }
  get stationName() { return this.station < 0 ? 'Radio off' : STATIONS[this.station].name; }
}

export { STATIONS };
