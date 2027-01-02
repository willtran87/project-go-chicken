import { barnDetails, kitchenLabels, forestDetails, stadiumDetails } from './classic-sets.js';
import { loft, breakfast, moths, scoreScreen } from './race-day.js';
import { CHEF_LANE } from './classic-actors.js';
import * as THREE from 'three';
import { tourThemes } from './tour-themes.js';
import { CAST } from '../race/racer.js';
import { smooth } from '../race/path.js';
import { makeProp } from './assets.js';
import { cloudSeaMaterial, waterMaterial } from './materials.js';

const hill = (x, z, s, a, b = 0) => Math.sin(x * s + b) * Math.cos(z * s * 1.13 + b * 1.7) * a;
const rnd = (w, a, b) => a + (b - a) * w.rnd();
const TAU = Math.PI * 2;

/** Scatter props over the countryside, keeping clear of the road by `gap`. */
function wild(w, name, n, gap, far, o = {}) {
  const M = w.track.main;
  for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
    const s = w.rnd() * M.len, q = M.pos(s, (w.rnd() < 0.5 ? -1 : 1) * rnd(w, gap + 8, far));
    const e = w.near(q.x, q.z).e;
    if (e < gap || e > far || o.skip?.(q.x, q.z)) continue;
    const y = w.height(q.x, q.z);
    if ((w.theme.terrain?.dips ?? []).some((d) => Math.hypot((q.x - d.x) / (d.sx ?? 1), (q.z - d.z) / (d.sz ?? 1)) < d.r * 1.3)) continue;
    const at = { yaw: w.rnd() * TAU, s: rnd(w, ...(o.s ?? [0.8, 1.25])) }, plot = w.plot(name, q.x, q.z, at); if (!w.free(plot, o.room ?? 0.5)) continue;
    if (!o.soft) w.taken.push(plot);
    w.put(name, q.x, q.z, { y: y - (o.sink ?? 0.15), ...at });
    i++;
  }
}

/** A row of spectators beside the road. */
function railbirds(w, list) {
  const spots = [];
  for (const [k, ds, side, len, rows = 2, lift = 0] of list) for (let a = 0; a < len; a += 1.5) for (let r = 0; r < rows; r++) {
    if (w.rnd() < 0.18) continue;
    const p = w.track.main, s = p.wrap(p.sAt(k) + ds + a + w.rnd() * 0.5), d = side * (p.val(p.w, s) + p.val(p.sh, s) + 1.7 + r * 1.5 + w.rnd() * 0.4), q = p.pos(s, d);
    if (!w.free({ x: q.x, z: q.z, hx: 0.4, hz: 0.4, c: 1, n: 0 }, 0.4)) continue;
    spots.push([q.x, w.theme.terrain ? w.height(q.x, q.z) + lift : (w.track.def.floor ?? q.y) - 0.1 + lift, q.z, q.yaw + (side * Math.PI) / 2 + 0.25 * side]);
  }
  w.crowd(spots);
}

function gantry(w, tint) {
  const q = w.track.main.pos(0, 0), g = makeProp('arch'); g.position.set(q.x, q.y - 0.1, q.z); g.rotation.y = q.yaw + Math.PI;
  const M = w.track.main, k = (M.val(M.w, 0) + M.val(M.sh, 0) + 1.7) / 9.6; g.scale.set(k, 1, 1);
  w.scene.add(g);
  // the three lamps count down with the start
  w.lamps = [-3.4, 0, 3.4].map((x) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), new THREE.MeshStandardMaterial({ color: '#2a1518', roughness: 0.3, emissive: '#ff2010', emissiveIntensity: 0 })); m.position.set(x, 12.6, 0.6); m.scale.z = 0.6; g.add(m); const b = m.clone(); b.position.z = -0.6; g.add(b); return m; });
  if (tint) g.traverse((m) => { if (m.isMesh && m.material.name === '') m.material.name = 'arch'; });
}

const stripes = (n, ...cols) => { const c = cols.map((x) => new THREE.Color(x)); return (s) => { const k = c[Math.floor(s / n) % c.length]; return [k.r, k.g, k.b]; }; };
const tube = (r, n = 9) => Array.from({ length: n }, (_, i) => { const a = -0.6 + (i / (n - 1)) * (Math.PI + 1.2); return [-Math.cos(a) * r, Math.sin(a) * r + r * 0.6]; });

