// Exercise the alternate race rules through the same 120 Hz input loop as the game.
import assert from 'node:assert/strict';
import { Race } from '../src/race/race.js';
import { Track, clamp } from '../src/race/path.js';
import { CAST } from '../src/race/racer.js';
import { canMove } from '../src/race/moves.js';
import {
  courses, weave, ARC, LEG, nest, KICKERS, BUMPERS, paddleLine, altitude, mountainAngle, CHUTE, DROP, FLIGHT, tide, tideOffset,
} from '../src/tracks/platinum.js';
import { frameAt, orbitEye } from '../src/render/platinum-world.js';
import { mantaRay } from '../src/render/reef-life.js';
import { kit } from '../src/render/tour-kit.js';
import { Group, Quaternion, Vector3 } from 'three';

// The flexible fins must remain inside the body at the shoulder, even
// at full extension. Both tips should move over a complete wing stroke.
{
  const frame = new Group(), swim = mantaRay(frame, kit(), 0);
  const { position, normal } = frame.getObjectByName('Manta fins').geometry.attributes;
  for (const side of [-1, 1]) {
    let low = Infinity, high = -Infinity;
    for (let i=0; i<24; i++) {
      swim(i/7);
      for (let j=0; j<position.count; j++) {
        const x = side*position.getX(j), y = position.getY(j);
        if (x < 0) continue;
        assert.ok(Number.isFinite(y) && Number.isFinite(normal.getY(j)));
        if (x < 1.3) assert.ok(Math.abs(y) < 0.5, 'manta wing root stays pinned');
        if (x > 10) {
          low = Math.min(low, y);
          high = Math.max(high, y);
        }
      }
    }
    assert.ok(high-low > 5, 'manta wing tip completes its stroke');
  }
}

