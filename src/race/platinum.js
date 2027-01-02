import { clamp, lerp } from './path.js';
import { full, pocket } from './items.js';
import { useMove, blow, breathe, kick, kickable, taxable, vaultable, MOVES } from './moves.js';
import { GALE, statTop } from './racer.js';
import {
  gust,
  ARC,
  LEG,
  CHUTE,
  FLIGHT,
  BUMPERS,
  gridSpot,
  KICKERS,
  ARM_ZONE,
  paddleLine,
  EDGE,
  bend,
  weave,
  altitude,
  nest,
  tide,
  layoutFor,
  obstacleD,
  obstacleH,
} from '../tracks/platinum.js';

const pull = (x, target, rate, dt) => lerp(x, target, 1 - Math.exp(-rate * dt));
const items = ['shell', 'pepper', 'crow', 'pepper3', 'golden'];
// Some moves need somebody in the right place. The rest are always worth it.
const ripe = {
  lucky: (R, r) => R.racers.some((q) => q.total > r.total && q.total - r.total < 12 && Math.abs(q.d - r.d) < 4),
  tock: (R, r) => r.boostT < 1,
  dottie: (R, r) => R.racers.some((q) => q.total > r.total && q.total - r.total < 24),
  houdini: (R, r) => r.item && !full(r),
  stilts: vaultable,
  clomp: kickable,
  duchess: (R, r) => !full(r) && taxable(R, r),
};
// Top speeds for races here. On the road slower birds win time back in corners
// and slides, but these courses have none, so the speeds sit closer together.
// Allow for the time gained by protective moves and boosts in a full field.
// Time trials keep every bird's own speed. Check changes with tools/test-fair.mjs.
const RACE_TOP = { ace: 3.6, marigold: 3.3, scorch: 3.8, pip: 2.1, disco: 3.8, bertha: 3.4, cotton: 1.8, squeaks: 3.3, stilts: 3, clomp: 2.8, duchess: 2.2, vane: 3.5, lucky: 3.3, tock: 2.9, dottie: 3.2, houdini: 3.1 };
// Decide once per approach, independent of frame rate and item RNG. Less
// experienced rivals take the safe line more often and still race for rings.
// How hard a bend on the moons throws a bird to the outside, in metres a second.
const thrown = (r, turn = weave(r.s)) => -clamp(turn.k * 7.5, -0.24, 0.24) * r.v * (r.grounded ? 0.85 : 0.4);

function attempts(r, index, chance) {
  return (r.ai.wobble + r.lap * 0.37 + index * 0.618) % 1 < chance;
}
// Bumpers never move, so finishers can treat them like any other obstacle.
const posts = BUMPERS.map(([d, s]) => ({ d, s, size: 2.4 }));
function note(r, text) {
  r.emit('skill', { text });
}

export class Platinum {
  constructor(race) {
    this.race = race;
    this.id = race.track.def.id;
    this.pin = this.id === 'multibawk';
    // How much each piece of corn speeds you up. Corn is everywhere here, so in
    // races it is worth half as much: saving it used to beat every bird's move.
    this.corn = race.useMoves ? 0.003 : 0.006;
    Object.assign(this, layoutFor(this.id));
    if (!race.useItems) this.loot = this.loot.filter((o) => o.kind !== 'box');
    this.loot.forEach((o) => {
      o.ready = [];
    });
    race.racers.forEach((r, i) => {
      r.path = race.track.main;
      if (race.useMoves) r.top = statTop(RACE_TOP[r.spec.id]);
      r.lap = 1;
      // Everyone lines up behind the line. A time trial starts on it, as saved times did.
      const at = race.racers.length === 1 ? { s: 0, d: 0 } : gridSpot(i);
      r.s = r.total = r.z = at.s;
      r.d = at.d;
      r.x = -r.d;
      r.y = r.dx = r.lit = r.lamps = r.streak = r.recovery = r.skillT = 0;
      if (this.pin) {
        r.nextPaddle = 0;
        r.armed = false;
        r.kickT = 0;
      }
      r.grounded = this.id === 'orbit' || this.pin;
      r.save();
    });
  }

