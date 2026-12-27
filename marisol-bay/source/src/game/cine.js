// Story scenes: letterboxed camera shots with subtitles. The player can't move while a scene
// plays, nobody can hurt them, and Skip (E, Enter or the button) jumps to the end.
import * as THREE from 'three';
import { clamp } from '../util.js';

const ease = (t) => t * t * (3 - 2 * t);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Cine {
  constructor(game) {
    this.g = game;
    this.active = false;
    this.shots = [];
    this.i = 0;
    this.t = 0;
    this.onEnd = null;
    this.skipReq = false;
  }

  /**
   * shots: [{ cam:[x,y,z], camTo?, look:[x,y,z], lookTo?, dur, line?:[name, text], talker?, listener?, fn? }]
   */
  play(shots, onEnd) {
    if (!shots.length) { onEnd && onEnd(); return; }
    const g = this.g;
    this.active = true;
    this.shots = shots;
    this.i = -1;
    this.t = 0;
    this.onEnd = onEnd;
    this.skipReq = false;
    g.cutscene = true;
    g.hud.letterbox(true);
    g.hud.subQ.length = 0; g.hud.subT = 0;
    const pl = g.player;
    if (pl.ped) { pl.ped.vel.set(0, 0, 0); pl.aiming = false; }
    this.next();
  }

  next() {
    const g = this.g;
    const prev = this.shots[this.i];
    if (prev && prev.talker && !prev.talker.dead) prev.talker.state = prev.talker.ai && prev.talker.ai.anim || 'idle';
    this.i++;
    this.t = 0;
    const s = this.shots[this.i];
    if (!s) return this.finish();
    if (s.fn) s.fn();
    if (s.line) { g.hud.subQ.length = 0; g.hud.subT = 0; g.hud.subtitle(s.line[0], s.line[1], Math.max(1.2, s.dur - 0.15)); }
    if (s.talker && !s.talker.dead) {
      s.talker.state = 'talk';
      if (s.listener) s.talker.h = Math.atan2(s.listener.x - s.talker.x, s.listener.z - s.talker.z);
    }
    if (s.listener && s.talker && !s.listener.dead) s.listener.h = Math.atan2(s.talker.x - s.listener.x, s.talker.z - s.listener.z);
  }

  skip() { if (this.active) this.skipReq = true; }

  finish() {
    const g = this.g;
    // run what the remaining shots would have set up
    for (let k = Math.max(0, this.i + 1); k < this.shots.length; k++) if (this.shots[k].fn) this.shots[k].fn();
    for (const s of this.shots) if (s.talker && !s.talker.dead && s.talker.state === 'talk') s.talker.state = s.talker.ai && s.talker.ai.anim || 'idle';
    this.active = false;
    this.shots = [];
    g.cutscene = false;
    g.hud.letterbox(false);
    g.hud.subQ.length = 0; g.hud.subT = 0;
    const pl = g.player;
    g.camRig.snap(pl.vehicle ? pl.vehicle.h : pl.ped.h);
    const cb = this.onEnd; this.onEnd = null;
    cb && cb();
  }

  /** drives the camera; returns a yaw for systems that want one */
  update(dt, input) {
    const g = this.g, cam = g.camera;
    if (input && (input.action || input.jump)) this.skipReq = true;
    if (this.skipReq) { this.skipReq = false; this.i = this.shots.length; this.finish(); return g.camRig.yaw; }
    const s = this.shots[this.i];
    if (!s) { this.finish(); return g.camRig.yaw; }
    this.t += dt;
    const f = ease(clamp(this.t / s.dur, 0, 1));
    _a.set(...s.cam);
    if (s.camTo) _a.lerp(_b.set(...s.camTo), f);
    cam.position.copy(_a);
    _a.set(...s.look);
    if (s.lookTo) _a.lerp(_b.set(...s.lookTo), f);
    cam.lookAt(_a);
    const fov = s.fov || 42;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (this.t >= s.dur) this.next();
    return Math.atan2(_a.x - cam.position.x, _a.z - cam.position.z);
  }
}

/** an over-the-shoulder shot of `talker` past `listener`'s shoulder */
export function shoulderShot(listener, talker, line, dur, side = 1) {
  const lx = listener.x, lz = listener.z, ly = listener.pos ? listener.pos.y : listener.y || 0;
  const tx = talker.x, tz = talker.z, ty = talker.pos ? talker.pos.y : talker.y || 0;
  let dx = tx - lx, dz = tz - lz;
  const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  const rx = -dz * side, rz = dx * side;
  const back = 1.25 + Math.min(1.5, d * 0.15);
  const cam = [lx - dx * back + rx * 0.62, ly + 1.68, lz - dz * back + rz * 0.62];
  const camTo = [cam[0] + dx * 0.25, cam[1] - 0.02, cam[2] + dz * 0.25];
  return { cam, camTo, look: [tx, ty + 1.5, tz], dur: dur || Math.max(2.6, line[1].length * 0.062), line, talker, listener };
}

/** a slow establishing move around a point */
export function establish(x, z, y = 14, r = 40, a0 = 0, a1 = 0.6, dur = 4, line = null) {
  return {
    cam: [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], camTo: [x + Math.cos(a1) * r * 0.85, y * 0.8, z + Math.sin(a1) * r * 0.85],
    look: [x, 3, z], lookTo: [x, 2, z], dur, line, fov: 50,
  };
}
