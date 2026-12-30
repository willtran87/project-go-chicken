import * as T from 'three';
import { group, stage, sides, TAU, PI, gold, cream, red, ink, mint } from './tour-kit.js';

function golf({ w, spot, floor, reserve, lots, sign, box, ball, rock, cone, tube, pole }) {
  // A gateway between two turreted sand castles.
  const flag = (g, x, y, c) => {
    tube(g, cream, x, y + 4, 0, 0.14, 8, 0.14);
    ball(g, gold, x, y + 8, 0, 0.35);
    box(g, c, x + 1.9, y + 6.55, 0, 3.8, 2.3, 0.16);
  };
  const tower = (g, x) => {
    tube(g, '#ffbb66', x, 6, 0, 3.4, 16, 3.4);
    tube(g, cream, x, 13, 0, 3.7, 2.2, 3.7);
    cone(g, red, x, 18, 0, 4.5, 9, 4.5);
    for (let i = 0; i < 6; i++) box(g, ink, x + Math.sin((i * PI) / 3) * 3.34, 9, Math.cos((i * PI) / 3) * 3.34, 1.15, 3, 0.22, 0, (i * PI) / 3);
    flag(g, x, 21, red);
  };
  const castle = spot(2, -4, 0, 1);
  reserve(castle, 15, 5);
  for (const s of sides) tower(castle, s * 9.6);
  box(castle, cream, 0, 12, 0, 17, 4, 4);
  for (let j = -2; j <= 2; j++) box(castle, '#ffbb66', j * 2.8, 14, 0, 1.8, 2, 4);
  sign(10, 'TEE OFF', '#158448', -12);
  const hole = spot(16, 6, -3.5);
  flag(hole, -6.4, 0, red);
  for (let i = 0; i < 3; i++) ball(spot(16, -11 + i * 5, -3.5), cream, 0, 0.12, 0, 0.38, 0.15, 0.38);
  for (const j of [6, 9, 14]) {
    const g = spot(j, 0, 18);
    g.position.y = floor;
    reserve(g, 8, 3);
    pole(g, ink, [0, 0, 0], [6, 23, 0], 0.33);
    pole(g, mint, [5, 19, 0], [7, 26, 0], 0.67);
    box(g, '#d1e5e8', -1, 1.5, 0, 7, 3, 2.5);
  }
  lots(18, 16, (i) => i % 5 ? [4.5] : [8, 4], (g, s, i) => {
    const a = w.rnd();
    if (i % 5 === 0) {
      cone(g, red, 0, 2, 0, 2.6, 4, 2.6);
      ball(g, cream, 0, 6, 0, 3.3);
      flag(g, 4 * s, 0, i % 2 ? red : '#287bff');
    } else {
      tube(g, '#773612', 0, 3, 0, 0.87, 7, 0.87);
      for (let j = 0; j < 3; j++) rock(g, ['#227550', '#399941', '#8ccc36'][j], 0, 4 + j * 2.1, 0, 4.2 - j * 0.4, 3 + a * 3, 4.3 - j * 0.4);
      for (let j = -2; j <= 2; j++) ball(g, j % 2 ? '#fff19d' : '#ff6893', j * 1.1, 0.86, 2, 0.62);
    }
  });
  lots(58, 42, 14, (g, s, i) => {
    if (i % 4 === 0) tower(g, 0);
    else ball(g, i % 2 ? '#7dbd35' : '#479953', 0, 0, 0, 13, 10 + w.rnd() * 12, 14);
  });
}

