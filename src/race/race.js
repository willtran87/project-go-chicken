import { Platinum } from './platinum.js';
import { AI } from './ai.js';
import { bumpAt, DRAFT, layBumps, pickRivals, rivalPace } from './feel.js';
import { breathe, useMove } from './moves.js';
import { clamp, lerp, rng, wrapPi } from './path.js';
import { CAST, Racer } from './racer.js';

export const CLASSES = {
  chick: { name: 'Chick', pace: 0.86, skill: 0.25, note: 'A gentle trot' },
  hen: { name: 'Hen', pace: 1, skill: 0.62, note: 'Proper racing' },
  rooster: { name: 'Rooster', pace: 1.14, skill: 1, note: 'Fast and unforgiving' },
};
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const ITEMS = {
  pepper: { name: 'Hot Pepper', tip: 'A burst of speed' },
  pepper3: { name: 'Pepper Trio', tip: 'Three bursts of speed' },
  fried: { name: 'Fried Egg', tip: 'Drop it behind you' },
  bowling: { name: 'Bowling Egg', tip: 'Rolls and bounces' },
  chick: { name: 'Angry Chick', tip: 'Hunts the racer ahead' },
  shell: { name: 'Shell Helmet', tip: 'Shrugs off one hit' },
  crow: { name: 'Big Crow', tip: 'Flattens everyone nearby' },
  golden: { name: 'Golden Egg', tip: 'Nothing can stop you' },
  fox: { name: 'The Fox', tip: 'Goes after first place' },
};
// chance of each item by position: [first ... last]
const ODDS = {
  pepper: [4, 22, 26, 14], pepper3: [0, 4, 14, 24], fried: [36, 16, 5, 0], bowling: [16, 20, 12, 4], chick: [0, 16, 20, 12],
  shell: [32, 12, 6, 2], crow: [12, 8, 6, 4], golden: [0, 0, 6, 26], fox: [0, 2, 5, 14],
};

/** One race: no graphics, no sound, just rules. Views listen for events. */
export class Race {
  /** `below(x, y, z)` finds the scenery under a bird that has left the road: { y, water }, or null for thin air. */
  constructor(track, { entries, cls = 'hen', laps, seed = 1, items = true, mode = 'race', moves = mode !== 'trial', below = null, rivals = [] }) {
    this.track = track; this.laps = laps ?? track.def.laps ?? 3; this.cls = CLASSES[cls]; this.pace = this.cls.pace; this.rnd = rng(seed);
    this.mode = mode; this.useItems = items; this.useMoves = moves; this.below = below; this.listeners = []; this._p = {}; this._g = {};
    this.time = 0; this.phase = 'count'; this.countT = 4.2; this.lastBeep = 4; this.order = []; this.things = []; this.uid = 0;
    this.racers = entries.map((e, i) => {
      const r = new Racer(this, i, CAST.find((c) => c.id === e.id));
      r.human = e.human ?? null;
      const k = entries.length - 1 - i;
      r.place(track.len - 5 - i * 3.1, i % 2 ? 2.6 : -2.6);
      r.total = -(5 + i * 3.1);
      r.ai = new AI(r, clamp(this.cls.skill + (this.rnd() - 0.5) * 0.24 - (k ? 0 : 0.03), 0.1, 1), this.rnd);
      r.early = 0; r.goHeld = 0;
      return r;
    });
    this.sectors = track.def.sectors?.map((at) => track.main.sAt(at));
    this.hoops = (track.def.hoops ?? []).map(({ path, at, d, ds, height }, i) => {
      const p = track.paths[path], s = p.sAt(at) + ds, q = p.pos(s, d);
      return { path: p, s, d, ...q, y: q.y + height, bit: 1 << i };
    });
    this.targets = [];
    for (const b of track.def.boxes ?? []) this.row('box', b, b.n ?? 5, 0);
    for (const c of track.def.corn ?? []) this.row('corn', c, c.n ?? 6, c.gap ?? 3.2);
    this.hazards = (track.def.hazards ?? []).map((h) => this.makeHazard(h));
    if (track.def.platinum) this.platinum = new Platinum(this);
    this.lively = mode !== 'trial'; // see feel.js
    this.clsId = cls; this.crests = layBumps(this); this.rivals = pickRivals(this, cls, seed, rivals);
  }

