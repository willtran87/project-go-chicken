import * as THREE from 'three';
import { handoff } from '../cinematic/platinum.js';
import { Opening, stand } from '../cinematic/opening.js';
import { clamp, lerp, smooth, wrapPi } from '../race/path.js';
import { boostSize, landSize } from '../race/chase-cam.js';
import { MOVES } from '../race/moves.js';
import { ITEMS } from '../race/items.js';
import { CLASSES, POINTS } from '../race/race.js';
import { CAST } from '../race/racer.js';
import { release, shared, url } from '../render/assets.js';
import { Character } from '../render/character.js';
import { trophyFor } from '../render/tour-trophy.js';
import { Pipeline } from '../render/pipeline.js';
import { CUPS } from '../tracks/index.js';
import { painted, replaceScreen, reveal, sweep } from '../ui/transitions.js';
import { Hud, clock, mapSvg, ORD } from '../ui/hud.js';
import { Sound } from './audio.js';
import { ACTIONS, Controls, SETS, isPad, kbd, plain, refused } from './controls.js';
import { Input } from './input.js';
import { dropQuality, openCup, openQuality, packCup, standings } from './saves.js';
import { GHOST_HZ, layout, RaceSession } from './session.js';

// What you can hear around each course, louder where more birds are watching.
const AMBIENCE = {
  farm: { crowd: 0.12, birds: 0.3 }, kitchen: { crowd: 0.12 }, forest: { night: 0.5 }, stadium: { crowd: 0.5 },
  golf: { crowd: 0.14, birds: 0.3 }, wash: { crowd: 0.12 }, snow: { crowd: 0.1 }, park: { crowd: 0.32 },
  museum: { crowd: 0.1, night: 0.5 }, pirate: { crowd: 0.12, birds: 0.3 }, ufo: { crowd: 0.1 }, express: { crowd: 0.12 },
  multibawk: { crowd: 0.28 },
};
// Keep previous bests and ghosts intact when a course changes its route.
const recordKey = (track) => track.recordId ?? track.id;
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), esc = (s) => String(s);
/** Long enough for the browser to have really drawn something, even on a busy computer. A hidden tab draws nothing, so don't wait for ever. */
const seen = (ms) => Promise.race([wait(1500), Promise.all([wait(ms), (async () => { for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame); })()])]);
const TIPS = ['Hold hop through a corner to slide. The longer the slide, the bigger the boost.', 'Hold hop in the air to flap. It will carry you over most mistakes.', 'Hop off a ramp for a trick, and a boost when you land.', 'Corn makes you faster. Ten kernels is the most you can carry.', 'Press run just before GO for a flying start. Too early and you will fluster.', 'Tap run as your egg cracks to hatch at full speed.', 'Boosting? You can run straight over the grass and the mud.'];
const RACE_TIPS = ['Every bird has a signature move, paid for in corn. The counter glows when you have enough.', 'Corn makes you faster until you spend it. Pick your moment.', 'A fried egg dropped behind you also stops a bowling egg.', 'The fox only wants whoever is in first. Consider second.']; // no use against the clock
const ROAD_TIPS = ['Tuck in behind another bird. Their slipstream pulls you along, then throws you past.', 'Tap hop as you go over a bump for a trick and a boost.', 'Let go of one slide, then start another right away. Each one in a chain gives a longer boost.']; // Platinum courses have none of these
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('gochicken.' + k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem('gochicken.' + k, JSON.stringify(v)); } catch { /* private window */ } };

