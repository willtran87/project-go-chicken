import { rng } from '../race/path.js';
import { group, sides, PI, cream, gold, ink } from './tour-kit.js';

// Locate each section by a course landmark, distance along the road and
// side. Leave shortcuts, hazard sweeps and the approach to jumps open.
const sections = {
  golf:   [[0, 17, -1], [0, 17, 1], [0, 36, -1], [10, -27, 1], [16, -10, -1], [16, 19, -1], [0, -25, 1]],
  wash:   [[0, 16, 1], [0, 24, -1], [3, 12, 1], [9, 15, -1], [13, -21, -1], [20, 20, 1], [0, -21, -1]],
  snow:   [[0, 17, -1], [0, 17, 1], [9, -20, 1], [9, 12, -1], [18, -41, -1], [18, 23, 1],
           [27, -27, -1], [27, -27, 1], [27, 29, 1], [27, 29, -1]],
  park:   [[0, 17, -1], [0, 17, 1], [0, 36, 1], [10, 22, -1], [11, 23, 1], [12, -17, 1],
           [20, 8, -1], [0, -35, -1], [0, -17, -1], [0, -17, 1]],
  museum: [[0, 12, 1], [0, 12, -1], [2, -21, -1], [11, -16, 1], [15, -12, 1], [16, 22, -1], [0, -24, 1]],
  pirate: [[0, 22, -1], [0, 22, 1], [4, 17, 1], [8, 26, -1], [17, 7, -1], [18, -12, 1], [0, -20, -1]],
  ufo:    [[0, 18, -1], [0, 35, 1], [4, 17, 1], [11, 22, 1], [18, 24, 1], [0, -19, -1]],
  express: [[0, 18, -1], [0, 36, -1], [2, -12, -1], [7, 19, -1], [12, 19, 1], [17, 18, -1], [0, -22, -1]],
};

// Frame, seating and trim follow the surrounding architecture.
const finishes = {
  golf: ['#185745', '#349464', cream],
  wash: ['#376794', '#79c5e5', '#ff5880'],
  snow: ['#623847', '#c04046', '#f0fbff'],
  park: ['#611c67', '#cd3866', '+#ffbb47'],
  museum: ['#622940', '#9d4946', gold],
  pirate: ['#462338', '#99502f', '#ffb654'],
  ufo: [ink, '#5a478e', '+#51e6eb'],
  express: ['#39283d', '#af3a35', gold],
};

export function grandstands(w, root, kit, floor) {
  const { id } = w.track.def, M = w.track.main;
  const [frame, seat, trim] = finishes[id];
  // Seat gaps and small shifts have their own seed so they cannot move scenery.
  const random = rng(897 + Math.floor(M.len));
  const spots = [], width = 13.6, depth = 4.4;
  for (const [at, ds, side] of sections[id]) {
    const s = M.wrap(M.sAt(at) + ds);
    if (M.metaAt(s).gap) continue;
    const edge = M.val(M.w, s) + M.val(M.sh, s);
    const p = M.pos(s, side * (edge + 4.75));
    const yaw = p.yaw + side * PI / 2, c = Math.cos(yaw), n = Math.sin(yaw);
    const lot = { x: p.x, z: p.z, hx: width / 2, hz: depth / 2, c, n };
    if (!w.free(lot, 0.95)) continue;
    w.taken.push(lot);

    // The front row faces the road. Keep each terrace level even on a
    // banked turn, with individual piles reaching the ground or sea bed.
    const y = M.pos(s, side * edge).y + 1.42;
    const g = group(root, p.x, y, p.z, yaw);
    const X = (x, z) => p.x + c * x + n * z;
    const Z = (x, z) => p.z - n * x + c * z;
    for (const a of sides) for (const b of sides) {
      const x = a * 5.86, z = b * 1.63;
      const base = w.theme.terrain ? w.height(X(x, z), Z(x, z)) : floor;
      const h = y - base + 0.9;
      kit.box(g, frame, x, -h / 2, z, 0.78, h, 0.78);
    }
    kit.box(g, frame, 0, -0.75, 0, width, 1.5, depth);
    kit.box(g, seat, 0, 0.69, -1.1, width, 1.38, 2.2);
    kit.box(g, trim, 0, -0.15, 2.21, width, 0.26, 0.12);
    kit.box(g, trim, 0, 1.2, 0.02, width, 0.18, 0.1);
    // Side handrails follow the steps. Keep the sightline over the front
    // edge clear and use the same box batches as the terrace underneath.
    const rail = id === 'ufo' || id === 'park' ? trim : seat;
    for (const side of sides) {
      const x = side * 6.71;
      kit.box(g, frame, x, 0.46, 1.95, 0.18, 1, 0.18);
      kit.box(g, frame, x, 1.82, -1.95, 0.18, 1, 0.18);
      kit.box(g, rail, x, 1.58, 0, 0.18, 0.16, 4.24, Math.atan2(1.36, 3.9));
      kit.box(g, trim, x, 2.39, -1.95, 0.24, 0.24, 0.24);
    }
    kit.box(g, rail, 0, 2.25, -1.95, 13.52, 0.16, 0.16);
    for (const x of [-2.25, 2.25]) kit.box(g, frame, x, 1.8, -1.95, 0.13, 0.92, 0.13);
    if (id === 'express' || id === 'pirate' || id === 'museum') {
      // Brass rails and upright stanchions echo the carriages and ship decks.
      kit.box(g, trim, 0, -1.28, 2.21, width, 0.12, 0.12);
      for (let j = -2; j <= 2; j++) kit.box(g, seat, j * 3, -0.8, 2.23, 0.28, 1.35, 0.15);
    } else {
      const neon = id === 'ufo' || id === 'wash';
      for (let j = -3; j <= 3; j++) {
        kit.box(g, j % 2 ? seat : trim, j * 1.98, -0.89, 2.21, neon ? 1.7 : 0.64, neon ? 0.28 : 0.64, 0.1, 0, 0, neon ? 0 : PI / 4);
      }
    }
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 8; i++) {
        if (random() < 0.1) continue;
        const x = (i - 3.5) * 1.64 + (random() - 0.5) * 0.12;
        const z = (row ? -1.1 : 1.1) + (random() - 0.5) * 0.29;
        spots.push([X(x, z), y + row * 1.38, Z(x, z), yaw + side * 0.34]);
      }
    }
  }
  return spots;
}
