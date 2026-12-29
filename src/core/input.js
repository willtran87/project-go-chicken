// Keyboard halves, gamepads and touch, all boiled down to the same few controls.
const KEYS = {
  wasd: { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'], hop: ['Space', 'ShiftLeft'], item: ['KeyE', 'KeyF'], back: ['KeyQ'], ok: ['Space', 'KeyE'], cancel: ['KeyQ', 'Escape'] },
  arrows: { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], d: ['ArrowDown'], hop: ['ShiftRight', 'Numpad0', 'Period'], item: ['Enter', 'Slash', 'NumpadEnter'], back: ['Comma', 'ControlRight'], ok: ['Enter', 'NumpadEnter', 'ShiftRight'], cancel: ['Backspace', 'Escape'] },
};
KEYS.solo = { l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], hop: ['Space', 'ShiftLeft', 'ShiftRight'], item: ['KeyE', 'Enter', 'KeyX', 'KeyF'], back: ['KeyQ', 'KeyC'], ok: ['Enter', 'Space', 'NumpadEnter'], cancel: ['Escape', 'Backspace'] };
export const DEVICE = { solo: 'Keyboard or gamepad', wasd: 'Keyboard: W A S D', arrows: 'Keyboard: arrows', pad0: 'Gamepad 1', pad1: 'Gamepad 2', pad2: 'Gamepad 3', pad3: 'Gamepad 4' };

const dead = (v, d = 0.18) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));

