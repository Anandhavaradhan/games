// Detailed people: three CC0 MakeHuman characters (exported by Dramatis) on the
// Universal Animation Library skeleton, with Quaternius' CC0 walk cycle.
// Every pose of the procedural rig (personModel.js) is retargeted onto the real
// skeleton, and walking and running blend in the motion-captured style walk.
// If the files can't load, people stay procedural (nothing else changes).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildRig, animatePerson } from './personModel.js';

const FILES = { m_casual: 'm_casual.gltf.json', m_work: 'm_work.gltf.json', f_sport: 'f_sport.gltf.json' };
// procedural bone -> real bone
const MAP = { hips: 'pelvis', spine: 'spine_01', chest: 'spine_02', neck: 'neck_01', head: 'Head', uaL: 'upperarm_l', faL: 'lowerarm_l', uaR: 'upperarm_r', faR: 'lowerarm_r', thL: 'thigh_l', shinL: 'calf_l', thR: 'thigh_r', shinR: 'calf_r' };
const CHAIN = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const LIMBS = /^(thigh|calf|upperarm)_/;
const INV_MAP = Object.fromEntries(Object.entries(MAP).map(([a, b]) => [b, a]));
// how strongly running exaggerates the walk, per bone
const RUN_AMP = { thigh_l: 1.75, thigh_r: 1.75, calf_l: 1.6, calf_r: 1.6, upperarm_l: 1.8, upperarm_r: 1.8, lowerarm_l: 3.2, lowerarm_r: 3.2, foot_l: 1.3, foot_r: 1.3, spine_02: 1.6, spine_03: 1.4, pelvis: 1.3 };
// garment colour regions: uv.y below the split is the top (glTF uv origin is the image's top-left)
const GARMENT = {
  m_casual: { split: 0.42, top: [0.596, 0.681, 0.543], bot: [0.585, 0.468, 0.514], cuff: 0 },
  m_work: { split: -1, top: [0.599, 0.468, 0.393], bot: [0.599, 0.468, 0.393], cuff: 0 },
  f_sport: { split: 0.47, top: [0.597, 0.683, 0.538], bot: [0, 0, 0.358], cuff: 1 },
};

export const HUMANS = { ready: false, failed: false, templates: {}, walk: null, manifest: null };

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _c = new THREE.Color();

function baseUrl() {
  try { return new URL('./models/people/', document.baseURI).href; } catch { return './models/people/'; }
}

/** load everything in the background; resolves true when the detailed people can be used */
export async function loadHumans() {
  if (HUMANS.ready || HUMANS.failed) return HUMANS.ready;
  try {
    const base = baseUrl();
    const [walk, manifest] = await Promise.all([fetch(base + 'walk.json').then((r) => r.json()), fetch(base + 'manifest.json').then((r) => r.json())]);
    const loader = new GLTFLoader();
    const entries = await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await loader.loadAsync(base + f)]));
    installHumans(Object.fromEntries(entries), walk, manifest);
  } catch (e) {
    HUMANS.failed = true;
    console.warn('Detailed people unavailable, keeping the simple ones:', e && e.message);
  }
  return HUMANS.ready;
}

/** prepare the templates (also used by the tests, which parse the files themselves) */
export function installHumans(gltfs, walk, manifest) {
  for (const [key, gltf] of Object.entries(gltfs)) HUMANS.templates[key] = prepTemplate(key, gltf.scene || gltf);
  HUMANS.walk = prepWalk(walk, HUMANS.templates.m_casual);
  HUMANS.manifest = manifest || {};
  HUMANS.ready = true;
}

function boneMap(scene) {
  const out = {};
  scene.traverse((o) => { if (o.isBone) out[o.name] = o; });
  return out;
}

function prepTemplate(key, scene) {
  scene.position.set(0, 0, 0); scene.rotation.set(0, 0, 0); scene.scale.set(1, 1, 1);
  scene.updateMatrixWorld(true);
  const bones = boneMap(scene);
  const rest = {};
  const down = (side) => new THREE.Vector3(side * Math.sin(0.05), -Math.cos(0.05), 0);
  for (const n of CHAIN) {
    const b = bones[n];
    const wq = b.getWorldQuaternion(new THREE.Quaternion());
    rest[n] = { local: b.quaternion.clone(), world: wq, neutral: wq.clone(), pos: b.position.clone() };
  }
  // the export is in a T-pose: the neutral pose hangs the arms down by the sides
  const wp = (n) => bones[n].getWorldPosition(new THREE.Vector3());
  for (const [s, side] of [['l', 1], ['r', -1]]) {
    const segs = [['upperarm_' + s, 'lowerarm_' + s], ['lowerarm_' + s, 'hand_' + s], ['hand_' + s, 'middle_01_' + s]];
    for (const [a, b] of segs) {
      const d = wp(b).sub(wp(a)).normalize();
      _q.setFromUnitVectors(d, down(side));
      rest[a].neutral.premultiply(_q);
    }
  }
  const root = bones.root;
  const rootWorldInv = root.matrixWorld.clone().invert();
  const pelvisH = wp('pelvis').y;
  let height = 0;
  scene.traverse((o) => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); } });
  height = wp('Head').y + 0.16;
  // materials by role
  const mats = {};
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
    const n = o.material.name || o.name;
    const role = n === 'body' ? 'body' : n === 'hair' ? 'hair' : n.startsWith('garment_shoes') ? 'shoes' : n.startsWith('garment') ? 'garment' : 'shared';
    mats[o.name] = role;
    if (o.material.map) o.material.map.anisotropy = 4;
  });
  return { key, scene, rest, rootWorldInv, pelvisH, height, mats, rootQ: root.getWorldQuaternion(new THREE.Quaternion()) };
}

