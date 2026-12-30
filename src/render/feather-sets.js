import * as T from 'three';
import { group, stage, sides, paint, PI, TAU, gold, ink, red, cream } from './tour-kit.js';
import { dinosaur, saucer } from './tour-actors.js';
import { makeProp } from './assets.js';
import { planks } from './detail-art.js';
import { galleryGlass, hull, carriage, sandstone, airlock } from './landmark-finishes.js';
import { fossils, nightMail, planet, sail, spaceport } from './set-finishes.js';

function museum(k) {
  const { w, M, rig, root, spot, sign, every, lots, reserve, junction, box, ball, cone, tube, pole, panel } = k;
  const glass = galleryGlass(), banner = fossils(), fluting = planks('#a84450', '#682032', 24, true);
  // A fossil spine, tail and pairs of ribs. Each rib follows the curve of the gallery.
  for (const [at, n] of [
    [1, 10],
    [6, 14],
    [17, 7],
  ])
    for (let i = 0; i < n; i++) {
      const g = spot(at, i * 5 - 24),
        arch = 16 + Math.sin((i / n) * PI) * 4;
      ball(g, cream, 0, arch, 0, 2.5, 1.6, 3);
      for (const s of sides) {
        box(g, gold, s*10.7, 2.1, 0, 2.12, 0.26, 2.32);
        if (i % 3 === 1) {
          pole(g, ink, [s*7.7, arch-1, 0], [s*7.7, arch-4.8, 0], 0.11);
          box(g, ink, s*7.7, arch-5, 0, 1.57, 1.57, 0.67, 0, 0, PI/4);
          box(g, '+#ffad44', s*7.7, arch-5, 0, 1.15, 1.15, 0.74, 0, 0, PI/4);
        }
      }
      cone(g, '#e0b387', 0, arch + 2.7, 0, 1.2, 4, 1.2);
      for (const s of sides) {
        // Brass feet and collars on the individual fossil mounts.
        box(g, ink, 10.5 * s, 0.35, 0, 2.15, 1.5, 2.8);
        box(g, gold, 10.5 * s, 1.1, 0, 2.24, 0.34, 2.9);
        const pts = [
          [0, arch, 0],
          [9 * s, arch - 2, 0],
          [13 * s, arch - 7, 0],
          [12 * s, 4, 0],
          [10.5 * s, 0, 0],
        ];
        for (let m = 1; m < pts.length; m++) {
          pole(g, cream, pts[m - 1], pts[m], 1.35 - m * 0.18);
          ball(g, cream, ...pts[m], 1.45 - m * 0.17);
        }
      }
    }
  sign(1, 'FOSSIL HALL', '#90432a', -36);
  sign(16, 'T. REX', '#c02e38', -17);
  const rex = spot(15, 6, 25);
  reserve(rex, 22, 12);
  rex.position.y = -2;
  rex.rotation.y -= PI / 2;
  rex.scale.setScalar(1.75);
  dinosaur(rex, k);
  for (const at of [4, 9, 14, 19]) {
    // The inner corners are occupied by the long tails and the next exhibit.
    const side = at === 4 || at === 9 ? 1 : -1;
    const g = spot(at, 0, side * 29);
    reserve(g, 13, 11);
    g.position.y = -1;
    tube(g, ink, 0, 0, 0, 10, 10, 10);
    tube(g, gold, 0, 5, 0, 10.5, 1, 10.5);
    tube(g, '#7c3857', 0, 2.6, 0, 10.18, 2.6, 10.18);
    for (let i = 0; i < 16; i++) {
      const a = i * PI / 8;
      box(g, gold, 10 * Math.sin(a), 2.6, 10 * Math.cos(a), 1.12, 1.12, 0.48, 0, a, PI / 4);
    }
    const bone = group(g, 0, 6.6, 0, -side * PI / 2);
    ball(bone, cream, 0, 6, 0, 6, 6, 7);
    ball(bone, cream, 0, 5, 6, 4.5, 3.2, 6);
    ball(bone, cream, 0, 0, 5, 4.3, 1.3, 6);
    ball(bone, ink, 0, 5, 11.2, 2.4, 1.4, 1.2);
    for (const s of sides) {
      ball(bone, ink, s * 4.8, 7.5, 2, 1.6, 2.7, 2.75);
      for (let i = 0; i < 5; i++) cone(bone, cream, s * (4 - i * 0.3), 2, 3 + i * 1.8, 0.87, 3, 0.87, PI);
    }
  }
  lots(24, 24, (i) => [i % 2 === 0 ? 9 : 5, 5], (g, s, i) => {
    tube(g, fluting, 0, 16, 0, 3.4, 36, 3.4);
    for (const y of [3, 28, 32]) tube(g, gold, 0, y, 0, 4.4, 1.5, 4.4);
    if (i % 2 === 0) {
      box(g, gold, -s * 5, 26.8, 0, 9, 0.42, 0.55);
      for (const d of sides) panel(g, banner, -s * 6.2, 20, d * 0.11, 5.7, 13.7, 1, 0, d > 0 ? 0 : PI);
    }
  });
  // Rows of stained glass enclose both ends of the fossil gallery.
  for (const s of sides) {
    for (let i = 0; i < 15; i++) {
      const a = group(root, s === 1 ? -78 : 380, 23, -161 + 26.35*i, s*PI/2);
      panel(a, glass, 0, 0, 0, 26.4, 51, 1);
      box(a, '#582542', -13, 0, 0, 1.2, 51, 3.8);
      for (const y of [-19, 21]) box(a, '#c78044', 0, y, 1, 26.35, 0.84, 2.25);
    }
    for (let i = 0; i < 17; i++) {
      const a = group(root, -65 + 27 * i, 0, s === 1 ? 221 : -174);
      box(a, '#713d65', 0, 23, 0, 27, 51, 3);
      panel(a, glass, 0, 23, -s * 1.62, 25, 50, 1, 0, s>0 ? PI : 0);
      for (const y of [6.7, 39.3, 47.5]) box(a, '#da8852', 0, y, -s * 2, 27, 1.5, 2);
      for (const x of [-10, 10]) box(a, '#472245', x, 23, -s * 2, 1.45, 32, 2);
      box(a, gold, 0, 43.7, -s * 2, 2.9, 2.9, 0.68, 0, 0, PI/4);
    }
  }
  every(31, (g, i, s0) => {
    for (const s of sides) {
      if (junction(s0, s * 10.5)) continue;
      tube(g, gold, s * 10.5, 0, 0, 0.33, 6, 0.33);
      ball(g, '+#ffad48', s * 10.5, 3, 0, 0.78);
    }
  });
  // The wings hinge at the shoulders and the body banks as the animal glides.
  for (const i of [4, 8, 10, 12, 18]) {
    const g = stage(w.scene, M, M.sAt(i));
    const bird = group(g);
    ball(bird, '#ea8547', 0, 0, 0, 1.4, 1.2, 4);
    ball(bird, '#ffd089', 0, -0.48, 0.43, 1.24, 0.86, 3.37);
    ball(bird, '#f6954c', 0, 0.83, 3, 1.38);
    cone(bird, '#bb3e44', 0, 2.13, 1.92, 0.67, 3.69, 0.76, -0.98);
    cone(bird, gold, 0, 0.75, 5.4, 1.1, 4.8, 1.1, PI / 2);
    ball(bird, '#913331', 0, 0.54, 5.14, 0.69, 0.093, 1.94);
    const wings = sides.map((s) => {
      ball(bird, cream, s*1.02, 1.31, 3.64, 0.43);
      ball(bird, ink, s*1.15, 1.25, 3.91, 0.25);
      ball(bird, cream, s*1.21, 1.34, 4.11, 0.079);
      ball(bird, '#c65032', s*0.61, -0.44, -2.78, 0.38, 0.37, 1.64, -0.18, -s*0.15);
      for (const toe of sides) ball(bird, gold, s*0.82 + toe*0.14, -0.74, -4.23, 0.154, 0.17, 0.54, -0.08, -toe*0.24);
      const wing = group(bird, s * 0.82);
      cone(wing, '#df643f', s * 6.3, 0, 0, 0.65, 13.8, 3.5, 0, 0, -s * PI / 2);
      // The wrist, leading edge and ribs follow the same shoulder hinge.
      pole(wing, '#faa43d', [0,0,2.98], [s*6,0,1.7], 0.28);
      pole(wing, '#ffb943', [s*6,0,1.7], [s*13.08,0,0], 0.17);
      for (let j = 0; j < 3; j++) {
        const x = 1.7 + 2.2*j;
        pole(wing, '#ac4940', [s*6,-0.14,1.65], [s*x,-0.16,-2.7+0.21*x], 0.13);
      }
      return wing;
    });
    let t = i;
    const pose = rig(g, 'pterosaur');
    w.tick.push((dt) => {
      t += dt;
      bird.position.set(3 * Math.sin(t * 0.8), 21 + 1.3 * Math.sin(t * 1.6), 6 * Math.sin(t * 0.62));
      bird.rotation.z = 0.19 * Math.sin(t * 0.8);
      wings.forEach((wing, j) => { wing.rotation.z = sides[j] * (0.19 + 0.32 * Math.sin(t * 3.2)); });
      pose();
    });
  }
}

