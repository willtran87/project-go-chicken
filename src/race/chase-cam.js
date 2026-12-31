// The camera that follows a racer. It only watches, so none of this changes a race or a time trial.
import * as THREE from 'three';
import { clamp, lerp, smooth, wrapPi } from './path.js';

/** How lively the camera is, chosen in Settings. Calm only follows; the others also react.
 * `kick`: how far a boost throws the bird ahead. `swing`: how wide it swings out in a slide.
 * `look`: how far it looks into a bend. `drop`: how hard a landing hits. */
export const FEELS = {
  calm: null,
  punchy: { kick: 1, swing: 1, look: 1, drop: 1 },
  wild: { kick: 1.6, swing: 1.6, look: 1.35, drop: 1.5 },
};

/** Something that is knocked away and springs back, a little past where it began. An impulse of 1 peaks at about 1. */
export class Knock {
  constructor(speed, damping) { this.speed = speed; this.damping = damping; this.at = this.v = 0; }
  /** One knock on top of another adds less and less, up to about `most`. */
  hit(size, most = 1.6) {
    const room = clamp(1 - (this.at * Math.sign(size)) / most, 0, 1), top = most * this.speed * 2;
    this.v = clamp(this.v + size * room * this.speed * 2, -top, top);
  }
  step(dt) {
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) { // small steps, so it is the same at any frame rate
      const h = Math.min(left, 1 / 120);
      this.v += (-this.speed * this.speed * this.at - 2 * this.damping * this.speed * this.v) * h; this.at += this.v * h;
    }
    return this.at;
  }
  clear() { this.at = this.v = 0; }
}

/** How big a boost is, from about 0.4 for a trick off a bump to 1.2 for a long pink slide. */
export const boostSize = (t, power) => clamp(0.35 + (power - 0.25) * 2.2 + (t - 0.55) * 0.35, 0.35, 1.25);
/** How hard a landing is: nothing for a plain hop, 1 off a big ramp. */
export const landSize = (impact) => clamp((impact - 5) / 10, 0, 1.2);

const road = {};

