import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { clamp, lerp, smooth } from '../race/path.js';
import { loadModel, makeProp } from './assets.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();

/** Feathers get a soft velvety rim; everything can be scorched, gilded or flashed. */
function dress(src, kind, fx, rich) {
  const C = rich && kind === 'feather' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new C({ vertexColors: true, side: kind === 'feather' || kind === 'cloth' ? THREE.DoubleSide : THREE.FrontSide, roughness: { feather: 0.78, skin: src.roughness, eye: 0.06, cloth: 0.88 }[kind] ?? src.roughness, metalness: src.metalness, envMapIntensity: kind === 'eye' ? 1.6 : 0.9 });
  if (m.isMeshPhysicalMaterial) { m.sheen = 0.55; m.sheenRoughness = 0.5; m.sheenColor.set('#fff3e6'); }
  m.name = kind;
  if (kind === 'ember') m.emissive.set('#ff4a12');
  m.onBeforeCompile = (s) => {
    s.uniforms.uFx = fx.v; s.uniforms.uRim = fx.rim;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uFx; uniform vec3 uRim;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.014, 0.016) + l * 0.05, uFx.x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.50, 0.045) * (0.45 + l * 0.75), uFx.y); }`)
      .replace('#include <opaque_fragment>', `{ float r = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.2) * (gl_FrontFacing ? 1.0 : 0.0); outgoingLight += uRim * r * (0.25 + 0.75 * clamp(normal.y * 0.5 + 0.5, 0.0, 1.0)) * (0.35 + diffuseColor.rgb);
        outgoingLight += vec3(1.0, 0.56, 0.08) * uFx.y * (0.10 + r * 1.5); outgoingLight = mix(outgoingLight, vec3(2.4), uFx.z); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'bird' + kind + (m.isMeshPhysicalMaterial ? 'p' : 's');
  return m;
}

const TAIL_GIVE = { duchess: 0.5, vane: 0.2, lucky: 0.25, dottie: 0.45, houdini: 0.25 };
const SPRUNG = { tail1: [0.5, 1], tail2: [0.8, 1], tail3: [1.1, 1], comb: [1.0, 1], wattle: [1.5, -1], scarf1: [0.7, 1], scarf2: [1.0, 1], scarf3: [1.3, 1] };

export class Character {
  static async create(spec, opts) { return new Character(spec, await loadModel(spec.id), opts); }

