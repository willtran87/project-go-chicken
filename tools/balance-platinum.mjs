// node tools/balance-platinum.mjs [course id ...]
// Compare identical starting grids and human-slot inputs across builds.
// These are repeatable driving strategies, not estimates of human win rates.
import assert from 'node:assert/strict';
import { Race, CLASSES } from '../src/race/race.js';
import { Track, rng } from '../src/race/path.js';
import { CAST } from '../src/race/racer.js';
import { courses, KICKERS, LEG, ARC, BUMPERS, FLIGHT, tide, nest, weave } from '../src/tracks/platinum.js';

// Make a new decision every 150 ms. Both active drivers use the course
// mechanic. Only the last one actively steers for rings and bumpers.
function drive(race, r, strategy) {
  if (strategy === 'run') return { go: 1 };
  const c = { go: 1, steer: 0, move: r.moveT <= 0, item: !!r.item && r.boostT < 0.1 };
  const steer = target => {
    const gap = target - r.d - 0.16 * r.dx;
    c.steer = Math.abs(gap) > 0.98 ? Math.sign(gap) : 0;
  };
  const aim = strategy === 'aim';
  const { s } = r, { time, platinum } = race;
  if (platinum.id === 'orbit') {
    const u = s % LEG, side = Math.floor(s / LEG) === 1 ? -1 : 1, bend = weave(s + 8).k;
    c.hopP = (u > 154 && u < ARC && r.grounded) || (u > 202 && r.jet);
    // Take the inside of every bend, and line up for the rings in between.
    if (aim) steer(Math.abs(bend) > 0.008 ? Math.sign(bend) * 5 : u < 130 ? 0 : side * 4);
  } else if (platinum.id === 'fall') {
    if (FLIGHT - r.total < 140) {
      c.hopP = !r.chute && FLIGHT - r.total < 57;
      steer(nest(time + 0.4));
    } else if (aim) {
      const gate = platinum.gates.find(g => g.s > r.total);
      if (gate) {
        steer(gate.d);
        c.hop = r.y + 0.21 * r.vy < gate.h;
      }
    }
  } else if (platinum.id === 'reef') {
    c.hop = tide(time + 0.36) < 0;
    if (aim) {
      const gate = platinum.gates.find(g => g.s > s);
      steer(gate && gate.s - s < 34 && Math.sign(gate.h) === Math.sign(tide(time + 0.5)) ? gate.d : 0);
    }
  } else {
    c.hopP = r.grounded && !r.armed && KICKERS[r.nextPaddle] - s < 16;
    if (aim) {
      const target = BUMPERS.find(([, at]) => at > s);
      steer(target && target[1] - s < 42 ? target[0] : 0);
    }
  }
  return c;
}

function simulate(track, cls, strategy, i) {
  const seed = 13 + i * 137, rnd = rng(seed);
  const entries = CAST.filter(bird => bird !== CAST[i]).map(({ id }) => ({ id }));
  for (let j = entries.length - 1; j > 0; j--) {
    const k = Math.floor(rnd() * (j + 1));
    [entries[j], entries[k]] = [entries[k], entries[j]];
  }
  entries.push({ id: CAST[i].id, human: 0 });
  const race = new Race(track, { entries, cls, seed });
  const player = race.racers.at(-1);
  let input;
  for (let frame = 0; frame < 260 * 120 && race.order.length < entries.length; frame++) {
    if (race.phase === 'count') input = { go: race.countT < 0.27 ? 1 : 0 };
    else if (frame % 18 === 0) input = drive(race, player, strategy);
    else input.hopP = input.move = input.item = false;
    race.step(1 / 120, [input]);
  }
  assert.equal(race.order.length, entries.length, track.def.name + ' timeout');
  return { time: player.time, place: player.place_, hits: player.stat.hits };
}

const ids = process.argv.slice(2);
for (const def of courses.filter(d => !ids.length || ids.includes(d.id))) {
  const track = new Track(def);
  const rows = [];
  for (const cls of Object.keys(CLASSES)) for (const strategy of ['run', 'prompts', 'aim']) {
    const runs = CAST.map((_, i) => simulate(track, cls, strategy, i));
    const mean = key => (runs.reduce((sum, r) => sum + r[key], 0) / runs.length).toFixed(1);
    rows.push({ cls, strategy, seconds: mean('time'), place: mean('place'), hits: mean('hits'), wins: runs.filter(r => r.place === 1).length });
  }
  console.log(def.name, '—', CAST.length, 'races per row');
  console.table(rows);
}
