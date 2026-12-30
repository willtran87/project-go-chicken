import * as T from 'three';
import { group, kit, sides, ink, cream, gold, TAU, PI, paint } from './tour-kit.js';
import { release } from './assets.js';
import { clamp, rng, smooth } from '../race/path.js';
import {
  ARC,
  GAP,
  LEG,
  BUMPERS,
  KICKERS,
  FLIP_ANGLE,
  PIVOT,
  CIRCUIT,
  circuit,
  bend,
  incline,
  forward,
  altitude,
  DROP,
  nest,
  tide,
  obstacleD,
  obstacleH,
} from '../tracks/platinum.js';

const R = ARC / PI,
  cyan = '+#47eafa',
  yellow = '+#ffbf28',
  pink = '+#fb4380';
const v = new T.Vector3(),
  q = new T.Quaternion(),
  axis = new T.Vector3(0, 0, 1);
const haze = { orbit: '#26164d', fall: '#84e2ff', reef: '#127ead', multibawk: '#170c39' };

// Each moon is a half great circle. A straight transfer is tangent to
// both spheres. Roll in open space to meet the reversed magnetic surface.
export function frameAt(id, s, d, h, p, rot) {
  rot.identity();
  if (id === 'orbit') {
    const k = clamp(Math.floor(s / LEG), 0, 2),
      u = s - k * LEG,
      a = Math.min(u, ARC) / R - PI / 2;
    const sign = k === 1 ? -1 : 1,
      turn = k === 2 ? 0 : smooth(ARC + 9, LEG - 9, u);
    rot.setFromAxisAngle(v.set(1, 0, 0), sign * a);
    rot.multiply(q.setFromAxisAngle(axis, PI * (k + turn)));
    p.set(0, (k === 1 ? -GAP : 0) + sign * (Math.cos(a) * R - Math.max(0, u - ARC)), 2 * R * k + Math.sin(a) * R);
    p.add(v.set(-d, h, 0).applyQuaternion(rot));
  } else if (id === 'fall') {
    const z = forward(s),
      turn = z / 77;
    const slope = 0.62 * Math.sin(turn);
    rot.setFromEuler(new T.Euler(incline(s), Math.atan(slope), -0.14 * Math.cos(turn) * smooth(1110, 960, s), 'YXZ'));
    p.set(47.74 * (1 - Math.cos(turn)), altitude(s) - DROP, z);
    p.add(v.set(-d, h, 0).applyQuaternion(rot));
  } else if (id === 'multibawk') {
    const road = circuit.pos(s);
    rot.setFromEuler(new T.Euler(-Math.atan(circuit.val(circuit.ty, s)), road.yaw, bend(s), 'YXZ'));
    p.set(road.x, road.y, road.z);
    p.add(v.set(-d, h, 0).applyQuaternion(rot));
  } else if (id === 'reef') {
    const a = s / 122;
    p.set(-d * Math.cos(a) + 122 * (1 - Math.cos(a)), h - s * 0.27, (122 + d) * Math.sin(a));
    rot.setFromEuler(new T.Euler(0.264, a, 0, 'YXZ'));
  } else p.set(-d, h, s);
}

function place(parent, id, s, d = 0, h = 0) {
  const g = group(parent);
  frameAt(id, s, d, h, g.position, g.quaternion);
  return g;
}

export class PlatinumWorld {
  constructor(track) {
    this.track = track;
    this.id = track.def.id;
    this.scene = new T.Scene();
    this.k = kit();
    this.rand = rng(729);
    const sky = this.id === 'fall';
    this.scene.background = new T.Color(haze[this.id]);
    this.scene.fog = new T.Fog(haze[this.id], sky ? 94 : 40, { orbit: 580, reef: 165, fall: 850, multibawk: 370 }[this.id]);
    this.sunDir = new T.Vector3(0.5, 1, -0.5).normalize();
    const sun = new T.DirectionalLight('#fff3d7', 2.22);
    sun.position.copy(this.sunDir);
    this.scene.add(new T.HemisphereLight('#fffaff', '#daafff', 1.85), sun);
    this.theme = { look: { bloom: sky ? 0.045 : 0.115, rays: 0, exposure: 1, vig: 0.34, sat: 1.15, lift: [0, 0, 0], gain: [1, 1, 1] } };
    this.t = 0;
    this.decor = group(this.scene);
    this.live = [];
    this.actors = [];
    this.frames = [];
  }

  build() {
    const P = this.race.platinum,
      K = this.k;
    this[this.id]();
    for (const o of P.gates) {
      const g = place(this.scene, this.id, o.s, o.d, o.h);
      this.frames.push({ g, o });
      K.ring(g, o.high ? pink : yellow, 0, 0, 0, o.size, o.size, 2);
      for (let i = 0; i < 8; i++) K.ball(g, '+#fff6ba', o.size * Math.sin((i * PI) / 4), o.size * Math.cos((i * PI) / 4), 0, 0.24);
      K.batch(g, 'gold ring');
    }
    this.pickups = P.loot.map((o) => {
      const g = place(this.scene, this.id, o.s, o.d, o.h + (this.id === 'orbit' || P.pin ? 1.15 : 0));
      const a = group(g);
      if (o.kind === 'box') {
        K.ball(a, '#ff6492', 0, 0.38, 0, 0.74, 0.84, 0.74);
        K.ball(a, '#48dfd6', 0, -0.23, 0, 0.87, 0.87, 0.87);
        K.tube(a, yellow, 0, 0.06, 0, 0.87, 0.17);
        for (let i = 0; i < 5; i++) K.ball(a, cream, Math.sin((i * TAU) / 5) * 0.67, -0.4, Math.cos((i * TAU) / 5) * 0.67, 0.19);
      } else {
        K.ball(a, yellow, 0, 0, 0, 0.43, 0.49, 0.31);
        K.ball(a, '#fff295', 0, 0.15, -0.18, 0.27, 0.18, 0.17);
      }
      K.batch(a, o.kind);
      return { g, a, o };
    });
    for (const o of P.obstacles) this.hazard(o);
    K.batch(this.decor, this.id, this.id === 'reef' ? 'volume' : true);
  }

