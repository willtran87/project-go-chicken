import * as T from 'three';
import { group, softenCloseup, sides, PI, TAU, cream, gold, ink } from './tour-kit.js';

const Y = new T.Vector3(0, 1, 0);
const V = (x, y, z) => new T.Vector3(x, y, z);

// Both ends stay inside their joints. Pointing from the proximal to the
// distal joint also lets the end of a limb stay planted while its body sways.
function link(part, a, b, overlap = 0) {
  part.position.lerpVectors(a, b, 0.5);
  part.scale.y = a.distanceTo(b) * 0.5 + overlap;
  part.quaternion.setFromUnitVectors(Y, direction.subVectors(b, a).normalize());
}
const direction = V();

function eyes(k, head, width, y, z, size) {
  const pupils = [];
  const pair = group(head, 0, y, z);
  for (const s of sides) {
    const eye = group(pair, width * s);
    eye.scale.setScalar(size);
    k.ball(eye, cream, 0, 0, 0, 1, 1.22, 0.92);
    const pupil = group(eye, 0, 0, 0.7);
    k.ball(pupil, ink, 0, 0, 0, 0.64, 0.86, 0.38);
    k.ball(pupil, '#ffffff', -0.17, 0.35, 0.34, 0.19);
    pupils.push(pupil);
  }
  return (t, phase) => {
    pair.scale.y = 1 - 0.96 * Math.pow(Math.max(0, Math.cos(1.57 * t + phase)), 190);
    for (const p of pupils) {
      p.position.x = -0.14 + 0.12 * Math.sin(t * 1.8);
      p.position.y = -0.14 + 0.07 * Math.cos(t * 2.2);
    }
  };
}

function groundFrame(g, h) {
  g.position.set(h.x, h.y, h.z);
  g.rotation.y = h.yaw + PI;
  g.scale.x = Math.sign(h.d);
}

function impact(h) {
  const dt = (h.c - 0.63) * h.period;
  return dt <= 0 ? 0 : Math.sin(15 * dt) * Math.exp(-7 * dt);
}

