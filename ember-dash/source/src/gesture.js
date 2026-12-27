// Turns hand landmarks into game moves. No DOM here, so it can be tested in Node.
//
// Everything is measured in hand-sizes, so it plays the same whether you sit
// close to the camera or far from it, and the resting height follows you slowly,
// so you never have to hold your hand at one exact spot.

class OneEuro {
  constructor(minCut = 2.4, beta = 14) { this.minCut = minCut; this.beta = beta; this.x = null; this.v = 0; }
  static k(cut, dt) { return 1 / (1 + 1 / (2 * Math.PI * cut * dt)); }
  next(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    const v = (x - this.x) / dt;
    this.v += (v - this.v) * OneEuro.k(9, dt);
    this.x += (x - this.x) * OneEuro.k(this.minCut + this.beta * Math.abs(this.v), dt);
    return this.x;
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PALM = [0, 5, 9, 13, 17];

// x is mirrored, so moving your hand to your right moves right on screen.
// Units: x and y in frame heights.
export function measure(lm, aspect) {
  const p = (i) => [(1 - lm[i].x) * aspect, lm[i].y];
  const d = (a, b) => Math.hypot(p(a)[0] - p(b)[0], p(a)[1] - p(b)[1]);
  let x = 0, y = 0;
  for (const i of PALM) { x += p(i)[0] / 5; y += p(i)[1] / 5; }
  const size = Math.max(d(0, 9), d(5, 17) * 1.35);
  let curled = 0;
  for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (d(0, tip) < d(0, pip) * 1.02) curled++;
  return { x, y, size, curled };
}

export class GestureReader {
  constructor({ sensitivity = 1 } = {}) {
    this.sensitivity = sensitivity;
    this.centre = null;
    this.lead = 0.07; // how far ahead to look, to make up for the camera's delay
    this.reset();
  }
  reset() {
    this.fx = new OneEuro(); this.fy = new OneEuro(); this.fs = new OneEuro(0.8, 0.3);
    this.t = null;
    this.lane = 1;
    this.vert = 'rest';
    this.lockUntil = 0;
    this.lastVert = null;
    this.shut = false;
    this.shiftUntil = 0;
    this.fist = false;
    this.fistFrames = 0;
    this.openFrames = 0;
    this.restY = null;
    this.hand = null;
  }
  // Where the middle of the play area is. Set from a steady hand, and it then follows
  // that hand slowly, because people shift about as they play.
  calibrate(x) { this.centre = x; }

  // Returns { lane, fist, moves: ['up' | 'down' | 'fist' | 'lane'], ...where the hand is }
  update(landmarks, aspect, t) {
    if (!landmarks) return null;
    const m = measure(landmarks, aspect);
    if (this.t !== null && t - this.t > 0.5) this.reset(); // the hand was away
    const dt = this.t === null ? 1 / 30 : Math.max(0.004, t - this.t);
    this.t = t;
    const x = this.fx.next(m.x, dt);
    const y = this.fy.next(m.y, dt);
    const size = this.fs.next(m.size, dt);
    const moves = [];
    const centre = this.centre ?? aspect / 2;
    const g = 1 / this.sensitivity;

    // Closing or opening the hand makes the palm seem to jump, so for that
    // moment nothing else counts as a move.
    const shut = m.curled >= 3 || (this.shut && m.curled >= 2);
    if (shut !== this.shut) { this.shut = shut; this.shiftUntil = t + 0.16; }
    const shifting = t < this.shiftUntil;

    // lanes: position, with a sticky edge so a hand near a line does not flicker
    const edge = clamp(size * 0.52 * g, 0.075, aspect * 0.17);
    const px = x + this.fx.v * this.lead - centre;
    const inner = edge * 0.62;
    let lane = this.lane;
    const gone = (x - centre) / edge; // looking ahead must not carry a returning hand past the middle
    if (shifting) { /* keep the lane */ }
    else if (px < -edge && gone < -0.4) lane = 0;
    else if (px > edge && gone > 0.4) lane = 2;
    else if ((this.lane === 0 && px > -inner) || (this.lane === 2 && px < inner)) lane = 1;
    if (lane !== this.lane) { this.lane = lane; moves.push('lane'); }
    if (lane === 1 && this.centre !== null && !shifting && Math.abs(this.fx.v) < size * 0.6 && Math.abs(x - centre) < edge * 0.6) {
      this.centre = clamp(centre + (x - centre) * (1 - Math.exp(-dt / 5)), aspect * 0.3, aspect * 0.7);
    }

    // up and down: a quick lift or drop away from wherever the hand rests
    if (this.restY === null || (shifting && this.vert === 'rest')) this.restY = y;
    const reach = clamp(size * 0.56 * g, 0.065, 0.2);
    const off = this.restY - y; // up is positive
    const ahead = off - this.fy.v * this.lead;
    if (this.vert === 'rest') {
      for (const [dir, sign] of [['up', 1], ['down', -1]]) {
        const need = this.lastVert && this.lastVert !== dir && t < this.lockUntil ? 1.7 : 1;
        if (sign * ahead > reach * need && sign * off > reach * 0.25 * need) {
          this.vert = dir;
          moves.push(dir);
          break;
        }
      }
    } else if (Math.abs(off) < reach * 0.5) {
      this.lastVert = this.vert;
      this.vert = 'rest';
      this.lockUntil = t + 0.28; // coming back to rest is not a move the other way
    }
    const tau = this.vert === 'rest' ? 0.7 : 1.1;
    this.restY += (y - this.restY) * (1 - Math.exp(-dt / tau));

    // fist
    if (m.curled >= 4) { this.fistFrames++; this.openFrames = 0; }
    else if (m.curled <= 2) { this.openFrames++; this.fistFrames = 0; }
    if (!this.fist && this.fistFrames >= 2) { this.fist = true; moves.push('fist'); }
    if (this.fist && this.openFrames >= 2) this.fist = false;

    this.hand = { x, y, vx: this.fx.v, vy: this.fy.v, size, centre, edge, reach, restY: this.restY };
    return { lane: this.lane, fist: this.fist, vert: this.vert, moves, ...this.hand };
  }
}
