export class Input {
  throttle = 0;
  brake = 0;
  steer = 0;
  handbrake = false;
  nitro = false;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private gamepadIndex: number | null = null;
  enabled = true;
  virtual = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false };
  /** True while the last steering came from the screen (buttons or tilt). */
  touchSteering = false;
  /** Touch steering, eased in so a quick tap is a small correction, not full lock. */
  private touchSteer = 0;
  private lastPoll = 0;
  // tilt steering
  private tiltOn = false;
  private tiltFlip = false;
  private tiltRaw = 0;
  private tiltZero = 0;
  private tiltSeen = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('gamepadconnected', (e) => {
      this.gamepadIndex = (e as GamepadEvent).gamepad.index;
    });
  }

  /** Turn tilt steering on or off. The current angle becomes straight ahead. */
  setTilt(on: boolean, flip = false) {
    this.tiltFlip = flip;
    if (on === this.tiltOn) {
      if (on) this.recentreTilt();
      return;
    }
    this.tiltOn = on;
    if (on) {
      window.addEventListener('devicemotion', this.onMotion);
      const DM = (window as any).DeviceMotionEvent;
      // iPad and iPhone ask before giving motion data
      if (DM && typeof DM.requestPermission === 'function') DM.requestPermission().catch(() => {});
    } else {
      window.removeEventListener('devicemotion', this.onMotion);
      this.tiltSeen = false;
    }
  }

  recentreTilt() {
    this.tiltZero = this.tiltRaw;
  }

  /** Roll of the screen in degrees, from gravity, + = top edge tipped to the right. */
  private onMotion = (e: DeviceMotionEvent) => {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null || g.y == null) return;
    const angle = ((screen.orientation && screen.orientation.angle) ?? (window as any).orientation ?? 0) as number;
    const a = (angle * Math.PI) / 180;
    // gravity along the screen's horizontal axis
    const sx = g.x * Math.cos(a) + g.y * Math.sin(a);
    const roll = (Math.asin(Math.max(-1, Math.min(1, sx / 9.81))) * 180) / Math.PI;
    if (!this.tiltSeen) {
      this.tiltSeen = true;
      this.tiltZero = roll;
    }
    this.tiltRaw = roll;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      [
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'ShiftLeft',
        'ShiftRight',
      ].includes(code)
    ) {
      e.preventDefault();
    }
    if (!e.repeat) this.pressed.add(code);
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
  };

  pressedOnce(code: string) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  clearPressed() {
    this.pressed.clear();
  }

  setVirtual(patch: Partial<{ throttle: number; brake: number; steer: number; handbrake: boolean; nitro: boolean }>) {
    Object.assign(this.virtual, patch);
  }

  poll() {
    if (!this.enabled) {
      this.throttle = 0;
      this.brake = 0;
      this.steer = 0;
      this.handbrake = false;
      this.nitro = false;
      return;
    }
    const k = this.keys;
    let throttle = k.has('KeyW') || k.has('ArrowUp') ? 1 : 0;
    let brake = k.has('KeyS') || k.has('ArrowDown') ? 1 : 0;
    let steer = 0;
    // positive steer = left (the car faces +Z, so its right-hand side is -X)
    if (k.has('KeyA') || k.has('ArrowLeft')) steer += 1;
    if (k.has('KeyD') || k.has('ArrowRight')) steer -= 1;
    let handbrake = k.has('Space');
    let nitro = k.has('ShiftLeft') || k.has('ShiftRight');

    // on-screen touch controls: ease the steering in and out so the car
    // doesn't jerk to full lock the moment a button is touched
    const now = performance.now();
    const dt = this.lastPoll ? Math.min(0.1, (now - this.lastPoll) / 1000) : 1 / 60;
    this.lastPoll = now;
    let touchTarget = this.virtual.steer;
    if (this.tiltOn && this.tiltSeen) {
      const deg = (this.tiltRaw - this.tiltZero) * (this.tiltFlip ? -1 : 1);
      const dead = Math.abs(deg) < 2 ? 0 : deg - Math.sign(deg) * 2;
      touchTarget = Math.max(-1, Math.min(1, -dead / 24));
      this.touchSteer += (touchTarget - this.touchSteer) * Math.min(1, dt * 12);
    } else {
      const toward = Math.abs(touchTarget) < Math.abs(this.touchSteer) || Math.sign(touchTarget) !== Math.sign(this.touchSteer);
      const rate = toward ? 5 : 2.2;
      this.touchSteer += Math.max(-rate * dt, Math.min(rate * dt, touchTarget - this.touchSteer));
    }
    this.touchSteering = Math.abs(this.touchSteer) > 0.02 || Math.abs(touchTarget) > 0.02;
    throttle = Math.max(throttle, this.virtual.throttle);
    brake = Math.max(brake, this.virtual.brake);
    steer += this.touchSteer;
    handbrake = handbrake || this.virtual.handbrake;
    nitro = nitro || this.virtual.nitro;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const ax = pad.axes[0] ?? 0;
      if (Math.abs(ax) > 0.12) steer = -ax;
      if ((pad.buttons[7]?.value ?? 0) > 0.05) throttle = Math.max(throttle, pad.buttons[7].value);
      if ((pad.buttons[6]?.value ?? 0) > 0.05) brake = Math.max(brake, pad.buttons[6].value);
      if (pad.buttons[0]?.pressed) handbrake = true;
      if (pad.buttons[5]?.pressed) nitro = true;
      break;
    }

    this.throttle = throttle;
    this.brake = brake;
    this.steer = Math.max(-1, Math.min(1, steer));
    this.handbrake = handbrake;
    this.nitro = nitro;
  }

  dispose() {
    window.removeEventListener('devicemotion', this.onMotion);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
