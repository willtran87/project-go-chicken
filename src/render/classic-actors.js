import * as T from 'three';
import { makeProp, propParts } from './assets.js';
import { cream, gold, group, ink, kit, PI, red, sides, softenCloseup } from './tour-kit.js';
import { smooth } from '../race/path.js';

const Y = new T.Vector3(0, 1, 0);
const V = (...args) => new T.Vector3(...args);

// Only actors in the lane fade against the chase camera. The prop library
// is also used by the title screen and static scenery, so leave it untouched.
const closeMaterials = new WeakMap();
function closeMaterial(source) {
  if (!closeMaterials.has(source)) closeMaterials.set(source, softenCloseup(source.clone(), source));
  return closeMaterials.get(source);
}

export function movingProp(name) {
  const g = makeProp(name);
  for (const mesh of g.children) mesh.material = closeMaterial(mesh.material);
  return g;
}

// Both chefs stand on the table side of the bend. Keep the fork tips over
// the warning marker and solve the reach from shoulder to oven mitt.
export const CHEF_LANE = -19;
export function forkChef(h, view, makeShadow) {
  const k = (view.actorKit ??= kit(true));
  const g = new T.Group();
  const { ball, tube, box } = k;
  const x = CHEF_LANE - h.d, color = h.at === 22 ? '#eb4943' : '#2286a0';
  g.position.set(h.x, h.y, h.z);
  g.rotation.y = h.yaw + PI;
  const body = group(g, x, 0, 0);
  const head = group(body, 0, 10.6, 0, 0.62);
  const white = '#fff8ed';
  for (const s of sides) ball(g, color, x + s * 2.36, 0.98, 0.6, 2.23, 1.13, 3.6);
  ball(head, cream, 0, -1.6, 0, 6, 7.85, 5.86);
  ball(head, white, 0, 0.32, 0, 5.68, 7.8, 5.47);
  const hat = group(head, 0, 5.35, 0);
  tube(hat, white, 0, 1, 0, 4.72, 3.2, 4.72);
  tube(hat, color, 0, 0.22, 0, 4.82, 0.75, 4.82);
  for (let i = 0; i < 7; i++) ball(hat, white, 3.8 * Math.sin(2 * PI * i / 7), 3.78, 3.8 * Math.cos(2 * PI * i / 7), 2.8);
  ball(hat, white, 0, 4.51, 0, 3.92, 3.25, 3.92);
  const eyes = group(head, 0, 1.72, 5.17);
  for (const s of sides) {
    ball(eyes, ink, 1.62 * s, 0, 0, 0.64, 1.08, 0.52);
    ball(eyes, white, 1.62 * s + 0.13, 0.32, 0.47, 0.19);
    ball(head, '#ff8f66', 3.08 * s, 0.05, 4.54, 0.86, 0.48, 0.29, 0, s * 0.56);
    ball(head, color, 1.15 * s, -2.83, 5.43, 1.32, 0.99, 0.6, 0, 0, s * 0.27);
    box(head, ink, 1.64 * s, 3.04, 4.64, 1.78, 0.29, 0.55, 0, 0.34 * s, 0.22 * s);
  }
  ball(head, gold, 0, 0.02, 5.56, 1.86, 0.66, 1.33);
  ball(head, '#ef7725', 0, -0.61, 5.57, 1.45, 0.51, 0.97);
  ball(head, ink, 0, -2.87, 5.95, 0.58);
  ball(body, white, -5.1, 8.16, 0, 1.74, 3.4, 1.85, -0.5);
  ball(body, color, -5.3, 6.04, 1.45, 1.8, 2.28, 1.74);
  const elbow = ball(g, white, 0, 0, 0, 1.72);
  const shoulder = V(), grip = V(), axis = V(), direction = V();
  const sleeve = tube(g, white, 0, 0, 0, 1.66, 1, 1.66);
  const arm = tube(g, white, 0, 0, 0, 1.55, 1, 1.55);
  const mitt = group(g);
  ball(mitt, color, 0, 0, 0, 2.35, 2.86, 2.12);
  ball(mitt, color, 1.41, -0.75, 1.1, 1.26, 1.62, 1.2, 0, 0, -0.53);
  const pose = k.rig(g, 'egg chef');
  // The wooden tabletop sits 0.12 below the cloth. Keep contact readable
  // even when the shoes are outside the camera's dynamic shadow range.
  for (const s of sides) {
    const shadow = makeShadow();
    shadow.position.set(x + s * 2.36, -0.1, 0.6);
    shadow.scale.set(5.7, 1, 6.1);
    g.add(shadow);
  }
  const fork = movingProp('fork');
  // The model has 12.4 units of reach along +Z. The grip is at -9.
  fork.scale.set(1.38, 1.48, 0.83);
  fork.rotation.x = PI / 2;
  g.add(fork);
  const connect = (part, a, b) => {
    part.position.lerpVectors(a, b, 0.5);
    part.scale.y = direction.subVectors(b, a).length();
    part.quaternion.setFromUnitVectors(Y, direction.normalize());
  };
  const up = () => {
    const t = view.t + h.at, lift = h.lift;
    const recoil = Math.max(0, h.c - 0.63) * h.period;
    const bump = Math.sin(recoil * 17) * Math.exp(-recoil * 6);
    body.rotation.z = -0.089 + lift * 0.064 - 0.054 * bump;
    head.rotation.x = 0.13 + 0.08 * Math.sin(t * 2.5) + 0.1 * bump;
    hat.rotation.z = 0.08 * Math.sin(t * 2) + 0.14 * bump;
    eyes.scale.y = 1 - 0.96 * Math.pow(Math.max(0, Math.cos(t * 2)), 140);
    fork.position.set(0, 12.4 * fork.scale.z + lift * 9.6, -1.98);
    grip.set(0, fork.position.y + 9 * fork.scale.z, -0.9);
    mitt.position.copy(grip);
    mitt.rotation.z = -0.12 + 0.09 * lift;
    shoulder.set(x + 4.3 - 10 * body.rotation.z, 11.7, -0.9);
    const length = axis.subVectors(grip, shoulder).length();
    axis.normalize();
    elbow.position.lerpVectors(shoulder, grip, 0.5);
    elbow.position.addScaledVector(direction.set(0.42 * axis.y, -0.42 * axis.x, -0.91).normalize(), Math.sqrt(Math.max(0, 12.4 ** 2 - length ** 2 / 4)));
    connect(sleeve, shoulder, elbow.position);
    connect(arm, elbow.position, grip);
    pose();
    view.warnDisc(h);
  };
  return { g, up };
}