function wash({ w, M, reserve, lots, spot, sign, batch, box, ball, tube, ring, tire, pole }) {
  const drum = stage(w.scene, M, M.sAt(1) + 22, 0, 6);
  reserve(drum, 18, 36);
  // The inner baffles rotate in sync with the sideways pull on the road.
  for (let j = 0; j < 22; j++) {
    const a = (j * TAU) / 22;
    const g = group(drum);
    g.rotation.z = a;
    box(g, j % 2 ? '#bde4ed' : '#96adce', 0, 15, 0, 4.45, 1.7, 64);
    for (let m = -3; m <= 3; m++) tube(g, j % 4 ? ink : mint, 0, 14.1, m * 9, 0.63, 0.22, 0.63);
  }
  batch(drum, 'dryer');
  w.tick.push(() => {
    drum.rotation.z = 0.52 * Math.cos((w.race?.time ?? 0) * 1.7);
  });
  for (const end of [-10, 54]) {
    const g = spot(1, end);
    tire(g, ink, 0, 6, 0, 15.6, 15.6, 12);
    ring(g, '+#55e7ff', 0, 6, 0, 14.2, 14.2, 10);
  }
  sign(1, 'SPIN  /  1200', '#144e8c', -15);
  const lines = [5, 10, 14, 18, 20];
  for (const j of lines) reserve(spot(j), 16, 3);
  lots(37, 32, 17, (g, side, i) => {
    g.rotation.y -= (side * PI) / 2;
    const c = ['#f9bbcb', '#77cdde', '#f8f5e3'][i % 3];
    box(g, c, 0, 19, 0, 32, 39, 27);
    box(g, cream, 0, 34, 13.8, 30, 6.8, 1);
    box(g, ink, 6, 34, 14.35, 11, 3.3, 0.3);
    for (let j = 0; j < 4; j++) box(g, j % 2 ? '+#39ffcd' : gold, 2.7 + j * 2, 34, 14.6, 1, 1.7, 0.4);
    for (const x of [-11, -5]) tube(g, x === -11 ? red : mint, x, 34, 15, 2, 1.8, 2, PI / 2);
    ball(g, '#255c91', 0, 16, 13, 11, 11, 2.1);
    tire(g, '#e7f5ff', 0, 16, 14, 10.7, 10.7, 9);
    ring(g, ink, 0, 16, 15.5, 9.5);
    for (let j = 0; j < 5; j++) ball(g, j % 2 ? mint : '#92dffb', -5 + j * 2.5, 11 + Math.cos(j) * 1.5, 14.6, 2.3, 2.7, 0.9);
  });
  lots(11, 15, (i) => i % 4 ? [4.7, 3] : [5, 3], (g, s, i) => {
    for (let j = 0; j < 4; j++) ball(g, j % 2 ? cream : '#b5ebff', w.rnd() * 4 - 2, w.rnd() * 4, 0, 1 + w.rnd() * 2);
    if (i % 4 === 0) {
      const tint = i % 3 ? '#fe5e96' : gold;
      box(g, tint, 0, 7, 0, 6.4, 14, 5);
      tube(g, mint, 0, 15, 0, 2.4, 3, 2.4);
      ball(g, cream, 0, 7, 0, 3.5, 3, 2.8);
    }
  });
  for (const j of lines) {
    const g = spot(j);
    for (const s of sides) tube(g, ink, 14 * s, 2, 0, 0.34, 36.5, 0.34);
    pole(g, cream, [-14, 20, 0], [14, 20, 0], 0.18);
    for (let i = -2; i <= 2; i++) {
      const a = group(g, i * 5, 20, 0);
      a.rotation.z = i * 0.1;
      box(a, i % 2 ? red : mint, 0, -2, 0, 3.5, 4.9, 0.4);
      box(a, i % 2 ? red : mint, 0, -0.8, 0, 5, 1.8, 0.5);
      box(a, gold, 0, 0, 0, 0.6, 1.7, 0.75);
    }
  }
}

