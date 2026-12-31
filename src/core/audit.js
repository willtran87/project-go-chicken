import * as THREE from 'three';
import { rng } from '../race/path.js';
import { bumpAt } from '../race/feel.js';
import { Race } from '../race/race.js';
import { propParts } from '../render/assets.js';
import { World } from '../render/world.js';
import { getTrack } from './session.js';

/**
 * Looks for places where a course does not hold together: scenery standing in the road, road buried
 * under the ground, birds that sink through what looks solid, and props with nothing beneath them. Used by tools/test-tracks.mjs, never in a game.
 */
const LOW = 0.4, HIGH = 3.4, STEP = 0.7, CELL = 6;
const SOFT = new Set(['flowers', 'fern', 'corn', 'shroom_small', 'bush', 'sunflower']), SKIP = new Set(['zone', 'line', 'glow', 'sky', 'under']);

// These courses have local gravity or a playfield, so probe their actual
// rendered pickup/gate centres and animated obstacles in their own frames.
async function auditPlatinum(track) {
  const { PlatinumWorld, frameAt } = await import('../render/platinum-world.js');
  const { obstacleD, obstacleH, BUMPERS } = await import('../tracks/platinum.js');
  const world = new PlatinumWorld(track), id = track.def.id;
  const race = world.race = new Race(track, {entries:[{id:'ace'}]});
  world.build();
  const issues = [], p = new THREE.Vector3(), q = new THREE.Quaternion();
  const check = (name, s, d, h, object) => {
    frameAt(id,s,d,h,p,q);
    if (!(object.position.distanceTo(p)<0.01)) issues.push({kind:'offset', name, path:0, at:String(s), s0:s,s1:s,d0:d,d1:d,h0:h,h1:h,n:1});
  };
  try {
    for (const {o,g} of world.frames) check('ring',o.s,o.d,o.h,g);
    for (const {o,g} of world.pickups) check(o.kind,o.s,o.d,o.h+(id==='orbit'||race.platinum.pin ? 1.15 : 0),g);
    world.bumpers?.forEach((g,i)=>check('bumper',BUMPERS[i][1],BUMPERS[i][0],0,g));
    for(let i=0;i<48;i++) {
      race.time = i * 0.16;
      world.update(0.16);
      for(const {o,g} of world.actors) check(o.kind,o.s,obstacleD(o,race.time),obstacleH(o,race.time),g);
    }
  } finally {world.dispose();}
  return {id,len:track.len,issues,floating:[]};
}

