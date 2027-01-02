// Checks every signature move against the race rules, with no graphics, and that saved controls get a key for it.
import { Controls } from '../src/core/controls.js';
import { MOVES, kickable, whyNot } from '../src/race/moves.js';
import { Track } from '../src/race/path.js';
import { Race, POINTS } from '../src/race/race.js';
import { CAST, GALE } from '../src/race/racer.js';
import { TRACKS } from '../src/tracks/index.js';

let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(`${c ? '  ok  ' : ' FAIL '} ${t}`); };
const track = new Track(TRACKS.find((t) => t.id === 'farm')), DT = 1 / 120, IDLE = { steer: 0, go: 1, brake: 0, hop: false };

/** Two birds on an empty straight: `me` at 60, the other `gap` ahead of them and `side` across. */
function pair(id, { gap = 5, side = 0, corn = 10, ...cfg } = {}) {
  const race = new Race(track, { entries: [{ id, human: 0 }, { id: id === 'ace' ? 'disco' : 'ace', human: 1 }], cls: 'hen', seed: 3, ...cfg }), [me, it] = race.racers, seen = [];
  race.phase = 'race'; race.hazards = []; race.targets = []; race.on((t, e) => seen.push([t, e]));
  me.place(60, 0); it.place(60 + gap, side); me.total = me.s; it.total = it.s; for (const r of [me, it]) r.v = 20; me.kernels = corn;
  const run = (sec, a = {}, b = {}) => { for (let t = 0; t < sec; t += DT) race.step(DT, [{ ...IDLE, ...a }, { ...IDLE, ...b }]); }, tap = (a = {}) => race.step(DT, [{ ...IDLE, ...a, move: true }, IDLE]);
  return { race, me, it, run, tap, saw: (t) => seen.filter(([k]) => k === t).map(([, e]) => e) };
}

