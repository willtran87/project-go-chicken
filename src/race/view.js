import * as THREE from 'three';
import { makeProp, propParts, shared, shadowTexture } from '../render/assets.js';
import { millDetails } from '../render/classic-sets.js';
import { Character } from '../render/character.js';
import { makeHoops, tourHazard } from '../render/tour-actors.js';
import { alignToRoad, forkChef, hurdle, movingProp, pumpkin, rollingEgg, tractor, walkingHut } from '../render/classic-actors.js';
import { walkingCow } from '../render/cow.js';
import { itemProp } from '../render/item-props.js';
import { flameMaterial } from '../render/materials.js';
import { Particles } from '../render/particles.js';
import { windLane } from '../render/wind.js';
import { boostSize, ChaseCam, landSize } from './chase-cam.js';
import { DRAFT } from './feel.js';
import { TRAIL } from './items.js';
import { moveSize } from './moves.js';
import { clamp, lerp, smooth, wrapPi } from './path.js';

const STREAKS = 22, PALE = ['snow', 'wash'], streak = new THREE.Object3D(); // the wind in a slipstream, darker where the road is pale
const THING = { fried: 1.25, bowling: 1.45, chick: 1.5, scarecrow: 1.15 }, CARRIED = { fried: 0.66, bowling: 0.75, chick: 0.8, scarecrow: 0.46 }; // how big they are on the road, and held behind a bird without hiding it
const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const TIER = [[1, 1, 1], [0.35, 1.5, 2.4], [2.6, 1.3, 0.2], [2.6, 0.35, 2.2]];
export const FEATHERS = { ace: [1, 0.98, 0.94], marigold: [0.95, 0.55, 0.16], scorch: [0.12, 0.62, 0.3], pip: [1, 0.84, 0.3], disco: [0.5, 0.3, 0.9], bertha: [0.4, 0.45, 0.55], cotton: [0.95, 0.9, 1], squeaks: [1, 0.82, 0.12], stilts: [0.78, 0.82, 0.88], clomp: [0.66, 0.38, 0.22], duchess: [0.25, 0.4, 0.95], vane: [0.34, 0.37, 0.43], lucky: [0.13, 0.2, 0.29], tock: [1, 0.62, 0.16], dottie: [0.72, 0.76, 0.8], houdini: [0.44, 0.2, 0.74] };

/** Everything you see during a race. Reads the race; never changes it. */
export class RaceView {
  constructor(race, world, audio, opts = {}) {
    this.race = race; this.world = world; this.scene = world.scene; this.audio = audio; this.opts = opts;
    this.fx = new Particles(this.scene, opts.quality === 'low' ? 1100 : 2600);
    // The long waterfront and canyon courses have both large moving sets
    // and long strings of pickups outside any single camera's view.
    if (race.track.def.id === 'pirate' || race.track.def.id === 'express') {
      this.sight = new THREE.Frustum();
      this.clip = new THREE.Matrix4();
    }
    this.birds = []; this.cams = []; this.items = new Map(); this.hz = []; this.temps = []; this.hud = opts.hud ?? null; this.t = 0; this.slow = 1;
  }

  async init() {
    const { race, scene, world } = this, rim = { farm: ['#ffd9b0', 0.7], kitchen: ['#fff0d8', 0.45], forest: ['#9fb8ff', 1.0], stadium: ['#ffb8e0', 0.9], yard: ['#ffd9b0', 0.8] }[race.track.def.theme] ?? [world.theme.rim.color, 0.76];
    this.birds = await Promise.all(race.racers.map((r) => Character.create(r.spec, { rich: this.opts.quality === 'high', rim: rim[0], rimPower: rim[1] })));
    race.racers.forEach((r, i) => { const c = this.birds[i]; r.view = c; c.r = r; c.p = { r, x: r.x, y: r.y, z: r.z, dir: r.dir, yaw: r.yaw }; c.lastV = 0; c.step = 0; c.dust = 0; scene.add(c.root); c.shadow = blob(); scene.add(c.shadow); });
    // A skinned mesh's bind pose doesn't cover running, tricks or knockback.
    // Share a conservative world-space bound across all parts and both LODs.
    if (this.sight) for (const c of this.birds) {
      const bounds = new THREE.Sphere(c.root.position, 7);
      const visible = frustum => frustum.intersectsSphere(bounds);
      for (const mesh of [...c.lods.hi, ...c.lods.lo]) {
        mesh.frustumCulled = true;
        mesh.intersectsFrustum = visible;
      }
    }
    this.humans = race.racers.filter((r) => r.human !== null).sort((a, b) => a.human - b.human);
    this.cams = (this.humans.length ? this.humans : [race.racers[0]]).map((r) => { const c = new ChaseCam(); c.r = r; return c; });
    this.pickupMeshes(); this.hazardMeshes(); this.hoops = makeHoops(this); this.prints();
    this.off = race.on((t, e) => this.event(t, e));
  }

  // ---------------------------------------------------------- pickups
  pickupMeshes() {
    const mk = (kind, name, scale, mat) => {
      const list = this.race.targets.filter((b) => b.kind === kind); if (!list.length) return null;
      const parts = propParts(name), batch = { list, scale, pop: new Float32Array(list.length).fill(1) };
      const makeMeshes = (visible = true) => parts.map(p => {
        const m = new THREE.InstancedMesh(p.geometry, mat ?? p.material, list.length);
        m.castShadow = true;
        m.frustumCulled = false;
        m.visible = visible;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (this.sight) {
          m.onBeforeShadow = () => { m.count = batch.casters; };
          m.onAfterShadow = () => { m.count = batch.count; };
        }
        this.scene.add(m);
        return m;
      });
      batch.ms = makeMeshes();
      if (this.sight) {
        // Cover a full spin and bob, including the model's offset from its origin.
        let radius = 0;
        for (const { geometry } of parts) {
          if (!geometry.boundingSphere) geometry.computeBoundingSphere();
          const sphere = geometry.boundingSphere;
          radius = Math.max(radius, sphere.center.length() + sphere.radius);
        }
        batch.bounds = list.map(b => new THREE.Sphere(new THREE.Vector3(b.x, b.y + (kind === 'box' ? 0.55 : 0.35), b.z), radius * scale + 0.14));
        batch.order = new Uint32Array(list.length);
        // Each viewport can upload without overwriting matrices still in use by the GPU.
        batch.views = this.cams.map((_, index) => index === 0 ? batch.ms : makeMeshes(false));
      }
      return batch;
    };
    const egg = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#ffffff', emissiveIntensity: 0.22, envMapIntensity: 1.5 });
    egg.onBeforeCompile = (s) => { s.uniforms.uTime = shared.time; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <emissivemap_fragment>', 'float rr = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.0); totalEmissiveRadiance *= vColor.rgb * (1.0 + 0.5 * sin(uTime * 4.0)); totalEmissiveRadiance += vec3(1.0, 0.9, 0.7) * rr * 1.3;'); };
    const corn = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#ffb020', emissiveIntensity: 0.45 });
    this.boxes = mk('box', 'crate_egg', 0.92, egg); this.corn = mk('corn', 'kernel', 0.92, corn); this.o3 = new THREE.Object3D();
  }

  updatePickups(dt) {
    const hide = 1 - Math.exp(-dt * 40), show = 1 - Math.exp(-dt * 7);
    for (const g of [this.boxes, this.corn]) {
      if (!g) continue;
      g.list.forEach((b, i) => {
        g.pop[i] += ((b.off > 0 ? 0 : 1) - g.pop[i]) * (b.off > 0 ? hide : show);
      });
      if (!this.sight) this.drawPickups(g);
    }
  }

