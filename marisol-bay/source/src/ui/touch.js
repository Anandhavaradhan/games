// On-screen touch controls for phones and tablets: a floating stick on the left,
// spaced-out buttons on the right, and drag-to-look anywhere else on the right half.

export class TouchUI {
  constructor(root) {
    this.active = false;
    this.root = root;
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.look = { id: null, lx: 0, ly: 0, dx: 0, dy: 0 };
    this.held = new Set();
    this.edges = new Set();
    this.mode = 'foot';
    this.scale = 1;
    const el = document.createElement('div');
    el.id = 'touch';
    el.innerHTML = `
      <div class="stick-zone" id="stickZone"><div class="stick-base" id="stickBase"><div class="stick-knob" id="stickKnob"></div></div></div>
      <div class="tbtns foot">
        <button class="tb big" data-b="sprint">RUN</button>
        <button class="tb" data-b="jump">JUMP</button>
        <button class="tb big hit" data-b="punch">HIT</button>
        <button class="tb aim" data-b="aim">AIM</button>
        <button class="tb small" data-b="weapon">SWAP</button>
        <button class="tb accent" data-b="action">ENTER</button>
        <button class="tb small" data-b="dance">DANCE</button>
      </div>
      <div class="tbtns car">
        <button class="tb huge gas" data-b="throttle">GAS</button>
        <button class="tb big brake" data-b="brake">BRAKE</button>
        <button class="tb" data-b="handbrake">DRIFT</button>
        <button class="tb accent" data-b="action">EXIT</button>
        <button class="tb small" data-b="horn">HORN</button>
        <button class="tb small" data-b="camera">CAM</button>
        <button class="tb small" data-b="radio">RADIO</button>
      </div>`;
    root.appendChild(el);
    this.el = el;
    this.knob = el.querySelector('#stickKnob');
    this.base = el.querySelector('#stickBase');
    const zone = el.querySelector('#stickZone');
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      this.stick.id = t.identifier; this.stick.ox = t.clientX; this.stick.oy = t.clientY; this.stick.x = 0; this.stick.y = 0;
      this.base.style.left = t.clientX + 'px'; this.base.style.top = t.clientY + 'px';
      this.base.classList.add('on');
      this.knob.style.transform = 'translate(-50%,-50%)';
    }, { passive: false });
    for (const b of el.querySelectorAll('.tb')) {
      const name = b.dataset.b;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); this.held.add(name); this.edges.add(name); b.classList.add('down'); if (navigator.vibrate) try { navigator.vibrate(8); } catch { /* ignore */ } }, { passive: false });
      const up = (e) => { e.preventDefault(); this.held.delete(name); b.classList.remove('down'); };
      b.addEventListener('touchend', up, { passive: false });
      b.addEventListener('touchcancel', up, { passive: false });
    }
    addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stick.id) {
          const R = 58 * this.scale;
          let dx = t.clientX - this.stick.ox, dy = t.clientY - this.stick.oy;
          const d = Math.hypot(dx, dy);
          if (d > R) { dx *= R / d; dy *= R / d; }
          this.stick.x = dx / R; this.stick.y = dy / R;
          this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        } else if (t.identifier === this.look.id) {
          this.look.dx += t.clientX - this.look.lx; this.look.dy += t.clientY - this.look.ly;
          this.look.lx = t.clientX; this.look.ly = t.clientY;
        }
      }
    }, { passive: true });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stick.id) { this.stick.id = null; this.stick.x = this.stick.y = 0; this.base.classList.remove('on'); }
        if (t.identifier === this.look.id) this.look.id = null;
      }
    };
    addEventListener('touchend', end);
    addEventListener('touchcancel', end);
    // look: touches that start on the canvas (not on a control)
    addEventListener('touchstart', (e) => {
      if (!this.active) return;
      for (const t of e.changedTouches) {
        const tag = t.target;
        if (tag && tag.tagName === 'CANVAS' && this.look.id === null) { this.look.id = t.identifier; this.look.lx = t.clientX; this.look.ly = t.clientY; }
      }
    }, { passive: true });
  }
  setActive(on) {
    this.active = on;
    this.el.style.display = on ? 'block' : 'none';
  }
  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.el.classList.toggle('in-car', mode === 'car');
  }
  setScale(s) {
    this.scale = s;
    this.el.style.setProperty('--tscale', s);
  }
  apply(s) {
    const h = (n) => this.held.has(n);
    const e = (n) => this.edges.has(n);
    s.moveX = this.stick.x; s.moveY = -this.stick.y;
    s.steer = this.stick.x;
    if (this.mode === 'car') {
      s.throttle = h('throttle') ? 1 : 0;
      s.brake = h('brake') ? 1 : 0;
      s.handbrake = h('handbrake') ? 1 : 0;
      s.horn = h('horn');
      if (e('camera')) s.camera = true;
    } else {
      s.sprint = h('sprint') || Math.hypot(this.stick.x, this.stick.y) > 0.98;
      if (e('jump')) s.jump = true;
      if (e('punch')) { s.punch = true; s.fire = true; }
      s.fireHeld = h('punch');
      s.aim = h('aim');
      if (e('weapon')) s.weapon = true;
      if (e('dance')) s.dance = true;
    }
    if (e('radio')) s.radio = true;
    if (e('action')) s.action = true;
    s.lookX += this.look.dx * 0.006; s.lookY += this.look.dy * 0.005;
    this.look.dx = this.look.dy = 0;
    this.edges.clear();
  }
}