// Bind the original sculpt to a hip, knee and ankle. The segment lengths and
// neutral bend come from hut_leg() in blender/props.py.
function hutLeg(h) {
  const root = new T.Group(), hip = new T.Bone(), knee = new T.Bone(), ankle = new T.Bone();
  root.add(hip);
  hip.add(knee);
  knee.add(ankle);
  knee.position.set(0, -10, -4);
  ankle.position.set(0, -11, 4.6);
  const thigh = knee.position.clone(), shin = ankle.position.clone();
  const upper = thigh.length(), lower = shin.length();
  thigh.normalize();
  shin.normalize();
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton([hip, knee, ankle]);
  for (const { geometry, material } of propParts('hut_leg')) {
    const geo = geometry.clone(), p = geo.attributes.position;
    geo.userData = {};
    const ids = new T.Uint16BufferAttribute(new Uint16Array(4 * p.count), 4);
    const weights = new T.Float32BufferAttribute(new Float32Array(4 * p.count), 4);
    for (let i = 0; i < p.count; i++) {
      const depth = -p.getY(i), joint = depth < 15 ? 0 : 1;
      const blend = joint ? smooth(18.5, 19.6, depth) : smooth(8.7, 11.2, depth);
      ids.setXY(i, joint, joint + 1);
      weights.setXY(i, 1 - blend, blend);
    }
    geo.setAttribute('skinIndex', ids);
    geo.setAttribute('skinWeight', weights);
    const mesh = new T.SkinnedMesh(geo, closeMaterial(material));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.bind(skeleton, new T.Matrix4());
    mesh.frustumCulled = false;
    root.add(mesh);
  }
  root.position.set(h.x, h.y, h.z);
  root.rotation.set(Math.atan(h.path.val(h.path.ty, h.s)), h.yaw + PI, Math.atan(h.path.val(h.path.b, h.s)), 'YXZ');
  const target = V(), bend = V(), joint = V(), axis = V(), direction = V();
  const shinRotation = new T.Quaternion();
  ankle.scale.set(0.83, 1, 0.66);
  const solve = (height, roll) => {
    hip.position.set(roll, height - h.y - 1.96, 0);
    target.set(0, 1.42 + 8.5 * h.lift, -1.7 + 1.4 * h.lift);
    const d = axis.subVectors(target, hip.position).length();
    axis.normalize();
    const along = (d * d + upper * upper - lower * lower) / (2 * d);
    bend.set(0, 0, -1).addScaledVector(axis, axis.z).normalize();
    joint.copy(hip.position).addScaledVector(axis, along).addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)));
    hip.quaternion.setFromUnitVectors(thigh, direction.subVectors(joint, hip.position).normalize());
    shinRotation.setFromUnitVectors(shin, direction.subVectors(target, joint).normalize());
    knee.quaternion.copy(hip.quaternion).invert().multiply(shinRotation);
    ankle.quaternion.copy(shinRotation).invert();
    ankle.rotateX(-0.29 * h.lift);
  };
  return { root, solve };
}

