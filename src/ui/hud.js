import { MOVES, taxable, vaultable, whyNot } from '../race/moves.js';
import { clamp } from '../race/path.js';
import { goesAhead, ITEMS } from '../race/items.js';
import { ARC, LEG, planAt } from '../tracks/platinum.js';

export const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th', '13th', '14th', '15th', '16th'];
export const clock = (t) => { if (t === null || t === undefined) return '--:--.--'; const c = Math.floor(t * 100 + 1e-6), two = (n) => String(n).padStart(2, '0'); return `${Math.floor(c / 6000)}:${two(Math.floor(c / 100) % 60)}.${two(c % 100)}`; }; // the tiny extra stops 31.22 showing as 31.21
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

/** Fit the playable route, including forks. A downhill course has a hidden
 * return spline for the grid, so draw exactly to its last timing gate.
 * Platinum loops are stored as a straight line; planAt bends them. */
export function mapSvg(race, runner = null) {
  const { track, sectors, platinum } = race, M = platinum ? { len: track.len, pos: (s, d) => planAt(platinum.id, s, d) } : track.main;
  const samples = (p, end = p.len) => {
    const points = [];
    for (let d = 0; d < end; d += 4) points.push(p.pos(d));
    points.push(p.pos(end));
    return points;
  };
  // Between the moons there is nothing to run on, so that part of the line is broken.
  const flights = platinum?.id === 'orbit' ? [0, 1, 2].map((i) => Array.from({ length: 31 }, (_, j) => M.pos(i * LEG + ARC + ((LEG - ARC) * j) / 30))) : [];
  const main = samples(M, sectors?.at(-1)), branches = track.branches.map((b) => samples(b.path));
  const points = main.concat(...branches);
  const bounds = (axis) => {
    const a = points.map((p) => p[axis]);
    return [Math.min(...a), Math.max(...a)];
  };
  const [x0, x1] = bounds('x'), [z0, z1] = bounds('z');
  const k = 84 / Math.max(x1 - x0, z1 - z0);
  const at = (x, z) => [(50 - (x - (x0 + x1) / 2) * k).toFixed(1), (50 - (z - (z0 + z1) / 2) * k).toFixed(1)];
  const route = (list, stroke, width) => `<path d="M${list.map((p) => at(p.x, p.z)).join('L')}" stroke="${stroke}" stroke-width="${width}"/>`;
  const gate = (p, color, width) => `<rect x="-${width / 2}" y="-1.25" width="${width}" height="2.5" rx=".7" fill="${color}" stroke="var(--ink)" stroke-width="1.2" transform="translate(${at(p.x, p.z)}) rotate(${-p.yaw * 180 / Math.PI})"/>`;
  const finish = main.at(-1);
  const flag = `<g transform="translate(${at(finish.x, finish.z)})">
    <rect x="-5.4" y="-3.6" width="10.8" height="7.2" rx=".8" fill="var(--cream)" stroke="var(--ink)" stroke-width="1.4"/>
    <rect x="-5.4" y="-3.6" width="3.6" height="3.6"/><rect x="1.8" y="-3.6" width="3.6" height="3.6"/><rect x="-1.8" width="3.6" height="3.6"/>
  </g>`;
  const map = el(`<svg class="map" viewBox="0 0 100 100" aria-label="Course map">
    ${branches.map((b) => route(b, 'var(--ink)', 5.4)).join('')}${route(main, 'var(--ink)', 7.6)}
    ${branches.map((b) => route(b, 'var(--aqua)', 2.5)).join('')}${route(main, 'var(--cream)', 4)}${flights.map((f) => route(f, 'var(--ink)', 4.2).replace('/>', ' style="stroke-dasharray:2.4 4.6;stroke-linecap:butt"/>')).join('')}
    ${sectors ? gate(main[0], 'var(--comb)', 9) + sectors.slice(0, -1).map((d) => gate(M.pos(d), 'var(--aqua)', 8)).join('') : ''}
    ${flag}
    ${race.hoops.map((h) => `<g class="map-hoop" transform="translate(${at(h.x, h.z)})"><circle r="4" fill="var(--ink)"/><circle r="2.6" stroke="var(--yolk)" stroke-width="1.8" fill="none"/></g>`).join('')}
    <g class="runners"></g>
  </svg>`);
  map.at = at;
  map.pos = platinum && M.pos;
  map.dots = map.querySelector('.runners');
  map.hoops = [...map.querySelectorAll('.map-hoop')];
  map.runner = runner;
  map.downhill = !!sectors;
  return map;
}

