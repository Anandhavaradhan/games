import * as THREE from 'three';
import { clamp, damp } from '../lib/math';
import type { Track } from './Track';

export type CameraMode = 'chase' | 'hood' | 'orbit' | 'tv';

interface TvSpot {
  pos: THREE.Vector3;
  /** distance along the lap, metres */
  arc: number;
}

export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  mode: CameraMode = 'chase';
  shake = 0;
  private pos = new THREE.Vector3(0, 6, -14);
  private quat = new THREE.Quaternion();
  private look = new THREE.Vector3();
  private fov = 64;
  private orbitAngle = 0;
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private tmpC = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private tmpM = new THREE.Matrix4();
  /** Showroom framing: a long lens from further away, like a car photographer. */
  cinematic = false;
  private track?: Track;
  private tvSpots: TvSpot[] = [];
  private tvActive = -1;
  private tvHint = -1;
  private tvLook = new THREE.Vector3();
  private tvPrev = new THREE.Vector3();
  private tvVel = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 4200);
    this.camera.position.copy(this.pos);
  }

  snapOrbit(carPos: THREE.Vector3, angle: number, lookShift = 0) {
    this.orbitAngle = angle;
    const target = carPos.clone().add(new THREE.Vector3(0, 0.75, 0));
    target.x -= Math.sin(angle) * lookShift;
    target.z += Math.cos(angle) * lookShift;
    const r = this.orbitRadius();
    this.pos.set(
      target.x + Math.cos(angle) * r,
      target.y + (this.cinematic ? 0.95 : 2.1),
      target.z + Math.sin(angle) * r,
    );
    this.fov = this.orbitFov();
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.look.copy(target);
    this.tmpM.lookAt(this.pos, this.look, new THREE.Vector3(0, 1, 0));
    this.quat.setFromRotationMatrix(this.tmpM);
    this.camera.position.copy(this.pos);
    this.camera.quaternion.copy(this.quat);
  }

  private orbitRadius() {
    if (!this.cinematic) return 10.2;
    return this.camera.aspect < 1 ? 26 : 17.5;
  }

  private orbitFov() {
    return this.cinematic ? 30 : 52;
  }

  /** Distance from the camera to what it is looking at, for depth of field. */
  focusDistance() {
    return this.camera.position.distanceTo(this.look);
  }

  /**
   * Trackside broadcast cameras: one every ~110 m, a few metres outside the
   * barrier on the outside of corners, about 4 m up on a pole or stand.
   */
  setTrack(track: Track, heightAt: (x: number, z: number) => number) {
    this.track = track;
    this.tvSpots = [];
    const n = track.samples.length;
    const count = Math.max(8, Math.round(track.length / 110));
    for (let j = 0; j < count; j++) {
      const i = Math.floor((j / count) * n);
      const f = track.samples[i];
      const k = track.curvature[i];
      const side = k > 1 / 400 ? -1 : k < -1 / 400 ? 1 : j % 2 ? 1 : -1;
      const lat = side > 0 ? track.barrierL[i] + 3.5 : -(track.barrierR[i] + 3.5);
      const pos = f.p.clone().addScaledVector(f.n, lat);
      pos.y = Math.max(heightAt(pos.x, pos.z), f.p.y) + 4.2;
      this.tvSpots.push({ pos, arc: (j / count) * track.length });
    }
    this.tvActive = -1;
  }

  private updateTv(dt: number, carPos: THREE.Vector3, carQuat: THREE.Quaternion, elapsed: number) {
    const track = this.track!;
    const n = track.samples.length;
    this.tvHint = track.nearestIndex(carPos.x, carPos.z, this.tvHint);
    const carArc = (this.tvHint / n) * track.length;
    // the first camera that the car has not yet passed by more than 25 m
    let best = 0;
    let bestAhead = Infinity;
    for (let j = 0; j < this.tvSpots.length; j++) {
      let ahead = this.tvSpots[j].arc - carArc;
      if (ahead < -track.length / 2) ahead += track.length;
      if (ahead > track.length / 2) ahead -= track.length;
      if (ahead >= -25 && ahead < bestAhead) {
        bestAhead = ahead;
        best = j;
      }
    }
    const cut = best !== this.tvActive;
    // follow the car with a little lead, like an operator anticipating it
    if (cut || dt <= 0) this.tvVel.set(0, 0, 0);
    else this.tvVel.lerp(this.tmpA.copy(carPos).sub(this.tvPrev).divideScalar(dt), 1 - Math.exp(-8 * dt));
    this.tvPrev.copy(carPos);
    const forward = this.tmpA.set(0, 0, 1).applyQuaternion(carQuat);
    const target = this.tmpB.copy(carPos).addScaledVector(forward, 0.6).addScaledVector(this.tvVel, 1 / 14);
    target.y += 0.7;
    this.tvActive = best;
    const spot = this.tvSpots[best].pos;
    // an operator's hands: slow, slightly uneven drift around the target
    target.x += Math.sin(elapsed * 0.7) * 0.25 + Math.sin(elapsed * 1.9) * 0.08;
    target.y += Math.sin(elapsed * 0.9 + 1.3) * 0.12;
    if (cut) this.tvLook.copy(target);
    else this.tvLook.lerp(target, 1 - Math.exp(-14 * dt));
    this.pos.copy(spot);
    this.look.copy(this.tvLook);
    this.tmpM.lookAt(this.pos, this.look, this.tmpA.set(0, 1, 0));
    this.quat.setFromRotationMatrix(this.tmpM);
    this.camera.position.copy(this.pos);
    this.camera.quaternion.copy(this.quat);
    // zoom so that the car fills a similar part of the frame at any distance
    const d = Math.max(4, this.pos.distanceTo(this.look));
    const wantFov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(3.6 / d)), 6, 62);
    this.fov = cut ? wantFov : damp(this.fov, wantFov, 6, dt);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  /** Puts the camera back to the same starting state for a race: chosen view, no shake, default lens. */
  resetForRace(mode: CameraMode) {
    this.mode = mode;
    this.cinematic = false;
    this.shake = 0;
    this.orbitAngle = 0;
    this.tvActive = -1;
    this.tvHint = -1;
    this.tvVel.set(0, 0, 0);
    this.fov = mode === 'hood' ? 66 : 58;
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }

  snapTo(carPos: THREE.Vector3, carQuat: THREE.Quaternion) {
    const forward = this.tmpA.set(0, 0, 1).applyQuaternion(carQuat);
    this.pos.copy(carPos).addScaledVector(forward, -8).add(this.tmpB.set(0, 3.2, 0));
    this.look.copy(carPos).addScaledVector(forward, 8).add(this.tmpB.set(0, 1, 0));
    this.tmpM.lookAt(this.pos, this.look, this.tmpB.set(0, 1, 0));
    this.quat.setFromRotationMatrix(this.tmpM);
    this.camera.position.copy(this.pos);
    this.camera.quaternion.copy(this.quat);
  }

  /** Driver's eye, car-local, relative to the chassis centre; used by the in-car view. */
  eye: THREE.Vector3 | null = null;

  update(
    dt: number,
    carPos: THREE.Vector3,
    carQuat: THREE.Quaternion,
    speedRatio: number,
    nitro: boolean,
    elapsed: number,
    lookShift = 0,
  ) {
    const shake = this.shake;
    this.shake = Math.max(0, this.shake - dt * 3.2);

    if (this.mode === 'orbit') {
      this.orbitAngle += dt * (this.cinematic ? 0.07 : 0.12);
      const r = this.orbitRadius();
      const target = this.tmpA.copy(carPos).add(this.tmpB.set(0, 0.75, 0));
      if (lookShift) {
        target.x -= Math.sin(this.orbitAngle) * lookShift;
        target.z += Math.cos(this.orbitAngle) * lookShift;
      }
      const desired = this.tmpB.set(
        target.x + Math.cos(this.orbitAngle) * r,
        target.y + (this.cinematic ? 0.95 : 2.4) + Math.sin(elapsed * 0.4) * (this.cinematic ? 0.12 : 0.25),
        target.z + Math.sin(this.orbitAngle) * r,
      );
      this.pos.lerp(desired, 1 - Math.exp(-3 * dt));
      this.look.lerp(target, 1 - Math.exp(-5 * dt));
      this.tmpM.lookAt(this.pos, this.look, this.tmpA.set(0, 1, 0));
      this.quat.slerp(this.tmpQ.setFromRotationMatrix(this.tmpM), 1 - Math.exp(-4 * dt));
      this.camera.position.copy(this.pos);
      this.camera.quaternion.copy(this.quat);
      this.fov = damp(this.fov, this.orbitFov(), 3, dt);
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.mode === 'tv' && this.track && this.tvSpots.length) {
      this.updateTv(dt, carPos, carQuat, elapsed);
      return;
    }

    const forward = this.tmpA.set(0, 0, 1).applyQuaternion(carQuat);
    const up = this.tmpB.set(0, 1, 0);

    if (this.mode === 'hood' && this.eye) {
      // in the driver's seat: fixed to the car, looking out through the windscreen
      const desired = this.eye.clone().applyQuaternion(carQuat).add(carPos);
      this.pos.lerp(desired, 1 - Math.exp(-40 * dt));
      const carUp = this.tmpC.set(0, 1, 0).applyQuaternion(carQuat).lerp(up, 0.6).normalize();
      this.look.copy(desired).addScaledVector(forward, 20).add(new THREE.Vector3(0, -0.9, 0));
      this.tmpM.lookAt(this.pos, this.look, carUp);
      this.quat.slerp(this.tmpQ.setFromRotationMatrix(this.tmpM), 1 - Math.exp(-30 * dt));
    } else if (this.mode === 'hood') {
      const desired = carPos.clone().addScaledVector(forward, 0.2).add(new THREE.Vector3(0, 0.47, 0));
      this.pos.lerp(desired, 1 - Math.exp(-26 * dt));
      this.look.copy(carPos).addScaledVector(forward, 22).add(new THREE.Vector3(0, 0.3, 0));
      this.tmpM.lookAt(this.pos, this.look, up);
      this.quat.slerp(this.tmpQ.setFromRotationMatrix(this.tmpM), 1 - Math.exp(-18 * dt));
    } else {
      const portrait = this.camera.aspect < 1 ? 1.35 : 1;
      const back = (6.3 + speedRatio * 1.3) * portrait;
      const height = (1.95 + speedRatio * 0.15) * (this.camera.aspect < 1 ? 1.2 : 1);
      const desired = carPos.clone().addScaledVector(forward, -back).add(new THREE.Vector3(0, height, 0));
      desired.y = Math.max(0.9, desired.y);
      this.pos.lerp(desired, 1 - Math.exp(-7.5 * dt));
      this.look.copy(carPos).addScaledVector(forward, 6).add(new THREE.Vector3(0, 0.55, 0));
      this.tmpM.lookAt(this.pos, this.look, up);
      this.quat.slerp(this.tmpQ.setFromRotationMatrix(this.tmpM), 1 - Math.exp(-10 * dt));
    }

    const shakeAmt = shake * 0.08;
    this.camera.position.copy(this.pos);
    if (shakeAmt > 0.0001) {
      this.camera.position.x += (Math.random() - 0.5) * shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * shakeAmt;
      this.camera.position.z += (Math.random() - 0.5) * shakeAmt;
    }
    this.camera.quaternion.copy(this.quat);

    const targetFov = (this.mode === 'hood' ? 66 : 58) + speedRatio * 10 + (nitro ? 4 : 0);
    this.fov = damp(this.fov, targetFov, 3.5, dt);
    this.camera.fov = clamp(this.fov, 45, 110);
    this.camera.updateProjectionMatrix();
  }

  setAspect(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
