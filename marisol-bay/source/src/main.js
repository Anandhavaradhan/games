// Entry: title screen, build the game, start on the first tap (which also unlocks sound).
import './styles.css';
import { Game } from './game/game.js';

const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch', touch);
const canvas = document.getElementById('c');
const ui = document.getElementById('ui');
const status = document.getElementById('tStatus');
const bar = document.getElementById('tBar');
const btn = document.getElementById('tStart');
const title = document.getElementById('title');
const keys = document.getElementById('tKeys');
keys.textContent = touch
  ? 'Left thumb moves. Right side: buttons, and drag to look. The ☰ button opens the phone.'
  : 'WASD move or drive · Mouse look · E enter, use · Space jump or handbrake · Shift run · Click hit · R aim · X weapon · G dance · Tab phone · M map';

const steps = ['Starting the renderer', 'Laying out Marisol Bay', 'Building streets and towers', 'Lighting the sky', 'Filling the streets'];
const wait = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

async function boot() {
  let game;
  try {
    status.textContent = 'Building the city';
    bar.style.width = '10%';
    await wait();
    game = new Game(canvas, ui, {
      touch,
      onProgress: (s) => { const i = steps.indexOf(s); bar.style.width = (15 + Math.max(0, i) * 17) + '%'; status.textContent = s; },
    });
  } catch (e) {
    console.error(e);
    status.textContent = /webgl|context/i.test(String(e)) ? 'This browser could not start 3D graphics (WebGL). Try Chrome or Edge with hardware acceleration on.' : 'Could not start: ' + e.message;
    return;
  }
  window.marisol = game;
  bar.style.width = '100%';
  const saved = game.saveInfo();
  status.textContent = saved ? `Saved game: $${(saved.money || 0).toLocaleString('en-US')} · ${saved.done || 0} of 6 story jobs done` : 'Ready';
  btn.textContent = saved ? 'Continue' : 'Play';
  btn.disabled = false;
  game.startAttract();
  btn.addEventListener('click', () => {
    game.audio.unlock();
    game.applySettings();
    if (touch && document.documentElement.requestFullscreen) {
      try { const p = document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed here */ }
    }
    title.classList.add('out');
    setTimeout(() => title.remove(), 900);
    ui.classList.add('live');
    game.start();
  }, { once: true });
}
boot();
