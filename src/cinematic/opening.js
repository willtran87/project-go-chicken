import * as THREE from 'three';
import { clamp, lerp, smooth } from '../race/path.js';
import { titlePack } from './title-race.js';
import { foxRig } from '../race/view.js';
import { makeProp, propParts } from '../render/assets.js';
import { RaceSession } from '../core/session.js';
import { reduced } from '../ui/transitions.js';
import { CAST } from '../race/racer.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a), ease = (u) => u * u * (3 - 2 * u), out = (u) => 1 - (1 - u) ** 3;
const NAMES = ['ace', 'marigold', 'scorch', 'pip', 'disco', 'bertha', 'cotton', 'squeaks'], REST = CAST.map((c) => c.id).filter((id) => !NAMES.includes(id)); // the film's own cast, and the birds who fill the back row
const BASE = { v: 0, vy: 0, grounded: true, state: 'run', stateT: 0, drift: 0, level: 0, steer: 0, slip: 0, boostT: 0, boostP: 0, flap: false, trick: 0, golden: 0, roast: 0, safe: 0, squash: 0, shell: 0, drafting: false };

/** Put a bird at a spot in the world. */
export function stand(r, x, y, z, yaw, o = {}) { Object.assign(r, BASE, { x, y, z, dir: yaw }, o); r.path = r.track.main; r.s = 0; r.g.y = o.floor ?? y; r.g.ramp = 0; r.g.zone = null; r.g.off = false; r.save(); }
/** Put a bird on the circuit, `h` above the road. */
export function run(r, s, d, o = {}) { const p = r.track.main, S = p.wrap(s), q = p.pos(S, d); Object.assign(r, BASE, { x: q.x, y: q.y + (o.h ?? 0), z: q.z, dir: q.yaw + (o.heading ?? 0), v: 30 }, o); r.path = p; r.s = S; r.d = d; r.g.y = q.y; r.g.ramp = 0; r.g.zone = null; r.g.off = false; r.save(); return q; }

/** The four behind, in the gaps between the birds in front. */
const backRow = (rest) => rest.forEach((r, k) => { run(r, -5.2 - (k % 2) * 0.5, (k - (rest.length - 1) / 2) * 1.9, { v: 0 }); r.view.pose = null; r.view.lids = 0; });

/** The opening film. Cut to the music, played by the same birds on the same track you race on, and it ends on the title. */
export class Opening {
  static async create(game) {
    const o = new Opening(game), mk = (track, ids) => RaceSession.create(game, { track, entries: ids.map((id) => ({ id, human: null })), cls: 'hen', moves: false, intro: false });
    o.yard = await mk('yard', [...NAMES, ...REST]); o.arena = await mk('stadium', [...NAMES, ...REST]); // the yard is also where you pick a bird, so everyone lives there
    for (const s of [o.yard, o.arena]) { s.stage = 'film'; s.free = new THREE.PerspectiveCamera(40, 1, 0.08, 1500); s.view.cams = [{ r: { x: 0, y: 0, z: 0, dir: 0 } }]; s.birds = Object.fromEntries(s.race.racers.map((r) => [r.spec.id, r])); }
    o.setup(); return o;
  }

  constructor(game) { this.game = game; this.t = 0; this.shot = -1; this.done = false; this.shake = 0; this.cues = []; this.white = 0; }

