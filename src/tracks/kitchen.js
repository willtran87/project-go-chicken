// Breakfast Rush: a kitchen table at eight in the morning, seen from about chicken height.
const cloth = { w: 7.4, sh: 3.6 };
const edge = { w: 8.2, sh: 1.6, r: 'fall' }; // the table stops here, and so does the road
const books = { ...cloth, sh: 1, bridge: true, surf: 1 };
const pan = { w: 13.4, sh: 1, bare: true, surf: 2, min: 0.35 }; // the pan itself is the floor
const spatula = { w: 6.8, sh: 0.9, bridge: true, surf: 1 };
const deck = { w: 3.4, sh: 0.4, l: 'fall', r: 'fall', bridge: true, surf: 1, water: true };
export default {
  id: 'kitchen', name: 'Breakfast Rush', tag: 'You are not on the menu', laps: 3, difficulty: 2, theme: 'kitchen', music: 'kitchen', floor: 0,
  main: [
    [0, 0, 0, edge], [0, 0, 66, { ...edge, r: 'wall' }], [9, 0, 104, cloth], [38, 0, 128, cloth], [74, 0, 127, cloth],
    // up the cookery books, over the edge, into the frying pan
    [104, 4, 117, books], [134, 9, 104, { ...books, l: 'fall', r: 'fall' }], [157, 9, 84, { ...books, gap: true }],
    [165.5, 0.35, 60, { ...pan, w: 9.2 }], [170, 0.35, 36, pan], [169, 0.35, 21, pan],
    // and out again over the rim on a wooden spatula
    [167, 0.35, 12, spatula], [161.5, 3.1, -2.5, spatula], [147, 0, -18, cloth],
    [114, 0, -24, cloth], [78, 0, -12, cloth], [44, 0, -24, cloth], [46, 0, -62, cloth], [88, 0, -80, cloth], [118, 0, -104, cloth], [98, 0, -136, cloth], [54, 0, -134, cloth], [14, 0, -114, cloth],
    [0.3, 0, -74, edge], [0, 0, -34, edge],
  ],
  branches: [
    { name: 'spoon', ai: 0.4, points: [
      [122, 0, -23.6, { w: 4, sh: 2 }], [106, 0.3, -27, { w: 4, sh: 1.2 }], [92, 3.6, -41, deck], [88, 4.2, -50, { ...deck, gap: true }], [85.6, 4, -57.5, { ...deck, l: 'wall', r: 'wall' }], [87.4, 2.6, -65.5, { w: 3.6, sh: 0.6, bridge: true, surf: 1 }],
      [93, 0.3, -78, { w: 4, sh: 1.5 }], [108, 0, -90, { w: 4, sh: 2 }]] },
  ],
  zones: [
    { t: 'boost', at: 0, ds: 34, d: 0, w: 3 }, { t: 'boost', at: 4, ds: 10, d: 0, w: 3.4 },
    { t: 'ramp', at: 6, ds: 16.5, len: 13, w: 7.4, h: 2.6, boost: true },
    { t: 'oil', at: 8, ds: 5, len: 11, d: -4.4, w: 4, round: true }, { t: 'oil', at: 8, ds: 17, len: 12, d: 7, w: 4.6, round: true },
    { t: 'boost', at: 13, ds: 10, d: 3 }, { t: 'mud', at: 17, ds: 8, len: 13, d: 3, w: 3.6, round: true }, { t: 'boost', at: 20, ds: 12, d: 3.6 }, { t: 'boost', at: 20, ds: 12, d: -3.6 }, { t: 'boost', at: 23, ds: 6, d: -3 },
  ],
  boxes: [{ at: 2, ds: 4 }, { at: 5, ds: 16, n: 4 }, { at: 13, ds: 2 }, { at: 16, ds: 24 }, { at: 21, ds: 6 }, { path: 1, at: 5, ds: -2, n: 2 }],
  corn: [{ at: 0, ds: 14, d: 4, n: 7 }, { at: 3, ds: 0, d: 5, sweep: -2, n: 9 }, { at: 7, ds: 2, d: 0, n: 7, lift: 4.6 }, { at: 8, ds: 5, d: 5, sweep: -0.5, n: 7 }, { at: 11, ds: 2, d: 0, n: 6 }, { at: 14, ds: -19, d: -4, sweep: 8, n: 8 }, { path: 1, at: 2, ds: -6, d: 0, n: 9 },
    { at: 18, ds: 6, d: 0, n: 7 }, { at: 19, ds: 18, d: 4.6, n: 7 }, { at: 22, ds: 7, d: 4, sweep: -2, n: 8 }],
  hazards: [
    { t: 'roll', kind: 'rolling_pin', at: 14, ds: 20, span: 13, period: 7.5, half: 5.2 },
    { t: 'post', kind: 'fried_egg_big', at: 8, ds: 14, d: 1, r: 2.4 }, { t: 'post', kind: 'sugar', at: 2, ds: 16, d: 0, r: 1.4 }, { t: 'post', kind: 'sugar', at: 17, ds: 34, d: -5.6, r: 1.4 }, { t: 'post', kind: 'sugar', at: 17, ds: 44, d: 5.2, r: 1.4 },
    { t: 'jet', kind: 'burner', at: 9, ds: 3, d: 7.5, r: 2.8, period: 4.4, duty: 0.42 }, { t: 'jet', kind: 'burner', at: 9, ds: 3, d: -7, r: 2.8, period: 4.4, phase: 0.5, duty: 0.42 },
    { t: 'stomp', kind: 'fork', clearLift: 0.25, at: 22, ds: 26, d: -2.5, r: 2.6, period: 4.6 }, { t: 'stomp', kind: 'fork', clearLift: 0.25, at: 23, ds: 10, d: 3, r: 2.6, period: 4.6, phase: 0.5 },
  ],
};
