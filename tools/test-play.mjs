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
  /** Press a key once the menu is listening, then give the game time to act on it. Fixed waits alone are too short on a busy computer. */
  async key(k, gap = 220) {
    const soon = (s) => this.p.waitForFunction(`!window.game || window.hold || ${s}`, null, { timeout: 4000 }).catch(() => {});
    await soon("game.state === 'race' || game.state === 'film' || !(game.fresh > 0)"); const n = await this.ev('window.game?.n ?? 0');
    await this.p.keyboard.down(k); await this.p.waitForTimeout(70); await soon(`game.n > ${n + 1}`); await this.p.keyboard.up(k); await this.p.waitForTimeout(gap); await soon(`game.n > ${n + 3}`);
  }
  /** Let the autopilot finish the race without drawing it. */
  async finish() { await this.ev(`(() => { const s = game.session, R = s.race; let n = 0; while (!s.view.humans.every((r) => r.done) && n++ < 120 * 400) R.step(1 / 120, []); return n / 120; })()`); }
  async green() { const shown = (v) => this.ev(`game.huds.length > 0 && getComputedStyle(game.hudLayer).visibility === '${v}'`); await this.until("game.state === 'race' && !game.busy", 'course loads', 25000); await this.until("game.session.stage === 'intro' && game.session.t > 0.6", 'fly-over ready for input'); this.ok(await shown('hidden'), 'the race display waits for the fly-over'); await this.key('Enter'); await this.until("game.session.stage === 'race' && !game.busy", 'fly-over can be skipped'); this.ok(await shown('visible'), 'then it is there'); }
  /** Lock the bird in, then take the first course, however long its page needs to open. */
  async course() { await this.key('Enter'); await this.chosen(); }
  async chosen() { await this.until("game.state === 'tracks' && !game.busy && game.fresh <= 0", 'courses are ready'); await this.key('Enter', 700); }
  async done() { this.ok(!this.errs.length, `no page errors ${this.errs.slice(0, 3).join(' | ')}`); await this.p.close(); }
}
const page = async (o) => (await b.newContext({ viewport: { width: 960, height: 540 }, ...o })).newPage();

/** How far each bird's lowest point is above the hay under it, at the podium. The middle of nine readings, so a loose straw doesn't count. */
const HAY = `() => { const Y = game.film.yard, v = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0); Y.world.scene.updateMatrixWorld(true);
  return game.cup.list.map((p) => { const root = Y.race.racers.find((q) => q.spec.id === p.id).view.root; let low = 1e9;
    root.traverse((o) => { if (o.isSkinnedMesh && o.visible) for (let k = 0; k < o.geometry.attributes.position.count; k += 2) low = Math.min(low, o.getVertexPosition(k, v).applyMatrix4(o.matrixWorld).y); });
    const hay = []; for (const x of [-0.25, 0, 0.25]) for (const z of [-0.25, 0, 0.25]) hay.push(new THREE.Raycaster(new THREE.Vector3(root.position.x + x, root.position.y + 0.8, root.position.z + z), down).intersectObject(Y.world.statics, true)[0]?.point.y ?? -99);
    return [p.id, +(low - hay.sort((a, b) => a - b)[4]).toFixed(2)]; }); }`;

