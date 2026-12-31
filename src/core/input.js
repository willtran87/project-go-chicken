// Keyboard halves, gamepads and touch, all boiled down to the same few controls. Which key does what is in controls.js.
import { refused } from './controls.js';

const dead = (v, d = 0.18) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));

/** How far one button or stick direction is pushed, 0 to 1. */
const push = (g, c) => { const i = parseInt(c.slice(1), 10); if (c[0] === 'b') { const b = g.p.buttons[i]; return b ? b.value || (b.pressed ? 1 : 0) : 0; } return Math.max(0, (g.a[i] ?? 0) * (c.endsWith('-') ? -1 : 1)); };
const most = (g, codes) => Math.max(...codes.map((c) => push(g, c)));
const on = (g, codes) => codes.some((c) => (c[0] === 'b' ? g.b[parseInt(c.slice(1), 10)] : push(g, c) > 0.5));
const fresh = (g, codes) => codes.some((c) => (c[0] === 'b' ? g.e[parseInt(c.slice(1), 10)] : push(g, c) > 0.5 && push({ ...g, a: g.was }, c) <= 0.5));

/** What stands in for a gamepad that has come unplugged: nothing pressed, nothing pushed. */
const GONE = { p: { buttons: [], axes: [] }, b: [], e: [], a: [], was: [], x: 0, y: 0 };

