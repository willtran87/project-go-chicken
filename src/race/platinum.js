import { clamp, lerp } from './path.js';
import { useMove, breathe, MOVES } from './moves.js';
import { gust, ARC, LEG, CHUTE, BUMPERS, BOARD, EDGE, nest, tide, layoutFor, obstacleD, obstacleH } from '../tracks/platinum.js';

const pull = (x, target, rate, dt) => lerp(x, target, 1 - Math.exp(-rate * dt));
const items = ['shell', 'pepper', 'crow', 'pepper3', 'golden'];
const shotSpeed = 38,
  gravity = 17;
const drag = 0.32,
  travel = (t) => (1 - Math.exp(-drag * t)) / drag;
export const shotX = (r) => r.aim * 38;
export const shotAt = (r, t) => [r.d + shotX(r) * travel(t), 4 + shotSpeed * t - (gravity * t * t) / 2];
export const targetFor = (r) => {
  let best = [0, BOARD],
    distance = Infinity;
  BUMPERS.forEach(([x, z], i) => {
    const cost = Math.abs(x - r.d) + (i === 2 ? 5 : 0);
    if (!(r.lit & (1 << i)) && cost < distance) {
      best = [x, z];
      distance = cost;
    }
  });
  return best;
};
function aimFor(r, x, z) {
  const t = (shotSpeed - Math.sqrt(shotSpeed ** 2 - 2 * gravity * (z - 4))) / gravity;
  return clamp((x - r.d) / (38 * travel(t)), -1, 1);
}
// Reserve a resting spot on a flipper. Prefer the inside slots so the
// opposite bumper stays within reach, without stacking balls at the centre.
function returnSlot(r) {
  if (r.race.racers.length === 1) return 0;
  const side = r.d < 0 ? -1 : 1;
  for (let i = 0; i < 4; i++) {
    for (const sign of [side, -side]) {
      const d = sign * (i + 0.5) * 3.7;
      if (!r.race.racers.some((q) => q !== r && q.caught && q.slot === d)) return d;
    }
  }
  return 0;
}
function cradle(r) {
  r.caught = true;
  r.catchT = 0;
  r.z = 4;
  r.d = clamp(r.d, -14, 14);
  r.slot = r.shots ? returnSlot(r) : r.d;
  r.x = -r.d;
  r.dx = r.dz = 0;
  r.held = false;
  r.aim = r.human === null || !r.shots ? aimFor(r, ...targetFor(r)) * 0.72 : 0;
  if (r.lamps === 3 && ++r.finalTries >= 3) {
    r.safeShot = true;
    note(r, 'Clear shot!');
  }
}
function note(r, text) {
  r.emit('skill', { text });
}

export class Platinum {
  constructor(race) {
    this.race = race;
    this.id = race.track.def.id;
    this.pin = this.id === 'multibawk';
    Object.assign(this, layoutFor(this.id));
    if (!race.useItems) this.loot = this.loot.filter((o) => o.kind !== 'box');
    this.loot.forEach((o) => {
      o.ready = [];
    });
    race.racers.forEach((r, i) => {
      r.path = race.track.main;
      r.lap = 1;
      r.s = r.total = r.z = this.pin ? 0 : -Math.floor(i / 4) * 4;
      r.d = race.racers.length === 1 ? 0 : this.pin ? (i - 3.5) * 3.7 : ((i % 4) - 1.5) * 3.8;
      r.x = -r.d;
      r.y = r.dx = r.dz = r.lit = r.lamps = r.finalTries = r.streak = r.recovery = r.skillT = 0;
      r.grounded = this.id === 'orbit';
      if (this.pin) cradle(r);
      r.save();
    });
  }

