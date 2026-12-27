// Street clutter plan: bins, hydrants, news boxes, parking meters, mailboxes, street trees,
// planters and benches along the sidewalks. Pure data, so collision and visuals share it.
// Spots sit 0.65 m in from the curb, halfway between street lights, clear of doors and poles.
import { mulberry32, pick } from '../util.js';
import { XS, ZS, ROAD_HW } from './map.js';

const off = () => ROAD_HW + 0.65;

/** collision radius per type (0 = walk-through) */
export const CLUTTER_R = { bin: 0.3, hydrant: 0.18, news: 0.45, meter: 0.08, mailbox: 0.3, tree: 0.3, planter: 0.65, bench: 0.55 };

export function planClutter(city) {
  const OFF = off();
  const rng = mulberry32(777);
  const out = [];
  const avoid = [];
  for (const d of city.doors || []) avoid.push([d.x, d.z, 4]);
  for (const p of city.props) if (['pylon', 'rope', 'gas', 'dj', 'fountain', 'palm'].includes(p.type)) avoid.push([p.x, p.z, p.type === 'gas' ? 18 : p.type === 'fountain' ? 8 : 2.2]);
  for (const p of city.poles || []) avoid.push([p.x, p.z, 1.6]);
  for (const g of city.gantries || []) avoid.push([g.x, g.z, 3]);
  // driveways into lots
  const lotNear = (x, z) => (city.lots || []).some((l) => (l.kind === 'parking' || l.kind === 'gas' || l.kind === 'yard') && x > l.minX - 4 && x < l.maxX + 4 && z > l.minZ - 4 && z < l.maxZ + 4);
  const blocked = (x, z) => avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r) || lotNear(x, z);
  // which kind of street: shops nearby -> busier mix
  const shopNear = (x, z) => city.buildings.some((b) => b.shop && x > b.minX - 6 && x < b.maxX + 6 && z > b.minZ - 6 && z < b.maxZ + 6);
  const parkNear = (x, z) => (city.lots || []).some((l) => (l.kind === 'park' || l.kind === 'plaza') && x > l.minX - 5 && x < l.maxX + 5 && z > l.minZ - 5 && z < l.maxZ + 5);
  const choose = (x, z) => {
    if (parkNear(x, z)) return pick(rng, ['bench', 'bin', 'tree', 'bench', 'bin']);
    if (shopNear(x, z)) return pick(rng, ['bin', 'news', 'meter', 'meter', 'tree', 'tree', 'planter', 'hydrant', 'mailbox', 'bench']);
    return pick(rng, ['hydrant', 'bin', 'tree', 'tree', 'meter', 'mailbox']);
  };
  const add = (x, z, rot) => {
    if (blocked(x, z)) return;
    if (rng() < 0.22) return; // leave gaps so it doesn't look stamped
    const type = choose(x, z);
    out.push({ type, x, z, rot, s: type === 'tree' ? 0.8 + rng() * 0.45 : 1, v: rng() });
  };
  // streets running along x: sidewalks at z - OFF (faces -z toward road? no: the road is at z, so the item faces it)
  for (const z of ZS) for (let i = 0; i < XS.length - 1; i++) {
    for (let x = XS[i] + 28; x < XS[i + 1] - 22; x += 16) {
      if (x > 427) continue;
      if (z - OFF > ZS[0]) add(x, z - OFF, 0); // north sidewalk, item's front (+z) toward the road
      if (z + OFF < ZS[ZS.length - 1]) add(x, z + OFF, Math.PI);
    }
  }
  for (const x of XS) for (let j = 0; j < ZS.length - 1; j++) {
    for (let z = ZS[j] + 28; z < ZS[j + 1] - 22; z += 16) {
      if (x - OFF > XS[0]) add(x - OFF, z, Math.PI / 2);
      if (x !== 420 && x + OFF < XS[XS.length - 1]) add(x + OFF, z, -Math.PI / 2);
    }
  }
  // hydrants near most corners, a classic street detail
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
    if (rng() < 0.45) continue;
    const x = XS[i] + ROAD_HW + 6.5, z = ZS[j] + OFF;
    if (!blocked(x, z)) out.push({ type: 'hydrant', x, z, rot: 0, s: 1, v: rng() });
  }
  return out;
}
