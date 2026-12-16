/**
 * Procedural WebAudio, no sound files:
 *  - each car's own engine, built from its firing frequency (rpm / 60 times
 *    pulses per revolution: 2 for a four, 3 for a six, 4 for a V8, 5 for a
 *    V10) and its half orders, shaped by load, with shift cuts, a rev
 *    limiter, overrun crackle, turbo whistle and blow-off; the electric car
 *    gets a motor whine instead
 *  - damage you can hear: misfires, a missed shift's clunk, a flat tyre
 *    thumping, the floor scraping the road
 *  - tonal tyre squeal that follows how hard the tyres are sliding
 *  - road roar, wind, kerb and gravel rumble
 *  - impacts, start beeps and a quiet ambient pad for the menus
 */
export interface EngineState {
  /** Engine speed, 0..1 of the rev limiter. */
  rpm: number;
  throttle: number;
  /** Road speed, m/s. */
  speed: number;
  /** Tyre slip on tarmac, 0..1. */
  squeal: number;
  /** Rough surface under the wheels (kerb, grass, gravel), 0..1. */
  rough: number;
  gear: number;
  /** Counter that increments on every gear change. */
  shifted: number;
  limiter: boolean;
  /** Engine damage 0..1: misfires and a loose rattle. */
  damage?: number;
}

export interface OpponentSound {
  id: string;
  /** That car's engine; the Apex GT's V8 if left out. */
  sound?: { pulses: number; bright: number };
  rpmLimit?: number;
  pos: { x: number; y: number; z: number };
  vel: { x: number; y: number; z: number };
  /** Engine speed 0..1. */
  rpm: number;
  throttle: number;
}

interface Voice {
  fire: OscillatorNode;
  half: OscillatorNode;
  filter: BiquadFilterNode;
  panner: PannerNode;
  gain: GainNode;
  used: boolean;
}

const RPM_LIMIT = 7800;