  describe(r) {
    const time = this.race.time;
    const s = this.id === 'fall' ? r.total : r.s;
    const info = {
      hint: this.hint(r),
      laps: this.race.laps,
      splits: r.laps,
      toLine: Math.max(0, r.track.len - r.s),
      left: Math.max(0, this.race.laps * r.track.len - r.total),
      coordinates: 'd right, h up, s forward',
      d: r.d,
      h: r.y,
      s,
      boost: r.boostT,
      item: r.item,
      state: r.state,
    };
    if (this.pin) return { ...info, bumpers: BUMPERS, lit: r.lit, launches: KICKERS, armed: r.armed };
    return {
      ...info,
      chute: r.chute,
      jet: r.jet,
      tide: r.current,
      nest: this.id === 'fall' && r.lap === this.race.laps ? nest(time) : undefined,
      gates: this.gates.filter((g) => g.s > s).slice(0, 2),
      threats: this.obstacles.filter((o) => o.s > s && o.s < s + 90).map((o) => [o.kind, o.s, obstacleD(o, time), obstacleH(o, time)]),
      loot: this.loot.filter((o) => o.s > s && o.s < s + 45).map((o) => [o.kind, o.s, o.d, o.h]),
    };
  }

  hint(r) {
    if (this.pin) {
      const distance = KICKERS[r.nextPaddle] - r.s;
      return [
        Math.min(this.race.laps, r.lap) + '/' + this.race.laps,
        distance <= ARM_ZONE && r.grounded
          ? (r.armed ? 'Power launch ready!' : 'Tap Hop · Power up!')
          : distance < 84
            ? 'Hop on the stripes'
            : r.s > KICKERS.at(-1)
              ? (r.lap === this.race.laps ? 'Finish straight!' : 'Cross the line!')
              : 'Hit bumpers · ' + r.lamps + ' lit',
      ];
    }
    if (this.id === 'reef') {
      // Give the player half a second to start crossing to the other depth.
      const high = tide(this.race.time + 0.5) > 0;
      const turning = high !== (tide(this.race.time - 0.5) > 0);
      const riding = !turning && r.current > 0.25;
      const direction = high ? '↑ ' : '↓ ';
      const depth = high ? 'high' : 'low';
      const status = (turning ? 'Switching ' : riding ? 'Riding ' : 'Current ') + depth;
      const action = high ? 'Release Hop' : 'Hold Hop';
      return [
        Math.min(100, Math.max(0, Math.floor((r.s / this.race.track.len) * 100))) + '%',
        direction + status + ' · ' + action + (riding ? '' : high ? ' to rise' : ' to dive'),
      ];
    }
    if (this.id === 'fall') {
      const left = FLIGHT - r.total;
      if (r.recovery > 0)
        return ['0 m', r.rescue ? 'Lifebuoy inbound!' : r.d > nest(this.race.time) ? '← Run to the nest' : 'Run to the nest →'];
      const wind = gust(r.s);
      const hint = r.chute
        ? 'Steer into the nest'
        : left <= CHUTE
          ? 'Tap Hop · Pull chute!'
          : left < 240
            ? 'Chute unlocks at 115 m'
            : Math.abs(wind) > 3.2
              ? (wind > 0 ? 'Wind →' : '← Wind') + ' · Bank to steer'
              : r.flap
                ? 'Release Hop · Dive'
                : 'Hold Hop · Lift';
      return [Math.ceil(Math.max(0, altitude(r.total) + r.y)) + ' m', hint];
    }
    const u = r.s % LEG;
    return [
      clamp(Math.floor(r.s / LEG) + 1, 1, 3) + '/3',
      u >= ARC
        ? r.jet
          ? 'Tap Hop · Fire jets'
          : u < 239 && r.sling
            ? 'Pink ring · Recharge jets'
            : 'Steer through the rings'
        : u >= ARC - 35
          ? 'Hop now!'
          : ['Relay Base', 'Ember Ridge', 'Crystal Peak'][clamp(Math.floor(r.s / LEG), 0, 2)] + ' · Hop on stripes',
    ];
  }

