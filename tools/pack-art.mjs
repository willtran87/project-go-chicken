// Compresses blender/out/*.glb into public/models with meshopt.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const src = join(root, 'blender', 'out');
const out = join(root, 'public', 'models');
mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const names = process.argv.slice(2);
let a = 0, b = 0;
await Promise.all(readdirSync(src).filter((f) => f.endsWith('.glb') && (!names.length || names.includes(f.slice(0, -4)))).map(async (f) => {
  const doc = await io.read(join(src, f));
  await doc.transform(dedup(), resample(), prune({ keepAttributes: true, keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }));
  await io.write(join(out, f), doc);
  a += statSync(join(src, f)).size; b += statSync(join(out, f)).size;
}));
console.log(`packed ${(a / 1e6).toFixed(1)} MB -> ${(b / 1e6).toFixed(1)} MB`);
