import { full } from './items.js';
import { clamp } from './path.js';
import { DRIFT_LEVELS, GALE } from './racer.js';

/** Every bird's own move, paid for in corn. `time` is how long it lasts, for the ones that last. */
export const MOVES = {
  ace: { name: 'Early Bird', tip: 'A short burst of speed', corn: 3 },
  marigold: { name: 'Hard Corner', tip: 'Mid-slide, the sparks jump up a colour', corn: 2 },
  scorch: { name: 'Dragon Breath', tip: 'Roasts birds just ahead, and any eggs', corn: 5, time: 0.7 },
  pip: { name: 'Too Small to Hit', tip: 'Everything misses for a moment', corn: 2, time: 3 },
  disco: { name: 'Mirror Ball', tip: 'Slows everyone close behind', corn: 4 },
  bertha: { name: 'Right of Way', tip: 'Shoves birds aside and cannot be knocked over', corn: 4, time: 2.5 },
  cotton: { name: 'Fluff Up', tip: 'A high leap and a long glide', corn: 2, time: 2.4 },
  squeaks: { name: 'Boing', tip: 'The next hit springs you forward', corn: 4, time: 3 },
  stilts: { name: 'Leapfrog', tip: 'Vaults the bird just ahead, who has to duck', corn: 3 },
  clomp: { name: 'Donkey Kick', tip: 'Boots whatever is behind and shoves you on', corn: 3, time: 0.4 },
  duchess: { name: 'Royal Tax', tip: 'Takes the item from the bird just ahead', corn: 3 },
  vane: { name: 'Tailwind', tip: 'A fast lane down the road, for anyone', corn: 3 },
  lucky: { name: 'Close Shave', tip: 'Pass close to a rival for a big boost', corn: 3, time: 3 },
  tock: { name: 'Wind Up', tip: 'Wind for a second, then rocket ahead', corn: 4, time: 1 },
  dottie: { name: 'Chicken Crossing', tip: 'Slows birds ahead and shields you briefly', corn: 4, time: 1.2 },
  houdini: { name: 'Sleight of Wing', tip: 'Copies your item into an empty pocket', corn: 5 },
};
const BURST = [1.15, 0.38]; // Ace: seconds, and extra speed. A pepper is 1.35 and 0.42
const DAZZLE = { reach: 15, time: 1.5 };
const BREATH = { reach: 12, mouth: 1.3, spread: 0.24 };
const LEAP = { up: 15, glide: 2.1 };
const VAULT = { reach: 9, across: 3, up: 12, boost: [0.7, 0.3], duck: 0.8, dip: 0.3 }; // speed comes back slowly on Platinum, so a short dip there costs what a duck does on the road
const KICK = { reach: 5.5, eggs: 8, across: 2.4, speed: 30, up: 12, aside: 10, carry: 1.65, recoil: [0.85, 0.32] };
const TAX = { road: [15, 9], platinum: [36, 16] }; // how far ahead and to the side. Platinum birds fly fast and far apart
const PUFF = { road: [0.8, 0.26], platinum: [1.4, 0.36] };

export function canMove(race, r) {
  return race.useMoves && race.phase === 'race' && !r.done && r.state === 'run' && !(r.recovery > 0) && r.squash <= 0 && r.moveT <= 0 && r.kernels >= MOVES[r.spec.id].corn
    && (race.platinum || r.spec.id !== 'marigold' || (r.drift !== 0 && r.level < DRIFT_LEVELS.length))
    && (r.spec.id !== 'houdini' || (!!r.item && !full(r)))
    && (r.spec.id !== 'stilts' || !!vaultable(race, r)) && (r.spec.id !== 'duchess' || !!taxable(race, r)); // nobody to jump or rob: keep the corn
}

/** How far `o` is in front of a bird (behind is negative), and how far to the side. */
function from(race, r, o) {
  const dx = o.x - r.x, dz = race.gapZ(o, r), s = Math.sin(r.dir), c = Math.cos(r.dir);
  return [dx * s + dz * c, Math.abs(dx * c - dz * s)];
}

/** The nearest bird in front that can be got at. */
function nextAhead(race, r, reach, across, fits = () => true) {
  let best = null, near = reach;
  for (const q of race.racers) {
    if (q === r || q.done || q.state !== 'run' || q.safe > 0 || q.golden > 0 || q.tiny || q.recovery > 0 || Math.abs(q.y - r.y) > 4 || !fits(q)) continue;
    const [ahead, side] = from(race, r, q);
    if (ahead > 0.4 && ahead < near && side < across) { best = q; near = ahead; }
  }
  return best;
}
export const vaultable = (race, r) => (race.platinum || r.grounded ? nextAhead(race, r, VAULT.reach, VAULT.across) : null);
export const taxable = (race, r) => (r.roll > 0 ? null : nextAhead(race, r, ...TAX[race.platinum ? 'platinum' : 'road'], (q) => q.item));

