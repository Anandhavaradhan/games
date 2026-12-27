// A forgiving fake DOM: just enough for the game's UI code to run.
const handlers = new Map();
function makeEl(tag = 'div') {
  const kids = []; const classes = new Set(); const listeners = {}; const attrs = {};
  const el = {
    tagName: tag.toUpperCase(), get firstChild() { return kids[0] ? Object.assign(kids[0], { remove: () => kids.shift() }) : null; }, get lastChild() { return kids[kids.length - 1] || null; }, get parentElement() { return this._pe || (this._pe = makeEl()); }, style: { setProperty() {} }, dataset: {}, children: kids, childNodes: kids, parentNode: null,
    width: 300, height: 150, clientWidth: 1280, clientHeight: 720, offsetWidth: 100, offsetHeight: 100, textContent: '', value: '', checked: false, disabled: false,
    classList: { add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)), toggle: (c, f) => { const on = f === undefined ? !classes.has(c) : !!f; on ? classes.add(c) : classes.delete(c); return on; }, contains: (c) => classes.has(c) },
    get className() { return [...classes].join(' '); }, set className(v) { classes.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c)); },
    _html: '', get innerHTML() { return this._html; }, set innerHTML(v) { this._html = v; this._q = {}; },
    _q: {},
    querySelector(sel) { return this._q[sel] || (this._q[sel] = makeEl()); },
    querySelectorAll() { return []; },
    getElementById(id) { return this.querySelector('#' + id); },
    appendChild(c) { kids.push(c); c.parentNode = el; return c; }, append(...c) { c.forEach((x) => this.appendChild(x)); }, prepend(c) { kids.unshift(c); },
    insertBefore(c) { kids.push(c); return c; }, removeChild(c) { const i = kids.indexOf(c); if (i >= 0) kids.splice(i, 1); return c; }, remove() {},
    addEventListener(t, f) { (listeners[t] ||= []).push(f); }, removeEventListener() {}, dispatchEvent() {}, _listeners: listeners,
    setAttribute(k, v) { attrs[k] = v; }, getAttribute(k) { return attrs[k] ?? null; }, removeAttribute(k) { delete attrs[k]; }, hasAttribute(k) { return k in attrs; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 230, height: 230, right: 230, bottom: 230, x: 0, y: 0 }; },
    focus() {}, blur() {}, click() { (listeners.click || []).forEach((f) => f({ preventDefault() {}, stopPropagation() {} })); },
    requestPointerLock() {}, requestFullscreen() { return Promise.resolve(); }, closest() { return null; }, contains() { return false; },
    getContext(kind) { return kind === '2d' ? ctx2d(el) : null; },
    toDataURL() { return 'data:image/png;base64,'; },
  };
  return el;
}
function ctx2d(canvas) {
  const grad = { addColorStop() {} };
  const base = { canvas, measureText: (t) => ({ width: String(t).length * 7, actualBoundingBoxAscent: 7, actualBoundingBoxDescent: 2 }),
    createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => ({}), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) };
  return new Proxy(base, { get(t, k) { if (k in t) return t[k]; return () => {}; }, set(t, k, v) { t[k] = v; return true; } });
}
export function install() {
  const doc = makeEl('document');
  doc.body = makeEl('body'); doc.documentElement = makeEl('html'); doc.head = makeEl('head');
  doc.createElement = (t) => makeEl(t); doc.createElementNS = (ns, t) => makeEl(t);
  doc.baseURI = 'http://localhost/'; doc.visibilityState = 'visible'; doc.hidden = false; doc.fullscreenElement = null; globalThis.fetch = () => Promise.reject(new Error('no network in tests'));
  doc.exitPointerLock = () => {}; doc.pointerLockElement = null;
  globalThis.document = doc;
  globalThis.window = globalThis; globalThis.self = globalThis;
  globalThis.innerWidth = 1280; globalThis.innerHeight = 720; globalThis.devicePixelRatio = 1;
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node', maxTouchPoints: 0, getGamepads: () => [], vibrate: () => true, hardwareConcurrency: 8 }, configurable: true });
  const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  globalThis.__store = store;
  globalThis.addEventListener = (t, f) => { (globalThis.__winL ||= {})[t] ||= []; globalThis.__winL[t].push(f); };
  globalThis.removeEventListener = () => {};
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => { globalThis.__raf = f; return 1; }; globalThis.cancelAnimationFrame = () => {};
  globalThis.HTMLCanvasElement = function () {}; globalThis.HTMLImageElement = function () {}; globalThis.ImageBitmap = function () {}; globalThis.OffscreenCanvas = undefined;
  globalThis.Image = function () { return makeEl('img'); };
  class Node { constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : k === 'then' ? undefined : (typeof k === 'string' && /^(connect|disconnect|start|stop|setValueAtTime|linearRampToValueAtTime|exponentialRampToValueAtTime|setTargetAtTime|cancelScheduledValues|getByteFrequencyData|setPeriodicWave)$/.test(k)) ? (() => t) : (typeof k === 'string' && /^(gain|frequency|Q|detune|playbackRate|pan|delayTime|threshold|ratio|knee|attack|release|offset)$/.test(k)) ? (t[k] = new Node()) : undefined) }); } }
  globalThis.AudioContext = class { constructor() { this.currentTime = 0; this.sampleRate = 44100; this.state = 'running'; this.destination = new Node(); }
    resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
    createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d, duration: n / 44100, length: n, numberOfChannels: c }; }
    createPeriodicWave() { return {}; } };
  for (const m of ['createGain', 'createOscillator', 'createBufferSource', 'createBiquadFilter', 'createDynamicsCompressor', 'createStereoPanner', 'createDelay', 'createConvolver', 'createWaveShaper', 'createAnalyser', 'createConstantSource']) globalThis.AudioContext.prototype[m] = function () { return new Node(); };
  globalThis.webkitAudioContext = globalThis.AudioContext;
  return doc;
}
export function fakeTimers() {
  const q = []; let now = 0;
  globalThis.setTimeout = (f, ms = 0) => { const o = { t: now + ms, f }; q.push(o); return o; };
  globalThis.clearTimeout = (o) => { const i = q.indexOf(o); if (i >= 0) q.splice(i, 1); };
  globalThis.__tick = (dt) => { now += dt * 1000; for (let i = 0; i < q.length; i++) if (q[i].t <= now) { const o = q.splice(i--, 1)[0]; o.f(); } };
}