  drawPickups(g, shadow, player) {
    const o = this.o3, box = g === this.boxes;
    let count = g.list.length;
    if (g.bounds) {
      if (g.ms !== g.views[player]) {
        for (const m of g.ms) m.visible = false;
        g.ms = g.views[player];
        for (const m of g.ms) m.visible = true;
      }
      // One contiguous upload per view. The sun draws just the prefix.
      let front = 0, back = count;
      for (let i = 0; i < g.bounds.length; i++) {
        if (shadow.intersectsSphere(g.bounds[i])) g.order[front++] = i;
        else if (this.sight.intersectsSphere(g.bounds[i])) g.order[--back] = i;
      }
      g.casters = front;
      g.count = count = front + g.list.length - back;
      g.order.copyWithin(front, back);
    }
    for (let j = 0; j < count; j++) {
      const i = g.order ? g.order[j] : j, b = g.list[i];
      o.position.set(b.x, b.y + (box ? 0.55 : 0.35) + Math.sin(this.t * 2.6 + b.id) * 0.13, b.z);
      o.rotation.set(box ? 0.12 * Math.sin(this.t * 1.7 + b.id) : 0, this.t * (box ? 1.5 : 2.8) + b.id * 0.5, box ? 0.1 : 0);
      o.scale.setScalar(Math.max(0.0001, g.scale * g.pop[i]));
      o.updateMatrix();
      for (const m of g.ms) m.setMatrixAt(j, o.matrix);
    }
    for (const m of g.ms) {
      m.count = count;
      m.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------- hazards
  hazardMeshes() {
    const S = this.scene;
    for (const h of this.race.hazards) {
      if (h.kind === 'hut') continue;
      let actor;
      if (h.kind === 'fork') actor = forkChef(h, this, blob);
      else if (h.kind === 'tractor') actor = tractor(h, this);
      else if (h.kind === 'bowl') actor = rollingEgg(h, blob);
      else if (h.kind === 'jack') actor = pumpkin(h, this, blob);
      else if (h.t === 'hurdle') actor = hurdle(h, this);
      else actor = tourHazard(h, this);
      if (actor) { S.add(actor.g); this.hz.push({ h, ...actor }); continue; }
      let g = null, up = null;
      if (h.t === 'sails') { // the mill stands over the road with its sails turning in front of the arch
        const k = h.reach / 25, base = makeProp('windmill'), rotor = movingProp('sails'), yaw = h.yaw + Math.PI, hub = h.y + h.hub; g = new THREE.Group();
        base.position.set(h.x + Math.sin(h.yaw) * 9.6, hub - 21.4, h.z + Math.cos(h.yaw) * 9.6); base.rotation.y = yaw;
        millDetails(base);
        rotor.scale.setScalar(k); rotor.position.set(h.x, hub, h.z); rotor.rotation.order = 'YXZ'; rotor.rotation.y = yaw; g.add(base, rotor);
        up = () => { rotor.rotation.z = h.ang + Math.PI / 4; };
      } else if (h.t === 'roll') {
        g = movingProp('rolling_pin');
        g.scale.set((h.half * 2 + 2) / 17, 1.05, 1.05);
        const radius = 2.5 * g.scale.y;
        up = () => { alignToRoad(g, h, radius); g.rotateX(h.travel / radius); };
      } else if (h.t === 'jet') {
        g = new THREE.Group(); const a = h.kind === 'burner' ? burner() : vent(); g.add(a); const fm = flameMaterial(), f = new THREE.Mesh(new THREE.ConeGeometry(h.r * 0.95, 9, 20, 10, true).translate(0, 4.5, 0), fm), f2 = new THREE.Mesh(new THREE.ConeGeometry(h.r * 0.55, 7, 14, 8, true).translate(0, 3.5, 0), fm); f.renderOrder = f2.renderOrder = 6; g.add(f, f2); let k = 0;
        up = (dt) => { alignToRoad(g, h, 0.05); k += ((h.on ? 1 : h.warn ? 0.16 : 0) - k) * (1 - Math.exp(-dt * 12)); fm.uniforms.k.value = k; f.visible = f2.visible = k > 0.03; if (h.on && Math.random() < dt * 30) this.fx.emit({ cell: 'spark', x: h.x + rand(-1.5, 1.5), y: h.y + rand(2, 6), z: h.z + rand(-1.5, 1.5), vy: rand(4, 9), vx: rand(-2, 2), vz: rand(-2, 2), size: 0.3, life: 0.8, color: [3, 1.3, 0.3], add: 1 }); };
      } else if (h.kind === 'cow') { g = walkingCow(h, blob); up = g.walk; }
      else { g = makeProp(h.kind); const k = { hay_round: 0.92, hay_square: 1.05, fried_egg_big: 0.5, sugar: 1.25, grave: 1.05 }[h.kind] ?? 1; g.scale.setScalar(k); alignToRoad(g, h, h.kind === 'fried_egg_big' ? 0.35 : -0.05); g.rotateY(h.kind === 'grave' ? Math.PI : h.s % 3); }
      S.add(g); this.hz.push({ h, g, up });
    }
    // the hut rides on its two legs
    const legs = this.race.hazards.filter((h) => h.kind === 'hut');
    if (legs.length === 2) {
      const hut = walkingHut(legs[0], legs[1], this);
      S.add(hut.g);
      this.hz.push(hut);
    }
  }

  /** A growing shadow so you can see what is about to land on you. */
  warnDisc(h) { h.disc ??= (() => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#160a18', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); m.renderOrder = 4; this.scene.add(m); return m; })(); h.disc.position.set(h.x, h.y + 0.12, h.z); h.disc.rotation.set(Math.atan(h.path.val(h.path.ty, h.s)), h.yaw + Math.PI, Math.atan(h.path.val(h.path.b, h.s)), 'YXZ'); h.disc.scale.setScalar(h.r * lerp(1.05, 0.55, h.lift)); h.disc.material.opacity = lerp(0.62, 0.3, h.lift); }

  // ---------------------------------------------------------- footprints
  prints() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); for (const [x, y] of [[32, 6], [10, 16], [54, 16], [32, 58]]) { g.moveTo(32, 40); g.lineTo(x, y); } g.stroke();
    const n = 700, geo = new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2), dark = { farm: '#5a3418', kitchen: '#8a3a2a', forest: '#1c1226', stadium: '#6a2f1c', yard: '#5a3418', golf: '#1f4018', pirate: '#5a3418', express: '#3a2418' }[this.race.track.def.theme] ?? '#2a1f46';
    const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: dark, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n);
    m.frustumCulled = false; m.renderOrder = 2; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, z); this.scene.add(m); this.printM = m; this.printI = 0;
  }

  print(r, side, s = 1) {
    const o = this.o3, yaw = r.yaw, sl = r.path.val(r.path.ty, r.s);
    o.position.set(r.x - Math.cos(yaw) * side * -0.2, r.y + 0.05 + (r.path.id ? 0.04 : 0), r.z + Math.sin(yaw) * side * -0.2); o.rotation.set(-Math.atan(sl), yaw + Math.PI, 0, 'YXZ'); o.scale.setScalar(s * r.spec.scale); o.updateMatrix(); this.printM.setMatrixAt(this.printI, o.matrix); this.printI = (this.printI + 1) % this.printM.count; this.printM.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------- effects
  puff(x, y, z, color, size = 0.8, life = 0.6, grow = 1.6, v = 1) { this.fx.emit({ cell: 'puff', x, y, z, vx: rand(-1, 1) * v, vy: rand(0.6, 2) * v, vz: rand(-1, 1) * v, size, life: life * rand(0.8, 1.3), grow, color, alpha: 0.7, drag: 2.2 }); }
  dustColor(r) { const t = this.race.track.def.theme, m = r.path.metaAt(r.s); if (r.g.zone?.t === 'mud') return [0.32, 0.2, 0.12]; if (t === 'farm' || t === 'yard') return r.g.off ? [0.5, 0.62, 0.3] : [0.84, 0.66, 0.44]; if (t === 'kitchen') return m.surf === 2 ? [0.95, 0.85, 0.6] : [1, 0.96, 0.9]; if (t === 'snow' || t === 'wash') return [0.78, 0.93, 1.0]; if (t === 'ufo') return [0.54, 0.82, 1.0]; if (t === 'golf') return [0.38, 0.65, 0.24]; if (t === 'forest') return m.surf ? [0.6, 0.5, 0.6] : [0.42, 0.36, 0.52]; if (t === 'museum') return [0.93, 0.88, 0.8]; if (t === 'pirate') return [0.9, 0.78, 0.55]; if (t === 'park') return [0.82, 0.6, 0.88]; if (t === 'express') return [0.76, 0.72, 0.78]; return m.surf ? [0.7, 0.62, 0.86] : [0.86, 0.5, 0.32]; }
  plume(r, n, pow = 1) { const c = FEATHERS[r.spec.id]; this.fx.burst(n, () => ({ cell: 'feather', x: r.x + rand(-0.4, 0.4), y: r.y + rand(0.4, 1.3), z: r.z + rand(-0.4, 0.4), vx: rand(-5, 5) * pow + Math.sin(r.dir) * r.v * 0.3, vy: rand(2, 7) * pow, vz: rand(-5, 5) * pow + Math.cos(r.dir) * r.v * 0.3, size: rand(0.22, 0.46), life: rand(1.1, 2.2), color: c.map((x) => x * rand(0.8, 1.05)), drag: 2.4, grav: 3.2, spin: rand(-5, 5), flut: 9, floor: r.y + 0.06 })); }
  ring(x, y, z, color, size, life = 0.5, wait = 0) { let ring = null; this.temps.push({ step: (dt) => { if ((wait -= dt) > 0) return true; ring ??= ringMesh(this.scene, x, y, z, color, size, life); return ring.step(dt); } }); }

  camFor(r) { return this.cams.find((c) => c.r === r); }
  jolt(r, k) { const c = this.camFor(r); if (c) c.shake = Math.min(1.2, c.shake + k); }
  sound(name, r, o = {}) { this.audio?.at(name, r, this.cams, o); }

  event(t, e) {
    const r = e.r, me = r && this.camFor(r), fx = this.fx, b = r?.view;
    if (me) me.event(t, e);
    switch (t) {
      case 'driftend': b.tier = e.level; break; // the boost that follows leaves in the colour of its sparks
      case 'hoop':
      case 'prize':
      case 'putt':
        if (me) {
          this.confetti(r, t === 'hoop' && r.hoopCount === 3 ? 60 : 15);
          if (t === 'prize') this.sound('corn', r, { rate: 1 + (r.stars ?? 0) * 0.14 });
          if (e.kind === 'star' && r.stars === 3) this.firework();
        }
        break;
      case 'hop': b.impulse(3.6); this.sound('hop', r); if (Math.random() < 0.3) this.voice(r, 'cluck'); break;
      case 'launch': b.impulse(e.bump ? 2 : 3); this.sound(e.bump ? 'hop' : 'whoosh', r, { v: 0.5 }); break;
      case 'tuck': if (me) this.sound('flyby', r, { v: 0.35, rate: 0.7 }); break;
      case 'chain': fx.burst(6 * e.n, () => ({ cell: 'star', x: r.x, y: r.y + 0.5, z: r.z, vx: rand(-5, 5) + Math.sin(r.dir) * r.v * 0.6, vy: rand(1, 6), vz: rand(-5, 5) + Math.cos(r.dir) * r.v * 0.6, size: rand(0.25, 0.5), life: 0.6, color: TIER[Math.min(3, e.n - 1)], add: 0.8, drag: 1.6, grav: 8, spin: 6 })); if (me) this.sound('ring', r, { v: 0.4, rate: 0.8 + e.n * 0.12 }); break;
      case 'land': { const k = clamp(e.impact / 14, 0, 1.2); b.impulse(-2.4 - k * 5); if (k > 0.35) { const c = this.dustColor(r); fx.burst(Math.round(6 + k * 12), (i) => { const a = (i / 12) * TAU; return { x: r.x, y: r.y + 0.15, z: r.z, vx: Math.cos(a) * rand(2, 6), vz: Math.sin(a) * rand(2, 6), vy: rand(0.3, 1.6), size: 0.5, grow: 2, life: 0.55, color: c, alpha: 0.7, drag: 4 }; }); this.sound('land', r, { v: 0.4 + k * 0.6 }); if (me) { this.jolt(r, k * 0.35); const hard = landSize(e.impact), onX = Math.sin(r.dir) * r.v * 0.8, onZ = Math.cos(r.dir) * r.v * 0.8; // dust thrown out to both sides, keeping up with the bird
          if (hard > 0.2) fx.burst(Math.round(12 + hard * 20), (i) => { const s = i % 2 ? 1 : -1, w = rand(1.5, 9) * (0.6 + hard * 0.6), on = rand(0.75, 1.1); return { x: r.x + Math.cos(r.dir) * s * 0.5, y: r.y + 0.4, z: r.z - Math.sin(r.dir) * s * 0.5, vx: onX * on + Math.cos(r.dir) * s * w, vy: rand(0.4, 3), vz: onZ * on - Math.sin(r.dir) * s * w, size: rand(0.16, 0.34) + hard * 0.08, grow: 1.5, life: rand(0.3, 0.6), color: c, alpha: 0.6, drag: 2.6 }; }); } } break; }
      case 'drift': this.sound('drift', r, { v: 0.6 }); break;
      case 'driftlevel': if (e.level) { const c = TIER[e.level]; fx.burst(12, () => ({ cell: 'spark', x: r.x, y: r.y + 0.2, z: r.z, vx: rand(-6, 6), vy: rand(2, 7), vz: rand(-6, 6), size: 0.5, life: 0.4, color: c, add: 1, drag: 3 })); this.sound('charge' + e.level, r); } break;
      case 'boost': {
        const big = e.kind === 'pepper' || e.kind === 'start' || e.t > 1.2, size = boostSize(e.t, r.boostP), tint = e.kind === 'drift' ? TIER[b.tier] ?? TIER[1] : [2.4, 1.6, 0.5];
        b.impulse(2.6 + size * 2.6); this.sound(e.kind === 'pepper' ? 'pepper' : e.kind === 'pad' ? 'pad' : 'boost', r, { v: 0.78 + size * 0.3, rate: 1.08 - size * 0.12 });
        fx.burst(Math.round(4 + size * 14), () => ({ cell: 'spark', x: r.x - Math.sin(r.dir) * 0.7, y: r.y + rand(0.2, 0.9), z: r.z - Math.cos(r.dir) * 0.7, vx: rand(-5, 5) - Math.sin(r.dir) * 7, vy: rand(0, 5), vz: rand(-5, 5) - Math.cos(r.dir) * 7, size: rand(0.3, 0.45 + size * 0.2), life: 0.45, color: tint, add: 1, drag: 2.5 }));
        fx.burst(big ? 16 : 9, () => ({ cell: 'puff', x: r.x - Math.sin(r.dir) * 0.6, y: r.y + 0.5, z: r.z - Math.cos(r.dir) * 0.6, vx: rand(-3, 3) - Math.sin(r.dir) * 4, vy: rand(0, 3), vz: rand(-3, 3) - Math.cos(r.dir) * 4, size: 0.6, grow: 2.4, life: 0.5, color: [1, 0.95, 0.85], alpha: 0.7, drag: 3 })); if (me) this.jolt(r, big ? 0.35 : 0.2); if (big && Math.random() < 0.7) this.voice(r, 'bawk'); break; }
      case 'trick': b.impulse(3); this.sound('trick', r); this.voice(r, 'cluck'); fx.burst(8, () => ({ cell: 'star', x: r.x, y: r.y + 0.8, z: r.z, vx: rand(-4, 4), vy: rand(0, 5), vz: rand(-4, 4), size: 0.4, life: 0.6, color: [2.2, 1.8, 0.5], add: 0.6, drag: 2, spin: 6 })); break;
      case 'hit': {
        const k = e.kind, by = k === 'kick' && this.camFor(e.from); if (by) by.aside = 1; this.plume(r, k === 'squash' ? 10 : 22, 1.2); this.voice(r, 'bawk', 1.15); if (me) this.jolt(r, 0.75);
        fx.emit({ cell: 'ring', x: r.x, y: r.y + 0.8, z: r.z, size: 0.6, grow: 9, life: 0.28, color: [1.6, 1.5, 1.3], add: 0.5 }); fx.burst(7, () => ({ cell: 'star', x: r.x, y: r.y + 1, z: r.z, vx: rand(-7, 7), vy: rand(1, 7), vz: rand(-7, 7), size: 0.5, life: 0.6, color: [2, 1.7, 0.5], add: 0.6, drag: 2, spin: 8 }));
        this.sound(k === 'squash' ? 'squash' : k === 'roast' ? 'roast' : k === 'slip' ? 'slip' : 'hit', r);
        if (k === 'roast') fx.burst(16, () => ({ x: r.x, y: r.y + 0.8, z: r.z, vx: rand(-2, 2), vy: rand(1, 4), vz: rand(-2, 2), size: 0.7, grow: 2, life: 1.1, color: [0.12, 0.1, 0.1], alpha: 0.8 }));
        for (let i = 0; i < e.drop; i++) fx.emit({ cell: 'drop', x: r.x, y: r.y + 1, z: r.z, vx: rand(-6, 6), vy: rand(4, 8), vz: rand(-6, 6), size: 0.45, life: 1.1, color: [1, 0.75, 0.12], grav: 18, floor: r.y + 0.1, drag: 0.6, spin: 8 });
        break; }
      case 'stumble': case 'flustered': this.plume(r, 7); this.voice(r, 'bawk'); if (me) this.jolt(r, 0.35); break;
      case 'hurdle': this.sound('clack', r); break;
      case 'recover': b.impulse(3); break;
      case 'bump': this.plume(r, 3, 0.7); this.plume(e.o, 3, 0.7); r.view.impulse(-2); e.o.view.impulse(-2); this.sound('bump', r, { v: clamp(e.c / 9, 0.35, 1) }); if (Math.random() < 0.6) this.voice(Math.random() < 0.5 ? r : e.o, 'cluck'); this.jolt(r, 0.18); this.jolt(e.o, 0.18); break;
      case 'wall': this.plume(r, 4, 0.7); b.impulse(-2.5); this.sound('bump', r, { v: 0.7, rate: 0.8 }); if (me) this.jolt(r, 0.3); break;
      case 'bounce': b.impulse(7); this.sound('boing', r); e.z.pop = 1; fx.burst(18, () => ({ cell: 'spark', x: r.x + rand(-1, 1), y: r.y + 0.3, z: r.z + rand(-1, 1), vx: rand(-6, 6), vy: rand(3, 11), vz: rand(-6, 6), size: 0.5, life: 0.8, color: [0.5, 2.4, 2], add: 1, drag: 1.5, grav: 6 })); break;
      case 'fall': this.sound(e.water ? 'splash' : 'fall', r); if (e.water) { const c = this.race.track.def.theme === 'kitchen' ? [1, 1, 1] : [0.6, 0.85, 0.95]; fx.burst(34, () => ({ cell: 'drop', x: r.x + rand(-1, 1), y: r.y + 1, z: r.z + rand(-1, 1), vx: rand(-5, 5), vy: rand(6, 14), vz: rand(-5, 5), size: rand(0.3, 0.7), life: 1.1, color: c, grav: 24, drag: 0.4 })); } break;
      case 'respawn': this.eggDrop(r); break;
      case 'hatched': b.impulse(5); this.sound('crack', r); this.voice(r, 'cluck'); fx.burst(18, () => ({ cell: 'shard', x: r.x, y: r.y + 1, z: r.z, vx: rand(-6, 6), vy: rand(2, 8), vz: rand(-6, 6), size: rand(0.25, 0.55), life: 1.2, color: [1, 0.95, 0.86], grav: 20, floor: r.y + 0.08, spin: rand(-9, 9), drag: 0.8 })); break;
      case 'shellbreak': this.sound('crack', r); if (me) this.jolt(r, 0.4); fx.burst(20, () => ({ cell: 'shard', x: r.x, y: r.y + 1.5, z: r.z, vx: rand(-7, 7), vy: rand(2, 9), vz: rand(-7, 7), size: rand(0.25, 0.5), life: 1.1, color: [1, 0.95, 0.86], grav: 20, floor: r.y + 0.08, spin: 8, drag: 0.8 })); break;
      case 'box': this.sound('box', r); fx.burst(16, () => ({ cell: 'shard', x: e.b.x, y: e.b.y + 1.3, z: e.b.z, vx: rand(-6, 6) + Math.sin(r.dir) * r.v * 0.5, vy: rand(1, 8), vz: rand(-6, 6) + Math.cos(r.dir) * r.v * 0.5, size: rand(0.25, 0.55), life: 0.9, color: pick([[1, 0.4, 0.65], [1, 0.84, 0.25], [0.2, 0.8, 0.82]]), grav: 16, spin: rand(-9, 9), drag: 0.8 })); fx.emit({ cell: 'ring', x: e.b.x, y: e.b.y + 1.2, z: e.b.z, size: 0.8, grow: 8, life: 0.3, color: [1.8, 1.6, 1.2], add: 0.7 }); break;
      case 'corn': this.sound('corn', r, { rate: 1 + r.kernels * 0.045 }); fx.burst(4, () => ({ cell: 'spark', x: e.b.x, y: e.b.y + 0.8, z: e.b.z, vx: rand(-3, 3) + Math.sin(r.dir) * r.v * 0.6, vy: rand(1, 5), vz: rand(-3, 3) + Math.cos(r.dir) * r.v * 0.6, size: 0.45, life: 0.45, color: [2.4, 1.7, 0.4], add: 1 })); break;
      case 'use': b.kick = 1; if (e.item === 'crow') { this.sound('crow', r, { v: 1.2 }); b.gawp = 1.1; for (let i = 0; i < 3; i++) this.ring(r.x, r.y + 0.6 + i * 0.5, r.z, '#ffe08a', 16, 0.6, i * 0.11); this.jolt(r, 0.5); } else if (e.item === 'golden') { this.sound('golden', r); this.ring(r.x, r.y + 0.6, r.z, '#ffc53a', 9, 0.6); } else if (e.item === 'shell') this.sound('helmet', r); else if (e.item === 'fox') this.sound('foxout', r); else if (e.item === 'chick') this.sound('cheep', r); else if (e.item === 'rain') { this.sound('stomp', r, { v: 0.8, rate: 0.6 }); this.sound('whoosh', r, { rate: 0.7 }); this.ring(r.x, r.y + 0.6, r.z, '#8fc8ff', 12, 0.6); } else if (e.item === 'magnet') this.sound('charge3', r, { rate: 0.6 }); else if (!e.item.startsWith('pepper')) this.sound('throw', r); break;
      case 'trail': b.kick = 0.6; this.sound('pop', r, { v: 0.6, rate: 0.8 }); break;
      case 'block': b.impulse(-2); this.sound('crack', r); if (me) this.jolt(r, 0.25); this.smash(e.item, e.x); fx.burst(10, () => ({ cell: 'star', x: e.x.x, y: e.x.y + 0.7, z: e.x.z, vx: rand(-6, 6), vy: rand(1, 6), vz: rand(-6, 6), size: 0.4, life: 0.5, color: [2, 1.7, 0.6], add: 0.6, drag: 2, spin: 7 })); break;
      case 'tripped': this.smash(e.item, r); break;
      case 'soaked': this.sound('splash', r, { v: 0.6, rate: 1.3 }); this.voice(r, 'bawk'); if (me) this.jolt(r, 0.2); break;
      case 'spooked': this.voice(r, 'bawk', 1); this.plume(r, 9); b.impulse(5); if (me) this.jolt(r, 0.3); break;
      case 'foxscared': this.sound('howl', e.x, { v: 0.7, rate: 1.5 }); break;
      case 'plop': this.sound(e.x.t === 'fried' ? 'splat' : 'bump', e.x, { v: 0.6 }); fx.burst(8, () => ({ x: e.x.x, y: e.x.y + 0.15, z: e.x.z, vx: rand(-4, 4), vy: rand(0.4, 2), vz: rand(-4, 4), size: 0.45, grow: 2, life: 0.45, color: [0.95, 0.9, 0.8], drag: 3 })); break;
      case 'move': this.showMove(r, e.id); break;
      case 'nomove': if (me) this.sound('clack', r, { v: 0.5, rate: 0.7 }); break;
      case 'dazzled': b.dazzle = 1.5; this.voice(r, 'bawk'); if (me) this.jolt(r, 0.2); break;
      case 'ducked': this.plume(r, 6); b.impulse(-7); this.sound('squash', r, { v: 0.5 }); this.voice(r, 'bawk'); if (me) this.jolt(r, 0.3); break;
      case 'taxed': { const o = e.by, dx = o.x - r.x, dz = o.z - r.z; this.voice(r, 'bawk'); this.sound('corn', o, { rate: 0.8 }); if (me) this.jolt(r, 0.2);
        fx.burst(16, () => ({ cell: 'star', x: r.x, y: r.y + 1.1, z: r.z, vx: dx * 2.2 + Math.sin(o.dir) * o.v + rand(-2, 2), vy: rand(2, 5), vz: dz * 2.2 + Math.cos(o.dir) * o.v + rand(-2, 2), size: rand(0.3, 0.5), life: 0.5, color: [2.4, 1.7, 0.4], add: 0.8, drag: 0.4, grav: 9, spin: 6 })); break; }
      case 'booted': this.sound('bump', r, { rate: 1.3 }); this.ring(e.x.x, e.x.y + 0.7, e.x.z, '#fff1d8', 4, 0.3); break;
      case 'gale': { const w = e.w; this.temps.push(windLane(this.scene, w, (a, d, out) => { const q = w.path.pos(w.path.wrap(w.s + a), d); out.set(q.x, q.y + 0.12, q.z); })); break; }
      case 'shove': this.plume(r, 9); b.impulse(-3); this.sound('bump', r, { rate: 0.7 }); this.voice(r, 'bawk'); this.jolt(r, 0.4); this.jolt(e.by, 0.15); break;
      case 'spring': b.impulse(9); this.sound('boing', r, { rate: 1.25 }); this.voice(r, 'bawk'); if (me) this.jolt(r, 0.3); fx.burst(18, () => ({ cell: 'spark', x: r.x, y: r.y + 0.4, z: r.z, vx: rand(-7, 7), vy: rand(1, 8), vz: rand(-7, 7), size: 0.5, life: 0.6, color: [0.5, 2.4, 2], add: 1, drag: 2 })); break;
      case 'spawn': this.addThing(e.x); break;
      case 'gone': this.dropThing(e.x, e.why); break;
      case 'clack': this.sound('clack', e.x); break;
      case 'foxnear': this.sound('howl', e.r, { v: 1 }); break;
      case 'stomp': this.sound('stomp', e.h, { v: 1 }); for (const c of this.cams) { const d = Math.hypot(c.r.x - e.h.x, c.r.z - e.h.z); if (d < 45) c.shake = Math.min(1.2, c.shake + 0.8 * (1 - d / 45)); } { const c = this.race.track.def.theme === 'forest' ? [0.45, 0.38, 0.55] : [1, 0.95, 0.88]; fx.burst(18, (i) => { const a = (i / 18) * TAU; return { x: e.h.x + Math.cos(a) * 2, y: e.h.y + 0.3, z: e.h.z + Math.sin(a) * 2, vx: Math.cos(a) * rand(5, 9), vz: Math.sin(a) * rand(5, 9), vy: rand(0.5, 2), size: 1, grow: 3, life: 0.7, color: c, alpha: 0.75, drag: 3 }; }); } break;
      case 'finish': if (r.human !== null) { this.confetti(r); } if (this.world.cheer) this.world.cheer.value = 0.8; break;
      case 'go': if (this.world.cheer) { this.world.cheer.value = 0.8; } break;
    }
    this.hud?.event(t, e);
  }

  /** The moment a signature move goes off. What lasts longer is drawn in bird(). */
  showMove(r, id) {
    const b = r.view, fx = this.fx, all = (n, o, fly, up) => fx.burst(n, (i) => { const a = (i / n) * TAU, k = rand(0.7, 1.2) * fly; return { x: r.x, y: r.y + 0.8, z: r.z, vx: Math.cos(a) * k + Math.sin(r.dir) * r.v, vz: Math.sin(a) * k + Math.cos(r.dir) * r.v, vy: rand(...up), drag: 1.6, ...o(i) }; });
    switch (id) {
      case 'ace': this.voice(r, 'bawk', 1); this.plume(r, 10); break; // the boost has its own noise
      case 'marigold': b.impulse(3); this.voice(r, 'cluck'); break; // and so do the sparks
      case 'scorch': b.gawp = 0.8; this.sound('roar', r, { v: 1.1 }); this.sound('roast', r, { v: 0.6 }); if (this.camFor(r)) this.jolt(r, 0.25); break;
      case 'pip': this.sound('pop', r, { v: 1, rate: 0.8 }); this.voice(r, 'cheep', 1); all(12, () => ({ size: 0.5, grow: 1.6, life: 0.45, color: [1, 0.93, 0.7], alpha: 0.7 }), 5, [0, 2]); break;
      case 'disco': this.sound('trick', r, { rate: 0.75 }); this.voice(r, 'cluck'); all(46, () => ({ cell: pick(['star', 'spark']), size: rand(0.25, 0.5), life: rand(0.7, 1.1), color: pick([[1.5, 0.6, 1.4], [0.6, 1.2, 1.7], [1.6, 1.3, 0.5]]), add: 0.6, spin: 5 }), 15, [0, 5]); break;
      case 'bertha': b.impulse(-4); this.sound('stomp', r, { v: 0.8, rate: 1.2 }); this.voice(r, 'bawk', 1); all(16, () => ({ size: 0.8, grow: 2.4, life: 0.6, color: this.dustColor(r), alpha: 0.7 }), 7, [0.2, 1.5]); this.jolt(r, 0.3); break;
      case 'cotton': b.impulse(6); this.sound('whoosh', r); this.voice(r, 'cluck'); this.plume(r, 24, 0.9); break;
      case 'squeaks': b.impulse(6); this.sound('boing', r, { v: 0.5, rate: 1.7 }); this.voice(r, 'cluck'); break;
      case 'stilts': b.impulse(8); this.sound('boing', r, { v: 0.7, rate: 0.85 }); this.voice(r, 'cluck'); break;
      case 'clomp': b.buck = 1; this.sound('stomp', r, { v: 0.7, rate: 1.4 }); this.voice(r, 'bawk', 1); fx.burst(16, () => ({ x: r.x - Math.sin(r.dir), y: r.y + 0.5, z: r.z - Math.cos(r.dir), vx: Math.sin(r.dir) * (r.v - rand(12, 22)) + rand(-3, 3), vy: rand(0.5, 3), vz: Math.cos(r.dir) * (r.v - rand(12, 22)) + rand(-3, 3), size: 0.7, grow: 2.4, life: 0.5, color: this.dustColor(r), alpha: 0.7, drag: 1.5 })); if (this.camFor(r)) this.jolt(r, 0.25); break;
      case 'duchess': b.impulse(3); this.sound('golden', r, { v: 0.45, rate: 1.3 }); this.voice(r, 'cluck'); break;
      case 'lucky': b.impulse(4); this.plume(r, 12); this.voice(r, 'cluck'); break;
      case 'tock': b.impulse(-4); this.sound('tick', r, { rate: 1.45 }); all(12, () => ({ cell: 'spark', size: 0.3, life: 0.7, color: [1.6, 1, 0.22], spin: 7 }), 3, [0, 3]); break;
      case 'dottie': b.gawp = 0.6; this.voice(r, 'cheep', 1); all(30, (i) => ({ cell: 'spark', size: 0.62, life: 0.55, color: i % 2 ? [1.7, 1.6, 0.22] : [1.8, 0.1, 0.08] }), 24, [0, 1]); break;
      case 'houdini': b.impulse(4); this.sound('pop', r); all(22, () => ({ cell: 'star', size: 0.45, life: 0.8, color: pick([[1, 0.4, 1.8], [1.7, 1.2, 0.4]]), spin: 5 }), 5, [1, 6]); break;
      case 'vane': b.impulse(4); this.sound('whoosh', r, { rate: 1.15 }); this.voice(r, 'cluck'); break;
    }
  }

  voice(r, k, v = 0.8) { this.sound(r.spec.id === 'squeaks' ? 'squeak' : r.spec.id === 'scorch' && k === 'bawk' ? 'roar' : k, r, { rate: r.spec.id === 'squeaks' ? rand(0.85, 1.25) : r.spec.id === 'scorch' ? rand(0.9, 1.1) : r.spec.voice * rand(0.92, 1.1), v }); }

  confetti(r, n = 150) { this.fx.burst(n, () => ({ cell: 'shard', x: r.x + rand(-9, 9), y: r.y + rand(6, 13), z: r.z + rand(-9, 9), vx: rand(-3, 3), vy: rand(-1, 5), vz: rand(-3, 3), size: rand(0.18, 0.42), life: rand(2, 4), color: pick([[1.4, 0.3, 0.3], [1.5, 1.1, 0.2], [0.2, 1.1, 1.1], [1.3, 0.5, 1], [1.4, 1.3, 1.2]]), grav: 5, drag: 1.5, spin: rand(-8, 8), flut: 14, floor: r.y + 0.06 })); }

  eggDrop(r) {
    const g = new THREE.Group(), a = makeProp('shell_top'), b = makeProp('shell_bottom'); a.position.y = b.position.y = 1.0; g.add(a, b); g.scale.setScalar(0.92 * r.spec.scale); this.scene.add(g); let landed = false;
    r.view.root.visible = false;
    this.temps.push({ step: () => {
      const t = r.stateT;
      if (r.state !== 'respawn') { this.scene.remove(g); r.view.root.visible = true; return false; }
      const k = clamp(t / 0.62, 0, 1), y = 11 * (1 - k * k); g.position.set(r.x, r.y + y, r.z); g.rotation.set(0, r.dir, 0);
      if (k >= 1) { if (!landed) { landed = true; this.sound('eggland', r); this.jolt(r, 0.3); this.fx.burst(12, () => ({ x: r.x, y: r.y + 0.2, z: r.z, vx: rand(-5, 5), vy: rand(0.5, 2), vz: rand(-5, 5), size: 0.6, grow: 2, life: 0.5, color: this.dustColor(r), drag: 3 })); }
        const w = t - 0.62; g.scale.set(0.92, 0.92 * (1 - 0.3 * Math.exp(-w * 9) * Math.cos(w * 26)), 0.92).multiplyScalar(r.spec.scale); g.rotation.z = Math.sin(w * 34) * 0.13 * smooth(0.25, 1.0, w); a.position.y = 1.0 + smooth(0.85, 1.08, w) * 0.5; a.rotation.z = smooth(0.85, 1.08, w) * 0.4; }
      return true;
    } });
  }

  addThing(x) {
    let g;
    if (x.t === 'fox') { g = foxRig(); } else { g = new THREE.Group(); const m = itemProp(x.t); m.scale.setScalar(THING[x.t]); if (x.t === 'bowling') m.position.y = 1.05; g.add(m); g.m = m; }
    this.scene.add(g); this.items.set(x.id, { x, g, t: 0 });
    if (x.t === 'fried' && !x.air) { g.scale.set(0.2, 2, 0.2); }
  }

  /** What is left of an item that did its job: shell and yolk, feathers, or straw. */
  smash(item, at) {
    const straw = item === 'scarecrow', chick = item === 'chick', c = straw ? [0.95, 0.72, 0.28] : chick ? [1, 0.84, 0.3] : [1, 0.97, 0.9];
    this.sound(straw ? 'clack' : chick ? 'cheep' : 'splat', at);
    this.fx.burst(12, () => ({ cell: chick ? 'feather' : 'shard', x: at.x, y: at.y + 0.8, z: at.z, vx: rand(-6, 6), vy: rand(2, 7), vz: rand(-6, 6), size: 0.35, life: 0.9, color: c, grav: chick ? 4 : 18, drag: 1.4, spin: 7, floor: at.y + 0.05 }));
    if (!chick && !straw) this.fx.burst(6, () => ({ cell: 'drop', x: at.x, y: at.y + 0.7, z: at.z, vx: rand(-4, 4), vy: rand(2, 6), vz: rand(-4, 4), size: 0.4, life: 0.8, color: [1.1, 0.68, 0.06], grav: 18, floor: at.y + 0.05 }));
  }

  dropThing(x, why) {
    const v = this.items.get(x.id); if (!v) return; this.items.delete(x.id); this.scene.remove(v.g);
    if (why === 'time' && (x.t === 'fried' || x.t === 'scarecrow')) return;
    if (x.t === 'fox') { this.fx.burst(24, () => ({ x: x.x, y: x.y + 1.2, z: x.z, vx: rand(-5, 5), vy: rand(0, 5), vz: rand(-5, 5), size: 1, grow: 2.4, life: 0.8, color: [1, 0.75, 0.55], drag: 2.4 })); return; }
    this.smash(x.t, x);
  }

  /** What a bird has with it: an item held out behind, a raincloud overhead, a magnet at its side. */
  carried(c, r, p, dt) {
    const s = c.carry ??= { at: 0 }, want = r.trail ? r.item : null, hang = (k, on, size) => {
      const g = s[k]; if (on && !g) { s[k] = itemProp(k); s[k].k = 0; this.scene.add(s[k]); }
      if (!s[k]) return null;
      s[k].k = clamp(s[k].k + (on ? dt : -dt) * 5, 0, 1); s[k].visible = s[k].k > 0.01; s[k].scale.setScalar(Math.max(0.01, s[k].k) * size); return s[k].visible ? s[k] : null;
    };
    if (s.item !== want) { if (s.held) this.scene.remove(s.held); s.item = want; s.held = want && itemProp(want); s.at = 0; if (want) this.scene.add(s.held); }
    if (s.held) {
      s.at = Math.min(1, s.at + dt * 7); const back = lerp(0.6, TRAIL.back - 0.5, s.at), hop = Math.abs(Math.sin(this.t * 9 + r.i)) * 0.16, a = p.dir + clamp(p.rate ?? 0, -3, 3) * -0.09; // it swings a little behind you in bends
      s.held.scale.setScalar(CARRIED[want] * s.at); s.held.position.set(p.x - Math.sin(a) * back, p.y + hop + (want === 'bowling' ? 0.5 : want === 'fried' ? 0.3 : 0), p.z - Math.cos(a) * back); s.held.rotation.set(want === 'bowling' ? this.t * 12 : 0, p.dir + (want === 'scarecrow' || want === 'chick' ? Math.PI : 0), 0, 'YXZ');
    }
    const cloud = hang('cloud', r.wet > 0, 0.6), mag = hang('magnet', r.magnet > 0, 0.7), top = 2.5 * r.spec.scale * (c.size ?? 1);
    if (cloud) { cloud.position.set(p.x, p.y + top + Math.sin(this.t * 3 + r.i) * 0.08, p.z); cloud.rotation.y = this.t * 0.5; }
    if (mag) { mag.position.set(p.x + Math.sin(p.dir) * 0.35, p.y + top - 0.75 + Math.sin(this.t * 6) * 0.06, p.z + Math.cos(p.dir) * 0.35); mag.rotation.set(0.5 + Math.sin(this.t * 22) * 0.06, p.dir, 0, 'YXZ'); }
  }

  // ---------------------------------------------------------- every frame
  update(dt, alpha = 1) {
    this.t += dt;
    const race = this.race;
    for (const c of this.birds) this.bird(c, dt, alpha);
    this.updatePickups(dt);
    for (const h of this.hoops) h.mesh.rotation.z = this.t * 0.78 + h.bit;
    for (const h of this.hz) {
      // Build every rig and its warning disc during the initial shader warmup.
      if (this.sight && h.bounds && h.pending !== undefined) h.pending = true;
      else {
        h.up?.(dt);
        if (h.bounds) h.pending = false;
      }
    }
    for (const v of this.items.values()) {
      const { x, g } = v; v.t += dt; g.position.set(x.x, x.y, x.z);
      if (x.air) { g.scale.setScalar(clamp(0.3 + x.age, 0, 1)); g.rotation.set(x.spin, x.yaw, 0, 'YXZ'); v.t = 0; continue; }
      if (x.t === 'scarecrow') { const k = Math.min(1, v.t * 6), left = Math.min(1, x.life); g.scale.setScalar(k * left); g.rotation.set(0, x.yaw + Math.sin(v.t * 2.1) * 0.25, Math.sin(v.t * 9) * 0.07 + 0.3 * Math.exp(-v.t * 5) * Math.cos(v.t * 20)); }
      else if (x.t === 'fried') { const k = 1 + 0.5 * Math.exp(-v.t * 7) * Math.cos(v.t * 24), y = Math.max(0, 1 - v.t * 5); g.scale.set(k * (1 - y), 1 + y, k * (1 - y)); g.position.y += 0.06 + y; }
      else if (x.t === 'bowling') { g.rotation.set(0, x.yaw, 0); g.m.rotation.x = x.spin; if (Math.random() < dt * 40) this.puff(x.x, x.y + 0.2, x.z, [1, 0.96, 0.9], 0.4, 0.3, 1.2); }
      else if (x.t === 'chick') { g.rotation.set(0.25, x.yaw, Math.sin(v.t * 32) * 0.2); g.position.y += Math.abs(Math.sin(v.t * 18)) * 0.35; if (Math.random() < dt * 34) this.puff(x.x, x.y + 0.2, x.z, [1, 0.8, 0.5], 0.35, 0.3, 1.2); }
      else g.run(x, v.t);
    }
    this.temps = this.temps.filter((t) => t.step(dt));
    if (this.world.lamps) { const c = race.phase === 'count' ? race.countT : -1, on = race.phase !== 'count' ? 0 : c < 1 ? 3 : c < 2 ? 2 : c < 3 ? 1 : 0; this.world.lamps.forEach((m, i) => { const go = race.phase === 'race' && race.time < 2.4; m.material.emissive.set(go ? '#30ff60' : '#ff2010'); m.material.emissiveIntensity = go ? 6 : i < on ? 6 : 0; }); }
    if (this.world.fireflies) for (const c of this.cams) if (Math.random() < dt * 16) { const p = c.r; this.fx.emit({ cell: 'spark', x: p.x + Math.sin(p.dir) * 18 + rand(-16, 16), y: p.y + rand(0.6, 5), z: p.z + Math.cos(p.dir) * 18 + rand(-16, 16), vx: rand(-1, 1), vy: rand(-0.4, 0.8), vz: rand(-1, 1), size: rand(0.16, 0.34), life: 2.4, color: pick([[0.7, 2.2, 1.4], [2.2, 2, 0.6]]), add: 1, drag: 0.2, flut: 3 }); }
    if (this.world.fireworks && Math.random() < dt * (race.phase === 'race' && race.time > 5 && !race.order.length ? 0.12 : 1.1)) this.firework();
    if (this.world.cheer) this.world.cheer.value += ((race.order.length ? 0.7 : 0.3) - this.world.cheer.value) * dt * 0.4;
    this.fx.update(dt);
  }

  firework() { const [cx, cy, cz] = this.world.fireworks, x = cx + rand(-110, 110), z = cz + rand(-110, 110), y = cy + rand(10, 50), c = pick([[3, 1.6, 0.4], [3, 0.5, 0.9], [0.5, 2.4, 3], [1.8, 3, 0.7]]); this.fx.burst(70, () => { const d = new THREE.Vector3().randomDirection().multiplyScalar(rand(20, 25)); return { cell: 'spark', x, y, z, vx: d.x, vy: d.y, vz: d.z, size: 2.0, life: rand(1.2, 2), color: c, add: 1, drag: 1.4, grav: 5 }; }); }

  bird(c, dt, alpha) {
    const r = c.r, p = c.p, P = r.prev, race = this.race;
    if (Math.hypot(r.x - P.x, r.z - P.z) > 6) { p.x = r.x; p.y = r.y; p.z = r.z; } else { p.x = lerp(P.x, r.x, alpha); p.y = lerp(P.y, r.y, alpha); p.z = lerp(P.z, r.z, alpha); }
    const yaw = P.yaw + wrapPi(r.yaw - P.yaw) * alpha, rate = wrapPi(yaw - p.yaw) / Math.max(dt, 1e-3); p.yaw = yaw; p.dir = wrapPi(yaw - r.slip); p.rate = lerp(p.rate ?? 0, clamp(rate, -6, 6), 0.3);
    const acc = (r.v - c.lastV) / Math.max(dt, 1e-3); c.lastV = r.v; p.acc = lerp(p.acc ?? 0, acc, 0.2);
    c.root.position.set(p.x, p.y, p.z); c.root.rotation.y = yaw;
    const big = moveSize(r); c.size ??= 1; if (c.size !== big) { c.size = Math.abs(big - c.size) < 0.004 ? big : lerp(c.size, big, 1 - Math.exp(-dt * 13)); c.root.scale.setScalar(r.spec.scale * c.size); }
    let slope = 0, bank = 0;
    if (r.grounded) { const a = r.path.val(r.path.ty, r.s), rel = wrapPi(yaw - Math.atan2(r.path.val(r.path.tx, r.s), r.path.val(r.path.tz, r.s))), b = r.path.val(r.path.b, r.s), extra = r.g.ramp > 0 ? 0.2 : 0; slope = -Math.atan(a * Math.cos(rel) + extra + b * -Math.sin(rel)); bank = -Math.atan(b * Math.cos(rel) + a * Math.sin(rel)); }
    p.slope = lerp(p.slope ?? 0, slope, 1 - Math.exp(-dt * 14)); p.bank = lerp(p.bank ?? 0, bank, 1 - Math.exp(-dt * 14));
    if (c.gawp > 0) c.gawp -= dt;
    this.carried(c, r, p, dt);
    c.update(dt, { speed: r.v, moveT: r.moveT, grounded: r.grounded, drift: r.drift, steer: r.steer, flap: r.flap, state: r.state, stateT: r.stateT, stateLen: r.stateLen, spin: Math.sign(r.hitSpin) * Math.max(1, Math.abs(r.hitSpin) - 1), boost: r.boostT > 0, trick: r.trick, trickT: r.trickT, squash: r.squash, golden: r.golden, roast: r.roast, shell: r.shell, safe: r.safe, accel: p.acc, vy: r.grounded ? 0 : r.vy, yawRate: p.rate, slope: p.slope, bank: p.bank, ready: race.phase === 'count' && race.countT < 3.3, gawp: clamp(c.gawp ?? 0, 0, 1) });
    // blob shadow keeps everyone glued to the ground, even in mid-air
    const gy = r.g.y > -1e6 ? r.g.y : -999; c.shadow.visible = gy > -900 && r.state !== 'respawn'; c.shadow.position.set(p.x, gy + 0.07 + (r.path.id ? 0.04 : 0), p.z); c.shadow.rotation.set(p.slope, yaw, p.bank, 'YXZ'); const h = clamp((p.y - gy) / 7, 0, 1); c.shadow.scale.setScalar(r.spec.scale * c.size * lerp(1.05, 0.7, h)); c.shadow.material.opacity = lerp(0.5, 0.22, h);

    // ---- trails
    const near = this.cams.some((k) => Math.abs(k.r.x - r.x) + Math.abs(k.r.z - r.z) < 80); if (!near) return;
    const fx = this.fx, col = this.dustColor(r), bx = p.x - Math.sin(p.dir) * 0.35, bz = p.z - Math.cos(p.dir) * 0.35;
    if (r.grounded && Math.abs(r.v) > 4 && r.state === 'run') {
      c.dust += dt * (r.drift ? 46 : r.g.off ? 26 : 5 + r.v * 0.35);
      while (c.dust > 1) { c.dust--; fx.emit({ x: bx + rand(-0.3, 0.3), y: p.y + 0.12, z: bz + rand(-0.3, 0.3), vx: rand(-1, 1) - Math.sin(p.dir) * 2, vy: rand(0.6, 2.2), vz: rand(-1, 1) - Math.cos(p.dir) * 2, size: rand(0.3, 0.55), grow: r.drift ? 2.6 : 1.9, life: rand(0.35, 0.65), color: col, alpha: r.drift ? 0.6 : 0.42, drag: 2.4 }); }
      const st = Math.floor(c.phase * 2); if (st !== c.step) { c.step = st; this.print(r, st ? 1 : -1); if (this.camFor(r)) this.sound(r.g.off ? 'stepsoft' : 'step', r, { v: 0.32, rate: rand(0.85, 1.2) * (1.15 - r.spec.mass * 0.06) }); }
      if (r.g.zone?.t === 'mud' && Math.random() < dt * 40) fx.emit({ cell: 'drop', x: bx, y: p.y + 0.2, z: bz, vx: rand(-3, 3), vy: rand(3, 7), vz: rand(-3, 3), size: rand(0.18, 0.4), life: 0.6, color: [0.26, 0.15, 0.08], grav: 18 });
    }
    if (r.drift && r.grounded) for (let i = 0; i < 2; i++) if (Math.random() < dt * (r.level ? 60 : 16)) { const k = TIER[r.level], s = i ? 1 : -1; fx.emit({ cell: r.level ? 'spark' : 'puff', x: bx + Math.cos(p.yaw) * 0.3 * s, y: p.y + 0.12, z: bz - Math.sin(p.yaw) * 0.3 * s, vx: rand(-2, 2) - Math.sin(p.dir) * 5, vy: rand(1.5, 5), vz: rand(-2, 2) - Math.cos(p.dir) * 5, size: rand(0.24, 0.5), life: rand(0.22, 0.45), color: k, add: r.level ? 1 : 0, grav: 9 }); }
    if (r.boostT > 0 && Math.random() < dt * 85) { const hot = r.boostP > 0.4; fx.emit({ cell: 'flame', x: bx + rand(-0.25, 0.25), y: p.y + rand(0.3, 0.8), z: bz + rand(-0.25, 0.25), vx: -Math.sin(p.dir) * 6 + rand(-1, 1), vy: rand(0, 2), vz: -Math.cos(p.dir) * 6 + rand(-1, 1), size: rand(0.45, 0.8), grow: -1.1, life: rand(0.16, 0.34), color: hot ? [2.6, 0.62, 0.08] : [1.9, 0.95, 0.26], alpha: 0.8, add: 1, drag: 1, rot: rand(-0.5, 0.5), spin: rand(-4, 4) }); }
    if (r.golden > 0 && Math.random() < dt * 60) fx.emit({ cell: 'star', x: p.x + rand(-0.6, 0.6), y: p.y + rand(0.1, 1.5), z: p.z + rand(-0.6, 0.6), vy: rand(0.5, 2), size: rand(0.18, 0.42), life: 0.6, color: [2.6, 1.8, 0.4], add: 1, spin: 5 });
    if (r.roast > 0 && Math.random() < dt * 14 * r.roast) this.puff(p.x, p.y + 1.2, p.z, [0.14, 0.12, 0.13], 0.4, 0.8, 1.2, 0.6);
    if (r.flap && Math.random() < dt * 14) this.plume(r, 1, 0.3);
    if (r.wet > 0) for (let i = 0; i < 2; i++) if (Math.random() < dt * 45) fx.emit({ cell: 'drop', x: p.x + rand(-0.8, 0.8), y: p.y + 2.5 * r.spec.scale, z: p.z + rand(-0.8, 0.8), vx: Math.sin(p.dir) * r.v, vy: -7, vz: Math.cos(p.dir) * r.v, size: rand(0.16, 0.28), life: 0.4, color: [0.45, 0.8, 1.2], grav: 14, drag: 0 });
    if (r.magnet > 0 && Math.random() < dt * 40) {
      const q = r.tug, far = q ? Math.hypot(q.x - r.x, q.z - r.z) : 0, k = Math.random(), a = rand(0, TAU); // a stream of sparks from the bird ahead, or from all round
      const from = q && far < 45 ? { x: lerp(r.x, q.x, k), y: lerp(r.y, q.y, k) + 1, z: lerp(r.z, q.z, k) } : { x: p.x + Math.cos(a) * 5, y: p.y + 1, z: p.z + Math.sin(a) * 5 };
      fx.emit({ cell: 'spark', ...from, vx: (p.x - from.x) * 1.6 + Math.sin(p.dir) * r.v, vy: 0, vz: (p.z - from.z) * 1.6 + Math.cos(p.dir) * r.v, size: rand(0.2, 0.36), life: 0.42, color: [2.4, 0.5, 0.35], add: 0.8, drag: 0 });
    }
    // ---- signature moves, while they last
    if (c.dazzle > 0) { c.dazzle -= dt; if (Math.random() < dt * 26) { const a = this.t * 5 + rand(0, 1); fx.emit({ cell: 'star', x: p.x + Math.cos(a) * 0.7, y: p.y + 1.7, z: p.z + Math.sin(a) * 0.7, vx: Math.sin(p.dir) * r.v, vz: Math.cos(p.dir) * r.v, size: rand(0.16, 0.3), life: 0.4, color: pick([[1.5, 0.6, 1.4], [0.6, 1.2, 1.7], [1.6, 1.3, 0.5]]), add: 0.5, drag: 0, spin: 4 }); } }
    if (r.moveT > 0 && r.spec.id === 'scorch') { c.breath = (c.breath ?? 0) + dt * 190; while (c.breath > 1) { c.breath--; const a = p.yaw + rand(-0.22, 0.22), v = Math.max(0, r.v) + rand(20, 28); fx.emit({ cell: rand(0, 1) < 0.85 ? 'flame' : 'spark', x: p.x + Math.sin(p.yaw) * 0.9, y: p.y + 1.15, z: p.z + Math.cos(p.yaw) * 0.9, vx: Math.sin(a) * v, vy: rand(-1.6, 1.4), vz: Math.cos(a) * v, size: rand(0.4, 0.7), grow: 3.4, life: rand(0.28, 0.42), color: pick([[2.8, 0.7, 0.08], [2.6, 1.4, 0.3]]), alpha: 0.8, add: 1, drag: 0.4, rot: rand(-0.6, 0.6), spin: rand(-4, 4) }); } }
    if (r.bouncy && Math.random() < dt * 34) { const a = rand(0, TAU); fx.emit({ cell: 'spark', x: p.x + Math.cos(a) * 0.8, y: p.y + rand(0.1, 0.5), z: p.z + Math.sin(a) * 0.8, vx: Math.sin(p.dir) * r.v, vy: rand(2, 4), vz: Math.cos(p.dir) * r.v, size: 0.32, life: 0.4, color: [0.5, 2.2, 1.8], add: 1, drag: 0 }); }
    if (r.tail && Math.random() < dt * 45) fx.emit({ cell: 'spark', x: p.x + rand(-1.6, 1.6), y: p.y + rand(0.2, 1.9), z: p.z + rand(-1.6, 1.6), vx: Math.sin(p.dir) * (r.v + 16), vz: Math.cos(p.dir) * (r.v + 16), size: 0.28, life: 0.35, color: [0.8, 1.6, 1.9], add: 1, alpha: 0.7, drag: 0 });
    if (r.mighty && r.grounded && Math.random() < dt * 40) this.puff(bx + rand(-0.8, 0.8), p.y + 0.2, bz + rand(-0.8, 0.8), col, 0.7, 0.5, 2.2);
    if (this.race.lively) this.slipstream(dt, c, p, r);
    else if (r.drafting && this.camFor(r) && Math.random() < dt * 50) { const a = rand(0, TAU); fx.emit({ cell: 'spark', x: p.x + Math.sin(p.dir) * 5 + Math.cos(a) * 1.7, y: p.y + 1 + Math.sin(a) * 1.4, z: p.z + Math.cos(p.dir) * 5 + Math.cos(a), vx: -Math.sin(p.dir) * 24, vz: -Math.cos(p.dir) * 24, size: 0.3, life: 0.26, color: [1.3, 1.5, 1.7], add: 1, alpha: 0.6 }); }
  }

  /** One of everything that only turns up in mid-race. The loading screen draws it once and throws it away. */
  spares() {
    const g = new THREE.Group(), lane = { len: 5, d: 0, half: 1 };
    g.add(...['fried', 'bowling', 'chick', 'scarecrow', 'cloud', 'magnet', 'shell_top', 'shell_bottom'].map((k) => itemProp(k)), foxRig(), this.gusts());
    ringMesh(g, 0, 0, 0, '#ffffff', 1, 1); windLane(g, lane, (a, d, out) => out.set(d, 0, a));
    return g;
  }

  gusts() {
    const pale = PALE.includes(this.race.track.def.id), m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: pale ? '#0d3a63' : '#effdff', transparent: true, depthWrite: false }), STREAKS);
    m.frustumCulled = false; return m;
  }

  /** Streaks of wind round a bird that has tucked in behind another. They thicken and quicken until it is thrown past. */
  slipstream(dt, c, p, r) {
    const full = clamp(r.draft / DRAFT.time, 0, 1), on = r.drafting && r.boostT <= 0 && this.camFor(r) ? 0.4 + 0.6 * full : 0;
    c.pull = (c.pull ?? 0) + (on - (c.pull ?? 0)) * (1 - Math.exp(-dt * 9));
    if (c.pull < 0.02) { if (c.streaks) c.streaks.visible = false; return; }
    const pale = PALE.includes(this.race.track.def.id);
    if (!c.streaks) this.scene.add(c.streaks = this.gusts());
    const m = c.streaks; m.visible = true; m.position.set(p.x, p.y + 1, p.z); m.rotation.y = p.dir; m.material.opacity = c.pull * (pale ? 0.85 : 0.6);
    c.gust = (c.gust ?? 0) + dt * (1.5 + 1.6 * full);
    for (let i = 0; i < STREAKS; i++) {
      const at = (c.gust + i * 0.618) % 1, turn = i * 2.4, wide = lerp(2.3, 1.5, full) * (0.8 + 0.25 * ((i * 0.37) % 1)), fade = Math.sin(at * Math.PI), thick = (0.018 + 0.022 * full) * (pale ? 1.7 : 1.2);
      streak.position.set(Math.cos(turn) * wide, Math.max(-0.75, Math.sin(turn) * wide * 0.75), lerp(10, -3.5, at));
      streak.scale.set(thick * fade + 1e-4, thick * fade + 1e-4, (1.3 + 2 * full) * fade + 1e-4); streak.updateMatrix(); m.setMatrixAt(i, streak.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }

  /** Swap detail levels for the camera that is about to draw. */
  lod(cam, n = 1, player = 0) {
    const far = (n > 1 ? 9 : 17) ** 2 * (this.opts.quality === 'low' ? 0.3 : 1);
    for (const c of this.birds) c.setLod(c.root.position.distanceToSquared(cam.position) < far);
    if (!this.sight) return;
    // World.focus has positioned the sun for this particular split-screen view.
    cam.updateMatrixWorld();
    this.sight.setFromProjectionMatrix(this.clip.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const sun = this.world.sun;
    sun.shadow.updateMatrices(sun);
    const shadow = sun.shadow.getFrustum();
    // The first viewport updates the scene graph. Only the sky, sunlight
    // (in World.focus) and newly visible hazards change between cameras.
    this.scene.matrixWorldAutoUpdate = player === 0;
    if (player) this.world.sky.updateMatrixWorld();
    if (this.boxes) this.drawPickups(this.boxes, shadow, player);
    if (this.corn) this.drawPickups(this.corn, shadow, player);
    // These rigs read absolute race time, so re-entry needs no catch-up.
    // Pose at most once, even if several players see the same hazard.
    for (const actor of this.hz) if (actor.bounds) {
      actor.g.visible = this.sight.intersectsSphere(actor.bounds) || shadow.intersectsSphere(actor.bounds);
      if (actor.g.visible && actor.pending) {
        actor.up();
        if (player) {
          actor.g.updateMatrixWorld();
          actor.h.disc?.updateMatrixWorld();
        }
        actor.pending = false;
      }
    }
  }

  dispose() { this.off?.(); for (const c of this.birds) c.dispose(); }
}

// ---------------------------------------------------------------- small builders

function blob() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture(), color: '#1a0f1c', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })); m.renderOrder = 5; return m;
}

