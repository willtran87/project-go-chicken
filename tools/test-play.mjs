// Plays the real game in a real browser with real key presses. Usage: node tools/test-play.mjs [flow...]
import { chromium, devices } from 'playwright';
const base = process.env.BASE ?? 'http://localhost:5190/', want = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chromium', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
let bad = 0; const log = (n, ok, t) => { if (!ok) bad++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${n}: ${t}`); };

class Player {
  constructor(name, page) { this.n = name; this.p = page; this.errs = []; page.on('pageerror', (e) => this.errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') this.errs.push(m.text().slice(0, 300)); }); }
  ok(c, t) { log(this.n, c, t); return c; }
  ev(s) { return this.p.evaluate(s); }
  state() { return this.ev('game.state'); }
  async open(q = '?test') { await this.p.goto(base + q); await this.p.waitForFunction('window.ready || window.failed', null, { timeout: 45000 }); this.ok(!(await this.ev('!!window.failed')), 'page starts'); }
  async until(s, t, ms = 15000) { try { await this.p.waitForFunction(s, null, { timeout: ms }); return this.ok(true, t); } catch { return this.ok(false, `${t} (state ${await this.state()}, busy ${await this.ev('game.busy')})`); } }
  async key(k, gap = 220) { await this.p.keyboard.down(k); await this.p.waitForTimeout(70); await this.p.keyboard.up(k); await this.p.waitForTimeout(gap); }
  /** Let the autopilot finish the race without drawing it. */
  async finish() { await this.ev(`(() => { const s = game.session, R = s.race; let n = 0; while (!s.view.humans.every((r) => r.done) && n++ < 120 * 400) R.step(1 / 120, []); return n / 120; })()`); }
  async green() { await this.until("game.state === 'race' && !game.busy", 'course loads', 25000); await this.p.waitForTimeout(700); await this.key('Enter'); await this.until("game.session.stage === 'race'", 'fly-over can be skipped'); }
  async done() { this.ok(!this.errs.length, `no page errors ${this.errs.slice(0, 3).join(' | ')}`); await this.p.close(); }
}
const page = async (o) => (await b.newContext({ viewport: { width: 960, height: 540 }, ...o })).newPage();

const flows = {
  async cup(n) {
    const g = new Player(n, await page()); await g.open(); await g.key('Enter', 900); g.ok((await g.state()) === 'film', 'any key starts the film'); await g.key('Enter', 400); g.ok((await g.state()) === 'title', 'film can be skipped to the title');
    await g.key('Enter', 400); g.ok((await g.state()) === 'players', 'cup asks for players'); await g.key('Enter', 400); g.ok((await g.state()) === 'roster', 'then for a bird');
    const a = await g.ev('game.players[0].bird'); await g.key('ArrowRight'); g.ok((await g.ev('game.players[0].bird')) === (a + 1) % 8, 'right arrow changes bird'); await g.key('Enter', 1300); g.ok((await g.state()) === 'tracks', 'then for a class'); await g.key('Enter', 700);
    for (let i = 0; i < 4; i++) {
      await g.green(); if (!i) { await g.until("game.session.race.phase === 'race'", 'countdown runs to GO'); await g.p.keyboard.down('KeyW'); await g.p.waitForTimeout(1800); const v = await g.ev('game.session.view.humans[0].v'); g.ok(v > 15, `W runs (${v.toFixed(1)})`); const y0 = await g.ev('game.session.view.humans[0].dir'); await g.p.keyboard.down('KeyA'); await g.p.waitForTimeout(350); const y1 = await g.ev('game.session.view.humans[0].dir'); g.ok(Math.sin(y1 - y0) > 0.02, `A turns left (${(y1 - y0).toFixed(2)})`); await g.p.keyboard.up('KeyA'); await g.p.keyboard.down('Space'); const up = await g.p.waitForFunction('!game.session.view.humans[0].grounded', null, { timeout: 1500 }).then(() => true, () => false); g.ok(up, 'Space hops'); await g.p.keyboard.up('Space'); await g.p.keyboard.up('KeyW');
        await g.key('Escape', 400); g.ok(await g.ev('game.paused'), 'Escape pauses'); const t = await g.ev('game.session.race.time'); await g.p.waitForTimeout(400); g.ok((await g.ev('game.session.race.time')) === t, 'the race waits'); await g.key('Enter', 400); g.ok(!(await g.ev('game.paused')), 'and carries on'); }
      await g.finish(); await g.until("game.state === 'results'", `race ${i + 1} gives results`); await g.p.waitForTimeout(900); g.ok((await g.p.locator('.table .r').count()) === 8, 'eight rows in the results'); await g.key('Enter', 900); g.ok(/standings|After race/i.test(await g.p.locator('.side h1').innerText()), 'standings follow'); await g.key('Enter', 900);
    }
    await g.until("game.state === 'podium' && !game.busy", 'the podium follows race 4'); const h = await g.p.locator('.podium h1').innerText(); g.ok(/wins the Golden Egg/i.test(h), h); if (process.env.SHOTS) { await g.p.waitForTimeout(1500); await g.p.screenshot({ path: `${process.env.SHOTS}/podium.png` }); } await g.p.waitForTimeout(1200); await g.key('Enter', 1500); g.ok((await g.state()) === 'title', 'and back to the title'); await g.done();
  },
  async two(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.key('ArrowRight'); await g.key('Enter', 400); g.ok((await g.state()) === 'players', 'single race asks for players'); await g.key('ArrowRight'); await g.key('Enter', 500); g.ok((await g.ev('game.players.length')) === 2, 'two players on one keyboard');
    await g.key('KeyD'); await g.key('ArrowRight'); const [a, c] = await g.ev('game.players.map((p) => p.bird)'); g.ok(a !== c, `different birds (${a}, ${c})`); await g.key('KeyE', 200); await g.key('Enter', 1300); if (!g.ok((await g.state()) === 'tracks', 'both lock in')) { console.log(await g.ev('JSON.stringify(game.players)')); }
    await g.key('Enter', 700); await g.green(); g.ok((await g.ev('game.huds.length')) === 2, 'two windows'); await g.until("game.session.race.phase === 'race'", 'GO'); await g.p.keyboard.down('KeyW'); await g.p.waitForTimeout(900); const [x, y] = await g.ev('[0,1].map((i) => game.session.race.racers.find((r) => r.human === i).v)'); g.ok(x > 8 && Math.abs(y) < 3, `W moves only player 1 (${x.toFixed(1)}, ${y.toFixed(1)})`); await g.p.keyboard.down('ArrowUp'); await g.p.waitForTimeout(900); const z = await g.ev('game.session.race.racers.find((r) => r.human === 1).v'); g.ok(z > 8, `up arrow moves player 2 (${z.toFixed(1)})`); await g.p.keyboard.up('KeyW'); await g.p.keyboard.up('ArrowUp'); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/two.png` });
    await g.finish(); await g.until("game.state === 'results'", 'results'); if (process.env.SHOTS) { await g.p.waitForTimeout(900); await g.p.screenshot({ path: `${process.env.SHOTS}/results.png` }); } await g.done();
  },
  async trial(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.key('ArrowRight'); await g.key('ArrowRight'); await g.key('Enter', 500); g.ok((await g.state()) === 'roster', 'time trial goes to the birds'); await g.key('Enter', 1300); await g.key('Enter', 700);
    for (let i = 0; i < 2; i++) {
      await g.green(); g.ok((await g.ev('game.session.race.racers.length')) === 1, 'alone on the course'); g.ok((await g.ev('!!game.ghost')) === !!i, i ? 'ghost is there the second time' : 'no ghost the first time');
      // record a real run: draw every frame, but as fast as the machine allows
      await g.ev(`(() => { window.hold = true; const s = game.session, u = s.update.bind(s); s.update = (dt) => u(dt, []); let n = 0; while (game.state === 'race' && n++ < (${i} ? 900 : 30000)) { game.time += 1 / 60; game.raceStep(1 / 60); } window.hold = false; const s2 = game.session, r = s2.race.racers[0]; return [n, game.state, s2.stage, s2.race.phase, s2.race.time, r.lap, r.s, r.v, r.state, r.done, game.paused, game.over]; })()`).then((v) => i || v[1] === 'results' ? 0 : console.log(JSON.stringify(v)));
      if (!i) { await g.until("game.state === 'results'", 'finishes'); const d = JSON.parse(await g.ev("localStorage.getItem('gochicken.ghost.farm') ?? '{}'")); g.ok(d.d?.length > 2000, `ghost saved (${((d.d?.length ?? 0) / 5 / 15).toFixed(0)} s, ${(JSON.stringify(d).length / 1024).toFixed(0)} kB)`); await g.p.waitForTimeout(900); await g.key('Enter', 700); }
      else { g.ok(await g.ev('game.ghost.root.visible'), 'ghost runs along'); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/trial.png` }); }
    } await g.done();
  },
  async menus(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.p.locator('[data-k=settings]').click(); await g.p.waitForTimeout(300); const m = await g.ev('game.settings.music'); await g.key('ArrowRight'); g.ok((await g.ev('game.settings.music')) === m + 1, 'music goes up'); await g.p.locator('[data-k=quality]').click(); g.ok((await g.ev('game.settings.quality')) === 'high', 'picture setting changes'); await g.key('Escape', 400); g.ok((await g.p.locator('.title').count()) === 1, 'Escape goes back');
    await g.p.reload(); await g.p.waitForFunction('window.ready', null, { timeout: 45000 }); g.ok((await g.ev('game.settings.music')) === m + 1, 'settings survive a reload'); await g.p.locator('[data-k=help]').click(); await g.p.waitForTimeout(300); g.ok((await g.p.locator('.help').count()) === 1, 'help opens'); await g.key('Enter', 400); await g.key('ArrowDown'); await g.key('ArrowUp'); await g.p.locator('[data-k=race]').click(); await g.p.waitForTimeout(400); await g.key('Escape', 400); g.ok((await g.state()) === 'title', 'and back again'); await g.done();
  },
  async phone(n) {
    const g = new Player(n, await page({ ...devices['Pixel 7 landscape'] })); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.p.locator('[data-k=race]').tap(); await g.p.waitForTimeout(400); await g.p.locator('[data-k="1"]').tap(); await g.p.waitForTimeout(600); await g.p.locator('.bird').tap(); await g.p.waitForTimeout(1400); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/phone-tracks.png` }); await g.p.locator('[data-k=t0]').tap(); await g.p.waitForTimeout(700); await g.until("game.state === 'race' && !game.busy", 'course loads', 25000); await g.p.waitForTimeout(700); await g.p.touchscreen.tap(400, 200); await g.until("game.session.stage === 'race'", 'tap skips the fly-over', 12000); await g.until("game.session.race.phase === 'race'", 'GO', 12000); await g.p.waitForTimeout(1500); const v = await g.ev('game.session.view.humans[0].v'); g.ok(v > 8, `runs by itself on touch (${v.toFixed(1)})`); g.ok(await g.p.locator('.p-hop').isVisible(), 'touch buttons show'); const w = g.p.waitForFunction('!game.session.view.humans[0].grounded', null, { timeout: 2500 }).then(() => true, () => false); await g.p.locator('.p-hop').tap(); g.ok(await w, 'hop button hops'); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/phone.png` }); await g.done();
  },
  async pads(n) {
    const pg = await page(); await pg.addInitScript(() => { window.pads = [0, 1, 2, 3].map((i) => ({ index: i, connected: true, id: 'test', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) })); navigator.getGamepads = () => window.pads; });
    const g = new Player(n, pg), frames = async () => { const k = await g.ev('game.n'); await pg.waitForFunction(`game.n > ${k + 2}`, null, { timeout: 5000 }); }, press = async (i, b, gap = 260) => { await g.ev(`pads[${i}].buttons[${b}] = { pressed: true, value: 1 }`); await frames(); await g.ev(`pads[${i}].buttons[${b}] = { pressed: false, value: 0 }`); await frames(); await pg.waitForTimeout(gap); };
    await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await press(0, 15); await press(0, 0, 500); g.ok((await g.state()) === 'players', 'pad reaches the player screen'); for (let i = 0; i < 3; i++) await press(0, 15); await press(0, 0, 500); g.ok((await g.ev("game.players.map((p) => p.dev).join()")) === 'pad0,pad1,pad2,pad3', 'four pads, four players');
    await press(2, 15); const birds = await g.ev('game.players.map((p) => p.bird)'); g.ok(new Set(birds).size === 4, `no two the same (${birds})`); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/four-birds.png` }); for (let i = 0; i < 4; i++) await press(i, 0, i === 3 ? 1300 : 200); g.ok((await g.state()) === 'tracks', 'everyone is ready'); await press(0, 0, 700);
    await g.until("game.state === 'race' && !game.busy", 'course loads', 25000); await pg.waitForTimeout(700); await press(0, 0, 200); await g.until("game.session.stage === 'race'", 'fly-over skipped'); await g.until("game.session.race.phase === 'race'", 'GO', 20000); await g.ev('pads[1].buttons[7] = { pressed: true, value: 1 }; pads[3].buttons[7] = { pressed: true, value: 1 }; pads[3].axes[0] = 0.9'); await pg.waitForTimeout(1600);
    const v = await g.ev('[0,1,2,3].map((i) => +game.session.race.racers.find((r) => r.human === i).v.toFixed(1))'); g.ok(v[1] > 8 && v[3] > 4 && Math.abs(v[0]) < 3 && Math.abs(v[2]) < 3, `each trigger drives its own bird (${v})`); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/four.png` }); await press(2, 9); g.ok(await g.ev('game.paused'), 'any Start pauses'); await g.done();
  },
  async sound(n) {
    const g = new Player(n, await page()); await g.open(); await g.key('Enter', 600); g.ok(await g.ev('game.audio.running'), 'a key press starts the sound');
    await g.ev('{ const A = game.audio, a = A.ctx.createAnalyser(); a.fftSize = 8192; A.master.connect(a); window.level = async (ms = 700) => { let sum = 0, k = 0, peak = 0; const b = new Float32Array(8192), t = performance.now(); while (performance.now() - t < ms) { a.getFloatTimeDomainData(b); for (const x of b) { sum += x * x; k++; peak = Math.max(peak, Math.abs(x)); } await new Promise((r) => setTimeout(r, 60)); } return [Math.sqrt(sum / k), peak]; } }');
    await g.p.waitForTimeout(3500); const [d, l] = [await g.ev('game.film.t - game.audio.clock'), await g.ev('level()')]; g.ok(Math.abs(d) < 0.09, `film in step with the music (${(d * 1000).toFixed(0)} ms)`); g.ok(l[0] > 0.005, `opening is audible (rms ${l[0].toFixed(3)})`);
    await g.key('Enter', 2500); const m = await g.ev('level()'); g.ok(m[0] > 0.01, `title music (rms ${m[0].toFixed(3)})`);
    for (const t of ['farm', 'kitchen', 'forest', 'stadium']) { await g.ev(`race('${t}', { skip: 8 }).then(() => { window.hold = false; })`); await g.p.waitForTimeout(1300); const [r, pk] = await g.ev('level(1200)'); g.ok(r > 0.02 && pk < 1.02, `${t}: music and feet (rms ${r.toFixed(3)}, peak ${pk.toFixed(2)})`); }
    await g.done();
  },
  async memory(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); const out = []; for (let i = 0; i < 9; i++) { await g.ev(`race('${['farm', 'stadium', 'kitchen'][i % 3]}', { skip: 4 })`); out.push(await g.ev('(() => { const m = game.pipe.renderer.info; return [m.memory.geometries, m.memory.textures, m.programs.length, Math.round(performance.memory.usedJSHeapSize / 1e6)]; })()')); }
    const a = out[5], z = out[8]; g.ok(z[0] - a[0] < 40 && z[1] - a[1] < 12, `geometries ${out.map((x) => x[0]).join(' ')}; textures ${out.map((x) => x[1]).join(' ')}; programs ${out.map((x) => x[2]).join(' ')}; heap MB ${out.map((x) => x[3]).join(' ')}`); await g.done();
  },
};
const names = want.length ? want : Object.keys(flows);
await Promise.all(names.map((n) => flows[n](n).catch((e) => log(n, false, e.message.slice(0, 300)))));
await b.close(); console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
