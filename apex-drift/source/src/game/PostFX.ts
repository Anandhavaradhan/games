import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';

// Runs after tone mapping, in display colours, like the sensor and lens of a
// real camera: a touch of colour fringing towards the corners and fine,
// moving film grain that is strongest in the shadows.
const LensShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uGrain: { value: 0.035 },
    uFringe: { value: 0.0016 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uFringe;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(443.897, 441.423));
      p += dot(p, p.yx + 19.19);
      return fract((p.x + p.y) * p.x);
    }

    void main() {
      vec2 dir = vUv - 0.5;
      float d2 = dot(dir, dir);
      vec2 off = dir * d2 * uFringe * 12.0;
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = base.g;
      col.b = texture2D(tDiffuse, vUv - off).b;

      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      float n = hash(gl_FragCoord.xy + fract(uTime * 7.31) * 517.0) - 0.5;
      col += n * uGrain * mix(1.0, 0.35, luma);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), base.a);
    }
  `,
};

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uSpeed: { value: 0 },
    uFade: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uFade;
    varying vec2 vUv;

    void main() {
      vec2 dir = vUv - 0.5;
      float d = length(dir);
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // gentle radial motion blur towards the screen edges at high speed
      float blurAmt = smoothstep(0.45, 1.0, uSpeed);
      if (blurAmt > 0.001) {
        vec3 blur = vec3(0.0);
        for (int i = 1; i <= 4; i++) {
          vec2 off = dir * (float(i) / 4.0) * 0.012 * blurAmt;
          blur += texture2D(tDiffuse, vUv - off).rgb;
        }
        col = mix(col, blur * 0.25, smoothstep(0.15, 0.6, d) * blurAmt * 0.6);
      }

      // lens vignette, as a camera would have
      float vig = smoothstep(0.95, 0.35, d);
      col *= mix(0.78, 1.0, vig);
      col *= (1.0 - uFade);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class PostFX {
  readonly composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private vignette: ShaderPass;
  private smaa?: SMAAPass;
  private gtao: GTAOPass;
  private dof: BokehPass;
  private lens: ShaderPass;
  private quality: 'low' | 'medium' | 'high' = 'high';
  private renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    // Ambient occlusion: the soft contact shadow under the car, in the wheel
    // arches and where barriers meet the ground. High quality only.
    this.gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
    this.gtao.updateGtaoMaterial({
      radius: 0.9,
      distanceExponent: 1.4,
      thickness: 1.2,
      scale: 1.0,
      samples: 12,
    });
    this.gtao.blendIntensity = 0.85;
    this.composer.addPass(this.gtao);
    // Shallow depth of field, used for the showroom close-ups only.
    this.dof = new BokehPass(scene, camera, { focus: 9, aperture: 0.0006, maxblur: 0.0055 });
    this.dof.enabled = false;
    this.composer.addPass(this.dof);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.45, 2.6);
    this.composer.addPass(this.bloom);
    this.smaa = new SMAAPass();
    this.composer.addPass(this.smaa);
    this.vignette = new ShaderPass(VignetteShader);
    this.composer.addPass(this.vignette);
    this.composer.addPass(new OutputPass());
    this.lens = new ShaderPass(LensShader);
    this.composer.addPass(this.lens);
  }

  /** Turn the showroom depth of field on or off, focused at `focus` metres. */
  setDof(on: boolean, focus = 9) {
    this.dof.enabled = on && this.quality !== 'low';
    (this.dof.uniforms as Record<string, THREE.IUniform>).focus.value = focus;
  }

  setSize(w: number, h: number) {
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloom.setSize(w, h);
  }

  setQuality(q: 'low' | 'medium' | 'high') {
    this.quality = q;
    this.bloom.enabled = q !== 'low';
    if (this.smaa) this.smaa.enabled = q !== 'low';
    this.gtao.enabled = q === 'high';
    if (q === 'low') this.dof.enabled = false;
    this.lens.uniforms.uGrain.value = q === 'low' ? 0 : 0.035;
    this.lens.uniforms.uFringe.value = q === 'low' ? 0 : 0.0016;
  }

  update(dt: number, elapsed: number, speedRatio: number, fade: number) {
    this.vignette.uniforms.uTime.value = elapsed;
    this.vignette.uniforms.uSpeed.value = speedRatio;
    this.vignette.uniforms.uFade.value = fade;
    this.lens.uniforms.uTime.value = elapsed;
  }

  render(dt: number) {
    this.composer.render(dt);
  }

  dispose() {
    this.composer.dispose();
  }
}
