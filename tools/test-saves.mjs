// What the game remembers between visits: automatic picture quality and a cup in progress.
import assert from 'node:assert/strict';
import { dropQuality, openCup, openQuality, packCup, standings } from '../src/core/saves.js';
import { CAST } from '../src/race/racer.js';
import { CUPS } from '../src/tracks/index.js';

const DAY = 864e5, now = 1.8e12;

// quality
assert.equal(openQuality(null, now).q, 'high', 'a new player starts on high');
assert.equal(openQuality('nonsense', now).q, 'high');
assert.equal(openQuality({ q: 7 }, now).q, 'high');
assert.equal(openQuality('low', now).q, 'medium', 'an older save goes up a step');
let q = dropQuality(openQuality(null, now), now);
assert.deepEqual([q.q, q.wait], ['medium', 1]);
assert.equal(openQuality(q, now + DAY / 2).q, 'medium', 'not on the same day');
q = openQuality(q, now + 1.1 * DAY);
assert.equal(q.q, 'high', 'but the next day it tries again');
q = dropQuality(q, now + 1.1 * DAY);
assert.equal(openQuality(q, now + 2.5 * DAY).q, 'medium', 'a computer that is always slow is asked less often');
assert.equal(openQuality(q, now + 3.2 * DAY).q, 'high');
q = openQuality({ q: 'low', at: now, wait: 1 }, now + 5 * DAY);
assert.equal(q.q, 'medium');
assert.equal(openQuality(q, now + 5.1 * DAY).q, 'medium', 'one step at a time');
for (let i = 0; i < 9; i++) q = dropQuality(q, now);
assert.deepEqual([q.q, q.wait], ['low', 14], 'never more than two weeks');

// a cup in progress
const pts = Object.fromEntries(CAST.map((c, i) => [c.id, { id: c.id, human: i === 3 ? 0 : i === 8 ? 1 : null, pts: i, wins: 0 }]));
for (const tour of CUPS) for (const n of [0, 1, 2]) {
  const saved = JSON.parse(JSON.stringify(packCup({ tour, n, pts }, 'rooster', [{ bird: 3 }, { bird: 8 }]))), c = openCup(saved);
  assert.equal(c.tour, tour);
  assert.deepEqual([c.n, c.cls, c.birds, c.pts], [n + 1, 'rooster', [3, 8], pts]);
}
const good = packCup({ tour: CUPS[0], n: 0, pts }, 'hen', [{ bird: 0 }]);
assert.ok(openCup(good));
const legacy = Object.fromEntries(Object.entries(pts).slice(0, 12));
const resumed = openCup({ ...good, pts: legacy });
assert.equal(resumed.pts.vane.pts, legacy.vane.pts + 4);
assert.deepEqual(resumed.pts.dottie, { id: 'dottie', human: null, pts: 0, wins: 0 });
assert.equal(Object.keys(resumed.pts).length, 16);
assert.deepEqual(openCup({ ...good, birds: ['lucky', 'tock', 'dottie', 'houdini'] }).birds, [12, 13, 14, 15]);
for (const [what, bad] of Object.entries({
  nothing: null, text: 'cup', 'no such cup': { ...good, tour: 'tin' }, 'no such class': { ...good, cls: 'goose' }, 'a fifth race': { ...good, n: 4 }, 'race zero': { ...good, n: 0 }, 'half a race': { ...good, n: 1.5 },
  'no birds': { ...good, birds: [] }, 'birds as text': { ...good, birds: 'ace' }, 'an unknown bird': { ...good, birds: ['dodo'] }, 'one bird twice': { ...good, birds: ['ace', 'ace'] }, 'no points': { ...good, pts: undefined }, 'a bird without points': { ...good, pts: { ace: pts.ace } },
})) assert.equal(openCup(bad), null, what);
assert.deepEqual(standings({ a: { id: 'a', pts: 9, wins: 0 }, b: { id: 'b', pts: 12, wins: 0 }, c: { id: 'c', pts: 12, wins: 1 } }).map((p) => p.id), ['c', 'b', 'a']);

console.log('saves: all good');
