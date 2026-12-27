// Procedural car models. Car faces +z; axle along x. One group per car with a body
// sub-group (pitches and rolls) and four wheel pivots.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SPECS } from './vehiclePhysics.js';

const geoCache = new Map();
const matCache = new Map();

export const PAINTS = [0xf4f4f2, 0x111316, 0x9aa1a8, 0x5c6168, 0x1d3f6e, 0x8c1c1c, 0xc7c2b6, 0x2f4f3f, 0x0e5a7a, 0xd6a531, 0x6e2a4f, 0xb8b0a2, 0xe8633a, 0x3a3f8f, 0xfafafa, 0x272a30];

export function paintMaterial(color) {
  const key = 'paint' + color;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 }));
  }
  return matCache.get(key);
}

function mat(name) {
  if (matCache.has(name)) return matCache.get(name);
  let m;
  switch (name) {
    case 'glass': m = new THREE.MeshPhysicalMaterial({ color: 0x0c1418, metalness: 0.2, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: 0.72 }); break;
    case 'trim': m = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.2 }); break;
    case 'chrome': m = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.12, metalness: 1 }); break;
    case 'wheel': m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }); break;
    case 'head': m = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, emissive: 0xfff3d6, emissiveIntensity: 0.15, roughness: 0.1, metalness: 0.3 }); break;
    case 'tail': m = new THREE.MeshStandardMaterial({ color: 0x5a0707, emissive: 0xff1a10, emissiveIntensity: 0.25, roughness: 0.2 }); break;
    case 'police': m = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3, vertexColors: true }); break;
    case 'cabsign': m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2b0, emissiveIntensity: 0.2, roughness: 0.4 }); break;
    case 'gold': m = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.25, metalness: 1 }); break;
    case 'burnt': m = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.95, metalness: 0.1 }); break;
    default: m = new THREE.MeshStandardMaterial({ color: 0xff00ff });
  }
  matCache.set(name, m);
  return m;
}

// profile tables, x as fraction of length from the rear, y in metres (scaled by height)
const PROFILES = {
  sedan: { belt: 0.66, nose: 0.56, deck: 0.68, glass: [0.14, 0.31, 0.62, 0.76], tail: 0.72 },
  coupe: { belt: 0.62, nose: 0.5, deck: 0.66, glass: [0.12, 0.36, 0.56, 0.73], tail: 0.7 },
  hatch: { belt: 0.63, nose: 0.52, deck: 0.66, glass: [0.03, 0.09, 0.6, 0.75], tail: 0.74 },
  suv: { belt: 0.6, nose: 0.6, deck: 0.62, glass: [0.03, 0.06, 0.66, 0.77], tail: 0.66 },
  pickup: { belt: 0.58, nose: 0.6, deck: 0.58, glass: [0.42, 0.45, 0.66, 0.76], tail: 0.58, bed: [0.02, 0.4] },
  convertible: { belt: 0.6, nose: 0.52, deck: 0.62, glass: [0.3, 0.36, 0.56, 0.66], tail: 0.66, open: true },
  van: { belt: 0.5, nose: 0.48, deck: 0.98, glass: [0.8, 0.8, 0.8, 0.9], tail: 0.98, van: true },
};

