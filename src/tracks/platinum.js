import { Path, clamp } from '../race/path.js';

// Local course coordinates are shared by the race rules, cameras and scenery.
export const ARC = 180,
  GAP = 150,
  LEG = ARC + GAP;
export const CHUTE = 115,
  DROP = 1250,
  FLIGHT = 3 * DROP,
  PEAK = 184,
  REEF = 1240,
  EDGE = 11,
  CIRCUIT = 1150;
/** Where bird `i` lines up for a race: four to a row, behind the line. */
export const gridSpot = (i) => ({ s: -3 - Math.floor(i / 4) * 4, d: ((i % 4) - 1.5) * 3.8 });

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
export const FLIP_ANGLE = 0.21, PIVOT = 11.7, ARM_ZONE = 30;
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
// Three descending turns around the same summit. The last flight rolls
// into a vertical approach, with the deck directly under the lap arches.
const pitch = 0.118,
  radius = 100;
export const diveStart = FLIGHT - CHUTE - (Math.PI / 2 - pitch) * radius;
export const incline = (s) => Math.max(pitch, Math.min(Math.PI / 2, pitch + (s - diveStart) / radius));
export const altitude = (s) =>
  s < diveStart
    ? CHUTE + radius * Math.cos(pitch) + (diveStart - s) * Math.sin(pitch)
    : s < FLIGHT - CHUTE
      ? CHUTE + radius * Math.cos(incline(s))
      : FLIGHT - s;
export const forward = (s) => radius * (Math.sin(incline(s)) - 1) + Math.min(s - diveStart, 0) * Math.cos(pitch);
// Recover the horizontal distance lost in the dive gradually on lap three.
// Match both position and tangent at each crossing.
const circumference = DROP * Math.cos(pitch);
const correction = circumference + forward(2 * DROP);
export function mountainAngle(s) {
  const t = clamp((s - 2 * DROP) / (diveStart - 2 * DROP), 0, 1);
  return 2 * Math.PI * (forward(s) - correction * (1 - t * t * (3 - 2 * t))) / circumference;
}
// The summit is lobed, so the flight line swings in and out as it goes round.
export const ridge = (a) => PEAK + 7 * (Math.cos(3 * a) - 1) + 4 * (1 - Math.cos(5 * a));
export const ridgeSlope = (a) => -21 * Math.sin(3 * a) + 20 * Math.sin(5 * a);
// Each third of the moon circuit turns 45 degrees on the ground and 75 in
// flight. Solve for the two circle centres so their tangents meet exactly.
export const sector = (2 * Math.PI) / 3,
  moonTurn = Math.PI / 4,
  moonRadius = ARC / moonTurn,
  glideRadius = GAP / (sector - moonTurn),
  glideCentre = ((moonRadius - glideRadius) * Math.sin(moonTurn / 2)) / Math.sin(sector / 2),
  moonCentre = glideCentre * Math.cos(sector / 2) - (moonRadius - glideRadius) * Math.cos(moonTurn / 2);
export function moonFrame(s) {
  s = ((s % (3 * LEG)) + 3 * LEG) % (3 * LEG);
  const k = Math.floor(s / LEG),
    u = s - k * LEG,
    flying = u > ARC,
    radius = flying ? glideRadius : moonRadius,
    centre = flying ? glideCentre : moonCentre,
    mid = k * sector + (flying ? sector / 2 : 0),
    angle = mid + (flying ? u - ARC - GAP / 2 : u - ARC / 2) / radius;
  return { k, u, flying, angle, up: centre * Math.cos(mid) + radius * Math.cos(angle), along: centre * Math.sin(mid) + radius * Math.sin(angle) };
}
// One Small Flap swings from side to side as it goes round: a long sweep on
// the first moon, a chicane on the second, a sweep the other way on the third,
// and one banked curve through every flight. Each entry is [middle, reach,
// swing to the right, and whether it swings back past the middle]. All of them
// begin and end dead straight, so pads, landings and the start line are too.
const bends = [
  [74, 66, 24], [250, 68, -30],
  [LEG + 76, 68, 11, true], [LEG + 250, 68, 30],
  [2 * LEG + 74, 66, -24], [2 * LEG + 250, 68, 30],
];
/** How far right the road has swung, how steeply, its curvature (right is
 * positive), and how much road there is in each metre of the course. */
export function weave(s) {
  const length = 3 * LEG;
  s = ((s % length) + length) % length;
  let x = 0, slope = 0, rate = 0;
  for (const [middle, reach, swing, twice] of bends) {
    const t = (s - middle) / reach, u = 1 - t * t;
    if (u <= 0) continue;
    if (twice) {
      const a = swing / 0.238;
      x += a * t * u ** 3;
      slope += (a * u * u * (1 - 7 * t * t)) / reach;
      rate += (a * u * t * (42 * t * t - 18)) / reach ** 2;
    } else {
      x += swing * u ** 3;
      slope += (-6 * swing * t * u * u) / reach;
      rate += (-6 * swing * u * (1 - 5 * t * t)) / reach ** 2;
    }
  }
  const stretch = Math.hypot(1, slope);
  return { x, slope, k: rate / stretch ** 3, stretch };
}
/** Where a bird is on the little course map. The moons are seen from the
 * side, because that loop stands upright; every other course from above. */