const flows = {
  async silver(n) { await flows.cup(n); },
  async platinum(n) { await flows.cup(n); },
  async feather(n) { await flows.cup(n); },
  async cup(n) {
    const g = new Player(n, await page()); await g.open(); await g.key('Enter'); await g.until("game.state === 'film' && game.shown > 0.3", 'any key starts the film');
    await g.key('Enter'); await g.until("game.state === 'title' && !game.busy", 'film can be skipped to the title');
    await g.key('Enter', 400); g.ok((await g.state()) === 'players', 'cup asks for players'); await g.key('Enter'); await g.until("game.state === 'roster' && !game.busy", 'then for a bird'); g.ok((await g.ev("(() => { const p = game.players[0], b = p.bird, at = (k) => { p.bird = k; game.card(0); return game.cardEls[0].querySelector('.stat i').style.getPropertyValue('--v'); }, v = at(2); at(b); return v; })()")) === '4.5', "Scorch's card shows the top speed for races");
    const a = await g.ev('game.players[0].bird'); await g.key('ArrowRight'); g.ok((await g.ev('game.players[0].bird')) === (a + 1) % 16, 'right arrow changes bird'); await g.key('Enter'); await g.until("game.state === 'tracks' && !game.busy", 'then for a class');
    const courses = {cup:['farm','kitchen','forest','stadium'],silver:['golf','wash','snow','park'],feather:['museum','pirate','ufo','express'],platinum:['orbit','fall','reef','multibawk']}[n];
    if (n !== 'cup') {
      await g.p.locator('[data-k=' + n + ']').click();
      await g.p.waitForTimeout(550);
      g.ok(await g.ev('[...document.querySelectorAll(".poster img")].every(x=>x.naturalWidth>0)'), 'four course previews');
      if(process.env.SHOTS) await g.p.screenshot({path:process.env.SHOTS+'/'+n+'-menu.png'});
    }
    await g.key('Enter', 700);
    for (let i = 0; i < 4; i++) {
      await g.green();
      g.ok(await g.ev('game.track.id')===courses[i], 'course ' + (i+1) + ' is ' + courses[i]);
      if (!i) { await g.until("game.session.race.phase === 'race'", 'countdown runs to GO'); await g.p.keyboard.down('KeyW'); await g.p.waitForTimeout(1800); const v = await g.ev('game.session.view.humans[0].v'); g.ok(v > 15, `W runs (${v.toFixed(1)})`); const y0 = await g.ev('game.session.view.humans[0].dir'); await g.p.keyboard.down('KeyA'); await g.p.waitForTimeout(350); const y1 = await g.ev('game.session.view.humans[0].dir'); g.ok(Math.sin(y1 - y0) > 0.02, `A turns left (${(y1 - y0).toFixed(2)})`); await g.p.keyboard.up('KeyA'); await g.p.keyboard.down('Space'); const up = await g.p.waitForFunction('!game.session.view.humans[0].grounded', null, { timeout: 1500 }).then(() => true, () => false); g.ok(up, 'Space hops'); await g.p.keyboard.up('Space'); await g.p.keyboard.up('KeyW');
        await g.key('Escape', 400); g.ok(await g.ev('game.paused'), 'Escape pauses'); const t = await g.ev('game.session.race.time'); await g.p.waitForTimeout(400); g.ok((await g.ev('game.session.race.time')) === t, 'the race waits'); await g.key('Enter', 400); g.ok(!(await g.ev('game.paused')), 'and carries on'); }
      if (n === 'platinum') {
        const checked = await g.ev(() => {
          const s = game.session, r = s.view.humans[0], hud = game.huds[0];
          const laps = 3;
          if (hud.root.querySelectorAll('.lap-meter i').length !== laps) return false;
          for (let lap = 2; lap <= laps; lap++) {
            for (let t = 0; t < 120 * 130 && !r.done && r.lap < lap; t++) s.tick([]);
            hud.update(1 / 60);
            const split = hud.root.querySelector('.lap-call');
            if (hud.e.lap.textContent !== lap + '/' + laps || !split?.textContent.includes('Lap ' + (lap - 1))) return false;
            if (split.classList.contains('last') !== (lap === laps)) return false;
            if (r.done || r.s >= 1 || r.total < (lap - 1) * s.race.track.len) return false;
            if (game.records.best?.[game.track.recordId] !== Math.min(...r.laps)) return false;
          }
          return true;
        });
        g.ok(checked, 'the lap counter, split and final lap cue follow the course');
      }
      await g.finish();
      // The two menus share a game state. Each ignores Enter until its own
      // timer expires, which can take longer when several cups run at once.
      await g.until("game.state === 'results' && game.fresh <= 0 && document.querySelector('[data-k=next]')", `race ${i + 1} gives results`);
      g.ok((await g.p.locator('.table .r').count()) === 16, 'sixteen rows in the results');
      if (i === 3) g.ok(await g.ev(`localStorage.getItem('gochicken.cuprun') === 'null' && !!${n === 'cup' ? 'game.records.cup' : 'game.records.tours.' + n}[game.cls]`), 'the last race settles the cup, before the podium');
      if (n === 'platinum' && i === 1) await g.until("(() => { const at = game.session.view.birds.map((b) => b.root.position), R = game.session.race; return R.racers.every((r) => r.z >= game.session.race.track.len * 3 - 1) && at.every((p, i) => at.every((q, j) => i === j || p.distanceTo(q) > 0.9)); })()", 'every bird lands and has its own spot in the nest', 60000);
      await g.key('Enter');
      await g.until("game.fresh <= 0 && document.querySelector('[data-k=go]') && /standings|After race/i.test(document.querySelector('.side h1')?.innerText)", 'standings follow');
      if (n === 'silver' && i === 1) { // close the page half way through, then carry on
        const was = await g.ev('JSON.stringify([game.cup.pts, game.players[0].bird, game.cls])');
        await g.open('?test&skip'); await g.until("game.state === 'title' && game.fresh <= 0", 'back at the title');
        g.ok(/race 3 is next/i.test(await g.p.locator('[data-k=cup]').innerText()), 'the title offers the unfinished cup');
        await g.key('Enter', 400); g.ok(/race 3 of 4/i.test(await g.p.locator('.why').innerText()), 'and says how far it got'); await g.key('Enter', 700);
        g.ok((await g.ev('JSON.stringify([game.cup.pts, game.players[0].bird, game.cls])')) === was && await g.ev('game.cup.n === 2 && game.entries.length === 16 && game.entries[15].human === 0'), 'with the same points, bird and class');
        continue;
      }
      await g.key('Enter', 900);
      if (n === 'platinum') {
        await g.until("game.state === 'handoff' && !game.busy", 'the birds appear in the handoff');
        g.ok(await g.ev("game.session.view.birds.every(b => b.root.visible && b.gear)"), 'every suited bird in the scene');
        await g.key('Enter', 480);
      }
    }
    await g.until("game.state === 'podium' && !game.busy", 'the podium follows race 4'); const h = await g.p.locator('.podium h1').innerText(); g.ok(h.includes({cup:'Golden Egg',silver:'Silver Egg',feather:'Golden Feather',platinum:'Platinum'}[n]), h); g.ok(await g.ev(n==='cup'?'game.records.cup[game.cls]':'game.records.tours.'+n+'[game.cls]'), 'finish recorded'); g.ok(await g.ev("localStorage.getItem('gochicken.cuprun') === 'null'"), 'a finished cup is not offered again'); if (process.env.SHOTS) { await g.p.waitForTimeout(1500); await g.p.screenshot({ path: `${process.env.SHOTS}/${n}-podium.png` }); } await g.p.waitForTimeout(1200); const gaps = await g.ev(`(${HAY})()`), lost = gaps.filter(([, d]) => !(d > -0.2 && d < 0.1)); g.ok(gaps.length === 16 && !lost.length, 'every bird stands on the hay, not above it' + (lost.length ? ': ' + lost.join(' ') : '')); g.ok(await g.ev('game.cup.list.length === 16 && game.cup.list.every((p, i) => { const Y = game.film.yard, r = Y.race.racers.find((q) => q.spec.id === p.id), at = Y.world.podium[i]; return Math.abs(r.x - at[0]) < 0.1 && r.y > Y.world.height(r.x, r.z) + 1; })'), 'all sixteen birds have a bale to stand on'); await g.key('Enter', 1500); g.ok((await g.state()) === 'title', 'and back to the title'); await g.done();
  },
  async two(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.key('ArrowRight'); await g.key('Enter', 400); g.ok((await g.state()) === 'players', 'single race asks for players'); await g.key('ArrowRight'); await g.key('Enter', 500); g.ok((await g.ev('game.players.length')) === 2, 'two players on one keyboard');
    await g.key('KeyD'); await g.key('ArrowRight'); const [a, c] = await g.ev('game.players.map((p) => p.bird)'); g.ok(a !== c, `different birds (${a}, ${c})`); await g.key('KeyE', 200); await g.key('Enter', 1300); if (!g.ok((await g.state()) === 'tracks', 'both lock in')) { console.log(await g.ev('JSON.stringify(game.players)')); }
    await g.chosen(); await g.green(); g.ok((await g.ev('game.huds.length')) === 2, 'two windows'); await g.until("game.session.race.phase === 'race'", 'GO'); await g.p.keyboard.down('KeyW'); await g.p.waitForTimeout(900); const [x, y] = await g.ev('[0,1].map((i) => game.session.race.racers.find((r) => r.human === i).v)'); g.ok(x > 8 && Math.abs(y) < 3, `W moves only player 1 (${x.toFixed(1)}, ${y.toFixed(1)})`); await g.p.keyboard.down('ArrowUp'); await g.p.waitForTimeout(900); const z = await g.ev('game.session.race.racers.find((r) => r.human === 1).v'); g.ok(z > 8, `up arrow moves player 2 (${z.toFixed(1)})`); await g.p.keyboard.up('KeyW'); await g.p.keyboard.up('ArrowUp'); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/two.png` });
    await g.key('Escape', 300);
    await g.p.locator('[data-k=settings]').click();
    await g.p.locator('[data-k=split]').click();
    await g.p.locator('[data-k=camera]').click();
    g.ok(await g.ev(`game.huds.every((h,i) => {
      const box = h.root.getBoundingClientRect();
      return box.x === i * innerWidth / 2 && box.y === 0 && box.width === innerWidth / 2 && box.height === innerHeight;
    })`), 'changing the split moves each HUD with its camera');
    // Keep the pointer off the pause menu when it reappears under the settings page.
    await g.p.mouse.move(4, 4);
    await g.until("game.fresh <= 0", 'settings accept keyboard input');
    await g.key('Escape', 350);
    await g.until("game.fresh <= 0 && game.items[game.focus]?.dataset.k === 'settings'", 'back at the pause menu');
    await g.key('Escape', 350);
    await g.until("!game.paused", 'resumed in the new layout');
    await g.until("game.settings.camera === 'wild' && game.session.view.cams.every((c) => c.feel === 'wild')", 'and with the new camera');
    await g.finish(); await g.until("game.state === 'results'", 'results'); if (process.env.SHOTS) { await g.p.waitForTimeout(900); await g.p.screenshot({ path: `${process.env.SHOTS}/results.png` }); } await g.done();
  },
  async trial(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.key('ArrowRight'); await g.key('ArrowRight'); await g.key('Enter', 500); g.ok((await g.state()) === 'roster', 'time trial goes to the birds'); g.ok((await g.ev("(() => { const p = game.players[0], b = p.bird, at = (k) => { p.bird = k; game.card(0); return game.cardEls[0].querySelector('.stat i').style.getPropertyValue('--v'); }, v = at(2); at(b); return v; })()")) === '5', "and Scorch's card shows full top speed"); await g.course();
    for (let i = 0; i < 2; i++) {
      await g.green(); g.ok((await g.ev('game.session.race.racers.length')) === 1, 'alone on the course'); g.ok((await g.ev('!!game.ghost')) === !!i, i ? 'ghost is there the second time' : 'no ghost the first time');
      // record a real run: draw every frame, but as fast as the machine allows
      await g.ev(`(() => { window.hold = true; const s = game.session, u = s.update.bind(s); s.update = (dt) => u(dt, []); let n = 0; while (game.state === 'race' && n++ < (${i} ? 900 : 30000)) { game.time += 1 / 60; game.raceStep(1 / 60); } window.hold = false; const s2 = game.session, r = s2.race.racers[0]; return [n, game.state, s2.stage, s2.race.phase, s2.race.time, r.lap, r.s, r.v, r.state, r.done, game.paused, game.over]; })()`).then((v) => i || v[1] === 'results' ? 0 : console.log(JSON.stringify(v)));
      if (!i) { await g.until("game.state === 'results'", 'finishes');
        await g.until("(() => { const c = game.session.view.cams[0], p = c.r.view.root.position.clone(); p.y += 0.7; p.project(c.cam); const x = (p.x + 1) / 2 * innerWidth; return x > document.querySelector('.side .table').getBoundingClientRect().right + 20 && x < innerWidth - 40; })()", 'the bird runs beside the results, not behind them'); const d = JSON.parse(await g.ev("localStorage.getItem('gochicken.ghost.farm') ?? '{}'"));
        const finish = await g.ev('game.session.race.racers[0].time');
        g.ok(d.d.length / 5 === Math.ceil(finish * 15 - 1e-6) + 1, 'replay includes GO through the finishing tick');
        g.ok(d.d?.length > 2000, `ghost saved (${((d.d?.length ?? 0) / 5 / 15).toFixed(0)} s, ${(JSON.stringify(d).length / 1024).toFixed(0)} kB)`); await g.p.waitForTimeout(900); await g.key('Enter', 700); }
      else { g.ok(await g.ev('game.ghost.root.visible'), 'ghost runs along'); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/trial.png` }); }
    } g.ok(!(await g.ev('game.session.race.useMoves')) && (await g.p.locator('.corn .sig').innerText()) === '', 'no signature moves against the clock'); await g.done();
  },
  async fullflock(n) {
    const g = new Player(n, await page({ viewport: { width: 1440, height: 810 } }));
    const shot = async (id) => { if (process.env.SHOTS) await g.p.screenshot({ path: process.env.SHOTS + '/' + id + '.png' }); };
    await g.open('?test&skip');
    await g.until("game.state === 'title' && !game.busy", 'title');
    await g.ev("game.mode = 'race'; game.players = ['wasd','arrows','pad0','pad1'].map((dev,i) => ({dev,bird:12+i})); game.toRoster()");
    await g.p.waitForTimeout(1500);
    await shot('four-birds');
    g.ok(await g.ev("[...document.querySelectorAll('.roster .tag,.roster .bird')].every(e => { const b = e.getBoundingClientRect(); return b.top > 0 && b.left > 0 && b.right < innerWidth && b.bottom < innerHeight })"), 'all four tags and cards on screen');
    await g.ev("race('farm', { players: 4, bird: [12,13,14,15], skip: 7 })");
    g.ok(await g.ev("s.view.humans.map(r => r.spec.id).sort().join() === 'dottie,houdini,lucky,tock' && game.huds.length === 4 && s.race.racers.length === 16"), 'four players race together');
    await shot('four-race');
    await g.ev("race('orbit', { players: 3, bird: [13,14,15], skip: 7 })");
    g.ok((await g.p.locator('.platinum-board .runner').count()) === 16, 'three players see all sixteen places');
    await shot('three-race');
    await g.done();
  },
  async newcomers(n) {
    const g = new Player(n, await page({ viewport: { width: 1440, height: 810 } }));
    const shot = async (id) => { if (process.env.SHOTS) await g.p.screenshot({ path: process.env.SHOTS + '/' + id + '.png' }); };
    await g.open('?test&skip');
    await g.until("game.state === 'title' && !game.busy", 'title');
    await g.p.locator('[data-k=race]').click();
    await g.p.locator('[data-k="1"]').click();
    await g.until("game.state === 'roster' && game.fresh <= 0", 'picker');
    const birds = ['lucky', 'tock', 'dottie', 'houdini'];
    for (const id of birds.toReversed()) {
      await g.key('ArrowLeft');
      await g.until('Math.abs(game.camX - ((CAST.length - 1) / 2 - game.players[0].bird) * game.film.yard.world.perch.gap) < 0.02', 'camera settles');
      const [picked, name] = await g.ev('(() => { const b = CAST[game.players[0].bird]; return [b.id, b.name] })()');
      g.ok(picked === id && (await g.p.locator('.bird h2').innerText()).toLowerCase() === name.toLowerCase(), id + ' is selectable');
      await shot(id);
    }
    await g.course(); await g.green();
    await g.until("game.session.race.phase === 'race'", 'GO');
    g.ok(await g.ev("game.session.view.humans[0].spec.id === 'lucky' && new Set(game.entries.map(e => e.id)).size === 16"), 'Lucky and fifteen opponents');
    await g.ev('game.session.view.humans[0].kernels = 8');
    await g.key('KeyR');
    g.ok(await g.ev('game.session.view.humans[0].stat.moves === 1'), 'Close Shave on the road');
    await shot('road');
    await g.ev('game.results()'); await g.p.waitForTimeout(1450);
    g.ok(await g.ev("document.querySelectorAll('.table .r').length === 16 && [...document.querySelectorAll('.table img')].every(i => i.naturalWidth > 0)"), 'a portrait at every finish position');
    await shot('results');
    for (const [i, track] of ['fall', 'orbit', 'reef', 'multibawk'].entries()) {
      await g.ev("race('" + track + "', { bird: " + (12 + i) + ", skip: 5 })");
      const rider = await g.ev(`(() => {
        const r = s.view.humans[0], R = s.race;
        if (r.spec.id === 'houdini') Object.assign(r, { item: 'pepper', itemN: 1, spare: null, spareN: 0, roll: 0 });
        r.kernels = 10;
        const before = r.stat.moves;
        R.step(1 / 120, [{ go: 1, steer: 0, move: true }]); run(3);
        const key = r.view.bones.key, turning = !key || key.quaternion.angleTo(r.view.clipRotations.get(key)) > 0.05;
        return { id: r.spec.id, used: r.stat.moves > before && turning, count: R.racers.length, valid: R.racers.every(q => isFinite(q.x + q.y + q.z)) };
      })()`);
      g.ok(rider.id === birds[i] && rider.used && rider.valid && rider.count === 16, track + ' with ' + rider.id);
      await shot(track);
    }
    await g.ev("race('farm', { mode: 'trial', bird: 15, skip: 5 })");
    g.ok(await g.ev("s.race.racers.length === 1 && !s.race.useMoves && s.view.humans[0].spec.id === 'houdini'"), 'Houdini runs a solo time trial');
    await g.done();
  },
  async moves(n) {
    const g = new Player(n, await page()), man = (i, f) => g.ev(`game.session.race.racers.find((r) => r.human === ${i}).${f}`), corn = async (i, k) => { await man(i, `kernels = ${k}`); await g.p.waitForTimeout(120); }, purse = (i) => g.p.locator('.corn').nth(i), glows = async (i) => /ready/.test(await purse(i).getAttribute('class')), shot = async (t) => { if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/moves-${t}.png` }); };
    await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.p.locator('[data-k=race]').click(); await g.p.waitForTimeout(300); await g.p.locator('[data-k="1"]').click(); await g.p.waitForTimeout(500); g.ok(/early bird/i.test(await g.p.locator('.bird .sig').innerText()), 'the bird picker names the move'); await shot('bird'); await g.course(); await g.green(); await g.until("game.session.race.phase === 'race'", 'GO', 20000);
    g.ok(!(await glows(0)), 'no corn, no glow'); await g.key('KeyR', 100); g.ok((await man(0, 'stat.moves')) === 0 && /needs 3 corn/i.test(await g.p.locator('.msg').innerText()), 'R says what it costs'); await corn(0, 2); g.ok(!(await glows(0)), 'nor with too little'); await corn(0, 3); g.ok((await glows(0)) && /R\s*early bird/i.test(await purse(0).innerText()), 'three kernels light it up, with its key'); await shot('ready');
    await g.key('KeyR', 100); g.ok((await man(0, 'stat.moves')) === 1 && (await man(0, 'boostT')) > 0, 'R sets it off'); g.ok(!(await glows(0)), 'and the glow goes out'); await g.p.mouse.move(4, 4); await g.key('Escape', 400); await g.key('ArrowDown'); await g.key('ArrowDown'); await g.key('Enter', 400); g.ok((await g.p.locator('.sheet h1').innerText()) === 'Settings', 'settings open from the pause menu'); await g.key('Escape', 400); g.ok((await g.ev('game.items[game.focus].dataset.k')) === 'settings', 'and lead back to Settings, not Start again'); await g.p.locator('[data-k=quit]').click(); await g.until("game.state === 'title' && !game.busy", 'back to the title');
    await g.p.locator('[data-k=race]').click(); await g.p.waitForTimeout(300); await g.p.locator('[data-k="2"]').click(); await g.p.waitForTimeout(500); for (let k = 0; k < 9; k++) await g.key('ArrowLeft'); g.ok((await g.ev('game.players.map((p) => p.bird).join()')) === '0,7', 'Ace and Mr. Squeaks'); await g.key('KeyE', 200); await g.course(); await g.green(); await g.until("game.session.race.phase === 'race'", 'GO', 20000);
    await corn(0, 10); await corn(1, 10); await shot('two'); await g.key('KeyM', 100); g.ok((await man(0, 'stat.moves')) === 0 && (await man(1, 'stat.moves')) === 1 && (await man(1, 'bouncy')), 'M is player 2 only'); await g.key('KeyR', 100); g.ok((await man(0, 'stat.moves')) === 1 && (await man(1, 'stat.moves')) === 1, 'R is player 1 only');
    // Stilts needs somebody to jump over, and the label says so before you spend a press on it
    const has = (c, i = 0) => g.p.locator(`.${c}`).nth(i).getAttribute('class'), me = 's.race.racers.find((r) => r.human === 0)'; await g.ev("race('farm', { bird: 8, skip: 8 })");
    await g.ev(`(() => { const r = ${me}; for (let i = 0; i < 200 && !(r.grounded && r.state === 'run'); i++) run(1); r.kernels = 5; for (const q of s.race.racers) if (q !== r) q.safe = 9; run(1); })()`); g.ok(/ready/.test(await has('corn')) && /alone/.test(await has('corn')), 'Leapfrog is dimmed with nobody to jump');
    // Stilts has to be on the ground to jump, so give it a few steps
    await g.ev(`(() => { const r = ${me}, q = s.race.racers.find((o) => o !== r); for (let i = 0; i < 90; i++) { const S = r.path.wrap(r.s + 4), p = r.path.pos(S, r.d); Object.assign(q, { path: r.path, s: S, d: r.d, x: p.x, y: r.y, z: p.z, dir: r.dir, v: r.v, state: 'run', safe: 0, golden: 0, moveT: 0 }); run(1); if (!document.querySelector('.corn').classList.contains('alone')) break; } })()`); g.ok(!/alone/.test(await has('corn')), 'and lights up when there is');
    const come = (n) => g.ev(`(() => { const r = ${me}, R = s.race; window.sort ??= R.rank.bind(R); R.rank = () => { sort(); const l = [...R.racers].sort((a, b) => a.rank - b.rank).filter((q) => q !== r); l.splice(${n - 1}, 0, r); l.forEach((q, i) => (q.rank = i)); }; run(2); })()`);
    await come(12); g.ok(!/last/.test(await has('place')), '12th is not last any more'); await come(16); g.ok(/last/.test(await has('place')) && /16\s*th/.test(await g.p.locator('.place').innerText()), '16th is'); g.ok((await g.p.locator('.order .me').count()) === 1, 'one row in the race list is yours'); await shot('alone'); await g.done();
  },
  async transitions(n) {
    const g = new Player(n, await page({ reducedMotion: 'no-preference' }));
    await g.open('?test&skip');
    const settled = (name) => g.until("game.state === '" + name + "' && !game.busy && game.fresh <= 0 && !game.wipe.classList.contains('in')", name + ' ready for input');
    await settled('title');
    await g.p.locator('[data-k=race]').click();
    await settled('players');
    // Inspect the first frame synchronously so a busy machine cannot miss a short sweep.
    const change = () => g.ev("(() => { game.fire('1'); game.fire('2'); const a = game.wipe.getAnimations()[0]; return { keys: a?.effect.getKeyframes()[0], state: game.state, busy: game.busy }; })()");
    const forward = await change();
    g.ok(forward.busy && forward.state === 'players' && parseFloat(forward.keys?.translate) > 0, 'the flag covers the old scene before the camera changes');
    await g.p.keyboard.press('Escape');
    await settled('roster');
    g.ok(await g.ev('game.players.length === 1'), 'a second press during the sweep cannot pick a different player count');
    const reverse = await g.ev("game.leaveRoster(); game.wipe.getAnimations()[0].effect.getKeyframes()[0]");
    g.ok(parseFloat(reverse.translate) < 0, 'back travels in the opposite direction');
    await settled('players');
    await g.p.emulateMedia({ reducedMotion: 'reduce' });
    const calm = await change();
    g.ok(calm.keys?.opacity === '0' && !calm.keys.translate, 'reduced motion uses a fade');
    await settled('roster');
    await g.key('Escape');
    await settled('players');
    await g.key('Escape');
    await settled('title');
    await g.p.locator('[data-k=help]').click();
    await g.p.locator('.guide [data-k=back]').click();
    await g.until("!document.querySelector('.departing') && !!document.querySelector('.title')", 'quick return removes the previous panel');
    await g.done();
  },
  async menus(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); g.ok(await g.ev('game.film.arena.race.racers.length === 16 && game.film.arena.race.racers.every((r) => r.y > -50)'), 'the whole flock runs behind the title'); await g.p.locator('[data-k=settings]').click(); await g.p.waitForTimeout(300); const m = await g.ev('game.settings.music'); await g.key('ArrowRight'); g.ok((await g.ev('game.settings.music')) === m + 1, 'music goes up'); await g.p.locator('[data-k=quality]').click(); g.ok((await g.ev('game.settings.quality')) === 'high', 'picture setting changes'); await g.p.locator('[data-k=camera]').click(); g.ok((await g.ev('game.settings.camera')) === 'wild', 'race camera changes'); await g.key('Escape', 400); g.ok((await g.p.locator('.title').count()) === 1, 'Escape goes back');
    await g.p.reload(); await g.p.waitForFunction('window.ready', null, { timeout: 45000 }); g.ok((await g.ev('game.settings.music')) === m + 1, 'settings survive a reload');
    g.ok(await g.ev("(() => { game.setAuto({ q: 'low', at: Date.now(), wait: 4 }); game.pipe.setQuality('low'); game.settings.quality = 'auto'; game.options(); for (let i = 0; i < 4; i++) game.actions.quality(); const kept = JSON.parse(localStorage.getItem('gochicken.autoq')); game.toTitle(); return game.settings.quality === 'auto' && kept.q === 'high' && game.pipe.quality === 'high'; })()"), 'choosing Automatic again starts from high'); await g.until('game.fresh <= 0', 'title again');
    await g.p.locator('[data-k=help]').click(); await g.p.waitForTimeout(300); g.ok((await g.p.locator('.help').count()) === 1, 'help opens'); await g.key('Enter', 400); await g.key('ArrowDown'); await g.key('ArrowUp'); await g.p.locator('[data-k=race]').click(); await g.p.waitForTimeout(400); await g.key('Escape', 400); g.ok((await g.state()) === 'title', 'and back again'); const farm = async (m) => { await g.ev(`game.mode = '${m}'; game.toTracks()`); return g.p.locator('.poster .row').first().innerText(); }; await g.ev('game.records.best = { farm: 31.22 }; game.records.trial = {}'); g.ok(/No time yet/.test(await farm('trial')), 'a best lap is not passed off as a time trial'); g.ok(/Best lap 0:31\.22/.test(await farm('race')), 'and says it is a lap, to the hundredth');
    await g.done();
  },
  async keys(n) {
    const pg = await page(); await pg.addInitScript(() => { window.pads = [0, 1].map((i) => ({ index: i, connected: true, id: 'test', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) })); window.plugged = false; navigator.getGamepads = () => (window.plugged ? window.pads : []); });
    const g = new Player(n, pg), cell = (k) => pg.locator(`[data-k="${k}"]`), set = (s, a) => g.ev(`game.controls.sets.${s}.${a}.join()`), note = () => pg.locator('.note').innerText(), shot = async (t) => { if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/keys-${t}.png` }); };
    const give = async (k, key) => { await cell(k).click(); await pg.waitForTimeout(80); await g.key(key, 120); }, frames = async () => { const k = await g.ev('game.n'); await pg.waitForFunction(`game.n > ${k + 2}`, null, { timeout: 5000 }); }, tap = async (i, b) => { await g.ev(`pads[${i}].buttons[${b}] = { pressed: true, value: 1 }`); await frames(); await g.ev(`pads[${i}].buttons[${b}] = { pressed: false, value: 0 }`); await frames(); };
    const man = (i, f) => g.ev(`game.session.race.racers.find((r) => r.human === ${i}).${f}`), open = async () => { await cell('settings').click(); await cell('controls').click(); await pg.waitForTimeout(200); };
    await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await open(); g.ok((await cell('solo.u').locator('kbd').allInnerTexts()).join(' ') === 'W ↑', 'controls show the usual keys'); await shot('p1');
    await cell('solo.hop').click(); await pg.waitForTimeout(80); g.ok(/press a key/i.test(await cell('solo.hop').innerText()), 'a chosen control waits for a key'); await shot('wait'); await g.key('Escape'); g.ok((await set('solo', 'hop')) === 'Space,ShiftLeft,ShiftRight' && (await pg.locator('.binds').count()) === 1, 'Escape leaves it alone and stays on the screen');
    await cell('solo.hop').click(); await pg.waitForTimeout(80); await g.key('ControlLeft', 120); g.ok((await set('solo', 'hop')).startsWith('Space') && /browser needs/i.test(await note()), 'Ctrl is refused'); await g.key('KeyJ', 120); g.ok((await set('solo', 'hop')) === 'KeyJ', 'and the next key is taken');
    await give('solo.d', 'KeyE'); g.ok((await set('solo', 'item')) === 'Enter,KeyX,KeyF', 'a taken key leaves its old control the rest'); await give('solo.u', 'KeyP'); await give('solo.back', 'ArrowRight'); g.ok((await g.ev('game.focus')) === (await g.ev("game.items.findIndex((b) => b.dataset.k === 'solo.back')")), 'an arrow key can be chosen without moving the highlight');
    await cell('solo.item').click(); await pg.waitForTimeout(80); await pg.keyboard.down('Enter'); await pg.waitForTimeout(600); await pg.keyboard.up('Enter'); await pg.waitForTimeout(100); g.ok((await set('solo', 'item')) === 'Enter' && !(await g.ev('!!game.wait')), 'Enter can be chosen, and does not press the button again');
    await give('wasd.l', 'ArrowLeft'); g.ok((await set('wasd', 'l')) === 'ArrowLeft' && (await set('arrows', 'l')) === 'KeyA' && /Player 2/.test(await note()), 'two on one keyboard swap a key rather than share it'); await shot('swap');
    await cell('p0.hop').click(); g.ok(/no gamepad/i.test(await note()), 'no gamepad, no waiting'); await g.ev('plugged = true'); await frames();
    await cell('who1').click(); await cell('p1.item').click(); await frames(); await tap(1, 12); g.ok((await set('p1', 'item')) === 'b12' && (await set('p0', 'item')) === 'b3', 'player 2 changes a button and player 1 keeps theirs'); await shot('p2');
    await cell('p1.r').click(); await frames(); await g.ev('pads[1].axes[2] = 1'); await pg.waitForTimeout(700); await g.ev('pads[1].axes[2] = 0'); await frames(); await cell('p1.l').click(); await frames(); await g.ev('pads[1].axes[2] = -1'); await frames(); await g.ev('pads[1].axes[2] = 0'); await frames(); g.ok((await set('p1', 'l')) + (await set('p1', 'r')) === 'a2-a2+', 'steering moves to the right stick'); await cell('who3').click(); g.ok((await pg.locator('.bind').count()) === 8, 'player 4 has gamepad buttons only'); await shot('p4');
    g.ok(!/Control|Alt|Meta/.test(await g.ev('JSON.stringify(game.controls.sets)')), 'nobody starts with a key the browser needs'); await g.ev("{ const k = 'gochicken.controls', c = JSON.parse(localStorage.getItem(k)); c.arrows.back.push('ControlRight'); localStorage.setItem(k, JSON.stringify(c)); }");
    await pg.reload(); await pg.waitForFunction('window.ready', null, { timeout: 45000 }); g.ok((await set('arrows', 'back')) === 'Comma', 'a saved Ctrl is dropped'); g.ok((await set('solo', 'hop')) + (await set('p1', 'item')) === 'KeyJb12', 'choices survive a reload'); await cell('help').click(); await pg.waitForTimeout(200); g.ok(/\bJ\b/.test(await pg.locator('.help').innerText()), 'How to run shows them'); await shot('help'); await g.key('Escape', 400);
    await cell('trial').click(); await pg.waitForTimeout(400); await g.key('Enter', 1400); await g.key('Enter', 700); await g.green(); await g.until("game.session.race.phase === 'race'", 'GO', 20000); await pg.keyboard.down('KeyW'); await pg.waitForTimeout(700); g.ok((await man(0, 'v')) < 2, 'W no longer runs'); await pg.keyboard.up('KeyW'); await pg.keyboard.down('KeyP'); await pg.waitForTimeout(1200); g.ok(!(await g.ev('game.paused')) && (await man(0, 'v')) > 8, 'P runs, and no longer pauses');
    await pg.keyboard.down('KeyJ'); g.ok(await pg.waitForFunction('!game.session.view.humans[0].grounded', null, { timeout: 1500 }).then(() => true, () => false), 'J hops'); await pg.keyboard.up('KeyJ'); await pg.keyboard.up('KeyP'); await g.key('Escape', 400); g.ok(await g.ev('game.paused'), 'Escape still pauses'); await cell('settings').click(); await cell('controls').click(); await cell('reset').click(); g.ok((await set('solo', 'hop')) === 'Space,ShiftLeft,ShiftRight' && (await set('arrows', 'l')) === 'ArrowLeft' && (await set('p1', 'item')) === 'b12', 'reset puts player 1 back, and the half of the keyboard that overlapped'); await shot('reset');
    await give('wasd.u', 'KeyI'); await cell('who1').click(); await give('arrows.item', 'KeyO'); await g.key('Escape', 300); await g.key('Escape', 300); await cell('quit').click(); await g.until("game.state === 'title' && !game.busy && !game.paused", 'back to the title');
    await g.ev('plugged = false'); await frames(); await cell('race').click(); await pg.waitForTimeout(300); g.ok(/P1: I A S D/.test(await cell('2').innerText()), 'the player screen names the new keys'); await cell('2').click(); await pg.waitForTimeout(400); await shot('birds'); await g.key('KeyE', 200); await g.key('KeyO', 1300); g.ok((await g.state()) === 'tracks', 'both get ready with their own keys'); await g.key('Enter', 700); await g.green(); await g.until("game.session.race.phase === 'race'", 'GO', 20000);
    await pg.keyboard.down('KeyI'); await pg.waitForTimeout(1000); const v = [await man(0, 'v'), await man(1, 'v')]; g.ok(v[0] > 8 && Math.abs(v[1]) < 3, `I moves only player 1 (${v.map((x) => x.toFixed(1))})`); await pg.keyboard.up('KeyI'); await g.ev('game.session.race.racers.find((r) => r.human === 1).item = "pepper"; game.session.race.racers.find((r) => r.human === 1).itemN = 1'); await g.key('Enter', 100); const kept = await man(1, 'item'); await g.key('KeyO', 100); g.ok(kept === 'pepper' && !(await man(1, 'item')), 'player 2 uses an item with O, not Enter');
    await g.done();
  },
  async phone(n) {
    const g = new Player(n, await page({ ...devices['Pixel 7 landscape'] })); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.p.locator('[data-k=race]').tap(); await g.p.waitForTimeout(400); await g.p.locator('[data-k="1"]').tap(); await g.p.waitForTimeout(600); const bird = () => g.ev('game.players[0].bird'), b0 = await bird(); await g.p.locator('.turn').nth(1).tap(); g.ok((await bird()) === (b0 + 1) % 8, 'an arrow shows the next bird'); await g.p.locator('.turn').nth(0).tap(); g.ok((await bird()) === b0, 'and the other goes back'); await g.p.locator('.back').tap(); await g.p.waitForTimeout(400); g.ok((await g.state()) === 'players', 'Back works without a keyboard'); await g.p.locator('[data-k="1"]').tap(); await g.p.waitForTimeout(600); await g.p.locator('.bird').tap(); await g.p.waitForTimeout(1400); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/phone-tracks.png` }); await g.p.locator('[data-k=t0]').tap(); await g.p.waitForTimeout(700); await g.until("game.state === 'race' && !game.busy", 'course loads', 25000); await g.p.waitForTimeout(700); await g.p.touchscreen.tap(400, 200); await g.until("game.session.stage === 'race'", 'tap skips the fly-over', 12000); await g.until("game.session.race.phase === 'race'", 'GO', 12000); await g.p.waitForTimeout(1500); const v = await g.ev('game.session.view.humans[0].v'); g.ok(v > 8, `runs by itself on touch (${v.toFixed(1)})`); g.ok(await g.p.locator('.p-hop').isVisible(), 'touch buttons show'); const w = g.p.waitForFunction('!game.session.view.humans[0].grounded', null, { timeout: 2500 }).then(() => true, () => false); await g.p.locator('.p-hop').tap(); g.ok(await w, 'hop button hops'); await g.ev('game.session.view.humans[0].kernels = 10'); await g.p.waitForTimeout(200); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/phone-move.png` }); await g.p.locator('.p-move').tap(); await g.p.waitForTimeout(200); g.ok((await g.ev('game.session.view.humans[0].stat.moves')) === 1, 'move button does the signature move'); if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/phone.png` }); await g.done();
  },
  /** Two pockets, a tap or a hold, both ways, on keys, a gamepad and a touch screen. */
  async items(n) {
    const setup = async (g) => {
      await g.until("game.session.race.phase === 'race'", 'GO', 20000);
      // nobody else about, and no egg boxes, so only the buttons decide what happens
      await g.ev(`(() => { const R = game.session.race, me = R.racers.find((r) => r.human === 0); R.targets = []; R.hazards = []; for (const r of R.racers) if (r !== me) { r.done = true; } R.order = [];
        window.me = me; window.thrown = []; R.on((t, e) => { if (t === 'spawn') thrown.push([e.x.t, !!e.x.air, Math.cos(e.x.yaw - me.dir) > 0]); });
        window.give = (item, spare = null) => { thrown.length = 0; me.trail = false; me.roll = 0; me.item = item; me.itemN = 1; me.spare = spare; me.spareN = 1; }; })()`);
    };
    const pg = await page(); await pg.addInitScript(() => { window.pads = [{ index: 0, connected: true, id: 'test', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; window.plugged = false; navigator.getGamepads = () => (window.plugged ? window.pads : []); });
    const g = new Player(n, pg), last = () => g.ev('JSON.stringify(thrown)'), frames = async () => { const k = await g.ev('game.n'); await pg.waitForFunction(`game.n > ${k + 3}`, null, { timeout: 5000 }); };
    await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.p.locator('[data-k=race]').click(); await pg.waitForTimeout(300); await g.p.locator('[data-k="1"]').click(); await pg.waitForTimeout(500); await g.course(); await g.green(); await setup(g);

    await g.ev("give('fried', 'rain')"); await frames(); g.ok(await g.p.locator('.slot .spare').isVisible(), 'the second item shows beside the first');
    await g.key('KeyE', 80); g.ok((await last()) === '[["fried",false,false]]' && (await g.ev('me.item')) === 'rain', 'a tap drops the egg behind, and the next item moves over'); g.ok(!(await g.p.locator('.slot .spare').isVisible()), 'leaving one');
    await g.ev("give('fried')"); await pg.keyboard.down('KeyE'); await frames(); g.ok((await g.ev('me.trail')) && (await last()) === '[]' && (await g.p.locator('.slot .way.behind').isVisible()), 'holding keeps it, with an arrow for the way it will go'); g.ok(/shield up/i.test(await g.p.locator('.msg').innerText()), 'and says how it works');
    await pg.keyboard.down('KeyQ'); await frames(); g.ok(await g.p.locator('.slot .way.ahead').isVisible(), 'looking back turns the arrow round'); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/items-held.png` });
    await pg.keyboard.up('KeyE'); await frames(); await pg.keyboard.up('KeyQ'); g.ok((await last()) === '[["fried",true,true]]', 'and lobs the egg ahead'); g.ok(!(await g.p.locator('.slot .way').isVisible()), 'then the arrow goes');
    await g.ev("give('bowling')"); await pg.keyboard.down('KeyQ'); await g.key('KeyE', 80); await pg.keyboard.up('KeyQ'); g.ok((await last()) === '[["bowling",false,false]]', 'a Bowling Egg goes the other way, behind you');
    await g.ev("give('scarecrow')"); await pg.keyboard.down('KeyE'); await frames(); await g.key('Escape', 400); g.ok(await g.ev('game.paused'), 'pausing works with something in hand'); await pg.keyboard.up('KeyE'); await g.key('Escape', 400); await g.until('!game.paused && !me.trail', 'and letting go meanwhile throws it afterwards');

    await g.ev("window.plugged = true; give('chick')"); await frames(); await g.ev('pads[0].buttons[3] = { pressed: true, value: 1 }'); await frames(); g.ok(await g.ev('me.trail'), 'holding works on a gamepad'); await g.ev('pads[0].buttons[3] = { pressed: false, value: 0 }'); await frames(); g.ok((await last()) === '[["chick",false,true]]', 'and letting go sends the chick ahead'); await g.done();

    const t = new Player(n, await page({ ...devices['Pixel 7 landscape'] })); await t.open('?test&skip'); await t.until("game.state === 'title'", 'title on a phone'); await t.p.locator('[data-k=race]').tap(); await t.p.waitForTimeout(400); await t.p.locator('[data-k="1"]').tap(); await t.p.waitForTimeout(600); await t.p.locator('.bird').tap(); await t.p.waitForTimeout(1400); await t.p.locator('.poster').first().tap(); await t.until("game.state === 'race' && !game.busy", 'course loads', 25000); await t.p.waitForTimeout(700); await t.ev('game.session.stage === "intro" && (game.input.touch.hopP = true)'); await t.until("game.session.stage === 'race'", 'fly-over skipped'); await setup(t);
    const slide = (dy) => t.ev(`(async () => { const b = document.querySelector('.p-item'), r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, go = (k, yy) => b.dispatchEvent(new PointerEvent(k, { pointerId: 7, pointerType: 'touch', bubbles: true, clientX: x, clientY: yy })), w = () => new Promise((ok) => setTimeout(ok, 160)); b.setPointerCapture = () => {}; give('fried'); go('pointerdown', y); await w(); const held = me.trail; go('pointermove', y - ${dy}); await w(); go('pointerup', y - ${dy}); await w(); return JSON.stringify([held, ...thrown]); })()`);
    const a = await slide(0), z = await slide(70); t.ok(a === '[true,["fried",false,false]]', `the Item button holds and drops (${a})`); t.ok(z === '[true,["fried",true,true]]', `and sliding off it throws the egg ahead (${z})`);
    for (const k of ['move', 'stop', 'pause', 'hop']) t.ok(await t.ev(`typeof document.querySelector('.p-${k}').onpointerdown === 'function'`), `the ${k} button still works`);
    await t.done();
  },
  async pads(n) {
    const pg = await page(); await pg.addInitScript(() => { window.pads = [0, 1, 2, 3].map((i) => ({ index: i, connected: true, id: 'test', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) })); navigator.getGamepads = () => window.pads; });
    const g = new Player(n, pg), frames = async () => { const k = await g.ev('game.n'); await pg.waitForFunction(`game.n > ${k + 2}`, null, { timeout: 5000 }); }, press = async (i, b, gap = 260) => { await g.ev(`pads[${i}].buttons[${b}] = { pressed: true, value: 1 }`); await frames(); await g.ev(`pads[${i}].buttons[${b}] = { pressed: false, value: 0 }`); await frames(); await pg.waitForTimeout(gap); };
    await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await press(0, 15); await press(0, 0, 500); g.ok((await g.state()) === 'players', 'pad reaches the player screen'); for (let i = 0; i < 3; i++) await press(0, 15); await press(0, 0, 500); g.ok((await g.ev("game.players.map((p) => p.dev).join()")) === 'pad0,pad1,pad2,pad3', 'four pads, four players');
    await press(2, 15); const birds = await g.ev('game.players.map((p) => p.bird)'); g.ok(new Set(birds).size === 4, `no two the same (${birds})`); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/four-birds.png` }); for (let i = 0; i < 4; i++) await press(i, 0, i === 3 ? 1300 : 200); g.ok((await g.state()) === 'tracks', 'everyone is ready'); await press(0, 0, 700);
    await g.until("game.state === 'race' && !game.busy", 'course loads', 25000); await pg.waitForTimeout(700); await press(0, 0, 200); await g.until("game.session.stage === 'race'", 'fly-over skipped'); await g.until("game.session.race.phase === 'race'", 'GO', 20000); await g.ev('pads[1].buttons[7] = { pressed: true, value: 1 }; pads[3].buttons[7] = { pressed: true, value: 1 }; pads[3].axes[0] = 0.9'); await pg.waitForTimeout(1600);
    const v = await g.ev('[0,1,2,3].map((i) => +game.session.race.racers.find((r) => r.human === i).v.toFixed(1))'); g.ok(v[1] > 8 && v[3] > 4 && Math.abs(v[0]) < 3 && Math.abs(v[2]) < 3, `each trigger drives its own bird (${v})`); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/four.png` }); await g.ev('game.session.view.humans.forEach((r) => { r.kernels = 10; }); game.session.view.humans[0].item = "golden"; game.session.view.humans[0].itemN = 1'); await frames(); if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/four-moves.png` }); await press(0, 4); g.ok((await g.ev('game.session.race.racers.find((r) => r.human === 0).stat.moves')) === 1 && (await g.ev('game.session.race.racers.find((r) => r.human === 0).item')) === 'golden', 'the left bumper is the move, and leaves the item alone'); await press(2, 9); g.ok(await g.ev('game.paused'), 'any Start pauses'); await g.done();
  },
  async poses(n) {
    const g = new Player(n, await page()); await g.open();
    const angles = await g.ev(() => game.film.yard.view.birds.map((bird) => {
      const pose = { speed: 0, grounded: true }, head = bird.bones.head, q = new THREE.Quaternion();
      bird.root.rotation.set(0, 0, 0); bird.lookAt = 0; bird.play('win');
      let peak = 0, drift = 0;
      for (let i = 0; i < 300; i++) {
        bird.update(1 / 60, pose);
        if (i >= 60) peak = Math.max(peak, head.getWorldQuaternion(q).angleTo(bird.rest.head[0]));
      }
      // A constant look offset on a held key must not build up frame by frame.
      bird.play('win', 0); bird.lookAt = 0.4;
      for (let i = 0; i < 120; i++) bird.update(1 / 60, pose);
      q.copy(head.quaternion);
      for (let i = 0; i < 120; i++) { bird.update(1 / 60, pose); drift = Math.max(drift, q.angleTo(head.quaternion)); }
      return [bird.spec.name, peak, drift];
    }));
    for (const [name, peak, drift] of angles) g.ok(peak < 0.25 && drift < 0.01, `${name} keeps facing forward during victory and holds a steady gaze`);
    await g.done();
  },
  async labels(n) {
    const g = new Player(n, await page()); await g.open('?test&skip'); await g.until("game.state === 'title'", 'title'); await g.p.mouse.click(5, 5);
    const hint = () => g.ev("[...document.querySelectorAll('.hint kbd')].map((k) => k.textContent).join(' ')"), beds = () => g.ev("Object.entries(game.audio.beds).filter(([, b]) => b.v).map(([k]) => k).sort().join(' ')"), tune = () => g.ev('game.audio.now?.name');
    const frames = (k = 2) => g.ev(`(async () => { for (let i = 0; i < ${k}; i++) await new Promise(requestAnimationFrame); })()`);
    await g.ev("game.toPlayers('race')"); await frames(); g.ok((await hint()) === 'Esc Enter', 'menus name the keys'); await g.ev("game.input.used = 'pad'"); await frames(); g.ok((await hint()) === 'B A', 'and the buttons on a gamepad'); await g.ev("game.input.used = 'keys'"); await frames(); g.ok((await hint()) === 'Esc Enter', 'and the keys again');
    await g.ev("race('forest', { skip: 3 })"); g.ok((await beds()) === 'night' && (await tune()) === 'forest', 'crickets and music in the forest');
    const sig = () => g.ev("game.huds[0].e.sig.textContent"); await g.ev('game.session.view.humans[0].kernels = 9; run(2)'); const a = await sig(); await g.ev("game.input.used = 'pad'; run(2)"); const b = await sig(); g.ok(a.startsWith('R') && b.startsWith('Left bumper') , `the move label follows the gamepad (${a}, ${b})`); await g.ev("game.input.used = 'keys'");
    await g.ev('(() => { const s = game.session; let k = 0; while (!s.view.humans[0].done && k++ < 48000) s.race.step(1 / 120, []); game.results(); game.actions.pick(); })()'); await g.until("game.state === 'tracks' && !game.busy && game.audio.now?.name === 'course'", 'other course'); g.ok((await beds()) === '', 'the forest goes quiet and the course picker music is back');
    await g.ev("race('museum', { skip: 3 })"); g.ok((await beds()) === 'crowd night', 'the museum has its visitors'); await g.ev('game.pause(); game.actions.quit()'); await g.until("game.state === 'title' && !game.busy", 'leave for the title'); g.ok((await beds()) === '', 'and nothing follows you out'); await g.done();
  },
  async mishaps(n) {
    const pg = await page(); await pg.addInitScript(() => { window.pads = [0, 1].map((i) => ({ index: i, connected: true, id: 'test', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) })); window.plugged = []; navigator.getGamepads = () => window.plugged; });
    const g = new Player(n, pg), frames = async (k = 2) => { const at = await g.ev('game.n'); await pg.waitForFunction(`game.n > ${at + k}`, null, { timeout: 5000 }); }, v = (i) => g.ev(`game.session.race.racers.find((r) => r.human === ${i}).v`), sheet = () => pg.locator('.sheet').innerText();
    await g.open('?test&skip'); await g.until("game.state === 'title'", 'title');
    // a sound that can't be fetched: no error, and it can be asked for again
    await g.ev("game.audio.bed('nosuch', 0.3); game.audio.music('nosuch')"); await g.until("!('nosuch' in game.audio.buf) && !game.audio.now", 'a missing sound is let go'); g.errs = g.errs.filter((e) => !/404|Failed to load/.test(e)); await g.ev("game.audio.music('title')");
    // a course that can't be fetched
    await g.ev("game.startRace(TRACKS.find((t) => t.id === 'orbit')); { const o = game.openCourse; game.openCourse = async () => { game.openCourse = o; throw new Error('offline'); }; }"); await g.until("game.state === 'race' && !game.busy", 'a course opens', 25000);
    await g.ev("game.startRace(TRACKS.find((t) => t.id === 'farm'))"); await pg.waitForTimeout(300); g.ok(/would not open/.test(await sheet()) && (await g.ev('game.items.length')) === 3, 'one that will not open says so, with a way out'); g.errs = g.errs.filter((e) => !/offline/.test(e)); await g.key('Enter', 300); await g.until("game.state === 'race' && game.track.id === 'farm' && !game.busy", 'and can be tried again', 25000);
    // unplugged with two playing
    await g.ev('plugged = pads'); await frames(); await g.ev("game.players = [{ dev: 'pad0', bird: 0 }, { dev: 'pad1', bird: 1 }]; window.hold = true; game.startRace(TRACKS.find((t) => t.id === 'farm')).then(() => { game.session.startRace(); game.hudUp(); game.session.skip(4); window.hold = false; })"); await g.until("!game.busy && !window.hold && game.session?.race.phase === 'race'", 'two gamepads race', 25000);
    await g.ev('plugged = [null, pads[1]]'); await frames(4); g.ok((await g.ev('game.paused')) && /Gamepad 1 has come unplugged/.test(await sheet()), 'pulling out a gamepad pauses the race and says which'); await pg.waitForTimeout(300); await g.key('Escape', 200); g.ok(!(await g.ev('game.paused')), 'the other can carry on');
    await pg.waitForTimeout(1500); await g.ev('pads[1].buttons[7] = { pressed: true, value: 1 }'); await pg.waitForTimeout(900); const a = [await v(0), await v(1)]; g.ok(a[1] > 8 && Math.abs(a[0]) < 4, `and still runs only its own bird (${a.map((x) => x.toFixed(1))})`);
    await g.ev('pads[1].buttons[7] = { pressed: false, value: 0 }; pads[0].buttons[7] = { pressed: true, value: 1 }; plugged = pads'); await pg.waitForTimeout(1200); g.ok((await v(0)) > 8, 'plugged back in, it has its own bird again'); await g.ev('game.pause(); game.actions.quit()'); await g.until("game.state === 'title' && !game.busy", 'back to the title');
    // a laptop with a touch screen
    await g.ev('plugged = []; game.input.touch.on = true; game.players = [{ dev: "solo", bird: 0 }]'); await frames(); g.ok(await g.ev("game.ui.classList.contains('touching') && game.input.drive('solo').go === 1 && game.input.drive('solo').push === 0"), 'touch runs by itself'); await g.key('KeyA', 200); g.ok(await g.ev("!game.ui.classList.contains('touching') && game.input.drive('solo').go === 0"), 'until a racing key is pressed'); await g.done();
  },
  async music(n) {
    const g = new Player(n, await page());
    await g.open('?test&skip'); await g.p.mouse.click(5, 5);
    const playing = async (name) => {
      await g.until(`game.audio.now?.name === '${name}' && game.audio.now.s.loop && game.audio.now.g.gain.value === 1`, `${name} loop plays`);
      if (process.env.SHOTS) await g.p.screenshot({ path: `${process.env.SHOTS}/music-${name}.png` });
    };
    const show = async (action, name) => { await g.ev(action); await playing(name); };
    await playing('title');
    const origin = await g.ev('game.audio.now.t0');
    // Hold the first decode until after Back. The title must keep playing throughout.
    const held = await g.ev(async () => {
      const a = game.audio, title = a.now, get = a.get;
      let release;
      const gate = new Promise((resolve) => { release = resolve; });
      a.get = async (name) => { await gate; return get.call(a, name); };
      const pending = a.menuMusic('help');
      a.get = get;
      await new Promise((r) => setTimeout(r, 650));
      await a.menuMusic('title'); release(); await pending;
      return a.now === title && a.now.g.gain.value === 1;
    });
    g.ok(held, 'a late download neither silences nor replaces the current tune');
    await g.ev('window.titleGain = game.audio.now.g.gain; game.actions.help()');
    await g.until("game.audio.now.name === 'help' && titleGain.value > 0 && titleGain.value < 1 && game.audio.now.g.gain.value > 0", 'the old and new tunes crossfade');
    await playing('help');
    g.ok(await g.ev('titleGain.value === 0'), 'the title fades all the way out');
    await show('game.onCancel(); game.actions.settings()', 'settings');
    await show('game.actions.controls()', 'controls');
    await show('game.onCancel()', 'settings');
    await show('game.onCancel(); game.actions.race()', 'players');
    await show('game.actions[1]()', 'roster');
    await show('game.toTracks()', 'course');
    g.ok(await g.ev(async () => {
      const s = game.audio.now.s;
      game.actions.silver();
      await game.audio.get('course');
      return s === game.audio.now.s;
    }), 'cup tabs do not restart the music');
    await show("game.mode = 'trial'; game.toTracks()", 'trial');
    await show("game.mode = 'cup'; game.toTracks()", 'cup');
    g.ok(await g.ev('game.audio.now.t0') === origin, 'the menus stay on the title beat');
    await show("race('farm', {mode:'cup'})", 'farm');
    await g.ev(`window.original = game.audio.now; window.regular = original.s;
      game.raceEvent('lap', {r: game.session.view.humans[0], lap: 3, last: true})`);
    await g.until("original.final === 'farm-final' && original.level.gain.value === 1", 'the final lap has its own arrangement');
    await show('window.finale = original.s; game.pause()', 'pause');
    await show('game.actions.settings()', 'settings');
    await show('game.onCancel()', 'pause');
    g.ok(await g.ev('original.g.gain.value === 0'), 'the race is silent while paused');
    await show('game.actions.go()', 'farm');
    g.ok(await g.ev('game.audio.now === original && original.s === finale && finale !== regular && finale.playbackRate.value === 1'), 'resume keeps the final arrangement at its recorded pitch');
    await g.finish();
    await show('game.results(); window.hold = false', 'results');
    await show('game.actions.next()', 'standings');
    await show('game.podium()', 'podium');
    await g.done();
  },
  async musicLoops(n) {
    const g = new Player(n, await page());
    // Simulate the older site's cached lookup table. The game's own bundle
    // must still contain the timing for every course and finale.
    await g.p.route('**/audio/index.json', async route => {
      const index = await (await route.fetch()).json();
      index.loops = { title: index.loops.title };
      await route.fulfill({ json: index });
    });
    await g.open('?test&skip'); await g.p.mouse.click(5, 5);
    await g.ev('window.hold = true');
    const checks = await g.ev(async () => {
      const a = game.audio, checks = [];
      // Render past the end of each file, including one case without a loop point.
      for (const { music } of TRACKS) for (const name of [music, music + '-final']) {
        const buffer = await a.get(name), rate = 22050;
        const ctx = new OfflineAudioContext(1, Math.ceil((buffer.duration + 2) * rate), rate);
        const index = name === 'snow' ? { ...a.index, loops: {} } : a.index;
        const player = new a.constructor(game.settings);
        player.ctx = ctx; player.index = index;
        const { s } = player.musicSource(name, buffer, ctx.destination, 0);
        const samples = (await ctx.startRendering()).getChannelData(0);
        let min = Infinity;
        for (let i = 0; i + 4410 <= samples.length; i += 4410) {
          let sum = 0;
          for (let j = i; j < i + 4410; j++) sum += samples[j] ** 2;
          min = Math.min(min, Math.sqrt(sum / 4410));
        }
        const length = a.index.loops[name];
        checks.push([name, s.loop && Math.abs(s.loopEnd - s.loopStart - length) < .001 && min > .001]);
        delete a.buf[name];
      }
      return checks;
    });
    for (const [name, ok] of checks) g.ok(ok, name + ' plays continuously through the loop');
    await g.ev('game.audio.music("snow", { restart: true })');
    const interrupt = async key => {
      await g.ev(() => {
        const a = game.audio;
        window.interrupted = { track: a.now, source: a.now.s, t: a.ctx.currentTime, meter: a.ctx.createAnalyser() };
        a.now.g.connect(interrupted.meter);
        a.now.s.stop();
      });
      await g.until(`(() => {
        const { track, source, t, meter } = interrupted, a = game.audio;
        if (a.ctx.currentTime < t + .2 || a.now !== track || track.s === source) return false;
        const samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return track.s.buffer === a.buf['${key}'].ready && track.s.loop && samples.some(x => Math.abs(x) > .01);
      })()`, key + ' recovers from an unexpected stop');
    };
    await interrupt('snow');
    await g.ev('game.audio.finalLap("snow")');
    await g.until('game.audio.ctx.currentTime > game.audio.now.finalAt + .25', 'final sector is playing');
    await interrupt('snow-final');
    await g.done();
  },
  async musicRecovery(n) {
    const g = new Player(n, await page());
    await g.open('?test&skip'); await g.p.mouse.click(5, 5);
    await g.ev('window.hold = true; game.audio.music("forest", { restart: true })');
    await g.ev('game.audio.finalLap("forest")');
    // A 200 response can contain broken data, or a valid but much shorter MP3.
    const unreadable = route => route.fulfill({ contentType: 'audio/mpeg', body: Buffer.from('invalid') });
    await g.p.route('**/audio/stadium.mp3', unreadable, { times: 1 });
    await g.p.route('**/audio/stadium-final.mp3', async route => {
      const bytes = await (await route.fetch()).body();
      await route.fulfill({ contentType: 'audio/mpeg', body: bytes.subarray(0, 65536) });
    }, { times: 1 });
    await g.ev('game.audio.music("stadium", { restart: true })');
    g.ok(await g.ev('game.audio.now?.s.buffer === game.audio.buf.stadium?.ready && game.audio.now?.name === "stadium"'),
      'a bad decode recovers and replaces the previous finale');
    await g.ev('game.audio.finalLap("stadium")');
    await g.until("game.audio.now?.final === 'stadium-final' && game.audio.now.s.loopEnd <= game.audio.now.s.buffer.duration && game.audio.ctx.currentTime > game.audio.now.finalAt + .13",
      'a truncated finale is fetched again before the switch');
    await g.p.route('**/audio/reef.mp3', unreadable);
    await g.ev('game.audio.music("reef", { restart: true })');
    g.ok(await g.ev('!game.audio.now && !game.audio.buf.reef'), 'an unavailable opener releases the previous score');
    await g.ev('game.audio.finalLap("reef")');
    g.ok(await g.ev(async () => {
      const a = game.audio, track = a.now;
      if (track?.final !== 'reef-final' || track.s.buffer !== a.buf['reef-final']?.ready) return false;
      await a.menuMusic('pause', true);
      await a.music('reef', { final: true });
      return a.now === track && !a.buf.reef && track.s.playbackRate.value === 1;
    }), 'the finale can start and resume without its opener');
    g.ok(await g.ev(async () => {
      const a = game.audio, get = a.get;
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      a.get = async name => { const b = await get.call(a, name); await gate; return b; };
      const opening = a.music('stadium', { restart: true });
      a.get = get;
      await a.finalLap('stadium');
      const track = a.now;
      release(); await opening;
      if (a.now !== track || track?.final !== 'stadium-final') return false;
      await a.music('stadium', { restart: true });
      return !a.now.final && a.now.s.buffer === a.buf.stadium.ready;
    }), 'a late opener cannot undo the finale and a restart returns to lap one');
    await g.done();
  },
  async sound(n) {
    const g = new Player(n, await page());
    g.p.on('console', m => { if (m.text().startsWith('Music unavailable')) console.log(m.text()); });
    await g.open(); await g.key('Enter', 600); g.ok(await g.ev('game.audio.running'), 'a key press starts the sound');
    await g.ev(() => {
      const A = game.audio, mix = A.ctx.createAnalyser(), music = A.ctx.createAnalyser();
      mix.fftSize = music.fftSize = 8192;
      A.master.connect(mix); A.mus.connect(music);
      window.level = async (ms = 700) => {
        let sum = 0, score = 0, k = 0, peak = 0;
        const b = new Float32Array(mix.fftSize), t = performance.now();
        while (performance.now() - t < ms) {
          mix.getFloatTimeDomainData(b);
          for (const x of b) { sum += x * x; k++; peak = Math.max(peak, Math.abs(x)); }
          music.getFloatTimeDomainData(b);
          for (const x of b) score += x * x;
          await new Promise((r) => setTimeout(r, 60));
        }
        return [Math.sqrt(sum / k), peak, Math.sqrt(score / k)];
      };
    });
    const playing = async (key, label) => {
      const ok = await g.until(`(() => {
        const a = game.audio, t = a.now;
        return a.running && t?.name === game.track.music && (t.final ?? t.name) === '${key}'
          && t.s.buffer === a.buf['${key}']?.ready && t.g.gain.value === 1 && t.level.gain.value === 1
          && (!t.final || a.ctx.currentTime >= t.finalAt + .32);
      })()`, label);
      if (!ok) console.log(await g.ev(() => {
        const a = game.audio;
        return { requested: a.request?.name, playing: a.now?.final ?? a.now?.name, context: a.ctx.state,
          paused: game.paused, finalLap: game.finalLap, decoded: Object.keys(a.buf).filter(k => a.buf[k].ready) };
      }));
      return ok;
    };
    await g.p.waitForTimeout(3500); const [d, l] = [await g.ev('game.film.t - game.audio.clock'), await g.ev('level()')]; g.ok(Math.abs(d) < 0.09, `film in step with the music (${(d * 1000).toFixed(0)} ms)`); g.ok(l[0] > 0.005, `opening is audible (rms ${l[0].toFixed(3)})`);
    await g.key('Enter', 2500); const m = await g.ev('level()'); g.ok(m[0] > 0.01, `title music (rms ${m[0].toFixed(3)})`);
    const courses = await g.ev('TRACKS.map(t => t.id)');
    for (const id of courses) {
      await g.ev(`race('${id}', { skip: 8, players: ${id === 'golf' ? 2 : 1} }).then(() => { window.hold = false; })`);
      const started = await playing(id, `${id} has its own score`);
      const { loop, cached } = await g.ev(() => {
        const a = game.audio, src = a.now?.s;
        return {
          loop: src?.loop && src.loopStart === a.index.pad && src.loopEnd === a.index.pad + a.index.loops[a.now.name] && src.loopEnd <= src.buffer.duration,
          cached: TRACKS.filter(t => a.buf[t.music] || a.buf[t.music + '-final']).length,
        };
      });
      g.ok(loop && cached === 1, `${id} loops inside its buffer and previous race audio is released`);
      const [r, pk, score] = await g.ev('level(900)');
      g.ok(started && score > .005 && r > 0.02 && pk < 0.5, `${id}: music rms ${score.toFixed(3)}, mix peak ${pk.toFixed(2)}`);
      // Cross the actual lap/sector threshold without waiting for two full laps.
      await g.ev(() => {
        window.hold = true;
        const { race, view } = game.session;
        window.cross = r => {
          r.lap = race.laps - 1;
          r.total = (race.sectors?.[race.laps - 2] ?? (race.laps - 1) * race.track.len) + .1;
          race.lapCheck(r);
        };
        window.regular = game.audio.now?.s;
        cross(view.humans.at(-1));
      });
      if (!await playing(id + '-final', `${id} final lap`)) continue;
      g.ok(await g.ev(async () => {
        const a = game.audio, track = a.now, s = track.s, len = a.index.loops[track.final];
        const beats = (track.finalAt - track.t0) / (a.index.loops[track.name] / 160);
        if (game.players.length > 1) cross(game.session.view.humans[0]);
        await Promise.resolve();
        return s !== regular && s === track.s && s.buffer === a.buf[track.final]?.ready && s.playbackRate.value === 1
          && s.loop && s.loopEnd === s.loopStart + len && s.loopEnd <= s.buffer.duration
          && Math.abs(beats - Math.round(beats)) < .001;
      }), `${id} changes arrangement once on beat at natural pitch`);
      const [rms, peak, finale] = await g.ev('level(900)');
      g.ok(finale > .005 && rms > .02 && peak < .5, `${id}: finale rms ${finale.toFixed(3)}, mix peak ${peak.toFixed(2)}`);
    }
    await g.done();
  },
  async crowd(n) {
    const g = new Player(n, await page());
    await g.open('?test&skip');
    await g.ev("race('stadium', { players: 4, skip: 6 })");
    const { count, designs, anchored, atlas, triangles } = await g.ev(`(() => {
      const scene = s.world.scene, fans = scene.children.filter(o => o.name === 'crowd');
      const shadows = scene.getObjectByName('crowd shade'), rows = new Set();
      const a = new THREE.Matrix4(), b = new THREE.Matrix4();
      let count = 0, anchored = true, triangles = 0;
      for (const batch of fans) {
        const poses = batch.geometry.attributes.fan;
        triangles += batch.count * batch.geometry.index.count / 3;
        for (let i = 0; i < batch.count; i++) {
          rows.add(poses.getX(i));
          batch.getMatrixAt(i, a);
          shadows.getMatrixAt(count++, b);
          anchored &&= a.equals(b);
        }
      }
      const image = fans[0].material.map.image;
      return { count, designs: rows.size, anchored: anchored && count === shadows.count,
        atlas: image.width * 12 === image.height * 20, triangles };
    })()`);
    g.ok(count > 1000 && triangles === count * 2, count + ' spectators on instanced cards');
    g.ok(anchored, 'every spectator has a contact shadow at the same seat');
    g.ok(atlas && designs === 12, 'all twelve fan designs are present in split screen');
    await g.done();
  },
  async visibility(n) {
    const g = new Player(n, await page());
    await g.open('?test&skip');
    for (const id of ['pirate', 'express']) {
      const result = await g.p.evaluate(async id => {
        game.endRace();
        await race(id, { players: 4, skip: 8 });
        const v = s.view, a = v.hz.find(o => o.bounds), views = s.views(0);
        // First player is far away. The second and third see the same rig.
        // The last player looks away from it but still needs its shadow.
        const original = a.up, draws = [];
        let poses = 0;
        a.up = () => { poses++; original(); };
        v.update(1 / 60);
        for (let i = 0; i < views.length; i++) {
          const view = views[i], cam = view.camera, focus = v.cams[i].r.view.root.position;
          focus.copy(a.bounds.center);
          if (i === 0) focus.x += 2000;
          cam.position.copy(focus);
          cam.position.z += 60;
          cam.lookAt(focus.x, focus.y, i === 3 ? focus.z + 100 : focus.z);
          cam.updateProjectionMatrix();
          view.before();
          draws.push(a.g.visible);
          for (const batch of [v.boxes, v.corn]) {
            const sun = s.world.sun.shadow.getFrustum();
            const visible = batch.bounds.filter(b => sun.intersectsSphere(b) || v.sight.intersectsSphere(b));
            const casters = batch.bounds.filter(b => sun.intersectsSphere(b));
            if (batch.count !== visible.length || batch.casters !== casters.length) throw Error('pickup count');
            if (new Set(batch.order.slice(0, batch.count)).size !== batch.count) throw Error('duplicate pickup');
            for (let j = 0; j < batch.count; j++) {
              const b = batch.bounds[batch.order[j]];
              if (!(j < batch.casters ? sun : v.sight).intersectsSphere(b)) throw Error('pickup visibility');
            }
          }
        }
        return { draws, poses };
      }, id);
      g.ok(result.draws.join() === 'false,true,true,true' && result.poses === 1, id + ' prepares one pose across four cameras and keeps shadow casters');
    }
    await g.done();
  },
  async galleries(n) {
    const g = new Player(n, await page());
    await g.open('?test&skip');
    for (const id of ['golf', 'wash', 'snow', 'park', 'museum', 'pirate', 'ufo', 'express', 'fall', 'multibawk']) {
      const { count, batches, grounded, designs } = await g.p.evaluate(async (id) => {
        game.endRace();
        await race(id, { skip: 5 });
        const w = s.world, parent = w.barge ?? w.scene, fans = [], decks = [];
        const shadows = parent.getObjectByName('crowd shade');
        const name = w.barge ? 'nest barge' : id === 'multibawk' ? id : id + ' scenery';
        parent.traverse(o => {
          if (o.name === 'crowd') fans.push(o);
          if (o.name === name && o.geometry?.type === 'BoxGeometry') decks.push(o);
        });
        const ray = new THREE.Raycaster(), seat = new THREE.Matrix4(), shade = new THREE.Matrix4();
        ray.ray.direction.set(0, -1, 0);
        ray.far = 0.06;
        let count = 0, grounded = true;
        const designs = new Set();
        for (const batch of fans) {
          for (let i = 0; i < batch.count; i++) {
            designs.add(batch.geometry.attributes.fan.getX(i));
            batch.getMatrixAt(i, seat);
            shadows.getMatrixAt(count++, shade);
            const p = ray.ray.origin.setFromMatrixPosition(seat).applyMatrix4(batch.matrixWorld);
            p.y += 0.03;
            grounded &&= seat.equals(shade) && ray.intersectObjects(decks, false).length > 0;
            if (w.clear) grounded &&= w.clear(p.x, p.z) > 1;
            if (id === 'multibawk') grounded &&= w.track.main.find(p.x, p.z).dist > 14;
            if (w.barge) grounded &&= Math.abs(p.x - w.barge.position.x) > 5.5 && Math.abs(p.z) > 2;
          }
        }
        return { count, batches: fans.length, grounded: grounded && shadows?.count === count, designs: designs.size };
      }, id);
      g.ok(count > 0 && batches === 1 && grounded && (id === 'fall' || designs === 12),
        id + ' has ' + count + ' fans in one batch, on solid seats with matching shadows');
      if (id === 'fall') {
        const visible = await g.ev(`(() => {
          const w = s.world, { x, y, z } = w.barge.position;
          const hidden = !w.deckFans.visible;
          look(x, y, z, 20, 45, 180);
          run(2);
          const near = w.deckFans.visible;
          free(null);
          run(2);
          return hidden && near && !w.deckFans.visible;
        })()`);
        g.ok(visible, 'only cameras near the barge draw the landing crew');
      }
      if (id === 'multibawk') {
        const reacted = await g.ev(`(() => {
          const r = s.view.humans[0];
          const rows = new Set(s.world.seats.map(([, y]) => y));
          const reacts = ['lamp', 'launch', 'lap', 'finish'].every(type => {
            s.world.cheer.value = 0.25;
            s.view.event(type, { r, place: 1 });
            return s.world.cheer.value > 0.9;
          });
          return rows.size === 3 && reacts;
        })()`);
        g.ok(reacted, 'the three tiers react to bumper hits, launches, laps and finishes');
      }
    }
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
