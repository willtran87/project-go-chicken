// Exercise course-specific rules without a browser. The full-field test is test-sim.mjs.
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { tourHazard } from '../src/render/tour-actors.js';
import { Race } from '../src/race/race.js';
import { Track } from '../src/race/path.js';
import { CUPS, TRACKS } from '../src/tracks/index.js';

const tick = 1 / 120;
const start = (id, cls = 'hen') => {
  const race = new Race(new Track(TRACKS.find((t) => t.id === id)), { entries: [{ id: 'ace', human: 0 }], cls, seed: 11 });
  race.phase = 'race';
  const [r] = race.racers;
  r.lap = 1;
  return { race, r };
};
const run = (race) => race.step(tick, [{ steer: 0, go: 1 }]);

assert.deepEqual(
  CUPS.map((c) => c.tracks.length),
  [4, 4, 4, 4],
);
assert.equal(new Set(TRACKS.map((t) => t.id)).size, 16);
for (const def of TRACKS.slice(4).filter((t) => !t.platinum)) {
  const { race, r } = start(def.id);
  const [fork] = race.track.branches;
  assert.ok(fork.path.len < fork.span, def.id + ' has a shorter alternate route');
  assert.equal(race.hoops.length, 3);
  for (const h of race.hoops) {
    const p = h.path.pos(h.s, h.d),
      count = r.hoopCount;
    Object.assign(r, {
      path: h.path,
      x: p.x,
      y: h.y - 1.45,
      z: p.z,
      dir: p.yaw,
      s: h.s,
      d: h.d,
      grounded: false,
      vy: 0,
      total: race.track.toMain(h.path, h.s),
      v: 20,
    });
    run(race);
    run(race);
    assert.equal(r.hoopCount, count + 1, def.id + ' hoop is counted once');
  }
  // Keep a straight racing line from takeoff. The drum requires lining up at its exit.
  for (const [index, data] of def.hoops.entries()) {
    if (data.height < 4) continue;
    for (const cls of ['chick', 'hen', 'rooster']) {
      const { race: test, r: bird } = start(def.id, cls);
      const target = test.hoops[index];
      bird.place(target.s - (def.id === 'wash' ? 21 : 48), target.d);
      bird.total = bird.s;
      bird.v = bird.top * test.pace;
      for (let i = 0; i < 410 && bird.s < target.s + 2; i++) {
        bird.dir = bird.path.pos(bird.s).yaw;
        run(test);
      }
      assert.ok(bird.hoops & target.bit, def.id + ' aerial hoop ' + index + ' at ' + cls + ' pace');
    }
  }
  assert.equal(r.hoops, 7);
  assert.ok(r.boostT > 1.7);
}

{
  const { race, r } = start('snow');
  for (const [index, end] of race.sectors.entries()) {
    r.total = end - 0.01;
    race.lapCheck(r);
    assert.equal(r.laps.length, index);
    r.total = end;
    race.lapCheck(r);
    assert.equal(r.laps.length, index + 1);
  }
  assert.ok(r.done && r.total < race.track.len);
}
{
  const { race, r } = start('golf');
  const hole = race.track.zones.find((z) => z.t === 'cup');
  r.place(hole.s0 + 1, hole.d);
  r.v = 25;
  r.total = r.s;
  run(race);
  assert.ok(r.total > hole.s0 + hole.skip && r.boostT > 0);
  assert.ok(Math.abs(r.total - r.s) < 0.01);
}
{
  const { race, r } = start('museum');
  const rex = race.hazards.find((h) => h.t === 'chase');
  race.placeHazard(rex, 2);
  assert.equal(rex.on, false);
  r.lap = race.laps;
  race.placeHazard(rex, 2);
  assert.ok(rex.on && rex.s > rex.s0);
}
for (const id of ['park', 'pirate', 'express']) {
  const { race, r } = start(id);
  for (const h of race.hazards.filter((h) => h.prize)) {
    Object.assign(r, { s: h.s, d: h.d, path: h.path, y: h.y });
    race.hazardHits();
    race.hazardHits();
  }
  if (id === 'park') {
    assert.equal(r.stars, 3);
    assert.equal(r.boostT, 2);
  }
  if (id === 'pirate') assert.equal(r.kernels, 10);
  if (id === 'express') {
    assert.equal(r.mail, true);
    r.onZone(race.track.zones.find((z) => z.delivery));
    assert.equal(r.mail, false);
    assert.ok(r.boostT > 1.8);
  }
}

