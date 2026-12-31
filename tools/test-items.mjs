// Two pockets, holding an item behind you, throwing either way, and the newer items.
import { empty, full, HELD, ITEMS, MAGNET, ODDS, pocket, RAIN, SCARECROW, spend } from '../src/race/items.js';
import { Track } from '../src/race/path.js';
import { Race } from '../src/race/race.js';
import { CAST } from '../src/race/racer.js';
import { TRACKS } from '../src/tracks/index.js';

let bad = 0;
const ok = (v, what) => { if (!v) { bad++; console.log(' FAIL ', what); } return v; };
const DT = 1 / 120, farm = new Track(TRACKS.find((t) => t.id === 'farm'));

/** Birds lined up on the first straight. `gaps` are metres ahead of player 1, who is first in the list and only does what `inp` says. */
function scene(gaps = [], { ids = ['ace', 'marigold', 'disco', 'cotton'], mode = 'race', v = 24 } = {}) {
  const race = new Race(farm, { entries: ids.slice(0, gaps.length + 1).map((id, i) => ({ id, human: i })), cls: 'hen', seed: 5, mode });
  race.phase = 'race'; race.time = 30; race.targets = []; race.hazards = []; race.crests = []; race.rivals = [];
  const at = 40, inp = race.racers.map(() => ({ steer: 0, go: 0 })), log = [];
  race.racers.forEach((r, i) => { r.place(at + (i ? gaps[i - 1] : 0), 0); r.total = r.s; r.v = v; r.lap = 1; });
  race.rank(); race.on((t, e) => log.push([t, e]));
  const me = race.racers[0];
  return { race, me, others: race.racers.slice(1), inp, log, saw: (t) => log.find(([k]) => k === t)?.[1],
    give(item, n = 1) { me.item = item; me.itemN = n; },
    run(t, each) { for (let i = 0; i < t / DT; i++) { each?.(i); race.step(DT, inp); for (const x of inp) x.item = false; } } };
}
const hold = (s) => { s.inp[0].item = s.inp[0].hold = true; };
const letGo = (s, back = false) => { s.inp[0].hold = false; s.inp[0].back = back; };

// ---- the list
for (const k of Object.keys(ITEMS)) ok(ITEMS[k].name && ITEMS[k].tip && ODDS[k]?.length === 4, `${k} has a name, a tip and its chances`);
ok(HELD.every((k) => ITEMS[k]) && Object.keys(ODDS).every((k) => ITEMS[k]), 'no chances for an item that does not exist');
ok(['fox', 'rain', 'golden', 'chick'].every((k) => ODDS[k][0] === 0), 'first place never draws the strongest items');

// ---- two pockets
{
  const s = scene([20]), r = s.me; ok(!full(r), 'empty pockets have room');
  r.nextItem = 'pepper3'; pocket(r); ok(r.item === 'pepper3' && r.itemN === 3 && !full(r), 'the first item leaves room for another');
  r.nextItem = 'fried'; pocket(r); ok(r.item === 'pepper3' && r.spare === 'fried' && full(r), 'the second waits its turn, and that is all there is room for');
  spend(r); spend(r); ok(r.item === 'pepper3' && r.itemN === 1, 'a trio is used up one at a time'); spend(r);
  ok(r.item === 'fried' && r.itemN === 1 && !r.spare && !full(r), 'then the second moves over');
  r.roll = 1; ok(full(r), 'no picking up while the eggs still spin'); r.nextItem = 'shell'; s.race.useItem(r); ok(!r.item && s.saw('use')?.item === 'fried', 'the first can be used while the second spins');
  pocket(r); ok(r.item === 'shell', 'and what comes up takes its place'); empty(r); ok(!r.item && !r.spare && !r.trail, 'nothing is left at the finish');
}
{ const s = scene([], { mode: 'trial' }), r = s.me; s.give('pepper3', 3); ok(full(r) && s.race.pockets === 1, 'time trials keep to one pocket'); hold(s); s.run(0.05); ok(r.itemN === 2 && r.boostT > 0, 'and peppers go off at once there'); }

// ---- tap or hold
{ const s = scene([-60]); s.give('fried'); s.inp[0].item = true; s.run(0.02); ok(!s.me.item && s.race.things[0]?.t === 'fried' && !s.saw('trail'), 'a tap drops an egg at once'); }
{
  const s = scene([-60]); s.give('fried'); hold(s); s.run(0.5); ok(s.me.trail && s.me.item === 'fried' && !s.race.things.length, 'holding keeps it behind you');
  letGo(s); s.run(0.02); const x = s.race.things[0], ahead = (x.x - s.me.x) * Math.sin(s.me.dir) + (x.z - s.me.z) * Math.cos(s.me.dir); ok(!s.me.trail && !s.me.item && ahead < -1, 'letting go drops it');
}
for (const k of ['pepper', 'shell', 'golden', 'crow', 'magnet']) { const s = scene([30]); s.give(k); hold(s); s.run(0.05); ok(!s.me.trail && s.saw('use')?.item === k, `${k} can't be held, so it works straight away`); }