// ==================================================================== the four places
const farm = {
  spectators: true,
  props: ['farm', 'stadium'], textures: ['dirt', 'grass', 'wood'],
  sun: { dir: [0.62, 0.40, 0.55], color: '#ffd8a6', power: 4.5 }, hemi: ['#a4ccff', '#a98a56', 1.1], env: 0.55, rim: { color: '#8fb4ff', power: 0.7, dir: [-1, 0.6, -0.8] },
  fog: ['#eac7ab', 0.0027],
  sky: { top: '#2f78d8', mid: '#a9cdf0', low: '#ffcf96', ground: '#d9b07c', sunColor: '#ffc27a', sunSize: 0.055, sunPower: 16, glow: 1.0, clouds: 0.55, cloudLight: '#fff0dc', cloudDark: '#d79a94' },
  look: { exposure: 1.02, bloom: 0.085, rays: 0.75, sat: 1.12, lift: [0.012, 0.002, 0.02], gain: [1.03, 1.0, 0.955], vig: 0.4 },
  surfaces: [{ a: 'dirt', b: 'grass', rag: 1.7, sharp: 0.55, scaleA: 10, scaleB: 8 }],
  mud: '#5b3a20', water: ['#4aa6b5', { deep: '#174f66' }], under: '#6b4a34',
  grass: { root: '#3a6a20', tip: '#cbd95f', count: 34000, h: 1.15, skip: (x, z) => Math.hypot(x - 116, z - 150) < 26 && Math.abs(z - 150) < 15 },
  terrain: {
    flat: 6, blend: 46,
    base: (x, z) => { const r = Math.hypot(x - 85, z - 15); return 1.5 + hill(x, z, 0.021, 3.4, 1) + hill(x, z, 0.047, 1.4, 4) + smooth(170, 420, r) * (26 + hill(x, z, 0.011, 20, 2)); },
    dips: [{ x: 47, z: 116, r: 17, y: -3.6, water: 0.7 }, { x: 119, z: -52, r: 9, y: -4.5, water: -1.4, sz: 4.2 }],
    color: (x, z, y, ny) => { const k = 0.5 + 0.5 * Math.sin(x * 0.05 + Math.sin(z * 0.04) * 2), d = smooth(0.95, 0.8, ny); return [1.02 + k * 0.2 + d * 0.3, 1.02 + d * -0.05, 0.86 - k * 0.12]; },
  },
  wall(w, p, side) { // fences, but not through the mill, and with gates where the tractor comes out
    const M = w.track.main, k = M.len / Math.floor(M.len / 6), mill = w.track.def.hazards.find((h) => h.t === 'sails'), a = mill && M.sAt(mill.at) + mill.ds, shut = p.id || !mill ? [] : [[a - 1, a + 20]];
    if (!p.id) for (const l of w.lanes) if (l.sd === side) {
      const j = Math.round(l.s / k), ends = [(j - 1) * k, (j + 1) * k]; shut.push(ends); w.gates ??= [];
      const off = (s) => M.pos(s, side * (M.val(M.w, s) + M.val(M.sh, s) + 0.9), {}), A = off(ends[0]), B = off(ends[1]);
      for (const [P, Q, way] of [[A, B, side], [B, A, -side]]) { const o = new THREE.Group(), f = makeProp('fence'); f.position.z = 3; o.add(f); o.scale.z = Math.hypot(P.x - Q.x, P.z - Q.z) / 12.4; o.position.set(P.x, P.y - 0.1, P.z); o.rotation.y = o.userData.yaw = Math.atan2(Q.x - P.x, Q.z - P.z); o.userData.way = way; w.scene.add(o); w.gates.push(o); }
      // two worn wheel tracks over the road
      const ruts = canvas(256, 256, (g) => { g.clearRect(0, 0, 256, 256); for (const y of [64, 192]) for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(58,34,18,.42)'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y); g.lineTo(x + 14, y + s * 26); g.lineTo(x + 6, y + s * 26); g.fill(); } } });
      w.patch(M, l.s - 5.4, 10.8, side * (l.W - 8.5), 8.5, new THREE.MeshStandardMaterial({ map: ruts, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { lift: 0.05, nx: 8, ns: 6 });
    }
    w.line(p, side, 0.5, 'fence', 6, { where: (m, sd, s) => (sd > 0 ? m.r : m.l) === 'wall' && !m.gap && !shut.some(([x, y]) => s > x && s < y) });
  },
  dress(w) {
    gantry(w);
    const M = w.track.main, B = w.beside(4, 36, 0), block = (x, z, hx, hz, yaw) => w.taken.push({ x, z, hx, hz, c: Math.cos(yaw), n: Math.sin(yaw) });
    const G = w.beside(17, -7.4, 0); block(G.x, G.z, 15.5, 9.5, G.yaw); block(B.x, B.z, 16, 22, B.yaw);
    const barn = makeProp('barn'); barn.position.set(B.x, B.y - 0.15, B.z); barn.rotation.y = B.yaw; w.scene.add(barn); barnDetails(barn);
    loft(w, barn);
    for (const f of [-13, 0, 13]) w.glow(B.x + Math.sin(B.yaw) * f, B.y + 11.2, B.z + Math.cos(B.yaw) * f, '#ffb35c', 9, B.y + 0.1, 1.1);
    const at = (k, ds, d, name, o = {}) => { const q = w.beside(k, ds, d), sg = Math.sign(d); return w.site(name, q.x, q.z, { yaw: q.yaw + (o.turn ?? 0), out: Math.atan2(-q.tz * sg, q.tx * sg), ...o }); };
    at(19, 4, -31, 'silo', { dy: -1 }); at(19, 20, -34, 'silo', { dy: -1, s: 0.84 });
    at(1, 4, -24, 'coop', { turn: -1.5, s: 1.25 }); at(0, 6, 27, 'coop', { turn: 1.7, s: 1.1 }); at(21, 0, 34, 'water_tower', { s: 1.05, turn: -1.2 }); at(6, 24, 32, 'water_tower', { s: 0.9 });
    at(2, 26, 21, 'scarecrow', { turn: 2.2, s: 1.2 }); at(9, 6, 19, 'scarecrow', { turn: 1.9, s: 1.3 }); at(9, 30, -24, 'scarecrow', { turn: -1.9, s: 1.3 });
    for (const [k, ds, d, s, t] of [[1, 34, -28, 1, 2], [2, 6, -36, 1.1, 1], [13, 20, -30, 1.05, 0.4], [15, 14, 32, 1, 3], [21, 8, -36, 1, 1.8], [7, 30, 34, 1.1, 5]]) at(k, ds, d, 'cow', { s, turn: t });
    for (const [k, ds, d] of [[0, 14, -15.6], [0, 24, -15.4], [0, 34, -15.6], [0, 9, 15.6], [0, 19, 15.4], [22, -14, -15.4]]) { at(k, ds, d, 'hay_square', { turn: 1.57, s: 1.2 }); }
    for (const [k, ds, d, s] of [[2, 30, -18, 1.2], [3, 4, -20, 1], [11, 10, 20, 1.3], [12, 4, 19, 1.1], [18, 10, 24, 1.5], [18, 18, 22, 1.2], [15, 0, -20, 1.2], [4, -4, -17, 1.1], [5, 34, 18, 1.3], [5, 37, 24, 1.1]]) at(k, ds, d, 'hay_round', { turn: w.rnd() * 6, s });
    for (const [k, ds, d] of [[1, 28, 15.8], [4, 2, 16], [22, -4, 15.8], [5, 28, -16], [17, 14, 16]]) { at(k, ds, d, 'crate', { turn: w.rnd() * 2 }); at(k, ds + 4, d * 1.03, 'churn', { turn: 1, s: 1.1 }); }
    // the corn maze around the S bends
    for (let i = 0; i < 230; i++) { const s = M.sAt(7.6) + w.rnd() * (M.sAt(11.4) - M.sAt(7.6)), q = M.pos(s, (w.rnd() < 0.5 ? -1 : 1) * rnd(w, 14, 44)); const o = { yaw: w.rnd() * TAU, s: rnd(w, 1.0, 1.45) }; if (w.free(w.plot('corn', q.x, q.z, o), 0.6)) w.put('corn', q.x, q.z, o); }
    for (let i = 0; i < 64; i++) { const q = M.pos(M.sAt(1.3) + i * 1.9, 15 + (i % 2) * 2.2 + w.rnd()), o = { yaw: q.yaw + Math.PI / 2 + rnd(w, -0.4, 0.4), s: rnd(w, 1.0, 1.4) }; if (w.free(w.plot('sunflower', q.x, q.z, o), 0.6)) w.put('sunflower', q.x, q.z, o); }
    for (let i = 0; i < 40; i++) { const q = M.pos(M.sAt(17.6) + i * 2.4, -(15 + (i % 3) * 2)), o = { yaw: q.yaw - Math.PI / 2 + rnd(w, -0.4, 0.4), s: rnd(w, 1.0, 1.4) }; if (w.free(w.plot('sunflower', q.x, q.z, o), 0.6)) w.put('sunflower', q.x, q.z, o); }
    const corn = (x, z) => x > 160 && z < 88 && z > -60;
    wild(w, 'oak', 46, 9, 100, { s: [0.9, 1.5], skip: corn }); wild(w, 'apple_tree', 24, 7, 60, { skip: corn }); wild(w, 'poplar', 26, 12, 110, { s: [0.9, 1.4], skip: corn }); wild(w, 'bush', 60, 2.2, 40, { s: [0.7, 1.3] });
    wild(w, 'rock', 26, 2.5, 50, { s: [0.5, 1.2] }); wild(w, 'pumpkin', 30, 2, 26, { s: [0.7, 1.3] }); wild(w, 'flowers', 230, 0.7, 22, { s: [0.9, 1.5], sink: 0, soft: true, room: 0.3 });
    railbirds(w, [[0, 6, 1, 36], [0, -20, -1, 60], [21, 10, 1, 20], [12, -16, -1, 24], [4, -12, 1, 9], [19, 0, 1, 24]]);
    const b = makeProp('balloon'); w.scene.add(b); let t = 0; w.tick.push((dt) => { t += dt * 0.05; b.position.set(80 + Math.sin(t) * 90, 62 + Math.sin(t * 3) * 4, 30 + Math.cos(t * 0.8) * 90); b.rotation.y = t * 2; });
  },
};

const kitchen = {
  spectators: true,
  props: ['kitchen', 'farm'], textures: ['cloth', 'wood'], floor: 0, noSky: false,
  sun: { dir: [-0.55, 0.62, 0.42], color: '#ffeed2', power: 4.0 }, hemi: ['#e4f1ff', '#b98a66', 1.1], env: 0.6, rim: { color: '#bfe0ff', power: 0.6, dir: [1, 0.5, -0.6] },
  fog: ['#cfe0d6', 0.0013],
  sky: { top: '#d8e4e6', mid: '#e8ebe2', low: '#c9b79c', ground: '#8a6a50', sunColor: '#fff0cc', sunSize: 0.001, sunPower: 1, glow: 0.35, clouds: 0 },
  look: { exposure: 0.98, bloom: 0.075, rays: 0.4, sat: 1.12, lift: [0.004, 0.006, 0.012], gain: [1.01, 1.0, 0.985], vig: 0.34, tilt: 0.55 },
  surfaces: [{ a: 'cloth', b: 'wood', rag: 0, sharp: 0.05, scaleA: 11, scaleB: 34, trim: '#b8232a', wear: 0, bump: 0.5, rough: 0.95, roughB: 0.42 }, { a: 'wood', b: 'wood', rag: 0, sharp: 0.1, scaleA: 14, scaleB: 14, rough: 0.5, roughB: 0.5, bump: 0.6, wear: 0 }, { a: 'wood', b: 'wood', rag: 0, sharp: 0.1, scaleA: 40, scaleB: 40, rough: 0.24, roughB: 0.24, bump: 0.12, wear: 0, tintA: '#2b2d38', tintB: '#23242e' }],
  mud: '#8a3c0c', oil: '#f0c65a', under: '#8a5a34', ramp: ['#e9b868', '#fff3dc', '#b5622a'],
  batter: 0.35,
  wall(w, p, side) {
    const straw = (w.straw ??= new THREE.MeshStandardMaterial({ map: candy('#ff4b3e', '#fff6ea'), roughness: 0.28 })), thin = (w.straw2 ??= new THREE.MeshStandardMaterial({ map: candy('#ffc52e', '#fff6ea'), roughness: 0.28 })), is = (m, s) => (s > 0 ? m.r : m.l) === 'wall' && !m.gap;
    w.extrude(p, side, 0.62, tube(0.62), straw, { step: 1, uvS: 1 / 3, where: (m, s) => is(m, s) && m.surf === 0 });
    w.extrude(p, side, -0.1, tube(0.34, 8), thin, { step: 1, uvS: 1 / 2, where: (m, s) => is(m, s) && m.surf === 1 });
    w.extrude(p, side, -0.15, tube(0.16, 6), thin, { step: 1.5, uvS: 1 / 1.4, where: (m, s) => (s > 0 ? m.r : m.l) === 'fall' && !m.gap && m.surf === 1 });
    // streaky bacon marks out the way through the pan
    const rasher = (w.rasher ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34 })), tone = ['#8c1f18', '#c63c28', '#f7d6b4', '#d14a30', '#a8261c', '#f3c7a0', '#8c1f18'].map((c) => new THREE.Color(c));
    w.extrude(p, side, 0.1, [[0, 0], [-0.04, 0.45], [0, 0.85], [0.04, 1.25], [0.32, 1.3], [0.36, 0.7], [0.34, 0]], rasher, { step: 0.7, wave: 0.5, wob: 0.12, color: (s, j) => { const c = tone[j]; return [c.r, c.g, c.b]; }, where: (m, s) => is(m, s) && !!m.bare });
  },
  dress(w, tex) {
    gantry(w);
    const M = w.track.main, x0 = -10, x1 = 214, z0 = -152, z1 = 152, TX = (x0 + x1) / 2, TZ = (z0 + z1) / 2;
    // the table: rounded corners and a turned edge
    const plan = new THREE.Shape(), hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, R0 = 20; plan.moveTo(-hx + R0, -hz); plan.lineTo(hx - R0, -hz); plan.quadraticCurveTo(hx, -hz, hx, -hz + R0); plan.lineTo(hx, hz - R0); plan.quadraticCurveTo(hx, hz, hx - R0, hz); plan.lineTo(-hx + R0, hz); plan.quadraticCurveTo(-hx, hz, -hx, hz - R0); plan.lineTo(-hx, -hz + R0); plan.quadraticCurveTo(-hx, -hz, -hx + R0, -hz);
    const top = new THREE.ShapeGeometry(plan, 12).rotateX(-Math.PI / 2), n = top.attributes.position.count;
    top.setAttribute('aEdge', new THREE.Float32BufferAttribute(new Float32Array(n).fill(9), 1)); top.setAttribute('aRoad', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); top.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const table = new THREE.Mesh(top, w.surfaces[0]); table.name = 'floor'; table.position.set(TX, -0.12, TZ); table.receiveShadow = true; w.statics.add(table);
    const wood = new THREE.MeshStandardMaterial({ map: tex.wood.clone(), normalMap: tex.wood_n, color: '#d9a06a', roughness: 0.5 }), slabWood = wood.clone(); wood.map.repeat.set(1, 1); slabWood.map = tex.wood.clone(); slabWood.map.repeat.set(1 / 34, 1 / 34); slabWood.normalMap = null;
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(plan, { depth: 5.4, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.9, bevelSegments: 5, curveSegments: 12 }).rotateX(-Math.PI / 2), slabWood); slab.name = 'table'; slab.position.set(TX, -0.14 - 6.3, TZ); slab.receiveShadow = true; w.statics.add(slab);
    for (const x of [x0 + 18, x1 - 18]) for (const z of [z0 + 18, z1 - 18]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(7, 4.5, 140, 16), wood); l.name = 'table'; l.position.set(x, -76.5, z); w.statics.add(l); }
    // the room: big soft shapes, always a little out of focus
    const wallM = new THREE.MeshStandardMaterial({ map: tiles(), roughness: 0.55 }), floorT = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.5, map: checker('#f2e2c8', '#c9785a', 14) });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), floorT); floor.name = 'room'; floor.position.set(TX, -146, TZ); w.statics.add(floor);
    const R = 330;
    for (const [x, z, ry] of [[TX, TZ + R, Math.PI], [TX, TZ - R, 0], [TX + R, TZ, -Math.PI / 2], [TX - R, TZ, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1200, 560), wallM); m.name = 'room'; m.position.set(x, 90, z); m.rotation.y = ry; w.statics.add(m); }
    for (let i = 0; i < 6; i++) { const c = makeProp('cabinet', { shadow: false }); c.scale.setScalar(3.4); c.position.set(TX - 330 + i * 137, -146, TZ - R + 40); w.scene.add(c); const d = makeProp('cabinet', { shadow: false }); d.scale.set(3.4, 2.4, 2); d.position.set(TX - 330 + i * 137, 160, TZ - R + 24); w.scene.add(d); }
    for (let i = 0; i < 5; i++) { const c = makeProp('cabinet', { shadow: false }); c.scale.setScalar(3.4); c.rotation.y = -Math.PI / 2; c.position.set(TX + R - 40, -146, TZ - 280 + i * 137); w.scene.add(c); }
    for (const z of [-90, 110]) { const v = makeProp('window', { shadow: false }); v.scale.setScalar(2.7); v.rotation.y = Math.PI / 2; v.position.set(TX - R + 6, 80, TZ + z); w.scene.add(v); }
    const vb = makeProp('window', { shadow: false }); vb.scale.setScalar(2.7); vb.rotation.y = Math.PI; vb.position.set(TX + 20, 90, TZ + R - 6); w.scene.add(vb);

    // everything on the table keeps to the table, off the road and out of its neighbour
    w.bounds = [x0 + 1.5, x1 - 1.5, z0 + 1.5, z1 - 1.5];
    const block = (x, z, hx, hz, yaw = 0) => w.taken.push({ x, z, hx, hz, c: Math.cos(yaw), n: Math.sin(yaw) });
    railbirds(w, [[0, 4, -1, 26, 2], [23, 12, -1, 22, 2], [4, 2, 1, 14, 2], [19, 6, 1, 18, 2]]);
    for (const [k, ds, side, len] of [[0, 4, -1, 26], [23, 12, -1, 22], [4, 2, 1, 14], [19, 6, 1, 18]]) for (let a = 1; a < len; a += 4) { const s = M.wrap(M.sAt(k) + ds + a), q = M.pos(s, side * (M.val(M.w, s) + M.val(M.sh, s) + 3)); block(q.x, q.z, 2.2, 2.2, q.yaw); }

    // Leave room for the chefs and the backswing of their elbows.
    for (const hazard of w.track.def.hazards.filter((h) => h.kind === 'fork')) {
      const q = w.beside(hazard.at, hazard.ds, CHEF_LANE);
      block(q.x, q.z, 8, 10, q.yaw);
    }

    // the frying pan, on a cork mat
    const PX = 168, PZ = 33, K = 1.3, pan = makeProp('pan'); pan.position.set(PX, 0.3, PZ); pan.scale.set(K, 0.5, K); w.scene.add(pan); block(PX, PZ, 37, 37);
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(35, 35.4, 0.34, 72), new THREE.MeshStandardMaterial({ map: cork(), roughness: 0.95 })); mat.name = 'table'; mat.position.set(PX, 0.03, PZ); mat.receiveShadow = true; w.statics.add(mat);
    const iron = new THREE.Mesh(new THREE.CircleGeometry(29.6, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: skillet(), roughness: 0.36, envMapIntensity: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); iron.name = 'pan'; iron.position.set(PX, 0.355, PZ); iron.receiveShadow = true; w.statics.add(iron);
    const h = makeProp('pan_handle'); h.position.set(PX + 34.2, -1.1, PZ); h.rotation.y = Math.PI / 2; h.scale.setScalar(1.15); w.scene.add(h); block(PX + 45, PZ, 12, 4);
    for (const [x, z, yaw] of [[-24, 9, 0.2], [-22.5, -8, -0.35], [23, 10, -0.2], [22.5, -9, 0.4]]) w.put('bacon', PX + x, PZ + z, { y: 0.35, yaw, s: 0.62 });
    for (const [x, z, s] of [[-19, 1, 0.55], [22, 0.5, 0.6], [-14, 21, 0.45], [18, -19, 0.42]]) w.put('fried_egg_big', PX + x, PZ + z, { y: 0.55, yaw: x, s });

    // cookery books carry the climb: each pile is cut to the height of the road above it
    const pile = (s, turn = 0) => {
      let low = 1e9; for (let e = -13; e <= 13; e += 2) low = Math.min(low, M.val(M.y, clampS(s + e)));
      const q = M.pos(s, 0), top2 = low - 1.62 + 0.12, n2 = Math.max(1, Math.round(top2 / 3.05)), sy = top2 / (n2 * 3.05);
      for (let i = 0; i < n2; i++) w.put('book', q.x, q.z, { y: -0.12 + i * 3.05 * sy, yaw: q.yaw + turn + (i < n2 - 1 ? Math.sin(i * 5 + s) * 0.1 : 0) + (i % 2) * Math.PI, sy, sx: 1.12, color: BOOKS[Math.floor(s + i * 2) % BOOKS.length] });
      block(q.x, q.z, 11.5, 13.5, q.yaw);
    }, a5 = M.sAt(5), a7 = M.sAt(7), clampS = (s) => Math.min(a7 - 0.5, Math.max(a5, s));
    for (const f of [0.17, 0.5, 0.815]) pile(a5 + (a7 - a5) * f);

    const at = (k, ds, d, name, o = {}) => { const q = w.beside(k, ds, d), sg = Math.sign(d); return w.site(name, q.x, q.z, { yaw: q.yaw + (o.turn ?? 0), y: -0.12, out: Math.atan2(-q.tz * sg, q.tx * sg), ...o }); };
    // hot things come on a plate
    const china = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, envMapIntensity: 1.1 }), plateG = plate();
    const serve = (k, ds, d, name, s, r, o = {}) => { const q = w.beside(k, ds, d), sg = Math.sign(d), out = Math.atan2(-q.tz * sg, q.tx * sg); for (let e = 0; e < 16; e++) { const x = q.x + Math.sin(out) * e, z = q.z + Math.cos(out) * e, p = { x, z, hx: r, hz: r, c: 1, n: 0 }; if (!w.free(p, 0.8)) continue; w.taken.push(p); const m = new THREE.Mesh(plateG, china); m.name = 'plate'; m.position.set(x, -0.12, z); m.scale.set(r, 1, r); m.castShadow = m.receiveShadow = true; w.statics.add(m); w.put(name, x, z, { y: 0.28, yaw: q.yaw + (o.turn ?? 0), s }); return; } };
    { const c = w.track.branches[0].path; const q = c.pos(c.len * 0.5); w.site('milk', q.x - 28, q.z - 1, { y: 3.4, yaw: Math.PI / 2, pitch: 1.5, s: 1, gap: 0.8, reach: 8 }); }
    serve(14, 6, 26, 'pancakes', 1.5, 14); serve(20, 10, -24, 'pancakes', 1.4, 13); serve(18, 16, 22, 'donut', 1.6, 10, { turn: 1 }); serve(16, 12, 24, 'donut', 1.4, 9); serve(2, 30, -26, 'donut', 1.5, 10);
    at(0, 38, -19, 'cereal', { turn: -2.1, s: 1.15 }); at(0, 60, -20, 'milk', { turn: -1.9, s: 1.2 }); at(1, 26, 17, 'mug', { turn: 0.6, s: 1.3 }); at(2, 26, 20, 'toaster', { turn: 1.2, s: 1.3 }); at(3, 22, 18, 'jam', { turn: 2, s: 1.4 }); at(4, 20, 18, 'orange', { s: 1.6 }); at(4, 34, 22, 'orange', { s: 1.4 });
    at(3, 10, -22, 'syrup', { turn: 0.5, s: 1.3 }); at(4, 14, -18, 'shaker', { s: 1.5 }); at(4, 24, -22, 'shaker', { s: 1.4, turn: 1 }); at(13, 6, 26, 'teapot', { turn: 1.6, s: 1.5 }); at(15, 20, 22, 'mug', { turn: 3, s: 1.2 }); at(15, 4, -20, 'toaster', { turn: 1.4, s: 1.1 });
    at(16, 14, 22, 'carton', { turn: 0.1, s: 1.15 }); at(21, 24, 18, 'syrup', { s: 1.2, turn: 2 }); at(22, 24, -26, 'cereal', { turn: -2.0, s: 1.1 }); at(23, 40, -22, 'teapot', { turn: 1, s: 1.3 }); at(24, 14, -18, 'shaker', { s: 1.3 });
    at(5, 14, 26, 'whisk', { s: 1.7, turn: 0.4 }); at(12, 6, -24, 'carton', { turn: 1.2, s: 1.3 });
    for (const [n2, x, z, yaw, s, o] of [['carton', 66, 84, 1.3, 1.4], ['fork', 60, 58, 0.6, 2.2], ['spoon', 72, 52, 0.6, 2.2], ['toast', 92, 74, 0.7, 2.1, { pitch: 1.5, y: 0.7 }], ['toast', 50, 24, 2.6, 1.7, { pitch: 1.5, y: 0.6 }], ['mug', 96, 30, 0.4, 1.4], ['orange', 112, 46, 0, 1.5], ['jam', 34, 56, 1, 1.4], ['book', 122, 14, 0.5, 1], ['fork', 34, -90, 0.3, 1.8], ['shaker', 70, -106, 0, 1.4], ['toast', 178, -60, 0.9, 1.9, { pitch: 1.5, y: 0.65 }], ['cereal', 190, -86, -2.2, 1.2], ['milk', 172, -96, -2.4, 1.2], ['spoon', 152, -64, 1.2, 2.2], ['orange', 150, -118, 0, 1.5], ['rolling_pin', 186, 112, 0.5, 1.4, { y: 3.3 }]]) w.site(n2, x, z, { y: -0.12, yaw, s, reach: 20, ...o });

    // spilt milk under the shortcut, with sugar-cube piers holding up the planks
    const S = w.track.branches[0].path, c = S.pos(S.len * 0.5), pool = new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), pp = pool.attributes.position; for (let i = 1; i < pp.count; i++) { const a = Math.atan2(pp.getZ(i), pp.getX(i)), k = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5) + 0.035 * Math.sin(a * 9 + 2); pp.setXYZ(i, pp.getX(i) * k, 0, pp.getZ(i) * k); }
    const milk = new THREE.Mesh(pool, waterMaterial('#ffffff', { deep: '#e6ecf4', rough: 0.12, scale: 0.35 })); milk.name = 'water'; milk.scale.set(16.5, 1, 20); milk.position.set(c.x - 5, -0.04, c.z + 3); milk.renderOrder = 1; milk.receiveShadow = true; w.statics.add(milk);
    for (let s = 4; s < S.len; s += 5.2) { const m = S.metaAt(s); if (!m.bridge || m.gap) continue; const q = S.pos(s, 0), H = q.y - 1.5 + 0.1; if (H < 0.9 || w.near(q.x, q.z).e > 0) continue; for (const d of [-1.9, 1.9]) { const e = S.pos(s, d), n2 = Math.max(1, Math.round(H / 2)); for (let i = 0; i < n2; i++) w.put('sugar', e.x, e.z, { y: -0.1 + (i * H) / n2, yaw: q.yaw + Math.sin(i * 3 + s) * 0.14, sy: H / n2 / 2.2, s: 1 }); } }
    // crumbs of breakfast in whatever room is left
    for (let i = 0, t = 0; i < 44 && t < 400; t++) { const q = M.pos(w.rnd() * M.len, (w.rnd() < 0.5 ? -1 : 1) * rnd(w, 14, 46)), k = i % 6; if (Math.hypot(q.x - (c.x - 5), q.z - (c.z + 3)) < 23) continue; if (w.site(['sugar', 'sugar', 'orange', 'sugar', 'toast', 'donut'][k], q.x, q.z, { yaw: w.rnd() * 6, y: k === 4 ? 0.35 : -0.12, pitch: k === 4 ? 1.5 : 0, s: rnd(w, 0.8, 1.25), gap: 1.6, reach: 2 })) i++; }
    kitchenLabels(w);
    breakfast(w);
    w.waterY = 0;
  },
};

