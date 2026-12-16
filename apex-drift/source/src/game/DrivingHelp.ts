import * as THREE from 'three';
import { clamp } from '../lib/math';
import type { Track } from './Track';
import type { Vehicle } from './Vehicle';

export type HelpLevel = 'off' | 'steer' | 'full';
export interface HelpInput {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
  nitro: boolean;
  steerRad?: number;
}

/**
 * Driving help for touch screens. 'steer' follows the bends for you while
 * keeping the line you pick: your own steering moves you across the road.
 * 'full' also lifts and brakes before corners you arrive at too fast.
 * Changes `input` in place.
 */
export function drivingHelp(track: Track, v: Vehicle, input: HelpInput, level: HelpLevel, state: { lateral: number }, hint = -1) {
  if (level === 'off') return;
  const pos = new THREE.Vector3(v.position.x, 0, v.position.z);
  const near = track.nearest(pos, hint);
  const speed = v.speed;
  const hw = track.halfWidth;
  // way off the road (spun into the grass) or crawling: the player is in charge
  if (Math.abs(near.lateral) > hw + 14 || speed < 1) {
    state.lateral = near.lateral;
    return;
  }
  // back on the road after a slide: pick up from where the car is
  if (Math.abs(state.lateral - near.lateral) > 6) state.lateral = near.lateral;
  const user = input.steer;
  // the line the help holds: where you are, nudged by your own steering
  // With no steering it eases onto the racing line, which keeps the bends as
  // wide as the road allows; your own steering moves the line across.
  const N0 = track.samples.length;
  const aheadIdx = (near.index + Math.round((10 + Math.abs(speed) * 0.6) / (track.length / N0))) % N0;
  if (Math.abs(user) > 0.05) state.lateral += user * (3 + Math.abs(speed) * 0.08) / 60;
  else {
    const want = track.racingLine[aheadIdx];
    const step = (2.2 / 60) * Math.max(1, Math.abs(speed) / 20);
    state.lateral += clamp(want - state.lateral, -step, step);
  }
  const keep = hw - 1.6;
  state.lateral = clamp(state.lateral, -keep, keep);

  // Stanley-style path follower: match the road's direction, close the gap
  // to the chosen line, and add the bend's own curvature up front. It doesn't
  // overshoot the way aiming at a point ahead does.
  const N = track.samples.length;
  const q = v.quaternion;
  const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z));
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const ai = (near.index + Math.round((2 + Math.abs(speed) * 0.12) / (track.length / N))) % N;
  const t = track.samples[ai].t;
  const heading = Math.atan2(t.x * fz - t.z * fx, t.x * fx + t.z * fz);
  // facing the wrong way: no help
  if (Math.abs(heading) > 1.6) return;
  const cross = state.lateral - near.lateral;
  const v1 = Math.max(4, Math.abs(speed));
  const bend = Math.atan(2.62 * track.curvature[ai]);
  const limit = 0.58 / (1 + Math.abs(speed) / 9);
  // more lock than the front tyres can use only makes the car plough on
  const most = Math.max(limit * 1.25, Math.abs(bend) * 1.3);
  const follow = clamp(heading * 0.9 + Math.atan((1.1 * cross) / v1) + bend, -most, most);
  // your steering counts in full in the middle of the road and fades out near
  // the edge you're heading for, so a held button can't put you in the grass
  const room = keep - near.lateral * Math.sign(user);
  const gain = clamp(room / 3, 0, 1) * 0.35;
  input.steerRad = clamp(follow + user * limit * gain, -most, most);

  if (level === 'full' && !input.handbrake) {
    // the slowest speed the corners ahead allow, given how hard the car can
    // brake from here (about 0.75 g, a little short of the real limit)
    const prof = track.speedProfile;
    const ds = track.length / N;
    const decel = 7.2;
    const range = (speed * speed) / (2 * decel) + speed * 0.4 + 10;
    const steps = Math.ceil(range / ds);
    let target = Infinity;
    for (let k = 0; k <= steps; k += 2) {
      const idx = (near.index + k) % N;
      // the corner as it is on the line being driven, not the ideal one
      const kap = track.curvature[idx];
      const lat = Math.sign(kap) > 0 ? Math.max(state.lateral, near.lateral) : Math.min(state.lateral, near.lateral);
      const r = Math.abs(kap) > 1e-5 ? 1 / Math.abs(kap) - lat * Math.sign(kap) : 1e5;
      const onLine = Math.sqrt(7.6 * Math.max(12, r));
      const corner = Math.min(prof[idx] * 0.93, onLine);
      const allowed = Math.sqrt(corner * corner + 2 * decel * Math.max(0, k * ds - speed * 0.3));
      if (allowed < target) target = allowed;
    }
    // off the tarmac the grip is gone: slow right down until back on it
    if (Math.abs(near.lateral) > hw + 0.5) target = Math.min(target, 16);
    // running out of road: ease off
    else if (Math.abs(near.lateral) > keep) target *= 0.9;
    const over = speed - target;
    if (over > 0) {
      input.throttle = Math.min(input.throttle, clamp(1 - over * 0.5, 0, 1));
      input.nitro = false;
      if (over > 1.2) input.brake = Math.max(input.brake, clamp(over * 0.2, 0, 0.9));
    }
  }
}
