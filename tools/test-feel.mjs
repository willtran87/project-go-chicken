// node tools/test-feel.mjs
// The rules that keep a race close and busy (src/race/feel.js), and that time trials don't have them.
import { BUMP, bumpAt, CHAIN, DRAFT, RIVALS, sparkRate } from '../src/race/feel.js';
import { Race } from '../src/race/race.js';
import { Track } from '../src/race/path.js';
import { CAST } from '../src/race/racer.js';
import { TRACKS } from '../src/tracks/index.js';

const DT = 1 / 120, tracks = Object.fromEntries(TRACKS.map((t) => [t.id, new Track(t)]));
const roads = TRACKS.filter((t) => !t.platinum);
let bad = 0;
const ok = (cond, text) => { if (!cond) { bad++; console.log('FAIL ', text); } };

/** One bird on an empty road, or with company. */
function solo(id, { mode = 'race', bird = 'ace', company = [] } = {}) {
  const race = new Race(tracks[id], { entries: [{ id: bird, human: 0 }, ...company.map((id, i) => ({ id, human: i + 1 }))], mode, seed: 4, items: false });
  race.phase = 'race'; race.hazards = []; race.targets = [];
  const heard = []; race.on((t, e) => heard.push([t, e]));
  const run = (time, input = () => ({ go: 1, steer: 0 })) => { for (let t = 0; t < time; t += DT) race.step(DT, race.racers.map((r) => ({ go: 1, steer: 0, brake: 0, hop: false, ...input(r, t) }))); };
  return { race, me: race.racers[0], heard, run, times: (k) => heard.filter(([t]) => t === k).length };
}

// ---- bumps
for (const def of roads) {
  const race = new Race(tracks[def.id], { entries: CAST.map(({ id }) => ({ id })) }), M = race.track.main;
  ok(race.crests.length >= 2, `${def.id} has bumps to trick off (${race.crests.length})`);
  for (const b of race.crests) {
    const top = M.wrap(b.s0 + b.len / 2), near = (s, room) => Math.abs(M.delta(s, top)) < room;
    ok(!M.metaAt(top).gap && Math.abs(M.val(M.k, top)) < 0.016, `${def.id}: the bump at ${top.toFixed(0)} is on a straight`);
    ok(!race.targets.some((t) => t.path === M && near(t.s, b.len / 2 + 1)), `${def.id}: nothing to pick up is buried in the bump at ${top.toFixed(0)}`);
    ok(!race.hazards.some((h) => h.path === M && near(h.s0, 9 + (h.along ?? 0))), `${def.id}: the bump at ${top.toFixed(0)} is clear of hazards`);
    ok(!race.track.zones.some((z) => z.path === M && near(z.s0, 12)), `${def.id}: the bump at ${top.toFixed(0)} is clear of pads and ramps`);
  }
}
const overBump = (press) => {
  const p = solo('stadium'), b = p.race.crests[0], M = b.path;
  p.me.place(M.wrap(b.s0 - 8), 0); p.me.v = 26;
  let boosted = 0; p.race.on((t, e) => { if (t === 'boost' && e.kind === 'trick') boosted++; });
  p.run(1.6, (r) => { const e = M.delta(r.s, b.s0), hop = press !== null && e >= press && !p.done; if (hop) p.done = true; return { hopP: hop, hop }; });
  return { ...p, boosted };
};
{
  const rolled = overBump(null), early = overBump(0.6), late = overBump(3.6), missed = overBump(-6);
  ok(rolled.times('launch') === 1 && !rolled.boosted && rolled.me.grounded && rolled.me.v > 25, 'rolling over a bump is a small hop that costs nothing');
  ok(early.times('trick') === 1 && early.boosted === 1, 'hop on the way up is a trick at the top');
  ok(late.times('trick') === 1 && late.boosted === 1, 'so is hop just after the top');
  ok(!missed.boosted, 'hopping well before the bump is not');
  ok(BUMP.boost[0] < 0.75 && BUMP.boost[1] < 0.3, 'a ramp is still worth more than a bump');
}

