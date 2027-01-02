import { BUMP, bumpAt, CHAIN, DRAFT, sparkRate } from './feel.js';
import { MAGNET, RAIN, spend } from './items.js';
import { clamp, lerp, wrapPi } from './path.js';

/** The cast. Stats run 1 to 5. */
export const CAST = [
  { id: 'ace', name: 'Ace', line: 'Up before the sun. Faster than it, too.', top: 3, acc: 3, turn: 3, drift: 3, mass: 3, scale: 1, voice: 1.0, color: '#12a5a0' },
  { id: 'marigold', name: 'Marigold', line: 'Never lost a corner. Never forgave one either.', top: 2.5, acc: 3, turn: 4.5, drift: 4, mass: 2.5, scale: 1, voice: 1.12, color: '#c51f3a' },
  { id: 'scorch', name: 'Scorch', line: 'Technically a chicken. Nobody wants to check.', top: 5, raceTop: 4.5, acc: 1.5, turn: 2, drift: 2.5, mass: 4.5, scale: 1.08, voice: 0.68, color: '#1f8a4c' },
  { id: 'pip', name: 'Pip', line: 'Four days old. No fear. No plan.', top: 1.5, raceTop: 1, acc: 5, turn: 4.5, drift: 3, mass: 1, scale: 0.92, voice: 1.9, color: '#ffc93c' },
  { id: 'disco', name: 'Disco', line: 'Cannot see a thing. Has never let it show.', top: 3.5, raceTop: 4, acc: 2.5, turn: 2.5, drift: 5, mass: 2.5, scale: 1, voice: 1.05, color: '#8a56e8' },
  { id: 'bertha', name: 'Big Bertha', line: 'Right of way is a state of mind.', top: 4.5, acc: 1.5, turn: 1.5, drift: 2, mass: 5, scale: 1.1, voice: 0.6, color: '#e8543a' },
  { id: 'cotton', name: 'Cotton', line: 'Ninety percent fluff. Ten percent grudge.', top: 2, acc: 4, turn: 3.5, drift: 4, mass: 1.5, scale: 1, voice: 1.35, color: '#ff6fa3' },
  { id: 'squeaks', name: 'Mr. Squeaks', line: 'Not a real chicken. Please do not tell him.', top: 3, acc: 4, turn: 3, drift: 2, mass: 2, scale: 1, voice: 1.5, color: '#ff8a1c' },
  { id: 'stilts', name: 'Stilts', line: 'All leg. The chicken is mostly a rumour.', top: 4, acc: 2, turn: 3, drift: 3.5, mass: 1.5, scale: 1, voice: 1.2, color: '#c3cbd6' },
  { id: 'clomp', name: 'Clomp', line: 'Never skipped leg day. Never skipped lunch.', top: 3, acc: 4.5, turn: 2.5, drift: 2, mass: 4.5, scale: 1.05, voice: 0.75, color: '#9b5a34' },
  { id: 'duchess', name: 'Duchess', line: 'Does not race. Simply arrives first.', top: 3.5, acc: 3, turn: 4.5, drift: 1.5, mass: 3, scale: 1, voice: 0.9, color: '#2f55d4' },
  { id: 'vane', name: 'Vane', line: 'Flat out. Also, just flat.', top: 4, acc: 3, turn: 2, drift: 4.5, mass: 4, scale: 1, voice: 0.8, color: '#4a505c' },
  { id: 'lucky', name: 'Lucky', line: 'Thirteen crashes. Thirteen finishes.', top: 4, acc: 2, turn: 2.5, drift: 4, mass: 2, scale: 1, voice: 0.94, color: '#e52b34' },
  { id: 'tock', name: 'Tock', line: 'Built for speed. Wound by hand.', top: 2.5, acc: 4, turn: 3, drift: 2, mass: 4, scale: 1, voice: 1.42, color: '#109b91' },
  { id: 'dottie', name: 'Dottie', line: 'Knows exactly why the chicken crossed.', top: 3, acc: 3, turn: 4, drift: 2.5, mass: 4, scale: 1, voice: 1.16, color: '#d1dc29' },
  { id: 'houdini', name: 'The Great Houdini', line: 'Always has one more trick up his wing.', top: 3.5, acc: 3.5, turn: 3.5, drift: 3, mass: 1.5, scale: 1, voice: 0.84, color: '#8253de' },
];