  constructor(spec, gltf, { rich = true, shadow = true, rim = '#ffffff', rimPower = 0.35 } = {}) {
    this.spec = spec;
    this.fx = { v: { value: new THREE.Vector4(0, 0, 0, 0) }, rim: { value: new THREE.Color(rim).multiplyScalar(rimPower) } };
    this.root = new THREE.Group(); // world position and heading
    this.tilt = new THREE.Group(); this.body = new THREE.Group();
    this.root.add(this.tilt); this.tilt.add(this.body);
    this.model = clone(gltf.scene); this.body.add(this.model);
    this.root.scale.setScalar(spec.scale);
    this.lods = { hi: [], lo: [] }; this.bones = {}; this.mats = {};
    this.model.updateMatrixWorld(true);
    this.model.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (o.isSkinnedMesh) {
        const lod = (o.name.startsWith('lo') || o.parent.name === 'lo') ? 'lo' : 'hi', kind = o.material.name;
        o.material = this.mats[kind] ??= dress(o.material, kind, this.fx, rich);
        o.castShadow = shadow; o.receiveShadow = true; o.frustumCulled = false;
        this.lods[lod].push(o);
      }
    });
    this.rest = {}; this.clipRotations = new Map();
    for (const [n, b] of Object.entries(this.bones)) { const q = b.getWorldQuaternion(new THREE.Quaternion()); this.rest[n] = [q, q.clone().invert()]; }
    if (this.bones.key) this.clipRotations.set(this.bones.key, this.bones.key.quaternion.clone());
    this.mixer = new THREE.AnimationMixer(this.model);
    this.act = {};
    for (const c of gltf.animations) { const a = this.mixer.clipAction(c); a.play(); a.paused = true; a.weight = 0; this.act[c.name] = { a, w: 0, to: 0, dur: c.duration }; }
    this.phase = 0; this.t = Math.random() * 3; this.sq = 0; this.sqV = 0; this.flat = 0; this.spring = {}; this.v = new THREE.Vector3(); this.lean = 0; this.pitch = 0; this.look = 0; this.kick = 0; this.mirror = 1; this.pose = null; this.poseT = 0;
    for (const n of Object.keys(SPRUNG)) this.spring[n] = { x: 0, vx: 0, y: 0, vy: 0 };
    this.helmet = makeHelmet(); this.helmet.visible = false; this.bones.head.add(this.helmet); this.fitHelmet();
    this.blur = legBlur(spec); this.body.add(this.blur);
    this.setLod(true);
  }

  fitHelmet() { // the helmet lives in head-bone space, so undo the bone's own rotation
    const b = this.bones.head, inv = this.rest.head[1]; this.helmet.quaternion.copy(inv);
    const s = { pip: 0.42, bertha: 0.42, squeaks: 0.3, disco: 0.42, stilts: 0.34, clomp: 0.41, lucky: 0.42, tock: 0.4, houdini: 0.34 }[this.spec.id] ?? 0.38;
    this.helmet.scale.setScalar(s); this.helmet.position.copy(new THREE.Vector3(0, { squeaks: 0.16, disco: 0.42, lucky: 0.27, tock: 0.24, houdini: 0.59 }[this.spec.id] ?? 0.2, 0.02).applyQuaternion(inv)); void b;
  }

  setLod(hi) { if (this.hi === hi) return; this.hi = hi; for (const m of this.lods.hi) m.visible = hi; for (const m of this.lods.lo) m.visible = !hi; }

  /** Play a clip on its own, for menus and cutscenes. */
  play(name, speed = 1) { if (this.pose !== name) { this.pose = name; this.poseT = 0; } this.poseSpeed = speed; }

  /** Rotate a bone about model-space axes, on top of whatever the clip is doing. */
  add(bone, pitch, yaw = 0, roll = 0) {
    const b = this.bones[bone]; if (!b) return;
    if (!this.clipRotations.has(b)) this.clipRotations.set(b, b.quaternion.clone());
    const [W, I] = this.rest[bone];
    q1.setFromEuler(e1.set(pitch, yaw, roll, 'YXZ'));
    b.quaternion.multiply(q2.copy(I).multiply(q1).multiply(W));
  }

  impulse(k) { this.sqV += k; }

  /**
   * s: speed, grounded, drift (-1, 0, 1), steer, flap, state, boost, trick, air, squash, golden, roast, shell, accel, slope, bank
   */
  update(dt, s) {
    this.t += dt;
    const A = this.act, speed = Math.abs(s.speed ?? 0), g = this.gait ??= { pip: 1.15, bertha: 2.1, squeaks: 2.0, cotton: 1.5, scorch: 2.0, stilts: 2.3 }[this.spec.id] ?? 1.75;
    for (const k in A) A[k].to = 0;
    if (this.pose) { A[this.pose].to = 1; this.poseT += dt * (this.poseSpeed ?? 1); }
    else if (s.state === 'tumble') A.tumble.to = 1;
    else if (!s.grounded) { A[s.flap ? 'flap' : 'air'].to = 1; }
    else if (s.drift) A.drift.to = 1;
    else {
      const m = smooth(0.4, 4.5, speed), f = clamp(Math.max(smooth(27, 33, speed) * 0.55, s.boost ? 1 : 0), 0, 1) * m;
      A.run.to = m * (1 - f); A.sprint.to = f; A[s.ready ? 'ready' : 'idle'].to = 1 - m;
    }
    const rate = (n) => (n === 'tumble' ? 30 : n === 'flap' || n === 'air' ? 16 : n === 'drift' ? 14 : 11);
    let sum = 0;
    for (const k in A) { const a = A[k]; a.w += (a.to - a.w) * (1 - Math.exp(-dt * rate(k))); if (a.w < 0.002 && !a.to) a.w = 0; sum += a.w; }
    // stride length sets the leg speed, up to a comic blur
    const cyc = Math.min(speed / g, 4.3 + speed * 0.045) * (s.speed < 0 ? -1 : 1);
    this.phase = (this.phase + cyc * dt + 1) % 1;
    for (const k in A) {
      const a = A[k]; a.a.weight = a.w / (sum || 1); a.a.enabled = a.w > 0;
      if (this.pose === k) a.a.time = k === 'crow' ? Math.min(this.poseT, a.dur - 0.01) : this.poseT % a.dur;
      else if (k === 'run' || k === 'sprint') a.a.time = this.phase * a.dur;
      else a.a.time = (this.t * (k === 'drift' ? 1.7 : k === 'flap' ? 1.25 : k === 'tumble' ? 1.3 : 1)) % a.dur;
    }
    // The mixer skips unchanged keys. Restore the clip pose so look and spring
    // offsets don't accumulate on a held pose, even when a clip is paused.
    for (const [bone, q] of this.clipRotations) bone.quaternion.copy(q);
    this.mixer.update(0);
    if (this.tuck) this.bones.tail1.scale.setScalar(this.tuck); // the clips set every bone's size, so this has to come after
    for (const [bone, q] of this.clipRotations) q.copy(bone.quaternion);

    // The clockwork key turns once around its shaft during Wind Up.
    if (this.bones.key && s.moveT > 0) this.bones.key.rotateY(-2 * Math.PI * s.moveT);

    // ---- secondary motion: feathers, comb and scarf trail behind what the body does
    const yawRate = s.yawRate ?? 0, vy = s.vy ?? 0, acc = clamp(s.accel ?? 0, -60, 60);
    for (const [n, [amp, sg]] of Object.entries(SPRUNG)) {
      const p = this.spring[n], k = 120 / amp, c = 9;
      p.vx += (-k * p.x - c * p.vx - yawRate * 26 * amp) * dt; p.vy += (-k * p.y - c * p.vy + (vy * 2.2 + acc * 0.35) * amp) * dt;
      p.x = clamp(p.x + p.vx * dt, -0.8, 0.8); p.y = clamp(p.y + p.vy * dt, -0.7, 0.7);
      const give = n.startsWith('tail') ? TAIL_GIVE[this.spec.id] ?? 1 : 1;
      this.add(n, p.y * sg * (n.startsWith('tail') ? 0.7 * give : 1), p.x * (n.startsWith('tail') || n.startsWith('scarf') ? give : 0), n === 'comb' || n === 'wattle' ? p.x * sg : 0);
    }
    // eyes lead the turn
    const steer = s.steer ?? 0; this.look += ((this.lookAt ?? s.look ?? -steer * 0.42) - this.look) * (1 - Math.exp(-dt * 9));
    this.add('neck', 0, this.look * 0.45, 0); this.add('head', 0, this.look * 0.55, -this.look * 0.18);
    // throwing: wing whips round, head snaps forward
    if (this.kick > 0) { this.kick = Math.max(0, this.kick - dt * 3.2); const k = Math.sin(this.kick * Math.PI); this.add('wing1R', -k * 0.4, k * 1.5, -k * 1.1); this.add('neck', k * 0.5); this.add('wing1L', 0, -k * 0.5, k * 0.6); }
    if (s.gawp) this.add('jaw', 0.5 * s.gawp);
    if (this.nod) { this.add('neck', this.nod * 0.6); this.add('head', this.nod * 0.5); }
    if (this.lids) for (const k of ['lidL', 'lidR']) this.add(k, this.lids * 1.1);

    // ---- whole-body squash, lean and spin
    this.sqV += (-240 * this.sq - 17 * this.sqV) * dt; this.sq = clamp(this.sq + this.sqV * dt, -0.42, 0.4);
    this.flat += ((s.squash > 0 ? 1 : 0) - this.flat) * (1 - Math.exp(-dt * (s.squash > 0 ? 30 : 9)));
    const f = this.flat, sy = (1 + this.sq) * lerp(1, 0.16, f), sx = (1 - this.sq * 0.55) * lerp(1, 1.42, f);
    const m = s.drift ? (s.drift > 0 ? 1 : -1) : A.drift.w > 0.12 ? this.mirror : 1; this.mirror = m;
    this.body.scale.set(sx * m, sy, sx);
    const lean = (s.drift ? s.drift * 0.10 : 0) - steer * 0.26 * clamp(speed / 24, 0, 1) * (s.grounded ? 1 : 0.6);
    this.lean += (lean - this.lean) * (1 - Math.exp(-dt * 10));
    this.pitch += (clamp(-acc * 0.0055, -0.16, 0.24) * (s.grounded ? 1 : 0) + (s.grounded ? 0 : clamp(-vy * 0.022, -0.25, 0.3)) - this.pitch) * (1 - Math.exp(-dt * 8));
    this.tilt.rotation.set((s.slope ?? 0) + this.pitch, 0, -(this.lean) + (s.bank ?? 0), 'YXZ'); this.tilt.rotation.z = -this.lean + (s.bank ?? 0);
    if (this.buck > 0) { this.buck = Math.max(0, this.buck - dt * 2.4); this.tilt.rotation.x += Math.sin(this.buck * Math.PI) * 0.75; } // both feet out behind
    this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0);
    if (s.trick) { const t = clamp(s.trickT / 0.55, 0, 1), k = t * t * (3 - 2 * t) * Math.PI * 2; if (s.trick === 1) this.body.rotation.x = -k; else this.body.rotation.y = s.trick === 2 ? -k : k; if (s.trick === 1) this.body.position.y = Math.sin(t * Math.PI) * 0.5; }
    if (s.state === 'tumble') { const t = clamp(s.stateT / (s.stateLen * 0.82), 0, 1), k = 1 - (1 - t) ** 2; this.body.rotation.x = k * s.spin * Math.PI * 2 * 0.5 * 2; this.body.position.y = 0.55 * Math.sin(Math.min(1, t * 1.05) * Math.PI); if (t < 1) { const c = Math.cos(this.body.rotation.x), n = Math.sin(this.body.rotation.x); this.body.position.y += 0.65 * (1 - c); this.body.position.z -= 0.65 * n; } }
    // ---- leg blur
    const bl = s.grounded && !s.drift && !this.pose ? smooth(28.5, 35, speed) : 0; this.blur.visible = bl > 0.02;
    if (bl > 0.02) { this.blur.children[0].material.opacity = bl * 0.62; for (const c of this.blur.children) c.children[0].rotation.z -= dt * 34 * c.userData.s; }
    // ---- looks
    const v = this.fx.v.value; v.x += ((s.roast > 0 ? clamp(s.roast, 0, 1) * 0.94 : 0) - v.x) * Math.min(1, dt * 14); v.y += ((s.golden > 0 ? (s.golden < 1.6 ? 0.5 + 0.5 * Math.sin(this.t * 24) : 1) : 0) - v.y) * Math.min(1, dt * 10); v.z = Math.max(0, v.z - dt * 6);
    this.helmet.visible = s.shell > 0 && (s.shell > 3 || Math.sin(this.t * 18) > -0.3);
    const bs = s.safe > 0 && s.state !== 'tumble' && Math.sin(this.t * 40) > 0.25 && !(s.golden > 0);
    this.model.visible = !bs;
  }

  dispose() { this.mixer.stopAllAction(); for (const m of Object.values(this.mats)) m.dispose(); }
}

