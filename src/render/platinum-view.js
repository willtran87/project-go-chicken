import * as T from 'three';
import { PALETTE } from '../ui/palette.js';
import { loadTexture } from './assets.js';
import { spectators } from './crowd.js';
import { Character } from './character.js';
import { Particles } from './particles.js';
export { PlatinumWorld } from './platinum-world.js';
import { frameAt, orbitEye } from './platinum-world.js';
import { outfit } from './platinum-suits.js';
import { smooth } from '../race/path.js';
import { BUMPERS, CHUTE, FLIGHT, PEAK, DROP, diveStart, KICKERS, paddleLine, circuit, nest } from '../tracks/platinum.js';

const PI = Math.PI,
  vec = new T.Vector3(),
  anchor = new T.Vector3(),
  basis = new T.Quaternion();
const offset = (x, y, z) => vec.set(x, y, z).applyQuaternion(basis).add(anchor);

function setCamera(cam, eye, target, fov) {
  cam.position.copy(offset(...eye));
  cam.up.set(0, 1, 0).applyQuaternion(basis);
  cam.lookAt(offset(...target));
  cam.fov = fov;
}

function pose(root, id, s, d, h, heading, chute = false) {
  frameAt(id, s, d, h, root.position, root.quaternion);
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
    if (id === 'fall' && !chute) root.rotateX(1.18 - 0.39 * smooth(diveStart, FLIGHT - CHUTE, s));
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

class Camera {
  constructor(r, view) {
    // The lower loop of the reef is fully hidden by water fog.
    const far = view.id === 'reef' ? view.scene.fog.far + 1 : 2800;
    this.cam = new T.PerspectiveCamera(65, 1, 0.12, far);
    this.r = r;
    this.view = view;
    this.boost = this.shake = 0;
  }
  snap() {
    this.update(0);
  }
  update(dt, p, { back } = {}) {
    const { cam, r, view } = this,
      id = view.id;
    this.rear = back;
    const rear = back ? -1 : 1;
    const target = r.boostT > 0 ? 0.85 : 0;
    this.boost += (target - this.boost) * Math.min(1, dt * 8);
    this.shake *= Math.exp(-dt * 9);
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
        [shake - r.x * 0.17, 2.25 - 5.85 * dive - lift, -rear * (8 + lift)],
        [(1.65 - r.dx * 0.13) * (1 - dive), 1.2 * (1 - dive), (12 - 11 * dive) * rear],
        68 + this.boost * 6 + final * 3,
      );
      cam.rotateZ(-r.dx * 0.006 * (1 - dive));
    } else if (id === 'multibawk' && !r.done) {
      setCamera(cam, [r.d * 0.22 + shake, 3.65 - r.y * 0.28, -rear * 7], [r.d * 0.12, 1.75 - r.y * 0.6, 10 * rear], 64 + this.boost * 9);
    } else if (r.done) {
      frameAt(id, r.track.len, r.d * (1 - settle), r.y * (1 - settle), anchor, basis);
      setCamera(cam, [0, 2 + settle, -8 - 6 * settle], [0, 1, 3], 68);
    } else if (id === 'reef') {
      // Look slightly back toward midwater so the next current stays in view.
      setCamera(cam, [r.d * 0.27 + shake, 2 + r.y * 0.11, -8 * rear], [0, 1.8 - r.y * 0.25, 9 * rear], 68 + this.boost * 7);
    } else {
      setCamera(cam, [r.d * 0.14 + shake, orbitEye.height, -orbitEye.back * rear], [0, -0.5, 10.5 * rear], 62 + this.boost * 8);
    }
  }
}