  row(kind, b, n, gap) {
    if (kind === 'box' && !this.useItems) return;
    const path = this.track.paths[b.path ?? 0], s0 = path.sAt(b.at) + (b.ds ?? 0), w = path.val(path.w, s0) - 1.8;
    for (let i = 0; i < n; i++) {
      const s = path.wrap(s0 + i * gap);
      const d = kind === 'box' ? (n > 1 ? lerp(-w, w, i / (n - 1)) : b.d ?? 0) : (b.d ?? 0) + (b.sweep ?? 0) * (i / Math.max(1, n - 1));
      const p = path.pos(s, d), g = this.track.ground(path, s, d, {});
      this.targets.push({ kind, path, s, d, x: p.x, z: p.z, y: (g.y > -1e6 ? g.y : p.y) + (b.lift ?? 0), off: 0, id: this.targets.length });
    }
  }

  makeHazard(h) {
    const T = this.track, path = T.paths[h.path ?? 0], s = path.wrap(path.sAt(h.at) + (h.ds ?? 0));
    const o = { ...h, path, s0: s, s, d: h.d ?? 0, r: h.r ?? 2, on: true, phase: h.phase ?? 0, x: 0, y: 0, z: 0, yaw: 0 };
    this.placeHazard(o, 0);
    return o;
  }

  placeHazard(h, t) {
    const T = t / (h.period || 1) + h.phase, c = T - Math.floor(T);
    h.c = c;
    if (h.t === 'chase') {
      // The exhibit breaks loose when the first runner starts the final lap.
      h.on = this.racers.some((r) => r.lap === this.laps && !r.done) && c < 0.74;
      h.s = h.path.wrap(h.s0 + h.run * c / 0.74);
      h.d = Math.sin(c * 12) * 3.2;
    } else if (h.t === 'cross') { // back and forth over the road
      const k = c < 0.5 ? c * 2 : 2 - c * 2, e = k * k * (3 - 2 * k);
      h.d = (h.dc ?? 0) + lerp(-h.span, h.span, e); h.flip = c < 0.5 ? 1 : -1; h.speed = Math.sin(k * Math.PI);
    } else if (h.t === 'roll') { // rolls up and down the road
      h.travel = Math.sin(T * 2 * Math.PI) * h.span; h.s = h.path.wrap(h.s0 + h.travel);
    } else if (h.t === 'stomp') { // up slowly, down fast
      const up = c < 0.55 ? Math.min(1, c / 0.4) : 1 - Math.min(1, (c - 0.55) / 0.08);
      h.lift = up * up * (3 - 2 * up); h.on = h.lift < (h.clearLift ?? 0.16);
      h.slam = c > 0.63 && c < 0.66;
    } else if (h.t === 'jet') { h.on = c < (h.duty ?? 0.4); h.warn = c > 0.82; }
    else if (h.t === 'sails') h.ang = T * 2 * Math.PI;
    else if (h.t === 'patrol') {
      h.patrolAngle = T * 2 * Math.PI * (h.k ?? 1) + 1;
      h.s = h.path.wrap(h.s0 + Math.sin(T * 2 * Math.PI) * (h.along ?? 0));
      h.d = (h.dc ?? 0) + Math.sin(h.patrolAngle) * h.span;
    }
    const p = h.path.pos(h.s, h.d, this._p);
    h.x = p.x; h.z = p.z; h.y = p.y; h.yaw = p.yaw;
  }

  on(fn) { this.listeners.push(fn); return () => (this.listeners = this.listeners.filter((f) => f !== fn)); }
  emit(type, data = {}) { for (const f of this.listeners) f(type, data); }

  /** How far ahead of `b` is `a`, along z? Platinum courses count distance on from lap to lap, so a lapped bird can be right alongside. */
  gapZ(a, b) { return this.platinum ? this.platinum.delta(a.z, b.z) : a.z - b.z; }

