// Who presses what: the usual controls, each player's own changes, and a name for every key and button.
// Keys are KeyboardEvent codes. On a gamepad 'b5' is button 5, and 'a0-' is axis 0 pushed left or up.
export const ACTIONS = { u: 'Run', d: 'Brake', l: 'Steer left', r: 'Steer right', hop: 'Hop, slide and flap', item: 'Use item', move: 'Signature move', back: 'Look back, reverse throw' };

const PAD = { u: ['b0', 'b7'], d: ['b1', 'b6'], l: ['a0-', 'b14'], r: ['a0+', 'b15'], hop: ['b2', 'b5'], item: ['b3'], move: ['b4'], back: ['b10', 'b11'] };
const USUAL = {
  solo: { u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], hop: ['Space', 'ShiftLeft', 'ShiftRight'], item: ['KeyE', 'Enter', 'KeyX', 'KeyF'], move: ['KeyR'], back: ['KeyQ', 'KeyC'] },
  wasd: { u: ['KeyW'], d: ['KeyS'], l: ['KeyA'], r: ['KeyD'], hop: ['Space', 'ShiftLeft'], item: ['KeyE', 'KeyF'], move: ['KeyR'], back: ['KeyQ'] },
  arrows: { u: ['ArrowUp'], d: ['ArrowDown'], l: ['ArrowLeft'], r: ['ArrowRight'], hop: ['ShiftRight', 'Numpad0', 'Period'], item: ['Enter', 'Slash', 'NumpadEnter'], move: ['KeyM'], back: ['Comma'] },
  p0: PAD, p1: PAD, p2: PAD, p3: PAD,
};
/** What to try for a control that is newer than somebody's saved choices, if they already use its usual key for something else. */
const SPARE = { key: [...'RMTGVBNYHUJKLIOZ'].map((c) => 'Key' + c), pad: ['b4', 'b3', 'b8', 'b13', 'b12', 'b11', 'b10'] };
/** Menu keys. Someone alone always has these, whatever they race with, so no choice of keys can lock them out. */
const MENU = {
  solo: { l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'], u: ['KeyW', 'ArrowUp'], d: ['KeyS', 'ArrowDown'], ok: ['Enter', 'Space', 'NumpadEnter'], cancel: ['Escape', 'Backspace'] },
  wasd: { l: ['KeyA'], r: ['KeyD'], u: ['KeyW'], d: ['KeyS'], ok: ['Space', 'KeyE'], cancel: ['KeyQ', 'Escape'] },
  arrows: { l: ['ArrowLeft'], r: ['ArrowRight'], u: ['ArrowUp'], d: ['ArrowDown'], ok: ['Enter', 'NumpadEnter', 'ShiftRight'], cancel: ['Backspace', 'Escape'] },
};

/** The sets each player can change, and when each one is in use. */
export const SETS = [[['solo', 'Keyboard, on your own'], ['wasd', 'Keyboard, with others'], ['p0', 'Gamepad']], [['arrows', 'Keyboard'], ['p1', 'Gamepad']], [['p2', 'Gamepad']], [['p3', 'Gamepad']]];
export const isPad = (set) => set[0] === 'p';
/** Keys the browser or the system acts on by itself. Ctrl is the worst: Ctrl and W together close the tab. */
export const refused = (code) => /^(Control|Meta|OS|Alt|F\d|CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Pause|Unidentified|$)/.test(code);

const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backquote: '`', Minus: '-', Equal: '=', PageUp: 'Page Up', PageDown: 'Page Down', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .' };
const BUTTONS = ['A', 'B', 'X', 'Y', 'Left bumper', 'Right bumper', 'Left trigger', 'Right trigger', 'View', 'Start', 'Left stick click', 'Right stick click', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →'], AXES = [['Left stick', '←→'], ['Left stick', '↑↓'], ['Right stick', '←→'], ['Right stick', '↑↓']];
let layout = null; // what is printed on this keyboard, where the browser can say: KeyW is Z on a French one
globalThis.navigator?.keyboard?.getLayoutMap?.().then((m) => { layout = m; }, () => {});

function name(code) {
  const p = /^([ab])(\d+)([+-]?)$/.exec(code);
  if (p) { const i = +p[2]; return p[1] === 'b' ? BUTTONS[i] ?? `Button ${i + 1}` : AXES[i] ? `${AXES[i][0]} ${AXES[i][1][p[3] === '-' ? 0 : 1]}` : `Axis ${i + 1} ${p[3]}`; }
  const k = layout?.get(code); if (k) return k.toUpperCase().length === 1 ? k.toUpperCase() : k;
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), box = (s) => `<kbd${s.length > 1 ? '' : ' class="one"'}>${safe(s)}</kbd>`;
export const plain = (code) => safe(name(code)), kbd = (code) => box(name(code));

export class Controls {
  constructor(saved) {
    const good = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && !refused(x)) : []); this.sets = {};
    for (const [s, acts] of Object.entries(USUAL)) this.sets[s] = Object.fromEntries(Object.keys(acts).map((a) => [a, good(saved?.[s]?.[a])]));
    for (const [s, acts] of Object.entries(USUAL)) {
      const S = this.sets[s]; if (!S.move.length && isPad(s) && S.item.join() === 'b3,b4') S.item = ['b3']; // the left bumper used to be a second item button
      for (const [a, usual] of Object.entries(acts)) if (!S[a].length) { const free = (list) => list.filter((k) => !this.bound(s, k)), own = free(usual); S[a] = own.length ? own : free(SPARE[isPad(s) ? 'pad' : 'key']).slice(0, 1); }
    }
  }

  /** Sets in use at the same time: two people on one keyboard must not share a key. */
  mates(set) { return set === 'wasd' || set === 'arrows' ? ['wasd', 'arrows'] : [set]; }
  bound(set, code) { return this.mates(set).some((s) => Object.values(this.sets[s]).some((k) => k.includes(code))); }
  used(code) { return this.bound('solo', code) || this.bound('wasd', code); }

  /** Give a key to one action. Whoever had it keeps their other keys or, if it was the only one, gets this action's old ones: nothing is ever left without a key. Returns who that was. */
  bind(set, act, code) {
    const old = this.sets[set][act]; let from = null;
    for (const s of this.mates(set)) for (const [a, keys] of Object.entries(this.sets[s])) {
      if (!keys.includes(code) || (s === set && a === act)) continue;
      const left = keys.filter((k) => k !== code); this.sets[s][a] = left.length ? left : old; from = { set: s, act: a };
    }
    this.sets[set][act] = [code]; return from;
  }

  /** Back to the usual controls for one player. If the other half of the keyboard has taken one of those keys, it goes back too, and this returns true. */
  reset(who) {
    for (const [s] of SETS[who]) this.sets[s] = { ...USUAL[s] };
    const a = Object.values(this.sets.wasd).flat(), clash = Object.values(this.sets.arrows).flat().some((k) => a.includes(k));
    if (clash) for (const s of ['wasd', 'arrows']) this.sets[s] = { ...USUAL[s] };
    return clash;
  }

  /** Keys for one menu direction or answer. People sharing a keyboard use their own racing keys, plus the usual ones nobody has taken. */
  menu(set, n) {
    if (set === 'solo') return MENU.solo[n];
    const S = this.sets[set]; return [...(n === 'ok' ? [...S.hop, ...S.item] : n === 'cancel' ? S.back : S[n]), ...MENU[set][n].filter((k) => !this.bound(set, k))];
  }

  /** The four running keys, as on a label: "W A S D". */
  dirs(set) { const S = this.sets[set], k = ['u', 'l', 'd', 'r'].map((a) => S[a][0]); return k.join() === 'ArrowUp,ArrowLeft,ArrowDown,ArrowRight' ? 'arrows' : k.map(plain).join(' '); }
  /** Up to two ways to do something, for the help page. */
  ways(set, act) { return this.sets[set][act].slice(0, 2).map(kbd).join(' or '); }
  steer(set) {
    const { l, r } = this.sets[set], stem = (c) => / [←→↑↓+-]$/.test(name(c)) && name(c).slice(0, -2);
    return [0, 1].filter((i) => l[i] && r[i]).map((i) => (stem(l[i]) && stem(l[i]) === stem(r[i]) ? box(stem(l[i])) : kbd(l[i]) + kbd(r[i]))).join(' or ');
  }
}