const forest = {
  spectators: true,
  props: ['forest', 'farm'], textures: ['soil', 'moss', 'wood'],
  sun: { dir: [-0.45, 0.62, -0.5], color: '#a9c0ff', power: 2.7, shadow: 0.9 }, hemi: ['#6d78c8', '#3b2f52', 1.35], env: 0.75, rim: { color: '#ff9ad0', power: 0.55, dir: [1, 0.35, 0.6] },
  fog: ['#3a3a78', 0.0075],
  sky: { top: '#11153f', mid: '#40408f', low: '#8a66b4', ground: '#2a2450', sunColor: '#cfdcff', sunSize: 0.075, sunPower: 2.6, moon: true, glow: 0.8, clouds: 0.42, cloudLight: '#8d8fd8', cloudDark: '#2a2a62', stars: 1.4 },
  look: { exposure: 1.42, bloom: 0.13, rays: 0.5, sat: 1.12, lift: [0.012, 0.012, 0.035], gain: [0.98, 1.0, 1.05], vig: 0.5 },
  surfaces: [{ a: 'soil', b: 'moss', rag: 1.9, sharp: 0.6, scaleA: 10, scaleB: 9, bump: 1.0, tintA: '#d9c8e6' }, { a: 'wood', b: 'wood', rag: 0, sharp: 0.1, scaleA: 9, scaleB: 9, tintA: '#9d86a8', tintB: '#8d7698', wear: 0 }],
  mud: '#2a1f3a', water: ['#3f8f9c', { deep: '#142f4a' }], under: '#3a2c40', ramp: ['#7a5a68', '#bffcf0', '#4fe8d0'],
  grass: { root: '#1c3a40', tip: '#7fc09a', count: 24000, h: 0.95 },
  terrain: {
    flat: 4, blend: 32,
    base: (x, z) => { const r = Math.hypot(x + 65, z - 2); return 2 + hill(x, z, 0.03, 3.6, 2) + hill(x, z, 0.07, 1.3, 1) + smooth(140, 330, r) * (30 + hill(x, z, 0.013, 18, 1)); },
    dips: [{ x: -66, z: -14, r: 15, y: -13, water: -8.5, sx: 1.1, sz: 3.2 }, { x: -103, z: 106, r: 19, y: -4.5, water: 0.6, sz: 1.2 }],
    color: (x, z, y, ny) => { const d = smooth(0.92, 0.72, ny), k = 0.5 + 0.5 * Math.sin(x * 0.06 + z * 0.05); return [0.95 + d * 0.5 + k * 0.1, 1.0, 1.02 + d * 0.3]; },
  },
  wall(w, p, side) {
    const bark = (w.bark ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })), a = new THREE.Color('#5a4250'), b = new THREE.Color('#5d8f6a');
    w.extrude(p, side, 0.75, tube(0.85), bark, { step: 2, wob: 0.13, color: (s, j) => { const k = Math.max(0, Math.sin((j / 8) * Math.PI) * 1.4 - 0.55 + Math.sin(s * 0.5) * 0.35), c = a.clone().multiplyScalar(0.7 + 0.35 * ((Math.floor(s / 9) % 3) / 2)).lerp(b, Math.min(1, Math.max(0, k))); return [c.r, c.g, c.b]; } });
    w.extrude(p, side, -0.2, tube(0.22, 6), bark, { step: 2, color: () => [0.62, 0.42, 0.3], where: (m, s) => (s > 0 ? m.r : m.l) === 'fall' && !m.gap });
  },
  dress(w) {
    gantry(w);
    const M = w.track.main;
    const L = w.beside(6, -10, 0), log = makeProp('log_tunnel'); log.position.set(L.x, L.y - 0.5, L.z); log.rotation.y = L.yaw; w.scene.add(log); forestDetails(log); w.taken.push({ x: L.x, z: L.z, hx: 14, hz: 19, c: Math.cos(L.yaw), n: Math.sin(L.yaw) });
    for (const f of [-11, 0, 11]) w.glow(L.x + Math.sin(L.yaw) * f + 8, L.y + 9, L.z + Math.cos(L.yaw) * f, '#4fe8d0', 8, L.y + 0.1, 0.8);
    const lamp = (k, ds, side) => { const q = w.beside(k, ds, side * (M.val(M.w, M.sAt(k) + ds) + M.val(M.sh, M.sAt(k) + ds) + 1.9)), y = w.height(q.x, q.z), yaw = q.yaw + (side > 0 ? 0 : Math.PI), post = { x: q.x, z: q.z, hx: 0.7, hz: 0.7, c: 1, n: 0 }; if (!w.free(post, 0.6)) return; w.taken.push(post); w.put('lantern', q.x, q.z, { y, yaw, s: 1.35 });
      const lx = q.x + Math.cos(yaw) * 3.2, lz = q.z - Math.sin(yaw) * 3.2; w.glow(lx, y + 10.2, lz, '#ffa040', 13, q.y + 0.05, 1.35); };
    for (let i = 0; i < 22; i++) { const k = [0, 0, 1, 1, 2, 3, 4, 5, 7, 7, 11, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20][i], ds = [8, 36, 10, 38, 20, 16, 24, 20, 12, 34, 22, 26, 20, 24, 20, 6, 14, 22, 8, 32, 10, 28][i]; lamp(k, ds, i % 2 ? 1 : -1); }
    const shroom = (name, n, gap, far, s, c) => { for (let i = 0, t = 0; i < n && t < n * 12; t++) { const q = M.pos(w.rnd() * M.len, (w.rnd() < 0.5 ? -1 : 1) * rnd(w, 12, far)); if (w.near(q.x, q.z).e < gap) continue; const y = w.height(q.x, q.z), k = rnd(w, ...s), plot = w.plot(name, q.x, q.z, { s: k }); if (!w.free(plot, name === 'shroom' ? 0.6 : 0.3)) continue; if (name === 'shroom') w.taken.push(plot); if (y < 0.8 && name === 'shroom') continue; w.put(name, q.x, q.z, { y: y - 0.1, yaw: w.rnd() * TAU, s: k }); if (name === 'shroom' && i % 2 === 0) w.glow(q.x, y + 3 * k, q.z, c, 9 * k, y, 0.42); i++; } };
    shroom('shroom', 46, 2.6, 34, [0.6, 1.9], '#58f5dc'); shroom('shroom_small', 130, 0.8, 26, [0.7, 1.6]);
    wild(w, 'gnarl', 48, 8, 60, { s: [0.9, 1.5], sink: 0.4 }); wild(w, 'pine', 105, 9, 110, { s: [0.8, 1.5], sink: 0.4 }); wild(w, 'boulder', 44, 3.6, 48, { s: [0.5, 1.4], sink: 0.4 }); wild(w, 'fern', 170, 0.9, 26, { s: [0.7, 1.4], sink: 0, soft: true, room: 0.2 }); wild(w, 'jack', 16, 2.6, 20, { s: [0.7, 1.2] });
    for (let i = 0; i < 26; i++) { const q = w.beside(4, -8 + i * 2.6, (i % 2 ? 1 : -1) * rnd(w, 14, 26)); const o = { yaw: q.yaw + Math.PI + rnd(w, -0.4, 0.4), s: rnd(w, 0.9, 1.4) }, plot = w.plot('grave', q.x, q.z, o); if (w.free(plot, 0.7)) { w.taken.push(plot); w.put('grave', q.x, q.z, o); } }
    for (const [k, ds, d, y] of [[1, 20, 13, 3.6], [12, 12, -13, 3.6], [15, 30, 14, 3.4], [19, 20, -13, 3.6]]) { const q = w.beside(k, ds, d), sg = Math.sign(d), o = w.site('boulder', q.x, q.z, { yaw: q.yaw, s: 0.95, out: Math.atan2(-q.tz * sg, q.tx * sg) }); if (o) w.put('owl', o.x, o.z, { yaw: q.yaw + (d > 0 ? Math.PI / 2 : -Math.PI / 2) + 2.6, dy: y, s: 1.1 }); }
    moths(w, log);
    // Pairs of eyes retreat as you approach, then peek out again.
    const eyeM = new THREE.SpriteMaterial({ map: eyes(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: new THREE.Color('#ffd84a').multiplyScalar(1.7) }), list = [];
    for (let i = 0; i < 44; i++) { const q = M.pos(w.rnd() * M.len, (w.rnd() < 0.5 ? -1 : 1) * rnd(w, 20, 44)); if (w.near(q.x, q.z).e < 7) continue; const s = new THREE.Sprite(eyeM); s.position.set(q.x, w.height(q.x, q.z) + rnd(w, 1.6, 5), q.z); s.scale.set(1.9, 0.95, 1); w.scene.add(s); list.push([s, w.rnd() * 9]); }
    let t = 0;
    w.tick.push(dt => {
      t += dt;
      for (const [s, p] of list) {
        const b = (t*0.6 + p) % 5;
        let near = 30*30;
        for (const r of w.race?.racers ?? []) {
          if (r.human !== null) near = Math.min(near, (s.position.x-r.x)**2 + (s.position.z-r.z)**2);
        }
        const open = smooth(16**2, 30**2, near)*smooth(0.06, 0.18, b)*smooth(4.02, 3.85, b);
        s.visible = open > 0.01;
        s.scale.y = 0.95*open;
      }
    });
    w.fireflies = true; w.waterY = -8.5;
    railbirds(w, [[0, 6, 1, 24, 1], [20, 6, -1, 26, 1]]);
  },
};