export const GRAVITY = 34;
export const DRIFT_LEVELS = [0.75, 1.45, 2.3];
const DRIFT_BOOST = [0.55, 1.05, 1.75];
const RUNUP = 40; // how far before a gap you hatch: from its very edge nobody could jump it
const BANK = 2.6; // how far below the road the ground beside it can still be run on

/** Vane's Tailwind: where the lane starts ahead of her, how long and wide it is, how long it blows, and how much faster it is. */
export const GALE = { start: 4, length: 90, half: 2.4, time: 6, push: 1.2 };

export const statTop = (v) => 25.4 + v * 0.42;
const statAcc = (v) => 15 + v * 2.6;
const statTurn = (v) => 1.22 + v * 0.07;
const statDrift = (v) => (1.18 + v * 0.06) * 0.8;

export class Racer {
  constructor(race, i, spec) {
    this.race = race; this.track = race.track; this.i = i; this.spec = spec;
    this.top = statTop((race.useMoves && spec.raceTop) || spec.top); // a bird can be slower or faster in races, and time trials stay as they were
    this.acc = statAcc(spec.acc); this.turn = statTurn(spec.turn); this.driftRate = statDrift(spec.drift);
    this.mass = 0.7 + spec.mass * 0.2;
    this.rad = 0.72 * spec.scale;
    this.path = this.track.main;
    this.x = this.y = this.z = 0; this.s = this.d = 0;
    this.dir = 0; this.slip = 0; this.v = 0; this.vy = 0; this.vgy = 0; this.kx = this.kz = 0;
    this.steer = 0; this.grounded = true; this.airT = 0;
    this.state = 'run'; this.stateT = 0; this.stateLen = 0;
    this.drift = 0; this.charge = 0; this.level = 0;
    this.boostT = 0; this.boostP = 0; this.flap = false; this.wind = 1.15; this.trick = 0; this.trickT = 0;
    // Road time trials retain their original boost rules for saved ghosts.
    this.bursts = race.mode !== 'trial' || race.track.def.platinum ? [] : null;
    this.kernels = 0; this.item = null; this.itemN = 0; this.roll = 0; this.nextItem = null; this.spare = null; this.spareN = 0; this.trail = false; // held out behind (see items.js)
    this.wet = 0; this.magnet = 0; this.tug = null;
    this.golden = 0; this.shell = 0; this.safe = 0; this.squash = 0; this.roast = 0; this.draft = 0; this.drafting = false; this.scare = 0; this.moveT = 0; this.keen = 1;
    this.over = null; this.tail = false; // who Stilts is vaulting, and whether a Tailwind is blowing here
    this.hoops = 0; this.hoopCount = 0;
    this.total = 0; this.lap = 0; this.rank = i; this.done = false; this.time = 0; this.lapT = 0; this.laps = []; this.wrong = 0;
    this.speedMul = 1; this.g = {}; this.prev = { x: 0, y: 0, z: 0, yaw: 0 };
    this.hopBuf = 0; this.lastSafe = 0; this.wallT = 0; this.hitSpin = 0; this.offT = 0; this.stat = { boosts: 0, hits: 0, drifts: 0, air: 0, moves: 0 };
  }

  get yaw() { return this.dir + this.slip; }
  get busy() { return this.state !== 'run'; }
  // signature moves that change what can happen to you while they last
  tickMove(dt) {
    if (this.moveT <= 0) return;
    this.moveT = Math.max(0, this.moveT - dt);
    if (!this.moveT && this.spec.id === 'tock') this.boost(1.85, 0.43, 'windup');
  }

  get tiny() { return this.moveT > 0 && this.spec.id === 'pip'; }
  get mighty() { return this.moveT > 0 && this.spec.id === 'bertha'; }
  get bouncy() { return this.moveT > 0 && this.spec.id === 'squeaks'; }
  get fluffy() { return this.moveT > 0 && this.spec.id === 'cotton'; }