// Finishers are still moving for the camera while other players race.
{
  const race = new Race(new Track(TRACKS[0]), {
    entries: [{ id: 'ace', human: 0 }, { id: 'cotton', human: 1 }, { id: 'pip', human: 2 }],
  });
  const [winner, next, last] = race.racers;
  winner.lap = race.laps;
  winner.total = race.laps * race.track.len;
  winner.roll = 1;
  race.lapCheck(winner);
  assert.ok(winner.done && !winner.roll);
  const box = race.targets.find((t) => t.kind === 'box');
  winner.place(box.s, box.d);
  race.pickups(winner);
  assert.equal(box.off, 0);
  assert.equal(winner.hit('swat', last), false);
  next.place(box.s, box.d + 0.1);
  const { x, z } = next;
  race.bumps();
  assert.deepEqual([next.x, next.z], [x, z]);
  race.pickups(next);
  assert.ok(box.off > 0);
  last.item = 'fox';
  last.itemN = 1;
  race.useItem(last);
  assert.equal(race.things[0].target, next);
  race.finishAll();
  assert.ok(!winner.estimated && next.estimated && last.estimated);
}

// Sweep both the original and tour hazards through a full period, including off-axis travel.
// Use the actual rendered meshes for the slams, not just their hit boxes.
for (const def of TRACKS) {
  const { race, r } = start(def.id);
  const view = { t: 0, warnDisc() {} };
  r.lap = race.laps;
  for (const egg of race.targets.filter((t) => t.kind === 'box')) {
    for (const corn of race.targets.filter((t) => t.kind === 'corn')) {
      assert.ok(Math.hypot(egg.x - corn.x, egg.y - corn.y, egg.z - corn.z) > 2, def.id + ' egg overlaps corn');
    }
  }
  for (const hoop of race.hoops) {
    assert.ok(hoop.y - hoop.path.pos(hoop.s, hoop.d).y >= 3.6, def.id + ' hoop cuts into the road');
    for (const b of race.targets) {
      if (b.path !== hoop.path || Math.abs(b.s - hoop.s) > 1.7) continue;
      const radial = Math.hypot(b.d - hoop.d, b.y + (b.kind === 'corn' ? 1 : 1.55) - hoop.y);
      assert.ok(Math.abs(radial - 3) > (b.kind === 'corn' ? 1.05 : 1.65), def.id + ' pickup overlaps rim');
    }
  }
  for (const h of race.hazards) {
    const actor = h.t === 'stomp' && tourHazard(h, view);
    const probe = new Raycaster(new Vector3(h.x, h.y - 1, h.z), new Vector3(0, 1, 0), 0, 30);
    const label = def.id + ' ' + h.kind + ' at ' + h.at;
    for (let step = 0; step < 100; step++) {
      view.t = (1 + step / 100 - h.phase) * (h.period ?? 1);
      race.placeHazard(h, view.t);
      if (actor) {
        actor.up();
        actor.g.updateMatrixWorld(true);
        const height = probe.intersectObject(actor.g, true)[0]?.distance - 1;
        assert.ok(Number.isFinite(height), label + ' lost its strike position');
        if (h.lift === 0) assert.ok(Math.abs(height) < 0.2, label + ' missed the road');
        if (h.lift === 1) assert.ok(height > 8, label + ' did not lift');
        if (!h.on) assert.ok(height > 2.15, label + ' blocks an open lane');
      }
      if (!h.on) continue;
      for (const b of race.targets) {
        const size = b.kind === 'corn' ? 0.9 : 1.4;
        if (h.t === 'roll' && h.path === b.path) {
          assert.ok(Math.abs(b.d) > h.half + size || Math.abs(h.path.delta(b.s, h.s)) > 2.62 + size, label + ' overlaps ' + b.kind);
        }
        const clearance = (h.t === 'chase' ? 7 : h.kind === 'tractor' ? 6.3 : h.r) + size;
        if (Math.abs(b.y - h.y) < 4) assert.ok(Math.hypot(h.x - b.x, h.z - b.z) >= clearance, label + ' overlaps ' + b.kind);
      }
    }
  }
}

console.log('Animation clearance, cup routes, hoops, downhill timing and special rewards passed.');
