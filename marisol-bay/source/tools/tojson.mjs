// The page host serves no .glb, so ship each person as glTF JSON (geometry embedded) + its textures as .jpg/.png
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import fs from 'fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const DIR = process.argv[2];
for (const k of ['m_casual', 'm_work', 'f_sport']) {
  const doc = await io.read(`${DIR}/${k}.glb`);
  doc.getRoot().listTextures().forEach((t, i) => t.setURI(`${k}_${t.getName() || 'tex' + i}_${i}.${t.getMimeType() === 'image/png' ? 'png' : 'jpg'}`));
  doc.getRoot().listBuffers().forEach((b) => b.setURI(`${k}.bin`));
  const { json, resources } = await io.writeJSON(doc);
  for (const b of json.buffers) { b.uri = 'data:application/octet-stream;base64,' + Buffer.from(resources[b.uri]).toString('base64'); }
  for (const im of json.images || []) fs.writeFileSync(`${DIR}/${im.uri}`, resources[im.uri]);
  fs.writeFileSync(`${DIR}/${k}.gltf.json`, JSON.stringify(json));
  fs.unlinkSync(`${DIR}/${k}.glb`);
  console.log(k, (fs.statSync(`${DIR}/${k}.gltf.json`).size / 1e6).toFixed(2) + 'MB', (json.images || []).map((i) => i.uri).join(' '));
}