const stadium = {
  spectators: true,
  props: ['stadium', 'farm'], textures: ['clay', 'grass', 'stone'],
  sun: { dir: [0.35, 0.86, -0.32], color: '#fff4e2', power: 4.4, shadow: 0.84 }, hemi: ['#ded8f2', '#b27a60', 1.35], env: 0.5, rim: { color: '#ff9ac0', power: 0.7, dir: [-1, 0.4, 0.8] },
  fog: ['#6a4a92', 0.0016],
  sky: { top: '#17123f', mid: '#7a4198', low: '#ffa078', ground: '#7a3f86', sunColor: '#ffb27a', sunSize: 0.001, sunPower: 1, glow: 0.2, clouds: 0.5, cloudLight: '#ff9a86', cloudDark: '#4a2f78', stars: 1.2 },
  look: { exposure: 1.04, bloom: 0.115, rays: 0, sat: 1.13, lift: [0.010, 0.004, 0.024], gain: [1.02, 1.0, 0.99], vig: 0.42 },
  surfaces: [{ a: 'clay', b: 'grass', rag: 0.5, sharp: 0.18, scaleA: 9, scaleB: 8, lines: '#fff6e6', wear: 0.1 }, { a: 'stone', b: 'stone', rag: 0, sharp: 0.2, scaleA: 17, scaleB: 17, lines: '#ffd25a', wear: 0.06, rough: 0.75, roughB: 0.75, tintA: '#fff0dc', tintB: '#fff0dc' }],
  under: '#4a3f70', ramp: ['#7a5fc0', '#fff3dc', '#ffc53a'], shadowR: 64, batter: 0.9,
  wall(w, p, side) {
    const m = (w.board ??= new THREE.MeshStandardMaterial({ map: boards(), roughness: 0.6 })), st = (w.para ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    w.extrude(p, side, 0.2, [[0, 0], [0, 1.7], [0.45, 1.7], [0.45, -0.3]], m, { step: 2, uvS: 1 / 12, where: (q, s) => (s > 0 ? q.r : q.l) === 'wall' && !q.gap && q.surf === 0 });
    w.extrude(p, side, 0.2, [[0, -0.2], [0, 1.25], [-0.12, 1.3], [-0.12, 1.65], [0.8, 1.65], [0.8, 1.3], [0.7, 1.25], [0.7, -1.4]], st, { step: 2, color: stripes(4, '#e2d8f2', '#c4b2e6'), where: (q, s) => (s > 0 ? q.r : q.l) === 'wall' && !q.gap && q.surf === 1 });
    w.extrude(p, side, -0.25, [[-0.25, 0], [-0.2, 0.3], [0.2, 0.3], [0.25, -0.2]], (w.kerb ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.0 })), { step: 1.5, color: stripes(3, '#ff4a5a', '#fff6ea'), where: (q, s) => (s > 0 ? q.r : q.l) === 'fall' && !q.gap });
  },
  dress(w, tex) {
    gantry(w);
    const M = w.track.main, CX = 34, CZ = 22, RX = 129, RZ = 133, spots = [];
    const block = (x, z, hx, hz, yaw = 0) => w.taken.push({ x, z, hx, hz, c: Math.cos(yaw), n: Math.sin(yaw) });
    // Aim the scoreboard at the home straight, clear of the rooster's tail.
    const screenX = 29.5, screenZ = 78.5, screenYaw = Math.PI + 0.42;
    const statueX = 42, statueZ = 47;
    block(statueX, statueZ, 10, 13); block(30, -26, 8, 8); block(screenX, screenZ, 15, 2.5, screenYaw);
    // the arena floor is a floating island
    const g = new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), n = g.attributes.position.count; g.scale(RX, 1, RZ);
    g.setAttribute('aEdge', new THREE.Float32BufferAttribute(new Float32Array(n).fill(9), 1)); g.setAttribute('aRoad', new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(99), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const fl = new THREE.Mesh(g, w.surfaces[0]); fl.name = 'floor'; fl.position.set(CX, -0.35, CZ); fl.receiveShadow = true; w.statics.add(fl);
    const rock = new THREE.CylinderGeometry(RX + 0.5, 42, 74, 72, 9, true), P = rock.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), k = y > 34 ? 1 : 0.93 + 0.07 * Math.sin(a * 9 + y * 0.12) + 0.05 * Math.sin(a * 23 + y * 0.3); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k * 1.03); } rock.computeVertexNormals();
    const rk = new THREE.Mesh(rock, new THREE.MeshStandardMaterial({ map: tex.stone, normalMap: tex.stone_n, color: '#8a76b8', roughness: 0.95 })); tex.stone.repeat.set(1, 1); rk.position.set(CX, -37.4, CZ); w.statics.add(rk);
    // terraces: along both straights, round the ends, and anywhere else there's room
    const stand = (x, z, yaw, y = -0.4, s = 1) => {
      w.put('stand', x, z, { y, yaw, s });
      // Keep the feet, wings and contact shadows within each 24 x 3 step.
      for (let r = 0; r < 8; r++) for (let i = 0; i < 15; i++) {
        if (w.rnd() < 0.16) continue;
        const lx = ((i - 7) * 1.55 + (w.rnd() - 0.5) * 0.16) * s;
        const lz = (-2 - r * 3 + (w.rnd() - 0.5) * 0.58) * s;
        spots.push([x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, y + (4.4 + r * 2) * s, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, yaw]);
      }
    };
    const taken = [];
    const tryStand = (s, side) => {
      const W = M.val(M.w, s) + M.val(M.sh, s), q = M.pos(s, side * (W + 2.3)), yaw = q.yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2), bx = -Math.sin(yaw), bz = -Math.cos(yaw);
      if (M.val(M.y, s) > 2.4 ) return; const full = { x: q.x + bx * 13.6, z: q.z + bz * 13.6, hx: 12, hz: 15.4, c: Math.cos(yaw), n: Math.sin(yaw) }; if (!w.free(full, 0.35)) return;
      for (const [a, b] of [[-11, 4], [0, 4], [11, 4], [-11, 16], [11, 16], [-11, 30], [0, 30], [11, 30]]) { const x = q.x + bx * b + Math.cos(yaw) * a, z = q.z + bz * b - Math.sin(yaw) * a; if (w.near(x, z).e < 0.4) return; if (Math.hypot((x - CX) / RX, (z - CZ) / RZ) > 0.985) return; }
      const c = [q.x + bx * 14, q.z + bz * 14]; if (taken.some((t) => Math.hypot(t[0] - c[0], t[1] - c[1]) < 25)) return; taken.push(c); w.taken.push(full); stand(q.x, q.z, yaw);
    };
    for (let s = 0; s < M.len; s += 6) for (const side of [1, -1]) tryStand(s, side);
    // the outer ring of terraces stands on the island edge, looking in
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, x = CX + Math.cos(a) * 88, z = CZ + Math.sin(a) * 92; let ok = !taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 25); for (const [p, q] of [[-12, 0], [0, 0], [12, 0], [-12, -29], [0, -29], [12, -29], [0, -15], [-12, -15], [12, -15]]) { const yaw = Math.atan2(CX - x, CZ - z), X = x + Math.cos(yaw) * p + Math.sin(yaw) * q, Z = z - Math.sin(yaw) * p + Math.cos(yaw) * q; if (w.near(X, Z).e < 1.5) ok = false; } if (ok) { taken.push([x, z]); stand(x, z, Math.atan2(CX - x, CZ - z)); } }
    w.crowd(spots);
    // columns hold up the high road; off the island they go all the way down into the clouds
    const DEEP = -86, column = (x, z, y0, y1, yaw, k) => { const n = Math.max(1, Math.round((y1 - y0) / 30)), H = (y1 - y0) / n; for (let i = 0; i < n; i++) w.put('pillar', x, z, { y: y0 + i * H, yaw, sy: H / 23.2, s: 1, sx: k, sz: k }); }, ashore = (x, z) => Math.hypot((x - CX) / (RX - 3), (z - CZ) / (RZ - 3)) < 1;
    for (const p of w.track.paths) for (let s = 8; s < p.len; s += 26) { const m = p.metaAt(s); if (!m.bridge || m.gap) continue; const q = p.pos(s, 0); if (q.y < 5) continue; if (p.id) { const u = M.find(q.x, q.z, {}); if (Math.abs(u.d) < M.val(M.w, u.s) + 4) continue; } const foot = ashore(q.x, q.z) ? -0.4 : DEEP; column(q.x, q.z, foot, q.y - 1.4, q.yaw, p.id ? 0.7 : 1.2); }
    for (const [k, ds, d] of [[0, 20, -50], [2, 10, 30], [5, 0, 34], [9, 10, -30], [12, 20, -32], [15, 0, -30], [19, 0, 40]]) {
      let q = w.beside(k, ds, d); if (w.near(q.x, q.z).e < 4) continue; const yaw = Math.atan2(CX - q.x, CZ - q.z);
      if (ashore(q.x, q.z)) { q = w.site('floodlight', q.x, q.z, { y: -0.4, yaw, s: 1.15, reach: 20 }); if (!q) continue; } else { w.put('floodlight', q.x, q.z, { y: -0.4, yaw, s: 1.15 }); column(q.x, q.z, DEEP, -0.4, yaw, 1.35); }
      w.glow(q.x + Math.sin(yaw) * 3, 57, q.z + Math.cos(yaw) * 3, '#fff0cf', 46, null, 0.9);
    }
    const s1 = makeProp('rooster_statue'); s1.position.set(statueX, -0.4, statueZ); s1.rotation.y = Math.PI; s1.scale.setScalar(1.5); w.scene.add(s1); w.glow(statueX, 26, statueZ, '#ffc860', 50, 0, 0.35);
    stadiumDetails(w, s1);
    const tr = makeProp('trophy'); tr.scale.setScalar(4.5); tr.position.set(30, -0.4, -26); w.scene.add(tr); w.tick.push((dt) => { tr.rotation.y += dt * 0.5; });
    const sc = makeProp('bigscreen'); sc.position.set(screenX, 25.4, screenZ); sc.rotation.y = screenYaw; w.scene.add(sc);
    const show = canvas(1024, 540, (g) => { const v = g.createRadialGradient(512, 300, 60, 512, 270, 620); v.addColorStop(0, '#ff8a4a'); v.addColorStop(0.5, '#b8285e'); v.addColorStop(1, '#2c1450'); g.fillStyle = v; g.fillRect(0, 0, 1024, 540); g.save(); g.translate(512, 330); for (let i = 0; i < 20; i++) { g.rotate(Math.PI / 10); g.fillStyle = 'rgba(255,220,130,.13)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-50, -760); g.lineTo(50, -760); g.fill(); } g.restore(); const e = g.createRadialGradient(480, 320, 10, 512, 350, 150); e.addColorStop(0, '#fff6cf'); e.addColorStop(0.4, '#ffd044'); e.addColorStop(1, '#d9851a'); g.fillStyle = e; g.beginPath(); g.ellipse(512, 372, 96, 126, 0, 0, 7); g.fill(); g.textAlign = 'center'; g.font = '104px "Bowlby One", sans-serif'; g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#2c1450'; g.strokeText('GO CHICKEN!', 512, 168, 960); g.fillStyle = '#fff3dc'; g.fillText('GO CHICKEN!', 512, 168, 960); g.fillStyle = 'rgba(20,8,40,.22)'; for (let y = 0; y < 540; y += 6) g.fillRect(0, y, 1024, 2); });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(27.6, 14.6), new THREE.MeshBasicMaterial({ map: show })); face.position.z = 1.34; sc.add(face);
    scoreScreen(w, show);
    for (const [k, ds, d] of [[1, 20, 16], [1, 20, -16], [8, 20, 11], [9, 30, -11], [13, 0, 11.6], [14, 20, 11.6], [18, 20, 15]]) { const q = w.beside(k, ds, d); if (w.near(q.x, q.z).e < 1.6 || (q.y < 5 && !w.free(w.plot('brazier', q.x, q.z), 0.5))) continue; const by = q.y > 5 ? q.y - 0.4 : -0.4; w.put('brazier', q.x, q.z, { y: by }); if (by > 1) column(q.x, q.z, ashore(q.x, q.z) ? -0.4 : DEEP, by, q.yaw, 0.85); w.glow(q.x, q.y + 10.4, q.z, '#ff8a30', 20, null, 1.1); }
    // somewhere to aim for after the big jump
    const bull = canvas(512, 512, (g) => { g.clearRect(0, 0, 512, 512); for (const [r, c] of [[250, '#fff6e6'], [205, '#d8324a'], [150, '#fff6e6'], [95, '#d8324a'], [42, '#ffd25a']]) { g.fillStyle = c; g.beginPath(); g.arc(256, 256, r, 0, 7); g.fill(); } });
    w.patch(M, M.sAt(18) + 1, 17, 0, 8.5, new THREE.MeshStandardMaterial({ map: bull, transparent: true, opacity: 0.86, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { lift: 0.05, nx: 10, ns: 12 });
    // clouds all the way down
    for (let i = 0; i < 120; i++) { const a = w.rnd() * TAU, r = 150 + w.rnd() ** 0.7 * 420; w.put('cloud', CX + Math.cos(a) * r, CZ + Math.sin(a) * r, { y: -62 + w.rnd() * 24 + (r - 150) * 0.03, yaw: w.rnd() * TAU, s: 2.2 + w.rnd() * 3.6 }); }
    const sea = new THREE.Mesh(new THREE.CircleGeometry(880, 48).rotateX(-Math.PI / 2), cloudSeaMaterial('#ff9f9a', '#6b3d92', '#ff9468')); sea.position.set(CX, -80, CZ); w.statics.add(sea);
    for (let i = 0; i < 3; i++) { const b = makeProp('balloon'); b.scale.setScalar(1.3); w.scene.add(b); let t = i * 2.1; w.tick.push((dt) => { t += dt * 0.04; b.position.set(CX + Math.cos(t) * 175, 52 + i * 9 + Math.sin(t * 5) * 4, CZ + Math.sin(t) * 175); }); }
    w.fireworks = [CX, 60, CZ];
  },
  noShadow: ['cloud', 'floodlight'],
};

// ---------------------------------------------------------------- little painted textures
const BOOKS = ['#ffffff', '#ffb59a', '#b8ffd0', '#ffe08a'].map((c) => new THREE.Color(c));
/** A dinner plate, one unit across the radius. */
function plate() {
  const g = new THREE.LatheGeometry([[0, 0.3], [0.62, 0.3], [0.7, 0.42], [0.97, 0.95], [1, 1], [0.985, 1.06], [0.94, 1], [0.7, 0.5], [0.5, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 64), P = g.attributes.position, c = new Float32Array(P.count * 3), a = new THREE.Color('#fffaf0'), b = new THREE.Color('#2f6fb3');
  for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)); (r > 0.93 ? b : a).toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
/** Barber-pole stripes for paper straws. */
function candy(a, b) { const t = canvas(128, 128, (g) => { g.fillStyle = b; g.fillRect(0, 0, 128, 128); g.fillStyle = a; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(0, i * 128); g.lineTo(128, i * 128 + 128); g.lineTo(128, i * 128 + 192); g.lineTo(0, i * 128 + 64); g.closePath(); g.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
/** Turning marks and a little seasoning on the floor of the pan. */
function skillet() { return canvas(1024, 1024, (g) => { const v = g.createRadialGradient(512, 512, 40, 512, 512, 512); v.addColorStop(0, '#3a3b45'); v.addColorStop(0.7, '#30313b'); v.addColorStop(1, '#23242d'); g.fillStyle = v; g.fillRect(0, 0, 1024, 1024); for (let r = 14; r < 512; r += 9) { g.strokeStyle = r % 27 < 9 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.10)'; g.lineWidth = 3; g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); } }); }
function cork() { return canvas(512, 512, (g) => { g.fillStyle = '#c99a62'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { const a = (i * 73) % 512, b = (i * 197 + ((i * i) % 61) * 7) % 512; g.fillStyle = i % 3 ? 'rgba(120,76,36,.28)' : 'rgba(255,226,170,.30)'; g.fillRect(a, b, 2 + (i % 4), 2 + (i % 3)); } }); }
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const checker = (a, b, n) => { const t = canvas(256, 256, (g) => { g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, n); return t; };
const tiles = () => { const t = canvas(512, 512, (g) => { g.fillStyle = '#5f9c95'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = (i * 7 + j * 3) % 5; g.fillStyle = ['#86c0b6', '#8cc5bb', '#80bab0', '#89c2b8', '#83bdb3'][k]; g.beginPath(); g.roundRect(i * 128 + 3, j * 128 + 3, 122, 122, 9); g.fill(); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(i * 128 + 10, j * 128 + 9, 108, 6); if ((i === 1 && j === 2) || (i === 3 && j === 0)) { g.save(); g.translate(i * 128 + 64, j * 128 + 66); g.fillStyle = '#f6f0dd'; g.beginPath(); g.ellipse(0, 0, 25, 33, 0, 0, 7); g.fill(); g.fillStyle = '#e2603f'; g.beginPath(); g.arc(0, 4, 9, 0, 7); g.fill(); g.restore(); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 5.6); return t; };
const eyes = () => canvas(64, 32, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 32); for (const x of [18, 46]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, 16, 9, 12, 0, 0, 7); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, 16, 2.6, 10, 0, 0, 7); g.fill(); } });
const boards = () => {
  const t = canvas(128, 1024, (g) => { // runs bottom to top along the road
    const seg = 256, c = ['#c3283c', '#fff1da', '#c3283c', '#12808c'], ink = ['#ffd25a', '#c3283c', '#fff1da', '#ffd25a'], text = ['GO CHICKEN!', 'SCRATCH & SONS SEED', 'GOLDEN EGG CUP', 'CLUCK COLA'];
    for (let i = 0; i < 4; i++) { g.fillStyle = c[i]; g.fillRect(0, i * seg, 128, seg); g.save(); g.translate(26, i * seg + seg / 2); g.rotate(-Math.PI / 2); g.fillStyle = ink[i]; g.font = '34px "Bowlby One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text[i], 0, 0, seg - 16); g.restore(); }
  }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};

// ---------------------------------------------------------------- the yard behind the menus
const yard = {
  ...farm, spectators: false, props: ['farm', 'stadium', 'title', 'forest'], shadowR: 34,
  sun: { dir: [-0.62, 0.34, -0.62], color: '#ffc98e', power: 4.6 }, hemi: ['#9cc4ff', '#b08a5a', 1.0], rim: { color: '#ffb48a', power: 0.9, dir: [0.6, 0.5, 1] },
  sky: { ...farm.sky, top: '#2a62c4', mid: '#f2b796', low: '#ffc489', sunPower: 14, sunSize: 0.06, clouds: 0.6 },
  look: { ...farm.look, vig: 0.44, rays: 0.9 },
  grass: { ...farm.grass, count: 26000, h: 1.0, skip: (x, z) => z > 5.6 && z < 13 && Math.abs(x) < 13 },
  terrain: { ...farm.terrain, flat: 14, blend: 40, dips: [], base: (x, z) => { const r = Math.hypot(x, z - 10); return hill(x, z, 0.03, 1.6, 1) + smooth(70, 300, r) * (24 + hill(x, z, 0.012, 16, 2)); } },
  wall: (w, p, side) => { if (side < 0) w.line(p, side, 0.15, 'fence', 6); },
  dress(w, tex) {
    const G = (x, z) => w.height(x, z), beam = new THREE.MeshStandardMaterial({ map: tex.wood, normalMap: tex.wood_n, color: '#b98a5c', roughness: 0.8 }), P = (w.perch = { y: 1.55, z: 9.2, n: CAST.length, gap: 2.1 });
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, P.n * P.gap, 10).rotateZ(Math.PI / 2), beam); rail.position.set(0, P.y - 0.2, P.z); rail.castShadow = rail.receiveShadow = true; w.statics.add(rail);
    for (const x of [-16, -8, 0, 8, 16]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 2.4, 9), beam); p.position.set(x, P.y - 1.45, P.z); p.castShadow = p.receiveShadow = true; w.statics.add(p); }
    const coop = makeProp('coop'); coop.scale.setScalar(1.7); coop.position.set(1.5, G(1.5, 25) - 0.1, 25); coop.rotation.y = Math.PI + 0.16; w.scene.add(coop); coop.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(coop); w.roof = [(b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2];
    for (const [n, x, z, yaw, s] of [['barn', -40, 62, 2.6, 1], ['silo', -64, 60, 0, 1], ['water_tower', 44, 54, 2.6, 0.9], ['oak', -22, 34, 1, 1.25], ['oak', 27, 36, 3, 1.3], ['apple_tree', 17, 22, 2, 1.0], ['apple_tree', -15, 21, 4, 1.05], ['poplar', 60, 70, 0, 1.3], ['poplar', 70, 66, 0, 1.1], ['poplar', -84, 72, 0, 1.2], ['tractor', 27, 14, 2.2, 0.8], ['hay_round', -17, 13.4, 0.6, 1.1], ['hay_round', -21, 15, 2.1, 1.1], ['hay_round', -19, 14, 1.2, 1.1], ['crate', 13.4, 11, 0.5, 1], ['churn', 15.6, 11.6, 0, 1.2], ['churn', 16.8, 10.6, 1, 1.1], ['pumpkin', -15.6, 11, 1, 1.2], ['pumpkin', -14.2, 12.4, 3, 0.8], ['sunflower', -11.6, 13.4, 3.4, 1.2], ['sunflower', -9.8, 14.4, 3, 1.35], ['sunflower', 10.6, 14, 2.9, 1.25], ['sunflower', 12.2, 14.4, 3.3, 1.1], ['scarecrow', 24, 24, 2.9, 1.2], ['cow', 36, 30, 3.6, 1], ['cow', 46, 38, 1, 1], ['bush', -6.5, 17, 0, 1.1], ['bush', 8.6, 18, 2, 1], ['bush', 20, 18, 1, 1.2]]) w.put(n, x, z, { yaw, s, dy: n === 'hay_round' && x === -19 ? 3.6 : 0 });
    for (let x = -60; x <= 60; x += 6) if (Math.abs(x + 40) > 14) w.put('fence', x, 33, { yaw: Math.PI / 2, y: G(x, 33) - 0.1 });
    // The podium, a little way along the lane. A bale is 4 wide and 2.1 tall. Loose straw sticks out further, so its box is no guide: anything stacked by that hangs in the air.
    const X = -40, Z = 13, S = 0.62, W = 4.12 * S, H = 2.1 * S;
    const pile = (x, z, h, turn, y = G(x, z) - 0.05) => { for (let i = 0; i < h; i++) w.put('hay_square', x, z, { y: y + i * (H - 0.02), yaw: i % 2 ? 0.05 : turn, s: S }); return y + (h - 1) * (H - 0.02) + H; };
    w.taken.push({ x: X, z: Z + 1.5, hx: 9.3, hz: 7.5, c: 1, n: 0 }); // nothing grows up through the bales, or in front of anyone's face
    w.podium = [[0, 3, -0.4], [1, 2, 0], [-1, 1, 0]].map(([dx, h, aside]) => [X + dx * W + aside, pile(X + dx * W, Z, h, -0.04), Z]);
    w.prize = [X + 0.76, w.podium[0][1], Z - 0.3];
    // everyone else cheers from bales on either side, fourth place nearest
    const seats = [1, -1].map((side) => [[[5.85], 2.2, 1, [5.2, 6.5]], [[4.72, 7.28], 4.6, 2, [4.25, 6.95, 5.3]], [[5.85], 7, 3, [5.2, 6.5]]].flatMap(([bales, dz, h, spots]) => {
      const z = Z + dz, ground = G(X + side * 6, z) - 0.05, top = Math.max(...bales.map((dx) => pile(X + side * dx, z, h, side * 0.12, ground)));
      return spots.map((at) => [X + side * at, top, z, side]);
    }));
    for (let i = 0; i < CAST.length - 3; i++) w.podium.push(seats[i % 2][i >> 1]);
    w.put('oak', X - 15, Z + 14, { s: 1.2 }); w.put('coop', X + 9, Z + 17, { yaw: Math.PI, s: 1.2 }); w.put('barn', X - 6, Z + 44, { yaw: Math.PI, s: 1 });
    wild(w, 'oak', 26, 14, 110, { s: [0.9, 1.5], skip: (x, z) => z > -4 && z < 58 && Math.abs(x) < 70 }); wild(w, 'bush', 26, 4, 46, { skip: (x, z) => z > 3 && z < 20 && Math.abs(x) < 26 }); wild(w, 'flowers', 120, 0.6, 26, { s: [0.9, 1.4], sink: 0, skip: (x, z) => z > 5 && z < 12 && Math.abs(x) < 13 });
  },
};

export const THEMES = { farm, kitchen, forest, stadium, yard, ...tourThemes(gantry) };