  /** Advance one tick. `inputs` maps a human slot to its controls. */
  step(dt, inputs) {
    if (this.phase === 'count') {
      this.countT -= dt;
      const n = Math.ceil(this.countT);
      if (n < this.lastBeep && n > 0) { this.lastBeep = n; this.emit('count', { n }); }
      for (const r of this.racers) {
        const inp = r.human !== null && inputs[r.human] ? inputs[r.human] : this.platinum ? { go: this.countT < r.ai.startAt * 0.65 ? 1 : 0 } : r.ai.drive(dt);
        r.goHeld = (inp.push ?? inp.go) > 0.2 ? r.goHeld + dt : 0; // a bird that runs by itself hasn't pressed anything yet
      }
      if (this.countT <= 0) {
        this.phase = 'race'; this.emit('go');
        for (const r of this.racers) { // time your push to land just before GO
          if (r.goHeld > 0.03 && r.goHeld < 0.62) r.boost(r.goHeld < 0.3 ? 1.35 : 0.8, 0.36, 'start');
          else if (r.goHeld > 1.5) { r.scare = 1.1; r.emit('flustered'); }
        }
      }
      return;
    }
    if (this.platinum) return this.platinum.step(dt, inputs);
    this.time += dt;
    for (const h of this.hazards) this.placeHazard(h, this.time);
    this.rubber();
    for (const r of this.racers) {
      const human = r.human !== null && !r.done && inputs[r.human];
      const inp = human ? inputs[r.human] : r.ai.drive(dt);
      r.step(dt, inp);
      // Keep the cool-down run animated without affecting anyone still racing.
      if (r.done) continue;
      r.time += dt; r.lapT += dt;
      if (inp.item && this.phase === 'race') this.useItem(r, inp.back);
      if (inp.move) useMove(this, r);
      if (r.moveT > 0 && r.spec.id === 'scorch') breathe(this, r);
      if (r.roll > 0 && (r.roll -= dt) <= 0) { r.roll = 0; r.item = r.nextItem; r.itemN = r.item === 'pepper3' ? 3 : 1; this.emit('itemready', { r }); }
      this.pickups(r);
      for (const h of this.hoops) {
        if (r.state !== 'run' || r.path !== h.path || (r.hoops & h.bit) || Math.abs(r.s - h.s) > 0.65) continue;
        if (Math.hypot(r.d - h.d, r.y + 1.45 - h.y) > 3.1) continue;
        r.hoops |= h.bit;
        r.hoopCount++;
        r.boost(r.hoopCount === this.hoops.length ? 1.8 : 0.8, 0.36, 'pad');
        this.emit('hoop', { r, h });
      }
      this.lapCheck(r);
    }
    this.bumps(dt);
    this.drafts(dt);
    this.hazardHits();
    this.updateThings(dt);
    for (const b of this.targets) if (b.off > 0) b.off -= dt;
    this.rank();
  }

  rubber() {
    const humans = this.racers.filter((r) => r.human !== null && !r.done);
    if (!humans.length) { for (const r of this.racers) r.speedMul = 1; return; }
    humans.sort((a, b) => b.total - a.total);
    const lead = humans[0].total;
    for (const r of this.racers) {
      if (r.human !== null && !r.done) { r.speedMul = 1; continue; }
      const k = this.rivals.indexOf(r);
      if (k >= 0 && !r.done) { const h = humans[k % humans.length]; r.speedMul = rivalPace(this.clsId, r, h, r.total - h.total); continue; } // shared out, so every player has company
      const gap = r.total - lead, sk = this.cls.skill;
      // Leave recovery room on Chick and keep the pack close on Rooster.
      const base = (this.platinum ? 0.85 + 0.06 * sk : 0.86 + 0.05 * sk) + (r.i % 4) * 0.006;
      r.speedMul = base - clamp(gap / 260, 0, 0.085 * (1.2 - sk * 0.6)) + clamp(-gap / 420, 0, 0.075);
    }
  }

