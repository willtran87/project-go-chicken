// Compare like-for-like grids in the three road cups. Scripted inputs measure
// relative pace and the value of using the controls, not human win rates.
import assert from 'node:assert/strict';
import { Race, CLASSES } from '../src/race/race.js';
import { Track, rng } from '../src/race/path.js';
import { CAST } from '../src/race/racer.js';
import { TRACKS } from '../src/tracks/index.js';

// Sample the normal steering controller less often than a CPU. All drivers
// can steer, jump hurdles, take shortcuts and use the same timed start.
const strategies = {
  line:  { frames: 15, skill: 0.65, items: false, slide: false },
  items: { frames: 12, skill: 0.65, items: true, slide: false },
  slide: { frames: 9,  skill: 0.95, items: true, slide: true },
};

function simulate(track, cls, strategy, i) {
  const seed = 13 + i * 137, rnd = rng(seed);
  const entries = CAST.filter(bird => bird !== CAST[i]).map(({ id }) => ({ id }));
  for (let j = entries.length - 1; j > 0; j--) {
    const k = Math.floor(rnd() * (j + 1));
    [entries[j], entries[k]] = [entries[k], entries[j]];
  }
  entries.push({ id: CAST[i].id, human: 0 });
  const race = new Race(track, { entries, cls, seed });
  const player = race.racers.at(-1), driver = player.ai;
  driver.skill = strategy.skill;
  driver.rnd = rng(2 * seed + 3);
  let input, falls = 0;
  race.on((type, e) => { if (type === 'fall' && e.r === player) falls++; });
  for (let frame = 0; frame < 310 * 120 && race.order.length < entries.length; frame++) {
    if (race.phase === 'count') input = { steer: 0, go: race.countT < 0.27 ? 1 : 0 };
    else if (frame % strategy.frames === 0) {
      input = { ...driver.drive(strategy.frames / 120) };
      if (!strategy.slide && driver.hold > 0) {
        driver.hold = 0;
        input.hopP = input.hop = false;
      }
      if (!strategy.items) input.item = input.move = false;
    } else input.hopP = input.goP = input.item = input.move = false;
    race.step(1 / 120, [input]);
  }
  assert.equal(race.order.length, entries.length, [track.def.name, cls, player.spec.id, 'timeout'].join(' '));
  return { time: player.time, place: player.place_, hits: player.stat.hits, falls };
}

const ids = process.argv.slice(2);
const roads = TRACKS.filter(d => !d.platinum);
for (const id of ids) assert.ok(roads.some(d => d.id === id), 'Unknown road course ' + id);
for (const def of roads.filter(d => !ids.length || ids.includes(d.id))) {
  const track = new Track(def), rows = [];
  for (const cls of Object.keys(CLASSES)) for (const [strategy, settings] of Object.entries(strategies)) {
    const runs = CAST.map((_, i) => simulate(track, cls, settings, i));
    const mean = key => (runs.reduce((sum, r) => sum + r[key], 0) / runs.length).toFixed(1);
    rows.push({ cls, strategy, seconds: mean('time'), place: mean('place'), hits: mean('hits'),
      falls: mean('falls'), wins: runs.filter(r => r.place === 1).length });
  }
  console.log(def.name, '—', CAST.length, 'races per row');
  console.table(rows);
}
