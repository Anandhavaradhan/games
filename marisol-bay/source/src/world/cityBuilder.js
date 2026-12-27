// Builds the visible city from map data: ground, roads and markings, sidewalks, buildings,
// shopfronts, signs, beach, sea, causeway, island, palms, street lights and traffic signals.
import * as THREE from 'three';
import { GeoBuilder, colorOf } from './geo.js';
import { XS, ZS, ROAD_HW, INSET, WALK, SHORE_X, WATER_Y, ISLAND, CAUSEWAY, blockRect } from './map.js';
import * as T from './textures.js';
import { mulberry32, range, pick } from '../util.js';
import { buildExtras } from './extras.js';
import { Ocean } from '../core/ocean.js';
import { DetailBuilder, buildClutter, buildRoadWear } from './detail.js';

const STYLE_TILE = {
  glass: { u: 1 / 24, v: 1 / 30.4 },
  office: { u: 1 / 32, v: 1 / 30.4 },
  brick: { u: 1 / 28, v: 1 / 27 },
  stucco: { u: 1 / 27.2, v: 1 / 26.4 },
  hotel: { u: 1 / 28.8, v: 1 / 25.6 },
  warehouse: { u: 1 / 40, v: 0 },
  shed: { u: 1 / 24, v: 0 },
};

/** walkable roofs, registered from the map (rooftop bar) */
export const FLOORS = [];

/** ground height under a point (visual and for feet/wheels) */
export function groundHeight(x, z) {
  for (const f of FLOORS) if (x > f.minX && x < f.maxX && z > f.minZ && z < f.maxZ) return f.y;
  if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r) return 0.12;
  if (x > 427) {
    if (x < CAUSEWAY.x1 && Math.abs(z - CAUSEWAY.z) < ROAD_HW + 1) return 0.05;
    for (const pz of [400, 440, 480, 520]) if (x > SHORE_X - 4 && x < SHORE_X + 70 && Math.abs(z - pz) < 2) return 0.45;
    return beachY(x);
  }
  if (x < -547 || z < -547 || z > 547) return 0;
  let dx = Infinity, dz = Infinity;
  for (const v of XS) dx = Math.min(dx, Math.abs(x - v));
  for (const v of ZS) dz = Math.min(dz, Math.abs(z - v));
  if (dx < ROAD_HW || dz < ROAD_HW) return 0;
  return 0.15;
}

export function beachY(x) {
  const t = (x - 432) / (SHORE_X + 25 - 432);
  return -Math.max(0, Math.min(1.6, t * 1.25 + Math.max(0, t - 0.85) * 3));
}

