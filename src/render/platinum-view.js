import * as T from 'three';
import { PALETTE } from '../ui/palette.js';
import { loadTexture } from './assets.js';
import { spectators } from './crowd.js';
import { Character } from './character.js';
import { Particles } from './particles.js';
import { windLane } from './wind.js';
export { PlatinumWorld } from './platinum-world.js';
import { frameAt, orbitEye } from './platinum-world.js';
import { outfit } from './platinum-suits.js';
import { moveSize } from '../race/moves.js';
import { clamp, smooth } from '../race/path.js';
import { boostSize, FEELS, Knock, landSize } from '../race/chase-cam.js';
import { FEATHERS } from '../race/view.js';
import { BUMPERS, CHUTE, FLIGHT, PEAK, PIER, DROP, diveStart, KICKERS, paddleLine, circuit, nest, weave } from '../tracks/platinum.js';

const PI = Math.PI,
  vec = new T.Vector3(),
  anchor = new T.Vector3(),
  basis = new T.Quaternion();
const rand = (a, b) => a + Math.random() * (b - a),
  pick = (list) => list[Math.floor(Math.random() * list.length)];
// The same sounds as on the road courses. A pepper is heard through its boost.
const USED = { crow: 'crow', golden: 'golden', shell: 'helmet' },
  BOOSTS = { pepper: 'pepper', pad: 'pad', jet: 'jet' },
  MOVED = { scorch: 'roar', bertha: 'stomp', squeaks: 'boing', pip: 'pop', cotton: 'whoosh', disco: 'trick', stilts: 'boing', clomp: 'stomp', duchess: 'golden', vane: 'whoosh', lucky: 'whoosh', tock: 'tick', dottie: 'cheep', houdini: 'pop' };
const DAZZLE = [[1.5, 0.6, 1.4], [0.6, 1.2, 1.7], [1.6, 1.3, 0.5]];
const offset = (x, y, z) => vec.set(x, y, z).applyQuaternion(basis).add(anchor);

/** Move the camera left without turning it, so what it looks at sits right of the middle. */
function aside(cam, k) {
  cam.updateMatrix();
  cam.position.addScaledVector(vec.setFromMatrixColumn(cam.matrix, 0), -k);
}

function setCamera(cam, eye, target, fov) {
  cam.position.copy(offset(...eye));
  cam.up.set(0, 1, 0).applyQuaternion(basis);
  cam.lookAt(offset(...target));
  cam.fov = fov;
}

// How far from the middle of the nest the birds stand once they have landed.
const DECK = 2.62;

// How far a wingsuit has got from standing on the launch pier (0) to flying (1).
const leapt = (s) => smooth(PIER - 1.5, PIER + 9, s);

function pose(root, id, s, d, h, heading, chute = false) {
  const flying = id === 'fall' ? leapt(s) : 1;
  frameAt(id, s, d, h * flying, root.position, root.quaternion);
  if (id === 'multibawk') {
    const local = circuit.wrap(s);
    const pad = KICKERS.find((k) => Math.abs(local - k) < 6);
    const height = pad ? 0.55 * smooth(3.4, 0.8, Math.abs(local - paddleLine(pad, d))) : 0;
    root.translateY(0.14 + Math.max(0, height - h));
    root.rotateY(heading);
  } else {
    if (id === 'fall' && chute) root.quaternion.identity();
    root.rotateY(heading);
    if (id === 'reef') root.rotateX(0.86);
    if (id === 'fall' && !chute) root.rotateX((1.18 - 0.39 * smooth(diveStart, FLIGHT - CHUTE, s)) * flying);
  }
}

function halo(scene, color, radius, depthTest = true) {
  const m = new T.Mesh(
    new T.RingGeometry(radius * 0.91, radius, 48),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide, transparent: true, depthTest, depthWrite: false }),
  );
  m.renderOrder = 4;
  scene.add(m);
  return m;
}

// A soft circle of light with no hard edge: a bubble round a bird, or a ring that spreads from one.
function softCircle(fill, band) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(64, 64, 10, 64, 64, 63);
  r.addColorStop(0, `rgba(255,255,255,${fill * 0.3})`);
  r.addColorStop(0.8 - band, `rgba(255,255,255,${fill})`);
  r.addColorStop(0.8, 'rgba(255,255,255,.85)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide });
}