  lapCheck(r) {
    const lap = this.sectors ? this.sectors.filter((end) => r.total >= end).length : Math.floor(r.total / this.track.len);
    if (r.done || lap <= r.lap - 1 || r.total < 0) return;
    if (lap + 1 > r.lap) {
      const first = r.lap === 0;
      r.lap = lap + 1;
      if (!first) { r.laps.push(r.lapT); r.lapT = 0; }
      if (r.lap > this.laps) {
        r.lap = this.laps; r.done = true;
        r.roll = r.moveT = 0;
        r.item = null; this.order.push(r); r.place_ = this.order.length;
        this.emit('finish', { r, place: this.order.length });
      } else if (!first) this.emit('lap', { r, lap: r.lap, last: r.lap === this.laps });
    }
  }

  rank() {
    const live = this.racers.filter((r) => !r.done).sort((a, b) => b.total - a.total);
    [...this.order, ...live].forEach((r, i) => { if (r.rank !== i) { const was = r.rank; r.rank = i; this.emit('rank', { r, was }); } });
  }

  /** Everyone still running gets placed by where they are. */
  finishAll() {
    this.rank();
    const rest = this.racers.filter((r) => !r.done).sort((a, b) => a.rank - b.rank);
    const end = this.sectors?.at(-1) ?? this.laps * this.track.len; let last = Math.max(0, ...this.order.map((r) => r.time));
    for (const r of rest) { // each carries on at its own pace, but never past a bird that is ahead now
      const pace = r.time > 5 ? Math.max(12, r.total / r.time) : 25;
      last = r.time = Math.max(last + 0.01, r.time + Math.max(0.3, (end - r.total) / pace)); r.estimated = true; r.done = true; this.order.push(r);
    }
    return this.order;
  }

  pickups(r) {
    if (r.done || r.state === 'respawn') return;
    for (const b of this.targets) {
      if (b.off > 0 || b.path !== r.path || Math.abs(b.x - r.x) > 2 || Math.abs(b.z - r.z) > 2) continue;
      const box = b.kind === 'box', R = box ? 1.75 : 1.45;
      if ((b.x - r.x) ** 2 + (b.z - r.z) ** 2 > R * R || Math.abs(b.y - r.y) > (box ? 2.6 : 2.2)) continue;
      if (box) {
        if (r.item || r.roll > 0) continue;
        b.off = 4; r.nextItem = this.draw(r); r.roll = 1.5;
        this.emit('box', { r, b });
      } else {
        b.off = 14; r.kernels = Math.min(10, r.kernels + 1);
        const cap = r.top * this.pace * 1.35;
        if (r.v < cap) r.v = Math.min(r.v + 0.8, cap);
        this.emit('corn', { r, b });
      }
    }
  }

  draw(r) {
    const n = this.racers.length, f = n > 1 ? (r.rank / (n - 1)) * 3 : 1, i = Math.min(2, Math.floor(f)), t = f - i;
    const foxOut = this.things.some((x) => x.t === 'fox') || this.time < 14 || r.rank <= this.order.length;
    let sum = 0;
    const w = Object.entries(ODDS).map(([k, o]) => { const q = (k === 'fox' && foxOut) || (n === 1 && !k.startsWith('pepper')) ? 0 : lerp(o[i], o[i + 1], t); sum += q; return [k, q]; });
    let x = this.rnd() * sum;
    for (const [k, q] of w) if ((x -= q) <= 0) return k;
    return 'pepper';
  }