export class PlatinumView {
  constructor(race, world, audio) {
    this.race = race;
    this.world = world;
    this.scene = world.scene;
    this.audio = audio;
    this.id = world.id;
    this.t = 0;
    this.fx = new Particles(this.scene, 1200);
    this.hoops = [];
    this.hz = [];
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
        b.glow = halo(scene, '#ffe457', 1.17);
        scene.add(b.root);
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

  event(type, e) {
    this.hud?.event(type, e);
    const r = e.r;
    if (this.updateFans && (type === 'go' || type === 'finish' ||
        (r?.human != null && (type === 'lamp' || type === 'lap' || type === 'launch')))) {
      this.world.cheer.value = 1;
    }
    if (!r) return;
    const b = r.view;
    const sounds = {
      launch: 'whoosh',
      boost: 'boost',
      hop: 'hop',
      land: 'land',
      lamp: 'boing',
      hit: 'hit',
      wall: 'clack',
      corn: 'corn',
      box: 'box',
      move: 'trick',
      use: 'throw',
      bump: 'bump',
      spring: 'boing',
    };
    if (sounds[type])
      this.audio.at(sounds[type], r, this.cams, { v: r.human !== null ? 0.78 : 0.19, rate: type === 'lamp' ? 0.92 + Math.min(5, r.lamps) * 0.1 : 1 });
    if (this.race.platinum.pin && type === 'boost' && e.kind === 'pad') return;
    const flip = this.race.platinum.pin && type === 'launch';
    if (flip || type === 'move' || type === 'boost' || type === 'lamp' || type === 'hit' || type === 'finish') {
      b.impulse(type === 'hit' ? -4 : this.race.platinum.pin ? 1.65 : 3.5);
      const cam = this.cams.find((c) => c.r === r);
      if (cam) cam.shake = type === 'hit' ? 0.52 : flip || type === 'lamp' ? 0.27 : 0.16;
      const { x, y, z } = b.root.position;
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
    const { id, race } = this;
    if (this.updateFans) {
      const { cheer } = this.world;
      const landing = id === 'fall' && this.humans.some((r) => r.total > FLIGHT - 55);
      cheer.value += ((landing || race.order.length ? 0.87 : 0.45) - cheer.value) * dt;
    }
    for (const b of this.birds) {
      const { r, gear, root } = b,
        landed = (r.done || r.recovery > 0) && id === 'fall';
      // Park each finisher in a separate spot without moving the recorded finish.
      const t = r.done ? smooth(0, 0.94, race.time - r.time) : 0;
      const slot = (r.place_ ?? 1) - 1;
      let d = r.d,
        z = r.z,
        y = r.y,
        heading = r.dir;
      if (r.done) {
        if (landed) {
          d = nest(race.time) + (r.d - nest(r.time)) * (1 - t);
        } else {
          d += ((slot - (race.racers.length - 1) / 2) * 2.68 - d) * t;
          z += 2.8 * t;
          y += ((id === 'reef' ? 0.35 * Math.sin(this.t * 2 + slot) : 0) - y) * t;
          if (id === 'orbit') heading += (PI - heading) * t;
        }
      }
      pose(root, id, z, d, y, heading, r.chute || landed);
      if (landed) {
        root.position.y = -r.track.len + 0.18;
        if (r.recovery > 0 && r.rescue) {
          const u = 1 - r.recovery / r.landingTime;
          root.position.y += -2.05 * (1 - smooth(0.12, 0.36, u)) + 3.95 * Math.sin(PI * smooth(0.15, 0.94, u));
        } else if (r.done) {
          const a = (slot * PI) / 4;
          root.position.x += 2.38 * Math.sin(a) * t;
          root.position.z += 2.38 * Math.cos(a) * t;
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
          const spread = r.flap ? 1 : 0.74;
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
        ready: race.phase === 'count',
        // Keep the runner's strides distinct even at launch speed.
        speed: (race.platinum.pin ? Math.min(25, Math.hypot(r.v, r.dx) * 0.52) : r.v) * (1 - t),
        boost: !race.platinum.pin && !r.done && r.boostT > 0,
        spin: r.hitSpin,
        grounded: race.platinum.pin || r.grounded || landed || (id === 'orbit' && t > 0.5),
        vy: id === 'orbit' ? r.vy : 0,
      });
      if (race.platinum.pin && r.state === 'run') {
        // Keep the crown above the tail in the chase view, even during a boost.
        b.add('neck', -0.19);
        b.add('head', -0.09);
      }
      if (id === 'reef' || (id === 'fall' && !r.chute && !landed)) {
        b.add('neck', -0.43);
        b.add('head', -0.38);
        for (const k of ['L', 'R']) {
          const wave = Math.sin(this.t * 9 + r.i) * (k === 'L' ? 1 : -1);
          b.add('foot' + k, 1.06 + wave * 0.32);
          b.add('thigh' + k, wave * 0.25);
        }
      }
      b.spot.visible = (r.grounded && id === 'orbit') || race.platinum.pin;
      if (b.spot.visible) {
        frameAt(id, r.z, r.d, 0.07, b.spot.position, b.spot.quaternion);
        b.spot.rotateX(PI / 2);
        b.spot.scale.setScalar(race.platinum.pin ? 1.63 : 1);
      }
      b.glow.visible = !!(r.golden || r.shell || r.moveT);
      if (b.glow.visible) {
        b.glow.position.copy(root.position).add(vec.set(0, 0.84, 0).applyQuaternion(root.quaternion));
        b.glow.material.color.set(r.golden ? '#ffcf16' : r.moveT ? r.spec.color : '#9ae7ff');
        b.glow.scale.setScalar(1.08 + 0.12 * Math.sin(this.t * 13));
      }
      if (r.done || race.phase !== 'race') continue;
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
    this.fx.update(dt);
  }

  // Bumper states, the landing guide and pickups belong to the active player.
  prepare(cam, r) {
    const w = this.world;
    if (this.id !== 'fall') w.boards.forEach((panel, i) => { panel.visible = i === r.lap - 1; });
    w.depthTint?.(r.s);

    // Don't let a missed gate, pickup or balloon sweep through the chase camera.
    const rear = this.cams.find((c) => c.cam === cam)?.rear;
    const ahead = (o) => this.race.platinum.delta(o.s, r.z) * (rear ? -1 : 1) > -0.5;
    for (const { g, o } of w.frames) g.visible = ahead(o);
    for (const { g, o } of w.actors) g.visible = ahead(o);
    for (const { g, o } of w.pickups) g.visible = ahead(o) && !(o.ready[r.i] > this.race.time);
    if (w.bumpers) {
      for (const update of w.paddles) update(r, this.race.time);
      w.bumpers.forEach((bumper, i) => {
        const hit = !!(r.lit & (1 << i));
        const age = r.bounce?.index === i ? this.race.time - r.bounce.time : 1;
        bumper.scale.y = hit ? 1 - 0.93 * smooth(0, 0.049, age) : 1;
        bumper.visible = circuit.delta(BUMPERS[i][1], r.s) > -3 || rear;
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
      if (active && b.r !== active.r) {
        if (dist < 6.3 || (!b.r.done && this.race.platinum.delta(b.r.z, active.r.z) < -1.3 && !active.rear)) b.root.visible = false;
      }
      b.glow.visible = !!active && b.root.visible && !b.r.done && !!(b.r.golden || b.r.shell || b.r.moveT);
      b.spot.visible = !!active && b.root.visible && !b.r.done && ((b.r.grounded && this.id === 'orbit') || this.race.platinum.pin);
      b.glow.quaternion.copy(cam.quaternion);
    }
  }
  intro(cam, t) {
    const r = this.humans[0] ?? this.race.racers[0];
    const u = smooth(0, 3.3, t),
      a = smooth(3.3, 6.4, t);
    frameAt(this.id, r.z, r.d, 0, anchor, basis);
    if (t < 3.3) setCamera(cam, [-2.1 + 4.2 * u, 1.75, 4.15 + u], [0, 0.66, 0], 40);
    else if (this.id === 'fall') {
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
    this.birds.forEach((b) => b.dispose());
  }
}
