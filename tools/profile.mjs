// CPU profile of a running race: node tools/profile.mjs <farm|kitchen|forest|stadium> [frames]
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.goto((process.env.BASE ?? 'http://localhost:5190/') + '?skip&test'); await p.waitForFunction('window.ready', null, { timeout: 60000 });
await p.evaluate(`race('${process.argv[2] ?? 'farm'}', { skip: 8 })`);
const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 }); await c.send('Profiler.start');
const ms = await p.evaluate(`bench(${process.argv[3] ?? 120})`);
const { profile } = await c.send('Profiler.stop'), self = {}, dt = profile.timeDeltas, by = new Map(profile.nodes.map((n) => [n.id, n]));
profile.samples.forEach((id, i) => { const f = by.get(id).callFrame, k = `${f.functionName || '(anon)'} ${f.url.split('/').pop().split('?')[0]}:${f.lineNumber + 1}`; self[k] = (self[k] ?? 0) + dt[i]; });
const sum = Object.values(self).reduce((a, x) => a + x, 0);
console.log('frame', ms, 'ms'); for (const [k, v] of Object.entries(self).sort((a, x) => x[1] - a[1]).slice(0, 16)) console.log((v / sum * 100).toFixed(1).padStart(5) + '%', k);
await b.close();
