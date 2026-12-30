// Exercise the alternate race rules through the same 120 Hz input loop as the game.
import assert from 'node:assert/strict';
import { Race } from '../src/race/race.js';
import { Track } from '../src/race/path.js';
import { CAST } from '../src/race/racer.js';
import { courses, LEG, nest } from '../src/tracks/platinum.js';
import { shotAt } from '../src/race/platinum.js';
import { frameAt } from '../src/render/platinum-world.js';
import { Quaternion, Vector3 } from 'three';

const dt = 1 / 120;
function start(id, bird = 'ace', mode = 'race') {
  const race = new Race(new Track(courses.find((c) => c.id === id)), {
    entries: [{ id: bird, human: 0 }],
    seed: 27,
    mode,
    items: mode !== 'trial',
  });
  race.phase = 'race';
  const r = race.racers[0];
  const play = (n, c = {}) => {
    for (let i = 0; i < n; i++) race.step(dt, [{ go: 1, steer: 0, ...c }]);
  };
  return { race, r, play };
}
for (const def of courses) {
  const { race, r } = start(def.id);
  const step = new Vector3(),
    q = new Quaternion(),
    previous = new Vector3();
  // Conditions at the magnetic seams, on the descent and in the spiral.
  for (let s = 0; s <= race.track.len; s += 0.5) {
    frameAt(def.id, s, 0, 0, step, q);
    if (s > 0) assert.ok(step.distanceTo(previous) < 0.6, def.id + ' continuity at ' + s);
    assert.ok(Math.abs(q.lengthSq() - 1) < 1e-6);
    previous.copy(step);
  }
  assert.equal(race.platinum.describe(r).hint.length, 2);
  const trial = start(def.id, 'pip', 'trial');
  assert.equal(
    trial.race.platinum.loot.some((o) => o.kind === 'box'),
    false,
  );
  assert.equal(trial.race.useMoves, false);
}
{
  const { r, play } = start('orbit');
  Object.assign(r, { z: 153, s: 153, total: 153, v: 25, d: 4, x: -4 });
  play(1, { hopP: true });
  assert.ok(r.sling && !r.grounded);
  while (r.s < 239) play(1);
  assert.ok(r.y > 7 && r.streak === 1);
  assert.ok(r.jet);
  play(1, { hopP: true });
  assert.equal(r.jet, false);
  while (r.s < LEG + 10) play(1);
  assert.ok(!r.transfer && r.grounded);
}
{
  const { race, r, play } = start('fall');
  play(1, { hopP: true, hop: true });
  assert.ok(!r.chute && r.flap);
  r.s = race.track.len - 42;
  r.v = 37;
  play(1, { hopP: true });
  assert.ok(r.chute);
  const height = r.opened;
  play(1, { hopP: true });
  assert.equal(r.opened, height);
  r.s = race.track.len - 0.05;
  r.v = 15;
  r.d = nest(race.time);
  play(1);
  assert.equal(r.place_, 1);
  const missed = start('fall');
  missed.r.s = missed.race.track.len - 0.01;
  missed.r.v = 41;
  missed.r.d = 14;
  missed.play(1);
  assert.ok(!missed.r.done && missed.r.recovery > 3);
  missed.play(440);
  assert.equal(missed.r.place_, 1);
  // A glancing miss can be recovered faster by running toward the nest.
  for (const side of [-1, 1]) {
    const deck = start('fall');
    Object.assign(deck.r, { s: deck.race.track.len - 0.01, v: 15, chute: true, opened: 45, d: side * 6 });
    deck.play(1);
    assert.ok(!deck.r.rescue && deck.r.recovery > 1.6);
    deck.play(125, { steer: -side });
    assert.equal(deck.r.place_, 1);
  }
}
{
  const { race, r, play } = start('reef', 'marigold');
  play(90);
  assert.ok(r.y > 4 && r.current > 0);
  race.time = 4.1;
  play(2);
  assert.ok(r.current < 0);
  play(152, { hop: true });
  assert.ok(r.y < -4 && r.current > 0);
  r.kernels = 3;
  play(1, { move: true });
  assert.ok(r.stat.moves === 1 && r.boostT > 1);
}
{
  const { race, r, play } = start('multibawk');
  play(120, { hop: true, steer: -0.35 });
  assert.ok(r.caught && r.aim < 0);
  const [d, z] = shotAt(r, 0.16);
  play(40);
  assert.ok(!r.caught && Math.hypot(d - r.d, z - r.z) < 0.05);
  Object.assign(r, { d: 0, z: 38.99, dz: 21, dx: 0 });
  play(1);
  assert.ok(!r.done && r.dz < 0);
  // The same mushroom cannot award two lamps, even on a second pass.
  for (const [d, z] of [
    [10, 16],
    [10, 16],
    [0, 28],
    [-10, 16],
  ]) {
    Object.assign(r, { d, z: z - 4, dz: 23, dx: 0 });
    play(1);
  }
  assert.equal(r.lamps, 3);
  assert.equal(r.lit, 7);
  assert.ok(!r.done);
  Object.assign(r, { d: 0, z: 38.99, dz: 23, dx: 0 });
  play(1);
  assert.equal(race.order[0], r);
  assert.equal(r.s, race.track.len);
  assert.equal(r.x, -r.d);
}
// Returning to the flippers together must leave room for each ball to aim.
{
  const entries = CAST.map(({ id }, human) => ({ id, human }));
  const race = new Race(new Track(courses.at(-1)), { entries });
  race.phase = 'race';
  for (const r of race.racers) Object.assign(r, { caught: false, z: 4, d: 0, dz: -6, shots: 1 });
  const inputs = entries.map(() => ({ hop: true }));
  for (let i = 0; i < 120; i++) race.step(dt, inputs);
  const balls = race.racers.map(r => r.d).sort((a,b) => a-b);
  assert.ok(balls.every((d,i) => !i || d - balls[i-1] > 2.3));
}
// Once everybody is aiming at the centre, two balls can follow the same
// line for several rebounds. Test the recovery with different start orders.
for (const seed of [12, 71, 302]) {
  const entries = CAST.map((_, i) => ({ id: CAST[(i + seed) % 8].id }));
  const race = new Race(new Track(courses.at(-1)), { entries, seed, cls: 'rooster' });
  for (let i = 0; i < 120 * 145 && race.order.length < 8; i++) race.step(dt, []);
  assert.equal(race.order.length, 8, 'pinball finish seed ' + seed);
  assert.ok(race.order.every((r) => r.lit === 7 && !r.estimated));
}
console.log('Platinum course frames, launch, landing, currents, controls and pinball returns passed.');
