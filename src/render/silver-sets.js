import * as T from 'three';
import { group, paint, stage, sides, TAU, PI, gold, cream, red, ink, mint } from './tour-kit.js';
import { badge, bunting, planks, star } from './detail-art.js';
import { ice, pine, porthole, topiary } from './landmark-finishes.js';
import { dial, masonry, marquee, stripedRoof, suds } from './set-finishes.js';
import { passenger } from './race-day.js';

// Share one rippling sheet per colour. The hoist stays pinned to the pole
// and the crest follows the fabric through every fold.
function pennants(w, color, mounts) {
  const cloth = paint(256, 160, c => {
    c.fillStyle = color;
    c.fillRect(0, 0, 256, 160);
    c.fillStyle = gold;
    c.fillRect(7, 0, 14, 160);
    c.strokeStyle = cream;
    c.lineWidth = 4;
    c.strokeRect(4, 4, 248, 152);
    c.translate(133, 80);
    c.rotate(PI/4);
    c.fillStyle = cream;
    c.fillRect(-34, -34, 68, 68);
    c.fillStyle = gold;
    c.fillRect(-17, -17, 34, 34);
  });
  cloth.side = T.DoubleSide;
  const sheet = new T.PlaneGeometry(3.8, 2.3, 14, 3).translate(1.9, 0, 0);
  const mesh = new T.InstancedMesh(sheet, cloth, mounts.length);
  mesh.name = 'Course flags';
  mesh.userData.procedural = true;
  mounts.forEach((mount, i) => mesh.setMatrixAt(i, mount));
  w.scene.add(mesh);
  const points = sheet.attributes.position;
  points.setUsage(T.DynamicDrawUsage);
  let t = color === red ? 0 : 1.2;
  w.tick.push(dt => {
    t += dt;
    for (let i=0; i<points.count; i++) {
      const u = points.getX(i)/3.8, phase = t*4.6 - u*7 + points.getY(i)*0.36;
      points.setZ(i, u*(0.47*Math.sin(phase) + 0.12*Math.sin(phase*1.8)));
    }
    points.needsUpdate = true;
    sheet.computeVertexNormals();
  });
}