// ---- the other way
{
  const s = scene([-60]); s.give('fried'); s.inp[0].item = s.inp[0].back = true; s.run(0.02); const x = s.race.things[0]; ok(x.air, 'looking back lobs an egg ahead');
  s.run(1.2); ok(!x.air && !x.v && !x.dead, 'and it stays where it lands'); const p = s.race.track.main.delta(x.s, 40); ok(p > 25 && p < 48, `well up the road (${p.toFixed(0)} m)`); ok(s.saw('plop'), 'with a splat');
}
{ const s = scene([-22]); s.give('bowling'); s.inp[0].item = s.inp[0].back = true; s.run(1.6); ok(s.saw('hit')?.r === s.others[0], 'a Bowling Egg thrown behind hits the bird behind'); }
{ const s = scene([-30, 40]); s.give('chick'); s.inp[0].item = s.inp[0].back = true; s.run(0.02); ok(s.race.things[0].target === s.others[0], 'a chick thrown behind hunts the bird behind'); s.run(2.5); ok(s.saw('hit')?.r === s.others[0], 'and finds it'); }
{ const s = scene([40]); s.give('chick'); s.inp[0].item = true; s.run(4); ok(s.saw('hit')?.r === s.others[0], 'thrown ahead, it still hunts the bird ahead'); }

// ---- a shield
for (const [k, spec] of [['chick', { v: 45, r: 0.95 }], ['bowling', { v: 45, r: 1 }]]) {
  const s = scene([-60]); s.give('fried'); hold(s); s.run(0.1); const o = s.others[0];
  s.race.spawn(o, k, { yaw: s.me.dir, off: 0, life: 9, target: k === 'chick' ? s.me : null, ...spec }); const x = s.race.things[0]; x.x = s.me.x - Math.sin(s.me.dir) * 14; x.z = s.me.z - Math.cos(s.me.dir) * 14; s.race.track.locate(x);
  s.run(1.5); ok(s.saw('block') && !s.me.stat.hits && !s.me.item && !s.race.things.length, `what you hold stops a ${ITEMS[k].name} from behind, once`); ok(s.saw('boost')?.kind === 'block', 'and a good save gives you a push');
}
{ const s = scene([-5]); s.others[0].v = 40; s.give('fried'); hold(s); s.run(0.6); ok(s.saw('tripped')?.by === s.me && s.others[0].stat.hits === 1, 'whoever runs into it slips'); }
{ const s = scene([-60]); s.give('fried'); s.me.spare = 'shell'; s.me.spareN = 1; hold(s); s.run(0.1); s.me.hit('swat', null, 1); ok(!s.me.trail && s.me.item === 'shell', 'a tumble makes you drop it, but not what is in your other pocket'); }
{ const s = scene([-60]); s.give('fried'); hold(s); s.run(0.1); s.me.respawn(); ok(!s.me.trail && s.me.item === 'fried', 'falling off puts it back in your pocket'); s.run(2.5); ok(!s.race.things.length, 'and it stays there'); }

// ---- scarecrow
{
  const s = scene([-20]); s.give('scarecrow'); s.inp[0].item = true; s.run(1.3); const o = s.others[0], n = () => s.log.filter(([t]) => t === 'spooked').length;
  ok(n() === 1 && s.saw('spooked').r === o && o.scare > 0, 'a scarecrow frightens the bird behind'); ok(!s.log.some(([t, e]) => t === 'spooked' && e.r === s.me), 'but not the one who put it down'); s.run(2); ok(n() === 1, 'and only once');
}
const foxAt = (s, back) => { const o = s.others[0]; s.race.spawn(o, 'fox', { yaw: s.me.dir, off: 0, v: 45, life: 20, r: 1.7, target: s.me }); const x = s.race.things.at(-1); x.x = s.me.x - Math.sin(s.me.dir) * back; x.z = s.me.z - Math.cos(s.me.dir) * back; s.race.track.locate(x); return x; };
{ const s = scene([-80]); s.give('scarecrow'); s.inp[0].item = true; s.run(0.05); const f = foxAt(s, 22); s.run(1.5); ok(f.dead === 'scared' && s.saw('foxscared')?.r === s.me && !s.me.stat.hits, 'the Fox runs from a scarecrow on the road'); }
{ const s = scene([-80]); s.give('scarecrow'); hold(s); s.run(0.05); const f = foxAt(s, 16); s.run(1.5); ok(f.dead === 'scared' && !s.me.stat.hits && !s.me.item, 'and from one held behind you'); }
{ const s = scene([-80]); s.give('fried'); hold(s); s.run(0.05); const f = foxAt(s, 16); s.run(1.5); ok(f.dead === 'hit' && s.me.stat.hits === 1, 'but an egg does not stop it'); }