  useItem(r, back) {
    if (!r.item || r.roll > 0 || r.busy || r.done || r.recovery > 0) return; // nothing to gain while being fished out of the sea
    const k = r.item;
    const leader = k === 'fox' && this.racers.find((q) => !q.done && q.rank === this.order.length);
    if (k === 'fox' && (!leader || leader === r)) {
      if (r.human !== null) this.emit('nofox', { r });
      return;
    }
    if (--r.itemN <= 0) r.item = null;
    this.emit('use', { r, item: k, back });
    const yaw = r.dir + (back ? Math.PI : 0);
    if (k === 'pepper' || k === 'pepper3') r.boost(1.35, 0.42, 'pepper');
    else if (k === 'golden') { r.golden = 7; r.squash = 0; r.scare = 0; }
    else if (k === 'shell') r.shell = 22;
    else if (k === 'fried') this.spawn(r, 'fried', { yaw: r.dir + Math.PI, off: 2.4, v: 0, life: 60, r: 1.15 });
    else if (k === 'bowling') this.spawn(r, 'bowling', { yaw, off: 2.2, v: Math.max(r.v, 0) + (back ? 14 : 20), life: 6, r: 1.0 });
    else if (k === 'chick') {
      const t = this.racers.find((q) => !q.done && q.rank === r.rank - 1) ?? null;
      this.spawn(r, 'chick', { yaw: r.dir, off: 2, v: 39 * this.pace, life: 12, r: 0.95, target: t });
    } else if (k === 'fox') this.spawn(r, 'fox', { yaw: r.dir, off: 3, v: 52 * this.pace, life: 26, r: 1.7, target: leader });
    else if (k === 'crow') {
      for (const q of this.racers) if (q !== r && Math.hypot(q.x - r.x, this.gapZ(q, r)) < 15 && Math.abs(q.y - r.y) < 6) { if (q.hit('crow', r, 0.6)) { const a = Math.atan2(q.x - r.x, this.gapZ(q, r)); q.kx += Math.sin(a) * 14; q.kz += Math.cos(a) * 14; } }
      for (const x of this.things) if (x.owner !== r && Math.hypot(x.x - r.x, x.z - r.z) < 18) x.dead = 'crow';
    }
  }

  spawn(r, t, o) {
    const x = { id: ++this.uid, t, owner: r, path: r.path, s: r.s, d: r.d, x: r.x + Math.sin(o.yaw) * o.off, z: r.z + Math.cos(o.yaw) * o.off, y: r.y, vy: 0, age: 0, spin: 0, ...o };
    this.track.locate(x);
    this.things.push(x);
    this.emit('spawn', { x });
  }

