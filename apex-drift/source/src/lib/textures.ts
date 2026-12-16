import * as THREE from 'three';
import { mulberry32, tileFbm } from './noise';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d')! };
}

function finish(c: HTMLCanvasElement, repeat = true, srgb = true) {
  const tex = new THREE.CanvasTexture(c);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function asphaltTexture() {
  const { c, ctx } = canvas(512, 512);
  ctx.fillStyle = '#22242e';
  ctx.fillRect(0, 0, 512, 512);
  const img = ctx.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    d[i] = Math.max(0, d[i] + n);
    d[i + 1] = Math.max(0, d[i + 1] + n);
    d[i + 2] = Math.max(0, d[i + 2] + n * 1.15);
  }
  ctx.putImageData(img, 0, 0);
  // faint aggregate flecks
  for (let i = 0; i < 2600; i++) {
    const a = Math.random() * 0.09;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(190,200,230,${a})` : `rgba(0,0,0,${a * 2})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, Math.random() * 2 + 1, Math.random() * 2 + 1);
  }
  // subtle tyre wear bands
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.28, 'rgba(0,0,0,0.22)');
  grad.addColorStop(0.5, 'rgba(120,140,190,0.05)');
  grad.addColorStop(0.72, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  return finish(c);
}

export function curbTexture() {
  const { c, ctx } = canvas(64, 256);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c9d2e0' : '#d81b4f';
    ctx.fillRect(0, (i * 256) / 8, 64, 256 / 8);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 0, 64, 6);
  return finish(c);
}

export function windowTexture(seed = 1) {
  const { c, ctx } = canvas(128, 256);
  ctx.fillStyle = '#070810';
  ctx.fillRect(0, 0, 128, 256);
  const cols = 8;
  const rows = 22;
  const cw = 128 / cols;
  const ch = 256 / rows;
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const r = rnd();
      if (r > 0.52) {
        const warm = rnd() > 0.45;
        const alpha = 0.25 + rnd() * 0.75;
        ctx.fillStyle = warm
          ? `rgba(255,${180 + Math.floor(rnd() * 60)},${110 + Math.floor(rnd() * 40)},${alpha})`
          : `rgba(${120 + Math.floor(rnd() * 60)},${200 + Math.floor(rnd() * 40)},255,${alpha})`;
        ctx.fillRect(x * cw + 2, y * ch + 2, cw - 4, ch - 4);
      }
    }
  }
  return finish(c);
}

export function checkerTexture() {
  const { c, ctx } = canvas(256, 64);
  const n = 8;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < n; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f2f5fb' : '#0a0b10';
      ctx.fillRect((x * 256) / n, (y * 64) / 2, 256 / n, 64 / 2);
    }
  }
  return finish(c, false);
}

