// Third-person camera: orbit over the shoulder on foot, a lagging chase camera in vehicles,
// and it pulls in so buildings never block the view.
import * as THREE from 'three';
import { clamp, damp, dampAngle, wrapAngle } from '../util.js';

const MODES = [
  { dist: 6.2, height: 1.9, look: 1.2 }, // chase
  { dist: 9.5, height: 2.9, look: 1.3 }, // far
  { dist: 4.4, height: 1.55, look: 1.0 }, // close
];

export class CameraRig {
  constructor(camera, game) {
    this.cam = camera;
    this.g = game;
    this.yaw = 0; // camera looks along (sin yaw, cos yaw)
    this.pitch = 0.18;
    this.mode = 0;
    this.manualT = 0;
    this.dist = 4;
    this.pos = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.shake = 0;
    this.fovBase = 62;
    this.aimBlend = 0;
  }

  /** jump straight behind a heading (after a teleport) */
  snap(h) { this.yaw = h; this.pitch = 0.18; this.manualT = 0; this.target.set(9e9, 0, 0); this.dist = 0.8; }

  addShake(a) { this.shake = Math.min(1.2, this.shake + a); }

  update(dt, input, player) {
    const cam = this.cam;
    const v = player.vehicle;
    if (input.camera) this.mode = (this.mode + 1) % MODES.length;
    // look input
    if (Math.abs(input.lookX) + Math.abs(input.lookY) > 0.0001) this.manualT = 1.6;
    this.yaw -= input.lookX;
    this.pitch = clamp(this.pitch + input.lookY, -0.55, 1.1);
    this.manualT -= dt;
    let tx, ty, tz, dist, height;
    if (v) {
      const M = MODES[this.mode];
      const big = v.spec.len > 5 ? 1.25 : v.model.bike || v.spec.kind === 'jetski' ? 0.8 : 1;
      dist = M.dist * big + Math.min(v.speed * 0.05, 1.6);
      height = M.height * big;
      tx = v.x; ty = v.y + M.look * big; tz = v.z;
      // auto-follow behind the car after the player stops looking around
      if (this.manualT <= 0) {
        const fwd = v.phys.forwardSpeed;
        const behind = fwd < -2 ? v.h + Math.PI : v.h;
        this.yaw = dampAngle(this.yaw, behind, v.speed > 2 ? 3.2 : 0.8, dt);
        this.pitch = damp(this.pitch, 0.16, 2, dt);
      }
      if (input.lookBack) { this.yaw = v.h + Math.PI; }
      this.aimBlend = damp(this.aimBlend, 0, 8, dt);
    } else {
      const p = player.ped;
      const aim = player.aiming ? 1 : 0;
      this.aimBlend = damp(this.aimBlend, aim, 10, dt);
      dist = (p.inWater ? 4.2 : 3.6) * (1 - this.aimBlend * 0.45);
      height = 1.25;
      // shoulder offset to the right, more when aiming
      const sx = Math.cos(this.yaw) * -0.45 * (0.5 + this.aimBlend), sz = -Math.sin(this.yaw) * -0.45 * (0.5 + this.aimBlend);
      tx = p.x + sx; ty = p.pos.y + 1.55 + (p.state === 'fall' && p.onGround ? -0.8 : 0); tz = p.z + sz;
      if (this.manualT <= 0 && p.speedNow > 1.5 && !player.aiming) this.yaw = dampAngle(this.yaw, p.h, 0.9, dt);
      if (this.g.inInterior) dist = Math.min(dist, 3);
    }
    this.target.x = damp(this.target.x, tx, v ? 14 : 20, dt);
    this.target.y = damp(this.target.y, ty, 10, dt);
    this.target.z = damp(this.target.z, tz, v ? 14 : 20, dt);
    if (this.target.distanceTo(_t.set(tx, ty, tz)) > 8) this.target.set(tx, ty, tz);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dx = -Math.sin(this.yaw) * cp, dz = -Math.cos(this.yaw) * cp, dy = sp;
    let want = dist;
    // keep buildings out of the way
    const w = this.g.inInterior ? this.g.inInterior.rayCam(this.target, dx, dy, dz, want) : this.g.world.rayFraction(this.target.x, this.target.y, this.target.z, this.target.x + dx * want, this.target.y + dy * want + height * 0.3, this.target.z + dz * want) * want;
    want = Math.max(0.8, Math.min(want, w - 0.3));
    this.dist = want < this.dist ? want : damp(this.dist, want, 4, dt);
    cam.position.set(this.target.x + dx * this.dist, this.target.y + dy * this.dist + height * 0.3 * (this.dist / dist), this.target.z + dz * this.dist);
    // never go below the ground or water line
    const gy = this.g.groundAt(cam.position.x, cam.position.z) + 0.35;
    if (cam.position.y < gy) cam.position.y = gy;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2.5);
      const s = this.shake * 0.12;
      cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.position.z += (Math.random() - 0.5) * s;
    }
    cam.lookAt(this.target.x - dx * 4, this.target.y + (v ? 0 : -0.05) - dy * 0.4, this.target.z - dz * 4);
    const fov = this.fovBase + (v ? Math.min(v.speed * 0.25, 14) : 0) - this.aimBlend * 14;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = damp(cam.fov, fov, 4, dt); cam.updateProjectionMatrix(); }
    return this.yaw;
  }
}

const _t = new THREE.Vector3();
export { wrapAngle };