  describe(r) {
    const time = this.race.time;
    const info = {
      hint: this.hint(r),
      coordinates: 'd right, h up, s forward',
      d: r.d,
      h: r.y,
      s: r.z,
      boost: r.boostT,
      item: r.item,
      state: r.state,
    };
    if (this.pin)
      return { ...info, caught: r.caught, aim: r.aim, bumpers: BUMPERS, lit: r.lit, yolk: r.lamps === 3, velocity: [r.dx, r.dz] };
    return {
      ...info,
      left: this.race.track.len - r.s,
      chute: r.chute,
      jet: r.jet,
      tide: r.current,
      nest: this.id === 'fall' ? nest(time) : undefined,
      gates: this.gates.filter((g) => g.s > r.s).slice(0, 2),
      threats: this.obstacles.filter((o) => o.s > r.s && o.s < r.s + 90).map((o) => [o.kind, o.s, obstacleD(o, time), obstacleH(o, time)]),
      loot: this.loot.filter((o) => o.s > r.s && o.s < r.s + 45).map((o) => [o.kind, o.s, o.d, o.h]),
    };
  }

  hint(r) {
    if (this.pin && r.caught && r.lamps === 3) return ['3/3', r.held ? 'Aim at the yolk · Release to fire' : 'Hold Hop · Aim at the yolk'];
    if (this.pin)
      return [
        r.lamps + '/3',
        r.caught
          ? r.held
            ? 'Steer to aim · Release to fire'
            : 'Tap Hop to shoot · Hold to aim'
          : r.lamps === 3
            ? 'Shoot the yolk!'
            : 'Steer to nudge · Hit the bumpers',
      ];
    if (this.id === 'reef') {
      const high = tide(this.race.time + 0.5) > 0;
      return [
        Math.min(100, Math.max(0, Math.floor((r.s / this.race.track.len) * 100))) + '%',
        high ? '↑  Release Hop · Ride high' : '↓  Hold Hop · Dive deep',
      ];
    }
    const left = Math.max(0, Math.ceil(this.race.track.len - r.s));
    if (this.id === 'fall') {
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
              ? (wind > 0 ? 'Wind →' : '← Wind') + ' · Hold Hop to turn'
              : 'Hold Hop · Glide to steer';
      return [left + ' m', hint];
    }
    const u = r.s % LEG;
    return [
      clamp(Math.floor(r.s / LEG) + 1, 1, 3) + '/3',
      u >= ARC ? (r.jet ? 'Tap Hop · Fire jets' : 'Steer through the rings') : u >= ARC - 35 ? 'Hop now!' : 'Hop on the stripes',
    ];
  }

  driver(r) {
    const R = this.race,
      sk = r.ai.skill,
      t = R.time,
      s = r.s;
    const error = (1 - sk) * Math.sin(t * 2.4 + r.ai.wobble);
    const c = {
      go: 1,
      steer: 0,
      brake: 0,
      hop: false,
      hopP: false,
      item: t > 3.25 && r.item && !r.caught,
      move: t > 3.3 + r.i * 0.12 && R.useMoves && r.kernels >= MOVES[r.spec.id].corn && r.moveT <= 0 && !r.caught,
    };
    if (this.pin) {
      let [x, z] = targetFor(r);
      if (r.lamps === 3) x = (r.i - 3.5) * 0.89;
      const aim = aimFor(r, x, z) + error * 0.35;
      c.steer = r.caught ? clamp((aim - r.aim) * 7, -1, 1) : clamp((x - r.d) * 0.45 - r.dx * 0.17 + error, -1, 1);
      c.hop = r.catchT < 1.22 + r.i * 0.19 + (1 - sk) * 2.2;
      return c;
    }
    const next = this.gates.find((g) => g.s > s + 2 && (g.high === undefined || g.high === !!r.sling));
    let d = (next?.d ?? 0) + error * 4 + r.ai.bias * 0.5;
    if (this.id === 'orbit') {
      const local = s % LEG;
      if (local < 130) d = (local < 77 ? 4 : -4) + error * 3;
      c.hopP = (local > 151 + (1 - sk) * 30 + r.ai.bias * 3 && local < ARC && r.grounded) || (local > 244 && r.jet);
    } else if (this.id === 'reef') {
      const h = next && next.s - s < 28 ? next.h : Math.sign(tide(t + sk * 0.45)) * 4;
      c.hop = r.y + r.vy * 0.15 > h + error * 4;
    } else {
      if (R.track.len - s < 142) {
        d = nest(t + Math.min(0.5, (R.track.len - s) / 22)) + error * 4;
        c.hopP = R.track.len - s < 36 + r.i * 2 + error * 15 && !r.chute;
      } else c.hop = Math.abs(r.d - d) > 8;
    }
    c.steer = clamp((d - r.d - r.dx * 0.14) * 0.48, -1, 1);
    return c;
  }

