// What keeps a race close and busy: rivals who stay with you, quick sparks in
// real bends, bumps to trick off and a slipstream worth sitting in. None of it
// applies to time trials, so saved times and ghosts stay fair.
import { clamp, lerp, rng } from './path.js';

// ---------------------------------------------------------------- rivals

/** How a main rival paces itself against the player it is racing, by class.
 * `near` is its speed alongside, as a share of the player's own. `chase` is
 * what it gains far behind, `ease` what it gives up far in front. */
export const RIVALS = {
  chick: { count: 2, near: 0.9, chase: 0.08, ease: 0.12 },
  hen: { count: 3, near: 0.927, chase: 0.095, ease: 0.11 },
  rooster: { count: 3, near: 0.935, chase: 0.1, ease: 0.11 },
};

/** The birds to beat. In a cup they are the ones closest to winning it (`wanted`), otherwise it is a draw. */
export function pickRivals(race, cls, seed, wanted = []) {
  const birds = race.racers.filter((r) => r.human === null), rnd = rng(seed ^ 0x5eed);
  if (race.mode === 'trial' || birds.length === race.racers.length) return [];
  const order = birds.map((r) => [wanted.includes(r.spec.id) ? wanted.indexOf(r.spec.id) - 9 : rnd(), r]);
  return order.sort((a, b) => a[0] - b[0]).slice(0, RIVALS[cls].count).map(([, r]) => r);
}

/** A rival's share of its own top speed right now. `gap` is how far it is ahead of `player`, in metres. */
export function rivalPace(cls, r, player, gap) {
  const { near, chase, ease } = RIVALS[cls];
  // Close in from a distance, then settle on the player's tail: passing them takes a mistake, a boost or an item.
  // One that has dropped right out of sight hurries, so a tumble early on doesn't end the race.
  const share = near - (r.race.platinum ? 0.012 : 0) + chase * clamp((-gap - 5) / 45, 0, 1) + 0.12 * clamp((-gap - 60) / 90, 0, 1) - ease * clamp((gap - 4) / 50, 0, 1);
  return (share * player.top) / r.top;
}

// ---------------------------------------------------------------- slides

/** How fast sparks build. In a real bend the first one comes sooner; weaving along a straight gains nothing. */
export function sparkRate(r) {
  const p = r.path, k = (p.val(p.k, r.s - 5) + p.val(p.k, r.s + 3) + p.val(p.k, r.s + 11)) / 3;
  if (k * r.drift < 0.009) return 1;
  return r.level ? 1.12 : 1.5;
}

/** Start the next slide this soon after a boost from the last one, and the chain grows. */
export const CHAIN = { time: 1.7, most: 4, extra: 0.16 };

// ---------------------------------------------------------------- slipstream

export const DRAFT = { from: 1.5, to: 17, wide: 2.3, time: 0.8, pull: 1.035, boost: [1.15, 0.3] };

// ---------------------------------------------------------------- bumps

/** A low bump right across the road. Tap hop as you go over it for a trick. */
export const BUMP = { len: 6, h: 0.55, pop: 4.7, boost: [0.65, 0.27] };

/** Lay bumps along the straights, clear of everything a bird needs its wits for. */
export function layBumps(race) {
  const { track, hazards, targets, hoops } = race, M = track.main, out = [];
  if (race.mode === 'trial' || track.def.platinum) return out;
  const half = BUMP.len / 2;
  const free = (at) => {
    for (let e = -14; e <= 20; e += 2) {
      const s = M.wrap(at + e), m = M.metaAt(s);
      if (m.gap || Math.abs(M.val(M.k, s)) > (Math.abs(e) < 9 ? 0.015 : 0.024)) return false;
    }
    const near = (s, before, after) => { const e = M.delta(at, s); return e > -before && e < after; };
    if (near(0, 34, 46)) return false; // the grid and the line
    for (const z of track.zones) if (z.path === M && near(z.s0, 16, z.len + 26)) return false;
    for (const b of track.branches) if (near(b.sIn, 34, b.mouth) || near(b.sOut, b.mouth, 20)) return false;
    for (const h of hazards) if (h.path === M) {
      const reach = 13 + (h.along ?? 0) + (h.t === 'roll' ? h.span : 0);
      if (near(h.s0, reach + 6, reach + (h.t === 'chase' ? h.run : 0))) return false;
    }
    for (const t of targets) if (t.path === M && near(t.s, half + 2.5, half + 2.5)) return false;
    for (const h of hoops) if (h.path === M && near(h.s, 30, 12)) return false;
    return true;
  };
  const add = (at) => out.push({ path: M, s0: M.wrap(at - half), len: BUMP.len, h: BUMP.h, w: M.val(M.w, at) - 0.3 });
  const apart = Math.max(85, M.len / 15);
  let last = -1e9, sites = 0;
  for (let at = 40; at < M.len - 40; at += 2) {
    if (at - last < apart || !free(at)) continue;
    add(at); last = at;
    // Now and then a second one follows, close enough to go from trick to trick.
    if (++sites % 2 === 0 && free(at + 21)) { add(at + 21); last = at + 21; }
  }
  return out;
}

/** The bump under a point on the road, if there is one, and how high it stands there. */
export function bumpAt(race, path, s, d) {
  for (const b of race.crests) if (b.path === path) {
    const e = path.delta(s, b.s0);
    if (e < 0 || e > b.len || Math.abs(d) >= b.w) continue;
    return { b, e, y: bumpHeight(b, e, d) };
  }
  return null;
}
export const bumpHeight = (b, e, d) => b.h * (0.5 - 0.5 * Math.cos((2 * Math.PI * e) / b.len)) * lerp(0, 1, clamp((b.w - Math.abs(d)) / 1.2, 0, 1));
