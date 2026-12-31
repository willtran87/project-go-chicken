import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bumpHeight } from '../race/feel.js';
import { clamp, lerp, rng, smooth } from '../race/path.js';
import { loadProps, loadTexture, makeProp, propMaterial, propParts, Scatter, release } from './assets.js';
import { PALETTE } from '../ui/palette.js';
import { grassMaterial, groundMaterial, padMaterial, puddleMaterial, skyMaterial, waterMaterial } from './materials.js';
import { spectators } from './crowd.js';
import { THEMES } from './themes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PATCH = 4, patchKey = (x, z) => Math.floor(x / PATCH) * 4096 + Math.floor(z / PATCH);

export class World {
  static async create(track, renderer, quality = 'high') {
    const theme = THEMES[track.def.theme], w = new World(track, theme, quality);
    const tex = {};
    await Promise.all([
      loadProps('items', ...theme.props),
      theme.spectators && loadTexture('crowd').then((t) => (w.crowdMap = t)),
      ...theme.textures.flatMap((n) => [loadTexture(n).then((t) => (tex[n] = t)), loadTexture(n + '_n', false).then((t) => (tex[n + '_n'] = t))]),
    ]);
    w.build(tex, renderer);
    return w;
  }

  constructor(track, theme, quality) {
    this.track = track; this.theme = theme; this.quality = quality; this.rnd = rng(track.def.id.length * 977 + 5);
    this.scene = new THREE.Scene(); this.statics = new THREE.Group(); this.scene.add(this.statics); this.scatter = new Scatter(); this.tick = [];
    // coarse copy of every road for fast distance checks
    const S = [];
    for (const p of track.paths) for (let i = 0; i < p.N; i += 3) if (!p.meta[i].gap || !theme.terrain) S.push(p.x[i], p.z[i], p.w[i] + p.sh[i], p.y[i], -p.tz[i], p.tx[i], p.b[i], p.meta[i].bridge ? 1 : 0);
    this.S = new Float32Array(S);
    // and one of everywhere a bird can be, jumps included, for keeping scenery out of the way
    this.R = new Float32Array(track.paths.flatMap((p) => Array.from({ length: Math.ceil(p.N / 2) }, (_, i) => [p.x[i * 2], p.z[i * 2], p.w[i * 2] + p.sh[i * 2]]).flat()));
    this.taken = []; this.feet = {};
    // farm tracks leading up to any vehicle crossing
    this.lanes = (track.def.hazards ?? []).filter((h) => h.kind === 'tractor').map((h) => { const p = track.paths[h.path ?? 0], s = p.wrap(p.sAt(h.at) + (h.ds ?? 0)), sd = Math.sign(h.dc ?? 1), W = p.val(p.w, s) + p.val(p.sh, s), q = p.pos(s, sd * (W - 1)); return { p, s, sd, W, x: q.x, z: q.z, ux: -q.tz * sd, uz: q.tx * sd, len: 25, hw: 4.7, yaw: q.yaw }; });
    for (const l of this.lanes) this.taken.push({ x: l.x + l.ux * l.len / 2, z: l.z + l.uz * l.len / 2, hx: l.len / 2 + 2, hz: l.hw + 0.6, c: Math.cos(l.yaw), n: Math.sin(l.yaw) });
  }

  /** How far (x, z) is outside the nearest road, and the road height there. */
  near(x, z, ground = false) {
    const S = this.S, o = this._n ?? (this._n = {});
    let best = 1e9, wy = 0, ws = 0;
    for (let i = 0; i < S.length; i += 8) {
      if (ground && S[i + 7]) continue;
      const dx = x - S[i], dz = z - S[i + 1], q = dx * dx + dz * dz;
      if (q > 8100) continue;
      const c = dx * S[i + 4] + dz * S[i + 5], a = Math.abs(dx * S[i + 5] - dz * S[i + 4]) - 1.8, f = Math.abs(c) - S[i + 2], e = a <= 0 ? f : Math.hypot(a, Math.max(f, 0)); // squared off, so a road that stops really stops
      if (e < best) best = e;
      if (e < 46) { const k = 1 / Math.max(e, 0.6) ** 3, d = clamp(c, -S[i + 2], S[i + 2]); wy += k * (S[i + 3] + S[i + 6] * d); ws += k; }
    }
    o.e = best; o.y = ws ? wy / ws : 0;
    return o;
  }

  height(x, z) {
    const T = this.theme.terrain;
    if (!T) return this.theme.floor ?? 0;
    const n = this.near(x, z, true), base = T.base(x, z);
    let h = n.e < 0 ? n.y - (T.sink ?? 0.9) : lerp(n.y - 0.45 * smooth(0, 3, n.e), base, smooth(T.flat ?? 5, T.blend ?? 38, n.e));
    const bank = h;
    for (const p of T.dips ?? []) { const q = Math.hypot((x - p.x) / (p.sx ?? 1), (z - p.z) / (p.sz ?? 1)); if (q < p.r * 1.5) h = Math.min(h, lerp(p.y, Math.max(h, p.y), smooth(p.r * 0.72, p.r * 1.45, q))); }
    return h < bank && n.e < 5 ? lerp(bank, h, smooth(0.6, 5, n.e)) : h; // water never undercuts a road
  }