  driver(r) {
    const R = this.race,
      sk = r.ai.skill,
      t = R.time,
      s = this.id === 'fall' ? r.total : r.s;
    const error = (1 - sk) * Math.sin(t * 2.4 + r.ai.wobble);
    const c = {
      go: 1,
      steer: 0,
      brake: 0,
      hop: false,
      hopP: false,
      item: t > 3.25 && r.item && (r.item !== 'pepper3' || r.boostT < 0.12),
      move: t > 3.3 + r.i * 0.12 && R.useMoves && r.kernels >= MOVES[r.spec.id].corn && r.moveT <= 0 &&
        (!ripe[r.spec.id] || !!ripe[r.spec.id](R, r)),
    };
    if (c.move && r.spec.id === 'houdini') c.item = false; // copy before using the last charge
    if (this.pin) {
      const i = BUMPERS.findIndex(([, s0]) => s0 > s + 3);
      const target = BUMPERS[i];
      const lane = target && target[1] - s < 47 && attempts(r, i, 0.04 + 0.92 * sk)
        ? target[0] + (r.i % 2 ? 1.4 : -1.4)
        : r.path.val(r.path.line, s + 8) * 0.8;
      c.steer = clamp((lane - r.d - r.dx * 0.19 + 6 * error) * 0.36, -1, 1);
      c.hopP = r.grounded && !r.armed && KICKERS[r.nextPaddle] - s < 14 + error * 12 &&
        attempts(r, r.nextPaddle + BUMPERS.length, 0.3 + 0.7 * sk);
      return c;
    }
    const next = this.gates.find((g) => g.s > s + 2 && (g.high === undefined || g.high === !!r.sling));
    let d = (next?.d ?? 0) + error * 4 + r.ai.bias * 0.5;
    if (this.id === 'orbit') {
      const local = s % LEG;
      // Hug the inside of the bend, but step round a rock that stands there.
      if (local < 138) d = this.dodge(r, clamp(weave(s + 9).k * 260, -7, 7) + error * 5, 22 + sk * 18);
      else d = this.dodge(r, d + error * 3, 22 + sk * 18);
      const launch = attempts(r, Math.floor(s / LEG), 0.18 + sk * 0.87);
      c.hopP = (launch && local > 154 + (1 - sk) * 20 + r.ai.bias * 3 && local < ARC && r.grounded) ||
        (local > (sk > 0.78 && r.sling ? 210 : 244) && r.jet);
    } else if (this.id === 'reef') {
      const depth = Math.sign(tide(t + sk * 0.55));
      const near = next && next.s - s < 27 + sk * 20 && Math.sign(next.h) === depth;
      // Follow the tide between gates and cut inside the jellyfish after each ring.
      if (!near) d = error * 4 + r.ai.bias;
      c.hop = r.y + r.vy * 0.15 > (near ? next.h : depth * 5) + error * 4;
    } else {
      if (FLIGHT - s < 142) {
        d = nest(t + Math.min(0.5, (FLIGHT - s) / 22)) + error * 4;
        c.hopP = FLIGHT - s < 36 + r.i * 2 + error * 15 && !r.chute;
      } else {
        d += error * 3;
        c.hop = r.y + r.vy * 0.3 < (next?.h ?? 0) + error * 3.5;
      }
    }
    c.steer = clamp((d - r.d - r.dx * 0.14) * 0.48 - (this.id === 'orbit' ? thrown(r) / 16 : 0), -1, 1);
    return c;
  }