// The museum's living exhibits. Three feet carry the animal on a plinth
// while the fourth reaches across the railing. Local +X is away from the road.
export function stomper(h, view, k) {
  const g = new T.Group();
  groundFrame(g, h);
  const { ball, tube, cone } = k;
  const [skin, deep, spots] = h.d > 0 ? ['#34a58b', '#1f6265', '#9ed960'] : ['#549bbd', '#375189', '#8ce6ba'];
  const belly = '#ffd478', nail = '#ffebbc';
  const y0 = -h.y + 0.15;
  const body = group(g, 15, 11, -2);
  ball(body, skin, 0, 0, 0, 7.6, 7.6, 10.6);
  ball(body, belly, -1.55, -1.16, 5.96, 5.24, 5.94, 5.65);
  for (let i = 0; i < 7; i++) {
    const z = i * 2 - 8;
    ball(body, spots, 0, 7.1 * Math.sqrt(1 - z * z / 118), z, 1.1, 2, 1.35);
  }
  const tail = group(body, 0, 0, -7);
  for (let i = 0; i < 9; i++) {
    const r = 4 - i * 0.4;
    ball(tail, skin, 0.12 * i * i, -i * (1 - i * 0.1), -i * 1.6, r, r, r + 1.45, 0, -0.15 * i);
  }
  function toes(foot) {
    ball(foot, deep, 0, 1.28, 0, 3.1, 1.4, 3.06);
    ball(foot, skin, 0, 2.18, -0.18, 2.87, 1.8, 2.69);
    for (let j = -1; j <= 1; j++) {
      const z = 2.46 - j * j * 0.42;
      ball(foot, deep, j * 1.56, 0.94, z - 0.4, 1.11, 0.94, 1.25);
      ball(foot, nail, j * 1.56, 0.78, z + 0.28, 0.76, 0.68, 0.77);
    }
  }
  // A low bronze exhibit base seats the rear feet against the gallery floor.
  tube(g, '#623144', 16.5, (y0 - 2 - h.y) / 2, -1, 7.7, 2.3, 11.3);
  tube(g, '#ffb046', 16.5, y0 - 0.25, -1, 7.8, 0.5, 11.4);
  for (const [x, z] of [[13.6, -6], [19, -5.6], [18.5, 4]]) {
    ball(g, skin, x, 6.3, z, 2.83, 6.4 - y0, 2.9);
    const foot = group(g, x, y0, z);
    foot.scale.setScalar(0.88);
    toes(foot);
  }
  const foot = group(g);
  toes(foot);
  const upper = ball(g, skin, 0, 0, 0, 3.62, 6, 3.66);
  const lower = ball(g, skin, 0, 0, 0, 2.62, 6, 2.66);
  const elbow = group(g);
  ball(elbow, skin, 0, 0, 0, 2.87, 2.87, 2.92);
  for (const s of [-1, 0, 1]) ball(elbow, spots, s * 1.26, s * s * 0.62, 2.8 - s * s * 0.38, 0.58, 0.6, 0.27);
  const neck = ball(g, skin, 0, 0, 0, 3.68, 5, 3.74);
  const head = group(g);
  ball(head, skin, 0, 0, 0, 4.55, 4.15, 4.18);
  for (let i = -1; i <= 1; i++) {
    ball(head, spots, i * 1.35, 3.77 - i * i * 0.28, -0.4, 0.81, 1.41 - 0.3 * i * i, 0.92);
  }
  const blink = eyes(k, head, 1.74, 1.08, 3.27, 1.32);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const a = 0.36 + 0.49 * i;
      ball(body, spots, s*6.18*Math.sin(a), 4.21, -8.8*Math.cos(a), 1.05, 0.71, 1.25);
    }
    for (let i = 0; i < 3; i++) ball(head, deep, s*(3.25+0.28*i), -0.43, 3.17-0.35*i, 0.14);
  }
  const jaw = group(head, 0, -1.67, 2.1);
  ball(jaw, belly, 0, -0.51, 2.2, 3.28, 1.32, 2.59);
  ball(jaw, '#602336', 0, 0.25, 2.34, 3.09, 0.73, 2.51);
  ball(jaw, '#f27772', 0, 0.39, 3.65, 1.84, 0.49, 1.36);
  ball(head, skin, 0, -0.75, 4.53, 3.69, 1.73, 2.79);
  for (const s of sides) {
    ball(head, deep, s * 1.38, 0.02, 6.76, 0.42, 0.41, 0.21);
    ball(head, '#f89068', s * 3.41, -0.62, 2.73, 0.85, 0.5, 0.32, 0, s * 0.6);
    cone(head, cream, s * 2.22, -1.99, 6.06, 0.48, 1.31, 0.48, PI);
  }
  const shoulder = V(), ankle = V(), axis = V(), bend = V(), neckBase = V();
  const pose = k.rig(g, 'museum dinosaur');
  const bank = Math.atan(h.path.val(h.path.b, h.s)) * Math.sign(h.d);
  const grade = Math.atan(h.path.val(h.path.ty, h.s));
  const up = () => {
    const t = view.t + h.at, lift = h.lift, bounce = impact(h);
    const breath = Math.sin(t * 2.2), lean = 1 - lift;
    body.position.set(15 + 0.75 * lift, 10.8 + lift + 0.28 * breath - 1.12 * bounce, -2);
    body.rotation.z = 0.09 * lean;
    tail.rotation.y = -0.14 + Math.sin(t * 1.4) * 0.13;
    head.position.set(6.65 + lift + 0.38 * Math.sin(t), 15.3 + 1.45 * lift + 0.47 * breath - 1.6 * bounce, 5.1 + 0.6 * lean);
    head.rotation.set(0.38 - 0.16 * lift + 0.08 * bounce, -0.49 + 0.13 * Math.sin(t), 0.08 * Math.sin(t * 1.7), 'YXZ');
    jaw.rotation.x = 0.21 + 0.15 * Math.sin(t * 2) + 0.23 * lift;
    blink(t, h.at);
    link(neck, neckBase.copy(body.position).addScaledVector(Y, 1.9), head.position, 1.4);
    foot.position.set(-0.36 * lift, 9.55 * lift, 1.27 * lift);
    foot.rotation.set(grade - 0.28 * lift, -0.16 * lift, bank, 'YXZ');
    foot.scale.y = 1 - 0.16 * bounce;
    // Analytic two-link elbow. The bend plane points back, away from the snout.
    shoulder.set(body.position.x - 4, body.position.y + 0.9, 0.3);
    ankle.copy(foot.position).addScaledVector(Y, 2.45);
    const length = axis.subVectors(ankle, shoulder).length();
    axis.normalize();
    bend.set(0.53, 0.14, -1);
    bend.addScaledVector(axis, -bend.dot(axis)).normalize();
    elbow.position.lerpVectors(shoulder, ankle, 0.5).addScaledVector(bend, Math.sqrt(Math.max(0, 8.1 ** 2 - length ** 2 / 4)));
    link(upper, shoulder, elbow.position, 1.81);
    link(lower, elbow.position, ankle, 1.73);
    pose();
    view.warnDisc(h);
  };
  return { g, up };
}