let ringTex;
function ringMesh(scene, x, y, z, color, size, life) { // a soft band of light, so it never cuts a hard edge into the ground
  ringTex ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 60, 128, 128, 127); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.62, 'rgba(255,255,255,.28)'); r.addColorStop(0.84, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.userData.keep = true; return t; })();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color: new THREE.Color(color).multiplyScalar(size > 8 ? 0.8 : 1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: size <= 8, side: THREE.DoubleSide })); m.position.set(x, y, z); m.renderOrder = 8; scene.add(m); let t = 0;
  return { step: (dt) => { t += dt; const k = t / life; m.scale.setScalar(0.5 + size * (1 - (1 - k) ** 2)); m.material.opacity = 1 - k; if (k >= 1) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); return false; } return true; } };
}

const iron = () => new THREE.MeshStandardMaterial({ color: '#2a2a33', roughness: 0.4, metalness: 0.8 });
function burner() { const g = new THREE.Group(), m = iron(); for (const r of [0.8, 1.6, 2.4]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.13, 8, 30).rotateX(Math.PI / 2), m); t.position.y = 0.1; g.add(t); } const hot = new THREE.Mesh(new THREE.CircleGeometry(2.3, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a1c', transparent: true, opacity: 0.28 })); hot.position.y = 0.06; hot.renderOrder = 3; g.add(hot); return g; }
function vent() { const g = new THREE.Group(), m = iron(); const t = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.22, 8, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c9953a', roughness: 0.35, metalness: 0.9 })); t.position.y = 0.08; g.add(t); for (let i = -2; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, Math.sqrt(Math.max(0.1, 6.2 - (i * 0.95) ** 2)) * 2), m); b.position.set(i * 0.95, 0.06, 0); g.add(b); } const hot = new THREE.Mesh(new THREE.CircleGeometry(2.4, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff7a2a', transparent: true, opacity: 0.32 })); hot.position.y = 0.03; hot.renderOrder = 3; g.add(hot); return g; }