const knowsBumps = new Set(); // players who have done a trick, or been told how

/** Everything drawn over one player's window. */
export class Hud {
  constructor(ui, session, i, rect, icons, n, moveKey = () => '') {
    this.s = session; this.r = session.view.cams[i].r; this.i = i; this.icons = icons; this.n = n; this.moveKey = moveKey; this.sig = session.race.useMoves ? MOVES[this.r.spec.id] : null; const race = session.race, split = n > 1;
    this.root = el(`<div class="hud ${split ? 'split' : ''} ${n === 4 ? 'q' + i : ''}" style="--pc:var(--p${i})"><div>
      <div class="lap sh"><small>${race.sectors ? 'SECTOR' : 'LAP'}</small><span class="n">1/${race.laps}</span><span class="t"></span>${session.best ? `<small class="best">Best ${clock(session.best)}</small>` : ''}${race.hoops.length ? '<small class="ring-count">0/3</small>' : ''}</div>
      <div class="slot ${race.useItems || race.mode === 'trial' ? '' : 'none'}"><img alt="" hidden><em class="sh"></em><i class="way" hidden></i><div class="spare" hidden><img alt=""></div></div>
      <div class="corn sh"><img src="${icons.item.kernel}" alt="Corn"><span class="n">0</span><span class="sig"></span></div>
      <div class="order"></div><div class="place sh"><span class="n"></span><sup></sup></div>
      <div class="msg sh"></div><div class="warn"></div></div></div>`);
    this.setRect(rect);
    const q = (s) => this.root.querySelector(s);
    this.ringCount = q('.ring-count');
    const stars = race.hazards.filter((h) => h.kind === 'star').length;
    if (stars || race.hazards.some((h) => h.kind === 'letter')) {
      const star = '<svg viewBox="0 0 20 20"><path d="M10 1 13 7 19 8 14.5 12.5 16 19 10 16 4 19 5.5 12.5 1 8 7 7Z"/></svg>';
      const mail = '<svg viewBox="0 0 24 18"><rect x="1" y="1" width="22" height="16" rx="2" fill="currentColor"/><path d="M2 3 12 11 22 3" stroke="var(--comb)" stroke-width="2.4" fill="none"/></svg>';
      this.task = el(stars ? '<span class="task stars" aria-label="Jackpot stars">' + star.repeat(stars) + '</span>' : '<span class="task mail" hidden>' + mail + ' Mail</span>');
      q('.lap').append(this.task);
    }
    this.e = { lap: q('.lap .n'), t: q('.lap .t'), slot: q('.slot'), img: q('.slot img'), num: q('.slot em'), way: q('.slot .way'), spare: q('.slot .spare'), corn: q('.corn .n'), purse: q('.corn'), sig: q('.corn .sig'), order: q('.order'), place: q('.place'), pn: q('.place .n'), ps: q('.place sup'), msg: q('.msg'), warn: q('.warn') };
    if (race.platinum) {
      this.root.classList.add('platinum',race.platinum.id);
      const meter = el('<span class="lap-meter" aria-hidden="true"></span>');
      this.segments = Array.from({ length: race.laps }, () => {
        const segment = el('<i></i>');
        meter.append(segment);
        return segment;
      });
      q('.lap').append(meter);
      if (race.platinum.id === 'fall' || race.platinum.id === 'reef') {
        this.readout = el('<span class="lap-readout"></span>');
        q('.lap').append(this.readout);
      }
    }
    if (n < 3) { this.map = mapSvg(race, this.r); q('.hud > div').append(this.map); this.mapDots(this.map, race); }
    if (race.platinum) { // the control prompt sits under the map
      this.guide = el('<div class="guide"></div>');
      const corner = el('<div class="corner"></div>');
      if (this.map) corner.append(this.map);
      corner.append(this.guide);
      q('.hud > div').append(corner);
      if (n === 3 && i === 0) this.sharedStandings(ui, race);
    }
    if (race.racers.length < 2) { this.e.place.style.display = 'none'; this.e.order.style.display = 'none'; }
    for (const r of race.racers) { const d = el(`<div class="${r === this.r ? 'me' : ''}"><i class="sh"></i><img src="${icons.face[r.spec.id]}" alt=""></div>`); this.e.order.append(d); (this.rows ??= new Map()).set(r, d); }
    this.e.order.classList.toggle('many', race.racers.length > 8);
    ui.append(this.root); this.last = {};
  }