export class Game {
  constructor(canvas, ui) {
    this.canvas = canvas; this.ui = ui;
    addEventListener('pointermove', (e) => { this.mouse = e.clientX + ',' + e.clientY; }); // where it was: a page that opens under a resting pointer isn't being pointed at
    this.settings = { music: 7, sfx: 8, quality: 'auto', blur: 1, camera: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : 'punchy', autorun: false, split: 'stack', rumble: true, ...load('settings', {}) };
    this.records = load('records', {}); this.pipe = new Pipeline(canvas); this.controls = new Controls(load('controls', {})); this.input = new Input(this.settings, this.controls); this.audio = new Sound(this.settings);
    this.setAuto(openQuality(load('autoq', null))); this.pipe.setQuality(this.settings.quality === 'auto' ? this.auto.q : this.settings.quality);
    this.wipe = el('<div class="layer wipe"><div><svg class="egg" viewBox="0 0 100 130" aria-hidden="true"><path d="M50 4C74 4 94 48 94 80a44 44 0 0 1-88 0C6 48 26 4 50 4Z" fill="var(--cream)" stroke="var(--ink)" stroke-width="6"/><path d="M7 72l14-9 12 12 13-14 13 13 13-13 12 12 9-6M12 98l11-7 12 10 14-11 14 11 13-10 11 7" fill="none" stroke="var(--yolk)" stroke-width="7" stroke-linejoin="round"/></svg><h2></h2><p></p></div></div>'); this.screen = el('<div class="layer"></div>'); this.hudLayer = el('<div class="layer"></div>'); ui.append(this.hudLayer, this.screen, this.wipe, this.touchPads());
    this.state = 'boot'; this.focus = 0; this.players = [{ dev: 'solo', bird: 0 }]; this.cls = load('cls', 'hen'); this.time = 0; this.busy = false;
    addEventListener('resize', () => this.pipe.resize()); addEventListener('pointerdown', (e) => { this.audio.unlock(); if (e.pointerType === 'touch') this.input.touch.on = true; ui.classList.toggle('touching', this.input.touch.on); }); addEventListener('keydown', () => this.audio.unlock());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'race' && !this.paused && !this.over && this.session?.stage === 'race') this.pause(); this.audio.ctx?.suspend(); } else this.audio.ctx?.resume(); });
  }

  // ------------------------------------------------------------ start-up
  async boot(progress) {
    await Promise.all(['34px "Bowlby One"', '600 20px "Barlow Condensed"', '800 20px "Barlow Condensed"'].map((f) => document.fonts.load(f)));
    progress(0.1); const { loadProps } = await import('../render/assets.js');
    await Promise.all([loadProps('items'), this.audio.load().catch((e) => console.warn('No sound:', e.message))]); progress(0.35);
    const art = (dir, ids) => Object.fromEntries(ids.map((id) => [id, url(`icons/${dir}-${id}.webp`)])); this.icons = { face: art('face', CAST.map((c) => c.id)), item: art('item', [...Object.keys(ITEMS), 'kernel']) }; this.art = Object.values(this.icons).flatMap(Object.values).map((src) => Object.assign(new Image(), { src })); // fetched now, so a picture is never late to a race
    this.film = await Opening.create(this); progress(0.6); await wait(0);
    await Promise.all([this.film.yard, this.film.arena].map((s) => this.pipe.warm(s.world.scene, s.free))); progress(0.9); await wait(0);
    const tune = this.audio.get('opening').catch(() => {}); this.audio.get('title').catch(() => {});
    this.film.play(); this.film.live = false; for (const t of [1, 8, 13, 20, 26, 36]) { this.film.t = t; this.film.fired = new Set(Array.from({ length: 20 }, (_, i) => i)); this.film.update(0.001); this.pipe.render(this.film.views(), 0.001); } // meet every shader now, not mid-shot
    this.film.play(); this.film.live = false; await tune; progress(1); // the film is cut to its music, so never start without it
  }

  /** First press: sound may start, and so may the show. */
  begin(skip = false) { this.state = 'film'; this.shown = 0; this.film.play(); this.audio.unlock(); this.audio.ambience(); if (skip) { this.film.skip(); this.toTitle(); } else { this.audio.music('opening', { fade: 0.05 }); this.show('<div class="layer"><div class="skip"><kbd data-does="ok"></kbd>Skip</div></div>'); } }

  toTitle() {
    const on = openCup(load('cuprun', null)); this.state = 'title'; this.paused = false; if (!this.film.done) this.film.skip(); this.film.now = null; this.audio.menuMusic('title'); this.audio.ambience();
    this.menu(`<div class="layer title"><div class="menu">${[['cup', 'Championships', on ? `${on.tour.name} Cup: race ${on.n + 1} is next` : 'Four cups, sixteen courses'], ['race', 'Single race', 'Pick a course and run'], ['trial', 'Time trial', 'Just you and your ghost'], ['help', 'How to run', 'Controls and tricks'], ['settings', 'Settings', 'Sound, picture, controls'], ['film', 'Opening film', 'Watch it again']].map(([k, a, b]) => `<button class="ticket" data-k="${k}">${a}<small>${b}</small></button>`).join('')}</div></div>`, {
      cup: () => (on ? this.toCup(on) : this.toPlayers('cup')), race: () => this.toPlayers('race'), trial: () => { this.mode = 'trial'; this.players = [{ dev: 'solo', bird: this.players[0].bird }]; this.changeScene(() => this.toRoster()); }, help: () => this.help(), settings: () => this.options(), film: () => this.cover('', '', async () => this.begin()),
    });
  }

  // ------------------------------------------------------------ menu plumbing
  show(html) {
    const root = typeof html === 'string' ? (html ? el(html) : null) : html;
    replaceScreen(this.screen, root, this.wipe.classList.contains('in'));
    this.items = []; this.actions = null; this.onCancel = null; this.wait = null;
    this.input.deaf(); this.hintKeys();
    return root;
  }

  /** Name the menu keys, or the buttons if a gamepad was used last. */
  hintKeys() { const pad = (this.hinted = this.input.used) === 'pad'; for (const k of this.screen.querySelectorAll('kbd[data-does]')) k.textContent = { ok: pad ? 'A' : 'Enter', cancel: pad ? 'B' : 'Esc' }[k.dataset.does]; }

  /** Buttons with data-k run actions[k]. Works with keys, pads, mouse and touch. */
  menu(html, actions, { cancel, start = 0, hint = true, move } = {}) {
    const root = this.show(html); this.actions = actions; this.onCancel = cancel; this.onMove = move; this.items = [...root.querySelectorAll('button[data-k]')]; this.focus = clamp(start, 0, this.items.length - 1);
    this.items.forEach((b, i) => { b.tabIndex = -1; b.onpointermove = (e) => { if (e.pointerType !== 'touch' && this.focus !== i && this.mouse !== e.clientX + ',' + e.clientY) this.setFocus(i, true); }; b.onclick = () => { this.setFocus(i); this.fire(b.dataset.k); }; }); this.setFocus(this.focus);
    if (hint) root.append(el(`<div class="hint">${cancel ? '<span><kbd data-does="cancel"></kbd>Back</span>' : ''}<span><kbd data-does="ok"></kbd>Choose</span></div>`)); this.hintKeys(); if (cancel) this.backButton(root, cancel); this.fresh = 0.12; return root;
  }

  /** Touch screens have no Esc key, so full pages get a button instead. */
  backButton(root, fn) { const h = root.querySelector('.page > header') ?? (root.matches('.page') ? root.querySelector('header') : null); if (!h) return; const b = el('<button class="back paper">Back</button>'); b.tabIndex = -1; b.onclick = () => { if (this.busy) return; this.audio.play('back', { v: 0.7 }); fn(); }; h.append(b); }

  setFocus(i, sound) { if (sound && i !== this.focus) this.audio.play('move', { v: 0.5 }); this.items.forEach((b, k) => b.classList.toggle('on', k === i)); this.focus = i; this.onMove?.(this.items[i]?.dataset.k); }
  fire(k) { if (this.busy || !this.actions?.[k]) return; this.audio.play('ok', { v: 0.7 }); this.actions[k](k); }

  navigate(n) {
    if (this.hush) { if (this.input.held(this.hush)) return; this.hush = null; } // the key just chosen on the controls screen is still down
    if (this.wait) { const c = this.input.heard(this.wait.pad); if (c) this.wait.done(c); return; }
    if (this.busy || !this.items.length) return;
    if ((this.fresh -= this.dt) > 0) n.ok = n.cancel = false; // the press that opened this screen must not also choose from it
    if (n.x || n.y) { // nearest button in that direction
      const a = this.items[this.focus].getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2; let best = 1e9, bi = -1; const adj = this.items[this.focus].dataset.adj;
      if (adj && n.x) { this.actions[adj](n.x); this.audio.play('move', { v: 0.5 }); return; }
      this.items.forEach((b, i) => { if (i === this.focus) return; const r = b.getBoundingClientRect(), dx = r.x + r.width / 2 - ax, dy = r.y + r.height / 2 - ay, f = dx * n.x + dy * n.y, s = Math.abs(dx * n.y) + Math.abs(dy * n.x); if (f > 4) { const c = f + s * 2.2; if (c < best) { best = c; bi = i; } } });
      if (bi >= 0) this.setFocus(bi, true);
    }
    if (n.ok) this.fire(this.items[this.focus].dataset.k); else if (n.cancel && this.onCancel) { this.audio.play('back', { v: 0.7 }); this.onCancel(); }
  }

  // Swap cameras only while the flag fills the screen. Long loads keep the course tip.
  async cover(title, text, fn, backwards = false) {
    if (this.busy) return;
    this.busy = true;
    const flag = this.wipe;
    flag.querySelector('h2').textContent = title;
    flag.querySelector('p').innerHTML = text;
    flag.classList.toggle('bare', !title);
    flag.classList.add('in');
    this.audio.play('whoosh', { v: title ? 0.6 : 0.24, rate: title ? 1 : 1.3 });
    try {
      this.holdFrame = true;
      await sweep(flag, true, backwards);
      // Loading a course draws its own warm-up frames in rehearse().
      this.holdFrame = !!title;
      const start = performance.now();
      await fn();
      if (text) await wait(Math.max(0, 1500 - (performance.now() - start)));
      this.holdFrame = false;
      await painted();
      reveal(this.screen.firstElementChild);
      this.holdFrame = true;
      await sweep(flag, false, backwards);
    } finally {
      this.holdFrame = false;
      flag.classList.remove('in');
      this.busy = false;
    }
  }

  changeScene(fn, backwards = false) { return this.cover('', '', fn, backwards); }

  // ------------------------------------------------------------ who, which bird, where
  toPlayers(mode) {
    this.mode = mode; this.state = 'players'; this.audio.menuMusic('players'); this.audio.ambience();
    const line = (n) => { const a = this.input.assign(n); return n === 1 ? 'Everything you have plugged in' : a ? a.map((d, i) => `P${i + 1}: ${this.input.label(d).replace('Keyboard: ', '')}`).join('<br>') : 'Plug in another gamepad'; }, html = () => `<div class="layer page dim"><header><h1 class="sign">How many birds?</h1></header><div class="mid"><div class="cards count">${[1, 2, 3, 4].map((n) => `<button class="card paper ${this.input.assign(n) ? '' : 'off'}" data-k="${n}"><b>${n}</b><span>${line(n)}</span></button>`).join('')}</div></div></div>`;
    const pick = (k) => { const a = this.input.assign(+k); if (!a) { this.audio.play('back'); return; } const used = new Set(); this.players = a.map((dev, i) => { let b = this.players[i]?.bird ?? i; while (used.has(b)) b = (b + 1) % CAST.length; used.add(b); return { dev, bird: b }; }); this.changeScene(() => this.toRoster()); };
    const open = (start) => this.menu(html(), Object.fromEntries([1, 2, 3, 4].map((n) => [n, pick])), { cancel: () => this.toTitle(), start }); open(this.players.length - 1); this.padsSeen = this.input.plugged; this.refresh = () => open(this.focus);
  }

  /** A cup that was cut short, by leaving or by closing the page. Everyone needs something to play with again. */
  toCup(c) {
    this.mode = 'cup'; this.state = 'players'; this.audio.ambience(); const list = standings(c.pts), { tracks } = c.tour;
    const who = c.birds.map((b, i) => `<span>${c.birds.length > 1 ? `P${i + 1} ` : ''}${CAST[b].name}: ${ORD[list.findIndex((p) => p.id === CAST[b].id)]}</span>`).join(' &nbsp; ');
    const go = () => {
      const a = this.input.assign(c.birds.length); if (!a) { this.audio.play('back'); return; }
      Object.assign(this, { players: a.map((dev, i) => ({ dev, bird: c.birds[i] })), cls: c.cls, tour: c.tour, cup: { tour: c.tour, n: c.n, pts: c.pts, list } }); this.lineup(); this.regrid(); this.startRace(tracks[c.n]);
    };
    const open = (start) => this.menu(`<div class="layer dim"><div class="sheet paper"><h1>${c.tour.name} Cup</h1><p class="why">${CLASSES[c.cls].name} class, race ${c.n + 1} of ${tracks.length}<br>${who}</p><div class="menu">${[['go', 'Carry on', this.input.assign(c.birds.length) ? tracks[c.n].name : 'Press a button on each gamepad'], ['fresh', 'New cup', ''], ['quit', 'Back', '']].map(([k, a, b]) => `<button class="ticket" data-k="${k}">${a}${b && `<small>${b}</small>`}</button>`).join('')}</div></div></div>`, { go, fresh: () => this.toPlayers('cup'), quit: () => this.toTitle() }, { cancel: () => this.toTitle(), start });
    open(0); this.padsSeen = this.input.plugged; this.refresh = () => open(this.focus);
  }

  toRoster() {
    this.camX = undefined; this.state = 'roster'; this.items = []; const Y = this.film.yard; Y.stage = 'film'; Y.applyLook(); this.audio.menuMusic('roster'); this.audio.ambience({ birds: 0.35 });
    this.players.forEach((p) => { p.locked = false; });
    const root = this.show(`<div class="layer page roster"><header><h1 class="sign">Pick your bird</h1></header>${this.players.map((p, i) => `<div class="tag" style="--pc:var(--p${i})">P${i + 1}</div>`).join('')}<div class="birds" data-n="${this.players.length}">${this.players.length > 1 ? '' : ['Previous', 'Next'].map((t, k) => `<button class="turn" aria-label="${t} bird"><svg viewBox="0 0 10 10"><path d="${k ? 'M3.2 1.2 7 5 3.2 8.8' : 'M6.8 1.2 3 5 6.8 8.8'}"/></svg></button>`).join('')}${this.players.map((p, i) => `<div class="bird paper" style="--pc:var(--p${i})"><h2></h2><p></p>${this.mode === 'trial' ? '' : '<div class="sig"></div>'}${['Top speed', 'Sprint', 'Turning', 'Drifting', 'Heft'].map((s) => `<div class="stat"><span>${s}</span><i></i></div>`).join('')}<span class="ok">Ready</span>${this.players.length > 1 ? `<div class="who">${this.input.label(p.dev)}<span>${kbd(this.controls.sets[p.dev]?.item[0] ?? 'b0')}Ready</span></div>` : ''}</div>`).join('')}</div><div class="hint"><span>${this.players.length > 1 ? (this.players[0].dev.startsWith('pad') ? kbd('b1') : '<kbd>Esc</kbd>') : '<kbd data-does="cancel"></kbd>'}Back</span>${this.players.length > 1 ? '' : '<span><kbd>&larr;</kbd><kbd>&rarr;</kbd>Look</span><span><kbd data-does="ok"></kbd>Ready</span>'}</div><div class="tap">Tap the card when you are ready</div></div>`);
    this.cardEls = [...root.querySelectorAll('.bird')]; this.tagEls = [...root.querySelectorAll('.tag')]; this.players.forEach((p, i) => this.card(i)); this.fresh = 0.12; this.rosterT = 0;
    this.cardEls.forEach((c, i) => { c.style.pointerEvents = 'auto'; c.onclick = () => this.lock(i); }); root.querySelectorAll('.turn').forEach((b, k) => { b.tabIndex = -1; b.onclick = () => this.turn(0, k ? 1 : -1); }); this.backButton(root, () => this.leaveRoster());
  }

  leaveRoster() { this.changeScene(() => this.mode === 'trial' ? this.toTitle() : this.toPlayers(this.mode), true); }

  /** On to the next bird nobody else has. */
  turn(i, d) {
    const p = this.players[i]; if (this.busy || p.locked) return; let b = p.bird; do b = (b + d + CAST.length) % CAST.length; while (this.players.some((q, k) => k !== i && q.bird === b));
    p.bird = b; this.card(i); this.audio.play('move', { v: 0.6 }); this.film.yard.race.racers.find((r) => r.spec.id === CAST[b].id).view.impulse(3.4);
  }

  card(i) { const p = this.players[i], c = CAST[p.bird], e = this.cardEls[i]; e.querySelector('h2').textContent = c.name; e.classList.toggle('long', c.name.length > 12); e.querySelector('p').textContent = c.line; const m = MOVES[c.id], s = e.querySelector('.sig'); if (s) s.innerHTML = `<b>${m.name}</b><i>${m.corn} corn</i><span>${m.tip}</span>`; [(s && c.raceTop) || c.top, c.acc, c.turn, c.drift, c.mass].forEach((v, k) => e.querySelectorAll('.stat i')[k].style.setProperty('--v', v)); e.classList.toggle('locked', !!p.locked); }

  lock(i) { const p = this.players[i]; if (this.busy || p.locked) return; p.locked = true; this.card(i); this.audio.play('ok', { v: 0.7 }); const c = CAST[p.bird]; this.audio.play(c.id === 'squeaks' ? 'squeak' : c.id === 'scorch' ? 'roar' : 'bawk', { rate: c.id === 'squeaks' || c.id === 'scorch' ? 1 : c.voice, v: 0.9 }); if (this.players.every((q) => q.locked)) { this.busy = true; setTimeout(() => { this.busy = false; if (this.state === 'roster') this.changeScene(() => this.toTracks()); }, 500); } }

  rosterStep(dt) {
    this.rosterT += dt; const Y = this.film.yard, P = Y.world.perch, gap = this.players.length === 1 ? P.gap : 1.95;
    if (!this.busy && (this.fresh -= dt) < 0) this.players.forEach((p, i) => { const n = this.input.nav(p.dev, dt); if (n.cancel) { if (p.locked) { p.locked = false; this.card(i); } else if (i === 0) this.leaveRoster(); else return; this.audio.play('back', { v: 0.7 }); return; } if (p.locked) return; if (n.x) this.turn(i, n.x); if (n.ok) this.lock(i); });
    if (this.state !== 'roster') return;
    const cam = Y.free, one = this.players.length === 1, asp = innerWidth / innerHeight, mid = (CAST.length - 1) / 2, tx = one ? (mid - this.players[0].bird) * gap : 0; this.camX = lerp(this.camX ?? tx, tx, 1 - Math.exp(-dt * 6)); const wide = one ? 6.4 : Math.max(9.5, 16.4 / (0.573 * asp)), row = (CAST.length * gap + 0.8) / 16.4;
    CAST.forEach((c, i) => { const r = Y.race.racers.find((q) => q.spec.id === c.id), p = this.players.find((q) => q.bird === i), x = (mid - i) * gap, v = r.view; stand(r, x, P.y, P.z, Math.PI + clamp((cam.position.x - x) * -0.08, -0.5, 0.5), { floor: 0.02 }); v.play(p?.locked ? 'win' : p ? (v.act.portrait ? 'portrait' : 'ready') : 'idle'); v.lookAt = p ? 0 : clamp(-(this.camX - x) * 0.12, -0.8, 0.8); });
    cam.fov = one ? 32 : (Math.atan(0.2867 * row) * 360) / Math.PI; cam.position.set(this.camX - (one ? 1.7 : 0), P.y + (one ? 1.35 : 2.3) + Math.sin(this.rosterT * 0.5) * 0.05, P.z - wide); cam.lookAt(this.camX + (one ? 0.1 : 0), P.y + (one ? 0.2 : -0.9), P.z); Y.freeAt = new THREE.Vector3(this.camX, P.y, P.z); Y.freeFx = { dof: 0.8, focus: wide, range: 13 }; Y.view.cams[0].r.x = this.camX; Y.view.cams[0].r.z = P.z; Y.update(dt, []);
    cam.aspect = asp; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.players.forEach((p, i) => { const v = new THREE.Vector3((mid - p.bird) * gap, P.y + ({ disco: 2.0, stilts: 2.15, duchess: 1.95, vane: 1.85, lucky: 1.83, dottie: 1.91, houdini: 2.23 }[CAST[p.bird].id] ?? 1.72) * CAST[p.bird].scale, P.z).project(cam); this.tagEls[i].style.left = `${(v.x * 0.5 + 0.5) * 100}%`; this.tagEls[i].style.top = `${(0.5 - v.y * 0.5) * 100}%`; });
  }

  trackMenuSound() {
    this.audio.menuMusic(this.mode === 'cup' || this.mode === 'trial' ? this.mode : 'course');
    this.audio.ambience();
  }

  toTracks() {
    this.state = 'tracks'; this.trackMenuSound();
    const cup = this.mode === 'cup', trial = this.mode === 'trial';
    const selected = this.tour ?? CUPS[0], tracks = selected.tracks;
    const tabs = CUPS.map((c) => `<button class="ticket" data-k="${c.id}" aria-pressed="${c === selected}">${c.name} Cup</button>`).join('');
    const cards = tracks.map((t, i) => {
      const time = this.records[trial ? 'trial' : 'best']?.[recordKey(t)];
      const label = trial ? 'Best' : t.sectors ? 'Best run' : 'Best lap';
      const score = this.records.hoops?.[t.id] ?? 0;
      const badge = t.hoops ? `<span class="badge ${score === 3 ? 'full' : ''}">${score}/3 hoops</span>` : '';
      const tag = cup ? 'div' : 'button';
      return `<${tag} class="card poster paper" data-k="t${i}"><img src="${url(`shots/${t.id}.webp`)}" alt="">${badge}<h2>${t.name}</h2><p>${t.tag}</p><div class="row"><span class="eggs">${[1, 2, 3, 4].map((k) => `<i class="${k <= t.difficulty ? 'f' : ''}"></i>`).join('')}</span><span>${time ? label + ' ' + clock(time) : 'No time yet'}</span></div></${tag}>`;
    }).join('');
    const ranks = selected === CUPS[0] ? this.records.cup : this.records.tours?.[selected.id];
    const kinds = trial ? '' : `<div class="classes">${Object.entries(CLASSES).map(([k, c]) => `<button class="ticket ${k === this.cls ? 'sel' : ''}" data-k="${k}">${c.name}<small>${cup && ranks?.[k] ? 'Best finish ' + ORD[ranks[k] - 1] : c.note}</small></button>`).join('')}</div>`;
    const go = (i) => {
      if (cup) { this.cup = { tour: selected, n: 0, pts: {} }; save('cuprun', null); this.lineup(); }
      this.startRace(tracks[i]);
    };
    const act = Object.fromEntries(tracks.map((_, i) => ['t' + i, () => go(i)]));
    for (const c of CUPS) act[c.id] = () => { this.tour = c; this.toTracks(); };
    for (const k of Object.keys(CLASSES)) act[k] = () => {
      this.cls = k; save('cls', k);
      if (cup) go(0);
      else this.screen.querySelectorAll('.classes .ticket').forEach((b) => b.classList.toggle('sel', b.dataset.k === k));
    };
    const tip = selected.id === 'platinum' ? '<p class="hoop-tip">The long way down · Race from orbit to the ocean floor. Hop changes with each course.</p>' : selected === CUPS[0] ? '' : '<p class="hoop-tip">Thread all three gold hoops in one race for a gold badge and a longer boost.</p>';
    this.menu(`<div class="layer page dim tour"><header><h1 class="sign">${cup ? 'Pick a cup' : trial ? 'Race the clock' : 'Pick a course'}</h1></header><div class="mid"><nav>${tabs}</nav><div class="cards">${cards}</div>${tip}</div>${kinds}</div>`, act,
      { cancel: () => this.changeScene(() => this.toRoster(), true), start: CUPS.length + (cup ? Object.keys(CLASSES).indexOf(this.cls) : 0) });
  }

  /** Everyone is on the grid: people start at the back, everyone else is shuffled. */
  lineup() {
    const h = this.players.map((p, i) => ({ id: CAST[p.bird].id, human: i })); if (this.mode === 'trial') { this.entries = h; return; }
    const rest = CAST.filter((c) => !h.some((x) => x.id === c.id)).map((c) => ({ id: c.id, human: null })); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    this.entries = [...rest, ...h.reverse()];
  }

  // ------------------------------------------------------------ the race itself
  async startRace(track) {
    this.track = track; if (this.mode !== 'cup' || !this.entries) this.lineup();
    try { await this.openCourse(track); } catch (e) { console.error(e); this.noCourse(track); }
  }

  /** A course that can't be fetched: the connection dropped, or the game was updated while this tab was open. */
  noCourse(track) {
    this.endRace(); this.state = 'tracks'; this.film.now = null; this.paused = false; this.trackMenuSound();
    this.menu(`<div class="layer dim"><div class="sheet paper"><h1>${track.name} would not open</h1><p class="why">Check your connection, then try again. If that doesn't help, refresh the page.${this.mode === 'cup' && this.cup.n ? ' Your cup is saved.' : ''}</p><div class="menu">${[['again', 'Try again'], ['fresh', 'Refresh the page'], ['quit', this.mode === 'cup' ? 'Leave the cup' : 'Other course']].map(([k, a]) => `<button class="ticket" data-k="${k}">${a}</button>`).join('')}</div></div></div>`, { again: () => this.startRace(track), fresh: () => location.reload(), quit: () => (this.mode === 'cup' ? this.toTitle() : this.toTracks()) });
  }

  async openCourse(track) {
    if (this.players.length === 1) while (this.input.lost(['solo'])); // unplugged in the menus: they know
    const tips = this.mode === 'trial' ? TIPS : [...TIPS, ...RACE_TIPS, ...(track.platinum ? [] : ROAD_TIPS)], tip = track.tip ?? tips[Math.floor(Math.random() * tips.length)];
    await this.cover(track.name, this.input.auto ? tip.replace(/^(Press|Tap) run/, '$1 hop') : tip, async () => {
      this.endRace(); this.show(''); this.audio.ambience(); const trial = this.mode === 'trial';
      this.session = await RaceSession.create(this, { track: track.id, entries: this.entries, cls: trial ? 'rooster' : this.cls, items: !trial, mode: trial ? 'trial' : 'race', rivals: this.mode === 'cup' ? Object.values(this.cup.pts).filter((p) => p.human === null).sort((a, b) => b.pts - a.pts).map((p) => p.id) : [], seed: (Math.random() * 1e9) | 0 });
      const s = this.session, V = s.view; if (trial) { for (const r of s.race.racers) { r.item = 'pepper3'; r.itemN = 3; } await this.loadGhost(track); s.best = this.records.trial?.[recordKey(track)]; }
      s.race.on((t, e) => this.raceEvent(t, e)); s.views(0); s.t = 0; s.update(0.001, []); await this.rehearse(s); s.stage = 'intro'; this.pipe.render(s.views(0), 0.001); s.t = 0; await this.pipe.settle();
      this.state = 'race'; this.paused = false; this.over = 0; this.finalLap = false;
      this.audio.music(track.music, { fade: 0.4, restart: true }); this.audio.ambience(AMBIENCE[track.id]);
      this.show(`<div class="layer"><div class="intro"><div class="intro-meta">${this.tour?.name ?? CUPS[0].name} Cup &nbsp; / &nbsp; ${track.format ?? (track.sectors ? 'Downhill' : track.laps + ' laps')}</div><h1>${track.name}</h1><p>${this.mode === 'cup' ? `Race ${this.cup.n + 1} of ${this.cup.tour.tracks.length}. ` : ''}${track.tag}</p></div></div>`);
      await seen(60); await this.pipe.settle(); s.t = 0; // the title is up and drawn: now lift the cover
    });
  }

  /** Do everything slow while the cover is still up. The first time the browser or the graphics card draws something it can stop for a tenth of a second, and that must not land on the countdown. */
  async rehearse(s) {
    const V = s.view, spare = V.spares(); s.world.scene.add(spare);
    await Promise.all([this.pipe.warm(s.world.scene, V.cams[0].cam), this.rehearseHud()]);
    s.startRace(); V.cams.forEach((c) => c.update(0.001, c.r.view.p)); this.pipe.meet(s.views(0)[0]); s.world.scene.remove(spare); release(spare); this.pipe.render(s.views(0), 0.001);
    await this.pipe.settle();
  }

  /** The race display runs through its big moments behind the cover, then waits out of sight for the countdown. */
  async rehearseHud() {
    this.buildHuds();
    for (const [text, cls] of [['3', 'count'], ['GO!', 'count go'], ['Ready', 'note']]) { this.huds.forEach((h) => h.rehearse(text, cls)); await seen(250); }
    this.huds.forEach((h) => h.rest()); this.hudLayer.classList.add('wait');
  }

  hudUp() { this.show(''); this.heard = {}; if (!this.huds) this.buildHuds(); this.huds.forEach((h) => h.update(0)); this.hudLayer.classList.remove('wait'); }

  buildHuds() {
    const s = this.session, n = s.view.cams.length, rects = layout(n, this.settings.split === 'side'); this.huds = s.view.cams.map((c, i) => new Hud(this.hudLayer, s, i, rects[i], this.icons, n, (action) => this.moveKey(i, action)));
    if (n === 4 || (n === 3 && !s.race.platinum)) { const h = n === 3 ? el('<div class="shared" style="left:50%;top:50%;width:50%;height:50%"></div>') : el('<div class="hub"></div>'); this.bigMap = mapSvg(s.race); this.huds[0].mapDots(this.bigMap, s.race); h.append(this.bigMap); this.hudLayer.append(h); }
    s.view.hud = { event: (t, e) => this.huds?.forEach((h) => h.event(t, e)) };
  }

  raceEvent(t, e) {
    const A = this.audio, r = e.r, me = r && r.human !== null, dev = me ? this.players[r.human].dev : null;
    if (t === 'count') A.play('count', { v: 0.8 }); else if (t === 'go') A.play('go', { v: 0.9 });
    const race = this.session.race, fans = AMBIENCE[this.track.id]?.crowd;
    // not the same thing twice in a row: true if `k` was last heard more than `gap` seconds ago
    const fresh = (k, gap, who = r) => { const id = k + who.human, was = (this.heard ??= {})[id]; if (was !== undefined && race.time - was < gap) return false; this.heard[id] = race.time; return true; };
    if (t === 'hit') { const by = e.from?.owner ?? (e.from?.spec ? e.from : null); if (by && by !== r && by.human !== null && !by.done && fresh('laugh', 2.5, by)) A.play('laugh', { v: 0.5, rate: by.spec.voice ?? 1 }); }
    if (!me) return;
    if (r.done && t !== 'finish') return;
    if (t === 'rank' && race.phase === 'race' && race.time > 3) {
      if (r.rank > e.was) { if (fresh('passed', 3)) A.play('passed', { v: 0.32 }); }
      else if (!r.rank && fresh('lead', 9)) { A.play('lead', { v: 0.42 }); if (fans) A.play('cheer', { v: 0.45 }); }
      else if (fresh('pass', 1.3)) A.play('pass', { v: 0.42 });
      const near = race.racers.filter((q) => q !== r && !q.done).sort((a, b) => Math.abs(a.total - r.total) - Math.abs(b.total - r.total))[0]; if (near && fresh('flyby', 0.8)) this.session.view.sound('flyby', near, { v: 0.9 });
    }
    if (t === 'launch' && !e.bump && this.track.id !== 'fall' && fresh('whee', 9)) A.play('whee', { v: 0.36, rate: (r.spec.voice ?? 1) * 0.95 });
    if (t === 'hit' && r.rank < 2 && fans && fresh('aww', 10)) A.play('aww', { v: 0.4 });
    if (t === 'hoop') { A.play('item', { v: 0.5 }); }
    if (t === 'lap') {
      // Split-screen has one soundtrack. The first human across cues the finish.
      if (e.last && !this.finalLap) {
        this.finalLap = true;
        A.play('final', { v: 0.8 }); A.duck(0.28, .72); A.finalLap(this.track.music);
        if (fans) A.play('cheer', { v: 0.35 });
      } else A.play('lap', { v: 0.8 });
      if (!this.track.sectors && this.best(r.laps.at(-1))) A.play('record', { v: 0.5 });
    }
    else if (t === 'lamp') this.input.rumble(dev, 0.55, 0.8, 165);
    else if (t === 'block' || t === 'soaked' || t === 'spooked') this.input.rumble(dev, 0.3, 0.6, 150);
    else if (t === 'itemready') A.play('item', { v: 0.7 }); else if (t === 'hit') { this.input.rumble(dev, 0.9, 0.6, 320); A.duck(0.5, 0.35); } else if (t === 'boost') { const k = boostSize(e.t, r.boostP); this.input.rumble(dev, 0.1 + k * 0.3, 0.45 + k * 0.35, 110 + k * 130); } else if (t === 'land' && e.impact > 9) { const k = landSize(e.impact); this.input.rumble(dev, 0.3 + k * 0.4, 0.3, 70 + k * 70); } else if (t === 'bump' || t === 'wall') this.input.rumble(dev, 0.4, 0.4, 90);
    else if (t === 'finish') {
      if (r.hoopCount > (this.records.hoops?.[this.track.id] ?? 0)) {
        (this.records.hoops ??= {})[this.track.id] = r.hoopCount;
        save('records', this.records);
      }
      const record = this.best(this.track.sectors ? r.time : r.laps.at(-1)); A.duck(0.12, 3.6); A.play('finish', { v: 0.7 }); if (fans && (record || e.place <= 3)) A.play('cheer', { v: 0.6 }); if (this.players.length === 1 || !this.jingled) { this.jingled = true; setTimeout(() => A.jingle?.(e.place <= 3 || this.mode === 'trial' ? 'win' : 'lose'), 350); } }
  }
  /** Keep the best time. True when it beats one that was already there. */
  best(t) { const b = (this.records.best ??= {}), id = recordKey(this.track), was = b[id]; if (!t || (was && t >= was)) return false; b[id] = t; save('records', this.records); return !!was; }

  /** Air rushing past, louder the faster you go. There is none under the sea. */
  wind(on = true) { const top = on && this.track.id !== 'reef' ? Math.max(0, ...this.session.view.humans.map((r) => (r.done ? 0 : r.v))) : 0; this.audio.bed('wind', Math.round(clamp((top - 22) / 30, 0, 1) * 8) * 0.045); }

  raceStep(dt) {
    if (this.busy) return; // wait for the grid to be visible before counting down
    const s = this.session, I = this.input;
    if (this.paused) { this.navigate(I.nav('solo', dt)); return; }
    const c = this.players.map((p, i) => I.drive(p.dev, i));
    if (s.stage === 'intro') { s.update(dt, []); if (s.introDone || (s.t > 0.6 && I.anyP)) this.changeScene(() => { s.startRace(); this.hudUp(); }); return; }
    const lost = !this.over && I.lost(this.players.map((p) => p.dev)); if (lost) { this.pause(`${lost} has come unplugged. Plug it back in to carry on.`); return; }
    if (c.some((x) => x.pauseP) && !this.over) { this.pause(); return; }
    s.update(dt, c.map((x, i) => (s.race.racers.find((r) => r.human === i)?.done ? undefined : x))); this.ghostStep(dt); this.huds.forEach((h) => h.update(dt)); if (this.bigMap) Hud.moveDots(this.bigMap);
    this.wind();
    const H = s.view.humans; if (H.every((r) => r.done)) { this.over += dt; if (this.over > 3.4 || (this.over > 1.2 && I.anyP)) this.results(); }
  }

  pause(why = '') {
    this.paused = true; this.wind(false); this.audio.play('back', { v: 0.6 });
    const go = () => { this.paused = false; this.show(''); this.audio.music(this.track.music, { fade: 0.3, final: this.finalLap }); };
    const open = (start = 0) => {
      this.audio.menuMusic('pause', true);
      this.menu(`<div class="layer dim"><div class="sheet paper"><h1>Taking a breather</h1>${why ? `<p class="why">${why}</p>` : ''}<div class="menu">${[['go', 'Back to the race'], ...(this.mode === 'cup' ? [] : [['again', 'Start again']]), ['settings', 'Settings'], ['quit', this.mode === 'cup' ? 'Leave the cup' : 'Leave the race']].map(([k, a]) => `<button class="ticket" data-k="${k}">${a}</button>`).join('')}</div></div></div>`,
        { go, again: () => this.startRace(this.track), settings: () => this.options(() => open(this.mode === 'cup' ? 1 : 2)), quit: () => this.leave() }, { cancel: go, start });
    };
    open();
  }

  /** Stay paused until the title is up: a paused race takes no more steps, so it can't miss what has been cleared away. */
  leave() { this.changeScene(() => { this.endRace(); this.toTitle(); this.paused = false; }, true); }
  endRace() { this.huds?.forEach((h) => h.remove()); this.huds = null; this.bigMap = null; this.hudLayer.replaceChildren(); this.hudLayer.classList.remove('wait'); this.ghost?.dispose(); this.ghost = null; this.jingled = false; this.session?.dispose(); this.session = null; }

  // ------------------------------------------------------------ ghosts
  async loadGhost(track) { const g = load('ghost.' + recordKey(track), null); this.ghost = null; if (!g || !CAST.some((x) => x.id === g.id) || !Array.isArray(g.d) || g.d.length % 5 || !g.d.every(Number.isFinite)) return; const c = await Character.create(CAST.find((x) => x.id === g.id), { rich: false, shadow: false, rim: '#9fe8ff', rimPower: 2.2 }); for (const m of Object.values(c.mats)) { m.transparent = true; m.opacity = 0.32; m.depthWrite = false; } this.session.world.scene.add(c.root); c.data = g.d; this.ghost = c; c.setLod(false); }
  ghostStep(dt) { const g = this.ghost, R = this.session.race; if (!g) return; const k = Math.max(0, R.phase === 'race' ? R.time * GHOST_HZ : 0), i = Math.floor(k), f = k - i, d = g.data, n = d.length / 5; g.root.visible = i < n - 1; if (!g.root.visible) return; const a = i * 5, b = a + 5, q = d[a + 4], x = lerp(d[a], d[b], f), z = lerp(d[a + 2], d[b + 2], f), sp = Math.hypot(d[b] - d[a], d[b + 2] - d[a + 2]) * GHOST_HZ; g.root.position.set(x, lerp(d[a + 1], d[b + 1], f), z); g.root.rotation.y = d[a + 3] + wrapPi(d[b + 3] - d[a + 3]) * f; this.session.view.ghost?.(g,x,g.root.position.y,z,d[a+3]+wrapPi(d[b+3]-d[a+3])*f,q); g.update(dt, { state: 'run', speed: sp, grounded: !(q & 1), drift: q & 2 ? 1 : q & 4 ? -1 : 0, boost: !!(q & 8), steer: 0 }); }

  // ------------------------------------------------------------ afterwards
  results() {
    if (this.state !== 'race') return; this.state = 'results'; const s = this.session, R = s.race; R.finishAll(); this.hudLayer.style.display = 'none'; const trial = this.mode === 'trial', order = [...R.order]; let head = trial ? 'Your run' : 'Results', rows = '';
    this.audio.menuMusic('results');
    const row = (r, i, extra, more = '') => `<div class="r ${r.human !== null ? 'me' : ''}" style="--pc:var(--p${r.human ?? 0});animation-delay:${i * 0.06}s"><b class="m${i + 1}">${i + 1}</b><img src="${this.icons.face[r.spec.id]}" alt=""><span>${r.spec.name}${r.human !== null && this.players.length > 1 ? ` (P${r.human + 1})` : ''}</span><span>${extra}</span><u>${more}</u></div>`;
    if (trial) { const r = order[0], T = (this.records.trial ??= {}), key = recordKey(this.track), old = T[key]; if (!old || r.time < old) { T[key] = +r.time.toFixed(3); save('records', this.records); save('ghost.' + key, { id: r.spec.id, d: s.recording }); head = old ? `${(old - r.time).toFixed(2)} seconds faster!` : 'A time to beat'; } else head = `${(r.time - old).toFixed(2)} seconds off your best`; const quick = Math.min(...r.laps); rows = [...r.laps.map((l, i) => `<div class="r"><b>${i + 1}</b><span></span><span>${this.track.sectors ? 'Sector' : 'Lap'} ${i + 1}${l === quick && !this.track.sectors ? ' <small>quickest</small>' : ''}</span><span>${clock(l)}</span><u></u></div>`), `<div class="r me" style="--pc:var(--p0)"><b></b><img src="${this.icons.face[r.spec.id]}" alt=""><span>Total</span><span>${clock(r.time)}</span><u></u></div>`, ...(old ? [`<div class="r was"><b></b><span></span><span>${r.time < old ? 'Old best' : 'Your best'}</span><span>${clock(old)}</span><u></u></div>`] : [])].join(''); }
    else rows = order.map((r, i) => row(r, i, (r.estimated ? '≈ ' : '') + clock(r.time), this.mode === 'cup' ? `+${POINTS[i]}` : '')).join('');
    if (this.mode === 'cup') { order.forEach((r, i) => { const p = (this.cup.pts[r.spec.id] ??= { id: r.spec.id, human: r.human, pts: 0, wins: 0 }); p.pts += POINTS[i]; if (!i) p.wins++; }); if (this.cup.tour.tracks[this.cup.n + 1]) save('cuprun', packCup(this.cup, this.cls, this.players)); else this.settle(); }
    const hoopScore = R.hoops.length ? `<div class="haul">${s.view.humans.map((r) => `<span>${r.spec.name} &nbsp; ${r.hoopCount === R.hoops.length ? 'Gold badge!' : r.hoopCount + '/3 hoops'}</span>`).join('')}</div>` : '';
    const btns = this.mode === 'cup' ? [['next', 'Standings']] : [['again', 'Race again'], ['pick', 'Other course'], ['home', 'Finish']];
    this.menu(`<div class="layer"><div class="side"><h1 class="sign">${head}</h1><div class="table paper">${rows}</div>${hoopScore}<div class="menu">${btns.map(([k, a]) => `<button class="ticket" data-k="${k}">${a}</button>`).join('')}</div></div></div>`, { next: () => this.standings(), again: () => this.startRace(this.track), pick: () => this.changeScene(() => { this.endRace(); this.film.now = null; this.toTracks(); }, true), home: () => this.leave() }, { hint: false }); this.fresh = 0.6;
  }

  /** The last race decides the cup there and then, so closing the page before the podium neither loses it nor buys another try. */
  settle() {
    const C = this.cup.tour === CUPS[0] ? (this.records.cup ??= {}) : ((this.records.tours ??= {})[this.cup.tour.id] ??= {}), at = standings(this.cup.pts).findIndex((p) => p.human !== null) + 1;
    save('cuprun', null); if (!C[this.cls] || at < C[this.cls]) { C[this.cls] = at; save('records', this.records); }
  }

  /** How far to slide the picture, right and up, so that the birds run beside the results or, on a tall screen, below them. */
  beside() {
    const n = this.session?.view.cams.length, r = this.state === 'results' && (n === 1 || (n === 2 && this.settings.split !== 'side')) && this.screen.querySelector('.side')?.getBoundingClientRect();
    if (!r) return [0, 0]; const edge = r.right / innerWidth, foot = r.bottom / innerHeight;
    return edge < 0.75 ? [edge / 2, 0] : n === 1 && foot < 0.85 ? [0, -(foot - 0.5) - 0.04] : [0, 0];
  }

  standings() {
    this.audio.menuMusic('standings');
    const list = standings(this.cup.pts), tracks = this.cup.tour.tracks, last = this.cup.n >= tracks.length - 1; this.cup.list = list;
    const rows = list.map((p, i) => `<div class="r ${p.human !== null ? 'me' : ''}" style="--pc:var(--p${p.human ?? 0});animation-delay:${i * 0.05}s"><b class="m${i + 1}">${i + 1}</b><img src="${this.icons.face[p.id]}" alt=""><span>${CAST.find((c) => c.id === p.id).name}${p.human !== null && this.players.length > 1 ? ` (P${p.human + 1})` : ''}</span><span>${p.wins ? `${p.wins} ${p.wins > 1 ? 'wins' : 'win'}` : ''}</span><u>${p.pts}</u></div>`).join('');
    this.menu(`<div class="layer"><div class="side"><h1 class="sign">${last ? 'Final standings' : `After race ${this.cup.n + 1} of ${tracks.length}`}</h1><div class="table paper">${rows}</div><div class="menu"><button class="ticket" data-k="go">${last ? 'To the podium' : `On to ${tracks[this.cup.n + 1].name}`}</button></div></div></div>`, { go: () => this.nextCourse(last) }, { hint: false }); this.fresh = 0.5;
  }

  /** The next race starts with the leader at the back, and people behind everyone else. */
  regrid() { const id = (e) => this.cup.list.findIndex((p) => p.id === e.id); this.entries.sort((a, b) => (a.human !== null) - (b.human !== null) || id(b) - id(a)); }

  nextCourse(last) {
    const advance = () => {
      if (last) return this.podium();
      this.regrid();
      this.startRace(this.cup.tour.tracks[++this.cup.n]);
    };
    if (!this.track.platinum) return advance();
    this.changeScene(() => this.playHandoff(advance));
  }

  playHandoff(advance) {
    const cut = handoff(this.session, this.cup.list[0].id);
    this.state = 'handoff';
    this.show(`<div class="layer"><div class="handoff sh">${cut.caption}</div></div>`);
    this.playCut = (dt) => {
      if (this.busy || !cut.step(dt)) return;
      this.playCut = null;
      advance();
    };
  }

  podium() {
    this.cover('', '', async () => {
      const list = this.cup.list; this.endRace(); this.podT = 0; const Y = this.film.yard; Y.stage = 'film'; Y.applyLook(); this.audio.menuMusic('podium'); this.audio.ambience({ crowd: 0.35 }); this.audio.duck(0.18, 3.2); this.audio.jingle?.('win');
      const h = list.find((p) => p.human !== null), at = list.indexOf(h) + 1;
      this.trophies ??= {};
      this.trophy = this.trophies[this.cup.tour.id] ??= trophyFor(this.cup.tour.id);
      if (!this.trophy.parent) Y.world.scene.add(this.trophy);
      this.trophy.visible = true; this.state = 'podium'; const w = CAST.find((c) => c.id === list[0].id); this.menu(`<div class="layer podium"><h1>${w.name} wins the ${this.cup.tour.name} Cup!</h1><p>${at === 1 ? 'The whole yard is talking about it.' : `${this.players.length > 1 ? `Player ${h.human + 1}` : 'You'} came ${ORD[at - 1]} on the ${CLASSES[this.cls].name} circuit. There is always next season.`}</p><div class="menu"><button class="ticket" data-k="go">Back to the yard</button></div></div>`, { go: () => this.changeScene(() => { this.trophy.visible = false; this.toTitle(); }, true) }, { hint: false }); this.fresh = 1.2;
    });
  }

  podiumStep(dt) {
    const Y = this.film.yard, w = Y.world, L = this.cup.list, t = (this.podT += dt), P = w.podium, X = (P[1][0] + P[2][0]) / 2; if (!L) return;
    L.forEach((p, i) => { const r = Y.race.racers.find((q) => q.spec.id === p.id); r.view.lookAt = null; const [x, y, z, side = 0] = P[i]; stand(r, x, y - 0.04, z, Math.PI + side * 0.4, { floor: y - 0.04 }); r.view.play(i === 1 ? 'idle' : i === 2 ? 'lose' : 'win'); });
    this.trophy.position.set(w.prize[0], w.prize[1] - 0.03, w.prize[2]); this.trophy.rotation.y = this.cup.tour.id === 'egg' ? t * 0.8 : Math.PI + Math.sin(t * 1.4) * 0.48; this.trophy.scale.setScalar(0.3); this.trophy.userData.animate?.(t);
    if (Math.random() < dt * 34) Y.view.confetti({ x: P[0][0], y: P[0][1], z: P[0][2] - 1 }, 4); const c = Y.free, a = Math.sin(t * 0.22) * 0.35, d = lerp(16, 11.5, smooth(0, 4, t)); c.fov = Math.max(38, (Math.atan(3.5 / 11.5 / (innerWidth / innerHeight)) * 360) / Math.PI); /* a tall phone fits all three steps */ c.position.set(X + Math.sin(a) * d, P[0][1] + 1.1, P[0][2] - Math.cos(a) * d); c.lookAt(X, P[0][1] - 0.55, P[0][2]); Y.freeAt = new THREE.Vector3(...P[0]); Y.freeFx = { dof: 0.6, focus: d, range: 14 }; const f = Y.view.cams[0].r; f.x = P[0][0]; f.z = P[0][2]; Y.update(dt, []); for (const b of Y.view.birds) b.shadow.material.opacity = 0.85; // on bright hay the usual soft shadow hardly shows
  }

  // ------------------------------------------------------------ settings and help
  options(back = () => this.toTitle(), start = 0) {
    this.audio.menuMusic('settings', this.paused);
    const S = this.settings, st = () => { save('settings', S); this.audio.volume(); };
    const cyc = (k, list) => (d = 1) => {
      S[k] = list[(list.indexOf(S[k]) + d + list.length) % list.length];
      st();
      if (k === 'split' && this.huds?.length === 2) {
        const rects = layout(2, S.split === 'side');
        this.huds.forEach((hud, i) => hud.setRect(rects[i]));
      }
      if (k === 'quality' && S.quality === 'auto') this.setAuto(openQuality(null)); // asked for again, so start from the top
      if (k === 'quality') this.pipe.setQuality(S.quality === 'auto' ? this.auto.q : S.quality);
      draw(k);
    };
    const num = (k) => (d = 1) => { S[k] = clamp(S[k] + (typeof d === 'number' ? d : 1), 0, 10); st(); draw(k); if (k === 'sfx') this.audio.play('corn', { v: 0.8 }); };
    const pips = (k) => () => `<span class="pips">${Array.from({ length: 10 }, (_, i) => `<i class="${i < S[k] ? 'f' : ''}"></i>`).join('')}</span><span class="num">${S[k]}</span>`;
    const rows = { music: ['Music', pips('music'), num('music')], sfx: ['Sound effects', pips('sfx'), num('sfx')], quality: ['Picture', () => ({ auto: `Automatic (${this.auto.q})`, high: 'High', medium: 'Medium', low: 'Low' })[S.quality], cyc('quality', ['auto', 'high', 'medium', 'low'])], blur: ['Speed blur', () => ({ 0: 'Off', 0.5: 'Gentle', 1: 'Full' })[S.blur], cyc('blur', [1, 0.5, 0])], camera: ['Race camera', () => ({ calm: 'Calm', punchy: 'Punchy', wild: 'Wild' })[S.camera], cyc('camera', ['calm', 'punchy', 'wild'])], split: ['Two-player split', () => (S.split === 'side' ? 'Side by side' : 'Top and bottom'), cyc('split', ['stack', 'side'])], autorun: ['Run automatically', () => (S.autorun ? 'On' : 'Off'), cyc('autorun', [false, true])], rumble: ['Gamepad rumble', () => (S.rumble ? 'On' : 'Off'), cyc('rumble', [true, false])] };
    const draw = (k) => { const b = this.screen.querySelector(`[data-k="${k}"] b`); if (b) b.innerHTML = rows[k][1](); };
    this.menu(`<div class="layer dim"><div class="sheet paper"><h1>Settings</h1>${Object.entries(rows).map(([k, r]) => `<button class="opt" data-k="${k}" data-adj="${k}"><span>${r[0]}</span><b>${r[1]()}</b></button>`).join('')}<button class="opt" data-k="controls"><span>Controls</span><b>Change</b></button><div class="menu"><button class="ticket" data-k="back">Done</button></div></div></div>`, { ...Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, (d) => { if (typeof d !== 'number' && ['music', 'sfx'].includes(k)) { S[k] = (S[k] + 1) % 11; st(); draw(k); } else r[2](typeof d === 'number' ? d : 1); }])), controls: () => this.remap(() => this.options(back, Object.keys(rows).length)), back }, { cancel: back, start, hint: false });
  }

  /** Every player's own keys and buttons. Choose one, then press what it should be. */
  remap(back, who = 0) {
    this.audio.menuMusic('controls', this.paused);
    const C = this.controls, I = this.input, sets = SETS[who], cells = Object.keys(ACTIONS).flatMap((a) => sets.map(([s]) => [s, a])), list = (codes) => codes.map(kbd).join(' or ');
    const paint = (note = 'Choose one, then press its new key or button. <kbd>Esc</kbd>and <kbd>Start</kbd>always pause.') => {
      for (const [s, a] of cells) { const b = this.screen.querySelector(`[data-k="${s}.${a}"]`), on = this.wait?.set === s && this.wait.act === a; b.classList.toggle('wait', on); b.innerHTML = on ? (isPad(s) ? 'Press a button' : 'Press a key') : C.sets[s][a].map(kbd).join(''); }
      this.screen.querySelector('.note').innerHTML = note;
    };
    const ask = (set, act) => {
      const pad = isPad(set); this.wait = null; if (pad && !I.plugged) { paint('No gamepad found. Plug one in, press any button on it, then try again.'); return; }
      const done = (code) => {
        if (code === 'stop') { this.wait = null; I.deaf(); this.audio.play('back', { v: 0.7 }); paint(); return; }
        if (!pad && refused(code)) { paint(`The browser needs ${code ? kbd(code) : 'that key'} for itself. Press another one, or <kbd>Esc</kbd>to leave it.`); return; }
        const from = C.bind(set, act, code), p = from && SETS.findIndex((x) => x.some(([s]) => s === from.set)); save('controls', C.sets); this.wait = null; I.deaf(); this.hush = code; this.audio.play('ok', { v: 0.7 });
        paint(from ? `${kbd(code)}was ${p === who ? '' : `Player ${p + 1}'s `}<b>${ACTIONS[from.act]}</b>. That is now ${list(C.sets[from.set][from.act])}` : undefined);
      };
      this.wait = { set, act, pad, done }; I.listen(); paint(`New ${pad ? 'button or stick' : 'key'} for <b>${ACTIONS[act]}</b>. <kbd>${pad ? 'Start' : 'Esc'}</kbd>to leave it as it is.`);
    };
    const reset = () => { const both = C.reset(who); save('controls', C.sets); this.wait = null; I.deaf(); paint(`Player ${who + 1} is back to the usual controls.${both ? ` So is Player ${who ? 1 : 2}'s half of the keyboard, because the two overlapped.` : ''}`); };
    this.menu(`<div class="layer dim"><div class="sheet paper binds" style="--n:${sets.length}"><h1>Controls</h1><div class="tabs">${SETS.map((_, i) => `<button class="tab ${i === who ? 'sel' : ''}" style="--pc:var(--p${i})" data-k="who${i}">Player ${i + 1}</button>`).join('')}</div>
      <div class="keys"><span></span>${sets.map(([, t]) => `<h2>${t}</h2>`).join('')}${Object.entries(ACTIONS).map(([a, t]) => `<span>${t}</span>${sets.map(([s]) => `<button class="bind" data-k="${s}.${a}"></button>`).join('')}`).join('')}</div>
      <p class="note"></p><div class="menu"><button class="ticket" data-k="reset">Reset player ${who + 1}</button><button class="ticket" data-k="back">Done</button></div></div></div>`,
    { ...Object.fromEntries(SETS.map((_, i) => ['who' + i, () => this.remap(back, i)])), ...Object.fromEntries(cells.map(([s, a]) => [`${s}.${a}`, () => ask(s, a)])), reset, back }, { cancel: back, start: who, hint: false }); paint();
  }

  /** The key or button for a player's signature move, on whatever they are using right now. */
  moveKey(i, action = 'move') { const I = this.input, d = this.players[i]?.dev ?? 'solo'; return d === 'solo' && I.touch.on ? '' : kbd(this.controls.sets[d.startsWith('pad') || (d === 'solo' && I.used === 'pad') ? 'p' + i : d][action][0]); }

  help() {
    this.audio.menuMusic('help');
    const C = this.controls, r = (a, b) => `<div>${a}<span>${b}</span></div>`, both = (t, f) => r(t, f('solo')) + r(t, f('p0')), way = (a) => both(ACTIONS[a], (s) => C.ways(s, a)), half = (s) => `${C.dirs(s)} with ${plain(C.sets[s].hop[0])} and ${plain(C.sets[s].item[0])}`, touch = this.input.touch.on;
    const keys = touch ? `<div class="help">${[['Run', 'By itself'], ['Steer', 'Drag on the left'], [ACTIONS.hop, 'Hop'], [ACTIONS.item, 'Item'], [ACTIONS.move, 'Move'], [ACTIONS.d, 'Stop']].map(([a, b]) => r(a, `<b>${b}</b>`)).join('')}</div>` : `<div class="help pair"><h2>Keyboard</h2><h2>Gamepad</h2>${way('u')}${both('Steer', (s) => C.steer(s))}${['hop', 'item', 'move', 'd', 'back'].map(way).join('')}</div>`;
    this.menu(`<div class="layer dim"><div class="sheet paper guide"><h1>How to run</h1>${keys}
      <ul class="tips"><li><b>Slide:</b> hop while turning and keep holding. Sparks go blue, orange, then pink. Let go for a boost.</li><li><b>Flap:</b> hold hop in the air to glide.</li><li><b>Trick:</b> tap hop as you leave a ramp or go over a bump.</li><li><b>Slipstream:</b> tuck in behind a bird until it throws you past.</li><li><b>Items:</b> carry two. Hold the button to keep an egg or chick behind you as a shield. ${touch ? 'Slide off it' : 'Look back'} to throw it the other way.</li><li><b>Signature move:</b> ready when your corn glows.</li><li><b>Gold hoops:</b> follow the gold rings on the map. Pass through all three in one race for a longer boost.</li><li><b>Flying start:</b> press ${this.input.auto ? 'hop' : 'run'} just before GO.</li>${touch ? '' : `<li><b>Two on one keyboard:</b> ${half('wasd')}, ${half('arrows')}.</li><li><b>Your own controls:</b> every player can change theirs under Settings.</li>`}</ul><div class="menu"><button class="ticket" data-k="back">Got it</button></div></div></div>`, { back: () => this.toTitle() }, { cancel: () => this.toTitle(), hint: false });
  }

  /** On-screen buttons. Sliding your thumb off Item before you let go throws it the other way. */
  touchPads() {
    const e = el('<div class="layer pads"><div class="stick"></div><button class="p-hop">Hop</button><button class="p-item">Item</button><button class="p-move">Move</button><button class="p-stop">Stop</button><button class="p-pause">II</button></div>'), T = this.input.touch, q = (s) => e.querySelector(s), st = q('.stick'); let id = null, x0 = 0;
    st.onpointerdown = (v) => { id = v.pointerId; x0 = v.clientX; st.setPointerCapture(id); }; st.onpointermove = (v) => { if (v.pointerId === id) T.steer = clamp((v.clientX - x0) / 58, -1, 1); }; st.onpointerup = st.onpointercancel = () => { id = null; T.steer = 0; };
    const hold = (s, d, u) => { q(s).onpointerdown = (v) => { v.preventDefault(); d(); }; q(s).onpointerup = q(s).onpointercancel = q(s).onpointerleave = () => u?.(); }; hold('.p-hop', () => { T.hop = T.hopP = true; }, () => { T.hop = false; }); { const b = q('.p-item'); let y0 = 0; b.onpointerdown = (v) => { v.preventDefault(); b.setPointerCapture(v.pointerId); y0 = v.clientY; T.flip = false; T.item = T.itemP = true; }; b.onpointermove = (v) => { if (T.item) T.flip = Math.abs(v.clientY - y0) > 36; }; b.onpointerup = b.onpointercancel = () => { T.item = false; }; } hold('.p-move', () => { T.moveP = true; }); hold('.p-stop', () => { T.brake = true; }, () => { T.brake = false; }); hold('.p-pause', () => { T.pauseP = true; }); return e;
  }

  // ------------------------------------------------------------ the loop
  frame(dt) {
    this.n = (this.n ?? 0) + 1; this.dt = dt; this.time += dt; shared.time.value += dt; const I = this.input; I.poll(); if (this.input.anyP) this.audio.unlock(); if (this.hinted !== I.used) this.hintKeys();
    // Keep the opening in time with its music, even under the flag on replay.
    if (this.state === 'film') { this.film.update(dt); this.shown += dt; }
    // Composite the last completed frame while the flag moves.
    if (this.holdFrame) { I.flush(); return; }
    if (this.state === 'film') {
      if (I.anyP && this.shown > 0.3 && !this.busy) this.changeScene(() => this.toTitle());
      else if (this.film.done && !this.busy) this.toTitle();
    }
    else if (['title', 'players', 'tracks'].includes(this.state)) { if (this.state === 'players' && I.plugged !== this.padsSeen) { this.padsSeen = I.plugged; this.refresh?.(); } this.film.update(dt); this.navigate(I.nav('solo', dt)); }
    else if (this.state === 'handoff') this.playCut?.(dt);
    else if (this.state === 'roster') this.rosterStep(dt); else if (this.state === 'podium') { this.podiumStep(dt); this.navigate(I.nav('solo', dt)); } else if (this.state === 'race') this.raceStep(dt); else if (this.state === 'results') { this.session?.update(dt, []); this.navigate(I.nav('solo', dt)); }
    this.ui.classList.toggle('touching', this.input.touch.on); this.ui.classList.toggle('touch', this.input.touch.on && this.state === 'race' && !this.paused && this.players.length === 1); this.ui.classList.toggle('moves', !!this.session?.race.useMoves); this.ui.classList.toggle('canmove', !!this.huds?.[0]?.last.sig); I.flush(); if (this.state !== 'results' && this.state !== 'handoff') this.hudLayer.style.display = '';
    const v = this.state === 'roster' || this.state === 'podium' ? this.film.yard.views(dt) : this.session && (this.state === 'race' || this.state === 'results' || this.state === 'handoff') ? this.session.views(dt) : this.film?.now ? this.film.views() : null; if (v) this.pipe.render(v, dt);
  }

  setAuto(a) { this.auto = { ...a, slow: 0, n: 0 }; save('autoq', a); }

  /** Drop picture quality if this machine can't keep up. */
  watch(ms) { if (this.settings.quality !== 'auto' || this.busy || document.hidden || this.state !== 'race' || this.paused) return; const A = this.auto; A.n++; if (ms > 24) A.slow++; if (A.n >= 240) { if (A.slow > 130 && A.q !== 'low') { this.setAuto(dropQuality(A)); this.pipe.setQuality(this.auto.q); } else A.n = A.slow = 0; } }
}
void esc;