class Camera {
  constructor(r, view) {
    // The lower loop of the reef is fully hidden by water fog.
    const far = view.id === 'reef' ? view.scene.fog.far + 1 : 2800;
    this.cam = new T.PerspectiveCamera(65, 1, 0.12, far);
    this.r = r;
    this.view = view;
    this.boost = this.shake = this.aside = this.out = 0;
    this.feel = 'calm';
    this.kick = new Knock(9, 0.55);
    this.drop = new Knock(11, 0.5);
  }
  // The same knocks as on the road (see chase-cam.js), a little softer: these courses already move a lot.
  event(type, e) {
    const F = FEELS[this.feel];
    if (!F) return;
    if (type === 'boost') this.kick.hit(boostSize(e.t, this.r.boostP) * F.kick * 0.7, F.kick * 0.8);
    else if (type === 'land') this.drop.hit(-landSize(e.impact ?? 0) * F.drop * 0.7, F.drop * 0.8);
  }
  update(dt, p, o) {
    this.follow(dt, p, o);
    const kick = this.kick.step(dt), drop = this.drop.step(dt);
    if (this.r.done || !(kick || drop)) return;
    this.cam.translateZ(kick * 0.8);
    this.cam.translateY(drop * 0.35);
    this.cam.fov += kick * 5.5;
  }
  snap() {
    this.update(0);
  }
  follow(dt, p, { back } = {}) {
    const { cam, r, view } = this,
      id = view.id;
    this.rear = back;
    const rear = back ? -1 : 1;
    const target = r.boostT > 0 ? 0.85 : 0;
    this.boost += (target - this.boost) * Math.min(1, dt * 8);
    this.shake *= Math.exp(-dt * 9);
    // Ease back for a moment when a kick lands, to get it all in shot.
    this.aside = Math.max(0, this.aside - dt * 1.4);
    this.out += (smooth(0, 0.4, this.aside) - this.out) * (1 - Math.exp(-dt * 14));
    const eye = (x, y, z) => [x, y + 0.9 * this.out, z * (1 + 0.34 * this.out)];
    const shake = this.shake * Math.sin(view.t * 140);
    frameAt(id, r.z, r.d, r.y, anchor, basis);
    const settle = r.done ? smooth(0, 1.2, view.race.time - r.time) : 0;
    if (id === 'fall') {
      const landed = r.done || r.recovery > 0;
      if (r.done) {
        // Follow the moving barge while the rest of the field lands.
        anchor.x = -nest(view.race.time);
        setCamera(cam, [0, -3.6 - 5 * settle, -8 - 4 * settle], [0, 0, 0], 71);
        return;
      }
      const final = smooth(140, 10, FLIGHT - r.total);
      const lift = r.chute && !landed ? 4.5 : 0;
      const dive = smooth(diveStart - 30, FLIGHT - CHUTE, r.total);
      setCamera(
        cam,
        eye(shake - r.x * 0.17, 2.25 - 5.85 * dive - lift, -rear * (8 + lift)),
        [(1.65 - r.dx * 0.13) * (1 - dive), 1.2 * (1 - dive), (12 - 11 * dive) * rear],
        68 + this.boost * 6 + final * 3,
      );
      cam.rotateZ(-r.dx * 0.006 * (1 - dive));
    } else if (r.done) {
      // Keep up with the bird and swing round to its face, as on the road.
      const a = this.orbit ?? 0, x = Math.sin(a), z = Math.cos(a), dist = 7.4 - 1.2 * settle;
      setCamera(cam, [x * -dist + shake, 3.2 - 0.8 * settle, z * -dist], [x * 3.4, 1.05, z * 3.4], 66 - 4 * settle);
    } else if (id === 'multibawk') {
      setCamera(cam, eye(r.d * 0.22 + shake, 3.65 - r.y * 0.28, -rear * 7), [r.d * 0.12, 1.75 - r.y * 0.6, 10 * rear], 64 + this.boost * 9);
    } else if (id === 'reef') {
      // Look slightly back toward midwater so the next current stays in view.
      setCamera(cam, eye(r.d * 0.27 + shake, 2 + r.y * 0.11, -8 * rear), [0, 1.8 - r.y * 0.25, 9 * rear], 68 + this.boost * 7);
    } else {
      // Look into the bend, and lean with it.
      this.bend = (this.bend ?? 0) + (weave(r.s + 9 * rear).k - (this.bend ?? 0)) * (1 - Math.exp(-dt * 4));
      setCamera(cam, eye(r.d * 0.14 + shake, orbitEye.height, -orbitEye.back * rear), [-this.bend * 75 * rear, -0.5, 10.5 * rear], 62 + this.boost * 8);
      cam.rotateZ(-this.bend * 2.6 * rear);
    }
  }
}