// ---- rain
{
  const s = scene([20, 60, -20]); s.give('rain'); s.race.useItem(s.me); const [near, first, behind] = s.others; ok(first.wet > near.wet && near.wet > 0 && !behind.wet && !s.me.wet, 'rain falls on everyone ahead, longest on first place');
  ok(first.wet <= RAIN.time[1] && near.wet >= RAIN.time[0], 'for a few seconds'); const dry = first.top; for (const x of s.inp) x.go = 1; s.run(1.6); ok(first.v < dry * (RAIN.top + 0.03) && behind.v > first.v, 'and slows them');
  s.run(5, () => s.race.racers.forEach((r, i) => { s.inp[i].steer = r.ai.drive(DT).steer; })); ok(!first.wet && first.v > dry * 0.95, `then it clears up (${first.v.toFixed(1)} of ${dry.toFixed(1)})`);
}
{ const s = scene([20]); s.others[0].shell = 9; s.give('rain'); s.race.useItem(s.me); ok(!s.others[0].wet && !s.others[0].shell, 'a Shell Helmet keeps you dry, once'); }
{ const s = scene([20]); s.others[0].golden = 5; s.give('rain'); s.race.useItem(s.me); ok(!s.others[0].wet, 'a Golden Egg does not notice'); }
{ const s = scene([-20]); s.give('rain'); s.race.useItem(s.me); ok(s.me.item === 'rain' && s.saw('nofox')?.item === 'rain', 'first place keeps it for later'); }

// ---- magnet
{
  const s = scene([40]), M = farm.main; s.give('magnet'); s.race.useItem(s.me); for (const x of s.inp) x.go = 1;
  s.race.targets = [[60, 5], [66, -5], [140, 5]].map(([at, d], id) => { const p = M.pos(at, d), g = farm.ground(M, at, d, {}); return { kind: 'corn', path: M, s: at, d, x: p.x, z: p.z, y: g.y, off: 0, id }; });
  const gap = s.others[0].total - s.me.total; s.run(2.2); ok(s.me.kernels === 2, `it pulls in corn from the sides of the road (${s.me.kernels})`); ok(s.me.tug === s.others[0] && s.others[0].total - s.me.total < gap - 1.5, 'and pulls you towards the bird ahead'); s.run(MAGNET.time); ok(!s.me.magnet && !s.me.tug, 'until it wears off');
}
{ const s = scene([-20]); s.give('magnet'); s.race.useItem(s.me); s.run(0.1); ok(!s.me.tug && s.me.magnet > 0, 'with nobody ahead it is only good for corn'); }

// ---- whole races: everybody finishes, everything gets used, and it all repeats exactly
const race = (id, seed, items = true) => {
  const T = id === 'farm' ? farm : new Track(TRACKS.find((t) => t.id === id)), R = new Race(T, { entries: CAST.map((c) => ({ id: c.id })), cls: 'rooster', seed, items }), used = {}; let most = 0;
  R.on((t, e) => { if (t === 'use' || t === 'trail') used[t === 'trail' ? 'trail' : e.item] = 1; }); for (let i = 0; i < 40000 && R.order.length < CAST.length; i++) { R.step(DT, []); most = Math.max(most, R.things.length); }
  return { R, used, most, sum: R.order.map((r) => r.spec.id + r.time.toFixed(4)).join() };
};
const all = {}; let most = 0;
for (const [id, seed] of [['farm', 3], ['farm', 4], ['pirate', 5]]) { const a = race(id, seed); ok(a.R.order.length === CAST.length, `everybody finishes on ${id}`); ok(a.R.order.every((r) => !r.item && !r.spare && !r.trail), 'with empty pockets'); Object.assign(all, a.used); most = Math.max(most, a.most); }
ok(race('farm', 3).sum === race('farm', 3).sum, 'the same race comes out the same'); ok(all.trail && all.magnet && all.scarecrow, `computer birds use the new items (${Object.keys(all).join(' ')})`); ok(most < 26, `the road never fills up (${most} at most)`);
{ const a = race('farm', 3, false); ok(!Object.keys(a.used).length && a.R.order.length === CAST.length, 'and there are none when items are off'); }
ok(SCARECROW.reach < 6.5, 'there is room to go round a scarecrow');

console.log(bad ? `${bad} item check${bad > 1 ? 's' : ''} failed.` : 'Pockets, holding, throwing both ways and the new items passed.');
process.exit(bad ? 1 : 0);