function pirate({ w, M, reserve, junction, spot, sign, every, lots, batch, box, tube, ball, bead, pole }) {
  sign(1, 'BLACK BEAK BAY', '#702a27', -22);
  const shipwood = hull(), canvas = sail(), boards = planks('#a85a32', '#50242c', 9);
  const sea = '#3e1f29';
  function ship(g, scale) {
    g.scale.setScalar(scale);
    ball(g, shipwood, 0, 1, 0, 10, 7, 26);
    // A raised stern with glazed cabin windows and a railed quarterdeck.
    box(g, boards, 0, 8.6, -16, 13.6, 5.6, 8.3);
    for (const y of [7.7, 10.8, 12.3]) box(g, gold, 0, y, -16, 14.4, 0.43, 9.3);
    for (let i = -2; i <= 2; i++) {
      box(g, ink, i * 2.46, 9.26, -20.25, 2.24, 2.6, 0.42);
      box(g, '+#ffb04c', i * 2.46, 9.26, -20.51, 1.83, 2.15, 0.22);
      box(g, sea, i * 2.46, 9.26, -20.66, 0.19, 2.35, 0.15);
    }
    pole(g, sea, [0, 5, 16], [0, 11.5, 30], 0.45);
    pole(g, '#784331', [0, 11.5, 30], [0, 30, 9], 0.13);
    box(g, boards, 0, 5, 0, 16, 3, 36);
    box(g, gold, 0, 6, 0, 16.4, 0.44, 36.5);
    box(g, sea, 0, 6.55, 0, 16.2, 0.29, 36.4);
    for (const s of sides) {
      for (let j = -1; j <= 1; j++) {
        box(g, '+#ffb04c', s*6.93, 9.25, -16 + j*2.53, 0.33, 2, 1.92);
        box(g, sea, s*7.11, 9.25, -16 + j*2.53, 0.21, 2.1, 0.17);
      }
      box(g, sea, 7.86 * s, 8.32, 0, 0.44, 0.52, 36);
      for (const z of [-17.8, -12, -6, 0, 6, 12, 17.8]) box(g, sea, 7.86 * s, 7.4, z, 0.45, 2.28, 0.45);
      for (const j of sides) {
        pole(g, '#6b4436', [7.8 * s, 8, 17.8 * j], [0, 35, 9 * j], 0.14);
        pole(g, '#6b4436', [7.8 * s, 8, 0], [0, 31, 9 * j], 0.14);
      }
    }
    for (const s of sides)
      for (let i = -2; i <= 2; i++) {
        tube(g, ink, 8 * s, 4, 6 * i, 1.1, 3.7, 1.1, 0, 0, PI / 2);
        tube(g, gold, s * 9.52, 4, 6 * i, 1.21, 0.32, 1.21, 0, 0, PI / 2);
        tube(g, ink, s * 9.88, 4, 6*i, 0.86, 0.44, 0.86, 0, 0, PI/2);
        ball(g, gold, s * 7.86, 8.72, 6 * i, 0.47);
      }
    for (const j of [-1, 1]) {
      const a = group(g, 0, 7, j * 9, j * 0.18);
      tube(a, sea, 0, 15.6, 0, 0.6, 33, 0.6);
      tube(a, gold, 0, 26.65, 0, 1.95, 0.59, 1.95);
      tube(a, sea, 0, 27.28, 0, 1.85, 0.77, 1.85);
      for (let i = 0; i < 2; i++) {
        const width = 9 - i * 2;
        pole(a, sea, [0, 13 + i * 11, -width], [0, 13 + i * 11, width], 0.28);
        ball(a, i ? canvas : ink, 0, 8 + i * 11, 0, 1.8, 6, width);
      }
      for (const s of sides) {
        ball(a, cream, 1.6 * s, 9, 0, 0.6, 2.8, 3);
        box(a, cream, 1.7 * s, 6.4, 0, 0.5, 2.8, 3.5);
        for (const n of sides) ball(a, ink, 2.18 * s, 9, n * 1.2, 0.28, 0.9, 0.8);
      }
      box(a, red, 0, 30, 3, 0.34, 4, 6);
      box(a, gold, 0, 30, 2.71, 0.48, 2.11, 2.11, PI/4);
      for (const s of sides) for (let j = 1; j <= 5; j++) {
        const t = j/7;
        const x = s * 7.8 * (1 - t);
        pole(g, '#995236', [x, 8+27*t, j*(17.8-8.8*t)], [x, 8+23*t, j*9*t], 0.098);
      }
    }
  }
  reserve(group(w.statics, 64, 1, 84), 41);
  lots(62, 48, (i) => i % 2 ? [25, 24] : [13, 32], (g, s, i) => {
    g.rotation.y += s === 1 ? 0 : PI;
    if (i % 2 === 0) ship(g, 0.77 + w.rnd() * 0.45);
    else {
      ball(g, '#deac54', 0, -2, 0, 25, 7, 24);
      for (let j = -1; j <= 1; j++) {
        const p = group(g, j * 9, 4, j * 7);
        p.rotation.z = j * 0.23;
        tube(p, '#9f5427', 0, 8, 0, 1.2, 16, 1.2);
        for (let m = 0; m < 7; m++) {
          const leaf = group(p, 0, 16, 0, (m * TAU) / 7);
          bead(leaf, m % 2 ? '#419938' : '#85d53a', 0, 1, 5, 2.6, 1, 7, 0.32);
        }
      }
    }
  });
  const kraken = group(w.scene, 64, 1, 84);
  ball(kraken, '#ad37a8', 0, 5, 0, 19, 21, 19);
  for (let j = 0; j < 8; j++) {
    const g = group(kraken, 0, 0, 0, (TAU * j) / 8);
    ball(g, cream, 0, 10, 16, 4.6, 5.8, 4.6);
    ball(g, ink, 0, 10, 19, 2.5, 3.5, 2.3);
    ball(g, cream, -0.79, 11.36, 20.93, 0.83);
    for (const s of sides) ball(g, '#ed6caa', s * 4.1, 6.7, 18, 1.67, 0.72, 0.72);
    for (let i = 0; i < 10; i++) {
      const z = 20 + Math.sin(i * 0.27) * 14;
      ball(g, '#8a309f', 0, 2 + i * 2, z, 5 - i * 0.29);
      ball(g, '#ffa3bd', 0, 2 + i * 2, z + 4.6 - i * 0.29, 1.19, 1.1, 0.92);
      ball(g, '#96295c', 0, 2 + i * 2, z + 5.39 - i * 0.29, 0.64, 0.62, 0.25);
    }
  }
  ship(group(kraken, 0, 25, 0, 0.6), 0.83);
  batch(kraken, 'kraken');
  let t = 0;
  w.tick.push((dt) => {
    t += dt;
    kraken.position.y = 1 + 3 * Math.sin(t * 1.7);
    kraken.rotation.z = 0.14 * Math.sin(t * 1.7);
  });
  every(12, (g, i, s) => {
    for (const d of sides) {
      if (junction(s, d * 9.8)) continue;
      if (w.track.def.hazards.some((h) => h.kind === 'tentacle' && Math.sign(h.d) === d && Math.abs(M.delta(s, M.sAt(h.at))) < 16)) continue;
      tube(g, sea, d * 9.8, -7, 0, 0.68, 19, 0.68);
      tube(g, cream, d * 9.8, 1.6, 0, 0.73, 0.5, 0.73);
      if (i % 4 === 0 && !w.track.def.hazards.some((h) => h.kind === 'tentacle' && Math.abs(M.delta(s, M.sAt(h.at))) < 24)) {
        tube(g, sea, d * 9.8, 6, 0, 0.17, 10, 0.17);
        box(g, sea, d * 10.15, 3.72, 0, 1.23, 2.5, 1.27);
        box(g, '+#ffad43', d * 10.15, 3.72, 0, 1.29, 1.7, 1.33);
        box(g, red, d * 11.55, 10, 0, 3.5, 2.5, 0.12);
      }
    }
  });
  for (let i = 1; i <= 3; i++)
    for (const s of sides) {
      const g = spot(i, 0, s * 7, 1);
      box(g, sea, 0, 0, 0, 3, 3.7, 3);
      box(g, gold, 0, 1.7, 0, 3.1, 0.5, 3.1);
      for (let j = -1; j <= 1; j++) ball(g, gold, j, 2.25, 0, 0.7);
    }
}

