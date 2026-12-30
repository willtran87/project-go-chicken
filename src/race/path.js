import { CatmullRomCurve3, Vector3 } from 'three';

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

/** Small fast seeded random generator, so races can be replayed exactly. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NUM = ['w', 'b', 'sh'];
const DEF = { w: 7, b: 0, sh: 4, l: 'wall', r: 'wall', surf: 0, gap: false, bridge: false, wall: true };

/**
 * A ribbon of road. Control points are [x, y, z, options]; everything else is sampled once per unit
 * of length. `s` runs along the road, `d` runs across it (positive = right of travel).
 */
export class Path {
  constructor(points, closed, floor) {
    this.closed = closed;
    this.ctrl = points.map((p) => ({ ...DEF, ...(p[3] ?? {}) }));
    const n = points.length, segs = closed ? n : n - 1, SUB = 48;
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2])), closed, 'centripetal');
    const at = [], u = [], len = [0];
    for (let i = 0; i <= segs * SUB; i++) { at.push(curve.getPoint(i / (segs * SUB))); u.push(i / SUB); }
    for (let i = 1; i < at.length; i++) len.push(len[i - 1] + at[i].distanceTo(at[i - 1]));
    this.len = len.at(-1);
    this.n = Math.round(this.len);
    this.step = this.len / this.n;
    const N = (this.N = closed ? this.n : this.n + 1);
    for (const k of ['x', 'y', 'z', 'tx', 'tz', 'ty', 'w', 'b', 'sh', 'k', 'line']) this[k] = new Float32Array(N);
    this.meta = new Array(N);
    this.ctrlS = [];
    let j = 0;
    for (let c = 0; c <= segs; c++) this.ctrlS.push(len[Math.min(c * SUB, len.length - 1)]);
    for (let i = 0; i < N; i++) {
      const s = i * this.step;
      while (j < len.length - 2 && len[j + 1] < s) j++;
      const f = clamp((s - len[j]) / (len[j + 1] - len[j]), 0, 1), v = u[j] + (u[j + 1] - u[j]) * f;
      this.x[i] = lerp(at[j].x, at[j + 1].x, f);
      this.y[i] = lerp(at[j].y, at[j + 1].y, f);
      this.z[i] = lerp(at[j].z, at[j + 1].z, f);
      const c = Math.min(Math.floor(v), segs - 1), g = v - c;
      const A = this.ctrl[c], B = this.ctrl[(c + 1) % n];
      const e = g * g * (3 - 2 * g);
      for (const k of NUM) this[k][i] = lerp(A[k], B[k], e);
      this.b[i] = -Math.tan((this.b[i] * Math.PI) / 180); // positive leans the road into a right-hander, negative into a left
      this.meta[i] = A;
    }
    if (floor !== undefined) { // on a flat floor a banked bend has to rise out of it, or its low side would sink from sight
      const up = this.y.map((y, i) => Math.max(0, (this.meta[i].min ?? floor) + Math.abs(this.b[i]) * (this.w[i] + this.sh[i]) - y)), soft = this.blur(up, 8);
      for (let i = 0; i < N; i++) this.y[i] += Math.max(up[i], soft[i]);
    }
    for (let i = 0; i < N; i++) {
      const a = this.idx(i - 1), b = this.idx(i + 1);
      const dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], h = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / h; this.tz[i] = dz / h; this.ty[i] = (this.y[b] - this.y[a]) / h;
    }
    const raw = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = this.idx(i - 2), b = this.idx(i + 2);
      raw[i] = wrapPi(Math.atan2(this.tx[b], this.tz[b]) - Math.atan2(this.tx[a], this.tz[a])) / (4 * this.step);
    }
    this.k = this.blur(raw, 5);
    // racing line: drift wide before a bend, clip the inside of it
    const wide = this.blur(raw, 12), line = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const m = Math.max(1, this.w[i] - 2.6);
      line[i] = clamp(-wide[i] * 260 + (this.k[this.idx(i + 42)] - wide[i]) * 90, -m, m);
    }
    this.line = this.blur(line, 10);
  }

  idx(i) { return this.closed ? ((i % this.N) + this.N) % this.N : clamp(i, 0, this.N - 1); }

  blur(a, r) {
    const o = new Float32Array(this.N);
    for (let i = 0; i < this.N; i++) { let t = 0; for (let j = -r; j <= r; j++) t += a[this.idx(i + j)]; o[i] = t / (2 * r + 1); }
    return o;
  }

  wrap(s) { return this.closed ? ((s % this.len) + this.len) % this.len : clamp(s, 0, this.len); }
  /** Signed shortest distance from s0 to s along the road. */
  delta(s, s0) { let e = s - s0; if (this.closed) { e %= this.len; if (e > this.len / 2) e -= this.len; if (e < -this.len / 2) e += this.len; } return e; }
  /** Length at control point k (fractions allowed). */
  sAt(k) { const i = Math.floor(k), m = this.ctrlS.length - 1; return lerp(this.ctrlS[Math.min(i, m)], this.ctrlS[Math.min(i + 1, m)], k - i); }

  val(arr, s) { const q = this.wrap(s) / this.step, i = Math.floor(q); return lerp(arr[this.idx(i)], arr[this.idx(i + 1)], q - i); }
  metaAt(s) { return this.meta[this.idx(Math.floor(this.wrap(s) / this.step + 1e-4))]; }

  /** World position of (s, d). Also returns the heading there. */
  pos(s, d = 0, out = {}) {
    const q = this.wrap(s) / this.step, i = Math.floor(q), f = q - i, a = this.idx(i), b = this.idx(i + 1);
    const tx = lerp(this.tx[a], this.tx[b], f), tz = lerp(this.tz[a], this.tz[b], f), h = Math.hypot(tx, tz) || 1;
    out.tx = tx / h; out.tz = tz / h;
    out.x = lerp(this.x[a], this.x[b], f) - out.tz * d;
    out.z = lerp(this.z[a], this.z[b], f) + out.tx * d;
    out.y = lerp(this.y[a], this.y[b], f) + lerp(this.b[a], this.b[b], f) * d;
    out.yaw = Math.atan2(out.tx, out.tz);
    return out;
  }

  /** Nearest (s, d) to a world point, looking only `reach` samples either side of s0. */
  project(x, z, s0, out = {}, reach = 9) {
    let i0 = Math.round(s0 / this.step), best = 1e12, bi = 0;
    for (let j = -reach; j <= reach; j++) {
      const i = i0 + j;
      if (!this.closed && (i < 0 || i >= this.N)) continue;
      const k = this.idx(i), e = (this.x[k] - x) ** 2 + (this.z[k] - z) ** 2;
      if (e < best) { best = e; bi = i; }
    }
    const k = this.idx(bi), k2 = this.idx(bi + 1);
    let along = (x - this.x[k]) * this.tx[k] + (z - this.z[k]) * this.tz[k];
    const s = bi * this.step + along / Math.sqrt(1 + this.ty[k] ** 2);
    const f = clamp(along / this.step, 0, 1), tx = lerp(this.tx[k], this.tx[k2], f), tz = lerp(this.tz[k], this.tz[k2], f), h = Math.hypot(tx, tz);
    out.d = (-(x - this.x[k]) * tz + (z - this.z[k]) * tx) / h;
    out.over = this.closed ? 0 : s < 0 ? s : s > this.len ? s - this.len : 0;
    out.s = this.wrap(s);
    out.dist = Math.sqrt(best);
    return out;
  }

  /** Same, but searches the whole road. */
  find(x, z, out = {}) {
    let best = 1e12, bi = 0;
    for (let i = 0; i < this.N; i += 3) { const e = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (e < best) { best = e; bi = i; } }
    return this.project(x, z, bi * this.step, out, 6);
  }
}

