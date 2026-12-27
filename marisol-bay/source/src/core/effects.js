// Pooled visual effects: smoke, dust, sparks, fire, explosions and tyre marks.
import * as THREE from 'three';

function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    const tex = puffTexture();
    this.max = 260;
    this.parts = [];
    const mk = (additive) => {
      const geo = new THREE.PlaneGeometry(1, 1);
      const col = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4).fill(1), 4);
      col.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aCol', col);
      const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: tex } },
        vertexShader: 'attribute vec4 aCol; varying vec4 vCol; varying vec2 vUv; void main(){ vUv = uv; vCol = aCol; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec4 vCol; varying vec2 vUv; void main(){ float a = texture2D(map, vUv).a * vCol.a; if (a < 0.01) discard; gl_FragColor = vec4(vCol.rgb, a); }',
        transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const m = new THREE.InstancedMesh(geo, mat, this.max);
      m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.renderOrder = 5;
      scene.add(m);
      return m;
    };
    this.smokeMesh = mk(false);
    this.fireMesh = mk(true);
    // skid marks ring buffer
    this.skidMax = 900;
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    this.skids = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), this.skidMax);
    this.skids.count = 0; this.skidIdx = 0; this.skids.frustumCulled = false;
    scene.add(this.skids);
    this.flash = new THREE.PointLight(0xff9a40, 0, 40, 1.6);
    scene.add(this.flash);
    this.flashT = 0;
    this.light = 1; // scaled down at night so smoke is not glowing
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3();
  }
  spawn(kind, x, y, z, vx = 0, vy = 1, vz = 0, size = 1, life = 1.5, color = null) {
    if (this.parts.length > this.max * 2 - 2) this.parts.shift();
    this.parts.push({ kind, x, y, z, vx, vy, vz, size, life, age: 0, color });
  }
  smoke(x, y, z, dark = 0.5, size = 1) { this.spawn('smoke', x, y, z, (Math.random() - 0.5) * 0.6, 1.2 + Math.random(), (Math.random() - 0.5) * 0.6, size, 2.2, dark); }
  dust(x, y, z) { this.spawn('smoke', x, y, z, (Math.random() - 0.5) * 1.5, 0.4, (Math.random() - 0.5) * 1.5, 0.8, 1.2, 0.85); }
  tyreSmoke(x, y, z) { this.spawn('smoke', x, y + 0.2, z, (Math.random() - 0.5), 0.6 + Math.random() * 0.5, (Math.random() - 0.5), 1.1, 1.8, 0.9); }
  sparks(x, y, z, n = 8) { for (let i = 0; i < n; i++) this.spawn('fire', x, y, z, (Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 8, 0.18, 0.35, 0xffd27a); }
  fire(x, y, z) { this.spawn('fire', x + (Math.random() - 0.5), y, z + (Math.random() - 0.5), 0, 2 + Math.random() * 1.5, 0, 1.3, 0.7); }
  explode(x, y, z) {
    for (let i = 0; i < 40; i++) this.spawn('fire', x, y + 1, z, (Math.random() - 0.5) * 14, Math.random() * 10, (Math.random() - 0.5) * 14, 2.4, 0.9);
    for (let i = 0; i < 30; i++) this.spawn('smoke', x, y + 1, z, (Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6, 3.5, 3.5, 0.12);
    this.flash.position.set(x, y + 3, z); this.flash.intensity = 1800; this.flashT = 0.6;
  }
  skid(x, z, h, w = 0.24) {
    const i = this.skidIdx;
    this._q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h);
    this._m.compose(this._p.set(x, 0.035 + (i % 7) * 0.0004, z), this._q, this._s.set(w, 1, 0.5));
    this.skids.setMatrixAt(i, this._m);
    this.skidIdx = (i + 1) % this.skidMax;
    this.skids.count = Math.min(this.skidMax, this.skids.count + 1);
    this.skids.instanceMatrix.needsUpdate = true;
  }
  update(dt, camera) {
    let ns = 0, nf = 0;
    const cq = camera.quaternion;
    const col = new THREE.Color();
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age > p.life) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const t = p.age / p.life;
      if (p.kind === 'smoke') { p.vx *= 0.98; p.vz *= 0.98; p.vy *= 0.985; }
      else { p.vy -= (p.size < 0.3 ? 9 : -1) * dt; }
      const size = p.kind === 'smoke' ? p.size * (1 + t * 2.5) : p.size * (1 - t * 0.6);
      this._s.setScalar(size);
      this._m.compose(this._p.set(p.x, p.y, p.z), cq, this._s);
      if (p.kind === 'smoke' && ns < this.max) {
        this.smokeMesh.setMatrixAt(ns, this._m);
        const v = typeof p.color === 'number' && p.color <= 1 ? p.color : 0.5;
        const a = Math.min(1, t * 6) * (1 - t) * 0.75;
        this.smokeMesh.geometry.attributes.aCol.setXYZW(ns, v * this.light, v * this.light, v * this.light * 1.02, a);
        ns++;
      } else if (p.kind === 'fire' && nf < this.max) {
        this.fireMesh.setMatrixAt(nf, this._m);
        const c = p.color ? col.setHex(p.color) : col.setRGB(1, 0.45 + (1 - t) * 0.4, 0.1);
        this.fireMesh.geometry.attributes.aCol.setXYZW(nf, c.r, c.g, c.b, 1 - t);
        nf++;
      }
    }
    this.smokeMesh.count = ns; this.fireMesh.count = nf;
    this.smokeMesh.instanceMatrix.needsUpdate = true; this.fireMesh.instanceMatrix.needsUpdate = true;
    this.smokeMesh.geometry.attributes.aCol.needsUpdate = true; this.fireMesh.geometry.attributes.aCol.needsUpdate = true;
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity = Math.max(0, this.flashT / 0.6) * 1800; }
  }
}