  hazard(o) {
    const K = kit(true),
      g = group(this.scene),
      a = group(g),
      r = this.rand;
    a.scale.setScalar(o.size);
    if (o.kind === 'rock') {
      K.rock(a, '#976882', 0, 0, 0, 1.09);
      for (let i = 0; i < 10; i++) K.rock(a, i % 3 ? '#673f66' : '#d5a7aa', r() - 0.5, r() - 0.5, -0.78, 0.27);
    } else if (o.kind === 'balloon') {
      a.rotation.x = -incline(o.s);
      K.ball(a, '#ff3855', 0, 0, 0, 1, 1.25, 1);
      for (let i = 0; i < 6; i++) K.ball(a, cream, 0, 0, 0, 0.14, 1.3, 1.03, 0, (i * PI) / 6);
      K.box(a, '#c37840', 0, -1.69, 0, 0.62, 0.55, 0.62);
      for (const k of sides) K.pole(a, ink, [k * 0.28, -1.68, 0], [k * 0.56, -0.75, 0], 0.036);
    } else if (o.kind === 'storm') {
      for (let i = 0; i < 9; i++) K.ball(a, i % 2 ? '#554f82' : '#454277', r() * 1.7 - 0.85, r() - 0.5, r(), 0.67);
      for (const k of sides)
        for (let j = 0; j < 3; j++)
          K.box(a, yellow, k * (0.3 + 0.11 * (j % 2)), 0.4 - j * 0.35, -0.61, 0.12, 0.56, 0.12, 0, 0, j % 2 ? -0.9 : 0.54);
    } else if (o.kind === 'jelly') {
      K.ball(a, '#ff5196', 0, 0.31, 0, 1, 0.76, 1);
      K.tire(a, pink, 0, 0.11, 0, 0.83, 0.83, 0.44, PI / 2);
      for (let i = 0; i < 8; i++)
        K.ball(a, '#f388f8', 0.6 * Math.sin((i * PI) / 4), -0.56, 0.6 * Math.cos((i * PI) / 4), 0.092, 0.54 + r() * 0.36, 0.092);
      for (const k of sides) K.ball(a, ink, k * 0.29, 0.35, -0.92, 0.096, 0.14, 0.092);
    } else {
      K.ball(a, cream, 0, 0, 0, 0.5);
      for (const k of sides)
        for (let j = -3; j <= 3; j++) K.ball(a, j % 2 ? '#aa55de' : '#fa9af2', j * 0.256, k * 0.49, 0, 0.27, 0.22, 1.04, k * 0.6, j * 0.15);
    }
    K.batch(a, o.kind);
    this.actors.push({ o, g });
    this.live.push((t) => {
      frameAt(this.id, o.s, obstacleD(o, t), obstacleH(o, t), g.position, g.quaternion);
      if (o.kind === 'rock') a.rotation.set(t * 0.6, t * 0.45, 0);
      if (o.kind === 'clam') a.scale.y = o.size * (1 + Math.sin(t * 5) * 0.23);
      if (o.kind === 'jelly') a.rotation.z = 0.16 * Math.sin(t * 3);
    });
  }

