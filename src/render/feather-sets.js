import * as T from 'three';
import { group, stage, sides, PI, TAU, gold, ink, red, cream } from './tour-kit.js';
import { dinosaur, saucer } from './tour-actors.js';
import { makeProp } from './assets.js';

function museum(k) {
  const { w, M, rig, root, spot, sign, every, lots, reserve, junction, box, ball, cone, tube, pole, ring } = k;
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
      cone(g, '#e0b387', 0, arch + 2.7, 0, 1.2, 4, 1.2);
      for (const s of sides) {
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
    tube(g, '#95414e', 0, 16, 0, 3.4, 36, 3.4);
    for (const y of [3, 28, 32]) tube(g, gold, 0, y, 0, 4.4, 1.5, 4.4);
    if (i % 2 === 0) {
      box(g, '#59317c', -s * 4, 20, 0, 8, 15, 0.56);
      ring(g, gold, -s * 5, 20, 0.3, 2.5);
      ball(g, cream, -s * 5, 20, 0.3, 1, 2, 1);
    }
  });
  for (const s of sides) {
    for (let i = 0; i < 17; i++) {
      const a = group(root, -65 + 27 * i, 0, s === 1 ? 221 : -174);
      box(a, '#713d65', 0, 23, 0, 27, 51, 3);
      box(a, '+#ffa974', 0, 23, -s * 2, 17, 30, 1);
      box(a, ink, 0, 23, -s * 3, 1.6, 30, 1);
      box(a, ink, 0, 23, -s * 3, 17, 1.6, 1);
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
    ball(bird, '#f6954c', 0, 0.83, 3, 1.38);
    cone(bird, gold, 0, 0.75, 5.4, 1.1, 4.8, 1.1, PI / 2);
    const wings = sides.map((s) => {
      ball(bird, ink, s * 1.06, 1.3, 3.64, 0.26);
      const wing = group(bird, s * 0.82);
      cone(wing, '#df643f', s * 6.3, 0, 0, 0.65, 13.8, 3.5, 0, 0, -s * PI / 2);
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

function pirate({ w, M, reserve, junction, spot, sign, every, lots, batch, box, tube, ball, pole }) {
  sign(1, 'BLACK BEAK BAY', '#702a27', -22);
  const sea = '#3e1f29';
  function ship(g, scale) {
    g.scale.setScalar(scale);
    ball(g, '#92462a', 0, 1, 0, 10, 7, 26);
    box(g, sea, 0, 5, 0, 16, 3, 36);
    box(g, gold, 0, 6, 0, 16.4, 0.44, 36.5);
    for (const s of sides)
      for (let i = -2; i <= 2; i++) {
        tube(g, ink, 8 * s, 4, 6 * i, 1.1, 3.7, 1.1, 0, 0, PI / 2);
        ball(g, gold, s * 8.25, 7.6, 6 * i, 0.6);
      }
    for (const j of [-1, 1]) {
      const a = group(g, 0, 7, j * 9, j * 0.18);
      tube(a, sea, 0, 16, 0, 0.6, 32, 0.6);
      for (let i = 0; i < 2; i++) {
        const width = 9 - i * 2;
        pole(a, sea, [0, 13 + i * 11, -width], [0, 13 + i * 11, width], 0.28);
        ball(a, i ? cream : ink, 0, 8 + i * 11, 0, 1.8, 6, width);
      }
      for (const s of sides) {
        ball(a, cream, 1.6 * s, 9, 0, 0.6, 2.8, 3);
        box(a, cream, 1.7 * s, 6.4, 0, 0.5, 2.8, 3.5);
        for (const n of sides) ball(a, ink, 2.18 * s, 9, n * 1.2, 0.28, 0.9, 0.8);
      }
      box(a, red, 0, 30, 3, 0.34, 4, 6);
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
          ball(leaf, m % 2 ? '#419938' : '#85d53a', 0, 1, 5, 2.6, 1, 7, 0.32);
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
    for (let i = 0; i < 10; i++) {
      const z = 20 + Math.sin(i * 0.27) * 14;
      ball(g, '#8a309f', 0, 2 + i * 2, z, 5 - i * 0.29);
      ball(g, '#ff81ba', 0, 2 + i * 2, z + 4.4 - i * 0.29, 1.25);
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
  const { root, w, spot, M, junction, every, lots, reserve, batch, sign, ring, box, tube, ball } = k;
  sign(5, 'LOW GRAVITY', '#5e2c9c', -12);
  // Beam columns end at the actual jump pads and extend up into saucers.
  const beam = (g, r, h) => {
    const m = new T.Mesh(
      new T.CylinderGeometry(r * 0.6, r, h, 24, 1, true),
      new T.MeshBasicMaterial({ color: '#4dfff2', transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }),
    );
    m.position.y = h / 2;
    m.name = 'zone';
    g.add(m);
  };
  for (const z of w.track.zones)
    if (z.t === 'bounce') {
      const g = stage(w.scene, z.path, z.s0 + z.len / 2, z.d);
      const top = group(g, 0, 20, 0);
      saucer(top, k, 7.4);
      batch(top, 'saucer');
      beam(g, 3.5, 20);
    }
  for (let j = 0; j < 7; j++) ring(spot(5, 25 + j * 15), j % 2 ? '#6d42a9' : '+#5fcefa', 0, 8, 0, 17, 16, 6);
  function towers() {
    lots(38, 25, 12, (g, s, i) => {
      tube(g, '#413b7a', 0, 11, 0, 7.5, 27, 7.5);
      for (let j = 0; j < 4; j++) tube(g, j === 3 ? '+#f77ad4' : '#6e62ac', 0, 7 * j, 0, 7.8, 1.3, 7.8);
      if (i % 3 === 0) saucer(group(g, 0, 39, 0), k, 12);
      else ball(g, '#b084e0', 0, 25, 0, 6.6, 6, 6.6);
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
    ball(g, '#b979dd', 0, 0, 0, r);
    ring(g, '+#f4849a', 0, 0, 0, r * 1.5, r * 1.5, r * 0.45, 1.29, 0.1, 0.48);
  }
}

function express({ w, M, root, spot, every, lots, sign, batch, box, ball, tube, rock, pole }) {
  const rust = '#b33935',
    dark = '#312439';
  sign(20, 'BRIDGE OUT', '#b83321', -22);
  const engine = group(w.scene, -26, 11.4, 0);
  box(engine, ink, 0, 1, 0, 13, 4, 35);
  tube(engine, rust, 0, 7, 5, 5.5, 26, 5.5, PI / 2);
  for (const z of [-4, 4, 11, 17]) tube(engine, ink, 0, 7, z, 5.8, 1.3, 5.8, PI / 2);
  tube(engine, ink, 0, 14, 10, 2.3, 9, 2.3);
  tube(engine, gold, 0, 18, 10, 3, 1.1, 3);
  ball(engine, '+#ffff84', 0, 7, 18, 1.9);
  for (let j = 0; j < 5; j++) {
    const g = group(engine, 0, 0, j === 0 ? -12 : -j * 34 - 1);
    box(g, j === 0 ? rust : '#20394b', 0, 8, 0, 14, 14, j === 0 ? 10 : 28);
    box(g, dark, 0, 15, 0, 16, 1.5, j === 0 ? 12 : 29);
    if (j > 0) box(g, ink, 0, 2, 17, 2.4, 1.3, 8);
    for (const s of sides)
      for (const u of j === 0 ? [0] : [-10, -5, 0, 5, 10]) {
        box(g, '+#ffb042', 7 * s, 9, u, 0.5, 5, 3.4);
        tube(g, ink, 7 * s, 1, u, 2.4, 1.1, 2.4, 0, 0, PI / 2);
      }
  }
  for (const s of sides) for (const z of [-4, 2, 8, 14]) {
    tube(engine, ink, s * 7, 1, z, 2.4, 1.1, 2.4, 0, 0, PI / 2);
    tube(engine, rust, s * 7.5, 1, z, 1.58, 0.45, 1.58, 0, 0, PI / 2);
  }
  batch(engine, 'engine');
  let t = 0;
  const steam = Array.from({ length: 10 }, () => {
    const g = group(w.scene);
    ball(g, '#fff3df', 0, 0, 0, 1);
    return batch(g, 'steam');
  });
  w.tick.push((dt) => {
    t += dt;
    engine.position.z = (((w.race?.time ?? 0) * 34 + 191) % 530) - 190;
    steam.forEach((g, i) => {
      const u = (t * 0.58 + i / 10) % 1;
      g.position.set(-26 + u * 2, 29.6 + u * 21, engine.position.z + 10 - u * 38);
      g.scale.setScalar(1 + u * 5);
    });
  });
  for (const s of sides) box(root, ink, -26 + s * 7, 9, -10, 1, 2, 710);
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
      tube(g, ['#7b283b', '#943d34', '#c35a46', '#ef985b'][j], 0, (h * (j + 0.5)) / 4, 0, 15 - j * 1.4, h / 4 + 0.2, 15 - j * 1.4);
  });
}

export const featherSets = { museum, pirate, ufo, express };
