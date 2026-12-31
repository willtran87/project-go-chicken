import * as THREE from 'three';

let art;
function chevrons() {
  if (art) return art;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  g.globalAlpha = 0.26; g.fillRect(0, 0, 128, 128); g.globalAlpha = 0.95; g.fillRect(0, 0, 7, 128); g.fillRect(121, 0, 7, 128); // a pale strip with firm edges, so it reads as a lane
  for (const [y, a] of [[44, 1], [84, 0.55], [124, 0.25]]) { g.globalAlpha = a; g.lineWidth = 15; g.beginPath(); g.moveTo(22, y); g.lineTo(64, y - 32); g.lineTo(106, y); g.stroke(); }
  art = new THREE.CanvasTexture(c); art.userData.keep = true;
  return art;
}

/** Vane's Tailwind, drawn along the road. `at(e, d, out)` finds the spot `e` along the lane and `d` across the road. */
export function windLane(scene, w, at) {
  const n = Math.max(2, Math.ceil(w.len / 2.5)), pos = [], uv = [], index = [], p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const e = (i / n) * w.len;
    for (const side of [-1, 1]) { at(e, w.d + side * w.half, p); pos.push(p.x, p.y, p.z); uv.push(side > 0 ? 1 : 0, e / 5); }
    if (i < n) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(index);
  const map = chevrons().clone(); map.userData = {}; map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true; // only the original is kept: a copy goes with its race, even one that ends mid-gust
  const mat = new THREE.MeshBasicMaterial({ map, color: '#9fe8ff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 4; m.frustumCulled = false; scene.add(m);
  let t = 0;
  return { step(dt) {
    t += dt; map.offset.y = -((t * 3.2) % 1);
    mat.opacity = 0.92 * Math.min(1, t * 4, Math.max(0, w.left) * 1.5);
    if (w.left > 0) return true;
    scene.remove(m); geo.dispose(); map.dispose(); mat.dispose();
    return false;
  } };
}