/** Why a bird with enough corn can't use its move, when there is something the player can do about it. */
export function whyNot(race, r) {
  if (race.phase !== 'race' || r.done || r.state !== 'run' || r.recovery > 0 || r.squash > 0 || r.moveT > 0) return '';
  const road = !race.platinum;
  if (r.spec.id === 'marigold' && road) return r.drift ? 'This slide is at full charge' : 'Use it in a slide';
  if (r.spec.id === 'stilts') return road && !r.grounded ? 'Use it from the ground' : 'Nobody close enough to jump';
  if (r.spec.id === 'houdini') return r.roll > 0 ? 'Your item is still coming' : r.item ? 'Empty a pocket first' : 'Pick up an item to copy';
  if (r.spec.id === 'duchess') return r.roll > 0 ? 'Your own item is still coming' : 'Nobody just ahead has an item';
  return '';
}

const bootable = (x, r) => (x.t === 'chick' || x.t === 'bowling') && Math.cos(x.yaw - r.dir) > 0; // on its way here, not running off
function behind(race, r, o, reach) { const [ahead, side] = from(race, r, o); return ahead < 0.3 && ahead > -reach && side < KICK.across && Math.abs(o.y - r.y) < 2.5; }
/** Is there anything back there worth kicking? */
export const kickable = (race, r) => race.racers.some((q) => q !== r && !q.done && q.state === 'run' && q.safe <= 0 && q.golden <= 0 && behind(race, r, q, KICK.reach))
  || race.things.some((x) => bootable(x, r) && x.owner !== r && behind(race, r, x, KICK.eggs));

export function useMove(race, r) {
  if (!canMove(race, r)) { if (race.useMoves) race.emit('nomove', { r }); return; }
  const id = r.spec.id, m = MOVES[id];
  r.kernels -= m.corn; r.moveT = m.time ?? 0; r.stat.moves++;
  race.emit('move', { r, id });
  if (id === 'ace') r.boost(...BURST, 'early');
  else if (race.platinum && id === 'marigold') r.boost(1.45, 0.4, 'bank');
  else if (race.platinum && id === 'cotton') { r.safe = m.time; r.boost(1.9, 0.22, 'glide'); }
  else if (id === 'marigold') { r.charge = Math.max(r.charge, DRIFT_LEVELS[r.level]); r.keen = 1.8; }
  else if (id === 'cotton') { r.endDrift(true); r.grounded = false; r.hopped = false; r.trick = 0; r.airT = 0; r.vy = LEAP.up; r.wind = LEAP.glide; }
  else if (id === 'disco') for (const q of race.racers) {
    const back = r.total - q.total;
    if (q.done || q === r || back <= 0 || back > DAZZLE.reach || Math.hypot(q.x - r.x, q.z - r.z) > DAZZLE.reach || Math.abs(q.y - r.y) > 6) continue;
    if (q.state !== 'run' || q.golden > 0 || q.safe > 0 || q.tiny) continue;
    q.scare = Math.max(q.scare, DAZZLE.time); race.emit('dazzled', { r: q, by: r });
  }
  else if (id === 'stilts') vault(race, r);
  else if (id === 'duchess') tax(race, r);
  else if (id === 'vane') gale(race, r);
  else if (id === 'lucky') {
    r.toPass = race.racers.filter((q) => !q.done && q.total > r.total);
    r.boost(0.55, 0.22, 'shave');
  } else if (id === 'dottie') {
    r.safe = Math.max(r.safe, m.time);
    for (const q of race.racers) {
      if (q === r || q.done || q.state !== 'run' || q.safe > 0 || q.golden > 0 || q.tiny || q.mighty || q.recovery > 0) continue;
      const [ahead, side] = from(race, r, q);
      if (ahead <= 0 || ahead > (race.platinum ? 24 : 13) || side > 6 || Math.abs(q.y - r.y) > 4) continue;
      q.scare = Math.max(q.scare, race.platinum ? 0.7 : 1.15);
      race.emit('dazzled', { r: q, by: r });
    }
  } else if (id === 'houdini') {
    r.spare = r.item; r.spareN = r.itemN;
    race.emit('itemready', { r, item: r.spare, second: true });
  }
}

/** Check the pass after every racer has moved so grid order cannot decide a close call. */
export function checkPasses(race) {
  for (const r of race.racers) {
    if (r.spec.id !== 'lucky' || r.moveT <= 0) continue;
    for (let i = r.toPass.length - 1; i >= 0; i--) {
      const q = r.toPass[i];
      if (r.total < q.total) continue;
      r.toPass.splice(i, 1);
      if (q.done || q.state !== 'run' || Math.hypot(q.x - r.x, q.y - r.y, race.gapZ(q, r)) > 3.5) continue;
      r.moveT = 0;
      r.boost(1.55, 0.44, 'pass');
      break;
    }
  }
}

/** Stilts goes up and over. Whoever is underneath ducks, and loses a little speed. */
function vault(race, r) {
  const q = vaultable(race, r);
  r.endDrift(true); r.boost(...VAULT.boost, 'vault');
  if (race.platinum) r.safe = Math.max(r.safe, VAULT.boost[0]);
  else { r.over = q; r.grounded = false; r.hopped = false; r.trick = 0; r.airT = 0; r.vy = VAULT.up; }
  q.endDrift(false); q.v *= 0.85; q.scare = Math.max(q.scare, race.platinum ? VAULT.dip : VAULT.duck);
  if (!race.platinum) q.boostT = 0; // boosts are most of the speed out there, and losing one was a disaster
  race.emit('ducked', { r: q, by: r });
}

