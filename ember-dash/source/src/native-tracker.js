// In the Android app the camera and the hand tracker are native code, which skips
// the browser's own camera delay. Same shape as Tracker, so the game can't tell.
import { Tracker } from './tracker.js';

const app = window.EmberCam;
export const inApp = !!app;

export class NativeTracker {
  constructor() {
    this.view = document.createElement('div'); // the app lays the live picture over this
    this.view.className = 'live';
    this.onhand = () => {};
    this.lag = 0.07;
    this.native = true;
    window.emberCam = {
      ready: () => this.settle?.ok(),
      failed: (name) => (this.settle ? this.settle.no(Object.assign(new Error(name), { name })) : this.onlost?.()),
      hand: (flat, aspect, age) => {
        if (!this.live) return;
        this.lag += (age / 1000 - this.lag) * 0.1;
        const points = flat && Array.from({ length: 21 }, (_, i) => ({ x: flat[i * 2], y: flat[i * 2 + 1] }));
        this.onhand(points, aspect, (performance.now() - age) / 1000);
      },
    };
  }

  async start(progress) {
    if (this.spare) return this.spare.start(progress);
    progress?.(1);
    try {
      await new Promise((ok, no) => {
        this.settle = { ok, no };
        setTimeout(() => no(Object.assign(new Error('slow'), { name: 'Native' })), 60000);
        app.start();
      });
      this.live = true;
      this.timer = setInterval(() => this.place(), 100);
    } catch (e) {
      app.stop();
      if (e.name !== 'Native') throw e;
      // This phone can't run the native tracker, so use the browser's way.
      this.spare = new Tracker();
      this.spare.onhand = (...a) => { this.lag = this.spare.lag; this.onhand(...a); };
      this.view.replaceWith(this.spare.view);
      this.view = this.spare.view;
      this.native = false;
      await this.spare.start(progress);
    } finally { this.settle = null; }
  }

  place() {
    const r = this.view.getBoundingClientRect();
    const key = [r.x, r.y, r.width, r.height, innerWidth].join();
    if (key === this.key) return;
    this.key = key;
    app.place(r.x, r.y, r.width, r.height, innerWidth, r.width > 0);
  }

  draw(shapes) { app.draw(JSON.stringify(shapes)); }

  stop() {
    this.live = false;
    this.key = null;
    clearInterval(this.timer);
    this.spare ? this.spare.stop() : app.stop();
  }
}