function prepWalk(walk, tpl) {
  if (!walk || !walk.rot) return null;
  const F = walk.frames;
  const frames = [];
  for (let f = 0; f < F; f++) {
    const fr = {};
    for (const n of CHAIN) {
      const a = walk.rot[n];
      fr[n] = a ? new THREE.Quaternion(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]).normalize() : null;
    }
    const t = walk.pelvisT;
    fr.pelvisT = t ? new THREE.Vector3(t[f * 3] - walk.pelvisRest[0], t[f * 3 + 1] - walk.pelvisRest[1], t[f * 3 + 2] - walk.pelvisRest[2]) : new THREE.Vector3();
    frames.push(fr);
  }
  const out = { frames, duration: walk.duration, F, scale: 1 / walk.pelvisRest[2], offset: 0, speed: 1.3 };
  // find when the left foot is furthest forward (so the walk can match the rig's step phase) and how fast it walks
  if (tpl) {
    const bones = boneMap(tpl.scene);
    let best = -1e9, bestF = 0, minZ = 1e9, maxZ = -1e9, minS = 1e9, maxS = -1e9;
    const save = CHAIN.map((n) => bones[n].quaternion.clone());
    for (let f = 0; f < F; f++) {
      for (const n of CHAIN) if (frames[f][n]) bones[n].quaternion.copy(frames[f][n]);
      tpl.scene.updateMatrixWorld(true);
      const zf = bones.foot_l.getWorldPosition(_v).z - bones.pelvis.getWorldPosition(_v2).z;
      if (zf > best) { best = zf; bestF = f; }
      minZ = Math.min(minZ, zf); maxZ = Math.max(maxZ, zf);
      const sep = bones.foot_l.getWorldPosition(_v).z - bones.foot_r.getWorldPosition(_v2).z;
      minS = Math.min(minS, sep); maxS = Math.max(maxS, sep);
    }
    CHAIN.forEach((n, i) => bones[n].quaternion.copy(save[i]));
    tpl.scene.updateMatrixWorld(true);
    out.offset = bestF / F;
    // two steps per cycle; a step is half the swing of the feet apart (in template units, so per metre of height)
    const step = (maxS - minS) / 2;
    const sp = (2 * step) / walk.duration / tpl.height * 1.75;
    if (sp > 0.5 && sp < 2.5) out.speed = sp;
  }
  return out;
}

function hsvAdjust(target, base) {
  // hue offset, saturation and value multipliers that move the base colour to the target
  _c.set(target);
  const hsl = {};
  const r = _c.r, g = _c.g, b = _c.b; // linear
  const sr = Math.pow(r, 1 / 2.2), sg = Math.pow(g, 1 / 2.2), sb = Math.pow(b, 1 / 2.2);
  const mx = Math.max(sr, sg, sb), mn = Math.min(sr, sg, sb), d = mx - mn;
  let h = 0;
  if (d > 1e-5) {
    if (mx === sr) h = ((sg - sb) / d) % 6; else if (mx === sg) h = (sb - sr) / d + 2; else h = (sr - sg) / d + 4;
    h /= 6; if (h < 0) h += 1;
  }
  const s = mx > 0 ? d / mx : 0, v = mx;
  hsl.h = h - base[0];
  hsl.s = base[1] > 0.05 ? Math.min(2.2, s / base[1]) : 1;
  hsl.v = Math.min(2.6, Math.max(0.15, v / Math.max(0.05, base[2])));
  return new THREE.Vector3(hsl.h, hsl.s, hsl.v);
}

const garmentMats = [];
let recolorOff = false;
/** if the recolouring shader fails on this device, draw the clothes in their own colours */
export function disableGarmentRecolor() {
  if (recolorOff) return;
  recolorOff = true;
  for (const m of garmentMats) { m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'mb-garment-plain'; m.needsUpdate = true; }
}