  step(dt, inputs) {
    const R = this.race;
    R.time += dt;
    R.rubber();
    blow(R, dt);
    for (const r of R.racers) {
      if (r.done) {
        this.rest(r, dt);
        continue;
      }
      const c = (r.human !== null && inputs[r.human]) || this.driver(r);
      r.save();
      r.time += dt;
      r.lapT += dt;
      this.wearOff(r, dt);
      if (r.roll > 0 && (r.roll -= dt) <= 0) pocket(r);
      if (c.item) R.useItem(r, c.back);
      if (c.move && R.useMoves) useMove(R, r);
      if (r.moveT > 0 && r.spec.id === 'scorch') breathe(R, r);
      if (r.moveT > 0 && r.spec.id === 'clomp') kick(R, r);
      r.steer = r.busy ? 0 : c.steer || 0;
      this.fly(r, c, dt);
      // Only s wraps. The flight, race order and ghost use continuous distance.
      r.total = r.z = (r.lap - 1) * R.track.len + r.s;
      this.collect(r);
      if (r.s >= R.track.len) {
        R.lapCheck(r);
        if (!r.done) {
          r.s -= R.track.len;
          if (this.pin) {
            r.lit = r.lamps = r.nextPaddle = 0;
            r.bounce = r.flip = null;
            r.armed = false;
          }
        }
      }
    }
    this.contacts();
    R.rank();
  }

  wearOff(r, dt) {
    r.tickMove(dt);
    for (const key of ['golden', 'shell', 'safe', 'scare', 'roast', 'squash', 'skillT']) r[key] = Math.max(0, r[key] - dt);
    r.tickBoost(dt);
    if (r.busy && (r.stateT += dt) >= r.stateLen) {
      r.state = 'run';
      r.safe = Math.max(r.safe, 1.3);
    }
  }

  // Past the line nothing counts any more, but a tumble still ends and gold
  // and helmets still wear off while everyone waits for the results. On the
  // loops each bird carries on round the course, as it would on the road.
  rest(r, dt) {
    r.save();
    this.wearOff(r, dt);
    if (this.id === 'fall') {
      if (r.estimated && r.down === undefined) this.descend(r, dt);
      return;
    }
    const place = r.place_ - 1, orbit = this.id === 'orbit';
    r.v = pull(r.v, r.busy ? 9 : 25, 1.5, dt);
    r.z += r.v * dt;
    r.s = r.z % this.race.track.len;
    // Three lanes, so birds that finish together don't run through each other.
    const lane = this.dodge(r, [0, -3.4, 3.4][place % 3], 34);
    r.dx = pull(r.dx, clamp((lane - r.d) * 1.9, -9, 9), 6, dt);
    r.d += r.dx * dt;
    r.x = -r.d;
    r.dir = this.pin ? -Math.atan2(r.dx, Math.max(18, r.v)) : -r.dx * 0.027;
    r.steer = 0;
    const flying = orbit && r.s % LEG >= ARC;
    r.y = pull(r.y, flying ? 0.8 : this.id === 'reef' ? 0.6 * Math.sin(r.time + r.z * 0.05) : 0, 4, dt);
    r.vy = 0;
    r.flap = flying;
    r.grounded = this.pin || (orbit && !flying && r.y < 0.2);
  }

  /** Still in the air when the results came up, so carry on down and land when the table says. */
  descend(r, dt) {
    const R = this.race, left = FLIGHT - r.z;
    if (r.recovery > 0) this.recover(r, 0, dt);
    else {
      r.z += Math.min(left, (left * dt) / Math.max(dt, r.time - R.time));
      r.s = r.z - (R.laps - 1) * r.track.len;
      if (!r.chute && left < 70) {
        r.chute = true;
        r.opened = left;
      }
      r.flap = false;
      r.y = pull(r.y, 0, 2, dt);
      r.dx = pull(r.dx, left < CHUTE ? clamp((nest(r.time) - r.d) * 1.6, -9, 9) : 0, 5, dt);
      r.d += r.dx * dt;
      r.x = -r.d;
      r.dir = -r.dx * 0.027;
    }
    if (r.recovery > 0 || FLIGHT - r.z > 0.2) return;
    r.z = FLIGHT;
    r.down = R.time;
  }

