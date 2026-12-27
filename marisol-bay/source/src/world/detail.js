// Fine detail that sits on top of the city's big shapes: building trim (floor ledges, cornices,
// plinths, glass fins, drainpipes), wall air conditioners, fire escapes, rooftop tanks, units,
// dishes and masts with aviation lights, street clutter, and road wear (cracks, oil stains,
// patches, tyre marks, manholes, storm drains). Everything is merged or instanced to keep draw
// calls low; the amount scales with the graphics setting.
import * as THREE from 'three';
import { GeoBuilder, colorOf } from './geo.js';
import { XS, ZS, ROAD_HW, INSET } from './map.js';
import * as T from './textures.js';
import { mulberry32, range, pick } from '../util.js';

const FLOOR_STYLES = { glass: 1, office: 1, brick: 1, stucco: 1, hotel: 1 };

export class DetailBuilder {
  constructor(quality) {
    this.q = quality || { name: 'high' };
    const lvl = { low: 0, medium: 1, high: 2, ultra: 3 }[this.q.name] ?? 2;
    this.lvl = lvl;
    this.rng = mulberry32(9157);
    this.trim = new GeoBuilder();
    this.iron = new GeoBuilder();
    this.ac = []; // wall air conditioners {x,y,z,rot,c}
    this.tanks = [];
    this.units = [];
    this.dishes = [];
    this.masts = [];
  }