function snow({ w, M, root, spot, lots, junction, every, sign, rig, reserve, box, ball, tube, cone, pole, rock }) {
  const ends = w.track.def.sectors;
  for (const [i, j] of ends.entries()) {
    sign(j, ['SPLIT  1', 'SPLIT  2', 'FINISH'][i], '#c31e39');
    w.patch(M, M.sAt(j) - 0.8, 1.6, 0, 7.8, new T.MeshStandardMaterial({ color: red }), { lift: 0.12 });
  }
  every(33, (g, i, s0) => {
    for (const s of sides) {
      if (junction(s0, s * 10)) continue;
      tube(g, s < 0 ? '#1985dd' : red, s * 10, 1.8, 0, 0.16, 5, 0.16);
      box(g, s < 0 ? '#1985dd' : red, s * 11.3, 3, 0, 2.4, 1.8, 0.15);
    }
  });
  for (const at of [4, 11, 18, 24]) reserve(spot(at), 43, 3);
  reserve(spot(13, 24), 18, 31);
  lots(10, 18, (i) => i % 11 ? [4.1] : [7, 6], (g, s, i) => {
    const h = 6 + w.rnd() * 12;
    if (i % 11 === 0) {
      box(g, '#8d4033', 0, 3, 0, 10, 8, 9);
      for (const d of sides) {
        box(g, cream, 3 * d, 8, 0, 8.8, 1.3, 11, 0, 0, -d * 0.6);
        for (const b of sides) box(g, '+#ffbc42', d * 2.5, 4, b * 4.6, 2, 2.5, 0.25);
      }
    } else {
      tube(g, '#4c4251', 0, 3, 0, 0.69, 9, 0.69);
      for (let j = 0; j < 3; j++) {
        cone(g, '#195869', 0, h * (0.37 + j * 0.235), 0, 4 - j * 0.7, h * 0.65, 4 - j * 0.7);
        cone(g, '#f2fbff', 0, h * (0.45 + j * 0.235), 0, 3.8 - j * 0.7, h * 0.57, 3.8 - j * 0.7);
      }
    }
  });
  for (let j = 0; j < 25; j++) {
    const a = (j / 25) * TAU,
      H = 150 + w.rnd() * 220,
      g = group(root, 138 + 640 * Math.sin(a), -30, 120 + 620 * Math.cos(a));
    cone(g, '#6090bd', 0, H / 2, 0, 186, H, 186);
    cone(g, cream, 0, H * 0.84, 0, 67, H * 0.36, 67);
  }
  // Poles reach down into the terrain. Each hanger rides the same sloping
  // cable as its clamp. Seat swing lags the change of direction.
  for (const at of [4, 11, 18, 24]) {
    const g = spot(at);
    const cable = (x) => 25 - x * 0.06;
    pole(g, ink, [-41, cable(-41), 0], [41, cable(41), 0], 0.18);
    for (const s of sides) {
      const x = 41 * s, top = cable(x);
      const q = M.pos(M.sAt(at), x), bottom = w.height(q.x, q.z) - g.position.y - 1.5;
      tube(g, ink, x, (bottom + top) / 2, 0, 0.69, top - bottom, 0.69);
      tube(g, red, x, top, 0, 1.34, 1.7, 1.34, PI / 2);
    }
    const lift = stage(w.scene, M, M.sAt(at));
    const cars = [];
    for (let i = 0; i < 4; i++) {
      const clamp = group(lift);
      tube(clamp, ink, 0, 0, 0, 0.52, 1.1, 0.52, PI / 2);
      const seat = group(clamp);
      tube(seat, ink, 0, -2.1, 0, 0.17, 4.2, 0.17);
      for (const s of sides) {
        pole(seat, ink, [0, -4, 0], [s * 2.6, -5.1, 0], 0.14);
        pole(seat, ink, [s * 2.6, -5.1, 0], [s * 2.6, -8, 0], 0.14);
      }
      box(seat, red, 0, -8, 0, 6, 0.8, 3);
      box(seat, red, 0, -6.5, -1.4, 6, 3, 0.55);
      cars.push({ clamp, seat });
    }
    const pose = rig(lift, 'ski lift');
    let t = at;
    w.tick.push((dt) => {
      t += dt;
      cars.forEach(({ clamp, seat }, i) => {
        const x = -28.5 + i * 19 + 7 * Math.sin(t * 0.55);
        clamp.position.set(x, cable(x), 0);
        seat.rotation.z = 0.08 * Math.sin(t * 0.55 - 0.4) + 0.025 * Math.sin(t * 2 + i);
      });
      pose();
    });
  }
  for (let j = 0; j < 7; j++) {
    const g = spot(13, j * 8);
    for (const s of sides) rock(g, j % 2 ? '#77cbe9' : '#bceaff', 13 * s, 5, 0, 3, 12, 5);
    rock(g, '#aeeaff', 0, 17, 0, 17, 4, 5);
  }
}