ok(CAST.length === 16 && new Set(CAST.map((b) => b.id)).size === 16 && POINTS.length === CAST.length && POINTS.every((n, i) => n > 0 && (!i || n < POINTS[i - 1])), 'all sixteen birds have distinct places and cup scores');
ok(CAST.every((c) => MOVES[c.id]?.name && MOVES[c.id].tip && MOVES[c.id].corn > 0 && MOVES[c.id].corn <= 10), 'every bird has a move it can afford');
{
  const { racers } = new Race(track, { entries: CAST.map(({ id }) => ({ id })) });
  ok(racers.at(-1).total >= -39.1 && racers.every((r, i) => !i || racers[i - 1].total > r.total), 'all sixteen road starters fit the same run-up');
  ok(racers.every((r, i) => racers.slice(i + 1).every((q) => Math.hypot(q.x - r.x, q.z - r.z) > 3)), 'the starting grid leaves room between birds');
}
for (const { id } of CAST) {
  const need = MOVES[id].corn, slide = (p) => { if (id === 'houdini') { p.me.item = 'crow'; p.me.itemN = 1; } if (id === 'marigold') { p.me.drift = 1; p.me.charge = 0.1; } if (id === 'stilts' || id === 'duchess') { p.it.place(66, 0); p.it.total = p.it.s; p.it.v = 20; p.it.item = 'crow'; p.it.itemN = 1; } }; // two of them need somebody to use it on
  const p = pair(id, { gap: 60, corn: need }); slide(p); p.tap({ hop: true, steer: 1 }); ok(p.me.kernels === 0 && p.saw('move').length === 1, `${MOVES[id].name} costs ${need} corn`);
  const q = pair(id, { gap: 60, corn: need - 1 }); slide(q); q.tap({ hop: true, steer: 1 }); ok(q.me.kernels === need - 1 && !q.saw('move').length && q.saw('nomove').length === 1, `${MOVES[id].name} needs all of it`);
}
{ const p = pair('lucky', { gap: 1, side: 2 }); p.me.v = 29; p.it.v = 10; p.tap(); p.run(0.17);
  ok(p.saw('boost').filter((e) => e.kind === 'pass').length === 1 && p.me.moveT === 0, 'a close overtake pays out once');
  const q = pair('lucky', { gap: 1, side: 5 }); q.me.v = 29; q.it.v = 10; q.tap(); q.run(0.17);
  ok(q.me.moveT > 0 && !q.saw('boost').some((e) => e.kind === 'pass'), 'passing wide earns no extra boost'); }
{ const p = pair('tock', { gap: 60 }); p.tap(); p.run(0.9); ok(!p.me.boostT, 'the key winds for a second'); p.run(0.2);
  ok(p.me.boostT > 1.6 && p.saw('boost').filter((e) => e.kind === 'windup').length === 1, 'Wind Up releases one long boost');
  const q = pair('tock', { gap: 60 }); q.tap(); q.me.hit('bowling', q.it, 1); q.run(1.2); ok(!q.saw('boost').some((e) => e.kind === 'windup'), 'getting hit interrupts the wind-up'); }
{ const p = pair('dottie'); p.tap(); ok(p.it.scare > 0 && !p.me.hit('bowling', p.it, 1), 'Chicken Crossing slows traffic ahead and protects Dottie');
  const q = pair('dottie', { gap: -5 }); q.tap(); ok(!q.it.scare, 'no stop signal behind'); }
{ const p = pair('houdini'); p.tap(); ok(p.me.kernels === 10 && whyNot(p.race, p.me), 'nothing to copy costs nothing');
  p.me.item = 'pepper3'; p.me.itemN = 2; p.tap(); p.tap();
  ok(p.me.itemN === 2 && p.me.spare === 'pepper3' && p.me.spareN === 2 && p.saw('itemready').length === 1 && p.me.kernels === 5, 'Sleight of Wing copies remaining charges once into a free pocket'); }
{ const p = pair('ace', { mode: 'trial', items: false }); p.tap(); ok(p.me.kernels === 10 && !p.saw('move').length, 'no moves against the clock'); }
{ const p = pair('ace', { gap: 60 }); p.tap(); ok(p.me.boostT > 0 && p.me.boostT < 1.35 && p.me.boostP < 0.42, 'Early Bird is a boost, and less than a pepper'); }
{ const p = pair('marigold', { gap: 60 }); p.tap(); ok(p.me.kernels === 10, 'Hard Corner does nothing outside a slide'); p.me.drift = 1; p.me.charge = 0.1; p.tap({ hop: true, steer: 1 }); p.run(0.05, { hop: true, steer: 1 }); ok(p.me.level === 1, 'and goes up a colour in one'); }
{ const out = (charge, use) => { const p = pair('marigold', { gap: 60 }), o = { hop: true, steer: 1 }; p.me.drift = 1; p.me.charge = charge; p.run(DT, o); if (use) p.tap(o); p.run(DT, o); p.run(DT, { steer: 1 }); return p.me; }, a = out(1.5), b = out(0.8, true); // both let go on the second colour
   ok(a.boostT > 0 && b.boostT > a.boostT * 1.4 && b.boostP > a.boostP + 0.05, `and the boost beats the same colour without it (${a.boostT.toFixed(1)}s to ${b.boostT.toFixed(1)}s)`); }
{ const p = pair('squeaks', { gap: 60 }); p.tap(); const hit = p.me.hit('bowling', p.it, 1); ok(!hit && p.me.state === 'run' && p.me.boostT > 0 && p.saw('spring').length === 1, 'Boing turns a hit into a push'); p.me.safe = 0; ok(p.me.hit('bowling', p.it, 1) !== false && p.me.state !== 'run', 'but only one'); }
{ const p = pair('pip', { gap: 60 }); p.tap(); ok(p.me.hit('bowling', p.it, 1) === false && p.me.state === 'run', 'Too Small to Hit: eggs miss'); p.run(MOVES.pip.time + 0.1); p.me.safe = 0; p.me.hit('bowling', p.it, 1); ok(p.me.state !== 'run', 'until it wears off'); }
{ const p = pair('disco', { gap: -6 }); p.tap(); ok(p.it.scare > 1 && p.me.scare === 0, 'Mirror Ball slows a bird behind'); const q = pair('disco', { gap: 6 }); q.tap(); ok(q.it.scare === 0, 'and not one in front'); const f = pair('disco', { gap: -30 }); f.tap(); ok(f.it.scare === 0, 'nor one far back'); }
{ const p = pair('bertha', { gap: 1, side: 0.6 }); p.tap(); p.run(0.4); ok(p.saw('shove').length > 0 && Math.abs(p.it.d) > 1.5, `Right of Way shoves a bird aside (${p.it.d.toFixed(1)} across)`); ok(p.me.hit('bowling', p.it, 1) === false && p.me.state === 'run', 'and nothing knocks her over'); ok(p.me.boostT <= 0, 'with no extra speed'); }
{ const p = pair('cotton', { gap: 60 }), up = (q) => { let h = 0, t = 0; q.run(DT); while (!q.me.grounded && t < 6) { h = Math.max(h, q.me.y - q.me.g.y); q.run(DT); t += DT; } return [h, t]; }; p.tap(); const [h, t] = up(p); ok(h > 3 && t > 1.2 && t < 4, `Fluff Up clears ${h.toFixed(1)} high for ${t.toFixed(1)}s`); }
{ const p = pair('scorch', { gap: 6 }); p.race.spawn(p.it, 'fried', { yaw: 0, off: -3, v: 0, life: 60, r: 1.15 }); p.tap(); p.run(0.1); ok(p.it.state !== 'run' && p.saw('hit')[0]?.kind === 'roast', 'Dragon Breath roasts the bird ahead'); ok(p.race.things.length === 0, 'and burns an egg in the way'); const q = pair('scorch', { gap: -5 }); q.tap(); q.run(0.5); ok(q.it.state === 'run', 'but not one behind'); }
// the four newcomers
{ const p = pair('stilts', { gap: 60 }); p.tap(); ok(p.me.kernels === 10 && p.saw('nomove').length === 1, 'Leapfrog keeps the corn with nobody to jump'); }
{ // a move that can't be used says what is really in the way
  const s = pair('stilts', { gap: 60 }), d = pair('duchess', { gap: 60 }), m = pair('marigold', { gap: 60 }), a = pair('ace', { gap: 60 }), say = (p) => whyNot(p.race, p.me); s.run(DT); d.run(DT);
  ok(/close enough/.test(say(s)) && /just ahead/.test(say(d)) && /in a slide/.test(say(m)) && !say(a), 'nobody near, nothing to take, not in a slide');
  s.me.grounded = false; d.me.roll = 1; m.me.drift = 1; ok(/ground/.test(say(s)) && /still coming/.test(say(d)) && /full charge/.test(say(m)), 'in the air, own item on its way, slide already full');
  for (const p of [s, d, m]) p.me.moveT = 1; ok(![s, d, m].some(say), 'and nothing while the move is still going');
}
{ const p = pair('stilts', { gap: 5 }), v = p.it.v; p.tap(); ok(!p.me.grounded && p.me.boostT > 0 && p.saw('ducked')[0]?.r === p.it && p.it.scare > 0 && p.it.v < v, 'Leapfrog goes up, and the bird below ducks'); let over = false; for (let t = 0; t < 2.5; t += DT) { p.run(DT); if (p.me.s > p.it.s && !p.me.grounded) over = true; } ok(over && p.me.s > p.it.s + 1 && p.me.grounded && p.me.over === null, `and comes down in front (${(p.me.s - p.it.s).toFixed(1)} ahead)`); ok(!p.saw('hit').length && !p.saw('bump').length, 'without anyone being knocked over'); }
{ const p = pair('clomp', { gap: -4 }); p.tap(); p.run(0.3); ok(p.saw('hit')[0]?.kind === 'kick' && p.it.state !== 'run', 'Donkey Kick boots the bird right behind'); ok(p.me.boostT > 0 && p.saw('boost').some((e) => e.kind === 'kick'), 'and the recoil shoves Clomp on'); const q = pair('clomp', { gap: 4 }); q.tap(); q.run(0.3); ok(!q.saw('hit').length && q.me.boostT <= 0, 'but not one in front, and a miss gets no shove'); }
{ // the camera sits about nine metres back when a kick lands, so the bird has to be up, off to one side and closer than that
  const p = pair('clomp', { gap: -3.5 }); for (const b of [p.me, p.it]) b.v = p.me.top; p.tap(); let high = 0, seen = 0, wide = 0; for (let t = 0; t < 1; t += DT) { p.run(DT); high = Math.max(high, p.it.y - p.it.g.y); wide = Math.max(wide, Math.abs(p.it.d - p.me.d)); if (p.me.s - p.it.s < 8) seen += DT; } ok(high > 1.2 && wide > 1.5 && seen > 0.45, `who goes up ${high.toFixed(1)} and ${wide.toFixed(1)} aside, in shot for ${seen.toFixed(2)}s`);
  const e = pair('clomp', { gap: -3.5, side: 0 }); const w = e.it.path.val(e.it.path.w, e.it.s); for (const b of [e.me, e.it]) b.place(b.s, w * 0.9); e.it.v = e.me.v; e.it.safe = 0; e.tap(); e.run(0.5); ok(e.it.d < w * 0.9, 'and back over the road rather than off the edge'); }
{ const p = pair('clomp', { gap: -20 }); p.race.spawn(p.it, 'bowling', { yaw: p.it.dir, off: 14, v: 30, life: 6, r: 0.75 }); const x = p.race.things[0]; ok(kickable(p.race, p.me), 'an egg behind is worth kicking'); p.tap(); p.run(0.3); ok(p.me.state === 'run' && x.owner === p.me && Math.cos(x.yaw - p.me.dir) < -0.9, 'and it is sent back where it came from'); p.run(1.2); ok(p.saw('hit').some((e) => e.r === p.it && e.kind === 'bowling'), 'to bowl over whoever threw it'); }
{ const p = pair('clomp', { gap: -20 }); p.race.spawn(p.it, 'chick', { yaw: p.it.dir, off: 14, v: 34, life: 9, r: 0.7, target: p.me }); p.tap(); p.run(2.5); ok(p.me.state === 'run' && p.saw('hit').some((e) => e.r === p.it && e.kind === 'chick'), 'an Angry Chick changes its mind too'); }
{ const p = pair('clomp', { gap: 20 }); p.race.spawn(p.it, 'chick', { yaw: p.it.dir + Math.PI, off: 23, v: 26, life: 6, r: 0.7, way: -1 }); ok(!kickable(p.race, p.me), 'an egg or chick already running off is left alone'); }
{ const p = pair('duchess', { gap: 10 }); p.tap(); ok(p.me.kernels === 10, 'Royal Tax keeps the corn when there is nothing to take'); p.it.item = 'pepper3'; p.it.itemN = 2; p.tap(); ok(p.me.item === 'pepper3' && p.me.itemN === 2 && !p.it.item && p.me.kernels === 7, 'and takes the whole item when there is'); const q = pair('duchess', { gap: 10 }); Object.assign(q.me, { item: 'fried', itemN: 1 }); Object.assign(q.it, { item: 'golden', itemN: 1, spare: 'pepper3', spareN: 3 }); q.tap(); ok(q.me.item === 'fried' && q.me.spare === 'golden' && q.it.item === 'pepper3' && q.it.itemN === 3 && !q.it.spare, 'it goes in her second pocket, and the next one moves up for the other bird');
  const f = pair('duchess', { gap: 10 }); Object.assign(f.me, { item: 'fried', itemN: 1, spare: 'crow', spareN: 1 }); Object.assign(f.it, { item: 'golden', itemN: 1 }); f.tap(); ok(f.me.item === 'golden' && f.me.spare === 'crow' && f.it.item === 'fried' && !f.it.spare, 'or swaps, with both pockets full');
  const h = pair('duchess', { gap: 10 }); Object.assign(h.it, { item: 'bowling', itemN: 1, trail: true }); h.tap(); ok(h.me.item === 'bowling' && !h.me.trail && !h.it.item && !h.it.trail, 'and takes what a bird is hiding behind');
  const w = pair('duchess', { gap: 10 }); Object.assign(w.me, { item: 'fried', itemN: 1, roll: 0.5, nextItem: 'shell' }); Object.assign(w.it, { item: 'golden', itemN: 1 }); w.tap(); ok(w.me.kernels === 10 && w.it.item === 'golden', 'but not while her own eggs are still spinning'); const s = pair('duchess', { gap: 10 }); s.it.item = 'golden'; s.it.safe = 1; s.tap(); ok(!s.me.item, 'but not from a bird that is safe'); }
{ const p = pair('vane', { gap: 20 }); p.tap(); const w = p.race.winds[0]; ok(p.race.winds.length === 1 && w.len === GALE.length, 'Tailwind lays a lane'); p.run(0.6); const [a, b] = [p.me.v, p.it.v], q = pair('vane', { gap: 20 }); q.run(0.6 + DT); ok(a > q.me.v * 1.1 && b > q.it.v * 1.1, `and it carries everyone in it (${q.it.v.toFixed(0)} to ${b.toFixed(0)})`); const o = pair('vane', { gap: 30, side: 6 }); o.tap(); o.run(0.4); ok(!o.it.tail, 'but only in it'); p.run(GALE.time); ok(!p.race.winds.length && !p.me.tail && !p.it.tail, 'until it blows itself out'); }
{ const top = (id, mode) => pair(id, { mode }).me.top, changed = (f) => CAST.filter((c) => f(top(c.id, 'race'), top(c.id, 'trial'))).map((c) => c.id), slower = changed((a, b) => a < b); ok(slower.join() === 'scorch,pip' && changed((a, b) => a > b).join() === 'disco' && top('disco', 'trial') === 25.4 + 3.5 * 0.42 && top('scorch', 'trial') === 25.4 + 5 * 0.42 && top('pip', 'trial') === 25.4 + 1.5 * 0.42, 'only Scorch and Pip are slower in races, only Disco is quicker, and all are as fast as ever against the clock'); }

