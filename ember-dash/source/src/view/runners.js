// The six runners. They share one skeleton (body, two arms, two legs, eyes) and
// each carries a light that shrinks as flames are lost.
import * as THREE from 'three';
import { bake, toy, glow, clock, G } from './gfx.js';

export const flameMaterial = (inner, outer) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uTime: clock, uPower: { value: 1 }, uBlow: { value: 0.5 }, uInner: { value: new THREE.Color(inner) }, uOuter: { value: new THREE.Color(outer) } },
  vertexShader: /* glsl */ `
    uniform float uTime, uPower, uBlow; varying float vH; varying vec3 vN, vV;
    void main() {
      vec3 p = position; float h = clamp(p.y, 0.0, 1.3); vH = h / 1.3;
      p.xz *= 0.75 + 0.25 * uPower;
      p.x += sin(uTime * 9.0 + h * 5.0) * 0.13 * h * h;
      p.z += (uBlow + sin(uTime * 12.0 + h * 6.0) * 0.12) * h * h;
      p.y *= uPower * (1.0 + 0.09 * sin(uTime * 17.0));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vN = normalMatrix * normal; vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uInner, uOuter; varying float vH; varying vec3 vN, vV;
    void main() {
      float f = abs(dot(normalize(vN), normalize(vV)));
      vec3 c = mix(uInner * 1.7, uOuter * 1.5, clamp(vH * 1.15 + (1.0 - f) * 0.55, 0.0, 1.0));
      gl_FragColor = vec4(c, (1.0 - smoothstep(0.72, 1.0, vH)) * smoothstep(0.0, 0.35, f));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const lick = new THREE.LatheGeometry([[0, -0.05], [0.27, 0], [0.33, 0.16], [0.27, 0.42], [0.16, 0.72], [0.07, 1.02], [0, 1.3]].map((p) => new THREE.Vector2(...p)), 14);

const mesh = (parts, m = toy) => { const x = new THREE.Mesh(bake(parts), m); x.castShadow = m === toy; return x; };
const hung = (at, ...kids) => { const g = new THREE.Group(); g.position.set(...at); g.add(...kids); return g; };
// a lightning bolt, standing on its point
const BOLT = (() => {
  const s = new THREE.Shape([[-0.02, 0], [0.2, 0.36], [0.05, 0.36], [0.17, 0.72], [-0.13, 0.72], [-0.2, 0.27], [-0.05, 0.27]].map((p) => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05);
})();
const both = (f) => [-1, 1].flatMap(f);

// `light` is the colour of the glow on the road: red, green, blue
const SPECS = {
  cinder: {
    light: [0.55, 0.22, 0.05], limb: ['#3b2436', '#6d3a48', '#ff7a2e'], shoe: ['#d8574f', '#ff8a68'],
    solid: [
      [G.ball, '#3b2436', { p: [0, 0.02, 0], s: [0.45, 0.5, 0.41], top: '#6d3a48' }],
      [G.ball, '#3b2436', { p: [0, 0.4, 0], s: [0.41, 0.34, 0.38], top: '#6d3a48' }],
      [G.soft, '#d9b98c', { p: [0, 0.0, 0.42], s: [0.44, 0.42, 0.24], top: '#f8e8c8' }],
      [G.soft, '#b83a3a', { p: [0, 0.13, 0.45], s: [0.47, 0.18, 0.24], top: '#f0685a' }],
      [G.ball, '#ffd45e', { p: [0, 0.05, 0.58], s: [0.035, 0.035, 0.02] }],
      [G.tube, '#5a8f86', { p: [0, 0.27, 0.42], s: [0.1, 0.46, 0.1], r: [0, 0, Math.PI / 2], top: '#9fd6c4' }],
    ],
    glow: [
      [G.ball, '#ff7a2e', { p: [0, -0.04, -0.13], s: [0.31, 0.31, 0.31], top: '#ffd27a', boost: 1.35 }],
      [G.box, '#ff7a2e', { p: [0.3, -0.1, 0.25], s: [0.05, 0.3, 0.05], r: [0, 0, 0.5], boost: 1.6 }],
      [G.box, '#ff7a2e', { p: [-0.32, -0.02, 0.22], s: [0.05, 0.26, 0.05], r: [0, 0, -0.6], boost: 1.6 }],
      [G.box, '#ff7a2e', { p: [0.2, 0.52, 0.31], s: [0.04, 0.2, 0.04], r: [0.3, 0, -0.7], boost: 1.6 }],
      [G.box, '#ff7a2e', { p: [-0.12, 0.45, 0.36], s: [0.04, 0.16, 0.04], r: [0.2, 0, 0.5], boost: 1.6 }],
    ],
    flame: { colours: ['#fff0a0', '#ff4a1c'], at: [[0, 0.58, 0.02, 1], [-0.17, 0.54, 0.05, 0.66], [0.18, 0.54, 0.06, 0.7]] },
  },

  pip: {
    light: [0.3, 0.5, 0.06], limb: ['#24507e', '#4f8cc4', '#ffd45e'], shoe: ['#e7a52b', '#ffd45e'], face: 0.44, arm: 0.33,
    solid: [
      [G.ball, '#24507e', { p: [0, 0, 0], s: [0.33, 0.44, 0.31], top: '#4f8cc4' }],
      [G.ball, '#2f6496', { p: [0, 0.44, 0], s: [0.42, 0.35, 0.37], top: '#72b0e2' }],
      ...both((k) => [
        [G.tube, '#1d3552', { p: [k * 0.17, 0.87, -0.05], s: [0.022, 0.3, 0.022], r: [-0.25, 0, -k * 0.35] }],
        [G.ball, '#ff9f8a', { p: [k * 0.29, 0.34, -0.25], s: [0.06, 0.045, 0.03] }],
      ]),
    ],
    glow: both((k) => [[G.ball, '#e8ff6a', { p: [k * 0.225, 1.03, -0.09], s: 0.065, boost: 1.5 }]]),
    build(body) {
      // the lamp: a striped tail that glows
      const lamp = hung([0, -0.06, 0.24],
        mesh([[G.ball, '#b8f23c', { p: [0, -0.04, 0.2], s: [0.3, 0.29, 0.36], top: '#f6ffb0', boost: 1.45 }]], glow),
        mesh([0.08, 0.26].map((z) => [G.ring, '#1d3552', { p: [0, -0.04, z], s: [0.29, 0.28, 0.5] }])));
      const film = new THREE.MeshBasicMaterial({ color: '#d9fbff', transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
      const leaf = new THREE.CircleGeometry(1, 18);
      const wings = both((k) => [[0.62, 0.3, 0.55], [0.44, 0.2, 0.05]].map(([len, wide, tilt]) => {
        const w = new THREE.Mesh(leaf, film);
        w.scale.set(len / 2, wide / 2, 1);
        w.position.x = (k * len) / 2;
        const g = hung([k * 0.1, 0.24, 0.27], w);
        g.userData = { k, tilt };
        return [g];
      }).flat());
      body.add(lamp, ...wings);
      return ({ power, t, still }) => {
        lamp.scale.setScalar(0.45 + 0.62 * power + Math.sin(t * 6) * 0.02);
        for (const g of wings) g.rotation.set(0, -g.userData.k * (0.35 + Math.sin(t * (still ? 16 : 70)) * 0.4), g.userData.k * g.userData.tilt);
      };
    },
  },

  tuff: {
    light: [0.55, 0.2, 0.32], limb: ['#6b6f7d', '#8f949e', '#a9adb3'], shoe: ['#5c8f3f', '#8cc45c'], face: 0.33,
    solid: [
      [G.ico, '#686c7a', { p: [0, 0.12, 0], s: [0.5, 0.56, 0.45], j: 0.14, top: '#a7abb4' }],
      [G.ico, '#5c9a45', { p: [0, 0.55, 0.03], s: [0.44, 0.2, 0.41], j: 0.12, top: '#a5d66a' }],
      [G.ico, '#5c9a45', { p: [-0.2, 0.18, 0.36], s: [0.2, 0.15, 0.12], j: 0.1, top: '#8cc45c' }],
      [G.ico, '#6fae4e', { p: [0.24, -0.1, 0.33], s: [0.15, 0.12, 0.11], j: 0.1, top: '#a5d66a' }],
      [G.tube, '#4c8a3a', { p: [0, 0.82, 0.02], s: [0.035, 0.36, 0.035] }],
      ...both((k) => [[G.ball, '#5fae45', { p: [k * 0.19, 0.87, 0.02], s: [0.19, 0.035, 0.09], r: [0, 0, k * 0.45], top: '#b7e876' }]]),
    ],
    glow: [],
    build(body) {
      const petals = [0, 1, 2, 3, 4].map((i) => (i / 5) * 6.283);
      const bud = hung([0, 1.02, 0.02], mesh([
        [G.ball, '#ffe27a', { p: [0, 0.07, 0], s: 0.1, boost: 1.6 }],
        ...petals.map((a) => [G.ball, '#ff5f93', { p: [Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15], s: [0.12, 0.045, 0.085], r: [0, -a, 0.55], top: '#ffb8d0', boost: 1.3 }]),
      ], glow));
      body.add(bud);
      return ({ power, t }) => { bud.scale.setScalar(0.3 + 1.05 * power); bud.rotation.set(Math.sin(t * 3) * 0.12, t * 0.6, Math.sin(t * 2.3) * 0.12); };
    },
  },

  wick: {
    light: [0.6, 0.32, 0.1], limb: ['#8a2531', '#c0404a', '#ffc36b'], shoe: ['#2b1636', '#54345f'], face: 0.3, eyes: 'dark',
    solid: [
      [G.disc, '#8a2531', { p: [0, 0.68, 0], s: [0.27, 0.11, 0.27], top: '#d8515a' }],
      [G.disc, '#8a2531', { p: [0, -0.33, 0], s: [0.27, 0.1, 0.27], top: '#d8515a' }],
      ...[-0.17, 0.02, 0.22, 0.42].map((y) => [G.ring, '#d98a4a', { p: [0, y, 0], s: [[0.4, 0.475, 0.475, 0.41][Math.round((y + 0.17) / 0.195)], [0.4, 0.475, 0.475, 0.41][Math.round((y + 0.17) / 0.195)], 0.16], r: [Math.PI / 2, 0, 0] }]),
      [G.box, '#ffc93d', { p: [0, -0.02, 0.5], s: [0.05, 0.26, 0.05] }],
      [G.cone, '#ffc93d', { p: [0, -0.24, 0.5], s: [0.08, 0.24, 0.08], top: '#fff0b0' }],
    ],
    glow: [[G.ball, '#ffab5c', { p: [0, 0.14, 0], s: [0.47, 0.55, 0.45], top: '#fff3d6', boost: 1.04 }]],
    flame: { colours: ['#fffbe0', '#ffa31c'], at: [[0, 0.72, 0, 0.72]] },
  },

  squall: {
    light: [0.55, 0.45, 0.08], limb: ['#4f4a7c', '#8d86bd', '#cfc9ee'], shoe: ['#f0a81c', '#ffd95e'], face: 0.32,
    solid: [
      [G.ball, '#5d578e', { p: [0, 0.12, 0], s: [0.45, 0.48, 0.4], top: '#a9a2d6' }],
      ...[[-0.34, 0.1, 0.12, 0.25], [0.35, 0.06, 0.1, 0.26], [-0.25, 0.5, 0.06, 0.27], [0.27, 0.5, 0.05, 0.25], [0, 0.64, 0.05, 0.29], [0, 0.22, 0.3, 0.3], [-0.2, -0.14, 0.22, 0.23], [0.2, -0.16, 0.22, 0.22]]
        .map(([x, y, z, r]) => [G.ball, '#7770a8', { p: [x, y, z], s: r, top: '#dcd7f5' }]),
    ],
    glow: [],
    build(body) {
      const bolt = (x, y, z, k, r) => { const m = mesh([[BOLT, '#ffc21c', { top: '#fff08a', boost: 1.3 }]], glow); m.position.set(x, y, z); m.rotation.z = r; m.userData.k = k; return m; };
      const bolts = [bolt(0, 0.84, 0, 1.05, 0), bolt(-0.25, 0.68, 0.05, 0.72, 0.6), bolt(0.27, 0.68, 0.05, 0.72, -0.6)];
      body.add(...bolts);
      return ({ power, t }) => bolts.forEach((b, i) => b.scale.setScalar(b.userData.k * (0.25 + 0.85 * power) * (Math.sin(t * 13 + i * 2.1) > 0.82 ? 1.2 : 1)));
    },
  },

  rime: {
    light: [0.1, 0.34, 0.6], limb: ['#4aa3d8', '#a8e4ff', '#eafcff'], shoe: ['#2b5fa8', '#6fb4f0'], face: 0.38,
    solid: [
      [G.ico0, '#58b4e6', { p: [0, 0.0, 0], s: [0.46, 0.54, 0.42], top: '#c4f0ff' }],
      [G.ico0, '#7ecbf2', { p: [0, 0.42, 0], s: [0.45, 0.38, 0.4], r: [0, 0.6, 0], top: '#effcff' }],
      ...[[-0.36, 0.62, 0.02, 0.34, 0.75], [0.36, 0.62, 0.02, 0.34, -0.75], [-0.23, 0.74, 0.12, 0.4, 0.4], [0.23, 0.74, 0.12, 0.4, -0.4]]
        .map(([x, y, z, h, r]) => [G.cone4, '#6cc6f4', { p: [x, y, z], s: [0.09, h, 0.09], r: [0.2, 0, r], top: '#ffffff' }]),
      ...[[0, 0.3, 0.42, 1.1], [0, 0.04, 0.46, 1.25], [0, -0.2, 0.42, 1.4]].map(([x, y, z, r]) => [G.cone4, '#6cc6f4', { p: [x, y, z], s: [0.1, 0.3, 0.1], r: [r, 0, 0], top: '#ffffff' }]),
    ],
    glow: [[G.octa, '#4db8ff', { p: [0, -0.02, -0.34], s: [0.13, 0.19, 0.12], top: '#d8f6ff', boost: 1.5 }]],
    flame: { colours: ['#f2fdff', '#2f8dff'], at: [[0, 0.62, 0.02, 0.92], [-0.12, 0.62, 0.05, 0.6], [0.13, 0.62, 0.05, 0.62]] },
  },
};

const HOT = [new THREE.Color('#ffffff'), new THREE.Color('#ff2f7e')]; // when the comet is ready

export function buildRunner(id) {
  const spec = SPECS[id], body = new THREE.Group();
  body.add(mesh(spec.solid));
  if (spec.glow.length) body.add(mesh(spec.glow, glow));

  const y = spec.face ?? 0.42, dark = spec.eyes === 'dark';
  const eyes = mesh(both((k) => [
    ...(dark ? [] : [[G.ball, '#fff8e8', { p: [k * 0.16, 0, 0], s: [0.115, 0.145, 0.05], boost: 0.92 }]]),
    [G.ball, '#2a1430', { p: [k * 0.15, -0.01, -0.04], s: dark ? [0.075, 0.115, 0.03] : [0.066, 0.092, 0.03] }],
    [G.ball, '#ffffff', { p: [k * 0.15 + 0.022, 0.03, -0.065], s: dark ? 0.026 : 0.02, boost: 1.4 }],
  ]), glow);
  eyes.position.set(0, y, { cinder: -0.36, pip: -0.35, tuff: -0.44, wick: -0.42, squall: -0.38, rime: -0.39 }[id]);
  const smile = mesh([[G.arc, dark ? '#8a2531' : '#ffb25e', { s: [0.085, 0.07, 0.3], r: [0, 0, Math.PI], boost: dark ? 1 : 1.3 }]], glow);
  smile.position.set(0, y - 0.15, eyes.position.z - 0.03);
  body.add(eyes, smile);

  const [base, top, tip] = spec.limb;
  const limb = (x, h, len, w, foot) => {
    const g = hung([x, h, 0], mesh([
      [G.tube, base, { p: [0, -len / 2, 0], s: [w, len, w], top }],
      [G.ball, foot ? spec.shoe[0] : top, { p: [0, -len, foot ? -0.07 : 0], s: foot ? [0.13, 0.1, 0.2] : [0.1, 0.1, 0.1], top: foot ? spec.shoe[1] : tip }],
    ]));
    body.add(g);
    return g;
  };
  const legs = [limb(-0.19, -0.32, 0.32, 0.085, true), limb(0.19, -0.32, 0.32, 0.085, true)];
  const arms = [limb(-(spec.arm ?? 0.44), 0.12, 0.34, 0.065, false), limb(spec.arm ?? 0.44, 0.12, 0.34, 0.065, false)];

  let flames = [], mat = null, cold = null;
  if (spec.flame) {
    mat = flameMaterial(...spec.flame.colours);
    cold = spec.flame.colours.map((c) => new THREE.Color(c));
    flames = spec.flame.at.map(([x, fy, z, k]) => {
      const f = new THREE.Mesh(lick, mat);
      f.position.set(x, fy, z);
      f.scale.setScalar(k);
      f.rotation.z = -x * 1.6;
      body.add(f);
      return f;
    });
  }
  const extra = spec.build?.(body);

  return {
    id, body, eyes, smile, legs, arms, light: spec.light,
    tick(s) { // s: { power, t, still, ready }
      if (mat) {
        const u = mat.uniforms, want = s.ready ? HOT : cold;
        u.uPower.value = s.power;
        u.uBlow.value = s.still ? 0.08 : 0.55;
        u.uInner.value.lerp(want[0], 0.1);
        u.uOuter.value.lerp(want[1], 0.1);
        for (const f of flames) f.visible = s.power > 0.04;
      }
      extra?.(s);
    },
    dispose() {
      body.traverse((m) => { if (m.geometry && m.geometry !== lick) m.geometry.dispose(); if (m.material && m.material !== toy && m.material !== glow) m.material.dispose(); });
    },
  };
}
