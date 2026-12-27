// A layer of drifting cumulus high over the city: procedural noise, lit from the sun side,
// fading into the haze at the horizon. One draw call, no textures.
import * as THREE from 'three';

const vert = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const frag = /* glsl */`
uniform float time;
uniform float cover;
uniform vec3 sunDir;
uniform vec3 litCol;
uniform vec3 shadeCol;
uniform vec3 hazeCol;
uniform vec3 camPos;
varying vec3 vWorld;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 r = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p; a *= 0.5; }
  return v;
}

void main() {
  vec2 p = vWorld.xz / 2400.0 + vec2(time * 0.0040, time * 0.0017);
  float base = fbm(p);
  float d = smoothstep(cover, cover + 0.24, base);
  float dist = length(vWorld.xz - camPos.xz);
  float fade = 1.0 - smoothstep(4500.0, 8600.0, dist);
  if (d * fade < 0.01) discard;
  // a cheap self-shadow: cloud that is thicker on the side away from the sun is darker
  float toward = fbm(p + normalize(sunDir.xz + 1e-4) * 0.05);
  float lightK = clamp(0.62 + (base - toward) * 3.2, 0.0, 1.0);
  // thin edges let more light through (silver lining)
  lightK = mix(lightK, 1.0, (1.0 - d) * 0.5);
  vec3 col = mix(shadeCol, litCol, lightK);
  col = mix(col, hazeCol, smoothstep(2500.0, 8000.0, dist) * 0.75);
  gl_FragColor = vec4(col, d * 0.9 * fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Clouds {
  constructor(scene) {
    this.uniforms = {
      time: { value: Math.random() * 1000 },
      cover: { value: 0.56 },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      litCol: { value: new THREE.Color(1, 1, 1) },
      shadeCol: { value: new THREE.Color(0.5, 0.55, 0.62) },
      hazeCol: { value: new THREE.Color(0.8, 0.8, 0.8) },
      camPos: { value: new THREE.Vector3() },
    };
    const geo = new THREE.PlaneGeometry(18000, 18000, 1, 1);
    geo.rotateX(Math.PI / 2); // face down, toward the city
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      name: 'CloudShader', uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag,
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    this.mesh.position.y = 1500;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    scene.add(this.mesh);
  }

  update(dt, camPos, env) {
    const u = this.uniforms;
    u.time.value += dt;
    u.camPos.value.copy(camPos);
    this.mesh.position.x = camPos.x;
    this.mesh.position.z = camPos.z;
    u.sunDir.value.copy(env.sunDir);
    // light the clouds with the same sun and sky as the city; warm and darker at dusk, faint grey under the moon
    const sunK = env.sun.intensity / 3.4;
    u.litCol.value.copy(env.sun.color).multiplyScalar(0.25 + sunK * 1.55).add(_c.copy(env.hemi.color).multiplyScalar(env.hemi.intensity * 0.55));
    u.shadeCol.value.copy(env.hemi.color).multiplyScalar(env.hemi.intensity * 0.85).add(_c.copy(env.sun.color).multiplyScalar(sunK * 0.3));
    if (env.night > 0.4) {
      const m = env.night;
      u.litCol.value.lerp(_c.setRGB(0.09, 0.1, 0.13), m);
      u.shadeCol.value.lerp(_c.setRGB(0.035, 0.04, 0.055), m);
    }
    u.hazeCol.value.copy(env.scene.fog.color);
  }
}
const _c = new THREE.Color();