function golf({ w, spot, floor, reserve, lots, sign, panel, box, ball, rock, cone, tube, pole }) {
  // A gateway between two turreted sand castles.
  const leaves = topiary();
  const bricks = masonry(), roof = stripedRoof('#e13435', '#ff7450', 12);
  const crest = paint(512, 256, c => badge(c, 256, 145, 136, '#158448'));
  const flags = bunting([mint, red, gold]);
  const mounts = new Map();
  const flag = (g, x, y, c, side = 1) => {
    tube(g, cream, x, y + 4, 0, 0.14, 8, 0.14);
    ball(g, gold, x, y + 8, 0, 0.35);
    // Face away from the giant golf ball on either side of the course.
    const hoist = group(g, x, y + 6.55, 0, side < 0 ? PI : 0);
    hoist.updateWorldMatrix(true, false);
    if (!mounts.has(c)) mounts.set(c, []);
    mounts.get(c).push(hoist.matrixWorld.clone());
  };
  const tower = (g, x) => {
    tube(g, bricks, x, 6, 0, 3.4, 16, 3.4);
    tube(g, cream, x, 13, 0, 3.7, 2.2, 3.7);
    for (const y of [2.5, 11.8, 13.6]) tube(g, '#ab532d', x, y, 0, 3.8, 0.34, 3.8);
    cone(g, roof, x, 18, 0, 4.5, 9, 4.5);
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6;
      box(g, gold, x + Math.sin(a) * 3.65, 12.7, Math.cos(a) * 3.65, 0.71, 0.71, 0.32, 0, a, PI / 4);
    }
    // Platform just below the turrets, with corbels and a ring of arrow slits.
    for (let i = 0; i < 10; i++) {
      const bracket = group(g, x, 0, 0, i * PI/5);
      box(bracket, '#ffe7a7', 0, 10.95, 3.42, 0.88, 1.6, 0.78, 0.28);
      box(bracket, '#5f3030', 0, 4.1, 3.4, 0.38, 1.7, 0.22);
    }
    flag(g, x, 21, red);
  };
  const castle = spot(2, -4, 0, 1);
  reserve(castle, 15, 5);
  for (const s of sides) tower(castle, s * 9.6);
  box(castle, cream, 0, 12, 0, 17, 4, 4);
  box(castle, '#aa462d', 0, 10.25, 0, 16, 0.53, 4.4);
  panel(castle, crest, 0, 12.15, 2.1, 8, 4, 1);
  panel(castle, flags, 0, 9.25, 2.25, 13.2, 1.95, 1);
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
    for (let i = -3; i <= 1; i++) box(g, ink, i, 1.5, 1.27, 0.2, 2.1, 0.1);
  }
  lots(18, 16, (i) => i % 5 ? [4.5] : [8, 4], (g, s, i) => {
    const a = w.rnd();
    if (i % 5 === 0) {
      cone(g, red, 0, 2, 0, 2.6, 4, 2.6);
      ball(g, cream, 0, 6, 0, 3.3);
      flag(g, 4 * s, 0, i % 2 ? red : '#287bff', s);
    } else {
      tube(g, '#773612', 0, 3, 0, 0.87, 7, 0.87);
      ball(g, leaves, 0, 5.65, 0, 4.45, 4.55 + a * 3, 4.35, 0, i * 1.23);
      box(g, '#9f5136', 0, 0.67, 2.15, 7.1, 1.52, 2.21);
      box(g, '#ffbd74', 0, 1.3, 2.15, 7.36, 0.35, 2.36);
      for (let j = -2; j <= 2; j++) rock(g, j % 2 ? '#fff19d' : '#ff6893', j * 1.32, 1.76, 2.38, 0.8, 0.82, 0.8, j * 0.65);
    }
  });
  lots(58, 42, 14, (g, s, i) => {
    if (i % 4 === 0) tower(g, 0);
    else ball(g, i % 2 ? '#7dbd35' : '#479953', 0, 0, 0, 13, 10 + w.rnd() * 12, 14);
  });
  for (const [color, poles] of mounts) pennants(w, color, poles);
}