  setup() {
    const A = this.arena, S = A.world.scene;
    this.fox = foxRig(); this.fox.visible = false; S.add(this.fox);
    this.egg = makeProp('golden'); this.egg.scale.setScalar(1.6); this.egg.visible = false; S.add(this.egg);
    // the title, one letter at a time
    this.logo = new THREE.Group(); this.logo.visible = false; S.add(this.logo); this.letters = [];
    const enamel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }); enamel.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (0.42 + 0.5 * max(0.0, dot(normal, normalize(vec3(-0.35, 0.6, 0.72)))));'); };
    const rows = ['GO', ['C', 'H', 'I', 'C', 'K', 'E', 'N', 'bang']], box = new THREE.Box3();
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      const n = `letter_${j}_${i}_${ch}`, g = new THREE.Group(), c = V(0, 0, 0); box.makeEmpty();
      for (const p of propParts(n)) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); } box.getCenter(c);
      const m = makeProp(n, { shadow: false }); m.traverse((o) => { if (o.isMesh) o.material = enamel; }); m.position.copy(c).negate(); g.add(m); g.position.copy(c); g.userData = { c, i: this.letters.length, row: j }; this.logo.add(g); this.letters.push(g);
    }));
    box.setFromObject(this.logo); this.logoBox = box.getSize(V(0, 0, 0)); this.logoMid = box.getCenter(V(0, 0, 0)); this.logoLight = new THREE.DirectionalLight('#fff1d8', 0);
    this.hurdles = A.race.hazards.filter((h) => h.kind === 'hurdle'); this.hs = this.hurdles[0].s;
    const y = this.yard.world; this.roof = y.roof;
    // the lap behind the title has one jump: note where the ramp ends and the track carries on
    const M = A.world.track.main, ramp = A.world.track.zones.find((z) => z.t === 'ramp' && z.path === M);
    // The painted ramp ends a metre before the gap in the base road.
    // Take off at full ramp height instead of dropping back onto the road.
    const lip = ramp.s0 + ramp.len;
    let land = lip;
    while (!M.metaAt(land).gap) land += .25;
    while (M.metaAt(land).gap) land += .25;
    this.leap = { lip, land, top: M.val(M.y, lip) + ramp.h };
  }

  /** Height of the pack's path at `s`: up the ramp, then an arc down to the clay. */
  ride(s) {
    const { track } = this.arena.world, M = track.main, { lip, land, top } = this.leap, at = M.wrap(s);
    if (at < lip || at >= land) return M.val(M.y, at) + track.ground(M, at, 0, this.under ??= {}).ramp;
    const u = (at - lip) / (land - lip), end = M.val(M.y, land); return end + (top - end) * Math.cos((u * Math.PI) / 2) + 1.6 * Math.sin(u * Math.PI);
  }

  play() { this.t = 0; this.shot = -1; this.done = false; this.fired = new Set(); this.white = 0; this.logo.visible = false; this.hideHazards(false); this.tidy(); this.live = true; }
  /** Jump straight to the finished title. */
  skip() { this.white = 0; if (this.t < 34) { this.t = 38.5; this.shot = -1; this.done = true; for (let i = 0; i < 20; i++) this.fired?.add(i); } }
  /** No crates or corn in front of the lens. */
  tidy() { for (const g of [this.arena.view.boxes, this.arena.view.corn]) if (g) for (const m of g.ms) m.visible = false; }
  hideHazards(v) { for (const h of this.arena.view.hz) h.g.visible = !v; }

  cue(i, at, fn) { if (this.t >= at && !this.fired.has(i)) { this.fired.add(i); if (this.t < at + 0.5) fn(); } }
  cam(pos, look, fov = 40, roll = 0, fx = {}) { const c = this.now.free; c.position.copy(pos); c.up.set(0, 1, 0); c.lookAt(look); c.rotateZ(roll); c.fov = fov; const f = this.now.view.cams[0].r; f.x = look.x; f.y = look.y; f.z = look.z; this.now.freeAt = look; this.fx = fx; }
  at(s, d, h) { const q = this.arena.world.track.main.pos(this.arena.world.track.main.wrap(s), d); return V(q.x, q.y + h, q.z); }

  update(dt) {
    const clock = this.live && this.t < 38 ? this.game.audio?.now?.name === 'opening' ? this.game.audio.clock : null : null;
    this.t += dt; if (clock !== null && Math.abs(clock - this.t) > 0.07) this.t = clock;
    const t = this.t, S = this.sfx ??= (n, o) => this.game.audio?.play(n, o);
    const cuts = [4.6, 6.6, 9, 10, 11, 12, 13.3, 15, 16.5, 18, 19.5, 22.5, 25.5, 28.5, 31.5, 1e9], i = cuts.findIndex((c) => t < c), first = i !== this.shot, u = clamp((t - (i ? cuts[i - 1] : 0)) / ((cuts[i] > 1e8 ? cuts[i - 1] + 6 : cuts[i]) - (i ? cuts[i - 1] : 0)), 0, 1), lt = t - (i ? cuts[i - 1] : 0);
    if (first) { this.shot = i; }
    const A = this.arena, Y = this.yard, b = i < 2 ? Y.birds : A.birds, now = i < 2 ? Y : A;
    if (this.now !== now) { this.now = now; now.applyLook(); } this.rate = 1; now.birdsHidden = false;
    const race = A.race; race.phase = 'count'; race.countT = t < 12 ? 12 - t : -1; if (t >= 12 && t < 14) { race.phase = 'race'; race.time = t - 12; } else if (t >= 14) { race.phase = 'race'; race.time = 20 + t; }
    const char = (id) => b[id].view, all = NAMES.map((n) => b[n]), rest = REST.map((n) => b[n]);
    if (i < 2) Y.race.racers.forEach((r, k) => { if (k) stand(r, -60 + (k % 8) * 3, 0, 60 + Math.floor(k / 8) * 3, 0); });
    else if (i < 15) rest.forEach((r, k) => stand(r, 0, -300, k * 3, 0)); // out of sight unless a shot asks for them

    if (i === 0) { // dawn: one rooster, one roof, the whole valley to wake up
      const [x, y, z] = this.roof, r = b.ace; stand(r, x, y - 0.12, z, 0.5); if (t < 1.1) char('ace').play('idle'); else char('ace').play('crow');
      this.cue(0, 1.35, () => { S('crow', { v: 0.95, rate: 1 }); });
      const p = V(x + lerp(7.4, 3.0, ease(u)), y + lerp(-0.2, 0.45, ease(u)), z + lerp(10.5, 4.6, ease(u))); this.cam(p, V(x - lerp(0.9, 0.15, ease(u)), y + lerp(1.7, 0.95, ease(u)), z), lerp(38, 32, u), 0, { dof: 0.9, focus: p.distanceTo(V(x, y, z)), range: 16, bars: 0.11, fade: smooth(0, 1.2, t) });
    } else if (i === 1) { // eyes open
      const [x, y, z] = this.roof, r = b.ace; stand(r, x, y - 0.12, z, -2.4); char('ace').play('idle'); const h = char('ace').bones.head.getWorldPosition(V(0, 0, 0)), k = lerp(1.45, 1.12, ease(u)), a = -2.4 + 0.42; this.cam(V(h.x + Math.sin(a) * k, h.y + 0.12, h.z + Math.cos(a) * k), V(h.x, h.y + 0.06, h.z), 26, 0.02, { dof: 1, focus: k - 0.1, range: 1.6, bars: 0.11 });
      char('ace').lids = 1 - smooth(0.25, 0.42, u) * 0.75;
    } else if (i <= 4) { // on the line
      all.forEach((r, k) => { run(r, -2.1 - (k % 2) * 0.5, -7 + k * 2, { v: 0 }); r.view.pose = null; r.view.lids = 0; }); backRow(rest);
      this.cue(1, 6.6, () => S('whoosh', { v: 0.5, rate: 0.7 }));
      if (i === 2) { const e = ease(u); this.cam(V(lerp(-15, -3.4, e), lerp(23, 1.5, e), lerp(26, 6.8, e)), V(lerp(0, 0.4, e), lerp(5, 1.3, e), -3), lerp(52, 40, e), 0, { bars: 0.11, dof: 0.5 * u, focus: 11, range: 20 }); }
      else {
        this.cue(i, [0, 0, 0, 9, 10, 11][i], () => S('count', { v: 0.5 })); const id = ['marigold', 'pip'][i - 3], r = b[id], h = char(id).bones.head.getWorldPosition(V(0, 0, 0));
        if (id === 'marigold') this.cam(V(h.x + 0.95, h.y + 0.02, h.z + lerp(1.75, 1.5, u)), V(h.x - 0.1, h.y - 0.05, h.z), 30, -0.05, { dof: 1, focus: 1.8, range: 2.4, bars: 0.11 });
        else { run(b.bertha, -2.2, r.d + 1.55, { v: 0 }); run(b.scorch, -2.2, r.d - 1.6, { v: 0 }); for (const n of ['bertha', 'scorch']) char(n).lookAt = (n === 'bertha' ? 1 : -1) * 1.0; char('pip').lookAt = Math.sin(t * 9) * 0.5; this.cam(V(r.x + 0.1, 0.62, r.z + lerp(4.1, 3.6, u)), V(r.x, 1.02, r.z), 34, 0, { dof: 0.8, focus: 3.7, range: 5, bars: 0.11 }); }
      }
    } else if (i === 5) { // claws in the clay
      for (const n of NAMES) char(n).lookAt = null; all.forEach((r, k) => run(r, -2.1 - (k % 2) * 0.5, -7 + k * 2, { v: 0 })); backRow(rest); this.cue(5, 11, () => S('count', { v: 0.5 }));
      const r = b.ace; this.cam(V(r.x + 1.5, 0.34, r.z + lerp(1.9, 1.5, u)), V(r.x + 0.5, 0.42, r.z - 0.4), 40, 0.06, { dof: 1, focus: 2.2, range: 3, bars: 0.11 }); if (Math.random() < dt * 22) A.view.puff(r.x + rand(-0.3, 0.3), 0.1, r.z - 0.3, [0.86, 0.5, 0.32], 0.4, 0.5, 1.4);
    } else if (i <= 9) { // go!
      this.cue(6, 12, () => { S('go', { v: 0.8 }); S('bawk', { v: 0.6 }); this.shake = 0.5; A.world.cheer.value = 1; });
      const T = t - 12, D = (q) => (q < 1.15 ? 13 * q * q : 17.2 + 30 * (q - 1.15)); const lead = { ace: 1, marigold: 0.6, scorch: 0.2, pip: 1.4, disco: 0, bertha: -0.8, cotton: 0.5, squeaks: -0.4 };
      all.forEach((r, k) => { const id = r.spec.id, w = Math.sin(t * 1.4 + k * 2) * 0.7, sq = smooth(0.3, 3, T); run(r, -2 + D(T) + lead[id] * clamp(T, 0, 3) * 1.15 + w * sq, lerp(-7 + k * 2, (k % 2 ? 1 : -1) * (1.2 + (k % 4) * 1.5) + w * 0.6, sq), { v: clamp(T * 26, 0, 32), boostT: T < 1.6 && k % 3 === 0 ? 0.3 : 0, steer: Math.cos(t * 1.4 + k * 2) * 0.35 }); });
      rest.forEach((r, k) => { const w = Math.sin(t * 1.3 + k * 2.3) * 0.5; run(r, -5.2 + D(T) - clamp(T, 0, 3) * (0.5 + k * 0.4), (k - (rest.length - 1) / 2) * 1.9 + w, { v: clamp(T * 26, 0, 32), steer: Math.cos(t * 1.3 + k * 2.3) * 0.3 }); });
      if (i === 6) this.cam(V(0.9, 0.42, 15.5), V(0, 1.0, 4), 46, 0, { bars: 0.11, boost: 0.25 });
      else if (i === 7) { const s = -2 + D(T); this.cam(this.at(s + lerp(5.5, 1.5, u), 7.6, 1.1), this.at(s + lerp(0, 1.5, u), 0, 1.0), 44, -0.03, { bars: 0.11, boost: 0.4, dof: 0.4, focus: 7, range: 22 }); }
      else if (i === 8) { const r = b.ace, y = r.dir, L = V(-Math.cos(y), 0, Math.sin(y)), F = V(Math.sin(y), 0, Math.cos(y)); this.cam(V(r.x, r.y + 0.42, r.z).addScaledVector(L, 1.7).addScaledVector(F, lerp(0.9, 0.1, u)), V(r.x, r.y + 0.42, r.z), 42, 0.04, { bars: 0.11, boost: 0.5, dof: 0.8, focus: 1.8, range: 4 }); }
      else { const s = -2 + D(T); this.cam(this.at(s + 11 - u * 2.5, lerp(-2.5, 2, u), 1.5), this.at(s, 0, 1.1), 40, 0.03, { bars: 0.11, boost: 0.35, dof: 0.35, focus: 9, range: 20 }); }
    } else if (i === 10) { // hurdles, in slow motion
      this.rate = 0.42; const T = lt * 0.42; this.cue(7, 18, () => S('whoosh', { v: 0.7, rate: 0.55 }));
      all.forEach((r, k) => { const id = r.spec.id, off = [0, -1.6, -3.4, 1.4, -2.4, -4.6, -0.6, -5.6][k], s = this.hs - 5.4 + 22 * T + off, x = s - this.hs, d = [-5.6, 0.6, 5, -3.2, 3.2, -1.4, 1.9, 5.2][k], h = id === 'squeaks' ? 0 : Math.max(0, 2.1 * (1 - (x / 4.6) ** 2)) * (id === 'bertha' ? 0.75 : 1); run(r, s, d, { v: 24, h, grounded: h < 0.03, vy: -x * 1.7, flap: id === 'bertha' || id === 'cotton' }); if (id === 'squeaks' && x > -1.2 && !this.fired.has('sq')) { this.fired.add('sq'); for (const q of this.hurdles) if (Math.abs(q.s - this.hs) < 1) q.down = race.time + 5; S('clack', { v: 0.8 }); A.view.plume(r, 14); } });
      this.cam(this.at(this.hs + lerp(8.5, 7, u), lerp(-6.5, -4, u), 0.7), this.at(this.hs - 0.5, 0.2, 1.7), 48, -0.03, { bars: 0.11, dof: 0.35, focus: 9, range: 18 });
    } else if (i === 11) { // Scorch has a tickle
      const s = 20 + lt * 13, big = t > 21, sc = b.scorch, be = b.bertha;
      all.forEach((r, k) => run(r, s - 9 - k * 2.2, (k % 2 ? 1 : -1) * 4, { v: 14 }));
      run(sc, s, 0.5, { v: 14 }); run(be, s + 3.6 + (big ? smooth(21, 21.4, t) * 0.8 : 0), -0.75, { v: 14, roast: big ? 1 : 0 }); run(b.disco, s - 2.4, -3.0, { v: 14 });
      const tick = smooth(19.7, 20.9, t); char('scorch').nod = big ? 0.55 * Math.exp(-(t - 21) * 3) : -0.75 * tick; char('scorch').gawp = big ? Math.exp(-(t - 21.35) * 5) : tick * (0.4 + 0.3 * Math.sin(t * 30)); char('bertha').lookAt = big ? 0 : 0.0;
      this.cue(8, 20.05, () => S('sneeze', { v: 1 })); this.cue(9, 21, () => { S('roast', { v: 0.9 }); this.shake = 0.8; char('bertha').impulse(5); A.view.ring(sc.x, sc.y + 1, sc.z, '#ff9a3a', 7, 0.4); });
      if (t > 20.98 && t < 21.45) { const h = char('scorch').bones.head.getWorldPosition(V(0, 0, 0)), y = sc.dir; A.view.fx.burst(5, () => ({ cell: 'flame', x: h.x + Math.sin(y) * 0.4, y: h.y, z: h.z + Math.cos(y) * 0.4, vx: Math.sin(y) * rand(20, 34) + rand(-3, 3), vy: rand(-3, 2.5), vz: Math.cos(y) * rand(20, 34) + rand(-3, 3), size: 0.6, grow: 4.5, life: rand(0.2, 0.42), color: [1.5, 0.42, 0.06], alpha: 0.42, add: 1, drag: 2.5 })); }
      if (big && Math.random() < dt * 26) A.view.puff(be.x, be.y + 1.3, be.z, [0.1, 0.09, 0.1], 0.5, 0.9, 1.4, 0.7); if (t > 22 && !this.fired.has('co')) { this.fired.add('co'); S('cluck', { v: 0.8, rate: 0.6 }); char('bertha').gawp = 1; }
      this.cam(this.at(s + lerp(10.6, 9.4, ease(u)), 1.1, 1.35), this.at(s + 2.6, -0.1, 1.05), 27, 0, { bars: 0.11, dof: 0.5, focus: 7, range: 14 });
    } else if (i === 12) { // something with teeth
      char('scorch').nod = 0; const s = 92 + lt * 27, c = b.cotton, q = this.arena.world.track.main;
      all.forEach((r, k) => run(r, s + 16 + k * 2.6, (k % 2 ? 1 : -1) * 2.4)); const near = lerp(9.5, 2.5, ease(smooth(0, 0.86, u))), hop = Math.max(0, Math.sin(clamp((t - 24.95) / 0.5, 0, 1) * Math.PI)) * 1.5; run(c, s, Math.sin(t * 3) * 0.8, { v: 31, h: hop, grounded: hop < 0.02, flap: hop > 0.02, boostT: t > 25 ? 0.3 : 0 }); char('cotton').lookAt = Math.sin(t * 5) * 0.9;
      const p = q.pos(q.wrap(s - near), Math.sin(t * 3 - 0.4) * 0.6); this.fox.visible = true; this.fox.position.set(p.x, p.y, p.z); this.fox.rotation.y = p.yaw; this.fox.pose(t, 1); this.cue(10, 22.55, () => S('howl', { v: 0.8 })); this.cue(11, 25.0, () => { S('clack', { v: 1 }); S('bawk', { v: 0.8, rate: 1.3 }); A.view.plume(c, 26, 1.1); this.shake = 0.4; });
      if (Math.random() < dt * 40) A.view.puff(p.x, p.y + 0.2, p.z, [0.86, 0.5, 0.32], 0.7, 0.5, 2);
      this.cam(this.at(s + lerp(8.4, 6.6, u), lerp(2.6, 1.3, u), 1.15), this.at(s - 1.6, -0.1, 1.75), 42, 0.04, { bars: 0.11, boost: 0.4, dof: 0.3, focus: 6, range: 16 });
    } else if (i === 13) { // the Golden Egg
      this.fox.visible = false; char('cotton').lookAt = null; this.rate = 0.5; const M = this.arena.world.track.main, s0 = M.sAt(13), T = lt * 0.62, s = s0 - 12 + T * 12.4, x = s - s0, h = Math.max(0, 3.3 * (1 - (x / 7.5) ** 2)), r = b.ace, got = t > 27.45;
      all.forEach((q, k) => run(q, s0 - 26 - k * 3 + T * 16, (k % 2 ? 1 : -1) * 3)); run(r, s, 0, { v: 20, h, grounded: h < 0.03, vy: -x * 0.9, golden: got ? 6 : 0, trick: got && t < 28.2 ? 2 : 0, trickT: (t - 27.45) * 0.75 }); const e = this.at(s0 + 0.9, 0, 4.3 + Math.sin(t * 3) * 0.1);
      this.egg.visible = !got; this.egg.position.copy(e); this.egg.rotation.y = t * 1.5; if (!got && Math.random() < dt * 40) A.view.fx.emit({ cell: 'star', x: e.x + rand(-1.4, 1.4), y: e.y + rand(-1, 1.6), z: e.z + rand(-1.4, 1.4), vy: 0.5, size: 0.35, life: 0.8, color: [2.6, 1.8, 0.4], add: 1, spin: 4 });
      this.cue(12, 27.45, () => { S('golden', { v: 1 }); A.view.ring(e.x, e.y, e.z, '#ffd23a', 9, 0.6); A.view.fx.burst(60, () => { const d = V(0, 0, 0).randomDirection().multiplyScalar(rand(4, 12)); return { cell: 'spark', x: e.x, y: e.y, z: e.z, vx: d.x, vy: d.y, vz: d.z, size: rand(0.4, 1), life: rand(0.5, 1.1), color: [3, 2, 0.5], add: 1, drag: 2 }; }); this.white = 0.45; });
      const a = lerp(-0.5, 0.75, ease(u)), go = Math.max(0, x - 0.5), k = smooth(0, 3, go); this.cam(this.at(s0 + 1 + go * 0.92 + Math.cos(a) * lerp(9.2, 6.6, k), Math.sin(a) * lerp(9.2, 6, k), 2.0 + u * 1.2), this.at(s0 - 0.4 + u * 1.2 + go, 0, lerp(3.75, h + 1.2, k)), 46, -0.02, { bars: 0.11, dof: 0.3, focus: 7, range: 22 });
    } else if (i === 14) { // photo finish
      this.egg.visible = false; const M = this.arena.world.track.main, s = -44 + lt * 15.4, g = lerp(-9, 2.2, ease(u));
      all.forEach((r, k) => { const id = r.spec.id, d = [0, -3.6, 3.4, -1.8, 1.9, 5.4, -5.4, 4.2][k], o = [0, 0.6, 0.2, 1.6, -0.6, -1.4, 1.0, -2][k]; const ko = id === 'marigold' || id === 'disco' ? smooth(0.42, 0.5, u) : 0; if (ko && !this.fired.has(id)) { this.fired.add(id); S('hit', { v: 0.7 }); r.hitSpin = 3; A.view.plume(r, 24, 1.3); this.shake = 0.5; this.hitT = t; } if (ko) { const q = t - this.hitT; run(r, s + o - q * 9, d * (1 + q * 0.5), { state: 'tumble', stateT: q, stateLen: 1.6, h: Math.max(0, 7 * q - 8 * q * q), grounded: false, v: 14 }); } else run(r, s + o, d, { v: 32 }); });
      rest.forEach((r, k) => run(r, s - 4.4 - (k % 2) * 1.5, (k - (rest.length - 1) / 2) * 1.75, { v: 32 }));
      run(b.ace, s + g, 0.1, { v: 40, golden: 5, boostT: 0.4, boostP: 0.5 });
      this.cam(V(lerp(3.4, 1.8, u), lerp(1.3, 0.8, u), 7.5), V(0, 1.4, lerp(-16, -6, ease(u))), lerp(30, 40, u), 0.03, { bars: 0.11, boost: 0.2 + u * 0.3 }); this.cue(13, 31.42, () => { S('finish', { v: 0.7 }); this.white = 1.25; });
      void M;
    } else this.title(t, dt, b, [...all, ...rest], first);

    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.6); const k = this.shake ** 2 * 0.16, c = now.free; c.position.x += rand(-k, k); c.position.y += rand(-k, k); c.rotateZ(rand(-k, k) * 0.15); }
    this.white = Math.max(0, this.white - dt * 1.5);
    now.freeFx = { ...this.fx, flash: Math.min(1, this.white) * 0.95, flashCol: [1, 0.97, 0.9] };
    now.t += dt; now.view.update(dt * this.rate, 1); now.world.update(dt * this.rate);
  }

  title(t, dt, b, all, first) {
    const M = this.arena.world.track.main, q = t - 31.5, S = this.sfx;
    if (first) {
      this.hideHazards(true); this.egg.visible = this.fox.visible = false;
      for (const r of all) r.view.lookAt = null;
      this.logo.visible = true;
      this.titleTime = 0;
    }
    this.titleTime += dt;
    const { s, runners } = titlePack(M, this.titleTime);
    this.s = s;
    all.forEach((r, k) => {
      const a = runners[k], air = a.s >= this.leap.lip && a.s < this.leap.land, h = this.ride(a.s) - M.val(M.y, a.s);
      const slide = air || a.sprint ? 0 : smooth(.012, .033, Math.abs(a.bend)) * Math.sign(a.bend);
      run(r, a.s, a.d, {
        v: a.v, h, steer: a.steer, heading: a.heading, grounded: !air, flap: air,
        drift: Math.abs(slide) > .4 ? Math.sign(slide) : 0, slip: slide * .32, level: Math.abs(slide) > .7 ? 1 : 0,
        boostT: a.sprint ? .3 : 0, boostP: a.sprint ? .55 : 0,
      });
      r.g.y = air ? M.metaAt(a.s).floor ?? 0 : r.y; r.g.ramp = air ? 0 : h;
      if (!first && r.air !== air) {
        r.view.impulse(air ? 3 : -6);
        if (!air) for (let j = 0; j < 7; j++) this.arena.view.puff(r.x + rand(-.6, .6), r.y + .15, r.z + rand(-.6, .6), [.86, .5, .32], .6, .5, 2);
      }
      r.air = air;
    });
    const asp = innerWidth / innerHeight, portrait = asp < 1;
    this.titleCamera(s, all, dt, first, portrait ? 62 : 42, asp);
    // Leave a clear band for the race between the logo and the menu.
    const c = this.now.free; c.aspect = asp; c.updateMatrixWorld();
    const D = 9, H = 2 * D * Math.tan((c.fov * Math.PI) / 360), W = H * asp;
    // The menu and logo share the stadium camera. Let the sign clear the player cards.
    const hide = this.game.state === 'players' || this.game.state === 'tracks';
    const step = reduced.matches || this.game.settings.camera === 'calm' ? 1 : dt / .23;
    this.logoLift = clamp((first ? 0 : this.logoLift) + (hide ? step : -step), 0, 1);
    const lift = ease(this.logoLift);
    this.logo.visible = lift < 1;
    this.logo.scale.setScalar(Math.min(W * .82 / this.logoBox.x, H * .4 / this.logoBox.y) * (1 - .16 * lift));
    this.logo.quaternion.copy(c.quaternion);
    this.logo.position.copy(c.position).addScaledVector(V(0, 0, -1).applyQuaternion(c.quaternion), D).addScaledVector(V(0, 1, 0).applyQuaternion(c.quaternion), H * ((portrait ? .34 : .282) + lift * .51));
    for (const g of this.letters) { const { c: o, i } = g.userData, a = q - 0.75 - i * 0.12, d = clamp(a / 0.34, 0, 1), y = a < 0 ? 40 : (1 - out(d)) * 26, sq = a > 0.2 ? Math.exp(-(a - 0.2) * 6.5) * Math.cos((a - 0.2) * 24) * 0.3 : 0, idle = smooth(3, 5, q); g.visible = a > 0; g.position.set(o.x - this.logoMid.x, o.y - this.logoMid.y + (g.userData.row ? .055 : -.055) * this.logoBox.y + y / 6 * this.logoBox.y * 0.3 + Math.sin(t * 1.7 + i * 0.8) * 0.02 * this.logoBox.y * idle, o.z - this.logoMid.z); g.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6); g.rotation.z = (1 - d) * (i % 2 ? 0.7 : -0.7) + Math.sin(t * 1.3 + i) * 0.018 * idle; g.rotation.y = Math.sin(t * 0.8 + i * 0.5) * 0.07 * idle; if (a > 0.24 && a < 0.6 && !this.fired?.has('l' + i)) { this.fired?.add('l' + i); this.shake = Math.max(this.shake, 0.3); S?.('slam', { v: 0.4, rate: 0.9 + i * 0.06 }); } }
    this.cue(14, 33.75, () => { this.shake = 0.9; this.white = 0.35; }); if (t > 38) this.done = true;
  }

  titleCamera(s, birds, dt, first, fov, aspect) {
    // Swing wide on the straights and lift the camera over the ramp lip.
    const { lip, land, top } = this.leap;
    const jump = smooth(lip - 48, lip - 25, s) * (1 - smooth(land + 4, land + 28, s));
    const M = this.arena.world.track.main;
    const tight = smooth(.008, .036, (Math.abs(M.val(M.k, s)) + Math.abs(M.val(M.k, s + 9)) + Math.abs(M.val(M.k, s + 18))) / 3);
    const side = 5.6 * Math.cos(this.titleTime * .37) * (1 - .65 * jump) * (1 - tight);
    const descent = smooth(lip - 8, lip + 22, s) * (1 - smooth(land, land + 36, s));
    const ahead = Math.max(17, 12 / aspect + 4) + 5 * jump + 10 * descent + 2 * tight;
    const want = this.at(s + ahead, side, 3.05);
    const height = top * (1 - smooth(lip - 5, land - 9, s));
    want.y = lerp(want.y, Math.max(this.ride(s + ahead), height) + 4.4, jump);
    const k = 1 - Math.exp(-dt * 8);
    if (first) this.cp = want.clone();
    this.cp.lerp(want, k);

    // Aim between the outermost heads, accounting for the leader being much
    // nearer to the camera than a trailing bird on the other side of a bend.
    const look = this.at(s + 3, 0, 1.6), front = look.clone().sub(this.cp).setY(0).normalize();
    const across = V(front.z, 0, -front.x);
    let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
    for (const r of birds) {
      const p = V(r.x, r.y + 1.1 * r.spec.scale, r.z).sub(this.cp);
      const depth = p.dot(front), x = Math.atan2(p.dot(across), depth), y = Math.atan2(p.y, depth);
      left = Math.min(left, x); right = Math.max(right, x);
      low = Math.min(low, y); high = Math.max(high, y);
    }
    const pitch = low + Math.min(.068 + descent * .044, (high - low) * .36) + (aspect < 1 ? -.134 : .032);
    // On narrow displays open the lens as the runners fan out around a bend.
    const fit = 2 * Math.atan(Math.tan((right - left) / 2) / (.84 * aspect)) * 180 / Math.PI;
    const lens = Math.max(fov + 6 * descent, fit);
    this.lens = first ? lens : lerp(this.lens, lens, 1 - Math.exp(-dt * (lens > this.lens ? 14 : 3)));
    front.addScaledVector(across, Math.tan((left + right) * .48)).normalize();
    front.y = Math.tan(pitch);
    look.copy(this.cp).addScaledVector(front, ahead - 5);
    if (first) this.cl = look.clone();
    this.cl.lerp(look, 1 - Math.exp(-dt * 26));
    this.cam(this.cp, this.cl, this.lens, 0, { bars: .11 * (1 - smooth(33.4, 34.4, this.t)), dof: .45, focus: 12, range: 32 });
  }

  views() { const n = this.now; return n.views(0); }
}