export function foxRig() {
  const g = new THREE.Group(), s = new THREE.Group(); g.add(s); s.scale.setScalar(1.9);
  const body = makeProp('fox_body'), head = makeProp('fox_head'), t1 = makeProp('fox_tail'), legs = [[-0.24, 0.62], [0.24, 0.62], [-0.24, -0.72], [0.24, -0.72]].map(([x, z]) => { const l = makeProp('fox_leg'); l.position.set(x, -0.12, z); body.add(l); return l; });
  body.position.y = 1.0; head.position.set(0, 0.62, 1.12); t1.position.set(0, 0.16, -1.05); body.add(head, t1); s.add(body);
  g.pose = (t, k = 1) => { // k: 0 standing, 1 flat-out gallop
    const a = t * lerp(3, 17, k); body.position.y = 1.0 + Math.abs(Math.sin(a * 0.5 + 0.6)) * 0.42 * k; body.rotation.x = Math.sin(a + 0.4) * 0.2 * k; head.rotation.x = -Math.sin(a + 0.4) * 0.22 * k + 0.05; t1.rotation.x = 0.35 + Math.sin(a - 0.8) * 0.3 * k + (1 - k) * 0.3; t1.rotation.y = Math.sin(t * 5) * 0.25 * (1 - k * 0.6);
    legs.forEach((l, i) => { l.rotation.x = Math.sin(a + (i < 2 ? 0 : 2.3) + (i % 2) * 0.45) * 1.05 * k; });
  };
  g.run = (x, t) => { g.rotation.set(0, x.yaw, 0); g.pose(t, 1); };
  return g;
}