/** A whole circuit: the main loop, shortcuts, ramps, pads and patches. */
export class Track {
  constructor(def) {
    this.def = def;
    this.main = new Path(def.main, !def.platinum || def.circuit, def.floor);
    this.main.id = 0;
    this.len = this.main.len;
    this.branches = (def.branches ?? []).map((b, i) => {
      const path = new Path(b.points, false, def.floor);
      path.id = i + 1;
      const o = { ...b, path, i };
      const a = this.main.find(path.x[0], path.z[0]), z = this.main.find(path.x[path.N - 1], path.z[path.N - 1]);
      o.sIn = a.s; o.sOut = z.s; o.span = this.main.wrap(z.s - a.s); o.mouth = b.mouth ?? 34;
      path.branch = o; this.settle(path);
      return o;
    });
    this.paths = [this.main, ...this.branches.map((b) => b.path)];
    this.zones = (def.zones ?? []).map((z) => {
      const path = this.paths[z.path ?? 0], s0 = path.wrap(path.sAt(z.at) + (z.ds ?? 0));
      return { d: 0, w: 3, len: 6, h: 0, ...z, path, s0 };
    });
    for (const p of this.paths) {
      p.cells = Array.from({ length: Math.ceil(p.len / 16) + 1 }, () => []);
      for (const z of this.zones) if (z.path === p) {
        for (let q = -1; q <= z.len + 1; q += 4) { const c = p.cells[Math.floor(p.wrap(z.s0 + q) / 16)]; if (!c.includes(z)) c.push(z); }
        const c = p.cells[Math.floor(p.wrap(z.s0 + z.len) / 16)]; if (!c.includes(z)) c.push(z);
      }
    }
    this._a = {}; this._b = {};
  }