function bodyShape(spec, P, wheelR) {
  const L = spec.len, H = spec.hgt;
  const s = new THREE.Shape();
  const xr = (f) => f * L - L / 2;
  const y0 = 0.3;
  const axR = -L / 2 + (L - spec.wb) / 2 + (P.van ? 0.15 : 0), axF = axR + spec.wb;
  s.moveTo(xr(0), y0 + 0.06);
  s.lineTo(xr(0), H * P.tail * 0.62);
  s.quadraticCurveTo(xr(0), H * P.tail, xr(0.04), H * P.tail);
  if (P.van) {
    s.lineTo(xr(0.8), H * P.deck);
    s.quadraticCurveTo(xr(0.86), H * P.deck, xr(0.9), H * 0.66);
    s.lineTo(xr(0.97), H * P.nose);
  } else {
    s.lineTo(xr(P.glass[0]), H * P.deck);
    s.lineTo(xr(P.glass[3]), H * P.belt);
    s.quadraticCurveTo(xr(0.93), H * P.belt * 0.97, xr(0.975), H * P.nose);
  }
  s.quadraticCurveTo(xr(1), H * P.nose * 0.95, xr(1), H * P.nose * 0.7);
  s.lineTo(xr(1), y0 + 0.08);
  s.quadraticCurveTo(xr(1), y0, xr(0.97), y0);
  // front arch
  const ar = wheelR + 0.06;
  s.lineTo(axF + ar, y0);
  s.absarc(axF, y0, ar, 0, Math.PI, false);
  s.lineTo(axR + ar, y0);
  s.absarc(axR, y0, ar, 0, Math.PI, false);
  s.lineTo(xr(0.03), y0);
  s.quadraticCurveTo(xr(0), y0, xr(0), y0 + 0.06);
  return { shape: s, axR, axF };
}

function cabinShape(spec, P) {
  const L = spec.len, H = spec.hgt;
  const xr = (f) => f * L - L / 2;
  const s = new THREE.Shape();
  const g = P.glass;
  const base = P.van ? H * 0.62 : H * Math.min(P.belt, P.deck) - 0.05;
  if (P.van) {
    s.moveTo(xr(0.79), H * P.deck - 0.02);
    s.lineTo(xr(0.86), H * P.deck - 0.04);
    s.lineTo(xr(0.9), base);
    s.lineTo(xr(0.79), base);
  } else {
    s.moveTo(xr(g[0]), base);
    s.lineTo(xr(g[1]), H - 0.03);
    s.lineTo(xr(g[2]), H - 0.03);
    s.lineTo(xr(g[3]), base);
  }
  s.closePath();
  return s;
}

function windshield(spec, P) {
  const L = spec.len, H = spec.hgt, g = P.glass;
  const z0 = -L / 2 + L * g[3], y0 = H * P.belt;
  const g1 = new THREE.BoxGeometry(spec.wid * 0.84, 0.42, 0.03);
  g1.rotateX(-0.75);
  g1.translate(0, y0 + 0.16, z0 - 0.12);
  return g1;
}

function extrude(shape, width, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // shape x (length) -> world z
  g.computeVertexNormals();
  return g;
}

function boxAt(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function colorize(g, c) {
  const col = new THREE.Color(c);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function livery_chrome(spec) { return spec.livery === 'police' ? 0x1a1b1e : 0x9ea3a8; }

function wheelGeometry(r, w) {
  const parts = [];
  const tire = new THREE.CylinderGeometry(r, r, w, 22, 1);
  tire.rotateZ(Math.PI / 2);
  parts.push(colorize(tire, 0x16171a).toNonIndexed());
  const rimR = r * 0.66;
  const rim = new THREE.CylinderGeometry(rimR, rimR * 0.9, w * 1.02, 18, 1);
  rim.rotateZ(Math.PI / 2);
  parts.push(colorize(rim, 0x9ea4aa).toNonIndexed());
  for (let k = 0; k < 5; k++) {
    const sp = new THREE.BoxGeometry(w * 0.3, rimR * 1.9, rimR * 0.22);
    sp.rotateX((k / 5) * Math.PI);
    sp.translate(w * 0.38, 0, 0);
    parts.push(colorize(sp, 0xc8ccd0).toNonIndexed());
  }
  const lip = new THREE.TorusGeometry(rimR, 0.018, 5, 22); lip.rotateY(Math.PI / 2); lip.translate(w * 0.5, 0, 0);
  parts.push(colorize(lip, 0xd8dce0).toNonIndexed());
  const disc = new THREE.CylinderGeometry(rimR * 0.8, rimR * 0.8, 0.03, 16); disc.rotateZ(Math.PI / 2); disc.translate(-w * 0.05, 0, 0);
  parts.push(colorize(disc, 0x6b6e72).toNonIndexed());
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const nut = new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6); nut.rotateZ(Math.PI / 2);
    nut.translate(w * 0.56, Math.cos(a) * rimR * 0.36, Math.sin(a) * rimR * 0.36);
    parts.push(colorize(nut, 0x2c2e31).toNonIndexed());
  }
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2;
    const tr = new THREE.BoxGeometry(w * 0.9, 0.012, 0.03); tr.rotateX(a); tr.translate(0, Math.cos(a) * r, Math.sin(a) * r);
    parts.push(colorize(tr, 0x0c0c0d).toNonIndexed());
  }
  const hub = new THREE.CylinderGeometry(rimR * 0.25, rimR * 0.25, w * 1.1, 10);
  hub.rotateZ(Math.PI / 2);
  parts.push(colorize(hub, 0x55595e).toNonIndexed());
  const out = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
  return out;
}

