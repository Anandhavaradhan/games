// Procedural people: one skinned mesh per person (rigid skinning, vertex colours),
// animated in code (idle, walk, run, sit, lie, punch, wave, phone).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SKIN = [0xf1c7a5, 0xe0ac86, 0xc68a5e, 0x9c6644, 0x7a4b2e, 0x5a3520, 0xf6d5bd];
const HAIR = [0x1b1410, 0x2e1f15, 0x5a3b22, 0x8a6a3e, 0xc9a86a, 0x3b2c24, 0x9b9b9b];
const SHIRT = [0xf4f1ea, 0x1f3b5c, 0xd94f3d, 0x3d7d6a, 0xf2c14e, 0x7a4fa0, 0x111111, 0x8fb3d9, 0xe98ab0, 0x5f6b73, 0xff8c42, 0x2a9d8f];
const PANTS = [0x2b3a55, 0x1c1c1c, 0xc7b89a, 0x4a4a4a, 0x6b5a45, 0x8aa3b8, 0x2f2f38, 0xd8d2c4];

let _mat = null;
function material() {
  if (!_mat) _mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  return _mat;
}

function paint(g, color, boneIndex) {
  const n = g.attributes.position.count;
  const c = new THREE.Color(color);
  const col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    si[i * 4] = boneIndex; sw[i * 4] = 1;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}

function capsule(r, len, seg = 8) {
  return new THREE.CapsuleGeometry(r, Math.max(0.001, len), 3, seg);
}

/** look: {skin,hair,shirt,pants,shoes,female,hairStyle,build,height,outfit} */
export function randomLook(rng = Math.random) {
  const p = (a) => a[Math.floor(rng() * a.length)];
  const female = rng() < 0.5;
  return {
    skin: p(SKIN), hair: p(HAIR), shirt: p(SHIRT), pants: p(PANTS), shoes: rng() < 0.5 ? 0xf2f2f2 : 0x222222,
    female, hairStyle: female ? (rng() < 0.6 ? 'long' : 'bun') : rng() < 0.15 ? 'bald' : 'short',
    build: 0.9 + rng() * 0.25, height: female ? 0.93 + rng() * 0.08 : 0.98 + rng() * 0.1,
    shorts: rng() < 0.35, sleeveless: rng() < 0.25, cap: rng() < 0.15 ? p([0xd94f3d, 0x1f3b5c, 0xf4f1ea, 0x111111]) : 0,
  };
}

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'uaL', 'faL', 'shR', 'uaR', 'faR', 'thL', 'shinL', 'thR', 'shinR'];

/** the bone rig alone (no mesh): used by the procedural figures and to drive the detailed people */
export function buildRig(look) {
  const H = look.height;
  const B = look.build;
  const bones = {};
  const mk = (name, parent, x, y, z) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); if (parent) bones[parent].add(b); bones[name] = b; return b; };
  const hipY = 0.95 * H;
  mk('hips', null, 0, hipY, 0);
  mk('spine', 'hips', 0, 0.1 * H, 0);
  mk('chest', 'spine', 0, 0.2 * H, 0);
  mk('neck', 'chest', 0, 0.22 * H, 0);
  mk('head', 'neck', 0, 0.08 * H, 0);
  const shW = (look.female ? 0.17 : 0.2) * B;
  mk('shL', 'chest', shW, 0.18 * H, 0); mk('uaL', 'shL', 0.02, 0, 0); mk('faL', 'uaL', 0, -0.29 * H, 0);
  mk('shR', 'chest', -shW, 0.18 * H, 0); mk('uaR', 'shR', -0.02, 0, 0); mk('faR', 'uaR', 0, -0.29 * H, 0);
  const hipW = (look.female ? 0.1 : 0.095) * B;
  mk('thL', 'hips', hipW, -0.02, 0); mk('shinL', 'thL', 0, -0.44 * H, 0);
  mk('thR', 'hips', -hipW, -0.02, 0); mk('shinR', 'thR', 0, -0.44 * H, 0);
  return { bones, root: bones.hips, hipY, look, phase: Math.random() * 10 };
}