export function buildCity(scene, city, graph, quality) {
  const rng = mulberry32(4242);
  const group = new THREE.Group();
  scene.add(group);
  const dyn = { emissiveMats: [], neonMats: [], poolMats: [], signals: null, water: null, glow: null };
  const aniso = quality.aniso;
  T.setAnisotropy(aniso);

  // ---- materials ----
  const asphalt = new THREE.MeshStandardMaterial({ map: T.photo('asphalt_diff_1k.jpg', true), normalMap: T.photo('asphalt_nor_1k.jpg'), roughnessMap: T.photo('asphalt_rough_1k.jpg'), color: 0xb8b8b8, roughness: 1, normalScale: new THREE.Vector2(0.6, 0.6) });
  const concrete = new THREE.MeshStandardMaterial({ map: T.photo('concrete_diff_1k.jpg', true), normalMap: T.photo('concrete_nor_1k.jpg'), roughnessMap: T.photo('concrete_rough_1k.jpg'), color: 0xd8d4cc, roughness: 1, vertexColors: true });
  const grass = new THREE.MeshStandardMaterial({ map: T.photo('grass_diff_1k.jpg', true), normalMap: T.photo('grass_nor_1k.jpg'), roughnessMap: T.photo('grass_rough_1k.jpg'), color: 0xc4d0a0, roughness: 1 });
  const dryGrass = grass.clone(); dryGrass.color = new THREE.Color(0xd9c99a);
  const sandT = T.sandTextures();
  const sand = new THREE.MeshStandardMaterial({ map: sandT.map, normalMap: sandT.normal, roughness: 0.95, color: 0xffffff });
  const roofMat = new THREE.MeshStandardMaterial({ map: T.photo('concrete_diff_1k.jpg', true), color: 0x9a9590, roughness: 0.95, vertexColors: true });
  const paintWhite = new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: 0.6, vertexColors: true });
  const metal = new THREE.MeshStandardMaterial({ color: 0x6d7276, roughness: 0.45, metalness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.85, map: T.barkTexture() });

  // ---- ground ----
  {
    const g = new THREE.PlaneGeometry(2600, 2600, 1, 1);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 260, uv.getY(i) * 260);
    const m = new THREE.Mesh(g, dryGrass);
    m.position.set(-200, -0.02, 0);
    m.receiveShadow = true;
    group.add(m);
  }

  // ---- roads ----
  {
    const b = new GeoBuilder();
    const ext = ROAD_HW;
    for (const z of ZS) b.top(XS[0] - ext, XS[XS.length - 1] + ext, z - ROAD_HW, z + ROAD_HW, 0.0, 0.08);
    for (const x of XS) b.top(x - ROAD_HW, x + ROAD_HW, ZS[0] - ext, ZS[ZS.length - 1] + ext, 0.0, 0.08);
    // causeway deck and island loop
    b.top(427, CAUSEWAY.x1 + 50, CAUSEWAY.z - ROAD_HW, CAUSEWAY.z + ROAD_HW, 0.06, 0.08);
    for (const [x0, x1, z0, z1] of [[773, 787, -487, -353], [773, 907, -487, -473], [893, 907, -487, -353], [773, 907, -367, -353]]) b.top(x0, x1, z0, z1, 0.13, 0.08);
    const m = new THREE.Mesh(b.build(), asphalt);
    m.receiveShadow = true;
    group.add(m);
  }
  // ---- markings ----
  {
    const b = new GeoBuilder();
    const yellow = colorOf(0xe8b923), white = colorOf(0xf2f2f2);
    const y = 0.025;
    const lineX = (x0, x1, z, w, col) => b.top(x0, x1, z - w / 2, z + w / 2, y, 0.1, col);
    const lineZ = (z0, z1, x, w, col) => b.top(x - w / 2, x + w / 2, z0, z1, y, 0.1, col);
    for (const z of ZS) for (let i = 0; i < XS.length - 1; i++) {
      const x0 = XS[i] + ROAD_HW + 3.5, x1 = XS[i + 1] - ROAD_HW - 3.5;
      lineX(x0, x1, z - 0.13, 0.12, yellow); lineX(x0, x1, z + 0.13, 0.12, yellow);
      lineX(x0, x1, z - ROAD_HW + 0.35, 0.14, white); lineX(x0, x1, z + ROAD_HW - 0.35, 0.14, white);
      // stop lines and crosswalks
      for (const [xs, dir] of [[XS[i] + ROAD_HW + 3, 1], [XS[i + 1] - ROAD_HW - 3, -1]]) {
        b.top(xs - 0.25, xs + 0.25, dir > 0 ? z - ROAD_HW + 0.3 : z, dir > 0 ? z : z + ROAD_HW - 0.3, y, 0.1, white);
        for (let k = -6; k <= 6; k += 1.2) b.top(xs - dir * 2.6 - 1.1, xs - dir * 2.6 + 1.1, z + k - 0.3, z + k + 0.3, y, 0.1, white);
      }
    }
    for (const x of XS) for (let j = 0; j < ZS.length - 1; j++) {
      const z0 = ZS[j] + ROAD_HW + 3.5, z1 = ZS[j + 1] - ROAD_HW - 3.5;
      lineZ(z0, z1, x - 0.13, 0.12, yellow); lineZ(z0, z1, x + 0.13, 0.12, yellow);
      lineZ(z0, z1, x - ROAD_HW + 0.35, 0.14, white); lineZ(z0, z1, x + ROAD_HW - 0.35, 0.14, white);
      for (const [zs, dir] of [[ZS[j] + ROAD_HW + 3, 1], [ZS[j + 1] - ROAD_HW - 3, -1]]) {
        b.top(dir > 0 ? x : x - ROAD_HW + 0.3, dir > 0 ? x + ROAD_HW - 0.3 : x, zs - 0.25, zs + 0.25, y, 0.1, white);
        for (let k = -6; k <= 6; k += 1.2) b.top(x + k - 0.3, x + k + 0.3, zs - dir * 2.6 - 1.1, zs - dir * 2.6 + 1.1, y, 0.1, white);
      }
    }
    // causeway centre line
    for (let x = 440; x < CAUSEWAY.x1 + 40; x += 9) lineX(x, x + 4.5, CAUSEWAY.z, 0.15, white);
    const m = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, map: T.markingsTexture(), roughness: 0.7, transparent: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.receiveShadow = true;
    group.add(m);
  }

  // ---- sidewalks and lots ----
  const parkB = new GeoBuilder(), paveB = new GeoBuilder(), lotAsphalt = new GeoBuilder(), lotLines = new GeoBuilder();
  {
    const b = new GeoBuilder();
    const curb = colorOf(0xbdb8ae), top = colorOf(0xffffff);
    for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
      const x0 = XS[i] + ROAD_HW, x1 = XS[i + 1] - ROAD_HW, z0 = ZS[j] + ROAD_HW, z1 = ZS[j + 1] - ROAD_HW;
      b.box(x0, x1, 0, 0.15, z0, z1, 0.25, 0.25, curb, false);
      b.top(x0, x1, z0, z1, 0.15, 0.25, top);
    }
    // beach promenade strip east of the coastal road
    b.box(427, 433, 0, 0.15, -547, CAUSEWAY.z - ROAD_HW, 0.25, 0.25, curb, false);
    b.top(427, 433, -547, CAUSEWAY.z - ROAD_HW, 0.15, 0.25, top);
    b.box(427, 433, 0, 0.15, CAUSEWAY.z + ROAD_HW, 547, 0.25, 0.25, curb, false);
    b.top(427, 433, CAUSEWAY.z + ROAD_HW, 547, 0.15, 0.25, top);
    const m = new THREE.Mesh(b.build(), concrete);
    m.receiveShadow = true;
    group.add(m);
    for (const l of city.lots) {
      if (l.kind === 'park') parkB.top(l.minX, l.maxX, l.minZ, l.maxZ, 0.16, 0.12);
      else if (l.kind === 'plaza') paveB.top(l.minX, l.maxX, l.minZ, l.maxZ, 0.16, 0.35, colorOf(0xe8e2d6));
      else if (l.kind === 'parking' || l.kind === 'yard' || l.kind === 'gas') {
        lotAsphalt.top(l.minX, l.maxX, l.minZ, l.maxZ, 0.16, 0.08);
        const rowsZ = l.rows === 2 ? [17, 35] : l.rows === 1 ? [12] : [17, 35, 65, 83];
        const lx0 = l.rows ? 0.7 : 4.7;
        if (l.kind !== 'gas') for (const rz of rowsZ) for (let k = 0; k <= 14; k++) {
          const x = l.minX + lx0 + k * 6.6, z = l.minZ + rz;
          if (x < l.maxX - 2) lotLines.top(x - 0.06, x + 0.06, z - 2.6, z + 2.6, 0.18, 0.1, colorOf(0xf0f0f0));
        }
      } else if (l.kind === 'pool') {
        paveB.top(l.minX, l.maxX, l.minZ, l.maxZ, 0.16, 0.35, colorOf(0xf2efe8));
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(l.maxX - l.minX - 8, l.maxZ - l.minZ - 8), new THREE.MeshStandardMaterial({ color: 0x3fc7d6, roughness: 0.05, metalness: 0.1, emissive: 0x0a5f70, emissiveIntensity: 0.3 }));
        pool.rotation.x = -Math.PI / 2; pool.position.set((l.minX + l.maxX) / 2, 0.19, (l.minZ + l.maxZ) / 2);
        group.add(pool);
        dyn.poolMats.push(pool.material);
        for (let k = 0; k < 8; k++) city.props.push({ type: 'lounger', x: l.minX + 3 + k * ((l.maxX - l.minX - 6) / 8), z: l.minZ + 2.2, rot: Math.PI / 2 });
      }
    }
    if (parkB.count) { const pm = new THREE.Mesh(parkB.build(), grass); pm.receiveShadow = true; group.add(pm); }
    if (paveB.count) { const pv = new THREE.Mesh(paveB.build(), concrete); pv.receiveShadow = true; group.add(pv); }
    if (lotAsphalt.count) { const la = new THREE.Mesh(lotAsphalt.build(), asphalt); la.receiveShadow = true; group.add(la); }
    if (lotLines.count) { const ll = new THREE.Mesh(lotLines.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); group.add(ll); }
  }

  // ---- beach, sea, island, causeway ----
  {
    const segX = 40, segZ = 8;
    const g = new THREE.PlaneGeometry(SHORE_X + 60 - 427, 1200, segX, segZ);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + (427 + SHORE_X + 60) / 2;
      pos.setY(i, beachY(x) + (x < 433 ? -0.05 : 0));
      uv.setXY(i, x / 6, pos.getZ(i) / 6);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, sand);
    m.position.set((427 + SHORE_X + 60) / 2, 0, 0);
    m.receiveShadow = true;
    group.add(m);
    // island
    const ig = new THREE.CylinderGeometry(ISLAND.r, ISLAND.r + 18, 3, 64, 1);
    const iuv = ig.attributes.uv, ip = ig.attributes.position;
    for (let i = 0; i < ip.count; i++) iuv.setXY(i, ip.getX(i) / 6, ip.getZ(i) / 6);
    const im = new THREE.Mesh(ig, sand);
    im.position.set(ISLAND.x, -1.4, ISLAND.z);
    im.receiveShadow = true;
    group.add(im);
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(ISLAND.r - 14, 48), grass);
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(ISLAND.x, 0.11, ISLAND.z);
    lawn.receiveShadow = true;
    group.add(lawn);
    // causeway: deck sides, rails, piers
    const cb = new GeoBuilder();
    const cz = CAUSEWAY.z;
    cb.box(SHORE_X - 20, CAUSEWAY.x1 + 2, -1.6, 0.05, cz - ROAD_HW - 0.8, cz + ROAD_HW + 0.8, 0.2, 0.2, colorOf(0xcfc9be), false);
    for (const s of [-1, 1]) cb.box(427, CAUSEWAY.x1 + 2, 0.05, 0.3, cz + s * (ROAD_HW + 0.5) - 0.35, cz + s * (ROAD_HW + 0.5) + 0.35, 0.2, 0.2, colorOf(0xe8e4dc));
    for (let x = SHORE_X; x < CAUSEWAY.x1; x += 24) cb.box(x - 1, x + 1, -6, -1.6, cz - 5, cz + 5, 0.2, 0.2, colorOf(0xa8a39a), false);
    const cm = new THREE.Mesh(cb.build(), concrete);
    cm.castShadow = true; cm.receiveShadow = true;
    group.add(cm);
    // sea
    if (quality && quality.ocean) {
      // reflective sea: mirrors the skyline, sky and sun, with surf at the beach
      const on = T.waterNormal();
      on.wrapS = on.wrapT = THREE.RepeatWrapping;
      const og = new THREE.PlaneGeometry(3200, 3200, 1, 1);
      const ocean = new Ocean(og, { textureWidth: quality.ocean, textureHeight: quality.ocean, waterNormals: on, sunDirection: new THREE.Vector3(0.3, 0.8, 0.2), sunColor: 0xffffff, waterColor: 0x0b4058, distortionScale: 4, fog: true, transparent: true, clipBias: 0.002 });
      ocean.material.uniforms.size.value = 1.6;
      ocean.material.uniforms.shallowColor.value.setHex(0x2aa39c);
      ocean.material.uniforms.shoreX.value = SHORE_X - 3;
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.set(SHORE_X - 40 + 1600, WATER_Y, 0);
      ocean.receiveShadow = true;
      group.add(ocean);
      dyn.ocean = ocean;
    }
    const wn = T.waterNormal();
    wn.repeat.set(60, 60);
    const water = new THREE.MeshPhysicalMaterial({ color: 0x0f5d6e, roughness: 0.06, metalness: 0.0, normalMap: wn, normalScale: new THREE.Vector2(0.35, 0.35), transmission: 0, clearcoat: 0.4, envMapIntensity: 1.25, transparent: true, opacity: 0.94 });
    const wg = new THREE.PlaneGeometry(3200, 3200, 1, 1);
    wg.rotateX(-Math.PI / 2);
    const wm = new THREE.Mesh(wg, water);
    wm.position.set(SHORE_X - 40 + 1600, WATER_Y, 0);
    wm.receiveShadow = true;
    wm.visible = !dyn.ocean; // plain sea for lower settings; with the mirror sea it stands in for reflection captures
    group.add(wm);
    dyn.water = { mat: water, tex: wn, mesh: wm };
    // shallow foam line along the shore
    const fc = document.createElement('canvas'); fc.width = 64; fc.height = 256;
    const fx = fc.getContext('2d');
    const fgd = fx.createLinearGradient(0, 0, 64, 0);
    fgd.addColorStop(0, 'rgba(255,255,255,0)'); fgd.addColorStop(0.5, 'rgba(255,255,255,0.75)'); fgd.addColorStop(1, 'rgba(255,255,255,0)');
    fx.fillStyle = fgd; fx.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 300; i++) { fx.fillStyle = 'rgba(0,0,0,0.3)'; fx.globalCompositeOperation = 'destination-out'; fx.fillRect(Math.random() * 64, Math.random() * 256, 3, 6); }
    const ft = new THREE.CanvasTexture(fc); ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(1, 30);
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(6, 1100), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, opacity: 0.7 }));
    foam.rotation.x = -Math.PI / 2; foam.position.set(SHORE_X - 7, WATER_Y + 0.03, 0);
    group.add(foam);
    dyn.foam = foam;
  }

  // ---- buildings ----
  const styles = {};
  const styleMat = (style) => {
    if (styles[style]) return styles[style];
    const f = T.facade(style, style.length);
    const glass = style === 'glass';
    const mtl = new THREE.MeshStandardMaterial({
      map: f.map, emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 0,
      roughnessMap: f.rough, roughness: glass ? 0.6 : 1, metalness: glass ? 0.55 : 0.0, vertexColors: true,
      envMapIntensity: glass ? 1.4 : 0.8,
    });
    dyn.emissiveMats.push({ mat: mtl, k: style === 'warehouse' || style === 'shed' ? 0.6 : 1.1 });
    styles[style] = { mat: mtl, b: new GeoBuilder() };
    return styles[style];
  };
  const shop = T.shopfront(11);
  const shopMat = new THREE.MeshStandardMaterial({ map: shop.map, emissiveMap: shop.emissive, emissive: 0xffffff, emissiveIntensity: 0.0, roughness: 0.55, metalness: 0.1 });
  dyn.emissiveMats.push({ mat: shopMat, k: 1.3, dayMin: 0.08 });
  const shopB = new GeoBuilder(), roofB = new GeoBuilder(), balcB = new GeoBuilder(), awnB = new GeoBuilder();
  const roadAt = (v, arr) => arr.some((r) => Math.abs(r + (v > r ? INSET : -INSET) - v) < 1.5);
  const white = [1, 1, 1];
  const detail = new DetailBuilder(quality);
  for (const bld of city.buildings) {
    if (bld.style === 'deck') continue; // parking garage is built in extras
    const st = styleMat(bld.style);
    let tint = colorOf(bld.tint);
    if (bld.style === 'brick') tint = tint.map((c) => 0.55 + c * 0.6);
    if (bld.style === 'glass') tint = tint.map((c) => 0.6 + c * 0.5);
    const y0 = bld.baseY || 0, y1 = y0 + bld.h;
    const tile = STYLE_TILE[bld.style];
    const vS = tile.v || 1 / bld.h;
    const uOff = rng() * 8;
    const vOff = Math.floor(rng() * 8) / 8;
    const { minX, maxX, minZ, maxZ } = bld;
    st.b.wall(minX, maxZ, maxX, maxZ, y0, y1, tile.u, vS, uOff, vOff, tint);
    st.b.wall(maxX, maxZ, maxX, minZ, y0, y1, tile.u, vS, uOff + 0.3, vOff, tint);
    st.b.wall(maxX, minZ, minX, minZ, y0, y1, tile.u, vS, uOff + 0.6, vOff, tint);
    st.b.wall(minX, minZ, minX, maxZ, y0, y1, tile.u, vS, uOff + 0.1, vOff, tint);
    {
      const roadSides = [];
      if (roadAt(minZ, ZS)) roadSides.push('n');
      if (roadAt(maxZ, ZS)) roadSides.push('s');
      if (roadAt(minX, XS)) roadSides.push('w');
      if (roadAt(maxX, XS)) roadSides.push('e');
      detail.building(bld, uOff, tile, roadSides);
    }
    // roof with parapet and clutter
    const rc = colorOf(0xffffff);
    roofB.top(minX, maxX, minZ, maxZ, y1, 0.12, rc);
    const pw = 0.35, ph = bld.style === 'warehouse' || bld.style === 'shed' ? 0.4 : 1.1;
    roofB.box(minX, maxX, y1, y1 + ph, minZ, minZ + pw, 0.3, 0.3, rc);
    roofB.box(minX, maxX, y1, y1 + ph, maxZ - pw, maxZ, 0.3, 0.3, rc);
    roofB.box(minX, minX + pw, y1, y1 + ph, minZ, maxZ, 0.3, 0.3, rc);
    roofB.box(maxX - pw, maxX, y1, y1 + ph, minZ, maxZ, 0.3, 0.3, rc);
    if (bld.h > 10 && (maxX - minX) > 10) {
      const n = 1 + Math.floor(rng() * 4);
      for (let k = 0; k < n; k++) {
        const cx = range(rng, minX + 3, maxX - 5), cz = range(rng, minZ + 3, maxZ - 5);
        const s = range(rng, 1.2, 3.2);
        roofB.box(cx, cx + s, y1, y1 + range(rng, 0.8, 2.2), cz, cz + s * range(rng, 0.6, 1.4), 0.4, 0.4, colorOf(0xd0d0d0));
      }
      if (bld.h > 30 && rng() < 0.5) {
        const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
        roofB.box(cx - 4, cx + 4, y1, y1 + 4, cz - 4, cz + 4, 0.3, 0.3, colorOf(0xbdbdbd));
      }
    }
    // street-facing sides get shops and balconies
    const faces = [];
    const any = bld.kind !== 'row' && !bld.front;
    if (bld.front ? bld.front === 'n' : roadAt(minZ, ZS) || any) faces.push(['n', minX, minZ, maxX, minZ]);
    if (bld.front ? bld.front === 's' : roadAt(maxZ, ZS) || any) faces.push(['s', maxX, maxZ, minX, maxZ]);
    if (bld.front ? bld.front === 'w' : roadAt(minX, XS) || any) faces.push(['w', minX, maxZ, minX, minZ]);
    if (bld.front ? bld.front === 'e' : roadAt(maxX, XS) || any) faces.push(['e', maxX, minZ, maxX, maxZ]);
    for (const [side, ax, az, bx, bz] of faces) {
      // direction and outward normal
      const len = Math.hypot(bx - ax, bz - az);
      const nx = side === 'e' ? 1 : side === 'w' ? -1 : 0, nz = side === 's' ? 1 : side === 'n' ? -1 : 0;
      // quads must wind outward: wall() puts the normal on the right of a->b
      const [sx, sz, ex, ez] = wallOrder(ax, az, bx, bz, nx, nz);
      if (bld.shop && !bld.baseY && bld.style !== 'warehouse') {
        const o = 0.06;
        shopB.wall(sx + nx * o, sz + nz * o, ex + nx * o, ez + nz * o, 0.1, 4.4, 1 / 32, 1 / 4.3, rng() * 4, 0, white);
        // awning
        const a = 1.4;
        awnB.quad([sx + nx * o, 4.5, sz + nz * o], [sx + nx * (a + o), 3.9, sz + nz * (a + o)], [ex + nx * (a + o), 3.9, ez + nz * (a + o)], [ex + nx * o, 4.5, ez + nz * o], [0, 0], [0, 1], [len / 4, 1], [len / 4, 0], colorOf(pick(rng, [0x9c2f2f, 0x2c5d8a, 0x2f6b48, 0xc08a2c, 0x5c3a7a, 0x3b3f45, 0xb05a2a])));
      }
      if (bld.balcony && bld.h > 8) {
        for (let y = 4 + 3.3; y < y1 - 2; y += 3.3) for (let t = 2; t < len - 3; t += 5.4) {
          const px = sx + (ex - sx) * (t / len), pz = sz + (ez - sz) * (t / len);
          const qx = px + (ex - sx) / len * 2.6, qz = pz + (ez - sz) / len * 2.6;
          const minBX = Math.min(px, qx, px + nx * 1.1), maxBX = Math.max(px, qx, px + nx * 1.1);
          const minBZ = Math.min(pz, qz, pz + nz * 1.1), maxBZ = Math.max(pz, qz, pz + nz * 1.1);
          balcB.box(minBX, maxBX, y - 0.15, y, minBZ, maxBZ, 0.5, 0.5, white);
          // railing front
          const rx0 = nx !== 0 ? (nx > 0 ? maxBX - 0.05 : minBX) : minBX, rx1 = nx !== 0 ? rx0 + 0.05 : maxBX;
          const rz0 = nz !== 0 ? (nz > 0 ? maxBZ - 0.05 : minBZ) : minBZ, rz1 = nz !== 0 ? rz0 + 0.05 : maxBZ;
          balcB.box(rx0, rx1, y, y + 1.0, rz0, rz1, 0.5, 0.5, colorOf(0x2a2a2a));
        }
      }
    }
  }
  for (const k in styles) {
    const m = new THREE.Mesh(styles[k].b.build(), styles[k].mat);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  {
    const rm = new THREE.Mesh(roofB.build(), roofMat); rm.castShadow = true; rm.receiveShadow = true; group.add(rm);
    const sm = new THREE.Mesh(shopB.build(), shopMat); sm.receiveShadow = true; group.add(sm);
    if (balcB.count) { const bm = new THREE.Mesh(balcB.build(), paintWhite); bm.castShadow = true; bm.receiveShadow = true; group.add(bm); }
    const am = new THREE.Mesh(awnB.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
    am.castShadow = true; group.add(am);
  }

  detail.finish(group, dyn);
  buildClutter(group, city.clutter, quality, groundHeight);
  buildRoadWear(group, quality);

  // ---- signs and neon ----
  const NEON_WORDS = ['Cocktails', 'Live Music', 'Open Late', 'Bar Luna', 'Salsa Club', 'Oysters', 'Karaoke', 'Rooftop', 'Tapas', 'Dance', 'Motel', 'Diner', 'Jazz'];
  for (const bld of city.buildings) {
    if (!bld.neon && !bld.sign) continue;
    const text = bld.sign || pick(rng, NEON_WORDS);
    const neon = (!!bld.neon && !bld.sign) || !!bld.neonSign;
    const col = '#' + new THREE.Color(bld.neonSign || bld.neon || 0xffffff).getHexString();
    const t = T.signTexture(text, bld.sign && !bld.neonSign ? '#ffffff' : col, neon);
    const mtl = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.4, transparent: true, depthWrite: false, roughness: 0.5 });
    dyn.neonMats.push(mtl);
    const w = bld.signW || Math.min(neon ? 9 : 22, (bld.maxX - bld.minX) * 0.8);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.19), mtl);
    // put it on the side facing the nearest road
    const cx = (bld.minX + bld.maxX) / 2, cz = (bld.minZ + bld.maxZ) / 2;
    const y = bld.signY || (bld.sign ? (bld.baseY || 0) + bld.h - w * 0.15 : Math.min(bld.h - 1.5, 6.5));
    let best = null;
    for (const [nx, nz, px, pz, sd] of [[0, -1, cx, bld.minZ, 'n'], [0, 1, cx, bld.maxZ, 's'], [-1, 0, bld.minX, cz, 'w'], [1, 0, bld.maxX, cz, 'e']]) {
      if (bld.front && sd !== bld.front) continue;
      let d = Infinity;
      for (const r of ZS) if (nz) d = Math.min(d, Math.abs(pz - r));
      for (const r of XS) if (nx) d = Math.min(d, Math.abs(px - r));
      if (!best || d < best.d) best = { d, nx, nz, px, pz };
    }
    pl.position.set(best.px + best.nx * 0.12, y, best.pz + best.nz * 0.12);
    pl.rotation.y = Math.atan2(best.nx, best.nz);
    group.add(pl);
  }

  // ---- props ----
  buildProps(group, city, dyn, rng, { wood, metal, concrete, paintWhite });
  buildExtras(group, city, dyn, { concrete, metal, wood, paintWhite, asphalt, roofMat });
  // ---- street lights ----
  buildStreetLights(group, dyn, quality);
  // ---- traffic signals ----
  dyn.signals = buildSignals(group, graph);

  return { group, dyn };
}