  // ---- geometry helpers ----
  bottom(b, minX, maxX, minZ, maxZ, y, col) {
    b.quad([minX, y, minZ], [maxX, y, minZ], [maxX, y, maxZ], [minX, y, maxZ], [0, 0], [1, 0], [1, 1], [0, 1], col);
  }
  /** a band wrapped round a rectangle, sticking out by `out`, with top and underside rims */
  ring(b, minX, maxX, minZ, maxZ, y0, y1, out, col) {
    const oX0 = minX - out, oX1 = maxX + out, oZ0 = minZ - out, oZ1 = maxZ + out;
    b.box(oX0, oX1, y0, y1, oZ0, oZ1, 0.25, 0.25, col, false);
    for (const [y, up] of [[y1, true], [y0, false]]) {
      const f = up ? (a, c, d, e) => b.top(a, c, d, e, y, 0.25, col) : (a, c, d, e) => this.bottom(b, a, c, d, e, y, col);
      f(oX0, oX1, maxZ, oZ1); f(oX0, oX1, oZ0, minZ); f(maxX, oX1, minZ, maxZ); f(oX0, minX, minZ, maxZ);
    }
  }
  /** axis-aligned box given in a face's own coordinates (t along the wall, d out from it) */
  faceBox(b, f, t0, t1, d0, d1, y0, y1, col, top = true) {
    const ax = f.sx + f.dx * t0 + f.nx * d0, az = f.sz + f.dz * t0 + f.nz * d0;
    const bx = f.sx + f.dx * t1 + f.nx * d1, bz = f.sz + f.dz * t1 + f.nz * d1;
    b.box(Math.min(ax, bx), Math.max(ax, bx), y0, y1, Math.min(az, bz), Math.max(az, bz), 0.5, 0.5, col, top);
    if (!top || y0 > 0.3) this.bottom(b, Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), y0, col);
  }
  /** a slanted slab (stairs) from (t0,yA) to (t1,yB), d0..d1 out from the wall, both sides */
  slant(b, f, t0, yA, t1, yB, d0, d1, col) {
    const P = (t, d, y) => [f.sx + f.dx * t + f.nx * d, y, f.sz + f.dz * t + f.nz * d];
    const A = P(t0, d0, yA), B = P(t1, d0, yB), C = P(t1, d1, yB), D = P(t0, d1, yA);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
    const ny = uz * vx - ux * vz;
    const uv = [0, 0];
    if (ny >= 0) { b.quad(A, B, C, D, uv, uv, uv, uv, col); b.quad(A, D, C, B, uv, uv, uv, uv, col); } else { b.quad(A, D, C, B, uv, uv, uv, uv, col); b.quad(A, B, C, D, uv, uv, uv, uv, col); }
  }

  /** called for every building while the city is built; uOff/vOff are the facade texture offsets */
  building(bld, uOff, tile, roadFaces) {
    if (bld.style === 'deck' || bld.kind === 'booth') return;
    const r = this.rng, lvl = this.lvl;
    const { minX, maxX, minZ, maxZ } = bld;
    const y0 = bld.baseY || 0, y1 = y0 + bld.h;
    const st = bld.style;
    const floorH = tile.v ? 1 / (8 * tile.v) : 0;
    const bayW = 1 / (8 * tile.u);
    const trimCol = st === 'brick' ? colorOf(0xd2c8b8) : st === 'office' ? colorOf(0xcdc8bf) : st === 'glass' ? colorOf(0x59616a) : colorOf(0xf4f0e6);
    const shopTop = bld.shop && !bld.baseY && st !== 'warehouse' ? 4.6 : y0 + 0.5;
    const faces = [
      { side: 's', sx: minX, sz: maxZ, dx: 1, dz: 0, nx: 0, nz: 1, len: maxX - minX, u: uOff },
      { side: 'e', sx: maxX, sz: maxZ, dx: 0, dz: -1, nx: 1, nz: 0, len: maxZ - minZ, u: uOff + 0.3 },
      { side: 'n', sx: maxX, sz: minZ, dx: -1, dz: 0, nx: 0, nz: -1, len: maxX - minX, u: uOff + 0.6 },
      { side: 'w', sx: minX, sz: minZ, dx: 0, dz: 1, nx: -1, nz: 0, len: maxZ - minZ, u: uOff + 0.1 },
    ];
    for (const f of faces) f.road = roadFaces.includes(f.side);

    if (FLOOR_STYLES[st] && floorH) {
      // plinth where there is no shopfront
      if (!bld.shop && !bld.baseY) this.ring(this.trim, minX, maxX, minZ, maxZ, 0, 0.85, 0.07, colorOf(st === 'brick' ? 0x8c7f72 : 0x9a958c));
      // cornice just under the roofline
      if (st !== 'glass' && bld.h > 5) this.ring(this.trim, minX, maxX, minZ, maxZ, y1 - 0.45, y1 - 0.05, 0.22, trimCol);
      // a ledge at each floor slab (every second one on lower settings)
      if (st !== 'glass' && !bld.balcony) {
        const every = lvl >= 2 ? 1 : 2;
        let k = 0;
        for (let y = Math.ceil((shopTop + 0.2) / floorH) * floorH; y < y1 - 1.2; y += floorH, k++) {
          if (k % every) continue;
          this.ring(this.trim, minX, maxX, minZ, maxZ, y - 0.12, y + 0.06, 0.1, trimCol);
        }
      }
      // glass towers: vertical fins at each bay and a plant room on top
      if (st === 'glass' && lvl >= 1) {
        for (const f of faces) {
          const bays = Math.floor(f.len / (bayW * 2));
          for (let k = 1; k < bays; k++) {
            const t = (k / bays) * f.len;
            this.faceBox(this.trim, f, t - 0.07, t + 0.07, 0, 0.32, shopTop, y1 - 0.2, trimCol);
          }
        }
        if (bld.h > 30) {
          const w = (maxX - minX) * 0.3, d = (maxZ - minZ) * 0.3, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
          this.trim.box(cx - w, cx + w, y1, y1 + 5.5, cz - d, cz + d, 0.25, 0.25, colorOf(0x6a7076));
          for (let y = y1 + 0.6; y < y1 + 5.2; y += 0.6) this.ring(this.trim, cx - w, cx + w, cz - d, cz + d, y, y + 0.08, 0.06, colorOf(0x4b5056));
          this.masts.push({ x: cx + w * 0.5, z: cz, y: y1 + 5.5, h: 8 + r() * 8 });
        }
      }
      // drainpipes down two corners
      if ((st === 'stucco' || st === 'brick') && lvl >= 1) {
        const pc = colorOf(st === 'brick' ? 0x3b3c3e : 0xe6e1d6);
        for (const [cx, cz] of [[minX, minZ], [maxX, maxZ]]) {
          const ox = cx === minX ? 0.05 : -0.2, oz = cz === minZ ? -0.2 : 0.05;
          this.iron.box(cx + ox, cx + ox + 0.15, 0.1, y1 - 0.1, cz + oz, cz + oz + 0.15, 0.5, 0.5, pc, false);
        }
      }
      // wall air conditioners under some windows
      const acP = { stucco: 0.07, brick: 0.09, hotel: 0.04, office: 0.025 }[st] || 0;
      if (acP && !bld.balcony && lvl >= 1) {
        for (const f of faces) {
          const uS = tile.u;
          for (let k = Math.ceil(f.u * 8); ; k++) {
            const t = (k / 8 - f.u) / uS + bayW / 2;
            if (t > f.len - 0.6) break;
            if (t < 0.6) continue;
            for (let y = Math.ceil((shopTop + 0.2) / floorH) * floorH; y < y1 - 1.5; y += floorH) {
              if (r() > acP) continue;
              const ang = Math.atan2(f.nx, f.nz);
              this.ac.push({ x: f.sx + f.dx * t + f.nx * 0.28, y: y + 0.55, z: f.sz + f.dz * t + f.nz * 0.28, rot: ang, c: r() });
            }
          }
        }
      }
      // fire escape on old brick blocks
      if (st === 'brick' && bld.h >= 10 && lvl >= 1) {
        const cands = faces.filter((f) => f.len > 9);
        const f = cands.find((c) => !c.road) || cands[0];
        if (f) this.fireEscape(f, floorH, y1, bld.shop ? shopTop : 3.3);
      }
    }

    // roof kit
    const area = (maxX - minX) * (maxZ - minZ);
    if (bld.roofBar || area < 40) return;
    const spot = (m) => [range(r, minX + m, maxX - m), range(r, minZ + m, maxZ - m)];
    if (lvl >= 1 && (st === 'brick' || st === 'stucco') && bld.h >= 9 && bld.h < 40 && r() < 0.32 && maxX - minX > 8 && maxZ - minZ > 8) {
      const [x, z] = spot(3); this.tanks.push({ x, z, y: y1, s: 0.8 + r() * 0.4 });
    }
    if (bld.h > 8 && st !== 'shed') {
      const n = lvl >= 2 ? 1 + Math.floor(r() * 3) : r() < 0.5 ? 1 : 0;
      for (let k = 0; k < n; k++) { const [x, z] = spot(2.5); this.units.push({ x, z, y: y1, rot: r() < 0.5 ? 0 : Math.PI / 2, s: 0.8 + r() * 0.5 }); }
      if (r() < (st === 'stucco' ? 0.35 : 0.15)) { const [x, z] = spot(1.5); this.dishes.push({ x, z, y: y1, rot: r() * 6.28 }); }
    }
    if (bld.h > 40 && st !== 'glass' && r() < 0.6) { const [x, z] = spot(3); this.masts.push({ x, z, y: y1, h: 6 + r() * 10 }); }
  }

  fireEscape(f, floorH, y1, firstY) {
    const col = colorOf(0x26282b), b = this.iron;
    const t0 = Math.max(1.5, f.len * 0.3 - 1.7), t1 = t0 + 3.4;
    let prev = null;
    for (let y = Math.ceil(firstY / floorH) * floorH; y < y1 - 1.2; y += floorH) {
      this.faceBox(b, f, t0, t1, 0.02, 1.1, y - 0.06, y, col); // grating
      this.faceBox(b, f, t0, t1, 1.06, 1.1, y + 0.95, y + 1.0, col); // top rail
      this.faceBox(b, f, t0, t1, 1.06, 1.1, y + 0.45, y + 0.48, col); // mid rail
      for (const t of [t0, t1 - 0.04]) this.faceBox(b, f, t, t + 0.04, 0.02, 1.1, y + 0.95, y + 1.0, col);
      for (let t = t0; t <= t1; t += 0.85) this.faceBox(b, f, t, t + 0.04, 1.06, 1.1, y, y + 1.0, col, false);
      if (prev !== null) this.slant(b, f, t1 - 0.25, prev, t0 + 0.4, y - 0.06, 0.45, 1.0, col);
      prev = y;
    }
    // drop ladder rails below the first landing
    const yl = Math.ceil(firstY / floorH) * floorH;
    for (const d of [0.5, 0.95]) this.faceBox(b, f, t1 - 0.6, t1 - 0.56, d, d + 0.04, yl - 2.2, yl, col, false);
    for (let y = yl - 2.0; y < yl; y += 0.35) this.faceBox(b, f, t1 - 0.62, t1 - 0.54, 0.5, 0.99, y, y + 0.03, col, false);
  }

  /** turn everything collected into meshes */
  finish(group, dyn, mats) {
    const trimMat = new THREE.MeshStandardMaterial({ map: T.photo('concrete_diff_1k.jpg', true), color: 0xffffff, roughness: 0.92, vertexColors: true });
    if (this.trim.count) { const m = new THREE.Mesh(this.trim.build(), trimMat); m.castShadow = true; m.receiveShadow = true; group.add(m); }
    if (this.iron.count) { const m = new THREE.Mesh(this.iron.build(), new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.6, vertexColors: true })); m.castShadow = this.lvl >= 2; m.receiveShadow = true; group.add(m); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    const inst = (geo, mat, list, place, color) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => { place(p); im.setMatrixAt(i, m4); if (color) im.setColorAt(i, color(p)); });
      im.castShadow = true; im.receiveShadow = true;
      group.add(im);
      return im;
    };
    const vc = (g, hex) => { const col = new THREE.Color(hex); const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
    const bx = (w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return vc(g, hex); };
    const cyl = (r0, r1, h, seg, x, y, z, hex) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(x, y, z); return vc(g, hex); };
    const merge = (list) => mergeGeos(list);
    const vMat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, ...o });

    // wall air conditioner: casing, darker grille, little drip tray
    const acG = merge([bx(0.72, 0.46, 0.5, 0, 0, 0, 0xffffff), bx(0.6, 0.3, 0.02, 0, 0.02, 0.26, 0x55585c), bx(0.05, 0.45, 0.05, -0.3, -0.45, -0.18, 0x6c6f72)]);
    inst(acG, vMat({ metalness: 0.3 }), this.ac, (p) => { q.setFromAxisAngle(Y, p.rot); m4.compose(v.set(p.x, p.y, p.z), q, s.set(1, 1, 1)); }, (p) => c.setHex(p.c < 0.6 ? 0xe9e6df : p.c < 0.85 ? 0xcfc7b6 : 0x9fa3a6));

    // rooftop water tank on stilts with a cone hat
    const legs = []; for (const [lx, lz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) legs.push(bx(0.14, 1.8, 0.14, lx, 0.9, lz, 0x3a3b3d));
    const tankG = merge([...legs, bx(2.2, 0.12, 2.2, 0, 1.8, 0, 0x3a3b3d), cyl(1.2, 1.2, 2.4, 14, 0, 3.05, 0, 0x7a5a3e), cyl(0.05, 1.32, 0.8, 14, 0, 4.65, 0, 0x4a4c4f), cyl(1.22, 1.22, 0.06, 14, 0, 2.3, 0, 0x2b2c2e), cyl(1.22, 1.22, 0.06, 14, 0, 3.6, 0, 0x2b2c2e)]);
    inst(tankG, vMat({ roughness: 0.85, metalness: 0.1 }), this.tanks, (p) => { m4.compose(v.set(p.x, p.y, p.z), q.identity(), s.setScalar(p.s)); });

    // rooftop air handling unit with two fans
    const unitG = merge([bx(2.4, 1.2, 1.5, 0, 0.6, 0, 0xc9cbcc), bx(2.5, 0.08, 1.6, 0, 1.22, 0, 0xa8aaac), cyl(0.5, 0.5, 0.06, 16, -0.6, 1.27, 0, 0x2a2b2d), cyl(0.5, 0.5, 0.06, 16, 0.6, 1.27, 0, 0x2a2b2d), cyl(0.08, 0.08, 0.1, 6, -0.6, 1.3, 0, 0x777a7d), cyl(0.08, 0.08, 0.1, 6, 0.6, 1.3, 0, 0x777a7d), bx(0.18, 0.18, 1.0, 1.3, 0.3, 0, 0x8a8d90), bx(2.2, 0.9, 0.02, 0, 0.6, 0.76, 0x8e9194)]);
    inst(unitG, vMat({ metalness: 0.5, roughness: 0.5 }), this.units, (p) => { q.setFromAxisAngle(Y, p.rot); m4.compose(v.set(p.x, p.y, p.z), q, s.setScalar(p.s)); });

    // satellite dish on a short post
    const dishBowl = new THREE.SphereGeometry(0.55, 14, 6, 0, Math.PI * 2, 0, 0.9); dishBowl.rotateX(-Math.PI / 2 - 0.5); dishBowl.translate(0, 1.0, 0.1);
    const dishG = merge([vc(dishBowl, 0xe8e8e6), bx(0.06, 1.0, 0.06, 0, 0.5, 0, 0x5a5c5e), bx(0.04, 0.04, 0.6, 0, 1.1, 0.35, 0x5a5c5e)]);
    inst(dishG, vMat({ roughness: 0.5, side: THREE.DoubleSide }), this.dishes, (p) => { q.setFromAxisAngle(Y, p.rot); m4.compose(v.set(p.x, p.y, p.z), q, s.set(1, 1, 1)); });

    // radio masts with crossbars, red lights on top at night
    const mastG = merge([cyl(0.06, 0.12, 1, 6, 0, 0.5, 0, 0xc8c9ca), bx(0.9, 0.04, 0.04, 0, 0.6, 0, 0xc8c9ca), bx(0.04, 0.04, 0.9, 0, 0.8, 0, 0xc8c9ca)]);
    inst(mastG, vMat({ metalness: 0.6 }), this.masts, (p) => { m4.compose(v.set(p.x, p.y, p.z), q.identity(), s.set(1, p.h, 1)); });
    if (this.masts.length) {
      const pos = new Float32Array(this.masts.length * 3);
      this.masts.forEach((p, i) => pos.set([p.x, p.y + p.h + 0.1, p.z], i * 3));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pm = new THREE.PointsMaterial({ map: T.glowSprite('rgba(255,40,30,1)'), size: 4, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      group.add(new THREE.Points(g, pm));
      dyn.aviation = pm;
    }
  }
}

// ---------- street clutter ----------
export function buildClutter(group, clutter, quality, groundHeight) {
  if (!clutter || !clutter.length) return;
  const lvl = { low: 0, medium: 1, high: 2, ultra: 3 }[(quality || {}).name] ?? 2;
  const by = {};
  for (const c of clutter) { if (lvl === 0 && (c.type === 'meter' || c.type === 'mailbox' || c.type === 'news')) continue; (by[c.type] = by[c.type] || []).push(c); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const vc = (g, hex) => { const cc = new THREE.Color(hex); const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([cc.r, cc.g, cc.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
  const bx = (w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return vc(g, hex); };
  const cyl = (r0, r1, h, seg, x, y, z, hex) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(x, y, z); return vc(g, hex); };
  const vMat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, ...o });
  const place = (list, geo, mat, color, shadow = true) => {
    if (!list || !list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(Y, p.rot || 0);
      m4.compose(v.set(p.x, groundHeight(p.x, p.z), p.z), q, s.setScalar(p.s || 1));
      im.setMatrixAt(i, m4);
      if (color) im.setColorAt(i, color(p));
    });
    im.castShadow = shadow; im.receiveShadow = true;
    group.add(im);
  };
  // litter bin: ribbed body, dark liner, domed lid
  const ribs = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; ribs.push(bx(0.04, 0.8, 0.04, Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3, 0xffffff)); }
  place(by.bin, mergeGeos([cyl(0.29, 0.27, 0.85, 14, 0, 0.45, 0, 0xffffff), ...ribs, cyl(0.31, 0.31, 0.08, 14, 0, 0.9, 0, 0xffffff), cyl(0.12, 0.31, 0.12, 14, 0, 1.0, 0, 0xffffff), cyl(0.26, 0.26, 0.02, 12, 0, 0.94, 0, 0x111111)]), vMat({ roughness: 0.5, metalness: 0.4 }), (p) => col.setHex(p.v < 0.5 ? 0x2f4a3a : p.v < 0.8 ? 0x2b2d30 : 0x3a4a68));
  // fire hydrant: body, bonnet, two side caps, pumper nozzle
  place(by.hydrant, mergeGeos([cyl(0.16, 0.18, 0.1, 10, 0, 0.05, 0, 0xffffff), cyl(0.12, 0.13, 0.55, 10, 0, 0.35, 0, 0xffffff), cyl(0.15, 0.15, 0.06, 10, 0, 0.62, 0, 0xffffff), cyl(0.04, 0.13, 0.12, 10, 0, 0.71, 0, 0xffffff), cyl(0.03, 0.03, 0.05, 6, 0, 0.79, 0, 0xffffff), bx(0.34, 0.09, 0.09, 0, 0.45, 0, 0xd8d8d8), bx(0.11, 0.11, 0.12, 0, 0.42, 0.13, 0xd8d8d8)]), vMat({ roughness: 0.45, metalness: 0.3 }), (p) => col.setHex(p.v < 0.7 ? 0xc8261e : 0xe0b81f));
  // a pair of newspaper boxes in different colours
  const news = (o, hex) => [bx(0.42, 0.62, 0.38, o, 0.68, 0, hex), bx(0.36, 0.26, 0.02, o, 0.82, 0.2, 0x9fb7c4), bx(0.42, 0.04, 0.4, o, 1.0, 0, 0x333333), bx(0.04, 0.38, 0.04, o - 0.17, 0.19, -0.15, 0x333333), bx(0.04, 0.38, 0.04, o + 0.17, 0.19, 0.15, 0x333333), bx(0.04, 0.38, 0.04, o - 0.17, 0.19, 0.15, 0x333333), bx(0.04, 0.38, 0.04, o + 0.17, 0.19, -0.15, 0x333333)];
  place(by.news, mergeGeos([...news(-0.24, 0x1d4f9a), ...news(0.24, 0xc23a2b)]), vMat({ roughness: 0.4 }), null);
  // parking meter: post and twin head
  place(by.meter, mergeGeos([cyl(0.04, 0.05, 1.15, 8, 0, 0.58, 0, 0x4a4d50), bx(0.28, 0.32, 0.16, 0, 1.3, 0, 0x6a6e72), bx(0.2, 0.12, 0.02, 0, 1.36, 0.09, 0xb9d0d8), cyl(0.16, 0.16, 0.06, 10, 0, 1.48, 0, 0x55585b)]), vMat({ metalness: 0.6, roughness: 0.4 }), null);
  // mailbox: blue box with rounded top on four legs
  const mbTop = new THREE.CylinderGeometry(0.26, 0.26, 0.5, 12, 1, false, 0, Math.PI); mbTop.rotateZ(Math.PI / 2); mbTop.rotateY(Math.PI / 2); mbTop.translate(0, 1.0, 0);
  place(by.mailbox, mergeGeos([bx(0.52, 0.6, 0.5, 0, 0.7, 0, 0x1f3e86), vc(mbTop, 0x1f3e86), bx(0.3, 0.05, 0.02, 0, 0.88, 0.26, 0x9aa3b0), ...[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].map(([x, z]) => bx(0.05, 0.42, 0.05, x, 0.21, z, 0x1b1c1e))]), vMat({ roughness: 0.45, metalness: 0.3 }), null);
  // street tree: grate, trunk, a few leafy clumps
  if (by.tree) {
    const grate = bx(1.3, 0.03, 1.3, 0, 0.01, 0, 0x2b2c2e);
    const trunk = cyl(0.08, 0.13, 2.6, 7, 0, 1.3, 0, 0x5c4a3a);
    const clumps = [];
    const rr = mulberry32(31);
    for (let k = 0; k < 6; k++) {
      const g = new THREE.IcosahedronGeometry(0.9 + rr() * 0.5, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const n = 0.85 + rr() * 0.3; p.setXYZ(i, p.getX(i) * n, p.getY(i) * n * 0.85, p.getZ(i) * n); }
      g.computeVertexNormals();
      const a = (k / 6) * Math.PI * 2;
      g.translate(Math.cos(a) * 0.8, 3.2 + rr() * 0.9, Math.sin(a) * 0.8);
      clumps.push(vc(g, k % 2 ? 0x4f7a34 : 0x5f8a3e));
    }
    clumps.push(vc(new THREE.IcosahedronGeometry(1.1, lvl >= 2 ? 1 : 0).translate(0, 4.2, 0), 0x557f38));
    place(by.tree, mergeGeos([grate, trunk]), vMat({ roughness: 0.9, metalness: 0 }), null);
    place(by.tree, mergeGeos(clumps), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: lvl < 2 }), (p) => col.setRGB(0.85 + p.v * 0.3, 0.9 + p.v * 0.15, 0.8 + p.v * 0.2));
  }
  // concrete planter with a shrub
  if (by.planter) {
    const shrub = new THREE.IcosahedronGeometry(0.62, 1); const sp = shrub.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setY(i, sp.getY(i) * 0.7);
    shrub.translate(0, 0.95, 0); shrub.computeVertexNormals();
    place(by.planter, mergeGeos([bx(1.2, 0.6, 1.2, 0, 0.3, 0, 0xc9c3b8), bx(1.0, 0.02, 1.0, 0, 0.6, 0, 0x4a3a2c), vc(shrub, 0x4b7a3a)]), vMat({ roughness: 0.9, metalness: 0 }), null);
  }
  // bench with slats and cast iron ends
  if (by.bench) {
    const parts = [];
    for (let k = 0; k < 4; k++) parts.push(bx(1.8, 0.04, 0.1, 0, 0.45, -0.2 + k * 0.13, 0x8a6a48));
    for (let k = 0; k < 3; k++) parts.push(bx(1.8, 0.09, 0.03, 0, 0.6 + k * 0.13, -0.28, 0x8a6a48));
    for (const x of [-0.8, 0.8]) { parts.push(bx(0.06, 0.45, 0.5, x, 0.22, -0.02, 0x2a2b2d)); parts.push(bx(0.06, 0.45, 0.06, x, 0.68, -0.28, 0x2a2b2d)); }
    place(by.bench, mergeGeos(parts), vMat({ roughness: 0.75, metalness: 0.1 }), null);
  }
}