export class PlatinumView {
  constructor(race, world, audio, { quality } = {}) {
    this.race = race;
    this.world = world;
    this.scene = world.scene;
    this.audio = audio;
    this.id = world.id;
    this.t = 0;
    this.fx = new Particles(this.scene, quality === 'low' ? 1100 : 2600);
    this.hoops = [];
    this.hz = [];
    this.waves = [];
    this.lanes = [];
  }
  async init() {
    const { scene, race, world, id } = this;
    world.build();
    this.birds = await Promise.all(
      race.racers.map(async (r) => {
        const b = await Character.create(r.spec, { rich: false, shadow: false, rim: '#adfaff', rimPower: 0.64 });
        if (id === 'fall') {
          b.buoy = new T.Mesh(new T.TorusGeometry(0.8, 0.18, 12, 32), new T.MeshStandardMaterial({ color: '#ff5339' }));
          b.buoy.rotation.x = PI / 2;
          b.buoy.visible = false;
          b.root.add(b.buoy);
        }
        b.gear = outfit(b, id);
        b.r = r;
        b.p = {};
        r.view = b;
        b.spot = halo(scene, '#110e36', 0.76);
        b.spot.material.opacity = 0.36;
        b.glow = new T.Mesh((this.disc ??= new T.PlaneGeometry(2.7, 2.7)), (this.shine ??= softCircle(0.2, 0.22)).clone());
        b.glow.renderOrder = 4;
        b.size = 1;
        b.base = b.root.scale.x;
        scene.add(b.root, b.glow);
        return b;
      }),
    );
    if (world.seats) {
      world.crowdMap = await loadTexture('crowd');
      this.updateFans = spectators(world, world.seats, { parent: world.deckFans ?? scene, overhead: !!world.deckFans, rnd: world.rand });
    }
    this.humans = race.racers.filter((r) => r.human !== null).sort((a, b) => a.human - b.human);
    this.cams = (this.humans.length ? this.humans : [race.racers[0]]).map((r) => new Camera(r, this));
    if (id === 'fall') {
      this.landing = halo(scene, '#7effec', 1.36, false);
      this.landing.rotation.x = PI / 2;
    }
    this.off = race.on((t, e) => this.event(t, e));
    this.update(0.01);
  }

  /** One of everything that only turns up in mid-race. The loading screen draws it once and throws it away. */
  spares() {
    const g = new T.Group(), ripple = new T.Mesh(new T.PlaneGeometry(1, 1), softCircle(0, 0.16));
    ripple.material.blending = T.AdditiveBlending;
    g.add(ripple);
    windLane(g, { len: 5, d: 0, half: 1 }, (a, d, out) => out.set(d, 0, a));
    return g;
  }

  // Heard by the nearest player, even when one of them is a lap ahead.
  sound(name, r, o) {
    const { platinum } = this.race;
    const gap = (c) => platinum.delta(r.z, c.r.z);
    const near = this.cams.reduce((a, b) => (Math.abs(gap(b)) < Math.abs(gap(a)) ? b : a));
    this.audio.at(name, { x: r.x, y: r.y, z: near.r.z + gap(near) }, this.cams.map(() => near), o);
  }

  /** A racer's speed through the world, so an effect keeps up with the bird instead of dropping behind. */
  carry(r) {
    frameAt(this.id, r.z, r.d, r.y, anchor, basis);
    const v = Math.max(0, r.v);
    const { x: vx, y: vy, z: vz } = vec.set(Math.sin(r.dir) * v, 0, Math.cos(r.dir) * v).applyQuaternion(basis);
    return { vx, vy, vz, drag: 0 };
  }

  /** Bits that fly off a bird and keep up with it. Out among the moons there is no "down" for them to fall. */
  scatter(r, n, make, spread = 6) {
    const { x, y, z } = r.view.root.position, { vx, vy, vz } = this.carry(r);
    const floats = this.id === 'orbit' || this.id === 'reef';
    this.fx.burst(n, (i) => {
      const bit = { x, y: y + 0.8, z, vx: vx + rand(-spread, spread), vy: vy + rand(-spread * 0.4, spread), vz: vz + rand(-spread, spread), drag: 0.9, spin: rand(-8, 8), ...make(i) };
      if (floats) bit.grav = 0;
      return bit;
    });
  }