  /** The ground, water or road that something at (x, y, z) is about to come down on, or null for thin air. */
  below(x, y, z) {
    let best = null, top = y - 1.5;
    for (const t of this.solid.get(patchKey(x, z)) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.p, k = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (!k) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / k, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / k; if (u < 0 || v < 0 || u + v > 1) continue;
      const h = u * ay + v * by + (1 - u - v) * cy; if (h > top && h <= y + 1) { top = h; best = t; } // up to a little above, as a hillside can come in from the side
    }
    return best && { y: top, water: best.water };
  }

  /** Files every solid triangle anywhere near the course by the patches it covers, so that looking straight down costs next to nothing. */
  survey() {
    const M = this.track.main, v = V(0, 0, 0), x0 = Math.min(...M.x) - 40, x1 = Math.max(...M.x) + 40, z0 = Math.min(...M.z) - 40, z1 = Math.max(...M.z) + 40; this.solid = new Map();
    for (const o of this.statics.children) if (/^(road:\d+|terrain|floor|water)$/.test(o.name)) {
      const P = o.geometry.attributes.position, I = o.geometry.index, water = o.name === 'water';
      for (let i = 0; i < I.count; i += 3) {
        const p = [0, 1, 2].flatMap((j) => v.fromBufferAttribute(P, I.getX(i + j)).applyMatrix4(o.matrixWorld).toArray()), t = { p, water };
        for (let a = Math.floor(Math.max(x0, Math.min(p[0], p[3], p[6])) / PATCH); a <= Math.min(x1, Math.max(p[0], p[3], p[6])) / PATCH; a++) for (let b = Math.floor(Math.max(z0, Math.min(p[2], p[5], p[8])) / PATCH); b <= Math.min(z1, Math.max(p[2], p[5], p[8])) / PATCH; b++) { const k = patchKey(a * PATCH, b * PATCH), c = this.solid.get(k); if (c) c.push(t); else this.solid.set(k, [t]); }
      }
    }
  }

  /** How far (x, z) is outside the wheel ruts of a farm track. */
  lane(x, z) { let e = 9; for (const l of this.lanes) { const a = (x - l.x) * l.ux + (z - l.z) * l.uz, b = Math.abs((x - l.x) * l.uz - (z - l.z) * l.ux); e = Math.min(e, Math.max(b - l.hw, -a - 1, a - l.len)); } return e; }

  /** Gap between (x, z) and the edge of the nearest road or jump. */
  clear(x, z) { const R = this.R; let b = 1e9; for (let i = 0; i < R.length; i += 3) { const dx = x - R[i], dz = z - R[i + 1], q = dx * dx + dz * dz, m = b + R[i + 2]; if (q < m * m) b = Math.sqrt(q) - R[i + 2]; } return b; }

  /** The part of a prop that is low enough to run into: middle and half-size on the ground. */
  foot(name, pitch = 0) {
    return (this.feet[name + pitch] ??= (() => {
      const c = Math.cos(pitch), n = Math.sin(pitch);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const { geometry } of propParts(name)) { const P = geometry.attributes.position; for (let i = 0; i < P.count; i++) if (pitch || P.getY(i) < 4.2) { const x = P.getX(i), z = P.getY(i) * n + P.getZ(i) * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }
      return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
    })());
  }

  /** The patch of ground a prop would cover. */
  plot(name, x, z, { yaw = 0, s = 1, sx = 1, sz = 1, pitch = 0 } = {}) { const f = this.foot(name, pitch), c = Math.cos(yaw), n = Math.sin(yaw), a = f.cx * s * sx, b = f.cz * s * sz; return { x: x + c * a + n * b, z: z - n * a + c * b, hx: f.hx * s * sx, hz: f.hz * s * sz, c, n }; }