// ---------- road wear ----------
export function buildRoadWear(group, quality) {
  const lvl = { low: 0, medium: 1, high: 2, ultra: 3 }[(quality || {}).name] ?? 2;
  const rng = mulberry32(4711);
  const atlas = wearAtlas();
  const b = new GeoBuilder();
  const white = [1, 1, 1];
  // cell: 0 crack, 1 oil, 2 patch, 3 tyre marks, 4 manhole, 5 drain, 6 tar seam, 7 grime
  const decal = (x, z, w, d, rot, cell, y = 0.03) => {
    const cu = (cell % 4) / 4, cv = 1 - (Math.floor(cell / 4) + 1) / 2;
    const c = Math.cos(rot), s = Math.sin(rot);
    const P = (lx, lz) => [x + lx * c + lz * s, y, z - lx * s + lz * c];
    const hw = w / 2, hd = d / 2;
    b.quad(P(-hw, hd), P(hw, hd), P(hw, -hd), P(-hw, -hd), [cu, cv], [cu + 0.25, cv], [cu + 0.25, cv + 0.5], [cu, cv + 0.5], white);
  };
  const density = [0.35, 0.6, 1, 1.25][lvl];
  // along streets (x direction) and avenues (z direction)
  const runs = [];
  for (const z of ZS) for (let i = 0; i < XS.length - 1; i++) runs.push({ axis: 'x', c: z, a: XS[i] + ROAD_HW + 9, b: XS[i + 1] - ROAD_HW - 9 });
  for (const x of XS) for (let j = 0; j < ZS.length - 1; j++) runs.push({ axis: 'z', c: x, a: ZS[j] + ROAD_HW + 9, b: ZS[j + 1] - ROAD_HW - 9 });
  for (const r of runs) {
    const at = (t, o) => (r.axis === 'x' ? [t, r.c + o] : [r.c + o, t]);
    const along = r.axis === 'x' ? Math.PI / 2 : 0;
    // oil stains collect in the lanes just before each stop line
    for (const [t, dir] of [[r.a + 2, -1], [r.b - 2, 1]]) for (const o of [-3.5, 3.5]) {
      if ((o > 0) !== (dir > 0) && r.axis === 'x') continue;
      if ((o < 0) !== (dir > 0) && r.axis === 'z') continue;
      for (let k = 0; k < 2; k++) { const [x, z] = at(t - dir * (k * 5 + rng() * 3), o + range(rng, -0.5, 0.5)); decal(x, z, range(rng, 1.4, 2.4), range(rng, 1.8, 3.2), rng() * 6.28, 1); }
    }
    const len = r.b - r.a;
    const n = Math.floor((len / 14) * density);
    for (let k = 0; k < n; k++) {
      const t = range(rng, r.a, r.b), o = range(rng, -ROAD_HW + 0.8, ROAD_HW - 0.8);
      const [x, z] = at(t, o);
      const cell = pick(rng, [0, 0, 0, 2, 2, 3, 7, 7, 1]);
      const w = cell === 2 ? range(rng, 1.5, 3.5) : cell === 0 ? range(rng, 2, 4) : range(rng, 1.5, 3);
      decal(x, z, w, w * range(rng, 0.7, 1.4), cell === 3 ? along + range(rng, -0.25, 0.25) : rng() * 6.28, cell);
    }
    // long tar seams sealing old cracks
    if (lvl >= 1) for (let k = 0; k < Math.floor(len / 60); k++) { const [x, z] = at(range(rng, r.a, r.b), range(rng, -5, 5)); decal(x, z, 0.5, range(rng, 4, 9), along + range(rng, -0.6, 0.6), 6); }
    // manholes in the lanes and storm drains at the curbs
    for (let t = r.a + 18 + rng() * 10; t < r.b - 6; t += 42 + rng() * 20) { const [x, z] = at(t, pick(rng, [-3.4, 3.4, 0.8])); decal(x, z, 0.9, 0.9, rng() * 6.28, 4, 0.032); }
    for (let t = r.a + 6; t < r.b; t += 36) for (const o of [-ROAD_HW + 0.35, ROAD_HW - 0.35]) { const [x, z] = at(t, o); decal(x, z, 0.5, 0.95, along + Math.PI / 2, 5, 0.032); }
  }
  const mat = new THREE.MeshStandardMaterial({ map: atlas, transparent: true, depthWrite: false, roughness: 0.75, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const m = new THREE.Mesh(b.build(), mat);
  m.receiveShadow = true;
  m.renderOrder = 1;
  group.add(m);
  return m;
}

function wearAtlas() {
  const W = 1024, H = 512, C = 256;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const rng = mulberry32(99);
  const cell = (i, fn) => { x.save(); x.translate((i % 4) * C, Math.floor(i / 4) * C); x.beginPath(); x.rect(0, 0, C, C); x.clip(); fn(); x.restore(); };
  // 0 crack network
  cell(0, () => {
    x.strokeStyle = 'rgba(15,15,15,0.85)'; x.lineCap = 'round';
    const branch = (px, py, a, len, w) => {
      if (len < 8 || w < 0.4) return;
      x.lineWidth = w; x.beginPath(); x.moveTo(px, py);
      let cx = px, cy = py;
      for (let s = 0; s < 5; s++) { a += (rng() - 0.5) * 0.9; cx += Math.cos(a) * len / 5; cy += Math.sin(a) * len / 5; x.lineTo(cx, cy); }
      x.stroke();
      if (rng() < 0.8) branch(cx, cy, a + (rng() - 0.5) * 1.6, len * 0.7, w * 0.7);
      if (rng() < 0.5) branch(cx, cy, a - (rng() - 0.5) * 1.6, len * 0.6, w * 0.6);
    };
    for (let k = 0; k < 3; k++) branch(128 + (rng() - 0.5) * 60, 128 + (rng() - 0.5) * 60, rng() * 6.28, 70, 3);
  });
  // 1 oil stain
  cell(1, () => {
    for (let k = 0; k < 9; k++) {
      const px = 128 + (rng() - 0.5) * 70, py = 128 + (rng() - 0.5) * 90, r = 30 + rng() * 50;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(10,10,12,0.45)'); g.addColorStop(0.6, 'rgba(20,20,24,0.25)'); g.addColorStop(1, 'rgba(20,20,24,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 6.28); x.fill();
    }
  });
  // 2 asphalt patch: darker, smoother rectangle with a sealed edge
  cell(2, () => {
    x.fillStyle = 'rgba(28,28,30,0.55)'; x.fillRect(30, 40, 196, 176);
    for (let k = 0; k < 600; k++) { x.fillStyle = `rgba(${rng() < 0.5 ? 0 : 90},${rng() < 0.5 ? 0 : 90},${rng() < 0.5 ? 0 : 90},0.12)`; x.fillRect(30 + rng() * 196, 40 + rng() * 176, 2, 2); }
    x.strokeStyle = 'rgba(8,8,8,0.8)'; x.lineWidth = 5; x.strokeRect(30, 40, 196, 176);
  });
  // 3 tyre marks: two long dark streaks
  cell(3, () => {
    for (const ox of [88, 168]) {
      const g = x.createLinearGradient(0, 0, 0, C); g.addColorStop(0, 'rgba(10,10,10,0)'); g.addColorStop(0.3, 'rgba(10,10,10,0.5)'); g.addColorStop(1, 'rgba(10,10,10,0.15)');
      x.fillStyle = g; x.beginPath(); x.moveTo(ox - 9, 0); x.quadraticCurveTo(ox + 14, 128, ox - 4, C); x.lineTo(ox + 12, C); x.quadraticCurveTo(ox + 30, 128, ox + 9, 0); x.fill();
    }
  });
  // 4 manhole cover
  cell(4, () => {
    x.fillStyle = 'rgba(40,40,42,1)'; x.beginPath(); x.arc(128, 128, 120, 0, 6.28); x.fill();
    x.strokeStyle = 'rgba(95,95,98,1)'; x.lineWidth = 8; x.beginPath(); x.arc(128, 128, 112, 0, 6.28); x.stroke();
    x.strokeStyle = 'rgba(70,70,72,1)'; x.lineWidth = 5;
    for (let k = -90; k <= 90; k += 22) { x.beginPath(); x.moveTo(128 + k, 128 - Math.sqrt(100 * 100 - k * k)); x.lineTo(128 + k, 128 + Math.sqrt(100 * 100 - k * k)); x.stroke(); }
    x.fillStyle = 'rgba(30,30,30,1)'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('SEWER', 128, 136);
  });
  // 5 storm drain grate
  cell(5, () => {
    x.fillStyle = 'rgba(30,30,32,1)'; x.fillRect(48, 8, 160, 240);
    x.fillStyle = 'rgba(5,5,5,1)'; for (let k = 20; k < 240; k += 22) x.fillRect(60, k, 136, 12);
    x.strokeStyle = 'rgba(90,90,92,1)'; x.lineWidth = 6; x.strokeRect(48, 8, 160, 240);
  });
  // 6 tar seam: thin wavy black line
  cell(6, () => {
    x.strokeStyle = 'rgba(8,8,8,0.8)'; x.lineWidth = 10; x.lineCap = 'round'; x.beginPath(); x.moveTo(128, 6);
    for (let y = 6; y < 250; y += 20) x.lineTo(128 + (rng() - 0.5) * 40, y);
    x.stroke();
  });
  // 7 general grime blotch
  cell(7, () => {
    for (let k = 0; k < 40; k++) { const px = 40 + rng() * 176, py = 40 + rng() * 176, r = 10 + rng() * 40; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(25,22,18,0.16)'); g.addColorStop(1, 'rgba(25,22,18,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** merge non-indexed geometries that share position/normal/uv/color */
export function mergeGeos(list) {
  let n = 0;
  const geos = list.map((g) => {
    let gg = g.index ? g.toNonIndexed() : g;
    if (!gg.attributes.color) { const a = new Float32Array(gg.attributes.position.count * 3).fill(1); gg.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2));
    n += gg.attributes.position.count;
    return gg;
  });
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const a = new Float32Array(n * size);
    let o = 0;
    for (const g of geos) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  out.computeBoundingSphere();
  return out;
}
