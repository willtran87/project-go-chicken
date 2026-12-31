import * as T from 'three';
import { kraken, stomper } from './tour-creatures.js';
import { kit, group, ink, cream, gold, red, PI, TAU, sides } from './tour-kit.js';

export function dinosaur(g, k, legs) {
  const { ball, cone, box } = k,
    skin = '#368d6b',
    stripe = '#175660';
  ball(g, skin, 0, 5, 0, 3.5, 4.5, 3.6);
  ball(g, '#fdc26a', 0, 5, 1.5, 2.6, 3.6, 2.4);
  cone(g, skin, 0, 4, -6, 2.9, 12, 2.9, -1.5);
  for (let j = 0; j < 6; j++) cone(g, stripe, 0, 8 - j * 0.5, -2 - j * 1.3, 1, 2, 1);
  for (const s of sides) {
    const leg = legs ? new T.Group() : g;
    ball(leg, skin, s * 2.3, 2.5, -0.4, 1.45, 2.75, 1.7);
    ball(leg, stripe, s * 2.3, 0.7, 0.6, 1.55, 0.72, 2.1);
    ball(g, skin, s * 2.9, 6, 2.7, 0.6, 0.6, 1.8);
    for (let j = -1; j <= 1; j++) cone(leg, cream, s * 2.3 + j * 0.75, 0.6, 2.6, 0.35, 1.35, 0.35, PI / 2);
    if (legs) legs.push(k.batch(leg, 'rex leg'));
  }
  ball(g, skin, 0, 9.8, 1.9, 4.4, 3.2, 3.7);
  ball(g, skin, 0, 9.2, 4.6, 4.2, 1.7, 3.4);
  ball(g, '#661531', 0, 7.9, 4.5, 3.55, 1, 2.8);
  ball(g, stripe, 0, 7, 4.7, 3.7, 0.6, 2.8);
  for (let j = -3; j <= 3; j++) cone(g, cream, j, 7.9, 7.25 - j * j * 0.14, 0.46, 1.45, 0.46, PI);
  for (const s of sides) {
    ball(g, cream, s * 2.85, 11, 4, 1.03, 1.28, 1.03);
    ball(g, ink, s * 2.85, 10.9, 4.9, 0.54, 0.79, 0.48);
    ball(g, ink, s * 1.52, 9.9, 7.22, 0.36, 0.36, 0.28);
    box(g, stripe, s * 2.85, 12, 4.45, 2.6, 0.55, 1, 0, 0, s * 0.36);
  }
}

export function saucer(g, k, radius = 1) {
  const { ball, bulb, tube, ring } = k;
  const b = group(g);
  b.scale.setScalar(radius);
  ball(b, '#704ca6', 0, 0, 0, 1, 0.37, 1);
  ball(b, '#4bffde', 0, 0.21, 0, 0.58, 0.53, 0.58);
  tube(b, ink, 0, 0, 0, 1, 0.14, 1);
  if (radius >= 7) {
    // Scenery ships have an observation deck and a recessed beam emitter.
    tube(b, '#342257', 0, 0.29, 0, 0.66, 0.12, 0.66);
    tube(b, '#9066c7', 0, -0.33, 0, 0.5, 0.16, 0.5);
    tube(b, '+#65ffdb', 0, -0.42, 0, 0.35, 0.05, 0.35);
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6;
      bulb(b, '+#c2fffb', 0.65 * Math.sin(a), 0.29, 0.65 * Math.cos(a), 0.064, 0.036, 0.064);
    }
  }
  ring(b, '+#52eaff', 0, -0.21, 0, 0.58, 0.58, 0.58, PI / 2);
  for (let j = 0; j < 12; j++) bulb(b, j % 2 ? '+#ff52a4' : '+#ffda45', Math.sin((j * PI) / 6), 0, Math.cos((j * PI) / 6), 0.081);
}