/** Duchess takes the item the bird ahead would use next, even one it is hiding behind. With both pockets full, it is a trade. */
function tax(race, r) {
  const q = taxable(race, r), item = q.item, n = q.itemN, second = !!r.item && !full(r);
  q.trail = false;
  if (full(r)) { q.item = r.item; q.itemN = r.itemN; r.item = item; r.itemN = n; r.trail = false; }
  else {
    q.item = q.spare; q.itemN = q.spareN; q.spare = null; q.spareN = 0;
    if (second) { r.spare = item; r.spareN = n; } else { r.item = item; r.itemN = n; }
  }
  race.emit('taxed', { r: q, by: r, item }); race.emit('itemready', { r, item, second });
}

/** Vane blows a fast lane down the road ahead. It is there for everyone. */
function gale(race, r) {
  const p = r.path, w = { owner: r, path: p, half: GALE.half, left: GALE.time, len: GALE.length };
  if (race.platinum) { w.s = r.total + GALE.start; w.d = r.d; }
  else {
    w.s = p.wrap(r.s + GALE.start); const room = p.val(p.w, w.s) - GALE.half; w.d = clamp(r.d, -room, room);
    if (p.id) w.len = Math.min(w.len, p.len - w.s); // a shortcut's wind stops where the shortcut does
  }
  race.winds.push(w); race.emit('gale', { r, w }); r.boost(...PUFF[race.platinum ? 'platinum' : 'road'], 'gale'); // blowing that hard pushes back
}

/** Every tick: who is standing in the wind? */
export function blow(race, dt) {
  if (!race.winds.length && !race.windy) return;
  for (const w of race.winds) w.left -= dt;
  race.winds = race.winds.filter((w) => w.left > 0); race.windy = race.winds.length > 0;
  for (const r of race.racers) r.tail = !r.done && r.state === 'run' && race.winds.some((w) => {
    if (r.path !== w.path || Math.abs(r.d - w.d) > w.half) return false;
    const e = race.platinum ? race.platinum.delta(r.total, w.s) : w.path.delta(r.s, w.s);
    return e > -GALE.start && e < w.len;
  });
}

/** Up, off to one side and almost level with Clomp, so that the kick is seen before the bird drops away behind. */
function punt(race, r, q) {
  const s = Math.sin(r.dir), c = Math.cos(r.dir), half = race.platinum ? 8 : q.path.val(q.path.w, q.s);
  let side = Math.sign((q.x - r.x) * c - race.gapZ(q, r) * s) || (q.i % 2 ? 1 : -1); // + is to the right, which is -d
  if (Math.abs(q.d) > half * 0.5 && side === -Math.sign(q.d)) side = -side; // back over the road, not off the edge of it
  q.v = Math.max(q.v, r.v * KICK.carry); q.vy = KICK.up; q.kx += side * c * KICK.aside; q.kz -= side * s * KICK.aside;
}

/** Every tick while Clomp's legs are out: birds go over, eggs and chicks go back where they came from. Landing one kicks Clomp forward too. */
export function kick(race, r) {
  for (const q of race.racers) {
    if (q === r || q.done || q.state !== 'run' || !behind(race, r, q, KICK.reach) || !q.hit('kick', r, 0.4)) continue;
    punt(race, r, q); r.boost(...KICK.recoil, 'kick');
  }
  for (const x of race.things) if (!x.dead && bootable(x, r) && x.owner !== r && behind(race, r, x, KICK.eggs)) {
    if (x.t === 'chick') { x.target = x.owner.done ? null : x.owner; x.way = -1; }
    x.owner = r; x.yaw = r.dir + Math.PI; x.v = Math.max(x.v, KICK.speed); x.age = 0; x.life = Math.max(x.life, 5);
    race.emit('booted', { r, x }); r.boost(...KICK.recoil, 'kick');
  }
}

/** Some moves change a bird's size while they last. */
export const moveSize = (r) => (r.tiny ? 0.5 : r.mighty ? 1.3 : r.fluffy ? 1.18 : 1);

/** Is this in the way of the flames? They fan out from the beak. */
export function inBreath(race, r, o) {
  const dx = o.x - r.x, dz = race.gapZ(o, r), ahead = dx * Math.sin(r.dir) + dz * Math.cos(r.dir), side = Math.abs(dx * Math.cos(r.dir) - dz * Math.sin(r.dir));
  return ahead > 0 && ahead < BREATH.reach && side < BREATH.mouth + ahead * BREATH.spread && Math.abs(o.y - r.y) < 3;
}

/** Every tick while the flames last. */
export function breathe(race, r) {
  for (const q of race.racers) if (q !== r && q.state === 'run' && inBreath(race, r, q)) q.hit('roast', r, 0.7);
  for (const x of race.things) if (x.t !== 'fox' && x.owner !== r && inBreath(race, r, x)) x.dead ??= 'roast';
}
