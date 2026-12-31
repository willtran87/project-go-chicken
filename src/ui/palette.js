// The game's own colours. style.css has the same list as variables, and tools/test-palette.mjs
// checks that the two agree and that the interface uses nothing else. Scenery keeps its own colours.
export const PALETTE = {
  ink: '#1d1631', // outlines, text on paper and every dark panel
  night: '#140f26', // page background and shadows
  dusk: '#3b2f63', // the lighter side of a dark panel
  cream: '#fff2d8', // paper, and text on anything dark
  paper: '#ecca8c', // tickets lying on paper
  yolk: '#ffbf2b', // chosen, ready, gold hoops, finish lines and boost
  comb: '#d92c2c', // signs, warnings and the last lap
  ember: '#ff7a52', // comb, but bright enough to read on a dark panel
  teal: '#0e8a86', // the current tab, and a new lap
  aqua: '#5feadb', // the way to go: shortcuts, timing gates and helpful currents
  go: '#8dff6a', // go, and a good landing
  gold: '#ffd84a',
  silver: '#e4e9f2',
  bronze: '#ffa565',
  p0: '#ffbf2b',
  p1: '#35c4c0',
  p2: '#ff6f9f',
  p3: '#9b7bff',
};
