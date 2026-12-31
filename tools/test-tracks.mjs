// Checks that every course holds together: nothing standing in the road, no road buried under the ground, nothing solid to sink through, no props on thin air.
// Also that everything it draws is ready before the fly-over, so a race never freezes to load something.
// Needs the dev server. Usage: node tools/test-tracks.mjs [track...] [--all]
import { chromium } from 'playwright';
import { TRACKS } from '../src/tracks/index.js';
const base = process.env.BASE ?? 'http://localhost:5190/', argv = process.argv.slice(2), all = argv.includes('--all'), want = argv.filter((a) => !a.startsWith('--'));
const tracks = want.length ? want : TRACKS.map((t) => t.id);
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
let bad = 0;
async function check(id) {
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base + '?test&skip'); await p.waitForFunction('window.ready || window.failed', null, { timeout: 45000 });
  const late = await p.evaluate((id) => window.late(id), id), r = await p.evaluate((id) => window.audit(id), id), L = late.map((t) => '  LATE    ' + t);
  for (const o of r.issues) L.push(`  ${(o.kind === 'blocked' ? o.onRoad ? 'BLOCKED' : 'verge' : o.kind.toUpperCase()).padEnd(8)}${o.name.padEnd(16)} road ${o.path}, point ${o.at.padEnd(6)} s ${o.s0}..${o.s1}  across ${o.d0}..${o.d1}  height ${o.h0}..${o.h1}  (${o.n})`);
  const f = {}; for (const o of r.floating) (f[o.name] ??= []).push(`${o.x},${o.z} by ${o.gap}`);
  for (const [n, v] of Object.entries(f)) L.push(`  FLOATING ${n.padEnd(15)} ${v.length}: ${(all ? v : v.slice(0, 6)).join('  ')}`);
  for (const e of errs) L.push('  ERROR   ' + e);
  bad += L.length; console.log(`\n${id}: ${L.length ? L.length + ' problems' : 'clear'}\n${L.join('\n')}`); await p.close();
}
// Limit simultaneous WebGL contexts as the roster of courses grows.
for (let i = 0; i < tracks.length; i += 3) await Promise.all(tracks.slice(i, i + 3).map(check));
await b.close();
console.log(bad ? `\n${bad} problems` : '\nall clear'); process.exit(bad ? 1 : 0);
