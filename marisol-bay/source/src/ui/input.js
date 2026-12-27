// Unified input: keyboard + mouse, touch (on-screen controls) and gamepad.
import { clamp } from '../util.js';

export class Input {
  constructor(canvas, touchUI) {
    this.keys = new Set();
    this.edges = new Set();
    this.lookX = 0; this.lookY = 0;
    this.mouseDown = false;
    this.canvas = canvas;
    this.touch = touchUI; // may be null
    this.pointerLocked = false;
    this.enabled = true;
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (!this.keys.has(e.code)) this.edges.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      if (this.touch && this.touch.active) return;
      if (!this.pointerLocked && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed in this frame */ } }
      if (e.button === 0) { this.edges.add('Mouse0'); this.mouseDown = true; }
      if (e.button === 2) this.rmb = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; if (e.button === 2) this.rmb = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => (this.pointerLocked = document.pointerLockElement === canvas));
    addEventListener('mousemove', (e) => {
      if (this.pointerLocked) { this.lookX += e.movementX; this.lookY += e.movementY; }
      else if (this.mouseDown && !(this.touch && this.touch.active)) { this.lookX += e.movementX; this.lookY += e.movementY; }
    });
    canvas.addEventListener('wheel', (e) => { this.wheel = (this.wheel || 0) + Math.sign(e.deltaY); }, { passive: true });
    this.sensitivity = 1;
    this.invertY = false;
  }

  pressed(code) { return this.edges.has(code); }
  held(code) { return this.keys.has(code); }

  /** Read and consume this frame's input */
  read() {
    const k = (c) => this.keys.has(c);
    const s = {
      moveX: 0, moveY: 0, steer: 0, throttle: 0, brake: 0, handbrake: 0,
      sprint: false, jump: false, action: false, punch: false, horn: false,
      lookX: this.lookX * 0.0025 * this.sensitivity, lookY: this.lookY * 0.0025 * this.sensitivity * (this.invertY ? -1 : 1),
      phone: false, map: false, pause: false, camera: false, wheel: this.wheel || 0, lookBack: false,
      aim: false, fire: false, fireHeld: false, weapon: false, radio: false, dance: false,
    };
    this.lookX = 0; this.lookY = 0; this.wheel = 0;
    if (!this.enabled) { this.edges.clear(); return s; }
    s.moveX = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    s.moveY = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    s.steer = s.moveX;
    s.throttle = k('KeyW') || k('ArrowUp') ? 1 : 0;
    s.brake = k('KeyS') || k('ArrowDown') ? 1 : 0;
    s.handbrake = k('Space') ? 1 : 0;
    s.sprint = k('ShiftLeft') || k('ShiftRight');
    s.jump = this.pressed('Space');
    s.action = this.pressed('KeyF') || this.pressed('Enter') || this.pressed('KeyE');
    s.punch = this.pressed('Mouse0') || this.pressed('KeyJ');
    s.horn = k('KeyH');
    s.phone = this.pressed('Tab') || this.pressed('KeyP');
    s.map = this.pressed('KeyM');
    s.pause = this.pressed('Escape');
    s.camera = this.pressed('KeyC');
    s.lookBack = k('KeyQ');
    s.aim = !!this.rmb || k('KeyR');
    s.fire = s.punch;
    s.fireHeld = this.mouseDown || k('KeyJ');
    s.weapon = this.pressed('KeyX') || this.pressed('Digit1') || this.pressed('Digit2');
    s.radio = this.pressed('KeyN');
    s.dance = this.pressed('KeyG');
    // keyboard look when no mouse (arrow-free layout)
    if (k('KeyL')) s.lookX += 0.03; if (k('KeyK')) s.lookX -= 0.03;
    this.edges.clear();

    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const dz = (v) => (Math.abs(v) < 0.15 ? 0 : v);
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const prev = this._padPrev || [];
      const edge = (i) => b(i) && !prev[i];
      s.moveX += dz(p.axes[0]); s.moveY -= dz(p.axes[1]);
      s.steer += dz(p.axes[0]);
      s.lookX += dz(p.axes[2]) * 0.05; s.lookY += dz(p.axes[3]) * 0.04;
      s.throttle = Math.max(s.throttle, p.buttons[7] ? p.buttons[7].value : 0);
      s.brake = Math.max(s.brake, p.buttons[6] ? p.buttons[6].value : 0);
      if (b(0)) s.handbrake = 1;
      if (edge(0)) s.jump = true;
      if (edge(3)) s.action = true;
      if (edge(2)) s.punch = true;
      if (b(1)) s.sprint = true;
      if (b(4)) { s.horn = true; s.aim = true; }
      if (b(2)) s.fireHeld = true;
      if (edge(9)) s.pause = true;
      if (edge(8)) s.phone = true;
      if (edge(5)) s.camera = true;
      if (edge(15)) s.weapon = true;
      if (edge(14)) s.radio = true;
      this._padPrev = p.buttons.map((x) => x.pressed);
      break;
    }

    // touch overrides
    if (this.touch && this.touch.active) this.touch.apply(s);
    s.moveX = clamp(s.moveX, -1, 1); s.moveY = clamp(s.moveY, -1, 1); s.steer = clamp(s.steer, -1, 1);
    return s;
  }
}