export async function audit(id, game) {
  const track = getTrack(id);
  if (track.def.platinum) return auditPlatinum(track);
  const world = await World.create(track, game.pipe.renderer, 'high'), scene = world.scene;
  world.update(20); scene.updateMatrixWorld(true);

  // races also have bumps to trick off, which lift the birds nearer to whatever hangs above
  const lively = new Race(track, { entries: [{ id: 'ace' }], items: false }), POP = 0.35;
  const lift = (p, s, d) => { const b = bumpAt(lively, p, s, d); return b ? b.y + POP : 0; };

  // every road sample, filed by where it is
  const grid = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  for (const p of track.paths) for (let i = 0; i < p.N; i++) {
    const r = Math.ceil((p.w[i] + p.sh[i] + CELL) / CELL);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const k = key(p.x[i] + a * CELL, p.z[i] + b * CELL); let c = grid.get(k); if (!c) grid.set(k, (c = new Map())); if (!c.has(p)) c.set(p, []); c.get(p).push(i); }
  }
  const u = {}, g = {};
  /** Where (x, z) sits on each road that covers it, and how high above the running surface y is. */
  const over = (x, y, z, fn, inset = 0.3) => {
    const c = grid.get(key(x, z)); if (!c) return;
    for (const [p, list] of c) {
      let best = 1e9, bi = 0; for (const i of list) { const e = (p.x[i] - x) ** 2 + (p.z[i] - z) ** 2 + (p.y[i] - y) ** 2 * 0.05; if (e < best) { best = e; bi = i; } }
      p.project(x, z, bi * p.step, u, 4); if (u.over) continue;
      const s = u.s, d = u.d, m = p.metaAt(s);
      if (Math.abs(d) > p.val(p.w, s) + p.val(p.sh, s) - inset) continue;
      const gy = m.gap ? p.val(p.y, s) : track.ground(p, s, d, g).y;
      fn(p, s, d, y - gy, m);
    }
  };

  const found = new Map(), note = (kind, name, p, s, d, h) => {
    const k = `${kind}|${name}|${p.id}|${Math.round(s / 14)}`, o = found.get(k) ?? { kind, name, path: p.id, s0: 1e9, s1: -1e9, d0: 1e9, d1: -1e9, h0: 1e9, h1: -1e9, n: 0, near: 1e9, deep: 0 };
    o.near = Math.min(o.near, Math.abs(d) - p.val(p.w, s)); o.deep = Math.max(o.deep, p.val(p.w, s) + p.val(p.sh, s) - Math.abs(d));
    o.s0 = Math.min(o.s0, s); o.s1 = Math.max(o.s1, s); o.d0 = Math.min(o.d0, d); o.d1 = Math.max(o.d1, d); o.h0 = Math.min(o.h0, h); o.h1 = Math.max(o.h1, h); o.n++; found.set(k, o);
  };

  // ---- anything solid inside the space the birds run through
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Matrix4(), S = new THREE.Sphere();
  const near = (c, r) => { const n = Math.ceil(r / CELL); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (grid.has(key(c.x + a * CELL, c.z + b * CELL))) return true; return false; };
  const solid = (name, geo, m) => {
    if (!geo.boundingSphere) geo.computeBoundingSphere(); S.copy(geo.boundingSphere).applyMatrix4(m); if (S.radius < 900 && !near(S.center, S.radius)) return;
    const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, road = /^(road|wall):/.test(name) ? +name.slice(5) : -1;
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => (I ? I.getX(i + j) : i + j));
      A.fromBufferAttribute(P, a).applyMatrix4(m); B.fromBufferAttribute(P, b).applyMatrix4(m); C.fromBufferAttribute(P, c).applyMatrix4(m);
      const L = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)); if (L > 400) continue;
      const k = Math.min(60, Math.max(1, Math.ceil(L / STEP)));
      for (let q = 0; q <= k; q++) for (let r = 0; r <= k - q; r++) {
        const e = q / k, f = r / k, t = 1 - e - f, x = A.x * t + B.x * e + C.x * f, y = A.y * t + B.y * e + C.y * f, z = A.z * t + B.z * e + C.z * f;
        over(x, y, z, (p, s, d, h, meta) => { if (p.id === road || h < (meta.gap ? 0.9 : LOW) || h > HIGH + 1 || h > HIGH + lift(p, s, d)) return; note('blocked', name, p, s, d, h); });
      }
    }
  };
  const label = (o) => { for (let q = o; q; q = q.parent) if (q.name && q.name !== 'Scene') return q.name; return o.type; };
  const each = (fn) => scene.traverse((o) => { if (!o.isMesh || SKIP.has(o.name) || o === world.sky || o.isSprite || o.userData.far) return; const n = label(o); if (SKIP.has(n)) return; if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); fn(n, o.geometry, M, o); } else fn(n, o.geometry, o.matrixWorld, o); });
  each(solid);

  // ---- road that has sunk under the floor or the hillside
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), floors = []; scene.traverse((o) => { if (o.isMesh && (o.name === 'terrain' || o.name === 'floor')) floors.push(o); });
  for (const p of track.paths) for (let s = 0; s < p.len; s += 4) {
    const m = p.metaAt(s); if (m.gap) continue; const W = p.val(p.w, s) + p.val(p.sh, s);
    for (const f of [-0.96, -0.66, -0.33, 0, 0.33, 0.66, 0.96]) { const d = f * W, q = p.pos(s, d), y = track.ground(p, s, d, g).y; ray.set(A.set(q.x, y + 12, q.z), down); ray.far = 12 - 0.03; const hit = ray.intersectObjects(floors, false)[0]; if (hit && !track.openAt(p, p.wrap(s), q.x, q.z)) note('buried', 'road', p, s, d, hit.point.y - y); }
  }

  // ---- no ledges across the way: the surface may slope, but not jump
  for (const p of track.paths) for (let i = 1; i < p.N; i++) { if (p.meta[i].gap || p.meta[i - 1].gap) continue; const e = Math.abs(p.y[i] - p.y[i - 1]) + Math.abs(p.b[i] - p.b[i - 1]) * (p.w[i] + p.sh[i]); if (e > 0.75) note('step', 'road', p, i * p.step, 0, e); }

  // ---- an open edge has to be a real edge: no falling through solid ground
  const land = []; scene.traverse((o) => { if (o.isMesh && ['terrain', 'floor', 'table'].includes(o.name)) land.push(o); });
  for (const p of track.paths) for (let s = 0; s < p.len; s += 4) { const m = p.metaAt(s); if (m.gap) continue; for (const sd of [-1, 1]) { if ((sd > 0 ? m.r : m.l) !== 'fall') continue; const W = p.val(p.w, s) + p.val(p.sh, s), q = p.pos(s, sd * (W + 1.8)); ray.set(A.set(q.x, q.y + 1, q.z), down); ray.far = 3.2; if (!track.openAt(p, p.wrap(s), q.x, q.z) && ray.intersectObjects(land, false).length) note('trap', 'edge', p, s, sd * W, 0); } }

  // ---- what looks solid is solid: send erratic birds off every open edge, over every jump and through every junction
  const firm = [], rnd = rng(23), DT = 1 / 120; scene.traverse((o) => { if (o.isMesh && /^(road:\d+|terrain|floor|water)$/.test(o.name)) firm.push(o); });
  const risky = (p, s) => p.id || track.branches.some((b) => Math.min(Math.abs(p.delta(s, b.sIn)), Math.abs(p.delta(s, b.sOut))) < 120) || [0, 12, 24, 36].some((e) => { const m = p.metaAt(s + e); return m.gap || m.l === 'fall' || m.r === 'fall'; });
  for (const p of track.paths) for (let s = 2; s < p.len - 2; s += 3) for (let k = 0; k < 4; k++) {
    if (p.metaAt(s).gap || !risky(p, s)) continue;
    const race = new Race(track, { entries: [{ id: 'ace' }], items: false, below: (...a) => world.below?.(...a) }), r = race.racers[0], d = (rnd() * 1.8 - 0.9) * p.val(p.w, s), q = p.pos(s, d), inp = { steer: 0, go: 1 };
    race.phase = 'race'; Object.assign(r, { path: p, s, d, x: q.x, z: q.z, y: track.ground(p, s, d, r.g).y, dir: q.yaw + rnd() * 1.8 - 0.9, v: 10 + rnd() * 18, lastSafe: track.toMain(p, s) });
    for (let i = 0; i < 300; i++) {
      if (i % 30 === 0) inp.steer = rnd() * 2 - 1; inp.hopP = i % 30 === 0 && rnd() < 0.2;
      const y0 = r.y; r.step(DT, inp); if (r.state === 'respawn') break;
      const P = r.path, sunk = r.y < P.val(P.y, r.s) + P.val(P.b, r.s) * r.d - 0.5, out = Math.abs(r.d) > P.val(P.w, r.s) + P.val(P.sh, r.s) - 0.3;
      if (r.grounded ? i % 6 : r.y >= y0 || !(sunk || out)) continue;
      const top = r.grounded ? r.y + 3 : y0 + 0.6; ray.set(A.set(r.x, top, r.z), down); ray.far = top - r.y - 0.6;
      const hit = ray.intersectObjects(firm, false)[0]; if (hit) { note('sink', hit.object.name, P, r.s, r.d, hit.point.y - r.y); break; }
    }
  }

  // ---- props that stand on nothing
  const loose = new Set(['airborne cow', 'cloud', 'balloon', 'sails', 'fence', 'window', 'bigscreen', 'cabinet', 'pillar', 'log_tunnel', 'book', 'sugar', 'pan_handle', 'road:0', 'road:1', 'road:2', 'wall:0', 'wall:1', 'wall:2', 'floor', 'terrain', 'table', 'room', 'water', '']), floating = [], box = new THREE.Box3(), whole = new THREE.Box3();
  const seen = new Set(), all = []; scene.traverse((o) => { if (o.isMesh && o !== world.sky && !o.userData.far && !SKIP.has(o.name)) all.push(o); });
  each((name, geo, m, o) => {
    // A batched primitive may be a roof, a wheel or a hanging light. Only whole props
    // have a ground contact point. The road obstruction test above checks every piece.
    if (o.userData.procedural || loose.has(name) || /Mesh|Group/.test(name)) return;
    whole.makeEmpty(); // every piece of the prop together
    const parts = o.isInstancedMesh && name !== 'crowd' ? propParts(name).map((p) => p.geometry) : [geo]; for (const q of parts) { if (!q.boundingBox) q.computeBoundingBox(); whole.union(box.copy(q.boundingBox).applyMatrix4(m)); }
    if (!o.isInstancedMesh && o.parent?.name === name) whole.setFromObject(o.parent);
    const y = whole.min.y, cx = (whole.min.x + whole.max.x) / 2, cz = (whole.min.z + whole.max.z) / 2, hx = (whole.max.x - whole.min.x) * 0.3, hz = (whole.max.z - whole.min.z) * 0.3, k = `${name}|${cx.toFixed(0)}|${cz.toFixed(0)}|${y.toFixed(0)}`; if (seen.has(k)) return; seen.add(k);
    let gap = 99;
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ray.set(A.set(cx + a * hx, y + 5, cz + b * hz), down);
      ray.far = 65;
      for (const h of ray.intersectObjects(all, false)) {
        const support = label(h.object);
        if (support === name) continue;
        const distance = Math.max(0, y - h.point.y);
        // Only popping slices, directly over their slots, can be airborne.
        // Countertop toast is instanced and still needs ground contact.
        const popping = name === 'toast' && !o.isInstancedMesh && !a && !b && support === 'toaster' && distance <= 8;
        gap = Math.min(gap, popping ? 0 : distance);
      }
      if (gap < 0.9) break;
    }
    if (gap >= 0.9) floating.push({ name, x: +cx.toFixed(0), z: +cz.toFixed(0), gap: +gap.toFixed(1) });
  });

  // ---- the bumps are drawn where the birds feel them
  world.bumps(lively.crests); const drawn = []; scene.traverse((o) => { if (o.userData.bump) drawn.push(o); });
  if (!lively.crests.length || drawn.length !== lively.crests.length) note('bump', 'missing', track.main, 0, 0, drawn.length);
  for (const { path: p, s0, len, w } of lively.crests) for (const e of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const f of [-0.9, -0.5, 0, 0.5, 0.9]) {
    const s = p.wrap(s0 + e * len), d = f * w, q = p.pos(s, d), y = track.ground(p, s, d, g).y + bumpAt(lively, p, s, d).y; ray.set(A.set(q.x, y + 1, q.z), down); ray.far = 2;
    const hit = ray.intersectObjects(drawn, false)[0], off = hit ? hit.point.y - y : 9; if (off < -0.03 || off > 0.16) note('bump', 'uneven', p, s, d, off);
    const over = ray.intersectObjects(firm, false)[0]; if (hit && over && over.distance < hit.distance) note('bump', 'covered', p, s, d, over.point.y - y);
  }

  // join neighbouring hits by the same thing into one report
  const list = [...found.values()].filter((o) => o.n >= 3 || o.kind !== 'blocked').sort((a, b) => a.path - b.path || a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name) || a.s0 - b.s0), joined = [];
  for (const o of list) { const q = joined.at(-1); if (q && q.kind === o.kind && q.name === o.name && q.path === o.path && o.s0 - q.s1 < 9) { q.s1 = Math.max(q.s1, o.s1); q.d0 = Math.min(q.d0, o.d0); q.d1 = Math.max(q.d1, o.d1); q.h0 = Math.min(q.h0, o.h0); q.h1 = Math.max(q.h1, o.h1); q.n += o.n; q.near = Math.min(q.near, o.near); q.deep = Math.max(q.deep, o.deep); } else joined.push(o); }
  // Soft plants may lean over the verge, and at the very edge nobody can tell the difference between touching and not
  // (under 0.8 of a unit, or a single sample). Nothing at all may stand on the running surface itself.
  const slight = (o) => (o.kind === 'blocked' ? !o.onRoad && (SOFT.has(o.name) || o.deep < 0.8) : !['step', 'sink', 'bump'].includes(o.kind) && o.n < 2);
  for (const o of joined) o.onRoad = o.near < 0;
  const out = joined.filter((o) => !slight(o)).map((o) => ({ ...o, at: nearest(track.paths[o.path], (o.s0 + o.s1) / 2) }));
  const r = (v) => +v.toFixed(1); for (const o of out) for (const k of ['s0', 's1', 'd0', 'd1', 'h0', 'h1']) o[k] = r(o[k]);
  world.dispose();
  return { id, len: track.len, issues: out.sort((a, b) => a.path - b.path || a.s0 - b.s0), floating };
}

const nearest = (p, s) => { let k = 0; while (k < p.ctrlS.length - 2 && p.ctrlS[k + 1] < s) k++; return `${k}+${(s - p.ctrlS[k]).toFixed(0)}`; };
