import * as THREE from 'three';
import { clamp, smooth } from '../race/path.js';
import { propParts } from './assets.js';

// Model-space dimensions from cow() in blender/props.py. The nose points along +Z.
const SCALE = 0.62, STRIDE = 4, STANCE = 0.62, SEGMENT = 2.1;

/** Skin only the crossing cow. The herd in the fields still shares the static prop. */
export function walkingCow(h, makeShadow) {
  const root = new THREE.Group(), pivot = new THREE.Group(), bones = [];
  root.name = 'cow'; root.add(pivot);
  const joint = (parent, x, y, z) => {
    const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); bones.push(b);
    return b;
  };
  const body = joint(pivot, 0, 0, 0), head = joint(body, 0, 6.8, 3.4), tail = joint(body, 0, 7.8, -3.9);
  // A four-beat walk: each hind hoof lands just before the forefoot on that side.
  const legs = [[-1, -2.9], [-1, 2.8], [1, -2.9], [1, 2.8]].map(([side, z], i) => {
    const hip = joint(body, side * 1.35, 4.5, z), knee = joint(hip, 0, -SEGMENT, 0), hoof = joint(knee, 0, -SEGMENT, 0);
    const shadow = makeShadow(); shadow.scale.setScalar(1.9); shadow.position.set(hip.position.x, 0.065, z); pivot.add(shadow);
    return { hip, knee, hoof, shadow, beat: i / 4, bend: Math.sign(z) };
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  for (const part of propParts('cow')) {
    const geo = part.geometry.clone(), pos = geo.attributes.position;
    geo.userData = {}; // release this copy with the race
    const indices = new THREE.Uint16BufferAttribute(new Uint16Array(pos.count * 4), 4);
    const weights = new THREE.Float32BufferAttribute(new Float32Array(pos.count * 4), 4);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      let a = body, b = body, w = 0;
      if (z < -4.05) { b = tail; w = smooth(-4.05, -4.5, z); }
      else if (y > 5) { b = head; w = smooth(3.4, 5.3, z); }
      else if (Math.abs(z) > 1.7 && Math.abs(x) > 0.4) {
        const { hip, knee, hoof } = legs[(x > 0 ? 2 : 0) + (z > 0 ? 1 : 0)];
        if (y > 3.2) {
          const radius = Math.hypot(x - hip.position.x, z - hip.position.z);
          b = hip; w = smooth(5, 3.2, y) * smooth(1.25, 0.72, radius);
        } else if (y > 1.5) { a = hip; b = knee; w = smooth(3.1, 1.7, y); }
        else { a = knee; b = hoof; w = smooth(1.45, 0.65, y); }
      }
      indices.setXY(i, bones.indexOf(a), bones.indexOf(b)); weights.setXY(i, 1 - w, w);
    }
    geo.setAttribute('skinIndex', indices); geo.setAttribute('skinWeight', weights);
    const mesh = new THREE.SkinnedMesh(geo, part.material);
    mesh.bind(skeleton, new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true;
    pivot.add(mesh);
  }
  root.scale.setScalar(SCALE);
  root.rotation.set(-Math.atan(h.path.val(h.path.ty, h.s)), h.yaw, -Math.atan(h.path.val(h.path.b, h.s)), 'YXZ');
  const heading = () => Math.PI * (0.5 - smooth(-0.48, 0.48, Math.cos(h.patrolAngle)));
  let lastD = h.d, yaw = heading(), phase = 0;
  root.walk = () => {
    root.position.set(h.x, h.y, h.z);
    const turn = heading() - yaw, travel = (h.d - lastD) / SCALE;
    lastD = h.d; yaw += turn; pivot.rotation.y = yaw;
    // A pivot also takes steps, even as forward speed falls to zero at the verge.
    const distance = Math.hypot(travel, turn * 3.2);
    if (!distance) return;
    phase = (phase + distance / STRIDE) % 1;
    const angle = phase * Math.PI * 2;
    body.position.set(0.09 * Math.sin(angle), -0.23 + 0.055 * Math.cos(2 * angle), 0);
    head.rotation.x = 0.055 * Math.sin(2 * angle - 0.6);
    tail.rotation.z = 0.22 * Math.sin(angle + 0.7);
    for (const { hip, knee, hoof, shadow, beat, bend } of legs) {
      const t = (phase + 1 - beat) % 1, swing = clamp((t - STANCE) / (1 - STANCE), 0, 1);
      // Move back at road speed while planted, then lift and swing through.
      const reach = STRIDE * (STANCE / 2 - t + smooth(0, 1, swing)) / distance;
      const x = reach * (hip.position.z * turn - travel * Math.cos(yaw)) - body.position.x;
      const z = reach * (-hip.position.x * turn - travel * Math.sin(yaw));
      const lift = 0.67 * Math.sin(Math.PI * swing) ** 2, down = 2 * SEGMENT + body.position.y - lift;
      shadow.position.set(hip.position.x + body.position.x + x, 0.065, hip.position.z + z);
      shadow.material.opacity = 0.6 - 0.55 * lift;
      // Two equal links, opposite bends for the front knees and rear hocks.
      const flex = bend * Math.acos(Math.min(1, Math.hypot(x, down, z) / (2 * SEGMENT)));
      hip.rotation.set(-Math.atan2(z, Math.hypot(x, down)) - flex, 0, Math.atan2(x, down), 'ZXY');
      knee.rotation.x = 2 * flex;
      hoof.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
    }
  };
  root.walk();
  return root;
}
