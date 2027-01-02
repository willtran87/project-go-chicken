// Does every bird have a fair chance on the Platinum courses?
//   node tools/test-fair.mjs [races per course and class] [first race]
// Sixteen computer birds race from shuffled starting places, one course per thread.
// Average time says more than wins in a small sample, so that is what the check uses.
import assert from 'node:assert/strict';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CAST, statTop } from '../src/race/racer.js';
import { Race } from '../src/race/race.js';
import { Track } from '../src/race/path.js';
import { TRACKS } from '../src/tracks/index.js';

const courses = TRACKS.filter((t) => t.platinum), classes = ['chick', 'hen', 'rooster'];

function grid(k) {
  const order = CAST.map((c) => c.id);
  let s = 911 + k * 7919;
  const random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 9; i++) random();
  for (let j = order.length - 1; j > 0; j--) {
    const i = Math.floor(random() * (j + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((id) => ({ id }));
}

function run({ id, first, n }) {
  const track = new Track(TRACKS.find((t) => t.id === id)), out = [];
  for (const cls of classes) for (let k = first; k < first + n; k++) {
    const race = new Race(track, { entries: grid(k), cls, seed: 5000 + k * 131 });
    for (let i = 0; i < 48000 && race.order.length < CAST.length; i++) race.step(1 / 120, []);
    assert.equal(race.order.length, CAST.length, `everyone finishes ${id}`);
    out.push({ id, cls, order: race.order.map((r) => r.spec.id), time: race.order.map((r) => r.time) });
  }
  return out;
}

if (!isMainThread) parentPort.postMessage(run(workerData));
else {
  // Saved times and ghosts come from time trials, so those keep the birds' own speeds.
  for (const def of courses) {
    const track = new Track(def), entries = CAST.map((c) => ({ id: c.id }));
    const trial = new Race(track, { entries, mode: 'trial', items: false });
    for (const r of trial.racers) assert.equal(r.top, statTop(r.spec.top), `${r.spec.name} keeps its own speed in trials`);
    const tops = new Race(track, { entries }).racers.map((r) => r.top);
    assert.equal(Math.max(...tops), tops[CAST.findIndex((c) => c.id === 'scorch')], 'Scorch is still the fastest');
  }

  const n = +(process.argv[2] ?? 6), first = +(process.argv[3] ?? 0);
  const races = (await Promise.all(courses.map(({ id }) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { id, first, n } }).once('message', done).once('error', fail);
  })))).flat();
  const mean = (f) => races.reduce((a, r) => a + f(r), 0) / races.length;
  const rows = CAST.map(({ id, name }) => ({
    bird: name,
    wins: Math.round(100 * mean((r) => +(r.order[0] === id))) + '%',
    place: +mean((r) => r.order.indexOf(id) + 1).toFixed(1),
    'seconds from average': +mean((r) => r.time[r.order.indexOf(id)] - r.time.reduce((a, t) => a + t) / CAST.length).toFixed(2),
  }));
  console.log(`${races.length} races on ${courses.length} Platinum courses`);
  console.table(rows);
  for (const r of rows) assert.ok(Math.abs(r['seconds from average']) < 0.85, `${r.bird} is ${r['seconds from average']} s from the average`);
  console.log('Every bird has a fair chance on the Platinum courses.');
}