  updateThings(dt) {
    const T = this.track, g = this._g;
    for (const x of this.things) {
      x.age += dt; x.life -= dt;
      if (x.life <= 0) x.dead ??= 'time';
      if (x.dead) continue;
      if (x.v) {
        if (x.t === 'fox' && x.target?.done) { x.dead = 'time'; continue; } // first place got home, so it gives up
        const t = x.target?.done ? null : x.target, p = x.path;
        if (t || x.t === 'chick') { // with nobody left to hunt, a chick keeps to the road
          const near = t ? Math.hypot(t.x - x.x, t.z - x.z) : Infinity, gap = t ? t.total - this.totalOf(x) : 0;
          let want;
          if (near < (x.t === 'fox' ? 16 : 20) && Math.abs(gap) < 40) want = Math.atan2(t.x - x.x, t.z - x.z);
          else { const q = p.id && x.s + 9 > p.len ? T.main.pos(p.branch.sOut + 6, 0, this._p) : p.pos(x.s + 9, clamp(x.d * 0.8, -4, 4), this._p); want = Math.atan2(q.x - x.x, q.z - x.z); }
          x.yaw += clamp(wrapPi(want - x.yaw), -dt * 7, dt * 7);
          if (x.t === 'fox') { x.near = near; if (near < 30 && !x.howl) { x.howl = true; this.emit('foxnear', { x, r: t }); } x.v = near < 22 ? Math.max(t.v + 13, 34) : 52 * this.pace; }
        }
        x.x += Math.sin(x.yaw) * x.v * dt; x.z += Math.cos(x.yaw) * x.v * dt; x.spin += (x.v * dt) / 0.65;
        T.locate(x, 6);
        const q = x.path, lim = q.val(q.w, x.s) + q.val(q.sh, x.s) - 0.7, m = q.metaAt(x.s);
        if (Math.abs(x.d) > lim && (x.d > 0 ? m.r : m.l) !== 'fall' && !m.gap && !T.openAt(q, x.s, x.x, x.z)) {
          const side = Math.sign(x.d), a = q.pos(x.s, side * lim, this._p);
          x.x = a.x; x.z = a.z; x.d = side * lim;
          x.yaw = 2 * a.yaw - x.yaw; x.bounces = (x.bounces ?? 0) + 1;
          if (x.t === 'bowling') { this.emit('clack', { x }); if (x.bounces > 5) x.dead = 'wall'; }
        }
        T.ground(x.path, x.s, x.d, g);
        if (this.crests.length && g.y > -1e6) g.y += bumpAt(this, x.path, x.s, x.d)?.y ?? 0;
        if (g.y === -Infinity) { if (x.t === 'bowling') { x.vy -= 34 * dt; x.y += x.vy * dt; if (x.y < x.path.val(x.path.y, x.s) - 12) x.dead = 'fall'; } else x.y += (x.path.val(x.path.y, x.s) + 1.5 - x.y) * Math.min(1, dt * 8); }
        else { x.vy = 0; x.y += (g.y - x.y) * Math.min(1, dt * 22); }
      }
      for (const r of this.racers) {
        if (r === x.owner && x.age < (x.t === 'fried' ? 0.9 : 0.55)) continue;
        if (r.done || (x.t === 'fox' && r === x.owner) || r.tiny) continue;
        const R = x.r + r.rad;
        if ((r.x - x.x) ** 2 + (r.z - x.z) ** 2 > R * R || Math.abs(r.y - x.y) > 1.7) continue;
        if (r.state !== 'run' || r.safe > 0) { if (x.t !== 'fox') continue; }
        if (x.t === 'fox' && r !== x.target) { r.hit('bump', x, 0.3); continue; }
        r.hit(x.t === 'fried' ? 'slip' : x.t, x, x.t === 'fox' ? 2 : 1);
        x.dead = 'hit';
        break;
      }
      if (!x.dead) for (const y of this.things) if (y !== x && !y.dead && y.t !== 'fox' && x.t !== 'fox' && (x.v || y.v) && (x.x - y.x) ** 2 + (x.z - y.z) ** 2 < 2.6 && Math.abs(x.y - y.y) < 1.5 && x.age > 0.3 && y.age > 0.3) { x.dead = y.dead = 'clash'; }
    }
    for (const x of this.things) if (x.dead) this.emit('gone', { x, why: x.dead });
    this.things = this.things.filter((x) => !x.dead);
  }

  totalOf(x) {
    // progress of a thing, on the same lap as its target
    const t = x.target, s = this.track.toMain(x.path, x.s), ts = this.track.toMain(t.path, t.s);
    return t.total - this.track.main.delta(ts, s);
  }