  /** Room for that patch: `gap` clear of every road, on the table if there is one, and not inside anything already standing. */
  free(p, gap = 0.6) {
    const nx = Math.max(1, Math.ceil(p.hx / 1.5)), nz = Math.max(1, Math.ceil(p.hz / 1.5)), B = this.bounds;
    for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) { const a = (i / nx) * p.hx, b = (j / nz) * p.hz, x = p.x + p.c * a + p.n * b, z = p.z - p.n * a + p.c * b; if (this.clear(x, z) < gap || (B && (x < B[0] || x > B[1] || z < B[2] || z > B[3]))) return false; }
    for (const q of this.taken) {
      const dx = q.x - p.x, dz = q.z - p.z; if (Math.hypot(dx, dz) > Math.hypot(p.hx, p.hz) + Math.hypot(q.hx, q.hz)) continue;
      const apart = ([ux, uz]) => { const r = (o) => o.hx * Math.abs(o.c * ux - o.n * uz) + o.hz * Math.abs(o.n * ux + o.c * uz); return Math.abs(dx * ux + dz * uz) > r(p) + r(q) + 0.1; };
      if (![[p.c, -p.n], [p.n, p.c], [q.c, -q.n], [q.n, q.c]].some(apart)) return false;
    }
    return true;
  }

  /** Stand a prop beside the road, easing it away until it touches neither the road nor its neighbours. Leaves it out if there is no room. */
  site(name, x, z, o = {}) {
    const near = o.gap ?? 0.7, ring = o.reach ?? 14;
    for (let r = 0; r <= ring; r += 1) for (let i = 0; i < (r ? 12 : 1); i++) {
      const a = (o.out ?? 0) + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 6), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, p = this.plot(name, X, Z, o);
      if (!this.free(p, near)) continue;
      if (!o.soft) this.taken.push(p);
      this.put(name, X, Z, o); return { x: X, z: Z };
    }
    return null;
  }

  /** A spot beside the road: control point k, ds along, d across. */
  beside(k, ds, d, path = 0) { const p = this.track.paths[path], s = p.wrap(p.sAt(k) + ds), o = p.pos(s, d); o.s = s; o.y = p.val(p.y, s); return o; }

  put(name, x, z, o = {}) { this.scatter.add(name, x, (o.y ?? this.height(x, z)) + (o.dy ?? 0), z, o); }

  build(tex, renderer) {
    const { theme, scene, track } = this;
    // ---- light
    const sunDir = V(...theme.sun.dir).normalize();
    this.sunDir = sunDir;
    this.sun = new THREE.DirectionalLight(theme.sun.color, theme.sun.power);
    this.sun.castShadow = true;
    const sh = this.sun.shadow; sh.mapSize.setScalar(this.quality === 'low' ? 1024 : 2048);
    const R = (this.shadowR = theme.shadowR ?? 58);
    Object.assign(sh.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 340 }); sh.camera.updateProjectionMatrix();
    sh.bias = -0.0004; sh.normalBias = 0.05; sh.radius = 2.5; sh.intensity = theme.sun.shadow ?? 0.92;
    scene.add(this.sun, this.sun.target);
    scene.add(new THREE.HemisphereLight(theme.hemi[0], theme.hemi[1], theme.hemi[2]));
    if (theme.rim) { const r = new THREE.DirectionalLight(theme.rim.color, theme.rim.power); r.position.set(...theme.rim.dir); scene.add(r); }
    scene.fog = new THREE.FogExp2(theme.fog[0], theme.fog[1]);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), skyMaterial({ ...theme.sky, sun: sunDir }));
    // Fill the far plane after opaque scenery. Early depth rejection skips
    // the procedural clouds and stars behind buildings, terrain and stands.
    this.sky.frustumCulled = false; this.sky.renderOrder = 100;
    const env = new THREE.Scene(); env.add(new THREE.Mesh(this.sky.geometry, skyMaterial({ ...theme.sky, sun: sunDir, sunPower: 5, stars: 0 })));
    const pm = new THREE.PMREMGenerator(renderer); this.envRT = pm.fromScene(env, 0.02, 1, 2000); pm.dispose();
    scene.environment = this.envRT.texture; scene.environmentIntensity = theme.env ?? 0.6;
    if (!theme.noSky) scene.add(this.sky);

    // ---- ground
    theme.paint?.(tex);
    this.surfaces = theme.surfaces.map((s) => groundMaterial({ ...s, a: tex[s.a], an: tex[s.a + '_n'], b: tex[s.b], bn: tex[s.b + '_n'] }));
    for (const p of track.paths) this.road(p);
    if (theme.terrain) this.terrain();
    for (const z of track.zones) this.zone(z);
    this.startLine();
    if (theme.wall) for (const p of track.paths) for (const side of [-1, 1]) theme.wall(this, p, side);
    theme.dress(this, tex);
    if (theme.grass && this.quality !== 'low') this.grass(theme.grass);
    this.scatter.build(this.statics, { shadow: (n) => !theme.noShadow?.includes(n) });
    this.statics.updateMatrixWorld(true);
    this.survey();
  }

  // ------------------------------------------------------------ roads
  road(p) {
    const T = this.theme, ROW = 2, batch = 48, rows = [];
    for (let s = 0; s < p.len + (p.closed ? 0 : 0.01); s += ROW) rows.push(Math.min(s, p.len));
    if (p.closed) rows.push(p.len); else if (rows.at(-1) < p.len) rows.push(p.len);
    let run = [];
    const flush = () => { for (let i = 0; i < run.length - 1; i += batch) this.strip(p, run.slice(i, i + batch + 1)); if (run.length > 1 && run[0][1].bridge) { this.cap(p, run[0][0]); this.cap(p, run.at(-1)[0]); } run = []; };
    let surf = null;
    for (const s of rows) {
      const m = p.metaAt(Math.min(s, p.len - 0.01));
      if (surf !== null && (m.gap !== surf.gap || m.surf !== surf.surf || m.bridge !== surf.bridge || m.bare !== surf.bare)) { run.push([s, surf]); if (!surf.gap) flush(); run = []; }
      surf = m;
      if (!m.gap) run.push([s, m]);
    }
    if (run.length > 1) flush();
    // a jump with ground below it gets a proper landing strip
    const land = rows.filter((s) => { const m = p.metaAt(Math.min(s, p.len - 0.01)); return m.gap && m.floor !== undefined; });
    if (land.length) { const m = p.metaAt(land[0] + 0.1); land.push(land.at(-1) + ROW * 0.9); for (let i = 0; i < land.length - 1; i += batch) this.strip(p, land.slice(i, i + batch + 1).map((s) => [s, { ...m, bridge: false, surf: 0, l: 'wall', r: 'wall' }]), m.floor); }
  }

  /** Closes off the cut end of a deck. */
  cap(p, s) {
    const pos = [], q = {}, W = p.val(p.w, s) + p.val(p.sh, s); for (const [d, y] of [[-W, -0.1], [W, -0.1], [-W + 0.1, -1.5], [W - 0.1, -1.5]]) { p.pos(s, d, q); pos.push(q.x, q.y + y, q.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals();
    const m = new THREE.Mesh(g, (this.under ??= new THREE.MeshStandardMaterial({ color: this.theme.under ?? '#5a4152', roughness: 0.95, side: THREE.DoubleSide }))); m.name = 'under'; this.statics.add(m);
  }

  strip(p, rows, flat) {
    if (rows[0][1].bare) return; // a prop is the floor here
    const pos = [], nor = [], col = [], edge = [], road = [], idx = [], cut = [], lift = p.id ? 0.035 : 0, q = {}, M = this.track.main, f = {}, rag = (this.theme.surfaces[0].rag ?? 0) * 0.55;
    const cols = 13, gapAt = (s) => p.metaAt(p.closed ? p.wrap(s) : clamp(s, 0, p.len - 0.01)).gap;
    for (const [s, m] of rows) {
      const worn = this.theme.terrain && flat === undefined && !m.bridge && (gapAt(s - 2) || gapAt(s + 0.01)); // at a jump the dirt wears away into the grass
      const w = p.val(p.w, s), W = w + p.val(p.sh, s), bank = flat === undefined ? p.val(p.b, s) : 0, slope = flat === undefined ? p.val(p.ty, s) : 0, F = this.track.def.floor;
      p.pos(s, 0, q); if (flat !== undefined) q.y = flat + 0.02;
      const rx = -q.tz, rz = q.tx, n = V(-rx * bank - q.tx * slope, 1, -rz * bank - q.tz * slope).normalize();
      const add = (d, dy, e, nx, shade) => {
        const x = q.x + rx * d, z = q.z + rz * d;
        let y = q.y + bank * d + dy + lift;
        if (e > 900) { e = 9; y = Math.min(this.height(x, z) - 0.05, y + 0.6); } else if (e > 400) { e = W - w; y = (F ?? flat ?? q.y) - 0.2; }
        if (worn) e = Math.max(e, 1.5);
        if (this.lanes.length) e = Math.min(e, this.lane(x, z));
        pos.push(x, y, z); nor.push(n.x + rx * nx, n.y * (Math.abs(nx) > 1 ? 0.2 : 1), n.z + rz * nx); col.push(shade, shade, shade); edge.push(e); road.push(d, s);
        if (p.id) { M.find(x, z, f); cut.push(Math.abs(M.val(M.y, f.s) - y) < 3 ? M.val(M.w, f.s) - Math.abs(f.d) - rag : -9); }
      };
      for (const sd of [-1, 1]) {
        const fall = (sd > 0 ? m.r : m.l) === 'fall' || !this.theme.terrain && m.bridge, L = [];
        if (fall) L.push([W - 0.1, -1.5, W - w, 2, 0.55], [W, -0.12, W - w, 1, 0.8]);
        else if (this.theme.terrain) L.push([W + 8, 0, 999, 0, 1], [W + 1.6, -0.2, W - w + 1.6, 0, 0.95]);
        else { // a solid bank down to the floor
          const h = Math.max(0, q.y + bank * sd * W - (F ?? q.y));
          L.push([W + 0.6 + h * (this.theme.batter ?? 0.4), 0, 500, 0.5, 0.74], [W + 0.4, -0.05, W - w, 0.3, 0.86]);
        }
        L.push([W, 0, W - w, 0, 0.88], [w + (W - w) * 0.5, 0, (W - w) * 0.5, 0, 0.98], [w, 0, 0, 0, 1], [w * 0.5, 0, -w * 0.5, 0, 1]);
        if (sd > 0) { L.reverse(); add(0, 0, -w, 0, 1); }
        for (const [d, dy, e, nx, c] of L) add(sd * d, dy, e, sd * nx, c);
      }
    }
    for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + cols; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aEdge', edge, 1], ['aRoad', road, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    if (p.id) g.setAttribute('aCut', new THREE.Float32BufferAttribute(cut, 1)); // branches give way where they meet the main road
    g.setIndex(idx);
    const m = rows[0][1], mesh = new THREE.Mesh(g, this.surfaces[Math.min(m.surf, this.surfaces.length - 1)]); mesh.name = 'road:' + p.id;
    mesh.receiveShadow = true; mesh.castShadow = !!m.bridge;
    if (p.id) mesh.renderOrder = 1;
    this.statics.add(mesh);
    if (m.bridge) { // underside
      const u = g.clone(), ix = [];
      for (let r = 0; r < rows.length - 1; r++) { const a = r * cols, b = a + cols; ix.push(a, b, a + cols - 1, a + cols - 1, b, b + cols - 1); }
      u.setIndex(ix); u.computeVertexNormals();
      const um = new THREE.Mesh(u, this.under ??= new THREE.MeshStandardMaterial({ color: this.theme.under ?? '#5a4152', roughness: 0.95, side: THREE.DoubleSide })); um.castShadow = false; um.name = 'under'; this.statics.add(um);
    }
  }

  /** A patch laid over the road, following its slope, bank and ramps. */
  patch(path, s0, len, d0, w, mat, { lift = 0.05, nx = 6, ns = Math.max(10, Math.ceil(len / 1.6)), uv = (a, b) => [a, b], rise = null } = {}) { // short enough strips to follow every bump, or the road pokes through
    const pos = [], uvs = [], nor = [], idx = [], g = {}, q = {};
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nx; j++) {
      const s = s0 + (len * i) / ns, d = d0 - w + (2 * w * j) / nx;
      path.pos(s, d, q);
      const ramp = rise ? rise(s, d) : this.track.ground(path, path.wrap(Math.min(s, s0 + len - 0.01)), d, g).ramp || 0;
      pos.push(q.x, q.y + ramp + lift + (path.id ? 0.035 : 0), q.z); uvs.push(...uv(j / nx, i / ns)); nor.push(0, 1, 0);
      if (i < ns && j < nx) { const a = i * (nx + 1) + j, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); G.setIndex(idx); G.computeVertexNormals();
    const m = new THREE.Mesh(G, mat); m.name = 'zone'; m.receiveShadow = true; m.renderOrder = 2; this.statics.add(m);
    return m;
  }

  zone(z) {
    const T = this.theme;
    if (T.zone?.(this, z)) return;
    if (z.t === 'boost') this.patch(z.path, z.s0, z.len, z.d, z.w, (this.padMat ??= padMaterial()), { lift: 0.09 });
    else if (z.t === 'mud') this.patch(z.path, z.s0, z.len, z.d, z.w, ((this.mudMats ??= {})[!!z.round] ??= puddleMaterial(T.mud ?? '#5a3a22', 0.42, 0.95, 0.86, z.round ? 2 : 7)), { lift: 0.06 });
    else if (z.t === 'oil') this.patch(z.path, z.s0, z.len, z.d, z.w, (this.oilMat ??= puddleMaterial(T.oil ?? '#e8c060', 0.05, 0.62)), { lift: 0.06 });
    else if (z.t === 'ramp') {
      const mat = (this.rampMat ??= new THREE.MeshStandardMaterial({ map: rampTexture(T.ramp ?? ['#c98b4c', '#fff3dc', '#d8322c']), roughness: 0.7 }));
      const m = this.patch(z.path, z.s0, z.len, z.d, z.w, mat, { lift: 0.08, nx: 4, ns: 12 }); m.castShadow = true;
      // the drop at the lip and the two sides
      // boarded all round, with a painted band along the top edge. `u` runs along the wall, in metres
      const pos = [], uvs = [], idx = [], q = {}, P = (s, d, y, u, top = y) => { z.path.pos(s, d, q); pos.push(q.x, q.y + y, q.z); uvs.push(u / 2, 1 - (top - y) / 2.4); };
      const e = z.s0 + z.len, H = z.h + 0.08;
      P(e, z.d - z.w, H, -z.w); P(e, z.d + z.w, H, z.w); P(e, z.d - z.w, -0.4, -z.w, H); P(e, z.d + z.w, -0.4, z.w, H); idx.push(0, 1, 2, 1, 3, 2);
      for (const sd of [-1, 1]) for (let i = 0; i < 8; i++) { const a = pos.length / 3; for (const k of [i, i + 1]) { const t = k / 8, s = z.s0 + z.len * t, y = z.h * t * (0.55 + 0.45 * t) + 0.08; P(s, z.d + sd * z.w, y, z.len * t); P(s, z.d + sd * z.w, -0.4, z.len * t, y); } idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
      const f = g.toNonIndexed(); f.computeVertexNormals();
      const wall = (this.rampWall ??= new THREE.MeshStandardMaterial({ map: wallTexture(T.ramp ?? ['#8a5a34', '#fff3dc', '#d8322c']), roughness: 0.8, side: THREE.DoubleSide }));
      const mm = new THREE.Mesh(f, wall); mm.name = 'zone'; mm.castShadow = true; mm.receiveShadow = true; this.statics.add(mm);
    } else if (z.t === 'bounce') {
      const c = z.path.pos(z.s0 + z.len / 2, z.d), g = makeProp('shroom'); g.name = 'zone';
      g.scale.set(1.75, 0.34, 1.75); g.position.set(c.x, c.y - 1.25, c.z); this.scene.add(g); z.view = g; z.pop = 0;
      this.tick.push((dt) => { z.pop = Math.max(0, z.pop - dt * 1.6); const k = Math.sin(z.pop * 22) * z.pop * 0.5; g.scale.set(1.75 * (1 + k * 0.4), 0.34 * (1 - k), 1.75 * (1 + k * 0.4)); });
    }
  }

  /** Trick bumps. They are only there in races, so the session lays them once it knows. */
  bumps(list) {
    if (!list.length) return;
    const T = this.theme, mat = new THREE.MeshStandardMaterial({ map: bumpTexture(T.ramp ?? ['#c98b4c', '#fff3dc', '#d8322c']), roughness: 0.7 });
    for (const b of list) Object.assign(this.patch(b.path, b.s0, b.len, 0, b.w, mat, { lift: 0.05, nx: 12, ns: 16, uv: (a, t) => [(a - 0.5) * 2 * b.w / 4.2 + 0.5, t], rise: (s, d) => bumpHeight(b, s - b.s0, d) }), { castShadow: true, userData: { bump: b } });
    this.statics.updateMatrixWorld(true);
  }

  startLine() {
    const t = canvasTexture(256, 64, (c) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? PALETTE.cream : PALETTE.ink; c.fillRect(i * 16, j * 16, 16, 16); } });
    const M = this.track.main;
    this.patch(M, -1.4, 2.8, 0, M.val(M.w, 0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { lift: 0.05, nx: 8, ns: 2 });
  }

  /** Runs a profile along one side of a road, leaving holes at drops and junctions. */
  extrude(p, side, off, profile, mat, { step = 2, color = () => [1, 1, 1], lift = 0, where = (m, sd) => (sd > 0 ? m.r : m.l) === 'wall' && !m.gap, wob = 0, wave = 0, uvS = 1 } = {}) {
    const n = profile.length, q = {};
    let runs = [], run = [];
    const ok = (s) => { const m = p.metaAt(Math.min(s, p.len - 0.01)); if (!where(m, side)) return false; const d = side * (p.val(p.w, s) + p.val(p.sh, s) + off); p.pos(s, d, q); return !this.track.openAt(p, p.wrap(s), q.x, q.z); };
    for (let s = 0; s <= p.len + 0.001; s += step) { if (ok(s)) run.push(s); else { if (run.length > 1) runs.push(run); run = []; } }
    if (run.length > 1) runs.push(run);
    const parts = [];
    for (const r0 of runs) for (let z = 0; z < r0.length - 1; z += 30) {
      const r = r0.slice(z, z + 31), pos = [], col = [], uv = [], idx = [];
      r.forEach((s, i) => {
        const d = side * (p.val(p.w, s) + p.val(p.sh, s) + off + (wave ? (Math.sin(s * 1.25) + 1) * wave * 0.5 : 0)); p.pos(s, d, q);
        const rx = -q.tz * side, rz = q.tx * side, jit = wob ? Math.sin(s * 1.7 + side) * wob + Math.sin(s * 0.61) * wob : 0;
        profile.forEach(([a, b], j) => { pos.push(q.x + rx * a, q.y + b + lift + jit * (b > 0 ? 1 : 0), q.z + rz * a); col.push(...color(s, j, n)); uv.push(j / (n - 1), s * uvS); if (i < r.length - 1 && j < n - 1) { const A = i * n + j, B = A + n; side > 0 ? idx.push(A, B, A + 1, A + 1, B, B + 1) : idx.push(A, A + 1, B, A + 1, B + 1, B); } });
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      parts.push(g);
    }
    // Share a draw across three neighbouring wall sections, retaining their UVs and normals.
    for (let i = 0; i < parts.length; i += 3) { const g = mergeGeometries(parts.slice(i, i + 3)); const m = new THREE.Mesh(g, mat); m.name = 'wall:' + p.id; m.castShadow = m.receiveShadow = true; this.statics.add(m); }
    return runs;
  }

  /** Stand a prop at regular intervals along one side. */
  line(p, side, off, name, step, { where, yaw = 0, s = 1, jitter = 0 } = {}) {
    const q = {}; where ??= (m, sd) => (sd > 0 ? m.r : m.l) === 'wall' && !m.gap;
    const n = Math.floor(p.len / step), k = p.len / n;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) * k, m = p.metaAt(a), W = (s_) => side * (p.val(p.w, s_) + p.val(p.sh, s_) + off);
      if (!where(m, side, a) || !where(p.metaAt(Math.min(a + k / 2, p.len - 0.1)), side, a) || !where(p.metaAt(Math.max(0, a - k / 2)), side, a)) continue;
      const A = p.pos(a - k / 2, W(a - k / 2), {}), B = p.pos(a + k / 2, W(a + k / 2), {});
      if (this.track.openAt(p, p.wrap(a), (A.x + B.x) / 2, (A.z + B.z) / 2) || this.track.openAt(p, p.wrap(a - k / 2), A.x, A.z) || this.track.openAt(p, p.wrap(a + k / 2), B.x, B.z)) continue;
      const L = Math.hypot(B.x - A.x, B.z - A.z);
      this.scatter.add(name, (A.x + B.x) / 2, (A.y + B.y) / 2 - 0.1, (A.z + B.z) / 2, { yaw: Math.atan2(B.x - A.x, B.z - A.z) + yaw, pitch: -Math.atan2(B.y - A.y, L), s: s * (1 + (this.rnd() - 0.5) * jitter), sz: yaw ? 1 : L / step });
    }
  }

  // ------------------------------------------------------------ terrain
  terrain() {
    const T = this.theme.terrain, M = this.track.main;
    const x0 = Math.min(...M.x) - 40, x1 = Math.max(...M.x) + 40, z0 = Math.min(...M.z) - 40, z1 = Math.max(...M.z) + 40;
    const axis = (a, b) => { const o = []; for (let i = 14; i > 0; i--) o.push(a - 3.2 * i - 1.75 * i * i); for (let v = a; v <= b; v += 3.2) o.push(v); for (let i = 1; i <= 14; i++) o.push(b + 3.2 * i + 1.75 * i * i); return o; };
    const X = axis(x0, x1), Z = axis(z0, z1), nx = X.length, nz = Z.length, H = new Float32Array(nx * nz), E = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { H[j * nx + i] = this.height(X[i], Z[j]); E[j * nx + i] = this._n.e; }
    const tile = 28;
    for (let tz = 0; tz < nz - 1; tz += tile) for (let tx = 0; tx < nx - 1; tx += tile) {
      const w = Math.min(tile, nx - 1 - tx), h = Math.min(tile, nz - 1 - tz), pos = [], nor = [], col = [], edge = [], road = [], idx = [];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const a = tx + i, b = tz + j, k = b * nx + a, l = Math.max(a - 1, 0), r = Math.min(a + 1, nx - 1), u = Math.max(b - 1, 0), d = Math.min(b + 1, nz - 1);
        pos.push(X[a], H[k], Z[b]);
        const n = V(-(H[b * nx + r] - H[b * nx + l]) / (X[r] - X[l]), 1, -(H[d * nx + a] - H[u * nx + a]) / (Z[d] - Z[u])).normalize(); nor.push(n.x, n.y, n.z);
        const c = T.color ? T.color(X[a], Z[b], H[k], n.y, E[k]) : [1, 1, 1]; col.push(...c); edge.push(this.lanes.length ? this.lane(X[a], Z[b]) : 9); const l0 = this.lanes[0]; road.push(...(l0 && edge.at(-1) < 9 ? [(X[a] - l0.x) * l0.uz - (Z[b] - l0.z) * l0.ux, (X[a] - l0.x) * l0.ux + (Z[b] - l0.z) * l0.uz] : [99, 99]));
        if (i < w && j < h) { const A = j * (w + 1) + i, B = A + w + 1; idx.push(A, B, A + 1, A + 1, B, B + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setAttribute('aRoad', new THREE.Float32BufferAttribute(road, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, this.surfaces[0]); m.name = 'terrain'; m.receiveShadow = true; this.statics.add(m);
    }
    for (const d of T.dips ?? []) if (d.water !== undefined) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(d.r * 1.35, 48).rotateX(-Math.PI / 2).scale(d.sx ?? 1, 1, d.sz ?? 1), (this.waterMat ??= waterMaterial(...this.theme.water)));
      m.name = 'water'; m.position.set(d.x, d.water, d.z); m.receiveShadow = true; m.renderOrder = 1; this.statics.add(m);
    }
  }

  grass({ root, tip, count, h, blades = 5, skip }) {
    const pos = [], idx = [];
    for (let i = 0; i < blades; i++) { // one tuft: a few bent triangles
      const a = i * 2.4, r = 0.22 + 0.1 * (i % 3), x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.07, dx = Math.cos(a + 1.57) * w, dz = Math.sin(a + 1.57) * w, k = 0.75 + 0.25 * Math.sin(i * 7), lean = 0.28, n = pos.length / 3;
      pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a) * lean * 0.35 - dx * 0.7, 0.55 * k, z + Math.sin(a) * lean * 0.35 - dz * 0.7, x + Math.cos(a) * lean * 0.35 + dx * 0.7, 0.55 * k, z + Math.sin(a) * lean * 0.35 + dz * 0.7, x + Math.cos(a) * lean, k, z + Math.sin(a) * lean);
      idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const mat = grassMaterial(root, tip), cells = new Map(), o = new THREE.Object3D(), N = Math.round(count * (this.quality === 'medium' ? 0.5 : 1)), M = this.track.paths;
    for (let i = 0; i < N; i++) {
      const p = M[this.rnd() < 0.86 ? 0 : Math.floor(this.rnd() * M.length)], s = this.rnd() * p.len, m = p.metaAt(Math.min(s, p.len - 0.1));
      const side = this.rnd() < 0.5 ? -1 : 1, w = p.val(p.w, s), far = this.rnd(), d = side * (w + 0.7 + far * far * 26);
      if (m.bridge || (m.gap && !m.water)) continue;
      const q = p.pos(s, d); const n = this.near(q.x, q.z), W = p.val(p.sh, s);
      if (skip?.(q.x, q.z) || this.lane(q.x, q.z) < 0.4) continue;
      const inside = Math.abs(d) < w + W;
      if ((!inside && n.e < 0) || this.track.openAt(p, s, q.x, q.z)) continue;
      const y = inside ? q.y - 0.1 : this.height(q.x, q.z);
      if ((this.theme.terrain.dips ?? []).some((e) => e.water !== undefined && y < e.water + 0.1 && Math.hypot(q.x - e.x, q.z - e.z) < e.r * 2 * Math.max(e.sx ?? 1, e.sz ?? 1))) continue;
      const k = h * (0.55 + this.rnd() * 0.75) * (inside ? 0.42 + 0.3 * ((Math.abs(d) - w) / W) : 1);
      o.position.set(q.x, y, q.z); o.rotation.y = this.rnd() * 6.3; o.scale.set(1.2 + this.rnd(), k, 1.2 + this.rnd()); o.updateMatrix();
      const c = `${Math.floor(q.x / 34)}|${Math.floor(q.z / 34)}`; if (!cells.has(c)) cells.set(c, []); cells.get(c).push(o.matrix.clone());
    }
    for (const list of cells.values()) { const I = new THREE.InstancedMesh(g, mat, list.length); list.forEach((m, i) => I.setMatrixAt(i, m)); I.receiveShadow = true; I.computeBoundingSphere(); I.boundingSphere.radius += 1; I.userData.far = 95; this.statics.add(I); }
    this.grassCells = this.statics.children.filter((m) => m.userData.far);
  }

  crowd(spots) {
    if (spots.length) this.tick.push(spectators(this, spots));
  }

  /** Soft pool of light on the ground, plus a halo: much cheaper than a real lamp. */
  glow(x, y, z, color, r = 7, ground = null, power = 1) {
    this.glowTex ??= canvasTexture(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.42)'); g.addColorStop(0.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
    const k = color + power; this.glowMats ??= {};
    const c = new THREE.Color(color).multiplyScalar(power);
    if (ground !== null) {
      // drape the light over whatever is there: road, bank or grass
      const G = new THREE.PlaneGeometry(2, 2, 10, 10).rotateX(-Math.PI / 2), P = G.attributes.position;
      for (let i = 0; i < P.count; i++) { const X = x + P.getX(i) * r, Z = z + P.getZ(i) * r, q = this.near(X, Z, true), Y = this.theme.terrain ? (q.e < 0 ? q.y : this.height(X, Z)) : ground; P.setXYZ(i, X, Math.min(Math.max(Y, ground - 3), ground + 3) + 0.14, Z); }
      G.computeBoundingSphere();
      const m = new THREE.Mesh(G, (this.glowMats['g' + k] ??= new THREE.MeshBasicMaterial({ map: this.glowTex, color: c.clone().multiplyScalar(0.55), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, fog: false })));
      m.name = 'glow'; m.renderOrder = 3; this.statics.add(m);
    }
    const s = new THREE.Sprite((this.glowMats['s' + k] ??= new THREE.SpriteMaterial({ map: this.glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.8 })));
    s.position.set(x, y, z); s.scale.setScalar(r * 0.8); this.scene.add(s);
    return s;
  }

  /** Point the shadow map at whatever this view is looking at. */
  focus(camera, at) {
    this.sky.position.copy(camera.position);
    const d = this.sunDir, R = this.shadowR, f = this._f ??= new THREE.Vector3();
    camera.getWorldDirection(f); f.y = 0; f.normalize().multiplyScalar(R * 0.55).add(at);
    // snap to whole texels so shadows don't crawl
    const t = (2 * R) / this.sun.shadow.mapSize.x, right = this._r ??= new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), d).normalize(), up = this._u ??= new THREE.Vector3().crossVectors(d, right);
    const a = Math.round(f.dot(right) / t) * t - f.dot(right), b = Math.round(f.dot(up) / t) * t - f.dot(up);
    f.addScaledVector(right, a).addScaledVector(up, b);
    this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(d, 170); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld();
    if (this.grassCells) for (const g of this.grassCells) { const c = g.boundingSphere.center; g.visible = (c.x - camera.position.x) ** 2 + (c.z - camera.position.z) ** 2 < (g.userData.far + 24) ** 2; }
  }

  update(dt) { for (const f of this.tick) f(dt); }

  dispose() {
    release(this.scene); this.envRT.dispose();
  }
}