  step(dt, inputs) {
    const R = this.race;
    R.time += dt;
    R.rubber();
    for (const r of R.racers) {
      if (r.done) continue;
      const c = (r.human !== null && inputs[r.human]) || this.driver(r);
      r.save();
      r.time += dt;
      r.lapT += dt;
      for (const key of ['boostT', 'moveT', 'golden', 'shell', 'safe', 'scare', 'roast', 'squash', 'skillT'])
        r[key] = Math.max(0, r[key] - dt);
      if (r.busy && (r.stateT += dt) >= r.stateLen) {
        r.state = 'run';
        r.safe = Math.max(r.safe, 1.3);
      }
      if (r.roll > 0 && (r.roll -= dt) <= 0) {
        r.item = r.nextItem;
        r.itemN = r.item === 'pepper3' ? 3 : 1;
        r.emit('itemready');
      }
      if (c.item) R.useItem(r, c.back);
      if (c.move && R.useMoves) useMove(R, r);
      if (r.moveT > 0 && r.spec.id === 'scorch') breathe(R, r);
      r.steer = r.busy ? 0 : c.steer || 0;
      if (this.pin) this.table(r, c, dt, r.human !== null && !!inputs[r.human]);
      else this.fly(r, c, dt);
      this.collect(r);
      if (r.total >= R.track.len) R.lapCheck(r);
    }
    this.contacts();
    R.rank();
  }