  /** Missed the nest: walk there, or be fished out of the sea first. */
  recover(r, steer, dt) {
    const target = nest(this.race.time);
    r.recovery -= dt;
    const u = 1 - r.recovery / r.landingTime;
    const progress = r.rescue ? clamp((u - 0.16) * 1.25, 0, 1) : u;
    r.d = target + r.miss * (1 - progress);
    r.v = r.rescue ? 0 : 6;
    if (!r.rescue && Math.sign(steer) === -Math.sign(r.miss)) r.recovery -= dt * 0.63;
    r.dir = r.rescue ? Math.PI : (Math.sign(r.miss) * Math.PI) / 2;
    r.x = -r.d;
    if (r.recovery > 0) return;
    r.recovery = 0;
    r.s = this.race.track.len;
    r.x = -(r.d = target);
  }

  /** Shift a lane just far enough to miss whatever stands in the next stretch. */
  dodge(r, lane, reach) {
    for (const o of this.pin ? posts : this.obstacles) {
      const gap = this.delta(o.s, this.id === 'fall' ? r.total : r.s);
      if (gap < -2 || gap > reach) continue;
      const at = o.sway ? obstacleD(o, this.race.time + gap / Math.max(12, r.v)) : o.d, room = o.size + 1.5;
      // Pass on the side the bird is already on. Changing its mind late is how it would crash.
      let side = Math.sign(r.d - at) || 1;
      if (Math.abs(at + side * room) > 9.2) side = -side;
      if ((lane - at) * side < room) lane = at + side * room;
    }
    return clamp(lane, -8.5, 8.5);
  }

