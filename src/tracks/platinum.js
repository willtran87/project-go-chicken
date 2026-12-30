// Distances are in the local frame of each race. The third coordinate is
// progress, except on the pinball table where it is distance up the table.
export const ARC = 180,
  GAP = 150,
  LEG = ARC + GAP;
export const CHUTE = 115,
  BOARD = 40,
  EDGE = 17;
export const BUMPERS = [
  [-10, 16],
  [10, 16],
  [0, 28],
];
export const nest = (time) => 7 * Math.sin(time * 0.74);
export const gust = (s) => (s < 305 || s > 1000 ? 0 : Math.sin(((s - 305) * Math.PI) / 139) * 4.4);
export const tide = (time) => Math.cos((time * Math.PI) / 5);
export const courses = [
  [
    'orbit',
    'One Small Flap',
    'Moon hopping',
    'Slingshot across three moons',
    'Hop on the striped launch pad. Tap again in space to fire your jets. Take the high pink ring for a bigger boost!',
    LEG * 3,
    'forest',
    3,
  ],
  [
    'fall',
    'Free-Range Fall',
    'Skydive',
    'Stick the landing on a moving barge',
    'Hold Hop to glide and steer. Below 115 m, tap Hop to open your chute. Land in the nest!',
    1250,
    'farm',
    3,
  ],
  [
    'reef',
    'Clucklantis',
    'Deep dive',
    'Ride the tide to the sunken egg',
    'Hold Hop to dive, release to rise. Swim with the glowing arrows. The fish turn before the current does!',
    1240,
    'forest',
    4,
  ],
  [
    'multibawk',
    'Multibawk!',
    'Pinball',
    'Light three bumpers, then hit the yolk',
    'Hold Hop on a paddle, steer to aim, release to fire. Nudge in flight. Hit all three bumpers in any order, then shoot the yolk!',
    400,
    'stadium',
    4,
  ],
].map(([id, name, format, tag, tip, length, music, difficulty]) => ({
  id,
  name,
  format,
  tag,
  tip,
  music,
  difficulty,
  platinum: true,
  laps: 1,
  main: [
    [0, 0, 0],
    [0, 0, length],
  ],
}));

// A shared layout for physics, AI and rendering. d is right, h is height.
export function layoutFor(id) {
  const gates = [],
    obstacles = [],
    loot = [];
  const gate = (s, d, h, size) => gates.push({ s, d, h, size });
  const hazard = (kind, s, d, h, size, sway = 0) => obstacles.push({ kind, s, d, h, size, sway });
  const row = (s, d, h = 0) => {
    for (let i = 0; i < 4; i++) loot.push({ kind: 'corn', s: s + i * 4, d, h });
    for (const side of [-1, 1]) loot.push({ kind: 'box', s: s + 21, d: side * 5, h });
  };
  if (id === 'orbit')
    for (let i = 0; i < 3; i++) {
      const a = i * LEG,
        sign = i === 1 ? -1 : 1;
      row(a + 24, sign * 4);
      hazard('rock', a + 76, -3, 1.1, 1.85, 3);
      hazard('rock', a + 117, 4, 1, 2);
      gates.push({ s: a + 239, d: -sign * 5, h: 1.5, size: 3.9, high: false });
      gates.push({ s: a + 239, d: sign * 4, h: 10, size: 4.5, high: true });
      gate(a + 303, sign * 3, 1.5, 4.2);
      if (i) hazard('rock', a + 266, 1, 1.8, 2.1, 4);
    }
  if (id === 'fall')
    for (let i = 0; i < 6; i++) {
      const a = 40 + i * 176,
        sign = i % 2 ? 1 : -1;
      gate(a + 23, sign * 5, 0, 5);
      row(a + 40, sign * 5);
      hazard(i === 2 || i === 3 ? 'storm' : 'balloon', a + 84, sign * 1.5, 0, 3.6, 2);
      gate(a + 128, -sign * 8, 0, 4.5);
    }
  if (id === 'reef')
    for (let i = 0; i < 9; i++) {
      const a = i * 132,
        sign = i % 2 ? -1 : 1;
      row(a + 16, -sign * 4, 3.5 * sign);
      gate(a + 63, sign * 4, sign * 4, 3.6);
      hazard(i % 3 === 1 ? 'clam' : 'jelly', a + 100, sign * 3, sign * 2.6, 2.25, 3);
      hazard('jelly', a + 103, -sign * 5, -sign * 3.6, 1.7, 2);
    }
  if (id === 'multibawk') {
    for (const side of [-1, 1]) {
      loot.push({ kind: 'box', s: 25, d: side * 12, h: 0 });
      for (let j = 0; j < 4; j++) loot.push({ kind: 'corn', s: 9 + j * 5, d: side * 5, h: 0 });
    }
  }
  return { gates, obstacles, loot };
}

export const obstacleD = (o, time) => o.d + o.sway * Math.sin(time * 1.4 + o.s);
export const obstacleH = (o, time) => o.h + (o.kind === 'jelly' ? Math.sin(time * 2 + o.d) : 0);