function makeHelmet() { const g = makeProp('shell_top'); g.position.y = 0; const o = new THREE.Group(); o.add(g); return o; }

let swirl;
function legBlur(spec) {
  swirl ??= (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(255,255,255,${0.25 + 0.08 * (i % 4)})`; g.lineWidth = 3 + (i % 3) * 2.5; g.beginPath(); const r = 24 + (i * 4.1) % 34; g.arc(0, 0, r, i * 1.37, i * 1.37 + 1.5 + (i % 3) * 0.5); g.stroke(); }
    return new THREE.CanvasTexture(c);
  })();
  const o = new THREE.Group(), color = { pip: '#ff9a40', squeaks: '#ff8a1c', disco: '#a99fc8', cotton: '#8fa0cc', stilts: '#ff9a70', clomp: '#f58a58', duchess: '#a9b4d4' }[spec.id] ?? '#f5b548';
  const size = spec.id === 'stilts' ? 1.6 : 1, wide = spec.id === 'clomp' ? 0.27 : 0.2;
  const mat = new THREE.MeshBasicMaterial({ map: swirl, color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.BufferGeometry(), mat); h.position.set(s * wide, 0.36 * size, 0.02); h.rotation.y = Math.PI / 2; h.userData.s = 1; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98 * size, 0.98 * size), mat); h.add(m); o.add(h); }
  o.visible = false;
  return o;
}
export { X, Y, Z };