  fly(r, c, dt) {
    const R = this.race,
      water = this.id === 'reef',
      sky = this.id === 'fall',
      offset = sky ? (r.lap - 1) * R.track.len : 0,
      left = FLIGHT - (offset + r.s);
    const steering = 0.85 + r.spec.turn * 0.055;
    let speed = r.top * R.pace * r.speedMul * (1 + r.kernels * this.corn);
    let lateral = 14,
      limit = 10;
    if (this.pin) {
      limit = EDGE;
      lateral = 18;
      speed *= c.go ? 1.18 : 0.82;
      r.kickT = Math.max(0, r.kickT - dt);
      if (c.hopP && r.grounded && !r.busy) {
        // Bank the button press. Only contact with the paddle launches a ball.
        if (KICKERS[r.nextPaddle] - r.s <= ARM_ZONE) r.armed = true;
        else {
          r.grounded = false;
          r.vy = 7.6;
          r.emit('hop');
        }
      }
      r.vy -= 26 * dt;
      r.y = Math.max(0, r.y + r.vy * dt);
      if (!r.y) {
        if (!r.grounded) r.emit('land', { impact: -r.vy });
        r.grounded = true;
        r.vy = 0;
      }
    } else if (sky) {
      limit = 14;
      if (r.recovery > 0) {
        this.recover(r, c.steer, dt);
        return;
      }
      if (!r.chute && left <= CHUTE && c.hopP) {
        r.chute = true;
        r.opened = left;
        r.emit('launch');
        note(r, left < 18 ? 'Brace for impact!' : 'Chute open!');
      }
      r.flap = !r.chute && left > CHUTE && c.hop;
      // The wingsuit trades descent speed for lift. Blend back to the landing
      // line during the pull-over so altitude and the chute prompt agree.
      const glide = clamp((left - CHUTE - 20) / 95, 0, 1);
      r.vy = pull(r.vy, glide * (r.flap ? 10.5 : -8), 4.6, dt);
      r.y = clamp(r.y + r.vy * dt, -6 * glide, 7 * glide);
      if (Math.abs(r.y) >= (r.y < 0 ? 6 : 7) * glide) r.vy = 0;
      // Carry speed under canopy, then flare close to the deck. Pulling
      // when the prompt appears should always beat skipping the chute.
      const canopy = 0.62 + 0.5 * clamp((left - 8) / 34, 0, 1);
      speed *= r.chute ? canopy : r.flap ? 1.14 : c.go ? 1.51 : 1.24;
      lateral = r.chute ? 18 : r.flap ? 24 : 18;
      if (left < CHUTE && !r.chute) lateral = 5;
    } else if (water) {
      const flow = tide(R.time);
      const target = c.hop ? -11 : 9;
      r.vy = pull(r.vy, target, 5, dt);
      r.y = clamp(r.y + r.vy * dt, -6.5, 6.5);
      if (Math.abs(r.y) >= 6.5) r.vy = 0;
      const current = clamp(r.y / 3.5, -1, 1) * flow;
      r.current = current;
      if (Math.abs(flow) < 0.26 && Math.abs(r.y) < 3.75) r.switched = true;
      if (current > 0.7 && r.switched && r.skillT <= 0) {
        r.boost(0.75, 0.26, 'pad');
        r.skillT = 3;
        note(r, 'Tide rider!');
      }
      if (current > 0.7) r.switched = false;
      if (current < -0.42) r.switched = false;
      speed *= (c.go ? 1.17 : 0.82) + 0.36 * current;
      r.flap = !!c.hop;
    } else {
      const local = r.s % LEG;
      if (c.hopP && r.grounded && !r.busy) {
        r.vy = 11;
        r.grounded = false;
        r.emit('hop');
        if (local >= ARC - 35 && local < ARC) {
          r.sling = true;
          r.boost(1.55, 0.5, 'pad');
          note(r, 'Slingshot!');
        }
      }
      if (local >= ARC) {
        if (!r.transfer) {
          r.transfer = r.jet = true;
          r.grounded = false;
          r.emit('launch');
        }
        if (c.hopP && r.jet) {
          r.jet = false;
          r.dx += r.steer * 14;
          r.boost(1.35, 0.62, 'jet');
          note(r, 'Jet burst!');
        }
        // A timed launch crests above the normal gate, then converges
        // with the low route before the next gravity field takes hold.
        const arc = Math.sin(Math.PI * clamp((local - ARC) / 120, 0, 1));
        r.y = pull(r.y, 0.5 + (r.sling ? 9.6 * arc : 0), 6, dt);
        r.vy = 0;
        lateral = r.jet ? 10 : 15;
        speed *= 1.18;
      } else {
        if (r.transfer) {
          r.transfer = r.jet = r.sling = false;
          r.vy = -3;
        }
        r.vy -= 24 * dt;
        r.y = Math.max(0, r.y + r.vy * dt);
        if (!r.y) {
          if (!r.grounded) r.emit('land', { impact: -r.vy });
          r.vy = 0;
          r.grounded = true;
        }
        speed *= c.go ? 1 : 0.46;
      }
    }
    if (c.brake) speed *= 0.6;
    if (r.busy || r.scare > 0) speed *= 0.43;
    else speed *= 1 + Math.max(r.golden > 0 ? 0.47 : 0, r.boostT > 0 ? r.boostP : 0, r.tail ? GALE.push - 1 : 0);
    r.v = pull(r.v, speed, sky && r.chute ? 4.6 : 2.4 + r.spec.acc * 0.25, dt);
    // Even a last-second pepper must not turn a safe pull into a crash.
    if (sky && r.chute) r.v = Math.min(r.v, 20 + left);
    r.dx = pull(r.dx, r.steer * lateral * steering, water ? 4.8 : r.kickT > 0 ? 4.6 : 7, dt);
    const turn = this.id === 'orbit' ? weave(r.s) : null;
    const drift = sky ? gust(r.s) : this.pin ? -bend(r.s) * r.v * 0.81 : turn ? thrown(r, turn) : 0;
    r.d = clamp(r.d + (r.dx - r.kx + drift) * dt, -limit, limit);
    if (this.pin && Math.abs(r.d) >= limit && r.dx * r.d > 0) {
      if (Math.abs(r.dx) > 5) {
        r.v *= r.kickT > 0 ? 0.98 : 0.84;
        r.emit('wall', { into: Math.abs(r.dx) });
      }
      r.dx *= -0.83;
    }
    r.dir = this.pin ? -Math.atan2(r.dx, Math.max(18, r.v)) : -r.dx * 0.027;
    r.kx *= 1 - dt * 4;
    const prev = r.s;
    // The inside of a hairpin is shorter. The bank pulls a fast ball wide
    // unless the driver steers in, making the racing line matter.
    const radiusFactor = this.pin ? clamp(1 + r.d * r.path.val(r.path.k, r.s), 0.72, 1.35) : turn ? turn.stretch * clamp(1 - r.d * turn.k, 0.72, 1.35) : 1;
    r.s += (r.v * dt) / radiusFactor;
    const along = offset + r.s;
    r.x = -r.d;
    if (this.pin) {
      this.ricochet(r);
      const k = r.nextPaddle;
      if (k < KICKERS.length && r.s >= paddleLine(KICKERS[k], r.d)) {
        if (r.grounded && !r.busy) this.flip(r, k);
        r.nextPaddle++;
        r.armed = false;
      }
    }
    for (const g of this.gates)
      if (prev + offset < g.s && along >= g.s) {
        if (g.high !== undefined && g.high !== !!r.sling) continue;
        if (Math.hypot(r.d - g.d, r.y + (this.id === 'orbit' ? 0.85 : 0) - g.h) <= g.size && !r.busy) {
          r.streak++;
          r.kernels = Math.min(10, r.kernels + 1);
          if (g.high && !r.jet) r.jet = true;
          r.boost(g.high ? 1.85 : water ? 1.45 : 1.15, 0.28 + Math.min(3, r.streak) * 0.085, 'pad');
          r.emit('ring', { streak: r.streak, high: !!g.high });
          note(r, g.high ? 'High orbit!' : r.streak > 1 ? 'Ring chain ×' + r.streak : 'Gold ring!');
        } else r.streak = 0;
      }
    for (const o of this.obstacles) {
      if (Math.abs(o.s - along) > o.size + 1 || r.busy || r.fluffy) continue;
      const d = r.d - obstacleD(o, R.time);
      if (Math.hypot(o.s - along, d, r.y + (sky || water ? 0 : 1) - obstacleH(o, R.time)) < o.size + 0.57) {
        if (r.hit('swat', o, 0.7)) {
          r.kx = -Math.sign(d) * 10;
          r.streak = 0;
        }
      }
    }
    if (sky && along >= FLIGHT) {
      const miss = Math.abs(r.d - nest(R.time));
      if (miss > 3.4 || !r.chute || r.v > 26 || r.opened < 18) {
        const hard = !r.chute || r.v > 26 || r.opened < 18;
        r.recovery = miss > 9 || !r.chute ? 3.5 : hard ? 2.6 : 1.65;
        r.rescue = miss > 9;
        r.landingTime = r.recovery;
        r.miss = r.d - nest(R.time);
        r.s = Math.max(prev, R.track.len - 0.1);
        r.grounded = true;
        r.v = 0;
        note(r, miss > 9 ? 'Lifebuoy rescue!' : hard ? 'Hard landing!' : 'Waddle to the nest!');
        r.emit('land', { impact: 20 });
      }
    }
  }

