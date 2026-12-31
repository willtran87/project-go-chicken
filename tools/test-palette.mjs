// The interface sticks to one set of colours, and the 3D signs use the same ones. Usage: node tools/test-palette.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALETTE } from '../src/ui/palette.js';

const read = (file) => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
const css = read('ui/style.css'), [root] = css.match(/:root \{[^}]*\}/);
const vars = Object.fromEntries([...root.matchAll(/--([\w]+): (#[0-9a-f]{6});/g)].map(([, k, v]) => [k, v]));
assert.deepEqual(vars, PALETTE, 'style.css and palette.js list the same colours');

// Outside the list, a colour may only be see-through black, or ink, cream or night at some strength.
const soft = new RegExp(`^(#0000|#000|#fff|(${[PALETTE.ink, PALETTE.cream, PALETTE.night].join('|')})[0-9a-f]{2})$`);
for (const [file, text] of [['style.css', css.replace(root, '')], ['hud.js', read('ui/hud.js')]]) {
  const stray = (text.match(/#[0-9a-f]{3,8}\b|\brgba?\([^)]*\)|: ?(?:white|black|red|yellow)\b/gi) ?? []).filter((c) => !soft.test(c));
  assert.deepEqual(stray, [], `${file} only uses the palette`);
}
const used = new Set([...css.matchAll(/var\(--([\w]+)/g)].map(([, k]) => k)), known = new Set([...css.matchAll(/--([\w]+):/g)].map(([, k]) => k));
for (const set of ['pc', 'c', 'n', 'v', 'left', 'filled', 'progress', 'strength', 'team']) known.add(set); // given their value in hud.js and game.js
assert.deepEqual([...used].filter((k) => !known.has(k)), [], 'every variable exists');
assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes(`theme-color" content="${PALETTE.ink}"`));

// A boost pad looks the same on every course.
assert.ok(!/\bpad: \[/.test(read('render/themes.js')) && !/\bpad: \[/.test(read('render/tour-themes.js')));
console.log('palette ok:', Object.keys(PALETTE).length, 'colours');
