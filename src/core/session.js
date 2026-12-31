import * as THREE from 'three';
import { clamp, lerp, smooth, Track, wrapPi } from '../race/path.js';
import { Race } from '../race/race.js';
import { RaceView } from '../race/view.js';
import { shared } from '../render/assets.js';
import { World } from '../render/world.js';
import { ALL } from '../tracks/index.js';

const TICK = 1 / 120;
export const GHOST_HZ = 15;
const tracks = {};
export const getTrack = (id) => (tracks[id] ??= new Track(ALL.find((t) => t.id === id)));

/** Where each player's window goes. */
export function layout(n, wide) {
  if (n <= 1) return [[0, 0, 1, 1]];
  if (n === 2) return wide ? [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] : [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]];
  return [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]].slice(0, n);
}

/** Slide the picture right and up by a share of the screen. The camera stays where it is, so it can't end up inside anything. */
const slide = (cam, right, up = 0) => { if (Math.abs(right) + Math.abs(up) > 0.001 || cam.view) cam.setViewOffset(1, 1, -right, up, 1, 1); };

/** One race on one track: rules, pictures and cameras together. */
export class RaceSession {
  static async create(game, cfg) {
    const s = new RaceSession(game, cfg);
    const track = getTrack(cfg.track);
    const special = track.def.platinum ? await import('../render/platinum-view.js') : null;
    s.world = special ? new special.PlatinumWorld(track) : await World.create(track, game.pipe.renderer, game.pipe.quality);
    s.race = new Race(track, { ...cfg, laps: cfg.laps ?? track.def.laps, below: (...a) => s.world.below(...a) });
    s.world.race = s.race;
    s.world.bumps?.(s.race.crests);
    if (cfg.mode === 'trial') s.recording = [];
    const View = special?.PlatinumView ?? RaceView;
    s.view = new View(s.race, s.world, game.audio, { quality: game.pipe.quality });
    await s.view.init();
    s.applyLook();
    return s;
  }

  constructor(game, cfg) { this.game = game; this.cfg = cfg; this.acc = 0; this.inputs = []; this.edges = []; this.stage = cfg.intro === false ? 'race' : 'intro'; this.t = 0; this.rate = 1; this.free = null; this.flash = []; this.after = 0; }

  applyLook() {
    const L = this.game.pipe.look, l = this.world.theme.look;
    Object.assign(L, { bloom: l.bloom, rays: l.rays, exposure: l.exposure, vig: l.vig, sat: l.sat, tilt: l.tilt ?? 0 }); L.lift.set(...l.lift); L.gain.set(...l.gain); L.tint.set(1, 1, 1);
  }

  /** controls: array of { steer, go, push, goP, brake, hop, hopP, itemP, itemHold, moveP, back, flip } per human slot, or undefined for autopilot. */
  update(dt, controls) {
    this.t += dt;
    const { race, view } = this;
    this.inputs.length = controls.length;
    controls.forEach((c, i) => { // a press must never be lost between ticks
      if (!c) { this.inputs[i] = undefined; return; }
      const e = (this.edges[i] ??= { goP: false, hopP: false, item: false, move: false });
      e.goP ||= c.goP; e.hopP ||= c.hopP; e.item ||= c.itemP; e.move ||= c.moveP;
      this.inputs[i] = { steer: c.steer, go: c.go, push: c.push, brake: c.brake, hop: c.hop, hold: c.itemHold, back: c.back || c.flip, ...e };
    });
    if (this.stage === 'intro' || this.stage === 'film') { view.update(dt, 1); this.world.update(dt); return; }
    this.acc += Math.min(dt, 0.1) * this.rate;
    let n = 0;
    while (this.acc >= TICK && n++ < 14) {
      this.acc -= TICK;
      this.tick(this.inputs);
      this.inputs.forEach((x, i) => { if (x) { x.goP = x.hopP = x.item = x.move = false; Object.assign(this.edges[i], { goP: false, hopP: false, item: false, move: false }); } });
    }
    if (n >= 14) this.acc = 0;
    view.update(dt * this.rate, this.acc / TICK);
    this.world.update(dt * this.rate);
    this.controls = controls;
    view.cams.forEach((c, i) => {
      const r = c.r, k = controls[r.human ?? 0];
      if (r.done) { c.doneT = (c.doneT ?? 0) + dt; c.orbit = smooth(0.2, 2.6, c.doneT) * 2.75 + Math.max(0, c.doneT - 2.6) * 0.12; }
      c.feel = this.game.settings?.camera ?? 'calm';
      c.update(dt * this.rate, r.view.p, { back: k?.back && !r.done && !r.trail, ground: (x, z) => this.groundAt(x, z) });
      const to = this.game.beside?.() ?? [0, 0]; c.room = (c.room ?? [0, 0]).map((v, j) => v + (to[j] - v) * (1 - Math.exp(-dt * 3.5))); slide(c.cam, ...c.room);
      void i;
    });
  }

  groundAt(x, z) { return this.world.theme.terrain ? this.world.height(x, z) : -1e9; }