export function walkingHut(a, b, view) {
  const g = new T.Group(), house = makeProp('hut');
  const left = hutLeg(a), right = hutLeg(b);
  house.scale.setScalar(1.35);
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, y = (a.y + b.y) / 2;
  const lamp = view.world.glow(x, y + 33, z, '#ffb040', 34, null, 0.7);
  const yaw = a.yaw + PI;
  g.add(house, left.root, right.root);
  const up = () => {
    const lean = a.lift - b.lift;
    const rebound = (h) => {
      const t = Math.max(0, h.c - 0.63) * h.period;
      return Math.sin(t * 14) * Math.exp(-t * 6);
    };
    const floor = y + 20.24 + (a.lift + b.lift) * 0.82 - 0.87 * (rebound(a) + rebound(b));
    const sway = -lean * 0.83;
    house.position.set(x + Math.cos(yaw) * sway, floor, z - Math.sin(yaw) * sway);
    house.rotation.set(0.023 * Math.sin(view.t * 2), yaw, lean * 0.074, 'YXZ');
    left.solve(floor + 0.25 * lean, sway);
    right.solve(floor - 0.25 * lean, sway);
    lamp.position.copy(house.position);
    lamp.position.y += 12;
    view.warnDisc(a);
    view.warnDisc(b);
  };
  return { h: a, g, up };
}

// Parts of these baked models share materials. Split only the runtime copy
// into rigid assemblies, preserving the original normals and vertex colours.
function splitProp(name, groups, select) {
  for (const { geometry, material } of propParts(name)) {
    const { position, color } = geometry.attributes, index = geometry.index;
    const bins = groups.map(() => []);
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
      const x = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
      const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
      const z = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3;
      bins[select(Math.abs(x), y, z, color, a)].push(a, b, c);
    }
    bins.forEach((indices, i) => {
      if (!indices.length) return;
      const geo = new T.BufferGeometry();
      for (const [key, attr] of Object.entries(geometry.attributes)) geo.setAttribute(key, attr);
      geo.setIndex(indices);
      const mesh = new T.Mesh(geo.toNonIndexed(), closeMaterial(material));
      mesh.castShadow = mesh.receiveShadow = true;
      groups[i].add(mesh);
    });
  }
}

export function tractor(h, view) {
  const g = new T.Group(), chassis = group(g);
  const axle = (y, z) => {
    const pivot = group(g, 0, y, z);
    return { pivot, wheels: group(pivot, 0, -y, -z), y, z };
  };
  const rear = axle(3.1, -2.4), front = axle(1.8, 4.6);
  const fenders = group(chassis, 0, 0.74);
  // Only the green mudguards and tyres extend beyond the hood and cab.
  splitProp('tractor', [chassis, rear.wheels, front.wheels, fenders], (x, y, z, color, i) => {
    if (x < 1.82 || y > 7) return 0;
    if (y > 5.72 && color.getY(i) > color.getX(i) * 1.5) return 3;
    return z < 1.5 ? 1 : 2;
  });
  const k = (view.actorKit ??= kit(true));
  // A little driver under the canopy, leaning into the wheel.
  const driver = group(chassis, 0, 5.03, -2.82);
  k.ball(driver, cream, 0, 1.28, 0, 1.27, 1.48, 1.18);
  k.ball(driver, cream, 0, 2.66, 0.39, 1.13, 1.18, 1.12);
  for (const side of sides) {
    k.ball(driver, ink, side * 0.66, 2.82, 1.23, 0.19, 0.25, 0.19);
    k.ball(driver, '#efb853', side * 1.02, 1.42, 0.71, 0.55, 0.67, 1, 0.23);
  }
  k.ball(driver, gold, 0, 2.5, 1.46, 0.53, 0.33, 0.55);
  k.ball(driver, red, 0, 3.82, 0.33, 0.28, 0.43, 0.69);
  k.batch(driver, 'tractor driver');

  const path = h.path, width = path.val(path.w, h.s) + path.val(path.sh, h.s);
  const face = h.face ?? 1, sample = {}, exhaust = V();
  const ground = (d) => {
    const p = path.pos(h.s, d, sample);
    if (Math.abs(d) <= width) return p.y;
    return view.world.height(p.x, p.z);
  };
  const up = (dt) => {
    const a = ground(h.d + face * rear.z), b = ground(h.d + face * front.z);
    const pitch = Math.atan2(a - b, front.z - rear.z);
    const grade = Math.atan(path.val(path.ty, h.s)) * face;
    g.position.set(h.x, a + (b - a) * -rear.z / (front.z - rear.z) + 0.13, h.z);
    g.rotation.set(pitch, h.yaw - face * PI / 2, grade, 'YXZ');
    for (const wheel of [rear, front]) wheel.pivot.rotation.x = face * h.d / (wheel.y + 0.13);
    chassis.position.y = 0.045 * h.speed * Math.sin(h.d * 2);
    driver.rotation.x = 0.08 + 0.054 * Math.sin(view.t * 4);
    for (const gate of view.world.gates ?? []) {
      gate.rotation.y = gate.userData.yaw + gate.userData.way * 1.75 * smooth(h.dc + h.span - 0.5, h.dc + h.span - 5, h.d);
    }
    if (h.speed > 0.3 && Math.random() < dt * 24) {
      chassis.localToWorld(exhaust.set(1, 9.15, 4));
      view.puff(exhaust.x, exhaust.y, exhaust.z, [0.3, 0.27, 0.27], 1.1, 0.6, 2.5);
    }
  };
  return { g, up };
}