  plume(r, n) {
    const tint = FEATHERS[r.spec.id];
    this.scatter(r, n, () => ({ cell: 'feather', size: rand(0.22, 0.46), life: rand(0.8, 1.5), color: tint.map((c) => c * rand(0.8, 1.05)), grav: 3.2, flut: 9, drag: 1.6 }), 5);
  }

  voice(r, call, v) {
    const rubber = r.spec.id === 'squeaks', dragon = r.spec.id === 'scorch' && call === 'bawk';
    this.sound(rubber ? 'squeak' : dragon ? 'roar' : call, r, { v, rate: rubber || dragon ? rand(0.9, 1.15) : r.spec.voice * rand(0.92, 1.1) });
  }

  /** A ring that spreads out flat round a bird and travels with it. */
  wave(r, color, size, wait = 0) {
    const m = new T.Mesh(this.disc, (this.ripple ??= softCircle(0, 0.16)).clone());
    m.material.color.set(color);
    m.material.blending = T.AdditiveBlending;
    m.renderOrder = 4;
    this.scene.add(m);
    this.waves.push({ m, r, size, t: -wait });
  }

  updateWaves(dt) {
    this.waves = this.waves.filter((w) => {
      const { m, r } = w;
      const u = (w.t += dt) / 0.6;
      m.visible = u > 0;
      if (u >= 1) {
        this.scene.remove(m);
        m.material.dispose();
        return false;
      }
      frameAt(this.id, r.z, r.d, r.y + 0.25, m.position, m.quaternion);
      m.rotateX(PI / 2);
      m.scale.setScalar(0.4 + (w.size / 1.35) * (1 - (1 - Math.max(0, u)) ** 2));
      m.material.opacity = 0.62 * (1 - Math.max(0, u));
      return true;
    });
  }

