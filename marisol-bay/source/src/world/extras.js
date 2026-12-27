// Extra city dressing: the parking garage decks, motel walkways, pylon signs, velvet rope,
// the hotel pool party (DJ booth, string lights, coloured lights), the rooftop bar,
// wooden utility poles with sagging wires, green overhead direction signs, green bike lanes,
// the causeway balustrade and the steel guard rail along the edge of town.
import * as THREE from 'three';
import { GeoBuilder, colorOf } from './geo.js';
import { ROAD_HW, CAUSEWAY, SHORE_X, XS, ZS } from './map.js';
import * as T from './textures.js';

const C = (h) => colorOf(h);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** white-on-green highway sign panel */
function greenSign(lines) {
  return canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = '#0d6b3a'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#f4f4f4'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    x.fillStyle = '#f4f4f4'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 50px "Arial Narrow", Arial, sans-serif';
    lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 70, w - 50));
  });
}

export function buildExtras(group, city, dyn, mats) {
  const conc = new GeoBuilder(), steel = new GeoBuilder(), dark = new GeoBuilder(), wood = new GeoBuilder();
  const neonColors = [];

  // ---- parking garage: slabs, columns, low walls, ramps hinted by stripes ----
  for (const b of city.buildings.filter((b) => b.style === 'deck')) {
    const levels = Math.round(b.h / 3.6);
    for (let k = 0; k <= levels; k++) {
      const y = k * 3.6;
      if (k > 0) conc.box(b.minX, b.maxX, y - 0.35, y, b.minZ, b.maxZ, 0.1, 0.1, C(0xcfcac0));
      if (k > 0) conc.box(b.minX, b.maxX, y, y + 1.0, b.minZ, b.minZ + 0.25, 0.1, 0.1, C(0xdcd7cc));
      if (k > 0) conc.box(b.minX, b.maxX, y, y + 1.0, b.maxZ - 0.25, b.maxZ, 0.1, 0.1, C(0xdcd7cc));
      if (k > 0) conc.box(b.minX, b.minX + 0.25, y, y + 1.0, b.minZ, b.maxZ, 0.1, 0.1, C(0xdcd7cc));
      if (k > 0) conc.box(b.maxX - 0.25, b.maxX, y, y + 1.0, b.minZ, b.maxZ, 0.1, 0.1, C(0xdcd7cc));
      // dark interior so the open sides read as a garage
      if (k < levels) dark.box(b.minX + 1.2, b.maxX - 1.2, y, y + 3.25, b.minZ + 1.2, b.maxZ - 1.2, 0.1, 0.1, C(0x2a2a2c), false);
    }
    for (let x = b.minX; x <= b.maxX + 0.1; x += (b.maxX - b.minX) / 8)
      for (const z of [b.minZ, b.maxZ]) conc.box(x - 0.35, x + 0.35, 0, levels * 3.6, z - 0.35, z + 0.35, 0.1, 0.1, C(0xd4cfc4));
    // stair tower with a yellow band
    conc.box(b.maxX - 6, b.maxX, 0, b.h + 3, b.minZ, b.minZ + 6, 0.1, 0.1, C(0xc9c3b6));
    conc.box(b.maxX - 6.02, b.maxX + 0.02, b.h + 1.6, b.h + 2.2, b.minZ - 0.02, b.minZ + 6.02, 0.1, 0.1, C(0xe8b923), false);
  }

  // ---- motel walkways with railings and stairs ----
  for (const b of city.buildings.filter((b) => b.walkway)) {
    const y = 3.5, d = 1.8;
    if (b.walkway === 's') {
      conc.box(b.minX, b.maxX, y - 0.2, y, b.maxZ, b.maxZ + d, 0.1, 0.1, C(0xf4efe6));
      steel.box(b.minX, b.maxX, y, y + 1.0, b.maxZ + d - 0.05, b.maxZ + d, 0.1, 0.1, C(0xffffff), false);
      for (let x = b.minX + 1; x < b.maxX; x += 4) conc.box(x - 0.15, x + 0.15, 0, y, b.maxZ + d - 0.3, b.maxZ + d, 0.1, 0.1, C(0xf4efe6));
      // room doors
      for (let x = b.minX + 2; x < b.maxX - 2; x += 4.5) for (const yy of [0.15, y]) dark.box(x, x + 1.0, yy, yy + 2.1, b.maxZ, b.maxZ + 0.05, 0.1, 0.1, C(0x2f6b8a), false);
    } else {
      conc.box(b.maxX, b.maxX + d, y - 0.2, y, b.minZ, b.maxZ, 0.1, 0.1, C(0xf4efe6));
      steel.box(b.maxX + d - 0.05, b.maxX + d, y, y + 1.0, b.minZ, b.maxZ, 0.1, 0.1, C(0xffffff), false);
      for (let z = b.minZ + 1; z < b.maxZ; z += 4) conc.box(b.maxX + d - 0.3, b.maxX + d, 0, y, z - 0.15, z + 0.15, 0.1, 0.1, C(0xf4efe6));
      for (let z = b.minZ + 2; z < b.maxZ - 2; z += 4.5) for (const yy of [0.15, y]) dark.box(b.maxX, b.maxX + 0.05, yy, yy + 2.1, z, z + 1.0, 0.1, 0.1, C(0x2f6b8a), false);
    }
  }

  // ---- pylon signs ----
  for (const p of city.props.filter((p) => p.type === 'pylon')) {
    steel.box(p.x - 0.2, p.x + 0.2, 0, 5, p.z - 0.2, p.z + 0.2, 0.1, 0.1, C(0x555a5e));
    const t = T.signTexture(p.text, p.neon ? '#' + new THREE.Color(p.neon).getHexString() : '#ffffff', !!p.neon);
    const mat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.4, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    dyn.neonMats.push(mat);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.4), new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.6 }));
    board.position.set(p.x, 5.9, p.z); board.rotation.y = Math.PI / 2; group.add(board);
    for (const s of [-1, 1]) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.06), mat);
      pl.position.set(p.x + s * 0.03, 5.9, p.z); pl.rotation.y = s * Math.PI / 2; group.add(pl);
    }
  }

  // ---- velvet rope outside the club ----
  for (const p of city.props.filter((p) => p.type === 'rope')) {
    for (let x = p.x0; x <= p.x1 + 0.01; x += 2) steel.box(x - 0.05, x + 0.05, 0.15, 1.1, p.z - 0.05, p.z + 0.05, 0.1, 0.1, C(0xd4af37));
    const rope = new THREE.Mesh(new THREE.BoxGeometry(p.x1 - p.x0, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: 0x8a1030, roughness: 0.5 }));
    rope.position.set((p.x0 + p.x1) / 2, 0.92, p.z); group.add(rope);
  }

  // ---- pool party: DJ booth, string lights, coloured flood lights ----
  dyn.partyLights = [];
  const bulbs = [];
  for (const l of city.lots.filter((l) => l.party)) {
    for (let k = 0; k < 7; k++) {
      const z = l.minZ + 2 + k * ((l.maxZ - l.minZ - 4) / 6);
      for (let t = 0; t <= 1.001; t += 1 / 16) {
        const x = l.minX + 1 + t * (l.maxX - l.minX - 2);
        bulbs.push(x, 5.2 - Math.sin(t * Math.PI) * 1.1, z, k % 4);
      }
      steel.box(l.minX + 0.8, l.minX + 1.0, 0, 5.4, z - 0.1, z + 0.1, 0.1, 0.1, C(0x333333));
      steel.box(l.maxX - 1.0, l.maxX - 0.8, 0, 5.4, z - 0.1, z + 0.1, 0.1, 0.1, C(0x333333));
    }
    for (const [i, col] of [[0, 0xff3fd0], [1, 0x3fd8ff], [2, 0xffb347]]) {
      const pl = new THREE.PointLight(col, 0, 38, 1.6);
      pl.position.set(l.minX + (l.maxX - l.minX) * (0.2 + i * 0.3), 4, (l.minZ + l.maxZ) / 2);
      group.add(pl);
      dyn.partyLights.push(pl);
    }
  }
  for (const p of city.props.filter((p) => p.type === 'dj')) {
    dark.box(p.x - 1, p.x + 1, 0.15, 1.15, p.z - 2, p.z + 2, 0.1, 0.1, C(0x1b1b1f));
    for (const s of [-1, 1]) dark.box(p.x - 0.5, p.x + 0.5, 0.15, 2.0, p.z + s * 3 - 0.5, p.z + s * 3 + 0.5, 0.1, 0.1, C(0x111114));
  }

  // ---- rooftop bar on the Altura ----
  for (const b of city.buildings.filter((b) => b.roofBar)) {
    const y = b.h + 0.12;
    const cx = (b.minX + b.maxX) / 2;
    // timber deck, bar counter, planters, sofas, glass balustrade
    wood.box(b.minX + 1, b.maxX - 1, y, y + 0.08, b.minZ + 1, b.maxZ - 1, 0.5, 0.5, C(0xb08a60));
    wood.box(cx - 7, cx + 7, y, y + 1.1, b.minZ + 4, b.minZ + 5.2, 0.5, 0.5, C(0x5b3b28));
    dark.box(cx - 7, cx + 7, y, y + 2.6, b.minZ + 1.2, b.minZ + 2.0, 0.5, 0.5, C(0x2b2522));
    for (let z = b.minZ + 12; z < b.maxZ - 6; z += 9) for (const x of [b.minX + 5, b.maxX - 5]) {
      dark.box(x - 1.6, x + 1.6, y, y + 0.45, z - 0.9, z + 0.9, 0.5, 0.5, C(0xe8e1d4));
      conc.box(x - 0.5, x + 0.5, y, y + 0.4, z + 2, z + 3, 0.5, 0.5, C(0x9a8f82));
    }
    for (let z = b.minZ + 10; z < b.maxZ - 2; z += 7) conc.box(cx - 0.6, cx + 0.6, y, y + 0.7, z - 0.6, z + 0.6, 0.5, 0.5, C(0x8c7b6a));
    const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ec, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false });
    const gb = new GeoBuilder();
    gb.box(b.minX, b.maxX, y + 1.1, y + 2.0, b.minZ, b.maxZ, 0.1, 0.1, C(0xffffff), false);
    group.add(new THREE.Mesh(gb.build(), glass));
    for (let t = 0; t <= 1.001; t += 1 / 20) for (const z of [b.minZ + 8, (b.minZ + b.maxZ) / 2, b.maxZ - 8]) bulbs.push(b.minX + 1 + t * (b.maxX - b.minX - 2), y + 3.4 - Math.sin(t * Math.PI) * 0.7, z, 3);
    const pl = new THREE.PointLight(0xffc98a, 0, 40, 1.5); pl.position.set(cx, y + 3, (b.minZ + b.maxZ) / 2); group.add(pl);
    dyn.partyLights.push(pl);
  }
  if (bulbs.length) {
    const n = bulbs.length / 4;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const pal = [[1, 0.3, 0.8], [0.3, 0.85, 1], [1, 0.72, 0.3], [1, 0.85, 0.6]];
    for (let i = 0; i < n; i++) { pos.set(bulbs.slice(i * 4, i * 4 + 3), i * 3); col.set(pal[bulbs[i * 4 + 3]], i * 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 0.9, map: T.glowSprite('#ffffff'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.25 });
    group.add(new THREE.Points(g, m));
    dyn.bulbs = m;
  }

  // ---- utility poles and sagging wires ----
  if (city.poles && city.poles.length) {
    const post = new THREE.CylinderGeometry(0.12, 0.17, 9.5, 6); post.translate(0, 4.75, 0);
    const cross = new THREE.BoxGeometry(2.2, 0.14, 0.14); cross.translate(0, 8.9, 0);
    const xf = new THREE.CylinderGeometry(0.32, 0.32, 0.9, 8); xf.translate(0.5, 7.6, 0.3);
    const parts = [post, cross, xf].map((g) => g.toNonIndexed());
    const geo = new THREE.BufferGeometry();
    const tot = parts.reduce((a, g) => a + g.attributes.position.count, 0);
    for (const k of ['position', 'normal']) {
      const arr = new Float32Array(tot * 3); let o = 0;
      for (const g of parts) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
      geo.setAttribute(k, new THREE.BufferAttribute(arr, 3));
    }
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.95 }), city.poles.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    city.poles.forEach((p, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.line[0] === 'x' ? Math.PI / 2 : 0);
      m4.compose(v.set(p.x, 0, p.z), q, s); inst.setMatrixAt(i, m4);
    });
    inst.castShadow = true;
    group.add(inst);
    const wire = [];
    const byLine = {};
    for (const p of city.poles) (byLine[p.line] = byLine[p.line] || []).push(p);
    for (const k in byLine) {
      const L = byLine[k].sort((a, b) => (a.x - b.x) || (a.z - b.z));
      const alongX = k[0] === 'z';
      for (let i = 0; i + 1 < L.length; i++) {
        const A = L[i], B = L[i + 1];
        if (Math.hypot(B.x - A.x, B.z - A.z) > 60) continue;
        for (const off of [-0.95, 0, 0.95]) {
          const ox = alongX ? 0 : off, oz = alongX ? off : 0;
          const steps = 8;
          for (let t = 0; t < steps; t++) {
            const u0 = t / steps, u1 = (t + 1) / steps;
            const sag0 = Math.sin(u0 * Math.PI) * 0.9, sag1 = Math.sin(u1 * Math.PI) * 0.9;
            wire.push(A.x + (B.x - A.x) * u0 + ox, 9.0 - sag0, A.z + (B.z - A.z) * u0 + oz, A.x + (B.x - A.x) * u1 + ox, 9.0 - sag1, A.z + (B.z - A.z) * u1 + oz);
          }
        }
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x1c1c1c, transparent: true, opacity: 0.8 })));
  }

  // ---- overhead green signs ----
  for (const s of city.gantries || []) {
    const fx = Math.sin(s.h), fz = Math.cos(s.h);
    const alongZ = Math.abs(fz) > 0.5; // drivers move along z, beam spans x
    const span = ROAD_HW + 1.2;
    if (alongZ) {
      steel.box(s.x - span - 0.25, s.x - span + 0.25, 0, 7.2, s.z - 0.25, s.z + 0.25, 0.1, 0.1, C(0x8a9095));
      steel.box(s.x + span - 0.25, s.x + span + 0.25, 0, 7.2, s.z - 0.25, s.z + 0.25, 0.1, 0.1, C(0x8a9095));
      steel.box(s.x - span, s.x + span, 6.6, 7.2, s.z - 0.3, s.z + 0.3, 0.1, 0.1, C(0x8a9095));
    } else {
      steel.box(s.x - 0.25, s.x + 0.25, 0, 7.2, s.z - span - 0.25, s.z - span + 0.25, 0.1, 0.1, C(0x8a9095));
      steel.box(s.x - 0.25, s.x + 0.25, 0, 7.2, s.z + span - 0.25, s.z + span + 0.25, 0.1, 0.1, C(0x8a9095));
      steel.box(s.x - 0.3, s.x + 0.3, 6.6, 7.2, s.z - span, s.z + span, 0.1, 0.1, C(0x8a9095));
    }
    const mat = new THREE.MeshStandardMaterial({ map: greenSign(s.lines), roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0, emissiveMap: null });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), mat);
    // panel sits over the lanes heading this way (right-hand traffic) and faces oncoming drivers
    const rx = -fz, rz = fx;
    pl.position.set(s.x + rx * 3 - fx * 0.35, 6.9, s.z + rz * 3 - fz * 0.35);
    pl.rotation.y = Math.atan2(-fx, -fz);
    pl.castShadow = true;
    group.add(pl);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.5), new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.6 }));
    back.position.copy(pl.position).add(new THREE.Vector3(fx * 0.03, 0, fz * 0.03));
    back.rotation.y = Math.atan2(fx, fz);
    group.add(back);
  }

  // ---- green bike lanes ----
  {
    const g = new GeoBuilder();
    const green = C(0x2f9e5b), white = C(0xf2f2f2);
    for (const bl of city.bikeLanes || []) {
      const cross = bl.axis === 'z' ? ZS : XS;
      for (let i = 0; i + 1 < cross.length; i++) {
        const a = cross[i] + ROAD_HW + 4, b = cross[i + 1] - ROAD_HW - 4;
        for (const side of [-1, 1]) {
          const o0 = side * 5.0, o1 = side * 6.4;
          if (bl.axis === 'z') {
            g.top(bl.at + Math.min(o0, o1), bl.at + Math.max(o0, o1), a, b, 0.03, 0.1, green);
            for (let z = a + 6; z < b - 4; z += 40) for (const [dz, w] of [[0, 0.9], [1.4, 0.3]]) g.top(bl.at + side * 5.7 - w / 2, bl.at + side * 5.7 + w / 2, z + dz, z + dz + 0.25, 0.035, 0.1, white);
          } else {
            g.top(a, b, bl.at + Math.min(o0, o1), bl.at + Math.max(o0, o1), 0.03, 0.1, green);
            for (let x = a + 6; x < b - 4; x += 40) for (const [dx, w] of [[0, 0.9], [1.4, 0.3]]) g.top(x + dx, x + dx + 0.25, bl.at + side * 5.7 - w / 2, bl.at + side * 5.7 + w / 2, 0.035, 0.1, white);
          }
        }
      }
    }
    const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.receiveShadow = true;
    group.add(m);
  }

  // ---- causeway balustrade ----
  {
    const cz = CAUSEWAY.z;
    for (const s of [-1, 1]) {
      const zc = cz + s * (ROAD_HW + 0.5);
      conc.box(427, CAUSEWAY.x1 + 2, 0.95, 1.12, zc - 0.22, zc + 0.22, 0.2, 0.2, C(0xf1ede4));
      for (let x = 428; x < CAUSEWAY.x1 + 2; x += 0.42) conc.box(x - 0.07, x + 0.07, 0.3, 0.95, zc - 0.09, zc + 0.09, 0.2, 0.2, C(0xe9e4da), false);
      for (let x = 430; x < CAUSEWAY.x1; x += 18) conc.box(x - 0.3, x + 0.3, 0.05, 1.3, zc - 0.3, zc + 0.3, 0.2, 0.2, C(0xe2ddd2));
    }
  }

  // ---- steel guard rail along the outer roads ----
  {
    const railX = -550 - ROAD_HW, railZ = -540 - ROAD_HW - 3;
    steel.box(railX - 0.15, railX + 0.15, 0.45, 0.8, -560, 560, 0.1, 0.1, C(0xb9bec2));
    for (let z = -558; z < 560; z += 2.5) steel.box(railX - 0.06, railX + 0.06, 0, 0.7, z - 0.06, z + 0.06, 0.1, 0.1, C(0x8f969b), false);
    steel.box(-560, 420, 0.45, 0.8, railZ - 0.15, railZ + 0.15, 0.1, 0.1, C(0xb9bec2));
    for (let x = -558; x < 420; x += 2.5) steel.box(x - 0.06, x + 0.06, 0, 0.7, railZ - 0.06, railZ + 0.06, 0.1, 0.1, C(0x8f969b), false);
  }

  const add = (b, mat, shadow = true) => {
    if (!b.count) return;
    const m = new THREE.Mesh(b.build(), mat);
    m.castShadow = shadow; m.receiveShadow = true;
    group.add(m);
  };
  add(conc, mats.concrete);
  add(steel, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.75 }));
  add(dark, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), false);
  add(wood, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, map: T.barkTexture() }));
}
