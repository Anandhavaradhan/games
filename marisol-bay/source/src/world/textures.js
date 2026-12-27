// Texture factory: photo textures (CC0, Poly Haven, shipped in /textures) and
// canvas-painted facades, shopfronts, sand, water normals, palm fronds and signs.
import * as THREE from 'three';
import { mulberry32 } from '../util.js';

const loader = new THREE.TextureLoader();
let maxAniso = 8;
export function setAnisotropy(n) { maxAniso = n; }

const base = (() => {
  try { return new URL('./textures/', document.baseURI).href; } catch { return './textures/'; }
})();

export function photo(name, srgb = false, repeat = 1) {
  const t = loader.load(base + name);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function noiseFill(ctx, w, h, rng, alpha, size = 1, dark = true) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * alpha;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function grime(ctx, w, h, rng, n = 40) {
  // vertical rain streaks and soft dirt patches for weathered walls
  for (let i = 0; i < n; i++) {
    const x = rng() * w, y = rng() * h * 0.6, len = 40 + rng() * h * 0.4;
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, 'rgba(40,35,30,0)');
    g.addColorStop(0.3, `rgba(40,35,30,${0.05 + rng() * 0.08})`);
    g.addColorStop(1, 'rgba(40,35,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + rng() * 8, len);
  }
}

/** facade atlas: 8 bays x 8 floors. Returns {map, emissive, rough} */
export function facade(style, seed = 1) {
  const rng = mulberry32(seed * 7919 + style.length * 131);
  const S = 1024, bay = S / 8, fl = S / 8;
  const [c, x] = canvas(S, S);
  const [ec, ex] = canvas(S, S);
  const [rc, rx] = canvas(S, S);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, S, S);
  const litColors = ['#ffd9a0', '#ffe8c2', '#fff4e0', '#cfe3ff', '#ffcf8a', '#e8f0ff'];
  const lit = (wx, wy, ww, wh, p = 0.38) => {
    if (rng() < p) {
      const col = litColors[Math.floor(rng() * litColors.length)];
      const g = ex.createLinearGradient(wx, wy, wx, wy + wh);
      g.addColorStop(0, col); g.addColorStop(1, shade(col, 0.55));
      ex.fillStyle = g; ex.globalAlpha = 0.55 + rng() * 0.45;
      ex.fillRect(wx, wy, ww, wh);
      // curtains / blinds
      if (rng() < 0.4) { ex.fillStyle = 'rgba(0,0,0,0.5)'; ex.fillRect(wx, wy, ww * (0.2 + rng() * 0.5), wh); }
      ex.globalAlpha = 1;
    }
  };
  rx.fillStyle = '#c8c8c8'; rx.fillRect(0, 0, S, S);
  if (style === 'glass') {
    x.fillStyle = '#e8eef2'; x.fillRect(0, 0, S, S);
    for (let f = 0; f < 8; f++) for (let b = 0; b < 8; b++) {
      for (let p = 0; p < 2; p++) {
        const px = b * bay + p * bay / 2 + 3, py = f * fl + 10, pw = bay / 2 - 6, ph = fl - 16;
        const v = 150 + rng() * 40;
        const g = x.createLinearGradient(px, py, px + pw, py + ph);
        g.addColorStop(0, `rgb(${v * 0.7},${v * 0.85},${v})`);
        g.addColorStop(1, `rgb(${v * 0.55},${v * 0.7},${v * 0.85})`);
        x.fillStyle = g; x.fillRect(px, py, pw, ph);
        rx.fillStyle = '#101010'; rx.fillRect(px, py, pw, ph);
        lit(px, py, pw, ph, 0.3);
      }
      x.fillStyle = '#5d666d'; x.fillRect(0, f * fl + fl - 6, S, 12);
    }
  } else if (style === 'office' || style === 'brick') {
    if (style === 'brick') {
      x.fillStyle = '#e0d6cc'; x.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 8) for (let xx = (y / 8) % 2 ? -10 : 0; xx < S; xx += 22) {
        const v = 200 + rng() * 50;
        x.fillStyle = `rgb(${v},${v * 0.93},${v * 0.88})`;
        x.fillRect(xx + 1, y + 1, 20, 6);
      }
    } else {
      x.fillStyle = '#ece8e1'; x.fillRect(0, 0, S, S);
      noiseFill(x, S, S, rng, 14);
    }
    for (let f = 0; f < 8; f++) for (let b = 0; b < 8; b++) {
      const px = b * bay + bay * 0.2, py = f * fl + fl * 0.22, pw = bay * 0.6, ph = fl * 0.58;
      x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(px - 4, py - 4, pw + 8, ph + 10);
      const v = 60 + rng() * 40;
      const g = x.createLinearGradient(px, py, px, py + ph);
      g.addColorStop(0, `rgb(${v + 50},${v + 65},${v + 80})`); g.addColorStop(1, `rgb(${v},${v + 10},${v + 22})`);
      x.fillStyle = g; x.fillRect(px, py, pw, ph);
      x.fillStyle = 'rgba(255,255,255,0.75)'; x.fillRect(px - 5, py + ph, pw + 10, 6); // sill
      x.fillStyle = '#3a3d40'; x.fillRect(px + pw / 2 - 2, py, 4, ph);
      rx.fillStyle = '#181818'; rx.fillRect(px, py, pw, ph);
      lit(px, py, pw, ph);
    }
    grime(x, S, S, rng, 50);
  } else if (style === 'stucco' || style === 'hotel') {
    x.fillStyle = '#f4f0ea'; x.fillRect(0, 0, S, S);
    noiseFill(x, S, S, rng, 10);
    for (let f = 0; f < 8; f++) for (let b = 0; b < 8; b++) {
      const hotel = style === 'hotel';
      const px = b * bay + bay * (hotel ? 0.1 : 0.26), py = f * fl + fl * (hotel ? 0.12 : 0.2), pw = bay * (hotel ? 0.8 : 0.48), ph = fl * (hotel ? 0.72 : 0.6);
      x.fillStyle = '#d9d2c6'; x.fillRect(px - 7, py - 7, pw + 14, ph + 12);
      const v = 50 + rng() * 40;
      x.fillStyle = `rgb(${v + 30},${v + 48},${v + 58})`; x.fillRect(px, py, pw, ph);
      x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(px + 3, py + 3, pw * 0.4, ph - 6);
      x.fillStyle = '#f7f4ee'; x.fillRect(px + pw / 2 - 3, py, 6, ph);
      if (hotel) {
        // balcony railing
        x.fillStyle = 'rgba(250,250,250,0.95)'; x.fillRect(b * bay, py + ph - 26, bay, 5);
        for (let k = 0; k < 10; k++) x.fillRect(b * bay + k * bay / 10, py + ph - 26, 2, 26);
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(b * bay, py + ph, bay, 8);
      } else if (rng() < 0.6) {
        // shutters
        const sc = ['#2f5d57', '#3b5a7a', '#6b4f3a', '#47603a', '#7a3b3b'][Math.floor(rng() * 5)];
        x.fillStyle = sc;
        x.fillRect(px - 20, py, 16, ph); x.fillRect(px + pw + 4, py, 16, ph);
        x.fillStyle = 'rgba(0,0,0,0.25)';
        for (let k = 0; k < ph; k += 6) { x.fillRect(px - 20, py + k, 16, 2); x.fillRect(px + pw + 4, py + k, 16, 2); }
      }
      rx.fillStyle = '#1c1c1c'; rx.fillRect(px, py, pw, ph);
      lit(px, py, pw, ph, 0.42);
    }
    grime(x, S, S, rng, 35);
  } else if (style === 'warehouse' || style === 'shed') {
    x.fillStyle = '#d4d6d6'; x.fillRect(0, 0, S, S);
    for (let xx = 0; xx < S; xx += 12) {
      const g = x.createLinearGradient(xx, 0, xx + 12, 0);
      g.addColorStop(0, '#b9bcbd'); g.addColorStop(0.5, '#eef0f0'); g.addColorStop(1, '#b0b3b4');
      x.fillStyle = g; x.fillRect(xx, 0, 12, S);
    }
    noiseFill(x, S, S, rng, 12);
    // rust and grime near the bottom
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${120 + rng() * 40},${70 + rng() * 20},40,${0.05 + rng() * 0.1})`; x.fillRect(rng() * S, S * (0.75 + rng() * 0.25), 6 + rng() * 30, 20 + rng() * 60); }
    if (style === 'warehouse') {
      // clerestory windows (v near top of the wall)
      for (let b = 0; b < 8; b++) {
        x.fillStyle = '#4a5c66'; x.fillRect(b * bay + 10, 40, bay - 20, 60);
        x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(b * bay + 14, 44, bay * 0.3, 52);
        rx.fillStyle = '#202020'; rx.fillRect(b * bay + 10, 40, bay - 20, 60);
        lit(b * bay + 10, 40, bay - 20, 60, 0.25);
      }
      // roller doors on alternate bays
      for (let b = 0; b < 8; b += 2) {
        const dx = b * bay + 20, dw = bay * 1.6 - 40, dy = S - 300, dh = 300;
        x.fillStyle = '#8c9192'; x.fillRect(dx, dy, dw, dh);
        x.fillStyle = 'rgba(0,0,0,0.25)'; for (let k = 0; k < dh; k += 10) x.fillRect(dx, dy + k, dw, 2);
        x.fillStyle = '#e5b53b'; x.fillRect(dx - 8, dy, 8, dh); x.fillRect(dx + dw, dy, 8, dh);
      }
    }
    grime(x, S, S, rng, 30);
  }
  const map = tex(c), emissive = tex(ec), rough = tex(rc, false);
  return { map, emissive, rough };
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

const SHOP_NAMES = ['MANGO & SALT', 'PIER 9 DELI', 'LUZ PHARMACY', 'SUNDRY MART', 'CAFE ALBA', 'TIDE BARBERS', 'KITE SURF CO', 'GOLDEN WOK', 'PALMA SHOES', 'BAY BOOKS', 'NOVA PHONES', 'TACO ISLA', 'SEABREEZE LAUNDRY', 'CORAL GYM', 'MOJO BURGERS', 'LUMEN OPTICS', 'BREAD & BRINE', 'VELA FLOWERS', 'ORBIT ARCADE', 'SOL TANNING'];
const AWN = ['#c0392b', '#2471a3', '#1e8449', '#d4ac0d', '#7d3c98', '#ca6f1e', '#117a65', '#34495e', '#e84393', '#16a085'];

/** Ground-floor shops: 4 storefronts across, one floor high */
export function shopfront(seed = 3) {
  const rng = mulberry32(seed);
  const W = 2048, H = 256;
  const [c, x] = canvas(W, H);
  const [ec, ex] = canvas(W, H);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, W, H);
  const sw = W / 4;
  for (let i = 0; i < 4; i++) {
    const x0 = i * sw;
    x.fillStyle = ['#e9e2d6', '#d8d2c8', '#2d2f33', '#f2efe9'][Math.floor(rng() * 4)]; x.fillRect(x0, 0, sw, H);
    // sign band
    const name = SHOP_NAMES[Math.floor(rng() * SHOP_NAMES.length)];
    const awn = AWN[Math.floor(rng() * AWN.length)];
    x.fillStyle = awn; x.fillRect(x0 + 16, 14, sw - 32, 46);
    x.fillStyle = '#fff'; x.font = 'bold 30px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(name, x0 + sw / 2, 38, sw - 60);
    ex.fillStyle = awn; ex.globalAlpha = 0.9; ex.fillRect(x0 + 16, 14, sw - 32, 46); ex.globalAlpha = 1;
    ex.fillStyle = '#fff'; ex.font = 'bold 30px Arial, sans-serif'; ex.textAlign = 'center'; ex.textBaseline = 'middle';
    ex.fillText(name, x0 + sw / 2, 38, sw - 60);
    // windows and door
    const wy = 74, wh = H - wy - 6;
    const v = 40 + rng() * 30;
    const g = x.createLinearGradient(0, wy, 0, wy + wh);
    g.addColorStop(0, `rgb(${v + 70},${v + 85},${v + 95})`); g.addColorStop(1, `rgb(${v},${v + 8},${v + 14})`);
    x.fillStyle = g; x.fillRect(x0 + 20, wy, sw - 40, wh);
    // goods silhouettes
    for (let k = 0; k < 10; k++) { x.fillStyle = `hsla(${rng() * 360},50%,${40 + rng() * 30}%,0.6)`; x.fillRect(x0 + 30 + rng() * (sw - 90), wy + wh * 0.5 + rng() * wh * 0.3, 12 + rng() * 30, 10 + rng() * 30); }
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.moveTo(x0 + 30, wy); x.lineTo(x0 + 120, wy); x.lineTo(x0 + 60, wy + wh); x.lineTo(x0 + 30, wy + wh); x.fill();
    x.fillStyle = '#2b2b2b'; x.fillRect(x0 + sw * 0.62, wy, 6, wh); x.fillRect(x0 + sw * 0.62 + 90, wy, 6, wh);
    const eg = ex.createLinearGradient(0, wy, 0, wy + wh);
    eg.addColorStop(0, '#fff2d8'); eg.addColorStop(1, '#ffcf8a');
    ex.fillStyle = eg; ex.globalAlpha = 0.85; ex.fillRect(x0 + 20, wy, sw - 40, wh); ex.globalAlpha = 1;
    x.fillStyle = '#555'; x.fillRect(x0, 0, 6, H);
  }
  return { map: tex(c), emissive: tex(ec) };
}

export function sandTextures() {
  const rng = mulberry32(99);
  const S = 512;
  const [c, x] = canvas(S, S);
  x.fillStyle = '#e3cfa6'; x.fillRect(0, 0, S, S);
  const img = x.getImageData(0, 0, S, S);
  const h = new Float32Array(S * S);
  // tileable ripples + grain
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S;
    const rip = Math.sin((u * 6 + Math.sin(v * Math.PI * 4) * 0.3) * Math.PI * 2) * 0.5 + Math.sin((u * 13 + v * 3) * Math.PI * 2) * 0.25;
    const n = rng();
    h[j * S + i] = rip * 0.6 + n * 0.4;
    const k = (j * S + i) * 4;
    const t = (rip * 10 + (n - 0.5) * 34);
    img.data[k] = 227 + t; img.data[k + 1] = 207 + t * 0.95; img.data[k + 2] = 166 + t * 0.85;
  }
  x.putImageData(img, 0, 0);
  return { map: tex(c), normal: heightToNormal(h, S, 2.2) };
}

function heightToNormal(h, S, strength) {
  const [c, x] = canvas(S, S);
  const img = x.createImageData(S, S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const l = h[j * S + ((i - 1 + S) % S)], r = h[j * S + ((i + 1) % S)];
    const u = h[((j - 1 + S) % S) * S + i], d = h[((j + 1) % S) * S + i];
    let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    const k = (j * S + i) * 4;
    img.data[k] = (nx / len * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[k + 2] = (nz / len * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return tex(c, false);
}

export function waterNormal() {
  const S = 512;
  const h = new Float32Array(S * S);
  const waves = [];
  const rng = mulberry32(7);
  for (let k = 0; k < 14; k++) waves.push({ fx: Math.round((rng() - 0.5) * 16) || 1, fy: Math.round((rng() - 0.5) * 16) || 2, a: 1 / (1 + k * 0.4), p: rng() * 6.28 });
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let s = 0;
    for (const w of waves) s += Math.sin((w.fx * i / S + w.fy * j / S) * Math.PI * 2 + w.p) * w.a;
    h[j * S + i] = s;
  }
  return heightToNormal(h, S, 0.9);
}

export function palmFrond() {
  const [c, x] = canvas(256, 512);
  x.clearRect(0, 0, 256, 512);
  // central rib
  x.strokeStyle = '#4d5c2a'; x.lineWidth = 5;
  x.beginPath(); x.moveTo(128, 512); x.quadraticCurveTo(122, 250, 128, 0); x.stroke();
  for (let i = 0; i < 46; i++) {
    const t = i / 46, y = 500 - t * 490;
    const len = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 118 + 8;
    for (const s of [-1, 1]) {
      const g = x.createLinearGradient(128, y, 128 + s * len, y - 40);
      g.addColorStop(0, '#3d6b25'); g.addColorStop(1, '#7fa64a');
      x.strokeStyle = g; x.lineWidth = 6 - t * 3;
      x.beginPath(); x.moveTo(128, y); x.quadraticCurveTo(128 + s * len * 0.5, y - 8, 128 + s * len, y - 30 - t * 20); x.stroke();
    }
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function barkTexture() {
  const rng = mulberry32(5);
  const [c, x] = canvas(128, 256);
  x.fillStyle = '#8b7a62'; x.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 10 + rng() * 6) {
    x.fillStyle = `rgba(60,48,35,${0.4 + rng() * 0.3})`; x.fillRect(0, y, 128, 3);
    x.fillStyle = `rgba(200,185,160,${0.2 + rng() * 0.2})`; x.fillRect(0, y + 3, 128, 2);
  }
  noiseFill(x, 128, 256, rng, 30);
  return tex(c);
}

/** Text sign with glow (for neon and building signs) */
export function signTexture(text, color = '#ffffff', neon = false) {
  const [c, x] = canvas(1024, 192);
  x.clearRect(0, 0, 1024, 192);
  x.font = `bold ${neon ? 104 : 96}px ${neon ? '"Brush Script MT", "Segoe Script", cursive' : 'Arial, sans-serif'}`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (neon) { x.shadowColor = color; x.shadowBlur = 26; }
  x.fillStyle = color;
  x.fillText(text, 512, 100, 980);
  if (neon) { x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.globalAlpha = 0.6; x.fillText(text, 512, 100, 980); }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function glowSprite(color = '#ffffff') {
  const [c, x] = canvas(64, 64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, color); g.addColorStop(0.25, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalAlpha = 1;
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = tex(c);
  return t;
}

export function lightPool() {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,210,150,0.9)'); g.addColorStop(0.5, 'rgba(255,190,120,0.35)'); g.addColorStop(1, 'rgba(255,170,100,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return tex(c);
}

export function markingsTexture() {
  // worn paint: white with speckled gaps, used for lane lines
  const rng = mulberry32(12);
  const [c, x] = canvas(64, 256);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${rng() * 0.5})`; x.fillRect(rng() * 64, rng() * 256, 1 + rng() * 3, 1 + rng() * 3); }
  return tex(c);
}
