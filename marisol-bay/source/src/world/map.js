// Marisol Bay: the city layout as plain data (no three.js), so it can be tested in node.
// x points east, z points south, y up. North on maps is -z.
import { mulberry32, range, pick } from '../util.js';
import { planClutter, CLUTTER_R } from './clutter.js';

export const XS = [-540, -420, -300, -180, -60, 60, 180, 300, 420];
export const ZS = [-540, -420, -300, -180, -60, 60, 180, 300, 420, 540];
export const ROAD_HW = 7; // half width of a two-lane road
export const LANE = 3.5; // lane centre offset from road centre
export const WALK = 3; // sidewalk width
export const INSET = ROAD_HW + WALK; // lot inset from road centre
export const SHORE_X = 505; // sand ends, sea begins
export const WATER_Y = -0.9;
export const ISLAND = { x: 845, z: -420, r: 115 };
export const CAUSEWAY = { z: -420, x0: ROAD_HW + 420, x1: 735 };
export const WORLD = { minX: -760, maxX: 1500, minZ: -780, maxZ: 780 };

export const PLACES = {
  start: { x: 10, z: -68.5, name: 'Palmetto Heights' },
  garage: { x: -437, z: 120, name: "Tide's Garage" },
  hotel: { x: 404, z: -120, name: 'Coquina Grand' },
  bank: { x: 404, z: 480, name: 'Harborline Savings' },
  notary: { x: -190, z: 240, name: 'Old Quarter Records' },
  boatyard: { x: 845, z: -420, name: 'Calder Boatyard' },
  hospital: { x: 72, z: -240, name: 'Marisol General' },
  precinct: { x: -72, z: 240, name: 'Bay PD 3rd Precinct' },
  docks: { x: 420, z: 540, name: 'Marina Row Docks' },
  park: { x: 0, z: 240, name: 'Marisol Commons' },
};

export const DISTRICT_NAMES = {
  heights: 'Palmetto Heights',
  midtown: 'Midtown',
  oldquarter: 'Old Quarter',
  lantern: 'Lantern Row',
  coquina: 'Coquina Beach',
  marina: 'Marina Row',
  saltworks: 'Saltworks',
  beach: 'Coquina Beach',
  key: 'Keel Key',
  causeway: 'Keel Causeway',
  sea: 'Open Water',
  outskirts: 'Scrublands',
};

export const AVENUES = { '-540': 'Salt Rd', '-420': 'Foundry Ave', '-300': 'Calloway Ave', '-180': 'Reyes Ave', '-60': 'Bayview Ave', '60': 'Palmetto Ave', '180': 'Seagrape Ave', '300': 'Coral Ave', '420': 'Ocean Blvd' };
export const STREETS = { '-540': 'Northshore Dr', '-420': 'Causeway Blvd', '-300': 'Tamarind St', '-180': 'Hibiscus St', '-60': 'Sunrise St', '60': 'Pelican St', '180': 'Mangrove St', '300': 'Lantern Row', '420': 'Marina St', '540': 'Southpoint Dr' };
/** name of the street under a point, or null */
export function streetAt(x, z) {
  for (const k in AVENUES) if (Math.abs(x - +k) < ROAD_HW + 3 && z > -547 && z < 547) return AVENUES[k];
  for (const k in STREETS) if (Math.abs(z - +k) < ROAD_HW + 3 && x > -547 && x < 427) return STREETS[k];
  return null;
}

export function districtAt(x, z) {
  if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r + 5) return 'key';
  if (x > SHORE_X) return Math.abs(z - CAUSEWAY.z) < 9 && x < CAUSEWAY.x1 ? 'causeway' : 'sea';
  if (x > 427) return 'beach';
  if (x < -540 || z < -540 || z > 540) return 'outskirts';
  if (x < -300) return 'saltworks';
  if (x >= 300) return z > 300 ? 'marina' : 'coquina';
  if (z < 60) return x < -180 ? 'midtown' : 'heights';
  if (z > 280 && z < 320) return 'lantern';
  return 'oldquarter';
}

// ---------- Road graph ----------
// nodes: {id,x,z,edges:[edgeIds], signal:boolean}
// edges: {id,a,b,len,dir:{x,z}}
export function buildRoadGraph() {
  const nodes = [];
  const edges = [];
  const key = new Map();
  const addNode = (x, z) => {
    const k = x + ',' + z;
    if (key.has(k)) return key.get(k);
    const id = nodes.length;
    nodes.push({ id, x, z, edges: [] });
    key.set(k, id);
    return id;
  };
  const addEdge = (a, b, opts = {}) => {
    const A = nodes[a], B = nodes[b];
    const len = Math.hypot(B.x - A.x, B.z - A.z);
    const id = edges.length;
    edges.push({ id, a, b, len, dir: { x: (B.x - A.x) / len, z: (B.z - A.z) / len }, ...opts });
    A.edges.push(id);
    B.edges.push(id);
    return id;
  };
  for (const x of XS) for (const z of ZS) addNode(x, z);
  for (let i = 0; i < XS.length; i++)
    for (let j = 0; j < ZS.length; j++) {
      const n = key.get(XS[i] + ',' + ZS[j]);
      if (i + 1 < XS.length) addEdge(n, key.get(XS[i + 1] + ',' + ZS[j]));
      if (j + 1 < ZS.length) addEdge(n, key.get(XS[i] + ',' + ZS[j + 1]));
    }
  // causeway and Keel Key loop
  const c0 = key.get('420,-420');
  const k0 = addNode(780, -420);
  addEdge(c0, k0, { bridge: true });
  const k1 = addNode(780, -480), k2 = addNode(900, -480), k3 = addNode(900, -360), k4 = addNode(780, -360);
  addEdge(k1, k0); addEdge(k0, k4); addEdge(k1, k2); addEdge(k2, k3); addEdge(k3, k4);
  for (const n of nodes) n.signal = n.edges.length >= 3 && n.x <= 420;
  return { nodes, edges, key };
}

