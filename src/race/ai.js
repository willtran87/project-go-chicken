import { full, HELD } from './items.js';
import { canMove, inBreath, kickable } from './moves.js';
import { clamp, lerp, smooth, wrapPi } from './path.js';

/** When to slide: total turn still to come (radians), how far ahead to judge it, how sharp it must be there, and how gently to steer in. */
export const SLIDE = { bend: 0.8, lead: 9, sharp: 0.022, entry: 0.35 };

/** In races sparks come sooner, so gentler and shorter bends are worth it too (see feel.js). */
const LIVELY = { bend: 0.5, lead: 8, sharp: 0.0155, entry: 0.35 };

/** How far the road turns, in radians, over the next `n` units. */
const bend = (p, s, n) => { let a = 0; for (let i = 0; i < n; i += 2) a += p.val(p.k, s + i) * 2; return a; };

/** Computer driver. It only ever produces the same inputs a player would. */
export class AI {
  constructor(r, skill, rnd) {
    this.r = r; this.skill = skill; this.rnd = rnd;
    this.bias = (rnd() - 0.5) * 5; this.wobble = rnd() * 10; this.itemT = 0; this.moveT = 0; this.stuck = 0; this.markX = this.markZ = Infinity; this.branch = null; this.decided = null; this.hold = 0;
    this.inp = { steer: 0, go: 1, goP: false, brake: false, hop: false, hopP: false, item: false, move: false, back: false };
    this.startAt = 0.32 + rnd() * lerp(1.4, 0.22, skill);
    this._p = {}; this._q = {};
  }

  /** Where the road will be `ahead` units from now, allowing for shortcuts. */
  spot(ahead, d, out) {
    const r = this.r, T = r.track;
    if (r.path.id) {
      const s = r.s + ahead;
      return s > r.path.len ? T.main.pos(r.path.branch.sOut + s - r.path.len, d, out) : r.path.pos(s, d, out);
    }
    if (this.branch) {
      const e = T.main.delta(r.s + ahead, this.branch.sIn);
      if (e > 0 && e < 60) return this.branch.path.pos(e, d, out);
    }
    return T.main.pos(r.s + ahead, d, out);
  }