export function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
  return t;
}

// A bump's paint, from the far edge down to the near one: boards, then big arrows up to the crest behind a candy-striped edge.
const bumpTexture = ([a, b, c]) => {
  const t = canvasTexture(256, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${i % 2 ? '255,230,190' : '60,30,10'},.13)`; g.fillRect(0, i * 32, 256, 30); g.fillStyle = 'rgba(40,20,10,.45)'; g.fillRect(0, i * 32 + 30, 256, 2); }
    for (const y of [0, 214]) { // candy stripes along both edges
      g.fillStyle = c; g.fillRect(0, y, 256, 42); g.fillStyle = b;
      for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x, y + 42); g.lineTo(x + 24, y); g.lineTo(x + 56, y); g.lineTo(x + 32, y + 42); g.closePath(); g.fill(); }
    }
    g.fillStyle = b; g.beginPath(); g.moveTo(28, 206); g.lineTo(128, 128); g.lineTo(228, 206); g.lineTo(176, 206); g.lineTo(128, 168); g.lineTo(80, 206); g.closePath(); g.fill();
    g.fillRect(0, 118, 256, 8);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
};
// The boards round the sides and back of a ramp, in the ramp's own colours.
const wallTexture = ([a, b, c]) => {
  const t = canvasTexture(128, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(${i % 2 ? '255,230,190' : '60,30,10'},.13)`; g.fillRect(i * 32, 0, 30, 256); g.fillStyle = 'rgba(40,20,10,.45)'; g.fillRect(i * 32 + 30, 0, 2, 256); }
    g.fillStyle = 'rgba(40,20,10,.28)'; g.fillRect(0, 150, 128, 10);
    g.fillStyle = c; g.fillRect(0, 0, 128, 46); g.fillStyle = b; g.beginPath(); g.moveTo(0, 40); g.lineTo(32, 6); g.lineTo(64, 6); g.lineTo(32, 40); g.closePath(); g.fill(); g.beginPath(); g.moveTo(64, 40); g.lineTo(96, 6); g.lineTo(128, 6); g.lineTo(96, 40); g.closePath(); g.fill();
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
};
const rampTexture = ([a, b, c]) => canvasTexture(256, 256, (g) => {
  g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${i % 2 ? '255,230,190' : '60,30,10'},.13)`; g.fillRect(0, i * 32, 256, 30); g.fillStyle = 'rgba(40,20,10,.5)'; g.fillRect(0, i * 32 + 30, 256, 2); }
  for (const y of [30, 110, 190]) { g.beginPath(); g.moveTo(40, y + 44); g.lineTo(128, y); g.lineTo(216, y + 44); g.lineTo(216, y + 18 + 44); g.lineTo(128, y + 20); g.lineTo(40, y + 18 + 44); g.closePath(); g.fillStyle = b; g.fill(); }
  g.fillStyle = c; g.fillRect(0, 0, 14, 256); g.fillRect(242, 0, 14, 256);
});

export { propMaterial };
