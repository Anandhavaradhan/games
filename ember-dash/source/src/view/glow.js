// A light glow: one bright-pass at quarter size, two small blurs, one final mix.
// It replaces three's bloom chain, which cost about half of every frame.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const target = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

export class Glow {
  constructor(renderer) {
    this.renderer = renderer;
    this.strength = 0.8;
    this.scene = target({ depthBuffer: true, samples: 4 });
    this.a = target();
    this.b = target();
    const mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
    this.bright = mat({ tex: { value: null }, px: { value: new THREE.Vector2() } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
      vec3 pick(vec2 o) { vec3 c = min(texture2D(tex, vUv + o * px).rgb, vec3(4.0)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.95, 1.35, l); }
      void main() { gl_FragColor = vec4((pick(vec2(-1.0)) + pick(vec2(1.0, -1.0)) + pick(vec2(-1.0, 1.0)) + pick(vec2(1.0))) * 0.25, 1.0); }`);
    this.blur = mat({ tex: { value: null }, dir: { value: new THREE.Vector2() } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir;
      void main() {
        vec3 c = texture2D(tex, vUv).rgb * 0.227;
        c += (texture2D(tex, vUv + dir * 1.385).rgb + texture2D(tex, vUv - dir * 1.385).rgb) * 0.316;
        c += (texture2D(tex, vUv + dir * 3.231).rgb + texture2D(tex, vUv - dir * 3.231).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.0);
      }`);
    this.final = mat({ tex: { value: null }, glow: { value: null }, k: { value: 0.8 } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tex, glow; uniform float k;
      void main() {
        gl_FragColor = vec4(texture2D(tex, vUv).rgb + texture2D(glow, vUv).rgb * k, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.final);
    this.quad.frustumCulled = false;
    this.flat = new THREE.Scene();
    this.flat.add(this.quad);
    this.eye = new THREE.Camera();
  }
  setSize(w, h) {
    this.scene.setSize(w, h);
    const [x, y] = [Math.max(1, w >> 2), Math.max(1, h >> 2)];
    this.a.setSize(x, y);
    this.b.setSize(x, y);
    this.bright.uniforms.px.value.set(1 / w, 1 / h);
    this.px = [1 / x, 1 / y];
  }
  pass(material, to) {
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.flat, this.eye);
  }
  render(scene, camera) {
    const r = this.renderer, shadows = r.shadowMap.autoUpdate;
    r.setRenderTarget(this.scene);
    r.render(scene, camera);
    r.shadowMap.autoUpdate = false;
    this.bright.uniforms.tex.value = this.scene.texture;
    this.pass(this.bright, this.a);
    for (const wide of [1, 2.6]) {
      this.blur.uniforms.tex.value = this.a.texture;
      this.blur.uniforms.dir.value.set(this.px[0] * wide, 0);
      this.pass(this.blur, this.b);
      this.blur.uniforms.tex.value = this.b.texture;
      this.blur.uniforms.dir.value.set(0, this.px[1] * wide);
      this.pass(this.blur, this.a);
    }
    this.final.uniforms.tex.value = this.scene.texture;
    this.final.uniforms.glow.value = this.a.texture;
    this.final.uniforms.k.value = this.strength;
    this.pass(this.final, null);
    r.shadowMap.autoUpdate = shadows;
  }
}

// On the lighter settings there is no glow pass, so bright things get a soft
// round sprite instead. It looks close and costs next to nothing.
export class Halos {
  constructor(scene, size) {
    this.n = 170;
    this.p = new Float32Array(this.n * 3);
    this.c = new Float32Array(this.n * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('cs', new THREE.BufferAttribute(this.c, 4));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uScale: size.scale, uBend: size.bend },
      vertexShader: `attribute vec4 cs; varying vec3 vC; uniform float uScale; ${size.glsl}
        void main() { vec4 mv = viewMatrix * bendWorld(vec4(position, 1.0)); vC = cs.rgb * smoothstep(-95.0, -50.0, mv.z); gl_Position = projectionMatrix * mv; gl_PointSize = min(uScale * cs.a / max(1.0, -mv.z), 420.0); }`,
      fragmentShader: 'varying vec3 vC; void main() { float d = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vC * d * d, 1.0); }',
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.i = 0;
  }
  begin() { this.i = 0; }
  add(x, y, z, r, g, b, size) {
    if (this.i >= this.n) return;
    const i = this.i++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.c[i * 4] = r; this.c[i * 4 + 1] = g; this.c[i * 4 + 2] = b; this.c[i * 4 + 3] = size;
  }
  end() {
    const g = this.points.geometry;
    g.setDrawRange(0, this.i);
    g.attributes.position.needsUpdate = g.attributes.cs.needsUpdate = true;
  }
}
