// Exercise the alternate race rules through the same 120 Hz input loop as the game.
import assert from 'node:assert/strict';
import { Race } from '../src/race/race.js';
import { Track } from '../src/race/path.js';
import { CAST } from '../src/race/racer.js';
import { courses, LEG, nest, KICKERS, BUMPERS, paddleLine, altitude, forward, CHUTE, DROP } from '../src/tracks/platinum.js';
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
    if (s > 0) assert.ok(step.distanceTo(previous) < (def.id === 'multibawk' ? 0.75 : 0.6), def.id + ' continuity at ' + s);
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
  // Spending the jet early can earn a second burst on the high route.
  const { r, play } = start('orbit');
  Object.assign(r, { s: 210, z: 210, total: 210, d: 4, x: -4, y: 7, sling: true, transfer: true, jet: true, v: 30 });
  play(1, { hopP: true });
  assert.ok(!r.jet);
  while (r.s < 240) play(1);
  assert.ok(r.jet && r.streak === 1);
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
  const glide = start('fall'),
    tuck = start('fall');
  glide.play(90, { hop: true, steer: 0.4 });
  tuck.play(90);
  assert.ok(glide.r.y > 4 && glide.r.d > 3 && tuck.r.y < -3);
  assert.ok(glide.r.v < tuck.r.v);
  assert.ok(forward(950) - forward(0) > 880);
  assert.equal(altitude(DROP - CHUTE), CHUTE);
  assert.equal(altitude(DROP), 0);
  assert.equal(forward(DROP), 0);
}
{
  const { race, r, play } = start('multibawk');
  play(90, { steer: -0.4 });
  assert.ok(r.s > 10 && r.d < -1 && r.v > 20);
  const [d, s] = BUMPERS[0];
  Object.assign(r, { d, s: s - 3.3, v: 31 });
  play(1);
  assert.equal(r.lamps, 1);
  assert.ok(r.boostT > 1 && r.dx >= 46 && r.v > 42);
  play(23);
  assert.equal(r.lamps, 1);
  assert.ok(r.d > d + 4, 'bumper sends the ball across a lane');
  play(34, { steer: -1 });
  assert.ok(r.dx < 0, 'driver can steer out of a kick');
  for (const power of [false, true]) for (const lane of [-8, 0, 8]) {
    const shot = start('multibawk');
    const ball = shot.r;
    Object.assign(ball, { d: lane, s: KICKERS[0] - 16, v: 31 });
    shot.play(1, { hopP: power });
    assert.ok(ball.grounded && ball.armed === power, 'stripes charge a grounded ball');
    for (let i = 0; i < 110 && ball.grounded; i++) shot.play(1);
    const offset = ball.s - paddleLine(KICKERS[0], ball.d);
    assert.ok(offset >= 0 && offset < 0.7, 'paddle fires at the contact line');
    assert.equal(ball.flip.power, power);
    assert.ok(!ball.grounded && !ball.armed && ball.vy > (power ? 14 : 8));
    assert.ok(ball.v > (power ? 55 : 44));
    if (lane) assert.ok(ball.dx * lane < 0, 'outside paddle redirects toward the centre');
    shot.play(155);
    assert.ok(ball.grounded && ball.nextPaddle === 1);
  }
  const jump = start('multibawk');
  jump.play(1, { hopP: true });
  assert.ok(!jump.r.grounded && !jump.r.armed && !jump.r.flip);
  // A clean drive without collecting any bonuses can also finish.
  const clear = start('multibawk');
  clear.r.s = race.track.len - 0.02;
  clear.r.v = 29;
  clear.play(1);
  assert.equal(clear.r.lap, 2);
  assert.ok(!clear.r.done && clear.r.s < 1 && clear.r.z >= race.track.len);
  assert.equal(clear.r.lit, 0);
  assert.equal(clear.r.nextPaddle, 0);
  assert.equal(clear.r.path.closed, true);
  assert.equal(clear.r.laps.length, 1);
  clear.r.s = race.track.len - 0.02;
  clear.play(1);
  assert.equal(clear.r.place_, 1);
  assert.equal(clear.r.laps.length, 2);
}
{
  const race = new Race(new Track(courses.at(-1)), { entries: [{ id: 'ace' }, { id: 'pip' }] });
  const [a, b] = race.racers;
  a.d = 11;
  b.d = 10.5;
  b.dx = 16;
  race.platinum.contacts();
  assert.ok(a.d <= 11 && a.d - b.d >= 2.29 && b.dx < 0);
  assert.ok(a.x === -a.d && b.x === -b.d);
}
for (const seed of [12, 71, 302]) {
  const entries = CAST.map((_, i) => ({ id: CAST[(i + seed) % 8].id }));
  const race = new Race(new Track(courses.at(-1)), { entries, seed, cls: 'rooster' });
  for (let i = 0; i < 120 * 145 && race.order.length < 8; i++) race.step(dt, []);
  assert.equal(race.order.length, 8, 'pinball finish seed ' + seed);
  assert.ok(race.order.every((r) => r.total >= race.track.len * 2 && r.laps.length === 2 && !r.estimated));
}
console.log('Platinum course frames, launch, landing, currents, controls and pinball circuit passed.');