export function otherEnd(edge, nodeId) {
  return edge.a === nodeId ? edge.b : edge.a;
}

/** Nearest point on any road centreline. Returns {edge, t (0..1 from a), x, z, d} */
export function nearestRoad(graph, x, z) {
  let best = null;
  for (const e of graph.edges) {
    const A = graph.nodes[e.a];
    let t = ((x - A.x) * e.dir.x + (z - A.z) * e.dir.z) / e.len;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = A.x + e.dir.x * e.len * t, pz = A.z + e.dir.z * e.len * t;
    const d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { edge: e, t, x: px, z: pz, d };
  }
  return best;
}

export function nearestNode(graph, x, z) {
  let best = null, bd = Infinity;
  for (const n of graph.nodes) {
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

/** Dijkstra over the road graph; returns list of node ids from start to goal */
export function findPath(graph, startId, goalId) {
  const N = graph.nodes.length;
  const dist = new Float64Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const done = new Uint8Array(N);
  dist[startId] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < N; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0 || u === goalId) break;
    done[u] = 1;
    for (const eid of graph.nodes[u].edges) {
      const e = graph.edges[eid];
      const v = otherEnd(e, u);
      const nd = dist[u] + e.len;
      if (nd < dist[v]) { dist[v] = nd; prev[v] = u; }
    }
  }
  if (dist[goalId] === Infinity) return [startId];
  const path = [];
  for (let v = goalId; v >= 0; v = prev[v]) path.unshift(v);
  return path;
}

// ---------- Blocks and buildings ----------
// A building: {minX,maxX,minZ,maxZ,h,style,tint,shop,neon,roof,kind}
// style: glass | office | stucco | brick | warehouse | hotel | shed
const PASTELS = [0xf2c6a0, 0xe9a7a2, 0xf3dfa2, 0xa9d8cf, 0xc9b6e4, 0xf6efe2, 0xe7cfb4, 0xb7d3ea, 0xf0b98c, 0xd9e7c4];
const CONCRETE = [0xd8d4cc, 0xc9c4ba, 0xbfc3c6, 0xe2ddd3, 0xb9b2a6];
const BRICK = [0xa65a43, 0x8f4f3c, 0xb46e52, 0x9b6a55];
const METAL = [0x9aa3a8, 0x7f8a8f, 0xb0b4ad, 0x6f7a80, 0xa8968a];
const GLASS = [0x9fc4d4, 0x7fa7bd, 0xa9c9c4, 0x8ab0c9, 0xb8cfd8];

export function blockRect(i, j) {
  return { minX: XS[i] + INSET, maxX: XS[i + 1] - INSET, minZ: ZS[j] + INSET, maxZ: ZS[j + 1] - INSET };
}

function special(i, j) {
  const id = i + ',' + j;
  return {
    '4,6': 'park', '0,5': 'garage', '7,3': 'hotel', '7,8': 'bank', '2,7': 'notary',
    '5,2': 'hospital', '3,6': 'precinct', '1,2': 'gas', '6,7': 'gas', '7,1': 'beachclub',
    '0,1': 'yard', '5,4': 'plaza', '6,6': 'parking', '1,7': 'parking',
    '2,3': 'stripmall', '1,4': 'motel', '4,2': 'deck', '3,7': 'club', '4,4': 'jewel', '6,4': 'rooftop',
  }[id];
}