function garmentMaterial(src) {
  const m = src.clone();
  garmentMats.push(m);
  if (recolorOff) return m;
  m.userData.top = { value: new THREE.Vector3(0, 1, 1) };
  m.userData.bot = { value: new THREE.Vector3(0, 1, 1) };
  m.userData.split = { value: new THREE.Vector2(-1, 0) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTop = m.userData.top; sh.uniforms.uBot = m.userData.bot; sh.uniforms.uSplit = m.userData.split;
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `uniform vec3 uTop; uniform vec3 uBot; uniform vec2 uSplit;
vec3 mbRgb2hsv(vec3 c){ vec4 K=vec4(0.,-1./3.,2./3.,-1.); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); float e=1.0e-10; return vec3(abs(q.z+(q.w-q.y)/(6.*d+e)),d/(q.x+e),q.x); }
vec3 mbHsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.); vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y); }
vec3 mbRecolor(vec3 lin, vec3 adj){ vec3 s=pow(max(lin,vec3(0.)),vec3(1./2.2)); vec3 h=mbRgb2hsv(s); h.x=fract(h.x+adj.x); h.y=clamp(h.y*adj.y,0.,1.); h.z=h.z*adj.z; return pow(mbHsv2rgb(h),vec3(2.2)); }
void main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  { bool top = uSplit.x < 0.0 || vMapUv.y < uSplit.x || (uSplit.y > 0.5 && vMapUv.x > 0.88 && vMapUv.y > 0.6);
    diffuseColor.rgb = mbRecolor(diffuseColor.rgb, top ? uTop : uBot); }
#endif`);
  };
  m.customProgramCacheKey = () => 'mb-garment';
  return m;
}

const SHOE_TINTS = [0xffffff, 0xffffff, 0x9a9a9a, 0x5a4a3a, 0xc8c8c8];