const dt = 1 / 120;
function start(id, bird = 'ace', mode = 'race', cls = 'hen') {
  const race = new Race(new Track(courses.find((c) => c.id === id)), {
    entries: [{ id: bird, human: 0 }],
    seed: 27,
    cls,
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
for (const { id } of courses) {
  const { race, r } = start(id);
  const box = race.platinum.loot.find(o => o.kind === 'box');
  r.s = r.total = box.s;
  r.d = box.d;
  r.y = box.h;
  r.item = r.spare = 'pepper'; // both pockets full
  race.platinum.collect(r);
  r.item = r.spare = null;
  r.roll = 0.5;
  race.platinum.collect(r);
  assert.equal(box.ready[r.i], undefined, id + ' leaves a blocked pickup available');
  r.roll = 0;
  race.platinum.collect(r);
  assert.ok(r.roll > 0 && box.ready[r.i] > race.time);
  // One item still leaves room for a second.
  r.roll = 0; r.item = 'pepper'; r.itemN = 1; box.ready[r.i] = 0;
  race.platinum.collect(r);
  assert.ok(r.roll > 0 && r.item === 'pepper', id + ' has room for a second item');
}
for (const def of courses) {
  const { race, r } = start(def.id);
  const step = new Vector3(),
    q = new Quaternion(),
    previous = new Vector3();
  // Conditions at the magnetic seams, on the descent and in the spiral.
  for (let s = 0; s <= race.track.len * race.laps; s += 0.5) {
    frameAt(def.id, s, 0, 0, step, q);
    if (s > 0) assert.ok(step.distanceTo(previous) < 0.75, def.id + ' continuity at ' + s);
    assert.ok(Math.abs(q.lengthSq() - 1) < 1e-6);
    previous.copy(step);
  }
  for (const pass of [1, 2]) {
    const line = pass * race.track.len;
    const end = new Quaternion();
    frameAt(def.id, line - 0.01, 7, 3, previous, q);
    frameAt(def.id, line + 0.01, 7, 3, step, end);
    assert.ok(step.distanceTo(previous) < 0.05 && q.angleTo(end) < 0.01, def.id + ' smooth lap seam');
    if (def.id !== 'fall') {
      frameAt(def.id, 0, 7, 3, previous, q);
      assert.ok(step.distanceTo(previous) < 0.05, def.id + ' returns to the same stripe');
    }
  }
  assert.equal(race.platinum.describe(r).hint.length, 2);
  const trial = start(def.id, 'pip', 'trial');
  assert.equal(
    trial.race.platinum.loot.some((o) => o.kind === 'box'),
    false,
  );
  assert.equal(trial.race.useMoves, false);
  assert.equal(trial.race.racers[0].total, 0, 'a time trial starts on the line, as saved times did');
  assert.equal(trial.race.platinum.corn, 0.006, 'saved times keep the old corn bonus');
}
// On each convex runway, the chase camera must be above the tangent
// plane 40 m ahead for the road there to be visible over the horizon.
for (let leg = 0; leg < 3; leg++) {
  const camera = new Vector3(), target = new Vector3(), rotation = new Quaternion();
  for (let s = 0; s <= ARC - 40; s += 10) {
    frameAt('orbit', leg * LEG + s, 0, 0, camera, rotation);
    camera.add(new Vector3(0, orbitEye.height, -orbitEye.back).applyQuaternion(rotation));
    // Metres of road, which is longer than the course wherever it bends.
    let ahead = leg * LEG + s;
    for (let road = 0; road < 40; road += 0.5) ahead += 0.5 / weave(ahead).stretch;
    frameAt('orbit', ahead, 0, 0, target, rotation);
    const up = new Vector3(0, 1, 0).applyQuaternion(rotation);
    assert.ok(camera.sub(target).dot(up) > 0, 'moon runway sightline');
  }
}
// A lap covers the entire course. Ranking must never wrap with local position.
for (const { id } of courses) {
  const { race, r } = start(id, 'ace', 'trial');
  assert.equal(race.laps, 3);
  const length = race.track.len;
  const events = [];
  race.on((t, e) => {
    if (t !== 'lap') return;
    const past = r.total - (e.lap - 1) * length;
    assert.ok(past >= 0 && past < 1, id + ' lap line');
    events.push([e.lap, e.last]);
  });
  for (let i = 0; !r.done && i < 120 * 240; i++) {
    const prev = r.total, lap = r.lap;
    race.step(dt, []);
    assert.ok(r.total >= prev && r.total - prev < 2, id + ' progress');
    assert.ok(Math.abs(r.total - ((r.lap - 1) * length + r.s)) < 1e-6);
    if (r.lap !== lap) {
      assert.ok(!r.done && r.s < 1 && !r.chute && !r.recovery && !r.jet);
      assert.equal(r.laps.length, lap);
    }
  }
  assert.deepEqual(events, [[2, false], [3, true]]);
  assert.equal(r.place_, 1);
  assert.equal(r.lap, 3);
  assert.ok(r.total >= 3 * length && r.total < 3 * length + 1);
  assert.equal(r.laps.length, 3);
  assert.ok(r.laps.every(t => t > 0));
  assert.ok(Math.abs(r.laps.reduce((a, b) => a + b) - r.time) < 1e-6);

  const trailing = start(id);
  trailing.r.total = 3 * length - 25;
  trailing.race.finishAll();
  assert.equal(trailing.r.time, 1);

  // Later in a race the estimate carries on at the bird's own pace.
  const steady = start(id);
  Object.assign(steady.r, { time: 60, total: 2.5 * length });
  steady.race.finishAll();
  assert.ok(steady.r.estimated && Math.abs(steady.r.time - 72) < 0.01);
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
  for (const lap of [1, 2]) {
    r.s = DROP - 42;
    r.v = 37;
    play(1, { hopP: true, hop: true });
    assert.ok(r.flap && !r.chute && !race.platinum.hint(r)[1].includes('chute'));
    r.s = DROP - 0.05;
    r.d = 12;
    const y = r.y;
    play(1, { hopP: true, hop: true });
    assert.equal(r.lap, lap + 1);
    assert.ok(!r.recovery && !r.grounded && !r.chute && r.flap);
    assert.ok(r.v > 30 && Math.abs(r.y - y) < 0.1 && r.d > 11.9);
  }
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
  assert.ok(r.done && r.place_ === 1 && r.laps.length === 3);
  const missed = start('fall');
  missed.r.lap = 3;
  missed.r.s = missed.race.track.len - 0.01;
  missed.r.v = 41;
  missed.r.d = 14;
  missed.play(1);
  assert.ok(!missed.r.done && missed.r.recovery > 3);
  missed.play(440);
  assert.ok(missed.r.done && missed.r.total === FLIGHT && missed.r.place_ === 1);
  // A glancing miss can be recovered faster by running toward the nest.
  for (const side of [-1, 1]) {
    const deck = start('fall');
    Object.assign(deck.r, { lap: 3, s: deck.race.track.len - 0.01, v: 15, chute: true, opened: 45, d: side * 6 });
    deck.play(1);
    assert.ok(!deck.r.rescue && deck.r.recovery > 1.6);
    deck.play(125, { steer: -side });
    assert.ok(deck.r.done && !deck.r.recovery);
  }
}
// Fly the same last 115 m, allowing the fastest walk back after a crash.
for (const cls of ['chick', 'hen', 'rooster']) {
  function approach(open, powered = false) {
    const { race, r, play } = start('fall', 'ace', 'race', cls);
    Object.assign(r, { lap: 3, s: DROP - CHUTE, z: FLIGHT - CHUTE, total: FLIGHT - CHUTE, v: r.top * race.pace * 1.51 });
    let missed = false;
    for (let tick = 0; tick < 1200 && !r.done; tick++) {
      const pull = !r.chute && DROP - r.s <= open;
      if (powered && pull) r.boost(1.35, 0.42, 'pepper');
      const steer = r.recovery ? -Math.sign(r.miss) : clamp((nest(race.time + 0.13) - r.d - r.dx * 0.14) * 0.45, -1, 1);
      play(1, { hopP: pull, steer });
      missed ||= r.recovery > 0;
    }
    assert.ok(r.done);
    assert.equal(missed, open < 18, cls + ' landing at ' + open);
    return r.time;
  }
  const early = approach(CHUTE), precise = approach(25);
  assert.ok(precise < early && early < approach(0), cls + ' rewards a safe chute pull');
  assert.ok(approach(14) > precise);
  approach(25, true);
}
{
  const { race, r, play } = start('reef', 'marigold');
  for (let t = 0; t <= 10; t += 0.25) {
    const driftSpeed = (tideOffset(t + dt) - tideOffset(t - dt)) / (2 * dt);
    assert.ok(Math.abs(driftSpeed - tide(t)) < 1e-5, 'stream motion matches the tide');
  }
  const hint = () => race.platinum.hint(r)[1];
  play(90);
  assert.ok(r.y > 4 && r.current > 0);
  assert.match(hint(), /↑ Riding high/);
  race.time = 2.2;
  assert.match(hint(), /↓ Switching low .* Hold Hop/);
  race.time = 4.1;
  play(2);
  assert.ok(r.current < 0);
  assert.match(hint(), /↓ Current low .* Hold Hop/);
  play(152, { hop: true });
  assert.ok(r.y < -4 && r.current > 0);
  assert.match(hint(), /↓ Riding low/);
  r.kernels = 3;
  play(1, { move: true });
  assert.ok(r.stat.moves === 1 && r.boostT > 1);
  race.time = 7.2;
  assert.match(hint(), /↑ Switching high .* Release Hop/);
}
for (const side of [-1, 1]) {
  const { race, r } = start('reef');
  Object.assign(r, { y: side * 6.5, d: side * 4 });
  const box = race.platinum.loot.find(o => o.kind === 'box' && Math.sign(o.h) === side && o.d === r.d);
  r.s = box.s;
  race.platinum.collect(r);
  assert.ok(r.roll > 0, 'item row reachable at full swim depth');
}
{
  const { r, play } = start('multibawk');
  r.boost(0.2, 0.74, 'pad');
  r.boost(1.14, 0.5, 'pad');
  play(12);
  assert.equal(r.boostP, 0.74);
  play(18);
  assert.equal(r.boostP, 0.5, 'a bumper cannot renew a charged paddle');
  assert.ok(r.hit('swat', null));
  play(1);
  assert.equal(r.boostT, 0, 'a hit clears overlapping boosts');
}
{
  const glide = start('fall'),
    tuck = start('fall');
  glide.play(90, { hop: true, steer: 0.4 });
  tuck.play(90);
  assert.ok(glide.r.y > 4 && glide.r.d > 3 && tuck.r.y < -3);
  assert.ok(glide.r.v < tuck.r.v);
  for (let lap = 0; lap < 3; lap++) {
    const s = lap * DROP;
    assert.ok(Math.abs(mountainAngle(s + DROP) - mountainAngle(s) - Math.PI * 2) < 1e-6);
    assert.ok(altitude(s) > altitude(s + DROP) + 100);
  }
  assert.equal(altitude(FLIGHT - CHUTE), CHUTE);
  assert.equal(altitude(FLIGHT), 0);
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
    Object.assign(ball, { d: lane, s: KICKERS[0] - 28, v: 31 });
    shot.play(1, { hopP: power });
    assert.ok(ball.grounded && ball.armed === power, 'stripes charge a grounded ball');
    for (let i = 0; i < 140 && ball.grounded; i++) shot.play(1);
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
  assert.ok(!clear.r.done && clear.r.lap === 3 && clear.r.s < 1);
  assert.equal(clear.r.laps.length, 2);
  clear.r.s = race.track.len - 0.02;
  clear.play(1);
  assert.equal(clear.r.place_, 1);
  assert.equal(clear.r.laps.length, 3);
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
  const entries = CAST.map((_, i) => ({ id: CAST[(i + seed) % CAST.length].id }));
  const race = new Race(new Track(courses.at(-1)), { entries, seed, cls: 'rooster' });
  for (let i = 0; i < 120 * 145 && race.order.length < CAST.length; i++) race.step(dt, []);
  assert.equal(race.order.length, CAST.length, 'pinball finish seed ' + seed);
  assert.ok(race.order.every((r) => r.total >= race.track.len * 3 && r.laps.length === 3 && !r.estimated));
}
// The four newcomers' moves on all four Platinum courses.
for (const { id } of courses) {
  const duel = (bird, gap, ready = () => {}) => {
    const race = new Race(new Track(courses.find((c) => c.id === id)), { entries: [{ id: bird, human: 0 }, { id: 'ace', human: 1 }], seed: 5, cls: 'hen' }), seen = [];
    race.phase = 'race';
    race.on((t, e) => seen.push([t, e]));
    const [r, q] = race.racers;
    for (const [b, s] of [[r, 60], [q, 60 + gap]]) Object.assign(b, { s, z: s, total: s, d: 0, x: 0, y: 0, v: 20, safe: 0, kernels: 10 });
    ready(r, q);
    race.step(dt, [{ go: 1, steer: 0, move: true }, { go: 1, steer: 0 }]);
    return { race, r, q, saw: (t) => seen.filter(([k]) => k === t).map(([, e]) => e) };
  };
  const leap = duel('stilts', 5);
  assert.equal(leap.race.platinum.corn, 0.003, 'in races, spending corn beats saving it');
  assert.ok(leap.r.boostT > 0 && leap.saw('ducked')[0]?.r === leap.q && leap.q.scare > 0, id + ': Leapfrog');
  // A duck is a nuisance, not a disaster: speed comes back slowly here, so it must not cost what a tumble does.
  const after = (use) => {
    const d = duel('stilts', 5, (r, q) => { if (!use) r.kernels = 0; q.boost(1.5, 0.4, 'pad'); });
    d.q.safe = 9; // nothing else may knock it about
    for (let i = 0; i < 200; i++) d.race.step(dt, [{ go: 1, steer: 0 }, { go: 1, steer: 0 }]); // before the first jump
    return d.q.total;
  };
  const lost = after(false) - after(true);
  assert.ok(lost > 1 && lost < 18, `${id}: ducking costs ${lost.toFixed(1)}m`);
  const boot = duel('clomp', -4);
  assert.ok(boot.saw('hit')[0]?.kind === 'kick' && boot.q.busy && boot.r.boostT > 0, id + ': Donkey Kick');
  assert.ok(leap.r.top < duel('disco', 5).r.top, id + ': Stilts gives up some speed here');
  const levy = duel('duchess', 8, (r, q) => { q.item = 'golden'; q.itemN = 1; });
  assert.ok(levy.r.item === 'golden' && !levy.q.item, id + ': Royal Tax');
  const reach = duel('duchess', 30, (r, q) => { q.item = 'golden'; q.itemN = 1; });
  assert.ok(reach.r.item === 'golden', id + ': Royal Tax reaches further than on the road');
  const blow = duel('vane', 20);
  for (let i = 0; i < 12; i++) blow.race.step(dt, [{ go: 1, steer: 0 }, { go: 1, steer: 0 }]);
  assert.ok(blow.race.winds.length === 1 && blow.q.tail, id + ': Tailwind');
}
// A lapped bird can be right alongside: distance runs on from lap to lap, but the course does not.
for (const id of ['orbit', 'reef', 'multibawk']) for (const [bird, act] of [['ace', { item: true }], ['scorch', { move: true }]]) {
  const race = new Race(new Track(courses.find((c) => c.id === id)), { entries: [{ id: bird, human: 0 }, { id: 'disco', human: 1 }], seed: 5, cls: 'hen' });
  race.phase = 'race';
  const [r, q] = race.racers;
  Object.assign(r, { lap: 2, s: 60, d: 0, v: 20, kernels: 10, item: 'crow', itemN: 1 });
  Object.assign(q, { lap: 1, s: 64, d: 0, v: 20 });
  for (const b of [r, q]) {
    b.total = b.z = (b.lap - 1) * race.track.len + b.s;
    b.x = -b.d;
  }
  race.platinum.loot = [];
  race.step(dt, [{ go: 1, steer: 0, ...act }, { go: 1, steer: 0 }]);
  assert.ok(q.busy, `${bird} reaches a lapped bird on ${id}`);
}
// Being fished out of the sea is no time to spend an item or a move, or to be hit.
{
  const { race, r } = start('fall');
  Object.assign(r, { recovery: 1, item: 'pepper', itemN: 1, kernels: 10 });
  race.useItem(r);
  assert.ok(r.item === 'pepper' && !canMove(race, r) && !r.hit('crow', null, 0.6), 'nothing is wasted while recovering');
  r.recovery = 0;
  assert.ok(canMove(race, r), 'and moves come back afterwards');
}
// One Small Flap has real bends both ways, and never one too tight for its road.
{
  const turns = new Set();
  let tight = 0;
  for (let s = 0; s < 3 * LEG; s++) {
    const { k } = weave(s);
    tight = Math.max(tight, Math.abs(k));
    if (Math.abs(k) > 0.02 && s % LEG < ARC) turns.add(Math.floor(s / LEG) + ':' + Math.sign(k));
  }
  assert.ok(turns.size === 6, 'every moon bends both ways');
  assert.ok(tight * 11.5 < 0.75, 'and the inside kerb never folds over itself');
}
// Computer birds go round the rocks on those bends rather than through them.
{
  const track = new Track(courses.find((c) => c.id === 'orbit'));
  for (const cls of ['chick', 'rooster']) {
    const race = new Race(track, { entries: CAST.map(({ id }) => ({ id })), seed: 11, cls });
    assert.ok(race.racers.every((r) => r.total < -1.5), 'everyone lines up behind the start line');
    let rocks = 0;
    race.on((type, e) => { if (type === 'hit' && e.kind === 'swat') rocks++; });
    for (let i = 0; i < 120 * 240 && race.order.length < CAST.length; i++) race.step(dt, []);
    assert.ok(race.order.length === CAST.length && rocks < 10, `${rocks} rocks hit by the field in ${cls}`);
  }
}
// On a lap that joins up, finishers carry on round it, off the clock.
for (const id of ['orbit', 'reef', 'multibawk']) {
  const { race, r, play } = start(id);
  play(120 * 3, { go: 1, steer: 0 });
  Object.assign(r, { done: true, golden: 3, shell: 5, state: 'tumble', stateT: 0, stateLen: 1 });
  const { total, time, lap } = r, laps = r.laps.length, travelled = () => race.platinum.delta(r.s, from);
  const from = r.s;
  play(120 * 6);
  assert.ok(!r.golden && !r.shell && r.state === 'run', 'finishers recover on ' + id);
  assert.ok(travelled() > 60, `and keep going on ${id}: ${travelled().toFixed(0)} m`);
  assert.ok(r.time === time && r.laps.length === laps && r.lap === lap && r.total === total, 'without adding to their race on ' + id);
}
// Nobody waits for the results mid-tumble or wearing gold that has run out.
{
  const { race, r, play } = start('fall');
  Object.assign(r, { done: true, golden: 3, shell: 5, state: 'tumble', stateT: 0, stateLen: 1 });
  const { total, time } = r;
  play(120 * 6);
  assert.ok(!r.golden && !r.shell && r.state === 'run', 'finishers recover');
  assert.ok(r.total === total && r.time === time, 'without moving or running up the clock');
}
// The results come up as soon as the last player is home, with most of the field still racing. Nobody may vanish, and the wingsuits have to land.
for (const { id } of courses) {
  const race = new Race(new Track(courses.find((c) => c.id === id)), { entries: CAST.map((s, i) => ({ id: s.id, human: i === 0 ? 0 : null })), cls: 'hen', seed: 3, laps: 3 });
  for (let n = 0; race.order.length < 3 && n < 120 * 300; n++) race.step(1 / 120, []);
  const flying = race.racers.filter((r) => !r.done), high = flying.map((r) => r.z);
  race.finishAll();
  assert.deepEqual(race.racers.map((r) => r.place_).sort((a, b) => a - b), CAST.map((_, i) => i + 1), 'everyone has a place on ' + id);
  let jump = 0;
  for (let n = 0; n < 120 * 60; n++) {
    const was = race.racers.map((r) => r.z);
    race.step(1 / 120, []);
    race.racers.forEach((r, i) => { jump = Math.max(jump, Math.abs(r.z - was[i])); });
    assert.ok(race.racers.every((r) => [r.x, r.y, r.z, r.d, r.s].every(Number.isFinite)), 'nobody vanishes on ' + id);
  }
  assert.ok(jump < 1, `or leaps ahead on ${id}: ${jump.toFixed(2)} m in one step`);
  if (id === 'fall') flying.forEach((r, i) => assert.ok(high[i] < FLIGHT && r.z === FLIGHT && Math.abs(r.down - r.time) < 4 && Math.abs(r.d) < 11, r.spec.id + ' lands when the table says'));
}
console.log('Platinum course frames, launch, landing, currents, controls and pinball circuit passed.');