export class Input {
  constructor(settings, controls) {
    this.settings = settings; this.controls = controls; this.rest = null; this.down = new Set(); this.hit = new Set(); this.pads = []; this.rep = {}; this.touch = { on: false, steer: 0, hop: false, hopP: false, item: false, itemP: false, flip: false, moveP: false, brake: false, tapOk: false }; this.used = 'keys'; this.anyP = false;
    addEventListener('keydown', (e) => {
      if (e.target?.tagName === 'INPUT') return;
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey && !refused(e.code); // leave the browser its own shortcuts
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', 'Slash', 'Tab'].includes(e.code) || (plain && (this.rest || controls.used(e.code)))) e.preventDefault();
      if (!e.repeat) { this.down.add(e.code); this.hit.add(e.code); this.anyP = true; } this.used = 'keys'; if (plain && controls.used(e.code)) this.untouch();
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    addEventListener('pointerdown', () => { this.anyP = true; });
  }

  /** Somebody has picked up a real control, so stop running for them. The next touch turns it back on. */
  untouch() { Object.assign(this.touch, { on: false, steer: 0, hop: false, brake: false }); }
  /** Running without a run button: there is nothing to press at the start but hop. */
  get auto() { return this.touch.on || this.settings.autorun; }
  /** How many gamepads are plugged in right now. */
  get plugged() { return this.pads.filter((g) => !g.gone).length; }

  /** Once a frame, before anything reads the controls. */
  poll() {
    // A gamepad keeps its place. If one drops out it leaves a gap, or the next player's would start driving its bird.
    const live = [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected), place = (p) => this.pads.findIndex((g) => g.index === p.index);
    for (const p of live) if (place(p) < 0) { const gap = this.pads.findIndex((g) => g.gone && !live.some((q) => q.index === g.index)); if (gap >= 0) this.pads[gap].index = p.index; else if (this.pads.length < 4) this.pads.push({ ...GONE, index: p.index }); }
    this.pads.forEach((g, n) => { if (!g.gone && !live.some((p) => p.index === g.index)) this.pads[n] = { ...GONE, index: g.index, gone: 'new', led: this.used === 'pad' }; });
    for (const p of live) {
      const n = place(p); if (n < 0) continue;
      const old = this.pads[n], was = old?.b ?? [], b = p.buttons.map((x) => x.pressed || x.value > 0.5);
      this.pads[n] = { p, index: p.index, b, e: b.map((x, i) => x && !was[i]), a: p.axes.map((v) => dead(v)), was: old?.a ?? [], x: dead(p.axes[0] ?? 0) || (b[14] ? -1 : 0) + (b[15] ? 1 : 0), y: dead(p.axes[1] ?? 0, 0.4) || (b[12] ? -1 : 0) + (b[13] ? 1 : 0) };
      if (this.pads[n].e.some(Boolean)) { this.used = 'pad'; this.anyP = true; this.untouch(); }
    }
    if (this.used === 'pad' && this.pads.length && !this.plugged) this.used = 'keys';
  }

  /** Has a gamepad one of these players was using just come unplugged? Says so once. */
  lost(devs) {
    const n = this.pads.findIndex((g, i) => g.gone === 'new' && (devs.includes('pad' + i) || (devs[0] === 'solo' && g.led)));
    if (n < 0) return null; this.pads[n].gone = 'told'; return devs[0] === 'solo' ? 'Your gamepad' : this.label('pad' + n);
  }

  /** Forget this frame's presses. */
  flush() { this.hit.clear(); this.anyP = false; this.touch.hopP = this.touch.itemP = this.touch.moveP = this.touch.pauseP = false; }

  any(keys, edge) { return keys.some((k) => (edge ? this.hit : this.down).has(k)); }

  /** What to call a device: "Keyboard: W A S D". */
  label(dev) { return dev === 'solo' ? 'Keyboard or gamepad' : dev.startsWith('pad') ? `Gamepad ${+dev[3] + 1}` : `Keyboard: ${this.controls.dirs(dev)}`; }

  // ---- for the controls screen: listen for the next thing anybody presses
  listen() { this.hit.clear(); this.rest = this.pads.map((g) => [...g.p.axes]); }
  deaf() { this.rest = null; }
  /** The key, or with `pad` the button or stick, pressed since listen(). 'stop' for Esc, Start, or B when a key is wanted. */
  heard(pad) {
    if (this.hit.has('Escape') || this.pads.some((g) => g.e[9] || (!pad && g.e[1]))) return 'stop';
    if (!pad) return [...this.hit][0] ?? null;
    for (const [n, g] of this.pads.entries()) {
      const b = g.e.indexOf(true); if (b >= 0) return 'b' + b;
      const rest = (this.rest[n] ??= [...g.p.axes]), a = g.p.axes.findIndex((v, i) => Math.abs(v) > 0.6 && Math.abs(v - rest[i]) > 0.5); if (a >= 0) return `a${a}${g.p.axes[a] < 0 ? '-' : '+'}`; // some triggers rest at -1
    }
    return null;
  }
  held(code) { return this.down.has(code) || this.pads.some((g) => /^[ab]\d/.test(code) && push(g, code) > 0.2); }

  /** Racing controls for one device, with the choices of player `who`. */
  drive(dev, who = 0) {
    const C = this.controls, k = C.sets[dev], o = { steer: 0, go: 0, goP: false, brake: 0, hop: false, hopP: false, itemP: false, itemHold: false, moveP: false, back: false, flip: false, pauseP: this.hit.has('Escape') || (this.hit.has('KeyP') && !C.bound(dev === 'solo' ? 'solo' : 'wasd', 'KeyP')) };
    if (k) { o.steer = (this.any(k.r) ? 1 : 0) - (this.any(k.l) ? 1 : 0); o.go = this.any(k.u) ? 1 : 0; o.goP = this.any(k.u, true); o.brake = this.any(k.d) ? 1 : 0; o.hop = this.any(k.hop); o.hopP = this.any(k.hop, true); o.itemP = this.any(k.item, true); o.itemHold = this.any(k.item); o.moveP = this.any(k.move, true); o.back = this.any(k.back); }
    const pads = dev === 'solo' ? this.pads : dev.startsWith('pad') ? [this.pads[+dev[3]]].filter(Boolean) : [], P = C.sets['p' + who];
    for (const g of pads) {
      const x = most(g, P.r) - most(g, P.l); if (x) o.steer = Math.sign(x) * Math.abs(x) ** 1.35;
      o.go = Math.max(o.go, most(g, P.u)); o.brake = Math.max(o.brake, most(g, P.d)); o.goP ||= fresh(g, P.u); o.hop ||= on(g, P.hop); o.hopP ||= fresh(g, P.hop); o.itemP ||= fresh(g, P.item); o.itemHold ||= on(g, P.item); o.moveP ||= fresh(g, P.move); o.back ||= on(g, P.back); o.pauseP ||= g.e[9];
    }
    o.push = o.go; // what was really pressed: this times the flying start
    if (dev === 'solo' && this.touch.on) { const t = this.touch; o.steer = o.steer || t.steer; o.go = Math.max(o.go, t.brake ? 0 : 1); o.brake ||= t.brake ? 1 : 0; o.hop ||= t.hop; o.hopP ||= t.hopP; o.itemP ||= t.itemP; o.itemHold ||= t.item; o.flip = t.flip; o.moveP ||= t.moveP; o.pauseP ||= t.pauseP; }
    if (this.settings.autorun && !o.brake) o.go = 1;
    if (this.settings.autorun || (dev === 'solo' && this.touch.on)) { o.push = Math.max(o.push, o.hop ? 1 : 0); o.goP ||= o.hopP; }
    return o;
  }

  /** Menu controls for one device, or for everybody with no argument. */
  nav(dev = 'solo', dt = 1 / 60) {
    const o = { x: 0, y: 0, ok: false, cancel: false, start: false }, k = !dev.startsWith('pad');
    let hx = 0, hy = 0, nx = false, ny = false; // nx, ny: pressed anew, even if the last press was never seen released
    const key = (n, edge) => this.any(this.controls.menu(dev, n), edge), held = (n) => (key(n) || key(n, true) ? 1 : 0); // a tap shorter than a frame still counts
    if (k) { hx = held('r') - held('l'); hy = held('d') - held('u'); nx = key('l', true) || key('r', true); ny = key('u', true) || key('d', true); o.ok = key('ok', true); o.cancel = key('cancel', true); }
    const pads = dev === 'solo' ? this.pads : dev.startsWith('pad') ? [this.pads[+dev[3]]].filter(Boolean) : [];
    for (const g of pads) { hx ||= Math.abs(g.x) > 0.5 ? Math.sign(g.x) : 0; hy ||= Math.abs(g.y) > 0.5 ? Math.sign(g.y) : 0; o.ok ||= g.e[0]; o.cancel ||= g.e[1]; o.start ||= g.e[9]; }
    const r = (this.rep[dev] ??= { x: 0, y: 0, t: 0 }); // hold to repeat
    if (nx || ny || hx !== r.x || hy !== r.y) { o.x = nx || hx !== r.x ? hx : 0; o.y = ny || hy !== r.y ? hy : 0; r.x = hx; r.y = hy; r.t = 0.38; }
    else if ((hx || hy) && (r.t -= dt) <= 0) { o.x = hx; o.y = hy; r.t = 0.13; }
    return o;
  }

  rumble(dev, strong, weak, ms) { if (this.settings.rumble === false) return; const g = dev === 'solo' ? this.pads.find((x) => !x.gone) : this.pads[+dev[3]]; if (dev === 'solo' && this.used !== 'pad') return; g?.p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); }

  /** Pads first; the keyboard fills in, split in half when two people need it. Returns null if there aren't enough. */
  assign(n) {
    this.pads = this.pads.filter((g) => !g.gone); // nobody is racing yet, so close any gaps
    if (n === 1) return ['solo'];
    const g = this.pads.length, kb = g >= n ? 0 : Math.min(2, n - g);
    if (g + kb < n) return null;
    return [...(kb === 1 ? ['wasd'] : kb === 2 ? ['wasd', 'arrows'] : []), ...Array.from({ length: n - kb }, (_, i) => 'pad' + i)];
  }
}
