import * as T from 'three';
import { group, kit, sides, ink, cream, gold, TAU, PI, paint, softenCloseup } from './tour-kit.js';
import { airlock, balloon, city, lunarDeck, reefStone } from './landmark-finishes.js';
import { badge, rivets, star } from './detail-art.js';
import { PALETTE } from '../ui/palette.js';
import { mantaRay } from './reef-life.js';
import { planet as gasGiant } from './set-finishes.js';
import { release } from './assets.js';
import { clamp, rng, smooth } from '../race/path.js';
import { CAST } from '../race/racer.js';
import {
  ARC,
  GAP,
  LEG,
  BUMPERS,
  gridSpot,
  KICKERS,
  ARM_ZONE,
  FLIP_ANGLE,
  PIVOT,
  CIRCUIT,
  circuit,
  bend,
  incline,
  mountainAngle,
  ridge,
  ridgeSlope,
  sector,
  moonTurn,
  moonRadius,
  moonCentre,
  moonFrame,
  weave,
  PIER,
  altitude,
  FLIGHT,
  PEAK,
  REEF,
  diveStart,
  DROP,
  nest,
  tide,
  tideOffset,
  obstacleD,
  obstacleH,
} from '../tracks/platinum.js';

const R = moonRadius,
  cyan = '+#47eafa',
  yellow = '+' + gold,
  pink = '+#fb4380';
const v = new T.Vector3(),
  q = new T.Quaternion(),
  axis = new T.Vector3(0, 0, 1);
const haze = { orbit: '#26164d', fall: '#84e2ff', reef: '#127ead', multibawk: '#170c39' };
export const orbitEye = { height: 6.7, back: 9.6 }; // high enough to see over the horizon and round the next bend