function buildGeometry(specId) {
  if (geoCache.has(specId)) return geoCache.get(specId);
  const spec = SPECS[specId];
  const P = PROFILES[spec.kind];
  const wheelR = spec.kind === 'suv' || spec.kind === 'pickup' ? 0.4 : spec.kind === 'van' ? 0.38 : spec.kind === 'coupe' ? 0.35 : 0.33;
  const { shape, axR, axF } = bodyShape(spec, P, wheelR);
  const W = spec.wid;
  const body = extrude(shape, W, 0.09);
  const cabin = P.open ? windshield(spec, P) : extrude(cabinShape(spec, P), W * 0.86, 0.06);
  const L = spec.len, H = spec.hgt;
  const zf = L / 2, zr = -L / 2;
  // dark trim: bumpers, grille, mirrors, side skirts
  const trim = [];
  trim.push(boxAt(W * 0.96, 0.16, 0.12, 0, 0.38, zf - 0.02));
  trim.push(boxAt(W * 0.96, 0.16, 0.12, 0, 0.38, zr + 0.02));
  trim.push(boxAt(W * 0.5, H * P.nose * 0.25, 0.06, 0, H * P.nose * 0.62, zf + 0.01));
  trim.push(boxAt(W + 0.02, 0.08, spec.wb - wheelR * 2.3, 0, 0.36, (axF + axR) / 2));
  const mz = P.van ? L * 0.35 : (P.glass[3] - 0.5) * L - 0.1;
  const my = P.van ? H * 0.66 : H * P.belt + 0.08;
  trim.push(boxAt(0.18, 0.1, 0.2, W / 2 + 0.06, my, mz));
  trim.push(boxAt(0.18, 0.1, 0.2, -W / 2 - 0.06, my, mz));
  if (P.bed) trim.push(boxAt(W * 0.82, 0.12, L * (P.bed[1] - P.bed[0]) - 0.15, 0, H * P.deck + 0.02, zr + L * (P.bed[0] + P.bed[1]) / 2));
  // painted roof and pillars
  const paint = [body];
  const inner = [];
  if (P.open) {
    // open top: seats and dashboard in a tan interior
    const seatCol = 0xb9895c;
    const g = P.glass;
    const cz = zr + L * (g[0] + g[3]) / 2;
    for (const sx of [0.42, -0.42]) {
      inner.push(colorize(boxAt(0.5, 0.42, 0.5, sx, H * P.belt - 0.05, cz - 0.25), seatCol).toNonIndexed());
      inner.push(colorize(boxAt(0.48, 0.55, 0.12, sx, H * P.belt + 0.2, cz - 0.55), seatCol).toNonIndexed());
    }
    inner.push(colorize(boxAt(W * 0.84, 0.2, 0.3, 0, H * P.belt + 0.02, zr + L * g[3] - 0.25), 0x1b1c1f).toNonIndexed());
    inner.push(colorize(boxAt(W * 0.8, 0.04, L * 0.12, 0, H * P.deck + 0.01, zr + L * (g[0] - 0.02)), 0x222326).toNonIndexed()); // folded top
  }
  if (!P.van && !P.open) {
    const g = P.glass;
    paint.push(boxAt(W * 0.86 + 0.02, 0.05, L * (g[2] - g[1]) + 0.05, 0, H - 0.02, zr + L * (g[1] + g[2]) / 2));
    // B-pillars
    const bz = zr + L * (g[1] + g[2]) / 2 - (spec.seats <= 2 ? 0.2 : 0);
    paint.push(boxAt(W * 0.865, H * (1 - Math.min(P.belt, P.deck)) - 0.02, 0.09, 0, (H + H * Math.min(P.belt, P.deck)) / 2, bz));
  }
  // small parts: plates, exhaust, seams, handles, wipers, grille slats, indicators, interior
  const C = (g, c) => inner.push(colorize(g, c).toNonIndexed());
  const plateY = 0.4;
  for (const [pz, dir] of [[zf + 0.055, 1], [zr - 0.055, -1]]) {
    C(boxAt(0.54, 0.13, 0.02, 0, plateY, pz), 0xe9e6dc);
    C(boxAt(0.5, 0.025, 0.022, 0, plateY + 0.045, pz + dir * 0.002), 0x1f4b7a);
    for (let k = 0; k < 6; k++) C(boxAt(0.045, 0.055, 0.022, -0.16 + k * 0.064, plateY - 0.012, pz + dir * 0.002), 0x23252a);
  }
  // exhaust tip
  const ex = new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10, 1, true);
  ex.rotateX(Math.PI / 2); ex.translate(-W / 2 + 0.38, 0.27, zr + 0.02);
  C(ex, 0x9a9ea3);
  const exIn = new THREE.CircleGeometry(0.038, 10); exIn.rotateY(Math.PI); exIn.translate(-W / 2 + 0.38, 0.27, zr - 0.075);
  C(exIn, 0x0a0a0a);
  if (spec.power > 250e3) { const ex2 = ex.clone(); ex2.translate(W - 0.76, 0, 0); C(ex2, 0x9a9ea3); const e2 = exIn.clone(); e2.translate(W - 0.76, 0, 0); C(e2, 0x0a0a0a); }
  // grille slats
  const gw = W * 0.5, gh = H * P.nose * 0.25, gy = H * P.nose * 0.62;
  for (let k = 0; k < 4; k++) C(boxAt(gw - 0.04, 0.018, 0.02, 0, gy - gh / 2 + gh * (k + 0.5) / 4, zf + 0.045), livery_chrome(spec));
  // amber side indicators behind the front arches
  for (const sx of [1, -1]) C(boxAt(0.012, 0.04, 0.09, sx * (W / 2 + 0.004), 0.62, axF + wheelR + 0.32), 0xff8a1c);
  // fog lights
  for (const sx of [1, -1]) C(boxAt(0.14, 0.05, 0.02, sx * (W / 2 - 0.3), 0.3, zf + 0.045), 0xd9dde0);
  if (!P.van) {
    const g = P.glass;
    const beltY = H * Math.min(P.belt, P.deck);
    const frontZ = zr + L * g[3] - 0.05;
    const bz = zr + L * (g[1] + g[2]) / 2 - (spec.seats <= 2 ? 0.2 : 0);
    const seams = spec.seats <= 2 ? [frontZ, bz - 0.05] : [frontZ, bz, zr + L * g[0] + 0.12];
    for (const sx of [1, -1]) {
      for (const z of seams) C(boxAt(0.008, beltY - 0.42, 0.012, sx * (W / 2 + 0.003), 0.42 + (beltY - 0.42) / 2, z), 0x0b0c0e);
      // door handles
      C(boxAt(0.02, 0.035, 0.16, sx * (W / 2 + 0.012), beltY - 0.09, bz - 0.18), 0xb8bcc0);
      if (spec.seats > 2) C(boxAt(0.02, 0.035, 0.16, sx * (W / 2 + 0.012), beltY - 0.09, seams[2] + 0.2 > bz - 0.4 ? bz - 0.6 : seams[2] + 0.25), 0xb8bcc0);
    }
    // fuel cap
    const fc = new THREE.CircleGeometry(0.075, 12); fc.rotateY(Math.PI / 2); fc.translate(W / 2 + 0.004, beltY - 0.12, axR + 0.05);
    C(fc, 0x2a2c30);
    // wipers resting at the windscreen base
    const wy = H * P.belt + 0.02, wz = zr + L * g[3] - 0.06;
    for (const sx of [0.28, -0.22]) { const wp = boxAt(0.56, 0.02, 0.025, sx, wy, wz); C(wp, 0x0c0d0f); }
    // interior seen through the glass: dash, wheel, seats
    if (!P.open) {
      const seatCol = spec.livery === 'police' ? 0x26272a : (spec.power > 250e3 ? 0x5a1d17 : 0x2e2d2b);
      const cz = zr + L * (g[1] + g[2]) / 2;
      const seatY = beltY - 0.28;
      C(boxAt(W * 0.8, 0.16, 0.32, 0, beltY + 0.02, frontZ - 0.28), 0x141518);
      const sw = new THREE.TorusGeometry(0.17, 0.025, 6, 16); sw.rotateX(-0.35); sw.translate(0.38, beltY + 0.12, frontZ - 0.55);
      C(sw, 0x0d0d0f);
      const fz = cz + (spec.seats <= 2 ? 0.05 : 0.25);
      for (const sx of [0.38, -0.38]) {
        C(boxAt(0.48, 0.12, 0.48, sx, seatY, fz), seatCol);
        C(boxAt(0.46, 0.55, 0.12, sx, seatY + 0.3, fz - 0.28), seatCol);
        C(boxAt(0.24, 0.16, 0.1, sx, seatY + 0.66, fz - 0.29), seatCol);
      }
      if (spec.seats > 2 && spec.kind !== 'pickup') {
        C(boxAt(W * 0.76, 0.12, 0.45, 0, seatY, fz - 0.95), seatCol);
        C(boxAt(W * 0.76, 0.5, 0.12, 0, seatY + 0.28, fz - 1.18), seatCol);
      }
    }
  } else {
    const wy = H * 0.62 + 0.02, wz = zr + L * 0.9 - 0.04;
    for (const sx of [0.32, -0.26]) C(boxAt(0.62, 0.02, 0.025, sx, wy, wz), 0x0c0d0f);
    for (const sx of [1, -1]) { C(boxAt(0.008, H * 0.5, 0.012, sx * (W / 2 + 0.003), H * 0.45, zr + L * 0.72), 0x0b0c0e); C(boxAt(0.02, 0.035, 0.16, sx * (W / 2 + 0.012), H * 0.52, zr + L * 0.66), 0xb8bcc0); }
    C(boxAt(0.012, 0.9, 0.01, 0, H * 0.5, zr - 0.005), 0x0b0c0e);
  }
  // lights
  const head = [boxAt(0.42, 0.12, 0.06, W / 2 - 0.32, H * P.nose * 0.88, zf - 0.03), boxAt(0.42, 0.12, 0.06, -W / 2 + 0.32, H * P.nose * 0.88, zf - 0.03)];
  const ty = P.van ? H * 0.5 : H * P.tail * 0.86;
  const tail = [boxAt(0.36, 0.11, 0.06, W / 2 - 0.26, ty, zr + 0.01), boxAt(0.36, 0.11, 0.06, -W / 2 + 0.26, ty, zr + 0.01)];
  const geo = {
    body: mergeGeometries(paint.map((g) => g.index ? g.toNonIndexed() : g).map((g) => { g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1'); return g; })),
    cabin,
    trim: mergeGeometries(trim),
    inner: inner.length ? mergeGeometries(inner.map((g) => { g.deleteAttribute('uv'); return g; })) : null,
    head: mergeGeometries(head),
    tail: mergeGeometries(tail),
    wheel: wheelGeometry(wheelR, 0.25),
    wheelR, axF, axR,
    track: W / 2 - 0.16,
  };
  geo.body.computeVertexNormals();
  geoCache.set(specId, geo);
  return geo;
}

function buildBikeModel(spec, color) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mk = (g, m, shadow = true) => { const me = new THREE.Mesh(g, m); me.castShadow = shadow; body.add(me); return me; };
  const L = spec.len, wr = 0.32;
  const axR = -L / 2 + 0.36, axF = axR + spec.wb;
  // fairing and tank (painted), extruded side profile
  const sh = new THREE.Shape();
  sh.moveTo(axR + 0.1, 0.62);
  sh.lineTo(axR + 0.05, 0.86);
  sh.lineTo(axR + 0.55, 0.9);
  sh.quadraticCurveTo(axR + 0.85, 1.08, axF - 0.25, 1.02);
  sh.lineTo(axF - 0.02, 1.12);
  sh.lineTo(axF + 0.12, 0.8);
  sh.lineTo(axF - 0.15, 0.52);
  sh.lineTo(axR + 0.5, 0.42);
  sh.closePath();
  const fair = extrude(sh, 0.42, 0.06);
  const bodyMesh = mk(fair, paintMaterial(color));
  const parts = [];
  parts.push(colorize(boxAt(0.3, 0.1, 0.62, 0, 0.92, axR + 0.42), 0x1a1a1c).toNonIndexed()); // seat
  parts.push(colorize(boxAt(0.12, 0.12, 0.9, 0, 0.42, (axR + axF) / 2 - 0.1), 0x2a2b2e).toNonIndexed()); // frame
  parts.push(colorize(boxAt(0.3, 0.26, 0.42, 0, 0.45, (axR + axF) / 2 + 0.05), 0x3a3c40).toNonIndexed()); // engine
  parts.push(colorize(boxAt(0.08, 0.08, 0.6, 0.17, 0.4, axR + 0.25), 0xb9bdc2).toNonIndexed()); // exhaust
  const fork = boxAt(0.05, 0.7, 0.05, 0, 0.0, 0);
  const forkGeo = mergeGeometries([colorize(fork.clone().translate(0.1, 0, 0), 0xb9bdc2).toNonIndexed(), colorize(fork.translate(-0.1, 0, 0), 0xb9bdc2).toNonIndexed()].map((g) => { g.deleteAttribute('uv'); return g; }));
  mk(mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; })), mat('wheel'));
  mk(windshieldBike(axF), mat('glass'), false);
  const head = mk(boxAt(0.2, 0.12, 0.06, 0, 0.95, axF + 0.08), mat('head').clone(), false);
  const tail = mk(boxAt(0.16, 0.06, 0.04, 0, 0.9, axR - 0.02), mat('tail').clone(), false);
  const wg = wheelGeometry(wr, 0.14);
  const wheels = [];
  for (const [z, front] of [[axF, true], [axR, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, wr, z);
    const spin = new THREE.Group();
    const w = new THREE.Mesh(wg, mat('wheel'));
    w.castShadow = true;
    spin.add(w);
    pivot.add(spin);
    if (front) { const f = new THREE.Mesh(forkGeo, mat('wheel')); f.position.set(0, 0.3, -0.08); f.rotation.x = -0.35; pivot.add(f); }
    body.add(pivot);
    wheels.push({ pivot, spin, front });
  }
  const ao = new THREE.Mesh(aoGeometry(), aoMaterial());
  ao.scale.set(0.9, 1, L * 1.1);
  ao.position.y = 0.03;
  root.add(ao);
  return { root, body, bodyMesh, wheels, head, tail, lightbar: null, cabSign: null, paintCol: color, wheelR: wr, spec, bike: true };
}

