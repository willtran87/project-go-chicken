import * as THREE from 'three';
import { CAST } from '../race/racer.js';
import { makeProp } from '../render/assets.js';
import { Character } from '../render/character.js';
import { itemProp } from '../render/item-props.js';

/** Portraits and item pictures, photographed from the real models when the game starts. */
export async function shootIcons(renderer) {
  const S = 256, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60), rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.FloatType, samples: 4 }), px = new Float32Array(S * S * 4), out = { face: {}, item: {} };
  const key = new THREE.DirectionalLight('#fff2dc', 3.6), rim = new THREE.DirectionalLight('#9fd0ff', 2.4); key.position.set(2.5, 4, 5); rim.position.set(-4, 3, -4); scene.add(key, rim, new THREE.HemisphereLight('#dfeaff', '#c49a78', 1.7));
  const env = new THREE.Scene(); env.background = new THREE.Color('#b8c4d8'); for (const [x, y, z, w] of [[4, 5, 3, 3], [-5, 3, 2, 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, w * 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.8, 4.4), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }
  const pm = new THREE.PMREMGenerator(renderer), e = pm.fromScene(env, 0.03); scene.environment = e.texture; scene.environmentIntensity = 0.7;
  const c2 = document.createElement('canvas'); c2.width = c2.height = S; const g = c2.getContext('2d'), snap = () => {
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); const I = g.createImageData(S, S), d = I.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = (y * S + x) * 4, b = ((S - 1 - y) * S + x) * 4, al = px[a + 3]; for (let k = 0; k < 3; k++) { let v = al > 0 ? px[a + k] / al : 0; v = v > 0.76 ? 1 - 0.24 * Math.exp(-(v - 0.76) / 0.3) : v; d[b + k] = 255 * v ** (1 / 2.2); } d[b + 3] = Math.min(1, al) * 255; }
    g.putImageData(I, 0, 0); return c2.toDataURL('image/webp', 0.92);
  };
  renderer.shadowMap.enabled = false;
  for (const spec of CAST) {
    const ch = await Character.create(spec, { rich: false, rimPower: 0.5 }); ch.root.scale.setScalar(1); scene.add(ch.root); ch.play('idle'); for (let i = 0; i < 4; i++) ch.update(0.02, { state: 'run', grounded: true, look: 0.1 }); ch.root.updateMatrixWorld(true);
    const h = ch.bones.head.getWorldPosition(new THREE.Vector3()), t = { disco: 0.10, squeaks: -0.02, scorch: 0.12, pip: 0.03, duchess: 0.12, vane: 0.08, lucky: 0.04, tock: 0.03, dottie: 0.1, houdini: 0.17 }[spec.id] ?? 0.05, d = { disco: 3.1, pip: 2.5, scorch: 3.0, squeaks: 2.3, stilts: 2.3, duchess: 2.9, vane: 2.7, lucky: 2.6, tock: 2.55, dottie: 2.7, houdini: 3.45 }[spec.id] ?? 2.45;
    cam.position.set(h.x + d * 0.62, h.y + 0.24, h.z + d); cam.lookAt(h.x, h.y + t, h.z + 0.06); cam.updateMatrixWorld(); out.face[spec.id] = snap(); scene.remove(ch.root); ch.dispose();
  }
  const shot = (name, objs, { yaw = 0.6, pitch = 0.3, pad = 1.12 } = {}) => {
    const o = new THREE.Group(); for (const [n, x = 0, y = 0, z = 0, r = 0, s = 1, rx = 0] of objs) { const p = itemProp(n); p.position.set(x, y, z); p.rotation.set(rx, r, 0); p.scale.setScalar(s); o.add(p); } scene.add(o); o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()), d = (b.radius * pad) / Math.sin((cam.fov * Math.PI) / 360); cam.position.set(b.center.x + Math.sin(yaw) * Math.cos(pitch) * d, b.center.y + Math.sin(pitch) * d, b.center.z + Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(b.center); cam.updateMatrixWorld(); out.item[name] = snap(); scene.remove(o);
  };
  shot('scarecrow', [['scarecrow']], { yaw: 0.45, pitch: 0.12, pad: 0.94 }); shot('magnet', [['magnet', 0, 0, 0, 0, 1, 0]], { yaw: 0.45, pitch: 0.16 }); shot('rain', [['rain']], { yaw: 0.2, pitch: 0.1, pad: 0.96 });
  shot('pepper', [['pepper']]); shot('pepper3', [['pepper', -0.62, 0, 0, 0.3], ['pepper', 0.62, 0, 0, -0.3], ['pepper', 0, 0.55, 0.3]]); shot('fried', [['fried', 0, 0, 0, 0, 1, 0.5]], { yaw: 0.2, pitch: 0.62 }); shot('bowling', [['bowling']], { yaw: 0.3 }); shot('chick', [['chick']], { yaw: 0.5 }); shot('shell', [['shell_top']], { pitch: 0.12 }); shot('crow', [['horn']], { yaw: 1.0 }); shot('golden', [['golden']]); shot('fox', [['fox_head']], { yaw: 0.5, pitch: 0.12, pad: 0.95 }); shot('kernel', [['kernel']], { yaw: 0.2, pitch: 0.1 }); shot('trophy', [['trophy']], { pitch: 0.12 }); shot('egg', [['crate_egg']], { pitch: 0.1 });
  renderer.shadowMap.enabled = true; renderer.setRenderTarget(null); rt.dispose(); e.dispose(); pm.dispose();
  return out;
}
