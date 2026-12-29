import '@fontsource/bowlby-one/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './ui/style.css';
import { Game } from './core/game.js';

const ui = document.getElementById('ui'), canvas = document.getElementById('view'), q = new URLSearchParams(location.search);
const boot = document.createElement('div'); boot.className = 'layer boot';
boot.innerHTML = '<svg viewBox="0 0 100 130"><g class="egg"><path d="M50 4C74 4 94 48 94 80a44 44 0 0 1-88 0C6 48 26 4 50 4Z" fill="#fff2d8"/><path class="crack" d="M6 74l13-9 11 12 12-14 12 13 12-13 11 12 17-11" fill="none" stroke="#1d1631" stroke-width="4.5" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" style="transition:stroke-dashoffset .5s"/></g></svg><div class="big" style="font-size:1.5em">Warming the egg</div>';
ui.append(boot); const crack = boot.querySelector('.crack'), label = boot.querySelector('.big');

let game;
try {
  game = new Game(canvas, ui); ui.append(boot);
  await game.boot((p) => { crack.style.strokeDashoffset = 100 - p * 100; });
  let last = performance.now();
  const loop = (t) => { const ms = t - last, dt = Math.max(0, Math.min(0.05, ms / 1000)); last = t; requestAnimationFrame(loop); if (!window.hold) { game.frame(dt); game.watch(ms); } };
  const start = (skip) => { boot.style.opacity = 0; setTimeout(() => boot.remove(), 520); game.begin(skip); last = performance.now(); requestAnimationFrame(loop); };
  if (q.has('play') || q.has('skip')) start(true);
  else { label.innerHTML = 'Press any key'; const go = () => { removeEventListener('keydown', go); removeEventListener('pointerdown', go); clearInterval(poll); game.input.flush(); start(false); }, poll = setInterval(() => { game.input.poll(); if (game.input.used === 'pad' && game.input.anyP) go(); }, 60); addEventListener('keydown', go); addEventListener('pointerdown', go); }
  if (import.meta.env.DEV || q.has('test')) { const m = await import('./core/debug.js'); m.install(game, q); }
  window.ready = true;
} catch (e) {
  window.failed = true; console.error(e); label.innerHTML = /webgl|context/i.test(e.message) ? 'This browser has 3D graphics turned off.<br>Go Chicken! needs WebGL 2.' : 'Something cracked while loading.<br>Refresh the page to try again.'; label.style.textAlign = 'center';
}
