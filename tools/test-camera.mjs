// node tools/test-camera.mjs
// The chase camera (src/race/chase-cam.js): lively where it should be, never lost, jumpy or sickening.
import * as THREE from 'three';
import { titlePack } from '../src/cinematic/title-race.js';
import { boostSize, ChaseCam, FEELS, Knock, landSize } from '../src/race/chase-cam.js';
import { Race } from '../src/race/race.js';
import { Track } from '../src/race/path.js';
import { CAST } from '../src/race/racer.js';
import { TRACKS } from '../src/tracks/index.js';

const DT = 1 / 120, deg = 180 / Math.PI, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let bad = 0;
const ok = (cond, text) => { if (!cond) { bad++; console.log('FAIL ', text); } };

// The title follows a moving pack. Run across the start line and the jump
// several times, measuring in world space so inside bends count too.
{
  const p = new Track(TRACKS.find((t) => t.id === 'stadium')).main;
  const leaders = new Set();
  let clearance = Infinity, margin = Infinity, last, changes = 0;
  for (let frame = 0; frame < 90 * 30; frame++) {
    const { s, runners } = titlePack(p, frame / 30);
    const points = runners.map((r) => p.pos(r.s, r.d));
    let leader = 0;
    runners.forEach((r, i) => {
      if (p.delta(r.s, s) > p.delta(runners[leader].s, s)) leader = i;
      margin = Math.min(margin, p.val(p.w, r.s) - Math.abs(r.d));
      for (let j = 0; j < i; j++) clearance = Math.min(clearance, Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z));
    });
    if (last !== undefined && last !== leader) changes++;
    leaders.add(leader); last = leader;
  }
  ok(leaders.size === CAST.length && changes >= 20, 'the whole cast trades the lead on the title screen');
  ok(clearance > 1.6 && margin > 1, 'title overtakes leave room for both birds on the road');
}

// ---- the springs
{
  const peak = (fps) => { const k = new Knock(9, 0.55); k.hit(1); let top = 0, low = 0; for (let t = 0; t < 1.5; t += 1 / fps) { k.step(1 / fps); top = Math.max(top, k.at); low = Math.min(low, k.at); } return { top, low, end: Math.abs(k.at) }; };
  const a = peak(60), b = peak(30), c = peak(144);
  ok(a.top > 0.85 && a.top < 1.15 && a.low < -0.02 && a.low > -0.25, `a knock of 1 peaks near 1 and springs a little past (${a.top.toFixed(2)}, ${a.low.toFixed(2)})`);
  ok(a.end < 0.01 && Math.abs(b.top - a.top) < 0.12 && Math.abs(c.top - a.top) < 0.12, 'it settles, and is the same at 30, 60 and 144 pictures a second');
  const many = new Knock(9, 0.55); let top = 0; for (let i = 0; i < 60; i++) { many.hit(1.2, 1.3); many.step(1 / 60); top = Math.max(top, many.at); }
  ok(top < 4, `a string of boosts does not throw it further and further (${top.toFixed(1)})`);
  const slow = new Knock(13, 0.5); slow.hit(-1); slow.step(2); ok(Number.isFinite(slow.at) && Math.abs(slow.at) < 1.5, 'a long pause does not upset it');
}
ok(boostSize(0.65, 0.27) < boostSize(0.95, 0.38) && boostSize(0.95, 0.38) < boostSize(1.75, 0.405), 'a bump trick kicks less than a pad, and a pad less than a pink slide');
ok(landSize(4.9) === 0 && landSize(6.3) < 0.2 && landSize(15) === 1, 'hops land softly and big jumps land hard');

