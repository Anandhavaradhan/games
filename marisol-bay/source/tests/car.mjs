import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { install } from './dom.mjs';
register(pathToFileURL('/home/user/smoke/hooks.mjs').href);
install();
const { buildCarModel } = await import('/home/user/marisol/src/entities/carModel.js');
for (const id of ['brisa','solano','vantera','kestrel','ridgeback','cargo','patrol','marlin']) {
  const m = buildCarModel(id, 0x8c1c1c); let v = 0, n = 0;
  m.root.traverse(o => { if (o.isMesh) { n++; v += o.geometry.attributes.position.count; for (const k in o.geometry.attributes) if (o.geometry.attributes[k].array.some(Number.isNaN)) console.log('NaN', id, k); } });
  console.log(id, 'meshes', n, 'verts', v);
}
