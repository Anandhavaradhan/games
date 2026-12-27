// Shooting: hitscan rays from the crosshair for the player, aimed shots with misses for
// officers and rivals, tracers, muzzle flashes and impacts.
import * as THREE from 'three';

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3();

function rayCapsule(o, d, px, py0, py1, pz, r) {
  // ray vs vertical capsule (as a cylinder plus a height range)
  const ox = o.x - px, oz = o.z - pz;
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-8) return Infinity;
  const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return Infinity;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0) return Infinity;
  const y = o.y + d.y * t;
  return y >= py0 && y <= py1 ? t : Infinity;
}

function rayObb(o, d, v) {
  // ray vs vehicle box (yaw only)
  const sh = Math.sin(v.h), ch = Math.cos(v.h);
  const rx = o.x - v.x, rz = o.z - v.z;
  const lo = { f: rx * sh + rz * ch, s: rx * ch - rz * sh, y: o.y - v.y };
  const ld = { f: d.x * sh + d.z * ch, s: d.x * ch - d.z * sh, y: d.y };
  let t0 = 0, t1 = 1e9;
  for (const [p, q, hi, lo2] of [[lo.f, ld.f, v.spec.len / 2, -v.spec.len / 2], [lo.s, ld.s, v.spec.wid / 2, -v.spec.wid / 2], [lo.y, ld.y, v.spec.hgt, 0.2]]) {
    if (Math.abs(q) < 1e-9) { if (p < lo2 || p > hi) return Infinity; continue; }
    let ta = (lo2 - p) / q, tb = (hi - p) / q;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return Infinity;
  }
  return t0;
}

