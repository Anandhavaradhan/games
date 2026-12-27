// Camera finishing: a gentle natural colour grade (in linear light, before tone mapping),
// then lens vignette, slight edge colour fringing and fine film grain (after tone mapping).
import * as THREE from 'three';

export const GradeShader = {
  name: 'GradeShader',
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 1.06 },
    contrast: { value: 1.05 },
    warmth: { value: 0.0 },
    night: { value: 0.0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float saturation, contrast, warmth, night;
    varying vec2 vUv;
    void main() {
      vec4 t = texture2D(tDiffuse, vUv);
      vec3 c = max(t.rgb, 0.0);
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // contrast around middle grey, done on luminance so colours keep their hue
      float lc = 0.18 * pow(max(lum, 1e-5) / 0.18, contrast);
      c *= lc / max(lum, 1e-5);
      lum = lc;
      c = mix(vec3(lum), c, saturation);
      // cool shadows, warm highlights, a touch warmer still at golden hour
      float hk = smoothstep(0.04, 1.2, lum);
      vec3 shadowTint = mix(vec3(0.975, 0.995, 1.035), vec3(0.94, 0.98, 1.08), night);
      vec3 hiTint = vec3(1.0 + 0.025 + warmth * 0.05, 1.0 + warmth * 0.01, 1.0 - 0.03 - warmth * 0.06);
      c *= mix(shadowTint, hiTint, hk);
      gl_FragColor = vec4(c, t.a);
    }`,
};

export const LensShader = {
  name: 'LensShader',
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    vignette: { value: 0.22 },
    grain: { value: 0.022 },
    fringe: { value: 0.0012 },
    aspect: { value: 1.6 },
  },
  vertexShader: GradeShader.vertexShader,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float time, vignette, grain, fringe, aspect;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d * vec2(aspect, 1.0), d * vec2(aspect, 1.0));
      // a little colour fringing toward the corners, like a real lens
      vec2 off = d * fringe * r2 * 4.0;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.g = texture2D(tDiffuse, vUv).g;
      c.b = texture2D(tDiffuse, vUv - off).b;
      // natural lens fall-off
      c *= 1.0 - vignette * smoothstep(0.15, 1.05, r2);
      // fine grain, stronger in the shadows
      float n = rand(vUv * vec2(1931.0, 1213.0) + fract(time) * 17.0) - 0.5;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c += n * grain * (1.15 - l);
      gl_FragColor = vec4(c, 1.0);
    }`,
};