export function glowTexture(color = '#ffffff') {
  const { c, ctx } = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function textTexture(lines: string[], opts: { color?: string; bg?: string; width?: number; height?: number; size?: number } = {}) {
  const width = opts.width ?? 1024;
  const height = opts.height ?? 256;
  const { c, ctx } = canvas(width, height);
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${opts.size ?? 130}px system-ui, "Arial Black", sans-serif`;
  ctx.fillStyle = opts.color ?? '#e8f6ff';
  ctx.shadowColor = opts.color ?? '#e8f6ff';
  ctx.shadowBlur = 26;
  const lh = height / lines.length;
  lines.forEach((line, i) => ctx.fillText(line, width / 2, lh * (i + 0.5)));
  return finish(c, false);
}

export function concreteTexture() {
  const { c, ctx } = canvas(256, 256);
  ctx.fillStyle = '#101116';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  ctx.strokeStyle = 'rgba(90,110,160,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  return finish(c);
}

export function smokeTexture() {
  const { c, ctx } = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function flareTexture() {
  const { c, ctx } = canvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(190,240,255,0.85)');
  g.addColorStop(0.5, 'rgba(80,170,255,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Realistic surface textures (procedural, generated once at start-up)
// ---------------------------------------------------------------------------

function dataTexture(c: HTMLCanvasElement, srgb: boolean, anisotropy = 8) {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Tangent-space normal map from a tileable height field. */
export function normalFromHeight(height: Float32Array, size: number, strength: number) {
  const { c, ctx } = canvas(size, size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      d[i] = (-dx / len) * 127.5 + 127.5;
      d[i + 1] = (dy / len) * 127.5 + 127.5;
      d[i + 2] = (1 / len) * 127.5 + 127.5;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return dataTexture(c, false);
}

export interface SurfaceMaps {
  map: THREE.Texture;
  roughnessMap: THREE.Texture;
  normalMap: THREE.Texture;
}

/**
 * Race asphalt, built the way the real thing is: dark bitumen binder with a
 * dense layer of crushed stone chips (6-14 mm) pressed into it, the stone tops
 * polished smooth by tyres, fine sand in the gaps, a few hairline cracks and
 * sealed joints. One tile covers about 4 x 4 m.
 */
export function asphaltMaps(size = 1024): SurfaceMaps {
  const rnd = mulberry32(42);
  const mmPerPx = 4000 / size;
  const n = size * size;
  const albedo = new Float32Array(n * 3);
  const height = new Float32Array(n);
  const rough = new Float32Array(n);
  // binder and sand
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const stain = tileFbm((x / size) * 3, (y / size) * 3, 3, 4, 7);
      const mid = tileFbm((x / size) * 24, (y / size) * 24, 24, 3, 9);
      const sand = rnd();
      const v = 0.085 + (stain - 0.5) * 0.05 + (mid - 0.5) * 0.03 + (sand - 0.5) * 0.035;
      albedo[i * 3] = v;
      albedo[i * 3 + 1] = v;
      albedo[i * 3 + 2] = v * 1.04;
      height[i] = 0.1 + sand * 0.08 + mid * 0.05;
      rough[i] = 0.9 + (sand - 0.5) * 0.08;
    }
  }
  // stone chips on a jittered grid: each a rounded, irregular blob
  const cell = Math.max(3, Math.round(11 / mmPerPx));
  const cells = Math.ceil(size / cell);
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      if (rnd() < 0.18) continue;
      const r = (3 + rnd() * 4) / mmPerPx;
      const sx = (cx + 0.15 + rnd() * 0.7) * cell;
      const sy = (cy + 0.15 + rnd() * 0.7) * cell;
      const kind = rnd();
      // most chips are grey granite, some darker basalt, a few lighter quartz
      const base = kind < 0.6 ? 0.2 + rnd() * 0.08 : kind < 0.9 ? 0.13 + rnd() * 0.05 : 0.32 + rnd() * 0.12;
      const warm = (rnd() - 0.4) * 0.025;
      const ang = rnd() * Math.PI;
      const ecc = 0.65 + rnd() * 0.35;
      const lobes = 3 + Math.floor(rnd() * 3);
      const ph = rnd() * 6.28;
      const R = Math.ceil(r * 1.3) + 1;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let oy = -R; oy <= R; oy++) {
        for (let ox = -R; ox <= R; ox++) {
          const px = Math.round(sx + ox);
          const py = Math.round(sy + oy);
          const lx = (ox * ca + oy * sa) / ecc;
          const ly = -ox * sa + oy * ca;
          const th = Math.atan2(ly, lx);
          const rr = r * (1 + 0.16 * Math.sin(th * lobes + ph));
          const d = Math.hypot(lx, ly) / rr;
          if (d >= 1) continue;
          const i = (((py % size) + size) % size) * size + (((px % size) + size) % size);
          const dome = Math.sqrt(1 - d * d);
          // the worn, flat top of a chip is a little lighter and smoother
          const top = d < 0.55 ? 1 : 0;
          const c = base * (0.82 + dome * 0.25) + top * 0.02;
          const edge = Math.min(1, (1 - d) * 4);
          albedo[i * 3] = albedo[i * 3] * (1 - edge) + (c + warm) * edge;
          albedo[i * 3 + 1] = albedo[i * 3 + 1] * (1 - edge) + c * edge;
          albedo[i * 3 + 2] = albedo[i * 3 + 2] * (1 - edge) + (c - warm * 0.6) * edge;
          height[i] = Math.max(height[i], 0.25 + dome * 0.75);
          rough[i] = Math.min(rough[i], top ? 0.55 + rnd() * 0.1 : 0.75);
        }
      }
    }
  }
  // hairline cracks: darker, slightly sunken, glossy tar
  const seal = (pts: [number, number][], w: number, dark: number, gloss: number) => {
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1];
      const [x1, y1] = pts[k];
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let t = 0; t <= steps; t++) {
        const x = x0 + ((x1 - x0) * t) / steps;
        const y = y0 + ((y1 - y0) * t) / steps;
        for (let oy = -w; oy <= w; oy++)
          for (let ox = -w; ox <= w; ox++) {
            const f = 1 - Math.hypot(ox, oy) / (w + 0.5);
            if (f <= 0) continue;
            const i = ((((Math.round(y) + oy) % size) + size) % size) * size + ((((Math.round(x) + ox) % size) + size) % size);
            for (let c = 0; c < 3; c++) albedo[i * 3 + c] *= 1 - dark * f;
            height[i] -= 0.15 * f;
            rough[i] = Math.min(rough[i], gloss);
          }
      }
    }
  };
  for (let k = 0; k < 5; k++) {
    const pts: [number, number][] = [];
    let x = rnd() * size;
    let y = rnd() * size;
    let a = rnd() * 6.28;
    for (let j = 0; j < 14; j++) {
      pts.push([x, y]);
      a += (rnd() - 0.5) * 1.1;
      x += Math.cos(a) * 12;
      y += Math.sin(a) * 12;
    }
    seal(pts, 0, 0.55, 0.8);
  }
  // a few old oil drips
  for (let k = 0; k < 6; k++) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    const r = 6 + rnd() * 18;
    for (let oy = -r; oy <= r; oy++)
      for (let ox = -r; ox <= r; ox++) {
        const d = Math.hypot(ox, oy * 1.3) / r;
        if (d >= 1) continue;
        const f = (1 - d) * (1 - d) * 0.25;
        const i = ((((Math.round(cy + oy)) % size) + size) % size) * size + ((((Math.round(cx + ox)) % size) + size) % size);
        for (let c = 0; c < 3; c++) albedo[i * 3 + c] *= 1 - f;
        rough[i] -= f * 0.6;
      }
  }
  const a = canvas(size, size);
  const r = canvas(size, size);
  const aImg = a.ctx.createImageData(size, size);
  const rImg = r.ctx.createImageData(size, size);
  const toSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) aImg.data[i * 4 + c] = toSrgb(Math.max(0, Math.min(1, albedo[i * 3 + c])));
    aImg.data[i * 4 + 3] = 255;
    rImg.data[i * 4] = 255;
    rImg.data[i * 4 + 1] = Math.max(0.3, Math.min(1, rough[i])) * 255;
    rImg.data[i * 4 + 3] = 255;
  }
  a.ctx.putImageData(aImg, 0, 0);
  r.ctx.putImageData(rImg, 0, 0);
  return {
    map: dataTexture(a.c, true, 16),
    roughnessMap: dataTexture(r.c, false, 16),
    normalMap: normalFromHeight(height, size, 3.2),
  };
}

/**
 * Mown turf seen from above: soil and thatch underneath, then tens of
 * thousands of individual blades in several greens, some dry and yellowed,
 * with clover-like darker clumps. About 3 m per tile.
 */
export function grassMaps(size = 1024): SurfaceMaps {
  const rnd = mulberry32(7);
  const { c, ctx } = canvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const nn = tileFbm((x / size) * 5, (y / size) * 5, 5, 4, 11);
      const soil = rnd() * 0.25;
      img.data[i] = 46 + nn * 26 + soil * 30;
      img.data[i + 1] = 52 + nn * 34 + soil * 20;
      img.data[i + 2] = 24 + nn * 10;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const blades = Math.round(size * size * 0.09);
  ctx.lineCap = 'round';
  for (let k = 0; k < blades; k++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const clump = tileFbm((x / size) * 9, (y / size) * 9, 9, 3, 23);
    const len = (3 + rnd() * 7) * (size / 1024);
    const ang = rnd() * Math.PI * 2;
    const dry = rnd() < 0.04 + (1 - clump) * 0.05;
    const l = 0.55 + rnd() * 0.45;
    let r: number, g: number, b: number;
    if (dry) {
      r = 150 * l; g = 140 * l; b = 70 * l;
    } else {
      const hue = clump + (rnd() - 0.5) * 0.3;
      r = (58 + hue * 40) * l;
      g = (104 + hue * 52) * l;
      b = (30 + hue * 12) * l;
    }
    ctx.strokeStyle = `rgba(${r | 0},${g | 0},${b | 0},${0.75 + rnd() * 0.25})`;
    ctx.lineWidth = (0.8 + rnd() * 1.1) * (size / 1024);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(ang + 0.3) * len * 0.5, y + Math.sin(ang + 0.3) * len * 0.5, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  // copy the edges round so the tile wraps without a seam
  const edge = Math.ceil(12 * (size / 1024));
  ctx.drawImage(c, 0, 0, edge, size, size, 0, edge, size);
  ctx.drawImage(c, size - edge, 0, edge, size, -edge, 0, edge, size);
  ctx.drawImage(c, 0, 0, size, edge, 0, size, size, edge);
  ctx.drawImage(c, 0, size - edge, size, edge, 0, -edge, size, edge);
  // height from brightness: lit blade tops stand above the dark soil
  const px = ctx.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) height[i] = (px[i * 4 + 1] / 255) * 0.9 + (px[i * 4] / 255) * 0.1;
  const rough = canvas(4, 4);
  rough.ctx.fillStyle = 'rgb(255,236,0)';
  rough.ctx.fillRect(0, 0, 4, 4);
  return { map: dataTexture(c, true, 16), roughnessMap: dataTexture(rough.c, false), normalMap: normalFromHeight(height, size, 2.4) };
}

/** Black tyre streaks left under braking; alpha only, used on thin strips. */
export function skidTexture() {
  const rnd = mulberry32(5);
  const w = 64;
  const h = 512;
  const { c, ctx } = canvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const along = Math.min(1, y / 60) * Math.min(1, (h - y) / 140);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const across = Math.pow(Math.sin(u * Math.PI), 0.6);
      const groove = 0.75 + 0.25 * Math.sin(u * 40 + rnd() * 0.5);
      const fade = 0.55 + tileFbm(u * 2, (y / h) * 16, 16, 3, 13) * 0.6;
      const a = Math.max(0, Math.min(1, across * along * groove * fade));
      const i = (y * w + x) * 4;
      img.data[i] = 8;
      img.data[i + 1] = 8;
      img.data[i + 2] = 9;
      img.data[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Hides the repeat of a tiled ground texture: each pixel blends the tile with a
 * second, rotated and rescaled copy of itself, steered by smooth noise, and a
 * very large-scale brightness change is added on top. Applies to the colour
 * and roughness maps.
 */
export function antiTile(mat: THREE.MeshStandardMaterial, macro = 0.12) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.atMacro = { value: macro };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float atMacro;
float atHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float atNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(atHash(i), atHash(i + vec2(1.0, 0.0)), f.x), mix(atHash(i + vec2(0.0, 1.0)), atHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec2 atUv2(vec2 uv) { return mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.71 + vec2(0.37, 0.71); }
float atW(vec2 uv) { return smoothstep(0.3, 0.7, atNoise(uv * 0.42)); }
vec4 atSample(sampler2D t, vec2 uv) {
  float w = atW(uv);
  vec4 a = texture2D(t, uv);
  vec4 b = texture2D(t, atUv2(uv));
  vec4 m = mix(a, b, w);
  // restore the contrast lost where two samples are averaged
  vec4 mean = 0.5 * (texture2D(t, uv, 8.0) + texture2D(t, atUv2(uv), 8.0));
  float k = inversesqrt(w * w + (1.0 - w) * (1.0 - w));
  return mean + (m - mean) * mix(1.0, k, 0.8);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
  vec4 sampledDiffuseColor = atSample(map, vMapUv);
  sampledDiffuseColor.rgb *= 1.0 + atMacro * (atNoise(vMapUv * 0.06) + atNoise(vMapUv * 0.017 + 3.1) - 1.0);
  diffuseColor *= sampledDiffuseColor;
#endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  roughnessFactor *= atSample(roughnessMap, vRoughnessMapUv).g;
#endif`,
      );
  };
  mat.customProgramCacheKey = () => 'antiTile';
}