  collect(r) {
    if (r.busy) return;
    const R = this.race, s = this.id === 'fall' ? r.total : r.s;
    for (const o of this.loot) {
      if (o.ready[r.i] > R.time || Math.abs(o.s - s) > 2 || Math.hypot(r.d - o.d, r.y - o.h) > 2.4) continue;
      if (o.kind === 'box') {
        if (full(r)) continue;
        r.nextItem = items[Math.floor(R.rnd() * (r.rank < 3 ? 3 : items.length))];
        r.roll = 0.95;
        r.emit('box', { b: o });
      } else {
        r.kernels = Math.min(10, r.kernels + 1);
        r.emit('corn', { b: o });
      }
      o.ready[r.i] = R.time + 5;
    }
  }

  flip(r, kicker) {
    const power = r.armed;
    // The two flippers push toward the middle. Steer to aim the exit.
    const inward = clamp(-r.d / 4, -1, 1);
    r.dx = inward * (power ? 29 : 21) + r.steer * 13;
    r.kickT = 0.28;
    r.grounded = false;
    r.y = 0.55;
    r.vy = power ? 15.4 : 9.4;
    r.boost(power ? 1.72 : 0.7, power ? 0.74 : 0.36, 'pad');
    r.v = Math.max(r.v, r.top * this.race.pace * (power ? 2.52 : 1.94));
    r.flip = { kicker, power, time: this.race.time };
    r.emit('launch', { kicker, power });
    note(r, power ? 'Power launch!' : 'Paddle pop!');
  }