export function buildPerson(look) {
  const H = look.height;
  const B = look.build;
  const rig = buildRig(look);
  const bones = rig.bones, hipY = rig.hipY;
  const root = bones.hips;
  root.updateMatrixWorld(true);
  const idx = (n) => BONES.indexOf(n);
  const wp = (n) => new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld);
  const parts = [];
  const add = (g, color, bone, pos) => { g.translate(pos.x, pos.y, pos.z); parts.push(paint(g, color, idx(bone))); };
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  // torso
  const torso = capsule(0.15 * B, 0.28 * H, 10); torso.scale(look.female ? 1.05 : 1.15, 1, 0.68);
  add(torso, look.shirt, 'chest', wp('chest').add(v(0, 0.06 * H, 0)));
  const belly = capsule(0.135 * B, 0.1 * H, 10); belly.scale(1.1, 1, 0.7);
  add(belly, look.shirt, 'spine', wp('spine').add(v(0, 0.06, 0)));
  const pelvis = capsule(0.14 * B, 0.06, 10); pelvis.scale(1.12, 1, 0.75);
  add(pelvis, look.pants, 'hips', wp('hips').add(v(0, 0.0, 0)));
  // neck and head
  add(capsule(0.05, 0.06), look.skin, 'neck', wp('neck').add(v(0, 0.04, 0)));
  const head = new THREE.SphereGeometry(0.105, 16, 12); head.scale(0.92, 1.1, 1);
  add(head, look.skin, 'head', wp('head').add(v(0, 0.1, 0.01)));
  const nose = new THREE.ConeGeometry(0.018, 0.05, 6); nose.rotateX(Math.PI / 2);
  add(nose, look.skin, 'head', wp('head').add(v(0, 0.09, 0.11)));
  for (const s of [1, -1]) {
    const eye = new THREE.SphereGeometry(0.013, 6, 4);
    add(eye, 0x1a1a1a, 'head', wp('head').add(v(0.035 * s, 0.125, 0.093)));
  }
  if (look.hairStyle !== 'bald') {
    const hair = new THREE.SphereGeometry(0.113, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); hair.scale(0.95, 1.08, 1.05);
    add(hair, look.hair, 'head', wp('head').add(v(0, 0.115, -0.005)));
    if (look.hairStyle === 'long') { const back = capsule(0.085, 0.18, 8); back.scale(1.15, 1, 0.55); add(back, look.hair, 'head', wp('head').add(v(0, 0.02, -0.07))); }
    if (look.hairStyle === 'bun') add(new THREE.SphereGeometry(0.05, 8, 6), look.hair, 'head', wp('head').add(v(0, 0.2, -0.08)));
  }
  if (look.cap) {
    const cap = new THREE.SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
    add(cap, look.cap, 'head', wp('head').add(v(0, 0.13, 0)));
    const brim = new THREE.BoxGeometry(0.16, 0.012, 0.1);
    add(brim, look.cap, 'head', wp('head').add(v(0, 0.165, 0.12)));
  }
  // arms
  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? 1 : -1;
    const ua = capsule(0.05 * B, 0.22 * H); add(ua, look.sleeveless ? look.skin : look.shirt, 'ua' + s, wp('ua' + s).add(v(0.01 * sx, -0.145 * H, 0)));
    const fa = capsule(0.042 * B, 0.21 * H); add(fa, look.skin, 'fa' + s, wp('fa' + s).add(v(0, -0.13 * H, 0)));
    const hand = new THREE.SphereGeometry(0.045, 8, 6); hand.scale(0.8, 1.15, 0.6); add(hand, look.skin, 'fa' + s, wp('fa' + s).add(v(0, -0.27 * H, 0)));
    const th = capsule(0.075 * B, 0.33 * H); add(th, look.pants, 'th' + s, wp('th' + s).add(v(0, -0.22 * H, 0)));
    const sh = capsule(0.055 * B, 0.34 * H); add(sh, look.shorts ? look.skin : look.pants, 'shin' + s, wp('shin' + s).add(v(0, -0.22 * H, 0)));
    const shoe = new THREE.BoxGeometry(0.1, 0.08, 0.25); add(shoe, look.shoes, 'shin' + s, wp('shin' + s).add(v(0, -0.47 * H, 0.04)));
  }
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const skeleton = new THREE.Skeleton(BONES.map((n) => bones[n]));
  const mesh = new THREE.SkinnedMesh(geo, material());
  mesh.add(root);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);
  return { group, mesh, bones, look, phase: rig.phase, hipY };
}