function wash({ w, M, reserve, lots, spot, sign, batch, panel, box, ball, tube, ring, tire, pole }) {
  const glass = porthole(true), laundry = porthole(false);
  const knob = dial(), soap = suds(), enamel = planks('#81b6cd', '#577fa8', 6, true);
  // Turn the clothing inside the glass. The suds stay at the bottom.
  laundry.map.center.set(0.5, 0.5);
  let washTime = 0;
  w.tick.push(dt => {
    washTime += dt;
    laundry.map.rotation = 3.1 * Math.cos(washTime * 0.83);
  });
  const drumLiner = paint(128, 512, c => {
    c.fillStyle = '#b1d9e6';
    c.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = '#6b88ab';
      c.beginPath();
      c.roundRect(j * 32 + 3, i * 32 + 9, 26, 13, 6);
      c.fill();
      c.fillStyle = '#daf5ff';
      c.fillRect(j * 32 + 6, i * 32 + 22, 20, 2);
    }
  });
  const drum = stage(w.scene, M, M.sAt(1) + 22, 0, 6);
  reserve(drum, 18, 36);
  // The inner baffles rotate in sync with the sideways pull on the road.
  for (let j = 0; j < 22; j++) {
    const a = (j * TAU) / 22;
    const g = group(drum);
    g.rotation.z = a;
    box(g, j % 2 ? '#bde4ed' : '#96adce', 0, 15, 0, 4.45, 1.7, 64);
    panel(g, drumLiner, 0, 14.12, 0, 3.95, 63, 1, PI / 2);
    for (let m = -3; m <= 3; m++) tube(g, j % 4 ? ink : mint, 0, 14.1, m * 9, 0.63, 0.22, 0.63);
  }
  batch(drum, 'dryer');
  w.tick.push(() => {
    drum.rotation.z = 0.52 * Math.cos((w.race?.time ?? 0) * 1.7);
  });
  for (const end of [-10, 54]) {
    const g = spot(1, end);
    tire(g, ink, 0, 6, 0, 15.6, 15.6, 12);
    const rim = group(g, 0, 6, 0, end < 0 ? 0 : PI);
    ring(rim, '#98bbd9', 0, 0, 2.32, 16.6, 16.6, 8);
    ring(rim, '+#55e7ff', 0, 0, 2.04, 13.8, 13.8, 5);
    for (let j = -2; j <= 14; j++) {
      const spoke = group(rim);
      spoke.rotation.z = (j-6) * PI/12;
      box(spoke, '#476087', 0, 16.55, 3.06, 2.88, 1.48, 0.38);
      box(spoke, j % 3 ? '+#92faff' : '+#ffbd75', 0, 16.55, 3.28, 1.68, 0.5, 0.13);
      for (const s of sides) ball(spoke, cream, s*1.14, 16.55, 3.34, 0.17);
    }
  }
  sign(1, 'SPIN  /  1200', '#144e8c', -15);
  const lines = [5, 10, 14, 18, 20];
  for (const j of lines) reserve(spot(j), 16, 3);
  lots(37, 32, 17, (g, side, i) => {
    g.rotation.y -= (side * PI) / 2;
    const c = ['#f9bbcb', '#77cdde', '#f8f5e3'][i % 3];
    box(g, c, 0, 19, 0, 32, 39, 27);
    for (const d of sides) {
      panel(g, enamel, d * 16.04, 17, 0, 23, 31, 1, 0, d * PI / 2);
      box(g, '#6396bd', 0, d > 0 ? 38.5 : 1, 0, 32.2, 0.68, 27.2);
    }
    box(g, '#416593', 0, 29.85, 13.5, 32, 0.53, 0.4);
    box(g, cream, 0, 34, 13.8, 30, 6.8, 1);
    box(g, ink, 6, 34, 14.35, 11, 3.3, 0.3);
    for (let j = 0; j < 4; j++) box(g, j % 2 ? '+#39ffcd' : gold, 2.7 + j * 2, 34, 14.6, 1, 1.7, 0.4);
    for (const x of [-11, -5]) {
      tube(g, x === -11 ? red : mint, x, 34, 15, 2, 1.8, 2, PI / 2);
      panel(g, knob, x, 34, 15.95, 3.8, 3.8, 1, 0, 0, x + i);
    }
    box(g, '#5080aa', -12, 16, 15.4, 2.3, 6, 3.1);
    box(g, cream, 11.8, 16, 16.5, 1.9, 5, 1.7);
    for (let n = 0; n < 5; n++) box(g, '#5791ae', 11, 2.4 + n * 0.76, 13.55, 6, 0.36, 0.25);
    ball(g, '#255c91', 0, 16, 13, 11, 11, 2.1);
    tire(g, '#e7f5ff', 0, 16, 14, 10.7, 10.7, 9);
    ring(g, ink, 0, 16, 15.5, 9.5);
    panel(g, laundry, 0, 16, 15.57, 18.92, 18.92, 1, 0, 0, i * 0.71);
    panel(g, glass, 0, 16, 15.63, 18.92, 18.92, 1);
    for (const d of sides) {
      for (const y of [1, 28.6]) box(g, '#507699', d * 14.6, y, 13.6, 0.56, 0.56, 0.24, 0, 0, PI/4);
      box(g, '#6096b5', d * 15.4, 15.1, 13.6, 0.21, 29, 0.18);
    }
    box(g, '#557db4', -9, 3.82, 13.53, 9, 3.8, 0.4);
    box(g, '#edf9ff', -9, 4.02, 13.81, 8.6, 3.35, 0.3);
    box(g, ink, -9, 4.68, 14, 6.1, 0.55, 0.25);
  });
  lots(11, 15, (i) => i % 4 ? [4.7, 3] : [5, 3], (g, s, i) => {
    for (let j = 0; j < 4; j++) ball(g, j % 2 ? cream : '#b5ebff', w.rnd() * 4 - 2, w.rnd() * 4, 0, 1 + w.rnd() * 2);
    if (i % 4 === 0) {
      const tint = i % 3 ? '#fe5e96' : gold;
      box(g, tint, 0, 7, 0, 6.4, 14, 5);
      tube(g, mint, 0, 15, 0, 2.4, 3, 2.4);
      for (const d of sides) {
        panel(g, soap, 0, 7.3, d * 2.58, 6.2, 7.4, 1, 0, d > 0 ? 0 : PI);
        panel(g, soap, d * 3.24, 7.3, 0, 4.8, 5.7, 1, 0, d * PI / 2);
      }
      tube(g, ink, 0, 13.98, 0, 2.5, 0.3, 2.5);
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
      for (const y of [-3.68, -4.12]) box(a, cream, 0, y, 0, 3.55, 0.2, 0.45);
      box(a, cream, 0, -1.8, 0.27, 1, 1, 0.12, 0, 0, PI / 4);
      box(a, gold, 0, 0, 0, 0.6, 1.7, 0.75);
    }
  }
}