function wallOrder(ax, az, bx, bz, nx, nz) {
  // wall() normal is (-dz, dx) of the walk direction; flip endpoints so it matches the outward normal
  const dx = bx - ax, dz = bz - az;
  const n = [-dz, dx];
  // in our convention wall from (x0,z0) to (x1,z1) has normal (-dz*dy,0,dx*dy) -> (-dz, dx)
  if (n[0] * nx + n[1] * nz >= 0) return [ax, az, bx, bz];
  return [bx, bz, ax, az];
}

function buildProps(group, city, dyn, rng, mats) {
  const palms = city.props.filter((p) => p.type === 'palm');
  // palm trunk: tapered, slightly curved tube
  const trunkCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.25, 3, 0), new THREE.Vector3(0.7, 6, 0), new THREE.Vector3(1.3, 9, 0)]);
  const trunkG = new THREE.TubeGeometry(trunkCurve, 12, 0.22, 7, false);
  const tp = trunkG.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); const k = 1 - y / 14; const cx = trunkCurve.getPoint(Math.min(1, Math.max(0, y / 9))).x; tp.setX(i, cx + (tp.getX(i) - cx) * k); tp.setZ(i, tp.getZ(i) * k); }
  trunkG.computeVertexNormals();
  const bark = new THREE.MeshStandardMaterial({ map: T.barkTexture(), roughness: 0.95 });
  const frondT = T.palmFrond();
  const frondParts = [];
  for (let k = 0; k < 11; k++) {
    const g = new THREE.PlaneGeometry(2.2, 4.6, 1, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 2.3; p.setY(i, y); p.setZ(i, -Math.pow(y / 4.6, 2) * 2.4); }
    g.rotateX(-Math.PI / 2 + 0.55 + (k % 3) * 0.12);
    g.rotateY((k / 11) * Math.PI * 2 + (k % 2) * 0.2);
    g.translate(1.3, 9, 0);
    frondParts.push(g);
  }
  const fp = mergeAll(frondParts);
  const frondMat = new THREE.MeshStandardMaterial({ map: frondT, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, color: 0xd8e8c0 });
  const trunks = new THREE.InstancedMesh(trunkG, bark, palms.length);
  const crowns = new THREE.InstancedMesh(fp, frondMat, palms.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pv = new THREE.Vector3();
  palms.forEach((p, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
    s.setScalar(p.s || 1);
    pv.set(p.x, groundHeight(p.x, p.z) - 0.1, p.z);
    m4.compose(pv, q, s);
    trunks.setMatrixAt(i, m4); crowns.setMatrixAt(i, m4);
  });
  trunks.castShadow = crowns.castShadow = true;
  trunks.receiveShadow = true;
  group.add(trunks, crowns);

  // umbrellas, loungers, lifeguard towers, piers, boats, containers, benches, fountain, gas canopy
  const umb = city.props.filter((p) => p.type === 'umbrella');
  if (umb.length) {
    const cone = new THREE.ConeGeometry(1.5, 0.55, 12, 1, true); cone.translate(0, 2.3, 0);
    const pole = new THREE.CylinderGeometry(0.03, 0.03, 2.4, 5); pole.translate(0, 1.2, 0);
    const cm = new THREE.InstancedMesh(cone, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), umb.length);
    const pm = new THREE.InstancedMesh(pole, mats.metal, umb.length);
    const c = new THREE.Color();
    umb.forEach((p, i) => {
      q.setFromEuler(new THREE.Euler(range(rng, -0.12, 0.12), 0, range(rng, -0.12, 0.12)));
      m4.compose(pv.set(p.x, groundHeight(p.x, p.z), p.z), q, s.setScalar(1));
      cm.setMatrixAt(i, m4); pm.setMatrixAt(i, m4); cm.setColorAt(i, c.setHex(p.color));
    });
    cm.castShadow = true;
    group.add(cm, pm);
  }
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const placeMerged = (list, geo, mat, cast = true, yOff = 0) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot || 0);
      m4.compose(pv.set(p.x, groundHeight(p.x, p.z) + yOff, p.z), q, s.setScalar(p.scale || 1));
      inst.setMatrixAt(i, m4);
      if (p.color !== undefined && inst.setColorAt) inst.setColorAt(i, new THREE.Color(p.color));
    });
    inst.castShadow = cast; inst.receiveShadow = true;
    group.add(inst);
    return inst;
  };
  const lounger = mergeAll([box(0.7, 0.08, 1.9, 0, 0.35, 0), box(0.7, 0.08, 0.7, 0, 0.6, -0.85), box(0.05, 0.35, 0.05, 0.3, 0.17, 0.8), box(0.05, 0.35, 0.05, -0.3, 0.17, 0.8)]);
  placeMerged(city.props.filter((p) => p.type === 'lounger'), lounger, mats.paintWhite);
  const tower = mergeAll([box(0.15, 2.4, 0.15, 1.1, 1.2, 1.1), box(0.15, 2.4, 0.15, -1.1, 1.2, 1.1), box(0.15, 2.4, 0.15, 1.1, 1.2, -1.1), box(0.15, 2.4, 0.15, -1.1, 1.2, -1.1), box(2.6, 0.15, 2.6, 0, 2.4, 0), box(2.6, 1.4, 0.1, 0, 3.1, -1.25), box(0.1, 1.4, 2.6, 1.25, 3.1, 0), box(0.1, 1.4, 2.6, -1.25, 3.1, 0), box(3, 0.12, 3, 0, 4.0, 0)]);
  placeMerged(city.props.filter((p) => p.type === 'lifeguard').map((p) => ({ ...p, rot: Math.PI / 2 })), tower, new THREE.MeshStandardMaterial({ color: 0xf2c84b, roughness: 0.7 }));
  const net = mergeAll([box(0.08, 2.4, 0.08, 0, 1.2, -4.5), box(0.08, 2.4, 0.08, 0, 1.2, 4.5), box(0.02, 0.9, 9, 0, 1.95, 0)]);
  placeMerged(city.props.filter((p) => p.type === 'volley'), net, mats.paintWhite, false);
  const bench = mergeAll([box(1.8, 0.06, 0.5, 0, 0.45, 0), box(1.8, 0.4, 0.06, 0, 0.75, -0.24), box(0.06, 0.45, 0.45, 0.8, 0.22, 0), box(0.06, 0.45, 0.45, -0.8, 0.22, 0)]);
  placeMerged(city.props.filter((p) => p.type === 'bench'), bench, mats.wood);
  const tires = mergeAll([0, 1, 2, 3].map((k) => { const g = new THREE.TorusGeometry(0.33, 0.12, 6, 12); g.rotateX(Math.PI / 2); g.translate((k % 2) * 0.8, 0.12 + Math.floor(k / 2) * 0.24, 0); return g; }));
  placeMerged(city.props.filter((p) => p.type === 'tires'), tires, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 }));
  // shipping containers, coloured per instance
  const conts = [];
  for (const p of city.props.filter((p) => p.type === 'container')) for (let k = 0; k < p.stack; k++) conts.push({ x: p.x, z: p.z, rot: 0, color: k % 2 ? 0x8d3b2a : p.color, y: k * 2.6 });
  if (conts.length) {
    const cg = new THREE.BoxGeometry(12.2, 2.6, 2.5); cg.translate(0, 1.3, 0);
    const ctex = corrugation();
    const inst = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.7, metalness: 0.3 }), conts.length);
    conts.forEach((p, i) => { m4.compose(pv.set(p.x, 0.15 + p.y, p.z), q.identity(), s.setScalar(1)); inst.setMatrixAt(i, m4); inst.setColorAt(i, new THREE.Color(p.color)); });
    inst.castShadow = inst.receiveShadow = true;
    group.add(inst);
  }
  // fountain
  for (const p of city.props.filter((p) => p.type === 'fountain')) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.2, 0.7, 32, 1, true), mats.concrete);
    basin.position.set(p.x, 0.5, p.z);
    const water = new THREE.Mesh(new THREE.CircleGeometry(5.8, 32), new THREE.MeshStandardMaterial({ color: 0x4aa8c0, roughness: 0.05, metalness: 0.2 }));
    water.rotation.x = -Math.PI / 2; water.position.set(p.x, 0.65, p.z);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1, 2.4, 12), mats.concrete);
    col.position.set(p.x, 1.3, p.z);
    basin.castShadow = col.castShadow = true;
    group.add(basin, water, col);
  }
  // gas station canopy and pumps
  for (const p of city.props.filter((p) => p.type === 'gas')) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 16), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0 }));
    roof.position.set(p.x, 5.6, p.z);
    roof.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(30.2, 0.5, 16.2), new THREE.MeshStandardMaterial({ color: 0x0f8b8d, roughness: 0.4, emissive: 0x0f8b8d, emissiveIntensity: 0.2 }));
    band.position.set(p.x, 5.3, p.z);
    dyn.emissiveMats.push({ mat: roof.material, k: 0.6 });
    group.add(roof, band);
    for (const dx of [-10, 0, 10]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5, 0.5), mats.metal);
      col.position.set(p.x + dx, 2.6, p.z);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.7), new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.4 }));
      pump.position.set(p.x + dx + 1.2, 1.1, p.z);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 0.75), new THREE.MeshStandardMaterial({ color: 0x0f8b8d, roughness: 0.4 }));
      top.position.set(p.x + dx + 1.2, 2.0, p.z);
      pump.castShadow = true;
      group.add(col, pump, top);
    }
    const isl = new THREE.Mesh(new THREE.BoxGeometry(28, 0.25, 1.6), mats.concrete);
    isl.position.set(p.x, 0.25, p.z);
    group.add(isl);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.5), new THREE.MeshStandardMaterial({ map: T.signTexture('SEAGULL FUEL', '#ffffff'), transparent: true, emissive: 0xffffff, emissiveMap: T.signTexture('SEAGULL FUEL', '#ffffff'), emissiveIntensity: 0.5 }));
    sign.position.set(p.x, 5.6, p.z + 8.15);
    group.add(sign);
    const sign2 = sign.clone(); sign2.position.z = p.z - 8.15; sign2.rotation.y = Math.PI; group.add(sign2);
    dyn.neonMats.push(sign.material);
  }
  // piers and boats
  const piers = city.props.filter((p) => p.type === 'pier');
  for (const p of piers) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(p.len, 0.3, 4), mats.wood);
    deck.position.set(p.x + p.len / 2 - 4, 0.3, p.z);
    deck.material.map.repeat.set(8, 1);
    deck.castShadow = deck.receiveShadow = true;
    group.add(deck);
    for (let x = p.x; x < p.x + p.len - 4; x += 6) for (const sz of [-1.9, 1.9]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 6), mats.wood);
      post.position.set(x, -0.8, p.z + sz);
      group.add(post);
    }
  }
  for (const p of city.props.filter((p) => p.type === 'boat')) {
    const g = boatModel(p.len, p.color);
    g.position.set(p.x, p.dry ? 1.2 : WATER_Y + 0.15, p.z);
    g.rotation.y = p.rot;
    g.userData.bob = !p.dry;
    g.userData.phase = rng() * 6;
    group.add(g);
    (dyn.boats || (dyn.boats = [])).push(g);
  }
}