function windshieldBike(axF) {
  const g = new THREE.BoxGeometry(0.34, 0.25, 0.02);
  g.rotateX(-0.6);
  g.translate(0, 1.18, axF - 0.08);
  return g;
}

function buildWaterModel(spec, color) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const L = spec.len, W = spec.wid;
  const sh = new THREE.Shape();
  sh.moveTo(-W / 2, -L / 2);
  sh.lineTo(W / 2, -L / 2);
  sh.lineTo(W / 2, L * 0.2);
  sh.quadraticCurveTo(W * 0.4, L * 0.45, 0, L / 2);
  sh.quadraticCurveTo(-W * 0.4, L * 0.45, -W / 2, L * 0.2);
  sh.closePath();
  const depth = spec.kind === 'jetski' ? 0.45 : 0.9;
  const hull = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 });
  hull.rotateX(Math.PI / 2); // shape y (bow) -> +z, extrusion goes downward
  hull.translate(0, depth, 0);
  hull.computeVertexNormals();
  const hm = new THREE.Mesh(hull, paintMaterial(color));
  hm.castShadow = true;
  body.add(hm);
  const parts = [];
  if (spec.kind === 'jetski') {
    parts.push(colorize(boxAt(0.42, 0.22, 1.1, 0, depth + 0.16, -0.45), 0x16171a).toNonIndexed()); // seat
    parts.push(colorize(boxAt(0.7, 0.3, 0.7, 0, depth + 0.12, 0.6), 0xf2f2f0).toNonIndexed()); // nose cowl
    parts.push(colorize(boxAt(0.7, 0.05, 0.05, 0, depth + 0.55, 0.38), 0x2a2b2e).toNonIndexed()); // bars
    parts.push(colorize(boxAt(0.06, 0.3, 0.06, 0, depth + 0.4, 0.42), 0x2a2b2e).toNonIndexed());
  } else {
    parts.push(colorize(boxAt(W * 0.86, 0.12, L * 0.8, 0, depth + 0.02, -0.2), 0xf1efe8).toNonIndexed()); // deck
    parts.push(colorize(boxAt(W * 0.5, 0.9, 0.7, 0, depth + 0.5, 0.3), 0xf6f6f4).toNonIndexed()); // console
    parts.push(colorize(boxAt(W * 0.8, 0.45, 0.6, 0, depth + 0.3, -L * 0.36), 0x2f3a44).toNonIndexed()); // bench
    parts.push(colorize(boxAt(0.5, 0.7, 0.5, 0, depth + 0.1, -L / 2 - 0.1), 0x1c1d20).toNonIndexed()); // outboard
    for (const sx of [1, -1]) parts.push(colorize(boxAt(0.04, 0.4, L * 0.5, sx * W * 0.44, depth + 0.35, 0.2), 0xc8ccd0).toNonIndexed()); // rails
  }
  body.add(new THREE.Mesh(mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; })), mat('wheel')));
  if (spec.kind !== 'jetski') {
    const ws = new THREE.Mesh(new THREE.BoxGeometry(W * 0.55, 0.4, 0.03), mat('glass'));
    ws.position.set(0, depth + 1.1, 0.55); ws.rotation.x = -0.5;
    body.add(ws);
  }
  const head = new THREE.Mesh(boxAt(0.15, 0.08, 0.05, 0, depth + 0.5, L * 0.3), mat('head').clone());
  const tail = new THREE.Mesh(boxAt(0.12, 0.08, 0.05, 0, depth + 0.4, -L / 2), mat('tail').clone());
  body.add(head, tail);
  return { root, body, bodyMesh: hm, wheels: [], head, tail, lightbar: null, cabSign: null, paintCol: color, wheelR: 0, spec, water: true, deckY: depth };
}

