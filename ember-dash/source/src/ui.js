export const $ = (id) => document.getElementById(id);

const PALM = 'M34 92c-9-8-16-20-20-29-3-7 5-11 10-6l9 10V27c0-8 11-8 11 0v24-32c0-8 12-8 12 0v32-28c0-8 11-8 11 0v30-19c0-8 11-8 11 0v32c0 14-4 20-9 26z';
const FIST = 'M30 88c-8-8-12-18-12-28 0-7 3-11 8-12-1-9 10-12 14-5 3-7 13-6 15 1 4-5 13-3 13 4 6-1 10 3 10 9v11c0 9-4 15-9 20z M27 50l1 13 M41 44v17 M55 45v16 M68 49v13';
const art = {
  right: [PALM, 'M66 14h24m-9-9 9 9-9 9', 'translate(13px,0)'],
  left: [PALM, 'M34 14H10m9-9-9 9 9 9', 'translate(-9px,0)'],
  up: [PALM, 'M90 40V14m-8 9 8-9 8 9', 'translate(0,-14px)'],
  down: [PALM, 'M90 56v26m-8-9 8 9 8-9', 'translate(0,12px)'],
  side: [PALM, 'M10 12h80M19 4l-9 8 9 8M81 4l9 8-9 8', 'translate(9px,0)'],
  fist: [FIST, 'M8 34l7 6M48 14v13M90 32l-8 6', 'scale(1.06)'],
};
export const icon = (name) => {
  const [h, a, to] = art[name];
  return `<svg class="hand" viewBox="-4 -4 108 104" aria-hidden="true"><path class="a" d="${a}"/><g class="go" style="--to:${to};transform-origin:50px 60px"><path class="h" d="${h}"/></g></svg>`;
};

const FLAME = '<svg viewBox="0 0 27 33" aria-hidden="true"><path d="M14 1c1 7 11 10 11 20a11 11 0 0 1-23 0c0-6 5-8 5-13 3 1 4 3 5 5 2-3 3-7 2-12z" fill="#ff5a2a"/><path d="M14 15c0 4 5 5 5 10a5 5 0 0 1-11 0c0-4 5-5 6-10z" fill="#ffe08a"/></svg>';
const POWER = { lodestone: 'Lodestone', twin: 'Twin flame, double points', bell: 'Glass bell, blocks one hit', kite: 'Kite' };
const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

export const touch = matchMedia('(pointer: coarse)').matches;
export const WAY = { hand: 'By hand', keys: touch ? 'By swiping' : 'With keys' };
// Both best scores, one for each way to play.
export const bests = (p) => Object.entries(WAY).map(([way, text]) => {
  const e = document.createElement('span'), b = document.createElement('b');
  b.textContent = p.tops[way] ? p.tops[way].toLocaleString('en') : 'no run yet';
  e.append(`${text} `, b);
  return e;
});

