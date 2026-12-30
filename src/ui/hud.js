import { MOVES } from '../race/moves.js';
import { clamp } from '../race/path.js';
import { ITEMS } from '../race/race.js';

export const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
export const clock = (t) => { if (t === null || t === undefined) return '--:--.--'; const c = Math.floor(t * 100 + 1e-6), two = (n) => String(n).padStart(2, '0'); return `${Math.floor(c / 6000)}:${two(Math.floor(c / 100) % 60)}.${two(c % 100)}`; }; // the tiny extra stops 31.22 showing as 31.21
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };

/** The circuit seen from above. */
export function mapSvg(track, cls = 'map') {
  const M = track.main, X0 = Math.min(...M.x), X1 = Math.max(...M.x), Z0 = Math.min(...M.z), Z1 = Math.max(...M.z), k = 92 / Math.max(X1 - X0, Z1 - Z0), px = (x) => (50 - (x - (X0 + X1) / 2) * k).toFixed(1), py = (z) => (50 - (z - (Z0 + Z1) / 2) * k).toFixed(1);
  const line = (p) => { let d = ''; for (let i = 0; i < p.N; i += 4) d += `${i ? 'L' : 'M'}${px(p.x[i])} ${py(p.z[i])}`; return d + (p.closed ? 'Z' : ''); }, a = line(M), br = track.branches.map((b) => line(b.path));
  const s = el(`<svg class="${cls}" viewBox="0 0 100 100">${br.map((d) => `<path d="${d}" stroke="#1d1631" stroke-width="5"/>`).join('')}<path d="${a}" stroke="#1d1631" stroke-width="8.5"/>${br.map((d) => `<path d="${d}" stroke="#d8b98a" stroke-width="2.2"/>`).join('')}<path d="${a}" stroke="#fff2d8" stroke-width="4.6"/><rect x="${px(M.x[0]) - 4.5}" y="${py(M.z[0]) - 1}" width="9" height="2" fill="#d92c2c"/><g></g></svg>`);
  s.at = (x, z) => [px(x), py(z)]; s.dots = s.querySelector('g'); return s;
}

/** Everything drawn over one player's window. */
export class Hud {
  constructor(ui, session, i, rect, icons, n, moveKey = () => '') {
    this.s = session; this.r = session.view.cams[i].r; this.i = i; this.icons = icons; this.n = n; this.moveKey = moveKey; this.sig = session.race.useMoves ? MOVES[this.r.spec.id] : null; const race = session.race, split = n > 1;
    this.root = el(`<div class="hud ${split ? 'split' : ''} ${n === 4 ? 'q' + i : ''}" style="left:${rect[0] * 100}%;top:${rect[1] * 100}%;width:${rect[2] * 100}%;height:${rect[3] * 100}%;--pc:var(--p${i})"><div>
      <div class="lap sh"><small>LAP</small><span class="n">1/${race.laps}</span><span class="t"></span></div>
      <div class="slot ${race.useItems || race.mode === 'trial' ? '' : 'none'}"><img alt="" hidden><em class="sh"></em></div>
      <div class="corn sh"><img src="${icons.item.kernel}" alt="Corn"><span class="n">0</span><span class="sig"></span></div>
      <div class="order"></div><div class="place sh"><span class="n"></span><sup></sup></div>
      <div class="msg sh"></div><div class="warn"></div></div></div>`);
    const q = (s) => this.root.querySelector(s); this.e = { lap: q('.lap .n'), t: q('.lap .t'), slot: q('.slot'), img: q('.slot img'), num: q('.slot em'), corn: q('.corn .n'), purse: q('.corn'), sig: q('.corn .sig'), order: q('.order'), place: q('.place'), pn: q('.place .n'), ps: q('.place sup'), msg: q('.msg'), warn: q('.warn') };
    if (n < 3) { this.map = mapSvg(race.track); q('.hud > div').append(this.map); this.mapDots(this.map, race); }
    if (race.racers.length < 2) { this.e.place.style.display = 'none'; this.e.order.style.display = 'none'; }
    for (const r of race.racers) { const d = el(`<div class="${r === this.r ? 'me' : ''}"><i class="sh"></i><img src="${icons.face[r.spec.id]}" alt=""></div>`); this.e.order.append(d); (this.rows ??= new Map()).set(r, d); }
    ui.append(this.root); this.last = {};
  }

