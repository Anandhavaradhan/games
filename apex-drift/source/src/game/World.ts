import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, mulberry32, tileFbm } from '../lib/noise';
import { antiTile, grassMaps } from '../lib/textures';
import { applyPhotoSet, textureUrl, type PhotoSet } from './PhotoSurfaces';
import type { Track } from './Track';

export type Quality = 'low' | 'medium' | 'high';

export interface WorldRefs {
  sun: THREE.DirectionalLight;
  sunDir: THREE.Vector3;
  update: (dt: number, elapsed: number, focus?: THREE.Vector3) => void;
  setQuality: (q: Quality) => void;
  heightAt: (x: number, z: number) => number;
  applyPhotoGrass: (set: PhotoSet) => void;
}

const SUN_ELEVATION = 34; // degrees above the horizon: a clear late afternoon
const SUN_AZIMUTH = 215;
const HAZE = 0xbccbd9;

/**
 * Daytime countryside around the circuit: physical sky, sun with a shadow
 * camera that follows the action, image-based lighting from the sky, rolling
 * terrain that flattens out around the track, forests, distant mountains and
 * a slowly drifting cloud layer. Everything is generated in code.
 */
export function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer, track: Track): WorldRefs {
  const sunDir = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - SUN_ELEVATION),
    THREE.MathUtils.degToRad(SUN_AZIMUTH),
  );

  // --- sky -------------------------------------------------------------------
  const configureSky = (sky: Sky) => {
    const u = sky.material.uniforms;
    u.turbidity.value = 4.2;
    u.rayleigh.value = 1.35;
    u.mieCoefficient.value = 0.0045;
    u.mieDirectionalG.value = 0.82;
    u.sunPosition.value.copy(sunDir);
  };
  let photoSky = false;
  const sky = new Sky();
  sky.scale.setScalar(3400);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  configureSky(sky);
  scene.add(sky);

  scene.fog = new THREE.Fog(HAZE, 380, 3000);

  // --- image-based lighting from the same sky ---------------------------------
  {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const envSky = new Sky();
    envSky.scale.setScalar(100);
    configureSky(envSky);
    envScene.add(envSky);
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(80, 32),
      new THREE.MeshBasicMaterial({ color: 0x4b5a3c }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    envScene.add(ground);
    const rt = pmrem.fromScene(envScene, 0.02, 0.1, 200);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.75;
    pmrem.dispose();
    envSky.geometry.dispose();
    envSky.material.dispose();

    // Swap in the photographed clear sky (Poly Haven "Kloofendal 43d Clear Pure
    // Sky", CC0) as both the visible sky and the reflections and ambient light,
    // and move the sun light to where the sun is in the photo. The procedural
    // sky stays as the fallback until it has loaded.
    // The HDR is stored losslessly as its raw RGBE bytes in a greyscale PNG
    // (four pixels per sky pixel), which every host can serve and is a third
    // of the size of the .hdr file.
    void loadRgbeSky(textureUrl('sky_2k_rgbe.png'))
      .then((img) => {
        const { width: W, height: H, data } = img;
        // rows come top first; store them bottom first so v = 0 is straight down
        const at = (x: number, y: number) => ((H - 1 - y) * W + x) * 4;
        // find the sun: the brightest pixel
        let best = 0;
        let sx = 0;
        let sy = 0;
        for (let y = 0; y < H / 2; y++)
          for (let x = 0; x < W; x++) {
            const o = (y * W + x) * 4;
            const l = data[o] * 0.2126 + data[o + 1] * 0.7152 + data[o + 2] * 0.0722;
            if (l > best) { best = l; sx = x; sy = y; }
          }
        const elev = Math.PI / 2 - ((sy + 0.5) / H) * Math.PI;
        const phi = ((sx + 0.5) / W - 0.5) * Math.PI * 2; // three's equirect: u = atan(z, x) / 2pi + 0.5
        sunDir.set(Math.cos(elev) * Math.cos(phi), Math.sin(elev), Math.cos(elev) * Math.sin(phi)).normalize();

        const n = W * H;
        const bg = new Uint16Array(n * 4);
        const env = new Float32Array(n * 4);
        const ground = [0.16, 0.17, 0.11];
        const horizon = [0, 0, 0];
        let hn = 0;
        for (let y = 0; y < H; y++) {
          const v = 1 - (y + 0.5) / H; // 1 at the top
          const below = Math.min(1, Math.max(0, (0.5 - v) * 40)); // fade to ground just under the horizon
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            const o = at(x, y);
            for (let c = 0; c < 3; c++) {
              const val = Math.max(0, data[i + c] || 0);
              bg[o + c] = THREE.DataUtils.toHalfFloat(Math.min(val, 400));
              env[o + c] = Math.min(4, val) * (1 - below) + ground[c] * below;
            }
            bg[o + 3] = THREE.DataUtils.toHalfFloat(1);
            env[o + 3] = 1;
            if (v > 0.5 && v < 0.52) {
              for (let c = 0; c < 3; c++) horizon[c] += data[i + c];
              hn++;
            }
          }
        }
        const SKY_GAIN = 0.85;
        const bgTex = new THREE.DataTexture(bg, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
        bgTex.colorSpace = THREE.LinearSRGBColorSpace;
        bgTex.mapping = THREE.EquirectangularReflectionMapping;
        bgTex.minFilter = THREE.LinearFilter;
        bgTex.magFilter = THREE.LinearFilter;
        bgTex.generateMipmaps = false;
        bgTex.flipY = false;
        bgTex.needsUpdate = true;
        scene.background = bgTex;
        scene.backgroundIntensity = SKY_GAIN;
        sky.visible = false;
        clouds.visible = false;
        photoSky = true;
        if (scene.fog instanceof THREE.Fog) scene.fog.color.setRGB((horizon[0] / hn) * SKY_GAIN, (horizon[1] / hn) * SKY_GAIN, (horizon[2] / hn) * SKY_GAIN, THREE.LinearSRGBColorSpace);

        // reflections and ambient light: the same sky with the sun clipped (the
        // sun light gives the highlight), ground below, level matched to the scene
        let sum = 0;
        for (let i = 0; i < n; i++) sum += env[i * 4] * 0.2126 + env[i * 4 + 1] * 0.7152 + env[i * 4 + 2] * 0.0722;
        const gain = Math.min(3, Math.max(0.3, 0.42 / Math.max(1e-3, sum / n)));
        const half = new Uint16Array(n * 4);
        for (let i = 0; i < n * 4; i++) half[i] = THREE.DataUtils.toHalfFloat((i & 3) === 3 ? 1 : env[i] * gain);
        const envTex = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
        envTex.colorSpace = THREE.LinearSRGBColorSpace;
        envTex.mapping = THREE.EquirectangularReflectionMapping;
        envTex.minFilter = THREE.LinearFilter;
        envTex.magFilter = THREE.LinearFilter;
        envTex.generateMipmaps = false;
        envTex.flipY = false;
        envTex.needsUpdate = true;
        const gen = new THREE.PMREMGenerator(renderer);
        const photoEnv = gen.fromEquirectangular(envTex);
        gen.dispose();
        envTex.dispose();
        const old = scene.environment;
        scene.environment = photoEnv.texture;
        scene.environmentIntensity = 0.85;
        if (old && old !== photoEnv.texture) old.dispose();
      })
      .catch(() => { /* keep the procedural sky */ });
  }

  // --- lights ----------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x56603e, 0.45);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1dc, 3.4);
  sun.position.copy(sunDir).multiplyScalar(150);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -48;
  sc.right = 48;
  sc.top = 48;
  sc.bottom = -48;
  sc.near = 20;
  sc.far = 320;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // --- terrain -----------------------------------------------------------------
  // distance-to-track lookup on a coarse grid so terrain + scenery are cheap
  const GRID = 6;
  const HALF = 1500;
  const N = Math.ceil((HALF * 2) / GRID) + 1;
  const dist = new Float32Array(N * N);
  {
    // nearest-seed propagation (two raster passes) over the track samples
    const pts = track.samples.map((s) => s.p);
    const seed = new Int32Array(N * N).fill(-1);
    const cx = (i: number) => -HALF + (i % N) * GRID;
    const cz = (i: number) => -HALF + Math.floor(i / N) * GRID;
    const d2 = (cell: number, p: number) => {
      const dx = cx(cell) - pts[p].x;
      const dz = cz(cell) - pts[p].z;
      return dx * dx + dz * dz;
    };
    pts.forEach((p, i) => {
      const gx = Math.round((p.x + HALF) / GRID);
      const gz = Math.round((p.z + HALF) / GRID);
      if (gx < 0 || gz < 0 || gx >= N || gz >= N) return;
      const c = gz * N + gx;
      if (seed[c] < 0 || d2(c, i) < d2(c, seed[c])) seed[c] = i;
    });
    const relax = (c: number, n: number) => {
      const s = seed[n];
      if (s < 0) return;
      if (seed[c] < 0 || d2(c, s) < d2(c, seed[c])) seed[c] = s;
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let z = 0; z < N; z++)
        for (let x = 0; x < N; x++) {
          const c = z * N + x;
          if (x > 0) relax(c, c - 1);
          if (z > 0) {
            relax(c, c - N);
            if (x > 0) relax(c, c - N - 1);
            if (x < N - 1) relax(c, c - N + 1);
          }
        }
      for (let z = N - 1; z >= 0; z--)
        for (let x = N - 1; x >= 0; x--) {
          const c = z * N + x;
          if (x < N - 1) relax(c, c + 1);
          if (z < N - 1) {
            relax(c, c + N);
            if (x < N - 1) relax(c, c + N + 1);
            if (x > 0) relax(c, c + N - 1);
          }
        }
    }
    for (let c = 0; c < N * N; c++) dist[c] = seed[c] < 0 ? 9999 : Math.sqrt(d2(c, seed[c]));
  }
  const trackDist = (x: number, z: number) => {
    const fx = THREE.MathUtils.clamp((x + HALF) / GRID, 0, N - 1.001);
    const fz = THREE.MathUtils.clamp((z + HALF) / GRID, 0, N - 1.001);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const a = dist[iz * N + ix];
    const b = dist[iz * N + ix + 1];
    const c = dist[(iz + 1) * N + ix];
    const d = dist[(iz + 1) * N + ix + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  };

  const heightAt = (x: number, z: number) => {
    const d = trackDist(x, z);
    const k = THREE.MathUtils.smoothstep(d, 62, 230);
    if (k <= 0) return -0.03;
    const hills = fbm(x / 420, z / 420, 4, 11) * 46 - 14;
    const ridges = Math.pow(fbm(x / 170 + 9, z / 170 - 4, 3, 23), 2) * 22;
    const far = THREE.MathUtils.smoothstep(Math.hypot(x, z), 700, 1500) * 60;
    return -0.03 + k * Math.max(0, hills + ridges + far);
  };

  const grass = grassMaps(512);
  grass.map.repeat.set(260, 260);
  grass.normalMap.repeat.set(260, 260);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: grass.map,
    normalMap: grass.normalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.97,
    metalness: 0,
    vertexColors: true,
  });
  {
    const size = HALF * 2;
    const segs = 220;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const lush = new THREE.Color(0.92, 1.0, 0.86);
    const dry = new THREE.Color(1.12, 1.02, 0.78);
    const dark = new THREE.Color(0.7, 0.8, 0.68);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h);
      const n = fbm(x / 90, z / 90, 3, 5);
      c.copy(lush).lerp(dry, THREE.MathUtils.clamp((n - 0.45) * 2.2, 0, 1));
      c.lerp(dark, THREE.MathUtils.clamp(fbm(x / 35 + 3, z / 35, 2, 8) - 0.55, 0, 0.4));
      c.lerp(new THREE.Color(0.9, 0.92, 0.88), THREE.MathUtils.clamp((h - 45) / 40, 0, 0.5));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.receiveShadow = true;
    terrain.position.y = -0.02;
    scene.add(terrain);
  }

  // --- trees -----------------------------------------------------------------
  const conifer = (() => {
    const parts: THREE.BufferGeometry[] = [];
    const trunk = new THREE.CylinderGeometry(0.16, 0.24, 2.4, 6);
    trunk.translate(0, 1.2, 0);
    paint(trunk, 0x4a3726);
    parts.push(trunk);
    const tiers = [
      [2.5, 4.2, 3.4],
      [2.0, 3.6, 5.6],
      [1.45, 3.0, 7.6],
      [0.85, 2.4, 9.3],
    ];
    tiers.forEach(([r, h, y], i) => {
      const cone = new THREE.ConeGeometry(r, h, 8, 1);
      cone.translate(0, y, 0);
      jitter(cone, 0.18, 30 + i);
      paint(cone, i % 2 ? 0x2c4a2a : 0x284427);
      parts.push(cone);
    });
    const g = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
    g.computeVertexNormals();
    return g;
  })();

  const broadleaf = (() => {
    const parts: THREE.BufferGeometry[] = [];
    const trunk = new THREE.CylinderGeometry(0.2, 0.32, 3.4, 6);
    trunk.translate(0, 1.7, 0);
    paint(trunk, 0x55402c);
    parts.push(trunk);
    const blobs = [
      [0, 5.4, 0, 2.6],
      [1.4, 4.8, 0.6, 1.9],
      [-1.3, 5.0, -0.5, 2.0],
      [0.2, 6.5, -0.4, 1.9],
    ];
    blobs.forEach(([x, y, z, r], i) => {
      const b = new THREE.IcosahedronGeometry(r, 1);
      jitter(b, r * 0.16, 70 + i);
      b.translate(x, y, z);
      paint(b, i % 2 ? 0x4f6b2e : 0x46632a);
      parts.push(b);
    });
    const g = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
    g.computeVertexNormals();
    return g;
  })();

  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true });
  const MAX_TREES = 1800;
  const conifers = new THREE.InstancedMesh(conifer, treeMat, MAX_TREES);
  const broadleaves = new THREE.InstancedMesh(broadleaf, treeMat, MAX_TREES);
  {
    const rnd = mulberry32(4242);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let nc = 0;
    let nb = 0;
    let guard = 0;
    while ((nc < MAX_TREES || nb < MAX_TREES) && guard++ < 200000) {
      const x = (rnd() * 2 - 1) * 1150;
      const z = (rnd() * 2 - 1) * 1150;
      const d = trackDist(x, z);
      if (d < 48) continue;
      // keep the start/finish buildings clear
      const sp = track.samples[0].p;
      if (Math.hypot(x - sp.x, z - sp.z) < 140 && d < 80) continue;
      // forests grow in patches
      const density = fbm(x / 150, z / 150, 3, 91);
      if (rnd() > Math.pow(THREE.MathUtils.clamp((density - 0.36) * 2.4, 0, 1), 1.4) + (d < 90 ? -0.25 : 0)) continue;
      const y = heightAt(x, z);
      const s = 0.75 + rnd() * 0.7;
      dummy.position.set(x, y - 0.1, z);
      dummy.rotation.set((rnd() - 0.5) * 0.06, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.06);
      dummy.scale.set(s, s * (0.85 + rnd() * 0.35), s);
      dummy.updateMatrix();
      const isConifer = fbm(x / 260 + 40, z / 260, 2, 3) > 0.5 ? rnd() < 0.8 : rnd() < 0.25;
      const shade = 0.82 + rnd() * 0.3;
      col.setRGB(shade * (0.95 + rnd() * 0.1), shade, shade * (0.9 + rnd() * 0.1));
      if (isConifer && nc < MAX_TREES) {
        conifers.setMatrixAt(nc, dummy.matrix);
        conifers.setColorAt(nc++, col);
      } else if (!isConifer && nb < MAX_TREES) {
        broadleaves.setMatrixAt(nb, dummy.matrix);
        broadleaves.setColorAt(nb++, col);
      }
    }
    conifers.count = nc;
    broadleaves.count = nb;
    conifers.userData.full = nc;
    broadleaves.userData.full = nb;
    for (const m of [conifers, broadleaves]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      m.receiveShadow = true;
      scene.add(m);
    }
  }

  // --- distant mountains -------------------------------------------------------
  {
    const segs = 300;
    const rows = 14;
    const pos: number[] = [];
    const colors: number[] = [];
    const idx: number[] = [];
    const rock = new THREE.Color(0x6d7684);
    const snow = new THREE.Color(0xf2f5f8);
    const forest = new THREE.Color(0x3f4d3c);
    const c = new THREE.Color();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const peak = 160 + fbm(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10, 5, 7) * 380;
      for (let r = 0; r <= rows; r++) {
        const t = r / rows;
        const radius = 1700 + t * 900;
        const profile = Math.sin(t * Math.PI);
        const rough = fbm(Math.cos(a) * 14 + t * 4, Math.sin(a) * 14, 4, 19);
        const h = Math.max(0, profile * peak * (0.7 + rough * 0.6) - 20);
        pos.push(Math.cos(a) * radius, h, Math.sin(a) * radius);
        c.copy(forest).lerp(rock, THREE.MathUtils.clamp((h - 90) / 120, 0, 1));
        if (h > 330 + rough * 60) c.copy(snow);
        colors.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let r = 0; r < rows; r++) {
        const a = i * (rows + 1) + r;
        const b = (i + 1) * (rows + 1) + r;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mountains = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, flatShading: true }),
    );
    scene.add(mountains);
  }

  // --- clouds --------------------------------------------------------------------
  const cloudTex = (() => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = tileFbm(x / 64, y / 64, size / 64, 5, 31);
        const a = THREE.MathUtils.clamp((n - 0.52) * 3.2, 0, 1);
        const o = (y * size + x) * 4;
        const shade = 235 + n * 20;
        img.data[o] = shade;
        img.data[o + 1] = shade;
        img.data[o + 2] = Math.min(255, shade + 6);
        img.data[o + 3] = a * 235;
      }
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 5);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    depthWrite: false,
    fog: false,
    opacity: 0.85,
  });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), cloudMat);
  clouds.rotation.x = Math.PI / 2;
  clouds.position.y = 700;
  clouds.renderOrder = -1;
  scene.add(clouds);

  // --- per-frame + quality ---------------------------------------------------------
  const texel = new THREE.Vector3();
  let shadowExtent = 48;
  const update = (dt: number, _elapsed: number, focus?: THREE.Vector3) => {
    cloudTex.offset.x += dt * 0.0012;
    cloudTex.offset.y += dt * 0.0004;
    if (focus) {
      // keep the shadow camera centred on the action, snapped to its texels
      const step = (shadowExtent * 2) / sun.shadow.mapSize.x;
      texel.set(Math.round(focus.x / step) * step, 0, Math.round(focus.z / step) * step);
      sun.target.position.copy(texel);
      sun.position.copy(texel).addScaledVector(sunDir, 150);
      sun.target.updateMatrixWorld();
    }
  };

  const setQuality = (q: Quality) => {
    const map = q === 'high' ? 2048 : q === 'medium' ? 1536 : 1024;
    shadowExtent = q === 'high' ? 48 : 40;
    sc.left = sc.bottom = -shadowExtent;
    sc.right = sc.top = shadowExtent;
    sc.updateProjectionMatrix();
    if (sun.shadow.mapSize.x !== map) {
      sun.shadow.mapSize.set(map, map);
      sun.shadow.map?.dispose();
      sun.shadow.map = null as unknown as THREE.WebGLRenderTarget;
    }
    const share = q === 'high' ? 1 : q === 'medium' ? 0.6 : 0.3;
    conifers.count = Math.floor(conifers.userData.full * share);
    broadleaves.count = Math.floor(broadleaves.userData.full * share);
    clouds.visible = q !== 'low' && !photoSky;
    terrainMat.normalMap = q === 'low' ? null : grass.normalMap;
    terrainMat.needsUpdate = true;
  };

  const applyPhotoGrass = (set: PhotoSet) => {
    // about 3 m per tile across the whole landscape; the blend shader hides the repeat
    applyPhotoSet(terrainMat, set, new THREE.Vector2((HALF * 2) / 3, (HALF * 2) / 3), { normalScale: 0.7 });
    terrainMat.color.setRGB(0.95, 1.0, 0.9);
    antiTile(terrainMat, 0.3);
    grass.normalMap = terrainMat.normalMap!;
  };

  return { sun, sunDir, update, setQuality, heightAt, applyPhotoGrass };
}

