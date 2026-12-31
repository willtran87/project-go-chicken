// The items that aren't in items.glb, built from simple shapes. Each one shares
// its geometry, and one material does for all of them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeProp, propMaterial } from './assets.js';

/** One painted shape: rotated, then moved. */
function part(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return g;
}
const box = (...a) => new THREE.BoxGeometry(...a), tube = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n), ball = (r) => new THREE.SphereGeometry(r, 14, 10);

const SHAPES = {
  // A spare one off the farm: straw arms, a patched shirt and a hat with opinions.
  scarecrow: () => {
    const wood = '#7a5230', straw = '#e8b84a', shirt = '#c8452f', out = [
      part(tube(0.07, 0.09, 1.5), wood, 0, 0.75, 0), part(tube(0.055, 0.055, 1.7), wood, 0, 1.28, 0, 0, 0, Math.PI / 2),
      part(tube(0.24, 0.36, 0.8, 9), shirt, 0, 1.08, 0), part(tube(0.13, 0.15, 1.18, 8), shirt, 0, 1.3, 0, 0, 0, Math.PI / 2),
      part(box(0.2, 0.2, 0.05), '#3f7fb0', 0.1, 1.0, 0.31, -0.12, 0, 0.2), part(ball(0.29), '#ecd29a', 0, 1.78, 0),
      part(ball(0.05), '#2a1d1a', -0.11, 1.84, 0.25), part(ball(0.05), '#2a1d1a', 0.11, 1.84, 0.25), part(new THREE.ConeGeometry(0.06, 0.24, 6), '#f0782a', 0, 1.76, 0.36, Math.PI / 2),
      part(tube(0.52, 0.55, 0.06, 14), '#8a5f34', 0, 1.98, 0, 0.06, 0, 0.1), part(new THREE.ConeGeometry(0.31, 0.5, 10), '#9c6d3d', -0.03, 2.22, 0, 0.06, 0, 0.16), part(tube(0.315, 0.325, 0.09, 12), shirt, 0, 2.03, 0, 0.06, 0, 0.1),
    ];
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) out.push(part(new THREE.ConeGeometry(0.035, 0.34, 4), straw, s * 0.72, 1.3 + (i - 2) * 0.05, (i % 2 - 0.5) * 0.1, 0, 0, -s * (Math.PI / 2 + (i - 2) * 0.24)));
    for (let i = 0; i < 9; i++) { const a = i * 0.7; out.push(part(new THREE.ConeGeometry(0.045, 0.34, 4), straw, Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3, Math.PI + Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35)); }
    return out;
  },
  // A horseshoe with cream tips, open end up.
  magnet: () => {
    const red = '#e0352f', tip = '#fff0d2', w = 0.3;
    return [part(new THREE.TorusGeometry(0.46, w / 2, 12, 22, Math.PI), red, 0, 0.62, 0, 0, 0, Math.PI), ...[-0.46, 0.46].flatMap((x) => [part(tube(w / 2, w / 2, 0.4, 14), red, x, 0.82, 0), part(tube(w / 2 + 0.012, w / 2 + 0.012, 0.28, 14), tip, x, 1.14, 0)])];
  },
  // Dark and sulky, with a few drops that only the picture needs.
  cloud: () => [[0, 0, 0, 0.52], [-0.5, -0.08, 0.05, 0.36], [0.52, -0.06, -0.02, 0.38], [0.2, 0.28, 0.02, 0.38], [-0.24, 0.24, -0.04, 0.35], [0.1, -0.1, 0.32, 0.34], [-0.1, -0.1, -0.32, 0.34]].map(([x, y, z, r], i) => part(ball(r), i > 2 && i < 5 ? '#b4bdd6' : '#98a3c2', x, y, z)),
  drops: () => [-0.5, -0.05, 0.42].flatMap((x, i) => { const y = -0.78 - (i % 2) * 0.16; return [part(ball(0.115), '#4db8f0', x, y, 0.1), part(new THREE.ConeGeometry(0.1, 0.26, 10), '#4db8f0', x, y + 0.15, 0.1)]; }),
};
const PARTS = { scarecrow: ['scarecrow'], magnet: ['magnet'], cloud: ['cloud'], rain: ['cloud', 'drops'] }, made = {};

/** Any item's model by name, whether it is one of these or came out of items.glb. */
export function itemProp(name, options) {
  if (!PARTS[name]) return makeProp(name, options);
  const g = new THREE.Group(); g.name = name;
  for (const k of PARTS[name]) {
    if (!made[k]) { made[k] = mergeGeometries(SHAPES[k]()); made[k].userData.keep = true; }
    const m = new THREE.Mesh(made[k], propMaterial('matte')); m.castShadow = name === 'scarecrow'; m.receiveShadow = true; g.add(m);
  }
  return g;
}