  mapDots(map, race) { map.pts = race.racers.map((r) => { const h = r.human, c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', h !== null ? 4.6 : 2.9); c.setAttribute('fill', h !== null ? `var(--p${h})` : r.spec.color); c.setAttribute('stroke', '#1d1631'); c.setAttribute('stroke-width', h !== null ? 1.6 : 1); return [r, c]; }).sort((a, b) => (a[0].human !== null) - (b[0].human !== null)); for (const [, c] of map.pts) map.dots.append(c); }
  static moveDots(map) { for (const [r, c] of map.pts) { const [x, y] = map.at(r.x, r.z); c.setAttribute('cx', x); c.setAttribute('cy', y); } }
  set(k, v, fn) { if (this.last[k] !== v) { this.last[k] = v; fn(v); } }

  say(html, cls = 'note', ms = 1700) { const d = el(`<div class="${cls}">${html}</div>`); this.e.msg.replaceChildren(d); clearTimeout(this.tm); if (ms) this.tm = setTimeout(() => d.remove(), ms); }

  event(t, e) {
    const me = e.r === this.r, race = this.s.race;
    if (t === 'count') this.say(e.n, 'count', 950);
    else if (t === 'go') this.say('GO!', 'count go', 900);
    else if (!me) return;
    else if (t === 'lap') { const best = Math.min(...this.r.laps), l = this.r.laps.at(-1); this.say(e.last ? 'Final lap!' : `Lap ${e.lap}`, 'note'); this.e.msg.firstChild.append(el(`<small>${clock(l)}${l <= best && this.r.laps.length > 1 ? ', your best so far' : ''}</small>`)); }
    else if (t === 'itemready' && race.useItems) { const s = this.e.slot; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); if (!this.seen) this.seen = new Set(); if (!this.seen.has(e.r.item)) { this.seen.add(e.r.item); this.say(`${ITEMS[e.r.item].name}<small>${ITEMS[e.r.item].tip}</small>`, 'note', 1500); } }
    else if (t === 'nomove' && race.phase === 'race' && !this.r.done && this.sig) {
      const p = this.e.purse; p.classList.remove('no'); void p.offsetWidth; p.classList.add('no');
      if (this.r.kernels < this.sig.corn) this.say(`${this.sig.name}<small>Needs ${this.sig.corn} corn</small>`, 'note', 900); else if (this.r.spec.id === 'marigold' && !this.r.drift) this.say(`${this.sig.name}<small>Use it in a slide</small>`, 'note', 900);
    }
    else if (t === 'boost' && e.kind === 'start') this.say('Flying start!', 'note', 1100);
    else if (t === 'boost' && e.kind === 'draft') this.say('Slipstream!', 'note', 1000);
    else if (t === 'flustered') this.say('Too eager!', 'note', 1200);
    else if (t === 'dazzled') this.say('Dazzled!', 'note', 1200);
    else if (t === 'finish') { this.done = true; this.say(race.mode === 'trial' ? clock(this.r.time) : ORD[e.place - 1], 'fin', 0); }
  }

  update(dt) {
    const r = this.r, race = this.s.race, L = this.last; this.t = (this.t ?? 0) + dt;
    this.set('lap', clamp(r.lap, 1, race.laps), (v) => (this.e.lap.textContent = `${v}/${race.laps}`));
    this.set('t', clock(r.time), (v) => (this.e.t.textContent = v));
    this.set('corn', r.kernels, (v) => (this.e.corn.textContent = v));
    if (this.sig) {
      this.set('sig', r.kernels >= this.sig.corn && !r.done, (v) => { this.e.purse.classList.toggle('ready', v); if (v) { this.e.sig.innerHTML = this.moveKey() + this.sig.name; if (!this.told && race.phase === 'race') { this.told = true; this.say(`${this.sig.name}<small>${this.sig.tip}</small>`, 'note', 1700); } } });
      this.set('live', r.moveT > 0, (v) => this.e.purse.classList.toggle('live', v));
      if (this.sig.time) this.set('left', Math.ceil((r.moveT / this.sig.time) * 40) / 40, (v) => this.e.purse.style.setProperty('--left', v)); // how much of the move is left
    }
    this.set('rank', r.rank, (v) => { this.e.pn.textContent = v + 1; this.e.ps.textContent = ORD[v].slice(1); this.e.place.dataset.p = v + 1; this.e.place.classList.remove('pop'); void this.e.place.offsetWidth; this.e.place.classList.add('pop'); });
    const list = Object.keys(ITEMS), show = r.roll > 0 ? list[Math.floor(this.t * 14) % list.length] : r.item;
    this.set('item', show ?? '', (v) => { this.e.img.hidden = !v; if (v) this.e.img.src = this.icons.item[v]; });
    this.set('spin', r.roll > 0, (v) => this.e.slot.classList.toggle('spin', v)); this.set('has', !!r.item, (v) => this.e.slot.classList.toggle('has', v)); this.set('num', r.itemN > 1 && r.item ? `x${r.itemN}` : '', (v) => (this.e.num.textContent = v));
    if (this.n === 1) for (const [q, d] of this.rows) if (d.rank !== q.rank) { d.rank = q.rank; d.style.transform = `translateY(${(q.rank - 4) * 2.45}em)`; d.firstChild.textContent = q.rank + 1; }
    const fox = race.things.find((x) => x.t === 'fox' && x.target === r && x.near < 70), ch = !fox && race.things.find((x) => (x.t === 'chick' && x.target === r && Math.hypot(x.x - r.x, x.z - r.z) < 34)), w = r.done ? '' : r.wrong > 1.2 ? 'wrong' : fox ? 'fox' : ch ? 'chick' : '';
    this.set('warn', w, (v) => { this.e.warn.classList.toggle('on', !!v); this.e.warn.innerHTML = v === 'wrong' ? 'Wrong way!' : v ? `<img src="${this.icons.item[v]}" alt="">${v === 'fox' ? 'Fox behind you!' : 'Angry chick!'}` : ''; });
    if (this.map) Hud.moveDots(this.map); void L;
  }
  remove() { clearTimeout(this.tm); this.root.remove(); }
}