// ---- slides
{
  const bend = (id) => { const M = tracks[id].main; let at = 0; for (let s = 0; s < M.len; s += 2) if (Math.abs(M.val(M.k, s)) > Math.abs(M.val(M.k, at))) at = s; return at; };
  const { me, race } = solo('stadium'), M = me.path, at = bend('stadium');
  me.place(at, 0); me.drift = Math.sign(M.val(M.k, at)); me.level = 0;
  ok(sparkRate(me) === 1.5, 'the first spark comes sooner in a bend');
  me.drift *= -1; ok(sparkRate(me) === 1, 'but not when sliding the wrong way');
  let straight = 0; for (let s = 0; s < M.len; s += 2) if ([-6, 0, 6, 12].every((e) => Math.abs(M.val(M.k, s + e)) < 0.004)) straight = s;
  me.place(straight, 0); me.drift = 1; ok(sparkRate(me) === 1, 'or when weaving along a straight');
  const lengths = []; race.on((t, e) => { if (t === 'boost' && e.kind === 'drift') lengths.push(e.t); });
  const slide = () => { me.drift = 1; me.level = 1; me.endDrift(true); };
  for (let i = 0; i < CHAIN.most + 2; i++) slide();
  ok(lengths[1] > lengths[0] && lengths[CHAIN.most - 1] > lengths[1] && lengths.at(-1) === lengths[CHAIN.most - 1], 'each slide in a chain is worth more, up to a limit');
  for (let t = 0; t < CHAIN.time + 0.1; t += DT) race.step(DT, [{ go: 0, steer: 0 }]);
  slide(); ok(lengths.at(-1) === lengths[0], 'wait too long and the chain starts again');
}

// ---- slipstream
{
  const tuck = (gap, side, mode) => {
    const p = solo('stadium', { company: ['bertha'], mode }), [me, it] = p.race.racers, M = me.path;
    let s = 0; for (let k = 0; k < M.len; k += 2) if (Array.from({ length: 40 }, (_, i) => k + i * 2).every((q) => Math.abs(M.val(M.k, q)) < 0.006)) { s = k; break; }
    me.place(s, 0); it.place(s + gap, side); me.v = it.v = 24; me.top = it.top; let after = null;
    p.race.crests = [];
    p.race.on((t, e) => { if (t === 'boost' && e.kind === 'draft' && e.r === me) after ??= p.race.time; });
    p.run(1.25); return after;
  };
  const after = tuck(8, 0, 'race');
  ok(after > DRAFT.time - 0.05 && after < 1.1, `tucking in throws you past in under a second (${after?.toFixed(2)})`);
  ok(tuck(8, 5, 'race') === null, 'but not from the next lane');
  ok(tuck(8, 0, 'trial') === null, 'and the old, slower rule still holds without the race rules');
}

// ---- rivals
{
  const field = (human, cls, more = {}) => new Race(tracks.farm, { entries: CAST.map(({ id }, i) => ({ id, ...(i === 7 && human ? { human: 0 } : {}) })), cls, seed: 9, ...more });
  for (const cls of ['chick', 'hen', 'rooster']) ok(field(true, cls).rivals.length === RIVALS[cls].count, `${cls} has its rivals`);
  ok(!field(false, 'hen').rivals.length, 'nobody is singled out when only computers race');
  ok(field(true, 'hen', { rivals: ['pip', 'cotton', 'ace', 'disco'] }).rivals.map((r) => r.spec.id).join() === 'pip,cotton,ace', 'in a cup they are the ones closest to winning it');
  ok(RIVALS.chick.near < RIVALS.hen.near && RIVALS.hen.near < RIVALS.rooster.near && RIVALS.rooster.near < 1, 'they press harder in the faster classes, but never outrun you alongside');
  // A driver no better than the class should be raced to the end, not left alone in front.
  let near = 0, n = 0, last = 0; const races = 8;
  for (let k = 0; k < races; k++) {
    const race = new Race(tracks[['farm', 'forest', 'golf', 'pirate'][k % 4]], { entries: CAST.map((_, i) => ({ id: CAST[(i * 5 + k) % CAST.length].id, ...(i === 7 ? { human: 0 } : {}) })), cls: 'hen', seed: 60 + k * 23 });
    const me = race.racers[7]; let took = 0; me.ai.skill = 0.62;
    race.on((t, e) => { if (t === 'rank' && e.r === me && !me.done) took = race.time; });
    for (let i = 0; i < 40000 && !me.done; i++) {
      race.step(DT, [race.phase === 'count' ? { go: 0 } : { ...me.ai.drive(DT) }]);
      if (race.phase === 'race' && i % 60 === 0) { n++; if (race.racers.some((q) => q !== me && Math.abs(q.total - me.total) < 10)) near++; }
    }
    last += took / me.time / races;
  }
  ok(near / n > 0.33, `somebody is close by for much of the race (${Math.round((100 * near) / n)}%)`);
  ok(last > 0.6, `and places still change late on (last at ${Math.round(100 * last)}%)`);
}

// ---- time trials keep the old rules
for (const def of roads) {
  const race = new Race(tracks[def.id], { entries: [{ id: 'ace', human: 0 }], mode: 'trial', items: false });
  ok(!race.lively && !race.crests.length && !race.rivals.length && !bumpAt(race, race.track.main, 100, 0), `${def.id}: a time trial has none of this`);
}

console.log(bad ? `\n${bad} problems` : 'Rivals, slides, slipstream and bumps passed; time trials keep their old rules.');
process.exit(bad ? 1 : 0);