// Recess the snowline in the gullies and keep a cool haze in the valleys.
// At this distance the track's regular fog would erase every ridge.
function mountainRange(w) {
  const points = [], colors = [], count = 16;
  const tint = new T.Color(), haze = new T.Color('#a1d6fa');
  for (let j = 0; j < 25; j++) {
    const a = j * TAU/25, height = 150 + w.rnd()*220;
    const vertex = (i, level) => {
      const v = (i % count)*TAU/count;
      const fold = 0.85 + 0.18*Math.sin(7*v + 2*j) + 0.07*Math.sin(4*v);
      const h = [-0.34, 0.36, 0.68 + 0.13*Math.cos(5*v+j), 0.86 + 0.04*Math.sin(v*4), 1][level];
      const radius = 205*(1-h)*fold;
      return [138 + 696*Math.sin(a) + radius*Math.cos(v) + 49*h*Math.sin(j*2),
        height*h - 26, 120 + 688*Math.cos(a) + radius*Math.sin(v) + 43*h*Math.cos(j*3)];
    };
    for (let i=0; i<count; i++) for (let level=0; level<4; level++) {
      const light = Math.cos((i + 1)*TAU/count + 0.19) + 0.48*Math.sin(i*3+j);
      const shade = level >= 2 ? (light > 0 ? '#fff8eb' : '#c1e2fc') : (light > 0 ? '#749dd3' : '#526eaf');
      const face = (u,l) => {
        points.push(...vertex(u,l));
        tint.set(shade).lerp(haze, [1, 0.87, 0.42, 0.28, 0.16][l]).toArray(colors, colors.length);
      };
      face(i,level); face(i,level+1); face(i+1,level);
      if (level < 3) { face(i+1,level); face(i,level+1); face(i+1,level+1); }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const peaks = new T.Mesh(geo, new T.MeshBasicMaterial({ fog:false, vertexColors:true, side:T.DoubleSide }));
  peaks.name = 'Snowline';
  // A ring of distant terrain has no single support point at its centre.
  peaks.userData.procedural = true;
  w.scene.add(peaks);
}

function snow(k) {
  const { w, M, root, spot, lots, junction, every, sign, rig, reserve, panel, box, ball, tube, cone, pole, rock } = k;
  const needles = pine(), crystal = ice();
  const timber = planks('#a14d30', '#612a2f', 10);
  const snowflake = paint(128, 128, c => {
    c.translate(64, 64);
    c.strokeStyle = cream;
    c.lineWidth = 9;
    for (let i = 0; i < 6; i++) {
      c.rotate(PI / 3);
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(0, 60);
      c.moveTo(-15, 32); c.lineTo(0, 45); c.lineTo(15, 32);
      c.stroke();
    }
  });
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
      panel(g, snowflake, s * 11.3, 3, 0.1, 1.55, 1.55, 1);
    }
  });
  for (const at of [4, 11, 18, 24]) reserve(spot(at), 43, 3);
  reserve(spot(13, 24), 18, 31);
  lots(10, 18, (i) => i % 11 ? [4.1] : [7, 6], (g, s, i) => {
    const h = 6 + w.rnd() * 12;
    if (i % 11 === 0) {
      box(g, timber, 0, 3, 0, 10, 8, 9);
      // Close the gable up to the ridge, under the two sloping roof panels.
      box(g, timber, 0, 7.56, 0, 5.5, 1.3, 8.98);
      box(g, timber, 0, 8.56, 0, 2.6, 1.1, 8.96);
      box(g, '#5c3841', 0, 8, 0, 0.49, 3.2, 9.16);
      box(g, '#5c3841', 2.8, 9, 1.3, 1.46, 4.9, 1.5);
      box(g, cream, 2.8, 11.6, 1.3, 1.8, 0.54, 1.8);
      for (const d of sides) {
        box(g, '#644038', 3 * d, 7.45, 0, 8.8, 1, 10.85, 0, 0, -d * 0.6);
        box(g, cream, 3 * d, 8, 0, 8.8, 1.3, 11, 0, 0, -d * 0.6);
        for (const b of sides) {
          box(g, '+#ffbc42', d * 2.5, 4, b * 4.6, 2, 2.5, 0.25);
          box(g, '#53293b', d * 2.5, 4, b * 4.78, 2.1, 0.22, 0.16);
          box(g, '#53293b', d * 2.5, 4, b * 4.78, 0.22, 2.5, 0.16);
          box(g, cream, d * 2.5, 2.76, b * 4.78, 2.6, 0.34, 0.85);
        }
        box(g, '#592333', 0, 2, d * 4.55, 1.9, 5.3, 0.26);
        box(g, '#154957', d * 5.04, 3, 0, 0.22, 5, 6.2);
        for (let j = -1; j <= 1; j++) box(g, '+#ffad36', d * 5.2, 3, j * 1.9, 0.18, 3.7, 1.45);
      }
    } else {
      tube(g, '#4c4251', 0, 3, 0, 0.69, 9, 0.69);
      for (let j = 0; j < 3; j++) {
        cone(g, '#195869', 0, h * (0.37 + j * 0.235), 0, 4 - j * 0.7, h * 0.65, 4 - j * 0.7);
        cone(g, needles, 0, h * (0.45 + j * 0.235), 0, 3.8 - j * 0.7, h * 0.57, 3.8 - j * 0.7);
      }
    }
  });
  mountainRange(w);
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
      for (const d of sides) {
        box(seat, ink, d * 1.3, -7.51, 0, 2.38, 0.34, 2.45);
        box(seat, '#7a2131', d * 1.3, -6.4, -1.06, 2.38, 1.95, 0.29);
        pole(seat, ink, [d * 2.6, -6.5, 0], [d * 2.6, -6.5, 1.7], 0.11);
      }
      pole(seat, ink, [-2.6, -6.5, 1.7], [2.6, -6.5, 1.7], 0.15);
      panel(seat, snowflake, 0, -6.48, -1.71, 2.5, 2.5, 1, 0, PI);
      const passengers = [];
      for (const d of sides) {
        if (d === 1 && (i + at) % 3 === 0) continue;
        const rider = group(seat, 1.28*d, -7.34, 0.14);
        rider.scale.setScalar(1.14);
        passengers.push(passenger(rider, k, d > 0 ? cream : '#ffcf40', d > 0 ? red : '#0081b1', true));
        // Boots hang over the seat, clipped into a pair of upturned skis.
        for (const foot of sides) {
          const x = 1.28*d + 0.39*foot;
          box(seat, ink, x, -7.32, 1.17, 0.48, 0.36, 1.35);
          box(seat, ink, x, -8.12, 1.62, 0.48, 1.48, 0.46);
          box(seat, '#245a89', x, -8.89, 1.82, 0.52, 0.5, 1.07);
          box(seat, gold, x, -9.21, 1.83, 0.48, 0.16, 4.3);
          box(seat, red, x, -9.07, 4.17, 0.48, 0.17, 0.59, -0.57);
        }
      }
      cars.push({ clamp, seat, passengers });
    }
    const pose = rig(lift, 'ski lift');
    let t = at;
    w.tick.push((dt) => {
      t += dt;
      cars.forEach(({ clamp, seat, passengers }, i) => {
        const x = -28.5 + i * 19 + 7 * Math.sin(t * 0.55);
        clamp.position.set(x, cable(x), 0);
        seat.rotation.z = 0.08 * Math.sin(t * 0.55 - 0.4) + 0.025 * Math.sin(t * 2 + i);
        passengers.forEach((wave, j) => wave(t + i*2 + j, (0.5 + 0.5*Math.sin(t*1.7 + i + j*3)) ** 2));
      });
      pose();
    });
  }
  for (let j = 0; j < 7; j++) {
    const g = spot(13, j * 8);
    for (const s of sides) rock(g, j % 2 ? '#77cbe9' : '#bceaff', 13 * s, 5, 0, 3, 12, 5);
    // Icicle clusters on a blue ice vault, with a copper lamp at each pier.
    rock(g, crystal, 0, 17, 0, 17, 4, 5);
    for (const s of sides) {
      box(g, '#53334c', s * 10.51, 5.35, 0, 1.6, 3.1, 1.52);
      box(g, '+#ffa443', s * 10.23, 5.35, 0, 1.5, 2.32, 1.62);
      cone(g, '#b24341', s*10.51, 7.35, 0, 1.64, 1.44, 1.64);
    }
    for (let i = -4; i <= 4; i++) {
      const length = 3.8 + 2.7 * Math.sin(j * 8 + i * 4.1);
      cone(g, i % 2 ? '#7ec3ed' : '#c9faff', i * 2.6, 15 - length / 2, 1, 0.84, length + 2, 0.84, PI);
    }
  }
}