{ // the flying start is timed by what a player presses, not by a bird that runs by itself
  const start = (inp) => { const race = new Race(track, { entries: [{ id: 'ace', human: 0 }], cls: 'hen', seed: 3 }), seen = []; race.on((t, e) => seen.push(e.kind ?? t)); while (race.phase === 'count') race.step(DT, [{ ...IDLE, ...inp(race.countT) }]); return seen.join(' '); };
  ok(!/flustered|start/.test(start(() => ({ push: 0 }))), 'auto-run and touch are not told off for starting early'); ok(/start/.test(start((t) => ({ push: t < 0.2 ? 1 : 0 }))), 'and can press hop for a flying start'); ok(/start/.test(start((t) => ({ go: t < 0.2 ? 1 : 0 }))) && /flustered/.test(start(() => ({}))), 'while run is timed as it always was');
}

// rules that every bird shares
{
  const p = pair('ace', { gap: 60 });
  p.me.boost(0.25, 0.42, 'pepper');
  p.me.boost(0.8, 0.24, 'draft');
  p.run(0.3);
  ok(p.me.boostT > 0 && p.me.boostP === 0.24, 'a draft outlasting a pepper returns to draft speed');
  p.me.hit('bump', p.it);
  p.run(DT);
  ok(!p.me.boostT && !p.me.boostP, 'a hit cancels overlapping bursts');
}
{ const p = pair('ace', { gap: 60 }), wait = () => { p.me.boostT = 0; p.run(DT); }; p.me.boost(1.35, 0.42, 'pepper'); p.me.boost(0.5, 0.24, 'draft'); ok(p.me.boostP === 0.42, 'a weak boost never cuts a strong one short'); wait(); p.me.boost(0.5, 0.24, 'draft'); ok(p.me.boostP === 0.24, 'and a spent pepper does not strengthen the next boost'); }
{ const p = pair('ace', { gap: 60, mode: 'trial', items: false }); p.me.boost(1.35, 0.42, 'pepper'); p.me.boostT = 0; p.run(DT); p.me.boost(0.5, 0.24, 'draft'); ok(p.me.boostP === 0.42, 'time trials keep their old boosts, so saved times stay fair'); }
{ const p = pair('disco', { gap: -5 }); p.race.racers[1].spec = CAST.find((c) => c.id === 'pip'); p.it.moveT = 1; p.tap(); ok(p.it.scare === 0, 'Mirror Ball misses a Pip who is Too Small to Hit'); }
{ const p = pair('ace', { gap: 60 }); p.me.scare = 1; p.me.item = 'golden'; p.me.itemN = 1; p.race.useItem(p.me); ok(p.me.scare === 0, 'nothing slows a Golden Egg, dazzled or not'); }
{ const p = pair('ace', { gap: -30 }); p.me.item = 'chick'; p.me.itemN = 1; p.race.useItem(p.me); const x = p.race.things[0], s0 = x.s; let off = -99; for (let t = 0; t < 8 && !x.dead; t += DT) { p.race.updateThings(DT); off = Math.max(off, Math.abs(x.d) - x.path.val(x.path.w, x.s)); } ok(x.target === null && Math.abs(x.path.delta(x.s, s0)) > 100 && !x.bounces && off < 0, 'an Angry Chick thrown from first keeps to the road'); }
{ const p = pair('ace', { gap: 60 }); p.race.spawn(p.me, 'fox', { yaw: p.me.dir, off: 3, v: 52, life: 26, r: 1.7, target: p.it }); p.it.done = true; p.race.updateThings(DT); ok(!p.race.things.length, 'the fox gives up once first place is home'); }
{ // falling: hatch with room for a run-up, and lose the ground the fall covered
  let again = 0, wrong = 0; for (const def of TRACKS) { const T = new Track(def), M = T.main; for (let g = 1; g < M.len; g++) if (M.metaAt(g).gap && !M.metaAt(g - 1).gap) for (const cls of ['chick', 'hen', 'rooster']) for (const c of CAST) {
    const race = new Race(T, { entries: [{ id: c.id, human: 0 }], cls, seed: 5 }), r = race.racers[0]; race.phase = 'race'; race.hazards = []; race.targets = []; let end = g; while (M.metaAt(end).gap) end++;
    r.place(g + 4, 0); r.lastSafe = g - 1; r.total = r.s; r.respawn(); if (Math.abs(r.total - r.s) > 0.5) wrong++; race.on((t) => { if (t === 'fall') again++; });
    for (let t = 0; t < 12 && M.delta(r.s, end) < 6; t += DT) race.step(DT, [{ steer: r.ai.drive(DT).steer, go: 1, brake: 0, hop: !r.grounded }]); } }
  ok(!again, 'after a fall, every bird in every class can clear the gap it fell into'); ok(!wrong, 'and falling is never progress'); }