export function buildCarModel(specId, color) {
  const spec = SPECS[specId];
  if (spec.kind === 'bike') return buildBikeModel(spec, color);
  if (spec.water) return buildWaterModel(spec, color);
  const geo = buildGeometry(specId);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const livery = spec.livery;
  const paintCol = livery === 'police' ? 0x16181c : livery === 'cab' ? 0x1fa39a : livery === 'gilt' ? 0x0d0d0f : color;
  const mk = (g, m, shadow = true) => { const me = new THREE.Mesh(g, m); me.castShadow = shadow; me.receiveShadow = false; body.add(me); return me; };
  const bodyMesh = mk(geo.body, paintMaterial(paintCol));
  mk(geo.cabin, mat('glass'));
  mk(geo.trim, mat('trim'), false);
  if (geo.inner) mk(geo.inner, mat('wheel'), false);
  const head = mk(geo.head, mat('head').clone(), false);
  const tail = mk(geo.tail, mat('tail').clone(), false);
  let lightbar = null, cabSign = null;
  if (livery === 'police') {
    // white doors band and a light bar
    const band = new THREE.Mesh(new THREE.BoxGeometry(spec.wid + 0.03, spec.hgt * 0.22, spec.wb * 0.75), paintMaterial(0xf2f2f0));
    band.position.set(0, spec.hgt * 0.5, 0.15);
    body.add(band);
    const lb = new THREE.BoxGeometry(1.1, 0.1, 0.24);
    const half = lb.attributes.position.count;
    const cols = [];
    for (let i = 0; i < half; i++) { const x = lb.attributes.position.getX(i); const c = x < 0 ? [1, 0.08, 0.08] : [0.1, 0.25, 1]; cols.push(...c); }
    lb.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    lightbar = new THREE.Mesh(lb, mat('police').clone());
    lightbar.position.set(0, spec.hgt + 0.06, -0.1);
    body.add(lightbar);
  }
  if (livery === 'cab') {
    cabSign = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.3), mat('cabsign').clone());
    cabSign.position.set(0, spec.hgt + 0.12, -0.2);
    body.add(cabSign);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.wid + 0.03, 0.12, spec.len * 0.8), paintMaterial(0xf5f1e6));
    stripe.position.set(0, spec.hgt * 0.47, 0);
    body.add(stripe);
  }
  if (livery === 'gilt') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.wid + 0.03, 0.08, spec.len * 0.86), mat('gold'));
    stripe.position.set(0, spec.hgt * 0.5, 0);
    body.add(stripe);
  }
  const wheels = [];
  for (const [z, front] of [[geo.axF, true], [geo.axR, false]])
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * geo.track, geo.wheelR, z);
      const w = new THREE.Mesh(geo.wheel, mat('wheel'));
      w.castShadow = true;
      if (side < 0) w.rotation.y = Math.PI;
      const spin = new THREE.Group();
      spin.add(w);
      pivot.add(spin);
      root.add(pivot);
      wheels.push({ pivot, spin, front });
    }
  // soft contact shadow under the car (cheap ambient occlusion)
  const ao = new THREE.Mesh(aoGeometry(), aoMaterial());
  ao.scale.set(spec.wid * 1.25, 1, spec.len * 1.15);
  ao.position.y = 0.03;
  ao.renderOrder = 1;
  root.add(ao);
  return { root, body, bodyMesh, wheels, head, tail, lightbar, cabSign, paintCol, wheelR: geo.wheelR, spec };
}

let _aoG = null, _aoM = null;
function aoGeometry() {
  if (!_aoG) { _aoG = new THREE.PlaneGeometry(1, 1); _aoG.rotateX(-Math.PI / 2); }
  return _aoG;
}
function aoMaterial() {
  if (_aoM) return _aoM;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.6, 'rgba(0,0,0,0.45)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  _aoM = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return _aoM;
}

export function burnCar(model) {
  model.bodyMesh.material = mat('burnt');
  model.head.material.emissiveIntensity = 0;
  model.tail.material.emissiveIntensity = 0;
}