export function buildCity(seed = 1337) {
  const rng = mulberry32(seed);
  const buildings = [];
  const lots = []; // open areas: parks, plazas, parking lots, gas stations
  const parkSpots = []; // {x,z,h} parked car positions
  const props = []; // {type,x,z,rot,...}
  const add = (b) => { buildings.push(b); return b; };
  const doors = []; // walk-in places: {id,x,z,h,label}
  const roofs = []; // walkable roof platforms {minX,maxX,minZ,maxZ,y}
  const partySpots = []; // people that only show up at night: pool party, club line

  for (let i = 0; i < XS.length - 1; i++) {
    for (let j = 0; j < ZS.length - 1; j++) {
      const r = blockRect(i, j);
      const cx = (r.minX + r.maxX) / 2, cz = (r.minZ + r.maxZ) / 2;
      const d = districtAt(cx, cz);
      const sp = special(i, j);
      const W = r.maxX - r.minX, D = r.maxZ - r.minZ;
      if (sp === 'park') {
        lots.push({ ...r, kind: 'park' });
        for (let k = 0; k < 40; k++) props.push({ type: 'palm', x: range(rng, r.minX + 4, r.maxX - 4), z: range(rng, r.minZ + 4, r.maxZ - 4), s: range(rng, 0.8, 1.2) });
        props.push({ type: 'fountain', x: cx, z: cz });
        for (let k = 0; k < 10; k++) props.push({ type: 'bench', x: cx + Math.cos(k / 10 * Math.PI * 2) * 16, z: cz + Math.sin(k / 10 * Math.PI * 2) * 16, rot: -k / 10 * Math.PI * 2 + Math.PI / 2 });
        continue;
      }
      if (sp === 'plaza') {
        lots.push({ ...r, kind: 'plaza' });
        add({ minX: r.minX + 55, maxX: r.maxX - 5, minZ: r.minZ + 5, maxZ: r.maxZ - 45, h: 170, style: 'glass', tint: 0x86aec4, kind: 'tower' });
        for (let k = 0; k < 14; k++) props.push({ type: 'palm', x: range(rng, r.minX + 4, r.minX + 50), z: range(rng, r.minZ + 4, r.maxZ - 4), s: 1 });
        continue;
      }
      if (sp === 'stripmall') {
        // a row of single-storey shops facing south over its own parking lot
        const names = ['SUNNY MART', 'BAYSIDE NAILS', 'LUCKY WOK', 'WASH & FOLD', 'PALM PHARMACY'];
        const tints = [0xf3dfa2, 0xe9a7a2, 0xf2c6a0, 0xb7d3ea, 0xd9e7c4];
        const uw = (W - 10) / names.length;
        names.forEach((n, k) => add({ minX: r.minX + 5 + k * uw, maxX: r.minX + 5 + (k + 1) * uw - 0.3, minZ: r.minZ + 4, maxZ: r.minZ + 26, h: 7.5, style: 'stucco', tint: tints[k], kind: 'strip', shop: true, front: 's', sign: n, signW: Math.min(11, uw - 3), signY: 6.1 }));
        doors.push({ id: 'store', x: r.minX + 5 + uw * 0.5, z: r.minZ + 27.2, h: Math.PI, label: 'Sunny Mart' });
        lots.push({ minX: r.minX + 4, maxX: r.maxX - 4, minZ: r.minZ + 30, maxZ: r.maxZ, kind: 'parking', rows: 2 });
        for (let k = 0; k < 13; k++) if (rng() < 0.55) parkSpots.push({ x: r.minX + 8 + k * 6.6, z: r.minZ + 47, h: Math.PI, lot: true });
        for (let k = 0; k < 13; k++) if (rng() < 0.45) parkSpots.push({ x: r.minX + 8 + k * 6.6, z: r.minZ + 65, h: 0, lot: true });
        props.push({ type: 'pylon', x: r.maxX - 4, z: r.maxZ - 3, text: 'BAYSIDE PLAZA' });
        continue;
      }
      if (sp === 'motel') {
        // two-storey L-shaped motel with outdoor walkways, pool and a vacancy sign
        add({ minX: r.minX + 6, maxX: r.maxX - 6, minZ: r.minZ + 6, maxZ: r.minZ + 18, h: 7.2, style: 'stucco', tint: 0xf0b98c, kind: 'motel', walkway: 's', front: 's' });
        add({ minX: r.minX + 6, maxX: r.minX + 18, minZ: r.minZ + 21, maxZ: r.maxZ - 30, h: 7.2, style: 'stucco', tint: 0xf0b98c, kind: 'motel', walkway: 'e', front: 'e' });
        add({ minX: r.maxX - 26, maxX: r.maxX - 6, minZ: r.maxZ - 24, maxZ: r.maxZ - 8, h: 4.2, style: 'stucco', tint: 0xf6efe2, kind: 'shop', shop: true, front: 's', sign: 'DRIFTWOOD MOTOR INN', signW: 16, signY: 3.4 });
        lots.push({ minX: r.minX + 46, maxX: r.maxX - 8, minZ: r.minZ + 30, maxZ: r.minZ + 52, kind: 'pool' });
        lots.push({ minX: r.minX + 22, maxX: r.maxX - 30, minZ: r.minZ + 58, maxZ: r.maxZ - 4, kind: 'parking', rows: 1 });
        for (let k = 0; k < 9; k++) if (rng() < 0.6) parkSpots.push({ x: r.minX + 26 + k * 6.6, z: r.minZ + 70, h: Math.PI, lot: true });
        props.push({ type: 'pylon', x: r.maxX - 3, z: r.maxZ - 30, text: 'VACANCY', neon: 0xff5e5e });
        continue;
      }
      if (sp === 'deck') {
        // open-sided parking garage with a ground-floor drive-through and stacked decks
        add({ minX: r.minX + 8, maxX: r.maxX - 8, minZ: r.minZ + 12, maxZ: r.maxZ - 12, h: 15, style: 'deck', tint: 0xd8d4cc, kind: 'deck', sign: 'PARK  •  $3/HR', signW: 14 });
        add({ minX: r.minX + 8, maxX: r.minX + 30, minZ: r.minZ + 2, maxZ: r.minZ + 10, h: 3.2, style: 'shed', tint: 0xdedad0, kind: 'booth' });
        continue;
      }
      if (sp === 'club') {
        // Lantern Row nightclub on the north side of the block, the rest is ordinary rows
        const b = add({ minX: r.minX + 20, maxX: r.minX + 62, minZ: r.minZ, maxZ: r.minZ + 30, h: 12, style: 'brick', tint: 0x3b3346, kind: 'club', shop: false, sign: 'VOLTA', signW: 12, signY: 8.6, neonSign: 0xff3fd0 });
        doors.push({ id: 'club', x: (b.minX + b.maxX) / 2, z: b.minZ - 1.2, h: 0, label: 'Volta nightclub' });
        for (let k = 0; k < 9; k++) partySpots.push({ x: b.minX + 4 + k * 1.1, z: b.minZ - 2.2, h: Math.PI / 2, state: k % 3 ? 'phone' : 'talk', night: true, party: true, line: true });
        props.push({ type: 'rope', x0: b.minX + 3, x1: b.minX + 15, z: b.minZ - 3 });
        add({ minX: r.minX + 66, maxX: r.maxX, minZ: r.minZ, maxZ: r.minZ + 22, h: 10, style: 'stucco', tint: 0xc9b6e4, kind: 'row', shop: true, neon: 0x4fe3ff });
        add({ minX: r.minX, maxX: r.minX + 18, minZ: r.minZ, maxZ: r.minZ + 22, h: 9, style: 'stucco', tint: 0xf2c6a0, kind: 'row', shop: true, neon: 0xffb347 });
        fillRows(rng, { minX: r.minX, maxX: r.maxX, minZ: r.minZ + 34, maxZ: r.maxZ }, add, 'oldquarter', true);
        continue;
      }
      if (sp === 'jewel') {
        // jewellery shop on the north frontage, offices behind
        const b = add({ minX: r.minX + 30, maxX: r.minX + 58, minZ: r.minZ, maxZ: r.minZ + 20, h: 9, style: 'office', tint: 0xeee6d6, kind: 'jewel', shop: true, front: 'n', sign: 'HALDEN & PIERCE', signW: 16, signY: 7.4 });
        doors.push({ id: 'jewel', x: (b.minX + b.maxX) / 2, z: b.minZ - 1.2, h: 0, label: 'Halden & Pierce jewellers' });
        add({ minX: r.minX, maxX: r.minX + 26, minZ: r.minZ, maxZ: r.minZ + 40, h: 34, style: 'office', tint: pick(rng, CONCRETE), kind: 'office', shop: true });
        add({ minX: r.minX + 62, maxX: r.maxX, minZ: r.minZ, maxZ: r.minZ + 40, h: 48, style: 'glass', tint: pick(rng, GLASS), kind: 'tower', shop: true });
        add({ minX: r.minX, maxX: r.maxX, minZ: r.minZ + 52, maxZ: r.maxZ, h: 26, style: 'office', tint: pick(rng, CONCRETE), kind: 'office', shop: true });
        continue;
      }
      if (sp === 'rooftop') {
        // mid-height hotel with a bar on its roof; a lift door at street level
        const b = add({ minX: r.minX + 10, maxX: r.maxX - 40, minZ: r.minZ + 10, maxZ: r.maxZ - 10, h: 36, style: 'hotel', tint: 0xf1e3cf, kind: 'hotel', shop: true, sign: 'ALTURA', signW: 14, roofBar: true });
        roofs.push({ minX: b.minX + 0.4, maxX: b.maxX - 0.4, minZ: b.minZ + 0.4, maxZ: b.maxZ - 0.4, y: b.h + 0.12, id: 'rooftop' });
        doors.push({ id: 'rooftop', x: (b.minX + b.maxX) / 2, z: b.maxZ + 1.2, h: Math.PI, label: 'Altura rooftop bar' });
        add({ minX: r.maxX - 32, maxX: r.maxX - 4, minZ: r.minZ + 4, maxZ: r.maxZ - 4, h: 70, style: 'glass', tint: pick(rng, GLASS), kind: 'tower', shop: true });
        continue;
      }
      if (sp === 'parking' || sp === 'yard') {
        lots.push({ ...r, kind: sp });
        for (let row = 0; row < 4; row++)
          for (let k = 0; k < 14; k++) if (rng() < (sp === 'yard' ? 0.25 : 0.55))
            parkSpots.push({ x: r.minX + 8 + k * 6.6, z: r.minZ + 14 + row * 24 + (row % 2 ? -3 : 3), h: row % 2 ? Math.PI : 0, lot: true });
        if (sp === 'yard') for (let k = 0; k < 18; k++) props.push({ type: 'container', x: r.minX + 10 + (k % 6) * 14, z: r.minZ + 30 + Math.floor(k / 6) * 22, rot: 0, stack: 1 + Math.floor(rng() * 3), color: pick(rng, [0xb5452f, 0x2f6c95, 0x3d7d4a, 0xc78a2a, 0x6b6f75]) });
        if (sp === 'parking') add({ minX: r.maxX - 12, maxX: r.maxX - 3, minZ: r.minZ + 3, maxZ: r.minZ + 9, h: 3.2, style: 'shed', tint: 0xdedad0, kind: 'booth' });
        continue;
      }
      if (sp === 'gas') {
        lots.push({ ...r, kind: 'gas' });
        props.push({ type: 'gas', x: cx - 15, z: cz - 15 });
        add({ minX: cx + 12, maxX: cx + 40, minZ: cz - 30, maxZ: cz - 10, h: 5, style: 'stucco', tint: 0xf4f1ea, kind: 'store', shop: true });
        add({ minX: r.minX + 5, maxX: r.minX + 45, minZ: r.maxZ - 35, maxZ: r.maxZ - 5, h: 9, style: 'stucco', tint: pick(rng, PASTELS), kind: 'shop', shop: true });
        continue;
      }
      if (sp === 'garage') {
        lots.push({ ...r, kind: 'yard' });
        add({ minX: r.minX + 30, maxX: r.maxX - 12, minZ: r.minZ + 32, maxZ: r.maxZ - 32, h: 10, style: 'warehouse', tint: 0x8a6f5a, kind: 'garage', door: 'east' });
        add({ minX: r.minX + 4, maxX: r.minX + 26, minZ: r.minZ + 4, maxZ: r.minZ + 40, h: 12, style: 'warehouse', tint: pick(rng, METAL), kind: 'warehouse' });
        add({ minX: r.minX + 4, maxX: r.minX + 26, minZ: r.maxZ - 40, maxZ: r.maxZ - 4, h: 9, style: 'warehouse', tint: pick(rng, METAL), kind: 'warehouse' });
        props.push({ type: 'tires', x: r.maxX - 6, z: r.minZ + 26 });
        props.push({ type: 'tires', x: r.maxX - 6, z: r.maxZ - 26 });
        continue;
      }
      if (sp === 'hotel') {
        add({ minX: r.minX + 8, maxX: r.minX + 55, minZ: r.minZ + 6, maxZ: r.maxZ - 6, h: 62, style: 'hotel', tint: 0xf5e6d0, kind: 'hotel', neon: 0xff8a5c, shop: true, sign: 'COQUINA GRAND' });
        const pool = { minX: r.minX + 60, maxX: r.maxX - 4, minZ: r.minZ + 20, maxZ: r.maxZ - 20, kind: 'pool', party: true };
        lots.push(pool);
        for (let k = 0; k < 26; k++) {
          const side = k % 2 ? pool.maxZ - 2.5 : pool.minZ + 4.5;
          partySpots.push({ x: range(rng, pool.minX + 3, pool.maxX - 3), z: side + range(rng, -1.2, 1.2), h: k % 2 ? Math.PI : 0, state: k % 4 === 3 ? 'talk' : 'dance', night: true, party: true });
        }
        props.push({ type: 'dj', x: pool.maxX - 2, z: (pool.minZ + pool.maxZ) / 2, rot: -Math.PI / 2 });
        continue;
      }
      if (sp === 'bank') {
        add({ minX: r.minX + 30, maxX: r.maxX - 8, minZ: r.minZ + 30, maxZ: r.maxZ - 30, h: 22, style: 'office', tint: 0xe9e3d6, kind: 'bank', shop: false, sign: 'HARBORLINE SAVINGS' });
        add({ minX: r.minX + 4, maxX: r.minX + 26, minZ: r.minZ + 4, maxZ: r.maxZ - 4, h: 11, style: 'stucco', tint: pick(rng, PASTELS), kind: 'shop', shop: true });
        continue;
      }
      if (sp === 'hospital') {
        add({ minX: r.minX + 10, maxX: r.maxX - 10, minZ: r.minZ + 20, maxZ: r.maxZ - 20, h: 38, style: 'office', tint: 0xf1f1ee, kind: 'hospital', sign: 'MARISOL GENERAL' });
        continue;
      }
      if (sp === 'precinct') {
        add({ minX: r.minX + 20, maxX: r.maxX - 20, minZ: r.minZ + 25, maxZ: r.maxZ - 25, h: 18, style: 'brick', tint: 0x8d5a45, kind: 'precinct', sign: 'BAY PD' });
        for (let k = 0; k < 6; k++) parkSpots.push({ x: r.maxX - 10, z: r.minZ + 30 + k * 7, h: -Math.PI / 2, lot: true, police: true });
        continue;
      }
      if (sp === 'notary') {
        // Old Quarter row with the records office on the east side
        fillRows(rng, r, add, 'oldquarter');
        continue;
      }
      if (sp === 'beachclub') {
        add({ minX: r.minX + 10, maxX: r.maxX - 10, minZ: r.minZ + 10, maxZ: r.maxZ - 50, h: 34, style: 'hotel', tint: 0xa9d8cf, kind: 'hotel', neon: 0x58e0ff, shop: true, sign: 'TIDEWATER' });
        lots.push({ minX: r.minX + 10, maxX: r.maxX - 10, minZ: r.maxZ - 42, maxZ: r.maxZ - 6, kind: 'pool' });
        continue;
      }

      if (d === 'heights') {
        const centre = 1 - Math.min(1, Math.hypot(cx, cz + 120) / 380);
        const split = rng();
        const parts = split < 0.3 ? [[0, 0, 1, 1]] : split < 0.6 ? [[0, 0, 0.5, 1], [0.5, 0, 1, 1]] : [[0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5], [0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]];
        for (const p of parts) {
          const sb = range(rng, 2, 7);
          const bx0 = r.minX + W * p[0] + sb, bx1 = r.minX + W * p[2] - sb, bz0 = r.minZ + D * p[1] + sb, bz1 = r.minZ + D * p[3] - sb;
          const h = range(rng, 40, 70) + centre * range(rng, 40, 120);
          const style = rng() < 0.65 ? 'glass' : 'office';
          const base = add({ minX: bx0, maxX: bx1, minZ: bz0, maxZ: bz1, h: style === 'glass' && rng() < 0.5 ? 14 : h, style: style === 'glass' ? 'office' : style, tint: pick(rng, CONCRETE), kind: 'tower', shop: true });
          if (base.h === 14) {
            const ins = Math.min(bx1 - bx0, bz1 - bz0) * range(rng, 0.12, 0.22);
            add({ minX: bx0 + ins, maxX: bx1 - ins, minZ: bz0 + ins, maxZ: bz1 - ins, h, style: 'glass', tint: pick(rng, GLASS), kind: 'tower', baseY: 14, noCollide: true });
          } else if (style === 'glass') base.style = 'glass', base.tint = pick(rng, GLASS);
        }
        continue;
      }
      if (d === 'midtown') {
        for (const p of [[0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5], [0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]]) {
          const sb = range(rng, 2, 5);
          add({ minX: r.minX + W * p[0] + sb, maxX: r.minX + W * p[2] - sb, minZ: r.minZ + D * p[1] + sb, maxZ: r.minZ + D * p[3] - sb, h: range(rng, 18, 46), style: rng() < 0.5 ? 'office' : 'brick', tint: rng() < 0.5 ? pick(rng, CONCRETE) : pick(rng, BRICK), kind: 'office', shop: true });
        }
        continue;
      }
      if (d === 'saltworks') {
        const n = 1 + Math.floor(rng() * 3);
        for (let k = 0; k < n; k++) {
          const z0 = r.minZ + (D / n) * k + 4, z1 = r.minZ + (D / n) * (k + 1) - 4;
          const x0 = r.minX + range(rng, 3, 15), x1 = r.maxX - range(rng, 3, 25);
          add({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: range(rng, 8, 15), style: 'warehouse', tint: pick(rng, METAL), kind: 'warehouse' });
        }
        if (rng() < 0.6) for (let k = 0; k < 5; k++) if (rng() < 0.6) parkSpots.push({ x: r.maxX - 9, z: r.minZ + 12 + k * 18, h: Math.PI / 2, lot: true });
        continue;
      }
      if (d === 'coquina') {
        const twin = rng() < 0.5;
        const parts = twin ? [[0, 0, 1, 0.48], [0, 0.52, 1, 1]] : [[0, 0, 1, 1]];
        for (const p of parts) {
          add({ minX: r.minX + W * p[0] + 6, maxX: r.minX + W * p[2] - 6, minZ: r.minZ + D * p[1] + 6, maxZ: r.minZ + D * p[3] - 6, h: range(rng, 22, 52), style: 'hotel', tint: pick(rng, PASTELS), kind: 'hotel', shop: true, neon: pick(rng, [0xff4fa3, 0x4fe3ff, 0xffb347, 0x9b7bff, 0x5cff9d]) });
        }
        continue;
      }
      if (d === 'marina') {
        add({ minX: r.minX + 5, maxX: r.minX + 45, minZ: r.minZ + 5, maxZ: r.minZ + 40, h: range(rng, 8, 14), style: 'stucco', tint: pick(rng, PASTELS), kind: 'shop', shop: true, neon: pick(rng, [0x4fe3ff, 0xff7b54]) });
        add({ minX: r.minX + 55, maxX: r.maxX - 5, minZ: r.minZ + 5, maxZ: r.minZ + 35, h: range(rng, 7, 10), style: 'shed', tint: pick(rng, METAL), kind: 'boathouse' });
        lots.push({ minX: r.minX + 4, maxX: r.maxX - 4, minZ: r.minZ + 48, maxZ: r.maxZ - 4, kind: 'parking' });
        for (let k = 0; k < 13; k++) if (rng() < 0.5) parkSpots.push({ x: r.minX + 9 + k * 7, z: r.minZ + 62, h: 0, lot: true });
        continue;
      }
      // Old Quarter and Lantern Row: rows of low pastel buildings with courtyards
      fillRows(rng, r, add, d);
    }
  }

  // Keel Key: boatyard sheds
  add({ minX: 870, maxX: 905, minZ: -450, maxZ: -425, h: 11, style: 'shed', tint: 0x7d8f96, kind: 'boatyard', sign: 'CALDER BOATYARD' });
  add({ minX: 800, maxX: 825, minZ: -455, maxZ: -440, h: 7, style: 'shed', tint: 0xb59e7d, kind: 'shed' });
  add({ minX: 800, maxX: 825, minZ: -400, maxZ: -385, h: 7, style: 'stucco', tint: 0xe9d6b8, kind: 'shed' });

  // beach life
  for (let z = -520; z < 520; z += 9) {
    if (Math.abs(z - CAUSEWAY.z) < 14) continue;
    if (rng() < 0.45) props.push({ type: 'umbrella', x: range(rng, 452, 492), z: z + range(rng, -3, 3), color: pick(rng, [0xf25c54, 0xf7b267, 0x4ea8de, 0xffffff, 0x80ed99, 0xe56b6f]) });
    if (rng() < 0.12) props.push({ type: 'lounger', x: range(rng, 445, 490), z: z + range(rng, -3, 3), rot: range(rng, -0.3, 0.3) });
  }
  for (const z of [-300, -60, 180, 300]) props.push({ type: 'lifeguard', x: 470, z });
  props.push({ type: 'volley', x: 470, z: 60 });
  props.push({ type: 'volley', x: 470, z: -230 });
  // palms along the beach boulevard and causeway
  for (let z = -530; z <= 530; z += 16) if (Math.abs(z - CAUSEWAY.z) > 12 && (z + 540) % 120 > 14 && (z + 540) % 120 < 106) props.push({ type: 'palm', x: 431 + rng() * 1.5, z, s: range(rng, 0.9, 1.25) });
  for (let z = -530; z <= 530; z += 22) props.push({ type: 'palm', x: range(rng, 495, 502), z: z + range(rng, -5, 5), s: range(rng, 0.8, 1.2) });
  // marina piers
  for (const z of [400, 440, 480, 520]) props.push({ type: 'pier', x: SHORE_X, z, len: 70 });
  for (const z of [400, 440, 480, 520]) for (let k = 0; k < 5; k++) if (rng() < 0.8) props.push({ type: 'boat', x: SHORE_X + 12 + k * 12, z: z + (k % 2 ? 7 : -7), rot: Math.PI / 2 + range(rng, -0.08, 0.08), color: pick(rng, [0xffffff, 0xf3efe6, 0x1d3557, 0xe63946, 0x2a9d8f]), len: range(rng, 8, 13) });
  // Keel Key
  for (let k = 0; k < 26; k++) {
    const a = rng() * Math.PI * 2, rr = range(rng, 30, ISLAND.r - 12);
    const x = ISLAND.x + Math.cos(a) * rr, z = ISLAND.z + Math.sin(a) * rr;
    if (Math.abs(z + 420) < 10 || Math.abs(x - 780) < 10 || Math.abs(x - 900) < 10 || Math.abs(z + 480) < 10 || Math.abs(z + 360) < 10) continue;
    props.push({ type: 'palm', x, z, s: range(rng, 0.8, 1.3) });
  }
  props.push({ type: 'boat', x: 960, z: -420, rot: 0.2, color: 0xf3efe6, len: 16 });
  props.push({ type: 'boat', x: 885, z: -410, rot: Math.PI / 2, color: 0x2a9d8f, len: 11, dry: true });

  // curbside parking along roads (not near intersections)
  for (let i = 0; i < XS.length; i++)
    for (let j = 0; j < ZS.length - 1; j++)
      for (let z = ZS[j] + 22; z < ZS[j + 1] - 22; z += 7) {
        if (XS[i] === 420) continue;
        if (rng() < 0.12) parkSpots.push({ x: XS[i] + 5.9, z, h: Math.PI });
        if (rng() < 0.12) parkSpots.push({ x: XS[i] - 5.9, z, h: 0 });
      }
  for (let j = 0; j < ZS.length; j++)
    for (let i = 0; i < XS.length - 1; i++)
      for (let x = XS[i] + 22; x < XS[i + 1] - 22; x += 7) {
        if (rng() < 0.12) parkSpots.push({ x, z: ZS[j] - 5.9, h: Math.PI / 2 });
        if (rng() < 0.12) parkSpots.push({ x, z: ZS[j] + 5.9, h: -Math.PI / 2 });
      }

  // the coupe for mission 2 sits in the hotel drive
  // wooden utility poles with sagging lines along the back streets of the west side
  const poles = [];
  for (const x of [-540, -420, -300, -180]) for (let z = -530; z <= 530; z += 34) {
    if (ZS.some((r) => Math.abs(z - r) < 12)) continue;
    poles.push({ x: x - ROAD_HW - 1.2, z, line: 'x' + x });
  }
  for (const z of [-540, 540]) for (let x = -530; x <= 410; x += 34) {
    if (XS.some((r) => Math.abs(x - r) < 12)) continue;
    poles.push({ x, z: z + (z < 0 ? -ROAD_HW - 1.2 : ROAD_HW + 1.2), line: 'z' + z });
  }
  // overhead green direction signs before some big crossings
  const gantries = [];
  const G = (x, z, h, lines) => gantries.push({ x, z, h, lines });
  G(420, -380, Math.PI, ['KEEL KEY  ↑ 1/2 mi', 'CAUSEWAY BLVD']);
  G(420, -100, 0, ['OCEAN BLVD SOUTH', 'MARINA ROW  ↑']);
  G(420, 260, Math.PI, ['COQUINA BEACH  ↑', 'KEEL KEY  ↑']);
  G(60, -100, 0, ['PALMETTO AVE', 'OLD QUARTER  ↑']);
  G(60, 220, Math.PI, ['MIDTOWN  ←', 'PALMETTO HEIGHTS  ↑']);
  G(-300, -20, 0, ['CALLOWAY AVE', 'OLD QUARTER  ↑']);
  G(-20, -420, Math.PI / 2, ['CAUSEWAY BLVD  ↑', 'KEEL KEY  ↑']);
  G(260, 60, Math.PI / 2, ['CORAL AVE  1/4 mi', 'BEACHES  ↑']);
  // green bike lanes on Ocean Blvd and Palmetto Ave
  const bikeLanes = [{ axis: 'z', at: 420 }, { axis: 'z', at: 60 }, { axis: 'x', at: 60 }];
  const plan = { buildings, lots, parkSpots, props, doors, roofs, partySpots, poles, gantries, bikeLanes };
  plan.clutter = planClutter(plan);
  return plan;
}

