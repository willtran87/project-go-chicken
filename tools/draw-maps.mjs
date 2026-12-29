// Draws every circuit as a flat map so the layouts can be checked. Usage: node tools/draw-maps.mjs out.png
import sharp from 'sharp';
import { Track } from '../src/race/path.js';
import { TRACKS } from '../src/tracks/index.js';

const S = 620;
const cell = TRACKS.map((def, n) => {
  const T = new Track(def), M = T.main;
  const xs = [...M.x], zs = [...M.z], x0 = Math.min(...xs) - 24, x1 = Math.max(...xs) + 24, z0 = Math.min(...zs) - 24, z1 = Math.max(...zs) + 24, k = S / Math.max(x1 - x0, z1 - z0);
  const P = (x, z) => `${((x1 - x) * k).toFixed(1)},${((z1 - z) * k).toFixed(1)}`;
  let o = '';
  for (const p of T.paths) for (let i = 0; i + 1 < p.N + (p.closed ? 1 : 0); i += 2) {
    const a = p.pos(i * p.step), b = p.pos(Math.min((i + 2) * p.step, p.closed ? 1e9 : p.len)), m = p.metaAt(i * p.step);
    const h = Math.min(1, Math.max(0, a.y / 28));
    o += `<polyline points="${P(a.x, a.z)} ${P(b.x, b.z)}" stroke="${m.gap ? '#39f' : p.id ? '#c8f' : `rgb(${200 - h * 120},${150 - h * 60},${90 + h * 140})`}" stroke-width="${2 * p.val(p.w, i * p.step) * k}"/>`;
  }
  for (let i = 0; i < M.N; i += 3) { const a = M.pos(i, M.line[i]); o += `<circle cx="${P(a.x, a.z).split(',')[0]}" cy="${P(a.x, a.z).split(',')[1]}" r="1" fill="#fff"/>`; }
  for (const z of T.zones) { const a = z.path.pos(z.s0 + z.len / 2, z.d); const c = P(a.x, a.z).split(','); o += `<circle cx="${c[0]}" cy="${c[1]}" r="5" fill="${{ boost: '#ff0', ramp: '#f40', mud: '#420', oil: '#000', bounce: '#f0a' }[z.t]}"/>`; }
  for (const h of def.hazards) { const p = T.paths[h.path ?? 0], a = p.pos(p.sAt(h.at) + (h.ds ?? 0), h.d ?? 0), c = P(a.x, a.z).split(','); o += `<rect x="${c[0] - 4}" y="${c[1] - 4}" width="8" height="8" fill="red"/><text x="${+c[0] + 6}" y="${c[1]}" font-size="10" fill="#fff">${h.kind ?? h.t}</text>`; }
  M.ctrlS.forEach((s, i) => { const a = M.pos(s, 0), c = P(a.x, a.z).split(','); if (i < def.main.length) o += `<text x="${c[0]}" y="${c[1]}" font-size="13" fill="#0f0">${i}</text>`; });
  return `<g transform="translate(${(n % 2) * S},${Math.floor(n / 2) * S})"><rect width="${S}" height="${S}" fill="#223" stroke="#667"/>${o}<text x="10" y="22" fill="#fff" font-size="18">${def.name}</text></g>`;
});
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S * 2}" height="${S * 2}" fill="none">${cell.join('')}</svg>`)).png().toFile(process.argv[2]);
