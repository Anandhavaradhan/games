export * from '/home/user/marisol/node_modules/three/build/three.module.js';
import * as T from '/home/user/marisol/node_modules/three/build/three.module.js';
export class WebGLRenderer {
  constructor(o = {}) {
    this.domElement = o.canvas; this.xr = { enabled: false, isPresenting: false }; this.shadowMap = { enabled: false, type: 0 }; this.info = { render: {}, memory: {} };
    this.capabilities = { getMaxAnisotropy: () => 16, isWebGL2: true, maxTextures: 16 };
    this.toneMapping = 0; this.toneMappingExposure = 1; this.outputColorSpace = 'srgb'; this.autoClear = true;
    this._pr = 1; this._w = 1280; this._h = 720; this.renders = 0; this._rt = null; this.state = { buffers: { depth: { setMask() {} } } }; this.coordinateSystem = 2000;
    globalThis.__renderer = this;
  }
  setPixelRatio(p) { this._pr = p; } getPixelRatio() { return this._pr; }
  setSize(w, h) { this._w = w; this._h = h; } getSize(v) { return v.set(this._w, this._h); }
  getDrawingBufferSize(v) { return v.set(this._w * this._pr, this._h * this._pr); }
  render(scene, cam) { this.renders++; scene.updateMatrixWorld(); const oc = []; scene.traverseVisible((o) => { if (o.isOcean) oc.push(o); }); for (const o of oc) o.onBeforeRender(this, scene, cam); if (cam.updateMatrixWorld) cam.updateMatrixWorld(); for (const o of oc) { const u = o.material.uniforms; for (const k in u) { const v = u[k].value; if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('ocean uniform ' + k + ' NaN'); if (v && v.isVector3 && !(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z))) throw new Error('ocean uniform ' + k + ' NaN'); } } }
  setRenderTarget(t) { this._rt = t; } getRenderTarget() { return this._rt; }
  getClearColor(c) { return c; } getClearAlpha() { return 1; } setClearColor() {} setClearAlpha() {} clear() {}
  getContext() { return {}; } compile() {} dispose() {} setAnimationLoop() {} copyFramebufferToTexture() {}
  getActiveCubeFace() { return 0; } getActiveMipmapLevel() { return 0; } resetState() {} initTexture() {}
}
export class PMREMGenerator {
  constructor() {}
  fromScene() { return { texture: new T.Texture(), dispose() {} }; }
  fromEquirectangular() { return this.fromScene(); } fromCubemap() { return this.fromScene(); }
  compileEquirectangularShader() {} compileCubemapShader() {} dispose() {}
}