  drive(dt) {
    const r = this.r, race = r.race, T = r.track, p = r.path, o = this.inp;
    o.hopP = false; o.item = false; o.move = false; o.goP = false; o.back = false; o.hold = false; o.brake = false;
    if (race.phase === 'count') { const g = race.countT < this.startAt; o.goP = g && !o.go; o.go = g ? 1 : 0; return o; }
    o.go = 1;
    if (r.state === 'respawn') { if (r.stateT > 1.15 && r.stateT < 1.25 && this.rnd() < this.skill) o.goP = true; return o; }

    // think about shortcuts early
    if (!p.id) for (const b of T.branches) {
      const e = T.main.delta(b.sIn, r.s);
      if (e > 0 && e < 60 && this.decided !== b) { this.decided = b; this.branch = this.rnd() < (b.ai ?? 0.35) * lerp(0.6, 1.2, this.skill) || (r.boostT > 0 && b.needsBoost) ? b : null; }
      if (e < -b.mouth && e > -b.mouth - 40 && this.decided === b) { this.decided = null; this.branch = null; }
    } else { this.branch = null; this.decided = null; }

    const v = Math.max(r.v, 6), look = 7 + v * 0.5;
    const w = p.val(p.w, r.s + look) - 1.6;
    let d = p.val(p.line, r.s + look) * lerp(0.35, 1, this.skill) + this.bias * (1 - Math.min(1, Math.abs(p.val(p.k, r.s + look)) * 40));
    d += Math.sin(race.time * 0.7 + this.wobble) * lerp(1.6, 0.4, this.skill);

    // go for eggs, corn and pads; steer round trouble
    let best = 1e9;
    for (const b of race.targets) {
      if (b.off > 0 || b.path !== p) continue;
      const e = p.delta(b.s, r.s);
      if (e < 4 || e > 34) continue;
      if (b.kind === 'box' && full(r)) continue;
      const c = Math.abs(b.d - r.d) * 2.2 + e * 0.25 + (b.kind === 'corn' ? 7 : 0);
      if (c < best && Math.abs(b.d - r.d) < e * 0.45) { best = c; if (c < 16) d = b.d; }
    }
    for (const z of T.zones) if (z.t === 'boost' && z.path === p) {
      const e = p.delta(z.s0, r.s);
      if (e > 3 && e < 30 && Math.abs(z.d - r.d) < e * 0.4) d = z.d;
    }
    for (const w of race.winds) if (w.path === p) { // somebody's Tailwind: there is room in it for everyone
      const e = p.delta(w.s, r.s);
      if (e < 25 && e > 8 - w.len) d = w.d;
    }
    for (const h of race.dangers(r, 30)) {
      if (h.hop) { if (h.ahead < v * 0.30 + 0.6 && h.ahead > 0 && r.grounded && Math.abs(h.d - r.d) < h.r + 1) o.hopP = this.rnd() < 0.5 + this.skill * 0.5; continue; }
      if (h.ahead < 2 || h.ahead > 11 + v * 0.5) continue;
      const gap = h.r + 1.5;
      if (Math.abs(d - h.d) < gap) {
        const side = d >= h.d ? 1 : -1;
        d = h.d + side * gap;
        if (Math.abs(d) > w) d = h.d - side * gap;
        if (Math.abs(d) > w && h.block) { o.go = 0; o.brake = h.ahead < 10; }
      }
    }
    // tuck in behind somebody who is a little way ahead, for the slipstream
    if (race.lively && best > 1e8 && r.boostT <= 0 && !r.drift) for (const q of race.racers) if (!q.done && q !== r && q.path === p) {
      const e = p.delta(q.s, r.s);
      if (e > 6 && e < 18 && Math.abs(q.d - r.d) < 5) { d = lerp(d, q.d, 0.25 + this.skill * 0.55); break; }
    }
    // don't run straight up someone's tail feathers, unless that is the whole idea
    for (const q of race.racers) if (!q.done && q !== r && q.path === p) {
      const e = p.delta(q.s, r.s);
      if (e > 0.5 && e < 7 && Math.abs(q.d - r.d) < (r.mighty ? 4 : 1.9) && q.v < r.v + 1) if (r.mighty) d = q.d; else d += (r.d >= q.d ? 1 : -1) * 2.4;
    }
    d = clamp(d, -w, w);
    const t = this.spot(look, d, this._p);
    const err = wrapPi(Math.atan2(t.x - r.x, t.z - r.z) - r.dir);
    let steer = clamp(-err * 3.1, -1, 1);

    // ---- drifting
    if (r.drift) {
      // steer for the turn rate that meets the target, which mostly means countersteering
      const need = (2 * Math.sin(err) * v * r.drift) / (look * r.driftRate * clamp(v / 20, 0.5, 1.12));
      steer = -clamp((need - 0.84) / 0.62, -1, 1) * r.drift;
      const left = bend(p, r.s + 4, 22) * r.drift, over = -err * r.drift;
      o.hop = !(r.level >= 3 || (r.level >= 1 && left < 0.2) || over > 0.6);
      if (!o.hop && r.spec.id === 'marigold' && r.keen === 1 && r.level >= (r.kernels > 3 ? 1 : 2) && canMove(race, r) && this.rnd() < lerp(0.3, 1, this.skill)) o.hop = o.move = true; // a better colour first, then let go
    } else if (r.airT > 0 && r.hopped && this.hold > 0) { o.hop = true; steer = -this.want * SLIDE.entry; }
    else {
      o.hop = false;
      if (r.grounded && v > 17 && this.hold <= 0 && !p.id && !this.branch && !r.g.off) { // no sliding past a shortcut it means to take
        const when = race.lively ? LIVELY : SLIDE, turn = bend(p, r.s + when.lead, 70), k = p.val(p.k, r.s + when.lead + 6);
        if (Math.abs(turn) > when.bend && k * turn > 0 && Math.abs(k) > when.sharp && this.rnd() < dt * lerp(1.5, 9, this.skill)) {
          o.hopP = true; o.hop = true; this.hold = 1.1; this.want = Math.sign(turn); steer = -this.want * SLIDE.entry;
        }
      }
    }
    this.hold -= dt;

    // ---- in the air: flap over gaps, show off on ramps
    if (!r.grounded && !r.hopped) {
      if (r.popped) { if (!r.trick && r.airT < 0.05) o.hopP = this.rnd() < this.skill ** 2 * 0.35; } // off about one bump in eight on Chick, nearly all on Rooster
      else if (r.airT < 0.1 && r.vy > 4 && this.rnd() < this.skill * 0.35) o.hopP = true;
      const m = p.metaAt(r.s + 3);
      if (r.g.y === -Infinity || m.gap) o.hop = true;
    }
    // ease off for corners that are tighter than a flat-out run allows
    const kk = Math.max(Math.abs(p.val(p.k, r.s + 14)), Math.abs(p.val(p.k, r.s + 24)));
    if (kk > 0.052 && v > 23 && !r.drift && r.boostT <= 0) o.go = 0.25;
    if (Math.abs(err) > 0.9 && v > 14) { o.go = 0; o.brake = true; }
    o.steer += (steer - o.steer) * Math.min(1, dt * lerp(9, 20, this.skill));

    // ---- lost or jammed: go by ground covered, because a bird pushing at a hay bale still has some speed
    if (r.state !== 'run' || r.squash > 0 || Math.hypot(r.x - this.markX, r.z - this.markZ) > 3) { this.stuck = 0; this.markX = r.x; this.markZ = r.z; } else this.stuck += dt;
    if (this.stuck > 1.6 || r.wrong > 2.2) { this.stuck = 0; r.wrong = 0; r.respawn(); }

    this.items(dt, o);
    this.move(dt, o);
    if (o.move && r.spec.id === 'houdini') o.item = o.hold = false;
    return o;
  }

