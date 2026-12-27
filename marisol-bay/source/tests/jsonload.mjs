import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { install } from './dom.mjs';
register(pathToFileURL('./hooks.mjs').href);
install(); globalThis.ProgressEvent = class extends Event { constructor(t, o={}) { super(t); Object.assign(this, o); } };
const _f = globalThis.fetch; globalThis.fetch = (u, o) => (u.url||String(u)).startsWith('data:') ? Promise.resolve(new Response(Buffer.from((u.url||String(u)).split(',')[1], 'base64'))) : _f(u, o);
const { GLTFLoader } = await import('/home/user/marisol/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
for (const k of ['m_casual', 'm_work', 'f_sport']) {
  const j = JSON.parse(fs.readFileSync(`../public/models/people/${k}.gltf.json`, 'utf8'));
  for (const im of j.images) if (!fs.existsSync('../public/models/people/' + im.uri)) throw new Error('missing ' + im.uri);
  delete j.images; delete j.textures; delete j.samplers;
  for (const m of j.materials) { delete m.pbrMetallicRoughness.baseColorTexture; }
  const g = await new Promise((res, rej) => new GLTFLoader().parse(JSON.stringify(j), '', res, rej));
  let skinned = 0, verts = 0; g.scene.traverse((o) => { if (o.isSkinnedMesh) { skinned++; verts += o.geometry.attributes.position.count; } });
  console.log(k, 'skinned meshes', skinned, 'verts', verts);
}
process.exit(0);