  event(type, e) {
    this.hud?.event(type, e);
    const r = e.r;
    if (this.updateFans && (type === 'go' || type === 'finish' ||
        (r?.human != null && (type === 'lamp' || type === 'lap' || type === 'launch')))) {
      this.world.cheer.value = 1;
    }
    if (!r) return;
    if (r.human !== null) this.cams.find((c) => c.r === r)?.event(type, e);
    const b = r.view;
    const sounds = {
      launch: this.race.platinum.pin ? 'flipper' : this.id === 'fall' ? 'chute' : 'whoosh',
      ring: r.human !== null && 'ring',
      boost: BOOSTS[e.kind] ?? 'boost',
      hop: 'hop',
      land: 'land',
      lamp: 'bumper',
      hit: e.kind === 'roast' ? 'roast' : 'hit',
      shellbreak: 'crack',
      ducked: 'squash',
      taxed: 'corn',
      nomove: r.human !== null && 'clack',
      wall: 'clack',
      corn: 'corn',
      box: 'box',
      move: MOVED[e.id],
      use: USED[e.item],
      bump: 'bump',
      spring: 'boing',
    };
    if (sounds[type])
      this.sound(sounds[type], r, { v: r.human !== null ? 0.78 : 0.19, rate: type === 'lamp' ? 0.92 + Math.min(5, r.lamps) * 0.1 : type === 'ring' ? 0.9 + Math.min(6, e.streak) * 0.09 : type === 'corn' ? 1 + r.kernels * 0.045 : 1 });
    const loud = r.human !== null ? 0.8 : 0.2;
    if (type === 'hit' || type === 'flustered' || type === 'dazzled' || type === 'taxed') this.voice(r, 'bawk', loud);
    else if ((type === 'hop' && Math.random() < 0.3) || type === 'move') this.voice(r, 'cluck', loud);
    if (type === 'hit') {
      const by = e.kind === 'kick' && this.cams.find((c) => c.r === e.from);
      if (by) by.aside = 1;
      b.booter = e.kind === 'kick' ? e.from : null;
      this.plume(r, 18);
      if (e.drop) this.scatter(r, e.drop, () => ({ cell: 'drop', size: 0.45, life: 1, color: [1, 0.75, 0.12], grav: 18 }));
    }
    if (type === 'flustered') this.plume(r, 7);
    if (type === 'box') this.scatter(r, 16, () => ({ cell: 'shard', size: rand(0.25, 0.55), life: 0.8, color: pick([[1, 0.4, 0.65], [1, 0.84, 0.25], [0.2, 0.8, 0.82]]), grav: 14 }), 7);
    if (type === 'corn') this.scatter(r, 4, () => ({ cell: 'spark', size: 0.45, life: 0.4, color: [2.4, 1.7, 0.4], add: 1 }), 4);
    if (type === 'finish' && r.human !== null)
      this.scatter(r, 110, () => ({ cell: 'shard', size: rand(0.18, 0.42), life: rand(1.6, 3), color: pick([[1.4, 0.3, 0.3], [1.5, 1.1, 0.2], [0.2, 1.1, 1.1], [1.3, 0.5, 1]]), grav: 3, drag: 0.5 }), 10);
    const { x, y, z } = b.root.position;
    if (type === 'use' && USED[e.item]) {
      // A crow is felt a long way off. Gold and helmets stay close.
      const loud = e.item === 'crow';
      b.gawp = loud ? 1.1 : 0;
      for (let i = 0; i < (loud ? 3 : 1); i++)
        this.wave(r, e.item === 'shell' ? PALETTE.cream : PALETTE.gold, loud ? 11 : 4.5, i * 0.13);
    }
    if (type === 'move' && e.id === 'scorch') b.gawp = 0.9;
    if (type === 'move' && e.id === 'clomp') b.buck = 1;
    if (type === 'move' && ['lucky', 'tock', 'dottie', 'houdini'].includes(e.id)) this.wave(r, r.spec.color, e.id === 'dottie' ? 14 : 5);
    if (type === 'ducked') b.impulse(-7);
    if (type === 'taxed') this.wave(e.by, PALETTE.gold, 4.5);
    if (type === 'gale') {
      const { w } = e, h = r.y + 0.12, spin = new T.Quaternion();
      this.lanes.push(windLane(this.scene, w, (a, d, out) => frameAt(this.id, w.s + a, d, h, out, spin)));
    }
    if (type === 'dazzled') b.dazzle = 1.5;
    if (type === 'shellbreak') {
      const cam = this.cams.find((c) => c.r === r);
      if (cam) cam.shake = 0.4;
      const { vx, vy, vz } = this.carry(r);
      this.fx.burst(22, () => ({ cell: 'shard', x, y: y + 0.9, z, vx: vx + rand(-8, 8), vy: vy + rand(-3, 9), vz: vz + rand(-8, 8), size: rand(0.25, 0.5), life: 0.9, color: [1, 0.95, 0.86], grav: 9, spin: 8, drag: 0.8 }));
    }
    if (this.race.platinum.pin && type === 'boost' && e.kind === 'pad') return;
    const flip = this.race.platinum.pin && type === 'launch';
    if (flip || type === 'move' || type === 'boost' || type === 'lamp' || type === 'hit' || type === 'finish') {
      b.impulse(type === 'hit' ? -4 : this.race.platinum.pin ? 1.65 : 3.5);
      const cam = this.cams.find((c) => c.r === r);
      if (cam) cam.shake = type === 'hit' ? 0.52 : flip || type === 'lamp' ? 0.27 : 0.16;
      this.fx.burst(type === 'finish' ? 90 : flip || type === 'lamp' ? 38 : 20, (i, rnd) => ({
        cell: i % 2 ? 'star' : 'spark',
        x,
        y,
        z,
        vx: 18 * rnd() - 9,
        vy: flip ? 18 * rnd() : 18 * rnd() - 7,
        vz: 18 * rnd() - 9,
        size: 0.61,
        life: 0.7,
        color: type === 'hit' ? [2, 0.18, 0.1] : i % 3 ? [2, 1.27, 0.23] : [0.3, 1.72, 2],
        spin: 7,
        add: 0.7,
      }));
    }
  }