export class Input {
  constructor(settings) {
    this.settings = settings; this.down = new Set(); this.hit = new Set(); this.pads = []; this.rep = {}; this.touch = { on: false, steer: 0, hop: false, hopP: false, itemP: false, brake: false, tapOk: false }; this.used = 'keys'; this.anyP = false;
    addEventListener('keydown', (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', 'Slash', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) { this.down.add(e.code); this.hit.add(e.code); this.anyP = true; } this.used = 'keys';
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.down.clear());
    addEventListener('pointerdown', () => { this.anyP = true; });
  }

  /** Once a frame, before anything reads the controls. */
  poll() {
    const g = navigator.getGamepads?.() ?? [];
    let n = 0;
    for (const p of g) {
      if (!p || !p.connected || n > 3) continue;
      const was = this.pads[n]?.b ?? [], b = p.buttons.map((x) => x.pressed || x.value > 0.5);
      this.pads[n] = { p, b, e: b.map((x, i) => x && !was[i]), x: dead(p.axes[0] ?? 0) || (b[14] ? -1 : 0) + (b[15] ? 1 : 0), y: dead(p.axes[1] ?? 0, 0.4) || (b[12] ? -1 : 0) + (b[13] ? 1 : 0), rt: Math.max(p.buttons[7]?.value ?? 0, b[0] ? 1 : 0), lt: Math.max(p.buttons[6]?.value ?? 0, b[1] ? 1 : 0) };
      if (this.pads[n].e.some(Boolean)) { this.used = 'pad'; this.anyP = true; }
      n++;
    }
    this.pads.length = n;
  }

  /** Forget this frame's presses. */
  flush() { this.hit.clear(); this.anyP = false; this.touch.hopP = this.touch.itemP = this.touch.pauseP = false; }

  key(set, name, edge) { return KEYS[set][name].some((k) => (edge ? this.hit : this.down).has(k)); }

  /** Racing controls for one device. */
  drive(dev) {
    const o = { steer: 0, go: 0, goP: false, brake: 0, hop: false, hopP: false, itemP: false, back: false, pauseP: this.hit.has('Escape') || this.hit.has('KeyP') };
    const k = KEYS[dev];
    if (k) { o.steer = (this.key(dev, 'r') ? 1 : 0) - (this.key(dev, 'l') ? 1 : 0); o.go = this.key(dev, 'u') ? 1 : 0; o.goP = this.key(dev, 'u', true); o.brake = this.key(dev, 'd') ? 1 : 0; o.hop = this.key(dev, 'hop'); o.hopP = this.key(dev, 'hop', true); o.itemP = this.key(dev, 'item', true); o.back = this.key(dev, 'back'); }
    const pads = dev === 'solo' ? this.pads : dev.startsWith('pad') ? [this.pads[+dev[3]]].filter(Boolean) : [];
    for (const g of pads) {
      if (g.x) o.steer = Math.sign(g.x) * Math.abs(g.x) ** 1.35;
      o.go = Math.max(o.go, g.rt); o.brake = Math.max(o.brake, g.lt); o.goP ||= g.e[0] || g.e[7]; o.hop ||= g.b[5] || g.b[2]; o.hopP ||= g.e[5] || g.e[2]; o.itemP ||= g.e[4] || g.e[3]; o.back ||= g.b[11] || g.b[10]; o.pauseP ||= g.e[9];
    }
    if (dev === 'solo' && this.touch.on) { const t = this.touch; o.steer = o.steer || t.steer; o.go = Math.max(o.go, t.brake ? 0 : 1); o.brake ||= t.brake ? 1 : 0; o.hop ||= t.hop; o.hopP ||= t.hopP; o.itemP ||= t.itemP; o.pauseP ||= t.pauseP; }
    if (this.settings.autorun && !o.brake) o.go = 1;
    return o;
  }

  /** Menu controls for one device, or for everybody with no argument. */
  nav(dev = 'solo', dt = 1 / 60) {
    const o = { x: 0, y: 0, ok: false, cancel: false, start: false }, k = KEYS[dev];
    let hx = 0, hy = 0, nx = false, ny = false; // nx, ny: pressed anew, even if the last press was never seen released
    const on = (n) => (this.key(dev, n) || this.key(dev, n, true) ? 1 : 0); // a tap shorter than a frame still counts
    if (k) { hx = on('r') - on('l'); hy = on('d') - on('u'); nx = this.key(dev, 'l', true) || this.key(dev, 'r', true); ny = this.key(dev, 'u', true) || this.key(dev, 'd', true); o.ok = this.key(dev, 'ok', true); o.cancel = this.key(dev, 'cancel', true); }
    const pads = dev === 'solo' ? this.pads : dev.startsWith('pad') ? [this.pads[+dev[3]]].filter(Boolean) : [];
    for (const g of pads) { hx ||= Math.abs(g.x) > 0.5 ? Math.sign(g.x) : 0; hy ||= Math.abs(g.y) > 0.5 ? Math.sign(g.y) : 0; o.ok ||= g.e[0]; o.cancel ||= g.e[1]; o.start ||= g.e[9]; }
    const r = (this.rep[dev] ??= { x: 0, y: 0, t: 0 }); // hold to repeat
    if (nx || ny || hx !== r.x || hy !== r.y) { o.x = nx || hx !== r.x ? hx : 0; o.y = ny || hy !== r.y ? hy : 0; r.x = hx; r.y = hy; r.t = 0.38; }
    else if ((hx || hy) && (r.t -= dt) <= 0) { o.x = hx; o.y = hy; r.t = 0.13; }
    return o;
  }

  rumble(dev, strong, weak, ms) { if (this.settings.rumble === false) return; const g = dev === 'solo' ? this.pads[0] : this.pads[+dev[3]]; if (dev === 'solo' && this.used !== 'pad') return; g?.p.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {}); }

  /** Pads first; the keyboard fills in, split in half when two people need it. Returns null if there aren't enough. */
  assign(n) {
    if (n === 1) return ['solo'];
    const g = this.pads.length, kb = g >= n ? 0 : Math.min(2, n - g);
    if (g + kb < n) return null;
    return [...(kb === 1 ? ['wasd'] : kb === 2 ? ['wasd', 'arrows'] : []), ...Array.from({ length: n - kb }, (_, i) => 'pad' + i)];
  }
}
