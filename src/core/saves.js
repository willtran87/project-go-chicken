// What the game remembers between visits, kept apart from the screens so it can be tested without a browser.
import { CLASSES } from '../race/race.js';
import { CAST } from '../race/racer.js';
import { CUPS } from '../tracks/index.js';

const LEVELS = ['low', 'medium', 'high'], DAY = 864e5;

/** Automatic picture quality. A drop may only mean the computer was busy that day, so once some time has passed it goes back up a step. */
export function openQuality(saved, now = Date.now()) {
  const was = typeof saved === 'string' ? { q: saved } : saved, i = LEVELS.indexOf(was?.q); // older saves hold only the level
  if (i < 0) return { q: 'high', at: 0, wait: 0 };
  const { q, at = 0, wait = 0 } = was;
  if (i === 2 || Math.abs(now - at) < (wait || 1) * DAY) return { q, at, wait };
  return { q: LEVELS[i + 1], at: now, wait };
}

/** One step down. Every drop doubles the days before the next try, up to two weeks. */
export const dropQuality = ({ q, wait }, now = Date.now()) => ({ q: q === 'high' ? 'medium' : 'low', at: now, wait: Math.min(14, (wait || 0.5) * 2) });

/** Best first. */
export const standings = (pts) => Object.values(pts).sort((a, b) => b.pts - a.pts || b.wins - a.wins);

/** A cup after one of its races, ready for the next. */
export const packCup = (cup, cls, players) => ({ tour: cup.tour.id, n: cup.n + 1, cls, birds: players.map((p) => CAST[p.bird].id), pts: cup.pts });

/** The cup to carry on with, or null if there is none or it doesn't fit this version of the game. */
export function openCup(s) {
  const tour = CUPS.find((c) => c.id === s?.tour); if (!tour) return null;
  const birds = Array.isArray(s.birds) ? s.birds.map((id) => CAST.findIndex((c) => c.id === id)) : [];
  if (!(s.n > 0) || !tour.tracks[s.n] || !CLASSES[s.cls] || !birds.length || birds.length > 4 || birds.includes(-1) || new Set(birds).size < birds.length) return null;
  const pts = { ...s.pts };
  // The original 12 places now pay four more points per race. Keep their
  // relative margins and let the four newcomers join the next grid on zero.
  const old = CAST.slice(0, 12);
  if (Object.keys(pts).length === old.length && old.every(({ id }) => pts[id]?.id === id && Number.isFinite(pts[id].pts) && pts[id].pts >= 0)) {
    for (const { id } of old) pts[id] = { ...pts[id], pts: pts[id].pts + 4 * s.n };
    for (const { id } of CAST.slice(old.length)) pts[id] = { id, human: null, pts: 0, wins: 0 };
  }
  if (Object.keys(pts).length !== CAST.length || !CAST.every((c) => pts[c.id]?.id === c.id && Number.isFinite(pts[c.id].pts) && pts[c.id].pts >= 0)) return null;
  return { tour, n: s.n, cls: s.cls, birds, pts };
}
