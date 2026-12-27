// Finds the hand in each camera frame, off the main thread.
// A classic worker, because the hand tracker's loader needs importScripts.
//
// Two rules keep it quick. It always takes the newest frame and never queues old
// ones. And where the browser allows, frames come straight from the camera to
// here, without waiting for the game to finish drawing.
self.exports = {};

const clock = () => performance.timeOrigin + performance.now();
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
let hand = null;
let last = 0;

// Which is faster, the processor or the graphics chip, differs from device to
// device, so try both on the first frames that show a hand and keep the winner.
const trial = { cpu: null, gpu: null, times: { cpu: [], gpu: [] }, on: 'cpu', done: false };
const TRIES = 9;

function judge(ms) {
  if (trial.done) return;
  const mine = trial.times[trial.on];
  mine.push(ms);
  if (mine.length < TRIES) return;
  const cpu = middle(trial.times.cpu.slice(3));
  if (trial.on === 'cpu') {
    if (!trial.gpu || cpu < 14) return settle('cpu'); // already faster than the camera
    trial.on = 'gpu';
    hand = trial.gpu;
    return;
  }
  settle(middle(trial.times.gpu.slice(3)) < cpu * 0.85 ? 'gpu' : 'cpu');
}
function settle(winner) {
  trial.done = true;
  trial.on = winner;
  hand = trial[winner];
  trial[winner === 'cpu' ? 'gpu' : 'cpu']?.close();
}

function look(frame, t) {
  const start = performance.now();
  let landmarks = null;
  try {
    last = Math.max(last + 1, Math.round(performance.now())); // must always go up
    const r = hand.detectForVideo(frame, last);
    if (r.landmarks?.length) landmarks = r.landmarks[0].map(({ x, y }) => ({ x, y }));
  } catch { /* a dropped frame is fine */ }
  frame.close();
  const ms = performance.now() - start;
  if (landmarks) judge(ms);
  postMessage({ type: 'hand', landmarks, t, ms, on: trial.on });
}

const SMALL = 320;
async function follow(stream) {
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const t = clock();
    const w = value.displayWidth, h = value.displayHeight;
    try {
      const small = await createImageBitmap(value, { resizeWidth: SMALL, resizeHeight: Math.round((SMALL * h) / w), resizeQuality: 'low' });
      value.close();
      look(small, t);
    } catch { value.close(); }
  }
}

async function load(data) {
  importScripts(data.bundle);
  const files = { wasmLoaderPath: data.loader, wasmBinaryPath: data.wasm };
  const make = async (delegate) => {
    const h = await self.exports.HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: new Uint8Array(data.model.slice(0)), delegate },
      runningMode: 'VIDEO', numHands: 1,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.4,
    });
    h.detectForVideo(new ImageData(64, 64), 1); // the first frame is slow while things compile
    return h;
  };
  trial.cpu = await make('CPU').catch(() => null);
  trial.gpu = await make('GPU').catch(() => null);
  if (!trial.cpu && !trial.gpu) throw new Error('no way to run the hand tracker');
  if (!trial.cpu) settle('gpu');
  hand ??= trial.cpu;
}

self.onmessage = async ({ data }) => {
  if (data.type === 'load') {
    try { await load(data); postMessage({ type: 'ready' }); } catch (e) { postMessage({ type: 'failed', message: String(e?.message ?? e) }); }
  } else if (data.type === 'stream') follow(data.stream);
  else if (data.type === 'frame') look(data.frame, data.t);
};