  /** Where a shortcut still overlaps the main road, lay it on the main road's surface, then ease it back to its own height. */
  settle(p) {
    const M = this.main, u = {}, n = Math.min(Math.ceil(Math.max(p.branch.mouth + 16, p.branch.open ?? 0) / p.step), Math.floor(p.N * (p.branch.open ? 0.8 : 0.5)) - 2);
    for (const end of [0, 1]) {
      let k = 1; // once it has parted from the road it never goes back
      for (let j = 0; j < n; j++) {
        const i = end ? p.N - 1 - j : j; M.find(p.x[i], p.z[i], u);
        const W = M.val(M.w, u.s) + M.val(M.sh, u.s), apart = Math.abs(u.d) - W, m = p.w[i] + p.sh[i];
        k = Math.min(k, 1 - smooth(m * 0.8, m + 9, apart), 1 - smooth(n * 0.7, n, j)); if (k <= 0) break;
        const tx = M.val(M.tx, u.s), tz = M.val(M.tz, u.s), ty = M.val(M.ty, u.s), b = M.val(M.b, u.s), rx = -p.tz[i], rz = p.tx[i];
        p.y[i] = lerp(p.y[i], M.val(M.y, u.s) + b * u.d, k); p.b[i] = lerp(p.b[i], ty * (rx * tx + rz * tz) + b * (-rx * tz + rz * tx), k);
      }
    }
    for (let i = 0; i < p.N; i++) { const a = p.idx(i - 1), b = p.idx(i + 1); p.ty[i] = (p.y[b] - p.y[a]) / (Math.hypot(p.x[b] - p.x[a], p.z[b] - p.z[a]) || 1); }
  }

  toMain(path, s) { return path.id ? this.main.wrap(path.branch.sIn + (s / path.len) * path.branch.span) : s; }

  /** How far from either end of a shortcut it lies open to the main road. */
  opening(b) { return b.open ?? b.mouth + 14; }