  bumps() {
    const R = this.racers;
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const a = R[i], b = R[j];
      if (a.done || b.done || a.state === 'respawn' || b.state === 'respawn' || a.tiny || b.tiny) continue;
      let dx = b.x - a.x, dz = b.z - a.z;
      const rr = a.rad + b.rad, q = dx * dx + dz * dz;
      if (q > rr * rr || Math.abs(a.y - b.y) > 1.5) continue;
      const dist = Math.sqrt(q) || 0.01;
      dx /= dist; dz /= dist;
      const ma = a.mass * (a.golden > 0 || a.mighty ? 6 : a.boostT > 0 ? 1.4 : 1) * (a.squash > 0 ? 0.4 : 1), mb = b.mass * (b.golden > 0 || b.mighty ? 6 : b.boostT > 0 ? 1.4 : 1) * (b.squash > 0 ? 0.4 : 1), M = ma + mb, push = rr - dist;
      a.x -= dx * push * (mb / M); a.z -= dz * push * (mb / M); b.x += dx * push * (ma / M); b.z += dz * push * (ma / M);
      if (a.golden > 0 && b.golden <= 0) b.hit('golden', a, 1.2); else if (b.golden > 0 && a.golden <= 0) a.hit('golden', b, 1.2);
      if (a.mighty) this.shove(a, b); else if (b.mighty) this.shove(b, a);
      const va = (Math.sin(a.dir) * a.v + a.kx) * dx + (Math.cos(a.dir) * a.v + a.kz) * dz, vb = (Math.sin(b.dir) * b.v + b.kx) * dx + (Math.cos(b.dir) * b.v + b.kz) * dz, c = va - vb;
      if (c > 0) {
        const J = Math.min(c * 0.85 + 2.2, 11);
        a.kx -= dx * J * (mb / M) * 1.3; a.kz -= dz * J * (mb / M) * 1.3; b.kx += dx * J * (ma / M) * 1.3; b.kz += dz * J * (ma / M) * 1.3;
        if (c > 1.5 && (this.time - (a.bumpT ?? -1) > 0.35 || this.time - (b.bumpT ?? -1) > 0.35)) { a.bumpT = b.bumpT = this.time; this.emit('bump', { r: a, o: b, c }); }
      }
    }
  }

  /** Big Bertha coming through: whoever is in the way goes off to the nearer side. */
  shove(by, q) {
    if (q.golden > 0 || q.safe > 0 || this.time - (q.shoveT ?? -1) < 0.6) return;
    const s = Math.sin(by.dir), c = Math.cos(by.dir), side = (q.x - by.x) * c - (q.z - by.z) * s < 0 ? -1 : 1;
    q.shoveT = this.time; q.endDrift(false); q.boostT = 0; q.v *= 0.75; q.kx += c * side * 12; q.kz -= s * side * 12;
    this.emit('shove', { r: q, by });
  }

  /** Tuck in behind another bird: the air pulls you along, then throws you past. */
  slipstream(dt) {
    for (const r of this.racers) {
      if (r.done) continue;
      let ok = false;
      if (r.state === 'run' && r.v > 15) for (const q of this.racers) {
        if (q.done || q === r || q.v < 14 || q.path !== r.path) continue;
        const e = r.path.delta(q.s, r.s);
        if (e > DRAFT.from && e < DRAFT.to && Math.abs(q.d - r.d) < DRAFT.wide) { ok = true; break; }
      }
      if (ok && !r.drafting && r.boostT <= 0 && this.time > (r.tuckT ?? 0)) { r.tuckT = this.time + 2.5; this.emit('tuck', { r }); }
      r.drafting = ok;
      if (r.boostT > 0) continue; // keep what you have built up while a boost runs out
      r.draft = ok ? r.draft + dt : Math.max(0, r.draft - dt);
      if (r.draft > DRAFT.time) { r.draft = 0; r.boost(...DRAFT.boost, 'draft'); }
    }
  }

  drafts(dt) {
    if (this.lively) return this.slipstream(dt);
    for (const r of this.racers) {
      if (r.done) continue;
      let ok = false;
      if (r.grounded && r.v > 18 && r.boostT <= 0) for (const q of this.racers) {
        if (q.done || q === r || q.v < 16 || q.path !== r.path) continue;
        const e = r.path.delta(q.s, r.s);
        if (e > 2 && e < 12 && Math.abs(q.d - r.d) < 1.5) { ok = true; break; }
      }
      r.drafting = ok;
      r.draft = ok ? r.draft + dt : Math.max(0, r.draft - dt * 2);
      if (r.draft > 1.3) { r.draft = 0; r.boost(0.9, 0.24, 'draft'); }
    }
  }

  hazardHits() {
    for (const h of this.hazards) {
      if (h.prize) {
        for (const r of this.racers) {
          if (r.done || r.path !== h.path || r.state !== 'run' || h.taken?.[r.i] === r.lap) continue;
          if (Math.abs(r.s - h.s) > 1.4 || Math.abs(r.d - h.d) > h.r || Math.abs(r.y - h.y) > 4.5) continue;
          (h.taken ??= [])[r.i] = r.lap;
          if (h.kind === 'letter') r.mail = true;
          if (h.kind === 'treasure') r.kernels = 10;
          if (h.kind === 'star') {
            r.stars = r.starLap === r.lap ? r.stars + 1 : 1;
            r.starLap = r.lap;
            if (r.stars === 3) r.boost(2, 0.45, 'jackpot');
          }
          r.emit('prize', { kind: h.kind });
        }
        continue;
      }
      if (h.t === 'stomp' && h.slam && !h.did) { h.did = true; this.emit('stomp', { h }); } else if (!h.slam) h.did = false;
      if (!h.on) continue;
      for (const r of this.racers) {
        if (r.done || r.state !== 'run' || r.safe > 0 || r.tiny) continue;
        const dx = r.x - h.x, dz = r.z - h.z;
        if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue;
        if (h.t === 'sails') { // the windmill sweeps across the road like the last hole at mini golf
          const c = Math.cos(h.yaw), s = Math.sin(h.yaw), fwd = dx * s + dz * c, side = -(dx * c - dz * s);
          if (Math.abs(fwd - (h.fwd ?? 0)) > 1.1) continue;
          const y = r.y + 1.4 - h.y - h.hub, x = side - h.off, rad = Math.hypot(x, y);
          if (rad > h.reach || rad < 4) continue;
          for (let k = 0; k < 4; k++) if (Math.abs(wrapPi(Math.atan2(y, x) - h.ang - k * Math.PI / 2)) * rad < 1.5) { if (r.hit('swat', h, 1.2)) { r.kx -= c * 16; r.kz += s * 16; } break; }
          continue;
        }
        if (h.t === 'roll') {
          const e = h.path.delta(r.s, h.s);
          if (r.path === h.path && Math.abs(e) < 2.6 && Math.abs(r.d) < h.half && r.y < h.y + 3.4) r.hit('squash', h);
          continue;
        }
        const R = h.r + r.rad * 0.8;
        if (dx * dx + dz * dz > R * R || r.y > h.y + (h.tall ?? 3)) continue;
        if (h.t === 'hurdle') {
          // Test at the bar itself. Its width across the lane isn't its depth.
          if (h.down > this.time || r.path !== h.path || Math.abs(r.s - h.s) > 0.9 || r.y >= h.y + h.height) continue;
          h.down = this.time + 6;
          if (r.golden <= 0 && r.boostT <= 0) r.stumble(0.5);
          this.emit('hurdle', { r, h });
        }
        else if (h.t === 'stomp') r.hit('squash', h);
        else if (h.t === 'jet') r.hit('roast', h, 0.8);
        else if (h.t === 'post') { const q = Math.hypot(dx, dz) || 1, into = -(Math.sin(r.dir) * dx + Math.cos(r.dir) * dz) / q * r.v; r.x = h.x + (dx / q) * R; r.z = h.z + (dz / q) * R; if (into > 2) { r.kx += (dx / q) * into * 0.8; r.kz += (dz / q) * into * 0.8; r.v *= 0.72; if (r.wallT <= 0) { r.wallT = 0.3; r.emit('wall', { into }); } } }
        else { if (r.hit(h.effect ?? 'swat', h, 1.1)) { const q = Math.hypot(dx, dz) || 1; r.kx += (dx / q) * 13; r.kz += (dz / q) * 13; } }
      }
    }
  }

  /** Things an AI should steer round, in its own road space. */
  dangers(r, far) {
    const out = [], p = r.path;
    for (const h of this.hazards) {
      if (h.prize || (h.t === 'chase' && !h.on) || h.path !== p || h.t === 'sails' || h.t === 'roll') continue;
      const ahead = p.delta(h.s, r.s);
      if (ahead < 0 || ahead > far) continue;
      if (h.t === 'hurdle' && h.down > this.time) continue;
      out.push({ ahead, d: h.d, r: h.t === 'hurdle' ? 3 : h.r, hop: h.t === 'hurdle', block: h.t === 'cross' });
    }
    for (const x of this.things) if (x.path === p && x.t === 'fried') { const ahead = p.delta(x.s, r.s); if (ahead > 0 && ahead < far) out.push({ ahead, d: x.d, r: x.r }); }
    return out;
  }

  threat(r) { return this.things.some((x) => (x.target === r || x.t === 'bowling') && x.owner !== r && Math.hypot(x.x - r.x, x.z - r.z) < 13); }
}