  stars() {
    const r = this.rand,
      positions = [],
      colors = [];
    for (let i = 0; i < 6000; i++) {
      const a = TAU * r(),
        y = r() * 2 - 1,
        u = Math.sqrt(1 - y * y);
      positions.push(620 * Math.sin(a) * u, y * 620, 620 * Math.cos(a) * u);
      colors.push(0.65 + r(), 0.65 + r(), 1.5);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    this.starlight = new T.Points(geom, new T.PointsMaterial({ vertexColors: true, size: 2.4, fog: false }));
    this.scene.add(this.starlight);
  }

  orbit() {
    const K = this.k,
      g = this.decor,
      r = this.rand;
    this.stars();
    const palette = [
      ['#766c9d', '#413c69', cyan],
      ['#e8966e', '#9f5254', yellow],
      ['#47abbf', '#335692', pink],
    ];
    for (let i = 0; i < 3; i++) {
      const [dust, crater, beacon] = palette[i];
      const moon = group(g, 0, i === 1 ? -GAP : 0, R * 2 * i);
      const sphere = new T.Mesh(new T.SphereGeometry(R - 0.42, 80, 56), new T.MeshStandardMaterial({ color: dust, flatShading: true }));
      sphere.position.copy(moon.position);
      this.scene.add(sphere);
      for (let j = 0; j < 135; j++) {
        const x = (r() * 2 - 1) * R,
          a = r() * TAU,
          radius = Math.sqrt(R * R - x * x);
        if (Math.abs(x) < 19) continue;
        const d = group(moon, x, radius * Math.cos(a), radius * Math.sin(a));
        d.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.position.clone().normalize());
        const sz = r() * 4.5 + 1;
        K.tube(d, crater, 0, -0.34, 0, sz, 0.35);
        K.tire(d, dust, 0, -0.41, 0, sz, sz, 1.9, PI / 2);
      }
      // Keep the surface installations radial to each moon. Place their
      // foundations on the sphere at the actual distance from the runway.
      for (let n = 0; n < 8; n++)
        for (const k of sides) {
          const s = i * LEG + 12 + n * 21;
          const dist = 17 + r() * 5;
          const seat = place(g, this.id, s, k * dist, Math.sqrt((R - 0.6) ** 2 - dist ** 2) - R);
          seat.rotateZ(k * Math.asin(dist / R));
          if (i === 0) {
            K.tube(seat, ink, 0, 0, 0, 4.7, 2.5);
            K.tire(seat, cyan, 0, 1, 0, 4.1, 4.1, 1.3, PI / 2);
            if ((n + k + 1) % 3) {
              K.ball(seat, '#e1e6ff', 0, 1, 0, 4.2, 4.6, 4.2);
              K.tube(seat, '#2e428a', 0, 2.2, 0, 4.18, 1.35);
              for (let j = 0; j < 14; j++) K.ball(seat, cyan, 4.15 * Math.sin((j * TAU) / 14), 2.2, 4.15 * Math.cos((j * TAU) / 14), 0.31);
              K.tube(seat, gold, 0, 6, 0, 0.16, 4);
              K.ball(seat, pink, 0, 8, 0, 0.49);
            } else {
              K.tube(seat, '#8d92bb', 0, 4, 0, 1.36, 8);
              const dish = place(this.scene, this.id, s, k * dist, Math.sqrt((R - 0.6) ** 2 - dist ** 2) - R);
              dish.quaternion.copy(seat.quaternion);
              dish.translateY(8);
              const base = dish.quaternion.clone();
              K.ball(dish, '#deebff', 0, 0, 0, 5.2, 1.06, 5.2);
              K.tire(dish, cyan, 0, 0.14, 0, 5, 5, 1.2, PI / 2);
              for (const l of sides) K.pole(dish, ink, [l * 3, 0.65, 0], [0, 4.1, 0], 0.11);
              K.ball(dish, gold, 0, 4.1, 0, 0.56);
              K.batch(dish, 'tracking dish');
              this.live.push((time) => {
                dish.quaternion.copy(base);
                dish.rotateY(time * 0.6 + n);
                dish.rotateX(0.84);
              });
            }
          } else if (i === 1) {
            const height = 6 + 13 * r();
            K.cone(seat, '#763843', 0, height * 0.32, 0, 7, height * 0.9);
            for (let j = 0; j < 8; j++) {
              const angle = (j * PI) / 4;
              K.rock(seat, j % 2 ? '#4e2947' : '#994330', Math.sin(angle) * 4, 1.7, Math.cos(angle) * 4, 2.4, 5 + r() * 4, 3);
              K.pole(seat, '+#fa5e17', [Math.sin(angle) * 5, 1, Math.cos(angle) * 5], [0, height * 0.79, 0], 0.28);
            }
            K.tire(seat, '+#ff4216', 0, height * 0.74, 0, 1.7, 1.7, 2, PI / 2);
            K.ball(seat, yellow, 0, height * 0.76, 0, 1.52, 1, 1.52);
            const sparks = group(this.scene);
            sparks.position.copy(seat.position);
            sparks.quaternion.copy(seat.quaternion);
            for (let j = 0; j < 12; j++) K.ball(sparks, j % 3 ? yellow : pink, 2 * r() - 1, r() * 4, 2 * r() - 1, 0.16 + r() * 0.26);
            K.batch(sparks, 'lava spray');
            this.live.push((time) => {
              const u = (time * 0.52 + n * 0.37 + k * 0.2) % 1;
              sparks.position.copy(seat.position);
              sparks.translateY(height * 0.76 + 21 * u * (1 - u));
              sparks.scale.set(1 + 2 * u, 0.3 + Math.sin(u * PI), 1 + 2 * u);
            });
          } else {
            for (let j = -2; j <= 2; j++) {
              const h = 6 + 16 * r();
              const shard = group(seat, k * (2 - r() * 2), -0.85, j * 2.25);
              shard.rotation.z = -k * (0.07 + r() * 0.34);
              K.tube(shard, j % 2 ? '#7f7cef' : '#60dbed', 0, h * 0.5, 0, 1.87, h);
              K.cone(shard, '#b9faff', 0, h + 2, 0, 1.87, 4);
              K.tube(shard, j % 2 ? pink : cyan, 0, h * 0.8, 0, 1.9, 0.36);
            }
          }
        }
      // Two twisting strings of guide lights make the gravity change visible
      // across the gap even when there is no other runner in sight.
      for (const k of sides) {
        const points = [];
        for (let j = 0; j <= 60; j++) {
          const p = new T.Vector3();
          frameAt(this.id, i * LEG + ARC + (j * GAP) / 60, k * 11.4, -0.48, p, new T.Quaternion());
          points.push(p);
        }
        const line = new T.TubeGeometry(new T.CatmullRomCurve3(points), 100, 0.095, 6);
        this.scene.add(new T.Mesh(line, new T.MeshBasicMaterial({ color: beacon.slice(1) })));
      }
      for (const s of [198, 218, 263, 288]) {
        const gate = place(g, this.id, i * LEG + s, 0, 4.6);
        K.ring(gate, ink, 0, 0, 0, 18, 18, 5);
        for (let j = 0; j < 32; j++) {
          const angle = (j * TAU) / 32;
          K.box(gate, j % 4 ? beacon : cream, 18 * Math.sin(angle), 18 * Math.cos(angle), -0.48, 2.34, 0.58, 0.3, 0, 0, -angle);
        }
      }
      for (let s = i ? 0 : -12; s < ARC; s += 2) {
        const a = place(g, this.id, i * LEG + s + 1);
        K.box(a, s >= 144 ? (s % 4 ? '#f88c30' : '#ffcb45') : s % 8 ? crater : '#545687', 0, -0.19, 0, 23, 0.38, 2.045);
        if (s < 144) {
          for (const k of sides) {
            K.box(a, i === 1 ? '+#ff5c29' : beacon, k * 8.6, 0.045, 0, 0.16, 0.05, 2.07);
            if (!(s % 10)) K.box(a, cream, k * 7.8, 0.05, 0, 1.4, 0.07, 0.33);
            if (!(s % 18)) K.box(a, '#ddd9fa', k * 1.2, 0.06, 0, 2.72, 0.08, 0.38, 0, k * 0.54);
          }
        }
        for (const k of sides) {
          K.box(a, ink, k * 11, 0, 0, 0.85, 0.53, 2.04);
          if (!(s % 4)) K.box(a, beacon, k * 11, 0.32, 0, 0.55, 0.18, 1.84);
          if (s >= 144 && !(s % 8)) K.box(a, '+#fff7db', k * 2, 0.054, 0, 4.95, 0.06, 1.1, 0, k * 0.59);
        }
      }
      for (let s = ARC + 3; s < LEG; s += 5) {
        const a = place(g, this.id, i * LEG + s);
        for (const k of sides) K.ball(a, beacon, k * 11, -0.25, 0, 0.18, 0.18, 0.65);
      }
      for (let j = 0; j < 3; j++) {
        const sat = place(this.scene, this.id, i * LEG + 26 + j * 91, j % 2 ? -35 : 34, 22 + r() * 20);
        sat.rotateZ(r() * PI);
        K.tube(sat, cream, 0, 0, 0, 1.4, 5);
        K.tube(sat, gold, 0, 2.4, 0, 1.46, 0.62);
        for (const k of sides) {
          K.box(sat, '#dadbee', k * 6, 0, 0, 10, 3.5, 0.29);
          for (let b = 0; b < 5; b++) K.box(sat, '#2952ad', k * (2 + b * 1.97), 0, 0, 1.84, 3.22, 0.31);
        }
        K.batch(sat, 'orbiter');
        const attitude = sat.quaternion.clone(),
          home = sat.position.clone();
        this.live.push((time) => {
          sat.quaternion.copy(attitude);
          sat.position.copy(home);
          sat.translateY(Math.sin(time * 0.45 + j) * 4);
          sat.rotateY(time * 0.3);
        });
      }
    }
    for (let i = 0; i < 290; i++)
      K.rock(
        g,
        i % 2 ? '#9c7189' : '#6e649d',
        (r() * 230 + 65) * (i % 2 ? -1 : 1),
        r() * 520 - 300,
        r() * 700 - 240,
        1 + r() * 8,
        1 + r() * 6,
        1 + r() * 6,
      );
    for (const k of sides) {
      const planet = group(g, 127 * k, k * 254, 120 + k * 36);
      K.ball(planet, k < 0 ? '#3973d6' : '#ef8296', 0, 0, 0, 77);
      K.ring(planet, k < 0 ? cyan : yellow, 0, 0, 0, 112, 112, 14, 0.51, 0, k);
      K.ring(planet, '#efceff', 0, 0, 0, 124, 124, 6, 0.51, 0, k);
    }
    const ship = place(g, this.id, LEG * 3);
    K.box(ship, '#edf3ff', 0, 5, 18, 38, 21, 20);
    K.box(ship, ink, 0, 4.5, 7, 24, 13, 4);
    for (const k of sides) {
      K.box(ship, cream, k * 14, 5, 1, 4, 19, 17);
      K.box(ship, cyan, k * 11.9, 5, -7, 0.6, 17, 0.7);
      K.box(ship, '#d84842', k * 21, 0, 14, 24, 2, 17);
    }
    // A pressurised hangar with a split hatch and eight docking pads.
    K.box(ship, '#57608e', 0, -1, -1, 25, 1, 21);
    for (const k of sides) {
      K.box(ship, '#59669a', 5.91 * k, 4.4, 4.84, 11.62, 9.72, 0.28);
      K.box(ship, cyan, 0.22 * k, 4.35, 4.66, 0.13, 9.5, 0.1);
      K.box(ship, ink, 6 * k, 4.94, 4.64, 9.8, 3.4, 0.18);
      K.box(ship, '#2579ae', 6 * k, 4.94, 4.51, 9.25, 2.86, 0.14);
      for (const x of [3.7, 6, 8.3]) K.box(ship, ink, x * k, 4.94, 4.4, 0.18, 3.02, 0.16);
      for (let j = 0; j < 4; j++) {
        const x = (j + 0.5) * 2.68 * k;
        K.ring(ship, cyan, x, -0.47, 2.85, 1.07, 1.07, 0.16, PI / 2);
        K.box(ship, yellow, x, 1.2, 4.62, 1.85, 0.47, 0.1, 0, 0, k * 0.37);
        K.box(ship, cyan, x, 7.7, 4.62, 1.7, 0.2, 0.1);
        K.box(ship, cream, k * 10.8, -0.47, -1.4 - j * 2.7, 0.24, 0.04, 1.7);
      }
    }
    this.finish(ship, 0);
  }