// A swept, tapering arm with a rounded end. The base never leaves the water.
// Each sucker takes its frame from the same cross section as the skin.
function krakenArm(g, k) {
  const count = 36, cap = 6, sides = 18;
  const circle = Array.from({ length: sides }, (_, j) => {
    const a = j * TAU / sides;
    return [Math.cos(a), Math.sin(a)];
  });
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array((count + cap + 1) * sides * 3), 3);
  pos.setUsage(T.DynamicDrawUsage);
  const indices = [], colors = [], cups = [];
  const back = new T.Color('#8727aa'), front = new T.Color('#f25190');
  for (let i = 0; i <= count + cap; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      if (i < count + cap) indices.push(a, a + sides, b, b, a + sides, b + sides);
      const c = back.clone().lerp(front, 0.1 + 0.85 * Math.max(0, Math.sin(j * TAU / sides)));
      colors.push(c.r, c.g, c.b);
    }
    if (i >= 6 && i <= count && i % 2 === 0) {
      const row = [];
      for (const s of [-1, 1]) {
        const cup = group(g);
        k.ball(cup, '#ffaf9f', 0, 0, 0, 0.65, 0.65, 0.29);
        k.ball(cup, '#ac306b', 0, 0, 0.23, 0.36, 0.36, 0.1);
        row.push({ cup, s });
      }
      cups[i] = row;
    }
  }
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.boundingSphere = new T.Sphere(V(8, 5, 0), 32);
  const skin = new T.Mesh(geo, softenCloseup(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36 })));
  skin.castShadow = skin.receiveShadow = true;
  const points = Array.from({ length: 7 }, () => V());
  const line = new T.CatmullRomCurve3(points);
  const p = V(), tangent = V(), normal = V(), facing = V(), Z = V(0, 0, 1);
  function bend(y, t, lift, hit) {
    const curl = Math.sin(t * 2.8), arch = 10.9 + 6.1 * lift - 0.93 * hit;
    points[0].set(19, y - 4, 0);
    points[1].set(15.1, y + 2.9, 0);
    points[2].set(13.5 + curl * 0.6, 5 + 2.6 * lift, 0);
    points[3].set(10.4 + lift * curl, arch - 1.5, 0);
    points[4].set(5.45 + 0.84 * lift * curl, arch, 0);
    points[5].set(1.26 - lift, 8.3 + 8.2 * lift, 0);
    points[6].set(-0.6 * lift, 2.55 + lift * (9.8 + 0.6 * curl), 0);
    for (let i = 0; i <= count + cap; i++) {
      const u = Math.min(i / count, 1), angle = Math.max(0, i - count) * PI / (2 * cap);
      line.getPoint(u, p);
      line.getTangent(u, tangent);
      normal.set(tangent.y, -tangent.x, 0);
      const r = (3.76 - 1.21 * u - Math.sin(u * PI) * 0.5) * Math.cos(angle);
      p.addScaledVector(tangent, 2.55 * Math.sin(angle));
      for (let j = 0; j < sides; j++) {
        const d = r * circle[j][0];
        pos.setXYZ(i * sides + j, p.x + normal.x * d, p.y + normal.y * d, r * circle[j][1]);
      }
      if (cups[i]) for (const { cup, s } of cups[i]) {
        facing.copy(Z).addScaledVector(normal, s * 0.43).normalize();
        cup.position.copy(p).addScaledVector(facing, r);
        cup.quaternion.setFromUnitVectors(Z, facing);
        cup.scale.setScalar(r * 0.34);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { skin, bend };
}

export function kraken(h, view, k) {
  const g = new T.Group();
  groundFrame(g, h);
  const sea = -h.y, { ball, ring } = k;
  const head = group(g, 21, sea + 2, 3, -0.55);
  ball(head, '#ac38b3', 0, 0, 0, 6.8, 7.6, 6.8);
  // A gold-edged cocked hat rides the same head joint as the eyes.
  const hat = group(head, 0, 5.54, -0.25);
  hat.rotation.z = -0.095;
  ball(hat, ink, 0, 1.65, 0, 5.46, 3.4, 5.36);
  ball(hat, '#ffb13f', 0, 0.25, 0, 7.38, 0.61, 6.51);
  ball(hat, ink, 0, 0, 0, 7.46, 0.66, 6.58);
  for (const s of sides) {
    ball(hat, ink, s*3.54, 1.68, 4.13, 4.64, 1.28, 1.13, 0, s*0.46, -s*0.34);
    ball(hat, '#ffba40', s*3.54, 2.6, 4.32, 4.23, 0.19, 1.08, 0, s*0.46, -s*0.34);
  }
  ball(hat, cream, 0, 2.32, 5.78, 1.55, 1.55, 0.58);
  ball(hat, cream, 0, 1.32, 5.78, 0.94, 0.76, 0.55);
  for (const s of sides) ball(hat, ink, s * 0.58, 2.33, 6.27, 0.41, 0.52, 0.21);
  // A plume pinned to the brim bends as the captain ducks.
  const plume = group(hat, -4.28, 2.41, 3.56);
  ball(plume, gold, 0, 0, 0.7, 0.83, 0.83, 0.49);
  ball(plume, '#0abcbd', 0, 0, 1.06, 0.56, 0.56, 0.36);
  ball(plume, '#ff5f58', 0, 2.53, 0.26, 1.04, 2.75, 0.31, -0.15);
  for (let i = 0; i < 4; i++) for (const s of sides) {
    const y = 1.18 + i*0.82;
    ball(plume, i === 3 ? '#ffbf4d' : '#ff824b', s*0.58, y+0.52, 0.62-y*0.15, 0.55, 1, 0.24, -0.15, 0, -s*0.58);
  }
  ball(plume, cream, 0, 2.48, 0.88, 0.102, 2.37, 0.102, -0.15);
  const blink = eyes(k, head, 2.3, 2, 5.54, 1.87);
  for (const s of sides) {
    ball(head, '#ff77a5', s * 4.1, 0, 4.99, 1.42, 0.61, 0.53, 0, 0.62 * s);
    ball(head, ink, s * 2.34, 4.1, 5.46, 2.13, 0.49, 0.48, 0, s * 0.36, s * 0.29);
    ball(head, '#8b2697', s * 5.36, -2, 1.9, 3.18, 2.76, 5.3, 0, s * 0.45);
  }
  ball(head, '#7a1e82', 0, -0.14, 6.46, 1.39, 1.39, 0.74);
  ball(head, ink, 0, -0.14, 7.03, 0.83, 0.89, 0.37);
  const foam = group(g, 20, sea + 0.17, 3);
  for (let j = 0; j < 21; j++) {
    const a = TAU * j / 21;
    ball(foam, j % 2 ? '#b9fff4' : '#63dfdf', 8.7 * Math.sin(a), 0, 8.7 * Math.cos(a), 1.74, 0.37, 1.52);
  }
  ring(foam, '#8cebe8', 0, 0, 0, 11, 11, 1.6, PI / 2);
  const arm = krakenArm(g, k);
  const pose = k.rig(g, 'kraken');
  g.add(arm.skin);
  // Include the whole sweep from the waterline to the raised tip, the
  // rocking head and the far edge of the foam. The track frame is fixed.
  const bounds = new T.Sphere(g.localToWorld(V(13, (sea + 12) / 2, 1)), 30);
  const up = () => {
    const t = view.t + h.at, hit = impact(h);
    head.position.y = sea + 3.9 + 1.06 * h.lift + 0.54 * Math.sin(t * 2.1) - hit;
    head.rotation.z = 0.13 * Math.sin(t * 1.35) + 0.1 * hit;
    plume.rotation.z = 0.44 + 0.12*Math.sin(t*2.1 - 0.6) + 0.14*hit;
    blink(t, h.at);
    foam.scale.setScalar(1 + Math.sin(t * 2.7) * 0.07 + hit * 0.13);
    arm.bend(sea, t, h.lift, hit);
    pose();
    view.warnDisc(h);
  };
  return { g, up, bounds };
}
