// The Cluckosseum: ten thousand fans, one Golden Egg, no handrails.
const clay = { w: 8, sh: 3 };
const rim = { w: 7.6, sh: 1.0, r: 'fall', surf: 1, bridge: true };
export default {
  id: 'stadium', name: 'The Cluckosseum', tag: 'Ten thousand fans, no handrails', laps: 3, difficulty: 4, theme: 'stadium', music: 'stadium', floor: 0,
  main: [
    [0, 0, 0, { ...clay, w: 9 }], [0, 0, 62, { ...clay, w: 9 }], [12, 0, 98, { ...clay, b: -5 }], [42, 0, 112, { ...clay, b: -6 }], [70, 0, 92, { ...clay, b: -4 }],
    [74, 0.5, 52, clay], [74, 5, 14, { ...clay, w: 7.4, sh: 1, bridge: true, surf: 1 }], [90, 11, -22, { ...rim, b: 4 }], [128, 17, -34, { ...rim, r: 'wall', b: 6 }], [160, 21, -6, { ...rim, r: 'wall', b: 7 }],
    [168, 24, 46, rim], [154, 26, 98, { ...rim, b: 6 }], [112, 27, 138, { ...rim, b: 7 }], [52, 27, 154, rim], [-10, 26, 146, { ...rim, b: 6 }], [-52, 23, 108, { ...rim, b: 6 }],
    [-64, 19, 62, rim], [-64, 15, 26, { ...rim, l: 'fall', gap: true, floor: 0 }], [-63, 0, -10, { ...clay, w: 9 }], [-54, 0, -54, { ...clay, b: -4 }], [-24, 0, -82, { ...clay, b: -6 }], [2, 0, -60, { ...clay, w: 9, b: -3 }],
  ],
  branches: [
    { name: 'high wire', ai: 0.3, mouth: 30, open: 110, points: [
      [167, 23.6, 38, { w: 4, sh: 1, surf: 1, bridge: true }], [160, 25, 72, { w: 4, sh: 0.8, surf: 1, bridge: true, l: 'fall', r: 'fall' }], [128, 28, 96, { w: 3.4, sh: 0.4, surf: 1, bridge: true, l: 'fall', r: 'fall' }], [92, 29, 116, { w: 3.4, sh: 0.4, surf: 1, bridge: true, l: 'fall', r: 'fall' }],
      [60, 28, 142, { w: 4, sh: 0.8, surf: 1, bridge: true }], [36, 27.2, 153, { w: 4, sh: 1, surf: 1, bridge: true }]] },
  ],
  zones: [
    { t: 'boost', at: 0, ds: 36, d: -4 }, { t: 'boost', at: 0, ds: 36, d: 4 }, { t: 'boost', at: 5, ds: 10, d: 0, w: 3.4 }, { t: 'boost', at: 6, ds: 16, d: 0, w: 3 },
    { t: 'boost', at: 10, ds: 10, d: 0, w: 3 }, { t: 'boost', at: 12, ds: 34, d: -3 }, { t: 'boost', at: 15, ds: 12, d: 3 }, { t: 'ramp', at: 16, ds: 24, len: 12, w: 7.6, h: 2.6, boost: true },
    { t: 'boost', at: 21, ds: 10, d: 3 },
  ],
  boxes: [{ at: 1, ds: 4 }, { at: 4, ds: 14 }, { at: 7, ds: 14 }, { at: 11, ds: 6 }, { at: 14, ds: 4 }, { at: 18, ds: 26 }, { path: 1, at: 2, ds: -4, n: 1 }],
  corn: [{ at: 0, ds: 12, d: 0, n: 7 }, { at: 2, ds: 8, d: 5, n: 9 }, { at: 8, ds: 4, d: -4, n: 8 }, { at: 9, ds: 20, d: 3, sweep: -6, n: 8 }, { at: 12, ds: 6, d: -4.5, n: 8 }, { path: 1, at: 2, ds: 2, d: 0, n: 12, gap: 4 }, { at: 17, ds: 4, d: 0, n: 7, gap: 4, lift: 5 }, { at: 19, ds: -9, d: -5, sweep: 2, n: 8 }],
  hazards: [
    ...[0, 1, 2].flatMap((i) => [-5.4, 0, 5.4].filter((d, j) => j !== i).map((d) => ({ t: 'hurdle', kind: 'hurdle', at: 5, ds: -34 + i * 15, d, r: 2.6, height: 1.05 }))),
    { t: 'jet', kind: 'brazier', at: 10, ds: 34, d: 4, r: 3, period: 4, duty: 0.42 }, { t: 'jet', kind: 'brazier', at: 10, ds: 46, d: -4, r: 3, period: 4, phase: 0.5, duty: 0.42 }, { t: 'jet', kind: 'brazier', at: 13, ds: 34, d: 0, r: 3, period: 3.4, duty: 0.45 },
    { t: 'patrol', kind: 'bowl', at: 19, ds: 20, dc: 0, span: 6.4, period: 5, r: 2.2 }, { t: 'patrol', kind: 'bowl', at: 20, ds: 16, dc: 0, span: 6.4, period: 4.4, phase: 0.4, r: 2.2 },
  ],
};