export function planAt(id, s, d = 0) {
  if (id === 'orbit') {
    // Swings to the right lean in toward the middle of the map.
    const { angle, up, along } = moonFrame(s), { x, slope } = weave(s);
    const ahead = Math.atan2(-Math.cos(angle), -Math.sin(angle)), yaw = ahead - Math.atan(slope);
    return { x: -along - x * Math.cos(ahead) - d * Math.cos(yaw), z: up + x * Math.sin(ahead) + d * Math.sin(yaw), yaw };
  }
  if (id === 'fall') {
    const a = mountainAngle(s), r = ridge(a), yaw = a - Math.atan2(ridgeSlope(a), r);
    return { x: PEAK - r * Math.cos(a) - d * Math.cos(yaw), z: r * Math.sin(a) + d * Math.sin(yaw), yaw };
  }
  if (id === 'reef') {
    const a = (2 * Math.PI * s) / REEF, r = REEF / (2 * Math.PI);
    return { x: r - (r + d) * Math.cos(a), z: (r + d) * Math.sin(a), yaw: a };
  }
  return circuit.pos(s, d);
}
// Everyone sets off from a pier on the summit. Its edge is this far past the line.
export const PIER = 5;
export const nest = (time) => 7 * Math.sin(time * 0.74);
// Three complete gust cycles keep one side from getting a free ride each lap.
export const gust = (s) => (s < 305 || s > 1000 ? 0 : Math.sin(((s - 305) * 6 * Math.PI) / 695) * 4.4);
const tideRate = Math.PI / 5;
export const tide = (time) => Math.cos(time * tideRate);
// Integral of the tide, so drifting foam slows to a stop before it reverses.
export const tideOffset = (time) => Math.sin(time * tideRate) / tideRate;
const laps = 3;
export const courses = [
  [
    'orbit',
    'One Small Flap',
    'Moon hopping',
    'Cross all three moons on every lap',
    'Cut inside the bends and hop the rocks. Hop on the striped pad, then tap again in space to fire your jets. The high pink ring recharges them!',
    LEG * 3,
    'neon',
    3,
  ],
  [
    'fall',
    'Free-Range Fall',
    'Wingsuit',
    'Circle the mountain twice, then land on lap three',
    'Hold Hop to lift. Release to dive for speed. Fly through both lap gates, then tap Hop below 115 m on your final descent.',
    DROP,
    'farm',
    3,
  ],
  [
    'reef',
    'Clucklantis',
    'Deep dive',
    'Dive through the ruins and climb back to the golden arch',
    'Follow the turquoise current for speed. Hold Hop to dive, release to rise. The fish turn just before the tide changes!',
    REEF,
    'forest',
    4,
  ],
  [
    'multibawk',
    'Multibawk!',
    'Pinball circuit',
    'Race three laps through the neon hills',
    'Run inside your ball. Bounce off bumpers and let the paddles fling you forward. Tap Hop on the stripes for a power launch!',
    CIRCUIT,
    'neon',
    4,
  ],
].map(([id, name, format, tag, tip, length, music, difficulty]) => ({
  id,
  name,
  format: format + ' · ' + laps + ' laps',
  tag,
  tip,
  music,
  difficulty,
  platinum: true,
  recordId: ({ orbit: 'orbit.bends', fall: 'fall.mountain', reef: 'reef.loop' }[id] ?? id) + '.' + laps + 'laps',
  laps,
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
  const row = (s, d, h = 0, boxAt = s + 21, lanes = [-5, 5]) => {
    for (let i = 0; i < 4; i++) loot.push({ kind: 'corn', s: s + i * 4, d, h });
    for (const lane of lanes) loot.push({ kind: 'box', s: boxAt, d: lane, h });
  };
  if (id === 'orbit')
    for (let i = 0; i < 3; i++) {
      const a = i * LEG,
        sign = i === 1 ? -1 : 1,
        inside = i === 2 ? 1 : -1;
      row(a + 24, sign * 4);
      // Both rocks guard the quick line through a bend. Go wide, or hop them.
      hazard('rock', a + 76, 3 * inside, 1.1, 1.85, 3);
      hazard('rock', a + 117, -4 * inside, 1, 2);
      gates.push({ s: a + 239, d: -sign * 5, h: 1.5, size: 3.9, high: false });
      gates.push({ s: a + 239, d: sign * 4, h: 10, size: 4.5, high: true });
      gate(a + 303, sign * 3, 1.5, 4.2);
      if (i) hazard('rock', a + 266, 1, 1.8, 2.1, 4);
    }
  if (id === 'fall') {
    for (let i = 0; i < 20; i++) {
      const a = 40 + Math.floor(i / 7) * DROP + (i % 7) * 176,
        sign = i % 2 ? 1 : -1;
      const lift = i < 19 ? 4.2 : 0;
      gate(a + 23, sign * 6, lift, 5.1);
      // Catch the boxes on the way in, before banking away from the ring.
      row(a + 40, sign * 6, lift, a + 9);
      // Occasionally guard the low line, leaving the bank toward the exit ring clear.
      const section = i % 7;
      const low = section === 1 || section === 3 || section === 4;
      hazard(section === 2 || section === 3 ? 'storm' : 'balloon', a + 84, sign * (low ? 5 : 2.5), low ? -4 : 1, 3.6, 2);
      gate(a + 128, -sign * 7, -lift, 5);
    }
  }
  if (id === 'reef')
    for (let i = 0; i < 9; i++) {
      const a = i * 132,
        sign = i % 2 ? -1 : 1;
      // Follow the current through the ring to collect the item on its exit.
      row(a + 16, -sign * 4, 4.8 * sign, a + 73, [sign * 4]);
      gate(a + 63, sign * 4, sign * 4.5, 3.6);
      if (i % 3 === 0) hazard('jelly', a + 100, -sign * 4, sign * 4.5, 2.25, 1.5);
      else hazard(i % 3 === 1 ? 'clam' : 'jelly', a + 100, sign * 3, sign * 2.6, 2.25, 3);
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