export class UI {
  constructor() {
    this.cache = {};
    $('health').innerHTML = FLAME.repeat(3);
    $('moves').innerHTML = [['side', 'Slide to change lane'], ['up', 'Lift to jump'], ['down', 'Drop to roll'], ['fist', 'Fist for comet']].map(([i, t]) => `<li>${icon(i)}${t}</li>`).join('');
    this.cam = $('camview').getContext('2d');
  }
  screen(name) { document.body.dataset.screen = name; }
  set(id, text) { if (this.cache[id] !== text) { this.cache[id] = text; $(id).textContent = text; } }
  toast(text) { const e = $('toast'); e.textContent = text; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); }

  // The three goals, wherever they are shown: title, pause and the end of a run.
  goals(list) {
    const html = list.map(() => '<li><p></p><span class="sparks"><i></i><b></b></span><div><i></i><em></em></div></li>').join('');
    for (const ul of document.querySelectorAll('.goals')) {
      if (ul.children.length !== list.length) ul.innerHTML = html;
      list.forEach((g, i) => {
        const li = ul.children[i], num = (n) => n.toLocaleString('en');
        li.querySelector('p').textContent = g.text;
        li.querySelector('b').textContent = g.reward;
        li.querySelector('div i').style.width = `${(100 * g.have) / g.n}%`;
        li.querySelector('em').textContent = `${num(g.have)} of ${num(g.n)}`;
      });
    }
  }
  met(g) {
    const e = $('goalcard'), p = document.createElement('p'), s = document.createElement('span');
    p.textContent = g.text;
    s.className = 'sparks';
    s.innerHTML = '<i></i>';
    s.append(`+${g.reward}`);
    e.replaceChildren(p, s);
    e.classList.remove('show'); void e.offsetWidth; e.classList.add('show');
  }
  // Who to beat next. `won` marks the moment somebody is passed.
  rival(text, won = false) {
    this.set('rival', text);
    $('rival').classList.toggle('won', won);
  }

  hud(sim) {
    this.set('score', sim.score.toLocaleString('en'));
    this.set('dist', `${Math.floor(sim.s)} m`);
    this.set('sparks', String(sim.sparks));
    const m = `×${sim.multiplier}`;
    if (this.cache.mult !== m) { this.set('mult', m); $('mult').classList.remove('pop'); void $('mult').offsetWidth; $('mult').classList.add('pop'); }
    if (this.cache.health !== sim.health) {
      this.cache.health = sim.health;
      [...$('health').children].forEach((f, i) => f.classList.toggle('out', i >= sim.health));
      $('health').setAttribute('aria-label', `${sim.health} of 3 flames`);
      $('ink').style.opacity = [1, 0.75, 0.32, 0][sim.health];
    }
    const comet = sim.comet > 0;
    $('ring').style.strokeDasharray = `${Math.round((comet ? sim.comet / sim.gear.comet : sim.charge) * 100)} 100`;
    $('flare').classList.toggle('ready', sim.charge >= 1);
    $('speed').style.opacity = comet ? 0.9 : 0;
    const p = Object.entries(sim.power).filter(([, v]) => v > 0);
    const key = p.map(([k]) => k).join();
    if (this.cache.powers !== key) { this.cache.powers = key; $('powers').innerHTML = p.map(([k]) => `<span>${POWER[k]}<i id="p-${k}"></i></span>`).join(''); }
    for (const [k, v] of p) $(`p-${k}`).style.width = k === 'bell' ? '100%' : `${(v / sim.gear.power[k]) * 100}%`;
  }

  // Drawn over the live camera picture: the three lanes, the resting height and
  // the hand, on a 320 by 240 grid. The Android app draws the same shapes itself.
  camera(aspect, landmarks, hand, { progress = 0, calibrating = false, lead = 0, draw } = {}) {
    const W = 320, H = 240;
    const w = Math.max(W, H * aspect), h = w / aspect, ox = (W - w) / 2, oy = (H - h) / 2;
    const X = (x) => ox + (x / aspect) * w, Y = (y) => oy + y * h; // frame-height units to the grid
    const o = {};
    if (hand && !calibrating) {
      Object.assign(o, {
        lane: hand.lane, l: X(hand.centre - hand.edge), r: X(hand.centre + hand.edge),
        up: Y(hand.restY - hand.reach), down: Y(hand.restY + hand.reach),
      });
    }
    if (landmarks) {
      // move the drawing on by the delay, so that it sits on the hand in the live picture
      const [dx, dy] = hand ? [hand.vx * lead, hand.vy * lead] : [0, 0];
      o.p = landmarks.flatMap((q) => [Math.round(X((1 - q.x) * aspect + dx)), Math.round(Y(q.y + dy))]);
      o.fist = !!hand?.fist;
      if (calibrating) o.ring = progress;
    }
    draw ? draw(o) : this.paint(o, W, H);
  }

  paint(o, W, H) {
    const c = this.cam;
    c.clearRect(0, 0, W, H);
    if ('l' in o) {
      const [a, b] = [[0, o.l], [o.l, o.r], [o.r, W]][o.lane];
      c.fillStyle = '#4df0d04d';
      c.fillRect(a, 0, b - a, H);
      c.strokeStyle = '#fff6e6b0'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(o.l, 0); c.lineTo(o.l, H); c.moveTo(o.r, 0); c.lineTo(o.r, H); c.stroke();
      c.setLineDash([5, 6]);
      c.beginPath(); c.moveTo(0, o.up); c.lineTo(W, o.up); c.moveTo(0, o.down); c.lineTo(W, o.down); c.stroke();
      c.setLineDash([]);
    }
    if (!o.p) return;
    const p = (i) => [o.p[i * 2], o.p[i * 2 + 1]];
    c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = o.fist ? '#ff4d7d' : '#ffb52e';
    c.beginPath();
    for (const [a, b] of LINKS) { c.moveTo(...p(a)); c.lineTo(...p(b)); }
    c.stroke();
    c.fillStyle = '#fff6e6';
    for (let i = 0; i < 21; i++) { c.beginPath(); c.arc(...p(i), 3.4, 0, 7); c.fill(); }
    if (!('ring' in o)) return;
    const x = (p(0)[0] + p(9)[0]) / 2, y = (p(0)[1] + p(9)[1]) / 2, r = 62;
    c.lineWidth = 9; c.strokeStyle = '#fff6e660'; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    c.strokeStyle = '#4df0d0'; c.beginPath(); c.arc(x, y, r, -1.571, -1.571 + o.ring * 6.284); c.stroke();
  }
}