/**
 * Pose the person. state: idle|walk|run|sit|lie|punch|fall|swim|drive|wave|phone|sunbathe
 * speed m/s for walk/run, t time, k 0..1 for punch
 */
export function animatePerson(p, state, speed, dt, k = 0) {
  const b = p.bones;
  p.phase += dt * (state === 'run' ? Math.max(speed, 3) * 1.55 : Math.max(speed, 0.8) * 2.2);
  const ph = p.phase;
  const set = (n, x = 0, y = 0, z = 0) => b[n].rotation.set(x, y, z);
  for (const n of BONES) b[n].rotation.set(0, 0, 0);
  b.hips.position.y = p.hipY;
  b.hips.position.z = 0;
  set('uaL', 0, 0, 0.08); set('uaR', 0, 0, -0.08);
  if (state === 'walk' || state === 'run') {
    const run = state === 'run';
    const amp = run ? 0.95 : 0.55;
    const s = Math.sin(ph), c = Math.cos(ph);
    set('thL', -s * amp, 0, 0); set('thR', s * amp, 0, 0);
    set('shinL', Math.max(0, -c) * (run ? 1.6 : 0.9), 0, 0); set('shinR', Math.max(0, c) * (run ? 1.6 : 0.9), 0, 0);
    set('uaL', s * amp * 0.8, 0, 0.1); set('uaR', -s * amp * 0.8, 0, -0.1);
    set('faL', -(run ? 1.3 : 0.35), 0, 0); set('faR', -(run ? 1.3 : 0.35), 0, 0);
    set('spine', run ? 0.18 : 0.04, s * 0.08, 0);
    set('chest', 0, -s * (run ? 0.22 : 0.1), 0);
    b.hips.position.y = p.hipY - (run ? 0.05 : 0.02) + Math.abs(c) * (run ? 0.07 : 0.03);
    b.hips.rotation.y = s * 0.08;
  } else if (state === 'sit') {
    b.hips.position.y = p.hipY * 0.5;
    set('thL', -1.5, 0, 0.05); set('thR', -1.5, 0, -0.05);
    set('shinL', 1.5); set('shinR', 1.5);
    set('uaL', -0.3, 0, 0.1); set('uaR', -0.3, 0, -0.1); set('faL', -0.6); set('faR', -0.6);
  } else if (state === 'lie' || state === 'sunbathe') {
    b.hips.position.y = 0.14;
    b.hips.rotation.x = state === 'lie' ? -Math.PI / 2 : -Math.PI / 2;
    b.hips.position.z = 0;
    set('uaL', 0.2, 0, state === 'sunbathe' ? 2.6 : 0.9); set('uaR', 0.2, 0, state === 'sunbathe' ? -2.6 : -0.6);
    set('thL', 0, 0, 0.1); set('shinL', 0.2);
  } else if (state === 'fall') {
    b.hips.position.y = Math.max(0.14, p.hipY * (1 - k));
    b.hips.rotation.x = -Math.PI / 2 * k;
    set('uaL', -1.2 * k, 0, 0.6); set('uaR', -1.2 * k, 0, -0.6);
  } else if (state === 'punch') {
    const ext = Math.sin(Math.min(1, k) * Math.PI);
    set('uaR', -1.45 * ext - 0.3, 0, -0.1); set('faR', -0.3 * (1 - ext) - 0.1);
    set('uaL', -0.9, 0, 0.25); set('faL', -1.6);
    set('chest', 0, -0.5 * ext, 0); set('thL', -0.25); set('thR', 0.15);
  } else if (state === 'drive') {
    b.hips.position.y = p.hipY * 0.55;
    set('thL', -1.35); set('thR', -1.35); set('shinL', 1.2); set('shinR', 1.2);
    set('uaL', -1.0, 0, 0.1); set('uaR', -1.0, 0, -0.1); set('faL', -0.5); set('faR', -0.5);
  } else if (state === 'swim') {
    b.hips.position.y = -0.4;
    b.hips.rotation.x = -1.2;
    const s = Math.sin(ph * 0.7);
    set('uaL', -2.4 + s, 0, 0.3); set('uaR', -2.4 - s, 0, -0.3); set('thL', s * 0.4); set('thR', -s * 0.4);
  } else if (state === 'wave') {
    set('uaR', 0, 0, -2.6); set('faR', 0, 0, -0.4 + Math.sin(ph * 3) * 0.5);
  } else if (state === 'dance') {
    // loose club dance: bounce, hips sway, arms up and around
    const s = Math.sin(ph * 1.6), c = Math.cos(ph * 1.6);
    b.hips.position.y = p.hipY - 0.05 + Math.abs(s) * 0.06;
    b.hips.rotation.set(0, s * 0.25, c * 0.08);
    set('spine', 0.05, -s * 0.15, -c * 0.06); set('chest', 0, s * 0.1, 0); set('head', -0.1 + Math.abs(c) * 0.15, s * 0.2);
    const up = p.look.female ? 1 : 0.45;
    set('uaL', -1.2 * up - s * 0.6, 0, 0.6 + c * 0.3); set('faL', -1.2 + c * 0.4);
    set('uaR', -1.2 * up + s * 0.6, 0, -0.6 - c * 0.3); set('faR', -1.2 - c * 0.4);
    set('thL', -0.2 - Math.max(0, s) * 0.3, 0, 0.05); set('shinL', 0.3 + Math.max(0, s) * 0.4);
    set('thR', -0.2 - Math.max(0, -s) * 0.3, 0, -0.05); set('shinR', 0.3 + Math.max(0, -s) * 0.4);
  } else if (state === 'aim') {
    // pistol held out in the right hand, left hand supporting
    set('uaR', -1.5, 0, -0.05); set('faR', -0.05); set('uaL', -1.35, 0, 0.55); set('faL', -0.5);
    set('chest', 0, -0.15, 0); set('head', 0, 0.12, 0);
  } else if (state === 'handsup') {
    set('uaL', 0, 0, 2.6); set('faL', 0, 0, 0.5); set('uaR', 0, 0, -2.6); set('faR', 0, 0, -0.5);
    set('head', -0.1 + Math.sin(ph * 0.7) * 0.05);
  } else if (state === 'talk') {
    const s = Math.sin(ph * 0.9);
    set('uaR', -0.4 - Math.max(0, s) * 0.5, 0, -0.2); set('faR', -1.2 - s * 0.3); set('uaL', -0.2, 0, 0.15); set('faL', -0.6 + s * 0.2);
    set('head', Math.sin(ph * 0.5) * 0.06, Math.sin(ph * 0.31) * 0.2);
  } else if (state === 'phone') {
    set('uaR', -0.6, 0, -0.3); set('faR', -2.3, 0, 0); set('head', 0.15);
  } else {
    // idle breathing and weight shift
    const s = Math.sin(ph * 0.35);
    set('spine', 0.02 + s * 0.015); set('chest', s * 0.02); set('head', 0, Math.sin(ph * 0.13) * 0.3, 0);
    set('thL', 0, 0, 0.04); set('thR', 0, 0, -0.04);
    b.hips.position.y = p.hipY - 0.01 + s * 0.005;
  }
}