/** one detailed person (pooled; restyled for whoever wears it) */
export class HumanModel {
  constructor(key) {
    const tpl = HUMANS.templates[key];
    this.key = key;
    this.tpl = tpl;
    this.root = cloneSkinned(tpl.scene);
    this.group = new THREE.Group();
    this.group.add(this.root);
    this.bones = boneMap(this.root);
    this.mats = {};
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      const role = tpl.mats[o.name] || 'shared';
      o.castShadow = role !== 'shared'; o.frustumCulled = false;
      if (role === 'garment') o.material = garmentMaterial(o.material);
      else if (role !== 'shared') o.material = o.material.clone();
      this.mats[role] = o.material;
    });
    this.world = {}; // world (model space) quaternions, this frame
    for (const n of CHAIN) this.world[n] = new THREE.Quaternion();
    this.wClip = 0; this.wRun = 0; this.walkMul = 1; this.clipT = Math.random();
    this.pelvisPos = new THREE.Vector3();
    this.rig = null;
  }

  /** dress for a look (skin, hair, clothes, size) */
  style(look) {
    if (!this.rig || this.rig.look !== look) this.rig = buildRig(look);
    const tpl = this.tpl, man = HUMANS.manifest[this.key] || {};
    if (this.mats.body) this.mats.body.color.set(look.skin);
    if (this.mats.hair) {
      const avg = man.hair || [0.2, 0.15, 0.1];
      _c.set(look.hair);
      const sr = (x) => Math.pow(x, 1 / 2.2);
      const m = (i, v) => Math.min(3.2, Math.max(0.15, sr(v) / Math.max(0.04, avg[i])));
      this.mats.hair.color.setRGB(m(0, _c.r), m(1, _c.g), m(2, _c.b), THREE.SRGBColorSpace);
    }
    const gm = this.mats.garment, gd = GARMENT[this.key];
    if (gm && gd) {
      gm.userData.split.value.set(gd.split, gd.cuff);
      gm.userData.top.value.copy(hsvAdjust(gd.split < 0 ? look.pants : look.shirt, gd.top));
      gm.userData.bot.value.copy(hsvAdjust(look.pants, gd.bot));
    }
    if (this.mats.shoes) this.mats.shoes.color.set(look.shoes === 0x222222 ? 0x555555 : SHOE_TINTS[(look.skin >> 3) % SHOE_TINTS.length]);
    // size: the templates are about 1.75 m (men) and 1.68 m (women)
    const s = look.height * (look.female ? 0.97 : 1.02) * (1.74 / Math.max(1.4, tpl.height));
    const w = Math.sqrt(look.build);
    this.root.scale.set(s * w, s, s * w);
    this.scale = s;
    this.look = look;
  }

  /** pose: same states as animatePerson */
  animate(state, speed, dt, k = 0) {
    const rig = this.rig;
    animatePerson(rig, state, speed, dt, k);
    rig.root.updateMatrixWorld(true);
    const tpl = this.tpl, rest = tpl.rest, B = this.bones, W = this.world;
    const walk = HUMANS.walk;
    const moving = state === 'walk' || state === 'run';
    const run = state === 'run';
    const kd = 1 - Math.exp(-10 * dt);
    this.wClip += ((moving && walk ? 1 : 0) - this.wClip) * kd;
    this.wRun += ((run ? 1 : 0) - this.wRun) * kd;
    // advance the walk cycle at the speed the feet travel
    let fr0 = null, fr1 = null, ft = 0;
    if (walk && this.wClip > 0.01) {
      // longer strides for faster walking and running, the rest is cadence
      const natural = walk.speed * this.scale * this.tpl.height / 1.75;
      this.walkMul = Math.min(1.25, Math.max(1, Math.sqrt(speed / natural)));
      const stride = (1 + this.wRun * 0.75) * this.walkMul;
      const rate = Math.min(2.4, Math.max(0.55, speed / (natural * stride)));
      this.clipT = (this.clipT + (dt / walk.duration) * rate) % 1;
      const x = ((this.clipT + walk.offset) % 1) * walk.F;
      const i0 = Math.floor(x) % walk.F, i1 = (i0 + 1) % walk.F;
      fr0 = walk.frames[i0]; fr1 = walk.frames[i1]; ft = x - Math.floor(x);
    }
    const rootQ = tpl.rootQ;
    for (const n of CHAIN) {
      const b = B[n];
      const parentW = n === 'pelvis' ? rootQ : W[b.parent.name];
      // procedural target: the rig bone's world rotation applied to the neutral pose
      const rn = INV_MAP[n];
      if (rn) {
        _q.setFromRotationMatrix(rig.bones[rn].matrixWorld);
        _q.multiply(rest[n].neutral);
        _q2.copy(parentW).invert().multiply(_q); // local
      } else _q2.copy(rest[n].local);
      if (fr0 && fr0[n]) {
        _q3.slerpQuaternions(fr0[n], fr1[n], ft);
        const amp = (1 + ((RUN_AMP[n] || 1) - 1) * this.wRun) * (LIMBS.test(n) ? this.walkMul : 1);
        if (amp !== 1) {
          // exaggerate the walk's swing away from the rest pose for running
          _q.copy(rest[n].local).invert().multiply(_q3);
          if (_q.w < 0) { _q.x = -_q.x; _q.y = -_q.y; _q.z = -_q.z; _q.w = -_q.w; }
          const ang = 2 * Math.acos(Math.min(1, _q.w));
          if (ang > 1e-4) { _v.set(_q.x, _q.y, _q.z).normalize(); _q.setFromAxisAngle(_v, Math.min(2.6, ang * amp)); }
          _q3.copy(rest[n].local).multiply(_q);
        }
        _q2.slerp(_q3, this.wClip);
      }
      b.quaternion.copy(_q2);
      W[n].copy(parentW).multiply(_q2);
      if (n === 'spine_01' && this.wRun > 0.01 && this.wClip > 0.01) {
        // lean into a run
        _q.setFromAxisAngle(_v.set(1, 0, 0), 0.2 * this.wRun * this.wClip);
        W[n].premultiply(_q);
        b.quaternion.copy(parentW).invert().multiply(W[n]);
      }
    }
    // hips height and position (root-local)
    const rh = rig.root.position;
    const k2 = tpl.pelvisH / rig.hipY;
    this.pelvisPos.set(rh.x * k2, rh.y * k2, rh.z * k2).applyMatrix4(tpl.rootWorldInv);
    if (fr0 && this.wClip > 0.01) {
      _v.lerpVectors(fr0.pelvisT, fr1.pelvisT, ft).multiplyScalar(tpl.pelvisH * walk.scale);
      _v.z *= 1 + this.wRun * 0.4; // more bounce when running
      _v.add(rest.pelvis.pos);
      _v.z -= 0.02 * this.wRun;
      this.pelvisPos.lerp(_v, this.wClip);
    }
    B.pelvis.position.copy(this.pelvisPos);
  }
}

// ---- pool ----
const pool = { m_casual: [], m_work: [], f_sport: [] };
export function templateFor(look) {
  if (look.female) return 'f_sport';
  return (look.build > 1.08 || look.outfit === 'work') ? 'm_work' : 'm_casual';
}
export function takeHuman(look) {
  if (!HUMANS.ready) return null;
  const key = templateFor(look);
  const h = pool[key].pop() || new HumanModel(key);
  h.style(look);
  return h;
}
export function giveBack(h) { if (h) { h.group.removeFromParent(); pool[h.key].push(h); } }