{ // turned round, then lifted back on: the wrong way warning goes with it
  const p = pair('ace', { gap: 60 }); p.me.wrong = 2; p.me.respawn(); ok(p.me.wrong === 0, 'the wrong way warning ends when a bird is put back on the course');
  p.me.wrong = 2; p.me.place(40, 0); ok(p.me.wrong === 0, 'and when it is placed anew');
}

// saved controls from before there were moves
const flat = (C, sets) => sets.flatMap((s) => Object.values(C.sets[s]).flat()), sound = (C) => ['solo', 'p0', 'p1', 'p2', 'p3'].every((s) => { const k = flat(C, [s]); return new Set(k).size === k.length; }) && (() => { const k = flat(C, ['wasd', 'arrows']); return new Set(k).size === k.length; })() && Object.values(C.sets).every((s) => Object.values(s).every((k) => k.length && k.every(Boolean)));
const old = (change = () => {}) => { const s = JSON.parse(JSON.stringify(new Controls().sets)); for (const k in s) { delete s[k].move; if (k[0] === 'p') s[k].item = ['b3', 'b4']; } change(s); return new Controls(s); };
{ const C = new Controls(); ok(sound(C) && C.sets.solo.move.join() === 'KeyR' && C.sets.arrows.move.join() === 'KeyM' && C.sets.p0.move.join() === 'b4' && C.sets.p0.item.join() === 'b3', 'usual keys: R, M and the left bumper'); }
{ const C = old(); ok(sound(C) && C.sets.solo.move.join() === 'KeyR' && C.sets.p2.move.join() === 'b4' && C.sets.p2.item.join() === 'b3', 'old choices gain a move, and the left bumper changes over'); }
{ const C = old((s) => { s.solo.u = ['KeyR']; s.wasd.item = ['KeyM']; s.arrows.u = ['KeyR']; s.p0.item = ['b4']; s.p1.hop = ['b4']; s.p1.item = ['b3']; }); ok(sound(C) && C.sets.solo.u.join() === 'KeyR' && C.sets.wasd.item.join() === 'KeyM' && C.sets.p0.item.join() === 'b4' && C.sets.p0.move.join() === 'b3', `keys already in use stay put (moves on ${['solo', 'wasd', 'arrows', 'p0', 'p1'].map((s) => C.sets[s].move[0]).join(' ')})`); }
{ const C = new Controls({ solo: { u: 'nonsense' }, wasd: null, p0: { move: [3] } }); ok(sound(C) && C.sets.solo.u.join() === 'KeyW,ArrowUp', 'a damaged save falls back to the usual keys'); }

console.log(bad ? `\n${bad} problems` : '\nall good');
process.exit(bad ? 1 : 0);