  update(dt) {
    this.t += dt;
    this.lanes = this.lanes.filter((lane) => lane.step(dt));
    const { id, race } = this;
    if (this.updateFans) {
      const { cheer } = this.world;
      const landing = id === 'fall' && this.humans.some((r) => r.total > FLIGHT - 55);
      cheer.value += ((landing || race.order.length ? 0.87 : 0.45) - cheer.value) * dt;
    }
    for (const b of this.birds) {
      const { r, gear, root } = b,
        // Anyone still in the air when the results come up lands a little later.
        home = r.done && !(r.recovery > 0) && (!r.estimated || r.down !== undefined),
        landed = (home || r.recovery > 0) && id === 'fall';
      b.waiting = id === 'fall' && r.z < PIER;
      // Give each bird on the landing deck its own spot without moving the recorded finish.
      const since = r.down ?? r.time, t = home && landed ? smooth(0, 0.94, race.time - since) : 0;
      const slot = (r.place_ ?? 1) - 1;
      const heading = r.dir;
      const d = home && landed ? nest(race.time) + (r.d - nest(since)) * (1 - t) : r.d;
      pose(root, id, r.z, d, r.y, heading, r.chute || landed);
      b.size += (moveSize(r) - b.size) * (1 - Math.exp(-dt * 13));
      root.scale.setScalar(b.base * b.size);
      if (b.gawp > 0) b.gawp -= dt;
      if (landed) {
        root.position.y = -r.track.len + 0.18;
        if (r.recovery > 0 && r.rescue) {
          const u = 1 - r.recovery / r.landingTime;
          root.position.y += -2.05 * (1 - smooth(0.12, 0.36, u)) + 3.95 * Math.sin(PI * smooth(0.15, 0.94, u));
        } else if (r.done) {
          const a = (slot * 2 * PI) / this.birds.length;
          root.position.x += DECK * Math.sin(a) * t;
          root.position.z += DECK * Math.cos(a) * t;
          root.position.y += 0.26 * Math.sin(PI * t);
          const turn = PI + a - heading;
          root.rotation.y = heading + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
        }
      }
      if (b.buoy) {
        b.buoy.visible = !!r.rescue && r.recovery > 0;
        b.buoy.position.y = 0.56;
      }
      if (id === 'multibawk') {
        // Rotate in the direction of travel while the runner stays upright.
        gear.rim.rotation.x += (dt * Math.hypot(r.v, r.dx) * (1 - t)) / 1.13;
      }
      if (gear.canopy) {
        gear.sail.visible = !r.chute && !landed;
        if (gear.sail.visible) {
          const spread = b.waiting ? 0.3 : r.flap ? 1 : 0.74;
          gear.sail.scale.x += (spread - gear.sail.scale.x) * Math.min(1, dt * 9);
          root.rotateY(r.dx * 0.026);
          root.rotateX(-r.vy * 0.014);
        }
        gear.canopy.visible = !!r.chute && !landed;
        gear.canopy.rotation.z = -r.dx * 0.016;
        gear.canopy.scale.setScalar(0.12 + smooth(0, 0.26, (r.opened ?? 0) / 22 - (r.track.len - r.s) / 22) * 0.88);
      }
      b.update(Math.min(dt, 0.05), {
        state: r.state,
        stateT: r.stateT,
        stateLen: r.stateLen,
        steer: r.steer,
        flap: r.flap,
        golden: r.golden,
        roast: r.roast,
        safe: r.safe,
        shell: r.shell,
        moveT: r.moveT,
        ready: race.phase === 'count',
        // Keep the runner's strides distinct even at launch speed.
        speed: (race.platinum.pin ? Math.min(25, Math.hypot(r.v, r.dx) * 0.52) : r.v) * (1 - t),
        boost: !race.platinum.pin && !r.done && r.boostT > 0,
        spin: r.hitSpin,
        gawp: Math.min(1, Math.max(0, b.gawp ?? 0)),
        grounded: race.platinum.pin || r.grounded || landed || b.waiting,
        vy: id === 'orbit' ? r.vy : 0,
      });
      if (race.platinum.pin && r.state === 'run') {
        // Keep the crown above the tail in the chase view, even during a boost.
        b.add('neck', -0.19);
        b.add('head', -0.09);
      }
      if (id === 'reef' || (id === 'fall' && !r.chute && !landed && !b.waiting)) {
        b.add('neck', -0.43);
        b.add('head', -0.38);
        for (const k of ['L', 'R']) {
          const wave = Math.sin(this.t * 9 + r.i) * (k === 'L' ? 1 : -1);
          b.add('foot' + k, 1.06 + wave * 0.32);
          b.add('thigh' + k, wave * 0.25);
        }
      }
      b.spot.visible = (r.grounded && id === 'orbit') || race.platinum.pin || b.waiting;
      if (b.spot.visible) {
        frameAt(id, r.z, r.d, 0.07, b.spot.position, b.spot.quaternion);
        b.spot.rotateX(PI / 2);
        b.spot.scale.setScalar(race.platinum.pin ? 1.63 : 1);
      }
      b.glow.visible = !!(r.golden || r.shell || r.moveT);
      if (b.glow.visible) {
        (b.heart ??= new T.Vector3()).copy(root.position).add(vec.set(0, 0.84 * b.size, 0).applyQuaternion(root.quaternion));
        b.glow.material.color.set(r.golden ? PALETTE.gold : r.moveT ? r.spec.color : PALETTE.cream);
        b.pulse = b.size * (1.04 + 0.05 * Math.sin(this.t * 9));
        // Flicker before a helmet or gold runs out, as the bird itself does.
        const left = r.golden || r.moveT || r.shell;
        b.glow.material.opacity = !r.moveT && left < 1.6 && Math.sin(this.t * 24) < 0 ? 0.25 : 0.8;
      }
      if (r.done || race.phase !== 'race') continue;
      this.trails(b, dt);
      if (race.platinum.pin && r.v > 8) {
        const { r: red, g: green, b: blue } = (b.trail ??= new T.Color(r.spec.color));
        this.fx.emit({
          cell: 'spark',
          x: root.position.x,
          y: root.position.y + 0.1,
          z: root.position.z,
          size: 0.31,
          grow: 0.11,
          color: [red * 2 + 0.15, green * 2 + 0.15, blue * 2 + 0.15],
          life: 0.33,
          add: 0.87,
        });
      }
      if (r.boostT || r.fluffy || id === 'reef' || (id === 'orbit' && r.transfer)) {
        const air = !r.boostT && id === 'reef';
        const p = vec
          .set((Math.random() - 0.5) * 0.7, 0.55, -0.42)
          .applyQuaternion(root.quaternion)
          .add(root.position);
        this.fx.emit({
          cell: air ? 'ring' : 'spark',
          x: p.x,
          y: p.y,
          z: p.z,
          vy: air ? 2.1 : 0,
          size: air ? 0.16 : 0.34,
          grow: 0.34,
          life: air ? 0.64 : 0.4,
          color: r.boostT ? [2, 1.4, 0.2] : [0.25, 1.7, 2],
          add: 0.75,
        });
      }
    }
    this.updateFans?.(dt);
    this.updateWaves(dt);
    this.fx.update(dt);
  }