  ricochet(r) {
    for (let i = 0; i < BUMPERS.length; i++) {
      const [d, s] = BUMPERS[i];
      if (r.lit & (1 << i) || r.y > 2.5 || Math.hypot(d - r.d, s - r.s) > 3.22) continue;
      r.lit |= 1 << i;
      r.lamps++;
      r.kernels = Math.min(10, r.kernels + 1);
      const away = Math.abs(r.d - d) < 0.5 ? -Math.sign(d) : Math.sign(r.d - d);
      r.dx = (46 + Math.min(8, Math.abs(r.dx) * 0.35)) * away;
      r.kickT = 0.24;
      r.bounce = { index: i, time: this.race.time };
      r.boost(1.14, 0.5, 'pad');
      r.v = Math.max(r.v, r.top * this.race.pace * 1.98);
      r.emit('lamp', { index: i });
      note(r, r.lamps > 1 ? 'Ricochet ×' + r.lamps : 'Ricochet!');
    }
  }

  // Neighbours can straddle the stripe. The flight passes over the same
  // point at different altitudes, so only its full distance is meaningful.
  delta(a, b) {
    const d = a - b, length = this.race.track.len;
    return this.id === 'fall' ? d : d - length * Math.round(d / length);
  }

  contacts() {
    const R = this.race;
    for (const a of R.racers)
      for (const b of R.racers) {
        if (a.i >= b.i || a.done || b.done || a.tiny || b.tiny || a.recovery || b.recovery) continue;
        const dx = a.d - b.d,
          dz = this.delta(a.z, b.z),
          dist = Math.hypot(dx, dz, a.y - b.y);
        if (dist > (this.pin ? 2.3 : 1.65) || (!this.pin && dist < 0.0001)) continue;
        if (a.mighty || a.golden) b.hit('bump', a, 0.6);
        if (b.mighty || b.golden) a.hit('bump', b, 0.6);
        if (this.pin) {
          const side = Math.sign(dx) || 1;
          // Let a faster ball pass to one side without driving through another
          // shell or pushing it over the finish line. Give way near a rail.
          const gap = Math.sqrt(Math.max(0, 2.3 ** 2 - dz ** 2 - (a.y - b.y) ** 2));
          const shift = Math.max(0, gap - Math.abs(dx));
          const share = clamp(shift * b.mass / (a.mass + b.mass), shift - EDGE - side * b.d, EDGE - side * a.d);
          a.d += side * share;
          b.d -= side * (shift - share);
          a.x = -a.d;
          b.x = -b.d;
          const impulse = Math.max(0, (b.dx - a.dx) * side) * 1.55 + shift * 0.35;
          const fraction = shift > 0 ? share / shift : b.mass / (a.mass + b.mass);
          a.dx += side * impulse * fraction;
          b.dx -= side * impulse * (1 - fraction);
        } else {
          a.kx -= Math.sign(dx || 1) * 0.3 * b.mass;
          b.kx += Math.sign(dx || 1) * 0.3 * a.mass;
        }
        if ((a.bumpT ?? -1) < R.time - 0.4) {
          a.bumpT = b.bumpT = R.time;
          a.emit('bump', { o: b, c: 8 });
        }
      }
  }
}