export class GameAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private engine?: {
    fire: OscillatorNode;
    half: OscillatorNode;
    quarter: OscillatorNode;
    burble: OscillatorNode;
    burbleDepth: GainNode;
    fireGain: GainNode;
    halfGain: GainNode;
    quarterGain: GainNode;
    intake: BiquadFilterNode;
    intakeGain: GainNode;
    tone: BiquadFilterNode;
    body: GainNode;
    out: GainNode;
  };
  private squeal?: { a: OscillatorNode; b: OscillatorNode; band: BiquadFilterNode; gain: GainNode; hiss: GainNode };
  private road?: { roar: GainNode; roarFilter: BiquadFilterNode; wind: GainNode; rumble: GainNode; rumbleLfo: OscillatorNode };
  private music?: { gain: GainNode; oscs: OscillatorNode[]; filter: BiquadFilterNode };
  private noise?: AudioBuffer;
  private musicTimer?: number;
  private chordIndex = 0;
  private lastShift = 0;
  private lastThrottle = 0;
  private crackleUntil = 0;
  private nextCrackle = 0;
  private limiterPhase = 0;
  private lastGear = 1;
  private reverb?: { input: GainNode; wet: GainNode };
  private whine?: { osc: OscillatorNode; gain: GainNode };
  private scrapeBus?: { gain: GainNode; band: BiquadFilterNode; level: number };
  private crowd?: { gain: GainNode; level: number };
  private rattle?: { gain: GainNode };
  private voices = new Map<string, Voice>();
  private nextMisfire = 0;
  private car = { pulses: 4, burble: 0.28, bright: 1, turbo: 0, rpmLimit: RPM_LIMIT };
  private turbo?: { osc: OscillatorNode; gain: GainNode; boost: number };
  private thump?: { gain: GainNode; lfo: OscillatorNode; level: number };
  private lastMisfires = 0;
  private lastMissed = 0;
  muted = false;
  musicOn = true;

  get ready() {
    return !!this.ctx;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.noise = this.makeNoise(ctx);
    this.buildReverb(ctx);
    this.buildEngine(ctx);
    this.buildSqueal(ctx);
    this.buildRoad(ctx);
    this.buildExtras(ctx);
    this.buildMusic(ctx);
  }

  /**
   * Open-air reflections: a short generated impulse response (grandstands,
   * barriers, tarmac) so the engine and crashes sit in a space instead of
   * playing straight into your ears.
   */
  private buildReverb(ctx: AudioContext) {
    const len = Math.floor(ctx.sampleRate * 1.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        // early reflections off the barriers, then a thin diffuse tail
        const early = t > 0.012 && t < 0.09 && Math.random() < 0.012 ? (Math.random() * 2 - 1) * 0.9 : 0;
        d[i] = early + (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * Math.exp(-t * 2.4) * 0.5;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const input = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 3800;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    input.connect(tone).connect(conv).connect(wet).connect(this.master!);
    this.reverb = { input, wet };
  }

  private buildExtras(ctx: AudioContext) {
    // straight-cut gear whine from the gearbox, follows road speed
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const wg = ctx.createGain();
    wg.gain.value = 0;
    osc.connect(wg).connect(this.master!);
    osc.start();
    this.whine = { osc, gain: wg };

    // metal-on-barrier scrape: band-passed noise with a gritty wobble
    const ss = this.noiseSource(ctx);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2100;
    band.Q.value = 2.5;
    const grit = ctx.createGain();
    grit.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.type = 'sawtooth';
    lfo.frequency.value = 31;
    const lfoD = ctx.createGain();
    lfoD.gain.value = 0.4;
    lfo.connect(lfoD).connect(grit.gain);
    lfo.start();
    const sg = ctx.createGain();
    sg.gain.value = 0;
    ss.connect(band).connect(grit).connect(sg).connect(this.master!);
    sg.connect(this.reverb!.input);
    this.scrapeBus = { gain: sg, band, level: 0 };

    // crowd in the grandstands: a wash of voices that swells as you pass
    const cs = this.noiseSource(ctx);
    const cb = ctx.createBiquadFilter();
    cb.type = 'bandpass';
    cb.frequency.value = 900;
    cb.Q.value = 0.6;
    const cmod = ctx.createGain();
    cmod.gain.value = 0.7;
    const clfo = ctx.createOscillator();
    clfo.frequency.value = 0.37;
    const clfoD = ctx.createGain();
    clfoD.gain.value = 0.3;
    clfo.connect(clfoD).connect(cmod.gain);
    clfo.start();
    const cg = ctx.createGain();
    cg.gain.value = 0;
    cs.connect(cb).connect(cmod).connect(cg).connect(this.master!);
    cg.connect(this.reverb!.input);
    this.crowd = { gain: cg, level: 0 };

    // loose-part rattle once the front end is smashed
    const rs = this.noiseSource(ctx);
    const rb = ctx.createBiquadFilter();
    rb.type = 'bandpass';
    rb.frequency.value = 1400;
    rb.Q.value = 3;
    const rchop = ctx.createGain();
    rchop.gain.value = 0;
    const rlfo = ctx.createOscillator();
    rlfo.type = 'square';
    rlfo.frequency.value = 17;
    const rlfoD = ctx.createGain();
    rlfoD.gain.value = 0.5;
    rlfo.connect(rlfoD).connect(rchop.gain);
    rlfo.start();
    const rg = ctx.createGain();
    rg.gain.value = 0;
    rs.connect(rb).connect(rchop).connect(rg).connect(this.master!);
    this.rattle = { gain: rg };

    // turbo: a whistle that spools up with boost
    const tosc = ctx.createOscillator();
    tosc.type = 'sine';
    const tg = ctx.createGain();
    tg.gain.value = 0;
    tosc.connect(tg).connect(this.master!);
    tosc.start();
    this.turbo = { osc: tosc, gain: tg, boost: 0 };

    // a flat tyre: a low thud once per wheel turn
    const th = ctx.createOscillator();
    th.type = 'sine';
    th.frequency.value = 52;
    const thChop = ctx.createGain();
    thChop.gain.value = 0;
    const thLfo = ctx.createOscillator();
    thLfo.type = 'square';
    thLfo.frequency.value = 5;
    const thLfoD = ctx.createGain();
    thLfoD.gain.value = 0.5;
    thLfo.connect(thLfoD).connect(thChop.gain);
    thLfo.start();
    const thg = ctx.createGain();
    thg.gain.value = 0;
    th.connect(thChop).connect(thg).connect(this.master!);
    th.start();
    this.thump = { gain: thg, lfo: thLfo, level: 0 };
  }

  /** Switch the engine sound to this car's engine. */
  setCar(def: { sound: { pulses: number; burble: number; bright: number; turbo: number }; phys: { rpmLimit: number } }) {
    this.car = { ...def.sound, rpmLimit: def.phys.rpmLimit };
  }

  /**
   * Sounds from damage on the player's car: a cough when the engine
   * misfires, a clunk when the gearbox misses a shift, a flat tyre thumping
   * and the floor scraping the road.
   */
  setDamageSound(v: { misfires: number; missedShifts: number; scrape: number; speed: number; damage: { radius: number[] } }, on: boolean) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (v.misfires !== this.lastMisfires) {
      if (on && v.misfires > this.lastMisfires) this.pop(0.09 + Math.random() * 0.06);
      this.lastMisfires = v.misfires;
    }
    if (v.missedShifts !== this.lastMissed) {
      if (on && v.missedShifts > this.lastMissed) this.clunk();
      this.lastMissed = v.missedShifts;
    }
    if (on && v.scrape > 0.05 && v.speed > 3) this.scrape(v.scrape * 0.8);
    if (this.thump) {
      const flat = on ? Math.max(...v.damage.radius.map((r) => (1 - r) / 0.07)) : 0;
      const sp = Math.abs(v.speed);
      this.thump.level = flat;
      this.thump.lfo.frequency.setTargetAtTime(Math.max(1, sp / (2 * Math.PI * 0.33)), t, 0.1);
      this.thump.gain.gain.setTargetAtTime(flat * Math.min(1, sp / 6) * 0.22, t, 0.1);
    }
  }

  /** Gears grinding when a shift is missed. */
  private clunk() {
    if (!this.ctx || !this.noise) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2600;
    f.Q.value = 4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    // rasp of the dog teeth skipping
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 38;
    const ld = ctx.createGain();
    ld.gain.value = 0.08;
    lfo.connect(ld).connect(g.gain);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random());
    lfo.start(t);
    src.stop(t + 0.4);
    lfo.stop(t + 0.4);
    this.impact(0.25);
  }

  private makeNoise(ctx: AudioContext) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private noiseSource(ctx: AudioContext) {
    const src = ctx.createBufferSource();
    src.buffer = this.noise!;
    src.loop = true;
    src.loopStart = Math.random();
    src.start(0, Math.random() * 1.5);
    return src;
  }

  /** A pulse-like wave: strong low harmonics rolling off, like exhaust pulses. */
  private pulseWave(ctx: AudioContext, harmonics: number, rolloff: number, oddBoost = 1) {
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    for (let n = 1; n <= harmonics; n++) {
      const amp = (1 / Math.pow(n, rolloff)) * (n % 2 ? oddBoost : 1);
      const phase = (n * 1.7) % (Math.PI * 2);
      real[n] = amp * Math.cos(phase);
      imag[n] = amp * Math.sin(phase);
    }
    return ctx.createPeriodicWave(real, imag);
  }

  private buildEngine(ctx: AudioContext) {
    const out = ctx.createGain();
    out.gain.value = 0;
    const body = ctx.createGain();
    body.gain.value = 1;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.9;
    tone.frequency.value = 900;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';

    const fire = ctx.createOscillator();
    fire.setPeriodicWave(this.pulseWave(ctx, 32, 0.85));
    const half = ctx.createOscillator();
    half.setPeriodicWave(this.pulseWave(ctx, 16, 1.1, 1.4));
    const quarter = ctx.createOscillator();
    quarter.setPeriodicWave(this.pulseWave(ctx, 8, 1.4));
    const fireGain = ctx.createGain();
    const halfGain = ctx.createGain();
    const quarterGain = ctx.createGain();
    fireGain.gain.value = 0.32;
    halfGain.gain.value = 0.22;
    quarterGain.gain.value = 0.16;
    fire.connect(fireGain).connect(shaper);
    half.connect(halfGain).connect(shaper);
    quarter.connect(quarterGain).connect(shaper);

    // uneven firing "burble": amplitude wobble at the half order
    const burble = ctx.createOscillator();
    burble.type = 'sine';
    const burbleDepth = ctx.createGain();
    burbleDepth.gain.value = 0.18;
    burble.connect(burbleDepth).connect(body.gain);

    // intake / mechanical roar: band-passed noise that follows the revs
    const intakeSrc = this.noiseSource(ctx);
    const intake = ctx.createBiquadFilter();
    intake.type = 'bandpass';
    intake.Q.value = 1.4;
    const intakeGain = ctx.createGain();
    intakeGain.gain.value = 0;
    intakeSrc.connect(intake).connect(intakeGain).connect(tone);

    shaper.connect(body).connect(tone).connect(out).connect(this.master!);
    out.connect(this.reverb!.input);
    for (const o of [fire, half, quarter, burble]) o.start();
    this.engine = { fire, half, quarter, burble, burbleDepth, fireGain, halfGain, quarterGain, intake, intakeGain, tone, body, out };
  }

  private buildSqueal(ctx: AudioContext) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 6;
    band.frequency.value = 1100;
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = 'sawtooth';
    b.type = 'triangle';
    a.frequency.value = 820;
    b.frequency.value = 1236;
    const ga = ctx.createGain();
    const gb = ctx.createGain();
    ga.gain.value = 0.5;
    gb.gain.value = 0.35;
    a.connect(ga).connect(band);
    b.connect(gb).connect(band);
    const hissSrc = this.noiseSource(ctx);
    const hissBand = ctx.createBiquadFilter();
    hissBand.type = 'bandpass';
    hissBand.frequency.value = 2600;
    hissBand.Q.value = 0.8;
    const hiss = ctx.createGain();
    hiss.gain.value = 0;
    hissSrc.connect(hissBand).connect(hiss).connect(this.master!);
    band.connect(gain).connect(this.master!);
    a.start();
    b.start();
    this.squeal = { a, b, band, gain, hiss };
  }

  private buildRoad(ctx: AudioContext) {
    const roarSrc = this.noiseSource(ctx);
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'lowpass';
    roarFilter.frequency.value = 300;
    const roar = ctx.createGain();
    roar.gain.value = 0;
    roarSrc.connect(roarFilter).connect(roar).connect(this.master!);

    const windSrc = this.noiseSource(ctx);
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.5;
    const wind = ctx.createGain();
    wind.gain.value = 0;
    windSrc.connect(windFilter).connect(wind).connect(this.master!);

    // kerb / gravel rumble: low noise chopped by an LFO
    const rumbleSrc = this.noiseSource(ctx);
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 520;
    const chop = ctx.createGain();
    chop.gain.value = 0.5;
    const rumbleLfo = ctx.createOscillator();
    rumbleLfo.type = 'square';
    rumbleLfo.frequency.value = 20;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.5;
    rumbleLfo.connect(lfoDepth).connect(chop.gain);
    const rumble = ctx.createGain();
    rumble.gain.value = 0;
    rumbleSrc.connect(rumbleFilter).connect(chop).connect(rumble).connect(this.master!);
    rumbleLfo.start();
    this.road = { roar, roarFilter, wind, rumble, rumbleLfo };
  }

  private buildMusic(ctx: AudioContext) {
    const gain = ctx.createGain();
    gain.gain.value = this.musicOn ? 0.05 : 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;
    filter.Q.value = 0.7;
    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < 4; i++) {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.detune.value = (i - 1.5) * 5;
      const g = ctx.createGain();
      g.gain.value = 0.2;
      o.connect(g).connect(filter);
      o.start();
      oscs.push(o);
    }
    filter.connect(gain).connect(this.master!);
    this.music = { gain, oscs, filter };
    this.musicTimer = window.setInterval(() => this.tickMusic(), 4000);
    this.tickMusic();
  }

  private tickMusic() {
    if (!this.ctx || !this.music) return;
    const chords = [
      [146.83, 220.0, 277.18, 329.63],
      [123.47, 185.0, 246.94, 293.66],
      [110.0, 164.81, 220.0, 277.18],
      [130.81, 196.0, 246.94, 329.63],
    ];
    const t = this.ctx.currentTime;
    const chord = chords[this.chordIndex++ % chords.length];
    this.music.oscs.forEach((o, i) => o.frequency.setTargetAtTime(chord[i], t, 1.2));
  }

  update(s: EngineState) {
    const ctx = this.ctx;
    const e = this.engine;
    if (!ctx || !e || !this.squeal || !this.road) return;
    const t = ctx.currentTime;
    const car = this.car;
    const electric = car.pulses === 0;
    const rpm = Math.max(electric ? 0 : 800, s.rpm * car.rpmLimit);
    const load = s.throttle;
    const lag = 0.03;
    if (electric) {
      // electric motor: a clean whine at the motor's pole-pass frequency, no exhaust
      const fire = Math.max(30, (rpm / 60) * 4);
      e.fire.frequency.setTargetAtTime(fire, t, lag);
      e.half.frequency.setTargetAtTime(fire * 1.5, t, lag);
      e.quarter.frequency.setTargetAtTime(fire / 4, t, lag);
      e.burble.frequency.setTargetAtTime(8, t, lag);
      e.burbleDepth.gain.setTargetAtTime(0, t, 0.1);
      e.tone.frequency.setTargetAtTime(1200 + s.rpm * 5000, t, 0.06);
      e.fireGain.gain.setTargetAtTime(0.05 + load * 0.08, t, 0.05);
      e.halfGain.gain.setTargetAtTime(0.03 + load * 0.04, t, 0.08);
      e.quarterGain.gain.setTargetAtTime(0, t, 0.08);
      e.intake.frequency.setTargetAtTime(3200, t, 0.05);
      e.intakeGain.gain.setTargetAtTime(0.02 + s.rpm * 0.05, t, 0.06);
    } else {
      const fire = (rpm / 60) * car.pulses; // firing pulses per crank revolution
      e.fire.frequency.setTargetAtTime(fire, t, lag);
      e.half.frequency.setTargetAtTime(fire / 2, t, lag);
      e.quarter.frequency.setTargetAtTime(fire / 4, t, lag);
      e.burble.frequency.setTargetAtTime(fire / 2, t, lag);
      e.burbleDepth.gain.setTargetAtTime(Math.max(0, car.burble - s.rpm * car.burble * 0.7), t, 0.1);
      // on load the exhaust note opens up; lifting off it goes dark and lumpy
      e.tone.frequency.setTargetAtTime((380 + s.rpm * 2600 + load * 2200) * car.bright, t, 0.06);
      e.fireGain.gain.setTargetAtTime(0.2 + load * 0.22 + s.rpm * 0.1, t, 0.05);
      e.halfGain.gain.setTargetAtTime((0.26 - s.rpm * 0.08) * (0.4 + car.burble * 2.2), t, 0.08);
      e.quarterGain.gain.setTargetAtTime((0.2 - s.rpm * 0.12) * (car.pulses >= 4 ? 1 : 0.5), t, 0.08);
      e.intake.frequency.setTargetAtTime(fire * 2.2, t, 0.05);
      e.intakeGain.gain.setTargetAtTime((0.04 + s.rpm * 0.12) * (0.25 + load) * (1 + car.turbo * 0.4), t, 0.06);
    }
    if (this.turbo) {
      const tb = this.turbo;
      const target = car.turbo > 0 ? clamp01(load * (s.rpm - 0.2) * 1.6) : 0;
      // spool up slowly, drop fast; a lift at boost blows off
      if (tb.boost > 0.5 && target < 0.1 && car.turbo > 0) this.blowOff(car.turbo * tb.boost);
      tb.boost += (target - tb.boost) * (target > tb.boost ? 0.05 : 0.3);
      tb.osc.frequency.setTargetAtTime(1800 + tb.boost * 5200, t, 0.05);
      tb.gain.gain.setTargetAtTime(tb.boost * car.turbo * 0.025, t, 0.05);
    }

    let level = (0.11 + s.rpm * 0.07 + load * 0.07) * (electric ? 0.7 : 1);
    const dmg = s.damage ?? 0;
    // gear change: a short torque cut on upshifts, a throttle blip and a
    // couple of pops on downshifts
    if (s.shifted !== this.lastShift) {
      this.lastShift = s.shifted;
      const down = s.gear > 0 && s.gear < this.lastGear;
      e.out.gain.cancelScheduledValues(t);
      if (down) {
        e.out.gain.setTargetAtTime(level * 1.5, t, 0.015);
        e.out.gain.setTargetAtTime(level, t + 0.12, 0.05);
        this.pop(0.09);
        window.setTimeout(() => this.pop(0.06), 70);
      } else {
        e.out.gain.setTargetAtTime(level * 0.35, t, 0.01);
        e.out.gain.setTargetAtTime(level, t + 0.09, 0.03);
      }
    } else if (dmg > 0.15 && t > this.nextMisfire && load > 0.2) {
      // a damaged engine misses: a sudden dip and a cough
      e.out.gain.setTargetAtTime(level * 0.25, t, 0.006);
      e.out.gain.setTargetAtTime(level, t + 0.05, 0.02);
      if (Math.random() < 0.5) this.pop(0.05 + dmg * 0.05);
      this.nextMisfire = t + 0.12 + Math.random() * (1.6 - dmg * 1.2);
    } else if (s.limiter && load > 0.5) {
      this.limiterPhase = (this.limiterPhase + 1) % 4;
      e.out.gain.setTargetAtTime(this.limiterPhase < 2 ? level * 0.45 : level, t, 0.008);
    } else {
      e.out.gain.setTargetAtTime(level, t, 0.04);
    }

    this.lastGear = s.gear;

    if (this.whine) {
      const v0 = Math.abs(s.speed);
      this.whine.osc.frequency.setTargetAtTime(140 + v0 * 31, t, 0.05);
      this.whine.gain.gain.setTargetAtTime(Math.min(0.022, v0 * 0.0004) * (0.35 + load), t, 0.1);
    }
    if (this.rattle) this.rattle.gain.gain.setTargetAtTime(dmg * Math.min(1, Math.abs(s.speed) / 10) * 0.07, t, 0.1);
    if (this.scrapeBus) {
      this.scrapeBus.level *= 0.86;
      this.scrapeBus.gain.gain.setTargetAtTime(this.scrapeBus.level * 0.22, t, 0.03);
      this.scrapeBus.band.frequency.setTargetAtTime(1600 + Math.abs(s.speed) * 22, t, 0.05);
    }
    if (this.crowd) this.crowd.gain.gain.setTargetAtTime(this.crowd.level * 0.07, t, 0.4);

    // overrun crackle when lifting from high revs
    if (this.lastThrottle > 0.6 && load < 0.1 && s.rpm > 0.55 && !electric) this.crackleUntil = t + 0.9 * (0.4 + car.burble * 2);
    this.lastThrottle = load;
    if (t < this.crackleUntil && load < 0.1 && t > this.nextCrackle) {
      this.pop(0.05 + Math.random() * 0.07);
      this.nextCrackle = t + 0.04 + Math.random() * 0.16;
    }

    // tyres: tonal squeal rises once the tyres pass their grip peak
    const sq = smooth(0.35, 0.9, s.squeal) * Math.min(1, s.speed / 6);
    const wobble = Math.sin(t * 7.3) * 30 + Math.sin(t * 3.1) * 40;
    this.squeal.a.frequency.setTargetAtTime(720 + s.squeal * 260 + wobble, t, 0.05);
    this.squeal.b.frequency.setTargetAtTime(1110 + s.squeal * 330 - wobble, t, 0.05);
    this.squeal.band.frequency.setTargetAtTime(950 + s.squeal * 500, t, 0.1);
    this.squeal.gain.gain.setTargetAtTime(sq * 0.11, t, 0.06);
    this.squeal.hiss.gain.setTargetAtTime(sq * 0.05, t, 0.06);

    // road roar, wind and rumble
    const v = Math.abs(s.speed);
    this.road.roar.gain.setTargetAtTime(Math.min(0.12, v * 0.0018), t, 0.2);
    this.road.roarFilter.frequency.setTargetAtTime(180 + v * 6, t, 0.2);
    this.road.wind.gain.setTargetAtTime(Math.min(0.1, v * v * 0.000035), t, 0.2);
    this.road.rumbleLfo.frequency.setTargetAtTime(Math.max(6, v * 0.9), t, 0.1);
    this.road.rumble.gain.setTargetAtTime(s.rough * Math.min(1, v / 8) * 0.16, t, 0.08);
  }

  /** Engine off and tyres quiet (menus, pause). */
  silence() {
    if (!this.ctx || !this.engine || !this.squeal || !this.road) return;
    const t = this.ctx.currentTime;
    const gains = [this.engine.out, this.squeal.gain, this.squeal.hiss, this.road.roar, this.road.wind, this.road.rumble];
    if (this.whine) gains.push(this.whine.gain);
    if (this.scrapeBus) gains.push(this.scrapeBus.gain);
    if (this.crowd) gains.push(this.crowd.gain);
    if (this.rattle) gains.push(this.rattle.gain);
    if (this.turbo) gains.push(this.turbo.gain);
    if (this.thump) gains.push(this.thump.gain);
    for (const v of this.voices.values()) gains.push(v.gain);
    for (const g of gains) g.gain.setTargetAtTime(0, t, 0.15);
  }

  /** Metal grinding along a barrier; call every frame while in contact (0..1). */
  scrape(level: number) {
    if (this.scrapeBus) this.scrapeBus.level = Math.max(this.scrapeBus.level, Math.min(1, level));
  }

  /** Crowd loudness from how close the grandstands are (0..1). */
  setCrowd(level: number) {
    if (this.crowd) this.crowd.level = level;
  }

  /** Breaking glass: a sharp crack and a scatter of small pieces landing. */
  glass(strength = 1) {
    if (!this.ctx || !this.noise) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const crack = ctx.createBufferSource();
    crack.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(Math.min(0.4, 0.25 * strength), t0);
    cg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
    crack.connect(hp).connect(cg).connect(this.master!);
    cg.connect(this.reverb!.input);
    crack.start(t0, Math.random());
    crack.stop(t0 + 0.16);
    const n = 9 + Math.floor(strength * 8);
    for (let i = 0; i < n; i++) {
      const t = t0 + 0.03 + Math.random() * 0.45 + (i / n) * 0.2;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 3200 + Math.random() * 5200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03 + Math.random() * 0.03, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + Math.random() * 0.08);
      o.connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + 0.16);
    }
  }

  /**
   * Other cars' engines, placed in 3D around the listener with distance
   * fall-off and Doppler shift. `listener` is the camera.
   */
  opponents(
    cars: OpponentSound[],
    listener: { pos: { x: number; y: number; z: number }; fwd: { x: number; y: number; z: number }; up: { x: number; y: number; z: number }; vel: { x: number; y: number; z: number } },
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    const L = ctx.listener as any;
    if (L.positionX) {
      L.positionX.setTargetAtTime(listener.pos.x, t, 0.02);
      L.positionY.setTargetAtTime(listener.pos.y, t, 0.02);
      L.positionZ.setTargetAtTime(listener.pos.z, t, 0.02);
      L.forwardX.setTargetAtTime(listener.fwd.x, t, 0.02);
      L.forwardY.setTargetAtTime(listener.fwd.y, t, 0.02);
      L.forwardZ.setTargetAtTime(listener.fwd.z, t, 0.02);
      L.upX.setTargetAtTime(listener.up.x, t, 0.02);
      L.upY.setTargetAtTime(listener.up.y, t, 0.02);
      L.upZ.setTargetAtTime(listener.up.z, t, 0.02);
    } else if (L.setPosition) {
      L.setPosition(listener.pos.x, listener.pos.y, listener.pos.z);
      L.setOrientation(listener.fwd.x, listener.fwd.y, listener.fwd.z, listener.up.x, listener.up.y, listener.up.z);
    }
    for (const v of this.voices.values()) v.used = false;
    // the five nearest cars get a voice
    const near = cars
      .map((c) => ({ c, d: Math.hypot(c.pos.x - listener.pos.x, c.pos.z - listener.pos.z) }))
      .filter((x) => x.d < 260)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    for (const { c, d } of near) {
      let v = this.voices.get(c.id);
      if (!v) {
        v = this.makeVoice(ctx);
        this.voices.set(c.id, v);
      }
      v.used = true;
      // Doppler: speed of sound 343 m/s, from the closing speed along the line of sight
      const dx = c.pos.x - listener.pos.x;
      const dz = c.pos.z - listener.pos.z;
      const inv = 1 / Math.max(0.5, d);
      const srcToward = -(c.vel.x * dx + c.vel.z * dz) * inv;
      const lisToward = (listener.vel.x * dx + listener.vel.z * dz) * inv;
      const doppler = Math.min(1.35, Math.max(0.75, (343 + lisToward) / Math.max(200, 343 - srcToward)));
      const snd = c.sound ?? { pulses: 4, bright: 1 };
      const ev = snd.pulses === 0;
      const rpm = Math.max(ev ? 200 : 900, c.rpm * (c.rpmLimit ?? RPM_LIMIT));
      const fire = (rpm / 60) * (ev ? 4 : snd.pulses) * doppler;
      v.fire.frequency.setTargetAtTime(fire, t, 0.04);
      v.half.frequency.setTargetAtTime(ev ? fire * 1.5 : fire / 2, t, 0.04);
      v.filter.frequency.setTargetAtTime((500 + c.rpm * 2200 + c.throttle * 1400) * (ev ? 2.5 : snd.bright), t, 0.08);
      v.panner.positionX.setTargetAtTime(c.pos.x, t, 0.03);
      v.panner.positionY.setTargetAtTime(c.pos.y + 0.5, t, 0.03);
      v.panner.positionZ.setTargetAtTime(c.pos.z, t, 0.03);
      v.gain.gain.setTargetAtTime((0.16 + c.throttle * 0.1) * (ev ? 0.35 : 1), t, 0.08);
    }
    for (const [id, v] of this.voices) {
      if (!v.used) {
        v.gain.gain.setTargetAtTime(0, t, 0.2);
        if (!cars.some((c) => c.id === id)) {
          window.setTimeout(() => {
            try {
              v.fire.stop();
              v.half.stop();
            } catch {
              /* already stopped */
            }
          }, 800);
          this.voices.delete(id);
        }
      }
    }
  }

  private makeVoice(ctx: AudioContext): Voice {
    const fire = ctx.createOscillator();
    fire.setPeriodicWave(this.pulseWave(ctx, 24, 0.9));
    const half = ctx.createOscillator();
    half.setPeriodicWave(this.pulseWave(ctx, 12, 1.15, 1.4));
    const fg = ctx.createGain();
    fg.gain.value = 0.3;
    const hg = ctx.createGain();
    hg.gain.value = 0.22;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    const panner = ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 6;
    panner.rolloffFactor = 1.3;
    panner.maxDistance = 400;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    fire.connect(fg).connect(filter);
    half.connect(hg).connect(filter);
    filter.connect(gain).connect(panner).connect(this.master!);
    panner.connect(this.reverb!.input);
    fire.start();
    half.start();
    return { fire, half, filter, panner, gain, used: false };
  }

  /** Turbo blow-off valve venting when you lift. */
  private blowOff(strength: number) {
    if (!this.ctx || !this.noise) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(4200, t);
    f.frequency.exponentialRampToValueAtTime(1400, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.07 * strength, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random());
    src.stop(t + 0.45);
  }

  /** A single exhaust pop. */
  private pop(strength: number) {
    if (!this.ctx || !this.noise) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 250 + Math.random() * 500;
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(strength, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    src.connect(filter).connect(gain).connect(this.master!);
    src.start(t, Math.random());
    src.stop(t + 0.08);
  }

  impact(strength = 1) {
    if (!this.ctx || !this.noise) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // metal crunch: noise burst + a low thud
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900 + Math.random() * 900;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.5, 0.2 * strength), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(filter).connect(gain).connect(this.master!);
    gain.connect(this.reverb!.input);
    src.start(t, Math.random());
    src.stop(t + 0.35);
    if (strength > 0.6) {
      // heavy hit: a second, lower crumple of sheet metal
      const s2 = ctx.createBufferSource();
      s2.buffer = this.noise;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'lowpass';
      f2.frequency.value = 700;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.exponentialRampToValueAtTime(Math.min(0.45, 0.28 * strength), t + 0.03);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      s2.connect(f2).connect(g2).connect(this.master!);
      g2.connect(this.reverb!.input);
      s2.start(t, Math.random());
      s2.stop(t + 0.6);
    }
    const thud = ctx.createOscillator();
    thud.frequency.setValueAtTime(90, t);
    thud.frequency.exponentialRampToValueAtTime(40, t + 0.2);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(Math.min(0.5, 0.3 * strength), t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    thud.connect(tg).connect(this.master!);
    thud.start(t);
    thud.stop(t + 0.3);
  }

  beep(freq = 660, duration = 0.12, gainValue = 0.16) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(gainValue, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.master!);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  ui() {
    this.beep(880, 0.05, 0.05);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx!.currentTime, 0.05);
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    if (this.music) this.music.gain.gain.setTargetAtTime(on ? 0.05 : 0, this.ctx!.currentTime, 0.4);
  }

  dispose() {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    try {
      this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = undefined;
  }
}

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function clamp01(x: number) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
