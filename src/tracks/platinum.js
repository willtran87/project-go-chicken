import { Path, clamp } from '../race/path.js';

// Local course coordinates are shared by the race rules, cameras and scenery.
export const ARC = 180,
  GAP = 150,
  LEG = ARC + GAP;
export const CHUTE = 115,
  DROP = 1250,
  EDGE = 11,
  CIRCUIT = 1150;
export const BUMPERS = [
  [-6, 62],
  [6, 108],
  [-3, 162],
  [5, 264],
  [-6, 303],
  [3, 345],
  [-6, 461],
  [6, 518],
  [-4, 577],
  [6, 695],
  [-6, 737],
  [3, 803],
  [-5, 912],
  [5, 962],
  [-5, 1016],
  [6, 1063],
];
export const KICKERS = [208, 393, 627, 853, 1100];
// Ball centres cross the paddle at the same angle as its resting face.
export const FLIP_ANGLE = 0.21, PIVOT = 11.7, ARM_ZONE = 22;
export const paddleLine = (s, d) => s - (PIVOT - Math.abs(d)) * Math.tan(FLIP_ANGLE);
// A real closed road. Normalise the centreline once so all five paddle
// approaches, the finish stripe and the lap clock use the same distances.
const controls = [
  [0, 0, 0], [0, 0, 90], [24, 5, 152], [95, 11, 174],
  [165, 11, 161], [203, 6, 117], [182, 1, 71], [110, 0, 48],
  [88, -3, 5], [124, -7, -36], [205, -6, -65], [233, 2, -119],
  [201, 7, -169], [118, 12, -173], [66, 6, -138], [12, 0, -91],
];
const scale = CIRCUIT / new Path(controls, true).len;
const road = controls.map(([x, y, z]) => [x * scale, y * scale, z * scale, { w: 12.4, sh: 0 }]);
export const circuit = new Path(road, true);
const camber = circuit.blur(circuit.k, 13);
export const bend = (s) => clamp(-circuit.val(camber, s) * 9, -0.28, 0.28);
// A shallow canyon flight followed by a circular pull-over into the final drop.
const pitch = 0.28,
  radius = 100;
export const diveStart = DROP - CHUTE - (Math.PI / 2 - pitch) * radius;
export const incline = (s) => Math.max(pitch, Math.min(Math.PI / 2, pitch + (s - diveStart) / radius));
export const altitude = (s) =>
  s < diveStart
    ? CHUTE + radius * Math.cos(pitch) + (diveStart - s) * Math.sin(pitch)
    : s < DROP - CHUTE
      ? CHUTE + radius * Math.cos(incline(s))
      : DROP - s;
export const forward = (s) => radius * (Math.sin(incline(s)) - 1) + Math.min(s - diveStart, 0) * Math.cos(pitch);
export const nest = (time) => 7 * Math.sin(time * 0.74);
export const gust = (s) => (s < 305 || s > 1000 ? 0 : Math.sin(((s - 305) * Math.PI) / 139) * 4.4);
export const tide = (time) => Math.cos((time * Math.PI) / 5);
export const courses = [
  [
    'orbit',
    'One Small Flap',
    'Moon hopping',
    'Slingshot across three moons',
    'Hop on the striped launch pad. Tap again in space to fire your jets. Fly through the high pink ring to recharge your jets!',
    LEG * 3,
    'forest',
    3,
  ],
  [
    'fall',
    'Free-Range Fall',
    'Wingsuit',
    'Bank through the cliffs, then land on the barge',
    'Hold Hop to lift. Release to dive for speed. Bank through the canyon, then tap Hop below 115 m to open your chute.',
    DROP,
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
    'Pinball circuit · 2 laps',
    'Race two laps through the neon hills',
    'Run inside your ball. Bounce off bumpers and let the paddles fling you forward. Tap Hop on the stripes for a power launch!',
    CIRCUIT,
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
  recordId: { fall: 'fall.wingsuit', multibawk: 'multibawk.circuit' }[id],
  laps: id === 'multibawk' ? 2 : 1,
  circuit: id === 'multibawk',
  main: id === 'multibawk' ? road : [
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
      const lift = i < 5 ? 4.2 : 0;
      gate(a + 23, sign * 6, lift, 5.1);
      row(a + 40, sign * 6, lift);
      hazard(i === 2 || i === 3 ? 'storm' : 'balloon', a + 84, sign * 2.5, 1, 3.6, 2);
      gate(a + 128, -sign * 7, -lift, 5);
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
    for (const [i, s] of [15, 115, 228, 315, 421, 536, 655, 759, 884, 980].entries()) {
      row(s, i % 2 ? -5 : 5);
    }
  }
  return { gates, obstacles, loot };
}

export const obstacleD = (o, time) => o.d + o.sway * Math.sin(time * 1.4 + o.s);
export const obstacleH = (o, time) => o.h + (o.kind === 'jelly' ? Math.sin(time * 2 + o.d) : 0);