  items(dt, o) {
    const r = this.r, race = r.race;
    if (!r.item || (r.roll > 0 && race.pockets < 2)) { this.itemT = 0.7 + this.rnd() * 2.6; this.had = null; return; }
    this.itemT -= dt;
    if (this.itemT > 0 && !r.trail) return;
    const p = r.path;
    let ahead = 1e9, behind = 1e9;
    for (const q of race.racers) if (!q.done && q !== r) { const e = q.total - r.total; if (e > 0) ahead = Math.min(ahead, e); else behind = Math.min(behind, -e); }
    const straight = Math.abs(p.val(p.k, r.s + 12)) < 0.012 && Math.abs(p.val(p.k, r.s + 26)) < 0.014;
    const fox = race.things.some((x) => x.t === 'fox' && x.target === r && x.near < 60);
    if (race.pockets > 1 && HELD.includes(r.item)) {
      if (this.had !== r.item) { this.had = r.item; this.guard = this.rnd() < lerp(0.15, 0.7, this.skill); this.keep = 0; } // sharper rivals know to hold on to it
      if (r.trail) {
        // Keep it out while somebody is close behind, then throw it whichever way does most good.
        this.keep -= dt; o.hold = this.keep > 0 && (behind < 24 || fox);
        if (!o.hold) { o.back = this.other(ahead, behind, straight); this.itemT = 0.5 + this.rnd() * 1.6; this.had = null; }
        return;
      }
      if (this.guard && (behind < 16 || race.threat(r) || (fox && r.item === 'scarecrow'))) { o.item = o.hold = true; this.keep = 2 + this.rnd() * 4.5; return; }
    }
    let use = false;
    switch (r.item) {
      case 'pepper': case 'pepper3': use = straight || r.g.off; break;
      case 'fried': use = behind < 16 || this.itemT < -5; break;
      case 'bowling': use = (ahead < 34 && straight) || this.itemT < -7; break;
      case 'chick': use = ahead < 90 || this.itemT < -5; break;
      case 'crow': use = ahead < 9 || behind < 9 || race.threat(r); break;
      case 'shell': use = behind < 30 || race.threat(r) || this.itemT < -4; break;
      case 'scarecrow': use = behind < 45 || fox || this.itemT < -6; break;
      case 'magnet': use = (ahead > 6 && ahead < 60) || this.itemT < -4; break;
      case 'rain': use = r.rank > race.order.length; break;
      default: use = true;
    }
    if (use) { o.item = true; o.back = this.other(ahead, behind, straight); this.itemT = 0.5 + smooth(0, 1, this.rnd()) * 1.6; }
  }

