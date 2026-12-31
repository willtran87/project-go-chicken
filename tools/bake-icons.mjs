// Photographs every bird and item for the race display: npm run dev, then node tools/bake-icons.mjs [names]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] }), p = await b.newPage();
await p.goto((process.env.BASE ?? 'http://localhost:5190/') + '?skip&test'); await p.waitForFunction('window.ready', null, { timeout: 60000 });
const set = await p.evaluate('icons()'); mkdirSync('public/icons', { recursive: true }); let n = 0; const only = process.argv.slice(2);
for (const [dir, list] of Object.entries(set)) for (const [id, data] of Object.entries(list)) if (!only.length || only.includes(id)) { writeFileSync(`public/icons/${dir}-${id}.webp`, await sharp(Buffer.from(data.split(',')[1], 'base64')).webp({ quality: 88 }).toBuffer()); n++; }
await b.close(); console.log(n, 'icons');
