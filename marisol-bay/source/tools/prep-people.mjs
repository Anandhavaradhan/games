import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, quantize, weld } from '@gltf-transform/functions';
import { execFileSync } from 'child_process';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const OUT = '/home/user/marisol/public/models/people/';
const jobs = [['clothed-casual', 'm_casual'], ['extreme-heavy', 'm_work'], ['long-hair', 'f_sport']];
const manifest = {};
for (const [src, dst] of jobs) {
  const doc = await io.read('/tmp/dl/glb/' + src + '.glb');
  const root = doc.getRoot();
  for (const node of root.listNodes()) {
    const m = node.getMesh();
    if (m && /^(teeth|tongue)$/.test(m.getName())) { node.dispose(); m.dispose(); }
  }
  for (const mesh of root.listMeshes()) {
    mesh.setWeights([]);
    for (const p of mesh.listPrimitives()) for (const t of p.listTargets()) { p.removeTarget(t); t.dispose(); }
    mesh.setExtras({});
  }
  // textures: shrink and re-encode
  const info = {};
  for (const mat of root.listMaterials()) {
    const tex = mat.getBaseColorTexture();
    if (!tex) continue;
    const name = mat.getName();
    const kind = name.startsWith('garment_shoes') ? 'shoes' : name.startsWith('garment') ? 'garment' : name;
    const size = { garment: 1024, shoes: 512, hair: 512, brows: 256, eyes: 128, eyelashes: 128 }[kind] || 512;
    const inF = `/tmp/dl/work/${dst}_${name}` + (tex.getMimeType().includes('png') ? '.png' : '.jpg');
    fs.writeFileSync(inF, tex.getImage());
    const alpha = mat.getAlphaMode() !== 'OPAQUE';
    const outF = `/tmp/dl/work/${dst}_${name}_o` + (alpha ? '.png' : '.jpg');
    const avg = execFileSync('python3', ['-I', '/home/user/tools/img.py', inF, outF, String(size), alpha ? '1' : '0']).toString().trim();
    info[kind] = JSON.parse(avg);
    tex.setImage(fs.readFileSync(outF)).setMimeType(alpha ? 'image/png' : 'image/jpeg');
  }
  root.getAsset().extras = { licences: root.getAsset().extras?.dramatis?.licences };
  await doc.transform(prune(), weld(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
  await io.write(OUT + dst + '.glb', doc);
  manifest[dst] = info;
  console.log(dst, (fs.statSync(OUT + dst + '.glb').size / 1e6).toFixed(2) + 'MB', JSON.stringify(info));
}
// walk clip -> json
const clipDoc = await io.read('/tmp/dl/glb/ual-walk.glb');
const anim = clipDoc.getRoot().listAnimations()[0];
const want = /^(pelvis|spine_0[123]|neck_01|Head|clavicle_[lr]|upperarm_[lr]|lowerarm_[lr]|hand_[lr]|thigh_[lr]|calf_[lr]|foot_[lr]|ball_[lr])$/;
const out = { fps: 30, frames: 0, rot: {}, pelvisT: null, pelvisRest: null };
for (const ch of anim.listChannels()) {
  const n = ch.getTargetNode().getName();
  if (!want.test(n)) continue;
  const s = ch.getSampler();
  const times = s.getInput().getArray(), vals = Array.from(s.getOutput().getArray()).map((v) => +v.toFixed(5));
  out.frames = times.length;
  if (ch.getTargetPath() === 'rotation') out.rot[n] = vals;
  if (ch.getTargetPath() === 'translation' && n === 'pelvis') { out.pelvisT = vals; out.pelvisRest = ch.getTargetNode().getTranslation(); }
}
out.duration = anim.listChannels()[0].getSampler().getInput().getMax([])[0];
fs.writeFileSync(OUT + 'walk.json', JSON.stringify(out));
fs.writeFileSync(OUT + 'manifest.json', JSON.stringify(manifest));
console.log('walk bones', Object.keys(out.rot).length, 'frames', out.frames, 'dur', out.duration, 'pelvisRest', out.pelvisRest, (fs.statSync(OUT + 'walk.json').size / 1e3) + 'kB');