// Track-local coordinates keep the trolley on the rail on banked bends.
// The wire runs from the drum to the lifting eye, even at full retraction.
function hoist(h, view, k) {
  const { box, ball, tube, pole } = k;
  const center = h.path.pos(h.s0);
  const g = new T.Group();
  g.position.set(center.x, center.y, center.z);
  g.rotation.y = center.yaw + PI;
  const slam = h.t === 'stomp', span = h.r;
  for (const side of sides) {
    tube(g, ink, 11.6 * side, 5, 0, 0.58, 23, 0.58);
    pole(g, '#ad3932', [11.6 * side, 12, 0], [8.5 * side, 16, 0], 0.4);
  }
  box(g, gold, 0, 16, 0, 24.4, 1.06, 1.08);
  box(g, ink, 0, 16.48, 0, 24.7, 0.35, 1.5);
  const trolley = group(g);
  box(trolley, ink, 0, 16, 0, 3.54, 2, 1.8);
  tube(trolley, '#bc3934', 0, 14.86, 0, 0.91, 2, 0.91, PI / 2);
  for (const s of sides) ball(trolley, '+#ff9a28', s * 1.22, 16, 0.94, 0.26);
  const wire = tube(trolley, ink, 0, 0, 0, 0.13, 1, 0.13);
  const payload = group(trolley);
  tube(payload, ink, 0, 4.16, 0, 0.46, 0.6, 0.46);
  box(payload, '#9d4530', 0, 2, 0, span * 2, 4, 3.5);
  for (const s of sides) {
    box(payload, gold, s * span * 0.76, 2, 0, 0.38, 4.12, 3.64);
    box(payload, '#6b2c2b', 0, 2 + s * 1.85, 0, span * 2.03, 0.32, 3.6);
  }
  box(payload, cream, 0, 2, 1.78, span, 1.45, 0.08);
  for (const s of sides) box(payload, red, s * span * 0.24, 2.22, 1.84, span * 0.6, 0.16, 0.08, 0, 0, s * 0.58);
  const pose = k.rig(g, 'mail hoist');
  // Fixed gantry, including the trolley's full sideways and vertical travel.
  const bounds = new T.Sphere(g.localToWorld(new T.Vector3(0, 5, 0)), 19);
  const up = () => {
    const bottom = h.y - center.y + (slam ? 9 * h.lift : 0.68 + 0.16 * Math.sin(view.t * 3));
    const bank = Math.atan(h.path.val(h.path.b, h.s));
    payload.position.y = bottom;
    payload.rotation.z = slam ? bank * (1 - h.lift) : -0.06 * Math.sin(h.patrolAngle);
    payload.rotation.x = slam ? Math.atan(h.path.val(h.path.ty, h.s)) * (1 - h.lift) : 0;
    trolley.position.x = h.d;
    wire.scale.y = 14.86 - (bottom + 4);
    wire.position.y = 14.86 - wire.scale.y / 2;
    pose();
    if (slam) view.warnDisc(h);
  };
  return { g, up, bounds };
}