function corrugation() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 256; i += 8) { const g = x.createLinearGradient(i, 0, i + 8, 0); g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#8a8a8a'); x.fillStyle = g; x.fillRect(i, 0, 8, 64); }
  x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, 0, 256, 3); x.fillRect(0, 61, 256, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function boatModel(len, color) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const w = len * 0.17;
  shape.moveTo(-len / 2, -w);
  shape.lineTo(len * 0.25, -w);
  shape.quadraticCurveTo(len * 0.48, -w * 0.6, len / 2, 0);
  shape.quadraticCurveTo(len * 0.48, w * 0.6, len * 0.25, w);
  shape.lineTo(-len / 2, w);
  shape.lineTo(-len / 2, -w);
  const hull = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.15, bevelSegments: 2 });
  hull.rotateX(Math.PI / 2);
  hull.translate(0, 1.2, 0);
  const hm = new THREE.Mesh(hull, new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 0.8 }));
  hm.castShadow = true;
  g.add(hm);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len * 0.5, 0.9, w * 1.3), new THREE.MeshPhysicalMaterial({ color: 0xf8f8f6, roughness: 0.3, clearcoat: 0.5 }));
  deck.position.set(-len * 0.05, 1.65, 0);
  deck.castShadow = true;
  g.add(deck);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(len * 0.3, 0.5, w * 1.25), new THREE.MeshPhysicalMaterial({ color: 0x0c1418, roughness: 0.05, metalness: 0.3 }));
  glass.position.set(-len * 0.02, 2.3, 0);
  g.add(glass);
  return g;
}

