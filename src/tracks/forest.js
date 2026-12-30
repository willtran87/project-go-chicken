// Foxwood Hollow: do not follow the lights.
const dirt = { w: 7, sh: 4 };
const brink = { w: 6.6, sh: 0.8, l: 'fall', r: 'fall', bridge: true, surf: 1 };
export default {
  id: 'forest', name: 'Foxwood Hollow', tag: 'The house has legs', laps: 3, difficulty: 3, theme: 'forest', music: 'forest',
  main: [
    [0, 0, 0, { ...dirt, w: 8 }], [0, 0, 56, { ...dirt, w: 7.6 }], [-10, 2, 108, dirt], [-44, 5, 142, { ...dirt, b: 6 }], [-92, 7, 146, dirt], [-132, 5, 122, { w: 7, sh: 1.2, b: 6 }],
    [-142, 3, 78, { ...dirt, w: 6.6, sh: 1.2 }], [-140, 2, 30, dirt], [-118, 3, -8, { ...dirt, b: 5 }], [-82, 7, -18, brink], [-48, 9, -15, brink], [-34, 6.7, -34, { ...dirt, b: -6 }],
    [-46, 3.2, -66, { ...dirt, b: -7 }], [-80, 2, -80, dirt], [-122, 1, -94, { ...dirt, b: 7 }], [-126, 0, -134, { ...dirt, b: 8 }], [-86, 0, -154, dirt], [-34, 1, -150, dirt], [6, 1, -126, { ...dirt, b: 7 }], [10, 0.4, -80, dirt], [0, 0, -36, { ...dirt, w: 8 }],
  ],
  branches: [
    { name: 'mushrooms', ai: 0.35, mouth: 26, points: [
      [-52, 5.6, 144, { w: 4.5, sh: 1.6 }], [-74, 6, 138, { w: 4.5, sh: 1 }], [-90, 5.4, 122, { w: 4, sh: 0.6, l: 'fall', r: 'fall' }], [-97, 5, 113, { w: 4.4, sh: 0.6, gap: true }], [-107, 4.6, 98, { w: 4.4, sh: 0.6, l: 'fall', r: 'fall' }], [-115, 4.4, 86.4, { w: 4.4, sh: 0.6, gap: true }],
      [-121.5, 3.4, 70, { w: 4.6, sh: 1 }], [-130, 2.4, 50, { w: 4.6, sh: 1.5 }], [-137.5, 2.1, 30, { w: 4.6, sh: 1.5 }]] },
  ],
  zones: [
    { t: 'boost', at: 0, ds: 32, d: 0, w: 3 }, { t: 'boost', at: 6, ds: 34, d: 0, w: 3 }, { t: 'mud', at: 4, ds: 20, len: 13, d: -3, w: 3.4, round: true }, { t: 'mud', at: 13, ds: 16, len: 12, d: 3, w: 3.4, round: true },
    { t: 'bounce', path: 1, at: 2, ds: 2, len: 8, w: 4.4, h: 15 }, { t: 'bounce', path: 1, at: 4, ds: 0, len: 8.4, w: 4.4, h: 16 },
    { t: 'ramp', at: 10, ds: 9, len: 10, w: 6.6, h: 2.0 }, { t: 'boost', at: 12, ds: 20, d: -3 }, { t: 'boost', at: 16, ds: 2, d: 0, w: 3 }, { t: 'boost', at: 19, ds: 0, d: 3 },
  ],
  boxes: [{ at: 1, ds: 20 }, { at: 5, ds: 14 }, { at: 7, ds: 10 }, { at: 11, ds: 24 }, { at: 15, ds: 14 }, { at: 18, ds: 14 }, { path: 1, at: 6, ds: 0, n: 2 }],
  corn: [{ at: 0, ds: 10, d: -4, n: 7 }, { at: 2, ds: 16, d: -4, sweep: 2, n: 8 }, { at: 6, ds: 8, d: 3, sweep: -6, n: 8 }, { path: 1, at: 3, ds: 0, d: 0, n: 5, lift: 5 }, { path: 1, at: 5, ds: 2, d: 0, n: 5, lift: 5 }, { at: 9, ds: 2, d: 3, n: 8 },
    { at: 14, ds: 4, d: 4, sweep: 1, n: 8 }, { at: 16, ds: -5, d: 4, sweep: -8, n: 8 }, { at: 19, ds: 14, d: -4, n: 7 }],
  hazards: [
    { t: 'stomp', kind: 'hut', clearLift: 0.28, at: 16, ds: 30, d: 3.4, r: 4.2, period: 4.8 }, { t: 'stomp', kind: 'hut', clearLift: 0.28, at: 16, ds: 41, d: -3.4, r: 4.2, period: 4.8, phase: 0.5 },
    { t: 'patrol', kind: 'jack', at: 13, ds: 34, dc: 0, span: 4.4, period: 5, r: 1.9 }, { t: 'patrol', kind: 'jack', at: 13, ds: 6, dc: 0, span: 4.4, period: 6, phase: 0.5, r: 1.9 },
    { t: 'post', kind: 'grave', at: 4, ds: 8, d: 3.8, r: 1.6 }, { t: 'post', kind: 'grave', at: 4, ds: 36, d: 3.4, r: 1.6 }, { t: 'post', kind: 'grave', at: 5, ds: 5, d: -3.4, r: 1.6 },
  ],
};