function park({ w, root, M, spot, reserve, lots, every, sign, batch, box, ball, cone, tube, ring, pole }) {
  w.fireworks = [40, 82, 0];
  // Ferris wheels with freely hanging gondolas.
  for (const [x, z, yaw] of [
    [60, 61, 0],
    [-57, -120, PI / 3],
    [235, 225, -PI / 4],
  ]) {
    const base = group(root, x, 0, z, yaw);
    reserve(base, 34, 10);
    for (const s of sides) pole(base, '#fa794b', [s * 18, -2, -5], [0, 39, -5], 1.4);
    tube(base, ink, 0, 39, -2, 2.4, 9, 2.4, PI / 2);
    const rotor = group(w.scene, x, 39, z, yaw),
      cars = [];
    for (const r of [7, 26, 29]) ring(rotor, r === 7 ? '+#ff4754' : '+#ffaa30', 0, 0, 0, r, r, 5);
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6,
        u = Math.sin(a) * 29,
        v = Math.cos(a) * 29;
      pole(rotor, cream, [0, 0, 0], [u, v, 0], 0.33);
      ball(rotor, '+#ffe68a', u, v, 0, 1.15);
      pole(rotor, ink, [u, v, 0], [u, v, 5], 0.32);
      const car = group(w.scene);
      box(car, [red, gold, mint][j % 3], 0, -3, 0, 5.8, 3.2, 4.8);
      cone(car, red, 0, 0, 0, 4, 2, 4);
      ball(car, cream, 0, -1, 0, 2.5, 1.5, 2.3);
      cars.push(batch(car, 'gondola'));
    }
    batch(rotor, 'wheel');
    let angle = 0;
    w.tick.push((dt) => {
      angle += dt * 0.15;
      rotor.rotation.z = -angle;
      cars.forEach((c, i) => {
        const a = (i * PI) / 6 + angle,
          u = Math.sin(a) * 29;
        c.position.set(x + u * Math.cos(yaw) + 5 * Math.sin(yaw), 39 + Math.cos(a) * 29, z - u * Math.sin(yaw) + 5 * Math.cos(yaw));
        c.rotation.set(0, yaw, 0.06 * Math.sin(a - 0.3), 'YXZ');
      });
    });
  }
  sign(16, 'STAR  JACKPOT', '#514094', -23);
  sign(1, 'SKY ROCKET', '#d72857');
  sign(12, 'DODGEMS', '#b82664');
  lots(25, 22, 10, (g, s, i) => {
    const tint = [red, mint, '#ff8158', '#8749c4'][i % 4];
    tube(g, tint, 0, 6, 0, 8, 13, 8);
    cone(g, tint, 0, 18, 0, 10, 13, 10);
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6,
        u = 8 * Math.cos(a),
        v = 8 * Math.sin(a);
      tube(g, cream, u, 7, v, 0.58, 14, 0.58);
      ball(g, '+#ffcf63', u, 14, v, 0.81);
      pole(g, cream, [u, 13, v], [0, 24, 0], 0.45);
    }
    tube(g, cream, 0, 24, 0, 0.21, 4.8, 0.21);
    box(g, gold, 1.6, 25, 0, 4, 2, 0.4);
  });
  every(7, (g, i, s0) => {
    for (const s of sides) {
      const q = M.pos(s0, s * 10);
      if (w.track.openAt(M, s0, q.x, q.z)) continue;
      tube(g, '#713972', s * 10, -6, 0, 0.48, 16, 0.48);
      ball(g, i % 2 ? '+#ff5e9b' : '+#ffcf4e', s * 10, 2, 0, 0.54);
    }
  });
  for (let j = 0; j < 9; j++) ring(spot(16, j * 6), j % 2 ? '+#ff5cd0' : '+#37fffc', 0, 1, 0, 11, 12, 4);
}

export const silverSets = { golf, wash, snow, park };