/** Run-off gravel trap. */
export function gravelMaps(size = 512): SurfaceMaps {
  const rnd = mulberry32(99);
  const { c, ctx } = canvas(size, size);
  ctx.fillStyle = '#8a7d68';
  ctx.fillRect(0, 0, size, size);
  const height = new Float32Array(size * size);
  for (let k = 0; k < size * size * 0.06; k++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 1 + rnd() * 2.6;
    const l = 90 + rnd() * 110;
    ctx.fillStyle = `rgb(${l + 20},${l + 8},${l - 12})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rnd() * 0.4), rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    const xi = Math.floor(x) % size;
    const yi = Math.floor(y) % size;
    height[yi * size + xi] = 1;
  }
  const blurH = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let s = 0;
      for (let oy = -2; oy <= 2; oy++)
        for (let ox = -2; ox <= 2; ox++) s += height[((y + oy + size) % size) * size + ((x + ox + size) % size)];
      blurH[y * size + x] = s / 25;
    }
  const rough = canvas(4, 4);
  rough.ctx.fillStyle = 'rgb(255,235,0)';
  rough.ctx.fillRect(0, 0, 4, 4);
  return { map: dataTexture(c, true), roughnessMap: dataTexture(rough.c, false), normalMap: normalFromHeight(blurH, size, 6) };
}

/** Painted kerb blocks (red / white) with tyre rubber and dirt. */
export function kerbTexture() {
  const rnd = mulberry32(5);
  const { c, ctx } = canvas(128, 512);
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i === 0 ? '#e9e6df' : '#b3211f';
    ctx.fillRect(0, i * 256, 128, 256);
  }
  // rubber and grime
  for (let k = 0; k < 1800; k++) {
    ctx.fillStyle = `rgba(20,18,16,${rnd() * 0.08})`;
    ctx.fillRect(rnd() * 128, rnd() * 512, 2 + rnd() * 6, 2 + rnd() * 10);
  }
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(15,15,15,0.35)');
  g.addColorStop(0.4, 'rgba(15,15,15,0.05)');
  g.addColorStop(1, 'rgba(60,50,35,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 512);
  return dataTexture(c, true);
}

/** Weathered concrete for walls and buildings. */
export function concreteMaps(size = 256): SurfaceMaps {
  const rnd = mulberry32(21);
  const { c, ctx } = canvas(size, size);
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const n = tileFbm((x / size) * 5, (y / size) * 5, 5, 4, 3);
      const v = 0.55 + (n - 0.5) * 0.18 + (rnd() - 0.5) * 0.05;
      const p = i * 4;
      img.data[p] = v * 250;
      img.data[p + 1] = v * 247;
      img.data[p + 2] = v * 240;
      img.data[p + 3] = 255;
      height[i] = n + rnd() * 0.1;
    }
  ctx.putImageData(img, 0, 0);
  const rough = canvas(4, 4);
  rough.ctx.fillStyle = 'rgb(255,225,0)';
  rough.ctx.fillRect(0, 0, 4, 4);
  return { map: dataTexture(c, true), roughnessMap: dataTexture(rough.c, false), normalMap: normalFromHeight(height, size, 1.2) };
}

/** Printed trackside advertising board (fictional brands, no glow). */
export function boardTexture(text: string, bg: string, fg: string, sub = '') {
  const { c, ctx } = canvas(1024, 192);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${sub ? 92 : 108}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText(text, 512, sub ? 80 : 98);
  if (sub) {
    ctx.font = '500 34px "Helvetica Neue", Arial, sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(sub, 512, 152);
    ctx.globalAlpha = 1;
  }
  // a little weathering
  const rnd = mulberry32(text.length * 13);
  for (let k = 0; k < 400; k++) {
    ctx.fillStyle = `rgba(0,0,0,${rnd() * 0.04})`;
    ctx.fillRect(rnd() * 1024, rnd() * 192, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Soft dark blob used as a contact shadow under cars. */
export function contactShadowTexture() {
  const { c, ctx } = canvas(128, 256);
  const g = ctx.createRadialGradient(64, 128, 10, 64, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.scale(1, 1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/**
 * Maps a material's colour and roughness textures by world position (one tile
 * per `tile` metres, projected along whichever axis the surface faces), so
 * long walls and floors get real-world-scale texture instead of one stretched
 * tile. Used for the concrete of buildings and stands.
 */
export function worldBoxMap(mat: THREE.MeshStandardMaterial, tile: number) {
  mat.normalMap = null;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.wbTile = { value: 1 / tile };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWbPos;\nvarying vec3 vWbNrm;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vWbPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWbNrm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float wbTile;
varying vec3 vWbPos;
varying vec3 vWbNrm;
vec4 wbSample(sampler2D t) {
  vec3 n = abs(normalize(vWbNrm));
  vec3 p = vWbPos * wbTile;
  vec2 uv = n.y > max(n.x, n.z) ? p.xz : (n.x > n.z ? p.zy : p.xy);
  return texture2D(t, uv);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
  vec4 sampledDiffuseColor = wbSample(map);
  diffuseColor *= sampledDiffuseColor;
#endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  roughnessFactor *= wbSample(roughnessMap).g;
#endif`,
      );
  };
  mat.customProgramCacheKey = () => 'worldBoxMap';
  mat.needsUpdate = true;
}