  // Sample the simulation clock, including GO. One replay sample every
  // eight ticks keeps ghost playback independent of rendering speed.
  tick(inputs) {
    const R = this.race;
    R.step(TICK, inputs);
    if (!this.recording || R.phase !== 'race' || this.recordedFinish) return;
    const r = R.racers[0];
    if (!r.done && R.time * GHOST_HZ + 1e-6 < this.recording.length / 5) return;
    this.recording.push(+r.x.toFixed(2), +r.y.toFixed(2), +r.z.toFixed(2), +r.yaw.toFixed(2),
      (r.grounded ? 0 : 1) + (r.drift > 0 ? 2 : r.drift < 0 ? 4 : 0) + (r.boostT > 0 ? 8 : 0) + (r.chute ? 16 : 0));
    this.recordedFinish = r.done;
  }

  /** Jump ahead without drawing, for tests. */
  skip(sec) { const n = Math.round(sec / TICK); for (let i = 0; i < n; i++) this.tick([]); this.view.cams.forEach((c) => { const p = c.r.view.p; p.x = c.r.x; p.y = c.r.y; p.z = c.r.z; p.dir = c.r.dir; p.yaw = c.r.yaw; c.snap(p); }); for (const b of this.view.birds) { const r = b.r; Object.assign(b.p, { x: r.x, y: r.y, z: r.z }); } }

  /** Swoops round the circuit before the start. */
  introCam(cam) {
    if (this.race.platinum) return this.view.intro(cam, this.t);
    const T = this.world.track.main, shots = this.shots ??= this.pickShots(), D = 2.7, k = Math.min(shots.length - 1, Math.floor(this.t / D)), u = clamp((this.t - k * D) / D, 0, 1), s = shots[k];
    const e = u * u * (3 - 2 * u) * 0.5 + u * 0.5, q = T.pos(T.wrap(s.s + lerp(...s.ds, e)), s.d), a = T.pos(T.wrap(s.s + lerp(...s.ds, e) + s.ahead), 0);
    let y = q.y + lerp(...s.h, e); if (this.world.theme.terrain) y = Math.max(y, this.world.height(q.x, q.z) + 1.5);
    cam.position.set(q.x, y, q.z); cam.up.set(0, 1, 0); cam.lookAt(a.x, a.y + (s.ly ?? 2), a.z); cam.fov = 52;
    return this.t >= D * shots.length;
  }

  /** The last shot is of the grid. Lift it above the course's name. */
  clearName(cam) { const on = !this.race.platinum && this.shots && this.t >= 2.7 * (this.shots.length - 1); slide(cam, on ? 0.1 * clamp(innerWidth / innerHeight - 1, 0, 1) : 0, on ? 0.13 : 0); }

  pickShots() {
    const T = this.world.track.main, L = this.race.sectors?.at(-1) ?? T.len;
    return [{ s: L * 0.3, ds: [-16, 22], d: 0, h: [11, 7], ahead: 34 }, { s: L * 0.62, ds: [-20, 26], d: 3, h: [5, 13], ahead: 34 }, { s: T.len - 46, ds: [70, 26], d: 5, h: [3.2, 3.6], ahead: -26, ly: 1.2 }];
  }

  startRace() { this.stage = 'race'; this.view.cams.forEach((c) => c.snap(c.r.view.p)); }

  views(dt) {
    const { world, view } = this, sun = world.sunDir;
    if (this.free) return [{ scene: world.scene, camera: this.free, sun, fx: this.freeFx ?? {}, before: (v) => { world.focus(v.camera, this.freeAt ?? v.camera.position); view.lod(v.camera, 1); } }];
    if (this.stage === 'intro') { const c = (this.icam ??= new THREE.PerspectiveCamera(52, 1, 0.2, 1500)); this.introDone = this.introCam(c); this.clearName(c); return [{ scene: world.scene, camera: c, sun, fx: { bars: 0.085 }, before: (v) => { world.focus(c, c.position); view.lod(c, 1); void v; } }]; }
    const n = view.cams.length, rects = layout(n, this.game.settings?.split === 'side');
    return view.cams.map((c, i) => {
      const r = c.r;
      return {
        scene: world.scene, camera: c.cam, rect: rects[i], sun,
        fx: { boost: clamp((c.boost ?? 0) + (r.golden > 0 ? 0.2 : 0), 0, 1.2) * (this.game.settings?.blur ?? 1), flash: r.golden > 0 ? 0.03 : 0, flashCol: [1, 0.7, 0.1], tilt: n > 1 ? 0.4 : 1 },
        before: () => {
          for (const h of view.hoops) h.mesh.visible = !(r.hoops & h.bit);
          for (const { h, g } of view.hz) if (h.prize) g.visible = h.taken?.[r.i] !== r.lap;
          view.prepare?.(c.cam, r);
          world.focus(c.cam, r.view.root.position); view.lod(c.cam, n, i);
        },
      };
    });
  }

  dispose() { this.view.dispose(); this.world.dispose(); }
}
export { shared, wrapPi };