/** Follows one racer. */
export class ChaseCam {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.12, 1500); this.yaw = 0; this.y = 0; this.shake = 0; this.fov = 60; this.dist = 6; this.first = true; this.look = new THREE.Vector3(); this.t = 0; this.orbit = 0;
    this.feel = 'calm'; this.kick = new Knock(9, 0.55); this.drop = new Knock(11, 0.5); this.slide = this.lead = this.air = 0;
    this.aside = this.out = 0; // stepping back for a moment, so a kick that landed behind is seen
  }

  snap(p) { this.yaw = p.dir; this.y = p.y; this.first = true; this.kick.clear(); this.drop.clear(); this.slide = this.lead = this.air = 0; }

  /** What happened to the bird this camera follows. */
  event(t, e) {
    const F = FEELS[this.feel]; if (!F) return;
    if (t === 'boost') this.kick.hit(boostSize(e.t, this.r?.boostP ?? 0.34) * F.kick, 1.3 * F.kick);
    else if (t === 'land') this.drop.hit(-landSize(e.impact) * F.drop, 1.2 * F.drop);
  }

  /** How sharply the road ahead bends, and which way. 0 when there is nothing to look into. */
  bend(r) {
    const P = r.path; if (!P || r.done || r.state !== 'run' || r.v < 8) return 0;
    if (Math.cos(r.dir - P.pos(r.s, 0, road).yaw) < 0.4) return 0; // turned round, or nearly
    let k = 0; for (const e of [8, 14, 20, 26]) k += P.val(P.k, r.s + e) / 4;
    return k;
  }

  update(dt, p, o = {}) {
    this.t += dt;
    const r = p.r, back = o.back ? Math.PI : 0, F = FEELS[this.feel], ease = (rate) => 1 - Math.exp(-dt * rate);
    if (this.first) { this.yaw = p.dir; this.y = p.y; this.first = false; }
    const lag = r.state === 'respawn' ? 5 : r.drift ? 4.4 : 6.2;
    this.yaw += wrapPi(p.dir - this.yaw) * ease(lag);
    const fall = r.y < this.y ? 9 : F ? 5.2 : 6; this.y += (p.y - this.y) * ease(r.grounded ? 13 : fall);
    const sp = clamp(r.v / 30, 0, 1.4), boost = r.boostT > 0 ? 1 : 0, wide = this.cam.aspect > 2.4;
    this.dist += (lerp(5.0, 6.1, sp) + boost * 0.5 + (r.golden > 0 ? 0.6 : 0) - this.dist) * ease(4);

    // What the livelier cameras add: all of it zero on Calm.
    let kick = 0, drop = 0, side = r.drift ? r.drift * 0.35 : 0, roll = r.drift ? -r.drift * 0.03 : 0, look = 0, power = 9;
    if (F) {
      kick = this.kick.step(dt); drop = this.drop.step(dt);
      this.slide += ((r.drift && !r.done ? Math.sign(r.drift) * (1 + (r.level ?? 0) * 0.12) : 0) - this.slide) * ease(6.5);
      this.lead += (clamp(this.bend(r) * 5.2, -0.15, 0.15) * F.look - this.lead) * ease(3.2);
      this.air += ((r.airT > 0.12 && !r.grounded && !r.done ? 1 : 0) - this.air) * ease(r.grounded ? 9 : 5);
      side = this.slide * 0.62 * F.swing; roll = -this.slide * 0.04 * F.swing - this.lead * 0.16;
      look = back ? 0 : (this.lead + this.slide * 0.035 * F.swing) * Math.min(1, this.cam.aspect / 1.5);
      power = 5 + 4 * clamp((r.boostP ?? 0.34) / 0.4, 0.5, 1.3); // a small boost no longer looks like a big one
    }
    this.aside = Math.max(0, this.aside - dt * 1.4); this.out += (smooth(0, 0.4, this.aside) - this.out) * ease(14);
    const fov = (wide ? 46 : this.cam.aspect < 1.1 ? 72 : 60) + sp * 7 + boost * power + this.air * 2.5; this.fov += (fov - this.fov) * ease(boost ? 9 : 3.5);
    const d = (this.dist + kick * 0.95) * (r.spec.scale ?? 1) * (wide ? 0.95 : 1) + this.out * 2.8, h = 2.55 + this.out * 0.8 + sp * (F ? 0.05 : 0.25) - kick * 0.22 - this.air * 0.08, a = this.yaw + back + this.orbit;
    const x = p.x - Math.sin(a) * d - Math.cos(a) * side, z = p.z - Math.cos(a) * d + Math.sin(a) * side;
    this.shake = Math.max(0, this.shake - dt * 1.9);
    const s = this.shake * this.shake * (o.shake ?? 1), n = (f, q) => Math.sin(this.t * f + q) * Math.sin(this.t * f * 0.73 + q * 2.1);
    const c = this.cam; let cy = this.y + h + drop * 0.8; if (o.ground) cy = Math.max(cy, o.ground(x, z) + 0.9);
    c.position.set(x + n(41, 1) * s * 0.55, cy + n(47, 4) * s * 0.55 + (boost ? n(60, 2) * 0.018 : 0), z + n(38, 7) * s * 0.55);
    const f = back ? 2 : 4.2, turn = Math.tan(look) * (d + f); // aim to one side, towards the inside of the bend
    this.look.set(p.x + Math.sin(a) * f + Math.cos(a) * turn, this.y + 1.05 + drop * 0.22, p.z + Math.cos(a) * f - Math.sin(a) * turn);
    c.up.set(0, 1, 0); c.lookAt(this.look); c.rotateZ(roll + r.steer * (F ? 0.026 : 0.018) + n(33, 9) * s * 0.05);
    c.fov = this.fov + kick * 6.5;
    this.boost = lerp(this.boost ?? 0, boost * 0.85 + smooth(0.95, 1.25, sp) * 0.25 + Math.max(0, kick) * 0.3, 1 - Math.exp(-dt * 6));
  }
}