function ufo(k) {
  const { root, w, spot, M, junction, every, lots, reserve, sign, ring, box, tube, ball } = k;
  const facade = spaceport(), clouds = planet(), dome = airlock();
  // Bake the window lighting into the facade for one texture lookup.
  facade.color.set('#9da6ff');
  sign(5, 'LOW GRAVITY', '#5e2c9c', -12);
  // Additive beams need no depth sorting. A unit cone anchored at its
  // base fits both the jump pads and the cows in a single draw.
  const beams = [];
  const beam = (g, r, h) => {
    g.updateMatrix();
    beams.push(g.matrix.clone().scale(new T.Vector3(r, h, r)));
  };
  for (const z of w.track.zones)
    if (z.t === 'bounce') {
      const g = stage(root, z.path, z.s0 + z.len / 2, z.d);
      saucer(group(g, 0, 20, 0), k, 7.4);
      beam(g, 3.5, 20);
    }
  for (let j = 0; j < 7; j++) {
    const frame = spot(5, 25 + j * 15);
    ring(frame, j % 2 ? '#6d42a9' : '+#5fcefa', 0, 8, 0, 17, 16, 6);
    for (let i = -6; i <= 6; i++) {
      const a = i*PI/10;
      const segment = group(frame, 17*Math.sin(a), 8+16*Math.cos(a), 0);
      segment.rotation.z = -a;
      box(segment, ink, 0, 0, 0, 2.5, 3.52, 1.78);
      box(segment, j%2 ? '+#52fee7' : '+#ff84aa', 0, 0, 0.94, 1.72, 0.54, 0.13);
    }
  }
  function towers() {
    lots(38, 25, 12, (g, s, i) => {
      tube(g, facade, 0, 11, 0, 7.5, 27, 7.5);
      for (let j = 0; j < 4; j++) tube(g, j === 3 ? '+#f77ad4' : '#6e62ac', 0, 7 * j, 0, 7.8, 1.3, 7.8);
      tube(g, ink, 0, 24.4, 0, 8, 1.15, 8);
      tube(g, '+#5deeff', 0, 25, 0, 7.6, 0.35, 7.6);
      if (i % 3 === 0) saucer(group(g, 0, 39, 0), k, 12);
      else {
        ball(g, dome, 0, 25, 0, 6.6, 6, 6.6);
        for (let j = 0; j < 3; j++) {
          const deck = group(g, 0, j*7+4, 0, i + j*2.09);
          box(deck, '#605997', 0, 0, 7.7, 5.4, 2.21, 1.9);
          box(deck, ink, 0, 0, 8.69, 4.9, 1.73, 0.14);
          for (const s of sides) box(deck, j%2 ? '+#ffa53b' : '+#65ffeb', s*1.15, 0, 8.82, 1.8, 0.94, 0.1);
        }
        tube(g, ink, 0, 32, 0, 0.34, 5, 0.34);
        ball(g, '+#f55ca7', 0, 34.5, 0, 0.83);
      }
    });
  }
  let t = 0;
  w.tick.push((dt) => {
    t += dt;
  });
  for (const [at, d] of [
    [1, 16],
    [4, -16],
    [3, 19],
    [9, -16],
    [13, 19],
    [17, -16],
    [20, 16],
  ]) {
    const q = M.pos(M.sAt(at), d);
    if (w.clear(q.x, q.z) < 6 || w.track.zones.some((z) => z.t === 'bounce' &&
      Math.abs(M.delta(z.s0, M.sAt(at))) < 18 && Math.abs(z.d - d) < 16)) continue;
    const g = stage(w.scene, M, M.sAt(at), d, -1);
    reserve(g, 9);
    const cow = makeProp('cow');
    cow.name = 'airborne cow';
    cow.scale.setScalar(1.25);
    g.add(cow);
    beam(g, 6, 24);
    saucer(group(spot(at, 0, d), 0, 23, 0), k, 8);
    w.tick.push(() => {
      cow.position.y = 6.3 + Math.sin(t * 1.5 + at) * 1.85;
      cow.rotation.set(-0.45, t * 0.6, Math.sin(t * 2) * 0.28);
    });
  }
  const shaft = new T.CylinderGeometry(0.6, 1, 1, 24, 1, true).translate(0, 0.5, 0);
  // Soft rising bands follow the taper of each tractor beam. Use a single
  // scrolling texture for the cows and the low-gravity launch pads.
  const light = paint(8, 128, c => {
    const bands = c.createLinearGradient(0,0,0,128);
    bands.addColorStop(0, '#35cfc8');
    bands.addColorStop(0.6, '#46ebe3');
    bands.addColorStop(0.72, '#c1fffc');
    bands.addColorStop(0.76, '#7efffa');
    bands.addColorStop(1, '#35cfc8');
    c.fillStyle = bands;
    c.fillRect(0, 0, 8, 128);
  }, { unlit: true });
  light.map.wrapT = T.RepeatWrapping;
  light.map.repeat.y = 4;
  w.tick.push(() => { light.map.offset.y = -t*0.68; });
  light.setValues({ transparent: true, opacity: 0.25, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  light.forceSinglePass = true;
  const rays = new T.InstancedMesh(shaft, light, beams.length);
  beams.forEach((matrix, i) => rays.setMatrixAt(i, matrix));
  rays.name = 'zone';
  w.scene.add(rays);
  towers();
  every(13, (g, i, s0) => {
    for (const s of sides) {
      if (junction(s0, s * 10)) continue;
      box(g, '#272548', 10 * s, -12, 0, 1.3, 27, 1.2);
      box(g, '+#35defc', 10 * s, 1.7, 0, 1.45, 0.75, 1.4);
    }
  });
  for (const [x, y, z, r] of [
    [110, 72, 265, 58],
    [445, 50, -116, 63],
    [-104, 60, -193, 45],
    [230, 88, -300, 37],
  ]) {
    const g = group(root, x, y, z);
    ball(g, clouds, 0, 0, 0, r).rotation.z = 0.4;
    ring(g, '+#f4849a', 0, 0, 0, r * 1.5, r * 1.5, r * 0.45, 1.29, 0.1, 0.48);
    ring(g, '#e8a6ed', 0, 0, 0, r * 1.77, r * 1.77, r * 0.26, 1.29, 0.1, 0.48);
    ball(g, '#eed0fe', -1.45 * r, r * 0.67, 0, r * 0.19);
  }
}

function drivingWheels(engine, { box, tube, rig }) {
  const gear = group(engine);
  const sidesets = sides.map(d => {
    const wheels = [];
    for (const z of [-4, 2, 8, 14]) {
      const wheel = group(gear, d*7.71, 1, z);
      for (let j = 0; j < 5; j++) box(wheel, '#efb859', 0,0,0,0.16,0.23,3.73,j*PI/5);
      tube(wheel, ink, d*0.1,0,0,0.68,0.2,0.68,0,0,PI/2);
      tube(wheel, cream, d*0.18,0,0,0.38,0.26,0.38,0,0,PI/2);
      wheels.push(wheel);
    }
    const bar = group(gear, d*8.1, 1, 0);
    box(bar, gold, 0,0,5,0.35,0.52,18.74);
    box(bar, '#9d3a29', d*0.2,0,5,0.08,0.17,18.2);
    for (const z of [-4, 2, 8, 14]) {
      tube(bar, '#f4ce87', 0,0,z,0.48,0.73,0.48,0,0,PI/2);
      tube(bar, ink, d*0.38,0,z,0.23,0.13,0.23,0,0,PI/2);
    }
    return { wheels, bar };
  });
  const pose = rig(gear, 'Wheel spokes and coupling rods');
  return distance => {
    // No slip at the rail. Opposite crank pins are a quarter turn apart.
    sidesets.forEach(({ wheels, bar }, i) => {
      const angle = distance/2.4 + i*PI/2;
      wheels.forEach(wheel => { wheel.rotation.x = angle; });
      bar.position.y = 1 + Math.cos(angle)*1.08;
      bar.position.z = Math.sin(angle)*1.08;
    });
    pose();
  };
}

function express(k) {
  const { w, M, root, spot, every, lots, sign, batch, rig, panel, box, ball, tube, rock, pole } = k;
  const rust = '#b33935',
    dark = '#312439';
  const rockFace = sandstone(), glass = carriage(), mail = nightMail(), coaches = planks('#184356', '#0c2b43', 12);
  mail.emissiveMap = mail.map;
  mail.emissive.set('#b29b89');
  sign(20, 'BRIDGE OUT', '#b83321', -22);
  const engine = group(w.scene, -26, 11.4, 0);
  box(engine, ink, 0, 1, 0, 13, 4, 35);
  tube(engine, rust, 0, 7, 5, 5.5, 26, 5.5, PI / 2);
  for (const z of [-4, 4, 11, 17]) {
    tube(engine, ink, 0, 7, z, 5.8, 1.3, 5.8, PI / 2);
    tube(engine, gold, 0, 7, z, 5.91, 0.36, 5.91, PI / 2);
  }
  tube(engine, gold, 0, 7, 18.18, 2.36, 0.48, 2.36, PI / 2);
  tube(engine, ink, 0, 13, 0, 1.75, 3, 1.75);
  ball(engine, gold, 0, 14.5, 0, 1.76, 1.34, 1.76);
  for (const d of sides) {
    box(engine, gold, d * 5.55, 7.5, 5, 0.47, 0.38, 25);
    for (const z of [-1, 7, 13]) {
      tube(engine, gold, d * 5.53, 7.6, z, 1.55, 0.4, 1.55, 0, 0, PI/2);
      tube(engine, ink, d * 5.75, 7.6, z, 1.21, 0.32, 1.21, 0, 0, PI/2);
      box(engine, gold, d * 5.94, 7.6, z, 0.22, 1.22, 1.22, PI/4);
    }
    box(engine, ink, d * 6.2, 4, 3, 1.58, 0.78, 30);
  }
  for (let i = -5; i <= 5; i++) box(engine, rust, i * 1.18, 0.77, 19.2 - Math.abs(i) * 0.28, 0.53, 3.2, 0.62, -0.8);
  tube(engine, ink, 0, 14, 10, 2.3, 9, 2.3);
  tube(engine, gold, 0, 18, 10, 3, 1.1, 3);
  ball(engine, '+#ffff84', 0, 7, 18, 1.9);
  for (let i=0; i<16; i++) {
    const a = i*PI/8;
    ball(engine, gold, Math.cos(a)*4.72, 7+Math.sin(a)*4.72, 18, 0.22);
  }
  for (const d of sides) {
    box(engine, rust, d*5, 3.4, 17.4, 2.36, 1.92, 1.55);
    tube(engine, gold, d*5, 3.45, 18.24, 0.87, 0.25, 0.87, PI/2);
    tube(engine, '+#ffcf71', d*5, 3.45, 18.42, 0.63, 0.18, 0.63, PI/2);
    pole(engine, gold, [d*6.64, 4.2, -6], [d*6.64, 4.2, 15], 0.15);
    for (let j=0; j<6; j++) tube(engine, gold, d*6.64, 3.5, j*4-5.5, 0.13, 1.65, 0.13);
    tube(engine, gold, d*3.4, 16.5, -12, 0.62, 2.4, 0.62);
    tube(engine, ink, d*3.4, 17.54, -12, 0.78, 0.35, 0.78);
  }
  for (let j = 0; j < 5; j++) {
    const g = group(engine, 0, 0, j === 0 ? -12 : -j * 34 - 1);
    box(g, j === 0 ? rust : coaches, 0, 8, 0, 14, 14, j === 0 ? 10 : 28);
    box(g, dark, 0, 15, 0, 16, 1.5, j === 0 ? 12 : 29);
    for (const y of [5.85, 12.1, 14.05]) box(g, gold, 0, y, 0, 14.4, 0.28, j === 0 ? 10.2 : 28.2);
    if (j) for (const s of sides) panel(g, mail, 7.1 * s, 4.41, 0, 21, 2.2, 1, 0, s * PI / 2);
    if (j > 0) box(g, ink, 0, 2, 17, 2.4, 1.3, 8);
    for (const s of sides)
      for (const u of j === 0 ? [0] : [-10, -5, 0, 5, 10]) {
        box(g, '#7f4732', 7 * s, 9, u, 0.4, 5.5, 3.96);
        panel(g, glass, 7.24 * s, 9, u, 3.4, 5, 1, 0, s*PI/2);
        box(g, dark, 7.3 * s, 10.3, u, 0.17, 0.28, 3.4);
        box(g, dark, 7.3 * s, 9, u, 0.17, 5, 0.23);
        box(g, gold, 7.21 * s, 6.45, u, 0.52, 0.26, 4.2);
        tube(g, ink, 7 * s, 1, u, 2.4, 1.1, 2.4, 0, 0, PI / 2);
        tube(g, '#936143', 7.55 * s, 1, u, 0.87, 0.21, 0.87, 0, 0, PI / 2);
      }
  }
  for (const s of sides) for (const z of [-4, 2, 8, 14]) {
    tube(engine, ink, s * 7, 1, z, 2.4, 1.1, 2.4, 0, 0, PI / 2);
    tube(engine, rust, s * 7.5, 1, z, 1.58, 0.45, 1.58, 0, 0, PI / 2);
  }
  batch(engine, 'engine');
  const turn = drivingWheels(engine, k);
  // Share one draw across the plume. Keep all offsets local to its centre.
  const plume = group(w.scene);
  const steam = Array.from({ length: 18 }, (_, i) => {
    const p = group(plume);
    ball(p, '#fff8ec', 0, 0, 0, 1.12, 1, 1.26);
    ball(p, '#ffeadb', i%2 ? 0.7 : -0.7, 0.41, -0.08, 0.83);
    ball(p, '#fff8ec', 0.32, 0.63, 0.37, 0.68);
    return p;
  });
  const puff = rig(plume, 'steam');
  w.tick.push(() => {
    const t = w.race?.time ?? 0;
    // Wait for the tail of the last coach to clear the far tunnel.
    engine.position.z = ((t * 34 + 381) % 910) - 380;
    turn(t * 34);
    plume.position.set(-26, 40.1, engine.position.z - 9);
    steam.forEach((g, i) => {
      const u = (t * 0.68 + i / steam.length) % 1;
      const curl = i*2.4 + 3*u;
      g.position.set(u*(3 + 2*Math.sin(curl)), -10.5 + u*(23 + 2.5*Math.cos(curl)), 19 - u*u*44);
      g.rotation.y = curl;
      g.scale.setScalar((1.25 + u*5.8) * Math.min(1, u*25, (1-u)*3.4));
    });
    puff();
  });
  for (const s of sides) {
    box(root, ink, -26 + s * 7, 9, -10, 1, 2, 710);
    const portal = group(root, -26, 0, s*320, s>0 ? PI : 0);
    // Sink the disappearing track and plume behind a sandstone outcrop.
    for (const d of sides) {
      box(portal, rockFace, d*23, 12, -20, 24, 84, 52);
      box(portal, rust, d*11, 16, 6, 3.2, 42, 3);
      box(portal, '#fbbb6a', d*11, 33, 6.4, 4.2, 2, 3.2);
    }
    box(portal, rockFace, 0, 49, -21, 46, 29, 53);
    box(portal, dark, 0, 18, -20, 24, 38, 1);
    box(portal, rust, 0, 36, 6, 26, 3.1, 3);
    for (let j=-2; j<=2; j++) box(portal, gold, j*4.8, 36, 7.7, 1.9, 1.9, 0.34,0,0,PI/4);
  }
  // A second, broken rim beyond the railway, visible through the trestles.
  for (let i = 0; i < 11; i++) {
    const mesa = group(root, -148 + 26*Math.sin(i*1.9), -45, 58*i - 290);
    const h = 74 + 23*Math.cos(i*1.3), r = 23 + 7*Math.sin(i*3.8);
    tube(mesa, rockFace, 0, h/2, 0, r, h, r*1.3);
    tube(mesa, '#d66c4b', 0, h, 0, r+1, 2.4, r*1.32);
    for (const d of sides) {
      const height = h*(0.48 + 0.18*d);
      tube(mesa, rockFace, r*d, height/2, r*0.44, r*0.53, height, r*0.64);
    }
  }
  for (let z = -360; z <= 340; z += 10) {
    box(root, rust, -26, 8, z, 16, 1, 2);
    if (z % 40 === 0) for (const s of sides) box(root, dark, -26 + s * 7, -10, z, 2, 39, 2);
  }
  every(9, (g, i, s) => {
    if (M.metaAt(s).gap) return;
    box(g, dark, 0, -6.7, 0, 17, 10, 9.1);
    for (const d of sides) {
      box(g, '+#ffa53c', 9 * d, -5, 0, 0.15, 4, 6);
      box(g, ink, 6 * d, -11, 0, 1.7, 3, 9.4);
      if (i % 3 === 0) {
        tube(g, dark, 7 * d, -26, 0, 1.9, 42, 1.9);
        pole(g, rust, [7 * d, -21, 0], [2 * d, -12, 0], 0.8);
      }
    }
  });
  // Open truss bridges. Each animated mail hoist carries its own gantry.
  for (const at of [6, 16, 22])
    for (let i = 0; i < 7; i++) {
      const g = spot(at, i * 9);
      for (const d of sides) {
        box(g, rust, 11 * d, 6, 0, 1.3, 20, 1.3);
        for (const y of [2, 14.5]) {
          box(g, dark, 11 * d, y, 0, 1.85, 2.25, 1.61);
          for (const h of [-0.66, 0.66]) box(g, gold, 10.98 * d, y + h, 0.89, 0.33, 0.33, 0.23);
        }
        box(g, rust, 9.03 * d, 14.13, 0, 0.84, 5.63, 0.92, 0, 0, d * PI / 4);
        if (i < 6) {
          const p = M.pos(M.sAt(at) + i * 9, 11 * d), q = M.pos(M.sAt(at) + (i + 1) * 9, 11 * d);
          pole(root, rust, [p.x, p.y, p.z], [q.x, q.y + 15, q.z], 0.75);
        }
        ball(g, '+#ffbd55', 10.6 * d, 10, 0, 0.63);
      }
      box(g, dark, 0, 16, 0, 24, 1.3, 2);
    }
  lots(38, 43, 16, (g, s, i) => {
    if (Math.abs(g.position.x + 26) < 25) return;
    const h = 34 + w.rnd() * 57;
    // Wind-cut sandstone and the thinner bands exposed between ledges.
    for (let j = 0; j < 6; j++) {
      const y = (0.22 + (j / 6) * 0.64) * h;
      const x = (j % 2 ? -1 : 1) * 7;
      rock(g, j < 3 ? '#913840' : '#bd5143', x, y, (j % 3) * 4 - 4, 7.8, h * 0.14, 8);
    }
    for (const f of [0.34,0.71,0.98]) tube(g, '#ffae68', 0, h * f, 0, 16 - f * 5, 0.84, 16 - f * 5);
    for (let j = 0; j < 4; j++)
      tube(g, rockFace, 0, (h * (j + 0.5)) / 4, 0, 15 - j * 1.4, h / 4 + 0.2, 15 - j * 1.4);
  });
}

export const featherSets = { museum, pirate, ufo, express };
