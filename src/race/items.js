// Items: what they are, how likely each one is, and the two pockets a bird
// carries them in. Hold the item button to keep some of them out behind you as
// a shield; look back as you let go and they are thrown the other way. Time
// trials keep to one pocket and their Pepper Trio, so saved times stay fair.
import { bumpAt } from './feel.js';
import { clamp, lerp, wrapPi } from './path.js';

export const ITEMS = {
  pepper: { name: 'Hot Pepper', tip: 'A burst of speed' },
  pepper3: { name: 'Pepper Trio', tip: 'Three bursts of speed' },
  fried: { name: 'Fried Egg', tip: 'Drop it behind you' },
  bowling: { name: 'Bowling Egg', tip: 'Rolls and bounces' },
  chick: { name: 'Angry Chick', tip: 'Hunts the racer ahead' },
  shell: { name: 'Shell Helmet', tip: 'Shrugs off one hit' },
  crow: { name: 'Big Crow', tip: 'Flattens everyone nearby' },
  golden: { name: 'Golden Egg', tip: 'Nothing can stop you' },
  fox: { name: 'The Fox', tip: 'Goes after first place' },
  scarecrow: { name: 'Scarecrow', tip: 'Spooks birds, and even the Fox' },
  magnet: { name: 'Corn Magnet', tip: 'Pulls in corn, and you to the bird ahead' },
  rain: { name: 'Rain Cloud', tip: 'Soaks everyone ahead' },
};

/** Chance of each item by position: [first ... last]. */
export const ODDS = {
  pepper: [4, 22, 26, 14], pepper3: [0, 4, 14, 24], fried: [36, 16, 5, 0], bowling: [16, 20, 12, 4], chick: [0, 16, 20, 12],
  shell: [32, 12, 6, 2], crow: [12, 8, 6, 4], golden: [0, 0, 6, 26], fox: [0, 2, 5, 14],
  scarecrow: [22, 12, 4, 0], magnet: [6, 14, 14, 4], rain: [0, 0, 6, 12],
};

/** These can be held out behind you, and thrown either way. */
export const HELD = ['fried', 'bowling', 'chick', 'scarecrow'];
/** Eggs and scarecrows usually go down behind you, the others usually run ahead. Looking back swaps that. */
export const goesAhead = (item, back) => ['fried', 'scarecrow'].includes(item) === !!back;

export const TRAIL = { back: 2.2, r: 0.75, fox: 4.5, boost: [0.9, 0.34] };
export const SCARECROW = { life: 16, reach: 5.5, fox: 10, fright: 1.3 };
/** Rain slows whoever it falls on. First place is under it longest. */
export const RAIN = { time: [2.4, 4.8], top: 0.82, gap: 14 };
export const MAGNET = { time: 6, corn: 9, reach: 70, top: 1.09 };
const LOB = { out: 1.2, v: 19, up: 12, g: 34 };

// ---------------------------------------------------------------- pockets

/** No room for another item? */
export const full = (r) => r.roll > 0 || (!!r.item && (r.race.pockets < 2 || !!r.spare));

/** The eggs have stopped spinning: what came up goes in the first free pocket. */
export function pocket(r) {
  const item = r.nextItem, n = item === 'pepper3' ? 3 : 1, second = !!r.item;
  r.roll = 0;
  if (second) { r.spare = item; r.spareN = n; } else { r.item = item; r.itemN = n; }
  r.emit('itemready', { item, second });
}

/** Use one up. The next item moves over once the first is gone. */
export function spend(r) {
  if (--r.itemN > 0) return;
  r.item = r.spare; r.itemN = r.spareN; r.spare = null; r.spareN = 0; r.trail = false;
}

/** Turn out the pockets at the finish. */
export function empty(r) { r.item = r.spare = null; r.itemN = r.spareN = r.roll = r.magnet = r.wet = 0; r.trail = false; }

// ---------------------------------------------------------------- out behind

export const trailAt = (r, o = {}) => { o.x = r.x - Math.sin(r.dir) * TRAIL.back; o.z = r.z - Math.cos(r.dir) * TRAIL.back; o.y = r.y; return o; };

