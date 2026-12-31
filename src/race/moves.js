import { DRIFT_LEVELS } from './racer.js';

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
};
const BURST = [1.15, 0.38]; // Ace: seconds, and extra speed. A pepper is 1.35 and 0.42
const DAZZLE = { reach: 15, time: 1.5 };
const BREATH = { reach: 12, mouth: 1.3, spread: 0.24 };
const LEAP = { up: 15, glide: 2.1 };

export function canMove(race, r) {
  return race.useMoves && race.phase === 'race' && !r.done && r.state === 'run' && !(r.recovery > 0) && r.squash <= 0 && r.moveT <= 0 && r.kernels >= MOVES[r.spec.id].corn
    && (race.platinum || r.spec.id !== 'marigold' || (r.drift !== 0 && r.level < DRIFT_LEVELS.length));
}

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