  /** Throw it the other way? Bowling Eggs and chicks go behind when nobody is in reach ahead, eggs go ahead when nobody is close behind. */
  other(ahead, behind, straight) {
    const r = this.r, k = r.item;
    if (k === 'bowling') return ahead > 34 && behind < 20;
    if (r.race.pockets < 2) return false;
    return k === 'chick' ? ahead > 90 && behind < 30 : HELD.includes(k) && straight && ahead > 9 && ahead < 28 && behind > 14;
  }

  /** Corn for the signature move. Sharper rivals look for a chance more often, and let fewer of them go by. */
  move(dt, o) {
    const r = this.r;
    if (!canMove(r.race, r) || (this.moveT -= dt) > 0) return;
    this.moveT = lerp(0.75, 0.12, this.skill) * (0.6 + this.rnd() * 0.8);
    if (this.chance() && this.rnd() < lerp(0.5, 1, this.skill)) o.move = true;
  }

  /** Would the move do some good right now? */
  chance() {
    const r = this.r, race = r.race, p = r.path, straight = Math.abs(p.val(p.k, r.s + 12)) < 0.012 && Math.abs(p.val(p.k, r.s + 26)) < 0.014;
    const birds = (from, to, wide) => race.racers.filter((q) => !q.done && q !== r && q.state === 'run' && q.total - r.total > from && q.total - r.total < to && Math.abs(q.d - r.d) < wide).length;
    const trouble = () => race.threat(r) || race.dangers(r, 6 + r.v * 0.25).some((h) => h.ahead > 1 && Math.abs(h.d - r.d) < h.r + 0.6);
    switch (r.spec.id) {
      case 'ace': return r.boostT <= 0 && r.grounded && (straight || r.g.off);
      case 'scorch': return race.racers.some((q) => !q.done && q !== r && q.state === 'run' && q.safe <= 0 && inBreath(race, r, q));
      case 'pip': return trouble() || birds(-3, 5, 2) >= (r.kernels > 5 ? 1 : 2);
      case 'disco': return birds(-14, -1, 20) >= (r.kernels > 5 ? 1 : 2);
      case 'bertha': return birds(-1.5, 5, 2.2) >= 1 || race.threat(r);
      case 'cotton': return r.grounded && !p.id && !p.metaAt(r.s + 30).gap && (r.g.off || (straight && (r.kernels > 5 || trouble() || birds(1, 9, 2) >= 1)));
      case 'squeaks': return trouble();
      case 'lucky': return birds(0, 9, 3) > 0 && (straight || r.boostT > 0 || r.drafting);
      case 'tock': return r.boostT < 0.9 && !p.metaAt(r.s + 32).gap;
      case 'dottie': return trouble() || birds(0, 13, 6) >= (r.kernels > 5 ? 1 : 2);
      case 'houdini': return true; // canMove checks both pockets
      case 'stilts': return !p.metaAt(r.s + 25).gap;
      case 'clomp': return kickable(race, r);
      case 'duchess': return !full(r);
      case 'vane': return r.grounded && r.boostT <= 0 && straight && !r.g.off && (r.kernels > 6 || birds(0, 70, 20) <= 2); // best when few rivals are ahead to share it
      default: return false; // Marigold decides as she comes out of a slide
    }
  }
}
