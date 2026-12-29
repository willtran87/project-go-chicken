// Saves the opening film as a video: npm run build, then node tools/export-film.mjs [out.mp4]
// Draws every frame in order, however long each takes, so the result never stutters. Needs ffmpeg.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..'), out = resolve(process.argv[2] ?? join(root, 'exports/go-chicken-opening.mp4')), W = 1920, H = 1080, FPS = 60, SECONDS = +(process.env.SECONDS_LONG ?? 39.5), N = Math.round(SECONDS * FPS);
mkdirSync(dirname(out), { recursive: true });
const pic = join(tmpdir(), `film-${process.pid}.mp4`), run = (args, input) => { const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise((ok, no) => p.on('close', (c) => (c ? no(new Error(`ffmpeg stopped with ${c}`)) : ok()))); if (input) p.stdin.end(input); return { p, done }; };

const FADE = 0.5, bt = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const video = run(['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', `${FPS}`, '-i', '-', '-vf', `scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p,fade=t=out:st=${SECONDS - FADE}:d=${FADE}`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-profile:v', 'high', ...bt, pic]);
let next = 0, sound = null; const waiting = new Map();
const feed = async () => { while (waiting.has(next)) { const [b, r] = waiting.get(next); waiting.delete(next++); if (!video.p.stdin.write(b)) await new Promise((ok) => video.p.stdin.once('drain', ok)); r.end(); } };
let chain = Promise.resolve();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = createServer(async (q, r) => {
  const path = new URL(q.url, 'http://x').pathname;
  if (q.method === 'POST') { const c = []; for await (const x of q) c.push(x); const b = Buffer.concat(c); if (path === '/sound') { sound = b; r.end(); } else { waiting.set(+path.slice(3), [b, r]); chain = chain.then(feed); } return; }
  try { const b = await readFile(join(root, 'dist', normalize(path === '/' ? '/index.html' : path))); r.writeHead(200, { 'content-type': TYPES[extname(path === '/' ? '.html' : path)] ?? 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));

const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] }), p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', (e) => console.log('page error:', e.message));
await p.goto(`http://127.0.0.1:${server.address().port}/?skip&test`); await p.waitForFunction('window.ready || window.failed', null, { timeout: 60000 });
const t0 = Date.now();
const heard = await p.evaluate(async ({ N, FPS, SECONDS }) => {
  window.hold = true; await new Promise((r) => setTimeout(r, 300));
  const g = game, f = g.film, A = g.audio, log = [], last = {};
  g.toTitle = () => {}; g.ui.style.display = 'none'; g.show(''); f.now = null; f.play(); f.live = false; g.state = 'film'; g.shown = 0;
  A.play = (name, { v = 1, rate = 1, pan = 0 } = {}) => { if (!A.index.sfx[name] || v < 0.02 || f.t - (last[name] ?? -1) < 0.035) return; last[name] = f.t; log.push({ name, v, rate, pan, t: f.t }); };
  // jpeg squeezing happens on other threads, a few frames behind the drawing
  const code = URL.createObjectURL(new Blob([`onmessage = async ({ data: [i, m, u] }) => { const c = new OffscreenCanvas(m.width, m.height); c.getContext('2d').drawImage(m, 0, 0); m.close(); const b = await c.convertToBlob({ type: 'image/jpeg', quality: 0.98 }); await fetch(u + '/f/' + i, { method: 'POST', body: b }); postMessage(i); };`], { type: 'text/javascript' }));
  const free = [], wake = [], HANDS = 5; // Chrome opens six connections at most, and replies wait for their turn, so a sixth or seventh could block the frame we need
  for (let k = 0; k < HANDS; k++) { const w = new Worker(code); w.onmessage = () => { const n = wake.shift(); if (n) n(w); else free.push(w); }; free.push(w); }
  const worker = () => (free.length ? Promise.resolve(free.pop()) : new Promise((ok) => wake.push(ok)));
  for (let i = 0; i < N; i++) { const w = await worker(); g.frame(1 / FPS); const m = await createImageBitmap(g.canvas); w.postMessage([i, m, location.origin], [m]); }
  for (let k = 0; k < HANDS; k++) await worker();
  // the same mixing desk as the game, run off-line
  const c = new OfflineAudioContext(2, SECONDS * 48000, 48000), master = c.createDynamicsCompressor(); master.threshold.value = -10; master.ratio.value = 6; master.release.value = 0.16; master.connect(c.destination);
  const mus = c.createGain(), fx = c.createGain(); mus.gain.value = A.mus.gain.value; fx.gain.value = A.fx.gain.value; mus.connect(master); fx.connect(master);
  const m = c.createBufferSource(); m.buffer = await A.get('opening'); m.connect(mus); m.start(0); const sfx = await A.get('sfx');
  for (const e of log) { const s = c.createBufferSource(), v = c.createGain(), n = c.createStereoPanner(), [at, d] = A.index.sfx[e.name]; s.buffer = sfx; s.playbackRate.value = e.rate; v.gain.value = e.v; n.pan.value = Math.max(-1, Math.min(1, e.pan)); s.connect(v).connect(n).connect(fx); s.start(e.t, at, d + 0.05); }
  const o = await c.startRendering(), L = o.getChannelData(0), R = o.getChannelData(1), mix = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { mix[i * 2] = L[i]; mix[i * 2 + 1] = R[i]; }
  await fetch('/sound', { method: 'POST', body: mix }); return log.map((e) => `${e.t.toFixed(2)} ${e.name}`);
}, { N, FPS, SECONDS });
await chain; video.p.stdin.end(); await video.done; await b.close(); server.close();

// bring the sound up to the usual level for online video, then join the two
const raw = ['-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', '-'], probe = spawn('ffmpeg', ['-hide_banner', ...raw, '-af', 'ebur128=peak=true', '-f', 'null', '-']); let said = ''; probe.stderr.on('data', (d) => (said += d)); probe.stdin.end(sound); await new Promise((ok) => probe.on('close', ok));
const lufs = +said.slice(said.lastIndexOf('Summary')).match(/I:\s+(-?[\d.]+)/)[1], gain = -14 - lufs;
await run(['-i', pic, ...raw, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:level=false,afade=t=out:st=${SECONDS - FADE}:d=${FADE}`, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-metadata', 'title=Go Chicken! Opening', out], sound).done;
rmSync(pic); console.log(`${next} of ${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${heard.length} sounds, music raised ${gain.toFixed(1)} dB\n${out}`); console.log(heard.filter((x) => !/step/.test(x)).join(', '));
