// Screenshots from a real GPU browser: node tools/shot.mjs <outdir> <WxH> name|query|script ...
// The script runs in the page before the picture; split it with ~ to take several pictures from one page.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [out, size, ...jobs] = process.argv.slice(2), [w, h] = size.split('x').map(Number), base = process.env.BASE ?? 'http://localhost:5190/';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const one = async (j) => {
  const [name, query, ...rest] = j.split('|'), script = rest.join('|');
  const p = await b.newPage({ viewport: { width: w, height: h } }), log = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(m.text().slice(0, 600)); }); p.on('pageerror', (e) => log.push('PAGEERROR ' + (e.stack ?? e.message).slice(0, 700)));
  try {
    await p.goto(base + query, { waitUntil: 'load' });
    await p.waitForFunction('window.ready || window.failed', null, { timeout: 40000 }); if (await p.evaluate('window.failed')) throw new Error('page did not start');
    // steps separated by ~ each get their own picture
    const steps = script.split('~'); let r = null;
    for (const [i, s] of steps.entries()) { r = s ? await p.evaluate(async (c) => { const v = await (0, eval)(c); try { return JSON.parse(JSON.stringify(v ?? null)); } catch { return null; } }, s) : null; await p.waitForTimeout(80); await p.screenshot({ path: `${out}/${name}${steps.length > 1 ? '-' + i : ''}.png` }); }
    console.log(name, 'ok', r === null || r === undefined ? '' : JSON.stringify(r));
  } catch (e) { console.log(name, 'FAILED', e.message.slice(0, 300)); }
  for (const l of [...new Set(log)].slice(0, 6)) console.log('  ', name, l);
  await p.close();
};
// a few pages at a time: they all share one graphics card
const queue = [...jobs]; await Promise.all(Array.from({ length: Math.min(+(process.env.JOBS ?? 4), jobs.length) }, async () => { while (queue.length) await one(queue.shift()); }));
await b.close();