  /** Behind the loading cover: show what is slow to draw the first time, then put it all away again. */
  rehearse(text, cls) { this.update(0.001); this.say(text, cls, 0); this.act(true); }
  rest() { this.e.msg.replaceChildren(); this.act(false); }
  act(on) { this.e.place.classList.toggle('pop', on); this.e.purse.classList.toggle('ready', on); this.e.slot.classList.toggle('spin', on); }

  setRect([left, top, width, height]) {
    Object.assign(this.root.style, { left: left * 100 + '%', top: top * 100 + '%', width: width * 100 + '%', height: height * 100 + '%' });
  }

  mapDots(map, race) {
    const dot = (r) => {
      const human = r.human !== null;
      const icon = document.createElementNS('http://www.w3.org/2000/svg', human ? 'path' : 'circle');
      if (human) {
        icon.setAttribute('d', 'M0 -6.5 L4.6 4.3 L0 2.7 L-4.6 4.3 Z');
        icon.style.fill = 'var(--p' + r.human + ')';
      } else {
        icon.setAttribute('r', 2.75);
        icon.setAttribute('fill', r.spec.color);
      }
      icon.setAttribute('stroke', 'var(--ink)');
      icon.setAttribute('stroke-width', human ? 1.5 : 1);
      return [r, icon];
    };
    const priority = (r) => r === map.runner ? 2 : r.human !== null ? 1 : 0;
    map.pts = race.racers.map(dot).sort(([a], [b]) => priority(a) - priority(b));
    for (const [, icon] of map.pts) map.dots.append(icon);
  }

  // The fourth quadrant holds the shared map. Platinum adds the whole field
  // beside it.
  sharedStandings(ui, race) {
    const { name, tag } = race.track.def;
    this.board = el(`<div class="shared platinum-board"><div><b>${name}</b><small>${tag}</small><div class="field"></div></div></div>`);
    const list = this.board.querySelector('.field');
    this.sharedMap = mapSvg(race);
    this.mapDots(this.sharedMap, race);
    this.board.append(this.sharedMap);
    this.standings = race.racers.map(r => {
      const label = r.human === null ? '' : 'P' + (r.human + 1);
      const row = el(`<div class="runner"><strong></strong><img src="${this.icons.face[r.spec.id]}" alt="">
        <span>${(r.spec.id === 'houdini' ? 'Houdini' : r.spec.name)}</span><b>${label}</b><span></span></div>`);
      if (label) row.style.setProperty('--team', `var(--p${r.human})`);
      list.append(row);
      return {r, row};
    });
    this.board.style.setProperty('--rows', race.racers.length);
    ui.append(this.board);
  }

  static moveDots(map) {
    let collected = map.runner?.hoops ?? -1;
    for (const [r, icon] of map.pts) {
      if (!map.runner && r.human !== null) collected &= r.hoops;
      if (r.done) { icon.style.display = 'none'; continue; }
      const p = map.pos ? map.pos(r.z, r.d) : map.downhill && r.lap === 0 ? r.track.main.pos(0) : r;
      const yaw = r.dir + (map.pos ? p.yaw : 0);
      const turn = r.human !== null ? ' rotate(' + (-yaw * 180 / Math.PI).toFixed(1) + ')' : '';
      icon.setAttribute('transform', 'translate(' + map.at(p.x, p.z) + ')' + turn);
    }
    if (map.collected !== collected) {
      map.collected = collected;
      map.hoops.forEach((node, i) => { node.style.display = collected & (1 << i) ? 'none' : ''; });
    }
  }
  set(k, v, fn) { if (this.last[k] !== v) { this.last[k] = v; fn(v); } }

  say(html, cls = 'note', ms = 1700) { const d = el(`<div class="${cls}">${html}</div>`); this.e.msg.replaceChildren(d); clearTimeout(this.tm); if (ms) this.tm = setTimeout(() => d.remove(), ms); }