function fillRows(rng, r, add, d, noNorth = false) {
  const depth = range(rng, 18, 26);
  const sides = [
    { along: 'x', fixed: r.minZ, dir: 1 },
    { along: 'x', fixed: r.maxZ, dir: -1 },
    { along: 'z', fixed: r.minX, dir: 1 },
    { along: 'z', fixed: r.maxX, dir: -1 },
  ];
  for (const s of sides) {
    if (noNorth && s.along === 'x' && s.dir === 1) continue;
    let pos = s.along === 'x' ? r.minX + (s.dir === 1 ? 0 : 0) : r.minZ + depth;
    const end = s.along === 'x' ? r.maxX : r.maxZ - depth;
    while (pos < end - 6) {
      const w = Math.min(range(rng, 10, 22), end - pos);
      const h = d === 'lantern' ? range(rng, 9, 16) : range(rng, 7, 19);
      const style = rng() < 0.75 ? 'stucco' : 'brick';
      const tint = style === 'stucco' ? pick(rng, PASTELS) : pick(rng, BRICK);
      const b = s.along === 'x'
        ? { minX: pos, maxX: pos + w, minZ: s.dir === 1 ? s.fixed : s.fixed - depth, maxZ: s.dir === 1 ? s.fixed + depth : s.fixed }
        : { minX: s.dir === 1 ? s.fixed : s.fixed - depth, maxX: s.dir === 1 ? s.fixed + depth : s.fixed, minZ: pos, maxZ: pos + w };
      Object.assign(b, { h, style, tint, kind: 'row', shop: rng() < 0.7, balcony: style === 'stucco' && rng() < 0.6 });
      if (d === 'lantern' && rng() < 0.75) b.neon = pick(rng, [0xff4fa3, 0x4fe3ff, 0xffb347, 0x9b7bff, 0x5cff9d, 0xff5e5e]);
      add(b);
      pos += w + (rng() < 0.15 ? range(rng, 2, 5) : 0);
    }
  }
}