  fly(r, c, dt) {
    const R = this.race,
      left = R.track.len - r.s,
      water = this.id === 'reef',
      sky = this.id === 'fall';
    const powered = r.boostT > 0 || r.golden > 0;
    const steering = 0.85 + r.spec.turn * 0.055;
    let speed = r.top * R.pace * r.speedMul * (1 + r.kernels * 0.006);
    let lateral = 14,
      limit = 10;
    if (sky) {
      limit = 14;
      if (r.recovery > 0) {
        r.recovery -= dt;
        const u = 1 - r.recovery / r.landingTime;
        const target = nest(R.time);
        const progress = r.rescue ? clamp((u - 0.16) * 1.25, 0, 1) : u;
        r.d = target + r.miss * (1 - progress);
        r.v = r.rescue ? 0 : 6;
        if (!r.rescue && Math.sign(c.steer) === -Math.sign(r.miss)) r.recovery -= dt * 0.63;
        r.dir = r.rescue ? Math.PI : (Math.sign(r.miss) * Math.PI) / 2;
        r.x = -r.d;
        if (r.recovery <= 0) {
          r.recovery = 0;
          r.s = r.z = r.total = R.track.len;
          r.x = -(r.d = target);
        }
        return;
      }
      if (!r.chute && left <= CHUTE && c.hopP) {
        r.chute = true;
        r.opened = left;
        r.emit('launch');
        note(r, left < 18 ? 'Brace for impact!' : 'Chute open!');
      }
      r.flap = !r.chute && left > CHUTE && c.hop;
      speed *= r.chute ? 0.52 : r.flap ? 0.91 : c.go ? 1.48 : 1.2;
      lateral = r.chute ? 18 : r.flap ? 24 : 10;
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
      speed *= 0.69 + (c.go ? 0.26 : 0) + 0.36 * current;
      r.flap = !!c.hop;
    } else {
      const local = r.s % LEG;
      if (c.hopP && r.grounded && !r.busy) {
        r.vy = 11;
        r.grounded = false;
        r.emit('hop');
        if (local >= ARC - 35 && local < ARC) {
          r.sling = true;
          r.boost(2.15, 0.62, 'pad');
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
          r.dx += r.steer * 10;
          r.boost(1.35, 0.49, 'jet');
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
    else if (powered || r.boostT > 0 || r.fluffy) speed *= 1 + (r.golden > 0 ? 0.47 : r.fluffy ? 0.36 : r.boostP);
    r.v = pull(r.v, speed, sky && r.chute ? 3.1 : 2.4 + r.spec.acc * 0.25, dt);
    r.dx = pull(r.dx, r.steer * lateral * steering, water ? 4.8 : 7, dt);
    r.d = clamp(r.d + (r.dx - r.kx + (sky ? gust(r.s) : 0)) * dt, -limit, limit);
    r.dir = -r.dx * 0.027;
    r.kx *= 1 - dt * 4;
    const prev = r.s;
    r.s += r.v * dt;
    r.total = r.z = r.s;
    r.x = -r.d;
    for (const g of this.gates)
      if (prev < g.s && r.s >= g.s) {
        if (g.high !== undefined && g.high !== !!r.sling) continue;
        if (Math.hypot(r.d - g.d, r.y + (this.id === 'orbit' ? 0.85 : 0) - g.h) <= g.size && !r.busy) {
          r.streak++;
          r.kernels = Math.min(10, r.kernels + 1);
          r.boost(g.high ? 1.85 : 1.15, 0.28 + Math.min(3, r.streak) * 0.085, 'pad');
          note(r, g.high ? 'High orbit!' : r.streak > 1 ? 'Ring chain ×' + r.streak : 'Gold ring!');
        } else r.streak = 0;
      }
    for (const o of this.obstacles) {
      if (Math.abs(o.s - r.s) > o.size + 1 || r.busy || r.fluffy) continue;
      const d = r.d - obstacleD(o, R.time);
      if (Math.hypot(o.s - r.s, d, r.y + (sky || water ? 0 : 1) - obstacleH(o, R.time)) < o.size + 0.57) {
        if (r.hit('swat', o, 0.7)) {
          r.kx = -Math.sign(d) * 10;
          r.streak = 0;
        }
      }
    }
    if (sky && r.s >= R.track.len) {
      const miss = Math.abs(r.d - nest(R.time));
      if (miss > 3.4 || !r.chute || r.v > 26 || r.opened < 18) {
        const hard = !r.chute || r.v > 26 || r.opened < 18;
        r.recovery = miss > 9 ? 3.5 : hard ? 2.6 : 1.65;
        r.rescue = miss > 9;
        r.landingTime = r.recovery;
        r.miss = r.d - nest(R.time);
        r.total = r.s = r.z = R.track.len - 0.1;
        r.grounded = true;
        r.v = 0;
        note(r, miss > 9 ? 'Lifebuoy rescue!' : hard ? 'Hard landing!' : 'Waddle to the nest!');
        r.emit('land', { impact: 20 });
      }
    }
  }

  collect(r) {
    if (r.busy) return;
    const R = this.race;
    for (const o of this.loot) {
      if (o.ready[r.i] > R.time || Math.abs(o.s - r.z) > 2 || Math.hypot(r.d - o.d, r.y - o.h) > 2.4) continue;
      o.ready[r.i] = R.time + 5;
      if (o.kind === 'box') {
        if (!r.item && r.roll <= 0) {
          r.nextItem = items[Math.floor(R.rnd() * (r.rank < 3 ? 3 : items.length))];
          r.roll = 0.95;
          r.emit('box', { b: o });
        }
      } else {
        r.kernels = Math.min(10, r.kernels + 1);
        r.emit('corn', { b: o });
      }
    }
  }

  table(r, c, dt, manual) {
    const R = this.race;
    if (r.caught) {
      r.catchT += dt;
      if (r.shots && !c.brake) {
        r.d = pull(r.d, r.slot, 6.5, dt);
        r.x = -r.d;
      }
      r.aim = clamp(r.aim + r.steer * dt * 1.09, -1, 1);
      r.held ||= !!(c.hopP || c.goP || c.hop);
      if (c.hop || r.catchT < 0.16 || (manual && !r.held)) {
        r.v = 0;
        return;
      }
      r.caught = false;
      r.shots = (r.shots ?? 0) + 1;
      r.dz = shotSpeed;
      r.dx = shotX(r);
      r.emit('launch');
    }
    const hot = r.boostT > 0 || r.golden > 0 || r.fluffy;
    const steer = r.steer * (hot ? 72 : 39 + r.spec.turn * 2);
    const tick = 0.48 * dt * R.pace * (r.scare > 0 || r.busy ? 0.62 : 1);
    r.dx = clamp(r.dx + (steer - r.dx * drag) * tick, -43, 43);
    r.dz -= gravity * tick;
    if (hot && r.dz > 0) r.dz = Math.min(45, r.dz + 14 * tick);
    if (c.brake) r.dz -= 14 * tick;

    r.d += (r.dx - r.kx) * tick;
    r.z += (r.dz + r.kz) * tick;
    r.kx *= 1 - dt * 4;
    r.kz *= 1 - dt * 4;
    if (Math.abs(r.d) > EDGE) {
      r.d = Math.sign(r.d) * EDGE;
      r.dx *= -0.94;
      r.emit('wall', { into: Math.abs(r.dx) });
    }
    if (r.z > BOARD - 1) {
      if (r.lamps === 3 && Math.abs(r.d) < 4.4) {
        r.x = -r.d;
        r.s = r.total = R.track.len;
        return;
      }
      r.z = BOARD - 1;
      r.dz = -Math.abs(r.dz) * 0.85;
      r.emit('wall', { into: 15 });
    }
    if (r.z < 4) cradle(r);
    for (let i = 0; i < BUMPERS.length; i++) {
      const [x, z] = BUMPERS[i],
        dx = r.d - x,
        dz = r.z - z,
        dist = Math.hypot(dx, dz);
      if (dist > 4.05 || r.lit & (1 << i)) continue;
      r.lit |= 1 << i;
      r.lamps++;
      r.kernels = Math.min(10, r.kernels + 2);
      const dot = (r.dx * dx + r.dz * dz) / (dist * dist || 1);
      r.dx -= 2 * dot * dx;
      r.dz -= 2 * dot * dz;
      if (Math.abs(r.dz) < 10) r.dz = 14;
      r.emit('lamp', { index: i });
      note(r, r.lamps === 3 ? 'Yolk open!' : 'Bumper ' + r.lamps + ' / 3');
    }
    r.v = Math.hypot(r.dx, r.dz);
    r.dir = Math.atan2(-r.dx, r.dz);
    r.x = -r.d;
    const [x, z] = targetFor(r);
    r.s = r.total = 100 * r.lamps + clamp(85 - 2 * Math.hypot(x - r.d, z - r.z), 0, 85);
  }

  contacts() {
    const R = this.race;
    for (const a of R.racers)
      for (const b of R.racers) {
        if (
          a.safeShot ||
          b.safeShot ||
          a.i >= b.i ||
          a.done ||
          b.done ||
          a.tiny ||
          b.tiny ||
          a.caught ||
          b.caught ||
          a.recovery ||
          b.recovery
        )
          continue;
        const dx = a.d - b.d,
          dz = a.z - b.z,
          dist = Math.hypot(dx, dz, a.y - b.y);
        if (dist > (this.pin ? 2.3 : 1.65) || dist < 0.0001) continue;
        if (a.mighty || a.golden) b.hit('bump', a, 0.6);
        if (b.mighty || b.golden) a.hit('bump', b, 0.6);
        if (this.pin) {
          const nx = dx / dist,
            nz = dz / dist;
          const impact = (b.dx - a.dx) * nx + (b.dz - a.dz) * nz;
          if (impact <= 0) continue;
          const impulse = (impact * 1.6) / (a.mass + b.mass);
          a.dx += impulse * b.mass * nx;
          b.dx -= impulse * a.mass * nx;
          a.dz += impulse * b.mass * nz;
          b.dz -= impulse * a.mass * nz;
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
