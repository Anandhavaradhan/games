// Sky, sun, moon, stars, fog, image-based lighting and the day-night cycle.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Lensflare, LensflareElement } from 'three/examples/jsm/objects/Lensflare.js';
import { clamp, lerp, smooth } from '../util.js';
import { Clouds } from './clouds.js';

export class Environment {
  constructor(renderer, scene, quality) {
    this.renderer = renderer;
    this.scene = scene;
    this.quality = quality;
    this.hours = 17.2; // start in the late afternoon
    this.timeScale = 1 / 120; // game hours per real second (24h = 48 min)
    this.sky = new Sky();
    this.sky.scale.setScalar(9000);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 4.5; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
    scene.add(this.sky);
    // separate scene to bake the environment map from
    this.envScene = new THREE.Scene();
    this.envSky = new Sky();
    this.envSky.scale.setScalar(900);
    this.envSky.material.uniforms = THREE.UniformsUtils.clone(this.sky.material.uniforms);
    this.envScene.add(this.envSky);
    // a ground disc so reflections are not all sky
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(800, 16), new THREE.MeshBasicMaterial({ color: 0x5a5a55 }));
    gnd.rotation.x = -Math.PI / 2; gnd.position.y = -5;
    this.envGround = gnd;
    this.envScene.add(gnd);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null;
    this.lastEnvSun = new THREE.Vector3(9, 9, 9);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = quality.shadows > 0;
    if (quality.shadows) {
      this.sun.shadow.mapSize.set(quality.shadows, quality.shadows);
      const S = quality.shadowRange;
      Object.assign(this.sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 900 });
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.6;
      this.sun.shadow.radius = 3;
    }
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6b5a45, 0.6);
    scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x8aa6ff, 0);
    scene.add(this.moon, this.moon.target);

    // stars
    const N = 2500, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.95);
      pos.set([Math.sin(ph) * Math.cos(th) * 4000, Math.cos(ph) * 4000, Math.sin(ph) * Math.sin(th) * 4000], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    scene.add(this.stars);
    // moon disc
    const mc = document.createElement('canvas'); mc.width = mc.height = 128;
    const mx = mc.getContext('2d');
    const g = mx.createRadialGradient(64, 64, 20, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(0.42, 'rgba(240,236,220,1)'); g.addColorStop(0.5, 'rgba(200,210,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    mx.fillStyle = g; mx.fillRect(0, 0, 128, 128);
    this.moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(mc), transparent: true, depthWrite: false, fog: false }));
    this.moonSprite.scale.setScalar(260);
    scene.add(this.moonSprite);

    // low sun glare: a lens flare on a far light that follows the sun
    this.flareLight = new THREE.PointLight(0xffe8c0, 0, 0, 0);
    if (quality.flare !== false) {
      const glow = (inner, outer, size) => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); const gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); gr.addColorStop(0, inner); gr.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.35)')); gr.addColorStop(1, outer); x.fillStyle = gr; x.fillRect(0, 0, size, size); return new THREE.CanvasTexture(c); };
      const ring = (size) => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); const gr = x.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size / 2); gr.addColorStop(0, 'rgba(255,200,140,0)'); gr.addColorStop(0.8, 'rgba(255,210,150,0.22)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); x.fillStyle = gr; x.fillRect(0, 0, size, size); return new THREE.CanvasTexture(c); };
      const lf = new Lensflare();
      lf.addElement(new LensflareElement(glow('rgba(255,244,220,1)', 'rgba(255,190,110,0)', 256), 520, 0, new THREE.Color(0xffffff)));
      lf.addElement(new LensflareElement(ring(128), 160, 0.35));
      lf.addElement(new LensflareElement(glow('rgba(255,210,160,0.5)', 'rgba(255,160,90,0)', 64), 60, 0.6));
      lf.addElement(new LensflareElement(ring(128), 110, 0.8));
      lf.addElement(new LensflareElement(glow('rgba(190,220,255,0.4)', 'rgba(120,160,255,0)', 64), 90, 1.0));
      this.flareLight.add(lf);
      this.flare = lf;
    }
    scene.add(this.flareLight);

    scene.fog = new THREE.FogExp2(0xd8d4c8, 0.0011);
    this.clouds = quality.clouds ? new Clouds(scene) : null;
    // live reflections: a small cube capture of the real street around the player, a face per frame
    this.capture = null;
    if (quality.envCube) {
      const rt = new THREE.WebGLCubeRenderTarget(quality.envCube, { type: THREE.HalfFloatType, generateMipmaps: false });
      const cam = new THREE.CubeCamera(1, 1400, rt);
      cam.coordinateSystem = renderer.coordinateSystem ?? THREE.WebGLCoordinateSystem;
      cam.updateCoordinateSystem();
      this.capture = { rt, cam, face: -1, t: 0, pos: new THREE.Vector3(1e9, 0, 0), ready: false, pmremRT: null };
    }
    this.night = 0;
    this.sunDir = new THREE.Vector3();
    this.update(0, new THREE.Vector3(), true);
  }

  get clock() { return this.hours; }

  update(dt, focus, force = false) {
    this.hours = (this.hours + dt * this.timeScale) % 24;
    const h = this.hours;
    // sun path: rises ~6:15, sets ~18:45, max elevation ~72 degrees, coming from the sea (east)
    const dayT = (h - 6.25) / 12.5; // 0 at sunrise, 1 at sunset
    const elev = Math.sin(dayT * Math.PI) * 72 * Math.PI / 180 - (dayT < 0 || dayT > 1 ? 0.25 : 0);
    const az = Math.PI * 0.5 - dayT * Math.PI; // east -> south -> west
    const ce = Math.cos(elev);
    this.sunDir.set(Math.sin(az) * ce, Math.sin(elev), Math.cos(az) * ce * 0.6 + 0.25).normalize();
    // keep sun on the south side a little (northern hemisphere feel)
    const elevDeg = Math.asin(this.sunDir.y) * 180 / Math.PI;
    this.night = clamp((2 - elevDeg) / 10, 0, 1);
    const dusk = clamp(1 - Math.abs(elevDeg - 3) / 14, 0, 1);
    this.dusk = dusk;
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir);
    u.rayleigh.value = lerp(1.4, 3.2, dusk);
    u.turbidity.value = lerp(4.0, 9, dusk);
    u.mieCoefficient.value = lerp(0.0035, 0.008, dusk);
    this.envSky.material.uniforms.sunPosition.value.copy(this.sunDir);
    this.envSky.material.uniforms.rayleigh.value = u.rayleigh.value;
    this.envSky.material.uniforms.turbidity.value = u.turbidity.value;
    this.envSky.material.uniforms.mieCoefficient.value = u.mieCoefficient.value;

    // sun light
    const warm = new THREE.Color().setHSL(0.08, 0.9, 0.62).lerp(new THREE.Color(0xfff4e6), clamp(elevDeg / 25, 0, 1));
    this.sun.color.copy(warm);
    this.sun.intensity = 3.4 * smooth(clamp((elevDeg + 1) / 12, 0, 1));
    this.sun.position.copy(focus).addScaledVector(this.sunDir, 400);
    this.sun.target.position.copy(focus);
    // snap the shadow camera to texels to stop shimmering
    if (this.quality.shadows) {
      const step = (this.quality.shadowRange * 2) / this.quality.shadows;
      this.sun.target.position.x = Math.round(focus.x / step) * step;
      this.sun.target.position.z = Math.round(focus.z / step) * step;
      this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 400);
    }
    this.sun.target.updateMatrixWorld();
    // moon opposite the sun
    const moonDir = this.sunDir.clone().multiplyScalar(-1); moonDir.y = Math.abs(moonDir.y) * 0.8 + 0.25; moonDir.normalize();
    this.flareLight.position.copy(focus).addScaledVector(this.sunDir, 3000);
    if (this.flare) this.flare.visible = elevDeg > -1 && this.night < 0.6;
    this.moon.intensity = 0.32 * this.night;
    this.moon.position.copy(focus).addScaledVector(moonDir, 300);
    this.moon.target.position.copy(focus);
    this.moon.target.updateMatrixWorld();
    this.moonSprite.position.copy(focus).addScaledVector(moonDir, 3500);
    this.moonSprite.material.opacity = this.night;
    this.stars.material.opacity = this.night * 0.9;
    this.stars.position.copy(focus);

    this.hemi.intensity = lerp(0.75, 0.12, this.night);
    this.hemi.color.setHSL(lerp(0.58, 0.63, this.night), 0.5, lerp(0.75, 0.35, this.night));
    this.hemi.groundColor.setHex(this.night > 0.5 ? 0x1c1a20 : 0x6b5a45);
    // fog colour follows the horizon
    const day = new THREE.Color(0xd8d4c8), duskC = new THREE.Color(0xe9b08c), nightC = new THREE.Color(0x0d1322);
    const fc = day.clone().lerp(duskC, dusk * 0.8).lerp(nightC, this.night);
    this.scene.fog.color.copy(fc);
    this.scene.fog.density = lerp(0.00095, 0.0014, this.night) * this.quality.fogMul;
    this.renderer.toneMappingExposure = lerp(0.62, 1.15, this.night);
    this.envGround.material.color.setHex(this.night > 0.5 ? 0x15151a : 0x6a6660);

    if (this.clouds) this.clouds.update(dt, focus, this);
    if ((force || this.sunDir.distanceTo(this.lastEnvSun) > 0.02) && !(this.capture && this.capture.ready)) {
      this.lastEnvSun.copy(this.sunDir);
      const rt = this.pmrem.fromScene(this.envScene, 0, 1, 1000);
      if (this.envRT) this.envRT.dispose();
      this.envRT = rt;
      this.scene.environment = rt.texture;
      this.scene.environmentIntensity = lerp(1, 0.25, this.night);
    }
  }

  /**
   * Step the live reflection capture: renders one cube face per call around the focus point
   * (hiding the things listed by `exclude`), and once all six are done turns them into the
   * scene's reflection and ambient-light map. Starts a new capture after moving ~18 m or every 2.5 s.
   */
  captureStep(dt, focus, exclude) {
    const c = this.capture;
    if (!c) return;
    c.t += dt;
    const r = this.renderer;
    if (c.face < 0) {
      if (c.ready && c.t < 2.5 && c.pos.distanceToSquared(focus) < 18 * 18) return;
      c.pos.copy(focus);
      c.cam.position.set(focus.x, focus.y + 3.2, focus.z);
      c.cam.updateMatrixWorld(true);
      c.face = 0; c.t = 0;
    }
    const hidden = exclude ? exclude() : [];
    const was = hidden.map((o) => o.visible);
    hidden.forEach((o) => { o.visible = false; });
    const prevRT = r.getRenderTarget(), prevAuto = r.shadowMap.autoUpdate, prevXr = r.xr.enabled;
    r.shadowMap.autoUpdate = false; r.xr.enabled = false;
    r.setRenderTarget(c.rt, c.face);
    r.clear();
    r.render(this.scene, c.cam.children[c.face]);
    r.setRenderTarget(prevRT);
    r.shadowMap.autoUpdate = prevAuto; r.xr.enabled = prevXr;
    hidden.forEach((o, i) => { o.visible = was[i]; });
    c.face++;
    if (c.face >= 6) {
      c.face = -1;
      const out = this.pmrem.fromCubemap(c.rt.texture, c.pmremRT || undefined);
      c.pmremRT = out;
      this.scene.environment = out.texture;
      this.scene.environmentIntensity = lerp(1.05, 0.7, this.night);
      if (!c.ready && this.envRT) { this.envRT.dispose(); this.envRT = null; }
      c.ready = true;
    }
  }
}
