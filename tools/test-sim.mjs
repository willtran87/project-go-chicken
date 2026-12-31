// Runs whole races with no graphics: every track, every class, checks that everyone can finish.
import { Race } from '../src/race/race.js';
import { CAST } from '../src/race/racer.js';
import { Track, rng } from '../src/race/path.js';
import { TRACKS } from '../src/tracks/index.js';

const only = process.argv[2], DT = 1 / 120;
let bad = 0;
const fail = (m) => { bad++; console.log('  FAIL ' + m); };
for (const def of TRACKS.filter((t) => !only || t.id === only)) {
  const track = new Track(def), M = track.main;
  let tight = 0; for (const k of M.k) tight = Math.max(tight, Math.abs(k));
  console.log(`\n${def.name}: lap ${track.len.toFixed(0)}u, tightest radius ${(1 / tight).toFixed(1)}, ${track.branches.map((b) => `${b.name} saves ${(b.span - b.path.len).toFixed(0)}u`).join(', ')}`);
  for (const p of track.paths) for (let i = 0; i < p.N; i += 2) if ((p.w[i] + p.sh[i]) * Math.abs(p.k[i]) > 0.93) { fail(`path ${p.id} folds over itself at s=${i} (w+sh ${(p.w[i] + p.sh[i]).toFixed(1)}, r ${(1 / Math.abs(p.k[i])).toFixed(1)})`); break; }
  for (const cls of ['chick', 'hen', 'rooster']) {
    const race = new Race(track, { entries: CAST.map((c) => ({ id: c.id })), cls, seed: 7 });
    const n = {}, falls = {}, by = {};
    race.on((t, e) => { n[t] = (n[t] ?? 0) + 1; if (t === 'fall') { const k = `${e.r.path.id}:${Math.round(e.r.s / 20) * 20}`; falls[k] = (falls[k] ?? 0) + 1; } if (t === 'hit') by[e.kind] = (by[e.kind] ?? 0) + 1; });
    const t0 = performance.now();
    let t = 0, stuck = 0;
    while (race.order.length < CAST.length && t < 330) { race.step(DT, {}); t += DT; for (const r of race.racers) if (!Number.isFinite(r.x + r.y + r.v)) { fail(`${r.spec.id} went NaN`); t = 999; break; } }
    const o = race.order, laps = o.flatMap((r) => r.laps);
    if (o.length < CAST.length) fail(`${cls}: only ${o.length} of ${CAST.length} finished: ${race.racers.filter((r) => !r.done).map((r) => `${r.spec.id}@${r.path.id}:${r.s.toFixed(0)} lap ${r.lap}`).join(' ')}`);
    console.log(` ${cls.padEnd(8)} ${o.map((r) => `${r.spec.id} ${r.time.toFixed(1)}`).join(' ')}`);
    console.log(`   best lap ${Math.min(...laps).toFixed(1)}  drifts ${race.racers.reduce((a, r) => a + r.stat.drifts, 0)}  hits ${JSON.stringify(by)}  walls ${n.wall ?? 0}  falls ${JSON.stringify(falls)}  ${(performance.now() - t0).toFixed(0)}ms`);
  }
}
// races where a rival was once knocked in behind a hay bale and ran at it until the end
if (!only || only === 'farm') {
  const track = new Track(TRACKS.find((t) => t.id === 'farm'));
  for (const seed of [40017, 90000]) {
    const rnd = rng(seed), grid = ['ace', 'marigold', 'scorch', 'pip', 'disco', 'bertha', 'cotton', 'squeaks']; for (let i = 7; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [grid[i], grid[j]] = [grid[j], grid[i]]; }
    const race = new Race(track, { entries: grid.map((id) => ({ id })), cls: 'hen', seed, moves: false }), far = new Map(); let t = 0, worst = 0, who = '';
    while (race.order.length < 8 && t < 330) { race.step(DT, {}); t += DT; for (const r of race.racers) { const f = far.get(r) ?? [-1e9, t]; if (r.done || r.total > f[0] + 3) far.set(r, [r.total, t]); else if (t - f[1] > worst) { worst = t - f[1]; who = r.spec.id; } } }
    if (race.order.length < 8 || worst > 12) fail(`farm race ${seed}: ${who} got nowhere for ${worst.toFixed(0)}s`); else console.log(`\nfarm race ${seed}: everyone gets past the hay bale (longest hold-up ${worst.toFixed(1)}s, ${who})`);
  }
}
console.log(bad ? `\n${bad} problems` : '\nall good');
process.exit(bad ? 1 : 0);