function buildStreetLights(group, dyn, quality) {
  const pts = [];
  const step = 32;
  const o = ROAD_HW + 0.6;
  for (const z of ZS) for (let i = 0; i < XS.length - 1; i++) for (let x = XS[i] + 20; x < XS[i + 1] - 14; x += step) { pts.push([x, z - o, 0]); pts.push([x + step / 2, z + o, Math.PI]); }
  for (const x of XS) for (let j = 0; j < ZS.length - 1; j++) for (let z = ZS[j] + 20; z < ZS[j + 1] - 14; z += step) { if (x !== 420) pts.push([x - o, z, Math.PI / 2]); pts.push([x + o, z + step / 2, -Math.PI / 2]); }
  for (let x = SHORE_X; x < CAUSEWAY.x1; x += 30) { pts.push([x, CAUSEWAY.z - ROAD_HW - 0.3, 0]); pts.push([x + 15, CAUSEWAY.z + ROAD_HW + 0.3, Math.PI]); }
  // pole geometry: post + arm reaching over the road (+z local) + lamp head
  const post = new THREE.CylinderGeometry(0.08, 0.13, 8, 6); post.translate(0, 4, 0);
  const arm = new THREE.BoxGeometry(0.08, 0.08, 2.2); arm.translate(0, 7.9, 1.05);
  const head = new THREE.BoxGeometry(0.35, 0.14, 0.7); head.translate(0, 7.85, 2.05);
  const geo = mergeAll([post, arm, head]);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x4a4f54, roughness: 0.5, metalness: 0.7 }), pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const bulbPos = new Float32Array(pts.length * 3);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.lightPool(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3 }), pts.length);
  pts.forEach(([x, z, r], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r);
    m4.compose(v.set(x, 0.15, z), q, s);
    inst.setMatrixAt(i, m4);
    const bx = x + Math.sin(r) * 2.05, bz = z + Math.cos(r) * 2.05;
    bulbPos.set([bx, 7.7, bz], i * 3);
    m4.compose(v.set(bx, 0.05, bz), new THREE.Quaternion(), s);
    pool.setMatrixAt(i, m4);
  });
  inst.castShadow = true;
  group.add(inst, pool);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(bulbPos, 3));
  const glow = new THREE.Points(pg, new THREE.PointsMaterial({ map: T.glowSprite('rgba(255,220,170,1)'), size: 3.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  group.add(glow);
  dyn.streetPool = pool.material;
  dyn.glow = glow.material;
  dyn.streetLightPoints = pts;
}

/** Signal heads at each controlled intersection. Returns updater */
function buildSignals(group, graph) {
  const heads = [];
  for (const n of graph.nodes) {
    if (!n.signal) continue;
    for (const e of n.edges) {
      const ed = graph.edges[e];
      const other = graph.nodes[ed.a === n.id ? ed.b : ed.a];
      // approach direction: travelling from other toward n
      const dx = Math.sign(n.x - other.x), dz = Math.sign(n.z - other.z);
      // far-right corner after the stop line, facing the driver
      const [rx, rz] = rightOf(dx, dz);
      const px = n.x + dx * (ROAD_HW + 1.2) + rx * (ROAD_HW + 1.2);
      const pz = n.z + dz * (ROAD_HW + 1.2) + rz * (ROAD_HW + 1.2);
      heads.push({ node: n, axis: dx !== 0 ? 'x' : 'z', x: px, z: pz, rot: Math.atan2(-dx, -dz) });
    }
  }
  const poleG = mergeAll([(() => { const g = new THREE.CylinderGeometry(0.1, 0.12, 5.2, 6); g.translate(0, 2.6, 0); return g; })(), (() => { const g = new THREE.BoxGeometry(0.45, 1.25, 0.32); g.translate(0, 4.6, 0.05); return g; })()]);
  const poles = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x2b2e31, roughness: 0.5, metalness: 0.6 }), heads.length);
  const lampG = new THREE.SphereGeometry(0.13, 8, 6);
  const lamps = new THREE.InstancedMesh(lampG, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), heads.length * 3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  heads.forEach((h, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.rot);
    m4.compose(v.set(h.x, 0.15, h.z), q, s);
    poles.setMatrixAt(i, m4);
    for (let k = 0; k < 3; k++) {
      const off = new THREE.Vector3(0, 5.0 - k * 0.38, 0.2).applyQuaternion(q);
      m4.compose(v.set(h.x + off.x, 0.15 + off.y, h.z + off.z), q, s);
      lamps.setMatrixAt(i * 3 + k, m4);
      lamps.setColorAt(i * 3 + k, new THREE.Color(0x111111));
    }
  });
  poles.castShadow = true;
  group.add(poles, lamps);
  const off = new THREE.Color(0x1a1a1a), red = new THREE.Color(4, 0.25, 0.15), amb = new THREE.Color(4, 2.2, 0.2), grn = new THREE.Color(0.2, 4, 1.2);
  return {
    heads,
    update(time) {
      heads.forEach((h, i) => {
        const st = signalState(h.node, h.axis, time);
        lamps.setColorAt(i * 3, st === 'red' ? red : off);
        lamps.setColorAt(i * 3 + 1, st === 'amber' ? amb : off);
        lamps.setColorAt(i * 3 + 2, st === 'green' ? grn : off);
      });
      lamps.instanceColor.needsUpdate = true;
    },
  };
}

export function rightOf(dx, dz) {
  // heading forward f=(dx,dz); left s=(dz,-dx)... right is the opposite of left
  return [-dz, dx];
}

const CYCLE = 30;
/** 'green' | 'amber' | 'red' for traffic moving along axis ('x' or 'z') at node n */
export function signalState(n, axis, time) {
  if (!n.signal) return 'green';
  const t = (time + n.id * 7.3) % CYCLE;
  const first = n.id % 2 === 0 ? 'z' : 'x';
  const mine = axis === first ? t : (t + CYCLE / 2) % CYCLE;
  if (mine < 12) return 'green';
  if (mine < 14.5) return 'amber';
  return 'red';
}

function mergeAll(list) {
  // local merge without importing BufferGeometryUtils for every caller
  const norm = list.map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; });
  const keys = ['position', 'normal', 'uv'];
  let total = 0;
  for (const g of norm) total += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const k of keys) {
    const size = k === 'uv' ? 2 : 3;
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of norm) {
      const a = g.attributes[k];
      if (a) arr.set(a.array, o * size);
      o += g.attributes.position.count;
    }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}