function paint(geo: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
}

function jitter(geo: THREE.BufferGeometry, amount: number, seed: number) {
  const rnd = mulberry32(seed);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // move coincident vertices together so the mesh stays closed
  const moved = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let d = moved.get(key);
    if (!d) {
      d = [(rnd() - 0.5) * amount * 2, (rnd() - 0.5) * amount, (rnd() - 0.5) * amount * 2];
      moved.set(key, d);
    }
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
}

/** Turns raw Radiance RGBE bytes (rows top first) into linear RGBA floats. */
export function rgbeToFloat(bytes: ArrayLike<number>, W: number, H: number, stride = 1): Float32Array {
  const out = new Float32Array(W * H * 4);
  for (let i = 0, n = W * H; i < n; i++) {
    const b = i * 4 * stride;
    const e = bytes[b + 3 * stride];
    const f = e > 0 ? Math.pow(2, e - 128) / 255 : 0; // same scale as three.js HDRLoader
    out[i * 4] = bytes[b] * f;
    out[i * 4 + 1] = bytes[b + stride] * f;
    out[i * 4 + 2] = bytes[b + 2 * stride] * f;
    out[i * 4 + 3] = 1;
  }
  return out;
}

async function loadRgbeSky(url: string): Promise<{ width: number; height: number; data: Float32Array }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`sky ${res.status}`);
  const bmp = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  // greyscale: each canvas pixel's red channel holds one RGBE byte
  const W = canvas.width / 4;
  const H = canvas.height;
  return { width: W, height: H, data: rgbeToFloat(px, W, H, 4) };
}

