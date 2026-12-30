// The two touring cups. Distances are measured along each spline, in world units.
// Positive lateral offsets are to the right of the runner. The narrow routes
// trade a shorter line for width, pickups and a harder approach.
export const boost = (at, d, ds = 6, w = 2.8) => ({ t: 'boost', at, ds, d, w });
export const jump = (at, ds = 8, d = 0, w = 7.8, h = 2.6) => ({ t: 'ramp', at, ds, d, w, h, len: 12, boost: true });
export const slick = (at, d, len = 16, w = 3.6) => ({ t: 'oil', at, d, w, len, round: true });
export const patrol = (kind, at, span, period, r, options = {}) => ({ t: 'patrol', kind, at, span, period, r, tall: 1.6 * r, ...options });
// Leave the lane closed until a standing bird fits under the lifted obstacle.
export const slam = (kind, at, d, period, phase = 0) => ({
  t: 'stomp', kind, at, d, period, phase, r: 3.2, tall: 5, clearLift: 0.27,
});
export const pad = (at, d, h, ds = 0) => ({ t: 'bounce', at, d, h, ds, w: 3.3, len: 7, round: true });

export function course(id, name, tag, difficulty, music, data) {
  const { points, fork, boxes, trails, hoops, zones, padTime, ...opts } = data;
  const route = (list, w, sh, surf) => list.map(([x, y, z, b = 0, extra]) => [x, y, z, { w, sh, b, bridge: id !== 'snow', surf, ...extra }]);
  const branches = fork ? [{ name: fork.name, ai: fork.ai ?? 0.32, mouth: 34, open: 64, points: route(fork.points, 4.5, 0.9, 1) }] : [];
  const corn = trails.map(([at, d, sweep = 0, ds = 0, n = 7, lift = 0]) => ({ at, d, ds, sweep, n, lift }));
  if (fork) corn.push({ at: 1, path: 1, ds: 0, n: 7, d: 0 });
  return {
    id,
    theme: id,
    name,
    tag,
    difficulty,
    music,
    laps: 3,
    main: route(points, 7.8, 1.6, 0),
    branches,
    corn,
    // Longer stretches between pads can sustain a longer burst. Ramps keep
    // their usual launch speed and duration for a predictable landing.
    zones: zones.map(z => z.t === 'boost' && padTime ? { ...z, padTime } : z),
    // Give item rows a clear approach, especially on long moving patrols.
    boxes: boxes.map((at) => {
      const travel = opts.hazards.find((h) => h.at === at && h.t === 'patrol')?.along ?? 0;
      return { at, ds: -15 - travel };
    }),
    hoops: hoops.map(([at, d, ds = 0, path = 0, height = 3.72]) => ({ at, d, ds, path, height })),
    ...opts,
  };
}