function park(k) {
  const { w, root, M, spot, reserve, lots, every, sign, batch, rig, panel, box, ball, cone, tube, ring, pole } = k;
  w.fireworks = [40, 82, 0];
  const swags = bunting([gold, mint, red, cream]);
  const curtains = marquee(), canopies = [red, '#7e37ae', '#129b93'].map(c => stripedRoof(c, cream, 12));
  const hub = paint(256, 256, c => star(c, 128, 131, 124));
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
      cabins = group(w.scene, x, 39, z, yaw),
      cars = [];
    tube(rotor, '#ab2764', 0, 0, 0, 6.8, 2, 6.8, PI / 2);
    for (const s of sides) panel(rotor, hub, 0, 0, 1.14 * s, 12, 12, 1, 0, s < 0 ? PI : 0);
    ring(rotor, '+#ff4754', 0, 0, 0, 7, 7, 5);
    // Lattice rim. Every fourth outer joint carries a gondola axle.
    const joint = (i, r) => [r*Math.sin(i*PI/24), r*Math.cos(i*PI/24), 0];
    for (let i=0; i<48; i++) {
      const a = joint(i, 29), b = joint(i+0.5, 26), c = joint(i+1, 29);
      pole(rotor, '#ff9441', a, c, 0.48);
      pole(rotor, '#c02963', b, joint(i+1.5, 26), 0.38);
      pole(rotor, gold, a, b, 0.19);
      pole(rotor, gold, b, c, 0.19);
      if (i%4) ball(rotor, i%2 ? '+#ffcb60' : '+#ffeeba', ...a, 0.62);
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6,
        u = Math.sin(a) * 29,
        v = Math.cos(a) * 29;
      pole(rotor, cream, [0, 0, 0], [u, v, 0], 0.33);
      for (const s of sides) pole(rotor, '#df377a', [u * 0.45, v * 0.45, 0], [26 * Math.sin(a + s * PI / 6), 26 * Math.cos(a + s * PI / 6), 0], 0.22);
      ball(rotor, '+#ffe68a', u, v, 0, 1.15);
      pole(rotor, ink, [u, v, 0], [u, v, 5], 0.32);
      for (const r of [10, 18, 25]) ball(rotor, j % 2 ? '+#fff2a1' : '+#64ffec', u*r/29, v*r/29, 0.34, 0.58);
      const car = group(cabins, u, v, 5);
      box(car, gold, 0, -3.3, 2.46, 1.52, 1.52, 0.16, 0, 0, PI/4);
      box(car, [red, gold, mint][j % 3], 0, -3.38, 0, 5.8, 2.43, 4.8);
      cone(car, canopies[j % 3], 0, 0.83, 0, 4, 2, 4);
      box(car, '#582959', 0, -1.14, 0, 5.5, 2.1, 0.38);
      const riders = [];
      for (const d of sides) {
        box(car, cream, 2.48*d, -1.12, 0, 0.26, 2.14, 4.46);
        const seat = group(car, 0, -2.23, d*1.31, d < 0 ? PI : 0);
        seat.scale.setScalar(0.83);
        riders.push(passenger(seat, k, j%2 ? cream : '#ffce32', [mint, red, '#ae4abd'][j%3]));
        for (const x of sides) box(car, '+#ffe084', 2.19*x, -3.28, d*2.42, 0.37, 0.37, 0.16, 0,0,PI/4);
      }
      box(car, gold, 0, -2.1, 0, 5.94, 0.28, 4.94);
      box(car, ink, 0, -4.36, 0, 5.88, 0.47, 4.92);
      cars.push({ car, riders });
    }
    batch(rotor, 'wheel');
    const pose = rig(cabins, 'gondola');
    let angle = 0;
    w.tick.push((dt) => {
      angle += dt * 0.15;
      rotor.rotation.z = -angle;
      cars.forEach(({ car: c, riders }, i) => {
        const a = (i * PI) / 6 + angle,
          u = Math.sin(a) * 29;
        c.position.set(u, Math.cos(a) * 29, 5);
        c.rotation.z = 0.06 * Math.sin(a - 0.3);
        for (const wave of riders) wave(7*angle + i, 0.5 + 0.5*Math.cos(a));
      });
      pose();
    });
  }
  sign(16, 'STAR  JACKPOT', '#514094', -23);
  sign(1, 'SKY ROCKET', '#d72857');
  // Light strings over the midway, suspended between the marquee arches.
  for (const at of [1, 12, 16]) {
    const g = spot(at, at === 1 ? 0 : at === 12 ? 0 : -23);
    panel(g, swags, 0, 9.94, 0, 20.5, 2.45, 1);
    for (const s of sides) {
      box(g, '#803259', s * 10.23, 6.2, 0, 1.08, 15, 1.2);
      for (let i = 0; i < 8; i++) box(g, i % 2 ? '+#ffcb56' : '+#e34789', s*10.23, 2 + 1.45*i, 0.66, 0.65, 0.65, 0.24, 0, 0, PI/4);
      ball(g, gold, s * 10.23, 14.91, 0, 1.21);
    }
  }
  sign(12, 'DODGEMS', '#b82664');
  lots(25, 22, 10, (g, s, i) => {
    const tint = [red, mint, '#ff8158', '#8749c4'][i % 4];
    tube(g, curtains, 0, 6, 0, 8, 13, 8);
    cone(g, canopies[i % 3], 0, 18, 0, 10, 13, 10);
    tube(g, tint, 0, 11.27, 0, 9.85, 0.81, 9.85);
    tube(g, gold, 0, 10.85, 0, 9.85, 0.23, 9.85);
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
  // Dark arches frame the moving gold stars. A wave of bulbs runs down
  // the ceiling toward the jackpot without lighting up the whole lane.
  const chasers = [mint, red, gold].map(color => new T.MeshBasicMaterial({ color }));
  for (let j = 0; j < 9; j++) {
    const g = spot(16, j*6);
    ring(g, '#52204f', 0, 1, 0, 11, 12, 6);
    for (let n = -8; n <= 8; n++) {
      const a = n * PI/16;
      const lamp = group(g, 11*Math.sin(a), 1+12*Math.cos(a), 0.57);
      lamp.rotation.z = -a;
      box(lamp, j%2 ? '#ce387e' : '#138dad', 0, 0, 0, 1.77, 1.42, 0.46);
      box(lamp, chasers[(j+Math.abs(n))%3], 0, 0, 0.27, 0.77, 0.77, 0.14, 0, 0, PI/4);
      for (const d of sides) ball(lamp, '+#ffdfa3', d*0.69, 0, 0.29, 0.12);
    }
  }
  w.tick.push(() => {
    const phase = (w.race?.time ?? 0)*5;
    chasers.forEach((m,i) => m.color.set([mint, red, gold][i]).multiplyScalar(1.25 + 0.92*Math.cos(phase - i*TAU/3)));
  });
}

export const silverSets = { golf, wash, snow, park };
