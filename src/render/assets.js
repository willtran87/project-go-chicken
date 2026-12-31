import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const base = import.meta.env?.BASE_URL ?? './';
export const url = (p) => base + p;

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
/** Shared clock and wind for everything that sways. */
export const shared = { time: { value: 0 }, wind: { value: 1 }, samples: { value: 4 } }; // samples: how many each pixel is drawn with

/** A dropped connection should cost a moment, not the whole game. */
export const retry = (fn, n = 4) => fn().catch((e) => { if (n <= 1) throw e; return new Promise((ok) => setTimeout(ok, 350 * (5 - n))).then(() => retry(fn, n - 1)); });

const once = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };
export const loadModel = (name) => once('m:' + name, () => retry(() => gltf.loadAsync(url(`models/${name}.glb`))).then((g) => { g.scene.traverse((o) => { if (o.geometry) o.geometry.userData.keep = true; }); return g; }));

export function loadTexture(name, srgb = true) {
  return once('t:' + name, () => retry(() => new Promise((ok, no) => new THREE.TextureLoader().load(url(`textures/${name}.webp`), (t) => {
    t.userData.keep = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; ok(t);
  }, undefined, no))));
}

/** Leaves and stalks bend in the breeze; everything else keeps still. */
export function sway(mat, amount = 1) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.time; s.uniforms.uWind = shared.wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        #ifdef USE_INSTANCING
        vec3 wp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
        vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif
        float h = max(position.y, 0.0), a = uTime * 1.5 + wp.x * 0.11 + wp.z * 0.09;
        float k = ${amount.toFixed(3)} * uWind * min(h * 0.022, 0.42);
        transformed.x += (sin(a) + 0.45 * sin(a * 2.7 + wp.z)) * k; transformed.z += (cos(a * 0.8) + 0.45 * sin(a * 3.1 + wp.x)) * k * 0.7;
        transformed.y += sin(a * 3.3 + wp.x * 2.0) * k * 0.16;
      }`);
  };
  mat.customProgramCacheKey = () => 'sway' + amount;
  return mat;
}

const mats = {};
export function propMaterial(name) {
  if (mats[name]) return mats[name];
  const o = { vertexColors: true, side: THREE.FrontSide };
  const M = (p) => new THREE.MeshStandardMaterial({ ...o, ...p });
  mats.matte ??= M({ roughness: 0.86 });
  mats.gloss ??= M({ roughness: 0.34, envMapIntensity: 1.1 });
  mats.metal ??= M({ roughness: 0.27, metalness: 0.92, envMapIntensity: 1.5 });
  mats.leaf ??= sway(M({ roughness: 0.8, side: THREE.DoubleSide }));
  if (!mats.glow) {
    mats.glow = M({ roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 2.4 });
    mats.glow.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); };
  }
  return mats[name] ?? mats.matte;
}

const sets = new Map(); // prop name -> [{ geometry, material }]
export async function loadProps(...groups) {
  for (const g of await Promise.all(groups.map(loadModel))) {
    g.scene.updateMatrixWorld(true);
    for (const node of g.scene.children) {
      if (sets.has(node.name)) continue;
      const parts = [];
      node.traverse((m) => {
        if (!m.isMesh) return;
        const geometry = m.geometry.clone();
        dequantize(geometry); geometry.applyMatrix4(m.matrixWorld); geometry.userData.keep = true;
        parts.push({ geometry, material: propMaterial(m.material.name) });
      });
      sets.set(node.name, parts);
    }
  }
}

/** meshopt packs positions into integers; unpack them so geometry can be moved and measured. */
function dequantize(g) {
  for (const k of ['position', 'normal']) {
    const a = g.attributes[k];
    if (!a || (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute)) continue;
    const o = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); }
    g.setAttribute(k, new THREE.BufferAttribute(o, 3));
  }
}

export const propParts = (name) => { const p = sets.get(name); if (!p) throw new Error(`No model called ${name}`); return p; };

export function makeProp(name, { shadow = true } = {}) {
  const g = new THREE.Group();
  for (const p of propParts(name)) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = shadow && p.material.name !== 'glow'; m.receiveShadow = true; g.add(m); }
  g.name = name;
  return g;
}

/** Hand a finished scene's memory back to the graphics card, sparing everything the cache still owns. */
export function release(scene) {
  const tex = (t) => { if (t?.isTexture && !t.userData.keep) t.dispose(); };
  scene.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.isSkinnedMesh) o.skeleton.dispose();
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    if (o.isLight) o.dispose?.();
    for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) tex(v); for (const u of Object.values(m.uniforms ?? {})) tex(u.value); }
  });
}

/** Collects lots of copies of props and turns them into instanced batches, split up by area. */
export class Scatter {
  constructor(cell = 130) { this.cell = cell; this.map = new Map(); this.o = new THREE.Object3D(); }

  add(name, x, y, z, { yaw = 0, s = 1, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1, color = null } = {}) {
    const o = this.o;
    o.position.set(x, y, z); o.rotation.set(pitch, yaw, roll, 'YXZ'); o.scale.set(s * sx, s * sy, s * sz); o.updateMatrix();
    const k = `${name}|${Math.floor(x / this.cell)}|${Math.floor(z / this.cell)}`;
    if (!this.map.has(k)) this.map.set(k, { name, m: [], c: [] });
    const e = this.map.get(k);
    e.m.push(o.matrix.clone()); e.c.push(color);
  }

  build(parent, { shadow = () => true } = {}) {
    for (const { name, m, c } of this.map.values()) for (const p of propParts(name)) {
      const I = new THREE.InstancedMesh(p.geometry, p.material, m.length);
      m.forEach((x, i) => { I.setMatrixAt(i, x); if (c[i]) I.setColorAt(i, c[i]); });
      I.name = name; I.castShadow = shadow(name); I.receiveShadow = true; I.computeBoundingSphere(); I.matrixAutoUpdate = false;
      parent.add(I);
    }
    this.map.clear();
  }
}

let blobTex;
export function shadowTexture() {
  blobTex ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), x = g.createRadialGradient(32, 32, 4, 32, 32, 31); x.addColorStop(0, 'rgba(0,0,0,1)'); x.addColorStop(0.5, 'rgba(0,0,0,.55)'); x.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = x; g.fillRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(c); map.userData.keep = true; return map; })();
  return blobTex;
}