/** The item button, once a tick. A tap uses the item. Holding keeps it behind you until you let go. */
export function press(race, r, inp) {
  if (r.trail) { if (!inp.hold) { r.trail = false; race.useItem(r, inp.back); } return; }
  if (!inp.item) return;
  if (inp.hold && race.pockets > 1 && HELD.includes(r.item) && r.state === 'run') { r.trail = true; race.emit('trail', { r, item: r.item }); } else race.useItem(r, inp.back);
}

/** What is held behind stops one thing, and trips up whoever runs into it. */
export function trails(race) {
  for (const r of race.racers) {
    if (!r.trail) continue;
    const at = trailAt(r, race._t ??= {}), item = r.item;
    const close = (o, reach) => (o.x - at.x) ** 2 + (o.z - at.z) ** 2 < reach * reach && Math.abs(o.y - at.y) < 1.7;
    const shot = race.things.find((x) => !x.dead && !x.air && x.v > 0 && x.t !== 'fox' && (x.owner !== r || x.age > 0.55) && close(x, x.r + TRAIL.r));
    if (shot) { shot.dead = 'block'; spend(r); race.emit('block', { r, item, x: shot }); r.boost(...TRAIL.boost, 'block'); continue; } // a good save is worth a push
    const fox = item === 'scarecrow' && race.things.find((x) => !x.dead && x.t === 'fox' && x.owner !== r && close(x, TRAIL.fox));
    if (fox) { fox.dead = 'scared'; spend(r); race.emit('foxscared', { r, x: fox }); continue; }
    const q = race.racers.find((o) => o !== r && !o.done && o.state === 'run' && o.safe <= 0 && !o.tiny && close(o, o.rad * 0.9 + TRAIL.r));
    if (!q) continue;
    spend(r); race.emit('tripped', { r: q, by: r, item });
    if (item === 'scarecrow') fright(race, q); else q.hit(item === 'fried' ? 'slip' : item, r, 0.8);
  }
}

// ---------------------------------------------------------------- the new ones

function fright(race, r) {
  if (r.golden > 0 || r.safe > 0 || r.tiny || r.mighty) return;
  r.scare = Math.max(r.scare, SCARECROW.fright); race.emit('spooked', { r });
}

/** A scarecrow gives each passing bird one good fright, and sees off the Fox. */
export function spook(race, x) {
  x.seen ??= new Set();
  const fox = race.things.find((f) => f.t === 'fox' && !f.dead && Math.hypot(f.x - x.x, f.z - x.z) < SCARECROW.fox && Math.abs(f.y - x.y) < 4);
  if (fox) { fox.dead = 'scared'; x.dead = 'spent'; race.emit('foxscared', { r: x.owner, x: fox }); return; }
  for (const r of race.racers) {
    if ((r === x.owner && x.age < 3) || r.done || r.state !== 'run' || x.seen.has(r.i) || Math.abs(r.y - x.y) > 3) continue;
    const far = Math.hypot(r.x - x.x, r.z - x.z);
    if (far > SCARECROW.reach) continue;
    x.seen.add(r.i); fright(race, r);
  }
}

/** Rain on everyone in front. A Shell Helmet keeps you dry, once. */
export function rain(race, r) {
  race.rainT = race.time;
  for (const q of race.racers) {
    if (q.done || q.rank >= r.rank || q.state === 'respawn' || q.golden > 0 || q.safe > 0 || q.tiny || q.mighty) continue;
    if (q.shell > 0) { q.shell = 0; q.safe = 0.9; q.emit('shellbreak'); continue; }
    q.wet = lerp(RAIN.time[1], RAIN.time[0], q.rank / Math.max(1, r.rank)); q.roast = 0; race.emit('soaked', { r: q, by: r });
  }
}

/** Who each magnet is pulling towards: the next bird ahead, if it is near enough. */
export function magnets(race) {
  for (const r of race.racers) {
    r.tug = null;
    if (!(r.magnet > 0) || r.done || r.state !== 'run') continue;
    let near = MAGNET.reach;
    for (const q of race.racers) { const gap = q.total - r.total; if (q !== r && !q.done && q.state === 'run' && gap > 3 && gap < near) { near = gap; r.tug = q; } }
  }
}