  /**
   * Move an object's (path, s, d) along with its world position, hopping between roads at junctions. In the mouth of a
   * shortcut the nearer road wins. Anywhere else the two lie open to each other you change roads by running off the edge
   * of one onto the other, or there would be solid road underfoot that the rules take for thin air.
   */
  locate(o, reach) {
    const p = o.path, q = p.project(o.x, o.z, o.s, this._a, reach);
    const n = Math.abs(q.d) / (p.val(p.w, q.s) + p.val(p.sh, q.s)), off = n > 1;
    const takes = (r, u, mouth) => { // never from underneath: anyone already falling past a road keeps falling
      const m = Math.abs(u.d) / (r.val(r.w, u.s) + r.val(r.sh, u.s));
      return m < 1 && (off || (mouth && m < n - 0.18)) && o.y > r.val(r.y, u.s) + r.val(r.b, u.s) * u.d - 1;
    };
    if (p.id === 0) {
      for (const b of this.branches) for (let t = 0; t < 2; t++) {
        const e = p.delta(q.s, t ? b.sOut : b.sIn), mouth = !t && e >= -6 && e <= b.mouth;
        if (!mouth && !(off && Math.abs(e) <= this.opening(b))) continue;
        const u = b.path.project(o.x, o.z, clamp(t ? b.path.len + e : e, 0, b.path.len), this._b, 30);
        if (!u.over && u.s >= 2 && takes(b.path, u, mouth)) { o.path = b.path; o.s = u.s; o.d = u.d; return; }
      }
    } else {
      const b = p.branch, M = this.main, end = p.len - q.s, near = Math.min(end, q.s), mouth = near < b.mouth;
      if (q.over || mouth || (off && near < this.opening(b))) {
        const u = M.project(o.x, o.z, end < p.len / 2 ? b.sOut - end : b.sIn + q.s, this._b, 34);
        if (q.over || takes(M, u, mouth)) { o.path = M; o.s = u.s; o.d = u.d; return; }
      }
    }
    o.s = q.s; o.d = q.d;
  }

  /** Is (x, z) on some other road's surface near here? Used so walls open up at junctions. */
  openAt(path, s, x, z) {
    if (path.id === 0) {
      for (const b of this.branches) {
        for (const [c, t] of [[b.sIn, 0], [b.sOut, 1]]) {
          const e = path.delta(s, c);
          if (Math.abs(e) > this.opening(b)) continue;
          const u = b.path.project(x, z, t ? b.path.len + e : e, this._b, 40);
          if (!u.over && Math.abs(u.d) < b.path.val(b.path.w, u.s) + b.path.val(b.path.sh, u.s) * 0.95) return true;
        }
      }
      return false;
    }
    const b = path.branch, end = path.len - s;
    if (s > b.mouth + 14 && end > b.mouth + 14) return false;
    const u = this.main.project(x, z, end < path.len / 2 ? b.sOut - end : b.sIn + s, this._b, 40);
    return Math.abs(u.d) < this.main.val(this.main.w, u.s) + this.main.val(this.main.sh, u.s) * 0.95;
  }

  /** Ground under (path, s, d): height, kind and any special surface. */
  ground(path, s, d, out = {}) {
    const m = path.metaAt(s), w = path.val(path.w, s), sh = path.val(path.sh, s);
    out.zone = null; out.ramp = 0; out.off = false; out.w = w; out.sh = sh; out.meta = m;
    out.y = path.val(path.y, s) + path.val(path.b, s) * clamp(d, -w - sh, w + sh);
    const over = Math.abs(d) - w;
    if (m.gap || (over > sh && (d > 0 ? m.r : m.l) === 'fall')) { out.y = m.gap && m.floor !== undefined ? m.floor : -Infinity; return out; }
    if (over > 0) { out.off = true; out.y -= Math.min(over, 1) * 0.12; }
    for (const z of path.cells[Math.floor(path.wrap(s) / 16)]) {
      const e = path.delta(s, z.s0);
      if (e < 0 || e > z.len || Math.abs(d - z.d) > z.w) continue;
      if (z.t === 'ramp') { const t = e / z.len; out.ramp = z.h * t * (0.55 + 0.45 * t); out.y += out.ramp; out.off = false; if (z.boost) out.zone = z; }
      else if (z.round) { const a = (e / z.len) * 2 - 1, b = (d - z.d) / z.w; if (a * a + b * b < 1) out.zone = z; }
      else out.zone = z;
    }
    return out;
  }
}
