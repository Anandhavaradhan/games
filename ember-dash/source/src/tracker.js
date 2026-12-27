// Camera in, hand landmarks out. Frames go to a worker in this page and nowhere else.
const at = (p) => new URL(p, import.meta.url).href;
const VENDOR = '../vendor/mediapipe/';
const SIZES = { wasm: 9574032, model: 7819105 };

export class Tracker {
  constructor() {
    this.video = document.createElement('video');
    this.video.muted = true;
    this.video.playsInline = true;
    this.view = this.video;
    this.onhand = () => {};
    this.live = false;
  }

  async start(progress) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'Unsupported' });
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } },
    }).catch((e) => {
      if (e.name !== 'OverconstrainedError') throw e;
      return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    });
    try {
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
      if (!this.worker) await this.load(progress);
    } catch (e) { this.stop(); throw e; }
    this.live = true;
    this.busy = false;
    this.lag = 0.07;
    this.pump();
  }

  async load(progress) {
    const got = { wasm: 0, model: 0 };
    const grab = async (key, path) => {
      const res = await fetch(at(VENDOR + path));
      if (!res.ok) throw new Error(`${path}: ${res.status}`);
      const reader = res.body.getReader(), parts = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got[key] += value.length;
        progress?.(Math.min(1, (got.wasm + got.model) / (SIZES.wasm + SIZES.model)));
      }
      return new Blob(parts, { type: key === 'wasm' ? 'application/wasm' : '' });
    };
    const [wasm, model] = await Promise.all([grab('wasm', 'vision_wasm_internal.wasm'), grab('model', 'hand_landmarker.task')]);
    progress?.(1);
    const buffer = await model.arrayBuffer();
    const worker = new Worker(at('./hand-worker.js'));
    await new Promise((ok, no) => {
      worker.onmessage = ({ data }) => (data.type === 'ready' ? ok() : no(new Error(data.message)));
      worker.onerror = (e) => no(new Error(e.message || 'worker failed'));
      worker.postMessage({
        type: 'load', model: buffer, wasm: URL.createObjectURL(wasm),
        bundle: at(`${VENDOR}vision_bundle.js`), loader: at(`${VENDOR}vision_wasm_internal.js`),
      }, [buffer]);
    });
    worker.onmessage = ({ data }) => {
      this.busy = false;
      const t = (data.t - performance.timeOrigin) / 1000;
      const lag = performance.now() / 1000 - t; // from frame taken to answer in hand
      this.lag += (lag - this.lag) * 0.1;
      this.ms = data.ms;
      this.on = data.on;
      if (this.live) this.onhand(data.landmarks, this.video.videoWidth / this.video.videoHeight, t);
      this.grab?.();
    };
    this.worker = worker;
  }

  pump() {
    // Best: hand the camera's own frames to the worker, keeping only the newest.
    if (typeof MediaStreamTrackProcessor === 'function') {
      try {
        this.track = this.stream.getVideoTracks()[0].clone();
        const { readable } = new MediaStreamTrackProcessor({ track: this.track, maxBufferSize: 1 });
        this.worker.postMessage({ type: 'stream', stream: readable }, [readable]);
        return;
      } catch { this.track?.stop(); /* use the way below */ }
    }
    // Otherwise copy frames from the video, taking the next the moment one is done.
    const v = this.video;
    let fresh = false;
    this.grab = async () => {
      if (!this.live || this.busy || !fresh || v.readyState < 2) return;
      fresh = false;
      this.busy = true;
      const t = performance.timeOrigin + performance.now();
      try {
        const frame = await createImageBitmap(v, { resizeWidth: 320, resizeHeight: Math.round((320 * v.videoHeight) / v.videoWidth), resizeQuality: 'low' });
        this.worker.postMessage({ type: 'frame', frame, t }, [frame]);
      } catch { this.busy = false; }
    };
    let seen = -1;
    const tick = () => {
      if (!this.live) return;
      if (v.currentTime !== seen) { seen = v.currentTime; fresh = true; this.grab(); }
      v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    };
    tick();
  }

  stop() {
    this.live = false;
    this.grab = null;
    this.track?.stop();
    this.track = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }
}