export class Combat {
  constructor(game) {
    this.g = game;
    this.tracers = [];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 24), 3));
    this.lineGeo = geo;
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false;
    game.scene.add(this.lines);
    this.flash = new THREE.PointLight(0xffc070, 0, 10, 2);
    game.scene.add(this.flash);
    this.flashT = 0;
  }

  /** cast a ray, return {t, ped, vehicle, point} */
  cast(o, d, maxT, ignore) {
    const g = this.g;
    let best = { t: maxT, ped: null, vehicle: null };
    const wf = g.inInterior ? g.inInterior.rayFraction(o, d, maxT) : g.world.rayFraction(o.x, o.y, o.z, o.x + d.x * maxT, o.y + d.y * maxT, o.z + d.z * maxT) * maxT;
    if (wf < best.t) best.t = wf;
    if (o.y + d.y * best.t < 0 && d.y < 0) best.t = Math.min(best.t, -o.y / d.y);
    for (const p of g.peds) {
      if (p === ignore || p.vehicle || (p.dead && p.onGround)) continue;
      if (Math.abs(p.x - o.x) > maxT || Math.abs(p.z - o.z) > maxT) continue;
      const lying = p.state === 'fall' && p.onGround;
      const t = rayCapsule(o, d, p.x, p.pos.y, p.pos.y + (lying ? 0.4 : 1.8), p.z, lying ? 0.6 : 0.32);
      if (t < best.t) best = { t, ped: p, vehicle: null };
    }
    for (const v of g.vehicles) {
      if (ignore && ignore.vehicle === v) continue;
      if (Math.abs(v.x - o.x) > maxT || Math.abs(v.z - o.z) > maxT) continue;
      const t = rayObb(o, d, v);
      if (t < best.t) best = { t, ped: null, vehicle: v };
    }
    best.point = new THREE.Vector3().copy(o).addScaledVector(d, best.t);
    return best;
  }

  playerShoot(pl) {
    const g = this.g, cam = g.camera;
    // ray from the crosshair, starting past the player
    _o.copy(cam.position);
    cam.getWorldDirection(_d);
    const along = (pl.ped.x - _o.x) * _d.x + (pl.ped.pos.y + 1.5 - _o.y) * _d.y + (pl.ped.z - _o.z) * _d.z;
    _o.addScaledVector(_d, Math.max(0, along + 0.4));
    const hit = this.cast(_o, _d, 140, pl.ped);
    const muzzle = _v.set(pl.ped.x + Math.sin(pl.ped.h) * 0.55 - Math.cos(pl.ped.h) * 0.12, pl.ped.pos.y + 1.42, pl.ped.z + Math.cos(pl.ped.h) * 0.55 + Math.sin(pl.ped.h) * 0.12);
    this.tracer(muzzle, hit.point);
    this.muzzle(muzzle);
    g.audio && g.audio.gunshot(muzzle.x, muzzle.z, true);
    this.impact(hit, 34, pl.ped);
    g.onPlayerShot && g.onPlayerShot(_o, _d, hit);
    g.crimeAt(pl.x, pl.z, 2, 'shots', 40);
  }

  npcShoot(shooter, pl, accMul = 1) {
    const g = this.g;
    const from = new THREE.Vector3(shooter.x + Math.sin(shooter.h) * 0.55, shooter.pos.y + 1.42, shooter.z + Math.cos(shooter.h) * 0.55);
    const tgt = new THREE.Vector3(pl.x, pl.y + (pl.vehicle ? 1 : 1.2), pl.z);
    const dist = from.distanceTo(tgt);
    const moving = pl.vehicle ? pl.vehicle.speed : pl.ped.speedNow;
    const chance = Math.min(0.9, Math.max(0.12, 0.65 - dist * 0.012 - moving * 0.02) * accMul);
    const hitIt = Math.random() < chance;
    if (!hitIt) tgt.add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.2) * 1.5, (Math.random() - 0.5) * 3));
    const d = tgt.clone().sub(from).normalize();
    const hit = this.cast(from, d, dist + 8, shooter);
    this.tracer(from, hit.point);
    this.muzzle(from);
    g.audio && g.audio.gunshot(from.x, from.z, false);
    if (hitIt && (hit.ped === pl.ped || (pl.vehicle && hit.vehicle === pl.vehicle))) {
      if (pl.vehicle) { pl.vehicle.damage(4); if (Math.random() < 0.35) pl.hurt(5, from.x, from.z, 0); }
      else pl.hurt(9, from.x, from.z, 0.6);
    } else this.impact(hit, 20, shooter);
  }

  /** an NPC (a partner, a guard) shoots at any ped or vehicle. acc 0..1 */
  shootAt(shooter, target, acc = 0.5, dmg = 30) {
    const g = this.g;
    const from = new THREE.Vector3(shooter.x + Math.sin(shooter.h) * 0.55, (shooter.pos ? shooter.pos.y : shooter.y) + 1.42, shooter.z + Math.cos(shooter.h) * 0.55);
    const ty = target.pos ? target.pos.y + 1.2 : (target.y || 0) + 0.9;
    const tgt = new THREE.Vector3(target.x, ty, target.z);
    const dist = from.distanceTo(tgt);
    const hitIt = Math.random() < Math.max(0.1, acc - dist * 0.01);
    if (!hitIt) tgt.add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.3) * 1.5, (Math.random() - 0.5) * 3));
    const d = tgt.clone().sub(from).normalize();
    const hit = this.cast(from, d, dist + 6, shooter.pos ? shooter : null);
    this.tracer(from, hit.point);
    this.muzzle(from);
    g.audio && g.audio.gunshot(from.x, from.z, false);
    if (hit.ped === g.player.ped) return; // partners never hit the player
    if (hit.ped || hit.vehicle) this.impact(hit, hit.vehicle ? dmg * 0.4 : dmg, shooter);
    else this.impact(hit, 0, shooter);
    return hit;
  }

  impact(hit, dmg, shooter) {
    const g = this.g, fx = g.effects;
    if (hit.ped) {
      hit.ped.hurt(dmg, shooter.x, shooter.z, 1.5);
      fx && fx.spawn('fire', hit.point.x, hit.point.y, hit.point.z, 0, 0.5, 0, 0.2, 0.2, 0x8a1010);
      g.onPedHit && g.onPedHit(hit.ped, shooter);
    } else if (hit.vehicle) {
      hit.vehicle.damage(6);
      fx && fx.sparks(hit.point.x, hit.point.y, hit.point.z, 6);
      if (hit.vehicle.role === 'parked') hit.vehicle.alarmT = 10;
    } else {
      fx && fx.dust(hit.point.x, hit.point.y, hit.point.z);
      fx && fx.sparks(hit.point.x, hit.point.y, hit.point.z, 3);
    }
  }

  tracer(a, b) {
    this.tracers.push({ a: a.clone(), b: b.clone(), t: 0.06 });
    if (this.tracers.length > 24) this.tracers.shift();
  }
  muzzle(p) { this.flash.position.copy(p); this.flash.intensity = 60; this.flashT = 0.05; }

  update(dt) {
    const pos = this.lineGeo.attributes.position.array;
    let n = 0;
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.t -= dt;
      if (t.t <= 0) { this.tracers.splice(i, 1); continue; }
    }
    for (const t of this.tracers) {
      pos.set([t.a.x, t.a.y, t.a.z, t.b.x, t.b.y, t.b.z], n * 6);
      n++;
    }
    this.lineGeo.setDrawRange(0, n * 2);
    this.lineGeo.attributes.position.needsUpdate = true;
    this.flashT -= dt;
    if (this.flashT <= 0) this.flash.intensity = 0;
  }
}
