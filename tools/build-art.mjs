// Rebuilds every Blender model. Usage: node tools/build-art.mjs [chickens|props|all] [names...] [--preview dir clip frame views]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const find = () => {
  if (process.env.BLENDER) return process.env.BLENDER;
  const base = 'C:/Program Files/Blender Foundation';
  if (existsSync(base)) return join(base, readdirSync(base).sort().at(-1), 'blender.exe');
  return 'blender';
};
const argv = process.argv.slice(2);
const pi = argv.indexOf('--preview');
const preview = pi >= 0 ? argv.splice(pi).slice(1) : null;
const [what = 'all', ...names] = argv;
const chickens = ['ace', 'marigold', 'scorch', 'pip', 'disco', 'bertha', 'cotton', 'squeaks', 'stilts', 'clomp', 'duchess', 'vane', 'lucky', 'tock', 'dottie', 'houdini'];
const props = ['farm', 'kitchen', 'forest', 'stadium', 'items', 'title'];
const jobs = [];
const add = (script, list) => list.filter((n) => !names.length || names.includes(n)).forEach((n) => jobs.push([script, n]));
if (what !== 'props') add('chickens.py', chickens);
if (what !== 'chickens') add('props.py', props);

const raw = join(root, 'blender', 'out');
mkdirSync(raw, { recursive: true });
if (what !== 'chickens') {
  const { default: woff } = await import('wawoff2');
  const font = join(root, 'node_modules/@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2');
  writeFileSync(join(raw, 'title.ttf'), await woff.decompress(readFileSync(font)));
}
const run = ([script, n]) => new Promise((ok) => {
  const extra = preview ? [join(preview[0], `${n}.png`), ...preview.slice(1)] : [];
  const p = spawn(find(), ['-b', '--factory-startup', '--python-exit-code', '1', '--python', join(root, 'blender', script), '--', n, join(raw, `${n}.glb`), ...extra]);
  let log = '';
  p.stdout.on('data', (d) => (log += d));
  p.stderr.on('data', (d) => (log += d));
  p.on('close', (code) => {
    const tris = log.match(/^TRIS.*$/m)?.[0] ?? '';
    console.log(code ? `FAILED ${n}\n${log.split('\n').filter((l) => /Error|File|error/.test(l)).slice(-12).join('\n')}` : `ok ${n} ${tris}`);
    ok(code);
  });
});
let bad = 0;
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 8) }, async () => { while (jobs.length) bad += (await run(jobs.shift())) ? 1 : 0; }));
process.exit(bad ? 1 : 0);