  // What a move, an item or a dazzling looks like while it lasts.
  trails(b, dt) {
    const { r, root } = b,
      { x, y, z } = root.position;
    if (r.golden > 0 && Math.random() < dt * 60)
      this.fx.emit({ cell: 'star', x: x + rand(-0.7, 0.7), y: y + rand(0, 1.5), z: z + rand(-0.7, 0.7), size: rand(0.18, 0.42), life: 0.6, color: [2.6, 1.8, 0.4], add: 1, spin: 5 });
    if (b.dazzle > 0) {
      b.dazzle -= dt;
      if (Math.random() < dt * 26) {
        const a = this.t * 5 + Math.random();
        this.fx.emit({ cell: 'star', x: x + Math.cos(a) * 0.8, y: y + 1.5, z: z + Math.sin(a) * 0.8, size: rand(0.16, 0.3), life: 0.4, color: pick(DAZZLE), add: 0.5, spin: 4 });
      }
    }
    if (!(r.moveT > 0 && r.spec.id === 'scorch')) return;
    frameAt(this.id, r.z, r.d, r.y, anchor, basis);
    for (b.breath = (b.breath ?? 0) + dt * 190; b.breath > 1; b.breath--) {
      const a = r.dir + rand(-0.22, 0.22),
        v = Math.max(0, r.v) + rand(20, 28);
      const { x: vx, y: vy, z: vz } = vec.set(Math.sin(a) * v, rand(-1.6, 1.4), Math.cos(a) * v).applyQuaternion(basis);
      const from = offset(Math.sin(r.dir) * 0.9, 1.15, Math.cos(r.dir) * 0.9);
      this.fx.emit({ cell: Math.random() < 0.85 ? 'flame' : 'spark', x: from.x, y: from.y, z: from.z, vx, vy, vz, size: rand(0.4, 0.7), grow: 3.4, life: rand(0.28, 0.42), color: pick([[2.8, 0.7, 0.08], [2.6, 1.4, 0.3]]), alpha: 0.8, add: 1, drag: 0.4, rot: rand(-0.6, 0.6), spin: rand(-4, 4) });
    }
  }