export function alignToRoad(g, h, offset = 0) {
  g.position.set(h.x, h.y + offset, h.z);
  g.rotation.set(-Math.atan(h.path.val(h.path.ty, h.s)), h.yaw, -Math.atan(h.path.val(h.path.b, h.s)), 'YXZ');
}

export function hurdle(h, view) {
  const g = new T.Group();
  alignToRoad(g, h);
  g.scale.x = 0.83;
  const pivot = group(g, 0, 0.19);
  // The original bar peaks at 2.1 m. Keep its feet and hinge on the ground.
  pivot.scale.y = (h.height - pivot.position.y) / (2.1 - pivot.position.y);
  splitProp('hurdle', [g, group(pivot, 0, -0.19)], (x, y, z) => y < 0.32 && Math.abs(z) > 0.18 ? 0 : 1);
  let angle = 0;
  const up = (dt) => {
    const down = h.down > view.race.time;
    angle += ((down ? 1 : 0) - angle) * (1 - Math.exp(-dt * (down ? 14 : 4)));
    pivot.rotation.x = angle * 1.53;
  };
  return { g, up };
}

export function rollingEgg(h, makeShadow) {
  const g = new T.Group(), egg = movingProp('bowling'), shadow = makeShadow();
  const size = 2.9;
  egg.scale.setScalar(size);
  shadow.scale.set(3.7, 1, 3.4);
  shadow.position.y = 0.055;
  g.add(egg, shadow);
  // Contact height varies with the narrow and broad ends of the egg.
  const profile = propParts('bowling')[0].geometry.attributes.position;
  const up = () => {
    alignToRoad(g, h);
    const angle = h.d / 1.92, c = Math.cos(angle), s = Math.sin(angle);
    let lowest = 0;
    for (let i = 0; i < profile.count; i++) lowest = Math.min(lowest, profile.getX(i) * s + profile.getY(i) * c);
    egg.position.y = -lowest * size;
    egg.rotation.z = angle;
  };
  return { g, up };
}

export function pumpkin(h, view, makeShadow) {
  const g = new T.Group(), jack = movingProp('jack'), shadow = makeShadow();
  g.add(jack, shadow);
  shadow.position.y = 0.06;
  shadow.scale.set(4, 1, 3.6);
  const up = () => {
    alignToRoad(g, h);
    const beat = (view.t * 1.42 + h.phase) % 1;
    const flight = Math.max(0, (beat - 0.19) / 0.81);
    const hop = 4 * flight * (1 - flight);
    const squash = beat < 0.19 ? Math.sin(beat * PI / 0.19) : 0;
    jack.rotation.set(-0.08 * hop, PI, 0.19 * Math.cos(h.patrolAngle) * hop, 'YXZ');
    jack.scale.set(1 + 0.065 * squash, 1 - 0.12 * squash, 1 + 0.065 * squash);
    jack.position.y = 0.19 + 0.86 * hop;
    shadow.material.opacity = 0.53 - 0.32 * hop;
  };
  return { g, up };
}
