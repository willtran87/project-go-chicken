import { clamp, lerp, smooth } from '../race/path.js';

// Seconds between challenges vary. Each bird starts a pass from the back,
// runs wide until it's clear of the leader, then cuts in to defend the lead.
const ORDER = [0, 3, 1, 6, 4, 7, 2, 5, 12, 9, 14, 11, 8, 15, 10, 13];
const TIMING = [0, .12, -.08, .09, -.12, .04, .15, -.04, .08, -.04, .05, -.11, .12, .02, -.13, .04];
const PACE = 28, INTERVAL = 2.55;

function line(time, i) {
  const turn = ORDER[i], side = turn % 2 ? -1 : 1;
  const n = ORDER.length, phase = (time / INTERVAL + n + .35 - turn - TIMING[turn]) % n;
  const surge = smooth(n - 1.45, n, phase);
  const outside = smooth(n - 2.2, n - 1.35, phase) * (1 - smooth(n - .2, n + .52, phase)) + 1 - smooth(-.2, .52, phase);
  const offset = 4.45 - 2.35 * (phase - n * surge) + .55 * Math.sin(time * 1.6 + i * 2.2);
  const chase = side * (1.46 + .76 * Math.sin(time * .91 + i * 4)) + .28 * Math.sin(time * 1.7 + i);
  return { offset, d: lerp(chase, side * 4.6, outside), sprint: surge > .07 && surge < .98 };
}

/** Distances along and across the stadium, independent of the render frame rate. */
export function titlePack(path, time) {
  const s = path.wrap(path.sAt(11) + PACE * time);
  const runners = ORDER.map((_, i) => {
    const a = line(time, i), b = line(time + 1 / 60, i);
    const at = path.wrap(s + a.offset), bend = path.val(path.k, at);
    const d = a.d + clamp(path.val(path.line, at) * .2, -.92, .92);
    const v = PACE + (b.offset - a.offset) * 60, lateral = (b.d - a.d) * 60;
    const steer = clamp(-bend * 16 + lateral * .1, -1, 1);
    return { s: at, d, v, steer, heading: -Math.atan2(lateral, v), sprint: a.sprint, bend };
  });
  return { s, runners };
}