export function tourHazard(h, view) {
  if (!h.kind) return null;
  const k = (view.actorKit ??= kit(true));
  if (h.kind === 'mail' || h.kind === 'case') return hoist(h, view, k);
  if (h.kind === 'tentacle') return kraken(h, view, k);
  if (h.kind === 'foot') return stomper(h, view, k);
  const { box, ball, tube, cone, tire, pole } = k;
  const legs = [];
  const g = new T.Group(),
    r = h.r;
  let dy = 0;
  switch (h.kind) {
    case 'star':
      dy = 2.5;
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5;
        cone(g, '+#ffdf36', Math.sin(a), Math.cos(a), 0, 0.8, 2.3, 0.6, 0, 0, -a);
      }
      ball(g, gold, 0, 0, 0, 1.2);
      for (const s of sides) ball(g, ink, s * 0.45, 0, 1.1, 0.14, 0.33, 0.14);
      break;
    case 'letter':
      dy = 2.6;
      box(g, cream, 0, 0, 0, 4.6, 3, 0.3);
      for (const s of sides) box(g, red, s * 1.14, 0.52, 0.19, 2.72, 0.19, 0.12, 0, 0, s * 0.66);
      ball(g, red, 0, -0.23, 0.2, 0.55, 0.55, 0.22);
      for (const s of sides) for (let i = 0; i < 3; i++) ball(g, cream, s * (2.6 + i * 0.31), i * 0.54, 0, 0.95, 0.27, 0.29, 0, 0, s * 0.44);
      break;
    case 'treasure':
      dy = 1.55;
      box(g, '#94482f', 0, 0, 0, 3.8, 2.1, 2.7);
      for (const s of sides) box(g, gold, s * 1.44, 0, 0, 0.52, 2.3, 2.8);
      box(g, gold, 0, 0, 1.42, 0.8, 0.8, 0.2);
      for (let j = 0; j < 7; j++) ball(g, '+#ffaa14', Math.sin(j) * 1.33, 1.2 + (j % 2) * 0.49, Math.cos(j) * 0.7, 0.5);
      break;
    case 'golfball':
    case 'snowball':
    case 'amber':
    case 'shot': {
      const tint = { golfball: '#faf9dc', snowball: '#c4efff', amber: '#ff8c0b', shot: '#302842' }[h.kind];
      dy = r;
      ball(g, tint, 0, 0, 0, r);
      if (h.kind === 'golfball') {
        for (let i = 0; i < 65; i++) {
          const y = (2 * i) / 65 - 1,
            a = i * 2.39996,
            d = Math.sqrt(1 - y * y);
          ball(g, '#c5c8c9', r * d * Math.sin(a), r * y, r * d * Math.cos(a), 0.115);
        }
      } else if (h.kind === 'shot') {
        tube(g, ink, 0, r, 0, 0.56, 0.45, 0.56);
        pole(g, gold, [0, r, 0], [0.7, r + 1, 0], 0.16);
        ball(g, '+#ff772a', 0.7, r + 1, 0, 0.44);
      } else
        for (let i = 0; i < 8; i++)
          ball(g, h.kind === 'amber' ? gold : cream, Math.sin(i * 2.4) * r * 0.72, Math.cos(i * 2.4) * r * 0.72, ((i % 2) - 0.5) * r, 0.25 * r);
      break;
    }
    case 'duck':
      ball(g, gold, 0, 1.55, 0, 2.1, 1.65, 2.6);
      ball(g, '#ffe436', 0, 3.5, 1.15, 1.77);
      ball(g, '#ff732d', 0, 3, 2.7, 1.26, 0.41, 1.04);
      for (const s of sides) {
        ball(g, ink, s * 0.78, 3.87, 2.65, 0.23);
        ball(g, '#ffda29', s * 1.75, 1.8, 0, 0.65, 1, 1.66);
      }
      break;
    case 'bumper':
      tire(g, ink, 0, 0.54, 0, 2, 2, 2, PI / 2);
      ball(g, red, 0, 1, 0, 2.15, 1, 2.15);
      ball(g, ink, 0, 1.65, -0.6, 1.3, 1.45, 0.9);
      for (const s of sides) ball(g, '+#ffff68', s, 1.32, 1.7, 0.42);
      tube(g, ink, 0, 3, -1.3, 0.1, 5, 0.1);
      ball(g, '+#ff3578', 0, 5.5, -1.3, 0.5);
      break;
    case 'drone':
      saucer(g, k, r);
      dy = 1.9;
      break;
    case 'rex':
      dinosaur(g, k, legs);
      break;
    default:
      return null;
  }
  k.batch(g, h.kind);
  for (const leg of legs) g.add(leg);
  const spin = ['golfball', 'snowball', 'amber'].includes(h.kind);
  const up = () => {
    g.visible = h.kind !== 'rex' || h.on;
    const angle = h.patrolAngle ?? 0, turn = Math.cos(angle);
    const stride = (h.s - h.s0) / 14;
    const bob = h.prize ? Math.sin(view.t * 4) * 0.32 : legs.length ? 0.35 * Math.abs(Math.sin(stride * TAU)) : 0;
    const bank = Math.atan(h.path.val(h.path.b, h.s)), grade = Math.atan(h.path.val(h.path.ty, h.s));
    g.position.set(h.x, h.y + dy + bob, h.z);
    g.rotation.set(grade, h.yaw + PI, bank, 'YXZ');
    if (spin) {
      // Roll by the distance travelled on both axes of the track.
      g.rotateX(-(h.s - h.s0) / r);
      g.rotateZ(-h.d / r);
    } else if (h.kind === 'duck' || h.kind === 'bumper') {
      g.rotateY(turn * 1.45);
      if (h.kind === 'duck') {
        g.rotateZ(0.12 * Math.sin(view.t * 4 + h.at));
        g.rotateX(0.07 * Math.cos(view.t * 3));
      }
    } else if (h.kind === 'drone') {
      g.position.y += 0.36 * Math.sin(view.t * 3 + h.at);
      g.rotateZ(-0.23 * turn);
      g.rotateY(h.c * TAU);
    } else if (h.kind === 'rex') {
      g.rotateY(PI);
      g.rotateZ(0.035 * Math.sin(stride * TAU));
    }
    // A 14-unit stride. Keep the grounded foot planted as the body passes it.
    legs.forEach((leg, i) => {
      const stride = ((h.s - h.s0) / 14 + i * 0.5) % 1;
      const swing = Math.max(0, (stride - 0.4) / 0.6);
      leg.position.z = stride < 0.4 ? 2.8 - stride * 14 : -2.8 * Math.cos(swing * PI);
      leg.position.y = h.y - g.position.y + 1.8 * Math.sin(swing * PI);
      leg.rotation.x = -0.14 * Math.sin(swing * PI);
    });
  };
  return { g, up };
}

export function makeHoops(view) {
  if (!view.race.hoops.length) return [];
  const k = (view.actorKit ??= kit(true));
  return view.race.hoops.map((h) => {
    const g = group(view.scene, h.x, h.y, h.z, h.yaw);
    k.ring(g, '+' + gold, 0, 0, 0, 3.1);
    k.ring(g, '+#fff8a8', 0, 0, 0, 2.87, 2.87, 0.9);
    for (let j = 0; j < 8; j++) k.rock(g, gold, Math.cos((j * PI) / 4) * 3.15, Math.sin((j * PI) / 4) * 3.15, 0, 0.44);
    // A travelling glint stays on the rim so the opening is always clear.
    for (const side of [-1, 1]) {
      const length = side > 0 ? 0.72 : 0.51;
      k.rock(g, '+#fff6be', side * 3.05, 0, 0.31, length, 0.115, 0.12);
      k.rock(g, '+#fff6be', side * 3.05, 0, 0.31, 0.115, length * 1.34, 0.12);
    }
    return { bit: h.bit, mesh: k.batch(g, 'hoop') };
  });
}