/** Drive a real race and follow it with a camera. */
function follow(id, feel, aspect = 16 / 9) {
  const T = new Track(TRACKS.find((t) => t.id === id)), es = CAST.map(({ id }) => ({ id })); es[7].human = 0;
  const race = new Race(T, { entries: es, cls: 'rooster', seed: 41 }), me = race.racers[7], c = new ChaseCam(), p = { r: me }, bird = new THREE.Vector3(), out = { frames: 0, side: 0, high: -9, low: 9, turn: 0, jump: 0, fov: 0, off: 0 };
  c.r = me; c.feel = feel; c.cam.aspect = aspect; me.ai.skill = 0.9; race.on((t, e) => { if (e?.r === me) c.event(t, e); });
  let was = null;
  for (let i = 0; i < 14000 && !me.done; i++) {
    race.step(DT, [race.phase === 'race' ? { ...me.ai.drive(DT) } : { go: 0 }]); if (i % 2) continue;
    Object.assign(p, { x: me.x, y: me.y, z: me.z, dir: me.dir, yaw: me.yaw }); if (!i) c.snap(p); c.update(1 / 60, p);
    const k = c.cam; k.updateProjectionMatrix(); k.updateMatrixWorld(true); bird.set(p.x, p.y + 0.7, p.z).project(k);
    if (![k.position.x, k.position.y, k.position.z, k.fov].every(Number.isFinite)) { out.off = 1e9; break; }
    const lost = me.y < me.path.val(me.path.y, me.s) - 3; // already off the course and on the way down
    const now = { run: race.phase === 'race' && me.state === 'run' && !lost, x: k.position.x, y: k.position.y, z: k.position.z, yaw: c.yaw, fov: k.fov };
    if (now.run && was?.run) {
      out.frames++; out.side = Math.max(out.side, Math.abs(bird.x)); out.high = Math.max(out.high, bird.y); out.low = Math.min(out.low, bird.y); out.fov = Math.max(out.fov, k.fov);
      if (Math.abs(bird.x) > 0.6 || Math.abs(bird.y) > 0.85) out.off++;
      out.turn = Math.max(out.turn, Math.abs(wrap(now.yaw - was.yaw)) * 60 * deg); out.jump = Math.max(out.jump, Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z));
    }
    was = now;
  }
  return out;
}
for (const id of ['farm', 'stadium', 'snow', 'express']) {
  const calm = follow(id, 'calm');
  for (const feel of ['punchy', 'wild']) {
    const o = follow(id, feel);
    ok(o.frames > 2000 && o.off === 0, `${id}, ${feel}: the bird never leaves the middle of the picture (${o.off} of ${o.frames} frames; ${o.side.toFixed(2)} across, ${o.low.toFixed(2)} to ${o.high.toFixed(2)} high)`);
    ok(o.side > calm.side * 1.5, `${id}, ${feel}: but it does move about in it (${o.side.toFixed(2)} against ${calm.side.toFixed(2)})`);
    ok(o.fov < 100, `${id}, ${feel}: the view never gets so wide that it bends (${o.fov.toFixed(0)}°)`);
    ok(o.jump < calm.jump + 0.45, `${id}, ${feel}: no sudden jumps (${o.jump.toFixed(2)} m in a frame against ${calm.jump.toFixed(2)})`);
  }
}
for (const [aspect, name] of [[0.56, 'a phone held upright'], [3.55, 'half of a split screen']]) { const o = follow('farm', 'wild', aspect); ok(o.off === 0, `the bird stays in the picture on ${name} (${o.off} frames, ${o.side.toFixed(2)} across)`); }

// ---- the calm camera does nothing but follow
{
  const c = new ChaseCam(), r = { state: 'run', v: 25, y: 0, grounded: true, drift: 0, steer: 0, boostT: 0, golden: 0, spec: {}, boostP: 0.4 }, p = { r, x: 0, y: 0, z: 0, dir: 0, yaw: 0 }; c.r = r; c.snap(p); c.update(1 / 60, p);
  c.event('boost', { t: 1.75 }); c.event('land', { impact: 20 }); c.update(1 / 60, p); ok(FEELS.calm === null && c.kick.at === 0 && c.drop.at === 0, 'Calm ignores boosts and landings');
  c.feel = 'punchy'; c.event('boost', { t: 1.75 }); c.update(1 / 60, p); ok(c.kick.at > 0, 'Punchy does not'); c.snap(p); ok(c.kick.at === 0 && c.kick.v === 0, 'and starts afresh after a rescue');
}

console.log(bad ? `\n${bad} problems` : 'Camera springs, framing, limits and the calm setting passed.');
process.exit(bad ? 1 : 0);