  place(s, d) {
    const p = this.track.main.pos(s, d);
    this.path = this.track.main; this.s = this.track.main.wrap(s); this.d = d; this.wrong = 0;
    this.x = p.x; this.z = p.z; this.y = this.track.ground(this.path, this.s, d, this.g).y; this.dir = p.yaw; this.lastSafe = this.s;
    this.save();
  }

  save() { const p = this.prev; p.x = this.x; p.y = this.y; p.z = this.z; p.yaw = this.yaw; }
  emit(t, o) { this.race.emit(t, { r: this, ...o }); }

  boost(t, p = 0.34, kind = 'boost') {
    if (this.bursts) {
      if (this.boostT <= 0) this.bursts.length = 0;
      this.bursts.push({ left: t, power: p });
    }
    if (this.boostT <= 0 && this.bursts) this.boostP = 0;
    this.boostT = Math.max(this.boostT, t); this.boostP = Math.max(this.boostP, p);
    this.v = Math.max(this.v, this.top * this.race.pace * 1.08);
    this.stat.boosts++;
    this.emit('boost', { kind, t });
  }

  // A weaker boost can outlast a stronger one without inheriting its power.
  tickBoost(dt) {
    if (!this.bursts) {
      if (this.boostT > 0) this.boostT -= dt;
      return;
    }
    if (this.boostT <= 0) this.bursts.length = 0;
    this.boostT = this.boostP = 0;
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i];
      burst.left -= dt;
      if (burst.left <= 0) this.bursts.splice(i, 1);
      else {
        this.boostT = Math.max(this.boostT, burst.left);
        this.boostP = Math.max(this.boostP, burst.power);
      }
    }
  }

  /** Knock the chicken over. Returns false if something protected them. */
  hit(kind, from, power = 1) {
    if (this.done || this.busy || this.recovery > 0 || this.golden > 0 || this.safe > 0 || this.tiny || this.mighty) return false;
    if (this.bouncy) { this.spring(); return false; }
    if (this.shell > 0) { this.shell = 0; this.safe = 0.9; this.emit('shellbreak'); return false; }
    this.endDrift(false);
    this.boostT = 0; this.trick = 0; this.moveT = 0; this.over = null;
    if (this.trail) spend(this); // dropped
    const glance = kind === 'bump' && !this.race.platinum;
    if (kind === 'squash') { this.squash = 2.4; this.v *= 0.3; this.safe = 2.9; }
    else {
      const recovery = this.race.platinum || kind === 'fox' ? 1.05 : 0.8 + 0.25 * this.race.cls.skill;
      this.state = 'tumble'; this.stateT = 0; this.stateLen = glance ? 0.65 : recovery + 0.3 * power;
      this.hitSpin = (this.i % 2 ? 1 : -1) * (glance ? 1 : 2 + Math.round(power));
      this.vy = glance ? 6 : 6 + 4 * power; this.grounded = false; this.airT = 0; this.v *= glance ? 0.65 : 0.35;
      if (kind === 'roast') this.roast = 5;
    }
    const drop = Math.min(this.kernels, glance ? 1 : 3);
    this.kernels -= drop;
    this.stat.hits++;
    this.emit('hit', { kind, from, drop });
    return true;
  }

  /** Mr. Squeaks turns a hit into a head start. */
  spring() { this.moveT = 0; this.safe = 0.7; this.boost(0.6, 0.24, 'spring'); this.vy = 6; this.grounded = false; this.hopped = false; this.airT = 0; this.emit('spring'); }

  /** Trip over something small: lose speed but stay upright. */
  stumble(mul = 0.45) {
    if (this.golden > 0 || this.safe > 0 || this.tiny || this.mighty) return;
    if (this.bouncy) { this.spring(); return; }
    this.v *= mul; this.safe = 0.8; this.endDrift(false); this.boostT = 0;
    this.emit('stumble');
  }

  respawn() {
    if (this.state === 'respawn') return;
    this.endDrift(false);
    this.over = null; this.lowGravity = false; this.trail = false; this.wrong = 0; this.state = 'respawn'; this.stateT = 0; this.stateLen = 1.7; this.v = 0; this.vy = 0; this.kx = this.kz = 0; this.boostT = 0; this.flap = false; this.trick = 0; this.moveT = 0; this.hatchBoost = false;
    this.kernels = Math.max(0, this.kernels - 2);
    const M = this.track.main; let s = this.lastSafe;
    for (let k = 0; k < RUNUP; k++) if (M.metaAt(s + k).gap) { s += k - RUNUP; break; }
    this.total += M.delta(M.wrap(s), this.track.toMain(this.path, this.s)); // ground covered while falling doesn't count
    this.path = M;
    const p = M.pos(s, 0);
    this.s = M.wrap(s); this.d = 0; this.x = p.x; this.z = p.z; this.dir = p.yaw; this.slip = 0;
    this.y = this.track.ground(this.path, this.s, 0, this.g).y; this.grounded = true; this.squash = 0;
    this.save();
    this.emit('respawn');
  }

  endDrift(reward) {
    if (!this.drift) return;
    const l = this.level, keen = this.keen; // Hard Corner: a longer, stronger boost out of the slide it was used in
    this.drift = 0; this.charge = 0; this.level = 0; this.keen = 1;
    this.emit('driftend', { level: reward ? l : 0 });
    if (!reward || !l) { this.chain = 0; return; }
    this.stat.drifts++;
    let more = 1;
    if (this.race.lively) { this.chain = Math.min(CHAIN.most, (this.chain ?? 0) + 1); this.chainT = CHAIN.time; more += (this.chain - 1) * CHAIN.extra; }
    this.boost(DRIFT_BOOST[l - 1] * keen * more, 0.27 + 0.045 * l + (keen > 1 ? 0.1 : 0), 'drift');
    if (this.chain > 1) this.emit('chain', { n: this.chain });
  }

  step(dt, inp) {
    this.save();
    const R = this.race, T = this.track;
    this.tickMove(dt);
    for (const k of ['safe', 'golden', 'squash', 'roast', 'wallT', 'scare', 'wet', 'magnet', 'hopBuf']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.shell > 0) { this.shell -= dt; if (this.shell <= 0) { this.shell = 0; this.emit('shellend'); } }
    this.stateT += dt;
    this.tickBoost(dt);
    if (inp.hopP) this.hopBuf = 0.14;
    if (this.chainT > 0 && !this.drift && (this.chainT -= dt) <= 0) this.chain = 0;

    if (this.state === 'respawn') {
      // an egg drops in, cracks, and out you get. Tap run as it cracks for a head start.
      if (inp.goP && this.stateT > 1.0 && this.stateT < 1.45) this.hatchBoost = true;
      if (this.stateT >= this.stateLen) { this.state = 'run'; this.safe = 1.6; this.emit('hatched'); if (this.hatchBoost) this.boost(0.8, 0.3, 'hatch'); }
      return;
    }
    const tumbling = this.state === 'tumble';
    if (tumbling && this.stateT >= this.stateLen) { this.state = 'run'; this.safe = Math.max(this.safe, 1.5); this.emit('recover'); }
    const free = !tumbling;

    // ---- steering
    const want = free ? clamp(inp.steer, -1, 1) : 0;
    this.steer += (want - this.steer) * (1 - Math.exp(-dt * (Math.abs(want) > Math.abs(this.steer) ? 11 : 15)));
    const sp = Math.abs(this.v);
    if (this.drift) {
      const into = -this.steer * this.drift;
      this.dir += this.drift * this.driftRate * (0.84 + 0.62 * into) * dt * clamp(sp / 20, 0.5, 1.12);
      this.slip += (this.drift * (0.36 + 0.16 * into) - this.slip) * (1 - Math.exp(-dt * 6.5));
      if (this.grounded) this.charge += dt * (0.86 + 0.42 * Math.max(0, into)) * (0.9 + this.spec.drift * 0.035) * (R.lively ? sparkRate(this) : 1);
      const l = DRIFT_LEVELS.filter((x) => this.charge >= x).length;
      if (l !== this.level) { this.level = l; this.emit('driftlevel', { level: l }); }
      if (!inp.hop) this.endDrift(true);
      else if (sp < 9 || (this.g.off && this.boostT <= 0 && (this.offT += dt) > 0.4)) this.endDrift(false);
    } else {
      const air = this.hopped && inp.hop ? 0.3 : 0.62; // holding hop lines up a slide: don't turn much before it starts
      const rate = this.turn * (sp < 7 ? 1.75 : lerp(1.75, 1, clamp((sp - 7) / 14, 0, 1))) * (this.grounded ? 1 : air) * (this.v < -0.5 ? -1 : 1);
      this.dir -= this.steer * rate * dt * (free ? 1 : 0);
      this.slip += (-this.steer * 0.13 * clamp(sp / 20, 0, 1) - this.slip) * (1 - Math.exp(-dt * 9));
    }

    // ---- speed
    const g = this.g, zone = this.grounded ? g.zone : null;
    let top = this.top * R.pace * this.speedMul * (1 + 0.006 * this.kernels), acc = this.acc;
    if (this.grounded && g.off && this.boostT <= 0 && this.golden <= 0) { top *= 0.56 + this.spec.mass * 0.01; this.offT += dt; } else this.offT = 0;
    if (zone?.t === 'mud' && this.boostT <= 0 && this.golden <= 0) top *= 0.55;
    if (this.boostT > 0) { top *= 1 + this.boostP; acc = 75; }
    if (this.golden > 0) { top *= 1.14; acc *= 1.8; }
    if (this.tail && this.boostT <= 0) { top *= GALE.push; acc *= 1.8; } // a boost already outruns the wind
    if (this.fluffy && !this.grounded) top *= 1.3; // caught by the wind
    if (this.squash > 0) top *= 0.62;
    if (this.scare > 0) top *= 0.7;
    if (this.wet > 0) top *= RAIN.top;
    if (this.tug) top *= MAGNET.top;
    if (this.drift) top *= 0.975;
    if (R.lively && this.drafting) top *= DRAFT.pull;
    if (!free) top = 0;
    const go = free ? inp.go : 0;
    if ((go > 0 || this.boostT > 0) && this.v < top) {
      const t = clamp(this.v / top, 0, 1);
      this.v = Math.min(top, this.v + acc * (this.boostT > 0 ? 1 : (1.12 - 0.82 * t * t) * go) * dt);
    } else if (this.v > top) this.v = Math.max(top, this.v - (tumbling ? 26 : g.off ? 34 : 13) * dt * (1 + (this.v - top) * 0.05));
    else if (inp.brake && free) this.v = Math.max(-7, this.v - (this.v > 0 ? 46 : 16) * dt);
    else if (!go) this.v = this.v > 0 ? Math.max(0, this.v - 11 * dt) : Math.min(0, this.v + 20 * dt);
    if (inp.brake && go > 0 && free && !this.drift) this.v = Math.max(0, this.v - 30 * dt);

    // slippery patches keep you sliding the way you were going
    const grip = zone?.t === 'oil' && this.golden <= 0 ? 1.3 : 60;
    if (this.travel === undefined || grip > 50) this.travel = this.dir;
    else this.travel += wrapPi(this.dir - this.travel) * (1 - Math.exp(-dt * grip));

    // ---- move
    const decay = Math.exp(-dt * 3.4);
    this.kx *= decay; this.kz *= decay;
    this.x += (Math.sin(this.travel) * this.v + this.kx) * dt;
    this.z += (Math.cos(this.travel) * this.v + this.kz) * dt;
    if (zone?.t === 'current') {
      const push = Math.sin(R.time * 1.7) * 6.5 * dt;
      this.x -= this.path.val(this.path.tz, this.s) * push;
      this.z += this.path.val(this.path.tx, this.s) * push;
    }
    const s0 = T.toMain(this.path, this.s), oldPath = this.path;
    T.locate(this);
    this.walls();
    const ds = T.main.delta(T.toMain(this.path, this.s), s0);
    if (Math.abs(ds) < 60 || oldPath !== this.path) this.total += ds;
    if (this.v > 3) { const pp = this.path.val(this.path.tx, this.s) * Math.sin(this.dir) + this.path.val(this.path.tz, this.s) * Math.cos(this.dir); this.wrong = pp < -0.35 ? this.wrong + dt : 0; }

    // ---- up and down
    const y0 = this.y;
    T.ground(this.path, this.s, this.d, g);
    const level = this.path.val(this.path.y, this.s);
    let under = null; // no road here, but there may be scenery: a bank at road level is footing, anything deeper ends the fall
    if (g.y === -Infinity && this.y < level + 2) {
      under = R.below?.(this.x, this.y, this.z) ?? null;
      if (under && !under.water && under.y > level - BANK && Math.abs(this.d) < g.w + g.sh + 2) { g.y = under.y; g.off = !g.meta.gap; under = null; }
    }
    const bump = R.crests.length && g.y > -1e6 ? bumpAt(R, this.path, this.s, this.d) : null;
    if (bump) g.y += bump.y;
    if (this.grounded) {
      const over = this.rising && bump?.b === this.rising && bump.e >= bump.b.len / 2;
      this.rising = bump && bump.e < bump.b.len / 2 ? bump.b : null;
      if (this.rising && this.hopBuf > 0 && this.v > 14) this.hopBuf = 0.14; // pressed on the way up: save it for the top
      if (over && free && this.v > 14 && this.squash <= 0) { // off the top, with a trick if hop was pressed
        this.y = g.y; this.grounded = false; this.airT = 0; this.hopped = false; this.popped = true;
        this.vy = this.path.val(this.path.ty, this.s) * this.v + BUMP.pop;
        this.emit('launch', { bump: true });
        if (this.hopBuf > 0) this.doTrick();
      } else if (g.y < this.y - 0.4) { this.grounded = false; this.airT = 0; this.vy = clamp(this.vgy, -8, 15); if (this.vy > 3.5) { this.emit('launch'); if (this.hopBuf > 0) this.doTrick(); } }
      else {
        this.vgy += (clamp((g.y - this.y) / dt, -14, 16) - this.vgy) * 0.3; this.y = g.y; this.wind = Math.min(1.15, this.wind + dt * 3);
        if (this.hopBuf > 0 && free && this.squash <= 0 && !(this.rising && this.v > 14)) {
          // A normal drift hop peaks at 0.58 m. Give a timed leap at a standing bar
          // enough lift to clear it without changing drift entry elsewhere.
          const hurdle = R.hazards.some(h => h.t === 'hurdle' && !(h.down > R.time) && h.path === this.path &&
            h.s > this.s && h.s - this.s < this.v * 0.48 + 1 && Math.abs(h.d - this.d) < h.r + 1);
          this.hopBuf = 0; this.grounded = false; this.airT = 0; this.vy = (hurdle ? 10.2 : 6.4) + Math.max(0, this.vgy) * 0.9; this.hopped = true; this.emit('hop');
        }
        if (g.zone) this.onZone(g.zone);
      }
      if (g.y > -1e6 && !g.meta.gap && !this.path.id && !g.off) this.lastSafe = this.s;
    }
    if (!this.grounded) {
      this.airT += dt; this.stat.air += dt;
      let G = g.zone?.t === 'lowG' || this.lowGravity ? GRAVITY * 0.48 : GRAVITY;
      this.flap = free && (inp.hop || this.fluffy) && this.airT > (this.hopped ? 0.42 : 0.16) && this.vy < 3.2 && this.wind > 0;
      if (this.flap) { this.wind -= dt; G = 8.5; if (this.vy < -3) this.vy += (-3 - this.vy) * (1 - Math.exp(-dt * 9)); }
      if (inp.hopP && free && !this.hopped && this.airT < 0.45) this.doTrick();
      if (this.trick) this.trickT += dt;
      this.vy -= G * dt; this.y += this.vy * dt;
      if (this.y <= g.y && this.vy <= Math.max(2, this.vgy + 1)) this.land(g, inp, want);
      else if ((under && this.y < under.y - 0.35) || this.y < level - 9 || (g.y === -Infinity && g.meta.water && this.y < level - 2.2)) { this.emit('fall', { water: under?.water || g.meta.water }); this.respawn(); return; }
    } else this.flap = false;
    if (this.y - y0 > 3) this.vy = Math.min(this.vy, 4);
  }

  doTrick() {
    if (this.trick) return;
    this.trick = this.steer > 0.3 ? 2 : this.steer < -0.3 ? 3 : 1; this.trickT = 0; this.hopBuf = 0;
    this.vy += 1.2; this.emit('trick', { n: this.trick });
  }

  land(g, inp, want) {
    this.lowGravity = false; this.over = null;
    const impact = -this.vy;
    this.y = g.y; this.vy = 0; this.vgy = 0; this.grounded = true; this.flap = false;
    this.emit('land', { impact, air: this.airT });
    if (this.trick) { if (this.trickT > 0.16) { if (this.popped) this.boost(...BUMP.boost, 'trick'); else this.boost(0.75, 0.3, 'trick'); } this.trick = 0; }
    this.popped = false;
    if (inp.hop && this.state === 'run' && !this.drift && Math.abs(want) > 0.25 && this.v > 12 && !g.off && this.squash <= 0) {
      this.drift = want > 0 ? -1 : 1; this.charge = 0; this.level = 0; this.offT = 0; this.emit('drift');
    }
    this.hopped = false; this.airT = 0;
  }

  onZone(z) {
    if (z.delivery && this.mail) {
      this.mail = false;
      this.boost(2.6, 0.43, 'delivery');
      this.emit('prize', { kind: 'delivery' });
    } else if (z.t === 'boost' || z.boost) {
      if (this.boostT < 0.55) this.boost(z.padTime ?? 0.95, 0.38, 'pad');
    }
    else if (z.t === 'cup' && this.v > 0) {
      this.endDrift(false);
      this.place(this.s + z.skip, 0);
      this.total += z.skip;
      this.boost(0.85, 0.34, 'pad');
      this.emit('putt');
    }
    else if (z.t === 'bounce') { this.lowGravity = !!z.lowG; this.grounded = false; this.airT = 0; this.hopped = false; this.vy = z.h || 17; this.v = Math.max(this.v, 24); this.emit('bounce', { z }); }
  }

  walls() {
    const p = this.path, lim = p.val(p.w, this.s) + p.val(p.sh, this.s) - this.rad * 0.8;
    if (Math.abs(this.d) <= lim) return;
    const m = p.metaAt(this.s), side = Math.sign(this.d);
    if ((side > 0 ? m.r : m.l) === 'fall' || m.gap) return;
    if (this.track.openAt(p, this.s, this.x, this.z)) return;
    const q = p.pos(this.s, side * lim, this.race._p);
    const nx = -q.tz * side, nz = q.tx * side; // points into the wall
    this.x -= nx * (Math.abs(this.d) - lim); this.z -= nz * (Math.abs(this.d) - lim); this.d = side * lim;
    const into = (Math.sin(this.dir) * nx + Math.cos(this.dir) * nz) * this.v + this.kx * nx + this.kz * nz;
    if (into > 0.5) {
      const ang = clamp(into / Math.max(6, this.v), 0, 1);
      if (this.wallT <= 0 && into > 5) { this.emit('wall', { into }); this.wallT = 0.3; }
      this.v *= 1 - ang * 0.5;
      // glance along the wall instead of sticking to it
      const along = Math.atan2(q.tx, q.tz), fwd = Math.abs(wrapPi(this.dir - along)) < Math.PI / 2 ? along : along + Math.PI;
      this.dir += wrapPi(fwd - this.dir) * Math.min(1, 0.10 + ang * 0.25);
      this.kx -= nx * into * 0.55; this.kz -= nz * into * 0.55;
      if (ang > 0.55) this.endDrift(false);
    }
  }
}