// ---------------------------------------------------------------- drawing one

/** What comes out of an egg box, by position. A second copy of what you hold is unlikely. */
export function draw(race, r) {
  const n = race.racers.length, f = n > 1 ? (r.rank / (n - 1)) * 3 : 1, i = Math.min(2, Math.floor(f)), t = f - i, first = r.rank <= race.order.length;
  const out = { fox: first || race.time < 14 || race.things.some((x) => x.t === 'fox'), rain: first || race.time < 14 || race.time - (race.rainT ?? -99) < RAIN.gap };
  let sum = 0;
  const w = Object.entries(ODDS).map(([k, o]) => {
    const q = out[k] || (n === 1 && !k.startsWith('pepper')) ? 0 : lerp(o[i], o[i + 1], t) * (k === r.item || k === r.spare ? 0.3 : 1);
    sum += q; return [k, q];
  });
  let x = race.rnd() * sum;
  for (const [k, q] of w) if ((x -= q) <= 0) return k;
  return 'pepper';
}

// ---------------------------------------------------------------- using one

/** `back` throws it the other way: eggs and scarecrows ahead, everything else behind. */
export function throwItem(race, r, k, back) {
  const other = back ? Math.PI : 0;
  if (k === 'fried' || k === 'scarecrow') {
    const o = k === 'fried' ? { life: 60, r: 1.15 } : { life: SCARECROW.life, r: 1 };
    if (back && race.pockets > 1) race.spawn(r, k, { ...o, yaw: r.dir, off: LOB.out, y: r.y + 1.5, v: Math.max(r.v, 0) + LOB.v, vy: LOB.up, air: true });
    else race.spawn(r, k, { ...o, yaw: r.dir + Math.PI, off: 2.4, v: 0 });
  } else if (k === 'bowling') race.spawn(r, k, { yaw: r.dir + other, off: 2.2, v: Math.max(r.v, 0) + (back ? 14 : 20), life: 6, r: 1.0 });
  else {
    const t = race.racers.find((q) => !q.done && q.rank === r.rank + (back ? 1 : -1)) ?? null;
    race.spawn(r, k, { yaw: r.dir + other, off: 2, v: (back ? 26 : 39) * race.pace, life: back ? 6 : 12, r: 0.95, target: t, way: back ? -1 : 1 });
  }
}

/** One tick of an egg or a scarecrow in the air. It stays where it comes down. */
export function lob(race, x, g, dt) {
  x.vy -= LOB.g * dt; x.y += x.vy * dt; x.spin += dt * 9;
  race.track.ground(x.path, x.s, x.d, g);
  const y = g.y > -1e6 ? g.y + (bumpAt(race, x.path, x.s, x.d)?.y ?? 0) : -Infinity;
  if (x.y < x.path.val(x.path.y, x.s) - 12) x.dead = 'fall';
  else if (x.vy < 0 && x.y <= y && x.y > y - 2) { x.y = y; x.vy = x.v = x.spin = 0; x.air = false; race.emit('plop', { x }); }
}

/** Which way a hunting chick should run. `way` is -1 for one thrown back down the road. */
export function chase(race, x, t, near, gap) {
  const M = race.track.main, p = x.path, way = x.way ?? 1, at = race._p;
  if (near < (x.t === 'fox' ? 16 : 20) && Math.abs(gap) < 40) return Math.atan2(t.x - x.x, t.z - x.z);
  const s = x.s + 9 * way, q = p.id && s > p.len ? M.pos(p.branch.sOut + 6, 0, at) : p.id && s < 0 ? M.pos(p.branch.sIn - 6, 0, at) : p.pos(s, clamp(x.d * 0.8, -4, 4), at);
  return Math.atan2(q.x - x.x, q.z - x.z);
}

export const turnTo = (x, want, dt) => { x.yaw += clamp(wrapPi(want - x.yaw), -dt * 7, dt * 7); };