// Keep both the runner and the airborne rings in the same course frame.
export function frameAt(id, s, d, h, p, rot) {
  rot.identity();
  if (id === 'orbit') {
    // Swing sideways over the curve of the moon, then turn to face along the bend.
    const { flying, angle, up, along } = moonFrame(s), { x, slope, k } = weave(s), lean = x / R;
    rot.setFromAxisAngle(v.set(1, 0, 0), angle);
    p.set(-R * Math.sin(lean), up, along).add(v.set(0, R * (Math.cos(lean) - 1), 0).applyQuaternion(rot));
    rot.multiply(q.setFromAxisAngle(axis, lean)).multiply(q.setFromAxisAngle(v.set(0, 1, 0), -Math.atan(slope)));
    if (flying) rot.multiply(q.setFromAxisAngle(axis, 0.72 * Math.tanh(k * 24)));
    p.add(v.set(-d, h, 0).applyQuaternion(rot));
  } else if (id === 'fall') {
    const a = mountainAngle(s);
    const radius = ridge(a), dr = ridgeSlope(a);
    const roll = -(0.16 + 0.08 * Math.cos(3 * a)) * smooth(diveStart + 80, diveStart, s);
    rot.setFromEuler(new T.Euler(incline(s), a - Math.atan2(dr, radius), roll, 'YXZ'));
    p.set(PEAK - radius * Math.cos(a), altitude(s) - DROP, radius * Math.sin(a));
    p.add(v.set(-d, h, 0).applyQuaternion(rot));
  } else if (id === 'multibawk') {
    const road = circuit.pos(s);
    rot.setFromEuler(new T.Euler(-Math.atan(circuit.val(circuit.ty, s)), road.yaw, bend(s), 'YXZ'));
    p.set(road.x, road.y, road.z);
    p.add(v.set(-d, h, 0).applyQuaternion(rot));
  } else if (id === 'reef') {
    const a = TAU * s / REEF, radius = REEF / TAU;
    p.set(radius - (radius + d) * Math.cos(a), h - 62 * (1 - Math.cos(a)), (radius + d) * Math.sin(a));
    rot.setFromEuler(new T.Euler(Math.atan(62 * Math.sin(a) / radius), a, 0, 'YXZ'));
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
    this.scene.fog = new T.Fog(haze[this.id], sky ? 94 : 40, { orbit: 580, reef: 165, fall: 1080, multibawk: 370 }[this.id]);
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
    // Share geometry, camera fade and shaders across all moving hazards on this course.
    if (P.obstacles.length) {
      const hazards = kit(true);
      for (const o of P.obstacles) this.hazard(o, hazards);
    }
    K.batch(this.decor, this.id, this.id === 'reef' ? 'volume' : true);
  }

  hazard(o, K) {
    const g = group(this.scene),
      a = group(g),
      r = this.rand;
    a.scale.setScalar(o.size);
    if (o.kind === 'rock') {
      K.rock(a, '#976882', 0, 0, 0, 1.09);
      for (let i = 0; i < 10; i++) K.rock(a, i % 3 ? '#673f66' : '#d5a7aa', r() - 0.5, r() - 0.5, -0.78, 0.27);
    } else if (o.kind === 'balloon') {
      a.rotation.x = -incline(o.s);
      // All the gores and embroidered bands share one envelope.
      K.ball(a, this.envelope, 0, 0, 0, 1.02, 1.28, 1.02);
      K.box(a, gold, 0, -1.47, 0, 0.69, 0.13, 0.69);
      K.box(a, '#c37840', 0, -1.69, 0, 0.62, 0.55, 0.62);
      for (const k of sides) K.pole(a, ink, [k * 0.28, -1.68, 0], [k * 0.56, -0.75, 0], 0.036);
    } else if (o.kind === 'storm') {
      for (let i = 0; i < 9; i++) K.ball(a, i % 2 ? '#554f82' : '#454277', r() * 1.7 - 0.85, r() - 0.5, r(), 0.67);
      for (const k of sides)
        for (let j = 0; j < 3; j++)
          K.box(a, yellow, k * (0.3 + 0.11 * (j % 2)), 0.4 - j * 0.35, -0.61, 0.12, 0.56, 0.12, 0, 0, j % 2 ? -0.9 : 0.54);
    } else if (o.kind === 'jelly') {
      K.ball(a, '#ff5196', 0, 0.31, 0, 1, 0.76, 1);
      for (let i = 0; i < 10; i++) {
        const angle = TAU * i / 10;
        K.bead(a, i % 2 ? '#ffb3d4' : '#ffe698', 0.74 * Math.cos(angle), 0.8, 0.74 * Math.sin(angle), 0.085);
      }
      for (const k of sides) K.bead(a, '#ffad9d', 0.5 * k, 0.24, -0.84, 0.116, 0.056, 0.072);
      K.tire(a, pink, 0, 0.11, 0, 0.83, 0.83, 0.44, PI / 2);
      for (let i = 0; i < 8; i++)
        K.bead(a, '#f388f8', 0.6 * Math.sin((i * PI) / 4), -0.56, 0.6 * Math.cos((i * PI) / 4), 0.092, 0.54 + r() * 0.36, 0.092);
      for (const k of sides) K.bead(a, ink, k * 0.29, 0.35, -0.92, 0.096, 0.14, 0.092);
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
    // The runway follows a broad spherical cap. Round off the underside
    // inside the loop so neighbouring moons and the flight lanes stay clear.
    const profile = [[0, R - 110], [44, R - 104], [78, R - 88], [100, R - 66], [106, R - 47], [102, R - 31]]
      .map(([x, y]) => new T.Vector2(x, y));
    for (let i = 24; i >= 0; i--) {
      const a = (moonTurn / 2 + 0.015) * i / 24;
      profile.push(new T.Vector2((R - 0.42) * Math.sin(a), (R - 0.42) * Math.cos(a)));
    }
    const crust = new T.LatheGeometry(profile, 96), observatory = airlock();
    // The road is one strip, so it stays in one piece round the bends.
    const strip = (from, to, half, looks, pick) => {
      const points = [], uvs = [], geometry = new T.BufferGeometry(), at = new T.Vector3(), turn = new T.Quaternion();
      for (let s = from, n = 0; s < to; s += 2, n += 6) {
        const corner = (ds, k) => { frameAt(this.id, s + ds, k * half, 0, at, turn); points.push(at.x, at.y, at.z); uvs.push((k + 1) / 2, ds / 2); };
        for (const [ds, k] of [[0, -1], [0, 1], [2, -1], [2, -1], [0, 1], [2, 1]]) corner(ds, k);
        geometry.addGroup(n, 6, pick(s - from));
      }
      geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
      geometry.computeVertexNormals();
      const road = new T.Mesh(geometry, looks);
      road.receiveShadow = true;
      this.scene.add(road);
    };
    const flat = (color) => new T.MeshStandardMaterial({ color, roughness: 0.75 });
    const stripe = flat('#545687'), hot = [flat('#f88c30'), flat('#ffcb45')];
    const palette = [
      ['#766c9d', '#413c69', cyan],
      ['#e8966e', '#9f5254', yellow],
      ['#47abbf', '#335692', pink],
    ];
    for (let i = 0; i < 3; i++) {
      const [dust, crater, beacon] = palette[i], deck = lunarDeck(crater);
      const moon = group(g, 0, moonCentre * Math.cos(i * sector), moonCentre * Math.sin(i * sector));
      moon.rotation.x = i * sector;
      const sphere = new T.Mesh(crust, new T.MeshStandardMaterial({ color: dust, flatShading: true }));
      sphere.position.copy(moon.position);
      sphere.quaternion.copy(moon.quaternion);
      this.scene.add(sphere);
      // Where the road runs, seen from this moon's own centre.
      const back = moon.quaternion.clone().invert();
      const way = Array.from({ length: 46 }, (_, j) => {
        const p = new T.Vector3();
        frameAt(this.id, i * LEG + j * 4, 0, 0, p, new T.Quaternion());
        return p.sub(moon.position).applyQuaternion(back);
      });
      for (let j = 0; j < 135; j++) {
        const radius = 86 * Math.sqrt(r()), a = r() * TAU, x = radius * Math.sin(a);
        const spot = new T.Vector3(x, Math.sqrt(R * R - radius * radius), radius * Math.cos(a));
        if (way.some((p) => p.distanceTo(spot) < 19)) continue;
        const d = group(moon, spot.x, spot.y, spot.z);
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
          const dist = 19 + r() * 5;
          const seat = place(g, this.id, s, k * dist, Math.sqrt((R - 0.6) ** 2 - dist ** 2) - R);
          seat.rotateZ(k * Math.asin(dist / R));
          if (i === 0) {
            K.tube(seat, ink, 0, 0, 0, 4.7, 2.5);
            K.tire(seat, cyan, 0, 1, 0, 4.1, 4.1, 1.3, PI / 2);
            if ((n + k + 1) % 3) {
              K.ball(seat, observatory, 0, 1, 0, 4.2, 4.6, 4.2);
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
              for (let j = 0; j < 6; j++) {
                const a = j*PI/3;
                K.pole(dish, '#634a99', [0,-1.17,0], [4.96*Math.cos(a),-0.29,4.96*Math.sin(a)], 0.13);
              }
              K.ball(dish, '#374287', 0, -0.94, 0, 2.5, 0.64, 2.5);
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
      strip(i * LEG, i * LEG + ARC, 11.5, [deck, stripe, ...hot], (s) => (s >= 144 ? (s % 4 ? 2 : 3) : s % 8 ? 0 : 1));
      for (let s = 0; s < ARC; s += 2) {
        const a = place(g, this.id, i * LEG + s + 1), bend = weave(i * LEG + s + 1);
        // Round a bend the outside edge is longer than the inside one.
        const span = (x) => bend.stretch * (1 + bend.k * x);
        if (s < 144) {
          // Arrows on the outside of every bend, pointing the way it goes.
          if (s % 10 === 0 && Math.abs(bend.k) > 0.017) {
            const way = Math.sign(bend.k), board = group(a, way * 13.2, 2.05, 0, way * 0.3);
            K.box(board, ink, 0, 0, 0, 3.5, 2.1, 0.3);
            for (const j of sides) {
              K.tube(a, ink, way * (13.2 + j * 1.2), 0.5, 0.1, 0.13, 2);
              for (const x of [-0.72, 0.72]) K.box(board, i === 1 ? yellow : beacon, x, j * 0.34, -0.2, 1.16, 0.4, 0.1, 0, 0, j * way * 0.66);
            }
          }
          for (const k of sides) {
            K.box(a, i === 1 ? '+#ff5c29' : beacon, k * 8.6, 0.045, 0, 0.16, 0.05, 2.07 * span(k * 8.6));
            if (!(s % 10)) K.box(a, cream, k * 7.8, 0.05, 0, 1.4, 0.07, 0.33);
            if (!(s % 18)) K.box(a, '#ddd9fa', k * 1.2, 0.06, 0, 2.72, 0.08, 0.38, 0, k * 0.54);
          }
        }
        for (const k of sides) {
          K.box(a, ink, k * 11, -0.32, 0, 0.85, 1.17, 2.06 * span(k * 11));
          if (!(s % 4)) K.box(a, beacon, k * 11, 0.32, 0, 0.55, 0.18, 1.84 * span(k * 11));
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
        K.tube(sat, ink, 0, 3.58, 0, 0.13, 2.2);
        K.ball(sat, pink, 0, 4.72, 0, 0.38);
        K.tube(sat, '#464385', 0, -1.78, 0, 1.43, 0.61);
        for (const k of sides) {
          K.box(sat, '#dadbee', k * 6, 0, 0, 10, 3.5, 0.29);
          for (let b = 0; b < 5; b++) K.box(sat, '#2952ad', k * (2 + b * 1.97), 0, 0, 1.84, 3.22, 0.31);
          K.box(sat, '#81c5ff', k*6, 0, 0, 9.94, 0.12, 0.33);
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
      // Align the cloud bands with the ring plane, then turn the atmosphere.
      planet.rotation.set(0.51 - PI/2, 0, k*0.25, 'ZXY');
      const clouds = gasGiant(k < 0);
      clouds.map.wrapS = T.RepeatWrapping;
      this.live.push(t => { clouds.map.offset.x = k*t*0.009; });
      K.ball(planet, clouds, 0, 0, 0, 77);
      K.ring(planet, k < 0 ? '#67d8ff' : '#ffc878', 0, 0, 0, 105, 105, 9, PI/2);
      K.ring(planet, '#efceff', 0, 0, 0, 129, 129, 4, PI/2);
    }
    const line = place(g, this.id, 0);
    for (let s = -11; s < 0; s += 2) {
      const pad = place(g, this.id, s);
      K.box(pad, '#565285', 0, -0.22, 0, 23, 0.44, 2.06);
      for (const side of sides) K.box(pad, cyan, 11 * side, 0, 0, 0.42, 0.22, 2.08);
    }
    for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++)
      K.box(line, (i + j) % 2 ? cream : ink, (i - 9.5) * 1.1, 0.035, -0.5 - j, 1.1, 0.07, 1);
    this.finish(line, 0);
  }

  // Circuits share one arch with a per-camera message. The three flight
  // lines are fixed to their own altitude, with only the last on the deck.
  lapBoard(g, deck = false) {
    this.boards = Array.from({ length: this.race.laps }, (_, i) => {
      const finish = i === this.race.laps - 1, last = i === this.race.laps - 2;
      const flyby = deck && !finish;
      const width = flyby ? 44 : deck ? 11 : 23, height = flyby ? 4.2 : deck ? 1.72 : 2.36;
      const columns = Math.round(width * 2 / height), w = columns * 64;
      const label = finish ? 'FINISH' : last ? 'FINAL LAP' : 'LAP ' + (i + 2);
      const material = paint(w, 128, (c) => {
        c.fillStyle = ink;
        c.fillRect(0, 0, w, 128);
        c.fillStyle = cream;
        for (let j = 0; j < columns; j++) c.fillRect(64 * j, (j % 2) * 64, 64, 64);
        c.font = '83px "Bowlby One", sans-serif';
        const size = c.measureText(label).width + 72;
        c.fillStyle = ink;
        c.fillRect((w - size) / 2 - 8, 0, size + 16, 128);
        c.fillStyle = finish ? gold : last ? PALETTE.comb : PALETTE.teal;
        c.fillRect((w - size) / 2, 0, size, 128);
        c.fillStyle = finish ? ink : cream;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, w / 2, 68);
      }, { unlit: true });
      const panel = new T.Mesh(new T.PlaneGeometry(width, height), material);
      panel.name = label;
      panel.visible = deck || i === 0;
      if (flyby) {
        panel.position.copy(this.flybys[i].position).add(v.set(0, 15, -0.4));
        panel.rotateY(PI);
        this.scene.add(panel);
      } else if (deck) {
        // Use the near edge so the nest and open canopy don't hide the text.
        panel.position.set(0, 0.04, -5.27);
        panel.rotation.x = -PI / 2;
        panel.rotateZ(PI);
        g.add(panel);
      } else {
        panel.position.set(0, 10.575, -0.24).applyQuaternion(g.quaternion).add(g.position);
        panel.quaternion.copy(g.quaternion);
        panel.rotateY(PI);
        this.scene.add(panel);
      }
      return panel;
    });
  }

  finish(g, y) {
    this.lapBoard(g);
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
    this.envelope = softenCloseup(balloon());
    const sea = group(g, 0, -L - 2.3, 0);
    K.box(sea, '#13afcb', 0, -5, 0, 5500, 10, 5500);
    for (let i = 0; i < 1200; i++)
      K.bulb(sea, i % 3 ? '#81f6f5' : '#0393bf', (r() - 0.5) * 1350, 0.01, (r() - 0.5) * 1350, 1 + r() * 12, 0.1, 0.5 + r() * 1.6);
    for (let j = 0; j < 32; j++) {
      const a = j * 2.4,
        distance = 330 + r() * 620,
        size = 13 + r() * 63;
      const island = group(sea, PEAK + Math.cos(a) * distance, 0, Math.sin(a) * distance, a);
      K.ball(island, '#51e6da', 0, 0, 0, size * 1.54, 0.32, size);
      K.ball(island, cream, 0, 0, 0, size, 4, size * 0.7);
      K.ball(island, '#74c968', 0, 2, 0, size * 0.84, 5, size * 0.58);
      for (let i = 0; i < 9; i++) {
        const tree = group(island, (r() - 0.5) * size, 5, (r() - 0.5) * size * 0.64);
        tree.rotation.z = r() * 0.7 - 0.35;
        K.tube(tree, '#ac703a', 0, 5, 0, 0.54, 11);
        for (let j = 0; j < 5; j++) {
          const leaf = group(tree, 0, 10, 0, (j * TAU) / 5);
          K.bead(leaf, j % 2 ? '#16af64' : '#6fd558', 0, 0, 3, 1.5, 0.5, 4.3, 0.21);
        }
      }
    }
    // A single continuous mountainside with snow at the summit, a forest
    // belt and exposed lower cliffs. Keep the outer ridges inside the flight lane.
    const peak = group(g, PEAK, -L, 0);
    const layers = [
      [-8, 138, '#396b76'], [160, 130, '#507989'], [270, 135, '#709785'],
      [320, 124, '#48a666'], [390, 119, '#367c69'], [490, 117, '#70859a'],
      [566, 119, '#90aacc'], [625, 103, '#c3e8fa'], [666, 82, '#eff8ff'],
      [714, 41, '#e0f0ff'], [745, 22, '#f5fcff'], [760, 0, '#ffffff'],
    ];
    const vertices = [], colors = [], ridge = [];
    const facets = 48;
    for (let i = 0; i < facets; i++) {
      const a = TAU * i / facets;
      const fold = 9 * Math.cos(a * 7) + 6 * Math.sin(a * 11);
      ridge.push(layers.map(([height, width]) => {
        const rad = width ? width + fold - r() * 7 : 0;
        const lean = smooth(620, 760, height);
        return [PEAK - rad * Math.cos(a) - 26 * lean,
          (width ? height + r() * (37 + 20 * lean) - 22 : height) - L, rad * Math.sin(a) + lean * 17];
      }));
    }
    for (let i = 0; i < facets; i++) {
      const left = ridge[i], right = ridge[(i + 1) % facets];
      for (let j = 1; j < layers.length; j++) {
        const color = new T.Color(layers[j][2]).multiplyScalar(0.84 + 0.23 * r());
        vertices.push(...left[j - 1], ...right[j - 1], ...right[j]);
        if (j < layers.length - 1) vertices.push(...left[j - 1], ...right[j], ...left[j]);
        while (colors.length < vertices.length) colors.push(color.r, color.g, color.b);
      }
    }
    const cliff = new T.BufferGeometry();
    cliff.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    cliff.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    cliff.computeVertexNormals();
    this.scene.add(new T.Mesh(cliff, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })));
    // Tile alternating streaks at the lip. Offset the UVs, so the springs
    // and the plunge pools stay anchored to the mountain as the water falls.
    const cascade = paint(128, 512, c => {
      c.fillStyle = '#56c5ed';
      c.fillRect(0, 0, 128, 512);
      for (let j=0; j<24; j++) {
        c.fillStyle = ['#c1ffff', '#8febff', '#82d3ed', '#d8ffff'][j%4];
        for (const y of [-512, 0]) c.fillRect(j*53%128, y + j*149%512, 2 + j%6, 63 + j*31%210);
      }
      for (const x of [0,123]) c.fillRect(x, 0, 5, 512);
    });
    cascade.map.wrapT = T.RepeatWrapping;
    cascade.map.repeat.y = 8;
    this.live.push(t => { cascade.map.offset.y = t*0.59; });
    // Crags and snow shelves meet the central massif. The long falls begin
    // at a spring on a shelf and run all the way down to sea level.
    for (let i = 0; i < 44; i++) {
      const a = TAU * i / 44;
      const ledge = group(peak, -117 * Math.cos(a), 0, 117 * Math.sin(a), a);
      const snow = i % 3 === 0;
      const height = snow ? 535 + r() * 103 : 275 + r() * 200;
      const width = 19 + 8 * r();
      K.tube(ledge, snow ? '#627b9b' : '#53797c', 0, height / 2 - 3, 0, width, height + 6, 18);
      for (let y = 95; y < height - 33; y += 54) {
        const face = y > 500 ? '#a1bed6' : y > 330 ? '#477974' : '#687d92';
        K.rock(ledge, face, -9, y, 0, 21 + r() * 4, 43 + r() * 12, 18 + r() * 8, 0, r() * 0.4);
        if (r() > 0.53) {
          K.rock(ledge, y > 500 ? '#ddf5ff' : '#5aa36a', -14, y + 12, 0, 21, 6, 17);
          for (const k of sides) K.rock(ledge, face, -19, y - 4, k * 6, 13, 18, 9);
        }
      }
      K.rock(ledge, snow ? '#96afc9' : '#759693', 0, height - 22, 0, width + 4, 42, 24);
      K.ball(ledge, snow ? '#e1f5ff' : '#5eb867', 0, height + 6, 0, width + 1, 12, 20);
      if (snow) {
        K.rock(ledge, '#a5bfd7', 9, height + 12, 0, 21, 34, 19, 0, a, -0.25);
        K.rock(ledge, '#ecf9ff', 10, height + 29, 0, 18, 19, 15, 0, a, -0.25);
      } else {
        for (let j = 0; j < 7; j++) {
          const x = r() * 24 - 12, z = r() * 20 - 10, h = 9 + r() * 14;
          K.tube(ledge, '#604944', x, height + 15, z, 0.78, 12);
          K.cone(ledge, '#166656', x, height + 17 + h / 2, z, 5.4, h);
          K.cone(ledge, '#2c9875', x, height + 21 + h / 2, z, 4.1, h);
        }
      }
      if (i % 9 === 3) {
        K.ball(ledge, '#6fdaed', -22, height + 11, 0, 17, 4, 7);
        K.box(ledge, cascade, -37, height / 2 + 2, 0, 2.2, height + 18, 11.28);
        for (let j = -3; j <= 3; j++) {
          K.ball(ledge, '#c1ffff', -37.2, height + 10, j*1.6, 1.6, 2.1 + Math.cos(j*3), 1.3);
          K.ball(ledge, '#c1ffff', -37 + r() * 3, 1, j * 2, 5, 3 + r() * 4, 5);
        }
      }
    }
    // Stone bridges cross the route at different elevations. Subsequent
    // passes fly below them, making the descent visible from above and below.
    for (const s of [242, 785, 1710, 2230, 2824, 3260]) {
      const a = mountainAngle(s), height = altitude(s) + 31;
      const pass = group(peak, 0, 0, 0, a);
      K.tube(pass, '#547180', -240, height / 2 - 4, 0, 17, height + 8, 22);
      // Buttress both ends of the bridge with staggered rock shelves.
      for (let y = 0; y < height; y += 39) {
        const x = -244 + 4 * Math.sin(y * 0.03 + a);
        const width = 22 + r() * 4;
        const color = y > 510 ? '#93a9c9' : y > 330 ? '#638a92' : '#637a8e';
        K.rock(pass, color, x, y, 0, width, 38, 27, 0.12, 0, 0.08);
        K.rock(pass, '#567280', x - 15, y - 5, 16, 20, 54, 23);
        if (y < height - 45) {
          K.rock(pass, y > 510 ? '#e5f8ff' : '#58a764', x - 2, y + 14, -9, width, 7, 27);
          for (let j = 0; j < 5; j++)
            K.cone(pass, y > 510 ? '#bad8f7' : '#26795c', x - 14 + j * 6, y + 23, -27, 4, 12 + r() * 11);
        }
      }
      K.rock(pass, '#819296', -240, height - 3, 0, 21, 21, 24);
      K.ball(pass, height > 530 ? cream : '#46a964', -240, height + 10, 0, 22, 8, 26);
      K.box(pass, '#557083', -173, height, 0, 154, 8, 15);
      for (const k of sides) {
        K.box(pass, '#db6941', -173, height+9, 8.7*k, 154, 1.6, 1.5);
        for (let i = 0; i <= 14; i++) {
          const x = -249 + i*10.86;
          K.box(pass, '#913f39', x, height+3, 8.7*k, 1.34, 13, 1.48);
          if (i%2 === 0) K.ball(pass, yellow, x, height+10.2, 8.7*k, 1.42);
        }
      }
      for (const x of [-129, -237]) K.rock(pass, '#7f949c', x, height - 13, 0, 24, 36, 18);
      for (let j = 0; j < 15; j++) {
        const x = -119 - j * 9;
        K.rock(pass, j % 2 ? '#718a94' : '#8ba0a2', x, height - 1, 0, 9, 7 + r() * 4, 10);
        K.ball(pass, height > 530 ? '#def2fe' : '#52ae71', x, height + 5, 0, 8, 4, 9);
      }
    }
    for (let i = 0; i < 96; i++) {
      const a = i * 2.4, d = 335 + r() * 342;
      const cloud = group(peak, Math.cos(a) * d, 130 + r() * 490, Math.sin(a) * d);
      const size = 13 + r() * 32;
      for (let j = 0; j < 6; j++) K.ball(cloud, i % 4 ? '#ffffff' : '#d4e8ff',
        (r() - 0.5) * size * 1.5, (r() - 0.5) * size * 0.5, (r() - 0.5) * size, size, 0.59 * size, size);
    }
    // The launch pier juts out from the summit on a long gantry, and slopes
    // with the flight line so every bird starts with its feet on the planks.
    const pier = place(g, this.id, PIER - 11);
    const timber = ['#e3ab62', '#cc8d47'], beam = '#8a4b2c';
    for (let i = 0; i < 23; i++) K.box(pier, timber[i % 2], 0, -0.24, i - 11.5, 27, 0.44, 0.96);
    for (let i = -9; i <= 9; i++) K.box(pier, i % 2 ? cream : PALETTE.comb, i * 1.42, 0.02, 10.35, 1.42, 0.1, 1.3);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) K.box(pier, (i + j) % 2 ? cream : ink, (i - 11.5) * 1.08, 0.01, 7.1 + j * 1.08, 1.08, 0.07, 1.08);
    for (const z of [-11, -4, 3, 10]) K.box(pier, beam, 0, -0.85, z, 27.4, 0.8, 0.8);
    for (const k of sides) {
      K.box(pier, beam, k * 13.6, -0.35, -0.5, 0.7, 1.1, 23.4);
      for (let z = -11; z <= 5; z += 4) {
        // Leave a way on from the gantry.
        if (k > 0 && z === -7) continue;
        K.tube(pier, beam, k * 13.6, 1.1, z, 0.2, 2);
        K.ball(pier, gold, k * 13.6, 2.2, z, 0.32);
        if (z < 5 && !(k > 0 && z === -11)) K.pole(pier, cream, [k * 13.6, 1.8, z], [k * 13.6, 1.8, z + 4], 0.07);
      }
      // Masts and a line of flags over the edge.
      K.tube(pier, beam, k * 13.6, 4.9, 9.4, 0.3, 10.6);
      K.ball(pier, gold, k * 13.6, 10.5, 9.4, 0.55);
      K.pole(pier, beam, [k * 9, -0.9, 9], [k * 9 + 34, -27, -3], 0.42);
      K.pole(pier, beam, [k * 9, -0.9, -9], [k * 9 + 34, -27, -7], 0.42);
      K.box(pier, beam, 48, 0.75, -7 + k * 2.9, 69, 0.24, 0.24);
      for (let x = 15; x < 82; x += 5.5) K.tube(pier, beam, x, 0.1, -7 + k * 2.9, 0.16, 1.8);
    }
    const sag = (u) => 10 - 6.4 * u * (1 - u);
    for (let i = 0; i < 18; i++) {
      const u = (i + 0.5) / 18, x = (u - 0.5) * 27.2;
      K.cone(pier, [PALETTE.comb, PALETTE.yolk, PALETTE.teal, cream][i % 4], x, sag(u) - 0.62, 9.4, 0.52, 1.1, 0.08, PI);
      K.pole(pier, cream, [x - 0.76, sag(i / 18), 9.4], [x + 0.76, sag((i + 1) / 18), 9.4], 0.05);
    }
    for (let x = 14; x < 84; x += 1.5) K.box(pier, timber[Math.round(x / 1.5) % 2], x, -0.3, -7, 1.42, 0.3, 5.8);
    for (let x = 14; x < 74; x += 12) {
      K.pole(pier, beam, [x, -0.6, -7], [x + 12, -5.5, -7], 0.26);
      K.pole(pier, beam, [x, -5.5, -7], [x + 12, -0.6, -7], 0.26);
    }
    K.box(pier, beam, 45, -5.6, -7, 64, 0.5, 0.7);
    K.rock(pier, '#96afc9', 84, -9, -7, 30, 24, 34);
    K.ball(pier, '#ecf9ff', 86, 2, -7, 16, 5, 17);
    // The two fly-through banners hang between pairs of festival balloons.
    this.flybys = [DROP, 2 * DROP].map((s, i) => {
      const gate = place(g, this.id, s);
      gate.quaternion.identity();
      K.box(gate, ink, 0, 15, 0, 45, 4.6, 0.68);
      for (const side of sides) {
        const x = side * 22;
        K.tube(gate, gold, x, -3, 0, 0.36, 2.6, 0.36, 0, 0, PI / 2);
        K.ball(gate, i ? '#ff5845' : '#21bcca', x, 31, 0, 7.2, 9.7, 7.2);
        K.tube(gate, cream, x, 31, 0, 7.29, 2.1);
        K.tube(gate, gold, x, 23, 0, 4.4, 0.88);
        for (const k of sides) K.pole(gate, ink, [x, 16, 0], [x + 3 * k, 23, 0], 0.14);
        K.box(gate, i ? '#fc4945' : '#1faac3', x, 5, 0, 2.1, 16, 0.2);
        for (let j = 0; j < 4; j++) K.box(gate, cream, x, j * 3, -0.12, 2.12, 0.9, 0.08);
      }
      return gate;
    });
    for (let i = 0; i < 1700; i++) {
      const a = i * 2.399,
        d = 16 + r() * 15;
      const gust = place(g, this.id, r() * (FLIGHT - 48), d * Math.cos(a), d * Math.sin(a));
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
    this.lapBoard(barge, true);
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
    const columns = reefStone();
    const reef = ['#ff5d61', '#ffa82e', '#eb55ba', '#b666ed', '#56d5cd'];
    const deep = new T.Color('#130e45'),
      shallows = this.scene.background.clone();
    this.reefCurrents();
    for (let s = 4; s < REEF; s += 8) {
      const a = place(g, this.id, s, 0, 0);
      const shore = Math.min(s, REEF - s);
      const color = shore < 220 ? '#5eb8b0' : shore < 440 ? '#3e8898' : '#504291';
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
          K.tube(a, columns, k * 13, 0, 0, 1.5, 26);
          for (const y of [-6, 6]) K.box(a, gold, k*13, y, 0, 3.36, 0.35, 3.36);
          K.box(a, '#344576', k*13, 2.3, -1.6, 2.7, 2.7, 0.5, 0, 0, PI/4);
          K.box(a, gold, k*13, 2.3, -1.89, 2.24, 2.24, 0.16, 0, 0, PI/4);
          K.box(a, cyan, k*13, 2.3, -2.03, 1.4, 1.4, 0.18, 0, 0, PI/4);
          for (const y of [-8, 8, 11]) K.box(a, '#d2ce9a', k * 13, y, 0, 4.4, 1.45, 4.4);
          if (k === 1) {
            K.box(a, '#76a29d', 0, 12.3, 0, 30, 2.4, 4.4);
            K.box(a, gold, 0, 11.5, 0, 30, 0.33, 4.56);
            for (let j = -5; j <= 5; j++) K.box(a, j%2 ? gold : '#256f7f', j*2.47, 12.52, -2.28, 1.14, 1.14, 0.38, 0, 0, PI/4);
          }
        }
      }
    }
    for (let i = 0; i < 19; i++) {
      const s = 22 + i * 67, depth = i % 3 ? 4 : -4;
      const bank = (i % 2 ? -1 : 1) * (s > 396 && s < 905 ? 8 : 9.4);
      const school = place(this.scene, this.id, s, bank, depth);
      for (let j = 0; j < 14; j++) {
        const x = r() * 3 - 1.5,
          y = r() * 3 - 1.5,
          z = r() * 5 - 2.5;
        K.ball(school, i % 2 ? '#feab22' : '#94f4ff', x, y, z, 0.22, 0.33, 0.78);
        K.cone(school, '#ff7f4a', x, y, z - 0.73, 0.33, 0.57, 0.17, PI / 2);
        K.ball(school, ink, x, y + 0.12, z + 0.59, 0.14, 0.09, 0.09);
      }
      K.batch(school, 'school');
      this.live.push((t) => {
        const change = t + 0.75;
        const along = s + Math.sign(depth)*5*tideOffset(change);
        frameAt(this.id, along, bank, depth + 0.47*Math.sin(t*1.62+i), school.position, school.quaternion);
        school.rotateY((1 - clamp(tide(change)*depth, -1, 1))*PI/2);
        school.rotateZ(0.15*Math.sin(t*2.4 + i));
      });
    }
    // Leave the narrow colonnade clear of the rays' full wingspans.
    for (const s of [139, 375, 925, 1090]) {
      this.live.push(mantaRay(place(this.scene, this.id, s, 0, 12.7), K, s));
    }
    for (let i = 0; i < 1700; i++) {
      const a = place(g, this.id, r() * 1240, (r() - 0.5) * 50, r() * 34 - 10);
      K.ball(a, '+#86f5ff', 0, 0, 0, r() * 0.09 + 0.03);
    }
    const goal = (this.egg = place(g, this.id, this.track.len, 0, 0));
    // The golden arch is open all the way back into the shallows.
    K.ring(goal, gold, 0, 0, 1.4, 15.2, 16.2, 3);
    K.ball(goal, '#ffdf97', 0, 16.5, 1.4, 3.6, 4.5, 2);
    K.ball(goal, yellow, 0, 16.5, -0.35, 2.1, 2.1, 0.7);
    for (let j = 0; j < 24; j++) {
      const angle = (j * TAU) / 24;
      K.ball(goal, j % 2 ? cyan : cream, 15.2 * Math.cos(angle), 16.2 * Math.sin(angle), 0.94, 0.52);
    }
    this.finish(goal, 0);
    this.depthTint = (s) => {
      this.scene.background.copy(shallows).lerp(deep, smooth(100, 580, Math.min(s, REEF - s)));
      this.scene.fog.color.copy(this.scene.background);
    };
  }

  reefCurrents() {
    // One mesh for both depths along both banks. Leave the swimming line clear.
    const positions = [], uv = [], indices = [];
    const point = new T.Vector3(), rot = new T.Quaternion();
    for (const side of sides) for (const layer of sides) {
      for (let s = 0; s <= REEF; s += 4) {
        for (const edge of sides) {
          // Angle each band toward swimmers arriving from the opposite depth.
          frameAt('reef', s, side * (9.4 - layer * edge * 0.85), layer * 4.3 + edge * 2.25, point, rot);
          positions.push(point.x, point.y, point.z);
          uv.push(s, layer * 2 + edge);
        }
        if (s > 0) {
          const i = positions.length / 3 - 4;
          indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    const flow = { value: 1 }, drift = { value: 0 };
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
      uniforms: { flow, drift },
      vertexShader: `
        varying vec2 coord;
        varying float depth;
        void main() {
          coord = uv;
          vec4 eye = modelViewMatrix * vec4(position, 1.);
          depth = -eye.z;
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying float depth;
        uniform float flow, drift;
        void main() {
          float layer = sign(coord.y);
          float activeFlow = smoothstep(0., .45, layer * flow);
          float s = coord.x - layer * drift;
          // Both ripples and chevrons repeat every 20 metres, including at the lap seam.
          float phase = s * .31415927;
          float y = coord.y - layer * 2. + .085 * sin(phase) + .05 * sin(2. * phase);
          float strength = 1. - smoothstep(.2, .95, abs(y));
          float lines = pow(.5 + .5 * sin(20. * y + .7 * sin(phase + y)), 8.);
          float foam = lines * (.55 + .45 * sin(phase * 3. + 12. * y));
          float x = mod(s + 2.8 * abs(y) + 10., 20.) - 10.;
          float arrows = (1. - smoothstep(.38, .62, abs(abs(x) - 1.05))) * (1. - smoothstep(.52, .65, abs(y)));
          float fade = smoothstep(2., 8., depth) * (1. - smoothstep(44., 104., depth));
          vec3 water = mix(vec3(.16, .37, .77), vec3(.01, .96, .77), activeFlow);
          vec3 light = mix(water, vec3(.82, 1., .98), activeFlow * max(.6 * foam, arrows));
          float alpha = strength * (.045 + .3 * activeFlow + (.14 + .5 * activeFlow) * foam);
          gl_FragColor = vec4(light, fade * max(alpha, .96 * activeFlow * arrows));
        }`,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = 'Tidal currents';
    this.scene.add(mesh);
    this.live.push(t => {
      flow.value = tide(t);
      drift.value = 18 * tideOffset(t);
    });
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
    const windows = city();
    // Tiny skyline windows only need the regular mip levels at racing distance.
    windows.map.anisotropy = 1;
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
      for (const x of [55,713]) for (let y = 0; y < 1024; y += 32) rivets(c,x,y+16,1,0,5);
      for (const x of [144,624]) for (let y = 0; y < 1024; y += 256) {
        star(c,x,y+178,22,'#f67da1');
        star(c,x,y+178,13,'#713964');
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
      c.globalAlpha = 0.52;
      badge(c,384,525,100,'#702855');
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
          K.box(building, windows, 0, -22, 0, 13, h * 2, 15);
          K.box(building, ink, 0, h - 21, 0, 8, 3, 8);
          K.box(building, s % 3 ? cyan : pink, 0, h - 19.2, 0, 7, 0.72, 7);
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
        // Keep space between the light strips, especially on the inside of
        // the bend where the arches stack up behind the ball and paddles.
        for (let j = -7; j <= 7; j++) {
          const a = j*PI/14, x = 14.4*Math.sin(a), y = 16*Math.cos(a);
          K.box(frame, '#492e77', x, y, -0.68, 2.97, 1.15, 0.32, 0, 0, -a);
          K.box(frame, accent, x, y, -0.86, 2.51, 0.37, 0.13, 0, 0, -a);
          if (j%3 === 0) K.ball(frame, cream, x*0.94, y*0.94, -0.72, 0.27);
        }
      }
    }
    // Both arms sweep forward from fixed pivots. Each view shows its own charge and release.
    this.paddles = KICKERS.map((s, i) => {
      for (let j = 0; j < 8; j++) {
        const a = track(s - (j + 0.5) * ARM_ZONE / 8);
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
    for (let i = 0; i < CAST.length; i++) {
      const spot = gridSpot(i), mark = track(spot.s - 1.55, spot.d);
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
      // the moon road has a list of materials, everything else has one
      for (const m of [o.material ?? []].flat()) if (!m.userData.keep) materials.add(m);
    });
    release(this.scene);
    materials.forEach((m) => m.dispose());
  }
}