  finish(g, y) {
    const K = this.k;
    for (const k of sides) {
      const x = (this.id === 'multibawk' ? 12.55 : 11.5) * k;
      K.tube(g, gold, x, y + 5, 0, 0.35, 12);
      if (this.id === 'reef') {
        K.tube(g, '#84bcb7', x, -7.2, 0, 1.04, 14.5);
        for (const h of [-11, -9, 0]) K.tube(g, gold, x, h, 0, 1.35, 0.54);
      }
    }
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 2; j++) K.box(g, (i + j) % 2 ? cream : ink, (i - 9.5) * 1.15, y + 10 + j * 1.15, 0, 1.15, 1.16, 0.4);
  }

  fall() {
    const K = this.k,
      r = this.rand,
      L = this.track.len,
      g = this.decor;
    const sea = group(g, 0, -L - 2.3, 0);
    K.box(sea, '#13afcb', 0, -5, 0, 5500, 10, 5500);
    for (let i = 0; i < 1200; i++)
      K.bulb(sea, i % 3 ? '#81f6f5' : '#0393bf', (r() - 0.5) * 1350, 0.01, (r() - 0.5) * 1350, 1 + r() * 12, 0.1, 0.5 + r() * 1.6);
    for (let j = 0; j < 32; j++) {
      const a = j * 2.4,
        distance = 90 + r() * 830,
        size = 13 + r() * 63;
      const island = group(sea, Math.cos(a) * distance, 0, Math.sin(a) * distance, a);
      K.ball(island, '#51e6da', 0, 0, 0, size * 1.54, 0.32, size);
      K.ball(island, cream, 0, 0, 0, size, 4, size * 0.7);
      K.ball(island, '#74c968', 0, 2, 0, size * 0.84, 5, size * 0.58);
      for (let i = 0; i < 9; i++) {
        const tree = group(island, (r() - 0.5) * size, 5, (r() - 0.5) * size * 0.64);
        tree.rotation.z = r() * 0.7 - 0.35;
        K.tube(tree, '#ac703a', 0, 5, 0, 0.54, 11);
        for (let j = 0; j < 5; j++) {
          const leaf = group(tree, 0, 10, 0, (j * TAU) / 5);
          K.ball(leaf, j % 2 ? '#16af64' : '#6fd558', 0, 0, 3, 1.5, 0.5, 4.3, 0.21);
        }
      }
    }
    // Stack the limestone pillars from the sea bed to the flight line.
    // Their long axes stay vertical as the route bends around the headlands.
    for (let s = 5; s < 1000; s += 22) {
      const bridge = [93, 357, 709, 885].includes(s);
      for (const k of sides) {
        const open = (s > 154 && s < 305) || (s > 454 && s < 652) || s > 900;
        if (!bridge && (open ? k === 1 || r() < 0.48 : r() < 0.15)) continue;
        const channel = place(g, this.id, s, k * (bridge ? 45 : 47 + r() * 34), 0);
        channel.quaternion.identity();
        const floor = -L - channel.position.y - 4;
        const top = bridge ? 29 + r() * 18 : -40 + r() * 71;
        const mid = (floor + top) / 2,
          width = 14 + r() * 7;
        K.tube(channel, '#426177', 0, mid, 0, width, top - floor, width * 1.22);
        for (let n = 0; n < 7; n++) {
          const a = (n * TAU) / 7 + (k < 0 ? PI : 0),
            h = top - r() * 36;
          const x = width * Math.cos(a),
            z = width * Math.sin(a);
          const stream = n === 0 && (s % 66 === 5 || bridge);
          if (stream) continue;
          K.rock(channel, n % 2 ? '#687d86' : '#789391', x, (h + floor) / 2, z, 7, (h - floor) * 0.5, 8);
          K.rock(channel, '#537779', x, h - 14, z, 7.5, 9, 7.5);
          K.ball(channel, '#339065', x, h - 9, z, 6, 2.4, 6);
        }
        if (s % 66 === 5 || bridge) {
          const x = k * (width + 0.32);
          K.box(channel, '#65d6ef', x, mid, 0, 3, top - floor, 6);
          for (let j = -1; j <= 1; j++) K.box(channel, '#d2ffff', x + k * 1.55, mid, 2 * j, 0.2, top - floor, 0.44);
          K.ball(channel, '#b5fdff', x, top, 0, 2, 1.45, 3);
          for (let j = 0; j < 8; j++) K.ball(channel, '#bffcff', x + k * (j % 3), floor + 2, j - 4, 1.6, 2, 1.3);
        }
        K.ball(channel, '#319469', 0, top, 0, width * 1.05, 5, width * 1.21);
        for (let j = 0; j < 9; j++) {
          const x = (r() - 0.5) * width * 1.38,
            z = (r() - 0.5) * width * 1.38;
          K.ball(channel, j % 2 ? '#67c766' : '#3cac59', x, top + 4, z, 4, 3 + r() * 5, 4);
        }
      }
      if (bridge) {
        const arch = place(g, this.id, s, 0, 19);
        arch.quaternion.setFromAxisAngle(v.set(0, 1, 0), Math.atan(0.62 * Math.sin(forward(s) / 77)));
        K.box(arch, '#607680', 0, 9, 0, 94, 7, 12);
        for (let j = -6; j <= 6; j++) {
          K.rock(arch, j % 2 ? '#729780' : '#8d9c8b', j * 6, 5, 0, 6, 6 + r() * 3, 7);
          K.ball(arch, '#53bc61', j * 6, 14, 0, 7, 4, 7);
          K.tube(arch, '#2c885b', j * 6, 0, 0, 0.16, 3 + r() * 6);
        }
      }
    }
    for (let i = 0; i < 178; i++) {
      const s = r() * 1050;
      const cloud = place(g, this.id, s, (i % 2 ? 1 : -1) * (85 + 310 * r()), r() * 215 - 100);
      cloud.quaternion.identity();
      const size = 9 + 22 * r();
      for (let j = 0; j < 6; j++)
        K.ball(
          cloud,
          i % 4 ? '#ffffff' : '#d4e8ff',
          (r() - 0.5) * size * 1.5,
          (r() - 0.5) * size * 0.5,
          (r() - 0.5) * size,
          size,
          0.59 * size,
          size,
        );
    }
    for (let i = 0; i < 850; i++) {
      const a = i * 2.399,
        d = 16 + r() * 15;
      const gust = place(g, this.id, r() * (L - 48), d * Math.cos(a), d * Math.sin(a));
      K.tube(gust, '+#acfcff', 0, 0, 0, 0.022, 2 + r() * 8, 0.022, PI / 2);
    }
    const barge = (this.barge = group(this.scene, 0, -L, 0));
    K.box(barge, '#a23739', 0, -1.56, 0, 20, 2.45, 13);
    for (let i = -9; i < 10; i++) K.box(barge, i % 2 ? '#d88a4e' : '#f5ae5b', i, -0.22, 0, 0.97, 0.43, 12.4);
    for (const k of sides)
      for (const j of sides) {
        K.tube(barge, ink, 9 * k, 1, 5 * j, 0.19, 6);
        K.box(barge, '#ff484b', 9 * k + 1.4, 3, 5 * j, 2.85, 1.9, 0.1);
        K.tire(barge, '#f5f5ed', 9.84 * k, -0.9, 4 * j, 0.9, 0.9, 1, 0, PI / 2);
      }
    for (let i = 0; i < 80; i++) {
      const a = (i * TAU) / 80;
      K.box(
        barge,
        i % 2 ? gold : '#ffdd85',
        3.89 * Math.cos(a),
        0.69 + 0.5 * r(),
        3.89 * Math.sin(a),
        1 + r(),
        1.8,
        0.5,
        0,
        -a,
        0.6 * r() - 0.3,
      );
    }
    K.tube(barge, '#ff5040', 0, 0.02, 0, 3.5, 0.15);
    K.ring(barge, cream, 0, 0.13, 0, 2.3, 2.3, 1, PI / 2);
    K.tube(barge, cream, 0, 0.14, 0, 1.1, 0.08);
    K.batch(barge, 'nest barge');
    // Keep the centre of the deck clear for missed landings and rescues.
    this.deckFans = group(barge);
    this.seats = [];
    for (const side of sides) for (const z of [-4.15, -2.45, 2.45, 4.15]) {
      this.seats.push([6.65 * side, 0, z, Math.atan2(-6.65 * side, -z)]);
    }
    this.live.push((t) => {
      barge.position.x = -nest(t);
    });
  }

  reef() {
    const K = this.k,
      r = this.rand,
      g = this.decor;
    const reef = ['#ff5d61', '#ffa82e', '#eb55ba', '#b666ed', '#56d5cd'];
    const deep = new T.Color('#130e45'),
      shallows = this.scene.background.clone();
    this.streams = [];
    for (let s = -20; s < 1300; s += 8) {
      const a = place(g, this.id, s, 0, 0);
      const color = s < 440 ? '#5eb8b0' : s < 870 ? '#3e8898' : '#504291';
      K.box(a, color, 0, -14.65, 0, 106, 4, 11);
      for (let j = 0; j < 10; j++) {
        const x = r() * 26 - 13,
          z = r() * 8 - 4,
          size = r() * 1.3;
        K.rock(a, j % 2 ? '#458691' : color, x, -12.58, z, size, 0.45 * size, size);
        if (j % 4 === 0)
          for (let k = -1; k <= 1; k++) K.ball(a, s > 890 ? cyan : '#299787', x + k * 0.33, -11.8, z, 0.18, 1.4, 0.27, 0, 0, -k * 0.24);
      }
      for (const k of sides) {
        K.rock(a, color, k * (26 + r() * 6), -12, 0, 13, 6 + r() * 30, 16);
        for (let b = 0; b < 6; b++) {
          const x = k * (13.8 + r() * 7),
            z = r() * 8,
            y = -11 + r() * 3;
          K.rock(a, color, x, y - 2, z, 2.5, 3.6, 3);
          const coral = group(a, x, y, z, r() * TAU);
          const c = reef[Math.floor(r() * reef.length)];
          if (b % 2) {
            for (let j = -1; j <= 1; j++) {
              const h = 1 + r() * 5;
              K.pole(coral, c, [0, 0, 0], [j, h, 0], 0.36);
              K.ball(coral, s > 860 ? cyan : c, j, h, 0, 0.4);
              K.pole(coral, c, [j * 0.74, h * 0.74, 0], [j * 0.74, h * 0.85, 0.8], 0.22);
            }
          } else
            for (let j = -1; j <= 1; j++) {
              const h = r() * 5 + 1;
              K.tube(coral, c, j, h * 0.5, 0, 0.46, h);
              K.tire(coral, s > 865 ? pink : '#ffc675', j, h, 0, 0.42, 0.42, 0.58, PI / 2);
            }
        }
        if (s > 410 && s < 890 && (s - 4) % 32 === 0) {
          K.tube(a, '#85b8af', k * 13, 0, 0, 1.5, 26);
          for (const y of [-8, 8, 11]) K.box(a, '#d2ce9a', k * 13, y, 0, 4.4, 1.45, 4.4);
          if (k === 1) {
            K.box(a, '#76a29d', 0, 12.3, 0, 30, 2.4, 4.4);
            K.box(a, gold, 0, 11.5, 0, 30, 0.33, 4.56);
          }
        }
      }
      if ((s + 20) % 32 === 0) {
        for (const k of sides) {
          const a = place(this.scene, this.id, s, 0, k * 4.2);
          const stripe = group(a);
          for (const j of sides) for (const l of sides) K.box(stripe, cyan, j * 9 + l * 0.64, 0, 0, 1.81, 0.2, 0.43, 0, l * 0.64);
          K.batch(stripe, 'tide arrows');
          this.streams.push({ a, stripe, k });
        }
      }
    }
    for (let i = 0; i < 19; i++) {
      const school = place(this.scene, this.id, 22 + i * 67, i % 2 ? -10 : 10, i % 3 ? 4 : -4);
      for (let j = 0; j < 14; j++) {
        const x = r() * 3 - 1.5,
          y = r() * 3 - 1.5,
          z = r() * 9 - 4;
        K.ball(school, i % 2 ? '#feab22' : '#94f4ff', x, y, z, 0.22, 0.33, 0.78);
        K.cone(school, '#ff7f4a', x, y, z - 0.73, 0.33, 0.57, 0.17, PI / 2);
        K.ball(school, ink, x, y + 0.12, z + 0.59, 0.14, 0.09, 0.09);
      }
      K.batch(school, 'school');
      const base = school.quaternion.clone();
      this.live.push((t) => {
        school.quaternion.copy(base);
        school.rotateY(((1 - clamp(tide(t + 0.75) * (i % 3 ? 4 : -4), -1, 1)) * PI) / 2);
      });
    }
    // Leave the narrow colonnade clear of the rays' full wingspans.
    for (const s of [139, 375, 925, 1090]) {
      const manta = place(this.scene, this.id, s, 0, 12);
      K.ball(manta, '#226097', 0, 0, 0, 3.4, 1, 4.5);
      K.ball(manta, '#c6f9ff', 0, -0.47, 0, 3.35, 0.69, 4.46);
      for (const k of sides) {
        K.cone(manta, '#4378b3', k * 5, 0, 0, 3.3, 9, 0.63, 0, PI / 2, (-k * PI) / 2);
        K.ball(manta, ink, k * 1.2, 0, -3.9, 0.5);
      }
      K.pole(manta, ink, [0, 0, 3], [0, 1, 14], 0.16);
      K.batch(manta, 'manta');
      const p = manta.position.clone();
      this.live.push((t) => {
        manta.position.copy(p).add(v.set(7 * Math.sin(t * 0.46 + s), 1.4 * Math.cos(t + s), 0).applyQuaternion(manta.quaternion));
      });
    }
    for (let i = 0; i < 1700; i++) {
      const a = place(g, this.id, r() * 1240, (r() - 0.5) * 50, r() * 34 - 10);
      K.ball(a, '+#86f5ff', 0, 0, 0, r() * 0.09 + 0.03);
    }
    const goal = (this.egg = place(g, this.id, this.track.len, 0, 0));
    // Leave room for the swimmers to clear the line in front of the yolk.
    K.ball(goal, '#ffdf97', 0, 0, 32, 29, 36, 23);
    K.ball(goal, '#fc7821', 0, 0, 13, 16, 16, 6);
    K.ring(goal, yellow, 0, 0, 6.8, 14, 14, 8);
    for (let j = 0; j < 24; j++) {
      const angle = (j * TAU) / 24;
      K.ball(goal, j % 2 ? cyan : cream, 14 * Math.cos(angle), 14 * Math.sin(angle), 6.3, 0.52);
    }
    this.finish(goal, 0);
    this.live.push((t) => {
      for (const { stripe, k } of this.streams) stripe.rotation.y = ((1 - clamp(tide(t) * k * 5, -1, 1)) * PI) / 2;
    });
    this.depthTint = (s) => {
      this.scene.background.copy(shallows).lerp(deep, smooth(385, 1050, s));
      this.scene.fog.color.copy(this.scene.background);
    };
  }

  multibawk() {
    const g = this.decor,
      K = this.k,
      r = this.rand;
    this.stars();
    const track = (s, d = 0, h = 0) => place(g, this.id, s, d, h);
    const tunnels = [[284, 384, cyan], [751, 844, yellow]];
    const inTunnel = (s) => tunnels.some(([start, end]) => s > start - 5 && s < end + 5);
    // Extrude the enamel playfield and both guide rails on the same banked curve.
    const enamel = paint(768, 1024, (c) => {
      const shade = c.createLinearGradient(0, 0, 768, 0);
      shade.addColorStop(0, '#321544');
      shade.addColorStop(0.5, '#803786');
      shade.addColorStop(1, '#321544');
      c.fillStyle = shade;
      c.fillRect(0, 0, 768, 1024);
      for (let i = 0; i < 160; i++) {
        c.fillStyle = i % 2 ? '#ad538f' : '#bc7196';
        c.beginPath();
        c.arc(r() * 768, r() * 1024, 1 + r() * 2, 0, TAU);
        c.fill();
      }
      for (const k of sides) {
        c.save();
        c.translate(384, 0);
        c.scale(k, 1);
        for (let i = 0; i < 3; i++) {
          c.fillStyle = ['#ff5390', '#ff913c', '#ffd956'][i];
          c.fillRect(348 - 13 * i, 0, 8, 1024);
        }
        for (let j = 0; j < 4; j++) {
          c.save();
          c.translate(0, 256 * j);
          c.fillStyle = '#ffe36b';
          c.beginPath();
          c.moveTo(270, 30);
          c.lineTo(298, 65);
          c.lineTo(298, 102);
          c.lineTo(270, 67);
          c.lineTo(242, 102);
          c.lineTo(242, 65);
          c.fill();
          c.restore();
        }
        c.restore();
      }
      c.strokeStyle = '#cc689a';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(384, 512, 176, 0, TAU);
      c.stroke();
      c.fillStyle = '#ac508f';
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * PI) / 5,
          l = i % 2 ? 68 : 148;
        c.lineTo(384 + l * Math.sin(a), 512 - l * Math.cos(a));
      }
      c.fill();
    });
    enamel.map.wrapT = T.RepeatWrapping;
    const positions = [],
      uv = [],
      idx = [],
      rails = [[], []];
    for (let s = 0; s <= CIRCUIT; s += 2) {
      const n = positions.length / 3;
      if (n) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
      for (const k of sides) {
        const p = new T.Vector3(),
          rotation = new T.Quaternion();
        frameAt(this.id, s, k * 12.4, 0, p, rotation);
        positions.push(...p.toArray());
        uv.push((k + 1) / 2, (s / CIRCUIT) * 34);
        if (s === CIRCUIT) continue;
        rails[k < 0 ? 0 : 1].push(p.clone().add(v.set(0, 1.36, 0).applyQuaternion(rotation)));
        // Track d points right, while the local X axis points left.
        const a = track(s + 1, -k * 12.45);
        K.box(a, ink, 0, -0.33, 0, 1.08, 3.3, 2.5 + 26 * Math.abs(circuit.val(circuit.k, s)));
        const turn = bend(s);
        if (Math.abs(turn) > 0.064) {
          // Painted inside kerbs and chevrons on the outside of the bend.
          if (turn * k < 0) {
            const span = 2 * (1 - Math.abs(circuit.val(circuit.k, s)) * 11.28);
            K.box(a, s % 4 ? cream : '#f22654', -k * 1.17, 0.04, 0, 1.3, 0.08, span);
          }
          else if (s % 12 === 0 && !inTunnel(s) && !KICKERS.some((p) => Math.abs(s - p - 7) < 4)) {
            const sign = group(a, k * 1.88, 3.12, 0, -k * 0.96);
            K.tube(a, ink, k * 1.88, 0.6, 0, 0.26, 3.4);
            K.box(a, ink, k * 0.9, 0.25, 0, 2.2, 0.6, 0.6);
            K.box(sign, ink, 0, 0, 0, 0.32, 3.68, 4.56);
            for (const j of sides)
              K.box(sign, yellow, -k * 0.18, j * 0.59, 0, 0.1, 0.58, 2.1, j * 0.68);
          }
        }
        if (s % 6 === 0) K.ball(a, s % 12 ? yellow : cream, 0, 1.64, 0, 0.34);
      }
    }
    const deck = new T.BufferGeometry();
    deck.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    deck.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    deck.setIndex(idx);
    deck.computeVertexNormals();
    this.scene.add(new T.Mesh(deck, enamel));
    for (const points of rails) {
      const path = new T.CatmullRomCurve3(points, true);
      this.scene.add(new T.Mesh(new T.TubeGeometry(path, 640, 0.26, 8, true), new T.MeshBasicMaterial({ color: '#ff2879' })));
    }
    for (let s = 4; s < CIRCUIT; s += 22) {
      const a = track(s);
      for (const k of sides) {
        const h = 8 + 42 * r(),
          x = k * (29 + 32 * r());
        const tower = circuit.pos(s, -x);
        if (circuit.find(tower.x, tower.z).dist > 29) {
          const building = group(g, tower.x, tower.y, tower.z, tower.yaw);
          K.box(building, s < 390 ? '#26164c' : s < 790 ? '#183665' : '#451e53', 0, -22, 0, 13, h * 2, 15);
          for (let i = 0; i < 6; i++)
            K.box(building, i % 3 ? (s < 390 ? pink : s < 790 ? cyan : yellow) : cream, 0, h - 24 - 3 * i, 0, 13.35, 0.48, 15.33);
        }
        K.tube(a, ink, k * 13.8, -20, 0, 1.6, 43);
        K.box(a, gold, k * 14, -0.12, 0, 3.6, 1.4, 3);
        if (s % 44 === 4 && !inTunnel(s) && Math.abs(bend(s)) < 0.065) {
          const coil = group(a, k * 14, 2, 0);
          K.tube(coil, '#ce3158', 0, 2, 0, 1.04, 7);
          for (let i = 0; i < 5; i++) K.tire(coil, cream, 0, i, 0, 1, 1, 0.64, PI / 2);
          K.ball(coil, yellow, 0, 5.5, 0, 1.5);
        }
      }
    }
    // Two enclosed runs break up the open city skyline.
    for (const [start, end, accent] of tunnels) {
      for (let s = start; s <= end; s += 7) {
        const frame = track(s);
        K.ring(frame, ink, 0, 0, 0, 14.4, 16, 8);
        K.ring(frame, accent, 0, 0, -0.68, 14.36, 16, 1.4);
        for (let j = -5; j <= 5; j++) K.ball(frame, cream, 14.1 * Math.sin(j * 0.28), 15.7 * Math.cos(j * 0.28), -0.82, 0.28);
      }
    }
    // Both arms sweep forward from fixed pivots. Each view shows its own charge and release.
    this.paddles = KICKERS.map((s, i) => {
      for (let j = 0; j < 6; j++) {
        const a = track(s - j * 3.6 - 1);
        for (const k of sides) K.box(a, j % 2 ? yellow : cyan, k * 4.8, 0.054, 0, 10.3, 0.055, 1.05, 0, k * 0.35);
      }
      const pair = place(this.scene, this.id, s);
      const arms = sides.map((k) => {
        const pivot = group(pair, k * PIVOT, 0.21, 0);
        const arm = group(pivot);
        K.tube(track(s, -k * PIVOT), ink, 0, 0.11, 0, 1.5, 0.28);
        arm.scale.y = 0.55;
        K.tube(arm, cream, 0, 0, 0, 1.5, 1.22);
        K.tube(arm, pink, 0, 0.66, 0, 1.26, 0.24);
        K.box(arm, '#ed1647', -k * 5.3, 0, 0, 10.6, 0.96, 2.12);
        K.box(arm, cream, -k * 5.35, 0.5, 0, 8.4, 0.12, 1.36);
        K.tube(arm, gold, -k * 10.6, 0, 0, 1.06, 1);
        K.tube(arm, cream, -k * 10.6, 0.54, 0, 0.72, 0.12);
        K.batch(arm, 'flipper');
        const charge = group(arm);
        for (let j = 0; j < 5; j++)
          K.box(charge, cyan, -k * (2.1 + j * 1.6), 0.62, 0, 1.29, 0.12, 1.14);
        K.batch(charge, 'paddle lights');
        charge.visible = false;
        pivot.rotation.y = -k * FLIP_ANGLE;
        return { pivot, charge, k };
      });
      const gate = track(s + 7);
      for (const k of sides) K.tube(gate, ink, k * 13, 6, 0, 0.58, 12);
      K.box(gate, ink, 0, 12, 0, 27, 2.4, 1.6);
      K.box(gate, i % 2 ? cyan : pink, 0, 11, 0, 27, 0.25, 1.8);
      for (let j = -8; j <= 8; j++) K.ball(gate, j % 2 ? yellow : cream, j * 1.52, 12, -0.82, 0.36);
      return (r, time) => {
        // Show rivals' launches in the distance. Reset before this ball arrives.
        const flip = r.flip?.kicker === i ? r.flip : this.race.racers.find(
          (other) => other.flip?.kicker === i && time - other.flip.time < 0.52,
        )?.flip;
        const age = flip ? time - flip.time : 1;
        const strength = flip === r.flip ? 1 : smooth(6, 17, s - r.s);
        const kick = smooth(0, 0.105, age) * (1 - smooth(0.17, 0.52, age)) * (flip?.power ? 1 : 0.7) * strength;
        for (const { pivot, charge, k } of arms) {
          pivot.rotation.set(0, k * (-FLIP_ANGLE + kick * 0.94), -k * kick * 0.125, 'YXZ');
          charge.visible = (r.nextPaddle === i && r.armed) || (flip?.power && age < 0.23 && strength > 0.5);
        }
      };
    });
    const goal = track(CIRCUIT);
    // Tiered galleries straddle the last pair of support piers. Keep the
    // steps level and use their actual transform to place the spectators.
    this.seats = [];
    const stand = track(CIRCUIT - 24);
    const yaw = circuit.pos(CIRCUIT - 24).yaw;
    stand.rotation.set(0, yaw, 0);
    for (const side of sides) {
      const strip = side > 0 ? cyan : pink;
      K.box(stand, ink, side * 17.6, -0.82, 0, 8.8, 1.22, 21.8);
      for (const end of sides) {
        K.pole(stand, ink, [side * 13.8, -9, 0], [side * 21, -1, end * 9.3], 0.6);
        K.box(stand, gold, side * 21.6, 3.24, end * 10.5, 0.4, 7.02, 0.4);
        K.ball(stand, yellow, side * 21.6, 6.92, end * 10.5, 0.48);
      }
      K.box(stand, strip, side * 21.6, 6.18, 0, 0.22, 0.24, 21);
      for (let row = 0; row < 3; row++) {
        const x = side * (16.25 + row * 2.18), y = 2 + row * 1.58;
        K.box(stand, row === 1 ? '#803566' : '#552560', x, (y - 0.26) / 2, 0, 2.18, y + 0.26, 21.6);
        K.box(stand, strip, x - side * 1.09, y - 0.16, 0, 0.1, 0.2, 21.6);
        for (const end of sides) K.box(stand, strip, x, y - 0.16, end * 10.8, 2.22, 0.2, 0.1);
        for (let j = 0; j < 12; j++) {
          const z = (j - 5.5) * 1.73 + (row % 2 ? 0.4 : -0.4);
          const seat = new T.Vector3(x, y, z).applyQuaternion(stand.quaternion).add(stand.position);
          this.seats.push([seat.x, seat.y, seat.z, yaw - side * (PI / 2 + 0.35)]);
        }
      }
    }
    this.finish(goal, 0);
    K.box(goal, ink, 0, 10.55, 0.36, 25.6, 2.5, 0.52);
    K.ring(goal, gold, 0, 13.3, 0, 2.3, 2.3, 2.8);
    K.ball(goal, yellow, 0, 13.3, 0, 1.86);
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 2; j++)
        K.box(goal, (i + j) % 2 ? cream : ink, i - 11.5, 0.04, j - 0.5, 1, 0.07, 1);
    }
    for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
      const mark = track(-row * 4 - 1.55, (col - 1.5) * 3.8);
      K.box(mark, yellow, 0, 0.046, 0, 2.8, 0.06, 0.2);
      for (const k of sides) K.box(mark, yellow, 1.3 * k, 0.046, 0.45, 0.2, 0.06, 0.9);
    }
    this.bumpers = BUMPERS.map(([d, s], i) => {
      const g = place(this.scene, this.id, s, d);
      g.scale.set(0.69, 1, 0.69);
      const color = ['#ec355c', '#1aadd7', '#9448eb'][i % 3];
      K.tube(g, ink, 0, 0.25, 0, 3.19, 0.48);
      K.tube(g, cream, 0, 0.93, 0, 2.2, 1.4);
      K.tube(g, color, 0, 1.86, 0, 3, 0.73);
      K.tire(g, color, 0, 2.07, 0, 2.5, 2.5, 1.24, PI / 2);
      K.tube(g, yellow, 0, 2.29, 0, 1.93, 0.22);
      K.ball(g, cream, 0, 2.37, 0, 1.49, 0.67, 1.66);
      for (let j = 0; j < 12; j++) K.ball(g, yellow, 2.65 * Math.cos((j * PI) / 6), 2.43, 2.65 * Math.sin((j * PI) / 6), 0.2);
      K.batch(g, 'mushroom');
      return g;
    });
  }

  update(dt) {
    this.t += dt;
    const time = this.race.time;
    for (const f of this.live) f(time);
    for (const { a, o } of this.pickups) a.rotation.y = this.t * 2.4 + o.s;
  }
  focus(camera) {
    this.starlight?.position.copy(camera.position);
    // Skip both crowd draws while the deck is still far below this camera.
    if (this.deckFans) this.deckFans.visible = camera.position.distanceToSquared(this.barge.position) < 400 ** 2;
  }
  dispose() {
    const materials = new Set();
    this.scene.traverse((o) => {
      if (o.material && !o.material.userData.keep) materials.add(o.material);
    });
    release(this.scene);
    materials.forEach((m) => m.dispose());
  }
}