// ---------- Static collision ----------
export class StaticWorld {
  constructor(city) {
    this.cell = 40;
    this.grid = new Map();
    this.boxes = [];
    this.circles = [];
    for (const b of city.buildings) if (!b.noCollide) this.addBox(b.minX, b.maxX, b.minZ, b.maxZ, b.h + (b.baseY || 0));
    for (const p of city.props) {
      if (p.type === 'palm') this.addCircle(p.x, p.z, 0.35);
      if (p.type === 'container') this.addBox(p.x - 6.1, p.x + 6.1, p.z - 1.25, p.z + 1.25, 2.6 * p.stack);
      if (p.type === 'fountain') this.addCircle(p.x, p.z, 6);
      if (p.type === 'lifeguard') this.addBox(p.x - 1.6, p.x + 1.6, p.z - 1.6, p.z + 1.6, 4);
      if (p.type === 'gas') this.addBox(p.x - 14, p.x + 14, p.z - 1, p.z + 1, 1.2);
      if (p.type === 'pylon') this.addBox(p.x - 0.4, p.x + 0.4, p.z - 0.4, p.z + 0.4, 7);
      if (p.type === 'dj') this.addBox(p.x - 1, p.x + 1, p.z - 2, p.z + 2, 1.1);
    }
    // causeway balustrades and the guard rail along the outer edge of the city
    for (const s of [-1, 1]) this.addBox(SHORE_X - 2, CAUSEWAY.x1, CAUSEWAY.z + s * (ROAD_HW + 0.5) - 0.3, CAUSEWAY.z + s * (ROAD_HW + 0.5) + 0.3, 1.1, { rail: true });
    this.addBox(-550 - 0.2 - ROAD_HW, -550 + 0.2 - ROAD_HW, -560, 560, 0.9, { rail: true });
    this.addBox(-560, 420, -540 - ROAD_HW - 3.2, -540 - ROAD_HW - 2.8, 0.9, { rail: true });
    for (const p of city.poles || []) this.addCircle(p.x, p.z, 0.2);
    for (const c of city.clutter || []) if (CLUTTER_R[c.type]) this.addCircle(c.x, c.z, CLUTTER_R[c.type] * (c.s || 1));
  }
  _cells(minX, maxX, minZ, maxZ, fn) {
    const c = this.cell;
    for (let i = Math.floor(minX / c); i <= Math.floor(maxX / c); i++)
      for (let k = Math.floor(minZ / c); k <= Math.floor(maxZ / c); k++) fn(i + ',' + k);
  }
  addBox(minX, maxX, minZ, maxZ, h, extra) {
    const b = { minX, maxX, minZ, maxZ, h, box: true, ...extra };
    this.boxes.push(b);
    this._cells(minX, maxX, minZ, maxZ, (k) => { if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(b); });
  }
  addCircle(x, z, r) {
    const c = { x, z, r, circle: true, h: 6 };
    this.circles.push(c);
    this._cells(x - r, x + r, z - r, z + r, (k) => { if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(c); });
  }
  query(minX, maxX, minZ, maxZ) {
    const out = new Set();
    this._cells(minX, maxX, minZ, maxZ, (k) => { const l = this.grid.get(k); if (l) for (const o of l) out.add(o); });
    return out;
  }
  /** true if the 2D segment is blocked by a building taller than y */
  segmentBlocked(ax, az, bx, bz, y = 1.5) {
    const set = this.query(Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz));
    for (const o of set) {
      if (!o.box || o.h < y) continue;
      if (segAabb(ax, az, bx, bz, o)) return true;
    }
    return false;
  }
  /** 3D ray against boxes, for the camera. Returns hit fraction 0..1 */
  rayFraction(ax, ay, az, bx, by, bz) {
    let best = 1;
    const set = this.query(Math.min(ax, bx) - 1, Math.max(ax, bx) + 1, Math.min(az, bz) - 1, Math.max(az, bz) + 1);
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (const o of set) {
      if (!o.box) continue;
      let t0 = 0, t1 = best;
      const slabs = [[ax, dx, o.minX, o.maxX], [ay, dy, 0, o.h], [az, dz, o.minZ, o.maxZ]];
      let ok = true;
      for (const [p, d, lo, hi] of slabs) {
        if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } continue; }
        let ta = (lo - p) / d, tb = (hi - p) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        if (t0 > t1) { ok = false; break; }
      }
      if (ok && t0 < best) best = t0;
    }
    return best;
  }
  isWater(x, z) {
    if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r) return false;
    if (x > SHORE_X && x < CAUSEWAY.x1 + 10 && Math.abs(z - CAUSEWAY.z) < ROAD_HW + 0.5) return false;
    for (const pz of [400, 440, 480, 520]) if (x > SHORE_X && x < SHORE_X + 70 && Math.abs(z - pz) < 2) return false;
    return x > SHORE_X + 2;
  }
}

function segAabb(ax, az, bx, bz, o) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, d, lo, hi] of [[ax, dx, o.minX, o.maxX], [az, dz, o.minZ, o.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
    let ta = (lo - p) / d, tb = (hi - p) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

/** Sidewalk loops around each block, for pedestrians: array of rectangles at sidewalk centre */
export function sidewalkLoops() {
  const loops = [];
  for (let i = 0; i < XS.length - 1; i++)
    for (let j = 0; j < ZS.length - 1; j++) {
      const o = ROAD_HW + WALK / 2;
      loops.push({ minX: XS[i] + o, maxX: XS[i + 1] - o, minZ: ZS[j] + o, maxZ: ZS[j + 1] - o, i, j });
    }
  return loops;
}
