// Sunrise Acres: the home farm at first light.
const road = { w: 7.6, sh: 4.4 };
export default {
  id: 'farm', name: 'Sunrise Acres', tag: 'Mind the windmill', laps: 3, difficulty: 1, theme: 'farm', music: 'farm',
  main: [
    [0, 0, 0, { ...road, w: 8.4 }], [0, 0, 52, { ...road, w: 8.4 }], [5, 1.5, 100, road], [32, 4, 138, { ...road, b: -5 }], [80, 6, 150, { ...road, w: 6.2, sh: 1.2 }],
    [136, 6, 150, { ...road, w: 6.2, sh: 1.2 }], [178, 5.5, 138, { ...road, b: -6 }], [198, 4, 102, { ...road, b: -6 }], [178, 2, 68, road], [184, 0.5, 34, road], [208, 0, 2, { ...road, b: -5 }],
    [192, 0.5, -36, { ...road, b: -6 }], [150, 2.5, -52, road], [128, 3, -51, { ...road, gap: true, water: true }], [109, 2.6, -52, road], [76, 5, -66, road],
    [57.5, 6.4, -83, { w: 7, sh: 1.2 }], [44, 7, -96, { w: 7, sh: 1.2 }], // under the mill
    [6, 5, -122, { ...road, b: -7 }],
    [-32, 2, -106, { ...road, b: -8 }], [-34, 0.8, -70, { ...road, b: -4 }], [-6, 0, -36, { ...road, w: 8.4 }],
  ],
  branches: [
    { name: 'pond', ai: 0.35, points: [
      [0.5, 0.2, 58, { w: 5, sh: 2 }], [9, 1, 80, { w: 5, sh: 2 }], [27, 2.2, 99, { w: 4.6, sh: 0.8 }], [38, 2.8, 108, { w: 4.6, sh: 0.8, gap: true, water: true }],
      [58, 3.6, 126, { w: 5, sh: 1.5 }], [70, 5, 140, { w: 5, sh: 2 }], [88, 6, 149, { w: 4.6, sh: 1.6 }]] },
    { name: 'corn', ai: 0.1, needsBoost: true, open: 90, points: [
      [179, 1.4, 58, { w: 3.6, sh: 1.2 }], [180, 0.8, 36, { w: 3.6, sh: 1.2 }], [183, 0.5, 4, { w: 3.6, sh: 1.2 }], [189, 0.4, -26, { w: 3.6, sh: 1.2 }], [186, 0.6, -42, { w: 4, sh: 2 }]] },
  ],
  zones: [
    { t: 'boost', at: 0, ds: 30, d: -3.6 }, { t: 'boost', at: 0, ds: 30, d: 3.6 },
    { t: 'ramp', path: 1, at: 2, ds: 1, len: 12, w: 4.6, h: 2.6, boost: true },
    { t: 'mud', path: 2, at: 1, ds: -4, len: 62, w: 3.6 },
    { t: 'mud', at: 9, ds: 8, len: 11, d: 3.4, w: 3, round: true }, { t: 'mud', at: 11, ds: 6, len: 12, d: -3, w: 3.2, round: true },
    { t: 'boost', at: 7, ds: 14, d: 0, w: 3 },
    { t: 'ramp', at: 12, ds: 9, len: 12, w: 7.6, h: 2.4, boost: true },
    { t: 'boost', at: 15, ds: 6, d: 3.6 }, { t: 'boost', at: 20, ds: 14, d: -2 },
  ],
  boxes: [{ at: 1, ds: 18 }, { at: 5, ds: 14, n: 4 }, { at: 8, ds: 6 }, { at: 14, ds: 18, n: 4 }, { at: 19, ds: 8 }, { path: 1, at: 4, ds: 4, n: 2 }, { path: 2, at: 3, ds: 0, n: 2 }],
  corn: [{ at: 0, ds: 12, d: 0, n: 5 }, { at: 2, ds: 14, d: 4, sweep: -7, n: 8 }, { at: 4, ds: 29, d: -3, n: 7 }, { at: 4, ds: 23, d: 2.35, n: 6 }, { at: 6, ds: 12, d: 4, n: 6 }, { at: 9, ds: 4, d: -4, sweep: 7, n: 7 },
    { at: 11, ds: 14, d: 4, n: 6 }, { at: 13, ds: 1, d: 0, n: 5, lift: 5.4 }, { path: 1, at: 3, ds: 3, d: 0, n: 6, lift: 5 }, { path: 2, at: 1, ds: 4, d: 0, n: 9 }, { at: 18, ds: 4, d: 4.5, sweep: -3, n: 9 }, { at: 20, ds: 26, d: 3, n: 5 }],
  hazards: [
    { t: 'cross', kind: 'tractor', at: 10, ds: -8, dc: 10.5, span: 15.5, face: -1, period: 13, r: 3.6, tall: 6 },
    { t: 'sails', at: 17, ds: -17, off: 0, hub: 21.4, reach: 20.9, period: 9 },
    { t: 'post', kind: 'hay_round', at: 5, ds: -34, d: -4.2, r: 2.3 }, { t: 'post', kind: 'hay_square', at: 5, ds: -12, d: 4.4, r: 2.1 },
    { t: 'patrol', kind: 'cow', at: 19, ds: 22, dc: 0, span: 5, period: 17, r: 2.3, tall: 8, effect: 'bump' },
  ],
};