  // Bumper states, the landing guide and pickups belong to the active player.
  prepare(cam, r) {
    const w = this.world;
    if (this.id !== 'fall') w.boards.forEach((panel, i) => { panel.visible = i === r.lap - 1; });
    w.depthTint?.(r.s);

    // Don't let a missed gate, pickup or balloon sweep through the chase camera.
    const rear = this.cams.find((c) => c.cam === cam)?.rear;
    const ahead = (o) => r.done || this.race.platinum.delta(o.s, r.z) * (rear ? -1 : 1) > -0.5;
    for (const { g, o } of w.frames) g.visible = ahead(o);
    for (const { g, o } of w.actors) g.visible = ahead(o);
    for (const { g, o } of w.pickups) g.visible = ahead(o) && !(o.ready[r.i] > this.race.time);
    if (w.bumpers) {
      for (const update of w.paddles) update(r, this.race.time);
      w.bumpers.forEach((bumper, i) => {
        const hit = !!(r.lit & (1 << i));
        const age = r.bounce?.index === i ? this.race.time - r.bounce.time : 1;
        bumper.scale.y = hit ? 1 - 0.93 * smooth(0, 0.049, age) : 1;
        bumper.visible = circuit.delta(BUMPERS[i][1], r.s) > -3 || rear || r.done;
      });
    }
    if (this.landing) {
      this.landing.visible = FLIGHT - r.total < 145 && !r.done && !r.recovery;
      this.landing.position.set(r.x, -r.track.len + 0.6, 0);
      this.landing.material.color.set(Math.abs(r.d - nest(this.race.time)) < 3.4 ? PALETTE.go : PALETTE.ember);
    }
  }
  lod(cam, n) {
    const active = this.cams.find((c) => c.cam === cam);
    for (const b of this.birds) {
      const dist = b.root.getWorldPosition(vec).distanceTo(cam.position);
      b.setLod(dist < (n > 1 ? 14 : 22));
      b.root.visible = dist < 195 && dist > 2.4;
      // Birds behind are hidden so they never fill the lens, except one you have just sent flying.
      const flying = active && active.aside > 0 && b.r.busy && b.booter === active.r;
      if (active && b.r !== active.r && !flying) {
        if (dist < 6.3 || (!active.r.done && this.race.platinum.delta(b.r.z, active.r.z) < -1.3 && !active.rear)) b.root.visible = false;
      }
      b.glow.visible = !!active && b.root.visible && !b.r.done && !!(b.r.golden || b.r.shell || b.r.moveT);
      b.spot.visible = !!active && b.root.visible && ((b.r.grounded && this.id === 'orbit') || this.race.platinum.pin || b.waiting);
      if (b.glow.visible) {
        // Draw it a little nearer the camera and smaller to match, so the ground never slices through it.
        const near = Math.min(1.5, dist * 0.3),
          far = b.heart.distanceTo(cam.position);
        b.glow.position.copy(cam.position).sub(b.heart).multiplyScalar(near / far).add(b.heart);
        b.glow.scale.setScalar((b.pulse * (far - near)) / far);
        b.glow.quaternion.copy(cam.quaternion);
      }
    }
  }
  intro(cam, t) {
    const r = this.humans[0] ?? this.race.racers[0];
    const u = smooth(0, 3.3, t),
      a = smooth(3.3, 6.4, t);
    frameAt(this.id, r.z, r.d, 0, anchor, basis);
    if (t < 3.3) {
      setCamera(cam, [-2.1 + 4.2 * u, 1.75, 4.15 + u], [0, 0.66, 0], 40);
      aside(cam, 1.15 * clamp(innerWidth / innerHeight - 1, 0, 1)); // the course's name is on the left
    } else if (this.id === 'fall') {
      const turn = a * 0.83 - 0.5;
      cam.position.set(PEAK - 505 * Math.cos(turn), 735 - DROP - 115 * a, 505 * Math.sin(turn));
      cam.up.set(0, 1, 0);
      cam.lookAt(PEAK - 18, 495 - DROP, 0);
      cam.fov = 66;
    } else {
      const start = { orbit: 83, reef: 406, multibawk: 250 }[this.id];
      frameAt(this.id, start + a * 46, 0, 0, anchor, basis);
      setCamera(cam, [10 - 16 * a, 7, -12], [0, 0, 11], 60);
    }
    return t > 6.4;
  }
  ghost(g, x, y, z, yaw, flags) {
    pose(g.root, this.id, z, -x, y, yaw, !!(flags & 16));
  }
  dispose() {
    this.off();
    for (const m of [this.shine, this.ripple]) {
      m?.map.dispose();
      m?.dispose();
    }
    this.birds.forEach((b) => b.dispose());
  }
}