  event(t, e) {
    const me = e.r === this.r, race = this.s.race;
    if (this.done) return;
    if (t === 'count') this.say(e.n, 'count', 950);
    else if (t === 'go') this.say('GO!', 'count go', 900);
    else if (t === 'hit' && e.kind === 'kick' && e.from === this.r) this.say(`Booted ${e.r.spec.name}!`, 'note', 1000); // it happens behind you, so say so
    else if (!me) return;
    else if (t === 'booted') this.say('Return to sender!', 'note', 1000);
    else if (t === 'skill') {
      if (!this.splitUntil || race.time >= this.splitUntil) this.say(e.text, 'note', 820);
    }
    else if (t === 'hoop') {
      this.say(this.r.hoopCount === race.hoops.length ? 'All three hoops!' : 'Gold hoop!', 'note', 850);
    }
    else if (t === 'prize') {
      const lines = { letter: 'Mail aboard!<small>Deliver it at the broken bridge</small>', delivery: 'Special delivery!', treasure: 'Treasure! Full corn',
        star: this.r.stars === 3 ? 'Jackpot!' : `Stars ${this.r.stars}/3` };
      this.say(lines[e.kind], 'note', 950);
    }
    else if (t === 'nofox') this.say(e.item === 'rain' ? 'Nobody ahead to rain on' : 'Hold the fox for a rival ahead', 'note', 950);
    else if (t === 'trail' && !this.shown) {
      this.shown = true; const key = this.moveKey('back');
      this.say(`Shield up!<small>${key ? `Let go to throw it. Add ${key} for the other way` : 'Let go to throw it. Slide off the button for the other way'}</small>`, 'note', 2200);
    }
    else if (t === 'block') this.say('Blocked!', 'note', 800);
    else if (t === 'soaked') this.say(`Soaked!<small>${e.by.spec.name} sent a rain cloud</small>`, 'note', 1100);
    else if (t === 'foxscared') this.say('The Fox ran off!', 'note', 1200);
    else if (t === 'putt') this.say('Hole in one!', 'note', 950);
    else if (t === 'lap') {
      const l = this.r.laps.at(-1);
      const title = race.sectors ? `Sector ${e.lap}` : e.last ? 'Final lap!' : `Lap ${e.lap}`;
      const best = !race.sectors && l <= Math.min(...this.r.laps) && this.r.laps.length > 1;
      if (this.segments) {
        // A ring or current boost just beyond a line shouldn't erase the split.
        this.splitUntil = race.time + 1.55;
        this.say(`${title}<small>Lap ${e.lap - 1} &nbsp; ${clock(l)}${best ? ', your best so far' : ''}</small>`, 'note lap-call' + (e.last ? ' last' : ''));
      } else {
        this.say(`${title}<small>${clock(l)}${best ? ', your best so far' : ''}</small>`, 'note');
      }
    }
    else if (t === 'itemready' && race.useItems) { const s = this.e.slot; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); if (!this.seen) this.seen = new Set(); if (!race.platinum && !this.seen.has(e.item)) { this.seen.add(e.item); this.say(`${ITEMS[e.item].name}<small>${ITEMS[e.item].tip}</small>`, 'note', 1500); } }
    else if (t === 'nomove' && race.phase === 'race' && !this.r.done && this.sig) {
      const p = this.e.purse; p.classList.remove('no'); void p.offsetWidth; p.classList.add('no');
      if (this.r.kernels < this.sig.corn) this.say(`${this.sig.name}<small>Needs ${this.sig.corn} corn</small>`, 'note', 900); else {
        const why = whyNot(race, this.r);
        if (why) this.say(`${this.sig.name}<small>${why}</small>`, 'note', 900);
      }
    }
    else if (t === 'boost' && e.kind === 'pass') this.say('Close Shave!', 'note', 850);
    else if (t === 'boost' && e.kind === 'start') this.say('Flying start!', 'note', 1100);
    else if (t === 'boost' && e.kind === 'draft') { if ((this.tows = (this.tows ?? 0) + 1) < 3) this.say('Slipstream!', 'note', 1000); } // after that the wind and the sound say it, and the road stays clear
    else if (t === 'chain') this.say(`Slide chain ×${e.n}`, 'note', 1000);
    else if (t === 'launch' && e.bump) this.bumped = (this.bumped ?? 0) + 1; // did they know what it was for?
    else if (t === 'trick') knowsBumps.add(this.i);
    else if (t === 'land' && this.bumped >= 2 && !knowsBumps.has(this.i)) { knowsBumps.add(this.i); this.say('Bumps are for tricks<small>Tap hop at the top</small>', 'note', 1900); }
    else if (t === 'flustered') this.say('Too eager!', 'note', 1200);
    else if (t === 'dazzled') this.say('Dazzled!', 'note', 1200);
    else if (t === 'ducked') this.say('Duck!', 'note', 900);
    else if (t === 'taxed') this.say(`Taxed!<small>${e.by.spec.name} has your ${ITEMS[e.item].name}</small>`, 'note', 1300);
    else if (t === 'finish') {
      this.done = true;
      const { best } = this.s, time = this.r.time, gap = best ? time - best : 0;
      if (race.mode !== 'trial') this.say(`${ORD[e.place - 1]}<small>${clock(time)}</small>`, 'fin p' + e.place, 0);
      else this.say(`${clock(time)}<small>${!best ? 'A time to beat' : `${Math.abs(gap).toFixed(2)} ${gap < 0 ? 'faster than' : 'off'} your best`}</small>`, 'fin' + (gap < 0 ? ' p1' : ''), 0);
    }
  }

  update(dt) {
    const r = this.r, race = this.s.race, L = this.last; this.t = (this.t ?? 0) + dt;
    if (this.ringCount) this.set('hoops', r.hoopCount, (count) => {
      this.ringCount.textContent = count + '/' + race.hoops.length;
      this.ringCount.classList.toggle('complete', count === race.hoops.length);
    });
    if (this.task) {
      if (this.task.classList.contains('mail')) this.set('mail', !!r.mail, (v) => { this.task.hidden = !v; });
      else this.set('stars', r.starLap === r.lap ? r.stars : 0, (n) => {
        [...this.task.children].forEach((icon, i) => icon.classList.toggle('lit', i < n));
      });
    }
    if (this.guide) {
      if (this.standings) for (const { r: bird, row } of this.standings) {
        this.set('rank' + bird.i, bird.rank, rank => {
          row.style.transform = `translateY(${rank * 100}%)`;
          row.firstChild.textContent = ORD[rank];
        });
        this.set('objective' + bird.i, bird.done ? clock(bird.time) : 'Lap ' + bird.lap, v => row.lastChild.textContent = v);
      }
      const [count,guide] = race.platinum.hint(r);
      const i = r.lap - 1;
      this.set('segment', i, () => {
        this.segments.forEach((bar, j) => bar.style.setProperty('--filled', j < i ? 1 : 0));
      });
      this.segments[i].style.setProperty('--filled', r.done ? 1 : clamp(r.s / race.track.len, 0, 1));
      if (this.readout) this.set('readout', count, v => this.readout.textContent = v);
      if (race.platinum.id === 'reef') {
        const current = r.current ?? 0;
        this.set('flow', current > 0.25 ? 'with' : current < -0.25 ? 'against' : 'turn', v => this.guide.dataset.flow = v);
        this.set('strength', Math.round(Math.abs(current) * 100), v => this.guide.style.setProperty('--strength', v / 100));
      }
      const control = this.s.game.moveKey(this.i, 'hop');
      this.set('guide', r.done ? '' : guide + ' ' + control, () => {
        const text = this.guide.dataset.flow ? '<strong>' + guide.replace(' · ', '</strong>') : guide;
        this.guide.innerHTML = r.done ? '' : text.replace('Hop', control || 'Hop');
      });
    }
    this.set('lap', clamp(r.lap, 1, race.laps), (v) => (this.e.lap.textContent = `${v}/${race.laps}`));
    this.set('t', clock(r.time), (v) => (this.e.t.textContent = v));
    if (this.s.best) this.set('late', r.time > this.s.best, (v) => this.root.classList.toggle('late', v));
    this.set('corn', r.kernels, (v) => (this.e.corn.textContent = v));
    if (this.sig) {
      this.set('sig', r.kernels >= this.sig.corn && !r.done, (v) => { this.e.purse.classList.toggle('ready', v); if (v && race.phase === 'race') this.s.game.audio.play('ready', { v: 0.32 }); if (v && !this.told && race.phase === 'race' && !race.platinum) { this.told = true; this.say(`${this.sig.name}<small>${this.sig.tip}</small>`, 'note', 1700); } });
      this.set('key', this.moveKey(), (key) => (this.e.sig.innerHTML = key + this.sig.name)); // it can change mid-race, by picking up a gamepad or from Settings
      const id = r.spec.id;
      if (id === 'houdini') this.set('alone', !r.item || !!r.spare || r.roll > 0, (v) => this.e.purse.classList.toggle('alone', v));
      if (id === 'stilts' || id === 'duchess') this.set('alone', !(id === 'stilts' ? vaultable(race, r) : taxable(race, r)), (v) => this.e.purse.classList.toggle('alone', v)); // these two need somebody in reach
      this.set('live', r.moveT > 0, (v) => this.e.purse.classList.toggle('live', v));
      if (this.sig.time) this.set('left', Math.ceil((r.moveT / this.sig.time) * 40) / 40, (v) => this.e.purse.style.setProperty('--left', v)); // how much of the move is left
    }
    this.set('rank', r.rank, (v) => { this.e.pn.textContent = v + 1; this.e.ps.textContent = ORD[v].slice(-2); this.e.place.dataset.p = v + 1; this.e.place.classList.toggle('last', v === race.racers.length - 1); this.e.place.classList.remove('pop'); void this.e.place.offsetWidth; this.e.place.classList.add('pop'); });
    const list = Object.keys(ITEMS), turn = r.roll > 0 ? list[Math.floor(this.t * 14) % list.length] : null, show = r.item ?? turn, next = r.item ? r.spare ?? turn : null;
    if (r.roll > 0) this.set('tick', Math.floor(this.t * 14), () => this.s.game.audio.play('tick', { v: 0.24, rate: 1.4 - r.roll * 0.4 }));
    this.set('item', show ?? '', (v) => { this.e.img.hidden = !v; if (v) this.e.img.src = this.icons.item[v]; });
    this.set('spare', next ?? '', (v) => { this.e.spare.hidden = !v; if (v) this.e.spare.firstChild.src = this.icons.item[v]; });
    this.set('way', r.trail ? goesAhead(r.item, this.s.inputs[r.human]?.back) ? 'ahead' : 'behind' : '', (v) => { this.e.way.hidden = !v; this.e.way.className = 'way ' + v; this.e.slot.classList.toggle('held', !!v); });
    this.set('spin', r.roll > 0 && !r.item, (v) => this.e.slot.classList.toggle('spin', v)); this.set('has', !!r.item, (v) => this.e.slot.classList.toggle('has', v)); this.set('num', r.itemN > 1 && r.item ? `x${r.itemN}` : '', (v) => (this.e.num.textContent = v));
    if (this.n === 1) for (const [q, d] of this.rows) if (d.rank !== q.rank) { d.rank = q.rank; d.style.transform = `translateY(${(q.rank - this.rows.size / 2) * Math.min(2.45, 22 / this.rows.size)}em)`; d.firstChild.textContent = q.rank + 1; }
    const fox = race.things.find((x) => x.t === 'fox' && x.target === r && x.near < 70), ch = !fox && race.things.find((x) => (x.t === 'chick' && x.target === r && Math.hypot(x.x - r.x, x.z - r.z) < 34)), w = r.done ? '' : r.wrong > 1.2 ? 'wrong' : fox ? 'fox' : ch ? 'chick' : '';
    this.set('warn', w, (v) => { if (v === 'wrong') this.s.game.audio.play('wrong', { v: 0.45 }); this.e.warn.classList.toggle('on', !!v); this.e.warn.innerHTML = v === 'wrong' ? 'Wrong way!' : v ? `<img src="${this.icons.item[v]}" alt="">${v === 'fox' ? 'Fox behind you!' : 'Angry chick!'}` : ''; });
    if (this.map) Hud.moveDots(this.map); if (this.sharedMap) Hud.moveDots(this.sharedMap); void L;
  }
  remove() { clearTimeout(this.tm); this.root.remove(); this.board?.remove(); }
}
