import * as THREE from 'three';
import { CAST } from '../race/racer.js';
import { CUPS, TRACKS } from '../tracks/index.js';

/** Hooks for the automated checks and for taking screenshots. Never loaded in a normal game. */
export function install(game, q) {
  const w = window, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Object.assign(w, { THREE, game, pipe: game.pipe, CAST, TRACKS });
  w.run = (n = 30, dt = 1 / 60) => { for (let i = 0; i < n; i++) game.frame(dt); };
  w.advanceTime = (ms) => { w.hold = true; w.run(Math.round(ms * 0.06)); };
  w.render_game_to_text = () => {
    const race = game.session?.race, r = game.session?.view.humans[0];
    return JSON.stringify({ screen: game.state, field: race?.racers.length, birds: game.players.map((p) => CAST[p.bird].id), focused: game.items?.[game.focus]?.dataset.k, cup: (game.mode === 'cup' ? game.cup?.tour?.name : game.tour?.name) ?? CUPS[0].name,
      music: game.audio.now?.final ?? game.audio.now?.name, track: race?.track.def.id, phase: race?.phase, paused: game.paused, time: race?.time,
      action: race?.platinum && r && race.platinum.describe(r),
      runner: r && { bird: r.spec.id, rank: r.rank + 1, lap: r.lap, speed: r.v, corn: r.kernels, hoops: r.hoopCount, route: r.path.id, along: r.s, right: r.d },
      nearby: r && race.hazards.filter((h) => h.path === r.path && Math.abs(r.path.delta(h.s, r.s)) < 55).map((h) => ({ kind: h.kind, ahead: r.path.delta(h.s, r.s), right: h.d })),
    });
  };
  /** Straight into a race: humans run on autopilot unless told otherwise. */
  w.race = async (id, { players = 1, mode = 'race', skip = 6, cls = 'hen', bird } = {}) => {
    w.hold = true; while (game.busy) await wait(30); game.mode = mode; game.cls = cls; game.cup = { tour: CUPS.find((c) => c.tracks.some((t) => t.id === id)), n: 0, pts: {} }; game.players = game.input.assign(1) && Array.from({ length: players }, (_, i) => ({ dev: ['solo', 'arrows', 'pad0', 'pad1'][i], bird: Array.isArray(bird) ? bird[i] : (bird ?? [0, 3, 2, 7][i]) })); game.lineup();
    game.tour = game.cup.tour;
    await game.startRace(TRACKS.find((t) => t.id === id)); const s = (w.s = game.session); if (skip >= 0) { s.startRace(); game.hudUp(); const u = s.update.bind(s); s.update = (dt) => u(dt, []); s.skip(skip); } await wait(560); w.run(20);
  };
  /** A clean picture with nothing drawn over it. */
  w.still = async (id, o, k, ...cam) => { await w.race(id, o); if (k !== undefined) w.at(k, ...cam); w.run(3); game.ui.style.display = 'none'; };
  /** The pack, seen from just ahead of the leaders. */
  w.card = async (id, skip, { gap = 9, d = -3, h = 1.6, fov = 46, ly = 1.6, n = 3, back = 8 } = {}) => { if (!w.s || w.s.race.track.def.id !== id) await w.race(id, { skip }); else { w.s.skip(skip); w.run(20); } const M = w.s.race.track.main, r = [...w.s.race.racers].sort((a, b) => a.rank - b.rank)[n], p = M.pos(M.wrap(r.s + gap + 6), d), t = M.pos(M.wrap(r.s - back + 6), 0), c = new THREE.PerspectiveCamera(fov, 1, 0.1, 1500); c.position.set(p.x, p.y + h, p.z); c.lookAt(t.x, t.y + ly, t.z); w.s.free = c; w.run(2); game.ui.style.display = 'none'; };
  /** Portraits for the race display; saved by tools/bake-icons.mjs. */
  w.icons = async () => (await import('../ui/icons.js')).shootIcons(game.pipe.renderer);
  w.free = (c) => { w.s.free = c; };
  w.at = (k, ds = 0, d = 0, h = 6, ahead = 30, fov = 60, path = 0) => { const M = w.s.world.track.paths[path], a = M.wrap(M.sAt(k) + ds), p = M.pos(a, d), t = M.pos(M.wrap(a + ahead), 0), c = new THREE.PerspectiveCamera(fov, 1, 0.1, 1500); c.position.set(p.x, p.y + h, p.z); c.lookAt(t.x, t.y + 1.5, t.z); w.s.free = c; };
  /** Look at a point on the ground from `dist` away, `up` degrees above it and `round` degrees about it. */
  w.look = (x, y, z, dist = 60, up = 40, round = 0, fov = 50) => { const a = (up * Math.PI) / 180, b = (round * Math.PI) / 180, c = new THREE.PerspectiveCamera(fov, 1, 0.1, 1500); c.position.set(x + Math.sin(b) * Math.cos(a) * dist, y + Math.sin(a) * dist, z + Math.cos(b) * Math.cos(a) * dist); c.lookAt(x, y, z); w.s.free = c; };
  w.film = (t) => { w.hold = true; if (game.state !== 'film') { game.state = 'film'; game.show(''); } const f = game.film; f.live = false; if (t < f.t) f.play(), (f.live = false); f.t = t - 0.4; f.fired = new Set(); for (let i = 0; i < 24; i++) game.frame(1 / 60); };
  w.bench = async (n = 60) => { const gl = game.pipe.renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { game.frame(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t) / n).toFixed(2); };
  /** Lists the shaders and pictures a course first needs after its loading screen, from the fly-over to 12 s into the race. Each one is a freeze. Only counts on a page that has not opened a course yet. */
  w.late = async (id) => {
    const run = w.run; w.run = () => {}; await w.race(id, { skip: -1 }); w.run = run;
    const R = game.pipe.renderer, I = R.info, draw = R.renderBufferDirect, out = []; let when = 'the fly-over', pics = I.memory.textures;
    R.renderBufferDirect = (...a) => { const n = I.programs.length; draw(...a); if (I.programs.length > n) out.push(`${a[3].type} for ${a[4].name || a[4].type} in ${when}`); };
    const go = (sec, name) => { when = name; for (let i = 0; i < sec * 10; i++) { game.frame(0.1); if (I.memory.textures > pics + 3) out.push(`${I.memory.textures - pics} pictures in ${when}`); pics = Math.max(pics, I.memory.textures); } };
    const s = game.session, u = s.update.bind(s); s.update = (dt) => u(dt, []);
    go(8, 'the fly-over'); if (s.stage === 'intro') { s.startRace(); game.hudUp(); } go(4.5, 'the countdown'); go(12, 'the race'); R.renderBufferDirect = draw; return out;
  };
  /** Checks a course for blocked, buried or floating pieces. Run by tools/test-tracks.mjs. */
  w.audit = async (id) => { w.hold = true; while (game.busy) await wait(30); return (await import('./audit.js')).audit(id, game); };
  void q;
}
